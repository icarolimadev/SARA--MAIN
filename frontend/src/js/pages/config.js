import { criarServicoPerfilApi } from '../services/perfilApi.js';
import { mapearPerfilNutricionista } from '../utils/perfilMapper.js';
import { apresentarEstado, classificarErroInterface } from '../utils/estadosInterface.js';

// Dependências opcionais permitem testar as respostas da API sem autenticação local simulada.
export function enter(container, { servico = criarServicoPerfilApi() } = {}) {
  const controller = new AbortController(), { signal } = controller;
  const campos = Object.fromEntries([...container.querySelectorAll('[data-perfil-field]')].map(el => [el.dataset.perfilField, el]));
  const form = container.querySelector('#cfg-form');
  const status = container.querySelector('#cfg-status');
  const salvar = container.querySelector('[data-perfil-action="salvar"]');
  const fotoInput = container.querySelector('#cfg-foto');
  const fotoPreview = container.querySelector('#cfg-foto-preview');
  const consultar = container.querySelector('[data-perfil-action="consultar"]');
  let perfil = null, ocupado = false, saidaConfirmada = false, urlFotoTemporaria = null;
  const dados = () => Object.fromEntries(Object.entries(campos).map(([c, el]) => [c, el.value]));
  const alterado = () => Boolean(perfil && ['telefone', 'nomeSocial'].some(c => (campos[c]?.value.trim() ?? '') !== (perfil[c] ?? '')));
  const avisar = mensagem => { status.removeAttribute('data-estado'); status.textContent = mensagem; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); };

  function controles() {
    for (const [nome, el] of Object.entries(campos)) {
      const permitido = ['telefone', 'nomeSocial'].includes(nome);
      el.readOnly = ocupado || !permitido;
    }
    salvar.disabled = ocupado || !alterado();
    consultar.disabled = ocupado;
    if (fotoInput) fotoInput.disabled = ocupado;
    form.setAttribute('aria-busy', String(ocupado));
    const tempo = container.querySelector('#cfg-tempo'); if (tempo) tempo.textContent = '';
    const situacao = container.querySelector('[data-perfil="situacao"]'); if (situacao) situacao.textContent = 'Edição disponível';
  }
  function expirar(mensagem = 'Não foi possível atualizar o perfil.') { controles(); avisar(mensagem); }
  function erros(mensagens = {}) {
    for (const [nome, el] of Object.entries(campos)) {
      let p = container.querySelector(`#${el.id}-erro`);
      if (!p) {
        p = document.createElement('p'); p.id = `${el.id}-erro`; p.className = 'cfg-erro';
        el.closest('.cfg-fields__group').append(p); el.setAttribute('aria-describedby', p.id);
      }
      p.textContent = mensagens[nome] ?? ''; p.hidden = !mensagens[nome];
      el.setAttribute('aria-invalid', String(Boolean(mensagens[nome])));
    }
  }
  function aplicar(ficha, { preservar = false } = {}) {
    const estado = mapearPerfilNutricionista(ficha);
    const rascunho = preservar && perfil ? Object.fromEntries(['telefone', 'nomeSocial'].map(nome => [nome, campos[nome].value])) : {};
    perfil = estado;
    for (const [nome, el] of Object.entries(campos)) el.value = rascunho[nome] ?? perfil[nome] ?? '';
    container.querySelector('.cfg-header__name').textContent = perfil.nomeNutri || 'Nutricionista';
    container.querySelector('.cfg-header__institution').textContent = perfil.campusdeatuaçao || 'Campus não informado';
    container.querySelector('.cfg-header__badge').textContent = perfil.cargoFunçao || 'Nutricionista';
    erros(); controles();
    if (fotoPreview) fotoPreview.hidden = !estado.fotoUrl;
  }
  async function sincronizar() {
    if (ocupado || signal.aborted) return;
    const pendente = alterado(); ocupado = true; controles();
    try {
      const estado = await servico.consultar({ signal });
      if (signal.aborted) return;
      aplicar(estado, { preservar: true });
      if (estado.fotoUrl && fotoPreview) {
        const url = await servico.carregarFoto(estado.fotoUrl, { signal });
        if (signal.aborted) { URL.revokeObjectURL(url); return; }
        if (urlFotoTemporaria) URL.revokeObjectURL(urlFotoTemporaria);
        urlFotoTemporaria = url; fotoPreview.src = url; fotoPreview.hidden = false;
      }
      avisar(pendente ? 'Perfil atualizado. Revise seus campos antes de salvar novamente.' : 'Perfil carregado.');
    } catch (erro) {
      if (!signal.aborted) { expirar('', pendente); apresentarEstado(status, classificarErroInterface(erro, 'Não foi possível carregar o perfil do servidor.')); }
    } finally { if (!signal.aborted) { ocupado = false; controles(); } }
  }
  container.querySelector('[data-perfil-action="editar"]')?.remove();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (ocupado) return;
    const valores = dados();
    const alteracoes = Object.fromEntries(['telefone', 'nomeSocial'].filter(c => valores[c] !== (perfil?.[c] ?? '')).map(c => [c, valores[c].trim()]));
    if (!Object.keys(alteracoes).length) return;
    ocupado = true; controles(); avisar('Salvando alterações…');
    try {
      const estado = await servico.salvar(alteracoes, { signal }); if (signal.aborted) return;
      aplicar(estado); avisar('Dados salvos com sucesso.');
    } catch (erro) {
      if (!signal.aborted) {
        if (erro.status === 412 || erro.status === 428) { ocupado = false; await sincronizar(); apresentarEstado(status, classificarErroInterface(erro, 'O perfil mudou em outra sessão. Confira os dados atualizados e tente novamente.')); }
        else apresentarEstado(status, classificarErroInterface(erro, 'Não foi possível salvar o perfil.'));
      }
    } finally { if (!signal.aborted) { ocupado = false; controles(); } }
  }, { signal });
  container.querySelector('[data-perfil-action="encerrar"]')?.remove();
  consultar.addEventListener('click', sincronizar, { signal });
  form.addEventListener('input', () => { saidaConfirmada = false; controles(); }, { signal });
  window.addEventListener('pageshow', sincronizar, { signal });
  window.addEventListener('beforeunload', event => { if (!saidaConfirmada && (alterado() || ocupado)) { event.preventDefault(); event.returnValue = ''; } }, { signal });
  const podeSair = () => {
    if (saidaConfirmada || (!alterado() && !ocupado)) return true;
    saidaConfirmada = window.confirm('Há alterações não salvas ou uma solicitação em andamento. Sair e descartar o rascunho?');
    return saidaConfirmada;
  };
  document.addEventListener('click', event => {
    if (event.target.closest('[data-acesso-sair]') && !podeSair()) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, { capture: true, signal });
  sincronizar();
  if (fotoInput) fotoInput.addEventListener('change', async () => {
    const arquivo = fotoInput.files?.[0]; if (!arquivo || ocupado) return;
    ocupado = true; controles(); avisar('Enviando foto…');
    try {
      const estado = await servico.salvarFoto(arquivo, { signal }); if (signal.aborted) return;
      aplicar(estado);
      if (estado.fotoUrl) {
        const url = await servico.carregarFoto(estado.fotoUrl, { signal });
        if (signal.aborted) { URL.revokeObjectURL(url); return; }
        if (urlFotoTemporaria) URL.revokeObjectURL(urlFotoTemporaria);
        urlFotoTemporaria = url; fotoPreview.src = url;
      }
      avisar('Foto atualizada.');
    } catch (erro) { if (!signal.aborted) apresentarEstado(status, classificarErroInterface(erro, 'Não foi possível atualizar a foto.')); }
    finally { fotoInput.value = ''; if (!signal.aborted) { ocupado = false; controles(); } }
  }, { signal });
  const sair = () => { if (urlFotoTemporaria) URL.revokeObjectURL(urlFotoTemporaria); controller.abort(); };
  sair.podeSair = podeSair;
  return sair;
}
