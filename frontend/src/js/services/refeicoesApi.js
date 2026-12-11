import { criarClienteApi, ErroApi } from './api/cliente.js';

const api = criarClienteApi();

export async function listarRefeicoes({ inicio, fim, pagina = 1, tamanhoPagina = 100, signal }) {
  const query = new URLSearchParams({ inicio, fim, page: String(pagina), pageSize: String(tamanhoPagina) });
  return api(`/refeicoes?${query}`, { signal, incluirMetadados: true });
}

export async function listarTodasRefeicoes(inicio, fim, { signal } = {}) {
  const refeicoes = [];
  let pagina = 1;
  let total = Infinity;
  while (refeicoes.length < total && pagina <= 100) {
    const resultado = await listarRefeicoes({ inicio, fim, pagina, tamanhoPagina: 100, signal });
    if (!Array.isArray(resultado.data)) throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
    refeicoes.push(...resultado.data);
    total = Number(resultado.meta?.total ?? refeicoes.length);
    if (!resultado.data.length) break;
    pagina++;
  }
  return refeicoes;
}

export async function obterRefeicao(id, { signal } = {}) {
  return api(`/refeicoes/${encodeURIComponent(id)}`, { signal, incluirMetadados: true });
}

export async function criarRefeicao(dados, { signal } = {}) {
  const csrfToken = await api.obterTokenCsrf({ signal });
  return api('/refeicoes', { method: 'POST', body: dados, csrfToken, signal, incluirMetadados: true });
}

export async function atualizarRefeicao(id, dados, etag, { signal } = {}) {
  if (typeof etag !== 'string' || !etag.trim()) {
    throw new ErroApi({ status: 428, codigo: 'ETAG_UNAVAILABLE', mensagem: 'A versão atual da refeição não está disponível. Recarregue os dados antes de editar.' });
  }
  const csrfToken = await api.obterTokenCsrf({ signal });
  return api(`/refeicoes/${encodeURIComponent(id)}`, {
    method: 'PUT', body: dados, csrfToken, ifMatch: etag, signal, incluirMetadados: true,
  });
}

export function converterRefeicaoApi(refeicao) {
  const componentes = {};
  for (const item of refeicao.componentes ?? []) {
    componentes[item.categoria] = {
      nome: item.nome,
      carb: Number(item.carboidratosG),
      prot: Number(item.proteinasG),
      lip: Number(item.lipidiosG),
      kcal: Number(item.energiaKcal),
    };
  }
  return { id: refeicao.id, data: refeicao.data, tipo: refeicao.tipo, componentes, version: refeicao.version };
}

export function converterRefeicaoEnvio(refeicao) {
  return {
    data: refeicao.data,
    tipo: refeicao.tipo,
    componentes: Object.entries(refeicao.componentes).map(([categoria, item]) => ({
      categoria,
      nome: item.nome,
      carboidratosG: item.carb,
      proteinasG: item.prot,
      lipidiosG: item.lip,
      energiaKcal: item.kcal,
    })),
  };
}
