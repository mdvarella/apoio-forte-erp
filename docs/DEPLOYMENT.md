# Implantação

## Ambientes
| Ambiente | Finalidade | Dados |
|---|---|---|
| Desenvolvimento | Local (pnpm ou docker compose) | Demonstração fictícia |
| Homologação | Validação com usuários-chave | Demonstração ou cópia anonimizada |
| Produção | Operação | Reais — **implantação somente com autorização** |

## Imagens
- API: `docker build -f apps/api/Dockerfile .` — executa `prisma migrate deploy` (nunca reset) e depois `node dist/main.js`, como usuário `node`, com HEALTHCHECK.
- Web: `docker build -f apps/web/Dockerfile .` — Next.js standalone; `API_URL` lido em runtime.
- **Situação:** os Dockerfiles foram revisados, mas ainda **não foram construídos**, porque o ambiente de desenvolvimento desta entrega não tinha daemon Docker. O job `docker` do CI os valida no primeiro push.

## Variáveis (API)
`DATABASE_URL`, `JWT_ACCESS_SECRET` (≥ 32 caracteres), `APP_ENCRYPTION_KEY` (32 bytes em base64), `CORS_ORIGIN`, `COOKIE_SECURE=true` (produção), `JWT_ACCESS_TTL_SECONDS`, `REFRESH_TTL_DAYS`, `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCK_MINUTES`, `RATE_LIMIT_AUTH_PER_MINUTE`, `LOG_LEVEL`. Web: `API_URL`.

## Primeira carga em produção
1. Aplicar migrations (automático no start da API).
2. Definir `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD` e executar o seed sem `--demo` (cria a organização APOIO FORTE, os perfis e o administrador).
3. Primeiro login → ativar MFA → criar usuários.

## Checklist de produção
- [ ] TLS no proxy de borda; HSTS; `X-Forwarded-For` sobrescrito pelo proxy.
- [ ] PostgreSQL gerenciado com PITR e backup diário; teste de restauração mensal.
- [ ] Usuários do banco separados: migração × aplicação (sem TRUNCATE/ALTER).
- [ ] Segredos em gerenciador; nada em variáveis de CI em texto plano.
- [ ] Monitoramento: `/api/health`, logs centralizados (JSON), alertas de 5xx e de falhas de login.
- [ ] Pentest e revisão de LGPD concluídos.
