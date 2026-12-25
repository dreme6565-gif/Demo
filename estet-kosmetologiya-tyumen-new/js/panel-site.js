/* Данные сайта из панели управления: прайс, контакты, курсы, портфолио.
   Если панель недоступна, сайт показывает то, что вшито в страницу (и последний сохранённый в браузере вариант). */
(function () {
  'use strict';
  var d = document;
  var PANEL_URL = 'https://panel.ser-slo.ru/d/irina-cosmetolog.json';
  var KEY = 'irina-cosmetolog';
  var layout = { data: null };

  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  function money(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

  function fillRow(r, it) {
    var from = !!it.from, price = it.price;
    r.setAttribute('data-name', it.name);
    r.setAttribute('data-price', price);
    r.setAttribute('data-from', from ? '1' : '0');
    var btn = $('.row-btn', r);
    btn.setAttribute('aria-label', 'Добавить в программу: ' + it.name + ', ' + (from ? 'от ' : '') + money(price) + ' рублей');
    var nm = $('.row-name', r);
    nm.textContent = it.name;
    if (it.descr) { var s = d.createElement('small'); s.textContent = it.descr; nm.appendChild(s); }
    var pr = $('.row-price', r);
    pr.textContent = '';
    if (from) { var i = d.createElement('i'); i.textContent = 'от'; pr.appendChild(i); }
    pr.appendChild(d.createTextNode(money(price) + ' ₽'));
  }

  function newRow(it) {
    var li = d.createElement('li');
    li.className = 'row';
    li.setAttribute('data-id', it.id);
    li.innerHTML = '<button class="row-btn" type="button" aria-pressed="false"><span class="row-name"></span><span class="row-dots" aria-hidden="true"></span><span class="row-price"></span><span class="row-add" aria-hidden="true"></span></button>';
    fillRow(li, it);
    return li;
  }

  function groupByTitle(title) {
    return $$('.group').filter(function (g) { var h = $('h3', g); return h && h.textContent.trim() === title; })[0];
  }

  function extraGroup(title) {
    var layers = $$('.layer[data-name] .layer-grid > div:first-child');
    var host = layers[layers.length - 1];
    if (!host) return null;
    var g = d.createElement('div'); g.className = 'group rv in';
    var h = d.createElement('h3'); h.textContent = title || 'Другие услуги';
    g.appendChild(h); g.appendChild(d.createElement('ul'));
    host.appendChild(g);
    return g;
  }

  function applyServices(sv) {
    var groups = sv && sv.groups;
    if (!groups || !groups.length) return;            /* пустой прайс в панели не должен стирать прайс на сайте */
    var keep = {};
    groups.forEach(function (g) {
      var host = groupByTitle(g.title);
      (g.items || []).forEach(function (it) {
        if (!it || !it.id || !it.name || it.price == null) return;
        keep[it.id] = 1;
        var r = $('.row[data-id="' + String(it.id).replace(/[^a-z0-9-]/g, '') + '"]');
        if (r) { r.hidden = false; r.style.display = ''; fillRow(r, it); return; }
        host = host || groupByTitle(g.title) || extraGroup(g.title);
        if (host) $('ul', host).appendChild(newRow(it));
      });
    });
    $$('.row[data-id]').forEach(function (r) {
      if (r.hasAttribute('data-price-fallback')) return;
      if (!keep[r.getAttribute('data-id')]) { r.hidden = true; r.style.display = 'none'; }
    });
    $$('.group').forEach(function (g) {
      var vis = $$('.row', g).some(function (r) { return !r.hidden; });
      g.style.display = vis ? '' : 'none';
    });
    try { d.dispatchEvent(new CustomEvent('prices:updated')); } catch (e) {}
  }

  function applyContacts(c) {
    if (!c) return;
    if (c.phone) {
      var tel = PanelData.tel(c);
      $$('a[href^="tel:"]').forEach(function (a) { if (tel) a.setAttribute('href', tel); a.textContent = c.phone; });
    }
    if (c.address) {
      var ad = $('.addr');
      var address = c.address.replace(/,\s*(?:салон\s+)?[«„"]?Эльгрет[»“"]?/gi, '').trim();
      if (ad && address) ad.textContent = address;
    }
    if (c.note) { var m = $('.contact .meta, .meta'); if (m) m.textContent = c.note; }
    var chips = $$('.msgs .chip');
    chips.forEach(function (a) {
      var t = a.textContent;
      if (/Telegram/i.test(t) && c.telegram) a.setAttribute('href', 'https://t.me/' + c.telegram);
      if (/ВКонтакте/.test(t) && c.vk) a.setAttribute('href', c.vk);
      if (/2ГИС/.test(t) && c.map_url) a.setAttribute('href', c.map_url);
    });
  }

  function courseList(cs) {
    return (cs && cs.items || []).map(function (c) {
      var price = c.price == null ? '' : PanelData.rub({ price: c.price, from: c.from });
      return { id: c.id, title: c.title, description: c.descr, date: c.dates || '', duration: c.duration || '', price: price,
        status: c.dates ? 'Набор открыт' : 'Скоро подробности', published: true };
    });
  }

  function portfolioList(pf, url) {
    return (pf && pf.items || []).map(function (p) {
      var training = /обуч/i.test(p.tag || '');
      return { src: PanelData.img(url, p.src), alt: p.caption || 'Работа Ирины', title: p.caption || '', category: training ? 'training' : 'procedures' };
    });
  }

  /* content.js вызывает это, когда готов к отрисовке курсов и портфолио */
  window.IrinaPanel = {
    ready: PanelData.load({ url: PANEL_URL, key: KEY, fallback: null }).then(function (data) {
      layout.data = data;
      return data;
    }),
    courses: function (data) { return data && data.courses ? courseList(data.courses) : null; },
    portfolio: function (data) { return data && data.portfolio ? portfolioList(data.portfolio, PANEL_URL) : null; }
  };

  function start() {
    window.IrinaPanel.ready.then(function (data) {
      if (!data) return;
      applyServices(data.services);
      applyContacts(data.contacts);
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
