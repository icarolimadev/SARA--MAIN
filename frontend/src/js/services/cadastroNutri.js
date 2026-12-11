import { ETAPAS_NUTRI, validarNutri } from '../utils/validators.js';
import { enviarCadastroNutricionista } from './cadastroApi.js';
import { ErroApi } from './api/cliente.js';

// O adaptador pode ser injetado nos testes; o padrão envia multipart à API real.
// Recebido significa solicitação recebida, nunca autorização do papel profissional.
export async function cadastrarNutricionista(dados, { enviar } = {}) {
  const validacao = validarNutri(dados);
  if (!validacao.valido) return { status: 'invalido', erros: validacao.erros };
  const enviarCadastro = typeof enviar === 'function' ? enviar : enviarCadastroNutricionista;

  // Inclui confirmação para a validação da API; não grava nem registra credenciais.
  const payload = Object.fromEntries(Object.values(ETAPAS_NUTRI).flat()
    .map(campo => [campo, typeof dados[campo] === 'string' && !['senha', 'confirmacao'].includes(campo) ? dados[campo].trim() : dados[campo]]));
  payload.CPF = payload.CPF.replace(/[.-]/g, '');
  payload.telefone = payload.telefone.replace(/[^0-9]/g, '');
  payload.emailPessoal = payload.emailPessoal.toLowerCase();
  payload.emailInstitucional = payload.emailInstitucional.toLowerCase();
  try {
    const resposta = await enviarCadastro(payload);
    if (resposta?.status === 'recebido') return { status: 'recebido' };
    if (resposta?.status === 'invalido' && resposta.erros) {
      const erros = Object.fromEntries(Object.values(ETAPAS_NUTRI).flat()
        .filter(campo => typeof resposta.erros[campo] === 'string' && resposta.erros[campo].trim())
        .map(campo => [campo, resposta.erros[campo]]));
      if (Object.keys(erros).length) return { status: 'invalido', erros };
    }
    return { status: 'falha' };
  } catch (erro) {
    if (erro instanceof ErroApi && erro.status === 422 && erro.campos) {
      const mapa = {
        nomeCompleto: 'nomeNutri', nome_completo: 'nomeNutri', nomeSocial: 'nomeSocial', nome_social: 'nomeSocial',
        emailInstitucional: 'emailInstitucional', email_institucional: 'emailInstitucional',
        emailPessoal: 'emailPessoal', email_pessoal: 'emailPessoal', sexo: 'sexo', nascimento: 'dataNascimento',
        dataNascimento: 'dataNascimento', cpf: 'CPF', telefone: 'telefone', crn: 'CRN', campusCodigo: 'campusdeatuaçao',
        campus_codigo: 'campusdeatuaçao', siape: 'matriculaSiape', cargo: 'cargoFunçao', confirmacaoSenha: 'confirmacao',
        confirmacao_senha: 'confirmacao', termosAceitos: 'termos', termos_aceitos: 'termos', foto: 'foto', senha: 'senha',
      };
      const erros = {};
      for (const [campo, mensagem] of Object.entries(erro.campos)) {
        const nome = mapa[campo.split('.').at(-1)];
        if (nome && typeof mensagem === 'string') erros[nome] = mensagem;
      }
      if (Object.keys(erros).length) return { status: 'invalido', erros };
    }
    if (erro instanceof ErroApi && [413, 415].includes(erro.status)) {
      return { status: 'invalido', erros: { foto: erro.status === 413 ? 'A foto excede o tamanho aceito pelo servidor.' : 'O formato da foto não é aceito pelo servidor.' } };
    }
    // Não exibir mensagens técnicas de transporte que possam conter dados sensíveis.
    return { status: 'falha' };
  }
}
