// ============================================================================
// APOIO FORTE ERP — Infraestrutura Azure (um ambiente por resource group)
//
// Rede privada (VNet) com:
//   - Azure Container Apps: "web" (público, HTTPS) e "api" (somente interno)
//   - Azure Database for PostgreSQL Flexible Server sem acesso público (sub-rede delegada + DNS privado)
// Segredos no Azure Key Vault, lidos pelos apps via identidade gerenciada (nenhuma senha no código ou no GitHub).
// Imagens no Azure Container Registry, baixadas via identidade gerenciada.
//
// Implantação em duas etapas (ver .github/workflows/deploy-azure.yml):
//   1) deployApps=false → base (rede, banco, cofre, registro, ambiente)
//   2) deployApps=true  → aplicativos com as imagens publicadas
// ============================================================================

targetScope = 'resourceGroup'

@description('Ambiente: hml (homologação) ou prd (produção).')
@allowed(['hml', 'prd'])
param env string

@description('Região. Padrão: a do resource group (recomendado: brazilsouth).')
param location string = resourceGroup().location

@description('Object ID da service principal do GitHub Actions (recebe acesso de escrita ao cofre e ao registro).')
param deployerPrincipalId string

@description('Senha do administrador do PostgreSQL (vinda do Key Vault ou gerada no primeiro deploy).')
@secure()
param pgAdminPassword string

@description('false = somente a base; true = base + aplicativos.')
param deployApps bool = false

@description('Imagem da API (ex.: <registro>.azurecr.io/apoio-forte-api:<sha>).')
param apiImage string = ''

@description('Imagem do site (ex.: <registro>.azurecr.io/apoio-forte-web:<sha>).')
param webImage string = ''

@description('E-mail do primeiro administrador (usado pelo job de carga inicial).')
param seedAdminEmail string = ''

@description('Criar a organização de DEMONSTRAÇÃO no job de carga inicial (somente homologação).')
param seedDemo bool = false

@description('Domínio público do sistema (ex.: erp.apoioforte.com.br). Vazio = endereço padrão do Azure.')
param publicHostname string = ''

@description('Aceitar tráfego do site SOMENTE a partir do Cloudflare (ativar após configurar o DNS no Cloudflare).')
param cloudflareOnly bool = false

@description('Faixas IPv4 do Cloudflare. Conferir em https://www.cloudflare.com/ips-v4 antes de ativar cloudflareOnly.')
param cloudflareIpv4 array = [
  '173.245.48.0/20'
  '103.21.244.0/22'
  '103.22.200.0/22'
  '103.31.4.0/22'
  '141.101.64.0/18'
  '108.162.192.0/18'
  '190.93.240.0/20'
  '188.114.96.0/20'
  '197.234.240.0/22'
  '198.41.128.0/17'
  '162.158.0.0/15'
  '104.16.0.0/13'
  '104.24.0.0/14'
  '172.64.0.0/13'
  '131.0.72.0/22'
]

var isPrd = env == 'prd'
var suffix = uniqueString(resourceGroup().id)
var prefix = 'af-${env}'
var tags = {
  sistema: 'apoio-forte-erp'
  ambiente: env
}

// Papéis internos do Azure (IDs fixos e públicos)
var roleAcrPull = '7f951dda-4ed3-4680-a7ca-43fe172d538d'
var roleAcrPush = '8311e382-0749-4cb8-b61a-304f252e45ec'
var roleKvSecretsUser = '4633458b-17de-408a-b874-0445c86b69e6'
var roleKvSecretsOfficer = 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7'

// ---------------------------------------------------------------------------
// Observabilidade
// ---------------------------------------------------------------------------
resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${prefix}-logs'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: isPrd ? 90 : 30
    workspaceCapping: { dailyQuotaGb: isPrd ? 5 : 1 }
  }
}

// ---------------------------------------------------------------------------
// Identidade dos aplicativos
// ---------------------------------------------------------------------------
resource appIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${prefix}-apps-id'
  location: location
  tags: tags
}

// ---------------------------------------------------------------------------
// Registro de imagens
// ---------------------------------------------------------------------------
resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: 'afacr${env}${suffix}'
  location: location
  tags: tags
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: false }
}

resource acrPullApps 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, appIdentity.id, roleAcrPull)
  scope: acr
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleAcrPull)
    principalId: appIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource acrPushDeployer 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, deployerPrincipalId, roleAcrPush)
  scope: acr
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleAcrPush)
    principalId: deployerPrincipalId
    principalType: 'ServicePrincipal'
  }
}

// ---------------------------------------------------------------------------
// Cofre de segredos
// ---------------------------------------------------------------------------
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'af-${env}-kv-${take(suffix, 8)}'
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: isPrd ? true : null
    publicNetworkAccess: 'Enabled'
  }
}

