import { listarTickets, cancelarTicket } from '../services/ticketsApi.js';
import { apresentarEstado, classificarErroInterface, criarEstadoInterface } from '../utils/estadosInterface.js';

const TIPOS = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar' };
const STATUS = { reservado: 'Reservado', utilizado: 'Utilizado', cancelado: 'Cancelado' };
const dataBR = valor => new Date(`${valor}T12:00:00`).toLocaleDateString('pt-BR');
const el = (tag, classe, texto) => { const node = document.createElement(tag); if (classe) node.className = classe; if (texto != null) node.textContent = texto; return node; };

export function enter(container) {
  const controller = new AbortController();
  const { signal } = controller;
  const lista = container.querySelector('.aluno-tickets-lista');
  const aviso = container.querySelector('#aluno-tickets-aviso');
  const retry = el('button', 'aluno-botao', 'Tentar novamente');
  retry.type = 'button'; retry.dataset.ticketsRetry = '';
  retry.hidden = true;
  aviso.after(retry);
  let tickets = [], pagina = 1, total = 0, carregando = false, mais = null, falhaCarga = false;

  function filtros() {
    const mes = container.querySelector('#aluno-filtro-mes').value;
    const ano = container.querySelector('#aluno-filtro-ano').value;
    const status = container.querySelector('#aluno-filtro-status').value;
    return { mes: mes === 'todos' ? '' : mes, ano: ano === 'todos' ? '' : ano, status: status === 'todos' ? '' : status };
  }
  function renderizar() {
    const { mes, ano, status } = filtros();
    const filtrados = tickets.filter(item => (!mes || item.refeicao.data.slice(5, 7) === mes) &&
      (!ano || item.refeicao.data.slice(0, 4) === ano) && (!status || item.status === status));
    lista.replaceChildren();
    for (const ticket of filtrados) {
      const card = el('article', 'aluno-ticket');
      card.dataset.ticketId = ticket.id;
      card.dataset.alunoMes = ticket.refeicao.data.slice(5, 7);
      card.dataset.alunoAno = ticket.refeicao.data.slice(0, 4);
      card.dataset.alunoStatus = ticket.status;
      const header = el('header', 'aluno-ticket-cabecalho');
      const refeicao = el('div', 'aluno-ticket-refeicao');
      refeicao.append(el('p', 'aluno-ticket-label', 'Refeição'), el('h3', 'aluno-ticket-nome', TIPOS[ticket.refeicao.tipo]));
      header.append(refeicao, el('span', `aluno-status aluno-status-${ticket.status}`, STATUS[ticket.status] ?? ticket.status));
      const dados = el('dl', 'aluno-ticket-dados');
      for (const [rotulo, valor] of [['Data', dataBR(ticket.refeicao.data)], ['Ticket', ticket.codigo]]) {
        const bloco = el('div', 'aluno-ticket-dado'); bloco.append(el('dt', 'aluno-ticket-termo', rotulo), el('dd', 'aluno-ticket-valor', valor)); dados.append(bloco);
      }
      card.append(header, dados);
      if (ticket.status === 'reservado') {
        const cancelar = el('button', 'aluno-botao aluno-ticket-cancelar', 'Cancelar reserva');
        cancelar.type = 'button'; cancelar.dataset.ticketCancel = ticket.id; cancelar.dataset.version = ticket.version;
        card.append(cancelar);
      }
      lista.append(card);
    }
    if (!filtrados.length) {
      const vazio = el('p', 'aluno-tickets-vazio', falhaCarga
        ? 'Lista indisponível. Consulte o aviso acima e tente novamente.'
        : tickets.length ? 'Nenhum ticket corresponde aos filtros.' : 'Você ainda não tem tickets.');
      vazio.dataset.estado = falhaCarga ? 'erro' : 'vazio'; lista.append(vazio);
    }
    if (mais) lista.append(mais);
    container.querySelector('.aluno-tickets-contagem').textContent = `${filtrados.length} ${filtrados.length === 1 ? 'ticket encontrado' : 'tickets encontrados'}`;
  }
  async function carregar() {
    if (carregando || signal.aborted) return;
    carregando = true; retry.hidden = true; apresentarEstado(aviso, criarEstadoInterface('carregando', 'Carregando seus tickets…'));
    try {
      const blocos = []; let atual = 1, totalServidor = Infinity;
      while (blocos.length < totalServidor && atual <= 100) {
        const resposta = await listarTickets({ pagina: atual, tamanhoPagina: 100, signal });
        blocos.push(...resposta.data); totalServidor = Number(resposta.meta?.total ?? blocos.length);
        if (!resposta.data.length) break;
        atual++;
      }
      tickets = blocos; total = Number(totalServidor);
      falhaCarga = false;
      const anoSelect = container.querySelector('#aluno-filtro-ano');
      const anoAtual = anoSelect.value;
      const anos = [...new Set(tickets.map(item => item.refeicao.data.slice(0, 4)))].sort().reverse();
      anoSelect.replaceChildren(new Option('Ano — todos', 'todos'), ...anos.map(ano => new Option(ano, ano)));
      anoSelect.value = anos.includes(anoAtual) ? anoAtual : 'todos';
      renderizar();
      aviso.removeAttribute('data-estado'); aviso.textContent = 'Dados do servidor'; aviso.setAttribute('role', 'status'); aviso.setAttribute('aria-live', 'polite');
      mais = null;
    } catch (erro) {
      tickets = []; falhaCarga = true; renderizar(); apresentarEstado(aviso, classificarErroInterface(erro)); retry.hidden = false;
    } finally { carregando = false; }
  }
  container.addEventListener('change', event => {
    if (event.target.matches('#aluno-filtro-mes, #aluno-filtro-ano, #aluno-filtro-status')) renderizar();
  }, { signal });
  container.addEventListener('click', async event => {
    const botao = event.target.closest('button'); if (!botao) return;
    if (botao === retry) { carregar(); return; }
    if (!botao.dataset.ticketCancel) return;
    botao.disabled = true; aviso.textContent = 'Cancelando reserva…';
    try { await cancelarTicket(botao.dataset.ticketCancel, Number(botao.dataset.version), { signal }); pagina = 1; await carregar(); }
    catch (erro) { apresentarEstado(aviso, classificarErroInterface(erro)); botao.disabled = false; }
  }, { signal });
  carregar();
  return () => { controller.abort(); retry.remove(); };
}
