# 🍽️ SARA

### Sistema de Apoio à Rotina Alimentar

**Tecnologia a serviço de uma alimentação escolar mais organizada.** O SARA conecta estudantes, nutricionistas e administração em uma aplicação web para apoiar a consulta de refeições, os tickets e os principais fluxos de gestão.

<p align="center">
  <img alt="Status: MVP em evolução" src="https://img.shields.io/badge/status-MVP%20em%20evolu%C3%A7%C3%A3o-2E7D5B?style=for-the-badge&logo=rocket&logoColor=white">
  <img alt="Frontend: HTML, CSS e JavaScript" src="https://img.shields.io/badge/frontend-HTML%20%7C%20CSS%20%7C%20JavaScript-E87532?style=for-the-badge&logo=javascript&logoColor=white">
  <img alt="Backend: Python REST API" src="https://img.shields.io/badge/backend-Python%20REST%20API-356B9A?style=for-the-badge&logo=python&logoColor=white">
  <img alt="Banco de dados: PostgreSQL" src="https://img.shields.io/badge/database-PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white">
</p>

<p align="center"><strong>🌱 Primeira versão publicada · Base funcional para melhorias contínuas</strong></p>

## Objetivos

- Facilitar o acesso dos estudantes às informações de refeições e aos serviços associados.
- Oferecer ferramentas de trabalho para nutricionistas e administração.
- Centralizar os fluxos principais em uma aplicação web integrada a uma API.
- Criar uma base que possa evoluir com as necessidades dos usuários e da instituição.

## Perfis e funcionalidades

O frontend contém áreas para **aluno**, **nutricionista** e **administrador**. Entre os fluxos presentes estão autenticação e cadastro, consulta e gestão de refeições, tickets, perfil e revisão de cadastros. Algumas telas e indicadores permanecem demonstrativos ou ainda não estão ligados a dados do servidor; consulte os avisos exibidos na própria interface.

## Tecnologias

### 💻 Frontend

| Tecnologia | Uso no SARA |
|---|---|
| <img src="https://cdn.simpleicons.org/html5/E34F26" alt="HTML5" width="18"> **HTML5** | Estrutura e conteúdo das páginas. |
| <img src="https://cdn.simpleicons.org/css3/1572B6" alt="CSS3" width="18"> **CSS3** | Estilos, componentes e adaptação visual. |
| <img src="https://cdn.simpleicons.org/javascript/F7DF1E" alt="JavaScript" width="18"> **JavaScript (ES Modules)** | Navegação, interações, páginas e integração HTTP. |
| <img src="https://cdn.simpleicons.org/vercel/000000" alt="Vercel" width="18"> **Vercel** | Hospedagem estática e encaminhamento de chamadas `/api/*`. |

### ⚙️ Backend e dados

| Tecnologia | Uso no SARA |
|---|---|
| <img src="https://cdn.simpleicons.org/python/3776AB" alt="Python" width="18"> **Python** | Linguagem usada no backend, conforme informações do projeto. |
| **API REST** | Comunicação entre o frontend e as operações do servidor. |
| <img src="https://cdn.simpleicons.org/postgresql/4169E1" alt="PostgreSQL" width="18"> **PostgreSQL** | Banco de dados da aplicação. |
| **Render** | Hospedagem do serviço de backend, conforme informações do projeto. |

Conforme a descrição atual do projeto, o backend utiliza **Python**, disponibiliza uma **API REST** e persiste os dados em **PostgreSQL**. O serviço de backend está publicado no **Render**. O código desse serviço não faz parte deste repositório; portanto, seus frameworks Python, bibliotecas, versão do Python, esquema/migrações do banco e comandos de execução precisam ser consultados no repositório próprio do backend.

## Arquitetura e integração

O repositório contém o frontend e a configuração de roteamento da hospedagem. Em alto nível, o navegador apresenta as páginas HTML/CSS/JavaScript; módulos de serviço do frontend fazem requisições HTTP para a API REST; a API executa as regras do servidor e acessa o PostgreSQL. O banco não é acessado diretamente pelo navegador.

```text
Navegador
  └── Frontend HTML, CSS e JavaScript (Vercel)
        └── /api/* encaminhado para o serviço da API (Render)
              └── Backend Python / API REST
                    └── PostgreSQL
```

O cliente HTTP e os serviços de domínio ficam em `frontend/src/js/services/`. A configuração pública usa o prefixo `/api/v1`; `frontend/vercel.json` encaminha as rotas `/api/:path*` para `https://sara-backend-fcgu.onrender.com/api/:path*`. O cliente inclui credenciais de sessão e suporte a token CSRF nas operações mutáveis. Contratos e chamadas existentes podem ser consultados em `frontend/src/js/services/api/` e nos serviços de autenticação, usuários, perfil, refeições e tickets.

O arquivo `render.yaml` presente neste repositório declara um serviço estático com configuração incompleta/inconsistente com a estrutura atual (comando de build e pasta `dist` não são definidos pelo projeto aqui). Para o frontend, a configuração de encaminhamento verificada está em `frontend/vercel.json`. O serviço Python da API deve ser configurado pelo repositório do backend.

## Como o projeto foi desenvolvido

O frontend está organizado por responsabilidades: páginas em `frontend/views/html/`, estilos em `frontend/src/css/`, módulos JavaScript em `frontend/src/js/`, serviços de integração HTTP e utilitários. A aplicação combina páginas HTML com módulos JavaScript reutilizáveis para componentes, navegação e acesso a serviços. A integração com o backend é feita por uma camada de cliente e adaptadores por domínio, mantendo as telas separadas dos detalhes de transporte e normalização das respostas.

