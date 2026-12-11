import { validarNutri } from './validators.js';

export const CAMPOS_EDITAVEIS = Object.freeze(['nomeNutri', 'telefone', 'emailPessoal', 'nomeSocial', 'nomeUsuario', 'senha']);
export const CAMPOS_FIXOS = Object.freeze(['CPF', 'dataNascimento', 'CRN', 'campusdeatuaçao', 'cargoFunçao', 'matriculaSiape', 'emailInstitucional']);
export const DURACAO_EDICAO = 15 * 60 * 1000;

// Reaproveita as regras atuais do cadastro apenas para os campos editáveis.
// Não revalida identidade profissional nem exige novo e-mail institucional ao trocar o nome.
export function validarEdicaoPerfil(dados) {
  const errosCadastro = validarNutri(dados).erros;
  const erros = {};
  for (const campo of CAMPOS_EDITAVEIS) {
    if (campo === 'senha' && !dados.senha) continue;
    if (errosCadastro[campo]) erros[campo] = errosCadastro[campo];
  }
  if (typeof dados.nomeUsuario !== 'string' || !dados.nomeUsuario.trim()) erros.nomeUsuario = 'Informe o nome de usuário.';
  if (dados.senha && dados.senha !== dados.confirmacao) erros.confirmacao = 'As senhas devem ser iguais.';
  if (!dados.senha && dados.confirmacao) erros.confirmacao = 'Informe a nova senha ou limpe a confirmação.';
  return { valido: Object.keys(erros).length === 0, erros };
}

export function montarAlteracoes(dados, original) {
  const payload = {};
  for (const campo of CAMPOS_EDITAVEIS) {
    const valor = campo === 'senha' ? dados[campo] : dados[campo]?.trim();
    if (campo === 'senha') { if (valor) payload.senha = valor; }
    else if (valor !== original[campo]) payload[campo] = valor;
  }
  return payload;
}

// O relógio só apresenta o prazo informado pelo servidor. O servidor valida cada gravação.
// Combina relógio monotônico e civil: atrasar o relógio do dispositivo não prolonga o prazo.
export function criarPrazoEdicao(autorizacao, servidorAgora, { agora = Date.now, monotono = () => performance.now(), atraso = 0 } = {}) {
  const restanteInicial = autorizacao?.ativa === true ? Date.parse(autorizacao.expiraEm) - Date.parse(servidorAgora) : 0;
  if (!Number.isFinite(restanteInicial) || restanteInicial > DURACAO_EDICAO) throw new Error('Prazo de edição inválido.');
  const inicio = agora(), inicioMono = monotono();
  return () => Math.max(0, restanteInicial - atraso - Math.max(0, agora() - inicio, monotono() - inicioMono));
}

export function formatarPrazo(ms) {
  const segundos = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
}
