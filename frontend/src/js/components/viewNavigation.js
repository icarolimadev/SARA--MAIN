/* ============================================
   VIEW NAVIGATION
   Controla a troca de "telas" (.view) dentro de um
   wizard, via botões com data-goto="nome-da-view".
   Reaproveitável em qualquer fluxo de múltiplas
   etapas do sistema (não só login/cadastro).
   ============================================ */

export function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('view-' + name);
  if (target) {
    target.classList.add('active');
    const card = target.closest('.card');
    if (card) card.scrollTop = 0;
  }
}

export function initViewNavigation() {
  document.querySelectorAll('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => showView(btn.dataset.goto));
  });
}