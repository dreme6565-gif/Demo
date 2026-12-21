/* Данные курсов и портфолио лежат в отдельных JSON-файлах. */
(function () {
  'use strict';
  var d = document;
  var courseFallback = [{
    id: 'face-massage', title: 'Обучение массажу лица',
    description: 'Подробности программы, дату и стоимость можно уточнить у Ирины.',
    date: '', duration: '', price: '', status: 'Скоро подробности', published: true
  }];

  function el(tag, className, content) {
    var node = d.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = content;
    return node;
  }

  function readJSON(path, fallback) {
    if (!window.fetch) return Promise.resolve(fallback);
    return fetch(path, { cache: 'no-cache' })
      .then(function (response) { if (!response.ok) throw new Error('HTTP ' + response.status); return response.json(); })
      .catch(function () { return fallback; });
  }

  function renderCourses(items) {
    var grid = d.getElementById('course-grid');
    if (!grid) return;
    grid.textContent = '';
    items = (Array.isArray(items) ? items : []).filter(function (x) { return x && x.published !== false && x.title; });
    if (!items.length) {
      grid.appendChild(el('p', 'course-empty', 'Сейчас расписание готовится. Напишите Ирине, чтобы узнать о ближайшем обучении.'));
      return;
    }
    var dated = items.filter(function (x) { return x.date; })[0];
    var next = d.querySelector('#hero-next-date strong');
    if (next) next.textContent = dated ? dated.date : 'Дата уточняется';
    items.forEach(function (item) {
      var card = el('article', 'course-card');
      var top = el('div', 'course-card-top');
      top.appendChild(el('span', 'course-status', item.status || 'Обучение'));
      top.appendChild(el('span', 'course-no', 'Курс'));
      card.appendChild(top);
      card.appendChild(el('h3', '', item.title));
      card.appendChild(el('p', 'course-description', item.description || 'Уточните программу обучения у Ирины.'));
      var details = el('dl', 'course-details');
      [['Дата', item.date || 'Уточняется'], ['Формат', item.duration || 'Уточняется'], ['Стоимость', item.price || 'Уточняется']].forEach(function (pair) {
        var cell = el('div', 'course-detail');
        cell.appendChild(el('dt', '', pair[0]));
        cell.appendChild(el('dd', '', pair[1]));
        details.appendChild(cell);
      });
      card.appendChild(details);
      var link = el('a', 'btn btn-primary', item.date ? 'Записаться на курс' : 'Узнать о наборе');
      link.href = '#contact';
      link.dataset.interest = 'training';
      link.dataset.course = item.title;
      card.appendChild(link);
      grid.appendChild(card);
    });
  }

  function renderPortfolio(items, category) {
    var gallery = d.getElementById('portfolio-gallery');
    if (!gallery) return;
    gallery.textContent = '';
    var shown = (Array.isArray(items) ? items : []).filter(function (x) {
      return x && x.src && x.category === category;
    });
    if (!shown.length) {
      var empty = el('div', 'portfolio-empty');
      var art = el('div', 'portfolio-empty-art');
      art.setAttribute('aria-hidden', 'true');
      art.appendChild(el('span', '', 'И'));
      empty.appendChild(art);
      var copy = el('div', 'portfolio-empty-copy');
      copy.appendChild(el('p', 'kicker', 'Портфолио пополняется'));
      copy.appendChild(el('h3', '', category === 'training' ? 'Здесь будут фотографии обучения' : 'Здесь будут работы Ирины'));
      copy.appendChild(el('p', '', 'Фотографии появятся скоро. Пока вы можете посмотреть процедуры или написать Ирине.'));
      empty.appendChild(copy);
      gallery.appendChild(empty);
      return;
    }
    shown.forEach(function (item) {
      var figure = el('figure', 'portfolio-item');
      var img = el('img');
      img.src = item.src;
      img.alt = item.alt || item.title || 'Работа Ирины';
      if (item.w && item.h) { img.width = item.w; img.height = item.h; }
      img.loading = 'lazy';
      img.decoding = 'async';
      figure.appendChild(img);
      if (item.title) figure.appendChild(el('figcaption', '', item.title));
      gallery.appendChild(figure);
    });
  }

  function panelData() {
    return window.IrinaPanel ? window.IrinaPanel.ready.catch(function () { return null; }) : Promise.resolve(null);
  }

  function start() {
    panelData().then(function (pd) {
      var fromPanel = pd && window.IrinaPanel.courses(pd);
      if (fromPanel) { renderCourses(fromPanel); return; }
      return readJSON('data/courses.json', { courses: courseFallback }).then(function (data) {
        renderCourses(data && data.courses || courseFallback);
      });
    });
    panelData().then(function (pd) {
      var fromPanel = pd && window.IrinaPanel.portfolio(pd);
      if (fromPanel && fromPanel.length) return { items: fromPanel };
      return readJSON('portfolio/manifest.json', { items: [] });
    }).then(function (data) {
      var items = data && data.items || [];
      renderPortfolio(items, 'procedures');
      Array.prototype.forEach.call(d.querySelectorAll('.portfolio-tab'), function (tab) {
        tab.addEventListener('click', function () {
          Array.prototype.forEach.call(d.querySelectorAll('.portfolio-tab'), function (x) {
            var active = x === tab;
            x.classList.toggle('active', active);
            x.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          renderPortfolio(items, tab.dataset.filter);
        });
      });
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
