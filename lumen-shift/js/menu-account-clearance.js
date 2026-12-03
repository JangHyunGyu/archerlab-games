// Keep the title-screen ARCHERLAB link just to the right of the floating account badge.
(() => {
  'use strict';

  const GAP = 8;
  const LINK_SEL = '.menu-archerlab-link';
  const BADGE_SEL = 'archerlab-account-badge';

  let resizeObserver = null;
  let observedBadge = null;
  let observedLink = null;
  let raf = 0;

  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      place();
    });
  }

  function badgeBox(badge) {
    if (!badge || !badge.isConnected) return null;
    const style = getComputedStyle(badge);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    const rect = badge.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    return rect;
  }

  function clearPlacement(link) {
    link.style.removeProperty('left');
    link.style.removeProperty('top');
    link.style.removeProperty('transform');
    link.classList.remove('is-beside-account');
  }

  function watch(badge, link) {
    if (observedBadge === badge && observedLink === link) return;
    if (!resizeObserver && typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(schedule);
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      if (badge) resizeObserver.observe(badge);
      if (link) resizeObserver.observe(link);
    }
    observedBadge = badge || null;
    observedLink = link || null;
  }

  function place() {
    const link = document.querySelector(LINK_SEL);
    if (!link) return;
    const badge = document.querySelector(BADGE_SEL);
    watch(badge, link);
    if (badge && (badge.getAttribute('data-position') || '').endsWith('right')) {
      clearPlacement(link);
      return;
    }
    const rect = badgeBox(badge);
    if (!rect) {
      clearPlacement(link);
      return;
    }
    const parent = link.offsetParent;
    if (!parent) return;
    const parentRect = parent.getBoundingClientRect();
    const linkHeight = Math.max(link.getBoundingClientRect().height, 44);
    const left = rect.right - parentRect.left + GAP;
    const top = rect.top - parentRect.top + (rect.height - linkHeight) / 2;
    link.style.left = `${left}px`;
    link.style.top = `${top}px`;
    link.style.transform = 'none';
    link.classList.add('is-beside-account');
  }

  function start() {
    place();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule).catch(() => {});
    }
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', schedule);
    }
    if (typeof MutationObserver === 'function') {
      const mo = new MutationObserver(schedule);
      mo.observe(document.body, { childList: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
