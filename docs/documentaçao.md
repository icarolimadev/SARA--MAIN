# Análise da arquitetura frontend do SARA

## Escopo

Esta análise considera somente o frontend do projeto:

- páginas HTML em `index.html` e `views/html/`;
- JavaScript em `assets/js/`;
- componentes de layout em `views/html/layout/`;
- estilos em `assets/css/`;
- teste de interface do cardápio em `tests/cardapio.test.js`.

Backend, controllers, modelos do servidor e integração com API não fazem parte deste diagnóstico.

## Visão geral

O frontend combina duas estratégias de navegação:

1. páginas HTML completas, abertas diretamente pelo navegador;
2. uma SPA parcial na área de nutricionista, iniciada por `assets/js/components/spaNavigation.js`.

Na SPA, `layoutLoader.js` injeta sidebar e topbar, enquanto `spaNavigation.js` busca outro HTML, extrai apenas o `main[data-page]` e injeta seu conteúdo em `#page-content`. Cada rota também importa um módulo de página e chama `enter()` ou `init()`.

Essa solução já permite preservar o shell da aplicação durante a troca de telas. Porém, o projeto ainda mantém o contrato de página completa e o contrato de SPA ao mesmo tempo. Essa duplicidade aumenta a quantidade de estados possíveis e torna menos claro onde cada comportamento deve ser inicializado.

## Estrutura de pastas

### Organização atual

- `index.html`: landing page e entrada pública.
- `views/html/auth/`: autenticação.
- `views/html/layout/`: fragmentos compartilhados de sidebar e topbar.
- `views/html/nutri/`: páginas da área administrativa/nutricional.
- `views/html/modals/`: fragmentos HTML de modais do cardápio.
- `assets/js/main.js`: bootstrap comum carregado pelas páginas.
- `assets/js/components/`: comportamentos reutilizáveis de interface.
- `assets/js/pages/`: inicialização específica por página.
- `assets/js/utils/`: funções auxiliares, como datas e validações.
- `assets/css/components/` e `assets/css/pages/`: estilos por componente e por página.
- `tests/`: teste manual executado em uma página HTML para o cardápio.

### Avaliação

A separação física é intuitiva e facilita localizar arquivos. O principal problema não é a existência das pastas, mas o fato de a fronteira entre `components`, `pages`, `utils` e o bootstrap global não ser aplicada de forma uniforme.

## Organização do JavaScript

### Bootstrap global

`assets/js/main.js` importa praticamente todos os componentes e inicializa todos eles em `DOMContentLoaded`. Isso cria um ponto de entrada simples, mas também faz o bootstrap conhecer landing page, autenticação, layout, SPA, formulários, tema e navegação ao mesmo tempo.

Na prática, o arquivo funciona como um orquestrador global, mas vários componentes já são inicializados novamente por `assets/js/pages/auth.js`. A escolha entre inicialização global e inicialização por página ainda não está consolidada.

### Componentes

Há componentes reutilizáveis bem definidos, como:

- `modal.js`, que encapsula foco, Escape, `inert`, overflow, abertura, fechamento e destruição;
- `passwordToggle.js`, `toggleGroups.js` e `formSelect.js`;
- `scrollReveal.js`, `smoothScroll.js` e `backToTop.js`;
- `ThemeToggle.js`, que usa delegação de eventos e persiste a preferência;
- `layoutLoader.js`, que monta o shell compartilhado.

Entretanto, alguns comportamentos de layout estão duplicados ou ficaram sem uma responsabilidade única. `nav.js` contém funções de carregamento de layout (`initLayout`) e ações de sidebar, enquanto existe um `layoutLoader.js` dedicado a essa função e um `Sidebar.js` separado para marcar a navegação.

### Módulos de página

Os módulos seguem a convenção `enter(container)` em algumas telas. `cardapio.js` usa essa convenção de forma consistente, cria estado local, registra listeners com `AbortController` e retorna uma função de limpeza.

Já `dashboard.js`, `desperdicio.js`, `usuarios.js` e `notificaçoes.js` possuem inicializações mínimas ou vazias. Isso faz com que a SPA consiga trocar o HTML, mas não significa que as telas tenham comportamento implementado. A diferença de maturidade entre os módulos dificulta prever o que uma rota realmente entrega.

## Separação de responsabilidades

### Pontos positivos

- o layout compartilhado não é copiado integralmente em cada página da área de nutricionista;
- a navegação SPA delega o ciclo de vida para o módulo da página;
- o cardápio separa algumas regras de dados em `dataUtils.js` e `modelCardapio.js`;
- o gerenciador de modal é independente do domínio do cardápio;
- a criação de elementos de saída do cardápio usa `textContent`, reduzindo risco de interpretar nomes de alimentos como HTML.

