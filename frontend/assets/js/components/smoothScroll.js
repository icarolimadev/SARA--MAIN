/* ============================================
   COMPONENTE: ROLAGEM SUAVE
   Faz qualquer link do tipo <a href="#id"> rolar
   suavemente até o elemento, em vez de "pular".
   ============================================ */

export function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (id.length > 1) {
        const target = document.querySelector(id);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  });
}