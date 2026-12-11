import { criarServicoUsuariosApi } from '../services/api/usuarios.js';
import { criarModalRevisao } from '../components/revisaoModal.js';
import { apresentarEstado, classificarErroInterface, criarEstadoInterface } from '../utils/estadosInterface.js';

const POR_PAGINA = 20;
const STATUS = { pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado' };
const data = valor => valor ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza' }).format(new Date(valor)) : 'Não informado';

export function enter(container, { servico = criarServicoUsuariosApi() } = {}) {
  const controller = new AbortController(), { signal } = controller;
  const buscar = nome => container.querySelector(`[data-admin-usuarios="${nome}"]`);
  const retry = document.createElement('button');
  retry.type = 'button'; retry.textContent = 'Tentar novamente'; retry.dataset.retryAdminUsuarios = ''; retry.hidden = true;
  buscar('status').after(retry);
  const filtros = Object.fromEntries([...container.querySelectorAll('[data-filtro-admin]')].map(el => [el.dataset.filtroAdmin, el]));
  let pagina = 1, total = 0, registros = [], modal, criandoModal, idAtivo, ocupado = false, falhaCarga = false;
  const avisar = mensagem => { const status = buscar('status'); status.removeAttribute('data-estado'); status.textContent = mensagem; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); };

  function renderizar() {
    const corpo = buscar('corpo'); corpo.replaceChildren();
    for (const item of registros) {
      const linha = document.createElement('tr');
      for (const valor of [item.nome, item.email, item.curso || '—', data(item.criadoEm), STATUS[item.statusCadastro]]) {
        const celula = document.createElement('td'); celula.textContent = valor || 'Não informado'; linha.append(celula);
      }
      linha.children[4].className = item.statusCadastro === 'pendente' ? 'text-danger' : '';
      const celula = document.createElement('td'), botao = document.createElement('button');
      botao.type = 'button'; botao.dataset.revisarAdmin = item.id; botao.textContent = 'Revisar';
      botao.disabled = ocupado;
      botao.textContent = item.statusCadastro === 'pendente' ? 'Revisar' : 'Detalhes';
      botao.setAttribute('aria-label', `${item.statusCadastro === 'pendente' ? 'Revisar' : 'Consultar'} cadastro de ${item.nome || 'usuário'}`);
      celula.append(botao); linha.append(celula); corpo.append(linha);
    }
    if (!registros.length) { const linha = document.createElement('tr'), celula = document.createElement('td'); linha.dataset.estado = falhaCarga ? 'erro' : 'vazio'; celula.colSpan = 6; celula.textContent = falhaCarga ? 'Lista indisponível. Consulte o aviso acima e tente novamente.' : 'Nenhum cadastro encontrado.'; linha.append(celula); corpo.append(linha); }
    buscar('contador').textContent = `${total} cadastro${total === 1 ? '' : 's'}`;
    const paginas = Math.max(1, Math.ceil(total / POR_PAGINA)), nav = buscar('paginacao'); nav.replaceChildren();
    for (const destino of [pagina - 1, pagina, pagina + 1]) {
      if (destino < 1 || destino > paginas || (destino === pagina && paginas === 1)) continue;
      const botao = document.createElement('button'); botao.type = 'button'; botao.dataset.paginaAdmin = destino;
      botao.textContent = String(destino); botao.disabled = ocupado || destino === pagina;
      if (destino === pagina) botao.setAttribute('aria-current', 'page'); nav.append(botao);
    }
  }

  async function carregar() {
    if (ocupado || signal.aborted) return;
    ocupado = true; apresentarEstado(buscar('status'), criarEstadoInterface('carregando', 'Carregando cadastros do servidor…'));
    try {
      const resultado = await servico.listar({ pagina, tamanho: POR_PAGINA, ...Object.fromEntries(Object.entries(filtros).map(([k, el]) => [k, el.value.trim()])), signal });
      if (signal.aborted) return;
      registros = resultado.itens; total = resultado.total; falhaCarga = false; renderizar();
      if (!total) apresentarEstado(buscar('status'), criarEstadoInterface('vazio', 'Nenhum cadastro corresponde aos filtros.'));
      else avisar('Cadastros carregados do servidor.');
      retry.hidden = true;
    } catch (erro) {
      if (signal.aborted) return;
      registros = []; total = 0; falhaCarga = true; renderizar(); apresentarEstado(buscar('status'), classificarErroInterface(erro));
      retry.hidden = false;
    } finally { if (!signal.aborted) { ocupado = false; renderizar(); } }
  }

  async function revisar(botao) {
    if (ocupado || !botao.dataset.revisarAdmin) return;
    ocupado = true; const id = botao.dataset.revisarAdmin; idAtivo = id; renderizar(); avisar('Abrindo ficha…');
    try {
      if (!modal) { criandoModal ??= criarModalRevisao({ signal }); modal = await criandoModal; }
      if (signal.aborted) return;
      await modal.abrir({ tipo: 'cadastro', trigger: botao, demonstracao: false,
        carregar: async () => {
          const ficha = await servico.consultar(id, { signal });
          registros = registros.map(row => row.id === id ? { ...row, ...ficha } : row);
          const pendente = await servico.listar({ pagina, tamanho: POR_PAGINA, signal });
          return registros.find(row => row.id === id) ?? pendente.itens.find(row => row.id === id) ?? ficha;
        },
        decidir: async (decisao, motivo) => {
          await servico.decidir(id, decisao, motivo, { signal });
          const ficha = await servico.consultar(id, { signal });
          registros = registros.filter(row => row.id !== id);
          total = Math.max(0, total - 1);
          renderizar();
          return { ...ficha, statusCadastro: decisao };
        },
      });
      avisar('Ficha carregada.');
    } catch (erro) { if (!signal.aborted) { criandoModal = null; avisar(erro.message); } }
    finally { if (!signal.aborted) { ocupado = false; renderizar(); } }
  }

  container.addEventListener('click', event => {
    if (event.target.closest('[data-retry-admin-usuarios]')) { void carregar(); return; }
    const revisarBotao = event.target.closest('[data-revisar-admin]');
    if (revisarBotao) { void revisar(revisarBotao); return; }
    const paginaBotao = event.target.closest('[data-pagina-admin]');
    if (paginaBotao) { pagina = Number(paginaBotao.dataset.paginaAdmin); void carregar(); }
    if (event.target.closest('[data-admin-usuarios="filtrar"]')) { pagina = 1; void carregar(); }
  }, { signal });
  container.addEventListener('keydown', event => {
    if (event.target.matches('[data-filtro-admin]') && event.key === 'Enter') { pagina = 1; void carregar(); }
  }, { signal });
  void carregar();
  return () => { controller.abort(); modal?.destroy(); retry.remove(); };
}
