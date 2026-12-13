import { TOPIC_TEXT, NEUTRAL_MESSAGE, WHATSAPP_NUMBER } from './data.js';
import { createModel, mountCalculator, buildMessage } from './calculator.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Заголовок hero: буквы для перехода T1 (визуальная копия, aria-hidden) ---------- */
$$('[data-split]').forEach((el) => {
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  words.forEach((w, i) => {
    const ws = document.createElement('span');
    ws.className = 'w';
    [...w].forEach((ch) => {
      const c = document.createElement('span');
      c.className = 'ch';
      c.textContent = ch;
      ws.appendChild(c);
    });
    el.appendChild(ws);
    if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
  });
});

/* ---------- Тема запроса ---------- */
const state = { topic: null };
const topicTitle = $('#topic-title');
const topicText = $('#topic-text');
$$('input[name="topic"]').forEach((r) => r.addEventListener('change', () => {
  state.topic = r.value;
  topicTitle.textContent = r.value;
  topicText.textContent = TOPIC_TEXT[r.value] || '';
}));

/* ---------- Мобильное меню ---------- */
const menu = $('#menu');
let menuOpener = null;
const focusables = (root) => $$('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])', root)
  .filter((el) => !el.closest('[hidden]'));

function openMenu(opener) {
  menuOpener = opener;
  menu.hidden = false;
  document.body.style.overflow = 'hidden';
  $$('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
  $('nav a', menu)?.focus();
}
function closeMenu({ restoreFocus = true } = {}) {
  if (menu.hidden) return;
  menu.hidden = true;
  document.body.style.overflow = '';
  $$('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (restoreFocus && menuOpener) menuOpener.focus();
}
$$('[data-menu-open]').forEach((b) => b.addEventListener('click', () => openMenu(b)));
$('[data-menu-close]').addEventListener('click', () => closeMenu());
$$('[data-menu-link]', menu).forEach((a) => a.addEventListener('click', () => closeMenu({ restoreFocus: false })));
menu.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
  if (e.key !== 'Tab') return;
  const f = focusables(menu);
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
matchMedia('(min-width: 768px)').addEventListener('change', (e) => { if (e.matches) closeMenu({ restoreFocus: false }); });

/* ---------- Компактная шапка после первого экрана ---------- */
const minibar = $('#minibar');
const heroWrap = $('#hero-wrap');
const updateMinibar = () => {
  const past = heroWrap.getBoundingClientRect().bottom < 40;
  minibar.classList.toggle('is-on', past);
  minibar.inert = !past;
};
addEventListener('scroll', updateMinibar, { passive: true });
addEventListener('resize', updateMinibar);
updateMinibar();

/* ---------- Предпросмотр WhatsApp ---------- */
const dialog = $('#wa-dialog');
const msgEl = $('#wa-message');
const waLink = $('#wa-continue');
const waStatus = $('#wa-status');
let dialogOpener = null;
let currentMessage = '';

export const waUrl = (text) =>
  `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

function openPreview(text, opener) {
  currentMessage = text;
  dialogOpener = opener;
  msgEl.textContent = text;
  waLink.href = waUrl(text);
  waStatus.textContent = '';
  dialog.showModal();
  dialog.scrollTop = 0;
  waLink.focus();
}
function closePreview() { if (dialog.open) dialog.close(); }
dialog.addEventListener('close', () => { dialogOpener?.focus(); });
dialog.addEventListener('click', (e) => { if (e.target === dialog) closePreview(); }); // клик по подложке
$('[data-wa-close]').addEventListener('click', closePreview);

waLink.addEventListener('click', () => {
  // Второе явное действие: открываем WhatsApp в новой вкладке. Сообщение НЕ отправляется сайтом.
  waStatus.textContent = 'Открываем WhatsApp в новой вкладке. Сообщение ещё не отправлено — проверьте и отправьте его в WhatsApp сами. Если WhatsApp не открылся, скопируйте текст.';
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0;left:0;top:0';
    dialog.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}
$('#wa-copy').addEventListener('click', async () => {
  const ok = await copyText(currentMessage);
  waStatus.textContent = ok ? 'Текст скопирован.' : 'Не удалось скопировать автоматически — выделите текст выше и скопируйте вручную.';
  if (!ok) {
    const sel = getSelection(); const range = document.createRange();
    range.selectNodeContents(msgEl); sel.removeAllRanges(); sel.addRange(range);
  }
});

/* ---------- Калькулятор ---------- */
const model = createModel();
mountCalculator($('#calculator'), model, {
  onWhatsApp: (btn) => openPreview(buildMessage(model, state.topic), btn),
});
$('#contact-open').addEventListener('click', (e) => openPreview(NEUTRAL_MESSAGE, e.currentTarget));

// Для отладки/проверки в консоли.
window.__demo = { model, buildMessage: () => buildMessage(model, state.topic), waUrl };

/* ---------- Движение: подключается только если разрешено ---------- */
if (document.documentElement.classList.contains('motion')) {
  import('./motion.js').then((m) => m.initMotion()).catch((err) => {
    console.warn('Движение отключено из-за ошибки:', err);
    document.documentElement.classList.remove('motion');
  });
}
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());
