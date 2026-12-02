# Segurança e governança

## Controles implementados (Fase 1)
| Controle | Implementação |
|---|---|
| Hash de senha | bcrypt custo 12; política de senha forte (SEC-R02) |
| Anti-enumeração | Mensagem única e tempo equalizado (hash fictício) |
| Bloqueio de conta | 5 falhas → 15 min (configurável), incremento atômico |
| MFA | TOTP (RFC 6238, janela ±1); segredo cifrado AES-256-GCM com chave de 32 bytes fora do banco |
| Sessões | Access JWT HS256 de 15 min vinculado à sessão (`sid`), verificada no banco a cada requisição; refresh opaco de 48 bytes, armazenado como SHA-256, rotação com revogação condicional (sem corrida) e detecção de reuso |
| Cookies | `HttpOnly`, `SameSite=Strict`, `Secure` em produção (`COOKIE_SECURE=true`), refresh com `Path=/api/auth` |
| CSRF | SameSite Strict + cabeçalho obrigatório em mutações via cookie |
| RBAC | Permissões por módulo/ação e escopo (organização, empresa, filial), recarregadas a cada requisição |
| Anti-escalonamento | Não é possível conceder o que não se possui; sem auto-alteração de perfis |
| Isolamento | `organization_id` em todas as consultas; 404 para recursos de outros tenants |
| Injeção SQL | Prisma com consultas parametrizadas; nenhum SQL dinâmico com entrada do usuário |
| XSS | React escapa por padrão; nenhum `dangerouslySetInnerHTML`; Helmet (CSP padrão) na API |
| Clickjacking/MIME | `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy e Permissions-Policy no front |
| Rate limiting | Global de 300/min e de 10/min nas rotas de autenticação, por IP |
| Logs | JSON estruturado, request-id, redação de `authorization`, `cookie` e `set-cookie` |
| Auditoria | Transacional, sem segredos, imutável por trigger |
| Exclusão física | Bloqueada por trigger nas entidades relevantes |
| Validação de entrada | Zod em todos os corpos e query strings |
| Configuração | Inicialização falha com segredos ausentes ou fracos |
| CSV injection | Exportações prefixam valores iniciados por `= + - @` |

## Pontos de atenção para produção
1. **IP real do cliente:** configurável por `TRUST_PROXY_HOPS` e `CLIENT_IP_HEADER` (ver DEPLOYMENT.md). `CLIENT_IP_HEADER` só deve ser usado quando o site aceita tráfego exclusivamente do proxy que define o cabeçalho (no Azure: `cloudflareOnly=true`); caso contrário, o cabeçalho poderia ser forjado para contornar o rate limit.
2. **Segredos** (`JWT_ACCESS_SECRET`, `APP_ENCRYPTION_KEY`, senha do banco) em gerenciador de segredos (AWS Secrets Manager, Vault etc.), com rotação documentada. A troca de `APP_ENCRYPTION_KEY` exige recifrar os segredos MFA (rotina a criar).
3. **Backups:** PITR do PostgreSQL (WAL) + snapshot diário; teste de restauração mensal registrado.
4. **Banco:** usuário da aplicação sem privilégio de superusuário e sem permissão de `TRUNCATE`/`ALTER TRIGGER` (somente o usuário de migração).

## Pendências (backlog de segurança)
- SEC-010 Códigos de recuperação de MFA e MFA obrigatório por perfil (ex.: Administrador, Financeiro).
- SEC-011 Listagem e revogação de sessões ativas pelo usuário.
- SEC-012 Row-Level Security no PostgreSQL (segunda barreira de isolamento).
- SEC-013 Matriz de segregação de funções (ex.: quem aprova pagamentos não os cadastra).
- SEC-014 Recuperação de senha por e-mail (depende de provedor de e-mail).
- SEC-015 Varredura de dependências (Dependabot/`pnpm audit`) e SAST no CI.
- SEC-016 Pentest antes da produção.

## LGPD
- Bases legais: execução de contrato e obrigação legal (clientes, motoristas, operadores); legítimo interesse para logs de segurança.
- Minimização: os logs de auditoria não guardam senhas, hashes ou tokens.
- Direitos do titular: exportação e anonimização a implementar (Fase 3), preservando registros com obrigação legal de guarda.
- Encarregado (DPO) e política de retenção **a definir pela APOIO FORTE**.
