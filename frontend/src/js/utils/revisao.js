// Contrato de revisão do frontend. Funções puras: sem DOM ou persistência.
export const STATUS_REVISAO = Object.freeze(['pendente', 'aprovado', 'recusado']);
export const STATUS_TICKET = Object.freeze(['reservado', 'utilizado', 'cancelado', 'expirado']);

// Lista explícita impede que senha, confirmação ou campos internos cheguem ao modal.
export const CAMPOS_CADASTRO_REVISAO = Object.freeze([
  'nome', 'nomeSocial', 'nascimento', 'sexo', 'cidade', 'telefone',
  'matricula', 'curso', 'turma', 'email', 'restricao', 'tipoRestricao',
  'alimentos', 'alergias', 'observacoes', 'raca', 'pcd', 'foto', 'termos',
]);

/** Seleciona dados já validados do cadastro; ausência permanece null. */
export function selecionarCadastroParaRevisao(cadastro) {
  return Object.fromEntries(CAMPOS_CADASTRO_REVISAO.map(campo => [campo, cadastro[campo] ?? null]));
}

/**
 * Aluno: { id: string, cadastro: campos acima, statusCadastro, criadoEm: string|null }.
 * Ticket: { id: string, alunoId: string, codigo: string, refeicaoId: string,
 *   data: string, tipo: string, status, statusRevisao }.
 * IDs e matrícula são strings; turma usa o ano de ingresso com quatro dígitos (ex.: '2026'). Foto será uma URL para exibição;
 * o File do formulário será convertido pela futura camada de dados.
 */
export function podeRevisarCadastro(aluno) {
  return aluno?.statusCadastro === 'pendente';
}

export function podeRevisarTicket(ticket) {
  return ticket?.statusRevisao === 'pendente' && ticket.status === 'reservado';
}

function validarDecisao(decisao) {
  if (!['aprovado', 'recusado'].includes(decisao)) throw new Error('Decisão de revisão inválida.');
}

// Retornam cópias: a tela só deverá substituir seu registro depois de salvar.
export function revisarCadastro(aluno, decisao) {
  validarDecisao(decisao);
  if (!podeRevisarCadastro(aluno)) throw new Error('Este cadastro não está pendente de revisão.');
  return { ...aluno, statusCadastro: decisao };
}

export function revisarTicket(ticket, decisao) {
  validarDecisao(decisao);
  if (!podeRevisarTicket(ticket)) throw new Error('Este ticket não está disponível para revisão.');
  return { ...ticket, statusRevisao: decisao };
}
