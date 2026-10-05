/* Cadastro de aluno e inicialização independente da nutricionista.
 * Navegação, seleção e senha já são inicializados uma vez pelo main.js. */
import { initNutriCadastro } from './authNutri.js';
import { showView } from '../components/viewNavigation.js';
import { ETAPAS_ALUNO, REGRAS_ALUNO, validarAluno, validarFoto } from '../utils/validators.js';

export function initAuthPage({ enviarCadastroNutri } = {}) {
  initNutriCadastro({ enviar: enviarCadastroNutri });
  const root = document.querySelector('.card-auth');
  // Evita listeners duplicados se o inicializador for chamado novamente.
  if (!root || root.dataset.alunoValidation === 'ready') return;
  root.dataset.alunoValidation = 'ready';
  const campos = Object.fromEntries([...root.querySelectorAll('.view[id^="view-aluno-"] [data-aluno-field]')].map(el => [el.dataset.alunoField, el]));
  const status = document.getElementById('aluno-validation-status');
  let erroFoto = '';
  let versaoFoto = 0;
  const etapasTentadas = new Set();

  // Valores dos grupos são explícitos; a senha é lida sem trim ou transformação.
  function lerDados() {
    return Object.fromEntries(Object.entries(campos).map(([nome, el]) => [nome,
      el.matches('.toggle-group') ? (el.querySelector('.active')?.dataset.value ?? '') :
      el.type === 'file' ? el.files[0] : el.type === 'checkbox' ? el.checked : el.value,
    ]));
  }

  // Mensagens usam textContent para que dados digitados nunca sejam interpretados como HTML.
  function mostrarErro(nome, mensagem) {
    const el = campos[nome];
    const id = `${el.id}-erro`;
    let aviso = document.getElementById(id);
    if (!aviso) {
      aviso = document.createElement('p');
      aviso.id = id;
      aviso.className = 'auth-field-error';
      (el.closest('.field, .checkbox-row') ?? el.parentElement).append(aviso);
      el.setAttribute('aria-describedby', id);
    }
    aviso.textContent = mensagem ?? '';
    aviso.hidden = !mensagem;
    el.setAttribute('aria-invalid', String(Boolean(mensagem)));
    // A foto tem input oculto; seu botão também precisa identificar o erro.
    if (nome === 'foto') {
      const botao = document.getElementById('aluno-upload-btn');
      botao.setAttribute('aria-describedby', id);
      botao.setAttribute('aria-invalid', String(Boolean(mensagem)));
    }
  }

  // Valida o passo solicitado ou todo o cadastro, retornando à primeira etapa inválida.
  function validar(etapa = null, focar = true) {
    const resultado = validarAluno(lerDados(), etapa);
    if ((etapa === null || etapa === 5) && erroFoto) resultado.erros.foto = erroFoto;
    const nomes = etapa === null ? Object.values(ETAPAS_ALUNO).flat() : ETAPAS_ALUNO[etapa];
    for (const nome of nomes) mostrarErro(nome, resultado.erros[nome]);
    const primeiro = nomes.find(nome => resultado.erros[nome]);
    if (primeiro && focar) {
      const passo = Object.keys(ETAPAS_ALUNO).find(key => ETAPAS_ALUNO[key].includes(primeiro));
      showView(`aluno-${passo}`);
      const alvo = primeiro === 'foto' ? document.getElementById('aluno-upload-btn') : campos[primeiro];
      (alvo.querySelector('button') ?? alvo).focus();
    }
    return !primeiro;
  }

  // Detalhes ocultos ficam desabilitados sem apagar o preenchimento ao alternar Sim/Não.
  function atualizarRestricoes() {
    const ativo = lerDados().restricao === 'sim';
    for (const nome of ['tipoRestricao', 'alimentos', 'alergias']) {
      campos[nome].required = ativo;
      campos[nome].disabled = !ativo;
      if (!ativo) mostrarErro(nome, '');
    }
  }

  // Avanço controlado não dispara data-goto. Voltar permanece no componente existente.
  function avancar(etapa) {
    etapasTentadas.add(etapa);
    status.textContent = '';
    if (!validar(etapa)) return;
    if (etapa < 5) showView(`aluno-${etapa + 1}`);
    else {
      for (let i = 1; i <= 5; i++) etapasTentadas.add(i);
      if (validar()) {
        // PONTO DE INTEGRAÇÃO FUTURA: enviar à API somente após esta validação.
        // Não persistir senhas nem anunciar envio enquanto não houver resposta do servidor.
        status.textContent = 'Dados validados. O envio do cadastro ainda não está disponível; sua conta não foi criada.';
      }
    }
  }
  for (let etapa = 1; etapa <= 5; etapa++) {
    const view = document.getElementById(`view-aluno-${etapa}`);
    view.querySelector('[data-aluno-next], #aluno-submit').addEventListener('click', () => avancar(etapa));
    view.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      avancar(etapa);
    });
    // Revalida somente após a primeira tentativa, evitando erros antes do preenchimento.
    const corrigir = () => {
      status.textContent = '';
      if (etapasTentadas.has(etapa)) validar(etapa, false);
      if (etapa === 1 && campos.email.value) mostrarErro('email', validarAluno(lerDados(), 2).erros.email);
    };
    view.addEventListener('input', corrigir);
    view.addEventListener('change', corrigir);
    view.addEventListener('click', event => {
      if (event.target.closest('.toggle-btn')) {
        atualizarRestricoes();
        corrigir();
      }
    });
  }

  // Upload: validar antes de ler, tratar falhas e ignorar resultados de uma seleção antiga.
  const input = campos.foto;
  const avatar = document.getElementById('aluno-avatar');
  const original = avatar.cloneNode(true);
  document.getElementById('aluno-upload-btn').addEventListener('click', () => input.click());
  input.accept = REGRAS_ALUNO.fotoTipos.join(',');
  input.addEventListener('change', async () => {
    const versao = ++versaoFoto;
    const file = input.files[0];
    avatar.replaceChildren(...[...original.childNodes].map(node => node.cloneNode(true)));
    erroFoto = validarFoto(file);
    mostrarErro('foto', erroFoto);
    if (erroFoto) return;
    erroFoto = 'Aguarde a leitura da foto.';
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.alt = 'Foto de perfil';
    img.src = url;
    try {
      await img.decode();
      if (versao !== versaoFoto) return;
      avatar.replaceChildren(img);
      erroFoto = '';
    } catch {
      if (versao !== versaoFoto) return;
      erroFoto = 'Não foi possível abrir a imagem. Escolha outra foto.';
    } finally {
      URL.revokeObjectURL(url);
      if (versao === versaoFoto) mostrarErro('foto', erroFoto);
    }
  });
  atualizarRestricoes();
}
