# Diretrizes de UX/UI

## Paleta (tokens em `apps/web/src/app/globals.css`)
| Token | Cor | Uso |
|---|---|---|
| navy | #0B1F33 | Menu lateral, áreas institucionais |
| corporate / primary | #164B73 (claro) · #2563A8 (escuro) | Ações primárias, links, foco |
| industrial | #F59E0B | Destaques e marca (não usar como fundo de texto branco) |
| graphite | #1F2937 | Texto forte |
| cinza claro | #F3F4F6 | Fundo da aplicação (modo claro) |
| ok | #16A34A | Indicação de sucesso (texto: green-800/green-300 para contraste) |
| alert | #DC2626 | Erros e ações destrutivas (texto em badges: red-800/red-300) |

Todas as combinações de texto atendem **4,5:1** (WCAG AA), verificado por axe nos testes E2E, incluindo o modo escuro.

## Padrões de tela
- **Shell:** menu lateral recolhível (Ctrl+B), módulos numerados 01–16; módulos futuros desabilitados com a fase prevista.
- **Cabeçalho:** breadcrumbs, pesquisa global (Ctrl+K), indicador de DEMONSTRAÇÃO, tema e menu do usuário.
- **Páginas de lista:** título + estrela de favorito + ação primária à direita; tabela padrão (busca, "mostrar inativos", colunas, CSV, paginação).
- **Formulários:** em diálogo para cadastros curtos; rótulos visíveis, `*` para obrigatórios, erro abaixo do campo (`role="alert"`), validação idêntica à da API (Zod compartilhado).
- **Ações destrutivas:** inativação com confirmação; não existe "excluir".
- **Estados:** carregando, vazio, erro e "acesso não autorizado" sempre explícitos.
- **Indicadores:** cada KPI exibe definição e fonte de dados.

## Acessibilidade
Link "pular para o conteúdo", foco visível, `aria-current` no menu, `aria-sort` nas tabelas, ícones decorativos com `aria-hidden`, botões de ícone com `aria-label`, respeito a `prefers-reduced-motion`.

## Celular e iPhone
- Instalável pela Tela de Início (ícone "AF", nome "Apoio Forte", abre em tela cheia em `/dashboard`).
- Campos com fonte ≥ 16 px em telas pequenas (evita o zoom automático do Safari).
- Altura `dvh` (considera a barra de endereço do Safari) e áreas seguras no rodapé e nas laterais.
- Toda tela deve caber em 393 px de largura sem rolagem horizontal da página (tabelas rolam dentro do próprio contêiner).

## Pendências
Exportação Excel/PDF (UX-004), dashboard personalizável (UX-005), central de notificações (UX-006, depende do módulo de notificações), filtros avançados por coluna (UX-007) e ordenação no servidor (UX-008).
