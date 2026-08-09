

export function enter(container) {
  const controller = new AbortController();
  const botao = container.querySelector('#gerirUsuarios');


    
  
  {
    signal: controller.signal
  }

  return () => {
    controller.abort();
  };
}

    