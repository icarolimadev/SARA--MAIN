export function enter(container) {
  const controller = new AbortController();
  const botao = container.querySelector('#gerirperfil');


    
  
  {
    signal: controller.signal
  }

  return () => {
    controller.abort();
  };
}
