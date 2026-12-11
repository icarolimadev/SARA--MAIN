import { listarTickets, resgatarTicket } from '../services/ticketsApi.js';
import { apresentarEstado, classificarErroInterface, criarEstadoInterface } from '../utils/estadosInterface.js';

const ROTULOS = { reservado: 'Reservado', utilizado: 'Utilizado', cancelado: 'Cancelado', almoco: 'Almoço', jantar: 'Jantar', cafe: 'Café da manhã', lanche: 'Lanche da tarde' };
const POR_PAGINA = 20;
const texto = valor => valor == null || valor === '' ? 'Não informado' : String(valor);

export function enter(container) {
  const controller = new AbortController();
  const { signal } = controller;
  const buscar = nome => container.querySelector(`[data-tickets="${nome}"]`);
  const filtros = Object.fromEntries([...container.querySelectorAll('[data-filtro]')].map(el => [el.dataset.filtro, el]));
  let tickets = [], pagina = 1, total = 0, falhaCarga = false;
  const aviso = mensagem => { const status = buscar('aviso'); status.removeAttribute('data-estado'); status.textContent = mensagem; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); };

  function atualizarOpcoes() {
    const conjuntos = {
      ano: tickets.map(item => item.refeicao.data.slice(0, 4)),
      turma: tickets.map(item => item.aluno?.turma), curso: tickets.map(item => item.aluno?.curso),
    };
    for (const [campo, valores] of Object.entries(conjuntos)) {
      const select = filtros[campo], atual = select.value;
      const lista = [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
      select.replaceChildren(select.options[0], ...lista.map(valor => new Option(valor, valor)));
      select.value = lista.includes(atual) ? atual : '';
    }
  }
  function renderizar() {
    const fonte = tickets;
    const filtrados = fonte.filter(item => {
      const data = item.refeicao.data;
      const aluno = item.aluno;
      const status = item.status;
      return (!filtros.ano.value || data.slice(0, 4) === filtros.ano.value) &&
        (!filtros.turma.value || aluno?.turma === filtros.turma.value) &&
        (!filtros.curso.value || aluno?.curso === filtros.curso.value) &&
        (!filtros.mes.value || data.slice(5, 7) === filtros.mes.value) &&
        (!filtros.uso.value || status === filtros.uso.value);
    });
    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
    pagina = Math.min(pagina, totalPaginas);
    const inicio = (pagina - 1) * POR_PAGINA;
    const tbody = buscar('tabela-corpo'); tbody.replaceChildren();
    for (const item of filtrados.slice(inicio, inicio + POR_PAGINA)) {
      const tr = document.createElement('tr'); tr.dataset.id = item.id;
      const aluno = item.aluno;
      const valores = [aluno?.nome, aluno?.curso, aluno?.turma, item.codigo, ROTULOS[item.status], ROTULOS[item.refeicao.tipo] ?? item.refeicao.tipo];
      for (const valor of valores) { const td = document.createElement('td'); td.textContent = texto(valor); tr.append(td); }
      tr.children[4].className = 'text-danger';
      const td = document.createElement('td');
      if (item.status === 'reservado') {
        const botao = document.createElement('button'); botao.type = 'button'; botao.className = 'btn-app--review';
        botao.dataset.action = 'resgatar'; botao.dataset.id = item.id; botao.dataset.version = item.version; botao.textContent = 'Resgatar';
        botao.setAttribute('aria-label', `Resgatar ticket ${item.codigo} de ${texto(aluno?.nome)}`); td.append(botao);
      } else td.textContent = '—';
      tr.append(td); tbody.append(tr);
    }
    if (!filtrados.length) {
      const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 7;
      td.textContent = falhaCarga ? 'Lista indisponível. Consulte o aviso acima e tente novamente.'
        : fonte.length ? 'Nenhum ticket corresponde aos filtros selecionados.' : 'Nenhum ticket encontrado.';
      if (!fonte.length) tr.dataset.estado = falhaCarga ? 'erro' : 'vazio';
      tr.append(td); tbody.append(tr);
    }
    buscar('contador-registros').textContent = `${filtrados.length} ${filtrados.length === 1 ? 'ticket encontrado' : 'tickets encontrados'}`;
    buscar('contador-texto').textContent = filtrados.length ? `Mostrando ${inicio + 1}–${Math.min(inicio + POR_PAGINA, filtrados.length)} de ${filtrados.length} tickets` : 'Mostrando 0 tickets';
    const nav = buscar('paginacao'); nav.replaceChildren(); nav.hidden = false;
    for (const [rotulo, destino] of [['←', pagina - 1], ...Array.from({ length: totalPaginas }, (_, i) => [String(i + 1), i + 1]), ['→', pagina + 1]]) {
      const botao = document.createElement('button'); botao.type = 'button';
      const numerado = /^\d+$/.test(rotulo);
      botao.className = numerado ? 'pagination-app__btn' + (destino === pagina ? ' pagination-app__btn--active' : '') : 'pagination-app__nav';
      botao.setAttribute('aria-label', numerado ? `Página ${destino}` : rotulo === '←' ? 'Página anterior' : 'Próxima página');
      if (numerado && destino === pagina) botao.setAttribute('aria-current', 'page');
      botao.textContent = rotulo; botao.dataset.pagina = destino;
      botao.disabled = destino < 1 || destino > totalPaginas || destino === pagina; nav.append(botao);
    }
  }
  async function carregar() {
    container.querySelector('[data-action="tentar-novamente"]').hidden = true;
    apresentarEstado(buscar('aviso'), criarEstadoInterface('carregando', 'Carregando tickets do servidor…'));
    try {
      const todos = []; let paginaLeitura = 1, totalServidor = Infinity;
      while (todos.length < totalServidor && paginaLeitura <= 100) {
        const resposta = await listarTickets({ pagina: paginaLeitura, tamanhoPagina: 100, signal });
        todos.push(...resposta.data); totalServidor = Number(resposta.meta?.total ?? todos.length);
        if (!resposta.data.length) break;
        paginaLeitura++;
      }
      tickets = todos; falhaCarga = false;
      total = Number(totalServidor);
      atualizarOpcoes(); renderizar();
      if (!tickets.length) apresentarEstado(buscar('aviso'), criarEstadoInterface('vazio', 'Nenhum ticket corresponde aos filtros.'));
      else aviso(`Dados do servidor · ${total} ticket(s)`);
    } catch (erro) {
      tickets = []; falhaCarga = true; renderizar(); apresentarEstado(buscar('aviso'), classificarErroInterface(erro));
      container.querySelector('[data-action="tentar-novamente"]').hidden = false;
    }
  }
  async function resgatar(botao) {
    botao.disabled = true; aviso('Confirmando resgate…');
    try { await resgatarTicket(botao.dataset.id, Number(botao.dataset.version), { signal }); await carregar(); aviso('Ticket resgatado. Lista atualizada com dados do servidor.'); }
    catch (erro) { apresentarEstado(buscar('aviso'), classificarErroInterface(erro)); botao.disabled = false; }
  }
  container.addEventListener('change', event => { if (event.target.matches('[data-filtro]')) { pagina = 1; carregar(); } }, { signal });
  container.addEventListener('click', event => {
    const botao = event.target.closest('button'); if (!botao) return;
    if (botao.dataset.action === 'resgatar') resgatar(botao);
    if (botao.dataset.action === 'tentar-novamente') carregar();
    if (botao.dataset.action === 'limpar-filtros') { Object.values(filtros).forEach(select => { select.value = ''; }); pagina = 1; carregar(); }
    if (botao.dataset.pagina && !botao.disabled) { pagina = Number(botao.dataset.pagina); renderizar(); buscar('tabela-wrapper').focus(); }
  }, { signal });
  carregar();
  return () => { controller.abort(); };
}
