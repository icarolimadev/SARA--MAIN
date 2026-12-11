import { criarModalManager } from '../components/modal.js';
import { TIPOS, STORAGE_KEY, lerDecimal, calcularRegistro, criarRepositorio } from '../../../modals/modelDesperdicio.js';

const numero = valor => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(valor);
const dataLabel = data => data.split('-').reverse().join('/');

export function enter(container) {
  const controller = new AbortController();
  const { signal } = controller;
  const repo = criarRepositorio();
  const novo = container.querySelector('#btn-novoregistro');
  const status = container.querySelector('[data-desperdicio="modal-status"]');
  let host, manager, formulario, resumo, pendente = null, carregando = false;
  const avisar = mensagem => { status.textContent = mensagem; status.hidden = !mensagem; };
  const avisoModal = (modal, mensagem) => {
    const aviso = modal.querySelector('[role="status"]');
    aviso.textContent = mensagem; aviso.hidden = !mensagem;
  };

  function renderizar() {
    const registros = repo.listar();
    const corpo = container.querySelector('[data-desperdicio="tabela-corpo"]');
    corpo.replaceChildren();
    for (const registro of registros) {
      const calculos = calcularRegistro(registro);
      const linha = document.createElement('tr');
      linha.dataset.id = registro.id;
      const valores = [dataLabel(registro.data), TIPOS[registro.tipo], numero(registro.alunos),
        `${numero(registro.distribuido)} kg`, `${numero(registro.rejeito)} kg`, `${numero(calculos.diferenca)} kg`,
        `${numero(calculos.aceitacao)}%`, '—', '—', '—'];
      valores.forEach((valor, indice) => {
        const celula = document.createElement('td');
        celula.textContent = valor;
        if (indice === 1) {
          const badge = document.createElement('span'); badge.className = `badge badge--${registro.tipo}`;
          badge.textContent = valor; celula.replaceChildren(badge);
        }
        if (indice === 7 || indice === 8) celula.title = 'Estimativa sem regra definida.';
        linha.append(celula);
      });
      corpo.append(linha);
    }
    if (!registros.length) {
      const linha = document.createElement('tr'); const celula = document.createElement('td');
      celula.colSpan = 10; celula.textContent = 'Nenhum registro cadastrado.'; linha.append(celula); corpo.append(linha);
    }
    container.querySelector('[data-desperdicio="contador-registros"]').textContent = `${registros.length} registro${registros.length === 1 ? '' : 's'} encontrado${registros.length === 1 ? '' : 's'}`;
    container.querySelector('[data-desperdicio="contador-texto"]').textContent = registros.length ? `Mostrando ${registros.length} registro${registros.length === 1 ? '' : 's'} · Salvos neste navegador` : 'Os registros confirmados aparecerão aqui.';
  }

  function calcular(event) {
    event.preventDefault();
    const form = formulario.querySelector('form');
    if (!form.reportValidity()) return;
    const campos = form.elements;
    try {
      const dados = {
        data: campos.data.value, tipo: campos.tipoRefeicao.value,
        alunos: Number(campos.alunosServidos.value),
        rejeito: lerDecimal(campos.rejeitoTotal.value), distribuido: lerDecimal(campos.totalDistribuido.value),
        valor: lerDecimal(campos.valorRefeicao.value)
      };
      const calculos = calcularRegistro(dados);
      pendente = dados;
      const valores = { data: dataLabel(dados.data), tipo: TIPOS[dados.tipo], alunos: numero(dados.alunos),
        resto: `${numero(calculos.diferenca)} kg`, restoPercentual: `${numero(calculos.rejeicao)}%`,
        aceitacao: `${numero(calculos.aceitacao)}%`, valorPerdido: '—', pessoas: '—' };
      for (const [chave, valor] of Object.entries(valores)) resumo.querySelector(`[data-desperdicio-detalhe="${chave}"]`).textContent = valor;
      avisoModal(formulario, ''); avisoModal(resumo, '');
      resumo.querySelector('[data-desperdicio-action="registrar"]').disabled = false;
      manager.abrir(resumo);
    } catch (erro) { pendente = null; avisoModal(formulario, erro.message); }
  }

  function cancelarPrevia() {
    pendente = null;
    manager.abrir(formulario);
  }

  function registrar() {
    if (!pendente) return;
    const botao = resumo.querySelector('[data-desperdicio-action="registrar"]');
    botao.disabled = true;
    try {
      repo.salvar(pendente);
      pendente = null;
      renderizar();
      avisar('Registro salvo neste navegador.');
      manager.fechar();
    } catch (erro) {
      avisoModal(resumo, erro.message);
      // Uma falha de gravação permite tentar de novo; nunca inserir linha antes de salvar.
      botao.disabled = !pendente;
    }
  }

  async function carregarModais() {
    const textos = await Promise.all(['desperdicio-form.html', 'desperdicio-calculos.html'].map(async nome => {
      const resposta = await fetch(new URL(`../../../views/html/modals/${nome}`, import.meta.url), { signal });
      if (!resposta.ok) throw new Error('Não foi possível carregar os modais. Clique novamente para tentar.');
      return resposta.text();
    }));
    if (signal.aborted) return;
    host = document.createElement('div'); host.dataset.desperdicioModals = '';
    // Apenas fragmentos estáticos do projeto.
    host.innerHTML = textos.join('\n');
    formulario = host.querySelector('#modal-desperdicio-form'); resumo = host.querySelector('#modal-desperdicio-calculos');
    const estruturaValida = formulario?.querySelector('[role="dialog"]') && formulario.querySelector('form') &&
      formulario.querySelector('[role="status"]') && resumo?.querySelector('[role="dialog"]') &&
      resumo.querySelector('[role="status"]') && resumo.querySelector('[data-desperdicio-action="cancelar-previa"]') &&
      resumo.querySelector('[data-desperdicio-action="registrar"]');
    if (!estruturaValida) {
      host = null; formulario = null; resumo = null;
      throw new Error('Não foi possível carregar os modais. Clique novamente para tentar.');
    }
    document.body.append(host);
    manager = criarModalManager(host, () => { pendente = null; return true; });
    formulario.querySelector('form').addEventListener('submit', calcular, { signal });
    resumo.querySelector('[data-desperdicio-action="cancelar-previa"]').addEventListener('click', cancelarPrevia, { signal });
    resumo.querySelector('[data-desperdicio-action="registrar"]').addEventListener('click', registrar, { signal });
  }

  async function abrir() {
    if (carregando || signal.aborted) return;
    try {
      if (!manager) {
        carregando = true; novo.disabled = true; avisar('Carregando…');
        await carregarModais();
      }
      if (signal.aborted) return;
      novo.disabled = false; avisar(''); pendente = null;
      formulario.querySelector('form').reset(); avisoModal(formulario, '');
      const hoje = new Date();
      formulario.querySelector('[name="data"]').value = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
      manager.abrir(formulario, novo);
    } catch (erro) { if (!signal.aborted) avisar(erro.message); }
    finally { carregando = false; if (!signal.aborted) novo.disabled = false; }
  }

  novo.addEventListener('click', abrir, { signal });
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY || event.key === null) {
      try { renderizar(); } catch (erro) { avisar(erro.message); }
    }
  }, { signal });
  try { renderizar(); } catch (erro) { avisar(erro.message); }
  return () => { controller.abort(); pendente = null; manager?.destroy(); host?.remove(); };
}
