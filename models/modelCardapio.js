export function enter(container) {
  const controller = new AbortController();
  const botao = container.querySelector('#gerirCardapio');

  botao?.addEventListener('click', () => {
    console.log('areá das refeicoes');
  }, 
  
  
  
  
function abrirModal(modal_refeicao_form) {
  const modal = document.getElementById(modal_refeicao_form);
  if (!modal) return;
  modal.hidden = false;
},

function fecharModal(modal_refeicao_form) {
  const modal = document.getElementById(modal_refeicao_form);
  if (!modal) return;
  modal.hidden = true;
},

function configurarFechamentoDoModal(modal_refeicao_form) {
  const modal = document.getElementById(modal_refeicao_form);
  if (!modal) return;

  const overlay = modal.querySelector('.modal__overlay');
  const botaoFechar = modal.querySelector('.modal__close');

  overlay.addEventListener('click', () => fecharModal(modal_refeicao_form));
  botaoFechar.addEventListener('click', () => fecharModal(modal_refeicao_form));

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !modal.hidden) {
      fecharModal(modal_refeicao_form);
    }
  });
},
  





  {
    signal: controller.signal
  });

  return () => {
    controller.abort();
  };
}







