/* Мебель по вашим размерам · v2. Без зависимостей, 3D подгружается отдельно. */
const D = document, H = D.documentElement;
const $ = (s, r = D) => r.querySelector(s);
const $$ = (s, r = D) => Array.from(r.querySelectorAll(s));
const CFG = window.SITE_CONFIG || { mode: 'demo', whatsapp: '', publicUrl: '' };
const Q = new URLSearchParams(location.search);
const RM = () => H.classList.contains('rm');
const isMobile = () => innerWidth < 768;
const isRailNative = () => innerWidth < 1024;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const rmQuery = matchMedia('(prefers-reduced-motion: reduce)');
rmQuery.addEventListener?.('change', (e) => { if (Q.get('rm') !== '1') H.classList.toggle('rm', e.matches); stage.snap(); });

/* =====================================================================
   1. Сцена: фоны, ореховая панель, свет
   ===================================================================== */
const BG = {
  d: { hero: 'img/scene/hero.webp', seam: 'img/scene/material-seam.webp', atrium: 'img/scene/walnut-atrium.webp', 'atrium-b': 'img/scene/walnut-atrium.webp', 'seam-b': 'img/scene/material-seam.webp', 'atrium-c': 'img/scene/walnut-atrium.webp', final: 'img/scene/material-seam.webp' },
  m: { hero: 'img/scene/walnut-atrium-mobile.webp', seam: 'img/scene/material-seam.webp', atrium: 'img/scene/walnut-atrium-mobile.webp', 'atrium-b': 'img/scene/walnut-atrium-mobile.webp', 'seam-b': 'img/scene/material-seam.webp', 'atrium-c': 'img/scene/walnut-atrium-mobile.webp', final: 'img/scene/material-seam.webp' }
};
// Длины переходов, доли высоты окна (ревизия 01, медленнее v2): desktop / mobile
const LEN = { d: [.83, .73, .53, .57, .46, .53], m: [.95, .85, .70, .75, .62, .68] }; // телефон — длиннее (просьба Сергея 23.11)
// Сборка шкафа: ход после совпадения верха секции с верхом окна + пауза на собранном кадре
const ASM = { d: { run: .65, hold: .18 }, m: { run: .52, hold: .16 } };
// Положение световой линии в каждой сцене (доля ширины)
const BEAM = { d: [.415, .36, .757, .468, .52, .757, .517], m: [.905, .905, .905, .905, .905, .905, .575] };

const stage = (() => {
  const secs = $$('[data-sec]');
  const scenes = $$('.scene');
  const imgs = scenes.map((s) => $('.scene__img', s));
  const panel = $('.panel'), glow = $('.panel__glow'), beam = $('.beam');
  const heroImg = imgs[0], heroPic = $('.hero__pic img');
  let tops = [], vh = innerHeight, vw = innerWidth, kind = 'd';
  let sy = scrollY, last = performance.now(), raf = 0, snapNext = true;
  const loaded = new Set();
  let idle = false; // следующий фон догружается после загрузки страницы, а не в первом экране
  addEventListener('load', () => setTimeout(() => { idle = true; kick(); }, 1200), { once: true });
  const listeners = [];
  const state = { p: [], edgePx: null, active: -1 };
  let lens = [];
  // Высота окна для раскладки: на телефоне не дёргаем раскладку из-за появления адресной строки
  let layoutVh = 0, layoutVw = 0;
  function stableVh() {
    const h = innerHeight, w = innerWidth;
    if (!layoutVh || w !== layoutVw || Math.abs(h - layoutVh) > 150 || !isMobile()) { layoutVh = h; layoutVw = w; }
    return layoutVh;
  }
  function sizeConstruction() {
    const sec = $('#construction'); if (!sec) return;
    const v = stableVh(), a = ASM[isMobile() ? 'm' : 'd'];
    const frameH = Math.max(v, isMobile() ? 560 : 620);
    sec.style.setProperty('--frame', frameH + 'px');
    sec.style.setProperty('--run', Math.round((a.run + a.hold) * v) + 'px');
  }

  let measuredW = 0;
  function measure() {
    sizeConstruction();
    vh = innerHeight; vw = innerWidth; kind = isMobile() ? 'm' : 'd';
    // Мгновенный перескок фона — только при первой раскладке и смене ширины,
    // не при догрузке картинок или раскрытии блоков (иначе на телефоне фон «прыгает»)
    const widthChanged = vw !== measuredW; measuredW = vw;
    tops = secs.map((s) => s.getBoundingClientRect().top + scrollY);
    // Длина перехода не больше реально доступной прокрутки (короткий последний раздел)
    const maxScroll = Math.max(0, D.documentElement.scrollHeight - vh);
    lens = LEN[kind].map((l, i) => {
      const avail = vh * .88 - (tops[i + 1] - maxScroll);
      return Math.max(vh * .12, Math.min(l * vh, avail));
    });
    if (widthChanged) { loaded.clear(); snapNext = true; }
    kick();
  }
  function ensureBg(i) {
    if (i < 0 || i >= scenes.length || loaded.has(i)) return;
    loaded.add(i);
    imgs[i].style.backgroundImage = `url(${BG[kind][scenes[i].dataset.bg]})`;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const target = scrollY;
    // Большой прыжок (якорь, восстановление позиции) показываем сразу. На телефоне порог выше,
    // чтобы быстрый взмах пальцем не перескакивал через смену фона
    if (snapNext || RM() || Math.abs(target - sy) > vh * (kind === 'm' ? 4 : 1.5)) { sy = target; snapNext = false; }
    else {
      const tau = kind === 'm' ? .34 : .20;  // телефон: фон догоняет прокрутку мягче
      let step = (target - sy) * (1 - Math.exp(-dt / tau));
      if (kind === 'm') {                     // и не быстрее ~1,3 экрана в секунду — глаз успевает за сменой сцены
        const vmax = vh * 1.3 * dt;
        step = clamp(step, -vmax, vmax);
      }
      sy += step;
      if (Math.abs(target - sy) < .3) sy = target;
    }
    render();
    if (sy !== target) kick();
  }
  function render() {
    const rm = RM();
    const n = secs.length;
    const p = [];
    for (let i = 0; i < n - 1; i++) {
      const top = tops[i + 1] - sy; // верх следующей секции в окне
      p[i] = clamp((vh * .88 - top) / lens[i]);
    }
    state.p = p;
    // какая сцена полностью закрывает предыдущие
    let base = 0;
    for (let i = 0; i < p.length; i++) if ((rm ? p[i] >= .5 : p[i] >= 1)) base = i + 1;
    // активный переход: последний с 0<p<1
    let act = -1;
    for (let i = p.length - 1; i >= 0; i--) if (p[i] > 0 && p[i] < 1) { act = i; break; }
    state.active = act;
    const maxW = kind === 'm' ? .11 : .14;
    for (let s = 0; s < scenes.length; s++) {
      const sc = scenes[s];
      let vis = false, clip = 'none', shift = 0;
      if (s === base) vis = true;
      else if (s > base && !rm) {             // длинные переходы могут перекрываться — раскрываем каждую сцену своей кромкой
        const pp = p[s - 1];
        if (pp > 0) {
          vis = true;
          const e = smooth(pp);
          const x = 110 - 120 * e;               // ведущая кромка, % ширины
          const w = maxW * 100 * Math.sin(Math.PI * pp);
          clip = `inset(0 0 0 ${clamp(x + w, 0, 100).toFixed(2)}%)`;
          shift = (1 - e) * (kind === 'm' ? 10 : 22);
        }
      }
      if (vis) { ensureBg(s); if (idle) ensureBg(s + 1); }
      sc.classList.toggle('is-vis', vis);
      sc.style.clipPath = clip;
      if (s > 0) imgs[s].style.transform = shift ? `translate3d(${shift.toFixed(1)}px,0,0)` : '';
    }
    // ореховая панель
    if (act >= 0 && !rm) {
      const pp = p[act], e = smooth(pp);
      const x = (110 - 120 * e) / 100 * vw;
      const w = maxW * vw * Math.sin(Math.PI * pp);
      panel.classList.add('is-on');
      panel.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      panel.style.width = `${Math.max(2, w).toFixed(1)}px`;
      glow.style.opacity = Math.sin(Math.PI * pp).toFixed(3); // soft-light: видимая яркость на кромке ≈0,30
      glow.style.filter = `blur(${(7 + 7 * Math.sin(Math.PI * pp)).toFixed(1)}px)`;
      state.edgePx = x + w;
    } else {
      panel.classList.remove('is-on');
      state.edgePx = null;
    }
    // световая линия
    const B = BEAM[kind];
    let bx = B[0];
    for (let i = 0; i < p.length; i++) if (p[i] > 0) bx = lerp(bx, B[i + 1], rm ? (p[i] >= .5 ? 1 : 0) : smooth(p[i]));
    beam.style.transform = `translate3d(${(bx * vw).toFixed(1)}px,0,0)`;
    beam.classList.toggle('is-seam', p[p.length - 1] >= .98);
    // первый кадр: визуальный слой интерьера
    const e0 = rm ? 0 : smooth(p[0]);
    if (kind === 'd') {
      heroImg.style.transform = e0 ? `translate3d(${(18 * e0).toFixed(1)}px,${(-24 * e0).toFixed(1)}px,0) scale(${(1 + .08 * e0).toFixed(4)})` : '';
    } else if (heroPic) {
      heroPic.style.transform = e0 ? `translate3d(0,${(-10 * e0).toFixed(1)}px,0) scale(${(1 + .04 * e0).toFixed(4)})` : '';
    }
    for (const fn of listeners) fn(state, kind);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { measure(); });
  D.addEventListener('visibilitychange', () => { if (!D.hidden) { snapNext = true; kick(); } });
  let roT;
  new ResizeObserver(() => { clearTimeout(roT); roT = setTimeout(measure, 60); }).observe(D.body);
  D.fonts?.ready.then(measure);
  measure();
  return { on: (fn) => listeners.push(fn), snap: () => { snapNext = true; kick(); }, state, measure, lens: () => lens };
})();