### Pontos de atenção

`assets/js/pages/cardapio.js` concentra muitas responsabilidades no mesmo módulo:

- cálculo e formatação da apresentação;
- leitura e validação do formulário;
- renderização da grade;
- carregamento de fragmentos HTML;
- abertura e edição de modais;
- integração com armazenamento local;
- mensagens de erro e status;
- sincronização entre abas.

Para uma funcionalidade pequena isso ainda é administrável, mas o arquivo já é o maior centro de complexidade do frontend. Novas regras, filtros, paginação ou integração remota tendem a aumentar o acoplamento entre DOM, estado e persistência.

## Dependências entre arquivos

O fluxo principal da área SPA é:

```text
HTML da página
  -> assets/js/main.js
	  -> layoutLoader.js
		  -> views/html/layout/sidebar.html
		  -> views/html/layout/topbar.html
	  -> spaNavigation.js
		  -> views/html/nutri/*.html
		  -> assets/js/pages/*.js
```

O cardápio adiciona:

```text
assets/js/pages/cardapio.js
  -> utils/dataUtils.js
  -> components/modal.js
  -> model local do cardápio
  -> views/html/modals/cardapio-form.html
  -> views/html/modals/cardapio-editar.html
```

O carregamento por `fetch()` exige que o projeto seja servido por um servidor HTTP. A abertura direta via `file://` não atende ao contrato atual de layout, rotas e modais.

## Problemas encontrados

### CRÍTICO

#### 1. A SPA troca telas, mas várias rotas não possuem comportamento de página

As rotas de `dashboard`, `desperdicio`, `usuarios` e `notificaçoes` existem no mapa de `spaNavigation.js`, mas seus módulos têm `enter()` praticamente vazios. O usuário consegue navegar para uma tela visual, porém filtros, tabelas, ações, paginação e indicadores não têm uma camada funcional correspondente.

**Impacto:** a aplicação aparenta possuir funcionalidades que ainda não são ativadas pelo frontend. A evolução dessas telas tende a começar diretamente em HTML e listeners espalhados, sem um contrato funcional já estabelecido.

**Recomendação:** definir, para cada rota, o estado que ela controla, as ações suportadas e um ciclo de vida único (`enter`/`destroy`). Implementar as telas por fatias verticais, começando por uma rota completa antes de replicar o padrão.

#### 2. Existem dois contratos de execução para as mesmas telas

As páginas de `views/html/nutri/` são documentos completos, cada uma carrega `main.js`, mas a SPA também usa esses documentos como fonte de fragmentos e mantém apenas o `main`. Assim, o mesmo HTML serve como página direta e como template parcial.

**Impacto:** mudanças em `<head>`, scripts, placeholders, caminhos relativos ou estrutura de `main` podem funcionar em um modo e quebrar o outro. Também fica difícil determinar qual página é a entrada oficial da área autenticada.

**Recomendação:** escolher gradualmente um contrato principal: documentos completos como entradas independentes ou um shell único com templates de rota. Enquanto os dois existirem, registrar explicitamente quais arquivos são entradas diretas e quais são usados como fragmentos.

#### 3. Falha no carregamento do layout impede a inicialização da SPA

`spaNavigation.js` espera o evento `layoutCarregado` quando a sidebar ainda não existe. `layoutLoader.js` dispara esse evento apenas no caminho de sucesso. Se o `fetch` do layout falhar, a navegação SPA pode nunca iniciar.

**Impacto:** uma falha de rede, caminho ou servidor deixa a área sem navegação, sem uma recuperação clara para o usuário.

**Recomendação:** tratar explicitamente estado de erro do shell e garantir que a inicialização da navegação tenha um resultado determinístico, inclusive quando os fragmentos falharem.

### IMPORTANTE

#### 1. Inicialização duplicada na autenticação

`main.js` já chama `initViewNavigation`, `initPasswordToggle`, `initToggleGroups` e `initSelectPlaceholders`. `auth.js` chama os mesmos inicializadores novamente em `initAuthPage()`.

**Impacto:** listeners podem ser registrados duas vezes, produzindo alternâncias duplicadas, processamento repetido e comportamento difícil de depurar.

**Recomendação:** cada comportamento deve ter um único dono: bootstrap global ou módulo da página. Para conteúdos dinâmicos, usar inicializadores orientados a container ou delegação de eventos.

#### 2. Inicializadores globais não acompanham conteúdo injetado pela SPA

Funções como `initViewNavigation`, `initPasswordToggle`, `initToggleGroups` e `initSelectPlaceholders` fazem uma varredura única no DOM. Quando `spaNavigation.js` substitui `#page-content`, os novos elementos não passam automaticamente por essas inicializações.

