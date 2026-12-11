import { criarDadosRevisaoDemo } from './dadosRevisaoDemo.js';
import { CAMPOS_CADASTRO_REVISAO, STATUS_REVISAO, STATUS_TICKET, revisarCadastro, revisarTicket, selecionarCadastroParaRevisao } from '../utils/revisao.js';

export const CHAVE_REVISAO_DEMO = 'sara.revisao.demo.v1';
const objeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const identificador = valor => typeof valor === 'string' && valor.trim().length > 0;

// Compatibilidade com os exemplos antigos, sem apagar decisões ou outros campos.
// A leitura adapta em memória; a próxima decisão persiste a base atualizada.
function atualizarPadrao(base) {
  if (!objeto(base) || base.versao !== 1) return base;
  for (const aluno of Array.isArray(base.alunos) ? base.alunos : []) {
    if (objeto(aluno?.cadastro) && typeof aluno.cadastro.turma === 'string' && /^0*[123]$/.test(aluno.cadastro.turma)) {
      aluno.cadastro.turma = ({ 1: '2026', 2: '2025', 3: '2024' })[Number(aluno.cadastro.turma)];
    }
  }
  const exemplos = criarDadosRevisaoDemo().tickets;
  for (const ticket of Array.isArray(base.tickets) ? base.tickets : []) {
    const exemplo = exemplos.find(item => item.id === ticket?.id);
    if (exemplo && ticket.codigo === `DEMO-${ticket.id.slice(-1).padStart(4, '0')}`) {
      ticket.codigo = exemplo.codigo;
    }
  }
  return base;
}

function validarBase(base) {
  if (!objeto(base) || base.versao !== 1 || !Array.isArray(base.alunos) || !Array.isArray(base.tickets)) throw new Error();
  for (const registros of [base.alunos, base.tickets]) {
    const ids = new Set();
    for (const registro of registros) {
      if (!objeto(registro) || !identificador(registro.id) || ids.has(registro.id)) throw new Error();
      ids.add(registro.id);
    }
  }
  for (const aluno of base.alunos) {
    if (!STATUS_REVISAO.includes(aluno.statusCadastro) || !objeto(aluno.cadastro)) throw new Error();
    if (aluno.criadoEm !== null && (typeof aluno.criadoEm !== 'string' || !Number.isFinite(Date.parse(aluno.criadoEm)))) throw new Error();
    for (const campo of CAMPOS_CADASTRO_REVISAO) {
      const valor = aluno.cadastro[campo];
      if (valor != null && typeof valor !== (campo === 'termos' ? 'boolean' : 'string')) throw new Error();
    }
    if (aluno.cadastro.turma != null && !/^\d{4}$/.test(aluno.cadastro.turma)) throw new Error();
    if (Object.keys(aluno.cadastro).some(campo => !CAMPOS_CADASTRO_REVISAO.includes(campo))) throw new Error();
  }
  for (const ticket of base.tickets) {
    if (!['alunoId', 'codigo', 'refeicaoId', 'data', 'tipo'].every(campo => identificador(ticket[campo])) ||
        !STATUS_TICKET.includes(ticket.status) || !STATUS_REVISAO.includes(ticket.statusRevisao)) throw new Error();
    const data = new Date(`${ticket.data}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ticket.data) || !Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== ticket.data) throw new Error();
  }
  return base;
}

/** Repositório local da demonstração, separado do login e do cadastro real.
 * Consultas não gravam. A primeira decisão persiste a base e as posteriores
 * sempre releem o storage, evitando usar um status antigo guardado pela tela.
 */
export function criarRepositorioRevisaoDemo(getStorage = () => window.localStorage) {
  function ler() {
    let texto;
    try { texto = getStorage().getItem(CHAVE_REVISAO_DEMO); }
    catch { throw new Error('Não foi possível acessar os dados de demonstração neste navegador.'); }
    try { return validarBase(atualizarPadrao(texto === null ? criarDadosRevisaoDemo() : JSON.parse(texto))); }
    catch { throw new Error('Os dados de demonstração estão inválidos. O conteúdo armazenado foi preservado.'); }
  }
  function salvar(base) {
    try { getStorage().setItem(CHAVE_REVISAO_DEMO, JSON.stringify(base)); }
    catch { throw new Error('Não foi possível salvar a revisão neste navegador. Verifique o espaço e as permissões e tente novamente.'); }
  }
  function encontrar(registros, id, nome) {
    const registro = registros.find(item => item.id === id);
    if (!registro) throw new Error(`${nome} não encontrado.`);
    return registro;
  }
  function alunoParaRevisao(aluno) {
    return { id: aluno.id, criadoEm: aluno.criadoEm, statusCadastro: aluno.statusCadastro, cadastro: selecionarCadastroParaRevisao(aluno.cadastro) };
  }
  function ticketParaRevisao(base, ticket) {
    const aluno = encontrar(base.alunos, ticket.alunoId, 'Aluno vinculado ao ticket');
    const { nome, turma, curso, foto } = selecionarCadastroParaRevisao(aluno.cadastro);
    return { ticket: { ...ticket }, aluno: { id: aluno.id, nome, turma, curso, foto } };
  }
  return {
    origem: 'demonstracao-local',
    listarAlunos() { return ler().alunos.map(alunoParaRevisao); },
    consultarAluno(id) { return alunoParaRevisao(encontrar(ler().alunos, id, 'Aluno')); },
    listarTickets() {
      const base = ler();
      return base.tickets.map(ticket => ticketParaRevisao(base, ticket));
    },
    consultarTicket(id) {
      const base = ler();
      return ticketParaRevisao(base, encontrar(base.tickets, id, 'Ticket'));
    },
    decidirCadastro(id, decisao) {
      const base = ler();
      const atualizado = revisarCadastro(encontrar(base.alunos, id, 'Aluno'), decisao);
      base.alunos = base.alunos.map(aluno => aluno.id === id ? atualizado : aluno);
      salvar(base);
      return alunoParaRevisao(atualizado);
    },
    decidirTicket(id, decisao) {
      const base = ler();
      const atualizado = revisarTicket(encontrar(base.tickets, id, 'Ticket'), decisao);
      const resultado = ticketParaRevisao(base, atualizado);
      base.tickets = base.tickets.map(ticket => ticket.id === id ? atualizado : ticket);
      salvar(base);
      return resultado;
    },
  };
}
