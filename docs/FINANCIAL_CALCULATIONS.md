# Cálculos financeiros

> Na Fase 1 existem apenas os utilitários monetários básicos (`packages/shared/src/money.ts`), já testados. Os demais cálculos abaixo são **especificação** para as Fases 4–5 e serão implementados com testes unitários antes de qualquer uso em tela.

## Regras gerais
- **FIN-R01** Tipo decimal (decimal.js com precisão 34; `numeric(18,2)` no banco). Arredondamento HALF_UP em 2 casas **somente** no valor final de cada linha cobrável. Cálculos intermediários sem arredondamento.
- **FIN-R02** Rateio: distribui centavos residuais nas primeiras parcelas, preservando o total (`splitMoney`, testado).
- **FIN-R03** Taxas: armazenar como fração decimal (0,0125 = 1,25% a.m.); converter ano↔mês por equivalência composta: `i_m = (1+i_a)^(1/12) − 1`.

## Proporcionalidade (Fase 4)
`valor = mensalidade × dias_cobrados / dias_do_mês_civil` (base do mês civil, parametrizável para base 30 por contrato). Memória de cálculo registra base, dias e fórmula.

## Franquia e excedente (Fase 4)
`excedente = max(0, uso_medido − franquia_proporcional) × preço_unitário_excedente`, com franquia proporcional ao período medido.

## Engenharia de preços (Fase 4)
Fluxo mensal do **projeto** (sem financiamento): −investimento (aquisição + preparação) em t0; receitas líquidas de tributos; −custos operacionais (manutenção, pneus, seguros, licenciamento, operadores, combustível, logística, administrativas, ociosidade, inadimplência esperada); +valor residual líquido no último período.
- **Não** incluir depreciação no fluxo de caixa (não é saída de caixa); ela entra apenas no efeito fiscal, se aplicável.
- **Não** incluir juros nem amortização no fluxo do projeto: o custo de capital entra pela taxa de desconto (WACC/TMA).
- **Fluxo do acionista:** fluxo do projeto + captação do financiamento − parcelas (juros + amortização), descontado ao custo do capital próprio. Nunca descontar o fluxo do acionista pelo WACC (evita dupla contagem).
- **VPL** = Σ FC_t / (1+i)^t. **TIR**: raiz de VPL(i)=0 por Newton-Raphson com fallback para bisseção; reporta "indefinida" se houver múltiplas trocas de sinal.
- **Payback simples/descontado:** primeiro período com fluxo acumulado ≥ 0, com interpolação linear dentro do mês.
- **Preço mínimo:** mensalidade que zera o VPL do projeto à TMA; **preço recomendado** = preço que atinge a margem desejada.
- Cenários conservador/base/otimista: variam ocupação, valor residual, custos de manutenção e prazo.

## Depreciação (Fase 5)
Gerencial linear: `(custo − valor residual) / vida útil em meses`, a partir do mês seguinte à disponibilização. Contábil/fiscal: parametrizada à parte (validação contábil necessária).

## DRE gerencial por ativo (Fase 4/5)
Estrutura da seção 17 da especificação. Competência como padrão; visão de caixa separada. Rateios por regra versionada (base: horas locadas, receita ou quantidade de ativos), auditáveis e com fechamento mensal.

## Casos de teste obrigatórios (antes da implementação)
VPL/TIR contra valores de referência calculados em planilha; payback com fluxo negativo intermediário; proporcionalidade em fevereiro e em anos bissextos; rateio de 0,01 em 3 partes; excedente com devolução no meio do mês; financiamento SAC × Price.
