/* Replace null only with prices explicitly confirmed by Milana, in whole rubles. */
(function (root) {
  'use strict';
  const services = Object.freeze([
    Object.freeze({id:'injection', title:'Инъекционные процедуры', price:null}),
    Object.freeze({id:'device', title:'Аппаратная косметология', price:null}),
    Object.freeze({id:'cleansing', title:'Чистка лица', price:null}),
    Object.freeze({id:'peels', title:'Пилинги', price:null}),
    Object.freeze({id:'cryo', title:'Криокосметология', price:null}),
    Object.freeze({id:'massage', title:'Массаж лица', price:null}),
    Object.freeze({id:'laser', title:'Лазерная эпиляция', price:null})
  ]);
  const formatPrice = n => new Intl.NumberFormat('ru-RU', {style:'currency',currency:'RUB',maximumFractionDigits:0}).format(n);
  const known = n => Number.isSafeInteger(n) && n >= 0;
  function quote(ids, catalog = services) {
    const wanted = new Set(ids);
    const chosen = catalog.filter(item => wanted.has(item.id));
    const total = chosen.length && chosen.every(item => known(item.price))
      ? chosen.reduce((sum, item) => sum + item.price, 0) : null;
    return {chosen, total};
  }
  function draft(chosen) {
    if (!chosen.length) return 'Здравствуйте, Милана! Подскажите, пожалуйста, как записаться и уточнить стоимость услуг?';
    return ['Здравствуйте, Милана!', 'Подскажите, пожалуйста, стоимость и свободное время по таким услугам:', ...chosen.map(item=>'• '+item.title)].join('\n');
  }
  const whatsapp = chosen => 'https://wa.me/79035048003?text=' + encodeURIComponent(draft(chosen));
  const api = Object.freeze({services, formatPrice, known, quote, draft, whatsapp});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MilanaCatalog = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