resource kvUserApps 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, appIdentity.id, roleKvSecretsUser)
  scope: kv
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleKvSecretsUser)
    principalId: appIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource kvOfficerDeployer 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, deployerPrincipalId, roleKvSecretsOfficer)
  scope: kv
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleKvSecretsOfficer)
    principalId: deployerPrincipalId
    principalType: 'ServicePrincipal'
  }
}

// ---------------------------------------------------------------------------
// Rede privada
// ---------------------------------------------------------------------------
resource vnet 'Microsoft.Network/virtualNetworks@2023-11-01' = {
  name: '${prefix}-vnet'
  location: location
  tags: tags
  properties: {
    addressSpace: { addressPrefixes: ['10.20.0.0/16'] }
    subnets: [
      {
        name: 'apps'
        properties: {
          addressPrefix: '10.20.0.0/23'
          delegations: [{ name: 'aca', properties: { serviceName: 'Microsoft.App/environments' } }]
        }
      }
      {
        name: 'postgres'
        properties: {
          addressPrefix: '10.20.2.0/28'
          delegations: [{ name: 'pg', properties: { serviceName: 'Microsoft.DBforPostgreSQL/flexibleServers' } }]
        }
      }
    ]
  }
}

var pgName = 'af-${env}-pg-${take(suffix, 8)}'

resource pgDns 'Microsoft.Network/privateDnsZones@2020-06-01' = {
  name: '${pgName}.private.postgres.database.azure.com'
  location: 'global'
  tags: tags
}

resource pgDnsLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2020-06-01' = {
  parent: pgDns
  name: '${prefix}-vnet-link'
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: { id: vnet.id }
  }
}

// ---------------------------------------------------------------------------
// Banco de dados (sem acesso público)
// ---------------------------------------------------------------------------
resource pg 'Microsoft.DBforPostgreSQL/flexibleServers@2022-12-01' = {
  name: pgName
  location: location
  tags: tags
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    version: '16'
    administratorLogin: 'afadmin'
    administratorLoginPassword: pgAdminPassword
    // Crescimento automático do armazenamento: habilitar no portal ou em versão de API mais nova (ver DEPLOYMENT.md).
    storage: { storageSizeGB: 32 }
    backup: { backupRetentionDays: isPrd ? 14 : 7, geoRedundantBackup: 'Disabled' }
    highAvailability: { mode: 'Disabled' }
    network: {
      delegatedSubnetResourceId: '${vnet.id}/subnets/postgres'
      privateDnsZoneArmResourceId: pgDns.id
    }
  }
  dependsOn: [pgDnsLink]
}

resource pgDatabase 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2022-12-01' = {
  parent: pg
  name: 'apoioforte'
  properties: { charset: 'UTF8', collation: 'en_US.utf8' }
}

// A migration inicial usa a extensão pg_trgm (busca textual); no Azure ela precisa ser liberada.
resource pgExtensions 'Microsoft.DBforPostgreSQL/flexibleServers/configurations@2022-12-01' = {
  parent: pg
  name: 'azure.extensions'
  properties: { value: 'PG_TRGM', source: 'user-override' }
  dependsOn: [pgDatabase]
}

// ---------------------------------------------------------------------------
// Ambiente dos aplicativos
// ---------------------------------------------------------------------------
resource appsEnv 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${prefix}-env'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
    vnetConfiguration: {
      infrastructureSubnetId: '${vnet.id}/subnets/apps'
      internal: false
    }
    workloadProfiles: [{ name: 'Consumption', workloadProfileType: 'Consumption' }]
  }
}

// ---------------------------------------------------------------------------
// Aplicativos
// ---------------------------------------------------------------------------
var cloudflareRules = [for (cidr, i) in cloudflareIpv4: { name: 'cloudflare-${i}', ipAddressRange: cidr, action: 'Allow' }]
var apiSecretNames = ['database-url', 'jwt-access-secret', 'app-encryption-key']
var jobSecretNames = concat(['database-url', 'seed-admin-password'], seedDemo ? ['seed-demo-password'] : [])

// Proxies entre o usuário e a API: (Cloudflare) → borda do site → site → borda da API.
var apiNetworkEnv = cloudflareOnly
  ? [
      { name: 'CLIENT_IP_HEADER', value: 'cf-connecting-ip' }
      { name: 'TRUST_PROXY_HOPS', value: '3' }
    ]
  : [{ name: 'TRUST_PROXY_HOPS', value: '2' }]

