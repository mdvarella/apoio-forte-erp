# Backlog priorizado

Prioridade: P1 crítico para o MVP · P2 importante · P3 desejável. Complexidade: B baixa · M média · A alta.

## Fase 2 — núcleo da locação
| Código | Item | Prior. | Compl. | Dependências |
|---|---|---|---|---|
| CAD-010 | Clientes (PJ/PF, grupo econômico, contatos, análise de crédito básica) | P1 | M | CAD-001 |
| CAD-011 | Obras/projetos e centros de custo | P1 | B | CAD-010 |
| CAD-012 | Fornecedores, fabricantes, marcas e modelos | P1 | B | — |
| AST-001 | Categorias com esquema de campos dinâmicos (JSON Schema) | P1 | M | — |
| AST-002 | Ativos: prontuário, QR Code, documentos, fotos (S3) | P1 | A | AST-001, INT-S3 |
| AST-003 | Máquina de estados (físico/comercial/mecânico) com histórico | P1 | A | AST-002 |
| AVL-001 | Reservas com `EXCLUDE USING gist` e teste concorrente | P1 | A | AST-003 |
| AVL-002 | Central de disponibilidade (calendário/Gantt), sugestão de equivalentes | P2 | A | AVL-001 |
| COM-001 | Propostas e itens, simulador simples, PDF | P1 | M | CAD-010, AST-001 |
| GOV-010 | Motor de aprovação por alçadas (valor, empresa, filial) | P1 | A | IAM-002 |
| CTR-001 | Contratos (hierarquia cliente→contrato→obra→item→patrimônio), versões imutáveis | P1 | A | COM-001, AVL-001 |
| OPS-010 | Vistoria mobile (checklist dinâmico, fotos, assinatura, comparação) | P1 | A | AST-002 |
| OPS-011 | Mobilização, devolução e liberação | P1 | M | CTR-001, OPS-010 |
| SEC-012 | Row-Level Security no PostgreSQL | P2 | M | — |
| PERF-001 | Teste de carga com 50 mil ativos (k6) | P2 | M | AST-002 |

## Fase 1 — pendências menores
| Código | Item | Prior. | Compl. |
|---|---|---|---|
| UX-004 | Exportação Excel e PDF | P2 | B |
| UX-008 | Ordenação no servidor | P2 | B |
| SEC-010 | Códigos de recuperação de MFA; MFA obrigatório por perfil | P1 | B |
| SEC-011 | Gestão de sessões pelo usuário | P2 | B |
| SEC-014 | Recuperação de senha por e-mail | P2 | M |
| SEC-015 | Dependabot, `pnpm audit` e SAST no CI | P2 | B |
| OPS-002 | Validar as imagens Docker (primeira execução do CI) | P1 | B |

## Fases 3–7
Itens das seções 7 e 12–23 da especificação, detalhados no início de cada fase: MNT-*, SUP-*, FAT-*, FIN-*, CTL-*, INV-*, POR-*, TEL-*, AI-*.
