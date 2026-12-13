/* Navegação compartilhada: mantém o shell de cada perfil e troca somente main.
   As rotas do aluno não carregam sidebar nem comportamentos da nutricionista. */
const rotas = {
  dashboard: { arquivo: 'nutri/Dashboard.html', modulo: 'dashboard.js', perfil: 'nutricionista' },
  cardapio: { arquivo: 'nutri/cardapio.html', modulo: 'cardapio.js', perfil: 'nutricionista' },
  usuarios: { arquivo: 'admin/usuarios.html', modulo: 'usuariosAdmin.js', perfil: 'administrador' },
  tickets: { arquivo: 'nutri/tickets.html', modulo: 'tickets.js', perfil: 'nutricionista' },
  desperdicio: { arquivo: 'nutri/desperdicio.html', modulo: 'desperdicio.js', perfil: 'nutricionista' },
  notificaçoes: { arquivo: 'nutri/notificaçoes.html', modulo: 'notificaçoes.js', perfil: 'nutricionista' },
  config: { arquivo: 'nutri/config.html', modulo: 'config.js', perfil: 'nutricionista' },
  dashboardAluno: { arquivo: 'aluno/Dashboard.html', modulo: 'DashboardAluno.js', perfil: 'aluno' },
  cardapioAluno: { arquivo: 'aluno/Cardapio.html', modulo: 'cardapioAluno.js', perfil: 'aluno' },
  ticketsAluno: { arquivo: 'aluno/tickets.html', modulo: 'ticketsAluno.js', perfil: 'aluno' },
  perfilAluno: { arquivo: 'aluno/perfil.html', modulo: 'perfilAluno.js', perfil: 'aluno' },
  usuariosAdmin: { arquivo: 'admin/usuarios.html', modulo: 'usuariosAdmin.js', perfil: 'administrador' }
};

let iniciado = false;

export function initSpaNavigation() {
  const destino = document.querySelector('main[data-page]');
  if (iniciado || !destino) return;
  iniciado = true;
  const perfil = document.body.classList.contains('aluno-page') ? 'aluno' : document.body.classList.contains('admin-page') ? 'administrador' : 'nutricionista';
  const padrao = perfil === 'aluno' ? 'dashboardAluno' : perfil === 'administrador' ? 'usuariosAdmin' : 'dashboard';
  const permite = (rota) => Object.hasOwn(rotas, rota) && rotas[rota].perfil === perfil;
  let requisicaoAtual = 0;
  let sairDaPaginaAtual = null;
  let rotaAtual = null;
  let ultimaURL = '';

  // Mensagem externa ao main preserva a tela atual se uma rota não carregar.
  const status = document.createElement('p');
  status.className = 'spa-aviso';
  status.setAttribute('role', 'alert');
  status.hidden = true;
  destino.before(status);
  const avisar = (mensagem = '') => {
    status.textContent = mensagem;
    status.hidden = !mensagem;
  };
  const marcarAtiva = (rota) => {
    document.querySelectorAll('[data-spa-route]').forEach((link) => {
      const ativo = link.dataset.spaRoute === rota;
      link.classList.toggle('is-active', ativo);
      if (ativo) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };
  const atualizarURL = (rota, modo) => {
    const url = new URL(window.location.href);
    url.hash = rota;
    if (modo === 'push' && url.href !== window.location.href) history.pushState({ rota }, '', url);
    else if (modo === 'replace') history.replaceState({ rota }, '', url);
    ultimaURL = window.location.href;
  };

  // O contador descarta respostas antigas em cliques rápidos. O conteúdo só
  // é trocado depois que HTML e módulo foram obtidos e a rota validada.
  async function carregarRota(rota, modo = 'push', focar = true) {
    if (!permite(rota)) {
      avisar('Esta página não está disponível neste painel. Escolha outro destino.');
      return;
    }
    const id = ++requisicaoAtual;
    destino.setAttribute('aria-busy', 'true');
    avisar();
    try {
      const config = rotas[rota];
      const [resposta, modulo] = await Promise.all([
        fetch(new URL(`../../../views/html/${config.arquivo}`, import.meta.url)),
        import(`../pages/${config.modulo}`)
      ]);
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}: ${config.arquivo}`);
      const documento = new DOMParser().parseFromString(await resposta.text(), 'text/html');
      const pagina = documento.querySelector('main[data-page]');
      if (!pagina || pagina.dataset.page?.toLowerCase() !== rota.toLowerCase()) throw new Error('Conteúdo de rota inválido');
      if (id !== requisicaoAtual) return;

      // Páginas com rascunhos podem impedir a saída antes de perder seus campos.
      if (sairDaPaginaAtual?.podeSair && !sairDaPaginaAtual.podeSair()) {
        if (rotaAtual) atualizarURL(rotaAtual, 'replace');
        return;
      }
      sairDaPaginaAtual?.();
      sairDaPaginaAtual = null;
      destino.className = pagina.className;
      destino.dataset.page = rota;
      // Mantém o ID do shell para os atalhos; transfere os nomes acessíveis.
      for (const nome of ['aria-labelledby', 'aria-describedby']) {
        if (pagina.hasAttribute(nome)) destino.setAttribute(nome, pagina.getAttribute(nome));
        else destino.removeAttribute(nome);
      }
      destino.innerHTML = pagina.innerHTML;
      destino.tabIndex = -1;
      sairDaPaginaAtual = modulo.enter?.(destino) || null;
      document.title = documento.title;
      rotaAtual = rota;
      marcarAtiva(rota);
      atualizarURL(rota, modo);
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (focar) destino.focus({ preventScroll: true });
      document.dispatchEvent(new CustomEvent('rotaCarregada', { detail: { rota } }));
    } catch (erro) {
      if (id !== requisicaoAtual) return;
      console.error('[spaNavigation] Não foi possível trocar a página:', erro);
      avisar('Não foi possível abrir a página. Verifique a conexão e selecione o destino novamente.');
      if (rotaAtual) atualizarURL(rotaAtual, 'replace');
    } finally {
      if (id === requisicaoAtual) destino.removeAttribute('aria-busy');
    }
  }

  // Hashes de âncoras internas não são rotas. decodeURIComponent preserva os
  // nomes já existentes, incluindo notificaçoes, ao usar voltar/avançar.
  function lerHash() {
    try { return decodeURIComponent(window.location.hash.slice(1)); }
    catch { return ''; }
  }
  function iniciar() {
    const hash = lerHash();
    const paginaInicial = Object.keys(rotas).find(rota => rota.toLowerCase() === destino.dataset.page?.toLowerCase());
    const inicial = permite(hash) ? hash : permite(paginaInicial) ? paginaInicial : padrao;
    carregarRota(inicial, 'replace', false);
    document.addEventListener('click', (evento) => {
      const link = evento.target.closest('[data-spa-route]');
      if (!link || evento.defaultPrevented || evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      carregarRota(link.dataset.spaRoute);
    });
    const navegarHistorico = () => {
      if (ultimaURL === window.location.href) return;
      ultimaURL = window.location.href;
      const hash = lerHash();
      if (hash === destino.id) return;
      carregarRota(permite(hash) ? hash : padrao, 'replace');
    };
    window.addEventListener('popstate', navegarHistorico);
    window.addEventListener('hashchange', navegarHistorico);
  }

  if (perfil === 'aluno' || perfil === 'administrador' || document.querySelector('.sidebar')) iniciar();
  else document.addEventListener('layoutCarregado', iniciar, { once: true });
}
