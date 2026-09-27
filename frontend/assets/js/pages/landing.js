import { criarModalManager } from '../components/modal.js';

/* ============================================
   PÁGINA: LANDING
   Comportamentos que só existem na landing page:
   botão "rolar" do hero e contadores animados da
   seção "SARA em números".
   ============================================ */

function animateCount(el) {
  const target = parseInt(el.getAttribute('data-count'), 10) || 0;
  const suffix = el.getAttribute('data-suffix') || '';
  const duration = 1400;
  const startTime = performance.now();

  const step = (now) => {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
    const current = Math.floor(eased * target);
    el.textContent = current.toLocaleString('pt-BR') + suffix;

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = target.toLocaleString('pt-BR') + suffix;
    }
  };

  requestAnimationFrame(step);
}

function initHeroScrollHint() {
  const scrollHint = document.getElementById('scrollHint');
  if (!scrollHint) return;

  scrollHint.addEventListener('click', () => {
    const target = document.querySelector('.quote-banner');
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  });
}

function initStatCounters() {
  const statEls = document.querySelectorAll('.stat__value[data-count]');
  if (!statEls.length) return;

  if (!('IntersectionObserver' in window)) {
    statEls.forEach((el) => {
      const target = parseInt(el.getAttribute('data-count'), 10) || 0;
      const suffix = el.getAttribute('data-suffix') || '';
      el.textContent = target.toLocaleString('pt-BR') + suffix;
    });
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCount(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  statEls.forEach((el) => observer.observe(el));
}

function initVideoLanding() {
  const btnPage = document.getElementById('videoSobre');
  const video = document.getElementById('videoPage');
  const host = document.getElementById('videoModalHost');
  const modal = document.getElementById('videoModal');
  if (!btnPage || !video || !host || !modal) return;

  const manager = criarModalManager(host, () => {
    video.pause();
    return true;
  });

  btnPage.addEventListener('click', () => {
    manager.abrir(modal, btnPage);
  });
}

/* Esta é a única função exportada: junta tudo que a
   landing precisa iniciar. O main.js só chama ela. */
export function initLandingPage() {
  initHeroScrollHint();
  initStatCounters();
  initVideoLanding();
}