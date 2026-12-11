// Somente pessoas fictícias. Cada chamada entrega uma base independente.
import { selecionarCadastroParaRevisao } from '../utils/revisao.js';

export function criarDadosRevisaoDemo() {
  const cadastro = (dados) => selecionarCadastroParaRevisao({
    nascimento: '2006-05-12', sexo: 'nao-informar', cidade: 'Boa Viagem',
    telefone: '(85) 90000-0000', restricao: 'nao', observacoes: '',
    raca: 'Prefiro não informar', pcd: 'nao', foto: null, termos: true, ...dados,
  });
  return {
    versao: 1,
    alunos: [
      { id: 'demo-aluno-1', criadoEm: '2026-11-09T12:00:00Z', statusCadastro: 'pendente', cadastro: cadastro({
        nome: 'Marina Exemplo', nomeSocial: 'Mari', matricula: '20241281000001',
        curso: 'Redes de computadores', turma: '2026', email: 'marina.exemplo01@aluno.ifce.edu.br',
      }) },
      { id: 'demo-aluno-2', criadoEm: '2026-11-09T13:00:00Z', statusCadastro: 'pendente', cadastro: cadastro({
        nome: 'Lucas Demonstração', nomeSocial: 'Lucas', matricula: '20251281000002',
        curso: 'Agropecuaria', turma: '2025', email: 'lucas.demonstracao02@aluno.ifce.edu.br',
        restricao: 'sim', tipoRestricao: 'Intolerância à lactose', alimentos: 'Leite e derivados', alergias: 'Nenhuma',
      }) },
      { id: 'demo-aluno-3', criadoEm: null, statusCadastro: 'aprovado', cadastro: cadastro({
        nome: 'Bia Exemplo', nomeSocial: 'Bia', matricula: '20241281000003',
        curso: 'Redes de computadores', turma: '2024', email: 'bia.exemplo03@aluno.ifce.edu.br', telefone: null,
      }) },
    ],
    tickets: [
      { id: 'demo-ticket-1', alunoId: 'demo-aluno-1', codigo: 'RDC-24-106-0001', refeicaoId: 'demo-almoco-1', data: '2026-11-10', tipo: 'almoco', status: 'reservado', statusRevisao: 'pendente' },
      { id: 'demo-ticket-2', alunoId: 'demo-aluno-2', codigo: 'AGR-25-106-0002', refeicaoId: 'demo-almoco-1', data: '2026-11-10', tipo: 'almoco', status: 'reservado', statusRevisao: 'pendente' },
      { id: 'demo-ticket-3', alunoId: 'demo-aluno-3', codigo: 'RDC-24-106-0003', refeicaoId: 'demo-jantar-1', data: '2026-11-10', tipo: 'jantar', status: 'utilizado', statusRevisao: 'aprovado' },
    ],
  };
}
