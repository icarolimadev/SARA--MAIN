/* Acesso de demonstração autorizado pelo usuário. Não autentica no servidor:
   as credenciais são públicas no código e o localStorage pode ser alterado.
   Apenas a sessão é persistida; senha e dados de cadastro não são gravados. */
import { consultarSessaoRemota, entrarRemoto, mensagemLoginRemoto, sairRemoto } from './authRemoto.js';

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
    perfil === 'nutricionista' ? 'nutri/Dashboard.html' : perfil === 'administrador' ? 'admin/usuarios.html' : 'auth/auth.html';
  return new URL(`../../../views/html/${caminho}`, import.meta.url).href;
}

let iniciado = false;

// Conecta somente login, saída e controle de acesso da demonstração local.
export async function initAcessoLocal() {
  if (iniciado) return true;
  iniciado = true;
  const formulario = document.getElementById('login-local');
  const formularioRemoto = document.getElementById('login-remoto');
  const pagina = document.querySelector('main[data-page]');
  const perfil = pagina ? (document.body.classList.contains('aluno-page') ? 'aluno' : document.body.classList.contains('admin-page') ? 'administrador' : 'nutricionista') : null;
  if (!formulario && !formularioRemoto && !perfil) return true;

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
  const limparDemoAnterior = () => { try { repositorio().sair(); } catch { /* a sessão remota segue protegida por cookie */ } };
  let sessaoRemotaAtiva = false;

  // A checagem melhora o fluxo da demo; não é uma barreira de autorização real.
  const verificarDemo = () => {
    try {
      const sessao = repositorio().ler();
      if (sessao && (!perfil || sessao.perfil === perfil)) {
        aviso('Demonstração local: esta sessão não foi validada pelo servidor.');
        return true;
      }
      window.location.replace(destino(sessao?.perfil));
    } catch {
      window.location.replace(destino());
    }
    return false;
  };

  const verificar = async () => {
    if (!perfil) {
      if (!formularioRemoto) return true;
      try {
        const sessao = await consultarSessaoRemota();
        sessaoRemotaAtiva = true;
        limparDemoAnterior();
        window.location.replace(destino(sessao.perfil));
        return false;
      } catch (erro) {
        if (erro?.status === 401) return true;
        const estado = document.getElementById('acesso-remoto-status');
        if (estado) estado.textContent = 'Não foi possível verificar uma sessão existente. Você ainda pode tentar entrar.';
        return true;
      }
    }
    try {
      const sessao = await consultarSessaoRemota();
      sessaoRemotaAtiva = true;
      limparDemoAnterior();
      if (sessao.perfil === perfil) return true;
      window.location.replace(destino(sessao.perfil));
      return false;
    } catch (erro) {
      // Só conserva a demonstração após entrada explícita e a identifica na tela.
      try { if (repositorio().ler()) return verificarDemo(); } catch { /* falha fechada abaixo */ }
      if (erro?.status === 401) return verificarDemo();
      const mensagem = 'Não foi possível verificar sua sessão no servidor. Tente novamente.';
      aviso(mensagem);
      return false;
    }
  };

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

  if (formularioRemoto) {
    const botao = document.getElementById('login-remoto-btn');
    formularioRemoto.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      const email = document.getElementById('login-email-remoto');
      const senha = document.getElementById('login-senha-remoto');
      const estado = document.getElementById('acesso-remoto-status');
      if (botao.disabled) return;
      botao.disabled = true;
      estado.textContent = '';
      try {
        const sessao = await entrarRemoto(email.value.trim(), senha.value);
        sessaoRemotaAtiva = true;
        limparDemoAnterior();
        senha.value = '';
        window.location.assign(destino(sessao.perfil));
      } catch (erro) {
        estado.textContent = mensagemLoginRemoto(erro);
        if (erro?.status === 401) senha.focus();
      } finally {
        botao.disabled = false;
      }
    });
  }

  // Delegação atende também à sidebar carregada depois pelo layoutLoader.
  document.addEventListener('click', async (evento) => {
    if (!evento.target.closest('[data-acesso-sair]')) return;
    evento.preventDefault();
    if (sessaoRemotaAtiva) {
      const controle = evento.target.closest('[data-acesso-sair]');
      if (controle.dataset.saindo === 'true') return;
      controle.dataset.saindo = 'true';
      try {
        await sairRemoto();
        sessaoRemotaAtiva = false;
        window.location.replace(destino());
      } catch {
        aviso('Não foi possível encerrar a sessão no servidor. Tente novamente.');
      } finally { delete controle.dataset.saindo; }
      return;
    }
    try {
      repositorio().sair();
      window.location.replace(destino());
    } catch { aviso('Não foi possível encerrar o acesso local. Tente novamente.'); }
  });
  if (perfil) {
    window.addEventListener('pageshow', () => { void verificar(); });
    if (!(await verificar())) return false;
  } else if (formularioRemoto) {
    window.addEventListener('pageshow', () => { void verificar(); });
    void verificar();
  }
  window.addEventListener('storage', (evento) => {
    if (evento.key === CHAVE_ACESSO_LOCAL || evento.key === null) void verificar();
  });
  return true;
}
