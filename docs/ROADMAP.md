# Roadmap

| Fase | Entregas | Situação |
|---|---|---|
| 0 — Planejamento | Benchmark, arquitetura, modelagem, requisitos, regras, backlog, critérios de aceite | **Concluída** |
| 1 — Fundação | Monorepo, banco, Docker, CI, autenticação/MFA, usuários, empresas, filiais, permissões com escopo, layout, design system, auditoria | **Concluída** |
| 2 — Núcleo da locação | Clientes/obras/centros de custo, categorias com campos dinâmicos, ativos (prontuário e máquina de estados), disponibilidade/reservas (Gantt), CRM e propostas, contratos versionados, mobilização, vistoria mobile e devolução | Próxima |
| 3 — Operação | Manutenção (OS, planos, MTBF/MTTR), compras, estoque, logística, horímetro/km, operadores, compliance NR-11/NR-12, filas (BullMQ) | Planejada |
| 4 — Financeiro | Medição e faturamento, contas a pagar e a receber, fluxo de caixa, precificação/viabilidade, DRE por ativo, integração fiscal | Planejada |
| 5 — Estratégico | CAPEX, financiamentos, TIR/VPL/ROI, renovação de frota, auditoria de receitas, dashboard executivo | Planejada |
| 6 — Integrações e mobilidade | Portal do cliente, PWA offline, telemetria, bancos, assinatura eletrônica, contabilidade | Planejada |
| 7 — IA | FORTE AI, previsão de demanda, anomalias, manutenção preditiva | Planejada |

Ordem interna recomendada da Fase 2 (fatias verticais testáveis): (1) clientes, obras e centros de custo → (2) categorias, modelos e ativos com máquina de estados → (3) reservas com constraint de exclusão e teste concorrente → (4) propostas com aprovação → (5) contratos e itens → (6) vistoria e mobilização → (7) devolução e liberação.
