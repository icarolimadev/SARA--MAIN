import { criarServicoUsuariosApi } from '../services/api/usuarios.js';
import { criarModalRevisao } from '../components/revisaoModal.js';
import { apresentarEstado, classificarErroInterface, criarEstadoInterface } from '../utils/estadosInterface.js';

const ROTULOS = { pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado' };
const POR_PAGINA = 5;
const texto = valor => valor == null || valor === '' ? 'Não informado' : String(valor);
const dataCadastro = valor => valor ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza' }).format(new Date(valor)) : 'Não informado';

export function enter(container, { servico = criarServicoUsuariosApi() } = {}) {
  const controller = new AbortController(), { signal } = controller;
  const buscar = nome => container.querySelector(`[data-usuarios="${nome}"]`);
  const filtros = Object.fromEntries([...container.querySelectorAll('[data-filtro]')].map(el => [el.dataset.filtro, el]));
  let alunos = [], pagina = 1, total = 0, modal, criandoModal, idEmRevisao, abrindo = false, erroCarga = false;
  const aviso = mensagem => { const status = buscar('aviso'); status.removeAttribute('data-estado'); status.textContent = mensagem; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); };

  function atualizarOrigem() {
    if (!modal || !idEmRevisao) return;
    const botao = [...container.querySelectorAll('[data-action="revisar"]')].find(el => el.dataset.id === idEmRevisao);
    modal.setOrigem(botao ?? container.querySelector('#usuarios-titulo'));
  }
  function opcoes() {
    for (const [campo, valores] of Object.entries({
      ano: alunos.map(a => a.criadoEm ? new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'America/Fortaleza' }).format(new Date(a.criadoEm)) : ''),
      turma: alunos.map(a => a.cadastro.turma), curso: alunos.map(a => a.cadastro.curso),
    })) {
      const select = filtros[campo], atual = select.value;
      const lista = [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
      select.replaceChildren(select.options[0], ...lista.map(valor => new Option(valor, valor)));
      select.value = lista.includes(atual) ? atual : '';
    }
  }
  function filtrosAplicados() {
    const ano = filtros.ano.value, status = filtros.status.value, turma = filtros.turma.value, curso = filtros.curso.value;
    return alunos.filter(item => (!ano || (item.criadoEm && new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'America/Fortaleza' }).format(new Date(item.criadoEm)) === ano)) &&
      (!status || item.statusCadastro === status) && (!turma || item.cadastro.turma === turma) && (!curso || item.cadastro.curso === curso));
  }
  function renderizar() {
    const tbody = buscar('tabela-corpo'); tbody.replaceChildren();
    const exibidos = filtrosAplicados();
    for (const aluno of exibidos) {
      const tr = document.createElement('tr'); tr.dataset.id = aluno.id;
      for (const valor of [aluno.cadastro.nome, aluno.cadastro.email, aluno.cadastro.curso, dataCadastro(aluno.criadoEm), ROTULOS[aluno.statusCadastro]]) {
        const td = document.createElement('td'); td.textContent = texto(valor); tr.append(td);
      }
      tr.children[4].className = 'text-danger';
      const td = document.createElement('td');
      if (aluno.statusCadastro === 'pendente') {
        const botao = document.createElement('button'); botao.type = 'button'; botao.className = 'btn-app--review';
        botao.dataset.action = 'revisar'; botao.dataset.id = aluno.id; botao.textContent = 'revisar';
        botao.setAttribute('aria-label', `Revisar cadastro de ${texto(aluno.cadastro.nome)}`); td.append(botao);
      } else td.textContent = '—';
      tr.append(td); tbody.append(tr);
    }
    if (!exibidos.length) {
      const tr = document.createElement('tr'), td = document.createElement('td'); tr.dataset.estado = erroCarga ? 'erro' : 'vazio'; td.colSpan = 6;
      td.textContent = erroCarga ? 'Lista indisponível. Consulte o aviso acima e tente novamente.' : 'Nenhum aluno corresponde aos filtros.';
      tr.append(td); tbody.append(tr);
    }
    const inicio = total ? (pagina - 1) * POR_PAGINA + 1 : 0;
    buscar('contador-alunos').textContent = `${total} ${total === 1 ? 'aluno encontrado' : 'alunos encontrados'}`;
    buscar('contador-texto').textContent = total ? `Mostrando ${inicio}–${Math.min(inicio + alunos.length - 1, total)} de ${total} alunos` : 'Mostrando 0 alunos';
    const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA)), nav = buscar('paginacao'); nav.replaceChildren(); nav.hidden = false;
    for (const [rotulo, destino] of [['←', pagina - 1], ...Array.from({ length: totalPaginas }, (_, i) => [String(i + 1), i + 1]), ['→', pagina + 1]]) {
      const botao = document.createElement('button'); botao.type = 'button'; const numerado = /^\d+$/.test(rotulo);
      botao.className = numerado ? 'pagination-app__btn' + (destino === pagina ? ' pagination-app__btn--active' : '') : 'pagination-app__nav';
      botao.setAttribute('aria-label', numerado ? `Página ${destino}` : rotulo === '←' ? 'Página anterior' : 'Próxima página');
      if (numerado && destino === pagina) botao.setAttribute('aria-current', 'page');
      botao.textContent = rotulo; botao.dataset.pagina = destino; botao.disabled = destino < 1 || destino > totalPaginas || destino === pagina; nav.append(botao);
    }
    atualizarOrigem();
  }
  async function carregar() {
    if (signal.aborted) return;
    apresentarEstado(buscar('aviso'), criarEstadoInterface('carregando', 'Carregando alunos do servidor…'));
    try {
      const parametros = { pagina, tamanho: POR_PAGINA, perfil: 'aluno', signal };
      // API pagina por status/ano; filtros de curso e turma são mantidos locais
      // no conjunto obtido até que o endpoint permita combinações completas.
      if (filtros.status.value) parametros.statusCadastro = filtros.status.value;
      if (filtros.ano.value) parametros.anoCadastro = filtros.ano.value;
      parametros.pagina = filtros.curso.value || filtros.turma.value ? 1 : pagina;
      parametros.tamanho = filtros.curso.value || filtros.turma.value ? 100 : POR_PAGINA;
      const resultado = await servico.listar(parametros);
      if (signal.aborted) return;
      alunos = resultado.itens.map(item => ({ ...item, cadastro: { nome: item.nome, email: item.email, curso: item.curso, turma: item.turma } }));
      total = resultado.total; erroCarga = false; opcoes();
      if (filtros.curso.value || filtros.turma.value) {
        alunos = alunos.filter(item => (!filtros.curso.value || item.cadastro.curso === filtros.curso.value) && (!filtros.turma.value || item.cadastro.turma === filtros.turma.value));
        total = alunos.length;
      }
      renderizar();
      if (total) aviso('Dados carregados do servidor.'); else apresentarEstado(buscar('aviso'), criarEstadoInterface('vazio', 'Nenhum aluno corresponde aos filtros.'));
      container.querySelector('[data-action="tentar-novamente"]').hidden = true;
    } catch (erro) {
      if (signal.aborted) return;
      alunos = []; total = 0; erroCarga = true; renderizar(); apresentarEstado(buscar('aviso'), classificarErroInterface(erro));
      container.querySelector('[data-action="tentar-novamente"]').hidden = false;
    }
  }
  async function revisar(botao) {
    if (abrindo) return;
    abrindo = true; botao.disabled = true; aviso('Carregando revisão…'); const id = botao.dataset.id; idEmRevisao = id;
    try {
      if (!modal) { criandoModal ??= criarModalRevisao({ signal }); modal = await criandoModal; }
      if (signal.aborted) return;
      botao.disabled = false;
      await modal.abrir({
        tipo: 'cadastro', trigger: botao, demonstracao: false,
        carregar: () => servico.consultar(id, { signal }),
        decidir: async (decisao, motivo) => {
          const nome = alunos.find(aluno => aluno.id === id)?.cadastro.nome;
          await servico.decidir(id, decisao, motivo, { signal }); pagina = 1; await carregar();
          aviso(`Cadastro de ${texto(nome)} ${ROTULOS[decisao].toLowerCase()}.`);
          return { statusCadastro: decisao, cadastro: { nome } };
        },
      });
    } catch (erro) { if (!signal.aborted) { criandoModal = null; aviso(erro.message); } }
    finally { abrindo = false; if (!signal.aborted) botao.disabled = false; }
  }
  container.addEventListener('change', event => { if (event.target.matches('[data-filtro]')) { pagina = 1; void carregar(); } }, { signal });
  container.addEventListener('click', event => {
    const botao = event.target.closest('button'); if (!botao) return;
    if (botao.dataset.action === 'revisar') void revisar(botao);
    if (botao.dataset.action === 'tentar-novamente') void carregar();
    if (botao.dataset.action === 'limpar-filtros') { Object.values(filtros).forEach(select => { select.value = ''; }); pagina = 1; void carregar(); }
    if (botao.dataset.pagina && !botao.disabled) { pagina = Number(botao.dataset.pagina); void carregar(); buscar('tabela-wrapper').focus(); }
  }, { signal });
  void carregar();
  return () => { controller.abort(); modal?.destroy(); };
}
