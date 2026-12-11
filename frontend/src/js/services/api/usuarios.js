import { criarClienteApi, ErroApi } from './cliente.js';

const STATUS = new Set(['pendente', 'aprovado', 'recusado']);

function erroHumano(erro) {
  const mensagens = {
    NAO_AUTENTICADO: 'Sua sessão expirou. Entre novamente.',
    SEM_PERMISSAO: 'Esta operação está disponível somente para administradores.',
    CSRF_INVALIDO: 'A validação de segurança expirou. Atualize a página e tente novamente.',
    TRANSICAO_CADASTRO_INVALIDA: 'Este cadastro já foi revisado. Atualize a lista.',
    AUTOAPROVACAO_PROIBIDA: 'Não é permitido revisar o próprio cadastro.',
    CADASTRO_NAO_REVAVEL: 'Este cadastro não pode ser revisado.',
    VALIDATION_ERROR: 'Confira os dados enviados. A recusa exige um motivo.',
  };
  return Object.assign(new Error(mensagens[erro?.codigo] || 'Não foi possível concluir a solicitação. Tente novamente.'), {
    status: erro?.status ?? 0, codigo: erro?.codigo ?? 'NETWORK_ERROR', campos: erro?.campos,
  });
}

function normalizarResumo(item) {
  if (!item || typeof item.id !== 'string' || !STATUS.has(item.statusCadastro ?? item.status_cadastro)) {
    throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
  }
  return {
    id: item.id, perfil: item.perfil, nome: item.nomeCompleto ?? item.nome_completo ?? '',
    email: item.emailInstitucional ?? item.email_institucional ?? '',
    statusCadastro: item.statusCadastro ?? item.status_cadastro,
    situacaoConta: item.situacaoConta ?? item.situacao_conta,
    curso: item.cursoCodigo ?? item.curso_codigo ?? '',
    turma: item.turmaCodigo ?? item.turma_codigo ?? '',
    criadoEm: item.createdAt ?? item.created_at ?? null,
  };
}

function normalizarFicha(item) {
  const aluno = item?.perfilAluno ?? item?.perfil_aluno;
  const nutri = item?.perfilNutricionista ?? item?.perfil_nutricionista;
  return {
    id: item.id, statusCadastro: item.statusCadastro ?? item.status_cadastro,
    criadoEm: item.createdAt ?? item.created_at ?? null,
    cadastro: {
      nome: item.nomeCompleto ?? item.nome_completo ?? '', nomeSocial: item.nomeSocial ?? item.nome_social ?? '',
      nascimento: item.nascimento ?? '', sexo: item.sexo ?? '', cidade: aluno?.cidade ?? '',
      telefone: aluno?.telefoneResponsavel ?? aluno?.telefone_responsavel ?? nutri?.telefone ?? '',
      matricula: aluno?.matricula ?? nutri?.siape ?? '', curso: aluno?.cursoCodigo ?? aluno?.curso_codigo ?? '',
      turma: aluno?.turmaCodigo ?? aluno?.turma_codigo ?? '', email: item.emailInstitucional ?? item.email_institucional ?? '',
      restricao: (aluno?.possuiRestricao ?? aluno?.possui_restricao) ? 'sim' : 'nao',
      tipoRestricao: aluno?.tipoRestricao ?? aluno?.tipo_restricao ?? '',
      alimentos: aluno?.alimentosNaoConsumidos ?? aluno?.alimentos_nao_consumidos ?? '',
      alergias: aluno?.alergias ?? '', observacoes: aluno?.observacoesAlimentares ?? aluno?.observacoes_alimentares ?? '',
      raca: aluno?.racaCor ?? aluno?.raca_cor ?? '', pcd: (aluno?.pcd ?? false) ? 'sim' : 'nao',
      foto: item.fotoUrl ?? item.foto_url ?? null, termos: null,
      cpf: nutri?.cpf ?? '', emailPessoal: nutri?.emailPessoal ?? nutri?.email_pessoal ?? '',
      crn: nutri?.crn ?? '', cargo: nutri?.cargo ?? '', campus: nutri?.campusCodigo ?? nutri?.campus_codigo ?? '',
    },
  };
}

export function criarServicoUsuariosApi({ cliente = criarClienteApi() } = {}) {
  async function chamar(fn) { try { return await fn(); } catch (erro) { throw erroHumano(erro); } }
  return Object.freeze({
    async listar({ pagina = 1, tamanho = 20, statusCadastro, curso, turma, anoCadastro, perfil = 'aluno', signal } = {}) {
      const qs = new URLSearchParams({ page: String(pagina), pageSize: String(tamanho), perfil });
      if (STATUS.has(statusCadastro)) qs.set('statusCadastro', statusCadastro);
      if (curso) qs.set('curso', curso); if (turma) qs.set('turma', turma);
      if (/^\d{4}$/.test(anoCadastro || '')) qs.set('anoCadastro', anoCadastro);
      return chamar(async () => {
        const resultado = await cliente(`/usuarios?${qs}`, { signal, incluirMetadados: true });
        const total = resultado.meta?.total;
        if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(resultado.data)) throw new ErroApi({ codigo: 'INVALID_RESPONSE' });
        return { itens: resultado.data.map(normalizarResumo), total, pagina: resultado.meta.page, tamanho: resultado.meta.pageSize };
      });
    },
    async consultar(id, { signal } = {}) {
      if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw erroHumano({ codigo: 'INVALID_RESPONSE' });
      return chamar(async () => normalizarFicha(await cliente(`/usuarios/${encodeURIComponent(id)}`, { signal })));
    },
    async decidir(id, decisao, motivo, { signal } = {}) {
      if (typeof id !== 'string' || !/^[\w-]+$/.test(id) || !['aprovado', 'recusado'].includes(decisao)) {
        throw erroHumano({ codigo: 'VALIDATION_ERROR' });
      }
      const csrfToken = await cliente.obterTokenCsrf({ signal });
      return chamar(async () => cliente(`/usuarios/${encodeURIComponent(id)}/revisoes-cadastro`, {
        method: 'POST', body: { decisao, ...(decisao === 'recusado' ? { motivo: String(motivo ?? '').trim() } : {}) }, csrfToken, signal,
      }));
    },
  });
}
