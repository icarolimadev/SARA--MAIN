export const TIPOS = Object.freeze({ cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche da tarde', jantar: 'Lanche da noite' });
export const COMPONENTES = Object.freeze({ proteina: 'Proteína', acompanhamentos: 'Acompanhamentos', fruta: 'Fruta', bebida: 'Bebida' });
export const MACROS = ['carb', 'prot', 'lip', 'kcal'];
export const STORAGE_KEY = 'sara.cardapio.v1';

export function validarRefeicao(refeicao) {
  if (!refeicao || typeof refeicao !== 'object') throw new Error('Refeição inválida.');
  const { data, tipo, componentes } = refeicao;
  const date = typeof data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data) ? new Date(`${data}T12:00:00`) : null;
  if (!date || !Number.isFinite(date.getTime()) || date.getDay() === 0 ||
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` !== data) {
    throw new Error('Selecione uma data válida de segunda a sábado.');
  }
  if (!Object.hasOwn(TIPOS, tipo)) throw new Error('Selecione o tipo de refeição.');
  if (!componentes || !Object.keys(componentes).length) throw new Error('Preencha pelo menos um alimento.');
  for (const [chave, item] of Object.entries(componentes)) {
    if (!Object.hasOwn(COMPONENTES, chave) || !item || typeof item.nome !== 'string' || !item.nome.trim() || item.nome.length > 120) {
      throw new Error('Cada alimento precisa de um nome com até 120 caracteres.');
    }
    for (const macro of MACROS) {
      if (typeof item[macro] !== 'number' || !Number.isFinite(item[macro]) || item[macro] < 0) {
        throw new Error('Preencha os valores nutricionais com números iguais ou maiores que zero.');
      }
    }
  }
  if (MACROS.some(macro => !Number.isFinite(Object.values(componentes).reduce((soma, item) => soma + item[macro], 0)))) {
    throw new Error('Os valores nutricionais informados são muito altos.');
  }
  return refeicao;
}

export function calcularTotais(componentes) {
  return Object.fromEntries(MACROS.map(macro => [macro, Object.values(componentes).reduce((soma, item) => soma + item[macro], 0)]));
}

// A interface pode receber um adaptador de armazenamento em testes.
// Toda leitura é validada antes de permitir uma gravação.
export function criarRepositorio(getStorage = () => window.localStorage) {
  function listar() {
    let raw;
    try { raw = getStorage().getItem(STORAGE_KEY); }
    catch { throw new Error('Não foi possível acessar o armazenamento deste navegador.'); }
    if (raw === null) return [];
    try {
      const dados = JSON.parse(raw);
      if (dados.version !== 1 || !Array.isArray(dados.refeicoes)) throw new Error();
      const ids = new Set();
      const slots = new Set();
      for (const refeicao of dados.refeicoes) {
        validarRefeicao(refeicao);
        const slot = `${refeicao.data}/${refeicao.tipo}`;
        if (typeof refeicao.id !== 'string' || !refeicao.id || ids.has(refeicao.id) || slots.has(slot)) throw new Error();
        ids.add(refeicao.id); slots.add(slot);
      }
      return dados.refeicoes;
    } catch { throw new Error('Os dados salvos do cardápio estão inválidos. Eles foram preservados; não é possível salvar até corrigir o armazenamento.'); }
  }
  return {
    listar,
    buscar(id) {
      const refeicao = listar().find(item => item.id === id);
      if (!refeicao) throw new Error('Refeição não encontrada. Atualize o cardápio e tente novamente.');
      return refeicao;
    },
    salvar(dados, id = null) {
      validarRefeicao(dados);
      const refeicoes = listar();
      const index = id === null ? -1 : refeicoes.findIndex(item => item.id === id);
      if (id !== null && index < 0) throw new Error('A refeição editada não foi encontrada.');
      if (refeicoes.some(item => item.id !== id && item.data === dados.data && item.tipo === dados.tipo)) {
        throw new Error('Já existe uma refeição desse tipo nessa data. Abra o card para editá-la.');
      }
      const refeicao = structuredClone({ ...dados, id: id ?? crypto.randomUUID() });
      if (index < 0) refeicoes.push(refeicao); else refeicoes[index] = refeicao;
      try { getStorage().setItem(STORAGE_KEY, JSON.stringify({ version: 1, refeicoes })); }
      catch { throw new Error('Não foi possível salvar. Verifique o espaço e as permissões do navegador e tente novamente.'); }
      return refeicao;
    }
  };
}
