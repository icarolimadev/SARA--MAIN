/* ============================================
   SIDEBAR.JS
   Marca automaticamente, como "ativo", o item do menu
   que corresponde à página em que o usuário está.
   Assim não precisamos escrever "is-active" na mão
   em cada página nova que criarmos depois.
   ============================================ */
export function initnavsidebar(){
  const links = document.querySelectorAll('.sidebar__link');
  const paginaAtual = window.location.pathname.split('/').pop();

  links.forEach(link => {
    const linkPagina = link.getAttribute('href').split('/').pop();

    if (linkPagina === paginaAtual) {
      link.classList.add('is-active');
    } else {
      link.classList.remove('is-active');
    }
  
  })};
