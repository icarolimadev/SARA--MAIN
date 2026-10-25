/* ============================================
   UTILITÁRIO: ANO DO RODAPÉ
   Atualiza o ano do copyright automaticamente,
   assim ninguém esquece de trocar "2026" na mão.
   ============================================ */

export function setFooterYear() {
  const yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
}