/* =====================================================================
   2. Шапка и меню
   ===================================================================== */
(() => {
  const hdr = $('#hdr'), menuBtn = $('.hdr__menu'), menu = $('#menu');
  let lastY = scrollY, upAcc = 0;
  addEventListener('scroll', () => {
    const y = scrollY, dy = y - lastY; lastY = y;
    const fixed = y > 360;
    if (fixed !== hdr.classList.contains('is-fixed')) {
      hdr.classList.toggle('is-fixed', fixed);
      if (!fixed) hdr.classList.remove('is-shown');
      D.body.style.paddingTop = fixed ? getComputedStyle(hdr).getPropertyValue('--hdr') || '' : '';
      if (fixed) D.body.style.paddingTop = (isMobile() ? 60 : 78) + 'px';
    }
    if (!fixed) { upAcc = 0; return; }
    if (dy < 0) { upAcc -= dy; if (upAcc > 90) hdr.classList.add('is-shown'); }
    else if (dy > 0) { upAcc = 0; if (!menu.hidden) return; hdr.classList.remove('is-shown'); }
  }, { passive: true });

  function setMenu(open, focusBack = true) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Закрыть' : 'Меню';
    if (open) $('a', menu).focus();
    else if (focusBack) menuBtn.focus();
  }
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false, false); });
  D.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  // CTA «Рассчитать проект» — к заголовку конфигуратора, фокус без перехвата клавиатуры
  $$('[data-goto-config]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    goToConfigurator();
  }));
})();

function goToConfigurator(after) {
  const h = $('#configure-title');
  h.scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'start' });
  setTimeout(() => { h.focus({ preventScroll: true }); after?.(); }, RM() ? 0 : 60);
  history.replaceState(history.state, '', location.pathname + location.search.replace(/([?&])project=[^&]*&?/, '$1').replace(/[?&]$/, '') + '#configure');
}

/* =====================================================================
   3. Портфолио
   ===================================================================== */
const portfolio = {
  data: null, cat: 'kitchens', index: 0, revealed: false,
  byId: new Map()
};
const CTA_LABEL = { kitchens: 'Выбрать эту кухню', hallways: 'Взять прихожую за основу', wardrobes: 'Взять шкаф за основу', storage: 'Взять гардеробную за основу', bathrooms: 'Взять проект за основу', other: 'Взять проект за основу' };

function photoSrc(id, size) { return `img/works/${id}${size === 'm' ? '-m' : ''}.webp`; }
function aspect(id) { const p = portfolio.data.photos[id]; return p ? p.w / p.h : 1; }
function fitClass(id, boxAspect) {
  const a = aspect(id), r = Math.min(a, boxAspect) / Math.max(a, boxAspect);
  return r >= .78 ? '' : 'fit-contain';
}
function altFor(project, i, cat) {
  const what = { kitchens: 'Кухня', hallways: 'Прихожая', wardrobes: 'Шкаф', storage: 'Гардеробная', bathrooms: 'Мебель для ванной', other: 'Мебель' }[cat] || 'Мебель';
  return `${what} «${project.title}», фото ${i + 1}`;
}

async function initPortfolio() {
  const res = await fetch('data/portfolio.json');
  portfolio.data = await res.json();
  for (const c of portfolio.data.categories) for (const p of c.projects) portfolio.byId.set(p.id, { project: p, cat: c.id, label: c.label });
  try { portfolio.assets = await (await fetch('img/revision-01/assets.json')).json(); } catch { portfolio.assets = null; }
  reel.init(portfolio.assets?.covers || portfolio.data.categories.map((c) => ({ id: c.id, name: c.label, alt: c.label, src: '' })));
  openFromUrl();
}

function currentProjects() { return portfolio.data.categories.find((c) => c.id === portfolio.cat).projects; }

/* Панель реальных проектов: раскрывается только осознанным нажатием на категорию */
const worksPanel = { el: $('#works-panel'), opener: null, open: false };
function openCategory(cat, opener, opts = {}) {
  revealRail();
  const label = portfolio.data.categories.find((c) => c.id === cat)?.label || '';
  $('#works-panel-title').textContent = `${label} · проекты`;
  $('#rail').setAttribute('aria-label', `Проекты: ${label}`);
  worksPanel.opener = opener || worksPanel.opener;
  const wasOpen = worksPanel.open;
  worksPanel.el.hidden = false; worksPanel.open = true;
  setCategory(cat, opts.index || 0, true);
  stage.measure();
  if (opts.silentFocus) return;
  const head = $('#works-panel-title');
  const r = worksPanel.el.getBoundingClientRect();
  if (r.top > innerHeight * .72 || r.top < 0) head.scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'center' });
  setTimeout(() => head.focus({ preventScroll: true }), wasOpen ? 0 : 30);
}
function closeCategory() {
  if (!worksPanel.open) return;
  railGesture?.reset();
  worksPanel.el.hidden = true; worksPanel.open = false;
  stage.measure();
  const back = reel.centerCard();
  const r = $('#reel').getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) $('#reel').scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'center' });
  setTimeout(() => back?.focus({ preventScroll: true }), 0);
}
$('#works-close').addEventListener('click', closeCategory);
worksPanel.el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pj.dlg.open) { e.preventDefault(); closeCategory(); } });

/* Общий жест «не больше одного шага»: палец, мышь, трекпад.
   o.stepPx() — ширина шага; o.begin() → false, если листать нечего; o.move(f) — f ∈ [-1;1], плюс = вперёд;
   o.end(dir) — dir ∈ {-1,0,1}; o.cancel() — вернуться к исходной позиции жеста. */
function oneStepGesture(el, o) {
  let g = null, suppress = false, ws = null, wsT = 0;
  const now = () => performance.now();
  const finish = (dir) => { el.classList.remove('is-drag'); o.end(dir); };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, f: 0, v: 0, lx: e.clientX, lt: now(), live: false };
  });
  el.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      if (g.axis === 'y') { g = null; return; }           // вертикаль — прокрутка страницы
      if (o.begin() === false) { g = null; return; }
      g.live = true;
      try { el.setPointerCapture(e.pointerId); } catch {}
      el.classList.add('is-drag');
    }
    const t = now();
    g.v = (e.clientX - g.lx) / Math.max(1, t - g.lt); g.lx = e.clientX; g.lt = t;
    g.f = clamp(-dx / o.stepPx(), -1, 1);                 // не дальше соседней позиции
    o.move(g.f);
  });
  const up = (e) => {
    if (!g || (e && e.pointerId !== g.id)) return;
    const cur = g; g = null;
    if (!cur.live) return;
    // быстрый короткий рывок тоже листает, но только в сторону движения
    const flick = Math.abs(cur.v) > .45 && (Math.sign(-cur.v) === Math.sign(cur.f) || !cur.f) ? Math.sign(-cur.v) : 0;
    const dir = Math.abs(cur.f) > .18 ? Math.sign(cur.f) : flick;
    finish(dir);
    suppress = true; setTimeout(() => { suppress = false; }, 80);
  };
  const cancel = (e) => {
    if (!g || (e && e.pointerId !== g.id)) return;
    const live = g.live; g = null;
    if (live) { el.classList.remove('is-drag'); o.cancel(); }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('lostpointercapture', (e) => { if (g && g.live && e.pointerId === g.id) up(e); });
  // клик после перетаскивания не открывает карточку
  el.addEventListener('click', (e) => { if (suppress) { suppress = false; e.preventDefault(); e.stopPropagation(); } }, true);
  el.addEventListener('dragstart', (e) => e.preventDefault());
  // Трекпад: серия событий (пауза > 220 мс — новая серия) двигает максимум на один шаг, включая инерционный хвост
  el.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;                                 // масштабирование — браузеру
    const t = now();
    const dx = e.deltaX * (e.deltaMode === 1 ? 16 : 1), dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    if (!ws || t - ws.last > 220) {
      ws = { last: t, horiz: Math.abs(dx) > Math.abs(dy) * 1.2 && Math.abs(dx) >= 2, acc: 0, began: false, done: false, f: 0 };
      if (ws.horiz && o.begin() === false) ws.horiz = false; else if (ws.horiz) ws.began = true;
    }
    ws.last = t;
    if (!ws.horiz) return;
    e.preventDefault();
    if (!ws.done) {
      ws.acc += dx;
      ws.f = clamp(ws.acc / o.stepPx(), -1, 1);
      o.move(ws.f);
      if (Math.abs(ws.f) >= .55) { ws.done = true; finish(Math.sign(ws.f)); }   // шаг засчитан, хвост гасим
    }
    clearTimeout(wsT);
    wsT = setTimeout(() => { if (ws && ws.began && !ws.done) finish(Math.abs(ws.f) > .18 ? Math.sign(ws.f) : 0); ws = null; }, 230);
  }, { passive: false });
  return {
    get suppress() { return suppress; },
    reset() { if (g && g.live) { el.classList.remove('is-drag'); o.cancel(); } g = null; if (ws && ws.began && !ws.done) o.cancel(); ws = null; clearTimeout(wsT); }
  };
}

