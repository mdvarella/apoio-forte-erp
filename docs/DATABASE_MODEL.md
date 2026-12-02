# Modelo de banco de dados

Fonte da verdade: `apps/api/prisma/schema.prisma` + migrations em `apps/api/prisma/migrations`.

## Convenções
- PK `uuid`; tabelas snake_case no plural; datas `timestamptz(3)`.
- `organization_id` em toda entidade de negócio; `version` para controle otimista.
- Inativação (`active`, `deactivated_at`) em vez de exclusão; `created_by_id`/`updated_by_id` em cadastros.
- Dinheiro (a partir da Fase 2): `numeric(18,2)`; quantidades e horímetros: `numeric(14,3)`.

## ERD — Fase 1

```mermaid
erDiagram
  organizations ||--o{ companies : possui
  organizations ||--o{ branches : possui
  organizations ||--o{ users : possui
  organizations ||--o{ roles : define
  organizations ||--o{ audit_logs : registra
  companies ||--o{ branches : tem
  users ||--o{ user_roles : recebe
  roles ||--o{ user_roles : atribuido
  companies |o--o{ user_roles : escopo
  branches |o--o{ user_roles : escopo
  roles ||--o{ role_permissions : concede
  permissions ||--o{ role_permissions : em
  users ||--o{ sessions : abre
```

## Restrições e proteções
| Objeto | Proteção |
|---|---|
| `companies` | `UNIQUE(organization_id, cnpj)`; `CHECK cnpj ~ '^[0-9]{14}$'`; trigger bloqueia DELETE |
| `branches` | `UNIQUE(company_id, code)`; CHECK de CNPJ; trigger bloqueia DELETE |
| `users` | `UNIQUE(email)`; trigger bloqueia DELETE |
| `user_roles` | `CHECK (branch_id IS NULL OR company_id IS NOT NULL)` |
| `sessions` | `UNIQUE(refresh_token_hash)` (SHA-256) |
| `audit_logs` | trigger bloqueia UPDATE e DELETE (append-only) |
| Índices | `(organization_id, active)`; `audit_logs(organization_id, created_at desc)`; GIN trigram em `companies.trade_name`, `users.name` |

## Modelo-alvo (Fases 2–7)
Entidades previstas na seção 24 da especificação, agrupadas por módulo:
- **Cadastros:** customers, suppliers, employees, operators, drivers, projects (obras), cost_centers, asset_categories (com esquema JSON de campos dinâmicos), asset_models.
- **Ativos:** assets (estado físico, comercial e mecânico em colunas separadas), asset_components, asset_documents, asset_status_history, asset_movements, asset_meter_readings, asset_telemetry (particionada por mês).
- **Disponibilidade:** asset_reservations com `tstzrange` + `EXCLUDE USING gist (asset_id WITH =, period WITH &&) WHERE status = 'CONFIRMED'`, garantindo no banco a ausência de reservas confirmadas conflitantes; asset_allocations.
- **Comercial/contratos:** opportunities, proposals, proposal_items, rental_contracts, contract_versions (imutáveis após assinatura), contract_items, contract_amendments, contract_adjustments.
- **Medição/faturamento:** contract_measurements, measurement_items (memória de cálculo em JSON + `idempotency_key` único), billing_rules, invoices, invoice_items.
- **Financeiro:** accounts_receivable, accounts_payable, payments, bank_accounts, financial_transactions, financing_contracts, financing_installments.
- **Manutenção/suprimentos:** maintenance_plans, maintenance_orders, maintenance_items, purchase_requests, purchase_orders, inventory_items, inventory_movements.
- **Controladoria/investimentos:** depreciation_records, investment_projects, períodos gerenciais com fechamento/reabertura.
- **Governança:** approval_workflows, approval_requests, notifications, attachments (metadados; binário no S3).

## Política de retenção (proposta, sujeita a validação jurídica/LGPD)
| Dado | Retenção | Observação |
|---|---|---|
| audit_logs | 10 anos | Particionar por ano a partir de 10 milhões de linhas |
| sessions | 90 dias após expiração | Expurgo por job (Fase 3) |
| Dados pessoais de usuários inativos | Enquanto houver obrigação legal | Anonimização sob solicitação, preservando a trilha |
| Documentos fiscais e contratuais | ≥ 5 anos (prazo prescricional/fiscal) | Validar com o contador |