**Impacto:** componentes que apareçam em uma rota carregada depois da entrada inicial podem parecer corretos, mas não responder a eventos.

**Recomendação:** inicializar cada página após a injeção, passar o `container` ao componente ou usar delegação de eventos quando isso fizer sentido.

#### 3. Responsabilidades de layout espalhadas

`layoutLoader.js`, `nav.js` e `Sidebar.js` representam partes sobrepostas do shell. Há mais de um caminho para carregar layout e mais de uma ideia para marcar ou controlar a navegação lateral.

**Impacto:** manutenção sujeita a correções aplicadas em um módulo enquanto outro continua sendo usado, além de código potencialmente morto.

**Recomendação:** estabelecer um único módulo responsável por carregar o shell e um único mecanismo para estado ativo, tema, ações da sidebar e topbar.

#### 4. A configuração de rotas é manual e frágil

Cada rota exige uma entrada com arquivo HTML e módulo JS. Há chaves com caracteres acentuados, como `notificaçoes`, e valores de `data-page` com capitalização inconsistente, como `Desperdicio` e `Notificaçoes`.

**Impacto:** aumenta o risco de rota não encontrada, comparação inconsistente e links quebrados. Também torna a adição de telas dependente de vários arquivos e convenções implícitas.

**Recomendação:** usar identificadores internos ASCII e estáveis para rotas, deixando a acentuação apenas para textos visíveis. Centralizar o contrato de rota e validar que HTML e módulo existem e exportam o ciclo de vida esperado.

#### 5. Falhas da navegação são apenas registradas no console

Erros de `fetch`, parse ou carregamento de módulo em `spaNavigation.js` são enviados para `console.error`, sem estado de erro no conteúdo principal.

**Impacto:** o usuário pode ficar vendo a tela anterior ou uma tela vazia sem saber o que ocorreu.

**Recomendação:** prever estado de carregamento, erro e ação de tentar novamente dentro do shell da aplicação.

#### 6. Repetição de markup e comportamento nas páginas

Filtros, tabelas, paginação, cards de indicadores e SVGs são repetidos em `cardapio.html`, `tickets.html`, `usuarios.html` e `desperdicio.html`. A repetição também aparece em classes e atributos com pequenas variações.

**Impacto:** correções de acessibilidade, responsividade e comportamento precisam ser repetidas e podem divergir entre telas.

**Recomendação:** identificar padrões reais, como tabela paginada, barra de filtros e card estatístico, e transformá-los em contratos reutilizáveis antes de ampliar o número de telas.

#### 7. Teste automatizado concentrado em uma única funcionalidade

`tests/cardapio.test.js` cobre modelo local, modais, validação, persistência, limpeza e navegação SPA do cardápio. Não há cobertura equivalente para autenticação, layout, tema, sidebar, dashboard, usuários, tickets, desperdício ou notificações.

**Impacto:** mudanças no bootstrap e na navegação podem quebrar várias telas sem sinal rápido.

**Recomendação:** manter o teste forte do cardápio e adicionar verificações pequenas para o contrato comum: montagem do layout, troca de rota, limpeza de `enter()` e falha de carregamento.

### MELHORIA

#### 1. Padronizar nomenclatura e capitalização

Há arquivos como `ThemeToggle.js`, `Sidebar.js`, `Topbar.css` e `Dashboard.css` misturados a nomes em minúsculas. Também existem identificadores como `initlayout`, `initnavsidebar` e `BDF`.

**Recomendação:** escolher uma convenção para arquivos, funções, classes e atributos. Isso reduz erros em ambientes case-sensitive e melhora a busca no projeto.

#### 2. Remover código sem uso ou consolidar sua finalidade

`nav.js` exporta funções de layout e sidebar que não representam claramente o fluxo usado por `main.js`; `Sidebar.js` também exporta uma inicialização que não aparece como parte do bootstrap principal. `dataUtils.js` possui funções de atualização que não são o caminho principal usado pelo cardápio.

**Recomendação:** manter apenas uma implementação ativa por responsabilidade e documentar temporariamente qualquer módulo legado.

#### 3. Reduzir comentários narrativos e corrigir documentação interna

Alguns arquivos possuem muitos comentários explicando operações simples, enquanto o contrato arquitetural da SPA, o estado de cada página e o tratamento de erro ainda não estão documentados de forma central.

**Recomendação:** trocar comentários de implementação por documentação curta de contrato, ciclo de vida e dependências importantes.

#### 4. Melhorar a semântica e consistência do HTML

