/* ============================================
   COMPONENTE: BOTÃO VOLTAR AO TOPO
   ============================================ */

export function initBackToTop() {
  const backToTop = document.getElementById('backToTop');
  if (!backToTop) return;

  const toggleVisibility = () => {
    backToTop.classList.toggle('is-visible', window.scrollY > 600);
  };

  window.addEventListener('scroll', toggleVisibility, { passive: true });
  toggleVisibility();

  backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}