O produto foi desenvolvido de forma incremental. A versão publicada é tratada como MVP e serve de base para evolução contínua, guiada pelas necessidades dos usuários, validação dos fluxos e expansão das funcionalidades.

### Duração do desenvolvimento

O prazo total não está registrado de forma verificável neste repositório. O histórico Git acessível começa em **19 de outubro de 2026**, mas não comprova quando o projeto começou ou quanto tempo a equipe trabalhou. Para publicar uma duração precisa, registre a data de início acordada e a data de entrega da MVP.

## Estrutura do repositório

```text
.
├── frontend/
│   ├── index.html
│   ├── views/html/       # páginas e fragmentos de interface
│   ├── src/css/          # estilos base, componentes e páginas
│   ├── src/js/           # módulos, páginas, serviços e utilitários
│   ├── assets/           # imagens e demais recursos estáticos
│   └── vercel.json       # encaminhamento de /api para o backend
├── render.yaml           # configuração Render presente no repositório
└── README.md
```

O backend é mantido em um repositório separado e não está incluído nesta árvore.

## Publicação

- **Frontend:** publicado como site estático na Vercel; as chamadas `/api/*` são encaminhadas ao serviço do backend configurado em `frontend/vercel.json`.
- **Backend:** publicado no Render, conforme informado para o projeto.
- **Banco de dados:** PostgreSQL usado pelo backend; as credenciais e a URL de conexão devem permanecer em variáveis de ambiente no serviço do servidor, nunca no código do frontend ou neste README.

O endereço público do frontend não foi identificado no repositório. Adicione aqui a URL oficial quando definida.

## Desenvolvimento local

Este repositório não inclui um `package.json`, um script de desenvolvimento nem o código do backend. Assim, os comandos para instalar dependências, servir o frontend localmente, iniciar a API e configurar o PostgreSQL devem ser obtidos nos respectivos repositórios e na documentação dos serviços. A configuração de produção depende dos domínios autorizados pela API, das variáveis de ambiente do backend e do encaminhamento de `/api/*`.

## Segurança e configuração

- Não inclua senhas, tokens, chaves privadas ou URLs de banco com credenciais no Git.
- Configure segredos e acesso ao PostgreSQL exclusivamente no ambiente do backend.
- A autenticação e as permissões precisam ser validadas pela API; ocultar elementos na interface não substitui autorização no servidor.
- Configure CORS e cookies de sessão de acordo com os domínios publicados e HTTPS.

## Evolução da MVP

O SARA continuará sendo evoluído ao longo do tempo. As próximas versões podem ampliar fluxos, acessibilidade, estabilidade, cobertura de testes e integração entre áreas, priorizando necessidades reais e mantendo clareza sobre o que já está implementado e o que ainda é demonstrativo ou planejado.

## Repositórios

- **Frontend:** este repositório.
- **Backend:** repositório Python da API REST (adicionar o link oficial).

## 🤝 Equipe SARA

Os integrantes e colaboradores abaixo foram identificados nos créditos da landing page do frontend. As fotos são as imagens já utilizadas na apresentação da equipe.

<table>
  <tr>
    <td align="center" width="33%"><img src="frontend/assets/images/icaroDev.jpeg" width="110" height="110" alt="Antonio Icaro" style="object-fit:cover;border-radius:50%"><br><strong>Antonio Icaro</strong><br>Front-end & identidade visual<br><a href="https://github.com/icarolimadev">GitHub</a> · <a href="https://www.linkedin.com/in/icaro-lima-b6b0893a1/">LinkedIn</a></td>
    <td align="center" width="33%"><img src="frontend/assets/images/livia2.jpeg" width="110" height="110" alt="Livia Mota" style="object-fit:cover;border-radius:50%"><br><strong>Livia Mota</strong><br>QA e testes<br><a href="https://github.com/Motaplivia">GitHub</a> · <a href="https://www.linkedin.com/in/motaplivia/">LinkedIn</a></td>
    <td align="center" width="33%"><img src="frontend/assets/images/jessicaNutri.jpeg" width="110" height="110" alt="Jéssica Gonçalves" style="object-fit:cover;border-radius:50%"><br><strong>Jéssica Gonçalves</strong><br>Nutricionista e orientadora<br><a href="mailto:jessica.goncalves@ifce.edu.br">Contato</a></td>
  </tr>
  <tr>
    <td align="center"><img src="frontend/assets/images/daviDev.jpeg" width="110" height="110" alt="Davi Maciel" style="object-fit:cover;border-radius:50%"><br><strong>Davi Maciel</strong><br>Backend e integrações<br><a href="https://github.com/davimaciel023">GitHub</a> · <a href="https://www.linkedin.com/in/davimaciel023">LinkedIn</a></td>
    <td align="center"><img src="frontend/assets/images/RenatoOrientador.jpeg" width="110" height="110" alt="Renato William" style="object-fit:cover;border-radius:50%"><br><strong>Renato William</strong><br>Coordenador do LISA<br><a href="https://www.linkedin.com/in/renatowilliam21">LinkedIn</a></td>
    <td align="center"><img src="frontend/assets/images/joaoPaulo.jpeg" width="110" height="110" alt="João Paulo" style="object-fit:cover;border-radius:50%"><br><strong>João Paulo</strong><br>Diretor-geral do IFCE Campus Boa Viagem</td>
  </tr>
</table>

> Papéis e descrições resumidos dos créditos publicados na landing page. Os vínculos institucionais são apresentados conforme essa mesma fonte.
