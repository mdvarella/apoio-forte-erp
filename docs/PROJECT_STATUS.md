# Status do projeto

**Atualizado em:** 02/12/2026 · **Fases concluídas:** 0 e 1 · **Próxima:** Fase 2 (núcleo da locação)

## Entrega desta etapa
**Desenvolvido:** documentação de planejamento (21 arquivos), API NestJS com autenticação/MFA/sessões, RBAC com escopo, empresas, filiais, usuários, perfis, auditoria e painel; aplicação web completa para esses módulos; Docker, Compose e CI.

**Testes executados e resultados:**
| Suíte | Resultado |
|---|---|
| Typecheck (shared, api, web) | OK |
| Shared — unitários | 14/14 |
| API — unitários + integração (PostgreSQL 16 real) | 28/28 |
| Build de produção (API e Web) | OK |
| E2E Playwright (desktop + Pixel 7) com axe WCAG AA | 5/5 |

**Defeitos encontrados pelos testes e corrigidos:**
1. Vazamento entre empresas no detalhe com escopo (D-011): alta severidade.
2. Detalhe de empresa listava filiais fora do escopo do usuário.
3. Front apontando para a API errada por `rewrites` resolvidos no build (D-010).
4. Contraste insuficiente em 6 elementos (WCAG AA) e um atributo ARIA proibido.
5. Histórico de auditoria desatualizado após edição (cache).

## Atualização 02/12/2026 — iPhone e PWA
- Sistema instalável na Tela de Início do iPhone (e no Android/desktop), com ícone da marca, abertura em tela cheia e página offline.
- Ajustes para o Safari: altura dinâmica da tela, áreas seguras, sem zoom ao digitar.
- Novos testes no motor do Safari (WebKit, iPhone 15) e de PWA: **E2E 11/11** (desktop, Android e iPhone), em duas execuções consecutivas.
- **Ainda não testado em iPhone físico** (depende da publicação em um endereço HTTPS). Roteiro para o primeiro teste em aparelho: abrir o endereço no Safari → Compartilhar → "Adicionar à Tela de Início" → abrir pelo ícone → login → cadastrar uma empresa → girar a tela → testar sem rede (deve exibir "Sem conexão").

## Atualização 02/12/2026 — GitHub e Azure
- Código publicado em `github.com/mdvarella/apoio-forte-erp` (privado). CI completo aprovado: 42 testes, build, 11 E2E (desktop, Android, iPhone) e imagens Docker.
- Infraestrutura Azure pronta como código (Bicep) e publicação via GitHub Actions com OIDC. **Nenhum recurso foi criado ainda:** aguarda o script de configuração no Azure e a aprovação dos custos.
- Carga inicial de produção (`dist/cli/bootstrap.js`) e IP real do usuário atrás de proxies (`TRUST_PROXY_HOPS`, `CLIENT_IP_HEADER`), com testes.

## Pendências e riscos
| Tipo | Descrição | Ação |
|---|---|---|
| Risco | Imagens Docker não construídas localmente (sem daemon Docker) | Validar no primeiro CI (OPS-002) |
| Bloqueio | Uso no iPhone real exige publicar o sistema em servidor com HTTPS (hospedagem a contratar) | Decisão da APOIO FORTE |
| Risco | Benchmark baseado em material público limitado | Demonstrações formais Sisloc/TOTVS antes da Fase 4 |
| Validação | Regras fiscais, alçadas, reajustes e retenção LGPD | Definir com a APOIO FORTE |
| Pendência | Exportação Excel/PDF, ordenação no servidor, recuperação de senha e MFA, gestão de sessões | Backlog da Fase 1 |
| Pendência | Testes de carga | Fase 2 (PERF-001) |
| Observação | Capacidade para dezenas de milhares de ativos é meta, não comprovada | Teste de carga |

## Próxima etapa recomendada
Fase 2, fatias 1 e 2: clientes, obras e centros de custo, seguidos de categorias com campos dinâmicos e ativos com a máquina de estados. Antes disso, convém validar com a APOIO FORTE as categorias de ativos e os campos obrigatórios de cada uma.
