/* Contratos candidatos documentados em docs/SARA-DOCUMENTAÇÃO.MD, seção 06.
 * Nenhuma rota abaixo é confirmada por uma API executável neste repositório.
 * Estes metadados não são usados pelo cliente nem ativam chamadas de rede.
 */
export const CONTRATOS_API_CANDIDATOS = Object.freeze({
  login: { metodo: 'POST', caminho: '/auth/login', estado: 'proposta-pendente' },
  cadastroAluno: { metodo: 'POST', caminho: '/cadastros/alunos', estado: 'proposta-pendente' },
  cadastroNutricionista: { metodo: 'POST', caminho: '/cadastros/nutricionistas', estado: 'proposta-pendente' },
  perfil: { consultar: ['GET', '/usuarios/me'], editar: ['PATCH', '/usuarios/me'], estado: 'proposta-pendente' },
  refeicoes: { listar: ['GET', '/refeicoes'], criar: ['POST', '/refeicoes'], editar: ['PUT', '/refeicoes/:id'], estado: 'proposta-pendente' },
  usuarios: { listar: ['GET', '/usuarios'], consultar: ['GET', '/usuarios/:id'], revisar: ['POST', '/usuarios/:id/revisoes-cadastro'], estado: 'implementado-no-backend' },
  tickets: { listar: ['GET', '/tickets'], consultar: ['GET', '/tickets/:id'], reservar: ['POST', '/tickets'], revisar: 'a-definir', estado: 'proposta-pendente' },
});

/** Interfaces sem implementação HTTP; adaptadores reais dependem de contrato aprovado. */
export const PONTOS_ADAPTADOR = Object.freeze({
  login: ['entrar', 'sair', 'consultarSessao'],
  cadastro: ['enviarAluno', 'enviarNutricionista'],
  perfil: ['consultar', 'salvar'],
  refeicoes: ['listar', 'consultar', 'criar', 'editar'],
  usuarios: ['listar', 'consultar', 'revisarCadastro'],
  tickets: ['listar', 'consultar', 'reservar', 'revisar'],
});
