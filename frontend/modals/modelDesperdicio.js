export const TIPOS = Object.freeze({ cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche da tarde', jantar: 'Lanche da noite' });
export const STORAGE_KEY = 'sara.desperdicio.v1';

// Aceita decimais brasileiros (inclusive milhares) e ponto decimal sem agrupamento.
export function lerDecimal(valor) {
  const texto = String(valor).trim();
  if (!/^(?:\d+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+,\d+)$/.test(texto)) return NaN;
  return Number(texto.includes(',') ? texto.replaceAll('.', '').replace(',', '.') : texto);
}

export function validarRegistro(dados) {
  const data = typeof dados?.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dados.data) ? new Date(`${dados.data}T12:00:00Z`) : null;
  if (!data || !Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== dados.data) throw new Error('Informe uma data válida.');
  if (!Object.hasOwn(TIPOS, dados.tipo)) throw new Error('Selecione o tipo de refeição.');
  if (!Number.isSafeInteger(dados.alunos) || dados.alunos <= 0) throw new Error('Informe uma quantidade inteira de alunos maior que zero.');
  for (const campo of ['distribuido', 'rejeito', 'valor']) {
    if (!Number.isFinite(dados[campo]) || dados[campo] < 0 || dados[campo] > Number.MAX_SAFE_INTEGER / 100) throw new Error('Informe pesos e valor válidos, sem números negativos.');
  }
  if (dados.distribuido === 0) throw new Error('O total distribuído deve ser maior que zero.');
  if (dados.rejeito > dados.distribuido) throw new Error('O rejeito não pode superar o total distribuído.');
  return dados;
}

export function calcularRegistro(dados) {
  validarRegistro(dados);
  const rejeicao = dados.rejeito / dados.distribuido * 100;
  return {
    diferenca: dados.distribuido - dados.rejeito,
    rejeicao,
    aceitacao: 100 - rejeicao,
    // RN-048: sem coeficiente de pessoas ou metodologia financeira aprovados.
    valorPerdido: null,
    pessoas: null
  };
}

export function criarRepositorio(getStorage = () => window.localStorage) {
  function listar() {
    let raw;
    try { raw = getStorage().getItem(STORAGE_KEY); }
    catch { throw new Error('Não foi possível acessar os registros deste navegador.'); }
    if (raw === null) return [];
    try {
      const dados = JSON.parse(raw);
      if (dados.version !== 1 || !Array.isArray(dados.registros)) throw new Error();
      const ids = new Set();
      for (const registro of dados.registros) {
        validarRegistro(registro);
        if (typeof registro.id !== 'string' || !registro.id || ids.has(registro.id)) throw new Error();
        ids.add(registro.id);
      }
      return dados.registros;
    } catch { throw new Error('Os registros locais estão inválidos. Os dados foram preservados; não foi possível carregá-los.'); }
  }
  return {
    listar,
    salvar(dados) {
      validarRegistro(dados);
      const registros = listar();
      const registro = { ...dados, id: crypto.randomUUID() };
      try { getStorage().setItem(STORAGE_KEY, JSON.stringify({ version: 1, registros: [registro, ...registros] })); }
      catch { throw new Error('Não foi possível registrar. Verifique o espaço e as permissões do navegador e tente novamente.'); }
      return registro;
    }
  };
}
