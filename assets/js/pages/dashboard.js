
// a funçao enter serve para que o js seja carregado apos o html da pagina ser carregado.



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


