// Шесть переходов, привязанных к обычной прокрутке (05-MOTION-SPEC.md).
// Прогресс каждого перехода — чистая функция scrollY: без таймеров, без scroll lock,
// без доигрывания. Обратная прокрутка зеркальна. Все слои aria-hidden и pointer-events: none.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => t * t * (3 - 2 * t);
const prog = (s, start, end) => clamp((s - start) / (end - start));
/** Кусочно-линейная интерполяция по ключам [[p, v], …]. */
const keys = (k, p) => {
  if (p <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (p <= k[i][0]) return lerp(k[i - 1][1], k[i][1], (p - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
  return k[k.length - 1][1];
};

export function initMotion() {
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const mqMobile = matchMedia('(max-width: 767px)');

  const el = {
    heroWrap: $('#hero-wrap'), hero: $('#hero'), chars: [...document.querySelectorAll('.hero-title .ch')],
    approach: $('#approach'), relief: $('#approach-relief'), wall: $('#approach-relief .relief-wall'),
    tile: $('#tile'), tileImg: $('#tile .tile-img'),
    request: $('#request'), mark: $('#fold-mark'),
    services: $('#services'), priceEnd: $('#price-end'),
    calc: $('#calculator'), calcFigure: $('#calc-figure'), stage: $('#figure-stage'), outerArc: $('#outer-arc'),
    reveal: [...document.querySelectorAll('#calculator [data-reveal]')],
    about: $('#about'), aboutMedia: $('#about-media'), aboutImg: $('#about-media img'), aboutBody: $('#about-body'), aboutShade: $('#about-shade'),
    contact: $('#contact'), rise: [...document.querySelectorAll('#contact [data-rise]')],
    fx: $('.fx'), veil: $('#fx-veil'), veilImg: $('#fx-veil img'),
    sheet: $('#fx-sheet'), sheetFront: $('#fx-sheet-front'), sheetFlap: $('#fx-sheet-flap'),
    line: $('#fx-line'), linePath: $('#fx-line-path'),
  };

  /* ---------- T2: та же плитка уходит со стены в слой полёта ---------- */
  // Один и тот же элемент #tile: без копий, без смены src, opacity всегда 1.
  // Переносится в слой координат документа один раз, в той же точке — скачка нет.
  const flat = params.get('no3d') === '1';
  root.dataset.tile = flat ? '2d' : '3d';
  const layer = document.createElement('div');
  layer.className = 'tile-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  /* ---------- измерения ---------- */
  let L = null;
  const docRect = (node) => { const r = node.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };
  function measure() {
    el.chars.forEach((c) => { c.style.transform = ''; });
    L = {
      mobile: mqMobile.matches,
      vw: document.documentElement.clientWidth, vh: innerHeight,
      t1Range: Math.max(1, el.heroWrap.offsetHeight - el.hero.offsetHeight),
      chars: el.chars.map((c) => { const r = c.getBoundingClientRect(); return r.left + r.width / 2; }),
      wall: docRect(el.wall), mark: docRect(el.mark),
      request: docRect(el.request).y, services: docRect(el.services).y,
      priceEnd: docRect(el.priceEnd), calc: docRect(el.calc).y,
      about: docRect(el.about).y, contact: docRect(el.contact).y,
    };
    const fr = docRect(el.calcFigure);
    const sw = el.stage.offsetWidth, sh = el.stage.offsetHeight;
    L.stage = { x: fr.x + (fr.w - sw) / 2, y: fr.y + el.stage.offsetTop, w: sw, h: sh };
    L.tile = measureTile(L);
    L.ranges = measureRanges(L);
  }

  /**
   * T3–T6: каждый переход занимает как можно больше прокрутки — до потолка `cap`
   * экранов, но не раньше конца предыдущего перехода (сцены не накладываются).
   * Конец каждого перехода привязан к верху следующего блока, как раньше.
   */
  function measureRanges({ vh, mobile, services, calc, about, contact, tile }) {
    const gap = 0.02 * vh;
    const fit = (end, cap, prevEnd) => [Math.min(end - 0.3 * vh, Math.max(end - cap * vh, prevEnd + gap)), end];
    const t3 = fit(services - (mobile ? 0.06 : 0.12) * vh, mobile ? 2.0 : 1.8, tile.s1);
    const t4 = fit(calc - (mobile ? 0.08 : 0.06) * vh, mobile ? 2.0 : 1.8, t3[1]);
    // T5 гасит фигуру калькулятора: на компьютере не начинаем, пока калькулятор в работе.
    const t5 = fit(about - (mobile ? 0.05 : 0.04) * vh, mobile ? 1.6 : 0.85, t4[1]);
    const t6 = fit(contact - (mobile ? 0.1 : 0.2) * vh, mobile ? 2.0 : 1.8, t5[1]);
    return { t3, t4, t5, t6 };
  }

  /** Геометрия полёта: старт — исходное место плитки на стене, финиш — якорь .fold-mark. */
  function measureTile({ wall, mark, vw, vh, mobile }) {
    // cover + object-position 50% 54% для кадра 1254×1254, SVG viewBox 490 260 590 585
    const k = Math.max(wall.w, wall.h) / 1254;
    const ox = wall.x + (wall.w - 1254 * k) * 0.5, oy = wall.y + (wall.h - 1254 * k) * 0.54;
    const w0 = 590 * k, h0 = 585 * k;
    const x0 = ox + (490 + 295) * k, y0 = oy + (260 + 292.5) * k;
    const x1 = mark.x + mark.w / 2, y1 = mark.y + mark.h / 2;
    const D = y1 - y0;
    // Участок прокрутки 1.0–1.3 высоты окна; финиш — метка на уровне yEnd экрана.
    let R = clamp(D, vh, 1.3 * vh);
    const yEnd = (mobile ? 0.7 : 0.5) * vh;
    // Старт должен быть целиком в кадре (ниже фиксированной шапки).
    const top = (mobile ? 56 : 60) + 8 + h0 * 0.54;
    const y0screen = yEnd + R - D;
    if (y0screen < top) R = Math.min(Math.max(D, R), R + (top - y0screen));
    const s1 = y1 - yEnd, s0 = s1 - R;
    return {
      w0, h0, x0, y0, x1, y1, s0, s1, scaleEnd: mark.w / w0,
      // одна дуга через свободную область между блоками
      bulgeX: (mobile ? -0.14 : 0.4) * vw, bulgeY: -(mobile ? 0.04 : 0.06) * vh,
      tiltY: flat ? 0 : (mobile ? 4 : 8), tiltX: flat ? 0 : (mobile ? -3 : -5),
      top: (mobile ? 56 : 60) + 8,
    };
  }

  /* ---------- пользователь нажимает в калькуляторе: T5 не двигает фигуру ---------- */
  let pressing = false, frozenT5 = null;
  el.calc.addEventListener('pointerdown', () => { pressing = true; });
  const release = () => { pressing = false; frozenT5 = null; schedule(); };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  // Клавиатурный фокус в спрятанном под тканью hero → вернуть первый экран.
  el.hero.addEventListener('focusin', () => {
    if (L && scrollY > 4 && scrollY < L.t1Range + L.vh) scrollTo({ top: 0, behavior: 'instant' });
  });

  const state = {};
  const setVis = (node, on) => { if (node.__on !== on) { node.style.visibility = on ? 'visible' : 'hidden'; node.__on = on; } };

  function update() {
    if (!L) measure();
    const s = scrollY, { vw, vh, mobile } = L;
    let anyFx = false;

    /* ===== T1 · hero → approach · ткань справа налево ===== */
    const p1 = clamp(s / L.t1Range);
    state.p1 = p1;
    if (p1 <= 0) {
      el.hero.style.webkitMaskImage = ''; el.hero.style.maskImage = ''; el.hero.style.visibility = '';
      setVis(el.veil, false);
      if (state.chars !== 0) { el.chars.forEach((c) => { c.style.transform = ''; c.style.opacity = ''; }); state.chars = 0; }
    } else {
      // Ткань идёт справа налево: передний (левый) край накрывает портрет,
      // за её задней частью открывается новая сцена. Ключевые кадры 0/25/50/75/100 %.
      const vW = Math.max(vw * (mobile ? 1.5 : 0.92), vh * 1.55);
      // доля пути от «за правым краем» до «за левым краем»
      const travel = keys([[0, 0], [0.25, 0.3], [0.5, 0.55], [0.75, 0.8], [1, 1]], p1);
      const left = vw - travel * (vw + vW);
      const seam = left + vW * 0.78; // шов «старая/новая сцена» под задней частью ткани
      // Мягкий шов: маска с растушёвкой вместо жёсткого среза.
      const feather = mobile ? 60 : 140;
      const mask = p1 >= 1 ? 'linear-gradient(90deg, transparent, transparent)'
        : `linear-gradient(90deg, #000 ${seam - feather}px, transparent ${seam}px)`;
      el.hero.style.webkitMaskImage = mask; el.hero.style.maskImage = mask;
      el.hero.style.visibility = p1 >= 1 ? 'hidden' : '';
      const vH = vW * (933 / 1400);
      el.veilImg.style.width = `${vW}px`;
      el.veilImg.style.transform = `translate3d(${left}px, ${-vH / 2}px, 0)`;
      el.veilImg.style.opacity = String(Math.min(smooth(0, 0.06, p1), 1 - smooth(0.58, 0.92, p1)));
      setVis(el.veil, p1 < 1);
      anyFx ||= p1 < 1;
      // Буквы уходят под край по одной: сжатие по горизонтали и ослабление контраста.
      const band = mobile ? 70 : 150;
      el.chars.forEach((c, i) => {
        const k = clamp((L.chars[i] - (left + vW * 0.03 - band)) / band);
        c.style.transform = k > 0 ? `scaleX(${1 - 0.5 * k})` : '';
        c.style.opacity = k > 0 ? String(1 - 0.65 * k) : '';
      });
      state.chars = 1;
    }

    /* ===== T2 · approach → request · та же плитка перелетает ===== */
    // Позиция, масштаб и углы — функции одного p2(scrollY); обратный скролл идёт тем же путём.
    const T = L.tile;
    if (el.tile.parentNode !== layer) {
      el.tile.style.width = `${T.w0}px`;
      layer.appendChild(el.tile);
    }
    if (el.tile.__w !== T.w0) { el.tile.style.width = `${T.w0}px`; el.tile.__w = T.w0; }
    const p2 = prog(s, T.s0, T.s1);
    state.p2 = p2;
    const e2 = ease(p2);                       // C1: спокойный отрыв и мягкая посадка
    const arc = Math.sin(Math.PI * e2);
    let cx = lerp(T.x0, T.x1, e2) + T.bulgeX * arc;
    let cy = lerp(T.y0, T.y1, e2) + T.bulgeY * arc - s;  // экранные координаты
    const bump = Math.sin(Math.PI * clamp(p2 / 0.7)) ** 2;
    const sc = lerp(1, T.scaleEnd, smooth(0.22, 1, p2)) * (1 + 0.07 * bump);  // ≤ 1.07
    const rz = 360 * e2;
    // Плитка в полёте целиком в кадре: мягкое ограничение, на концах пути не действует.
    const rad = rz * Math.PI / 180;
    const half = (T.w0 * sc / 2) * (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad)));
    const wgt = Math.sin(Math.PI * p2);
    if (2 * half + 16 < vw) cx = lerp(cx, clamp(cx, half + 8, vw - half - 8), wgt);
    if (2 * half + T.top + 8 < vh) cy = lerp(cy, clamp(cy, T.top + half, vh - half - 8), wgt);
    el.tile.style.transform = `translate3d(${(cx - T.w0 / 2).toFixed(2)}px, ${(cy + s - T.h0 / 2).toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
    el.tileImg.style.transform = (T.tiltX || T.tiltY)
      ? `perspective(1100px) rotateX(${(T.tiltX * arc).toFixed(3)}deg) rotateY(${(T.tiltY * arc).toFixed(3)}deg) rotateZ(${rz.toFixed(3)}deg)`
      : `rotate(${rz.toFixed(3)}deg)`;
    // Тень только за плиткой: плотная на стене, мягче после отрыва, лёгкая на месте метки.
    const lift = smooth(0, 0.15, p2), land = smooth(0.85, 1, p2);
    const sy = lerp(lerp(4, 22, lift), 9, land), sb = lerp(lerp(5, 28, lift), 11, land), sa = lerp(lerp(0.26, 0.2, lift), 0.18, land);
    el.tile.style.filter = `drop-shadow(0 ${sy.toFixed(1)}px ${sb.toFixed(1)}px rgba(35, 38, 37, ${sa.toFixed(3)}))`;

    /* ===== T3 · request → services · перегиб листа ===== */
    const p3 = prog(s, ...L.ranges.t3);
    state.p3 = p3;
    const on3 = p3 > 0 && p3 < 1;
    setVis(el.sheet, on3);
    if (on3) {
      anyFx = true;
      const e = ease(clamp(p3 / 0.88));
      const xL = lerp(1.08, -0.9, e) * vw;           // линия перегиба (сверху)
      const W = vw * (mobile ? 1.0 : 0.72);
      const skew = vh * 0.14;
      const f = vw * (mobile ? 0.16 : 0.1) * (0.4 + Math.sin(Math.PI * e));
      el.sheetFront.style.clipPath = `polygon(${xL}px 0, ${xL + W}px 0, ${xL + W - skew}px ${vh}px, ${xL - skew}px ${vh}px)`;
      el.sheetFlap.style.clipPath = `polygon(${xL}px 0, ${xL - f}px ${vh * 0.06}px, ${xL - skew - f * 1.25}px ${vh}px, ${xL - skew}px ${vh}px)`;
      el.sheet.style.opacity = String(Math.min(smooth(0, 0.06, p3), 1 - smooth(0.9, 1, p3)));
    }

    /* ===== T4 · services → calculator · линия → контур фигуры ===== */
    const p4 = prog(s, ...L.ranges.t4);
    state.p4 = p4;
    const on4 = p4 > 0 && p4 < 1;
    setVis(el.line, on4);
    if (on4) {
      anyFx = true;
      const N = 72;
      const ln = { x0: L.priceEnd.x, x1: L.priceEnd.x + L.priceEnd.w, y: L.priceEnd.y - s };
      const st = L.stage;
      const cx = st.x + (640 / 1024) * st.w, cy = st.y - s + (772 / 1536) * st.h;
      const rx = (342 / 1024) * st.w, ry = (749 / 1536) * st.h;
      const m = smooth(0.08, 0.72, p4);
      const lift = smooth(0, 0.25, p4);
      const sag = lift * (1 - m) * (mobile ? 24 : 46);
      let d = '';
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const lx = lerp(ln.x0, ln.x1, u), ly = ln.y + Math.sin(Math.PI * u) * sag + lift * 14;
        const th = 2 * Math.PI * (0.6 + 0.91 * u);
        const ex = cx + rx * Math.cos(th), ey = cy + ry * Math.sin(th);
        const loc = ease(clamp((m - u * 0.3) / 0.7));
        d += `${i ? 'L' : 'M'}${lerp(lx, ex, loc).toFixed(1)} ${lerp(ly, ey, loc).toFixed(1)}`;
      }
      el.linePath.setAttribute('d', d);
      el.linePath.style.opacity = String(1 - smooth(0.86, 1, p4));
    }
    el.priceEnd.style.opacity = on4 ? String(1 - smooth(0.02, 0.14, p4)) : '';
    el.outerArc.style.opacity = p4 < 1 ? String(smooth(0.86, 1, p4)) : '';
    const c4 = smooth(0.55, 0.92, p4);
    el.reveal.forEach((n) => {
      n.style.opacity = p4 < 1 ? String(c4) : '';
      n.style.transform = p4 < 1 ? `translate3d(0, ${(1 - c4) * 26}px, 0)` : '';
    });

    /* ===== T5 · calculator → about · от символа к человеку ===== */
    let p5 = prog(s, ...L.ranges.t5);
    if (pressing) { frozenT5 ??= state.p5 ?? p5; p5 = frozenT5; }
    state.p5 = p5;
    const reveal = smooth(0.3, 0.68, p4);
    if (p4 >= 1 && p5 <= 0) {
      el.stage.style.opacity = ''; el.stage.style.transform = '';
    } else {
      const tx = mobile ? 0 : -p5 * vw * 0.24, ty = mobile ? -p5 * vh * 0.1 : 0;
      el.stage.style.opacity = String(reveal * (1 - 0.85 * p5));
      el.stage.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${0.96 + 0.04 * reveal})`;
    }
    const q5 = smooth(0.12, 0.85, p5);
    if (p5 >= 1) { el.aboutMedia.style.clipPath = ''; el.aboutImg.style.transform = ''; }
    else {
      el.aboutMedia.style.clipPath = mobile ? `inset(0 0 ${(1 - q5) * 100}% 0)` : `inset(0 0 0 ${(1 - q5) * 100}%)`;
      el.aboutImg.style.transform = `scale(${1.08 - 0.08 * q5})`;
    }

    /* ===== T6 · about → contact · смена света ===== */
    const p6 = prog(s, ...L.ranges.t6);
    state.p6 = p6;
    const b5 = smooth(0.35, 0.95, p5);
    if (p6 > 0) {
      const e6 = smooth(0, 0.75, p6);
      el.aboutShade.style.visibility = 'visible';
      el.aboutShade.style.opacity = '1';
      el.aboutShade.style.width = '170%';
      el.aboutShade.style.background = 'linear-gradient(90deg, rgba(35,38,37,0) 0%, #232625 36%, #232625 100%)';
      el.aboutShade.style.transform = `translate3d(${lerp(60, -36, e6)}%, 0, 0)`;
      const depth = `scale(${1 - 0.06 * e6})`;
      el.aboutBody.style.transform = depth; el.aboutBody.style.opacity = String(1 - 0.5 * e6);
      el.aboutMedia.style.transform = depth;
    } else {
      el.aboutShade.style.visibility = ''; el.aboutShade.style.opacity = ''; el.aboutShade.style.transform = '';
      el.aboutMedia.style.transform = '';
      el.aboutBody.style.opacity = p5 >= 1 ? '' : String(b5);
      el.aboutBody.style.transform = p5 >= 1 ? '' : `translate3d(${(1 - b5) * 40}px, 0, 0)`;
    }
    const q6 = smooth(0.1, 0.72, p6);
    el.rise.forEach((n, i) => {
      const qi = clamp(q6 * 1.15 - i * 0.15);
      n.style.opacity = p6 >= 1 ? '' : String(0.12 + 0.88 * qi);
      n.style.transform = p6 >= 1 ? '' : `translate3d(0, ${(1 - qi) * 0.35}em, 0)`;
    });

    el.fx.classList.toggle('is-on', anyFx);
    root.dataset.p = [state.p1, state.p2, p3, state.p4, state.p5, state.p6].map((v) => v.toFixed(2)).join(' ');
  }

  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }
  const remeasure = () => { L = null; schedule(); };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', remeasure);
  mqMobile.addEventListener('change', remeasure);
  document.fonts?.ready.then(remeasure);
  addEventListener('load', remeasure);
  new ResizeObserver(remeasure).observe(document.body);
  document.querySelectorAll('img').forEach((img) => { if (!img.complete) img.addEventListener('load', remeasure, { once: true }); });
  measure();
  update();
  window.__motion = { update, measure, state: () => ({ ...state }), get tile() { return root.dataset.tile; }, tileGeom: () => (L ? { ...L.tile } : null) };
}
