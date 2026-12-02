# Dicionário de dados — Fase 1

## organizations
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| id | uuid | não | Identificador |
| name | varchar(200) | não | Nome da organização (tenant) |
| slug | varchar(60) | não | Identificador único legível |
| is_demo | boolean | não | Marca organização de demonstração (dados fictícios) |
| created_at / updated_at | timestamptz | não | Datas de controle |

## companies
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| id | uuid | não | Identificador |
| organization_id | uuid | não | Tenant (FK organizations) |
| legal_name | varchar(200) | não | Razão social |
| trade_name | varchar(120) | não | Nome fantasia |
| cnpj | char(14) | não | CNPJ somente dígitos, único por organização |
| state_registration | varchar(30) | sim | Inscrição estadual |
| municipal_registration | varchar(30) | sim | Inscrição municipal |
| email, phone | varchar | sim | Contato |
| timezone | varchar(60) | não | Fuso IANA (padrão America/Sao_Paulo) |
| address | jsonb | sim | street, number, district, city, state (UF), zipCode |
| active / deactivated_at | boolean / timestamptz | não / sim | Situação (sem exclusão física) |
| version | int | não | Controle otimista de concorrência |
| created_by_id / updated_by_id | uuid | sim | Usuário responsável |

## branches
Mesmos campos de contato, endereço, situação e versão de `companies`, mais: `company_id` (FK), `code` varchar(20) (único por empresa, maiúsculas), `name` varchar(120) e `cnpj` char(14) opcional.

## users
| Coluna | Tipo | Descrição |
|---|---|---|
| email | varchar(200) | Login, único global, minúsculas |
| password_hash | varchar(100) | bcrypt (custo 12) |
| failed_login_count / locked_until | int / timestamptz | Controle de bloqueio |
| mfa_enabled / mfa_secret_enc | boolean / varchar(300) | MFA TOTP; segredo cifrado AES-256-GCM (`v1.iv.tag.ciphertext`) |
| last_login_at, password_changed_at | timestamptz | Rastreio de acesso |
| active, deactivated_at, version | — | Situação e concorrência |

## roles / permissions / role_permissions / user_roles
- `roles`: `code` (único por organização), `name`, `description`, `is_system`, `version`.
- `permissions`: `code` (PK, formato `modulo.recurso.acao`), `module`, `description`. Catálogo vindo de `@af/shared`.
- `role_permissions`: (role_id, permission_code).
- `user_roles`: `user_id`, `role_id`, `company_id` (nulo = organização inteira), `branch_id` (nulo = todas as filiais da empresa).

## sessions
`user_id`, `refresh_token_hash` char(64) SHA-256, `expires_at`, `revoked_at`, `revoked_reason` (logout, rotated, reuse_detected, password_changed, password_reset, user_deactivated), `ip`, `user_agent`, `last_used_at`.

## audit_logs (append-only)
`organization_id`, `user_id`, `action` (CREATE, UPDATE, DEACTIVATE, REACTIVATE, UNLOCK, PASSWORD_RESET, AUTH_*), `entity`, `entity_id`, `before`/`after`/`metadata` jsonb (sem segredos), `ip`, `user_agent`, `request_id`, `created_at`.
