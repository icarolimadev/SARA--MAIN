/** Configuração pública da API. Não habilita transporte nem lê credenciais. */
export const API_CONFIG = Object.freeze({
  // A Vercel rewrite forwards same-origin /api requests to Render.
  get baseUrl() { return globalThis.SARA_API_URL ?? globalThis.location?.origin ?? ''; },
  prefixo: '/api/v1',
});

export function urlApi(caminho, config = API_CONFIG) {
  if (typeof caminho !== 'string' || !caminho.startsWith('/') || caminho.startsWith('//')) {
    throw new TypeError('O caminho da API deve começar com uma única barra.');
  }
  if (typeof config.baseUrl !== 'string' || !config.baseUrl.trim()) {
    throw new Error('A URL da API ainda não foi configurada.');
  }
  const base = new URL(config.baseUrl, globalThis.location?.origin ?? 'http://localhost');
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
    throw new Error('A URL pública da API deve ser uma origem HTTP(S), sem credenciais, parâmetros ou fragmento.');
  }
  const destino = new URL(`${config.prefixo}${caminho}`, base);
  if (destino.origin !== base.origin) throw new Error('O caminho da API não pode mudar de origem.');
  return destino;
}
