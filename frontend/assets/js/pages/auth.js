/* ============================================
   PAGE: AUTH
   Orquestra o que é específico da tela de login /
   cadastro / recuperar senha. Reaproveita os
   components genéricos e cuida das duas coisas que
   só existem aqui: upload de foto de perfil e o
   checkbox de termos que libera o botão "Criar conta".
   ============================================ */

import { initPasswordToggle } from '../components/passwordToggle.js';
import { initToggleGroups } from '../components/toggleGroups.js';
import { initSelectPlaceholders } from '../components/formSelect.js';
import { initViewNavigation } from '../components/viewNavigation.js';
import { initvalidators } from '../utils/validators.js';

function initTermsCheckbox() {
  const checkbox = document.getElementById('aluno-terms');
  const submitBtn = document.getElementById('aluno-submit');
  if (!checkbox || !submitBtn) return;

  checkbox.addEventListener('change', () => {
    submitBtn.disabled = !checkbox.checked;
  });
}

function initAvatarUpload() {
  const btn = document.getElementById('aluno-upload-btn');
  const input = document.getElementById('aluno-avatar-input');
  const circle = document.getElementById('aluno-avatar');
  if (!btn || !input || !circle) return;

  btn.addEventListener('click', () => input.click());

  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      circle.innerHTML = `<img src="${e.target.result}" alt="Foto de perfil">`;
    };
    reader.readAsDataURL(file);
  });

  console.log('initAvatarUpload() rodou');
}

export function initAuthPage() {
  initViewNavigation();
  initPasswordToggle();
  initToggleGroups();
  initSelectPlaceholders();
  initTermsCheckbox();
  initAvatarUpload();
  initvalidators();
}


