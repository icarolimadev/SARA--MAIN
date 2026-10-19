import { criarRepositorio, STORAGE_KEY, calcularTotais } from '../models/modelCardapio.js';
import { criarAcessoLocal, CHAVE_ACESSO_LOCAL } from '../assets/js/services/acessoLocal.js';
import { enter } from '../assets/js/pages/cardapio.js';
const resultados = document.querySelector('#resultados');
const linhas = [];
const assert = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const teste = async (nome, run) => { await run(); linhas.push(`PASS: ${nome}`); resultados.textContent = linhas.join('\n'); };
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));
const throws = (fn, trecho) => { let erro; try { fn(); } catch(e) { erro = e; } assert(erro?.message.includes(trecho), `Esperava erro: ${trecho}`); };
const exemplo = () => ({ data: '2026-09-14', tipo: 'almoco', componentes: { proteina: { nome: 'Feijão', carb: 10, prot: 5, lip: 2, kcal: 78 } } });
let sair;
// Restaura o armazenamento ao terminar; use perfil de navegador isolado.
const original = localStorage.getItem(STORAGE_KEY);
try {
  const memoria = new Map();
  const storage = { getItem: key => memoria.get(key) ?? null, setItem: (key, value) => memoria.set(key, value) };
  const repo = criarRepositorio(() => storage);
  await teste('Modelo: cadastro, recuperação, totais e edição sem duplicação', () => {
    const criado = repo.salvar(exemplo());
    assert(repo.buscar(criado.id).componentes.proteina.nome === 'Feijão', 'Recuperação');
    assert(calcularTotais(criado.componentes).prot === 5, 'Totais');
    const dados = exemplo(); dados.componentes.proteina.nome = 'Arroz';
    const editado = repo.salvar(dados, criado.id);
    assert(editado.id === criado.id && repo.listar().length === 1, 'Edição deve preservar ID');
  });
  await teste('Modelo: duplicidade, data inexistente, domingo, números negativos e registro ausente', () => {
    throws(() => repo.salvar(exemplo()), 'Já existe');
    throws(() => repo.salvar({ ...exemplo(), data: '2026-02-30' }), 'data válida');
    throws(() => repo.salvar({ ...exemplo(), data: '2026-09-13' }), 'data válida');
    const dados = exemplo(); dados.componentes.proteina.carb = -1;
    throws(() => repo.salvar(dados), 'valores nutricionais');
    throws(() => repo.salvar(exemplo(), 'ausente'), 'não foi encontrada');
  });
  await teste('Modelo: dados corrompidos e falhas de armazenamento preservam conteúdo', () => {
    storage.setItem(STORAGE_KEY, '{inválido');
    throws(() => repo.salvar(exemplo()), 'inválidos');
    assert(storage.getItem(STORAGE_KEY) === '{inválido', 'Preservação');
    const bloqueado = criarRepositorio(() => { throw Error('bloqueado'); });
    throws(() => bloqueado.listar(), 'acessar');
    const cheio = criarRepositorio(() => ({ getItem: () => null, setItem: () => { throw Error('quota'); } }));
    throws(() => cheio.salvar(exemplo()), 'Não foi possível salvar');
  });
  localStorage.removeItem(STORAGE_KEY);
  const html = await (await fetch('../views/html/nutri/cardapio.html')).text();
  const main = new DOMParser().parseFromString(html, 'text/html').querySelector('main');
  main.querySelectorAll('script').forEach(el => el.remove());
  document.querySelector('#fixture').append(main);
  sair = enter(main);
  for (let i = 0; i < 100 && !document.querySelector('#formRefeicao'); i++) await esperar(30);
  const novo = main.querySelector('#btn-novarefeicao');
  const modal = document.querySelector('#modal_refeicao_form');
  const form = document.querySelector('#formRefeicao');
  const detalhe = document.querySelector('#modal-refeicao-detalhe');
  const campo = name => form.elements.namedItem(name);
  const preencher = (nome = 'Feijão') => {
    campo('diaSemana').value = 'segunda'; campo('tipoRefeicao').value = 'almoco'; campo('proteinaNome').value = nome;
    for (const [macro, valor] of Object.entries({ Carb: 10, Prot: 5, Lip: 2, Kcal: 78 })) campo(`proteina${macro}`).value = valor;
    form.dispatchEvent(new Event('input', { bubbles: true }));
  };
  await teste('Interface: montagem única, grade vazia, abertura e validação', async () => {
    assert(form && !novo.disabled, 'Carregamento');
    const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
    assert(ids.length === new Set(ids).size, 'IDs únicos');
    assert(!main.querySelector('[data-meal-id]'), 'Sem refeições fictícias');
    novo.click(); await esperar(40);
    assert(!modal.hidden && document.body.style.overflow === 'hidden', 'Modal aberto');
    form.requestSubmit();
    assert(form.querySelector('[aria-invalid="true"]'), 'Validação vazia');
  });
  let id;
  await teste('Interface: cadastro persiste e renderiza valores seguros', async () => {
    preencher('<img src=x onerror=alert(1)>'); form.requestSubmit(); await esperar(250);
    const card = main.querySelector('[data-meal-id]'); assert(card && modal.hidden, 'Cadastro e fechamento');
    id = card.dataset.mealId;
    assert(criarRepositorio().buscar(id).componentes.proteina.prot === 5, 'Persistência');
    card.click(); await esperar(40);
    assert(!detalhe.hidden && !detalhe.querySelector('.meal-detail-list img'), 'Texto seguro');
    assert(detalhe.querySelector('.meal-detail-item__name').textContent.includes('<img'), 'Nome preservado');
  });
  await teste('Interface: edição mantém ID, move card e recalcula totais', async () => {
    detalhe.querySelector('.js-editar-refeicao').click(); await esperar(40);
    assert(modal.dataset.mode === 'edit' && campo('proteinaProt').value === '5', 'Pré-preenchimento');
    campo('diaSemana').value = 'terca'; campo('proteinaProt').value = '12'; form.requestSubmit(); await esperar(250);
    assert(main.querySelectorAll('[data-meal-id]').length === 1, 'Não duplicar');
    const card = main.querySelector('[data-meal-id]');
    assert(card.dataset.mealId === id && card.closest('[data-day]').dataset.day === 'terca', 'Mover com mesmo ID');
    assert(card.textContent.includes('12g prot'), 'Totais atualizados');
  });
  await teste('Interface: cancelar preserva original e retorna foco', async () => {
    const card = main.querySelector('[data-meal-id]'); card.click(); await esperar(30);
    detalhe.querySelector('.js-editar-refeicao').click(); await esperar(30);
    campo('proteinaNome').value = 'Alteração descartada';
    const confirm = window.confirm; window.confirm = () => false;
    modal.querySelector('[data-modal-close]').click(); await esperar(250);
    assert(!modal.hidden, 'Recusa do descarte');
    window.confirm = () => true; modal.querySelector('[data-modal-close]').click(); await esperar(250); window.confirm = confirm;
    assert(modal.hidden && document.activeElement === card, 'Fecha e restaura foco');
    assert(criarRepositorio().buscar(id).componentes.proteina.nome !== 'Alteração descartada', 'Preserva original');
  });
  await teste('Interface: duplicidade e falha ao salvar mantêm formulário aberto', async () => {
    novo.click(); await esperar(40); preencher('Outra refeição'); campo('diaSemana').value = 'terca';
    form.requestSubmit();
    assert(!modal.hidden && form.querySelector('#refeicao-erro').textContent.includes('Já existe'), 'Duplicidade');
    campo('diaSemana').value = 'quarta';
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('quota'); };
    try { form.requestSubmit(); } finally { Storage.prototype.setItem = setItem; }
    assert(!modal.hidden && campo('proteinaNome').value === 'Outra refeição', 'Preservar preenchimento');
    assert(form.querySelector('#refeicao-erro').textContent.includes('Não foi possível salvar'), 'Feedback de falha');
    assert(criarRepositorio().listar().length === 1, 'Não gravar em falha');
    const confirm = window.confirm; window.confirm = () => true;
    modal.querySelector('[data-modal-close]').click(); await esperar(250); window.confirm = confirm;
  });
  await teste('Interface: Escape, Tab e limpeza ao sair e retornar', async () => {
    novo.click(); await esperar(40);
    const botoes = [...modal.querySelectorAll('button')]; botoes.at(-1).focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    assert(document.activeElement === modal.querySelector('.modal__close'), 'Tab circular');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    assert(document.activeElement === botoes.at(-1), 'Shift+Tab circular');
    const bounds = modal.querySelector('[role="dialog"]').getBoundingClientRect();
    assert(bounds.left >= 0 && bounds.right <= innerWidth && bounds.height <= innerHeight, 'Diálogo dentro da tela');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await esperar(250);
    assert(modal.hidden && document.body.style.overflow !== 'hidden', 'Escape');
    novo.click(); await esperar(30); sair();
    assert(!document.querySelector('[data-cardapio-modals]') && !main.closest('[inert]'), 'Limpeza');
    sair = enter(main);
    for (let i = 0; i < 100 && !document.querySelector('#formRefeicao'); i++) await esperar(30);
    assert(main.querySelectorAll('[data-meal-id]').length === 1, 'Persistência ao retornar');
    assert(document.querySelectorAll('[data-cardapio-modals]').length === 1, 'Sem duplicação');
  });
  await teste('Interface: falha no carregamento permite tentar novamente', async () => {
    sair();
    const fetchOriginal = window.fetch;
    window.fetch = async (...args) => String(args[0]).includes('/modals/') ? new Response('', { status: 500 }) : fetchOriginal(...args);
    sair = enter(main); await esperar(100);
    window.fetch = fetchOriginal;
    assert(!main.querySelector('#cardapio-retry').hidden && novo.disabled, 'Erro de carregamento visível');
    main.querySelector('#cardapio-retry').click();
    for (let i = 0; i < 100 && !document.querySelector('#formRefeicao'); i++) await esperar(30);
    assert(!novo.disabled && document.querySelector('#formRefeicao'), 'Recuperação');
  });
  await teste('SPA real: acesso direto, saída e retorno sem modais duplicados', async () => {
    sair();
    // A SPA agora requer a sessão da demo; restaura o estado anterior ao terminar.
    const sessaoAnterior = localStorage.getItem(CHAVE_ACESSO_LOCAL);
    criarAcessoLocal(localStorage).entrar('jessica123', '1234');
    const iframe = document.createElement('iframe'); iframe.src = '../views/html/nutri/cardapio.html';
    document.body.append(iframe);
    const aguardar = async predicate => {
      for (let i = 0; i < 200; i++) { if (predicate()) return; await esperar(30); }
      throw new Error('Tempo limite na navegação SPA');
    };
    try {
      await aguardar(() => iframe.contentDocument.querySelector('#formRefeicao'));
      const doc = iframe.contentDocument;
      assert(doc.querySelector('main').dataset.page === 'cardapio', 'Acesso direto');
      doc.querySelector('#btn-novarefeicao').click(); await esperar(40);
      iframe.contentWindow.location.hash = 'dashboard';
      await aguardar(() => doc.querySelector('main')?.dataset.page === 'dashboard');
      assert(!doc.querySelector('[data-cardapio-modals]') && doc.body.style.overflow !== 'hidden', 'Saída SPA limpa');
      iframe.contentWindow.location.hash = 'cardapio';
      await aguardar(() => doc.querySelector('#formRefeicao'));
      assert(doc.querySelectorAll('[data-cardapio-modals]').length === 1, 'Retorno SPA');
      assert(doc.querySelectorAll('[data-meal-id]').length === 1, 'Dados persistidos');
    } finally {
      iframe.remove();
      if (sessaoAnterior === null) localStorage.removeItem(CHAVE_ACESSO_LOCAL);
      else localStorage.setItem(CHAVE_ACESSO_LOCAL, sessaoAnterior);
    }
  });
  resultados.dataset.status = 'passed'; linhas.push(`TOTAL: ${linhas.length} testes passaram.`);
} catch (erro) {
  linhas.push(`FAIL: ${erro.stack}`); resultados.dataset.status = 'failed';
} finally {
  sair?.();
  if (original === null) localStorage.removeItem(STORAGE_KEY); else localStorage.setItem(STORAGE_KEY, original);
  resultados.textContent = linhas.join('\n');
}
