/* Autenticação e controle de sessão exclusivamente pelo backend. */
import { consultarSessaoRemota, entrarRemoto, mensagemLoginRemoto, sairRemoto } from './authRemoto.js';

// URLs relativas ao módulo funcionam também quando o projeto usa um subdiretório.
function destino(perfil) {
  const caminho = perfil === 'aluno' ? 'aluno/Dashboard.html' :
    perfil === 'nutricionista' ? 'nutri/Dashboard.html' : perfil === 'administrador' ? 'admin/usuarios.html' : 'auth/auth.html';
  return new URL(`../../../views/html/${caminho}`, import.meta.url).href;
}

let iniciado = false;

// Conecta login, saída e controle de sessão remota.
export async function initAcessoLocal() {
  if (iniciado) return true;
  iniciado = true;
  const formularioRemoto = document.getElementById('login-remoto');
  const pagina = document.querySelector('main[data-page]');
  const perfil = pagina ? (document.body.classList.contains('aluno-page') ? 'aluno' : document.body.classList.contains('admin-page') ? 'administrador' : 'nutricionista') : null;
  if (!formularioRemoto && !perfil) return true;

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
  let sessaoRemotaAtiva = false;

  const verificar = async () => {
    if (!perfil) {
      if (!formularioRemoto) return true;
      try {
        const sessao = await consultarSessaoRemota();
        sessaoRemotaAtiva = true;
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
      if (sessao.perfil === perfil) return true;
      window.location.replace(destino(sessao.perfil));
      return false;
    } catch (erro) {
      if (erro?.status === 401) {
        window.location.replace(destino());
        return false;
      }
      const mensagem = 'Não foi possível verificar sua sessão no servidor. Tente novamente.';
      aviso(mensagem);
      return false;
    }
  };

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
    aviso('Não foi possível validar a sessão no servidor. Atualize a página e tente novamente.');
  });
  if (perfil) {
    window.addEventListener('pageshow', () => { void verificar(); });
    if (!(await verificar())) return false;
  } else if (formularioRemoto) {
    window.addEventListener('pageshow', () => { void verificar(); });
    void verificar();
  }
  return true;
}
