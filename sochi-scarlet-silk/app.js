(() => {
 'use strict';
 const $ = (s, root = document) => root.querySelector(s);
 const $$ = (s, root = document) => [...root.querySelectorAll(s)];
 const root = document.documentElement;
 const highlight = document.querySelector('.hero-light');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const capture = new URLSearchParams(location.search).has('capture');
 const clamp = value => Math.max(0, Math.min(1, value));
 const nav = $('#hero-nav'), menu = $('.menu');
 const menuState = state => {
  menu.setAttribute('aria-expanded', String(state));
  nav.dataset.open = String(state);
 };
 menu.addEventListener('click', () => menuState(menu.getAttribute('aria-expanded') === 'false'));
 nav.addEventListener('click', e => { if (e.target.closest('a')) menuState(false); });
 document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { menuState(false); menu.focus(); } });
 if (!capture && !reduced.matches) {
  try {
   if (!sessionStorage.getItem('scarlet-intro')) {
    sessionStorage.setItem('scarlet-intro', '1');
    root.classList.add('first-visit');
    setTimeout(() => root.classList.remove('first-visit'), 1000);
   }
  } catch {}
 }
 const serv = $$('.service'), illustration = $$('.service-visual img');
 const showService = active => {
  serv.forEach(row => row.open = row === active);
  illustration.forEach(photo => photo.classList.toggle('visible', photo.classList.contains(active.dataset.service)));
 };
 serv.forEach(row => {
  const summary = $('summary', row);
  summary.addEventListener('click', e => {
   e.preventDefault();
   showService(row);
  });
  row.addEventListener('pointerenter', e => {
   if (e.pointerType === 'mouse' && matchMedia('(min-width:981px) and (hover:hover) and (pointer:fine)').matches && !row.open) showService(row);
  });
 });
 const region = $('#calculator');
 const zoneLabels = new Map([['forehead','Лоб'],['eyes','Область вокруг глаз'],['cheeks','Щёки'],['chin','Подбородок'],['neck','Шея']]);
 const zones = new Set(), fields = $$('input[data-procedure]', region);
 const receipt = $('#receipt'), zonePicker = $('#zones-picker');
 const receiptStatus = $('[data-receipt-status]', receipt), status = $('.status-text', receipt);
 const send = $('[data-send]', receipt), copy = $('[data-copy]', receipt), reset = $('[data-reset]', receipt);
 const money = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:0}).format(n) + ' ₽';
 const baseChat = 'https://wa.me/79181350055';
 let draft = '';
 if (matchMedia('(min-width:981px)').matches) zonePicker.open = true;
 const render = () => {
  $$('[data-zone]', region).forEach(b=>b.setAttribute('aria-pressed',String(zones.has(b.dataset.zone))));
  const selected = fields.filter(f=>f.checked);
  const total = selected.reduce((sum,f)=>sum+Number(f.dataset.price),0);
  const zoneList = [...zoneLabels.keys()].filter(k=>zones.has(k)).map(k=>zoneLabels.get(k)).join(', ');
  const started = Boolean(selected.length || zoneList);
  $('[data-count]',region).textContent = 'Выбрано: '+selected.length;
  $('[data-out=quick-total]',region).textContent = money(total);
  $('[data-out=total]',receipt).textContent = money(total);
  receipt.dataset.state = started?'ready':'empty';
  receiptStatus.textContent = started ? 'Выбор готов' : 'Ничего не выбрано';
  $('[data-receipt-empty]',receipt).hidden = started;
  $('[data-receipt-list]',receipt).hidden = !started;
  $('[data-out=zones]',receipt).textContent = zoneList?'Зоны: '+zoneList:'';
  const list = $('[data-out=procedures]',receipt);
  list.replaceChildren(...selected.map(f=>{
   const row = document.createElement('li'), name = document.createElement('span'), price = document.createElement('b'), remove = document.createElement('button');
   name.textContent = f.dataset.procedure; price.textContent = money(Number(f.dataset.price));
   remove.type='button'; remove.dataset.remove=f.dataset.procedure; remove.setAttribute('aria-label','Убрать '+f.dataset.procedure); remove.textContent='×';
   row.append(name,price,remove); return row;
  }));
  copy.hidden=reset.hidden=!started;
  draft = [
   'Здравствуйте! Хочу записаться на консультацию в кабинет на Северной, 12.',
   zoneList?'Зоны: '+zoneList+'.':'',
   selected.length?'Интересующие процедуры (варианты для демонстрации):\n'+selected.map(f=>'• '+f.dataset.procedure+' — '+money(Number(f.dataset.price))).join('\n'):'',
   selected.length?'Демо-расчёт: '+money(total)+'. Это не действующий прайс.':'',
   'Подскажите, пожалуйста, доступны ли эти процедуры, какова их фактическая стоимость и когда можно записаться.'
  ].filter(Boolean).join('\n');
  send.firstChild.textContent = started?'Отправить список в WhatsApp ':'Уточнить в WhatsApp ';
  send.href=started?baseChat+'?text='+encodeURIComponent(draft):baseChat;
 };
 region.addEventListener('change',e=>{if(e.target.matches('input[data-procedure]')){status.textContent=''; $('[aria-label="Текст сообщения"]', receipt)?.remove(); render();}});
 region.addEventListener('click',async e=>{
  const btn=e.target.closest('button'); if(!btn)return;
  if(btn!==copy)status.textContent='';
  if(btn.dataset.zone){zones.has(btn.dataset.zone)?zones.delete(btn.dataset.zone):zones.add(btn.dataset.zone);}
  else if(btn.dataset.remove){const f=fields.find(x=>x.dataset.procedure===btn.dataset.remove);if(f)f.checked=false;}
  else if(btn===reset){zones.clear();fields.forEach(f=>f.checked=false);status.textContent='Выбор очищен.';}
  else if(btn===copy){
   try{await Promise.race([navigator.clipboard.writeText(draft),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Clipboard unavailable')),1400))]);status.textContent='Список скопирован.';}
   catch{const field=document.createElement('textarea');field.value=draft;field.readOnly=true;field.setAttribute('aria-label','Текст сообщения');field.style.cssText='display:block;width:100%;min-height:110px;margin-top:12px;padding:8px;font:inherit';$('[aria-label="Текст сообщения"]',receipt)?.remove();receipt.append(field);field.focus({preventScroll:true});field.select();status.textContent='Текст выделен, его можно скопировать вручную.';}return;
  } else return;
  $('[aria-label="Текст сообщения"]',receipt)?.remove();render();
 });
 $$('.service-to-calc').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const target=$('#group-'+a.dataset.jumpGroup);target?.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});target?.querySelector('input')?.focus({preventScroll:true});}));
 render();

 const hero = $('#hero'), manifesto = $('#manifest'), services = $('#services'), address = $('#address'), finale = $('#finale'), cabinet = $('#cabinet'), visit = $('#visit'), film = $('.visit-viewport');
 let queued = false, manualFilm = false;
 const readyReveal = () => {
  if (reduced.matches || capture || !('IntersectionObserver' in window)) return;
  const reveal = $$('.services,.calculator,.visit,.cabinet,.questions,.address');
  reveal.forEach(scene => scene.classList.add('reveal-section'));
  const intersection = new IntersectionObserver(entries => {
   for (const entry of entries) if (entry.isIntersecting) {
     entry.target.classList.add('seen');
     intersection.unobserve(entry.target);
   }
  }, {rootMargin:'0px 0px -9% 0px',threshold:.035});
  reveal.forEach(scene => intersection.observe(scene));
  root.classList.add('reveal-ready');
 };
 readyReveal();
 film.addEventListener('pointerdown', () => { manualFilm=true; },{passive:true});
 film.addEventListener('keydown', () => { manualFilm=true; });
 film.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) manualFilm=true; }, {passive:true});
 const mobileBook = $('.mobile-book');
 const update = () => {
  queued = false;
  const view = Math.max(1, innerHeight);
  const heroRect = hero.getBoundingClientRect();
  const manRect = manifesto.getBoundingClientRect();
  const servRect = services.getBoundingClientRect();
  const addressRect = address.getBoundingClientRect();
  const finalRect = finale.getBoundingClientRect();
  const cabinetRect = cabinet.getBoundingClientRect();
  const range = (rect, a, b) => clamp((view*a - rect.top)/(view*(a-b)));
  const h = reduced.matches ? 0 : clamp(-heroRect.top/(view*.72));
  const motionSet = (node,key,value) => node.style.setProperty(key,value);
  motionSet(hero,'--seam',h);
  motionSet(hero,'--hero-x',h*(innerWidth<651?9:18)+'%');
  motionSet(hero,'--hero-y',h*6+'%');
  motionSet(hero,'--hero-r',h*5+'deg');
  motionSet(hero,'--front-shift',h*4+'vw'); motionSet(hero,'--back-shift',-h*5+'vw');
  motionSet(manifesto,'--manifest-progress',reduced.matches?1:range(manRect,.68,-.08));
  motionSet(services,'--transition',reduced.matches?1:range(servRect,.79,.07));
  motionSet(address,'--route',reduced.matches?1:range(addressRect,.65,-.27));
  motionSet(finale,'--final-progress',reduced.matches?1:range(finalRect,.92,.05));
  if (innerWidth < 651 && !reduced.matches) {
   motionSet(highlight,'--light-y', (32+55*h) + '%');
  }
  motionSet(address,'--curtain',reduced.matches ? 1 : range(finalRect,.96,.08));
  motionSet(cabinet,'--cabinet-veil',(reduced.matches?0: (range(cabinetRect,.75,-.25)-1)*105)+'px');
  if (innerWidth >= 1000 && !reduced.matches && !capture && $('.visit .frame').offsetHeight < view*.94) {
   visit.classList.add('motion-ready');
   const rect = visit.getBoundingClientRect();
   if (!manualFilm && rect.bottom>0 && rect.top<view) film.scrollLeft = clamp(-rect.top/Math.max(1,rect.height-view)) * (film.scrollWidth-film.clientWidth);
  } else visit.classList.remove('motion-ready');
  const booking = $('.poster .booking').getBoundingClientRect();
  const endBooking = $('.final-content a').getBoundingClientRect();
  const calcRect = region.getBoundingClientRect();
  const inCalculator = calcRect.top < view * .75 && calcRect.bottom > view * .28;
  const showOwn = inCalculator || booking.bottom > 46 && booking.top < view - 45 || endBooking.top < view - 75 && endBooking.bottom > 58;
  mobileBook.classList.toggle('is-away', showOwn);
 };
 const aim = (e) => {
  if (reduced.matches || capture) return;
  const r = hero.getBoundingClientRect();
  highlight.style.setProperty('--light-x', (e.clientX/r.width*100)+'%');
  highlight.style.setProperty('--light-y', ((e.clientY-r.top)/r.height*100)+'%');
  highlight.style.setProperty('--light-opacity', '.38');
 };
 hero.addEventListener('pointermove', e=>{if(e.pointerType==='mouse') aim(e);},{passive:true});
 hero.addEventListener('pointerdown', e=>{if(e.pointerType==='touch') aim(e);},{passive:true});
 hero.addEventListener('pointerleave',()=>highlight.style.removeProperty('--light-opacity'));
 const queue = () => { if (!queued) { queued=true; requestAnimationFrame(update); } };
 addEventListener('scroll',queue,{passive:true});
 addEventListener('resize',queue,{passive:true});
 addEventListener('hashchange',queue);
 reduced.addEventListener('change',queue);
 queue();
})();
