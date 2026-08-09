export function enter(container) {
  const controller = new AbortController();
  const botao = container.querySelector('#gerirTickets');

  botao?.addEventListener('click', () => {
    console.log('verificando tickets');
  }, {
    signal: controller.signal
  });

  return () => {
    controller.abort();
  };
}

