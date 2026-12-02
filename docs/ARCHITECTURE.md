# Arquitetura

## Visão geral

```mermaid
flowchart LR
  U[Navegador / PWA] -->|HTTPS| EDGE[Proxy de borda / TLS]
  EDGE --> WEB[Next.js 15<br/>apps/web]
  WEB -->|/api/* proxy mesma origem<br/>API_URL em runtime| API[NestJS 11<br/>apps/api]
  API --> PG[(PostgreSQL 16)]
  API -.Fase 3+.-> REDIS[(Redis / BullMQ)]
  API -.Fase 2+.-> S3[(Armazenamento S3)]
  API -.Fase 4/6.-> EXT[Fiscal, bancos, telemetria, assinatura]
```

**Estilo:** monólito modular. Cada domínio é um módulo NestJS com controller (HTTP + validação), service (regras + transações) e, no futuro, eventos de domínio internos. A extração de serviços só ocorrerá com necessidade comprovada (ADR D-001).

## Camadas da API
| Camada | Responsabilidade | Local |
|---|---|---|
| Configuração | Variáveis validadas por Zod; falha na inicialização se inválidas | `src/config/env.ts` |
| Segurança | Guard global: autenticação (Bearer/cookie), sessão ativa, CSRF, permissões | `src/auth/auth.guard.ts` |
| Contexto de acesso | Permissões por organização, empresa e filial; filtros de escopo | `src/auth/access-context.ts` |
| Validação | `ZodPipe` com os esquemas de `@af/shared` | `src/common/zod.pipe.ts` |
| Domínio | Regras, transações, auditoria e concorrência | `src/<modulo>/*.service.ts` |
| Persistência | Prisma (migrations versionadas) + proteções SQL (triggers, checks) | `prisma/` |
| Erros | Filtro global, mensagens pt-BR, sem vazamento de detalhes internos | `src/common/errors.filter.ts` |
| Observabilidade | Logs JSON (pino) com request-id e redação de credenciais; `/api/health` | `app.module.ts` |

## Front-end
- App Router; páginas autenticadas no grupo `(app)`, protegidas por `GET /auth/me` (a autorização efetiva é sempre da API).
- `lib/api.ts`: cliente com renovação automática de sessão em 401 e cabeçalho anti-CSRF.
- `app/api/[...path]/route.ts`: proxy de mesma origem. Cookies `SameSite=Strict` funcionam sem CORS e a URL da API é configurável em runtime (mesma imagem em todos os ambientes).
- Design system: tokens CSS em `globals.css` e componentes no estilo shadcn/ui em `components/ui`.

## Multi-tenancy
Isolamento lógico por `organization_id` em todas as tabelas de negócio, aplicado nos serviços e coberto por testes. **Evolução planejada (Fase 2):** Row-Level Security no PostgreSQL como segunda barreira (D-006).

## Escalabilidade (metas, não comprovadas)
- API sem estado de sessão em memória (sessões no banco), portanto escala horizontalmente atrás de balanceador.
- Índices compostos por organização; busca textual com `pg_trgm`.
- Próximos passos: cache de contexto de acesso (Redis) se o custo por requisição exigir; réplicas de leitura para BI; particionamento de `audit_logs` e telemetria por data.

## Integrações
Ver [INTEGRATIONS.md](INTEGRATIONS.md). Princípio: adaptadores por porta (interface), com simuladores claramente identificados em desenvolvimento.
