/* ============================================
   PÁGINA: LANDING
   Comportamentos que só existem na landing page:
   botão "rolar" do hero, contadores da seção
   "SARA em números" e faixa contínua da equipe.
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
  if (!btnPage || !video) return;

  btnPage.addEventListener('click', () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    video.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'center' });
    video.focus({ preventScroll: true });
  });
}

/**
 * Faixa da equipe: movimento linear, sem páginas, intervalos ou retorno visual.
 * Uma segunda sequência mantém o primeiro card logo depois do último.
 */
function initTeamCarousel() {
  const track = document.querySelector('[data-dev-carousel]');
  if (!track || track.classList.contains('is-carousel')) return;
  const originals = Array.from(track.querySelectorAll('.dev-card'));
  if (!originals.length) return;

  // Velocidade em pixels por segundo: independente da taxa de atualização da tela.
  const SPEED = 70;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const touches = new Set();
  let animationId = null;
  let previousTime = null;
  let position = 0;
  let lastWritten = 0;
  let cycleWidth = 0;
  let hovered = false;
  let manualScroll = false;
  let scrollTimer;
  let inView = !('IntersectionObserver' in window);

  /** Copia a sequência sem IDs duplicados e sem repetir a ordem de Tab. */
  function createCopy(card, index) {
    const copy = card.cloneNode(true);
    const ids = new Map();
    copy.dataset.carouselCopy = '';
    [copy, ...copy.querySelectorAll('[id]')].filter(element => element.id).forEach(element => {
      const nextId = `${element.id}-loop-${index}`;
      ids.set(element.id, nextId);
      element.id = nextId;
    });
    // Mantém os nomes acessíveis dos cards e as referências internas corretas.
    [copy, ...copy.querySelectorAll('[aria-labelledby], [aria-describedby]')].forEach(element => {
      ['aria-labelledby', 'aria-describedby'].forEach(attribute => {
        if (!element.hasAttribute(attribute)) return;
        element.setAttribute(attribute, element.getAttribute(attribute).split(/\s+/)
          .map(id => ids.get(id) || id).join(' '));
      });
    });
    // Os links das cópias continuam clicáveis e podem receber foco por toque/mouse.
    copy.tabIndex = -1;
    copy.querySelectorAll('a, button, [tabindex]').forEach(element => { element.tabIndex = -1; });
    // A próxima sequência precisa estar carregada antes de entrar na área visível.
    copy.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
    return copy;
  }

  const copies = originals.map(createCopy);
  track.append(...copies);
  track.classList.add('is-carousel');
  track.setAttribute('role', 'region');
  track.setAttribute('aria-roledescription', 'carrossel');
  track.setAttribute('aria-live', 'off');
  originals.forEach(card => { card.tabIndex = 0; });

  /** Cancela apenas a animação; a posição permanece intacta durante a pausa. */
  function stop() {
    if (animationId !== null) cancelAnimationFrame(animationId);
    animationId = null;
    previousTime = null;
  }

  /** Compartilha as mesmas condições entre início, retomada e cada quadro. */
  function canMove() {
    return cycleWidth > track.clientWidth && inView && !document.hidden
      && !reducedMotion.matches && !hovered && !touches.size && !manualScroll
      && !track.contains(document.activeElement);
  }

  /**
   * Rebaseia somente a coordenada interna quando as duas sequências coincidem.
   * O último e o primeiro card continuam lado a lado, sem deslocamento visual.
   */
  function writePosition(value) {
    position = cycleWidth ? ((value % cycleWidth) + cycleWidth) % cycleWidth : 0;
    track.scrollLeft = position;
    lastWritten = track.scrollLeft;
  }

  /** Avança por tempo decorrido e conserva as frações de pixel entre quadros. */
  function animate(time) {
    animationId = null;
    if (!canMove()) { stop(); return; }
    if (previousTime !== null) {
      // Evita um avanço brusco após uma suspensão longa do navegador.
      const elapsed = Math.min(time - previousTime, 64) / 1000;
      writePosition(position + SPEED * elapsed);
    }
    previousTime = time;
    animationId = requestAnimationFrame(animate);
  }

  /** Retoma sem temporizador e remove o fade durante a interação para facilitar a leitura. */
  function updatePlayback() {
    track.classList.toggle('is-interacting', hovered || touches.size > 0 || manualScroll);
    if (!canMove()) { stop(); return; }
    if (animationId === null) animationId = requestAnimationFrame(animate);
  }

  /** Recalcula o ciclo com as larguras reais, mantendo a mesma posição relativa. */
  function measure() {
    const progress = cycleWidth ? position / cycleWidth : 0;
    const first = originals[0].getBoundingClientRect();
    const last = originals[originals.length - 1].getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    // Rects preservam subpixels: a junção não acumula erro de arredondamento a cada volta.
    cycleWidth = last.left - first.left + last.width + gap;
    if (track.contains(document.activeElement)) {
      // Mantém o card focado visível também ao mudar de computador para celular.
      document.activeElement.closest('.dev-card')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      position = track.scrollLeft;
      lastWritten = position;
    } else {
      writePosition(progress * cycleWidth);
    }
    updatePlayback();
  }

  /** Em movimento reduzido, mantém os originais disponíveis por rolagem manual. */
  function applyMotionPreference() {
    stop();
    writePosition(position);
    copies.forEach(copy => { copy.hidden = reducedMotion.matches; });
    track.classList.toggle('is-reduced-motion', reducedMotion.matches);
    measure();
  }

  // Originais e cópias recebem os mesmos eventos, inclusive na junção do ciclo.
  [...originals, ...copies].forEach(card => {
    card.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      hovered = true;
      updatePlayback();
    });
    card.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'mouse') return;
      hovered = false;
      updatePlayback();
    });
    card.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse') return;
      touches.add(event.pointerId);
      updatePlayback();
    });
  });

  /** Libera a pausa mesmo quando o dedo sai do card antes de ser levantado. */
  function releaseTouch(event) {
    touches.delete(event.pointerId);
    updatePlayback();
  }
  window.addEventListener('pointerup', releaseTouch);
  window.addEventListener('pointercancel', releaseTouch);

  // O foco pausa e revela o card acessado pelo teclado, inclusive fora da janela atual.
  track.addEventListener('focusin', event => {
    stop();
    event.target.closest('.dev-card')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    position = track.scrollLeft;
    lastWritten = position;
    updatePlayback();
  });
  track.addEventListener('focusout', () => queueMicrotask(updatePlayback));

  /** Aguarda a inércia de uma rolagem manual antes de devolver o controle à animação. */
  function finishManualScroll() {
    clearTimeout(scrollTimer);
    manualScroll = false;
    position = track.scrollLeft;
    lastWritten = position;
    updatePlayback();
  }
  track.addEventListener('scroll', () => {
    // Escritas da própria animação não reiniciam sua contagem nem perdem subpixels.
    if (Math.abs(track.scrollLeft - lastWritten) < 1) return;
    position = track.scrollLeft;
    lastWritten = position;
    manualScroll = true;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(finishManualScroll, 160);
    updatePlayback();
  }, { passive: true });

  // Economiza processamento fora da seção e evita recuperar tempo acumulado em outra aba.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      touches.clear();
      hovered = false;
    }
    updatePlayback();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      updatePlayback();
    }).observe(track);
  }
  // Redimensionamentos preservam as medidas em CSS escolhidas para cada tela.
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(track);
  else window.addEventListener('resize', measure);
  reducedMotion.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
}

/* Esta é a única função exportada: junta tudo que a
   landing precisa iniciar. O main.js só chama ela. */
export function initLandingPage() {
  initHeroScrollHint();
  initStatCounters();
  initVideoLanding();
  initTeamCarousel();
}