/* Барабан категорий: непрерывная циклическая координата, шаг всегда один */
const reel = (() => {
  const view = $('#reel-view'), stageEl = $('#reel-stage');
  let items = [], cards = [], pos = 0, target = 0, raf = 0, last = 0, liveT = 0;
  const N = () => items.length || 6;
  const mod = (a, n) => ((a % n) + n) % n;
  const idx = () => mod(Math.round(pos), N());
  let geo = { cw: 704, ch: 445, sw: 314, sh: 413, sp: 516, rot: 18, sc: .86 };

  function measure() {
    const W = view.clientWidth || innerWidth;
    if (isMobile()) {
      const cw = Math.round(W * .85), ch = Math.round(Math.min(cw * 1.01, 380));
      const sw = Math.round(cw * .8), sh = Math.round(ch * .86);
      geo = { cw, ch, sw, sh, sp: cw / 2 + 12 + sw * .92 / 2, rot: 13, sc: .92 };
    } else {
      const cw = Math.round(Math.min(704, W * .537)), ch = Math.round(cw * 445 / 704);
      const sw = Math.round(cw * 314 / 704), sh = Math.round(cw * 413 / 704);
      geo = { cw, ch, sw, sh, sp: cw / 2 + 46 + sw * .86 / 2, rot: 18, sc: .86 };
    }
    view.style.setProperty('--reel-h', (geo.ch + 24) + 'px');
    render();
  }
  function render() {
    const n = N(), center = idx();
    cards.forEach((c, i) => {
      let d = mod(i - pos + n / 2, n) - n / 2;          // кратчайшее круговое расстояние
      const ad = Math.abs(d), t = Math.min(1, ad);
      const vis = ad < 1.9;
      c.style.visibility = vis ? 'visible' : 'hidden';
      if (!vis) return;
      const w = lerp(geo.cw, geo.sw, t), h = lerp(geo.ch, geo.sh, t);
      const s = lerp(1, geo.sc, t);
      const x = d * geo.sp;
      c.style.width = w.toFixed(1) + 'px'; c.style.height = h.toFixed(1) + 'px';
      c.style.marginLeft = (-w / 2).toFixed(1) + 'px'; c.style.marginTop = (-h / 2).toFixed(1) + 'px';
      c.style.transform = `translate3d(${x.toFixed(1)}px,0,${(-60 * t).toFixed(1)}px) rotateY(${(-Math.sign(d) * geo.rot * t).toFixed(2)}deg) scale(${s.toFixed(4)})`;
      c.style.opacity = ad <= 1 ? 1 : clamp(1.9 - ad, 0, 1) / .9;
      c.style.zIndex = String(10 - Math.round(ad * 3));
      const isC = i === center;
      c.classList.toggle('is-center', isC);
      c.tabIndex = isC ? 0 : -1;
      c.setAttribute('aria-hidden', String(!isC && ad > 1.2));
    });
    $('#reel-count').textContent = `${center + 1} / ${n}`;
  }
  // Доводка до центра: полный шаг ≈ 500 мс, короткий остаток быстрее, мягкое замедление в конце
  let anim = null;
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  function tick(now) {
    raf = 0;
    if (!anim) return;
    const k = clamp((now - anim.t0) / anim.dur);
    pos = anim.from + (anim.to - anim.from) * easeOut(k);
    render();
    if (k < 1) raf = requestAnimationFrame(tick);
    else { pos = anim.to; anim = null; render(); settled(); }
  }
  function settled() {
    announce();
    if (cards.includes(D.activeElement) || pendingFocus) centerCard()?.focus({ preventScroll: true });
    pendingFocus = false;
  }
  let pendingFocus = false;
  function goTo(t) {
    revealRail();
    pendingFocus = pendingFocus || cards.includes(D.activeElement);
    target = t;
    cancelAnimationFrame(raf); raf = 0;
    if (RM() || Math.abs(t - pos) < 1e-4) { pos = target; anim = null; render(); settled(); return; } // без движения — сразу
    const dist = Math.abs(t - pos);
    anim = { from: pos, to: t, t0: performance.now(), dur: 500 * clamp(dist, .3, 1) };
    raf = requestAnimationFrame(tick);
  }
  function step(dir) { goTo((anim ? anim.to : Math.round(pos)) + dir); }
  function announce() {
    clearTimeout(liveT);
    liveT = setTimeout(() => { const it = items[idx()]; $('#reel-live').textContent = `${it.name}, ${idx() + 1} из ${N()}`; }, 250);
  }
  function centerCard() { return cards[idx()]; }
  function setIndex(i, instant) {
    // ближайшая к текущей позиции копия индекса i
    const n = N(), base = Math.round(pos);
    const d = mod(i - base + n / 2, n) - n / 2;
    target = base + Math.round(d);
    if (instant) { pos = target; render(); } else goTo(target);
  }

  // Жесты: исходная категория фиксируется на старте, сдвиг не дальше соседней
  let base = 0;
  const gesture = oneStepGesture(view, {
    stepPx: () => geo.sp,
    begin() { revealRail(); cancelAnimationFrame(raf); raf = 0; anim = null; base = Math.round(pos); pendingFocus = cards.includes(D.activeElement); },
    move(f) { pos = base + f; target = pos; render(); },
    end(dir) { goTo(base + dir); },
    cancel() { goTo(base); }
  });

  stageEl.addEventListener('click', (e) => {
    const c = e.target.closest('.reel__card'); if (!c) return;
    const i = cards.indexOf(c);
    if (i !== idx()) { setIndex(i); return; } // боковая карточка — повернуть к центру
    openCategory(items[i].id, c);
  });
  $('#reel').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });
  $('#reel-prev').addEventListener('click', () => step(-1));
  $('#reel-next').addEventListener('click', () => step(1));
  $('#reel').addEventListener('focusin', revealRail);
  addEventListener('resize', () => { gesture.reset(); measure(); });

  function init(list) {
    items = list;
    stageEl.innerHTML = items.map((it, i) => `<button type="button" class="reel__card" data-cat="${it.id}" aria-roledescription="категория" aria-label="${it.name}, ${i + 1} из ${items.length}. Открыть проекты">
      ${it.src ? `<img src="img/revision-01/${it.src}" alt="${esc(it.alt)}" width="506" height="506" decoding="async" draggable="false" ${i > 1 && i < items.length - 1 ? 'loading="lazy"' : ''}>` : ''}
      <span class="reel__label"><span class="reel__name">${it.name}</span><span class="reel__open">Открыть проекты <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></span></span>
    </button>`).join('');
    cards = $$('.reel__card', stageEl);
    cards.forEach((c) => c.addEventListener('dragstart', (e) => e.preventDefault()));
    measure();
  }
  return { init, step, setIndex, centerCard, index: idx, render, measure };
})();

function setCategory(cat, index = 0, silent) {
  railGesture?.reset();
  portfolio.cat = cat; portfolio.index = index;
  renderRail();
  updateRail(!silent, 0);
}

function renderRail() {
  const projs = currentProjects();
  const track = $('#rail-track');
  track.innerHTML = projs.map((p, i) => {
    const a = p.photos[0], b = p.photos[1];
    const pair = !!b && aspect(a) < 1 && aspect(b) < 1;
    const near = i <= 2; // остальные кадры подгружаются при подходе (loadNear)
    return `<li class="card${pair ? ' has-pair' : ''}" data-i="${i}" data-id="${p.id}">
      <button type="button" class="card__media" data-open="${p.id}" aria-label="Открыть проект «${p.title}»" tabindex="-1">
        <span class="card__ph card__ph--1" data-ph="${a}"><img ${near ? 'src' : 'data-src'}="${photoSrc(a, 'm')}" alt="${altFor(p, 0, portfolio.cat)}" width="${portfolio.data.photos[a]?.w || 800}" height="${portfolio.data.photos[a]?.h || 600}" decoding="async"></span>
        ${pair ? `<span class="card__ph card__ph--2" data-ph="${b}"><img ${i <= 1 ? 'src' : 'data-src'}="${photoSrc(b, 'm')}" alt="${altFor(p, 1, portfolio.cat)}" decoding="async"></span>` : ''}
      </button>
      <div class="card__cap">
        <h4 class="card__title">${p.title}</h4>
        <button type="button" class="card__open" data-open="${p.id}"><span>Открыть проект</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></button>
      </div>
    </li>`;
  }).join('');
  $$('.card img', track).forEach((img) => img.addEventListener('error', () => { img.closest('.card__ph').style.background = '#D8CFC0'; img.remove(); }, { once: true }));
}

