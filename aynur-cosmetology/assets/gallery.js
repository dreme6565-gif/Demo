(() => {
  'use strict';
  const buildMotion = (box, viewport, isCompact) => {
    const center = box.top + box.height * .5;
    const envelope = (viewport + box.height) * .5;
    const progress = Math.max(-1, Math.min(1, (viewport * .5 - center) / envelope));
    const eased = progress * (.72 + .28 * Math.abs(progress));
    return {
      drift: eased * (isCompact ? 13 : 34),
      fold: eased * (isCompact ? 6 : 14)
    };
  };
  if (typeof module !== 'undefined') { module.exports = { buildMotion }; return; }
  const route = document.querySelector('.gallery-promenade');
  if (!route) return;
  const scenes = [...document.querySelectorAll('[data-gallery-scene]')];
  const index = route.querySelector('.gallery-index');
  const links = [...index.querySelectorAll('a[href^="#"]')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width: 700px)');
  const near = new Set(scenes);
  let frame = 0, current;

  function redraw() {
    frame = 0;
    if (document.hidden) return;
    const viewport = window.innerHeight;
    const bar = index.getBoundingClientRect();
    const marker = bar.bottom + Math.min(Math.max(viewport * .26,80),230);
    const routeBox = route.getBoundingClientRect();
    let active = -1;
    const cut = Math.min(marker, viewport * .94);
    const rects = sections.map(el => el?.getBoundingClientRect());
    for (let i=0; i<rects.length; i++) {
      if (rects[i]?.top <= cut) active = i;
    }
    const routeProgress = Math.max(0, Math.min(1, (cut - routeBox.top) / Math.max(1,routeBox.height)));
    const paint = [];
    if (!reduced.matches) {
      for (const scene of near) {
        const pos = sections.indexOf(scene);
        const box = pos >= 0 ? rects[pos] : scene.getBoundingClientRect();
        if (!box || box.bottom < -60 || box.top > viewport + 60) continue;
        paint.push([scene,buildMotion(box,viewport,compact.matches)]);
      }
    }
    // Read all geometry before writing styles; no scroll interception or sticky full-screen hold.
    if (active !== current) {
      links.forEach((link,i) => {
        if (i === active) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      });
      current = active;
    }
    if (!reduced.matches) {
      index.style.setProperty('--route-progress',routeProgress.toFixed(4));
      for (const [scene,motion] of paint) {
        scene.style.setProperty('--drift',motion.drift.toFixed(2)+'px');
        scene.style.setProperty('--fold-shift',motion.fold.toFixed(2)+'px');
      }
    }
  }
  function queue() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(redraw);
  }
  const closeFrame = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  };
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting) near.add(target);
      else near.delete(target);
      target.classList.toggle('is-near',isIntersecting);
    }
    queue();
  },{rootMargin:'64px 0px'}) : null;
  scenes.forEach(scene => observer?.observe(scene));
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue,{passive:true});
  window.addEventListener('pageshow',queue);
  window.addEventListener('pagehide',closeFrame);
  document.addEventListener('visibilitychange',() => document.hidden ? closeFrame() : queue());
  reduced.addEventListener?.('change',queue);
  compact.addEventListener?.('change',queue);
  queue();
})();
