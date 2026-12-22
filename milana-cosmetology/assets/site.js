(function () {
  'use strict';
  const catalog = window.MilanaCatalog;
  const options = document.getElementById('service-options');
  const fieldset = document.getElementById('service-list');
  const picked = document.getElementById('picked-services');
  const summary = document.getElementById('quote-summary');
  const total = document.getElementById('quote-total');
  const link = document.getElementById('quote-link');
  const clear = document.getElementById('clear-services');
  const selection = document.getElementById('selection');
  const dock = document.getElementById('selection-dock');
  const dockCount = document.getElementById('dock-count');
  const hero = document.querySelector('.hero');
  if (!catalog || !options || !fieldset || !picked || !summary || !total || !link || !clear || !selection || !dock || !dockCount) return;

  const byId = new Map();
  const element = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value) node.textContent = value;
    return node;
  };
  catalog.services.forEach((service, i) => {
    const row = element('label','service-row');
    row.style.setProperty('--angle', (i * 13 - 32) + 'deg');
    const checkbox = element('input','service-check');
    checkbox.type = 'checkbox';
    checkbox.value = service.id;
    checkbox.setAttribute('aria-label', service.title);
    const index = element('span','service-number',String(i+1).padStart(2,'0'));
    index.setAttribute('aria-hidden','true');
    const name = element('span','service-name',service.title);
    const price = element('span','service-price',catalog.known(service.price) ? catalog.formatPrice(service.price) : 'Уточнить цену');
    const mark = element('span','service-mark');
    mark.setAttribute('aria-hidden','true');
    row.append(checkbox,index,name,price,mark);
    options.append(row);
    byId.set(service.id,checkbox);
  });
  const plural = n => n === 1 ? 'направление' : n < 5 ? 'направления' : 'направлений';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 700px)');
  const pointer = matchMedia('(pointer: fine)');
  const services = document.getElementById('services');
  let frame = 0, count = 0, px = 0, py = 0;
  function paint() {
    frame = 0;
    if (hero) {
      const bounds = hero.getBoundingClientRect();
      if (!motion.matches && bounds.bottom > 0) {
        const shift = Math.min(20, Math.max(0, -bounds.top * .065));
        hero.style.setProperty('--hx', px.toFixed(2) + 'px');
        hero.style.setProperty('--hy', (py + shift).toFixed(2) + 'px');
      }
    }
    const box = selection.getBoundingClientRect();
    const area = services.getBoundingClientRect();
    const hideDock = !mobile.matches || box.top < innerHeight - 24 || area.top > innerHeight || area.bottom < 0;
    dock.classList.toggle('is-near-selection', hideDock);
    document.body.classList.toggle('with-dock', Boolean(count && !hideDock));
  }
  function queue() { if (!frame) frame = requestAnimationFrame(paint); }
  function refresh() {
    const ids = [...byId].filter(([,check])=>check.checked).map(([id])=>id);
    const result = catalog.quote(ids);
    count = result.chosen.length;
    summary.textContent = count ? ('Выбрано ' + count + ' ' + plural(count) + '.') : 'Пока ничего не выбрано.';
    picked.replaceChildren(...result.chosen.map(item=>element('li','',item.title)));
    picked.hidden = !count;
    total.textContent = result.total !== null ? catalog.formatPrice(result.total) : count ? 'Уточняется' : 'Не рассчитана';
    link.setAttribute('href',catalog.whatsapp(result.chosen));
    clear.disabled = !count;
    dockCount.textContent = 'Выбрано: ' + count;
    dock.hidden = !count;
    queue();
  }
  fieldset.addEventListener('change', refresh);
  clear.addEventListener('click', () => {
    byId.forEach(check=>{ check.checked=false; });
    refresh();
    byId.values().next().value?.focus();
  });
  dock.querySelector('a').addEventListener('click', () => selection.focus({preventScroll:true}));
  document.addEventListener('scroll', queue, {passive:true});
  window.addEventListener('resize', queue, {passive:true});
  if (hero) {
    hero.addEventListener('pointermove', e => {
      if (motion.matches || !pointer.matches || e.pointerType === 'touch') return;
      const r = hero.getBoundingClientRect();
      px = ((e.clientX-r.left)/r.width-.5) * 14;
      py = ((e.clientY-r.top)/r.height-.5) * 10;
      queue();
    }, {passive:true});
    hero.addEventListener('pointerleave', () => {px = 0; py = 0; queue();}, {passive:true});
  }
  if ('IntersectionObserver' in window && !motion.matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('chapter-in');
          observer.unobserve(entry.target);
        }
      });
    }, {threshold:.24});
    document.querySelectorAll('.about-copy, .section-head, .contact-inner').forEach(el => observer.observe(el));
  }
  refresh();
  document.documentElement.classList.remove('no-js');
})();
