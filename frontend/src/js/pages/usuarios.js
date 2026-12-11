import { criarRepositorioRevisaoDemo, CHAVE_REVISAO_DEMO } from '../services/revisaoDemo.js';
import { criarModalRevisao } from '../components/revisaoModal.js';

const ROTULOS = { pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado' };
const POR_PAGINA = 5;
const texto = valor => valor == null || valor === '' ? 'Não informado' : String(valor);
const dataCadastro = valor => valor ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza' }).format(new Date(valor)) : 'Não informado';
const anoCadastro = valor => valor ? new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'America/Fortaleza' }).format(new Date(valor)) : '';

export function enter(container) {
  const controller = new AbortController();
  const { signal } = controller;
  const repo = criarRepositorioRevisaoDemo();
  const buscar = nome => container.querySelector(`[data-usuarios="${nome}"]`);
  const filtros = Object.fromEntries([...container.querySelectorAll('[data-filtro]')].map(el => [el.dataset.filtro, el]));
  let alunos = [], pagina = 1, modal, criandoModal, idEmRevisao, abrindo = false;
  const aviso = mensagem => { buscar('aviso').textContent = mensagem; };

  function atualizarOrigem() {
    if (!modal || !idEmRevisao) return;
    const botao = [...container.querySelectorAll('[data-action="revisar"]')].find(el => el.dataset.id === idEmRevisao);
    modal.setOrigem(botao ?? container.querySelector('#usuarios-titulo'));
  }
  function opcoes() {
    for (const [campo, valores] of Object.entries({ ano: alunos.map(a => anoCadastro(a.criadoEm)), turma: alunos.map(a => a.cadastro.turma), curso: alunos.map(a => a.cadastro.curso) })) {
      const select = filtros[campo], atual = select.value;
      const lista = [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
      select.replaceChildren(select.options[0], ...lista.map(valor => new Option(valor, valor)));
      select.value = lista.includes(atual) ? atual : '';
    }
  }
  function renderizar() {
    const filtrados = alunos.filter(a => (!filtros.status.value || a.statusCadastro === filtros.status.value) &&
      (!filtros.ano.value || anoCadastro(a.criadoEm) === filtros.ano.value) &&
      (!filtros.turma.value || a.cadastro.turma === filtros.turma.value) &&
      (!filtros.curso.value || a.cadastro.curso === filtros.curso.value));
    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
    pagina = Math.min(pagina, totalPaginas);
    const inicio = (pagina - 1) * POR_PAGINA;
    const tbody = buscar('tabela-corpo'); tbody.replaceChildren();
    for (const aluno of filtrados.slice(inicio, inicio + POR_PAGINA)) {
      const tr = document.createElement('tr'); tr.dataset.id = aluno.id;
      for (const valor of [aluno.cadastro.nome, aluno.cadastro.email, aluno.cadastro.curso, dataCadastro(aluno.criadoEm), ROTULOS[aluno.statusCadastro]]) {
        const td = document.createElement('td'); td.textContent = texto(valor); tr.append(td);
      }
      tr.children[4].className = 'text-danger';
      const td = document.createElement('td');
      const botao = document.createElement('button');
      botao.type = 'button'; botao.className = 'btn-app--review'; botao.dataset.action = 'revisar'; botao.dataset.id = aluno.id;
      botao.textContent = 'revisar';
      botao.setAttribute('aria-label', `${botao.textContent} cadastro de ${texto(aluno.cadastro.nome)}`);
      td.append(botao); tr.append(td); tbody.append(tr);
    }
    if (!filtrados.length) {
      const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 6;
      td.textContent = alunos.length ? 'Nenhum aluno corresponde aos filtros selecionados.' : 'Nenhum aluno cadastrado nesta demonstração.';
      tr.append(td); tbody.append(tr);
    }
    buscar('contador-alunos').textContent = `${filtrados.length} ${filtrados.length === 1 ? 'aluno encontrado' : 'alunos encontrados'}`;
    buscar('contador-texto').textContent = filtrados.length ? `Mostrando ${inicio + 1}–${Math.min(inicio + POR_PAGINA, filtrados.length)} de ${filtrados.length} alunos` : 'Mostrando 0 alunos';
    const nav = buscar('paginacao'); nav.replaceChildren(); nav.hidden = false;
    for (const [rotulo, destino] of [['←', pagina - 1], ...Array.from({ length: totalPaginas }, (_, i) => [String(i + 1), i + 1]), ['→', pagina + 1]]) {
      const botao = document.createElement('button'); botao.type = 'button'; botao.className = 'pagination-app__nav';
      const numerado = /^\d+$/.test(rotulo);
      botao.className = numerado ? 'pagination-app__btn' + (destino === pagina ? ' pagination-app__btn--active' : '') : 'pagination-app__nav';
      botao.setAttribute('aria-label', numerado ? `Página ${destino}` : rotulo === '←' ? 'Página anterior' : 'Próxima página');
      if (numerado && destino === pagina) botao.setAttribute('aria-current', 'page');
      botao.textContent = rotulo; botao.dataset.pagina = destino;
      botao.disabled = destino < 1 || destino > totalPaginas || destino === pagina;
      nav.append(botao);
    }
    atualizarOrigem();
  }
  function carregar() {
    try {
      alunos = repo.listarAlunos(); opcoes(); renderizar(); aviso('');
      container.querySelector('[data-action="tentar-novamente"]').hidden = true;
    } catch (erro) {
      alunos = []; buscar('tabela-corpo').replaceChildren(); buscar('paginacao').hidden = true;
      buscar('contador-alunos').textContent = 'Lista indisponível'; buscar('contador-texto').textContent = '';
      aviso(erro.message); container.querySelector('[data-action="tentar-novamente"]').hidden = false;
      atualizarOrigem();
    }
  }
  async function revisar(botao) {
    if (abrindo) return;
    abrindo = true; botao.disabled = true; aviso('Carregando revisão…');
    const id = botao.dataset.id; idEmRevisao = id;
    try {
      if (!modal) {
        criandoModal ??= criarModalRevisao({ signal });
        modal = await criandoModal;
      }
      if (signal.aborted) return;
      botao.disabled = false; aviso('');
      await modal.abrir({
        tipo: 'cadastro', trigger: botao,
        carregar: () => repo.consultarAluno(id),
        decidir: decisao => {
          const atualizado = repo.decidirCadastro(id, decisao);
          alunos = alunos.map(aluno => aluno.id === id ? atualizado : aluno);
          renderizar();
          aviso(`Cadastro de ${texto(atualizado.cadastro.nome)} ${ROTULOS[decisao].toLowerCase()}.`);
          return atualizado;
        },
      });
    } catch (erro) {
      if (!signal.aborted) { criandoModal = null; aviso(erro.message); }
    } finally { abrindo = false; if (!signal.aborted) botao.disabled = false; }
  }
  container.addEventListener('change', event => {
    if (event.target.matches('[data-filtro]')) { pagina = 1; carregar(); }
  }, { signal });
  container.addEventListener('click', event => {
    const botao = event.target.closest('button'); if (!botao) return;
    if (botao.dataset.action === 'revisar') revisar(botao);
    if (botao.dataset.action === 'tentar-novamente') carregar();
    if (botao.dataset.action === 'limpar-filtros') {
      Object.values(filtros).forEach(select => { select.value = ''; }); pagina = 1; carregar();
    }
    if (botao.dataset.pagina && !botao.disabled) {
      pagina = Number(botao.dataset.pagina); renderizar(); buscar('tabela-wrapper').focus();
    }
  }, { signal });
  window.addEventListener('storage', event => {
    if (event.key === CHAVE_REVISAO_DEMO || event.key === null) carregar();
  }, { signal });
  carregar();
  return () => { controller.abort(); modal?.destroy(); };
}
