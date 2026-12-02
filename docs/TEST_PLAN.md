# Plano de testes

## Pirâmide e ferramentas
| Nível | Ferramenta | Local | Banco |
|---|---|---|---|
| Unitário | Vitest | `packages/shared/src/__tests__`, `apps/api/src/**/*.spec.ts` | — |
| Integração (HTTP + banco real) | Vitest + Supertest | `apps/api/test/*.spec.ts` | `apoioforte_test` (o nome deve conter "test"; limpo com TRUNCATE a cada teste) |
| E2E + acessibilidade | Playwright + axe-core (Chromium desktop, Pixel 7 e iPhone 15/WebKit) | `apps/web/e2e` | Banco **novo** `apoioforte_e2e_<timestamp>` por execução (sem operações destrutivas) |

## Cobertura atual (Fase 1): 53 testes, todos passando
- **Shared (14):** CNPJ/CPF, arredondamento monetário, rateio exato, BRL, esquemas, perfis.
- **API (28):** autenticação (login, anti-enumeração, bloqueio, token adulterado, logout, rotação/reuso de refresh, CSRF, MFA, troca de senha, health); isolamento entre organizações; concorrência otimista com requisições paralelas; regras de empresas e filiais; RBAC e escopo por filial; triggers do banco; ausência de segredos na auditoria; anti-escalonamento; segregação de funções; revogação de sessões; escopo empresa/filial; perfil ADMIN protegido; painel.
- **E2E iPhone/PWA (6, adicionados em 02/12/2026):** metadados da Tela de Início; login e telas sem rolagem horizontal e sem zoom ao digitar (Safari/WebKit); cadastro de empresa pelo celular; menu móvel; manifesto e ícones; service worker e página offline.
- **E2E (5):** login e painel; ciclo de empresa (validação → criação → histórico → edição → filial → regra de inativação); usuário restrito sem acesso à administração; auditoria, pesquisa global e tema escuro; navegação em celular (Pixel 7). Verificação axe WCAG 2.1 A/AA em 6 telas/estados.

## Categorias exigidas pela especificação (§29)
| Categoria | Situação |
|---|---|
| Permissões | Coberto (API + E2E) |
| Concorrência | Coberto (otimista). Reservas: constraint de exclusão + teste paralelo na Fase 2 |
| Isolamento multiempresa | Coberto |
| Cálculos financeiros | Utilitários cobertos; motores na Fase 4 (casos em FINANCIAL_CALCULATIONS.md) |
| Desempenho/carga | Pendente — k6 com 50 mil ativos simulados na Fase 2 |
| Acessibilidade | Coberto nas telas da Fase 1 |

## Navegadores
- Chromium: instalado no ambiente. WebKit (motor do Safari): `npx playwright install --with-deps webkit`; se estiver fora do caminho padrão, informe `WEBKIT_EXECUTABLE=<caminho>/pw_run.sh`.
- **Limite:** WebKit no Linux emula o Safari (mesmo motor, viewport, toque e user agent do iPhone 15), mas não substitui o teste em aparelho real — ver o roteiro em PROJECT_STATUS.md.

## Limpeza
Bancos `apoioforte_e2e_*` acumulam em máquinas de desenvolvimento; podem ser removidos manualmente pelo responsável (no CI o banco é efêmero).

## Critério de pronto de um módulo
Critérios de aceite atendidos, testes de integração das regras, E2E do fluxo principal sem violações de acessibilidade, documentação e rastreabilidade atualizadas.
