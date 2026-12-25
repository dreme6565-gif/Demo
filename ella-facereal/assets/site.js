(() => {
  'use strict';
  const services = [{"id":"cleanse","zone":"face","name":"Мягкое очищение","cost":2600,"short":"Очищение кожи и нанесение увлажняющего средства.","desc":"Пример базового ухода: косметолог обсуждает состояние кожи, подбирает очищающие средства и завершает уход увлажнением."},{"id":"hydrate","zone":"face","name":"Увлажняющий уход","cost":3200,"short":"Сыворотка, маска и завершающий крем.","desc":"Пример косметического ухода с увлажняющими средствами. Конкретный состав и возможность проведения лучше уточнить на консультации."},{"id":"face-massage","zone":"face","name":"Массаж лица","cost":2900,"short":"Мягкие ручные техники по коже лица.","desc":"Пример сеанса с мягкими массажными движениями. Вид и интенсивность массажа обсуждаются до процедуры."},{"id":"neck-care","zone":"neck","name":"Уход за шеей и декольте","cost":2400,"short":"Очищение, маска и крем для открытой зоны.","desc":"Пример ухода за кожей шеи и декольте. Выбор косметических средств зависит от особенностей кожи."},{"id":"neck-massage","zone":"neck","name":"Массаж шеи и декольте","cost":2300,"short":"Мягкая работа руками без аппаратных техник.","desc":"Пример косметического массажа. Спросите Эллу, подходит ли он вам и можно ли сочетать его с другими процедурами."},{"id":"hands-care","zone":"hands","name":"Уход за кожей рук","cost":1600,"short":"Питательная маска и завершающий крем.","desc":"Пример ухода за кожей кистей с использованием косметической маски и крема."},{"id":"hands-massage","zone":"hands","name":"Массаж кистей","cost":1400,"short":"Мягкие массажные движения по кистям рук.","desc":"Пример ручного массажа кистей. Его формат и возможность сочетания с уходом уточняются при записи."}];
  const byId = new Map(services.map(service => [service.id, service]));
  const key = 'facereal:calc:v1';
  const fmt = new Intl.NumberFormat('ru-RU');
  const money = n => fmt.format(n) + '\u00a0₽';
  let selected = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) selected = new Set(saved.filter(id => byId.has(id)));
  } catch {}
  const q = (s, scope = document) => scope.querySelector(s);
  const qa = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  const persist = () => { try { localStorage.setItem(key, JSON.stringify([...selected])); } catch {} };
  const buttonIcon = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M16 6v20M6 16h20"/></svg>';
  const list = q('[data-summary]');
  const total = q('[data-total]');
  const status = q('[data-status]');
  const copy = q('[data-copy]');
  const reset = q('[data-reset]');
  const copyText = q('[data-copy-text]');
  const selectedServices = () => services.filter(s => selected.has(s.id));
  const calcTotal = () => selectedServices().reduce((sum, s) => sum + s.cost, 0);
  const render = (focusId = null) => {
    qa('[data-count]').forEach(tag => { tag.textContent = String(selected.size); tag.hidden = selected.size === 0; });
    qa('[data-toggle]').forEach(el => {
      const match = byId.get(el.dataset.toggle);
      if (!match) return;
      const on = selected.has(match.id);
      el.setAttribute('aria-pressed', String(on));
      el.setAttribute('aria-label', (on ? 'Убрать из расчёта: ' : 'В расчёт: ') + match.name);
      el.innerHTML = on ? 'В расчёте <span aria-hidden="true">✓</span>' : 'В расчёт ' + buttonIcon;
    });
    qa('[data-choice]').forEach(el => { el.checked = selected.has(el.dataset.choice); });
    if (!list) return;
    list.replaceChildren();
    for (const service of selectedServices()) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = service.name;
      const right = document.createElement('span');
      right.className = 'summary-line-end';
      const price = document.createElement('strong');
      price.textContent = money(service.cost);
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'remove'; button.dataset.remove = service.id;
      button.textContent = '×';
      button.setAttribute('aria-label', 'Убрать из расчёта: ' + service.name);
      right.append(price,button); li.append(span,right); list.append(li);
    }
    total.textContent = money(calcTotal());
    list.hidden = selected.size === 0; q('[data-empty]').hidden = selected.size !== 0;
    copy.disabled = reset.disabled = selected.size === 0;
    if (focusId !== null) {
      const successor = focusId ? q('[data-remove="'+focusId+'"]') : null;
      (successor || qa('[data-choice]').find(el => !el.closest('[hidden]')) || total)?.focus({preventScroll:true});
    }
  };
  const update = (id, on) => {
    if (!byId.has(id)) return;
    on ? selected.add(id) : selected.delete(id);
    persist(); render();
    if (status) status.textContent = '';
    if (copyText) copyText.hidden = true;
  };
  qa('[data-toggle]').forEach(el => el.addEventListener('click', () => update(el.dataset.toggle,!selected.has(el.dataset.toggle))));
  qa('[data-choice]').forEach(el => el.addEventListener('change', () => update(el.dataset.choice, el.checked)));
  list?.addEventListener('click', e => {
    const button = e.target.closest('[data-remove]');
    if (!button) return;
    const all = qa('[data-remove]', list);
    const idx = all.indexOf(button);
    const next = all[idx + 1] || all[idx - 1];
    selected.delete(button.dataset.remove); persist(); render(next ? next.dataset.remove : '');
    if(status) status.textContent = 'Процедура удалена.';
    if(copyText) copyText.hidden = true;
  });
  reset?.addEventListener('click', () => {
    selected.clear(); persist(); render();
    const first = qa('[data-choice]').find(el => !el.closest('[hidden]'));
    first?.focus({preventScroll:true});
    status.textContent = 'Расчёт очищен.'; copyText.hidden=true;
  });
  copy?.addEventListener('click', async () => {
    if (!selected.size) return;
    const rows = selectedServices().map(s=>'• '+s.name+' — '+money(s.cost));
    const message = ['Здравствуйте, Элла! Хочу уточнить, можно ли записаться на:',...rows,'Примерная стоимость по демо-прайсу: '+money(calcTotal())+'.','Подскажите, пожалуйста, актуальные цены и свободное время.'].join('\n');
    copyText.value = message;
    try {
      if (!navigator.clipboard?.writeText) throw Error();
      await navigator.clipboard.writeText(message);
      status.textContent='Список скопирован. Его можно вставить в Telegram.'; copyText.hidden=true;
    } catch {
      copyText.hidden=false;
      copyText.focus();
      copyText.select();
      status.textContent='Выделили список. Скопируйте его с клавиатуры или через меню телефона.';
    }
  });
  const filters = qa('[data-filter]');
  function filter(zone) {
    if(!filters.some(b=>b.dataset.filter===zone)) zone='all';
    filters.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.filter===zone)));
    qa('[data-zone-group]').forEach(el=>{el.hidden=zone!=='all'&&el.dataset.zoneGroup!==zone;});
  }
  filters.forEach(btn=>btn.addEventListener('click',()=>filter(btn.dataset.filter)));
  if(filters.length) filter(new URLSearchParams(location.search).get('zone') || 'all');
  const tabs = qa('[data-zone-tab]');
  const panels = qa('[data-zone-panel]');
  const stage = q('[data-zone-stage]');
  const setZone = (tab, focus=false) => {
    const choice=tab.dataset.zoneTab;
    tabs.forEach(b=> { const on=b===tab; b.setAttribute('aria-selected',String(on)); b.tabIndex=on?0:-1; });
    panels.forEach(panel=>{panel.hidden=panel.dataset.zonePanel!==choice;});
    if (focus) tab.focus();
    if (stage?.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stage.getAnimations().forEach(x=>x.cancel());
      stage.animate([{ opacity:.72,transform:'translateY(3px)' },{ opacity:1,transform:'translateY(0)' }], {duration:255,easing:'ease-out'});
    }
  };
  tabs.forEach((tab,idx)=>{
    tab.addEventListener('click',()=>setZone(tab));
    tab.addEventListener('keydown',e=>{
      const to={ArrowRight:(idx+1)%tabs.length,ArrowLeft:(idx+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
      if(to===undefined)return; e.preventDefault(); setZone(tabs[to],true);
    });
  });
  panels.forEach(panel=>{panel.setAttribute('role','tabpanel');});
  addEventListener('storage',e=>{
    if(e.key!==key)return;
    try {const saved=JSON.parse(e.newValue||'[]');if(Array.isArray(saved))selected=new Set(saved.filter(id=>byId.has(id)));}catch{}
    render();
  });
  addEventListener('pageshow',()=>{
    try {const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))selected=new Set(saved.filter(id=>byId.has(id)));}catch{}
    render();
  });
  render();
})();
