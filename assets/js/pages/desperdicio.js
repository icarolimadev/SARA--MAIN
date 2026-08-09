
export function enter(container) {
  const controller = new AbortController();
  const botao = container.querySelector('#gerirDesperdicio');


    
  
  {
    signal: controller.signal
  }

  return () => {
    controller.abort();
  };
}
