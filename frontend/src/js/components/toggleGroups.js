/* ============================================
   TOGGLE GROUPS
   Controla grupos de botões "chip" onde só uma opção
   fica ativa por vez (Sexo, Sim/Não, Status da conta).
   Também abre/fecha o bloco de Restrições Alimentares
   quando o usuário escolhe "Sim".
   ============================================ */

export function initToggleGroups() {
  document.querySelectorAll('.toggle-group').forEach(group => {
    const buttons = group.querySelectorAll('.toggle-btn');

    const defaultValue = group.dataset.default;
    if (defaultValue) {
      buttons.forEach(b => {
        if (b.dataset.value === defaultValue) b.classList.add('active');
      });
    }

    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        if (group.dataset.group === 'restricao') {
          const extra = document.getElementById('restricao-extra');
          if (extra) {
            extra.style.display = (btn.dataset.value === 'sim') ? 'block' : 'none';
          }
        }
      });
    });
  });

  const restricaoExtra = document.getElementById('restricao-extra');
  if (restricaoExtra) restricaoExtra.style.display = 'none';
}