/** Vocabulário compartilhado de estados para futuras telas integradas. */
export const ESTADOS_INTERFACE = Object.freeze({
  carregando: Object.freeze({ codigo: 'carregando', mensagem: 'Carregando…' }),
  erro: Object.freeze({ codigo: 'erro', mensagem: 'Não foi possível carregar os dados. Tente novamente.' }),
  vazio: Object.freeze({ codigo: 'vazio', mensagem: 'Nenhum resultado encontrado.' }),
  sessaoExpirada: Object.freeze({ codigo: 'sessao-expirada', mensagem: 'Sua sessão expirou. Entre novamente para continuar.' }),
  conflitoVersao: Object.freeze({ codigo: 'conflito-versao', mensagem: 'Os dados foram alterados em outra sessão. Atualize antes de salvar.' }),
});

/** Retorna cópia para a tela poder fornecer contexto sem mudar os valores comuns. */
export function criarEstadoInterface(tipo, mensagem) {
  const estado = ESTADOS_INTERFACE[tipo];
  if (!estado) throw new TypeError(`Estado de interface desconhecido: ${tipo}`);
  return { ...estado, ...(typeof mensagem === 'string' && mensagem.trim() ? { mensagem: mensagem.trim() } : {}) };
}

/** Classifica falhas comuns de transporte/versão sem esconder a mensagem técnica já saneada. */
export function classificarErroInterface(erro, fallback) {
  if (erro?.status === 401 || erro?.codigo === 'NAO_AUTENTICADO') {
    return criarEstadoInterface('sessaoExpirada');
  }
  if ([409, 412, 428].includes(erro?.status) ||
      ['VERSAO_DESATUALIZADA', 'VERSAO_OBRIGATORIA', 'TRANSICAO_TICKET_INVALIDA'].includes(erro?.codigo)) {
    return criarEstadoInterface('conflitoVersao', erro?.message || undefined);
  }
  return criarEstadoInterface('erro', erro?.message || fallback);
}

/** Marca estados de texto nas telas para estilo e leitores de tela compartilhados. */
export function apresentarEstado(elemento, estado) {
  if (!elemento || !estado) return;
  elemento.dataset.estado = estado.codigo;
  elemento.textContent = estado.mensagem;
  elemento.setAttribute('role', estado.codigo === 'erro' || estado.codigo === 'sessao-expirada' || estado.codigo === 'conflito-versao' ? 'alert' : 'status');
  elemento.setAttribute('aria-live', estado.codigo === 'erro' || estado.codigo === 'sessao-expirada' || estado.codigo === 'conflito-versao' ? 'assertive' : 'polite');
}
