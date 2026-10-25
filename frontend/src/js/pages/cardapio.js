
// importaçao das funçoes que compoẽ op fucionamento da pagina inteira 
import { obterSemanaCardapio, preencherFiltroDeAno } from '../utils/dataUtils.js';
import { criarModalManager } from '../components/modal.js';
import { criarRepositorio, TIPOS, COMPONENTES, MACROS, calcularTotais } from '../../../modals/modelCardapio.js';

const DIAS = ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const formatar = valor => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(valor);
const dataLabel = data => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR');
const inputName = (componente, macro) => componente + macro[0].toUpperCase() + macro.slice(1);
function elemento(tag, classe, texto) {
  const el = document.createElement(tag); el.className = classe; el.textContent = texto; return el;
}

export function enter(container) {
  const controller = new AbortController();
  const { signal } = controller;
  const repo = criarRepositorio();
  const semana = obterSemanaCardapio().map(iso);
  const status = container.querySelector('#cardapio-status');
  const retry = container.querySelector('#cardapio-retry');
  const novo = container.querySelector('#btn-novarefeicao');
  let host, manager, formModal, detalheModal, form, editId = null, detalheId = null;
  let inicial = '', carregando = false, salvando = false;
  const avisar = texto => { status.textContent = texto; };
  const snapshot = () => JSON.stringify([...new FormData(form)]);
  const campo = name => form.elements.namedItem(name);
  preencherFiltroDeAno(container.querySelector('#filtroAno'));
  container.querySelector('#filtroMes-cardapio').value = String(new Date().getMonth() + 1);
  // Estes filtros ainda não têm fonte de dados ou navegação de período.
  container.querySelectorAll('.filterbar button, .filterbar select').forEach(el => {
    el.disabled = true; el.title = 'Nesta versão, o cardápio mostra a semana atual.';
  });

   // renderiza as refeiçoes que ja foram cadastradas e estao salvos no repositorio (local) 
   //futura atualizaçao pro banco de dados 
  function renderizar() {
    const refeicoes = repo.listar().filter(item => semana.includes(item.data));
    container.querySelectorAll('.cardapio-day').forEach((dia, index) => {
      dia.querySelector('.cardapio-day__date').textContent = dataLabel(semana[index]).slice(0, 5);
      const lista = dia.querySelector('.cardapio-day__meals'); lista.replaceChildren();
      refeicoes.filter(item => item.data === semana[index])
        .sort((a, b) => Object.keys(TIPOS).indexOf(a.tipo) - Object.keys(TIPOS).indexOf(b.tipo))
        .forEach(item => {
          const total = calcularTotais(item.componentes);
          const card = elemento('button', `meal-card meal-card--${item.tipo}`, '');
          card.type = 'button'; card.dataset.mealId = item.id;
          const row = elemento('span', 'meal-card__row', '');
          row.append(elemento('span', 'meal-card__dot', ''), elemento('span', 'meal-card__title', TIPOS[item.tipo]));
          card.append(row, elemento('span', 'meal-card__macros', `${formatar(total.kcal)} kcal · ${formatar(total.prot)}g prot`));
          lista.append(card);
        });
      if (!lista.children.length) lista.append(elemento('div', 'meal-card meal-card--empty', 'Vazio'));
    });
    const meta = container.querySelector('.cardapio-week__meta');
    meta.replaceChildren(elemento('strong', '', `Semana de ${dataLabel(semana[0])} a ${dataLabel(semana[5])}`),
      elemento('span', 'cardapio-week__count', ` · ${refeicoes.length} refeiç${refeicoes.length === 1 ? 'ão cadastrada' : 'ões cadastradas'}`));
  }

  function limparErros() {
    form.querySelectorAll('[aria-invalid]').forEach(el => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
    form.querySelectorAll('.meal-field-error').forEach(el => el.remove());
    const erro = form.querySelector('#refeicao-erro'); erro.hidden = true; erro.textContent = '';
  }

  function erroCampo(input, mensagem) {
    input.setAttribute('aria-invalid', 'true');
    const id = `${input.id}-erro`;
    input.setAttribute('aria-describedby', id);
    const el = elemento('span', 'meal-field-error', mensagem); el.id = id; input.after(el);
  }
  function lerFormulario(validar = false) {
    const componentes = {};
    for (const key of Object.keys(COMPONENTES)) {
      const nome = campo(`${key}Nome`);
      const inputs = MACROS.map(macro => campo(inputName(key, macro)));
      if (!nome.value.trim() && inputs.every(input => input.value === '' && !input.validity.badInput)) continue;
      const item = { nome: nome.value.trim() };
      if (validar && (!item.nome || item.nome.length > 120)) erroCampo(nome, 'Informe o nome do alimento (até 120 caracteres).');
      MACROS.forEach((macro, index) => {
        const input = inputs[index];
        const numero = input.valueAsNumber;
        if (validar && (!input.value || !input.validity.valid || !Number.isFinite(numero) || numero < 0)) {
          erroCampo(input, 'Informe um número válido, igual ou maior que zero.');
        }
        item[macro] = Number.isFinite(numero) && numero >= 0 ? numero : 0;
      });
      componentes[key] = item;
    }
    if (validar && !campo('diaSemana').value) erroCampo(campo('diaSemana'), 'Selecione o dia.');
    if (validar && !campo('tipoRefeicao').value) erroCampo(campo('tipoRefeicao'), 'Selecione o tipo de refeição.');
    if (validar && !Object.keys(componentes).length) erroCampo(campo('proteinaNome'), 'Preencha pelo menos um alimento.');
    return { data: semana[DIAS.indexOf(campo('diaSemana').value)], tipo: campo('tipoRefeicao').value, componentes };
  }
  function atualizarPainel(root, componentes) {
    const total = calcularTotais(componentes);
    const soma = total.carb + total.prot + total.lip;
    MACROS.forEach(macro => {
      root.querySelectorAll(`[data-total="${macro}"]`).forEach(el => { el.textContent = `${formatar(total[macro])} ${macro === 'kcal' ? 'kcal' : 'g'}`; });
      const resumo = root.querySelector(`.nutrition-summary__value--${macro}`);
      if (resumo) resumo.textContent = `${formatar(total[macro])} ${macro === 'kcal' ? 'kcal' : 'g'}`;
      if (macro === 'kcal') return;
      const percent = soma > 0 && Number.isFinite(soma) ? total[macro] / soma * 100 : 0;
      const dist = root.querySelector(`[data-dist="${macro}"]`);
      if (dist) dist.textContent = `${formatar(total[macro])}g`;
      root.querySelector(`.distribution-bar__fill--${macro}`)?.style.setProperty('--bar-percent', percent);
      const ring = root.querySelector(`.nutrition-ring--${macro}`);
      if (ring) {
        ring.style.setProperty('--ring-percent', percent);
        ring.querySelector('.nutrition-ring__percent').textContent = `${Math.round(percent)}%`;
        ring.setAttribute('aria-label', `${{ carb: 'Carboidratos', prot: 'Proteínas', lip: 'Lipídios' }[macro]}: ${formatar(percent)}% da massa de macronutrientes`);
        ring.title = ring.getAttribute('aria-label');
      }
    });
  }
  
  function atualizarFormulario() {
    const dados = lerFormulario();
    form.querySelector('#refeicao-data').textContent = dados.data ? `Data da refeição: ${dataLabel(dados.data)}` : `Escolha um dia entre ${dataLabel(semana[0])} e ${dataLabel(semana[5])}.`;
    atualizarPainel(formModal, dados.componentes);
  }
  function abrirForm(refeicao = null) {
    form.reset(); limparErros(); editId = refeicao?.id ?? null;
    formModal.dataset.mode = refeicao ? 'edit' : 'create';
    formModal.querySelector('#formModalTitulo').textContent = refeicao ? 'Editar Refeição' : 'Nova Refeição';
    formModal.querySelector('[type="submit"]').textContent = refeicao ? 'Salvar alterações' : 'Cadastrar refeição';
    if (refeicao) {
      campo('diaSemana').value = DIAS[semana.indexOf(refeicao.data)];
      campo('tipoRefeicao').value = refeicao.tipo;
      for (const [key, item] of Object.entries(refeicao.componentes)) {
        campo(`${key}Nome`).value = item.nome;
        MACROS.forEach(macro => { campo(inputName(key, macro)).value = item[macro]; });
      }
    }
    atualizarFormulario(); inicial = snapshot(); manager.abrir(formModal, novo);
    formModal.querySelector('.modal__body').scrollTop = 0;
  }
  function abrirDetalhe(id, trigger) {
    const refeicao = repo.buscar(id); detalheId = id;
    detalheModal.querySelector('.modal__title-text').textContent = TIPOS[refeicao.tipo];
    detalheModal.querySelector('.modal__title-day').textContent = new Date(`${refeicao.data}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' });
    detalheModal.querySelector('.modal__title-date').textContent = dataLabel(refeicao.data);
    const lista = detalheModal.querySelector('.meal-detail-list'); lista.replaceChildren();
    for (const [key, item] of Object.entries(refeicao.componentes)) {
      const li = elemento('li', 'meal-detail-item', '');
      li.append(elemento('span', `badge badge--${key}`, COMPONENTES[key]), elemento('span', 'meal-detail-item__name', item.nome),
        elemento('span', 'meal-detail-item__macros', `Carboidratos: ${formatar(item.carb)}g · Proteínas: ${formatar(item.prot)}g · Lipídios: ${formatar(item.lip)}g · ${formatar(item.kcal)} kcal`));
      lista.append(li);
    }
    atualizarPainel(detalheModal, refeicao.componentes); manager.abrir(detalheModal, trigger);
    detalheModal.querySelector('.modal__body').scrollTop = 0;
  }

  async function carregar() {
    if (carregando) return;
    carregando = true; novo.disabled = true; retry.hidden = true;
    avisar('Carregando cardápio…');
    try {
      renderizar();
      if (!manager) {
        const textos = await Promise.all(['cardapio-form.html', 'cardapio-editar.html'].map(async nome => {
          const response = await fetch(new URL(`../../../views/html/modals/${nome}`, import.meta.url), { signal });
          if (!response.ok) throw new Error('Não foi possível carregar os modais. Tente novamente.');
          return response.text();
        }));
        if (signal.aborted) return;
        host = document.createElement('div'); host.dataset.cardapioModals = '';
        // Apenas os fragmentos HTML estáticos do próprio projeto entram aqui.
        host.innerHTML = textos.join('\n'); document.body.append(host);
        formModal = host.querySelector('#modal_refeicao_form'); detalheModal = host.querySelector('#modal-refeicao-detalhe');
        form = host.querySelector('#formRefeicao');
        manager = criarModalManager(host, modal => !salvando && (modal !== formModal || snapshot() === inicial || window.confirm('Descartar as alterações não salvas?')));
        form.querySelectorAll('input[type="text"]').forEach(input => { input.maxLength = 120; });
        form.addEventListener('input', () => { limparErros(); atualizarFormulario(); }, { signal });
        form.addEventListener('change', atualizarFormulario, { signal });
        detalheModal.querySelector('.js-editar-refeicao').addEventListener('click', () => {
          try { abrirForm(repo.buscar(detalheId)); }
          catch (erro) { avisar(erro.message); manager.fechar(); }
        }, { signal });
        form.addEventListener('submit', event => {
          event.preventDefault(); if (salvando) return;
          limparErros(); const dados = lerFormulario(true);
          const primeiroErro = form.querySelector('[aria-invalid="true"]');
          if (primeiroErro) { primeiroErro.focus(); return; }
          const submit = formModal.querySelector('[type="submit"]');
          salvando = true; submit.disabled = true; form.setAttribute('aria-busy', 'true');
          try {
            const salvo = repo.salvar(dados, editId);
            inicial = snapshot(); renderizar();
            avisar(editId ? 'Refeição atualizada com sucesso.' : 'Refeição cadastrada com sucesso.');
            manager.setOrigem([...container.querySelectorAll('[data-meal-id]')].find(el => el.dataset.mealId === salvo.id) ?? novo);
            salvando = false; manager.fechar();
          } catch (erro) {
            const mensagem = form.querySelector('#refeicao-erro'); mensagem.textContent = erro.message; mensagem.hidden = false; mensagem.tabIndex = -1; mensagem.focus();
          } finally { salvando = false; submit.disabled = false; form.removeAttribute('aria-busy'); }
        }, { signal });
      }
      avisar('Cadastros salvos neste navegador. Exibindo a semana atual.'); novo.disabled = false;
    } catch (erro) {
      if (!signal.aborted) { avisar(erro.message || 'Não foi possível carregar o cardápio.'); retry.hidden = false; }
    } finally { carregando = false; }
  }
  novo.addEventListener('click', () => { if (manager) abrirForm(); }, { signal });
  retry.addEventListener('click', carregar, { signal });
  container.addEventListener('click', event => {
    const card = event.target.closest('[data-meal-id]'); if (!card || !manager) return;
    try { abrirDetalhe(card.dataset.mealId, card); }
    catch (erro) { avisar(erro.message); retry.hidden = false; }
  }, { signal });
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === 'sara.cardapio.v1') {
      try { renderizar(); avisar('Cardápio atualizado por outra aba.'); }
      catch (erro) { avisar(erro.message); }
    }
  }, { signal });
  carregar();
  return () => { controller.abort(); manager?.destroy(); };
}
