/* Прайс: встроенные строки HTML -> локальный снимок CSV -> кеш браузера -> Google-таблица.
   Если Google недоступен, посетитель видит последние доступные цены с пометкой. */
(function () {
  'use strict';
  /* ВСТАВИТЬ ссылку из «Файл → Поделиться → Опубликовать в интернете» (лист «Процедуры», формат CSV) */
  var CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTVFOfQaK472KOC2qyxie2smr6aFxa-4dn3DCMVE2BOeQYomG_bgtfCT1Bc1uAMjjRBwViq2g5e8U8h/pub?gid=0&single=true&output=csv';
  var SNAPSHOT_URL = 'data/prices.csv';
  var KEY = 'price-sheet-v1', MAX_AGE = 30 * 864e5, TIMEOUT = 8000;
  var d = document, rowsData = null, fresh = false;

  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  function money(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function yes(v) { return /^(да|yes|true|1|\+)$/i.test(String(v || '').trim()); }
  function no(v) { return /^(нет|no|false|0|-)$/i.test(String(v || '').trim()); }

  function parseCSV(t) {
    var rows = [], row = [], f = '', q = false, i, c;
    t = t.replace(/^﻿/, '');
    for (i = 0; i < t.length; i++) {
      c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function toObjects(csv) {
    var rows = parseCSV(csv);
    if (rows.length < 2) return null;
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    function col(re) { for (var i = 0; i < head.length; i++) if (re.test(head[i])) return i; return -1; }
    var ix = { code: col(/^код/), layer: col(/^раздел/), group: col(/^групп/), name: col(/^назван/), desc: col(/^описан/), price: col(/^цена,|^цена$/), from: col(/«от»|^от$/), show: col(/показ/), upd: col(/дата обновления/) };
    if (ix.code < 0 || ix.price < 0) return null;
    var out = { items: [], upd: '' };
    rows.slice(1).forEach(function (r, n) {
      if (ix.upd >= 0 && n === 0 && r[ix.upd]) out.upd = r[ix.upd].trim();
      var code = (r[ix.code] || '').trim();
      if (!code) return;
      var price = parseFloat(String(r[ix.price] || '').replace(/[\s ₽]/g, '').replace(',', '.'));
      out.items.push({
        code: code,
        layer: ix.layer >= 0 ? (r[ix.layer] || '').trim() : '',
        group: ix.group >= 0 ? (r[ix.group] || '').trim() : '',
        name: ix.name >= 0 ? (r[ix.name] || '').trim() : '',
        desc: ix.desc >= 0 ? (r[ix.desc] || '').trim() : '',
        price: isFinite(price) && price >= 0 ? price : null,
        from: ix.from >= 0 ? yes(r[ix.from]) : null,
        hide: ix.show >= 0 ? no(r[ix.show]) : false
      });
    });
    return out;
  }

  function fillRow(r, it) {
    var name = it.name || r.getAttribute('data-name');
    var price = it.price != null ? it.price : +r.getAttribute('data-price');
    var from = it.from != null ? it.from : r.getAttribute('data-from') === '1';
    r.setAttribute('data-name', name);
    r.setAttribute('data-price', price);
    r.setAttribute('data-from', from ? '1' : '0');
    var btn = r.querySelector('.row-btn');
    btn.setAttribute('aria-label', 'Добавить в программу: ' + name + ', ' + (from ? 'от ' : '') + money(price) + ' рублей');
    var nm = r.querySelector('.row-name');
    nm.textContent = name;
    if (it.desc) { var s = d.createElement('small'); s.textContent = it.desc; nm.appendChild(s); }
    var pr = r.querySelector('.row-price');
    pr.textContent = '';
    if (from) { var i = d.createElement('i'); i.textContent = 'от'; pr.appendChild(i); }
    pr.appendChild(d.createTextNode(money(price) + ' ₽'));
  }

  function newRow(it) {
    var li = d.createElement('li');
    li.className = 'row';
    li.setAttribute('data-id', it.code);
    li.innerHTML = '<button class="row-btn" type="button" aria-pressed="false"><span class="row-name"></span><span class="row-dots" aria-hidden="true"></span><span class="row-price"></span><span class="row-add" aria-hidden="true"></span></button>';
    li.setAttribute('data-name', it.name); li.setAttribute('data-price', it.price); li.setAttribute('data-from', '0');
    fillRow(li, it);
    return li;
  }

  function findGroup(layerEl, title) {
    var g = $$('.group', layerEl).filter(function (x) { var h = $('h3', x); return h && h.textContent.trim() === title; })[0];
    if (g) return g;
    var all = $$('.group', layerEl);
    g = d.createElement('div'); g.className = 'group rv in';
    var h = d.createElement('h3'); h.textContent = title || 'Другое';
    g.appendChild(h); g.appendChild(d.createElement('ul'));
    if (all.length) all[all.length - 1].parentNode.insertBefore(g, all[all.length - 1].nextSibling);
    else { var c = $('.layer-grid > div', layerEl); if (c) c.appendChild(g); }
    return g;
  }

  function apply(data) {
    data.items.forEach(function (it) {
      var r = $('.row[data-id="' + it.code.replace(/"/g, '') + '"]');
      if (r) {
        if (it.hide) { r.hidden = true; r.style.display = 'none'; return; }
        r.hidden = false; r.style.display = '';
        fillRow(r, it);
      } else if (!it.hide && it.name && it.price != null && it.layer) {
        var layer = $$('.layer[data-name]').filter(function (x) { return x.getAttribute('data-name') === it.layer; })[0];
        if (!layer) return;
        findGroup(layer, it.group).querySelector('ul').appendChild(newRow(it));
      }
    });
    /* скрываем группы, где не осталось видимых строк */
    $$('.group').forEach(function (g) {
      var vis = $$('.row', g).some(function (r) { return !r.hidden; });
      g.style.display = vis ? '' : 'none';
    });
    var u = $('#price-upd');
    if (u && data.upd) u.textContent = ' Прайс обновлён ' + data.upd + '.';
    try { d.dispatchEvent(new CustomEvent('prices:updated')); } catch (e) {}
  }

  function warn(on) { var w = $('#price-warn'); if (w) w.hidden = !on; }

  function load(cb) {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.csv && Date.now() - s.t < MAX_AGE) { var o = toObjects(s.csv); if (o) { rowsData = o; } }
    } catch (e) {}
    cb();
  }

  function fetchFresh() {
    if (!CSV_URL || !window.fetch) return;
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT);
    fetch(CSV_URL + (CSV_URL.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (csv) {
        clearTimeout(timer);
        var o = toObjects(csv);
        if (!o || !o.items.length) throw new Error('bad');
        fresh = true;
        try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), csv: csv })); } catch (e) {}
        apply(o);
        warn(false);
      })
      .catch(function () { clearTimeout(timer); warn(true); });
  }

  function start() {
    if (!CSV_URL) return;
    load(function () {
      fetch(SNAPSHOT_URL, { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (csv) { var snapshot = toObjects(csv); if (snapshot && snapshot.items.length) apply(snapshot); })
        .catch(function () {})
        .then(function () { if (rowsData) apply(rowsData); fetchFresh(); });
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
