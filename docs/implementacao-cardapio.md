# Integração dos modais de cardápio

Data: 14/09/2026.

## O que foi implementado

- Abertura de Nova Refeição, detalhes do card e edição pelo mesmo formulário.
- Fechamento por X, Cancelar, clique no fundo e Escape.
- Transições de opacidade e deslocamento de 200 ms, respeitando movimento reduzido.
- Bloqueio da rolagem e interação com o fundo, foco no diálogo, Tab/Shift+Tab circular e devolução do foco ao fechar.
- Confirmação de descarte quando o formulário contém alterações não salvas.
- Cadastro e atualização com ID estável, grade semanal, contador e estados vazios derivados dos registros salvos.
- Atualização dos totais nutricionais durante o preenchimento. Distribuição dos macronutrientes calculada em gramas, não como percentual calórico.
- Persistência local versionada, sem dependência de backend.
- Mensagens de validação, falhas de carregamento e gravação, opção de tentar novamente e preservação do formulário em caso de erro.
- Limpeza dos eventos, requisições e modais na saída da página pela SPA.

## Como usar

1. Sirva a raiz do projeto por HTTP, por exemplo com `python3 -m http.server 8765 --bind 127.0.0.1`.
2. Abra `http://127.0.0.1:8765/views/html/nutri/cardapio.html` ou entre no cardápio pela navegação do dashboard.
3. Clique em **Nova Refeição** e selecione dia e tipo. A data completa aparecerá no formulário.
4. Preencha pelo menos um alimento. Para cada alimento utilizado, informe nome e os quatro valores nutricionais; zero é aceito.
5. Clique em **Cadastrar refeição**. O card aparecerá no dia correspondente.
6. Clique no card para consultar os detalhes e em **Editar** para alterar o registro.
7. **Salvar alterações** atualiza o mesmo registro. Alterar o dia reposiciona o card.
8. Fechar sem salvar preserva os dados anteriores; se houver mudanças, será solicitada confirmação de descarte.

## Organização dos arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `assets/js/components/modal.js` | Ciclo de abertura/fechamento, teclado, foco, isolamento do fundo e limpeza. |
| `assets/js/pages/cardapio.js` | Carregamento dos fragmentos, formulário, validação visual, totais, detalhes e renderização. |
| `models/modelCardapio.js` | Validação dos registros e operações `listar`, `buscar` e `salvar`; atualização pelo ID. |
| `views/html/modals/cardapio-form.html` | Formulário reutilizado nos modos de criação e edição. |
| `views/html/modals/cardapio-editar.html` | Apresentação dos detalhes e entrada para edição. |
| `views/html/nutri/cardapio.html` | Grade inicialmente vazia, ações e feedback do carregamento. |
| `assets/css/components/modal.css` | Transições, diálogo responsivo e botões dos modais. |
| `assets/css/pages/cardapio.css` | Painel nutricional, detalhes e erros. |
| `assets/css/main.css` | Importação do componente de modal. |
| `assets/js/components/spaNavigation.js` | Rota inicial baseada na página acessada, quando não há hash. |
| `tests/cardapio.html` e `tests/cardapio.test.js` | Testes executáveis diretamente no navegador, sem npm. |

Foram reaproveitados a grade e os cards, os dois layouts de modal, os utilitários de semana e ano, as variáveis visuais e o ciclo `enter(container)` da navegação. O formulário deixou de incluir outro `main` e outro script principal; os atributos de fechamento não duplicam IDs. Os lanches da tarde e da noite agora têm códigos distintos (`lanche` e `jantar`).

## Dados e regras

Chave de armazenamento: `sara.cardapio.v1`. O documento contém `version: 1` e uma lista `refeicoes`.

Cada refeição contém `id`, `data` no formato `YYYY-MM-DD`, `tipo` e `componentes`. Cada componente possui `nome`, `carb`, `prot`, `lip` e `kcal`. Os totais são derivados, evitando manter cópias inconsistentes.

