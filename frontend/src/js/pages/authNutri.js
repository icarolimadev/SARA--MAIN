/* Controlador exclusivo da nutricionista. Compartilha componentes visuais,
 * mas mantém estado, campos e validação independentes do cadastro do aluno. */
import { showView } from '../components/viewNavigation.js';
import { ETAPAS_NUTRI, REGRAS_NUTRI, validarNutri, validarFotoNutri } from '../utils/validators.js';
import { cadastrarNutricionista } from '../services/cadastroNutri.js';
import { obterCatalogoCadastro } from '../services/cadastroApi.js';

export function initNutriCadastro({ enviar } = {}) {
  const root = document.querySelector('.card-auth');
  if (!root || root.dataset.nutriValidation === 'ready') return;
  root.dataset.nutriValidation = 'ready';
  const campos = Object.fromEntries([...root.querySelectorAll('[data-nutri-field]')].map(el => [el.dataset.nutriField, el]));
  // Mantém o rótulo local "Apelido" e mapeia para o campo de contrato nomeSocial.
  if (campos.apelido && !campos.nomeSocial) campos.nomeSocial = campos.apelido;
  const status = document.getElementById('nutri-validation-status');
  const upload = document.getElementById('nutri-upload-btn');
  const concluir = document.getElementById('nutri-submit');
  const tentadas = new Set();
  let erroFoto = '';
  let versaoFoto = 0;
  let revisao = 0;
  let enviando = false;
  let catalogoNutri = null;
  let requisicaoCatalogo = null;

  
  // Restrições nativas orientam a digitação; a validação pura continua decisiva.
  campos.dataNascimento.min = REGRAS_NUTRI.DataNascimentoMin;
  const hoje = new Date();
  campos.dataNascimento.max = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  campos.CPF.inputMode = 'numeric';
  campos.matriculaSiape.inputMode = 'numeric';
  campos.senha.autocomplete = 'new-password';
  campos.confirmacao.autocomplete = 'new-password';

  function popularSelect(campo, opcoes, textoInicial) {
    const select = campos[campo];
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.disabled = true;
    placeholder.selected = true;
    placeholder.textContent = textoInicial;
    select.replaceChildren(placeholder);
    for (const opcao of opcoes) {
      const item = document.createElement('option');
      item.value = opcao.codigo;
      item.textContent = opcao.nome;
      select.append(item);
    }
  }
  function popularGrupoSexo(opcoes) {
    const grupo = campos.sexo;
    grupo.replaceChildren();
    for (const opcao of opcoes) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = `toggle-btn${opcao.codigo === 'nao-informar' ? ' full-row' : ''}`;
      botao.dataset.value = opcao.codigo;
      botao.textContent = opcao.nome;
      botao.addEventListener('click', () => {
        grupo.querySelectorAll('.toggle-btn').forEach(item => item.classList.remove('active'));
        botao.classList.add('active');
      });
      grupo.append(botao);
    }
  }
  async function carregarCatalogo() {
    if (requisicaoCatalogo) return requisicaoCatalogo;
    requisicaoCatalogo = (async () => {
      try {
        const catalogo = await obterCatalogoCadastro('nutricionista');
        if (!catalogo || !Array.isArray(catalogo.sexos) || !Array.isArray(catalogo.campi) || !Array.isArray(catalogo.cargos)) throw new Error('CATALOG_INVALID');
        catalogoNutri = catalogo;
        REGRAS_NUTRI.sexos = catalogo.sexos.map(opcao => opcao.codigo);
        REGRAS_NUTRI.campus = catalogo.campi.map(opcao => opcao.codigo);
        REGRAS_NUTRI.cargos = catalogo.cargos.map(opcao => opcao.codigo);
        popularGrupoSexo(catalogo.sexos);
        popularSelect('campusdeatuaçao', catalogo.campi, 'Selecione o campus');
        popularSelect('cargoFunçao', catalogo.cargos, 'Selecione');
        return true;
      } catch {
        catalogoNutri = null;
        requisicaoCatalogo = null;
        status.textContent = 'Não foi possível carregar as opções do cadastro. Tente novamente.';
        return false;
      }
    })();
    return requisicaoCatalogo;
  }
  void carregarCatalogo();

  // Campos são coletados só dentro do perfil; senhas são lidas integralmente.
  const lerDados = () => Object.fromEntries(Object.entries(campos).map(([nome, el]) => [nome,
    el.matches('.toggle-group') ? (el.querySelector('.active')?.dataset.value ?? '') :
    el.type === 'file' ? el.files[0] : el.type === 'checkbox' ? el.checked : el.value,
  ]));

  // Conteúdo remoto e local é sempre texto, nunca HTML executável.
  function mostrarErro(nome, mensagem = '') {
    const campo = campos[nome];
    const id = `${campo.id}-erro`;
    let aviso = document.getElementById(id);
    if (!aviso) {
      aviso = document.createElement('p');
      aviso.id = id;
      aviso.className = 'auth-field-error';
      (campo.closest('.field, .checkbox-row') ?? campo.parentElement).append(aviso);
      campo.setAttribute('aria-describedby', id);
    }
    aviso.textContent = mensagem;
    aviso.hidden = !mensagem;
    campo.setAttribute('aria-invalid', String(Boolean(mensagem)));
    if (nome === 'foto') {
      upload.setAttribute('aria-describedby', id);
      upload.setAttribute('aria-invalid', String(Boolean(mensagem)));
    }
  }

  // Usa a ordem declarada das etapas também para erros devolvidos pela API.
  function apresentar(erros, nomes, focar) {
    nomes.forEach(nome => mostrarErro(nome, erros[nome]));
    const primeiro = nomes.find(nome => erros[nome]);
    if (primeiro && focar) {
      const etapa = Object.keys(ETAPAS_NUTRI).find(key => ETAPAS_NUTRI[key].includes(primeiro));
      showView(`nutri-${etapa}`);
      const campo = primeiro === 'foto' ? upload : campos[primeiro];
      (campo.querySelector('button') ?? campo).focus();
    }
    return !primeiro;
  }
  function validar(etapa = null, focar = true) {
    const { erros } = validarNutri(lerDados(), etapa);
    if ((etapa === null || etapa === 3) && erroFoto) erros.foto = erroFoto;
    return apresentar(erros, etapa === null ? Object.values(ETAPAS_NUTRI).flat() : ETAPAS_NUTRI[etapa], focar);
  }

  // Conclusão revalida tudo; transporte é injetável quando a API existir.
  // Bloqueia submissões concorrentes e descarta respostas de dados já editados.
  async function avancar(etapa) {
    if (enviando) return;
    tentadas.add(etapa);
    status.textContent = '';
    if (!catalogoNutri && !(await carregarCatalogo())) return;
    if (etapa < 3) {
      if (validar(etapa)) showView(`nutri-${etapa + 1}`);
      return;
    }
    [1, 2, 3].forEach(numero => tentadas.add(numero));
    if (!validar()) return;
    enviando = true;
    concluir.disabled = true;
    concluir.setAttribute('aria-busy', 'true');
    const versao = revisao;
    try {
      const resultado = await cadastrarNutricionista(lerDados(), { enviar });
      if (versao !== revisao) {
        status.textContent = 'Os dados foram alterados durante a solicitação. Confira o resultado do envio antes de tentar novamente.';
        return;
      }
      if (resultado.status === 'invalido') apresentar(resultado.erros, Object.values(ETAPAS_NUTRI).flat(), true);
      else status.textContent = {
        indisponivel: 'Dados validados. O envio do cadastro ainda não está disponível; sua conta não foi criada.',
        recebido: 'Solicitação de cadastro recebida. O acesso depende de autorização.',
        falha: 'Não foi possível confirmar o recebimento do cadastro. Seus dados foram mantidos; tente novamente.',
      }[resultado.status];
    } finally {
      enviando = false;
      concluir.disabled = false;
      concluir.removeAttribute('aria-busy');
    }
  }

  // Componentes de senha, seleção e retorno já são inicializados pelo main.js.
  for (let etapa = 1; etapa <= 3; etapa++) {
    const view = document.getElementById(`view-nutri-${etapa}`);
    view.querySelector('[data-nutri-next], #nutri-submit').addEventListener('click', () => avancar(etapa));
    view.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      avancar(etapa);
    });
    const corrigir = () => {
      revisao++;
      status.textContent = '';
      if (tentadas.has(etapa)) validar(etapa, false);
      if (etapa === 1 && tentadas.has(2)) mostrarErro('emailInstitucional', validarNutri(lerDados(), 2).erros.emailInstitucional);
    };
    view.addEventListener('input', corrigir);
    view.addEventListener('change', corrigir);
    view.addEventListener('click', event => {
      if (event.target.closest('.toggle-btn')) corrigir();
    });
  }

  // Foto: valida metadados, decodifica e libera a URL mesmo em caso de erro.
  // A versão impede uma leitura antiga de substituir uma seleção mais recente.
  const avatar = document.getElementById('nutri-avatar');
  const original = [...avatar.childNodes].map(node => node.cloneNode(true));
  upload.addEventListener('click', () => campos.foto.click());
  campos.foto.accept = REGRAS_NUTRI.fotoTipos.join(',');
  campos.foto.addEventListener('change', async () => {
    const versao = ++versaoFoto;
    const foto = campos.foto.files[0];
    avatar.replaceChildren(...original.map(node => node.cloneNode(true)));
    erroFoto = validarFotoNutri(foto);
    mostrarErro('foto', erroFoto);
    if (erroFoto) return;
    erroFoto = 'Aguarde a leitura da foto.';
    mostrarErro('foto', erroFoto);
    const url = URL.createObjectURL(foto);
    const imagem = new Image();
    imagem.alt = 'Foto de perfil da nutricionista';
    imagem.src = url;
    try {
      await imagem.decode();
      if (versao !== versaoFoto) return;
      avatar.replaceChildren(imagem);
      erroFoto = '';
    } catch {
      if (versao !== versaoFoto) return;
      erroFoto = 'Não foi possível abrir a imagem. Escolha outra foto.';
    } finally {
      URL.revokeObjectURL(url);
      if (versao === versaoFoto) mostrarErro('foto', erroFoto);
    }
  });
}