function applyFits() {
  const native = isRailNative();
  $$('#rail-track .card').forEach((li) => {
    const active = li.classList.contains('is-active');
    const pair = li.classList.contains('has-pair');
    const box = native ? 310 / 370 : active ? (pair ? (854 / 2) / 462 : 854 / 462) : 435 / 300;
    $$('.card__ph', li).forEach((ph) => ph.classList.toggle('fit-contain', fitClass(ph.dataset.ph, box) === 'fit-contain'));
  });
}

let announceT;
// Шаг ленты проектов в px: на широком экране все предыдущие карточки узкие, на узком — одинаковые
function railStepPx() {
  const view = $('#rail-view'), track = $('#rail-track');
  const gap = parseFloat(getComputedStyle(track).columnGap) || 24;
  if (!isRailNative()) return (view.clientWidth - gap) * 435 / 1289 + gap;
  const c = $('.card', track);
  return (c ? c.offsetWidth : view.clientWidth * .8) + gap;
}
function railOffset(i) { return -i * railStepPx(); }
function setTrack(x, durMs) {
  const tr = $('#rail-track');
  tr.style.transition = RM() || !durMs ? 'none' : `transform ${Math.round(durMs)}ms cubic-bezier(.22,.75,.25,1)`;
  tr.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
}
function updateRail(announce, durMs = 500) {
  const projs = currentProjects(), n = projs.length, i = portfolio.index;
  $$('#rail-track .card').forEach((li, k) => li.classList.toggle('is-active', k === i));
  applyFits();
  setTrack(railOffset(i), durMs);
  $('#rail-count').textContent = `${i + 1} / ${n}`;
  const bar = $('#rail-bar');
  bar.style.width = `${100 / n}%`;
  bar.style.transform = `translateX(${i * 100}%)`;
  $('#rail-prev').disabled = i <= 0;
  $('#rail-next').disabled = i >= n - 1;
  loadNear(i);
  if (announce) {
    clearTimeout(announceT);
    announceT = setTimeout(() => { $('#rail-live').textContent = `${projs[i].title}, ${i + 1} из ${n}`; }, 400);
  }
}

// Карусель: грузим только текущий и ближайшие кадры
function loadNear(i) {
  for (let k = Math.max(0, i - 1); k <= i + 2; k++) {
    $$(`#rail-track .card[data-i="${k}"] img[data-src]`).forEach((img) => { img.src = img.dataset.src; delete img.dataset.src; });
  }
}

function go(delta, durMs = 500) {
  const n = currentProjects().length;
  const i = clamp(portfolio.index + delta, 0, n - 1);
  if (i === portfolio.index) return;
  revealRail();
  portfolio.index = i; updateRail(true, durMs);
}

// Лента проектов: одинаковые правила жеста на всех экранах — максимум один проект за свайп/серию трекпада
let railGesture = null;
(() => {
  const view = $('#rail-view');
  let base = 0;
  railGesture = oneStepGesture(view, {
    stepPx: railStepPx,
    begin() {
      if (currentProjects().length < 2) return false;      // один проект — листать нечего
      revealRail(); base = portfolio.index; loadNear(base);
      const m = /translate3d\(([-\d.]+)px/.exec($('#rail-track').style.transform);
      setTrack(m ? +m[1] : railOffset(base), 0);            // подхватываем с текущего места без рывка
    },
    move(f) {
      const n = currentProjects().length;
      const edge = (base === 0 && f < 0) || (base === n - 1 && f > 0);
      setTrack(railOffset(base) - (edge ? f * .18 : f) * railStepPx(), 0);   // у края — лёгкое сопротивление
    },
    end(dir) {
      const n = currentProjects().length, to = clamp(base + dir, 0, n - 1);
      const m = /translate3d\(([-\d.]+)px/.exec($('#rail-track').style.transform);
      const rest = Math.abs((m ? +m[1] : 0) - railOffset(to)) / railStepPx();
      portfolio.index = to; updateRail(to !== base, 500 * clamp(rest, .3, 1));
    },
    cancel() { portfolio.index = base; updateRail(false, 250); }
  });
  $('#rail-prev').addEventListener('click', () => go(-1));
  $('#rail-next').addEventListener('click', () => go(1));
  $('#rail').addEventListener('keydown', (e) => {
    if (e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  });
  $('#rail').addEventListener('focusin', revealRail);
  $('#rail-track').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]'); if (!b) return;
    const li = b.closest('.card'), i = +li.dataset.i;
    revealRail();
    if (i !== portfolio.index && b.classList.contains('card__media')) { portfolio.index = i; updateRail(true); return; } // соседняя — к центру
    openProject(b.dataset.open, b);
  });
  addEventListener('resize', () => { if (portfolio.data) { railGesture.reset(); updateRail(false, 0); } });
})();

// Раскрытие первого кадра за кромкой (3D → портфолио)
function revealRail() { if (!portfolio.revealed) { portfolio.revealed = true; $('#reel-view').style.setProperty('--reveal', 'none'); } }
stage.on((st, kind) => {
  const view = $('#reel-view');
  if (portfolio.revealed || RM()) { view.style.setProperty('--reveal', 'none'); return; }
  const p = st.p[1] ?? 0;
  if (p >= 1) { revealRail(); return; }
  const r = view.getBoundingClientRect();
  let left;
  if (st.active === 1 && st.edgePx != null) left = clamp(st.edgePx - r.left, 0, r.width);
  else left = p <= 0 ? r.width : 0;
  view.style.setProperty('--reveal', `inset(-40px -40px -40px ${left.toFixed(0)}px)`);
});
$('#rail-prev').addEventListener('focus', revealRail);
$('#rail-next').addEventListener('focus', revealRail);

/* =====================================================================
   4. Карточка проекта
   ===================================================================== */
const pj = { dlg: $('#project'), id: null, i: 0, opener: null, pushed: false, photos: [] };

function openProject(id, opener, fromUrl) {
  const rec = portfolio.byId.get(id);
  if (!rec) { showNotice('Проект недоступен. Посмотрите другие работы.'); return; }
  pj.id = id; pj.i = 0; pj.opener = opener || null; pj.photos = rec.project.photos;
  if (rec.cat === portfolio.cat && worksPanel.open) {          // открыт соседний проект — после закрытия вернёмся к нему
    const k = currentProjects().findIndex((p) => p.id === id);
    if (k >= 0 && k !== portfolio.index) { portfolio.index = k; updateRail(false, 0); }
  }
  if (rec.cat !== portfolio.cat || !worksPanel.open) {
    const idx = portfolio.data.categories.find((c) => c.id === rec.cat).projects.findIndex((p) => p.id === id);
    const ci = portfolio.data.categories.findIndex((c) => c.id === rec.cat);
    reel.setIndex(ci, true);
    openCategory(rec.cat, reel.centerCard(), { index: Math.max(0, idx), silentFocus: true });
  }
  $('#pj-cat').textContent = rec.label;
  $('#project-title').textContent = rec.project.title;
  $('#pj-desc').textContent = rec.project.description;
  $('#pj-choose').textContent = CTA_LABEL[rec.cat];
  const stageEl = $('#pj-stage');
  stageEl.innerHTML = pj.photos.map((ph, k) => `<div class="pj__slide" data-k="${k}"><img src="${photoSrc(ph)}" alt="${altFor(rec.project, k, rec.cat)}" decoding="async" ${k > 1 ? 'loading="lazy"' : ''}></div>`).join('');
  $$('img', stageEl).forEach((img) => img.addEventListener('error', () => {
    const slide = img.parentElement, k = +slide.dataset.k;
    slide.innerHTML = `<div class="pj__fail"><p>Фото не загрузилось</p>${k < pj.photos.length - 1 ? '<button type="button" class="btn btn--line">Следующее фото</button>' : ''}</div>`;
    $('button', slide)?.addEventListener('click', () => pjGo(k + 1));
  }, { once: true }));
  $('#pj-thumbs').innerHTML = pj.photos.length > 1 ? pj.photos.map((ph, k) => `<button type="button" data-k="${k}" aria-label="Фото ${k + 1}"><img src="${photoSrc(ph, 'm')}" alt="" loading="lazy"></button>`).join('') : '';
  stageEl.scrollLeft = 0;
  pjUpdate();
  if (!fromUrl) {
    const url = new URL(location.href); url.searchParams.set('project', id); url.hash = 'works';
    history.pushState({ project: id }, '', url);
    pj.pushed = true;
  } else pj.pushed = false;
  pj.dlg.showModal();
  D.body.style.overflow = 'hidden';
  animateOpen(opener);
  setTimeout(() => $('#pj-choose').focus({ preventScroll: true }), 0);
  setTimeout(() => $(isMobile() ? '.pj__back' : '#project-title', pj.dlg)?.focus?.({ preventScroll: true }), 0);
}
function animateOpen(opener) {
  if (RM() || !pj.dlg.animate) return;
  if (isMobile()) {
    pj.dlg.animate([{ transform: 'translateY(18px)', opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.22,.75,.25,1)' });
    return;
  }
  const from = opener?.closest('.card')?.querySelector('.card__media')?.getBoundingClientRect();
  const to = $('.pj__media', pj.dlg).getBoundingClientRect();
  if (from && to.width) {
    const sx = from.width / to.width, sy = from.height / to.height;
    $('.pj__media', pj.dlg).animate([
      { transformOrigin: '0 0', transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${sx},${sy})` },
      { transformOrigin: '0 0', transform: 'none' }
    ], { duration: 360, easing: 'cubic-bezier(.22,.75,.25,1)' });
  }
  pj.dlg.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
}
function pjUpdate() {
  const n = pj.photos.length;
  $('#pj-count').textContent = n > 1 ? `${pj.i + 1} / ${n}` : '';
  $('#pj-prev').hidden = $('#pj-next').hidden = n < 2;
  $('#pj-prev').disabled = pj.i <= 0;
  $('#pj-next').disabled = pj.i >= n - 1;
  $$('#pj-thumbs button').forEach((b) => b.setAttribute('aria-current', String(+b.dataset.k === pj.i)));
  const nx = $(`#pj-stage .pj__slide[data-k="${pj.i + 1}"] img`); if (nx) nx.loading = 'eager';
}
function pjGo(k) {
  k = clamp(k, 0, pj.photos.length - 1);
  pj.i = k;
  const st = $('#pj-stage');
  st.scrollTo({ left: k * st.clientWidth, behavior: RM() ? 'auto' : 'smooth' });
  pjUpdate();
}
$('#pj-prev').addEventListener('click', () => pjGo(pj.i - 1));
$('#pj-next').addEventListener('click', () => pjGo(pj.i + 1));
$('#pj-thumbs').addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (b) pjGo(+b.dataset.k); });
$('#pj-stage').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); pjGo(pj.i - 1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); pjGo(pj.i + 1); }
});
(() => { let t; $('#pj-stage').addEventListener('scroll', (e) => { clearTimeout(t); t = setTimeout(() => { const st = e.target; const k = Math.round(st.scrollLeft / st.clientWidth); if (k !== pj.i) { pj.i = k; pjUpdate(); } }, 80); }, { passive: true }); })();

