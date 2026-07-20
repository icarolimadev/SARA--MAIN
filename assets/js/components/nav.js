/* ============================================
   COMPONENTE: NAVEGAÇÃO
   Controla o menu mobile (hambúrguer) e a sombra do
   header ao rolar a página. Usado em toda página que
   tiver o header padrão.
   ============================================ */

export function initNav() {
  const navToggle = document.getElementById('navToggle');
  const nav = document.getElementById('nav');

  if (navToggle && nav) {
    navToggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('is-open');
      navToggle.classList.toggle('is-open', isOpen);
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    nav.querySelectorAll('.nav__link').forEach((link) => {
      link.addEventListener('click', () => {
        nav.classList.remove('is-open');
        navToggle.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }
}

export function initHeaderScrollShadow() {
  const header = document.getElementById('header');
  if (!header) return;

  const onScroll = () => {
    header.style.boxShadow = window.scrollY > 12
      ? '0 10px 30px -18px rgba(0,0,0,0.45)'
      : 'none';
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

export async function initLayout() {
  const sidebarTarget = document.getElementById('sidebar-slot');
  const topbarTarget = document.getElementById('topbar-slot');

  const injectPartial = async (target, fileName) => {
    if (!target) return;

    try {
      const url = new URL(`../layout/${fileName}`, window.location.href);
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Não foi possível carregar ${fileName}`);
      }

      target.innerHTML = await response.text();
    } catch (error) {
      console.error(error);
      target.innerHTML = '<p class="layout-error">Não foi possível carregar o layout.</p>';
    }
  };

  await injectPartial(sidebarTarget, 'sidebar.html');
  await injectPartial(topbarTarget, 'topbar.html');
}

export function closeSidebar() {
  document.querySelector('.sidebar')?.classList.remove('is-open');
}

export function toggleSidebar() {
  document.querySelector('.sidebar')?.classList.toggle('is-open');
}

export function toggleNotifs() {
  document.querySelector('.tb-notif-dot')?.classList.toggle('is-active');
}

export function doLogout() {
  window.location.href = '../../../index.html';
}