Existem tags não semânticas ou inválidas para o objetivo, como `selection`, atributos com nomes inconsistentes e IDs repetidos em blocos de configuração. Há também páginas com conteúdo de exemplo ou placeholder que parece definitivo.

**Recomendação:** validar o HTML e separar dados demonstrativos de conteúdo de produção. Isso reduz problemas de acessibilidade e seletores frágeis.

#### 5. Evitar acoplamento de módulos de domínio ao caminho físico de modelos

`cardapio.js` importa diretamente um módulo usando caminho relativo até `models/modelCardapio.js`. Isso funciona no layout atual, mas liga a página a uma posição externa à árvore de `assets/js`.

**Recomendação:** quando o domínio crescer, definir uma camada frontend de acesso a dados ou uma convenção clara para módulos compartilhados, evitando que cada página conheça a estrutura física inteira do projeto.

## Organização da SPA

### O que já funciona bem

- o shell é preservado durante a troca de conteúdo;
- `pushState`/hash e eventos de retorno são tratados;
- há contador de requisição para evitar que uma resposta antiga sobrescreva uma navegação mais recente;
- o módulo anterior recebe uma oportunidade de limpeza antes da nova tela;
- o cardápio retorna uma função de destruição e usa `AbortController` para remover listeners;
- os modais carregados dinamicamente são destruídos ao sair da página.

### Limitações atuais

- a navegação depende de caminhos relativos e de `fetch` funcionando;
- a rota é definida em uma tabela manual e não há carregamento por convenção;
- não há estado visual de carregamento ou erro para a troca de página;
- o shell e os conteúdos têm inicializações em momentos diferentes;
- o mesmo HTML é usado como documento navegável e como fragmento SPA;
- as páginas ainda não seguem um padrão uniforme de estado, renderização e limpeza.

## Escalabilidade e manutenção

### Escalabilidade atual

O projeto suporta bem a adição de componentes visuais simples e pequenas páginas independentes. A estrutura de pastas e os imports explícitos ajudam no começo do desenvolvimento.

O limite aparece quando as telas passam a compartilhar dados, filtros, tabelas, permissões, estados de carregamento e chamadas remotas. Nesse cenário, o bootstrap global, a duplicação de HTML e o uso de inicializadores que varrem o documento inteiro tendem a gerar efeitos colaterais.

### Facilidade de manutenção

Hoje a manutenção é razoável para a landing page e para o fluxo do cardápio, porque esses trechos têm responsabilidades identificáveis e testes específicos. Para a área SPA como um todo, a manutenção é moderada para difícil: a infraestrutura de troca de telas existe, mas os contratos de inicialização e os limites entre global, layout e página ainda não são uniformes.

## O que está bem estruturado e não precisa ser alterado agora

- a divisão geral entre `components`, `pages` e `utils` é compreensível;
- o uso de ES Modules deixa as dependências explícitas;
- `main.js` funciona como ponto de entrada único para as páginas que o carregam;
- o layout compartilhado reduz duplicação do shell;
- o gerenciador de modal tem foco em acessibilidade, ciclo de vida e destruição;
- o cardápio usa validação de dados antes da persistência e trata dados inválidos;
- o cardápio evita inserir nomes de usuário como HTML;
- a convenção de retornar uma função de limpeza em módulos de página é uma boa base para a SPA;
- o teste do cardápio cobre cenários importantes de sucesso, erro, persistência e retorno à rota;
- os estilos estão separados por base, componentes e páginas, o que é uma boa direção para evolução visual.

## Ordem recomendada de evolução

1. Definir o contrato oficial de execução da área nutricionista: página direta, SPA ou uma transição explícita entre os dois.
2. Consolidar o ciclo de vida de rota (`enter`, estados de carregamento/erro e limpeza).
3. Eliminar inicializações duplicadas e garantir que conteúdos injetados recebam seus comportamentos.
4. Consolidar os módulos de layout e navegação em responsabilidades únicas.
5. Implementar uma tela administrativa completa com estado, ações e testes antes de replicar o padrão.
6. Extrair apenas os padrões de UI que já estejam repetidos e tenham comportamento comum.
7. Expandir os testes para o bootstrap, layout e navegação compartilhada.

## Conclusão

O frontend tem uma base modular promissora e já demonstra boas decisões no fluxo do cardápio, especialmente no ciclo de vida, acessibilidade do modal e cobertura de testes. O principal risco arquitetural é a convivência de uma aplicação multipágina com uma SPA parcial sem um contrato único de inicialização. A prioridade não é reorganizar todas as pastas, mas estabilizar esse contrato e torná-lo uniforme para que as próximas telas não acumulem listeners duplicados, HTML repetido e módulos de página sem comportamento.
