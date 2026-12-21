// Подключение данных панели к сайту клиента.
// Использование на странице сайта:
//   <script src="prices.js"></script>
//   <script>
//     PanelData.load({
//       url: 'https://panel.example.ru/d/estet-tyumen.json',
//       key: 'estet-tyumen',
//       fallback: {}   // сюда вставляется копия последнего файла данных
//     }).then(function (data) {
//       // data.services, data.contacts, data.promo, data.courses, data.portfolio
//     });
//   </script>
// Порядок: свежие данные с сервера (до 4 секунд) -> копия в браузере -> копия в коде сайта.
// Сайт не остаётся пустым, даже если панель недоступна.
//
// Помощники (всё выводите через textContent, не через innerHTML):
//   PanelData.rub(item)         -> «от 3 500 ₽» или «по запросу»
//   PanelData.live(list)        -> убирает акции с истёкшей датой (если файл давно не обновлялся)
//   PanelData.img(url, rel)     -> полный адрес фото: PanelData.img(jsonUrl, item.thumb)
//   PanelData.tel(contacts)     -> ссылка tel:... или ''
//   PanelData.wa(contacts, text)-> ссылка WhatsApp (текст заявки подставляется) или ''
//   PanelData.tg(contacts, text)-> ссылка Telegram или ''
//   PanelData.hours(contacts)   -> [{day:'Пн', text:'10:00–20:00' или 'выходной'}, ...]
(function (w) {
  'use strict';
  function fetchT(url, ms) {
    return new Promise(function (res, rej) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, ms);
      fetch(url, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (j) { if (!done) { done = true; clearTimeout(t); res(j); } })
        .catch(function (e) { if (!done) { done = true; clearTimeout(t); rej(e); } });
    });
  }
  function today() {
    var d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Moscow' }));
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  var DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  w.PanelData = {
    load: function (o) {
      var k = 'pd:' + o.key;
      return fetchT(o.url, o.timeout || 4000).then(function (j) {
        try { localStorage.setItem(k, JSON.stringify(j)); } catch (e) {}
        return j;
      }).catch(function () {
        try { var c = JSON.parse(localStorage.getItem(k) || 'null'); if (c) return c; } catch (e) {}
        return o.fallback;
      });
    },
    rub: function (it) { return it.price == null ? 'по запросу' : (it.from ? 'от ' : '') + it.price.toLocaleString('ru-RU') + ' ₽'; },
    live: function (list) { var t = today(); return (list || []).filter(function (x) { return !x.until || x.until >= t; }); },
    img: function (jsonUrl, rel) { try { return new URL(rel, new URL(jsonUrl, w.location.href)).href; } catch (e) { return ''; } },
    tel: function (c) { var d = c && c.phone ? c.phone.replace(/[^\d+]/g, '') : ''; return d ? 'tel:' + d : ''; },
    wa: function (c, text) { return c && c.whatsapp ? 'https://wa.me/' + c.whatsapp + (text ? '?text=' + encodeURIComponent(text) : '') : ''; },
    tg: function (c, text) { return c && c.telegram ? 'https://t.me/' + c.telegram + (text ? '?text=' + encodeURIComponent(text) : '') : ''; },
    hours: function (c) {
      return ((c && c.hours) || []).map(function (h, i) { return { day: DAYS[i], text: h.off ? 'выходной' : h.open + '–' + h.close }; });
    }
  };
})(window);