function closeProject(viaHistory) {
  if (!pj.dlg.open) return;
  pj.dlg.close();
  D.body.style.overflow = '';
  if (!viaHistory) {
    if (pj.pushed) { pj.pushed = false; history.back(); }
    else { const url = new URL(location.href); url.searchParams.delete('project'); history.replaceState(null, '', url); }
  }
  const back = pj.opener && D.contains(pj.opener) ? pj.opener : $(`#rail-track .card[data-id="${pj.id}"] .card__open`);
  setTimeout(() => back?.focus({ preventScroll: true }), 0);
}
pj.dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeProject(); });
pj.dlg.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeProject(); else if (e.target === pj.dlg) closeProject(); });
addEventListener('popstate', () => {
  const id = new URL(location.href).searchParams.get('project');
  if (pj.dlg.open && id !== pj.id) { pj.pushed = false; closeProject(true); }
  else if (!pj.dlg.open && id) openProject(id, null, true);
});
function openFromUrl() {
  const id = Q.get('project');
  if (!id) return;
  revealRail();
  if (!portfolio.byId.has(id)) {
    showNotice('Проект недоступен. Посмотрите другие работы.');
    $('#works').scrollIntoView();
    return;
  }
  openProject(id, null, true);
  $('#works-panel').scrollIntoView({ block: 'start' });
}
function showNotice(text) { const n = $('#works-notice'); n.textContent = text; n.hidden = false; setTimeout(() => { n.hidden = true; }, 7000); }

$('#pj-choose').addEventListener('click', () => {
  const rec = portfolio.byId.get(pj.id); if (!rec) return;
  const photo = photoSrc(rec.project.cover || rec.project.photos[0], 'm');
  closeProject();
  // история: после back() вернуть якорь конфигуратора
  setTimeout(() => {
    cfg.setReference(rec);
    goToConfigurator(() => arriveAnimation(photo));
  }, pj.pushed ? 0 : 30);
});

function arriveAnimation(photo) {
  const pv = $('#preview'), img = $('#preview-ref');
  if (RM()) return;
  img.src = photo; img.hidden = false;
  pv.classList.remove('arrive');
  const dur = isMobile() ? 250 : 440;
  img.style.animationDuration = dur + 'ms';
  // запуск после прихода к разделу
  const start = () => { void pv.offsetWidth; pv.classList.add('arrive'); setTimeout(() => { img.hidden = true; pv.classList.remove('arrive'); }, dur + 40); };
  setTimeout(start, 420);
  // фокус в форме снимает анимацию
  $('#cfg').addEventListener('focusin', () => { img.hidden = true; pv.classList.remove('arrive'); }, { once: true });
}

/* =====================================================================
   5. Конфигуратор и расчёт
   ===================================================================== */
const TYPE_LABEL = { kitchen: 'кухню', wardrobe: 'шкаф', hallway: 'прихожую', other: 'мебель' };
const TYPE_NAME = { kitchen: 'Кухня', wardrobe: 'Шкаф', hallway: 'Прихожая', other: 'Другая мебель' };
const LAYOUT = { straight: { name: 'прямая', walls: 1 }, corner: { name: 'угловая', walls: 2 }, u: { name: 'П-образная', walls: 3 } };
const COLORS = { oak: 'дуб', light: 'светлый', olive: 'олива', graphite: 'графит' };
const MATERIALS_DEMO = [['', 'Выберите материал'], ['chipboard', 'ЛДСП'], ['mdf', 'МДФ'], ['veneer', 'Шпон'], ['discuss', 'Материал обсудим']];
const MATERIALS_LIVE = [['', 'Выберите материал'], ['discuss', 'Материал обсудим']];
const MAT_NAME = { chipboard: 'ЛДСП', mdf: 'МДФ', veneer: 'шпон', discuss: 'обсудим' };
const DRAFT_KEY = 'mebel-draft';
const SCHEMA = 1;

