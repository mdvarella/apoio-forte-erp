# Requisitos funcionais e matriz de rastreabilidade

Formato: código · módulo · descrição · origem · prioridade (P1 = crítico) · regra(s) · dependências · critério de aceite · teste(s) · status.
Origem "ESP §n" = seção da especificação do projeto.

## Fase 1 — fundação (implementados)

| Código | Módulo | Descrição | Origem | Prior. | Regras | Dep. | Critério de aceite | Código | Testes | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| SEC-001 | Segurança | Login por e-mail e senha com hash bcrypt | ESP §25 | P1 | SEC-R01, SEC-R02 | — | Login válido emite sessão; inválido retorna mensagem genérica | `api/src/auth/auth.service.ts` | `auth.spec`: login válido; anti-enumeração | Concluído |
| SEC-002 | Segurança | Bloqueio após N tentativas | ESP §25 | P1 | SEC-R03 | SEC-001 | 5 falhas bloqueiam por 15 min e auditam | `auth.service.ts#login` | `auth.spec`: bloqueia a conta | Concluído |
| SEC-003 | Segurança | RBAC por módulo e ação | ESP §25 | P1 | SEC-R06 | — | Endpoint sem permissão → 403 | `auth.guard.ts`, `shared/permissions.ts` | `tenancy-rbac.spec`: RBAC | Concluído |
| SEC-004 | Segurança | Permissão por empresa e filial | ESP §25 | P1 | BR-IAM-03 | SEC-003 | Usuário com escopo de filial vê só a filial | `access-context.ts` | `access-context.spec`; `tenancy-rbac.spec` | Concluído |
| SEC-005 | Segurança | MFA (TOTP) | ESP §25 | P1 | SEC-R08 | SEC-001 | Login exige código válido quando ativado | `auth.service.ts#mfa*` | `auth.spec`: MFA TOTP; E2E (UI de configuração) | Concluído |
| SEC-006 | Segurança | Sessões seguras: refresh rotativo, logout imediato, reuso detectado | ESP §25 | P1 | SEC-R04 | SEC-001 | Logout invalida token; reuso revoga todas as sessões | `auth.service.ts#refresh` | `auth.spec`: logout, rotação, reuso | Concluído |
| SEC-007 | Segurança | Proteção CSRF para cookies | ESP §25 | P1 | SEC-R05 | SEC-006 | Mutação por cookie sem cabeçalho → 403 | `auth.guard.ts` | `auth.spec`: CSRF | Concluído |
| SEC-008 | Segurança | Rate limiting | ESP §25 | P1 | SEC-R09 | — | Rotas de autenticação limitadas por IP | `auth.controller.ts` (@Throttle) | Configuração (teste manual) | Concluído |
| SEC-009 | Segurança | Troca de senha com política | ESP §25 | P2 | SEC-R02 | SEC-001 | Exige senha atual; encerra outras sessões | `auth.service.ts#changePassword` | `auth.spec`: troca de senha | Concluído |
| IAM-001 | Administração | Usuários: criar, editar, inativar, desbloquear, redefinir senha | ESP §16 | P1 | BR-IAM-01..05 | SEC-003 | Operações auditadas; inativação revoga sessões | `users/` | `users-roles.spec` | Concluído |
| IAM-002 | Administração | Perfis e permissões (13 perfis padrão) | ESP §25 | P1 | BR-IAM-02, BR-IAM-06 | SEC-003 | Perfil ADMIN protegido; anti-escalonamento | `roles/`, `shared/permissions.ts` | `users-roles.spec`; `schemas.test` | Concluído |
| CAD-001 | Cadastros | Empresas (multi-CNPJ) | ESP §7, §4 | P1 | BR-CAD-01..04 | — | CNPJ válido, único por organização; inativação controlada | `companies/` | `tenancy-rbac.spec`; E2E | Concluído |
| CAD-002 | Cadastros | Validação de CNPJ/CPF | ESP §13 | P1 | BR-CAD-01 | — | Dígitos verificadores conferidos | `shared/documents.ts` | `documents.test` | Concluído |
| CAD-003 | Cadastros | Filiais | ESP §7 | P1 | BR-CAD-05..07 | CAD-001 | Código único por empresa; empresa ativa | `branches/` | `tenancy-rbac.spec`; E2E | Concluído |
| GOV-001 | Governança | Multiorganização com isolamento | ESP §4 | P1 | BR-GEN-02 | — | Dados de outra organização → 404 | todos os serviços | `tenancy-rbac.spec`: isolamento | Concluído |
| GOV-002 | Governança | Auditoria de alterações (antes/depois) imutável | ESP §25 | P1 | SEC-R07 | — | Toda alteração gera log; UPDATE/DELETE bloqueados | `audit/`, migration | `tenancy-rbac.spec`: banco impede; segredos | Concluído |
| GOV-003 | Governança | Controle de concorrência | ESP §5 | P1 | BR-GEN-03 | — | Atualizações paralelas: uma vence, outra 409 | `common/optimistic.ts` | `tenancy-rbac.spec`: concorrência | Concluído |
| GOV-004 | Governança | Sem exclusão física | ESP §25 | P1 | BR-GEN-01 | — | DELETE bloqueado no banco | migration | `tenancy-rbac.spec` | Concluído |
| UX-001 | UX | Layout: menu recolhível, breadcrumbs, pesquisa global, tema claro/escuro, favoritos, atalhos | ESP §6 | P1 | — | — | Navegação funcional em desktop e celular | `web/src/components/app-shell.tsx` | E2E foundation + responsive | Concluído |
| UX-002 | UX | Tabelas com busca, paginação, ordenação, colunas personalizáveis, exportação CSV | ESP §6 | P1 | — | — | — | `data-table.tsx` | E2E | Concluído (ordenação na página atual; Excel/PDF pendentes) |
| UX-003 | UX | Acessibilidade WCAG 2.1 AA | ESP §6, §29 | P1 | — | — | Zero violações graves/críticas (axe) | — | E2E `expectAccessible` | Concluído nas telas da Fase 1 |
| DASH-001 | Dashboard | Painel inicial com indicadores reais, definição e fonte | ESP §18 | P2 | — | GOV-002 | Cada KPI exibe definição e fonte | `dashboard.controller.ts` | `users-roles.spec`: painel; E2E | Concluído (KPIs de frota/receita na Fase 5) |
| MOB-001 | Mobilidade | PWA instalável: manifesto, ícones, "Adicionar à Tela de Início" no iPhone, service worker conservador (sem cache de /api) e página offline | ESP §22 | P1 | — | UX-001 | Manifesto válido; ícones 200; SW registrado; página offline sem rede | `web/src/app/manifest.ts`, `web/public/sw.js`, `app/layout.tsx` | `pwa.spec`; `iphone.spec`: metadados | Concluído (offline real com sincronização na Fase 6) |
| MOB-002 | Mobilidade | Compatibilidade com Safari no iPhone: altura dinâmica (dvh), áreas seguras, sem zoom ao digitar, sem rolagem horizontal | ESP §6, §22 | P1 | — | MOB-001 | Telas da Fase 1 cabem em 393 px; campos ≥ 16 px; axe sem violações | `globals.css`, `app-shell.tsx` | `iphone.spec` (WebKit, iPhone 15) | Concluído (emulação; validar em aparelho real) |
| OPS-001 | Infra | Docker, Compose, CI, logs estruturados, health check, Swagger | ESP §5 | P1 | — | — | CI executa typecheck, testes, build, E2E | `Dockerfile`s, `.github/workflows/ci.yml` | CI | Concluído (imagens não testadas localmente — ver PROJECT_STATUS) |

## Fases 2+ (planejados)
Ver [BACKLOG.md](BACKLOG.md), com código, prioridade, complexidade e dependências. Critérios de aceite detalhados são escritos no início de cada fase.
