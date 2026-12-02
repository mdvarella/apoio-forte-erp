# Especificação da API

- Base: `/api`. Documentação interativa (Swagger/OpenAPI): `/api/docs`; JSON: `/api/docs/openapi.json`.
- Autenticação: `Authorization: Bearer <access token>` (integrações) ou cookies httpOnly `af_at`/`af_rt` (navegador, com `X-Requested-With: XMLHttpRequest` em métodos mutáveis).
- Formato de erro: `{ statusCode, message, errors?: [{ field, message }], requestId }`.
- Paginação: `?page=1&pageSize=20&search=&includeInactive=true` → `{ data, total, page, pageSize }` (pageSize máximo 200).
- Concorrência: `PATCH`/ações de situação exigem `version`; conflito → `409`.
- Códigos: 400 validação · 401 não autenticado · 403 sem permissão · 404 inexistente ou fora do escopo · 409 conflito/duplicidade/regra · 422 referência inválida · 429 limite de requisições.

## Endpoints (Fase 1)
| Método | Rota | Permissão | Descrição |
|---|---|---|---|
| GET | /health | pública | Saúde da API e do banco |
| POST | /auth/login | pública (rate limit) | Login; retorna `mfaRequired` + `mfaToken`, ou tokens |
| POST | /auth/mfa/verify | pública (rate limit) | Segunda etapa MFA |
| POST | /auth/refresh | pública (rate limit) | Rotaciona sessão (cookie ou `refreshToken` no corpo) |
| POST | /auth/logout | autenticado | Encerra a sessão atual |
| GET | /auth/me | autenticado | Usuário, organização, perfis e permissões efetivas |
| POST | /auth/change-password | autenticado | Troca de senha |
| POST | /auth/mfa/setup · /enable · /disable | autenticado | Configuração do MFA |
| GET/POST | /companies | admin.companies.read / write | Listar / criar |
| GET/PATCH | /companies/:id | read / write | Detalhar (com filiais no escopo) / alterar |
| POST | /companies/:id/deactivate · /reactivate | write | Situação (`{version}`) |
| GET/POST | /branches | admin.branches.read / write | Listar (`?companyId=`) / criar |
| GET/PATCH | /branches/:id | read / write | Detalhar / alterar |
| POST | /branches/:id/deactivate · /reactivate | write | Situação |
| GET/POST | /users | admin.users.read / write | Listar / criar com perfis e escopo |
| GET/PATCH | /users/:id | read / write | Detalhar / alterar nome e perfis |
| POST | /users/:id/deactivate · /reactivate · /unlock · /reset-password | write | Ações administrativas |
| GET | /permissions | admin.roles.read | Catálogo de permissões |
| GET/POST | /roles | admin.roles.read / write | Listar / criar perfil |
| PATCH | /roles/:id | admin.roles.write | Alterar perfil (exceto ADMIN) |
| GET | /audit-logs | audit.logs.read | Trilha (`?entity=&entityId=&userId=&search=`) |
| GET | /dashboard/overview | dashboard.overview.read | Indicadores da Fase 1 |

## Webhooks e processamento assíncrono
Previstos a partir da Fase 3 (BullMQ): eventos de domínio (`contract.signed`, `measurement.approved`, `invoice.issued`) com entrega assinada (HMAC), reenvio com backoff e idempotência por `event_id`.