const cfg = (() => {
  const form = $('#cfg');
  let pricing = null, assets = null;
  const s = {
    type: 'kitchen', storageKind: 'wardrobe', layout: 'straight', unknown: false,
    wall1: '', wall2: '', wall3: '', width: '', depth: '', height: '', otherDesc: '', otherSize: '',
    color: 'oak', customColor: '', material: '', drawers: '', softClose: false, lighting: false,
    ref: null, comment: ''
  };
  const touched = new Set();
  let memStore = null;

  // --- хранение черновика
  function save() {
    const data = JSON.stringify({ v: SCHEMA, s });
    try { localStorage.setItem(DRAFT_KEY, data); } catch { memStore = data; }
  }
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(DRAFT_KEY); } catch { raw = memStore; }
    if (!raw) return;
    try { const d = JSON.parse(raw); if (d.v === SCHEMA && d.s) Object.assign(s, d.s); } catch {}
    if (s.ref && !portfolio.byId.size) { /* проверим после загрузки портфолио */ }
  }

  // --- парсинг и проверка
  function parseM(v) {
    v = String(v || '').trim().replace(/\s+/g, '').replace(',', '.');
    if (!v) return { empty: true };
    if (!/^\d+(\.\d+)?$/.test(v)) return { bad: 'Введите число в метрах, например 2,8' };
    const mm = Math.round(parseFloat(v) * 1000);
    return { mm };
  }
  const RANGES = {
    wall: [400, 15000, 'Длина стены — от 0,4 до 15 м'],
    width: [300, 10000, 'Ширина — от 0,3 до 10 м'],
    depth: [250, 1200, 'Глубина — от 0,25 до 1,2 м'],
    height: [500, 4000, 'Высота — от 0,5 до 4 м']
  };
  function checkLen(val, key, required) {
    const r = parseM(val);
    if (r.empty) return required ? { err: 'Укажите размер или отметьте «Пока не знаю размеры»' } : { mm: null };
    if (r.bad) return { err: r.bad };
    const [lo, hi, msg] = RANGES[key];
    if (r.mm < lo || r.mm > hi) return { err: msg };
    return { mm: r.mm };
  }
  function wallsCount() { return LAYOUT[s.layout].walls; }
  function validate() {
    const errs = {};
    if (!s.unknown) {
      if (s.type === 'kitchen') {
        for (let k = 1; k <= wallsCount(); k++) { const r = checkLen(s['wall' + k], 'wall', true); if (r.err) errs['wall' + k] = r.err; }
      } else if (s.type === 'wardrobe' || s.type === 'hallway') {
        const w = checkLen(s.width, 'width', true); if (w.err) errs.width = w.err;
        const d = checkLen(s.depth, 'depth', false); if (d.err) errs.depth = d.err;
        const h = checkLen(s.height, 'height', false); if (h.err) errs.height = h.err;
      }
    }
    if (s.drawers !== '' && s.drawers != null) {
      const v = String(s.drawers).trim();
      if (!/^\d+$/.test(v) || +v > 12) errs.drawers = 'Целое число от 0 до 12';
    }
    return errs;
  }

  // --- расчёт (копейки, миллиметры)
  const lineKop = (mm, ratePerM) => Math.floor((mm * ratePerM + 500) / 1000); // половина вверх
  function estimate() {
    const errs = validate();
    const out = { lines: [], unknown: [], total: null, partial: false, status: 'ok', test: false, errs };
    const P = CFG.mode === 'demo' ? pricing : null;
    out.test = !!P;
    if (s.unknown) { out.status = 'no-size'; return out; }
    if (Object.keys(errs).some((k) => k !== 'drawers') || (s.type === 'kitchen' && !s['wall1'])) { out.status = 'need-size'; return out; }
    if (s.type === 'other') { out.status = 'no-price'; return out; }
    const drawers = s.drawers === '' ? 0 : +s.drawers || 0;
    if (s.type === 'kitchen') {
      let mm = 0; for (let k = 1; k <= wallsCount(); k++) mm += parseM(s['wall' + k]).mm;
      const K = P?.kitchens;
      const m = (mm / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 3 });
      if (!K || K.basePerMeter == null) { out.status = 'no-price'; return out; }
      out.lines.push({ label: `Корпус и фасады, ${m} м`, kop: lineKop(mm, K.basePerMeter) });
      if (!s.material) { out.status = 'need-material'; }
      else if (s.material === 'discuss' || K.facePerMeter?.[s.material] == null) out.unknown.push('Отделка фасадов — уточним');
      else out.lines.push({ label: `Отделка: ${MAT_NAME[s.material]}, ${m} м`, kop: lineKop(mm, K.facePerMeter[s.material]) });
      const O = K.options || {};
      if (s.softClose) O.softClose == null ? out.unknown.push('Доводчики') : out.lines.push({ label: 'Доводчики', kop: O.softClose });
      if (s.lighting) O.lighting == null ? out.unknown.push('Подсветка') : out.lines.push({ label: 'Подсветка', kop: O.lighting });
      if (drawers) O.extraDrawerEach == null ? out.unknown.push('Дополнительные ящики') : out.lines.push({ label: `Дополнительные ящики, ${drawers} шт.`, kop: drawers * O.extraDrawerEach });
      if (layoutNeedsCorner()) out.unknown.push('Правила расчёта углов — по тарифу компании');
    } else {
      const rate = s.type === 'hallway' ? P?.hallways?.basePerMeterWidth : P?.wardrobes?.basePerMeterWidth;
      if (rate == null) { out.status = 'no-price'; return out; }
      const mm = parseM(s.width).mm;
      out.lines.push({ label: `Базовое изделие, ширина ${(mm / 1000).toLocaleString('ru-RU')} м`, kop: lineKop(mm, rate) });
      if (!s.material) out.status = 'need-material';
      else out.unknown.push('Отделка фасадов — уточним');
      if (s.softClose) out.unknown.push('Доводчики');
      if (s.lighting) out.unknown.push('Подсветка');
      if (drawers) out.unknown.push('Дополнительные ящики');
    }
    if (s.color === 'custom') out.unknown.push('Нестандартный цвет');
    out.total = out.lines.reduce((a, l) => a + l.kop, 0);
    out.partial = out.unknown.length > 0;
    return out;
  }
  function layoutNeedsCorner() { return s.type === 'kitchen' && s.layout !== 'straight'; }
  const fmt = (kop) => {
    const rub = kop / 100;
    return new Intl.NumberFormat('ru-RU', { minimumFractionDigits: Number.isInteger(rub) ? 0 : 2, maximumFractionDigits: 2 }).format(rub) + ' ₽';
  };

  // --- сообщение
  function sizesText() {
    if (s.unknown) return 'размеры пока неизвестны';
    if (s.type === 'kitchen') {
      const ws = []; for (let k = 1; k <= wallsCount(); k++) { const r = parseM(s['wall' + k]); if (r.mm) ws.push(String(r.mm / 1000).replace('.', ',')); }
      return `${LAYOUT[s.layout].name}${ws.length ? ', ' + ws.join(' + ') + ' м' : ''}`;
    }
    if (s.type === 'other') return s.otherSize.trim();
    const part = (label, v) => { const r = parseM(v); return r.mm ? `${label} ${String(r.mm / 1000).replace('.', ',')} м` : ''; };
    return [part('ширина', s.width), part('глубина', s.depth), part('высота', s.height)].filter(Boolean).join(', ');
  }
  function typeText() {
    if (s.type === 'wardrobe') return s.storageKind === 'walkin' ? 'гардеробную' : 'шкаф';
    if (s.type === 'other') return 'мебель по индивидуальному запросу';
    return TYPE_LABEL[s.type];
  }
  function colorText() { return s.color === 'custom' ? (s.customColor.trim() || 'другой цвет') : COLORS[s.color]; }
  function message(est) {
    const lines = [`Здравствуйте! Хочу рассчитать ${typeText()}.`];
    if (s.type === 'other' && s.otherDesc.trim()) lines.push(`Задача: ${s.otherDesc.trim()}.`);
    const sz = sizesText(); if (sz) lines.push(`Планировка и размеры: ${sz}.`);
    const fin = [s.material && s.material !== 'discuss' ? MAT_NAME[s.material] : (s.material === 'discuss' ? 'материал обсудим' : ''), colorText() ? `цвет ${colorText()}` : ''].filter(Boolean).join(', ');
    if (fin) lines.push(`Отделка: ${fin}.`);
    const opts = [s.softClose && 'доводчики', s.lighting && 'подсветка', (+s.drawers > 0) && `дополнительные ящики: ${+s.drawers}`].filter(Boolean);
    if (opts.length) lines.push(`Опции: ${opts.join(', ')}.`);
    if (s.ref) {
      const url = CFG.publicUrl ? `${CFG.publicUrl.replace(/\/?$/, '/')}?project=${s.ref.id}#works` : '';
      lines.push(`Пример из портфолио: «${s.ref.title}»${url ? ' — ' + url : ''}.`);
    }
    // Тестовая сумма никогда не уходит в сообщение
    const confirmed = CFG.mode !== 'demo' && est.total != null && !est.partial;
    lines.push(`Предварительный расчёт: ${confirmed ? fmt(est.total) : 'уточнить'}.`);
    if (s.comment.trim()) lines.push(`Комментарий: ${s.comment.trim()}`);
    return lines.join('\n');
  }

  // --- отрисовка формы
  function setErr(name, text, show) {
    const input = form.elements[name], el = $('#' + (name === 'otherDesc' ? 'other-desc' : name) + '-err');
    if (!input || !el) return;
    const on = !!text && show;
    input.setAttribute('aria-invalid', String(on));
    el.hidden = !on; el.textContent = on ? text : '';
  }
  function syncForm() {
    form.elements.type.value = s.type;
    $$('.group', form).forEach((g) => { g.hidden = !g.dataset.for.split(' ').includes(s.type); });
    $('[data-wlabel]').textContent = s.type === 'wardrobe' && s.storageKind === 'walkin' ? 'Гардеробная' : 'Шкаф';
    form.elements.layout.value = s.layout;
    const wc = wallsCount();
    $('#walls-more').hidden = wc < 2 || s.type !== 'kitchen';
    $('[data-wall="3"]').hidden = wc < 3;
    $('[data-wall-label]').textContent = wc > 1 ? 'Стена 1, м' : 'Длина стены, м';
    for (const k of ['wall1', 'wall2', 'wall3', 'width', 'depth', 'height', 'otherSize', 'customColor', 'drawers']) if (D.activeElement !== form.elements[k]) form.elements[k].value = s[k] ?? '';
    if (D.activeElement !== form.elements.otherDesc) form.elements.otherDesc.value = s.otherDesc;
    $('#other-desc-count').textContent = `${s.otherDesc.length} / 500`;
    form.elements.unknown.checked = s.unknown;
    $('#unknown-wrap').hidden = s.type === 'other';
    $$('.group[data-for="kitchen"] .input, .group[data-for="wardrobe hallway"] .input', form).forEach((i) => { i.disabled = s.unknown; });
    form.elements.color.value = s.color;
    $('#custom-color-wrap').hidden = s.color !== 'custom';
    form.elements.material.value = s.material;
    form.elements.softClose.checked = s.softClose;
    form.elements.lighting.checked = s.lighting;
    // ориентир
    $('#ref').hidden = !s.ref;
    if (s.ref) $('#ref-title').textContent = s.ref.title;
    // подсказка по типу
    const hint = $('#type-hint');
    if (s.ref && (s.ref.cat === 'bathrooms' || s.ref.cat === 'other') && s.type === 'other') { hint.hidden = false; hint.textContent = 'Для такой мебели готовим индивидуальный запрос.'; }
    else if (s.type === 'wardrobe') { hint.hidden = false; hint.textContent = s.storageKind === 'walkin' ? 'Гардеробная: укажите ширину стены или зоны хранения.' : 'Шкаф: ширина, глубина и высота проёма.'; }
    else hint.hidden = true;
    updatePreview();
    renderErrors(false);
    renderTotal();
  }
  function renderErrors(all) {
    const errs = validate();
    for (const k of ['wall1', 'wall2', 'wall3', 'width', 'depth', 'height', 'drawers']) setErr(k, errs[k], all || touched.has(k));
    return errs;
  }
  let liveT;
  function renderTotal() {
    const est = estimate();
    const sum = $('#total-sum'), label = $('#total-label'), note = $('#total-note');
    sum.classList.remove('has-sum');
    $('#test-badge').hidden = true; note.hidden = true; label.textContent = 'Предварительный итог';
    let text;
    if (est.status === 'no-size') text = s.type === 'other' ? 'Стоимость уточним по вашим параметрам' : 'Без размеров — подготовим запрос на расчёт';
    else if (est.status === 'need-size') text = s.type === 'other' ? 'Опишите задачу — подготовим запрос' : 'Укажите размеры и материал';
    else if (est.status === 'no-price') text = 'Стоимость уточним по вашим параметрам';
    else if (est.status === 'need-material') text = 'Выберите материал фасадов';
    else {
      text = fmt(est.total); sum.classList.add('has-sum');
      if (est.partial) label.textContent = 'Сумма известных позиций';
      $('#test-badge').hidden = !est.test; note.hidden = false;
    }
    // озвучка после паузы ввода
    sum.setAttribute('aria-live', 'off');
    sum.textContent = text;
    clearTimeout(liveT);
    liveT = setTimeout(() => { sum.setAttribute('aria-live', 'polite'); sum.textContent = text + ' '; sum.textContent = text; }, 900);
  }
  // Превью: тип × цвет × подсветка. Показываем кадр только после декодирования и сверки с актуальным запросом
  let prevColor = 'oak', previewReq = 0, liveP = 0;
  const COLOR_TITLE = { oak: 'Дуб', light: 'Светлый', olive: 'Олива', graphite: 'Графит' };
  function previewSrc(type, color, light) {
    const v = assets?.configurator?.[type]?.variants?.[color]?.[light ? 'on' : 'off'];
    return v ? `img/revision-01/${v}` : `img/revision-01/configurator/${type}-${color}-${light ? 'on' : 'off'}.webp`;
  }
  function updatePreview() {
    if (s.color !== 'custom') prevColor = s.color;
    const c = s.color === 'custom' ? prevColor : s.color;
    const type = s.type, light = !!s.lighting;
    const typeName = assets?.configurator?.[type]?.label || TYPE_NAME[type];
    const note = `Пример отделки · ${typeName} · ${s.color === 'custom' ? 'Другой цвет обсудим' : COLOR_TITLE[c]} · Подсветка ${light ? 'включена' : 'выключена'}`;
    const lh = $('#light-hint');
    const ld = assets?.configurator?.[type]?.lightDescription;
    lh.hidden = !light || !ld; if (ld) lh.textContent = `Подсветка: ${ld.charAt(0).toLowerCase() + ld.slice(1)}`;
    const imgs = $$('.preview__img'), on = imgs.find((i) => i.classList.contains('is-on'));
    const src = previewSrc(type, c, light);
    const noteEl = $('#preview-note');
    const done = () => {
      noteEl.textContent = note; noteEl.classList.remove('is-error');
      clearTimeout(liveP); liveP = setTimeout(() => { $('#preview-live').textContent = note.replace('Пример отделки · ', 'Превью: '); }, 700);
    };
    if (on && on.getAttribute('src') === src) { done(); return; }
    const req = ++previewReq;
    const off = imgs.find((i) => i !== on);
    const probe = new Image();
    probe.src = src;
    (probe.decode ? probe.decode() : new Promise((res, rej) => { probe.onload = res; probe.onerror = rej; }))
      .then(() => {
        if (req !== previewReq) return;                    // пришёл устаревший кадр — не показываем
        off.src = src;
        off.alt = `${note.replace(' · ', ': ')}`;
        on.alt = '';
        requestAnimationFrame(() => { if (req !== previewReq) return; on?.classList.remove('is-on'); off.classList.add('is-on'); });
        done();
      })
      .catch(() => {
        if (req !== previewReq) return;
        noteEl.textContent = 'Изображение примера не загрузилось — показан предыдущий вариант. Параметры формы сохранены.';
        noteEl.classList.add('is-error');
      });
  }

  // Доводчик: одно воспроизведение на осознанное включение
  let scBlob = null, scUrl = '';
  async function playSoftClose() {
    const box = $('#softclose'), img = $('#softclose-img');
    box.hidden = false;
    if (RM()) { img.src = 'img/revision-01/assembly/soft-close-poster.webp'; return; }
    try {
      if (!scBlob) scBlob = await (await fetch('img/revision-01/assembly/soft-close-once.webp')).blob();
      if (!s.softClose) return;
      if (scUrl) URL.revokeObjectURL(scUrl);
      scUrl = URL.createObjectURL(scBlob);               // новый адрес — анимация начинается сначала
      img.src = scUrl;
    } catch { img.src = 'img/revision-01/assembly/soft-close-poster.webp'; }
  }
  function hideSoftClose() { $('#softclose').hidden = true; }
  new IntersectionObserver((ents) => { for (const en of ents) if (!en.isIntersecting) hideSoftClose(); }, { threshold: 0 }).observe($('#configure'));

  // --- события
  form.addEventListener('input', (e) => {
    const t = e.target, n = t.name; if (!n) return;
    if (t.type === 'checkbox') s[n] = t.checked;
    else if (t.type === 'radio') s[n] = t.value;
    else s[n] = t.value;
    if (n === 'type') { s.ref && mapType(s.ref.cat) !== s.type && null; }
    if (n === 'type' && s.type === 'wardrobe' && (!s.ref || s.ref.cat !== 'storage')) s.storageKind = 'wardrobe';
    if (n === 'otherDesc') $('#other-desc-count').textContent = `${s.otherDesc.length} / 500`;
    if (['type', 'layout', 'unknown', 'color'].includes(n)) syncForm();
    else { renderErrors(false); renderTotal(); }
    if (n === 'lighting') updatePreview();
    if (n === 'softClose') { if (t.checked) playSoftClose(); else hideSoftClose(); }
    save();
  });
  form.addEventListener('change', (e) => { if (e.target.type === 'select-one') { s[e.target.name] = e.target.value; syncForm(); save(); } });
  form.addEventListener('focusout', (e) => { const n = e.target.name; if (n && e.target.classList.contains('input')) { touched.add(n); renderErrors(false); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = renderErrors(true);
    const keys = Object.keys(errs);
    if (keys.length) { form.elements[keys[0]].focus(); return; }
    if (s.type === 'kitchen' && !s.unknown && !s.wall1) { form.elements.wall1.focus(); return; }
    openSummary();
  });
  $('#ref-remove').addEventListener('click', () => { s.ref = null; save(); syncForm(); form.elements.type[0].focus(); });
  $('#reset').addEventListener('click', () => { $('#reset').hidden = true; $('#reset-ask').hidden = false; $('#reset-no').focus(); });
  $('#reset-no').addEventListener('click', () => { $('#reset').hidden = false; $('#reset-ask').hidden = true; $('#reset').focus(); });
  $('#reset-yes').addEventListener('click', () => {
    hideSoftClose();
    Object.assign(s, { type: 'kitchen', storageKind: 'wardrobe', layout: 'straight', unknown: false, wall1: '', wall2: '', wall3: '', width: '', depth: '', height: '', otherDesc: '', otherSize: '', color: 'oak', customColor: '', material: '', drawers: '', softClose: false, lighting: false, ref: null, comment: '' });
    touched.clear();
    try { localStorage.removeItem(DRAFT_KEY); } catch { memStore = null; }
    $('#reset').hidden = false; $('#reset-ask').hidden = true;
    syncForm(); $('#reset').focus();
  });

  function mapType(cat) { return { kitchens: 'kitchen', hallways: 'hallway', wardrobes: 'wardrobe', storage: 'wardrobe', bathrooms: 'other', other: 'other' }[cat] || 'kitchen'; }
  function setReference(rec) {
    const t = mapType(rec.cat);
    s.ref = { id: rec.project.id, title: rec.project.title, cat: rec.cat };
    s.type = t; // поля других типов остаются в черновике, цвет и отделка сохраняются
    if (t === 'wardrobe') s.storageKind = rec.cat === 'storage' ? 'walkin' : 'wardrobe';
    save(); syncForm();
  }

  async function init() {
    if (CFG.mode === 'demo') {
      try { pricing = await (await fetch('data/pricing-demo.json')).json(); } catch { pricing = null; }
    }
    try { assets = await (await fetch('img/revision-01/assets.json')).json(); } catch { assets = null; }
    const mats = CFG.mode === 'demo' ? MATERIALS_DEMO : MATERIALS_LIVE;
    form.elements.material.innerHTML = mats.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
    load();
    if (s.material && !mats.some(([v]) => v === s.material)) s.material = '';
    syncForm();
  }
  return { init, setReference, estimate, message, s, fmt, sizesText, typeText, colorText, syncForm, validateRefs() { if (s.ref && !portfolio.byId.has(s.ref.id)) { s.ref = null; syncForm(); } } };
})();

