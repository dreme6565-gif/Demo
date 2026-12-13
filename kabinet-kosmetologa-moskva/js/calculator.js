import { ZONES, PROCEDURES } from './data.js';

/** Формат «8 700 ₽» (ru-RU, неразрывные пробелы). */
export const formatRub = (n) => `${new Intl.NumberFormat('ru-RU').format(n).replace(/\s/g, ' ')} ₽`;
/** То же, но с обычными пробелами — для текста сообщения. */
export const formatRubPlain = (n) => formatRub(n).replace(/ /g, ' ');

/** Чистая модель калькулятора: зоны и процедуры — множества ID. */
export function createModel() {
  const zones = new Set();
  const procs = new Set();
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());

  return {
    zones, procs,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    toggleZone(id) {
      if (!ZONES.some((z) => z.id === id)) return;
      if (zones.has(id)) {
        zones.delete(id);
        // Снятие зоны удаляет её выбранные процедуры из набора и суммы.
        PROCEDURES.filter((p) => p.zone === id).forEach((p) => procs.delete(p.id));
      } else {
        zones.add(id);
      }
      emit();
    },
    setProcedure(id, on) {
      const p = PROCEDURES.find((x) => x.id === id);
      if (!p || !zones.has(p.zone)) return;
      on ? procs.add(id) : procs.delete(id);
      emit();
    },
    /** Видимые процедуры: порядок лицо → тело → ноги, внутри — порядок прайса. */
    visible() { return PROCEDURES.filter((p) => zones.has(p.zone)); },
    selected() { return PROCEDURES.filter((p) => procs.has(p.id)); },
    total() { return this.selected().reduce((s, p) => s + p.price, 0); },
    zoneTitle() {
      const names = ZONES.filter((z) => zones.has(z.id)).map((z) => z.label);
      return names.length ? names.join(' + ') : '';
    },
  };
}

/** Текст сообщения для WhatsApp. */
export function buildMessage(model, topic) {
  const sel = model.selected();
  const lines = ['Здравствуйте! Хочу уточнить процедуры:'];
  sel.forEach((p) => lines.push(`${p.name} — ${formatRubPlain(p.price)}`));
  lines.push(`Предварительно: ${formatRubPlain(model.total())}.`);
  if (topic) lines.push(`Тема: ${topic}.`);
  lines.push('Подскажите, пожалуйста, доступность и возможное время записи.');
  return lines.join('\n');
}

/** Привязка модели к DOM секции калькулятора. */
export function mountCalculator(root, model, { onWhatsApp }) {
  const list = root.querySelector('#proc-list');
  const empty = root.querySelector('#proc-empty');
  const title = root.querySelector('#list-title');
  const total = root.querySelector('#total');
  const status = root.querySelector('#total-status');
  const waBtn = root.querySelector('#wa-open');

  // Строим все шесть строк один раз и затем только скрываем/показываем — фокус не теряется.
  PROCEDURES.forEach((p) => {
    const li = document.createElement('li');
    li.className = 'proc-item';
    li.dataset.zone = p.zone;
    li.hidden = true;
    li.innerHTML = `<label class="proc-label"><input type="checkbox" value="${p.id}" aria-describedby="price-${p.id}">
      <span class="proc-name">${p.name}</span><span class="proc-price" id="price-${p.id}">${formatRub(p.price)}</span></label>`;
    list.appendChild(li);
  });

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-zone]');
    if (btn && root.contains(btn)) model.toggleZone(btn.dataset.zone);
  });
  list.addEventListener('change', (e) => {
    if (e.target.matches('input[type="checkbox"]')) model.setProcedure(e.target.value, e.target.checked);
  });
  waBtn.addEventListener('click', () => { if (model.procs.size) onWhatsApp(waBtn); });

  // Подсветка контура при наведении/фокусе на кнопку зоны.
  const hint = (zone, on) => root.querySelector(`[data-contour="${zone}"]`)?.classList.toggle('is-hint', on);
  root.querySelectorAll('button[data-zone]').forEach((b) => {
    ['pointerenter', 'focus'].forEach((ev) => b.addEventListener(ev, () => hint(b.dataset.zone, true)));
    ['pointerleave', 'blur'].forEach((ev) => b.addEventListener(ev, () => hint(b.dataset.zone, false)));
  });

  let lastAnnounce = '';
  const render = () => {
    root.querySelectorAll('button[data-zone]').forEach((b) => b.setAttribute('aria-pressed', String(model.zones.has(b.dataset.zone))));
    ZONES.forEach(({ id }) => {
      const on = model.zones.has(id);
      root.querySelector(`[data-contour="${id}"]`)?.classList.toggle('is-on', on);
      root.querySelector(`[data-marker="${id}"]`)?.classList.toggle('is-on', on);
    });
    const hasZone = model.zones.size > 0;
    empty.hidden = hasZone;
    title.textContent = hasZone ? model.zoneTitle() : 'Выберите зону';
    list.querySelectorAll('.proc-item').forEach((li) => {
      li.hidden = !model.zones.has(li.dataset.zone);
      const cb = li.querySelector('input');
      cb.checked = model.procs.has(cb.value);
    });
    const sum = model.total();
    total.textContent = formatRub(sum);
    waBtn.disabled = model.procs.size === 0;
    const n = model.procs.size;
    const announce = `Выбрано процедур: ${n}. Предварительный итог ${formatRub(sum)}.`;
    if (announce !== lastAnnounce) { status.textContent = announce; lastAnnounce = announce; }
    root.dataset.state = JSON.stringify({ zones: [...model.zones], procs: [...model.procs], total: sum });
  };
  model.subscribe(render);
  render();
}
