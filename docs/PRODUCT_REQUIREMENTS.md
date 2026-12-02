# Requisitos de produto (PRD)

## Visão
Um ERP de locação em que cada ativo é tratado como um negócio: do investimento à venda, com receita, custos e resultado rastreáveis até o patrimônio.

## Personas
| Persona | Necessidade principal | Perfil |
|---|---|---|
| Diretoria | Rentabilidade, caixa, endividamento, CAPEX | DIRETOR |
| Comercial | Disponibilidade real, proposta rápida com preço mínimo | COMERCIAL |
| Operação/logística | Agenda de entregas/retiradas, vistoria no campo | OPERACIONAL |
| Manutenção | OS, planos preventivos, liberação de ativos | MANUTENCAO |
| Financeiro | Faturamento sem perdas, cobrança, conciliação | FINANCEIRO |
| Controladoria | DRE por ativo/contrato, fechamento mensal | CONTROLADORIA |
| Auditoria | Rastreabilidade e evidências | AUDITOR |
| Cliente | Medições, faturas e solicitações pelo portal | CLIENTE |

## Objetivos mensuráveis (a validar com a diretoria)
- Zero ativo locado sem faturamento ao final do mês (auditoria de receitas).
- Ciclo medição → faturamento ≤ 3 dias úteis.
- 100% das alterações relevantes com trilha de auditoria.
- DRE por ativo disponível até o 5º dia útil após o fechamento.

## Critérios de aceite do MVP (seção 31 da especificação)
Fluxo de 21 passos, do cadastro de empresa à liberação da máquina após a devolução. Situação por passo:

| # | Passo | Fase | Status |
|---|---|---|---|
| 1 | Cadastrar empresa e filial | 1 | **Concluído** |
| 2 | Cadastrar cliente | 2 | Planejado |
| 3 | Cadastrar máquina | 2 | Planejado |
| 4 | Consultar disponibilidade | 2 | Planejado |
| 5–6 | Elaborar e aprovar proposta | 2 | Planejado |
| 7–8 | Gerar contrato e reservar máquina | 2 | Planejado |
| 9–10 | Vistoria de entrega e mobilização | 2 | Planejado |
| 11 | Registrar utilização | 2/3 | Planejado |
| 12–13 | Gerar e aprovar medição | 4 | Planejado |
| 14–16 | Faturamento gerencial, contas a receber, recebimento | 4 | Planejado |
| 17 | Custos de manutenção | 3 | Planejado |
| 18 | Rentabilidade do ativo | 4 | Planejado |
| 19–21 | Devolução, vistoria de retorno, liberação | 2 | Planejado |

Transversais ao MVP (permissões, validações, auditoria, persistência): **base concluída na Fase 1**.

## Requisitos não funcionais
| Código | Requisito | Meta |
|---|---|---|
| RNF-01 | Disponibilidade | 99,5% mensal (produção) |
| RNF-02 | Latência p95 de leitura | < 400 ms com 50 mil ativos (a comprovar em teste de carga) |
| RNF-03 | Acessibilidade | WCAG 2.1 AA (verificado por axe nos E2E) |
| RNF-04 | Responsividade | desktop, tablet e celular |
| RNF-05 | Segurança | OWASP ASVS nível 2 como referência |
| RNF-06 | Recuperação | RPO ≤ 15 min, RTO ≤ 4 h (a validar) |
| RNF-07 | Idioma/moeda | pt-BR, BRL |
