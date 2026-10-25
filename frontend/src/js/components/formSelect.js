/* ============================================
   FORM SELECT
   Deixa o <select> visualmente "apagado" enquanto
   está no placeholder, igual ao placeholder dos
   inputs de texto.
   ============================================ */

export function initSelectPlaceholders() {
  document.querySelectorAll('.input-wrap select').forEach(select => {
    const updateState = () => {
      select.classList.toggle('placeholder-selected', select.value === '');
    };
    updateState();
    select.addEventListener('change', updateState);
  });
}