/* Cadastro de aluno e inicialização independente da nutricionista.
 * Navegação, seleção e senha já são inicializados uma vez pelo main.js. */
import { initNutriCadastro } from './authNutri.js';
import { showView } from '../components/viewNavigation.js';
import { ETAPAS_ALUNO, REGRAS_ALUNO, validarAluno, validarFoto } from '../utils/validators.js';
import { obterCatalogoCadastro, enviarCadastroAluno } from '../services/cadastroApi.js';
import { ErroApi } from '../services/api/cliente.js';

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
  const concluir = document.getElementById('aluno-submit');
  let enviando = false;
  let catalogoAluno = null;
  let requisicaoCatalogo = null;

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
        const catalogo = await obterCatalogoCadastro('aluno');
        if (!catalogo || !Array.isArray(catalogo.sexos) || !Array.isArray(catalogo.cursos) ||
            !Array.isArray(catalogo.racasCor) || !Array.isArray(catalogo.tiposRestricao)) throw new Error('CATALOG_INVALID');
        catalogoAluno = catalogo;
        REGRAS_ALUNO.sexos = catalogo.sexos.map(opcao => opcao.codigo);
        REGRAS_ALUNO.cursos = catalogo.cursos.map(opcao => opcao.codigo);
        REGRAS_ALUNO.racas = catalogo.racasCor.map(opcao => opcao.codigo);
        REGRAS_ALUNO.restricoes = catalogo.tiposRestricao.map(opcao => opcao.codigo);
        popularGrupoSexo(catalogo.sexos);
        popularSelect('curso', catalogo.cursos, 'Selecione seu curso');
        popularSelect('raca', catalogo.racasCor, 'Selecione');
        popularSelect('tipoRestricao', catalogo.tiposRestricao, 'Selecione');
        return true;
      } catch {
        catalogoAluno = null;
        requisicaoCatalogo = null;
        status.textContent = 'Não foi possível carregar as opções do cadastro. Tente novamente.';
        return false;
      }
    })();
    return requisicaoCatalogo;
  }
  void carregarCatalogo();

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
  async function avancar(etapa) {
    if (enviando) return;
    etapasTentadas.add(etapa);
    status.textContent = '';
    if (!catalogoAluno && !(await carregarCatalogo())) return;
    if (!validar(etapa)) return;
    if (etapa < 5) showView(`aluno-${etapa + 1}`);
    else {
      for (let i = 1; i <= 5; i++) etapasTentadas.add(i);
      if (validar()) {
        enviando = true;
        concluir.disabled = true;
        concluir.setAttribute('aria-busy', 'true');
        try {
          const resultado = await enviarCadastroAluno(lerDados());
          if (resultado?.status !== 'recebido') {
            status.textContent = 'A API não confirmou o recebimento do cadastro. Confira os dados e tente novamente.';
            return;
          }
          campos.senha.value = '';
          campos.confirmacao.value = '';
          showView('aluno-success');
        } catch (erro) {
          if (erro instanceof ErroApi && erro.status === 422 && erro.campos) {
            const mapa = {
              nomeCompleto: 'nome', nome_completo: 'nome', nomeSocial: 'nomeSocial', nome_social: 'nomeSocial',
              emailInstitucional: 'email', email_institucional: 'email', cursoCodigo: 'curso', curso_codigo: 'curso',
              turma: 'turma', cidade: 'cidade', telefone: 'telefone', nascimento: 'nascimento', sexo: 'sexo',
              matricula: 'matricula', possuiRestricao: 'restricao', possui_restricao: 'restricao',
              tipoRestricao: 'tipoRestricao', tipo_restricao: 'tipoRestricao', alimentosNaoConsumidos: 'alimentos',
              alimentos_nao_consumidos: 'alimentos', alergias: 'alergias', observacoesAlimentares: 'observacoes',
              observacoes_alimentares: 'observacoes', racaCor: 'raca', raca_cor: 'raca', pcd: 'pcd',
              confirmacaoSenha: 'confirmacao', confirmacao_senha: 'confirmacao', termosAceitos: 'termos', termos_aceitos: 'termos', foto: 'foto',
            };
            const erros = {};
            for (const [chave, mensagem] of Object.entries(erro.campos)) {
              const nome = mapa[chave.split('.').at(-1)];
              if (nome && typeof mensagem === 'string') erros[nome] = mensagem;
            }
            if (Object.keys(erros).length) {
              for (const [nome, mensagem] of Object.entries(erros)) mostrarErro(nome, mensagem);
              const primeiro = Object.values(ETAPAS_ALUNO).flat().find(nome => erros[nome]);
              const passo = Object.keys(ETAPAS_ALUNO).find(key => ETAPAS_ALUNO[key].includes(primeiro));
              showView(`aluno-${passo}`);
              campos[primeiro].focus?.();
            } else status.textContent = 'Revise os dados informados e tente novamente.';
          } else if (erro instanceof ErroApi && erro.status === 413) {
            mostrarErro('foto', 'A foto excede o tamanho aceito pelo servidor. Escolha uma menor.');
          } else if (erro instanceof ErroApi && erro.status === 415) {
            mostrarErro('foto', 'O formato da foto não é aceito pelo servidor. Escolha JPEG, PNG ou WebP.');
          } else if (erro instanceof ErroApi && erro.status === 409) {
            status.textContent = 'Não foi possível receber o cadastro com esses dados. Confira o e-mail e a matrícula.';
          } else {
            status.textContent = 'Não foi possível confirmar o recebimento do cadastro. Seus dados continuam nesta tela; tente novamente.';
          }
        } finally {
          enviando = false;
          concluir.disabled = false;
          concluir.removeAttribute('aria-busy');
        }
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
