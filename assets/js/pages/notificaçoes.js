export function enter(container) {
  const controller = new AbortController();
  const botao = container.querySelector('#gerirNotificaçoes');


    
  
  {
    signal: controller.signal
  }

  return () => {
    controller.abort();
  };
}
