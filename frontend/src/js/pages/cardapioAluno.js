import { obterSemanaCardapio } from '../utils/dataUtils.js';
import { listarTodasRefeicoes, converterRefeicaoApi } from '../services/refeicoesApi.js';
import { apresentarEstado, classificarErroInterface, criarEstadoInterface } from '../utils/estadosInterface.js';

const TIPOS = Object.freeze({
  cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche da tarde', jantar: 'Lanche da noite',
});
const CATEGORIAS = Object.freeze({
  proteina: 'Prato principal', acompanhamentos: 'Acompanhamentos', fruta: 'Fruta', bebida: 'Bebida',
});
const ORDEM_TIPOS = Object.keys(TIPOS);
const DIAS = [
  { key: 'seg', label: 'Segunda-feira' }, { key: 'ter', label: 'Terça-feira' },
  { key: 'qua', label: 'Quarta-feira' }, { key: 'qui', label: 'Quinta-feira' },
  { key: 'sex', label: 'Sexta-feira' }, { key: 'sab', label: 'Sábado' },
];
const iso = data => `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
const dataBR = data => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR');
const nomeDia = data => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' });
const numero = valor => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(valor);
function el(tag, classe, texto) {
  const node = document.createElement(tag);
  if (classe) node.className = classe;
  if (texto != null) node.textContent = texto;
  return node;
}
function componentesLista(refeicao) {
  if (Array.isArray(refeicao.componentes)) return refeicao.componentes;
  return Object.entries(refeicao.componentes ?? {}).map(([categoria, item]) => ({ categoria, ...item }));
}

export function enter(container) {
  const controller = new AbortController();
  const { signal } = controller;
  const agenda = container.querySelector('.aluno-cardapio-agenda');
  const status = container.querySelector('#aluno-cardapio-aviso');
  const retry = container.querySelector('#aluno-cardapio-retry');
  const semana = obterSemanaCardapio().map(iso);
  const iconeTemplate = container.querySelector('.aluno-refeicao-icone')?.cloneNode(true);
  let refeicoes = [];
  let carregando = false;

  function limparConteudoExemplo() {
    container.querySelectorAll('.aluno-cardapio-refeicoes').forEach(lista => lista.replaceChildren());
    container.querySelectorAll('.aluno-modal-alimentos').forEach(lista => lista.replaceChildren());
    container.querySelectorAll('.aluno-modal-resumo .aluno-modal-horario, .aluno-modal-resumo .aluno-status').forEach(node => node.remove());
    container.querySelectorAll('.aluno-modal-nutrientes, .aluno-modal-nutrientes-aviso').forEach(node => node.remove());
  }

  function renderizar() {
    const inicio = new Date(`${semana[0]}T12:00:00`);
    const fim = new Date(`${semana[5]}T12:00:00`);
    container.querySelector('.aluno-cardapio-periodo-texto').textContent = `${dataBR(semana[0])} a ${dataBR(semana[5])}`;
    container.querySelector('.aluno-cardapio-periodo-nota').textContent = 'Cardápio do servidor';
    container.querySelectorAll('.aluno-cardapio-seletor').forEach((radio, index) => {
      radio.value = semana[index];
      const date = new Date(`${semana[index]}T12:00:00`);
      radio.setAttribute('aria-label', `${DIAS[index].label}, ${dataBR(semana[index])}`);
      const time = radio.closest('.aluno-cardapio-opcao').querySelector('.aluno-cardapio-dia-data');
      time.dateTime = semana[index];
      time.textContent = String(date.getDate()).padStart(2, '0');
      if (index === 0) radio.checked = true;
    });
    container.querySelectorAll('.aluno-cardapio-painel').forEach((painel, index) => {
      const data = semana[index];
      const dia = DIAS[index];
      painel.querySelector('.aluno-cardapio-data').dateTime = data;
      painel.querySelector('.aluno-cardapio-data').textContent = dataBR(data);
      painel.querySelector('.aluno-painel-titulo').textContent = dia.label;
      const lista = painel.querySelector('.aluno-cardapio-refeicoes');
      const doDia = refeicoes.filter(item => item.data === data)
        .sort((a, b) => ORDEM_TIPOS.indexOf(a.tipo) - ORDEM_TIPOS.indexOf(b.tipo));
      painel.querySelector('.aluno-cardapio-contagem').textContent = doDia.length
        ? `${doDia.length} refeiç${doDia.length === 1 ? 'ão publicada' : 'ões publicadas'}`
        : 'Sem refeições publicadas';
      lista.replaceChildren();
      if (!doDia.length) {
        const vazio = el('li', 'aluno-cardapio-vazio', 'Não há refeições publicadas para este dia.');
        vazio.dataset.estado = 'vazio'; lista.append(vazio);
      }
      for (const refeicao of doDia) {
        const componentes = componentesLista(refeicao);
        const totais = componentes.reduce((total, item) => ({
          kcal: total.kcal + item.kcal, prot: total.prot + item.prot,
        }), { kcal: 0, prot: 0 });
        const button = el('button', 'aluno-refeicao');
        button.type = 'button';
        button.dataset.refeicaoId = refeicao.id;
        button.dataset.refeicaoTipo = refeicao.tipo;
        button.setAttribute('aria-haspopup', 'dialog');
        if (iconeTemplate) button.append(iconeTemplate.cloneNode(true));
        const info = el('span', 'aluno-refeicao-info');
        info.append(el('span', 'aluno-refeicao-nome', TIPOS[refeicao.tipo] ?? 'Refeição'));
        const resumo = componentes.map(item => item.nome).join(' · ');
        info.append(el('span', 'aluno-refeicao-resumo', `${numero(totais.kcal)} kcal · ${resumo}`));
        const lateral = el('span', 'aluno-refeicao-lateral');
        lateral.append(el('span', 'aluno-status aluno-status-disponivel', 'Publicado'));
        button.append(info, lateral);
        const item = el('li', 'aluno-cardapio-refeicao');
        item.append(button);
        lista.append(item);
      }
    });
    container.querySelector('#aluno-refeicao-aviso').textContent = 'Detalhes do cardápio fornecidos pelo servidor. A reserva será integrada em outra etapa.';
    const legenda = container.querySelector('.aluno-cardapio-legenda');
    if (legenda) legenda.replaceChildren(el('li', 'aluno-cardapio-legenda-item', 'O cardápio não informa disponibilidade de reserva.'));
    limparConteudoExemplo();
  }

  function abrirDetalhe(refeicao, trigger) {
    const dialogId = refeicao.tipo === 'almoco' ? 'aluno-modal-almoco'
      : refeicao.tipo === 'jantar' ? 'aluno-modal-jantar' : 'aluno-modal-cafe';
    const dialog = container.querySelector(`#${dialogId}`);
    const titulo = TIPOS[refeicao.tipo] ?? 'Refeição';
    dialog.querySelector('.aluno-modal-titulo').textContent = titulo;
    dialog.querySelector('.aluno-modal-data').replaceChildren(
      document.createTextNode(`${nomeDia(refeicao.data)} · `),
      Object.assign(el('time', 'aluno-modal-dia', dataBR(refeicao.data)), { dateTime: refeicao.data }),
    );
    dialog.querySelector('.aluno-modal-fechar').setAttribute('aria-label', `Fechar detalhes de ${titulo.toLowerCase()}`);
    dialog.querySelector('.aluno-modal-fechar').setAttribute('commandfor', dialogId);
    trigger?.setAttribute('aria-controls', dialogId);
    const lista = dialog.querySelector('.aluno-modal-alimentos');
    lista.replaceChildren();
    const componentes = componentesLista(refeicao);
    for (const item of componentes) {
      const linha = el('div', 'aluno-modal-alimento');
      linha.append(el('dt', 'aluno-modal-label', CATEGORIAS[item.categoria] ?? item.categoria),
        el('dd', 'aluno-modal-valor', item.nome));
      lista.append(linha);
    }
    const corpo = dialog.querySelector('.aluno-modal-corpo');
    let nutrientes = corpo.querySelector('.aluno-modal-nutrientes');
    if (!nutrientes) {
      nutrientes = el('ul', 'aluno-modal-nutrientes');
      corpo.append(nutrientes);
    }
    const totais = componentes.reduce((total, item) => ({
      kcal: total.kcal + item.kcal, prot: total.prot + item.prot,
    }), { kcal: 0, prot: 0 });
    nutrientes.setAttribute('aria-label', 'Informações nutricionais do servidor');
    nutrientes.replaceChildren();
    nutrientes.append(
      el('li', 'aluno-modal-nutriente', ''),
      el('li', 'aluno-modal-nutriente', ''),
    );
    nutrientes.children[0].append(el('strong', 'aluno-modal-numero', numero(totais.kcal)), document.createTextNode(' kcal'));
    nutrientes.children[1].append(el('strong', 'aluno-modal-numero', `${numero(totais.prot)}g`), document.createTextNode(' proteína'));
    const aviso = dialog.querySelector('.aluno-modal-aviso');
    aviso.textContent = 'Cardápio publicado pelo servidor. A reserva ainda não está integrada.';
    dialog.querySelector('.aluno-modal-reservar').disabled = true;
    if (!dialog.open) dialog.showModal();
  }

  async function carregar() {
    if (carregando) return;
    carregando = true;
    retry.hidden = true;
    agenda.hidden = true;
      apresentarEstado(status, criarEstadoInterface('carregando', 'Carregando cardápio do servidor…'));
    try {
      const resposta = await listarTodasRefeicoes(semana[0], semana[5], { signal });
      if (signal.aborted) return;
      refeicoes = resposta.map(converterRefeicaoApi);
      renderizar();
      agenda.hidden = false;
      status.removeAttribute('data-estado'); status.textContent = refeicoes.length
        ? 'Cardápio atualizado a partir do servidor.' : 'Nenhuma refeição publicada nesta semana.';
      if (!refeicoes.length) status.dataset.estado = 'vazio';
    } catch (erro) {
      if (!signal.aborted) {
        refeicoes = [];
        renderizar();
        apresentarEstado(status, classificarErroInterface(erro, 'Não foi possível carregar o cardápio. Os dados de exemplo permanecem ocultos.'));
        retry.hidden = false;
      }
    } finally { carregando = false; }
  }

  retry.addEventListener('click', carregar, { signal });
  container.addEventListener('click', event => {
    const button = event.target.closest('[data-refeicao-id]');
    if (!button) return;
    event.preventDefault();
    const refeicao = refeicoes.find(item => item.id === button.dataset.refeicaoId);
    if (refeicao) abrirDetalhe(refeicao, button);
  }, { signal });
  void carregar();
  return () => controller.abort();
}
