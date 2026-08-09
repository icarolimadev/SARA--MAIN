
export function enter(container) {
  const controller = new AbortController();
  const botao = container.querySelector('#gerirCardapio');

const btnRefeicao = document.getElementById ('btn-novarefeicao')
const modalNovarefeicao = document.getElementById ('modal-nova-refeicao')


  botao?.addEventListener('click', () => {
    console.log('areá das refeicoes');
  }, 
  
  
  btnRefeicao.addEventListener ('click', (evento)=> {
    evento.modalNovarefeicao.hidden = false
    
  }),
  
  {
    signal: controller.signal
  });

  return () => {
    controller.abort();
  };
}

    