/* ============================================
   PASSWORD TOGGLE
   Mostra/oculta o conteúdo de qualquer campo de
   senha que tenha um botão .toggle-visibility ao
   lado, apontando pro id do input via data-target.
   ============================================ */

function togglePasswordVisibility(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
}

export function initPasswordToggle() {
  document.querySelectorAll('.toggle-visibility').forEach(btn => {
    btn.addEventListener('click', () => togglePasswordVisibility(btn.dataset.target));
  });
}