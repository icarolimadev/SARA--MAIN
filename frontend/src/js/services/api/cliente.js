import { API_CONFIG, urlApi } from './config.js';

const METODOS_MUTAVEIS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ErroApi extends Error {
  constructor({ status = 0, codigo = 'NETWORK_ERROR', mensagem = 'Não foi possível concluir a solicitação.', campos, requestId } = {}) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.codigo = codigo;
    this.campos = campos && typeof campos === 'object' ? campos : undefined;
    this.requestId = typeof requestId === 'string' ? requestId : undefined;
  }
}

function isFormData(valor) {
  return typeof globalThis.FormData === 'function' && valor instanceof globalThis.FormData;
}

function extrairDados(payload) {
  return payload && typeof payload === 'object' && Object.hasOwn(payload, 'data')
    ? payload.data
    : payload;
}

/** Cliente inerte até ser chamado explicitamente por um adaptador futuro. */
export function criarClienteApi({ config = API_CONFIG, fetchImpl = globalThis.fetch, csrfHeader = 'X-CSRF-Token' } = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch precisa ser uma função.');

  async function requisitar(caminho, { method = 'GET', headers = {}, body, signal, csrfToken, ifMatch, incluirMetadados = false } = {}) {
    const verbo = String(method).toUpperCase();
    const cabecalhos = new Headers(headers);
    if (body != null && !isFormData(body) && !cabecalhos.has('Content-Type')) {
      cabecalhos.set('Content-Type', 'application/json');
      try { body = JSON.stringify(body); }
      catch { throw new TypeError('O corpo da requisição não pode ser serializado como JSON.'); }
    }
    if (METODOS_MUTAVEIS.has(verbo)) {
      if (csrfToken) cabecalhos.set(csrfHeader, csrfToken);
      if (ifMatch) cabecalhos.set('If-Match', ifMatch);
    }

    let resposta;
    try {
      resposta = await fetchImpl(urlApi(caminho, config), {
        method: verbo, headers: cabecalhos, body, signal, credentials: 'include',
      });
    } catch (erro) {
      if (erro?.name === 'AbortError') throw erro;
      throw new ErroApi();
    }

    let texto;
    try { texto = resposta.status === 204 ? '' : await resposta.text(); }
    catch { throw new ErroApi({ status: resposta.status, codigo: 'INVALID_RESPONSE' }); }
    let payload;
    if (texto) {
      try { payload = JSON.parse(texto); }
      catch { throw new ErroApi({ status: resposta.status, codigo: 'INVALID_RESPONSE' }); }
    }
    if (!resposta.ok) {
      const detalhe = payload?.error;
      throw new ErroApi({
        status: resposta.status,
        codigo: typeof detalhe?.code === 'string' ? detalhe.code : 'HTTP_ERROR',
        mensagem: typeof detalhe?.message === 'string' ? detalhe.message : 'Não foi possível concluir a solicitação.',
        campos: detalhe?.fields,
        requestId: detalhe?.requestId,
      });
    }
    if (!texto) return incluirMetadados ? { data: undefined, meta: undefined, etag: resposta.headers.get('ETag') } : undefined;
    if (payload === null || typeof payload !== 'object') {
      throw new ErroApi({ status: resposta.status, codigo: 'INVALID_RESPONSE' });
    }
    if (incluirMetadados) {
      return {
        data: extrairDados(payload),
        meta: payload && typeof payload === 'object' ? payload.meta : undefined,
        etag: resposta.headers.get('ETag'),
      };
    }
    return extrairDados(payload);
  }

  /** Busca token CSRF; ele permanece apenas na memória de quem chamou. */
  async function obterTokenCsrf({ signal } = {}) {
    let resposta;
    try {
      resposta = await fetchImpl(urlApi('/auth/csrf', config), {
        method: 'GET', credentials: 'include', signal, headers: new Headers({ Accept: 'application/json' }),
      });
    } catch (erro) {
      if (erro?.name === 'AbortError') throw erro;
      throw new ErroApi();
    }
    if (!resposta.ok) {
      let codigo = 'CSRF_UNAVAILABLE';
      try {
        const detalhe = extrairDados(await resposta.json())?.error;
        if (typeof detalhe?.code === 'string') codigo = detalhe.code;
      } catch { /* resposta de erro inválida não expõe conteúdo ao chamador */ }
      throw new ErroApi({ status: resposta.status, codigo });
    }
    let payload;
    try { payload = await resposta.json(); }
    catch { throw new ErroApi({ status: resposta.status, codigo: 'INVALID_RESPONSE' }); }
    const token = extrairDados(payload)?.csrfToken;
    if (typeof token !== 'string' || token.length < 32 || token.length > 512) {
      throw new ErroApi({ status: resposta.status, codigo: 'INVALID_RESPONSE' });
    }
    return token;
  }

  return Object.assign(requisitar, { obterTokenCsrf });
}
