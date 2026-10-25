import { ETAPAS_NUTRI, validarNutri } from '../utils/validators.js';

// Fronteira com a futura API: o adaptador enviar(payload) deverá retornar
// { status: 'recebido' } ou { status: 'invalido', erros: { campo: mensagem } }.
// Recebido significa solicitação recebida, nunca autorização do papel profissional.
// O adaptador será responsável por HTTP/FormData; a foto permanece um File.
export async function cadastrarNutricionista(dados, { enviar } = {}) {
  const validacao = validarNutri(dados);
  if (!validacao.valido) return { status: 'invalido', erros: validacao.erros };
  if (typeof enviar !== 'function') return { status: 'indisponivel' };

  // Lista explícita evita enviar confirmação ou propriedades extras do cliente.
  // Não grava dados pessoais nem senha em armazenamento ou logs.
  const payload = Object.fromEntries(Object.values(ETAPAS_NUTRI).flat()
    .filter(campo => campo !== 'confirmacao')
    .map(campo => [campo, typeof dados[campo] === 'string' && campo !== 'senha' ? dados[campo].trim() : dados[campo]]));
  payload.CPF = payload.CPF.replace(/[.-]/g, '');
  payload.telefone = payload.telefone.replace(/[^0-9]/g, '');
  payload.emailPessoal = payload.emailPessoal.toLowerCase();
  payload.emailInstitucional = payload.emailInstitucional.toLowerCase();
  try {
    const resposta = await enviar(payload);
    if (resposta?.status === 'recebido') return { status: 'recebido' };
    if (resposta?.status === 'invalido' && resposta.erros) {
      const erros = Object.fromEntries(Object.values(ETAPAS_NUTRI).flat()
        .filter(campo => typeof resposta.erros[campo] === 'string' && resposta.erros[campo].trim())
        .map(campo => [campo, resposta.erros[campo]]));
      if (Object.keys(erros).length) return { status: 'invalido', erros };
    }
    return { status: 'falha' };
  } catch {
    // Não exibir mensagens técnicas de transporte que possam conter dados sensíveis.
    return { status: 'falha' };
  }
}
