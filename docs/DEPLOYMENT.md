# Implantação

## Arquitetura no Azure (Brazil South)

```mermaid
flowchart LR
  U[Usuário / iPhone] -->|HTTPS| CF[Cloudflare<br/>DNS, TLS, WAF]
  CF -->|HTTPS| WEB[Container App web<br/>público]
  WEB -->|HTTPS interno| API[Container App api<br/>somente interno]
  API --> PG[(PostgreSQL Flexible Server<br/>sem acesso público)]
  JOB[Job de carga inicial] --> PG
  KV[Key Vault] -.segredos via identidade gerenciada.-> API
  KV -.-> JOB
  ACR[Container Registry] -.imagens.-> WEB
  ACR -.-> API
  GH[GitHub Actions<br/>OIDC, sem senha] -->|deploy| ACR
  GH -->|Bicep| AZ[Resource group]
```

Infraestrutura como código em `infra/azure/main.bicep`; publicação em `.github/workflows/deploy-azure.yml`.

| Ambiente | Resource group | GitHub environment | Endereço |
|---|---|---|---|
| Homologação | `rg-apoioforte-hml` | `homologacao` | Endereço padrão do Azure; depois `erp-hml.apoioforte.com.br` |
| Produção | `rg-apoioforte-prd` | `producao` (com aprovação obrigatória) | `erp.apoioforte.com.br` |

