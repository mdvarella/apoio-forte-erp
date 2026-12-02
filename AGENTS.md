# Instruções para agentes de desenvolvimento (IA)

Leia antes de alterar o código.

## Regras inegociáveis
1. **Nada ilustrativo:** sem botões sem função, menus vazios apresentados como prontos ou números fictícios fora da organização de demonstração. Módulos futuros aparecem desabilitados com a fase prevista (`apps/web/src/lib/navigation.ts`).
2. **Regras de negócio em um só lugar:** validações compartilhadas ficam em `packages/shared` (Zod). A API sempre revalida; o front só melhora a experiência.
3. **Autorização na API:** todo endpoint é autenticado por padrão (guard global). Use `@RequirePermissions(...)` e valide o escopo no serviço com `ctx.can(...)`, `ctx.companyIdsFor(...)` ou `ctx.branchWhereFor(...)`. Ao combinar filtros de escopo com um `id`, use `AND: [...]`, nunca o operador spread (ver DECISIONS D-011).
4. **Isolamento:** toda consulta de negócio filtra `organizationId`. Recurso de outra organização ou fora do escopo responde **404**.
5. **Sem exclusão física** de dados relevantes: use inativação, estorno ou versionamento. O banco bloqueia DELETE em companies/branches/users e UPDATE/DELETE em audit_logs.
6. **Auditoria transacional:** toda alteração chama `AuditService.record(tx, ctx, ...)` dentro da mesma transação.
7. **Concorrência:** atualizações usam `updateMany({ where: { id, version } })` + `assertVersionUpdated`.
8. **Dinheiro:** nunca use `number` em cálculo monetário; use `money()`/`roundMoney()` de `@af/shared` (Decimal, HALF_UP) e `Decimal(18,2)` no banco.
9. **Segredos:** nunca no código. Variáveis validadas em `apps/api/src/config/env.ts`.
10. **Operações destrutivas no banco** (reset, drop, truncate fora do banco de testes) exigem autorização expressa do responsável.

## Fluxo de trabalho
- Entregas pequenas; rode `pnpm typecheck && pnpm test` e, para mudanças de UI, `pnpm build && pnpm e2e`.
- Atualize `docs/FUNCTIONAL_REQUIREMENTS.md` (status e rastreabilidade), `docs/PROJECT_STATUS.md` e `docs/DECISIONS.md`.
- Nova permissão: adicione em `packages/shared/src/permissions.ts`, rode o seed (upsert do catálogo) e atualize os perfis padrão.
- Nova tabela: migration versionada via Prisma; documente em `docs/DATABASE_MODEL.md` e `docs/DATA_DICTIONARY.md`.
