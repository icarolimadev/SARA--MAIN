// Executar: node --test --test-isolation=none frontend/tests/acessoLocal.test.mjs
// Testa somente o acesso de demonstração; não equivale a autenticação de servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const fonte = await readFile(new URL('../assets/js/services/acessoLocal.js', import.meta.url), 'utf8');
const { criarAcessoLocal, CHAVE_ACESSO_LOCAL } = await import(`data:text/javascript;base64,${Buffer.from(fonte).toString('base64')}`);
const memoria = () => {
  const dados = new Map([['outro-dado', 'preservar']]);
  return { getItem: chave => dados.get(chave) ?? null, setItem: (chave, valor) => dados.set(chave, valor), removeItem: chave => dados.delete(chave) };
};

test('dois acessos persistem apenas sessão e saída preserva outros dados', () => {
  const storage = memoria(), acesso = criarAcessoLocal(storage);
  for (const [usuario, perfil] of [['icaro123', 'aluno'], ['jessica123', 'nutricionista']]) {
    assert.equal(acesso.entrar(usuario, '1234').perfil, perfil);
    assert.deepEqual(criarAcessoLocal(storage).ler(), { versao: 1, usuario, perfil });
    assert(!storage.getItem(CHAVE_ACESSO_LOCAL).includes('1234'));
    acesso.sair();
    assert.equal(acesso.ler(), null);
    assert.equal(storage.getItem('outro-dado'), 'preservar');
  }
});

test('credenciais inválidas e nomes herdados não criam sessão', () => {
  const storage = memoria(), acesso = criarAcessoLocal(storage);
  for (const [usuario, senha] of [['icaro123','1234 '], ['icaro123',''], ['outro','1234'], ['toString','1234'], ['__proto__','1234']]) {
    assert.equal(acesso.entrar(usuario, senha), null);
    assert.equal(acesso.ler(), null);
  }
  assert.equal(acesso.entrar(' icaro123 ', '1234').perfil, 'aluno');
});

test('JSON inválido, perfil incoerente e versão desconhecida são rejeitados', () => {
  const storage = memoria(), acesso = criarAcessoLocal(storage);
  for (const valor of ['{', 'null', '[]', '{}', '{"versao":1,"usuario":"icaro123","perfil":"nutricionista"}', '{"versao":2,"usuario":"icaro123","perfil":"aluno"}']) {
    storage.setItem(CHAVE_ACESSO_LOCAL, valor);
    assert.equal(acesso.ler(), null);
  }
});

test('falhas de leitura, escrita e saída são propagadas para o aviso da interface', () => {
  const falhar = () => { throw new Error('armazenamento bloqueado'); };
  const acesso = criarAcessoLocal({getItem: falhar, setItem: falhar, removeItem: falhar});
  assert.throws(() => acesso.ler(), /bloqueado/);
  assert.throws(() => acesso.entrar('icaro123', '1234'), /bloqueado/);
  assert.throws(() => acesso.sair(), /bloqueado/);
});
