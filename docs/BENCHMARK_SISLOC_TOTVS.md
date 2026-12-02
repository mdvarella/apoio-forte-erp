# Benchmark de mercado e matriz DE/PARA

**Data da pesquisa:** 02/12/2026. **Método:** busca em fontes públicas (sites dos fabricantes, catálogos de software, cases publicados). Não houve acesso a demonstrações, manuais restritos ou código proprietário; nenhum material protegido foi copiado.

## Legenda de confiabilidade
- **C — Confirmado:** consta em página oficial do fabricante.
- **T — Terceiros:** consta em catálogos/avaliações de terceiros ou cases (confiabilidade média).
- **NV — Não verificado:** prática usual do mercado, presumida, sem evidência pública encontrada.

## Achados
- **Sisloc:** poucas informações públicas detalhadas. Posicionamento como solução especializada em locação de equipamentos para o mercado brasileiro, com gestão de ativos, contratos e finanças (T). App "Sisloc Services" com rotas de mecânicos externos, apontamento de peças/serviços em ordens de manutenção e checklist de equipamentos (C — App Store).
- **TOTVS Rental:** controle de contratos e manutenção, inventário e escopo da locação, romaneios e movimentação por ativo, ordens de serviço, rentabilidade por locação (C — totvs.com). Separação, checklist de remessa/retorno, substituição, devolução e indenização (C — páginas TOTVS). Manutenção preventiva/corretiva e frotas via módulos da linha Protheus (C). Detalhes de medição e faturamento **não encontrados publicamente** (NV).
- **Internacionais:** RentalMan (Wynne) focado em equipamentos pesados, com rastreamento de ativos, código de barras, faturamento e manutenção (T). Texada integra locação, vendas e serviço (T). Point of Rental com apps móveis de despacho, inspeção, motorista e assinatura eletrônica (C — site do fabricante, material comercial).
- Plataformas de frota (Localiza/Unidas): sem documentação pública de produto de gestão; referência apenas conceitual (NV).

## Matriz DE/PARA (macroprocessos)

| Processo | Sisloc | TOTVS Rental | APOIO FORTE ERP (planejado) | Fase | Oportunidade de melhoria |
|---|---|---|---|---|---|
| Cadastro de ativos/inventário | T | C | Prontuário digital com campos dinâmicos por categoria, QR Code, estados separados (físico/comercial/mecânico) | 2 | Máquina de estados auditável com 3 dimensões |
| Contratos | T | C | Hierarquia Cliente→Contrato→Obra→Item→Patrimônio, versionamento, aditivos | 2 | Contrato assinado imutável; mudanças só por aditivo |
| Remessa/retorno, checklist | C (app) | C | Vistoria mobile-first offline com comparação entrega × devolução | 2/6 | IA sugere avarias sem cobrar automaticamente |
| Substituição/devolução/indenização | NV | C | Substituição com rastreio de período por patrimônio; indenização com aprovação | 2 | Aprovação por alçada |
| Ordens de serviço/manutenção | C (app) | C | OS completa, planos por tempo/horímetro/km, MTBF/MTTR | 3 | Custos de manutenção alimentam DRE por ativo |
| Medição e faturamento | NV | NV | Motor parametrizável, idempotente, com memória de cálculo | 4 | Auditoria de receitas (ativo locado sem faturamento) |
| Rentabilidade | T | C (por locação) | DRE gerencial por ativo, contrato, cliente, filial | 4/5 | Granularidade por ativo como padrão |
| Precificação/viabilidade | NV | NV (há conteúdo editorial) | VPL/TIR/payback, cenários, preço mínimo com alçada | 4 | Fluxo do projeto × acionista, sem dupla contagem |
| Telemetria | NV | NV | Camada agnóstica (ISO 15143-3/AEMP quando suportado) | 6 | Divergência telemetria × medição |
| Portal do cliente | NV | NV | Portal com aprovação de medições | 6 | Reduz ciclo medição→faturamento |
| Mobile | C (app serviços) | NV | PWA operacional, manutenção, comercial e diretoria | 6 | Offline-first |
| IA | NV | NV | FORTE AI com ferramentas controladas e permissões | 7 | Respostas com fonte e período |

## Priorização (resumo)
Prioridade e complexidade por requisito em [BACKLOG.md](BACKLOG.md).

## Fontes consultadas
- https://www.totvs.com/prestadores-de-servicos/totvs-rental/
- https://www.totvs.com/prestadores-de-servicos/
- https://www.totvs.com/case/escad-rental/
- https://portalerp.com/br/noticia/central-geradores-adota-erp-da-totvs-e-sistema-especializado-em-gestao-de-locacoes
- https://apps.apple.com/us/app/id1459905002 (Sisloc Services)
- https://softwarereview.com/sisloc
- https://www.capterra.com/p/130099/RentalMan-ERP/reviews/
- https://www.capterra.com/compare/29074-152403/Point-of-Rental-Software-vs-Texada-Software
- https://www.point-of-rental.com/point-of-rental-vs-rentalman/ (material do fabricante)
- https://slashdot.org/software/p/RentalMan/

**Limitação registrada:** sisloc.com.br e tdn.totvs.com não foram lidos integralmente nesta fase; recomenda-se revisão do benchmark com demonstrações formais antes da Fase 4 (faturamento).
