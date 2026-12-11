import { criarClienteApi, ErroApi } from './api/cliente.js';

const api = criarClienteApi();

function normalizarSessao(dados) {
  if (!dados || typeof dados !== 'object' || typeof dados.id !== 'string' ||
      typeof dados.nomeCompleto !== 'string' || !['aluno', 'nutricionista', 'administrador'].includes(dados.perfil)) {
    throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
  }
  return {
    id: dados.id,
    nome: dados.nomeCompleto,
    perfil: dados.perfil,
    statusCadastro: dados.statusCadastro,
    situacaoConta: dados.situacaoConta,
    emailVerificado: dados.emailVerificado,
  };
}

export async function entrarRemoto(email, senha) {
  const csrfToken = await api.obterTokenCsrf();
  const dados = await api('/auth/login', {
    method: 'POST',
    body: { emailInstitucional: email, senha },
    csrfToken,
  });
  return normalizarSessao(dados);
}

export async function consultarSessaoRemota() {
  return normalizarSessao(await api('/auth/me'));
}

export async function sairRemoto() {
  const csrfToken = await api.obterTokenCsrf();
  await api('/auth/logout', { method: 'POST', csrfToken });
}

export function mensagemLoginRemoto(erro) {
  if (erro instanceof ErroApi && erro.status === 401) return 'E-mail institucional ou senha inválidos.';
  if (erro instanceof ErroApi && erro.status === 403) return 'Não foi possível validar a segurança da sessão. Recarregue a página e tente novamente.';
  if (erro instanceof ErroApi && erro.status === 0) return 'Não foi possível conectar à API. Verifique a configuração e tente novamente.';
  return 'Não foi possível entrar. Tente novamente.';
}
