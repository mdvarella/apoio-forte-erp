# Integrações

Princípio: cada integração é uma **porta** (interface TypeScript) com adaptadores. Em desenvolvimento, só adaptadores **simulados**, com o rótulo "SIMULAÇÃO" na interface e nos dados. Nenhuma integração fictícia é apresentada como operacional.

| Integração | Fase | Situação | Observações |
|---|---|---|---|
| Swagger/OpenAPI | 1 | **Ativo** | `/api/docs` |
| Fiscal (NF-e, NFS-e) via provedor homologado | 4 | Não iniciado | Exige escolha de provedor, certificado A1, homologação e **autorização expressa**. Regras por vigência; validar com o contador a tributação de locação pura × serviço × mão de obra, além de CBS/IBS (reforma tributária) |
| Importação de XML de NF-e (compras) | 3 | Não iniciado | — |
| Bancos: boletos, PIX, CNAB 240/400, conciliação (OFX/API) | 4 | Não iniciado | Credenciais reais somente com autorização |
| Assinatura eletrônica | 2/6 | Não iniciado | Provedor a definir |
| Telemetria/GPS (ISO 15143-3/AEMP; Caterpillar, Komatsu, John Deere, Volvo, JCB) | 6 | Não iniciado | Registrar origem, qualidade e data de cada leitura |
| Contabilidade (exportação de lançamentos) | 6 | Não iniciado | Layout a definir com o contador |
| RH (operadores, horas) | 6 | Não iniciado | — |
| E-mail transacional | 2 | Não iniciado | Recuperação de senha e notificações |
| Armazenamento S3 (anexos, fotos) | 2 | Infra preparada (MinIO no compose, perfil `full`) | URLs assinadas e verificação de tipo/tamanho |
| IA (FORTE AI) | 7 | Não iniciado | Ferramentas controladas, sem SQL arbitrário, com permissões do usuário |
