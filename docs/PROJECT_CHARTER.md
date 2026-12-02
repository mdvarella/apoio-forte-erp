# Termo de abertura do projeto — APOIO FORTE ERP

| Item | Definição |
|---|---|
| Empresa | APOIO FORTE |
| Sistema | APOIO FORTE ERP |
| Slogan (provisório) | Força para mover grandes projetos. |
| Objetivo | Plataforma web integrada de gestão de locação de veículos, máquinas e equipamentos, com rentabilidade individual por ativo, governança e preparo para comercialização SaaS. |

## Segmentos atendidos
Veículos leves, caminhonetes, utilitários, caminhões, caminhões Munck, máquinas pesadas, equipamentos industriais, de construção civil, de infraestrutura e do setor elétrico, com ou sem operador, e gestão/terceirização de frotas.

## Clientes do sistema
Clientes corporativos, concessionárias, construtoras, indústrias, empresas de infraestrutura, órgãos públicos e empresas do mesmo grupo econômico (intercompany).

## Diferenciais pretendidos
1. **DRE gerencial por ativo** (seção 17 da especificação) como eixo central.
2. **Auditoria inteligente de receitas**: ativos locados sem faturamento, reajustes esquecidos, excedentes não cobrados.
3. **Engenharia de preços** com VPL/TIR/payback e separação entre fluxo do projeto e do acionista.
4. Governança: aprovações por alçada, trilha de auditoria imutável e segregação de funções.

## Escopo por fase
Ver [ROADMAP.md](ROADMAP.md). Fases 0 e 1 concluídas neste ciclo.

## Fora de escopo (até autorização expressa)
- Emissão fiscal real (NF-e/NFS-e) sem homologação, credenciais válidas e autorização.
- Contratação de serviços externos pagos e uso de credenciais reais.
- Implantação em produção.

## Premissas
- Monólito modular (NestJS) com evolução para extração de serviços apenas se houver necessidade comprovada.
- Operação em pt-BR, BRL, fuso configurável por empresa (padrão America/Sao_Paulo).
- Capacidade para dezenas de milhares de ativos é **meta de arquitetura**, não capacidade comprovada; depende de testes de carga (Fase 2+).

## Partes interessadas e validações pendentes
| Tema | Quem valida | Situação |
|---|---|---|
| Regras fiscais de locação (locação pura × serviço × mão de obra) | Contador/consultor fiscal | Pendente — Fase 4 |
| Política de alçadas de aprovação | Diretoria | Pendente — Fase 2 |
| Política de retenção de dados (LGPD) | Jurídico/DPO | Pendente — ver SECURITY.md |
| Índices de reajuste contratuais usados | Comercial/Jurídico | Pendente — Fase 2 |
