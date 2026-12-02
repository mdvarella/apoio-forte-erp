# APOIO FORTE ERP

Plataforma integrada de gestão de locação de veículos, máquinas e equipamentos.
**Força para mover grandes projetos.**

> **Estado atual:** Fases 0 (planejamento) e 1 (fundação tecnológica) concluídas. Os módulos de negócio de locação (ativos, contratos, medição, faturamento, etc.) começam na Fase 2. Veja [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

## O que já funciona

- Multiorganização (SaaS), multiempresa (multi-CNPJ) e multifilial com isolamento de dados testado.
- Autenticação segura: senhas bcrypt, bloqueio por tentativas, MFA (TOTP), sessões com refresh token rotativo e detecção de reuso, cookies httpOnly e proteção CSRF.
- RBAC granular por módulo/ação, com abrangência por organização, empresa ou filial e proteção contra escalonamento de privilégio.
- Cadastros de empresas e filiais; administração de usuários e perfis (13 perfis padrão).
- Trilha de auditoria transacional, imutável no banco (trigger), com histórico "antes/depois" na interface.
- Interface web responsiva com design system Apoio Forte, modo claro/escuro, pesquisa global (Ctrl+K), favoritos, tabelas com busca, paginação, colunas personalizáveis e exportação CSV.
- Uso no celular e no iPhone: PWA instalável pela Tela de Início ("Compartilhar → Adicionar à Tela de Início"), com ajustes específicos para o Safari.
- 42 testes unitários/integração + 11 testes E2E (Playwright: desktop, Android e iPhone/WebKit) com verificação de acessibilidade WCAG 2.1 AA.

## Estrutura

```
apps/api        NestJS 11 + Prisma 6 + PostgreSQL 16 (API REST, Swagger em /api/docs)
apps/web        Next.js 15 + React 19 + Tailwind 4 + TanStack Query/Table
packages/shared Esquemas Zod, catálogo de permissões, validação de CNPJ/CPF, utilitários monetários (fonte única de regras)
docs/           Documentação de produto, arquitetura, requisitos e status
```

## Como executar (desenvolvimento)

Pré-requisitos: Node 22+, pnpm 10+, PostgreSQL 16.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env      # preencha JWT_ACCESS_SECRET e APP_ENCRYPTION_KEY
pnpm --filter @af/shared build
pnpm --filter @af/api exec prisma migrate deploy
pnpm --filter @af/api seed:demo             # organização de DEMONSTRAÇÃO (dados fictícios)
pnpm dev:api                                # http://localhost:4000/api/docs
pnpm dev:web                                # http://localhost:3000
```

Login de demonstração: `admin@demo.apoioforte.local` / `DemoApoioForte2026` (somente ambiente local de demonstração).

Para criar a organização real, defina `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD` e rode `pnpm --filter @af/api seed`.

Com Docker: `cp .env.example .env`, preencha os segredos e rode `docker compose up -d --build`.

## Testes

```bash
pnpm test        # unitários + integração (requer PostgreSQL; usa o banco apoioforte_test)
pnpm build && pnpm e2e   # E2E + acessibilidade (cria um banco novo apoioforte_e2e_<timestamp> por execução)
```

## Documentação

Comece por [docs/PROJECT_CHARTER.md](docs/PROJECT_CHARTER.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e [docs/ROADMAP.md](docs/ROADMAP.md). Instruções para agentes de IA em [AGENTS.md](AGENTS.md).
