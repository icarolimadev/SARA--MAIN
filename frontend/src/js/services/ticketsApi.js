import { criarClienteApi, ErroApi } from './api/cliente.js';

const STATUS = new Set(['reservado', 'utilizado', 'cancelado']);
const TIPOS = new Set(['cafe', 'almoco', 'lanche', 'jantar']);

function erroHumano(erro) {
  const mensagens = {
    NAO_AUTENTICADO: 'Sua sessão expirou. Entre novamente.',
    SEM_PERMISSAO: 'Seu perfil não tem permissão para esta operação.',
    CSRF_INVALIDO: 'A validação de segurança expirou. Atualize a página e tente novamente.',
    RESERVA_DUPLICADA: 'Você já tem uma reserva ativa para esta refeição.',
    FORA_DA_JANELA: 'A operação está fora do período permitido pela política de reserva.',
    VALIDATION_ERROR: 'Os dados da operação não foram aceitos. Atualize a tela e tente novamente.',
  };
  return Object.assign(new Error(mensagens[erro?.codigo] || erro?.message || 'Não foi possível concluir a operação. Tente novamente.'), {
    status: erro?.status ?? 0, codigo: erro?.codigo ?? 'NETWORK_ERROR', campos: erro?.campos,
  });
}

function normalizar(item) {
  const refeicao = item?.refeicao;
  if (!item || typeof item.id !== 'string' || typeof item.codigo !== 'string' ||
      !STATUS.has(item.status) || typeof refeicao?.id !== 'string' ||
      typeof refeicao.data !== 'string' || !TIPOS.has(refeicao.tipo)) {
    throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
  }
  const aluno = item.aluno;
  return {
    id: item.id, codigo: item.codigo, status: item.status, version: item.version,
    refeicao: { id: refeicao.id, data: refeicao.data, tipo: refeicao.tipo },
    aluno: aluno ? {
      id: aluno.id, nome: aluno.nome_completo ?? aluno.nomeCompleto ?? '',
      matricula: aluno.matricula ?? '', curso: aluno.curso ?? '', turma: aluno.turma ?? '',
    } : null,
    createdAt: item.created_at ?? item.createdAt ?? null,
    resgatadoEm: item.resgatado_em ?? item.resgatadoEm ?? null,
    canceladoEm: item.cancelado_em ?? item.canceladoEm ?? null,
  };
}

export function criarServicoTicketsApi({ cliente = criarClienteApi() } = {}) {
  async function chamar(fn) { try { return await fn(); } catch (erro) { throw erroHumano(erro); } }
  return Object.freeze({
    async listar({ inicio, fim, status, tipo, curso, turma, pagina = 1, tamanhoPagina = 20, signal } = {}) {
      const qs = new URLSearchParams({ pagina: String(pagina), tamanho_pagina: String(tamanhoPagina) });
      if (inicio) qs.set('inicio', inicio);
      if (fim) qs.set('fim', fim);
      if (STATUS.has(status)) qs.set('status', status);
      if (TIPOS.has(tipo)) qs.set('tipo', tipo);
      if (curso) qs.set('curso', curso);
      if (turma) qs.set('turma', turma);
      return chamar(async () => {
        const resposta = await cliente(`/tickets?${qs}`, { signal, incluirMetadados: true });
        if (!Array.isArray(resposta?.data)) throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
        return { data: resposta.data.map(normalizar), meta: resposta.meta };
      });
    },
    async consultar(id, { signal } = {}) {
      return chamar(async () => normalizar(await cliente(`/tickets/${encodeURIComponent(id)}`, { signal })));
    },
    async reservar(refeicaoId, { signal } = {}) {
      if (typeof refeicaoId !== 'string' || !refeicaoId) throw new TypeError('Informe uma refeição válida.');
      return chamar(async () => {
        const csrfToken = await cliente.obterTokenCsrf({ signal });
        return normalizar(await cliente('/tickets', { method: 'POST', body: { refeicaoId }, csrfToken, signal }));
      });
    },
    async cancelar(id, version, { signal } = {}) {
      return chamar(async () => {
        const csrfToken = await cliente.obterTokenCsrf({ signal });
        return normalizar(await cliente(`/tickets/${encodeURIComponent(id)}/cancelamento`, {
          method: 'POST', csrfToken, ifMatch: Number.isInteger(version) ? `"${version}"` : undefined, signal,
        }));
      });
    },
    async resgatar(id, version, { signal } = {}) {
      return chamar(async () => {
        const csrfToken = await cliente.obterTokenCsrf({ signal });
        return normalizar(await cliente(`/tickets/${encodeURIComponent(id)}/resgate`, {
          method: 'POST', csrfToken, ifMatch: Number.isInteger(version) ? `"${version}"` : undefined, signal,
        }));
      });
    },
  });
}

const ticketsApi = criarServicoTicketsApi();
export const listarTickets = (...args) => ticketsApi.listar(...args);
export const consultarTicket = (...args) => ticketsApi.consultar(...args);
export const reservarTicket = (...args) => ticketsApi.reservar(...args);
export const cancelarTicket = (...args) => ticketsApi.cancelar(...args);
export const resgatarTicket = (...args) => ticketsApi.resgatar(...args);