- Datas válidas de segunda a sábado.
- Uma refeição por data e tipo. Uma edição ignora o próprio ID na checagem de duplicidade.
- Pelo menos um alimento; se utilizado, nome com até 120 caracteres e todos os valores nutricionais preenchidos.
- Números finitos e não negativos; campos de macronutrientes aceitam passos de 0,1 e calorias passos de 1, conforme o formulário existente.
- Um componente completamente vazio é omitido.
- Dados persistidos são validados antes de permitir uma gravação. Conteúdo corrompido não é apagado ou substituído automaticamente.
- Nomes são inseridos na interface como texto, sem executar HTML fornecido pelo usuário.

## Testes realizados

Chrome headless com perfil temporário, servidor HTTP local e 11 grupos de testes. Todos passaram tanto na execução padrão quanto em janela pequena com preferência por movimento reduzido.

1. Cadastro, recuperação, totais e atualização preservando o ID.
2. Duplicidade, data inexistente, domingo, números negativos e registro ausente.
3. Dados corrompidos, acesso bloqueado e falha de gravação no modelo.
4. Montagem única, IDs únicos, grade vazia, abertura e validação do formulário vazio.
5. Cadastro persistido e apresentação segura de nomes contendo marcação HTML.
6. Edição, mudança de dia e recálculo dos totais sem criar outro registro.
7. Recusa/aceitação de descarte, preservação do original e restauração do foco.
8. Duplicidade e falha de gravação na interface, preservando o formulário.
9. Tab/Shift+Tab, Escape, limites do diálogo na janela e limpeza ao sair e retornar.
10. Falha no carregamento dos fragmentos e recuperação pelo botão de nova tentativa.
11. Navegação SPA real em iframe: acesso direto, saída com modal aberto e retorno sem duplicação.

Também foi executado `git diff --check`, sem erros de whitespace. A inspeção geométrica automatizada não substitui uma avaliação visual humana da fluidez nem testes em aparelhos físicos e leitores de tela.

### Reexecutar

Com o servidor local ativo, abra `/tests/cardapio.html` em um perfil de navegador separado e verifique `TOTAL: 11 testes passaram.`. O teste salva o conteúdo anterior da chave e o restaura ao terminar, mas usa armazenamento temporário durante a execução; não mantenha abas do cardápio com dados de trabalho abertas no mesmo perfil durante os testes.

Não foi adicionada dependência de Node/npm; esses executáveis não estavam disponíveis no ambiente de execução.

## Limites e próximos passos

- Os registros existem apenas neste navegador/origem; não são compartilhados com outras pessoas ou dispositivos.
- A interface trabalha com a semana atual. Os filtros de mês, ano, turma e curso, que antes não possuíam comportamento, estão desabilitados com indicação dessa limitação. A navegação entre semanas exige uma etapa própria.
- Os cards demonstrativos foram retirados da grade funcional: não representavam registros completos que pudessem ser editados.
- Não foram implementados exclusão, autenticação de API ou backend.
- A atualização por outra aba atualiza a grade; edição simultânea do mesmo registro ainda não possui controle de versões. A última gravação pode prevalecer.
- Sair da página descarta o formulário em andamento e limpa o modal; a confirmação de descarte desta entrega cobre as ações de fechamento do modal.
- A confirmação usa o diálogo nativo do navegador.

Para integração futura, substituir a persistência do modelo por um serviço de API (listar, consultar, criar e atualizar). A página precisará aguardar essas operações assíncronas antes de indicar sucesso; o backend deverá repetir as validações, verificar permissões e implementar controle de concorrência.

## Preservação do trabalho existente

O workspace já apresentava alterações em `assets/css/pages/cardapio.css` e `models/modelCardapio.js`; o modelo estava vazio no início desta integração. O trabalho foi feito sobre esse estado. Uma alteração em `views/html/auth/auth.html` apareceu durante a execução e não foi modificada por esta implementação.
