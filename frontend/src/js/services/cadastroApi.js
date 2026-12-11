import { criarClienteApi } from './api/cliente.js';

const api = criarClienteApi();

export async function obterCatalogoCadastro(perfil) {
  if (!['aluno', 'nutricionista'].includes(perfil)) throw new TypeError('Perfil de cadastro inválido.');
  return api(`/catalogos/cadastro?perfil=${encodeURIComponent(perfil)}`);
}

async function enviarMultipart(caminho, dados, foto) {
  if (typeof globalThis.FormData !== 'function' || typeof globalThis.File !== 'function' || !(foto instanceof globalThis.File)) {
    throw new TypeError('A foto selecionada não está disponível.');
  }
  const corpo = new FormData();
  corpo.append('dados', JSON.stringify(dados));
  corpo.append('foto', foto, foto.name);
  const csrfToken = await api.obterTokenCsrf();
  return api(caminho, { method: 'POST', body: corpo, csrfToken });
}

export function enviarCadastroAluno(dados) {
  const restricao = dados.restricao === 'sim';
  return enviarMultipart('/cadastros/alunos', {
    nomeCompleto: dados.nome,
    nomeSocial: dados.nomeSocial,
    sexo: dados.sexo,
    nascimento: dados.nascimento,
    senha: dados.senha,
    confirmacaoSenha: dados.confirmacao,
    termosAceitos: dados.termos === true,
    emailInstitucional: dados.email,
    matricula: dados.matricula,
    cursoCodigo: dados.curso,
    turma: dados.turma,
    cidade: dados.cidade,
    telefone: dados.telefone,
    possuiRestricao: restricao,
    tipoRestricao: restricao ? dados.tipoRestricao : null,
    alimentosNaoConsumidos: restricao ? (dados.alimentos || null) : null,
    alergias: restricao ? (dados.alergias || null) : null,
    observacoesAlimentares: restricao ? (dados.observacoes || null) : null,
    racaCor: dados.raca,
    pcd: dados.pcd === 'sim',
  }, dados.foto);
}

export function enviarCadastroNutricionista(dados) {
  return enviarMultipart('/cadastros/nutricionistas', {
    nomeCompleto: dados.nomeNutri,
    nomeSocial: dados.nomeSocial,
    sexo: dados.sexo,
    nascimento: dados.dataNascimento,
    senha: dados.senha,
    confirmacaoSenha: dados.confirmacao,
    termosAceitos: dados.termos === true,
    emailInstitucional: dados.emailInstitucional,
    emailPessoal: dados.emailPessoal,
    cpf: dados.CPF.replace(/\D/g, ''),
    telefone: dados.telefone,
    crn: dados.CRN,
    siape: dados.matriculaSiape,
    campusCodigo: dados.campusdeatuaçao,
    cargo: dados.cargoFunçao,
  }, dados.foto);
}