/* =====================================================================
   6. Сводка, WhatsApp, копирование
   ===================================================================== */
const sm = { dlg: $('#summary'), opener: null };
function openSummary(opener) {
  sm.opener = opener || D.activeElement;
  const s = cfg.s, est = cfg.estimate();
  const rows = [['Мебель', s.type === 'wardrobe' && s.storageKind === 'walkin' ? 'Гардеробная' : TYPE_NAME[s.type]]];
  if (s.type === 'other' && s.otherDesc.trim()) rows.push(['Задача', s.otherDesc.trim()]);
  const sz = cfg.sizesText(); rows.push(['Размеры', sz || 'не указаны']);
  rows.push(['Цвет', cfg.colorText()]);
  rows.push(['Материал', s.material ? MAT_NAME[s.material] : 'не выбран']);
  const opts = [s.softClose && 'доводчики', s.lighting && 'подсветка', (+s.drawers > 0) && `ящики: ${+s.drawers}`].filter(Boolean);
  if (opts.length) rows.push(['Опции', opts.join(', ')]);
  if (s.ref) rows.push(['Ориентир', `«${s.ref.title}»`]);
  $('#sm-params').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  let calc = '';
  if (est.total != null && est.status === 'ok') {
    calc += est.lines.map((l) => `<div class="ln"><span>${esc(l.label)}</span><span>${cfg.fmt(l.kop)}</span></div>`).join('');
    calc += `<div class="ln ln--total"><span>${est.partial ? 'Сумма известных позиций' : 'Итого'}${est.test ? ' <span class="badge">Тестовый тариф</span>' : ''}</span><span>${cfg.fmt(est.total)}</span></div>`;
    if (est.unknown.length) calc += `<p class="note">Требуют уточнения:</p><ul>${est.unknown.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>`;
    calc += `<p class="note">Предварительный расчёт. Итог зависит от согласованной комплектации.${est.test ? ' Ставки демонстрационные, в сообщение сумма не попадает.' : ''}</p>`;
  } else {
    const why = est.status === 'need-material' ? 'Выберите материал, чтобы увидеть предварительную сумму. Можно отправить запрос и так.' : 'Стоимость уточним по вашим параметрам.';
    calc = `<p>${why}</p>`;
  }
  $('#sm-calc').innerHTML = calc;
  $('#sm-comment').value = s.comment;
  $('#sm-status').textContent = '';
  $('#sm-status').dataset.kind = '';
  refreshMessage();
  sm.dlg.showModal();
  D.body.style.overflow = 'hidden';
  if (!RM()) sm.dlg.animate?.([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.22,.75,.25,1)' });
  setTimeout(() => $('#sm-wa').focus({ preventScroll: true }), 0);
}
function refreshMessage() {
  const text = cfg.message(cfg.estimate());
  $('#sm-text').value = text;
  const wa = $('#sm-wa');
  const num = String(CFG.whatsapp || '').replace(/\D/g, '');
  if (num) { wa.href = `https://wa.me/${num}?text=${encodeURIComponent(text)}`; wa.textContent = 'Открыть WhatsApp'; wa.hidden = false; }
  else if (CFG.mode === 'demo') { wa.href = `https://wa.me/?text=${encodeURIComponent(text)}`; wa.textContent = 'Открыть WhatsApp'; wa.hidden = false; }
  else wa.hidden = true;
  const st = $('#sm-status');
  if (!num) st.dataset.base = 'Контакт будет добавлен после подтверждения. Сейчас WhatsApp откроется с выбором получателя.';
  if (!st.textContent || st.dataset.kind !== 'copy') { st.textContent = st.dataset.base || ''; st.dataset.kind = 'base'; }
}
$('#sm-comment').addEventListener('input', (e) => { cfg.s.comment = e.target.value.slice(0, 500); try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ v: SCHEMA, s: cfg.s })); } catch {} refreshMessage(); });
$('#sm-copy').addEventListener('click', async () => {
  const ta = $('#sm-text'), st = $('#sm-status');
  st.dataset.kind = 'copy';
  try { await navigator.clipboard.writeText(ta.value); st.textContent = 'Сообщение скопировано. Вставьте его в чат.'; }
  catch { ta.focus(); ta.select(); st.textContent = 'Текст выделен — скопируйте его вручную.'; }
});
function closeSummary() { sm.dlg.close(); D.body.style.overflow = ''; setTimeout(() => sm.opener?.focus?.({ preventScroll: true }), 0); }
sm.dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeSummary(); });
sm.dlg.addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target === sm.dlg) closeSummary(); });
$('#contact-cta').addEventListener('click', (e) => openSummary(e.currentTarget));
function esc(t) { return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* =====================================================================
   7. FAQ — раскрытие 190 мс
   ===================================================================== */
$$('.faq details').forEach((d) => {
  const sum = $('summary', d), body = $('.faq__a', d);
  sum.addEventListener('click', (e) => {
    if (RM() || !body.animate) return;
    e.preventDefault();
    if (d.open) {
      const h = body.offsetHeight;
      body.animate([{ height: h + 'px' }, { height: '0px' }], { duration: 190, easing: 'ease-out' }).onfinish = () => { d.open = false; stage.measure(); };
    } else {
      d.open = true;
      const h = body.offsetHeight;
      body.animate([{ height: '0px' }, { height: h + 'px' }], { duration: 190, easing: 'ease-out' }).onfinish = () => stage.measure();
    }
  });
});

/* =====================================================================
   8. 3D-модуль: ленивая загрузка
   ===================================================================== */
(() => {
  const host = $('#module'), sec = $('#construction');
  const [stA, stB] = $$('.module__still', host);
  const FR = ['000', '025', '050', '075', '100'];
  const frameSrc = (i) => `img/revision-01/assembly/module-${isMobile() ? 'mobile' : 'desktop'}-${FR[i]}.webp`;
  // Прогресс сборки: 0, пока верх секции не дошёл до верхнего края окна; дальше run·vh прокрутки до 1
  function progress() {
    const top = sec.getBoundingClientRect().top;      // фактический scrollY, без сглаживания фона
    const run = ASM[isMobile() ? 'm' : 'd'].run * innerHeight;
    return clamp(-top / run);
  }
  function setStills(a) {
    if (RM()) a = 1;
    const k = clamp(a) * 4, i0 = Math.min(3, Math.floor(k)), f = k - i0;
    const w = smooth((f - .3) / .4);                    // короткое смешивание соседних кадров
    const sa = frameSrc(i0), sb = frameSrc(i0 + 1);
    if (stA.getAttribute('src') !== sa) stA.src = sa;
    if (stB.getAttribute('src') !== sb) stB.src = sb;
    stA.style.opacity = a >= 1 ? 0 : 1;
    stB.style.opacity = a >= 1 ? 1 : w.toFixed(3);
  }
  let mod = null, loading = false, visible = false, raf = 0;
  const glOk = (() => { try { const c = D.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  const use3d = !H.classList.contains('no3d') && !RM() && glOk;
  if (!glOk) H.classList.add('gl-fail');
  function update() {
    raf = 0;
    const a = progress();
    setStills(a);
    mod?.setTarget(RM() ? 1 : a, isMobile());
  }
  const kick = () => { cancelAnimationFrame(raf); update(); }; // дёшево: считаем сразу по фактическому scrollY
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  D.fonts?.ready.then(kick);
  update();
  if (!use3d) return;
  const io = new IntersectionObserver((ents) => {
    for (const en of ents) {
      visible = en.isIntersecting;
      if (visible && !mod && !loading) {
        loading = true;
        import('./module3d.js?v=4').then(async (m) => {
          mod = await m.createModule($('.module__gl', host), host, progress(), isMobile());
          H.classList.add('gl-ready');
          mod.setVisible(visible && !D.hidden);
          kick();
        }).catch((err) => { console.warn('3D недоступно', err); H.classList.add('gl-fail'); });
      }
      mod?.setVisible(visible && !D.hidden);
    }
  }, { rootMargin: '80% 0px' });
  io.observe(host);
  D.addEventListener('visibilitychange', () => mod?.setVisible(!D.hidden && visible));
})();

/* =====================================================================
   Запуск
   ===================================================================== */
cfg.init().then(() => initPortfolio()).then(() => cfg.validateRefs()).catch((e) => console.error(e));

// Отладка контрольных кадров: go(1, .5) → переход «3D → портфолио» на 50 %
window.go = (i, p) => {
  const secs = $$('[data-sec]');
  const L = stage.lens()[i];
  const top = secs[i + 1].getBoundingClientRect().top + scrollY;
  const y = top - innerHeight * .88 + p * L;
  scrollTo({ top: y, behavior: 'instant' });
  stage.snap();
};
window.__stage = stage; // только для проверки в консоли
// Отладка сборки: asm(.5) → середина сборки шкафа (0 — верх секции у верха окна)
window.asm = (a) => {
  const sec = $('#construction');
  const top = sec.getBoundingClientRect().top + scrollY;
  scrollTo({ top: top + a * ASM[isMobile() ? 'm' : 'd'].run * innerHeight, behavior: 'instant' });
  stage.snap();
};
