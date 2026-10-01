/* Validação de cadastro: funções puras, sem DOM, rede ou armazenamento.
 * O servidor deverá repetir as regras; aprovação local não autentica ninguém. */

  // CONFIGURAÇÃO DAS REGRAS DOS ALUNOS  — ALTERAR AQUI. Limites auxiliares são ajustáveis.
// Senha: mínimo de 8 caracteres, não apenas números; nunca remover seus espaços.
export const REGRAS_ALUNO = {
  matriculaDigitos: 14,
  matriculaprefixo: 128,
  matriculablocofixo: 1000,
  anoEntradaMin: 2024,
  anoEntradaMax: new Date().getFullYear(),
  EmailDevecorresponderNome: true,
  dominio: 'aluno.ifce.edu.br',
  senhaMin: 8,
  senhaMax: 12,
  nomeMax: 150,
  nomeSocialMax: 150,
  cidadeMax: 100,
  // Corte fixo de nascimento: permite 01/01/2000 e datas posteriores.
  nascimentoMin: '2000-01-01',
  turmaMax: 40,
  // Formatos auxiliares: ajustar aqui se a instituição adotar outra convenção.
  telefoneFormato: /^(?:\([1-9][0-9]\)|[1-9][0-9])\s*(?:[0-9]\s*)?[0-9]{4}[ -]?[0-9]{4}$/,
  textoMax: 1000,
  fotoMaxBytes: 5 * 1024 * 1024,
  fotoTipos: ['image/jpeg', 'image/png', 'image/webp'],
  cursos: ['Redes de computadores', 'Agropecuaria'],
  sexos: ['masculino', 'feminino', 'outro', 'nao-informar'],
  restricoes: ['seletivadade alimentar', 'Vegano(a)', 'Intolerância à lactose', 'Doença celíaca (glúten)', 'Diabetes', 'Outra'],
  racas: ['Branca', 'Preta', 'Parda', 'Amarela', 'Indígena', 'Prefiro não informar'],
};

// Mapeamento independente da interface: também determina a ordem dos erros.
export const ETAPAS_ALUNO = {
  1: ['nome', 'nascimento', 'sexo', 'cidade', 'telefone'],
  2: ['matricula', 'curso', 'turma', 'email'],
  3: ['restricao', 'tipoRestricao', 'alimentos', 'alergias', 'observacoes'],
  4: ['raca', 'pcd'],
  5: ['foto', 'nome social', 'senha', 'confirmacao', 'termos'],
};

// Normalização exclusiva de textos comuns; senhas e matrícula não são convertidas.
const texto = valor => typeof valor === 'string' ? valor.trim() : '';
const tamanho = valor => Array.from(valor).length;
const parteEmail = valor => valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[-'’]/g, '');

// Confere o calendário sem aceitar o ajuste automático de datas como 30/02.
function nascimentoValido(valor, hoje) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split('-').map(Number);
  const data = new Date(0);
  data.setFullYear(ano, mes - 1, dia);
  data.setHours(0, 0, 0, 0);
  const limite = new Date(hoje);
  limite.setHours(0, 0, 0, 0);
  return valor >= REGRAS_ALUNO.nascimentoMin && ano > 0 && data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia && data <= limite;

}

// Validação preliminar de arquivo. O backend precisa inspecionar o conteúdo real.
export function validarFoto(foto) {
  if (!foto) return 'Escolha uma foto de perfil.';
  if (!REGRAS_ALUNO.fotoTipos.includes(foto.type)) return 'Escolha uma imagem JPEG, PNG ou WebP.';
  if (!Number.isFinite(foto.size) || foto.size <= 0 || foto.size > REGRAS_ALUNO.fotoMaxBytes) {
    return `A foto deve ter conteúdo e no máximo ${REGRAS_ALUNO.fotoMaxBytes / 1024 / 1024} MB.`;
  }
  return '';
}

