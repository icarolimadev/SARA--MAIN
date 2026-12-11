import { criarClienteApi, ErroApi } from './api/cliente.js';
import { API_CONFIG } from './api/config.js';
import { mapearPerfilNutricionista } from '../utils/perfilMapper.js';

const FOTO_TIPOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const FOTO_MAX_BYTES = 5 * 1024 * 1024;
const CAMPOS_EDITAVEIS = new Set(['telefone', 'nomeSocial']);

function tipoDeUsuario(data) {
  if (!data || typeof data !== 'object' || typeof data.id !== 'string' || !data.id) {
    throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
  }
  return mapearPerfilNutricionista(data);
}

export function criarServicoPerfilApi({ cliente = criarClienteApi(), fetchImpl = globalThis.fetch } = {}) {
  let csrfToken;
  let etag;
  let perfil;

  async function token(signal) {
    csrfToken = await cliente.obterTokenCsrf({ signal });
    return csrfToken;
  }

  async function consultar({ signal } = {}) {
    const resposta = await cliente('/usuarios/me', { signal, incluirMetadados: true });
    if (!resposta.etag || !/^(?:W\/)?"[\w:-]+"$/.test(resposta.etag)) {
      throw new ErroApi({ status: 200, codigo: 'INVALID_RESPONSE' });
    }
    etag = resposta.etag;
    perfil = tipoDeUsuario(resposta.data);
    return perfil;
  }

  async function salvar(alteracoes, { signal } = {}) {
    if (!perfil || !etag) throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
    const payload = {};
    if (Object.hasOwn(alteracoes, 'telefone')) payload.telefone = alteracoes.telefone.trim();
    if (Object.hasOwn(alteracoes, 'nomeSocial')) payload.nomeSocial = alteracoes.nomeSocial.trim();
    if (!Object.keys(payload).length || Object.keys(alteracoes).some(campo => !CAMPOS_EDITAVEIS.has(campo))) {
      throw new ErroApi({ status: 422, codigo: 'VALIDATION_ERROR' });
    }
    const csrf = await token(signal);
    const resposta = await cliente('/usuarios/me', {
      method: 'PATCH', body: payload, csrfToken: csrf, ifMatch: etag, signal, incluirMetadados: true,
    });
    if (!resposta.etag || !/^(?:W\/)?"[\w:-]+"$/.test(resposta.etag)) {
      throw new ErroApi({ status: 200, codigo: 'INVALID_RESPONSE' });
    }
    etag = resposta.etag;
    perfil = tipoDeUsuario(resposta.data);
    return perfil;
  }

  async function salvarFoto(arquivo, { signal } = {}) {
    if (!perfil || !etag) throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
    if (!arquivo || !FOTO_TIPOS.has(arquivo.type) || arquivo.size < 1 || arquivo.size > FOTO_MAX_BYTES) {
      throw new ErroApi({ status: 422, codigo: 'VALIDATION_ERROR' });
    }
    const csrf = await token(signal);
    const assinatura = new Uint8Array(await arquivo.slice(0, 12).arrayBuffer());
    const jpeg = assinatura.length >= 3 && assinatura[0] === 0xff && assinatura[1] === 0xd8 && assinatura[2] === 0xff;
    const png = assinatura.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => assinatura[index] === byte);
    const webp = assinatura.length >= 12 && String.fromCharCode(...assinatura.slice(0, 4)) === 'RIFF' && String.fromCharCode(...assinatura.slice(8, 12)) === 'WEBP';
    if (!(arquivo.type === 'image/jpeg' && jpeg) && !(arquivo.type === 'image/png' && png) && !(arquivo.type === 'image/webp' && webp)) {
      throw new ErroApi({ status: 422, codigo: 'VALIDATION_ERROR' });
    }
    const form = new FormData();
    form.append('foto', arquivo);
    const resposta = await cliente('/usuarios/me/foto', {
      method: 'PUT', body: form, csrfToken: csrf, ifMatch: etag, signal, incluirMetadados: true,
    });
    if (!resposta.etag || !/^(?:W\/)?"[\w:-]+"$/.test(resposta.etag)) {
      throw new ErroApi({ status: 200, codigo: 'INVALID_RESPONSE' });
    }
    etag = resposta.etag;
    perfil = { ...perfil, fotoUrl: resposta.data.fotoUrl ?? resposta.data.foto_url ?? perfil.fotoUrl };
    return perfil;
  }

  async function carregarFoto(url, { signal } = {}) {
    if (typeof url !== 'string' || !url.startsWith('/api/v1/usuarios/') || !url.endsWith('/foto')) {
      throw new ErroApi({ status: 200, codigo: 'INVALID_RESPONSE' });
    }
    const destino = new URL(url, new URL(API_CONFIG.baseUrl, globalThis.location?.origin));
    const base = new URL(API_CONFIG.baseUrl, globalThis.location?.origin);
    if (destino.origin !== base.origin) throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
    const resposta = await fetchImpl(destino, { method: 'GET', credentials: 'include', signal });
    if (!resposta.ok) throw new ErroApi({ status: resposta.status, codigo: 'HTTP_ERROR' });
    const blob = await resposta.blob();
    if (!FOTO_TIPOS.has(blob.type) || blob.size > FOTO_MAX_BYTES) throw new ErroApi({ status: 200, codigo: 'INVALID_RESPONSE' });
    const assinatura = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    const jpeg = assinatura.length >= 3 && assinatura[0] === 0xff && assinatura[1] === 0xd8 && assinatura[2] === 0xff;
    const png = assinatura.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => assinatura[index] === byte);
    const webp = assinatura.length >= 12 && String.fromCharCode(...assinatura.slice(0, 4)) === 'RIFF' && String.fromCharCode(...assinatura.slice(8, 12)) === 'WEBP';
    if (!(blob.type === 'image/jpeg' && jpeg) && !(blob.type === 'image/png' && png) && !(blob.type === 'image/webp' && webp)) {
      throw new ErroApi({ status: 200, codigo: 'INVALID_RESPONSE' });
    }
    return URL.createObjectURL(blob);
  }

  return Object.freeze({ consultar, salvar, salvarFoto, carregarFoto });
}
