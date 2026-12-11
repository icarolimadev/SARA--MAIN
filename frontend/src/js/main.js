/* ============================================
   MAIN.JS
   Este é o ÚNICO arquivo JS que o HTML vai carregar
   (via <script type="module">). Ele não faz nada
   sozinho — só importa cada pedaço de comportamento
   e chama a função de início de cada um.
   É assim que um <script> só consegue rodar o
   projeto inteiro.
   ============================================ */

import { initNav, initHeaderScrollShadow } from './components/nav.js';
import { initScrollReveal } from './components/scrollReveal.js';
import { initBackToTop } from './components/backToTop.js';
import { initSmoothScroll } from './components/smoothScroll.js';
import { setFooterYear } from './utils/footerYear.js';
import { initLandingPage } from './pages/landing.js';
import { initSelectPlaceholders} from './components/formSelect.js';
import { initViewNavigation } from './components/viewNavigation.js';
import { initPasswordToggle } from './components/passwordToggle.js';
import { initToggleGroups } from './components/toggleGroups.js';
import { initThemeToggle } from './components/ThemeToggle.js';
import { initAuthPage } from './pages/auth.js';
import { initlayout } from './components/layoutLoader.js';
import { initSpaNavigation } from './components/spaNavigation.js';
import { initAcessoLocal } from './services/acessoLocal.js';





document.addEventListener('DOMContentLoaded', async () => {
  // Sessão remota validada pelo backend; demonstração local permanece isolada.
  if (!(await initAcessoLocal())) return;
  if (document.body.classList.contains('aluno-page')) {
    initSpaNavigation();
    return;
  }
  // Comportamentos globais (rodam em qualquer página)
  initNav();
  initHeaderScrollShadow();
  initScrollReveal();
  initBackToTop();
  initSmoothScroll();
  setFooterYear();
  initSelectPlaceholders();
  initViewNavigation();
  initPasswordToggle();
  initToggleGroups();
  // Falha no armazenamento do tema não deve impedir o login local.
  try { initThemeToggle(); } catch (erro) { console.warn('Tema local indisponível:', erro); }
  if (document.getElementById('sidebar-placeholder')) initlayout();
  initSpaNavigation();





  // Comportamentos específicos desta página.
  // data-page vem do <html data-page="landing"> —
  // é assim que o main.js sabe em qual tela está.
  const page = document.documentElement.dataset.page;
  if (page === 'landing') {
    initLandingPage();
  } else if (page === 'auth') {
    initAuthPage();
  }
});
