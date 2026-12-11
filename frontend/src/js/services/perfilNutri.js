import { CAMPOS_EDITAVEIS, CAMPOS_FIXOS, DURACAO_EDICAO } from '../utils/edicaoPerfilNutri.js';

const MENSAGENS = {
  indisponivel: 'A edição protegida ainda não está disponível. O serviço de autenticação precisa estar conectado.',
  senha_incorreta: 'Senha incorreta. Confira e tente novamente.',
  sessao_expirada: 'Sua sessão expirou. Entre novamente para continuar.',
  autorizacao_expirada: 'O período de edição expirou. Confirme sua senha novamente.',
  conflito: 'Os dados foram atualizados em outra sessão. Consulte o perfil novamente antes de salvar.',
  invalido: 'Não foi possível validar os dados. Confira os campos informados.',
  falha: 'Não foi possível concluir a solicitação. Tente novamente.',
};
export function erroPerfil(codigo) {
  const erro = new Error(MENSAGENS[codigo] ?? MENSAGENS.falha);
  erro.codigo = Object.hasOwn(MENSAGENS, codigo) ? codigo : 'falha';
  return erro;
}

function normalizarEstado(estado) {
  if (!estado || !Number.isFinite(Date.parse(estado.servidorAgora)) || typeof estado.autorizacao?.ativa !== 'boolean') throw erroPerfil('falha');
  const { perfil, autorizacao } = estado;
  if (!perfil || typeof perfil.id !== 'string' || !perfil.id || typeof perfil.versao !== 'string' || !perfil.versao) throw erroPerfil('falha');
  const campos = [...CAMPOS_EDITAVEIS.filter(c => c !== 'senha'), ...CAMPOS_FIXOS];
  // A API não deve retornar credenciais; nunca propagar propriedades extras para a interface.
  if (['senha', 'hash', 'senhaHash', 'password', 'passwordHash'].some(c => Object.hasOwn(perfil, c))) throw erroPerfil('falha');
  for (const campo of campos) if (perfil[campo] != null && typeof perfil[campo] !== 'string') throw erroPerfil('falha');
  let prazo = { ativa: false, expiraEm: null };
  if (autorizacao.ativa) {
    const restante = Date.parse(autorizacao.expiraEm) - Date.parse(estado.servidorAgora);
    if (!Number.isFinite(restante) || restante > DURACAO_EDICAO) throw erroPerfil('falha');
    if (restante > 0) prazo = { ativa: true, expiraEm: autorizacao.expiraEm };
  }
  return {
    perfil: { id: perfil.id, versao: perfil.versao, ...Object.fromEntries(campos.map(c => [c, perfil[c] ?? ''])) },
    servidorAgora: estado.servidorAgora, autorizacao: prazo,
  };
}

/** Fronteira injetável com a futura API. Sem adaptador, falha fechado.
 * Implementação HTTP/sessão/CSRF pertence ao backend e à sua integração.
 * consultar/autorizar/salvar retornam { perfil, servidorAgora, autorizacao }.
 */
export function criarServicoPerfilNutri(adaptador = {}) {
  async function chamar(operacao, dados, signal) {
    if (typeof adaptador[operacao] !== 'function') throw erroPerfil('indisponivel');
    try {
      signal?.throwIfAborted();
      const resultado = await adaptador[operacao](dados, { signal });
      signal?.throwIfAborted();
      return resultado;
    } catch (erro) {
      if (erro?.name === 'AbortError') throw erro;
      // Nunca exibe erro técnico que possa conter credenciais enviadas na requisição.
      throw erroPerfil(erro?.codigo);
    }
  }
  return {
    async consultar({ signal } = {}) { return normalizarEstado(await chamar('consultar', undefined, signal)); },
    async autorizar(senha, { signal } = {}) {
      if (typeof senha !== 'string' || !senha) throw erroPerfil('senha_incorreta');
      return normalizarEstado(await chamar('autorizar', { senha }, signal));
    },
    async salvar(alteracoes, versao, { signal } = {}) {
      if (!alteracoes || typeof versao !== 'string' || !versao || !Object.keys(alteracoes).length ||
          Object.keys(alteracoes).some(c => !CAMPOS_EDITAVEIS.includes(c) || typeof alteracoes[c] !== 'string')) throw erroPerfil('invalido');
      return normalizarEstado(await chamar('salvar', { alteracoes: { ...alteracoes }, versao }, signal));
    },
    async encerrar({ signal } = {}) {
      const resultado = await chamar('encerrar', undefined, signal);
      if (resultado?.encerrada !== true) throw erroPerfil('falha');
    },
  };
}
