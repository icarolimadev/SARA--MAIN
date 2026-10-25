/* Entrada da página na SPA. A interface permanece declarativa;
   não adiciona reservas, edição ou persistência de dados do aluno. */
export function enter(container) {
  // Nenhum listener próprio: o shell gerencia a navegação.
  return () => {};
}