resource api 'Microsoft.App/containerApps@2024-03-01' = if (deployApps) {
  name: '${prefix}-api'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${appIdentity.id}': {} } }
  properties: {
    managedEnvironmentId: appsEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: { external: false, targetPort: 4000, transport: 'http', allowInsecure: false }
      registries: [{ server: acr.properties.loginServer, identity: appIdentity.id }]
      secrets: [for s in apiSecretNames: { name: s, keyVaultUrl: '${kv.properties.vaultUri}secrets/${s}', identity: appIdentity.id }]
    }
    template: {
      containers: [
        {
          name: 'api'
          image: apiImage
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: concat(
            [
              { name: 'NODE_ENV', value: 'production' }
              { name: 'PORT', value: '4000' }
              { name: 'LOG_LEVEL', value: 'info' }
              { name: 'COOKIE_SECURE', value: 'true' }
              { name: 'CORS_ORIGIN', value: empty(publicHostname) ? 'https://localhost' : 'https://${publicHostname}' }
              { name: 'DATABASE_URL', secretRef: 'database-url' }
              { name: 'JWT_ACCESS_SECRET', secretRef: 'jwt-access-secret' }
              { name: 'APP_ENCRYPTION_KEY', secretRef: 'app-encryption-key' }
            ],
            apiNetworkEnv
          )
          probes: [
            { type: 'Startup', tcpSocket: { port: 4000 }, initialDelaySeconds: 5, periodSeconds: 5, failureThreshold: 30 }
            { type: 'Liveness', tcpSocket: { port: 4000 }, periodSeconds: 30 }
            { type: 'Readiness', httpGet: { path: '/api/health', port: 4000 }, periodSeconds: 15, failureThreshold: 3 }
          ]
        }
      ]
      scale: { minReplicas: isPrd ? 1 : 0, maxReplicas: 3 }
    }
  }
  dependsOn: [acrPullApps, kvUserApps, pgExtensions]
}

resource web 'Microsoft.App/containerApps@2024-03-01' = if (deployApps) {
  name: '${prefix}-web'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${appIdentity.id}': {} } }
  properties: {
    managedEnvironmentId: appsEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 3000
        transport: 'http'
        allowInsecure: false
        ipSecurityRestrictions: cloudflareOnly ? cloudflareRules : []
      }
      registries: [{ server: acr.properties.loginServer, identity: appIdentity.id }]
    }
    template: {
      containers: [
        {
          name: 'web'
          image: webImage
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'NODE_ENV', value: 'production' }
            { name: 'API_URL', value: 'https://${api!.properties.configuration.ingress.fqdn}' }
          ]
          probes: [
            { type: 'Startup', tcpSocket: { port: 3000 }, initialDelaySeconds: 3, periodSeconds: 5, failureThreshold: 30 }
            { type: 'Liveness', tcpSocket: { port: 3000 }, periodSeconds: 30 }
          ]
        }
      ]
      scale: { minReplicas: isPrd ? 1 : 0, maxReplicas: 5 }
    }
  }
  dependsOn: [acrPullApps]
}

// Carga inicial (manual): migrations + organização, perfis e administrador (+ demonstração em homologação).
resource bootstrapJob 'Microsoft.App/jobs@2024-03-01' = if (deployApps) {
  name: '${prefix}-bootstrap'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${appIdentity.id}': {} } }
  properties: {
    environmentId: appsEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 900
      replicaRetryLimit: 0
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: [{ server: acr.properties.loginServer, identity: appIdentity.id }]
      secrets: [for s in jobSecretNames: { name: s, keyVaultUrl: '${kv.properties.vaultUri}secrets/${s}', identity: appIdentity.id }]
    }
    template: {
      containers: [
        {
          name: 'bootstrap'
          image: apiImage
          command: ['sh', '-c', 'npx prisma migrate deploy && node dist/cli/bootstrap.js']
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: concat(
            [
              { name: 'NODE_ENV', value: 'production' }
              { name: 'DATABASE_URL', secretRef: 'database-url' }
              { name: 'SEED_ADMIN_EMAIL', value: seedAdminEmail }
              { name: 'SEED_ADMIN_PASSWORD', secretRef: 'seed-admin-password' }
            ],
            seedDemo ? [{ name: 'SEED_DEMO_PASSWORD', secretRef: 'seed-demo-password' }] : []
          )
        }
      ]
    }
  }
  dependsOn: [acrPullApps, kvUserApps, pgExtensions]
}

// ---------------------------------------------------------------------------
// Saídas usadas pelo pipeline
// ---------------------------------------------------------------------------
output acrName string = acr.name
output acrLoginServer string = acr.properties.loginServer
output keyVaultName string = kv.name
output postgresHost string = pg.properties.fullyQualifiedDomainName
output environmentDomain string = appsEnv.properties.defaultDomain
output domainVerificationId string = appsEnv.properties.?customDomainConfiguration.?customDomainVerificationId ?? ''
output webAppName string = '${prefix}-web'
output bootstrapJobName string = '${prefix}-bootstrap'
output webUrl string = deployApps ? 'https://${web!.properties.configuration.ingress.fqdn}' : ''
