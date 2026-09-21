// Um único diálogo ativo, com limpeza explícita para a navegação SPA.

// essa funçao fuciona como um gerenciador de modais, fazendo o trabalho o trabalho de abrir, fechar e o modal. (é um componente reutilizavel, assim nao é preciso escrever uma funçao pra cada pagina)

export function criarModalManager(host, podeFechar = () => true) {
  // essas variaveis servem para ajudar a funçao a lembrar dos dados mesmo quando a execuçao da funçao ja terminou.

  const controller = new AbortController(); //serve para encerrar todos os listeners de uma so vez.
  let ativo = null;
  let origem = null;
  let timer;
  let frame;
  let fechando = false;
  let overflow;
  let fundos = [];
  //essa variavel é responsavel por indentificar todos os campus que possam ser acionados quando ouver o click na tecla tab ou quando for inserido um novo valor nesses campus.
  const focaveis = () => [...ativo.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
    .filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);

    //essa é a funçao de limpaza, ela é acionada quando a funçao de fechar o modal autoriza. Ela serve para limpar, esconder, zerar o estado e etc...
  function restaurar(foco) {
    clearTimeout(timer); cancelAnimationFrame(frame);
    if (ativo) { ativo.hidden = true; ativo.classList.remove('is-open'); }
    ativo = null; fechando = false;
    if (overflow !== undefined) document.body.style.overflow = overflow;
    overflow = undefined;
    fundos.forEach(([el, inert]) => { el.inert = inert; });
    fundos = [];
    if (foco && origem?.isConnected) origem.focus();
    origem = null;
  }
  //essa é a funçao final para fechar, se o modal estiver aberto a funçao autoriza e o modal sera limpo pela funçao restaurar 
  function fechar() {
    if (!ativo || fechando || !podeFechar(ativo)) return;
    fechando = true;
    cancelAnimationFrame(frame);
    ativo.classList.remove('is-open');
    timer = setTimeout(() => restaurar(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
  }

// aqui fica a galera que delega os enventos da funçao.
//aqui temos um listeners dentro do host para identificar qualquer click nos buttons que tiverem data-modal-close, assim nao precisa colocar um listenrs em todos eles.
  host.addEventListener('click', event => {
    if (event.target.closest('[data-modal-close]')) fechar();
  }, { signal: controller.signal });

// essa parte só fuciona quando o modal esta aberto, no primeiro listeners ele lida com o teclado, esc, tab e etc. O segundo listeners lida com o fucionamento em si, garantindo que o primeiro listeners só fucione com o modal aberto
  document.addEventListener('keydown', event => {
    if (!ativo) return;
    if (event.key === 'Escape') { event.preventDefault(); fechar(); }
    if (event.key === 'Tab') {
      const elementos = focaveis();
      const primeiro = elementos[0]; const ultimo = elementos.at(-1);
      if (!primeiro) { event.preventDefault(); return; }
      if (!ativo.contains(document.activeElement) || (event.shiftKey && document.activeElement === primeiro)) {
        event.preventDefault(); (event.shiftKey ? ultimo : primeiro).focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault(); primeiro.focus();
      }
    }
  }, { signal: controller.signal });


  // recebe qual elemento de modal abri e opcionalmete dispara, se nao houver nenhum modal aberto seŕa o primeiro disparo.
  return {
    abrir(modal, trigger) {
      clearTimeout(timer); cancelAnimationFrame(frame); fechando = false;
      if (!ativo) {
        origem = trigger ?? document.activeElement;
        overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        fundos = [...document.body.children].filter(el => el !== host && !['SCRIPT', 'STYLE'].includes(el.tagName)).map(el => [el, el.inert]);
        fundos.forEach(([el]) => { el.inert = true; });
      } else { ativo.hidden = true; ativo.classList.remove('is-open'); }
      ativo = modal; ativo.hidden = false;
      const dialog = ativo.querySelector('[role="dialog"]');
      dialog.tabIndex = -1;
      dialog.scrollTop = 0;
      // Materializa o estado inicial antes de aplicar a transição.
      void ativo.offsetWidth;
      frame = requestAnimationFrame(() => {
        ativo.classList.add('is-open');
        (ativo.querySelector('[aria-invalid="true"], select, input') ?? dialog).focus();
      });
    },
    fechar,
    setOrigem(elemento) { origem = elemento; },
    destroy() { controller.abort(); restaurar(false); host.remove(); }
  };
}