## Recursos criados por ambiente (para estimar custos)
Use a [calculadora de preços do Azure](https://azure.microsoft.com/pricing/calculator/), região **Brazil South**:

| Recurso | Configuração | Observação de custo |
|---|---|---|
| Azure Database for PostgreSQL Flexible Server | Burstable **B1ms**, 32 GB, backup 7 dias (hml) / 14 dias (prd) | Principal custo fixo |
| Azure Container Apps | Consumo; hml escala a zero, prd mínimo 1 réplica por app | Cobrança por uso; há cota gratuita mensal |
| Azure Container Registry | Basic | Custo fixo baixo |
| Log Analytics | Cota diária 1 GB (hml) / 5 GB (prd) | Por GB ingerido |
| Key Vault | Standard | Por operação (centavos) |
| Rede virtual, DNS privado, identidade gerenciada | — | Sem custo ou desprezível |

Homologação com escala a zero: o primeiro acesso após um período parado leva alguns segundos (inicialização + migrations).

## Passo a passo — primeira publicação (homologação)

### 1. No Azure (uma vez por ambiente) — quem tiver perfil Owner na assinatura
1. Abra o **Azure Cloud Shell** (https://shell.azure.com), modo **Bash**.
2. Baixe e execute o script de configuração:
   ```bash
   curl -fsSLO https://raw.githubusercontent.com/mdvarella/apoio-forte-erp/main/infra/azure/setup-github-oidc.sh
   ```
   O repositório é privado; se o download falhar, faça upload do arquivo `infra/azure/setup-github-oidc.sh` pelo botão "Upload" do Cloud Shell.
   ```bash
   bash setup-github-oidc.sh hml
   ```
3. Guarde os valores exibidos ao final (não são segredos).

O script cria apenas: o resource group, uma identidade de aplicativo para o GitHub (login federado, **sem senha**) e permissões **limitadas a esse resource group**.

### 2. No GitHub — environment e variáveis
Em **Settings → Environments → New environment → `homologacao`**, cadastre em *Environment variables*:

| Variável | Valor |
|---|---|
| `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, `AZURE_DEPLOYER_OBJECT_ID`, `AF_ENV` | Exibidos pelo script |
| `AF_SEED_ADMIN_EMAIL` | E-mail do primeiro administrador |
| `AF_SEED_DEMO` | `true` em homologação (cria a organização de DEMONSTRAÇÃO com senha aleatória) |
| `AF_PUBLIC_HOSTNAME` | Vazio por enquanto (preencher na etapa do domínio) |
| `AF_CLOUDFLARE_ONLY` | `false` por enquanto |

Para `producao`, ative também **Required reviewers**, para que toda publicação em produção exija aprovação.

### 3. Primeira publicação
**Actions → Deploy Azure → Run workflow**: ambiente `homologacao`, marcando **Executar a carga inicial**.
O fluxo: cria a base → gera os segredos no Key Vault → publica as imagens → cria os apps → roda migrations e a carga inicial → verifica `/api/health`.

### 4. Primeiro acesso
- O endereço aparece no resumo da execução (`https://af-hml-web.<...>.brazilsouth.azurecontainerapps.io`).
- Senha inicial do administrador: portal do Azure → Key Vault `af-hml-kv-...` → *Secrets* → `seed-admin-password`. Para ler o segredo, atribua a si mesmo o papel **Key Vault Secrets User** no cofre.
- No primeiro acesso: troque a senha e ative a verificação em duas etapas.

### 5. Publicações seguintes
Depois de validar a primeira publicação, crie a variável de **repositório** `AF_DEPLOY_ENABLED = true`. A partir daí, todo CI aprovado na `main` publica em homologação automaticamente.

## Domínio com Cloudflare (após a homologação funcionar)
Usa certificado **Cloudflare Origin CA** no Azure e o Cloudflare em modo proxy, com SSL **Full (strict)**:
1. Cloudflare → SSL/TLS → *Origin Server* → *Create certificate* para `erp-hml.apoioforte.com.br` (e `erp.apoioforte.com.br`). Guarde o certificado e a chave.
2. Converta para PFX e envie ao ambiente do Container Apps (`az containerapp env certificate upload`).
3. DNS no Cloudflare: `CNAME erp-hml → <endereço do web>` (proxy **ativado**) e `TXT asuid.erp-hml → <domainVerificationId do resumo do deploy>`.
4. Vincule o domínio ao app web (`az containerapp hostname add` + `bind` com o certificado enviado).
5. No GitHub, ajuste `AF_PUBLIC_HOSTNAME=erp-hml.apoioforte.com.br` e `AF_CLOUDFLARE_ONLY=true`. Antes, confira as faixas IP do Cloudflare em `main.bicep` (parâmetro `cloudflareIpv4`) contra https://www.cloudflare.com/ips-v4.
6. Publique de novo. A partir daí o site **só aceita tráfego vindo do Cloudflare** e a API usa o IP real do usuário (`cf-connecting-ip`).

Os comandos exatos desta etapa serão executados e documentados quando o domínio for configurado.

## IP real do usuário (rate limiting e auditoria)
| Cenário | Configuração aplicada pelo Bicep |
|---|---|
| Acesso direto ao endereço do Azure | `TRUST_PROXY_HOPS=2` (borda do site + borda da API) |
| Via Cloudflare (`cloudflareOnly=true`) | `CLIENT_IP_HEADER=cf-connecting-ip`, `TRUST_PROXY_HOPS=3` |

**Pendente de verificação após a primeira publicação:** conferir na auditoria (eventos de login) se o IP registrado é o do usuário, e não o da infraestrutura.

## Docker local
`cp .env.example .env`, preencha os segredos e rode `docker compose up -d --build`. As imagens são validadas no CI a cada envio.

## Variáveis da API
`DATABASE_URL`, `JWT_ACCESS_SECRET` (≥ 32 caracteres), `APP_ENCRYPTION_KEY` (32 bytes em base64), `CORS_ORIGIN`, `COOKIE_SECURE`, `JWT_ACCESS_TTL_SECONDS`, `REFRESH_TTL_DAYS`, `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCK_MINUTES`, `RATE_LIMIT_AUTH_PER_MINUTE`, `LOG_LEVEL`, `TRUST_PROXY_HOPS`, `CLIENT_IP_HEADER`. Site: `API_URL`.

## Carga inicial (comando de produção)
`node dist/cli/bootstrap.js` (no Azure, executado pelo job `af-<env>-bootstrap`). Idempotente. Variáveis: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` e, opcionalmente, `SEED_DEMO_PASSWORD`. Recusa senhas fracas e a senha pública de desenvolvimento.

## Checklist de produção
- [ ] Homologação validada pelos usuários-chave (inclusive no iPhone).
- [ ] Domínio com Cloudflare, `AF_CLOUDFLARE_ONLY=true`, SSL Full (strict).
- [ ] Environment `producao` com aprovação obrigatória.
- [ ] Backup do PostgreSQL conferido e **teste de restauração** realizado e registrado.
- [ ] Alertas: falhas de deploy, erros 5xx, falhas de login (Log Analytics/Azure Monitor).
- [ ] Revisão de LGPD e pentest.
- [ ] Habilitar crescimento automático do armazenamento do PostgreSQL (não definido no Bicep atual) e alerta de uso de disco.
