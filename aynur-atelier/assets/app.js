(() => {
  'use strict';
  const format = new Intl.NumberFormat('ru-RU');
  const money = n => format.format(n) + '\u00a0₽';
  const priced = s => Number.isSafeInteger(s?.price) && s.price >= 0;
  const methods = {
    decode(input, known) {
      let value;
      try { value = JSON.parse(input); } catch { value = []; }
      return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' && known.has(id)))] : [];
    },
    toggle(ids, id, known) {
      if (!known.has(id)) return ids;
      return ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
    },
    total(ids, known) {
      return [...new Set(ids)].reduce((acc, id) => {
        if (!known.has(id)) return acc;
        const service = known.get(id);
        if (priced(service)) acc.sum += service.price;
        else acc.missing++;
        return acc;
      }, {sum: 0, missing: 0});
    },
    draft(ids, known) {
      const t = methods.total(ids, known);
      const lines = [...new Set(ids)].filter(id => known.has(id)).map(id => {
        const s = known.get(id);
        return '• ' + s.title + ': ' + (priced(s) ? money(s.price) : 'цена уточняется');
      });
      return ['Айнур · Черновик плана ухода', ...lines,
        t.missing ? (t.sum ? 'Примерная сумма известных позиций: ' + money(t.sum) : 'Стоимость уточняется') : 'Примерная сумма: ' + money(t.sum),
        'Цены демонстрационные. Список не отправлен и не является записью.'
      ].join('\n');
    }
  };
  if (typeof module !== 'undefined') { module.exports = {methods, priced, money}; return; }
  const data = window.AynurData;
  if (!data || !document.currentScript) return;
  const $ = (v, parent = document) => parent.querySelector(v);
  const $$ = (v, parent = document) => Array.from(parent.querySelectorAll(v));
  const known = new Map(data.services.map(s => [s.id,s]));
  const zones = new Map(data.zones.map(z => [z.id,z]));
  const base = new URL('../', document.currentScript.src);
  const storageKey = 'aynur.atelier.selection.v1:' + base.pathname;
  let ids = [], storageOK = true;
  try { ids = methods.decode(localStorage.getItem(storageKey), known); } catch { storageOK = false; }
  const announce = words => {
    const region = $('#notice');
    if (!region) return;
    if (region.textContent === words) region.replaceChildren();
    region.textContent = words;
  };
  const make = (tag, cls, value) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (value) item.textContent = value;
    return item;
  };
  const totalsText = t => t.missing ? (t.sum ? money(t.sum) + ' + уточнение' : 'Уточняется') : money(t.sum);
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(ids)); } catch {
      storageOK = false;
      $$('[data-storage]').forEach(n => n.textContent = 'Хранение отключено. При переходе между страницами этот список не сохранится.');
    }
  }
  function renderPlan() {
    const list = $('[data-plan-list]');
    if (!list) return;
    list.replaceChildren(...ids.map(id => {
      const service = known.get(id);
      const row = make('li','plan-row');
      const name = make('a','service-name',service.title);
      name.href = new URL('procedures/' + service.slug + '.html', base).href;
      const price = make('span','price',priced(service) ? money(service.price) : 'Уточняется');
      const remove = make('button','remove','Убрать');
      remove.type = 'button';
      remove.dataset.remove = id;
      remove.setAttribute('aria-label','Убрать из плана: ' + service.title);
      row.append(name,price,remove);
      return row;
    }));
    $('[data-empty]').hidden = ids.length > 0;
    $('[data-copy]').disabled = $('[data-clear]').disabled = !ids.length;
    $('[data-copy-status]').textContent = '';
    $('[data-copy-fallback]').hidden = true;
    $('#draft').value = '';
  }
  function render() {
    const total = totalsText(methods.total(ids,known));
    $$('[data-count]').forEach(n => { n.textContent = String(ids.length); });
    $$('[data-total]').forEach(n => { n.textContent = total; });
    $$('[data-add]').forEach(btn => {
      const s = known.get(btn.dataset.add);
      if (!s) return;
      const active = ids.includes(s.id);
      btn.hidden = false;
      btn.setAttribute('aria-pressed',String(active));
      btn.setAttribute('aria-label',(active ? 'Убрать из плана: ' : 'Добавить в план: ') + s.title);
      $('[data-add-copy]',btn).textContent = active ? 'В плане' : 'Добавить';
      $('.add-icon',btn).textContent = active ? '✓' : '+';
    });
    $$('[data-storage]').forEach(n => {
      if (!storageOK) n.textContent = 'Хранение отключено. При переходе между страницами этот список не сохранится.';
    });
    renderPlan();
  }
  const userMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function setZone(scope, zone, speak = false, changeAddress = false) {
    const atlas = scope.dataset.zoneScope === 'atlas';
    if (!zones.has(zone) && (atlas || zone !== 'all')) return;
    scope.dataset.activeZone = zone;
    $$('[data-zone]',scope).forEach(btn => btn.setAttribute('aria-pressed',String(btn.dataset.zone === zone)));
    $$('[data-zone-panel]',scope).forEach(p => {
      const wasHidden = p.hidden;
      p.hidden = p.dataset.zonePanel !== zone;
      p.classList.toggle('zone-enter', speak && wasHidden && !p.hidden && !userMotion.matches);
    });
    $$('[data-group]',scope).forEach(group => { group.hidden = zone !== 'all' && group.dataset.group !== zone; });
    if (changeAddress && !atlas) {
      try {
        const next = new URL(location.href);
        if (zone === 'all') next.searchParams.delete('zone');
        else next.searchParams.set('zone', zone);
        next.hash = '';
        history.replaceState(null,'',next);
      } catch {}
    }
    if (speak) announce(zone === 'all' ? 'Показаны все процедуры.' : 'Показаны процедуры для зоны: ' + zones.get(zone).name + '.');
  }
  function initialCatalogZone() {
    const raw = new URLSearchParams(location.search).get('zone');
    return zones.has(raw) ? raw : 'all';
  }
  $$('[data-zone-scope]').forEach(scope => {
    setZone(scope, scope.dataset.zoneScope === 'atlas' ? 'face' : initialCatalogZone());
    $$('[data-zone]',scope).forEach(el => { el.hidden = false; });
  });
  // Warm the five zone illustrations only as the atlas approaches the viewport.
  // Leave native lazy loading in place with JS disabled or older browsers.
  const atlasElement = $('[data-zone-scope="atlas"]');
  const warming = [];
  if (atlasElement && 'IntersectionObserver' in window) {
    const warmZones = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      warmZones.disconnect();
      for (const original of $$('picture.zone-photo img',atlasElement)) {
        const img = new Image();
        if (original.sizes) img.sizes = original.sizes;
        if (original.srcset) img.srcset = original.srcset;
        img.src = original.src;
        warming.push(img);
        img.decode?.().catch(() => {});
      }
    },{rootMargin:'240px 0px'});
    warmZones.observe(atlasElement);
  }
  $$('[data-enhanced]').forEach(el => { el.hidden = false; });
  render();
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try { ids = methods.decode(localStorage.getItem(storageKey), known); } catch {}
    render();
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      ids = methods.decode(event.newValue, known);
      render();
    }
  });
  document.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (btn?.dataset.zone) {
      const scope = btn.closest('[data-zone-scope]');
      if (scope) setZone(scope,btn.dataset.zone,true,true);
    } else if (btn?.dataset.add && known.has(btn.dataset.add)) {
      const id = btn.dataset.add;
      ids = methods.toggle(ids,id,known);
      persist(); render();
      announce((ids.includes(id) ? 'Добавлено: ' : 'Убрано: ') + known.get(id).title + '. ' + totalsText(methods.total(ids,known)) + '.');
    } else if (btn?.dataset.remove && known.has(btn.dataset.remove)) {
      const id = btn.dataset.remove;
      const old = ids.indexOf(id);
      ids = ids.filter(x => x !== id);
      persist(); render();
      const removes = $$('[data-remove]');
      (removes[Math.min(old,removes.length-1)] || $('[data-browse]'))?.focus();
      announce('Убрано из плана: ' + known.get(id).title + '.');
    }
  });
  $('[data-clear]')?.addEventListener('click', () => {
    ids = []; persist(); render();
    $('[data-browse]')?.focus(); announce('План очищен.');
  });
  $('[data-copy]')?.addEventListener('click', async () => {
    if (!ids.length) return;
    const target = $('#draft'), fallback = $('[data-copy-fallback]'), status = $('[data-copy-status]');
    const value = methods.draft(ids,known);
    try {
      if (!navigator.clipboard) throw new Error('clipboard not available');
      await navigator.clipboard.writeText(value);
      status.textContent = 'Список скопирован. Ничего не отправлено.';
    } catch {
      fallback.hidden = false;
      target.value = value;
      target.focus();
      target.select();
      status.textContent = 'Выделенный список можно скопировать вручную.';
    }
  });

  // One frame at a time, no artificial scroll container or mandatory animation.
  const hero = $('.hero');
  let heroVisible = true, frame = 0;
  const draw = () => {
    frame = 0;
    if (!hero || userMotion.matches || !heroVisible || document.hidden) return;
    const range = window.matchMedia('(max-width: 700px)').matches ? 7 : 18;
    const y = Math.max(0, Math.min(1,-hero.getBoundingClientRect().top / (hero.offsetHeight || 1)));
    hero.style.setProperty('--drift', (y*range).toFixed(2) + 'px');
  };
  const schedule = () => {
    if (!frame && hero && heroVisible && !userMotion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  };
  if (hero) {
    if (!userMotion.matches) hero.classList.add('entrant');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        heroVisible = entry.isIntersecting;
        hero.classList.toggle('atelier-in-view',heroVisible);
        schedule();
      });
      observer.observe(hero);
    } else hero.classList.add('atelier-in-view');
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    document.addEventListener('visibilitychange',() => {
      hero.classList.toggle('tab-paused',document.hidden);
      schedule();
    });
    userMotion.addEventListener?.('change',() => {
      if (userMotion.matches) hero.style.removeProperty('--drift');
      else schedule();
    });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        if (!userMotion.matches) entry.target.classList.add('appear');
        observer.unobserve(entry.target);
      }
    }),{threshold:.12});
    $$('.reveal').forEach(el => observer.observe(el));
  }
})();
