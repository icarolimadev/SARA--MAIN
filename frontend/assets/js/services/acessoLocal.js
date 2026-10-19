/* Acesso de demonstração autorizado pelo usuário. Não autentica no servidor:
   as credenciais são públicas no código e o localStorage pode ser alterado.
   Apenas a sessão é persistida; senha e dados de cadastro não são gravados. */
export const CHAVE_ACESSO_LOCAL = 'sara_acesso_local_v1';
const CONTAS = Object.freeze({ icaro123: 'aluno', jessica123: 'nutricionista' });

// Adaptador separado para validar a sessão e testar falhas de armazenamento.
export function criarAcessoLocal(storage) {
  return {
    ler() {
      const texto = storage.getItem(CHAVE_ACESSO_LOCAL);
      if (!texto) return null;
      try {
        const sessao = JSON.parse(texto);
        if (sessao?.versao !== 1 || !Object.hasOwn(CONTAS, sessao.usuario) ||
            CONTAS[sessao.usuario] !== sessao.perfil) return null;
        return { versao: 1, usuario: sessao.usuario, perfil: sessao.perfil };
      } catch { return null; }
    },
    entrar(usuario, senha) {
      const login = usuario.trim();
      if (!Object.hasOwn(CONTAS, login) || senha !== '1234') return null;
      const sessao = { versao: 1, usuario: login, perfil: CONTAS[login] };
      storage.setItem(CHAVE_ACESSO_LOCAL, JSON.stringify(sessao));
      return sessao;
    },
    sair() { storage.removeItem(CHAVE_ACESSO_LOCAL); }
  };
}

// URLs relativas ao módulo funcionam também quando o projeto usa um subdiretório.
function destino(perfil) {
  const caminho = perfil === 'aluno' ? 'aluno/Dashboard.html' :
    perfil === 'nutricionista' ? 'nutri/Dashboard.html' : 'auth/auth.html';
  return new URL(`../../../views/html/${caminho}`, import.meta.url).href;
}

let iniciado = false;

// Conecta somente login, saída e controle de acesso da demonstração local.
export function initAcessoLocal() {
  if (iniciado) return true;
  iniciado = true;
  const formulario = document.getElementById('login-local');
  const pagina = document.querySelector('main[data-page]');
  const perfil = pagina ? (document.body.classList.contains('aluno-page') ? 'aluno' : 'nutricionista') : null;
  if (!formulario && !perfil) return true;

  const aviso = (mensagem) => {
    let el = document.getElementById('acesso-local-status');
    if (!el) {
      el = document.createElement('p');
      el.id = 'acesso-local-status';
      el.className = 'acesso-local-aviso';
      el.setAttribute('role', 'alert');
      document.body.prepend(el);
    }
    el.textContent = mensagem;
  };
  const repositorio = () => criarAcessoLocal(window.localStorage);

  // A checagem melhora o fluxo da demo; não é uma barreira de autorização real.
  const verificar = () => {
    if (!perfil) return true;
    try {
      const sessao = repositorio().ler();
      if (sessao?.perfil === perfil) return true;
      window.location.replace(destino(sessao?.perfil));
    } catch {
      window.location.replace(destino());
    }
    return false;
  };
  if (!verificar()) return false;

  if (formulario) {
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const usuario = document.getElementById('login-email');
      const senha = document.getElementById('login-senha');
      try {
        const sessao = repositorio().entrar(usuario.value, senha.value);
        if (!sessao) {
          aviso('Usuário ou senha incorretos para o acesso de demonstração.');
          senha.focus();
          return;
        }
        senha.value = '';
        window.location.assign(destino(sessao.perfil));
      } catch {
        aviso('Não foi possível salvar o acesso local. Permita o armazenamento neste navegador e tente novamente.');
      }
    });
    // Só libera envio depois que o handler local está pronto.
    formulario.dataset.acessoLocal = 'ready';
    document.getElementById('login-btn').disabled = false;
  }

  // Delegação atende também à sidebar carregada depois pelo layoutLoader.
  document.addEventListener('click', (evento) => {
    if (!evento.target.closest('[data-acesso-sair]')) return;
    evento.preventDefault();
    try {
      repositorio().sair();
      window.location.replace(destino());
    } catch { aviso('Não foi possível encerrar o acesso local. Tente novamente.'); }
  });
  window.addEventListener('pageshow', verificar);
  window.addEventListener('storage', (evento) => {
    if (evento.key === CHAVE_ACESSO_LOCAL || evento.key === null) verificar();
  });
  return true;
}
