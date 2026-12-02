# Registro de decisões técnicas (ADR)

| ID | Decisão | Motivo | Alternativas |
|---|---|---|---|
| D-001 | Monólito modular (NestJS) | Exigência da especificação; menor custo operacional | Microsserviços (prematuro) |
| D-002 | Versões fixas de linhas estáveis e conhecidas: NestJS 11, Prisma 6.19, Next 15.5, React 19.1, TypeScript 5.9, Tailwind 4.1, Zod 3.25 | Em 12/2026 já existem majors mais novos (Nest 12, Prisma 7/8 RC, TS 7, Next 16), com mudanças incompatíveis. Priorizou-se estabilidade; a atualização fica para uma janela própria com testes | Usar as "latest" |
| D-003 | pnpm workspaces + pacote `@af/shared` | Regras e validações (Zod) únicas para front e back | Duplicar validação |
| D-004 | Sessões no banco + JWT curto vinculado à sessão | Logout e revogação imediatos; JWT puro não revoga | JWT sem estado; sessão em Redis (fica para escala) |
| D-005 | Cookies httpOnly + proxy de mesma origem no Next | Tokens fora do alcance de JavaScript (XSS); SameSite Strict sem CORS | Token em localStorage |
| D-006 | Isolamento na aplicação agora; RLS como segunda barreira na Fase 2 | Entregar com testes de isolamento; RLS exige contexto por transação | RLS já na Fase 1 |
| D-007 | bcryptjs (JS puro) com custo 12 | Sem dependência nativa no build; argon2id avaliado para o futuro | argon2 (binário nativo) |
| D-008 | Zod em vez de class-validator | Mesmos esquemas no front e no back | class-validator (duplicação) |
| D-009 | Proteções críticas também no banco (triggers, checks) | Defesa em profundidade: vale mesmo contra código com falha | Apenas na aplicação |
| D-010 | URL da API em runtime (route handler), não em `rewrites` | `rewrites` é resolvido no build. Bug encontrado nos E2E: o front apontava para a API errada | Rewrite com build por ambiente |
| D-011 | Filtros de escopo combinados com `AND: []` | Bug encontrado nos testes: `{ id, ...scope }` sobrescrevia o id com o filtro de escopo e retornava outra empresa | — |
| D-012 | E2E em banco novo por execução | Evita operações destrutivas (o Prisma bloqueia reset por agentes de IA); execuções independentes | `migrate reset` |
| D-013 | Painel apenas com indicadores reais | §29: nada ilustrativo; KPIs de frota e receita entram quando houver dados | Mock de gráficos |
| D-015 | PWA antes de app nativo; service worker sem cache de dados (`/api` nunca é armazenado) | Especificação §22; dados autenticados e sensíveis não ficam no aparelho; offline real com sincronização é a Fase 6 | App nativo (App Store) |
| D-016 | Barra de status do iOS no modo "default" (não translúcida) | Evita conteúdo sob o relógio/notch sem ajustes por tela | `black-translucent` + safe-area em todas as telas |
| D-017 | Azure: Container Apps + PostgreSQL Flexible Server em rede privada, Key Vault, ACR, Bicep, GitHub OIDC | A empresa já usa Azure; região Brazil South (LGPD/latência); banco sem acesso público; nenhum segredo no GitHub; API sem exposição externa | Supabase; VPS; App Service |
| D-018 | Cloudflare na frente com Origin CA e restrição de IP do site ao Cloudflare | Evita contornar o WAF e permite confiar no `cf-connecting-ip` | Certificado gerenciado do Azure (validação conflita com o proxy do Cloudflare) |
| D-019 | Senha da demonstração aleatória em ambientes publicados | A senha local está no código; em ambiente na internet daria acesso a qualquer pessoa | Senha fixa |
| D-014 | Redis e MinIO no compose em perfil opcional | Infraestrutura prevista sem fingir uso | Subir sem uso |

## Premissas adotadas (não críticas)
- E-mail de login único global (não por organização), o que simplifica o login SaaS.
- Fuso por empresa; datas armazenadas em UTC.
- Senha mínima de 12 caracteres (acima do usual), em linha com o NIST 800-63B.

## Decisões que exigem validação da APOIO FORTE
Política de alçadas; índices de reajuste; tratamento fiscal por tipo de contrato; política de retenção (LGPD); provedores (fiscal, banco, assinatura, e-mail, telemetria).
