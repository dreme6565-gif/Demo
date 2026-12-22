(() => {
  'use strict';
  const currency = new Intl.NumberFormat('ru-RU');
  const money = n => currency.format(n) + ' ₽';
  const priced = s => Number.isSafeInteger(s?.price) && s.price >= 0;
  const selection = {
    read(raw, items) {
      let value;
      try { value = JSON.parse(raw); } catch { value = []; }
      return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' && items.has(id)))] : [];
    },
    toggle(ids, id, items) {
      return !items.has(id) ? ids : ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
    },
    calculate(ids, items) {
      return ids.reduce((result, id) => {
        const s = items.get(id);
        if (priced(s)) result.total += s.price;
        else result.unknown += 1;
        return result;
      }, {total:0, unknown:0});
    },
    draft(ids, items) {
      const result = selection.calculate(ids, items);
      return [
        'Айнур · черновик плана ухода (демо)',
        ...ids.filter(id => items.has(id)).map(id => {
          const s = items.get(id);
          return '• ' + s.title + ': ' + (priced(s) ? money(s.price) : 'цена уточняется');
        }),
        result.unknown ? (result.total ? 'Известная часть: ' + money(result.total) + '; часть цен уточняется.' : 'Сумма неизвестна: часть цен уточняется.') : 'Примерная сумма: ' + money(result.total),
        'Цены демонстрационные. Не отправлено. Это не запись.'
      ].join('\n');
    }
  };
  if (typeof module !== 'undefined') { module.exports = { selection }; return; }
  const data = window.AynurData;
  if (!data) return;
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const items = new Map(data.services.map(s => [s.id,s]));
  const zones = new Map(data.zones.map(z => [z.id,z]));
  const scope = new URL('../', document.currentScript.src);
  const key = 'aynur.demo.selection.v2:' + scope.pathname;
  const oldKey = 'aynur.demo.selection.v1:' + scope.pathname;
  let ids = [];
  try { ids = selection.read(localStorage.getItem(key) ?? localStorage.getItem(oldKey), items); } catch {}
  const say = words => { const region = $('#announce'); if (region) region.textContent = words; };
  const make = (tag, cls, value) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value) n.textContent = value;
    return n;
  };
  function totalText(result) {
    return result.unknown ? (result.total ? money(result.total) + ' + уточнение' : 'Уточняется') : money(result.total);
  }
  function persist() {
    try { localStorage.setItem(key,JSON.stringify(ids)); } catch {}
  }
  function renderPlan() {
    const list = $('[data-plan-list]');
    if (!list) return;
    list.replaceChildren(...ids.map(id => {
      const s = items.get(id);
      const li = make('li','plan-row');
      const name = make('a','plan-item-name',s.title);
      name.href = new URL('procedures/' + s.slug + '.html', scope).href;
      const price = make('span','item-price',priced(s) ? money(s.price) : 'Уточняется');
      const remove = make('button','remove-button','×');
      remove.type = 'button';
      remove.dataset.remove = id;
      remove.setAttribute('aria-label','Убрать: ' + s.title);
      li.append(name,price,remove);
      return li;
    }));
    $('[data-empty]').hidden = ids.length > 0;
    $('[data-copy]').disabled = $('[data-clear]').disabled = ids.length === 0;
    const fallback = $('[data-copy-fallback]');
    if (fallback) { fallback.hidden = true; $('textarea',fallback).value = ''; }
    $('[data-copy-status]').textContent = '';
  }
  function renderSelection() {
    const result = selection.calculate(ids,items);
    $$('[data-count]').forEach(n => n.textContent = String(ids.length));
    $$('[data-total]').forEach(n => n.textContent = totalText(result));
    $$('[data-service]').forEach(button => {
      const s = items.get(button.dataset.service);
      if (!s) return;
      const active = ids.includes(s.id);
      button.hidden = false;
      button.setAttribute('aria-pressed',String(active));
      button.setAttribute('aria-label','Выбор в план: ' + s.title);
      button.textContent = button.dataset.long === 'true'
        ? (active ? 'В плане ✓' : 'Добавить в план +')
        : (active ? '✓' : '+');
    });
    renderPlan();
  }
  function chooseZone(host, zone, announce) {
    if (!zones.has(zone) && !(zone === 'all' && host.dataset.defaultZone === 'all')) return;
    host.dataset.activeZone = zone;
    $$('[data-zone]',host).forEach(button => button.setAttribute('aria-pressed', String(button.dataset.zone === zone)));
    $$('[data-panel]',host).forEach(panel => panel.hidden = zone !== 'all' && panel.dataset.panel !== zone);
    const heading = $('[data-zone-title]',host);
    const note = $('[data-zone-hint]',host);
    if (heading) heading.textContent = zone === 'all' ? 'Все процедуры' : zones.get(zone).name;
    if (note) note.textContent = zone === 'all' ? 'Выберите зону или добавьте услуги в план.' : zones.get(zone).hint;
    if (announce) say(zone === 'all' ? 'Показаны все процедуры.' : 'Показаны процедуры: ' + zones.get(zone).name + '.');
  }
  $$('[data-zone-scope]').forEach(host => {
    const value = new URLSearchParams(location.search).get('zone');
    chooseZone(host,host.dataset.defaultZone === 'all' && zones.has(value) ? value : host.dataset.defaultZone,false);
    $$('[data-interactive]',host).forEach(el => el.hidden = false);
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.zone) {
      const host = button.closest('[data-zone-scope]');
      if (host) chooseZone(host,button.dataset.zone,true);
    } else if (items.has(button.dataset.service)) {
      const id = button.dataset.service;
      ids = selection.toggle(ids,id,items);
      persist();
      renderSelection();
      say((ids.includes(id) ? 'Добавлено: ' : 'Убрано: ') + items.get(id).title + '. ' + totalText(selection.calculate(ids,items)) + '.');
    } else if (items.has(button.dataset.remove)) {
      const id = button.dataset.remove;
      const oldIndex = ids.indexOf(id);
      ids = ids.filter(value => value !== id);
      persist();
      renderSelection();
      const removes = $$('[data-remove]');
      (removes[Math.min(oldIndex,removes.length-1)] || $('[data-browse]'))?.focus();
      say('Убрано: ' + items.get(id).title + '. ' + totalText(selection.calculate(ids,items)) + '.');
    }
  });
  $('[data-clear]')?.addEventListener('click', () => {
    ids = []; persist(); renderSelection();
    $('[data-browse]')?.focus(); say('План очищен.');
  });
  $('[data-copy]')?.addEventListener('click', async () => {
    if (!ids.length) return;
    const draft = selection.draft(ids,items);
    const status = $('[data-copy-status]');
    try {
      await navigator.clipboard.writeText(draft);
      status.textContent = 'Черновик скопирован. Ничего не отправлено.';
    } catch {
      const wrapper = $('[data-copy-fallback]'); const area = $('textarea',wrapper);
      wrapper.hidden = false; area.value = draft; area.focus(); area.select();
      status.textContent = 'Скопируйте выделенный текст вручную.';
    }
  });
  window.addEventListener('storage', event => {
    if (event.key !== key) return;
    ids = selection.read(event.newValue,items); renderSelection();
  });
  root.classList.add('enhanced');
  renderSelection();

  // A deliberately shallow spatial scene: native transforms, no model player or video.
  const scene = $('[data-scene]');
  if (!scene) return;
  const art = $('.scene-art',scene);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = window.matchMedia('(pointer: fine) and (hover: hover)');
  let visible = !('IntersectionObserver' in window), frame = 0, x = 0, y = 0;
  function paint() {
    frame = 0;
    art.style.setProperty('--tilt-x',x.toFixed(2) + 'deg');
    art.style.setProperty('--tilt-y',y.toFixed(2) + 'deg');
  }
  function reset() { x = y = 0; if (frame) { cancelAnimationFrame(frame); frame = 0; } paint(); }
  function activity() {
    const active = visible && !document.hidden && !reduced.matches;
    scene.classList.toggle('is-lit',active);
    if (!active) reset();
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; activity(); },{threshold:.08});
    observer.observe(scene);
  }
  scene.addEventListener('pointermove', event => {
    if (!pointer.matches || event.pointerType !== 'mouse' || !scene.classList.contains('is-lit')) return;
    const box = scene.getBoundingClientRect();
    x = (0.5 - (event.clientY-box.top)/box.height) * 4;
    y = ((event.clientX-box.left)/box.width - 0.5) * 5;
    if (!frame) frame = requestAnimationFrame(paint);
  },{passive:true});
  scene.addEventListener('pointerleave',reset);
  document.addEventListener('visibilitychange',activity);
  reduced.addEventListener?.('change',activity);
  window.addEventListener('pagehide',reset);
  activity();
})();
