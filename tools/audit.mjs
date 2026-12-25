#!/usr/bin/env node
// Run after building: node tools/audit.mjs [--production] [--base-url=https://host/folder/]
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const args = process.argv.slice(2);
const production = args.includes('--production');
const offline = args.includes('--offline');
const csp = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'";
const baseArg = args.find(arg => arg.startsWith('--base-url='))?.slice(11);
const errors = new Set();
const warnings = new Set();
const fail = (file, message) => errors.add(file + ' — ' + message);
const warn = (file, message) => warnings.add(file + ' — ' + message);
const read = file => readFileSync(join(dist, file), 'utf8');
const service = file => /^(?:404(?:\.html|\/index\.html)|izbrannoe\/index\.html)$/i.test(file);
const publicPath = file => file.replace(/(^|\/)index\.html$/i, '$1');

function walk(dir = '') {
  return readdirSync(join(dist, dir), { withFileTypes: true }).flatMap(entry => {
    const path = dir + entry.name;
    return entry.isDirectory() ? walk(path + '/') : entry.isFile() ? [path] : [];
  });
}

function decode(source) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return source.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (match, key) => {
    if (key[0] !== '#') return named[key.toLowerCase()];
    const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : match;
  });
}
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();

// Tokenize generated HTML, keeping quoted > characters intact. Do not scan code or JSON as tags.
function* tags(source) {
  const pattern = /<!--[\s\S]*?-->|<(script|style|title|textarea)\b((?:"[^"]*"|'[^']*'|[^"'>])*)>([\s\S]*?)<\/\1\s*>|<([a-z][\w:.-]*)\b((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;
  for (const match of source.matchAll(pattern)) {
    if (!match[1] && !match[4]) continue;
    const attrs = Object.create(null);
    const attrPattern = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
    for (const [, name, dq, sq, plain] of (match[2] ?? match[5]).matchAll(attrPattern)) {
      attrs[name.toLowerCase()] = decode(dq ?? sq ?? plain ?? '');
    }
    yield { name: (match[1] ?? match[4]).toLowerCase(), attrs, text: match[3] ?? '' };
  }
}

function audit() {
  const files = new Set(walk());
  const pages = Array.from(files).filter(f => /\.html$/i.test(f));
  if (!files.has('index.html')) fail('dist', 'нет index.html');
  if (!files.has('sitemap.xml')) fail('dist', 'нет sitemap.xml');
  const xml = files.has('sitemap.xml') ? read('sitemap.xml').replace(/<!--[\s\S]*?-->/g, '') : '';
  if (!/<urlset\b/i.test(xml) || !/<\/urlset\s*>/i.test(xml)) fail('sitemap.xml', 'ожидается urlset');
  const locations = [];
  for (const [, item] of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url\s*>/gi)) {
    const locs = Array.from(item.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc\s*>/gi));
    if (locs.length !== 1) { fail('sitemap.xml', 'на каждый url требуется один loc'); continue; }
    const raw = decode(locs[0][1].trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1'));
    try {
      const url = new URL(raw);
      if (!/^https?:$/.test(url.protocol) || url.hash || url.search) throw new Error();
      locations.push(url);
    } catch { fail('sitemap.xml', 'некорректный абсолютный адрес ' + raw); }
  }
  if (!locations.length) fail('sitemap.xml', 'нет адресов страниц');
  if ((xml.match(/<url\b/gi) || []).length !== locations.length) fail('sitemap.xml', 'проверьте элементы url и loc');

  // The home URL is the shortest path, regardless of sorting or a GitHub Pages subdirectory.
  const home = [...locations].sort((a, b) => a.pathname.length - b.pathname.length)[0];
  const base = new URL(baseArg || home?.href || 'https://localhost/');
  base.pathname = base.pathname.replace(/\/index\.html$/i, '/').replace(/\/?$/, '/');
  base.search = base.hash = '';
  const prefix = decodeURIComponent(base.pathname);
  const mapped = new Map();
  const ids = new Map();
  const links = [];
  const unique = { title: new Map(), description: new Map() };
  let images = 0;
  let structured = 0;
  let internal = 0;

  function localFile(url, from) {
    let path;
    try { path = decodeURIComponent(url.pathname); }
    catch { fail(from, 'некорректная кодировка пути ' + url.pathname); return; }
    if (!production && path.startsWith('/Demo/zefir-fox/')) path = path.slice('/Demo/zefir-fox/'.length);
    else if (path === prefix.slice(0, -1)) path = '';
    else if (path.startsWith(prefix)) path = path.slice(prefix.length);
    else { fail(from, 'путь вне каталога сайта ' + url.pathname); return; }
    const index = path.replace(/\/?$/, '/') + 'index.html';
    const target = !path ? 'index.html' : files.has(path) ? path : index;
    if (!files.has(target)) { fail(from, 'файл не найден ' + url.pathname); return; }
    return target;
  }

  for (const url of locations) {
    if (url.origin !== base.origin) { fail('sitemap.xml', 'другой домен или протокол ' + url.href); continue; }
    const target = localFile(url, 'sitemap.xml');
    if (!target) continue;
    if (!/\.html$/i.test(target)) fail('sitemap.xml', 'ожидалась HTML-страница ' + url.href);
    if (mapped.has(target)) fail('sitemap.xml', 'повтор ссылки на ' + target);
    mapped.set(target, url.href);
  }

  for (const file of pages) {
    const legacyRedirect = /^podarki\/(?:[a-z0-9-]+\/)?index\.html$/.test(file);
    if (!legacyRedirect && !service(file) && !mapped.has(file)) fail(file, 'нет в sitemap.xml');
    const page = new URL(publicPath(file), base);
    const seen = new Set();
    ids.set(file, seen);
    const meta = { title: [], description: [] };
    const robots = new Set();
    const canonicals = [];
    const policies = [];
    const redirects = [];
    let h1 = 0;
    let inBody = false;
    for (const { name, attrs: a, text } of tags(read(file))) {
      if (name === 'body') inBody = true;
      if (a.id) {
        if (seen.has(a.id)) fail(file, 'повтор id=' + a.id);
        seen.add(a.id);
      }
      if (name === 'a' && a.name) seen.add(a.name);
      if (name === 'h1') h1++;
      // Inline SVG icons may have an accessible <title> inside the page body.
      if (name === 'title' && !inBody) meta.title.push(clean(decode(text)));
      if (name === 'meta') {
        const key = a.name?.toLowerCase();
        if (a['http-equiv']?.toLowerCase() === 'content-security-policy') policies.push(a.content);
        if (a['http-equiv']?.toLowerCase() === 'refresh') redirects.push(a.content);
        if (key === 'description') meta.description.push(clean(a.content));
        if (key === 'robots' || (production && key === 'yandex')) {
          for (const token of (a.content || '').toLowerCase().split(/[,\s]+/)) robots.add(token);
        }
      }
      if (name === 'link' && a.rel?.toLowerCase().split(/\s+/).includes('canonical')) canonicals.push(a.href);
      if (name === 'img') {
        images++;
        if (!('alt' in a)) fail(file, 'нет alt у ' + (a.src || 'img'));
        // The Premium viewer is created closed and receives its source on opening.
        const premiumViewer = file === 'katalog/bolshoy-buket/index.html' && 'data-premium-photo' in a;
        if (!a.src && !a.srcset && !premiumViewer) fail(file, 'img без src и srcset');
        if (!a.width || !a.height) warn(file, 'не заданы размеры ' + a.src);
      }
      if (name === 'script' && a.type?.trim().toLowerCase() === 'application/ld+json') {
        structured++;
        try {
          const value = JSON.parse(text);
          if (!value || typeof value !== 'object') fail(file, 'JSON-LD должен быть объектом или массивом');
        } catch (e) { fail(file, 'ошибка JSON-LD — ' + e.message); }
      }
      for (const key of ['href', 'src', 'poster', 'data-hover-src', 'data-full-src']) {
        if (!(key in a)) continue;
        const raw = a[key].trim();
        if (!raw) { fail(file, 'пустой ' + name + '[' + key + ']'); continue; }
        links.push({ file, page, raw });
      }
      for (const set of [a.srcset, a.imagesrcset, a['data-hover-srcset'], a['data-full-srcset'], a['data-avif-srcset']]) {
        if (!set || /data:/i.test(set)) continue;
        for (const item of set.split(',')) {
          const raw = item.trim().split(/\s+/)[0];
          if (raw) links.push({ file, page, raw });
        }
      }
    }
    if (offline ? policies.length !== 0 : policies.length !== 1 || policies[0] !== csp) {
      fail(file, offline ? 'CSP не должна быть в офлайн-сборке' : 'нужна согласованная CSP');
    }
    if (!production && !robots.has('none') && !(robots.has('noindex') && robots.has('nofollow'))) {
      fail(file, 'в демо нужен robots noindex, nofollow');
    }
    if (legacyRedirect) {
      try {
        const match = redirects[0]?.match(/^0;url=(.+)$/i);
        if (redirects.length !== 1 || !match ||
            new URL(match[1], page).href !== new URL('katalog/', base).href ||
            canonicals.length !== 1 || new URL(canonicals[0], page).href !== new URL('katalog/', base).href) {
          throw new Error();
        }
      } catch { fail(file, 'устаревший адрес должен вести в каталог'); }
      continue;
    }
    if (h1 !== 1) fail(file, 'число H1 — ' + h1);
    for (const [label, values] of Object.entries(meta)) {
      if (values.length !== 1 || !values[0]) { fail(file, 'нужен один непустой ' + label); continue; }
      const key = values[0].toLowerCase();
      if (unique[label].has(key)) fail(file, label + ' совпадает с ' + unique[label].get(key));
      unique[label].set(key, file);
    }
    if (production && !service(file) && ['none', 'noindex', 'nofollow'].some(r => robots.has(r))) {
      fail(file, 'индексация или переход по ссылкам запрещены');
    }
    if (canonicals.length > 1) fail(file, 'несколько canonical');
    if (!canonicals.length && !service(file)) warn(file, 'нет canonical');
    if (canonicals[0] && mapped.has(file)) {
      try {
        if (new URL(canonicals[0], page).href !== mapped.get(file)) fail(file, 'canonical и sitemap.xml различаются');
      } catch { fail(file, 'некорректный canonical'); }
    }
  }

  for (const { file, page, raw } of links) {
    let url;
    try { url = new URL(raw, page); }
    catch { fail(file, 'некорректная ссылка ' + raw); continue; }
    if (url.origin !== base.origin || !/^https?:$/.test(url.protocol)) continue;
    internal++;
    const target = localFile(url, file);
    if (!target || !url.hash || !ids.has(target) || url.hash.startsWith('#:~:text=')) continue;
    try {
      const id = decodeURIComponent(url.hash.slice(1));
      if (id.toLowerCase() !== 'top' && !ids.get(target).has(id)) fail(file, 'не найден якорь ' + raw);
    } catch { fail(file, 'некорректная кодировка якоря ' + raw); }
  }
  console.log('Режим ' + (production ? 'публикации' : 'демо') + ' · ' + base.href);
  console.log('Страниц ' + pages.length + ', в карте ' + mapped.size + ', внутренних ссылок ' + internal +
    ', изображений ' + images + ', блоков JSON-LD ' + structured + '.');
}

try { audit(); }
catch (e) { fail('Аудит', e.code === 'ENOENT' ? 'сначала соберите сайт в dist/' : e.message); }
for (const message of warnings) console.warn('Предупреждение:', message);
for (const message of errors) console.error('Ошибка:', message);
console.log('Ошибок ' + errors.size + ', предупреждений ' + warnings.size + '.');
if (errors.size) process.exitCode = 1;
