#!/usr/bin/env bash
# ============================================================================
# APOIO FORTE ERP — Configuração única: autoriza o GitHub Actions a publicar no Azure.
#
# Executar no Azure Cloud Shell (Bash): https://shell.azure.com
#   bash setup-github-oidc.sh hml     # homologação
#   bash setup-github-oidc.sh prd     # produção (quando aprovado)
#
# O que faz:
#   1. Registra os provedores de recursos necessários na assinatura.
#   2. Cria o resource group do ambiente (Brazil South).
#   3. Cria uma identidade de aplicativo no Entra ID para o GitHub Actions, com login federado (OIDC):
#      nenhuma senha ou chave é criada ou armazenada no GitHub.
#   4. Concede a essa identidade acesso SOMENTE ao resource group do ambiente:
#      - Contributor (criar e atualizar recursos)
#      - Role Based Access Control Administrator, limitado aos papéis usados pela infraestrutura
#        (AcrPull, AcrPush, Key Vault Secrets User/Officer)
#   5. Mostra os valores a configurar no GitHub (não são segredos).
#
# Requisitos de quem executa: Owner (ou User Access Administrator) na assinatura e permissão
# para criar registros de aplicativo no Entra ID.
# Pode ser executado novamente com segurança (idempotente).
# ============================================================================
set -euo pipefail

ENV="${1:-hml}"
case "$ENV" in
  hml) GH_ENVIRONMENT="homologacao" ;;
  prd) GH_ENVIRONMENT="producao" ;;
  *) echo "Uso: bash setup-github-oidc.sh hml|prd" >&2; exit 1 ;;
esac

REPO="${REPO:-mdvarella/apoio-forte-erp}"
LOCATION="${LOCATION:-brazilsouth}"
RG="${RG:-rg-apoioforte-$ENV}"
APP_NAME="github-apoio-forte-erp-$ENV"

SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
TENANT_ID="$(az account show --query tenantId -o tsv)"
echo "Assinatura: $(az account show --query name -o tsv) ($SUBSCRIPTION_ID)"
echo "Ambiente: $ENV → resource group $RG em $LOCATION; GitHub: $REPO (environment '$GH_ENVIRONMENT')"
read -r -p "Confirma? [s/N] " ok
[[ "$ok" =~ ^[sS]$ ]] || { echo "Cancelado."; exit 1; }

echo "==> 1/5 Registrando provedores de recursos (pode levar alguns minutos)"
for ns in Microsoft.App Microsoft.OperationalInsights Microsoft.ContainerRegistry Microsoft.KeyVault \
          Microsoft.DBforPostgreSQL Microsoft.Network Microsoft.ManagedIdentity; do
  az provider register --namespace "$ns" --wait -o none
done

echo "==> 2/5 Resource group"
az group create -n "$RG" -l "$LOCATION" --tags sistema=apoio-forte-erp ambiente="$ENV" -o none
RG_ID="$(az group show -n "$RG" --query id -o tsv)"

echo "==> 3/5 Identidade do GitHub Actions (Entra ID)"
APP_ID="$(az ad app list --display-name "$APP_NAME" --query '[0].appId' -o tsv)"
if [[ -z "$APP_ID" ]]; then
  APP_ID="$(az ad app create --display-name "$APP_NAME" --query appId -o tsv)"
fi
SP_ID="$(az ad sp list --filter "appId eq '$APP_ID'" --query '[0].id' -o tsv)"
if [[ -z "$SP_ID" ]]; then
  SP_ID="$(az ad sp create --id "$APP_ID" --query id -o tsv)"
fi

SUBJECT="repo:${REPO}:environment:${GH_ENVIRONMENT}"
if ! az ad app federated-credential list --id "$APP_ID" --query "[?subject=='$SUBJECT'] | [0].name" -o tsv | grep -q .; then
  az ad app federated-credential create --id "$APP_ID" --parameters "{
    \"name\": \"github-${GH_ENVIRONMENT}\",
    \"issuer\": \"https://token.actions.githubusercontent.com\",
    \"subject\": \"${SUBJECT}\",
    \"audiences\": [\"api://AzureADTokenExchange\"],
    \"description\": \"GitHub Actions ${REPO} (${GH_ENVIRONMENT})\"
  }" -o none
fi

echo "==> 4/5 Permissões (somente no resource group $RG)"
assign() {
  local role="$1"; shift
  if ! az role assignment list --assignee "$SP_ID" --scope "$RG_ID" --role "$role" --query '[0].id' -o tsv | grep -q .; then
    # A identidade recém-criada pode levar alguns segundos para aparecer no diretório.
    for _ in 1 2 3 4 5 6; do
      if az role assignment create --assignee-object-id "$SP_ID" --assignee-principal-type ServicePrincipal \
           --role "$role" --scope "$RG_ID" "$@" -o none 2>/dev/null; then return 0; fi
      sleep 10
    done
    echo "Falha ao atribuir o papel '$role'." >&2; return 1
  fi
}
assign "Contributor"
# Delegação restrita: só pode conceder estes quatro papéis (AcrPull, AcrPush, Key Vault Secrets User e Officer).
CONDITION="((!(ActionMatches{'Microsoft.Authorization/roleAssignments/write'})) OR (@Request[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {7f951dda-4ed3-4680-a7ca-43fe172d538d, 8311e382-0749-4cb8-b61a-304f252e45ec, 4633458b-17de-408a-b874-0445c86b69e6, b86a8fe4-44ce-4948-aee5-eccb2c155cd7})) AND ((!(ActionMatches{'Microsoft.Authorization/roleAssignments/delete'})) OR (@Resource[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {7f951dda-4ed3-4680-a7ca-43fe172d538d, 8311e382-0749-4cb8-b61a-304f252e45ec, 4633458b-17de-408a-b874-0445c86b69e6, b86a8fe4-44ce-4948-aee5-eccb2c155cd7}))"
assign "Role Based Access Control Administrator" --condition "$CONDITION" --condition-version "2.0"

echo "==> 5/5 Pronto. Configure no GitHub (Settings → Environments → $GH_ENVIRONMENT → Environment variables):"
cat <<EOF

  AZURE_CLIENT_ID            = $APP_ID
  AZURE_TENANT_ID            = $TENANT_ID
  AZURE_SUBSCRIPTION_ID      = $SUBSCRIPTION_ID
  AZURE_RESOURCE_GROUP       = $RG
  AZURE_DEPLOYER_OBJECT_ID   = $SP_ID
  AF_ENV                     = $ENV

Esses valores NÃO são segredos (identificam a assinatura e a identidade; o acesso depende do login federado).
EOF
