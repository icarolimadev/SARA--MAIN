import { criarModalManager } from './modal.js';
import { podeRevisarCadastro, podeRevisarTicket } from '../utils/revisao.js';

let sequencia = 0;
const rotulos = { pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado', reservado: 'Reservado', utilizado: 'Utilizado', cancelado: 'Cancelado', expirado: 'Expirado', sim: 'Sim', nao: 'Não', 'nao-informar': 'Prefiro não informar', masculino: 'Masculino', feminino: 'Feminino', outro: 'Outro', almoco: 'Almoço', jantar: 'Jantar', cafe: 'Café da manhã', lanche: 'Lanche' };
const exibir = valor => valor == null || valor === '' ? 'Não informado' : typeof valor === 'boolean' ? (valor ? 'Sim' : 'Não') : String(valor);
const rotulo = valor => Object.hasOwn(rotulos, valor) ? rotulos[valor] : exibir(valor);
function data(valor) {
  if (!valor) return 'Não informado';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : exibir(valor);
}
const dataCadastro = valor => valor ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza' }).format(new Date(valor)) : 'Não informado';
function elemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

/** Uma instância por página. O chamador fornece consultas/decisões e chama
 * destroy() na saída da SPA. Não acessa repositórios nem grava diretamente.
 * abrir({ tipo: 'cadastro'|'ticket', carregar, decidir?, trigger, demonstracao? })
 * carregar/decidir retornam Aluno ou { ticket, aluno }, conforme o tipo.
 */
export async function criarModalRevisao({ signal } = {}) {
  const resposta = await fetch(new URL('../../../views/html/modals/revisao.html', import.meta.url), { signal });
  if (!resposta.ok) throw new Error('Não foi possível carregar o modal de revisão. Tente novamente.');
  const html = await resposta.text();
  signal?.throwIfAborted();
  const host = document.createElement('div');
  host.dataset.revisaoHost = '';
  host.innerHTML = html; // Somente o fragmento estático do projeto.
  const modal = host.querySelector('.revisao-modal');
  const dialog = host.querySelector('[role="dialog"]');
  const buscar = nome => host.querySelector(`[data-revisao="${nome}"]`);
  if (!modal || !dialog || !['titulo', 'subtitulo', 'demo', 'conteudo', 'mensagem', 'tentar'].every(buscar) || host.querySelectorAll('[data-decisao]').length !== 2) {
    throw new Error('A estrutura do modal de revisão está incompleta.');
  }
  const id = `revisao-${++sequencia}`;
  buscar('titulo').id = `${id}-titulo`; buscar('subtitulo').id = `${id}-subtitulo`;
  dialog.setAttribute('aria-labelledby', `${id}-titulo`);
  dialog.setAttribute('aria-describedby', `${id}-subtitulo`);
  document.body.append(host);
  const controller = new AbortController();
  let versao = 0, destruido = false, salvando = false, carregando = false, opcoes, registro;
  const manager = criarModalManager(host, () => {
    if (salvando) return false;
    versao++; return true;
  });
  const mensagem = texto => { buscar('mensagem').textContent = texto; };
  const permitida = () => registro && (opcoes.tipo === 'cadastro' ? podeRevisarCadastro(registro) : podeRevisarTicket(registro.ticket));
  function controles() {
    dialog.setAttribute('aria-busy', String(carregando || salvando));
    host.querySelectorAll('[data-decisao]').forEach(botao => {
      botao.hidden = !registro || !permitida() || typeof opcoes.decidir !== 'function';
      botao.disabled = carregando || salvando;
    });
    host.querySelectorAll('button[data-modal-close]').forEach(botao => { botao.disabled = salvando; });
  }
  function grupo(titulo, campos) {
    const secao = elemento('section', 'revisao-modal__grupo');
    secao.append(elemento('h3', '', titulo));
    const lista = elemento('dl', 'revisao-modal__dados');
    for (const [nome, valor] of campos) {
      const item = elemento('div');
      item.append(elemento('dt', '', nome), elemento('dd', '', exibir(valor))); lista.append(item);
    }
    secao.append(lista); buscar('conteudo').append(secao);
  }
  function renderizar() {
    const cadastro = opcoes.tipo === 'cadastro';
    const pessoa = cadastro ? registro.cadastro : registro.aluno;
    if (!pessoa || (!cadastro && !registro.ticket)) throw new Error('Dados de revisão indisponíveis.');
    buscar('conteudo').replaceChildren();
    const perfil = elemento('div', 'revisao-modal__perfil');
    const avatar = elemento('div', 'revisao-modal__avatar');
    const iniciais = (pessoa.nome || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(parte => parte[0]).join('').toUpperCase();
    avatar.textContent = iniciais; avatar.setAttribute('role', 'img'); avatar.setAttribute('aria-label', 'Foto não disponível');
    if (pessoa.foto) {
      try {
        const url = new URL(pessoa.foto, document.baseURI);
        if (['http:', 'https:', 'blob:'].includes(url.protocol)) {
          const img = new Image(); img.alt = `Foto de ${exibir(pessoa.nome)}`;
          img.addEventListener('error', () => { avatar.textContent = iniciais; avatar.setAttribute('role', 'img'); avatar.setAttribute('aria-label', 'Foto não disponível'); }, { once: true, signal: controller.signal });
          img.src = url.href; avatar.removeAttribute('aria-label'); avatar.removeAttribute('role'); avatar.replaceChildren(img);
        }
      } catch { /* URL inválida mantém o avatar alternativo. */ }
    }
    const identidade = elemento('div', 'revisao-modal__identidade');
    identidade.append(elemento('h3', 'revisao-modal__nome', exibir(pessoa.nome)), elemento('p', 'revisao-modal__status', `Revisão: ${rotulo(cadastro ? registro.statusCadastro : registro.ticket.statusRevisao)}`));
    perfil.append(avatar, identidade); buscar('conteudo').append(perfil);
    if (cadastro) {
      grupo('Identificação e contato', [['Nome completo', pessoa.nome], ['Apelido', pessoa.nomeSocial], ['Nascimento', data(pessoa.nascimento)], ['Sexo', rotulo(pessoa.sexo)], ['Cidade', pessoa.cidade], ['Telefone', pessoa.telefone]]);
      grupo('Dados acadêmicos', [['Matrícula', pessoa.matricula], ['Curso', pessoa.curso], ['Turma', pessoa.turma], ['E-mail', pessoa.email]]);
      grupo('Alimentação', [['Possui restrição alimentar?', rotulo(pessoa.restricao)], ['Tipo de restrição', pessoa.restricao === 'nao' ? 'Não se aplica' : pessoa.tipoRestricao], ['Alimentos que não consome', pessoa.restricao === 'nao' ? 'Não se aplica' : pessoa.alimentos], ['Alergias', pessoa.restricao === 'nao' ? 'Não se aplica' : pessoa.alergias], ['Observações', pessoa.observacoes]]);
      grupo('Informações complementares', [['Raça/cor', pessoa.raca], ['Pessoa com deficiência', rotulo(pessoa.pcd)], ['Aceite dos termos', pessoa.termos], ['Data do cadastro', dataCadastro(registro.criadoEm)]]);
    } else {
      grupo('Aluno', [['Curso', pessoa.curso], ['Turma', pessoa.turma]]);
      grupo('Reserva', [['Ticket', registro.ticket.codigo], ['Refeição', rotulo(registro.ticket.tipo)], ['Data', data(registro.ticket.data)], ['Situação de uso', rotulo(registro.ticket.status)]]);
    }
    controles();
  }
  async function carregar() {
    const atual = ++versao;
    if (document.activeElement === buscar('tentar')) dialog.focus();
    registro = null; carregando = true;
    buscar('conteudo').replaceChildren(); buscar('tentar').hidden = true;
    mensagem('Carregando dados…'); controles();
    try {
      const resultado = await opcoes.carregar();
      if (destruido || atual !== versao) return;
      registro = resultado; renderizar();
      mensagem(permitida() ? '' : 'Este registro está disponível somente para consulta.');
    } catch (erro) {
      if (destruido || atual !== versao) return;
      registro = null; buscar('conteudo').replaceChildren();
      mensagem(erro.message || 'Não foi possível consultar os dados.'); buscar('tentar').hidden = false;
    } finally {
      if (!destruido && atual === versao) { carregando = false; controles(); }
    }
  }
  host.addEventListener('click', async event => {
    if (event.target.closest('[data-revisao="tentar"]')) { await carregar(); return; }
    const botao = event.target.closest('[data-decisao]');
    if (!botao || salvando || carregando || !permitida() || typeof opcoes.decidir !== 'function') return;
    const motivo = buscar('motivo')?.value.trim() ?? '';
    if (botao.dataset.decisao === 'recusado' && opcoes.demonstracao === false && !motivo) {
      mensagem('Informe o motivo da recusa.'); buscar('motivo')?.focus(); return;
    }
    salvando = true; controles(); mensagem('Salvando decisão…');
    try {
      const resultado = await opcoes.decidir(botao.dataset.decisao, motivo);
      if (destruido) return;
      registro = resultado; renderizar(); mensagem('Revisão salva com sucesso.');
    } catch (erro) {
      if (!destruido) mensagem(erro.message || 'Não foi possível salvar. Tente novamente.');
    } finally { if (!destruido) { salvando = false; controles(); dialog.focus(); } }
  }, { signal: controller.signal });
  function destroy() {
    if (destruido) return;
    destruido = true; versao++; controller.abort(); manager.destroy();
    signal?.removeEventListener('abort', destroy);
  }
  signal?.addEventListener('abort', destroy, { once: true });
  return {
    async abrir(config) {
      if (destruido) throw new Error('O modal de revisão já foi encerrado.');
      if (salvando) return;
      if (!['cadastro', 'ticket'].includes(config.tipo) || typeof config.carregar !== 'function') throw new Error('Configuração de revisão inválida.');
      opcoes = config;
      buscar('titulo').textContent = config.tipo === 'cadastro' ? 'Revisar cadastro' : 'Revisar ticket';
      buscar('subtitulo').textContent = config.tipo === 'cadastro' ? 'Confira os dados do aluno antes de decidir.' : 'Confira o aluno e os dados da reserva.';
      buscar('demo').hidden = config.demonstracao === false;
      buscar('motivo-wrap').hidden = config.demonstracao !== false;
      buscar('motivo').value = '';
      manager.abrir(modal, config.trigger); manager.setOrigem(config.trigger ?? document.activeElement);
      await carregar();
    },
    fechar: () => manager.fechar(),
    setOrigem: elemento => manager.setOrigem(elemento),
    destroy,
  };
}
