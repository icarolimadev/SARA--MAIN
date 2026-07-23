export function enter(container) {
  const controller = new AbortController();
  const dataAtual = container.querySelector('#dashboard-data-atual');

  if (dataAtual) {
    dataAtual.textContent = new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'full'
    }).format(new Date());
  }

  return () => controller.abort();
}