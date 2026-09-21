    /* ============================================
   NAVEGACAO INTERNA
   Mantem o shell (sidebar e topbar) montado e troca
   somente o conteudo principal da tela.
   ============================================ */


   // precisa add a rota do arquivo e modulo da pagina que sera carregada. O modulo deve exportar uma funcao enter() que sera chamada quando a pagina for carregada.

const rotas = {
  // Nova pagina: adicione o HTML e o modulo com enter() nesta configuracao.
  dashboard: {
    arquivo: '../nutri/Dashboard.html',
    modulo: '../pages/dashboard.js'
  },
  cardapio: {
    arquivo: '../nutri/cardapio.html',
    modulo: '../pages/cardapio.js',
  },
  usuarios: {
    arquivo: '../nutri/usuarios.html',
    modulo: '../pages/usuarios.js', 
  },
  tickets: {
    arquivo: '../nutri/tickets.html',
    modulo: '../pages/tickets.js',
  },
  desperdicio: {
    arquivo: '../nutri/desperdicio.html',
    modulo: '../pages/desperdicio.js',
  },
  notificaçoes: {
    arquivo: '../nutri/notificaçoes.html',
    modulo: '../pages/notificaçoes.js',
  },
  config: {
  arquivo: '../nutri/config.html',
  modulo: '../pages/config.js',
  },
 
  // Adicione novas rotas aqui conforme necessário.
};

let requisicaoAtual = 0;
let sairDaPaginaAtual = null;

async function carregarModulo(rota) {
  const modulo = rotas[rota].modulo;
  if (!modulo) return { entrar: null };

  const pagina = await import(modulo);
  return {
    entrar: pagina.enter || pagina.init || null
  };
}

function marcarRotaAtiva(rota) {
  document.querySelectorAll('[data-spa-route]').forEach((link) => {
    link.classList.toggle('is-active', link.dataset.spaRoute === rota);
  });
}

async function carregarRota(rota, atualizarHistorico = true) {
  const destino = document.getElementById('page-content');
  const configuracao = rotas[rota];
  if (!destino || !configuracao) return;
  const idRequisicao = ++requisicaoAtual;

  try {
    const [resposta, modulo] = await Promise.all([
      fetch(configuracao.arquivo),
      carregarModulo(rota)
    ]);
    if (!resposta.ok) throw new Error(`Nao foi possivel carregar ${configuracao.arquivo}`);

    const html = await resposta.text();
    const documento = new DOMParser().parseFromString(html, 'text/html');
    const pagina = documento.querySelector('main[data-page]');
    if (!pagina) throw new Error(`A pagina ${configuracao.arquivo} nao possui um conteudo principal`);
    if (idRequisicao !== requisicaoAtual) return;

    try {
      sairDaPaginaAtual?.();
    } catch (erro) {
      console.error('[spaNavigation] Erro ao encerrar a pagina anterior:', erro);
    }
    sairDaPaginaAtual = null;
    destino.className = pagina.className;
    destino.dataset.page = pagina.dataset.page;
    destino.innerHTML = pagina.innerHTML;
    sairDaPaginaAtual = modulo.entrar?.(destino) || null;
    marcarRotaAtiva(rota);

    if (atualizarHistorico) {
      const url = new URL(window.location.href);
      url.hash = rota;
      window.history.pushState({ rota }, '', url);
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
    document.dispatchEvent(new CustomEvent('rotaCarregada', { detail: { rota } }));
  } catch (erro) {
    console.error('[spaNavigation] Nao foi possivel trocar a pagina:', erro);
  }
}

export function initSpaNavigation(){
  const iniciar = () => { 
    const rotaInicial = window.location.hash.slice(1) || document.querySelector('main[data-page]')?.dataset.page || 'dashboard';
    carregarRota(rotas[rotaInicial] ? rotaInicial : 'dashboard', false);

    document.addEventListener('click', (evento) => {
      const link = evento.target.closest('[data-spa-route]');
      if (!link) return;

      evento.preventDefault();
      carregarRota(link.dataset.spaRoute);
    });

    window.addEventListener('popstate', () => {
      const rota = window.location.hash.slice(1) || 'dashboard';
      carregarRota(rotas[rota] ? rota : 'dashboard', false);
    });

    window.addEventListener('hashchange', () => {
      const rota = window.location.hash.slice(1) || 'dashboard';
      carregarRota(rotas[rota] ? rota : 'dashboard', false);
    });
  };

  if (document.querySelector('.sidebar')) {
    iniciar();
  } else {
    document.addEventListener('layoutCarregado', iniciar, { once: true });
  }
}