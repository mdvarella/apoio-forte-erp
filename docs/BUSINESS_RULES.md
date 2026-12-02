# Regras de negócio

## Gerais
- **BR-GEN-01** Dados financeiros, contratuais, patrimoniais e cadastrais relevantes não são excluídos fisicamente; usa-se inativação, cancelamento, estorno ou versionamento. *Implementado:* triggers no banco para companies/branches/users.
- **BR-GEN-02** Toda informação de negócio pertence a uma organização; acesso entre organizações é proibido e responde 404.
- **BR-GEN-03** Atualizações usam controle otimista (`version`); conflito retorna 409 com orientação para recarregar.
- **BR-GEN-04** Valores monetários: Decimal, arredondamento HALF_UP em 2 casas, rateios preservam o total (centavos residuais nas primeiras parcelas).

## Cadastros
- **BR-CAD-01** CNPJ validado por dígitos verificadores e armazenado somente com dígitos.
- **BR-CAD-02** CNPJ de empresa é único dentro da organização (pode repetir entre organizações, cenário SaaS).
- **BR-CAD-03** Somente perfis com abrangência de organização cadastram/inativam empresas.
- **BR-CAD-04** Empresa só pode ser inativada sem filiais ativas.
- **BR-CAD-05** Código da filial é único por empresa e armazenado em maiúsculas.
- **BR-CAD-06** Não se cadastra filial em empresa inativa; filial só é reativada se a empresa estiver ativa.
- **BR-CAD-07** A empresa de uma filial não pode ser alterada após o cadastro.

## Identidade e acesso
- **BR-IAM-01** Administração de usuários exige permissão com abrangência de organização.
- **BR-IAM-02** Anti-escalonamento: só se atribui perfil (ou concede permissão a perfil) cujas permissões o próprio administrador possui na organização.
- **BR-IAM-03** Abrangência: perfil sem empresa vale para toda a organização; com empresa, para ela e suas filiais; com filial, somente para a filial.
- **BR-IAM-04** O usuário não altera os próprios perfis nem se inativa (segregação de funções).
- **BR-IAM-05** Inativação ou redefinição de senha encerra todas as sessões do usuário.
- **BR-IAM-06** O perfil Administrador é protegido e imutável.

## Segurança
- **SEC-R01** Mensagem de falha de login genérica; tempo de resposta equalizado para e-mail inexistente.
- **SEC-R02** Senha: mínimo 12 caracteres, com maiúscula, minúscula e número; nova senha diferente da atual.
- **SEC-R03** 5 falhas consecutivas bloqueiam a conta por 15 min (parametrizável).
- **SEC-R04** Access token de 15 min; refresh token rotativo de 7 dias, guardado como hash; reuso de token rotacionado revoga todas as sessões do usuário.
- **SEC-R05** Requisições mutáveis autenticadas por cookie exigem `X-Requested-With: XMLHttpRequest`; cookies `HttpOnly` e `SameSite=Strict`.
- **SEC-R06** Permissões verificadas na API em toda requisição, com revogação imediata.
- **SEC-R07** Trilha de auditoria registrada na mesma transação da alteração, sem segredos, imutável.
- **SEC-R08** Segredo MFA cifrado com AES-256-GCM; ativação exige código válido.
- **SEC-R09** Rate limit das rotas de autenticação: 10 requisições/min por IP (parametrizável).

## Regras previstas para as próximas fases (da especificação, a detalhar)
- Ativo: máquina de estados com transições autorizadas; dimensões física, comercial e mecânica separadas (§8).
- Reservas: sem conflito de reservas confirmadas, com bloqueio de concorrência no banco (constraint de exclusão por intervalo) (§9).
- Contratos assinados imutáveis; alterações somente por aditivo/versão (§10).
- Proposta abaixo do preço mínimo exige alçada e justificativa (§11).
- Faturamento idempotente, sem cobrança duplicada, com memória de cálculo; períodos fechados não se alteram silenciosamente (§12).
- Regras fiscais versionadas por vigência e validadas por profissional (§13).
- IA não determina responsabilidade nem gera cobrança sem revisão humana (§15, §23).