// Valida todo o cadastro ou apenas uma etapa; erros nunca incluem a senha informada.
export function validarAluno(dados = {}, etapa = null, hoje = new Date()) {
  const erros = {};
  const r = REGRAS_ALUNO;
  const campos = etapa === null ? Object.values(ETAPAS_ALUNO).flat() : ETAPAS_ALUNO[etapa];
  if (!campos) throw new Error('Etapa de aluno inválida.');
  for (const campo of campos) {
    const valor = texto(dados[campo]);

    // Detalhes alimentares só se aplicam a quem selecionou Sim.
    if (['tipoRestricao', 'alimentos', 'alergias'].includes(campo) && dados.restricao !== 'sim') continue;
    //validaçao da foto
    if (campo === 'foto') {
      const erro = validarFoto(dados.foto);
      if (erro) erros.foto = erro;
      continue;
    }
    //validaçao dos termos e politicas do site 
    if (campo === 'termos') {
      if (dados.termos !== true) erros.termos = 'Aceite os Termos de Uso e a Política de Privacidade.';
      continue;
    }
    // preencher corretamente todos os campos obrigatorios e com o valor correto 
    if (!valor && campo !== 'observacoes') {
      erros[campo] = 'Preencha este campo obrigatório.';
      continue;
    }
    // Listas fechadas impedem que valores desconhecidos sejam considerados válidos.
    const opcoes = { sexo: r.sexos, curso: r.cursos, restricao: ['sim', 'nao'], tipoRestricao: r.restricoes, raca: r.racas, pcd: ['sim', 'nao'] };
    if (opcoes[campo] && !opcoes[campo].includes(valor)) erros[campo] = 'Selecione uma opção válida.';
    if (campo === 'nome' && (tamanho(valor) > r.nomeMax || !/^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*(?:\s+[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*)+$/u.test(valor))) erros.nome = `Informe nome e sobrenome, com até ${r.nomeMax} caracteres.`;
    if (campo === 'nascimento' && !nascimentoValido(valor, hoje)) erros.nascimento = `Informe uma data válida a partir de ${r.nascimentoMin.split('-').reverse().join('/')}, não futura.`;
    
    if (campo === 'telefone' && !r.telefoneFormato.test(valor)) erros.telefone = 'Informe telefone com DDD e 10 ou 11 dígitos.';
    // Matrícula: AAAA + 128 + 1000 + NNN. Os blocos e anos são administrados acima.
    if (campo === 'matricula') {
      const bloco = `${r.matriculaprefixo}${r.matriculablocofixo}`;
      const ano = Number(valor.slice(0, 4));
      if (!new RegExp(`^[0-9]{${r.matriculaDigitos}}$`).test(valor) || valor.slice(4, 4 + bloco.length) !== bloco || ano < r.anoEntradaMin || ano > r.anoEntradaMax) {
        erros.matricula = `Use ano de ingresso (${r.anoEntradaMin} a ${r.anoEntradaMax}), ${bloco} e os 3 dígitos do aluno.`;
      }
    }
    if (campo === 'turma' && (tamanho(valor) > r.turmaMax || !/^[0-9]+$/.test(valor))) erros.turma = `Informe somente números na turma, com até ${r.turmaMax} dígitos.`;
    // Primeiro e último nomes sem acentos, seguidos obrigatoriamente de números.
    if (campo === 'email') {
      const nomes = texto(dados.nome).split(/\s+/);
      const [local, dominio, extra] = valor.toLowerCase().split('@');
      // Separa os nomes e o sufixo numérico e compara os nomes por igualdade exata.
      const partes = /^([a-z]+)\.([a-z]+)([0-9]+)$/.exec(local);
      const nomeCorreto = nomes.length >= 2 && partes && partes[1] === parteEmail(nomes[0]) && partes[2] === parteEmail(nomes.at(-1));
      if (valor.length > 254 || extra !== undefined || dominio !== r.dominio || !partes || (r.EmailDevecorresponderNome && !nomeCorreto)) {
        erros.email = `Use primeiro.ultimo seguido de números e @${r.dominio}, conforme seu nome completo.`;
      }
    }
    if (['alimentos', 'alergias', 'observacoes'].includes(campo) && tamanho(valor) > r.textoMax) erros[campo] = `Use no máximo ${r.textoMax} caracteres.`;
    if (campo === 'nome social' && tamanho(valor) > r.nomeSocialMax) erros[campo] = `Use no máximo ${r.nomeSocialMax} caracteres.`;
    if (campo === 'senha' && (tamanho(dados.senha) < r.senhaMin || tamanho(dados.senha) > r.senhaMax)) erros.senha = `Use entre ${r.senhaMin} e ${r.senhaMax} caracteres.`;
    if (campo === 'confirmacao' && dados.confirmacao !== dados.senha) erros.confirmacao = 'As senhas devem ser iguais.';
  }
  return { valido: Object.keys(erros).length === 0, erros };
}

// Perfis têm regras independentes: nunca aplicar silenciosamente as do aluno à nutri.
export function validarCadastro(perfil, dados, etapa = null) {
  if (perfil !== 'aluno') return { valido: false, erros: { perfil: 'Validação deste perfil ainda não implementada.' } };
  return validarAluno(dados, etapa);
}



// CONFIGURAÇÃO DAS REGRAS DA NUTRICIONISTA 


