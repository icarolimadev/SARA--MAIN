export function enter(container) {
  const controller = new AbortController();
  const selects = container.querySelectorAll('.filtros-cardapio select');

  selects.forEach((select) => {
    select.addEventListener('change', () => {
      select.classList.toggle('is-selected', Boolean(select.value));
    }, { signal: controller.signal });
  });

  return () => controller.abort();
}