(function(){
  'use strict';
  const catalog=window.MilanaCatalog;
  if(!catalog)return;
  const $=(query,target=document)=>target.querySelector(query);
  const $$=(query,target=document)=>Array.from(target.querySelectorAll(query));
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine=window.matchMedia('(hover: hover) and (pointer: fine)');
  const key='milana-demo-selection-v3';
  const knownIds=new Set(catalog.services.map(item=>item.id));
  const validZones=new Set(Object.keys(catalog.zones));
  const allowed=(ids,valid)=>Array.isArray(ids)?ids.filter(id=>typeof id==='string'&&valid.has(id)):[];
  let store=null;
  for(const name of ['localStorage','sessionStorage']){
    try{
      const candidate=window[name];
      candidate.getItem(key);
      // Verify this context can save, not merely read; storage may be disabled.
      candidate.setItem(key+'-check','1');
      candidate.removeItem(key+'-check');
      store=candidate;
      break;
    }catch(_err){}
  }
  function stored(){
    try{return new Set(allowed(JSON.parse(store?.getItem(key)||'[]'),knownIds));}
    catch(_err){return new Set();}
  }
  let chosen=stored();
  const save=()=>{try{store?.setItem(key,JSON.stringify([...chosen]));}catch(_err){}};
  const page=document.body.dataset.page;
  const buttons=$$('[data-add]');
  const byId=new Map(catalog.services.map(x=>[x.id,x]));
  const summary=$('#quote-summary');
  const picked=$('#picked-services');
  const total=$('#quote-total');
  const link=$('#quote-link');
  const clear=$('#clear-services');
  const panel=$('#selection');
  const dock=$('#selection-dock');
  const dockCount=$('#dock-count');
  const plural=(n,one,two,many)=>n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?two:many;
  let dockObserved=false;
  function refreshDock(count){
    if(!dock||!dockCount)return;
    dock.hidden=!count;
    dockCount.textContent='Выбрано: '+count;
    dock.classList.toggle('is-near-selection',dockObserved);
    document.body.classList.toggle('with-dock',count>0&&!dockObserved);
  }
  function pickRow(item){
    const row=document.createElement('li');
    const text=document.createElement('span');
    text.textContent=item.title;
    const remove=document.createElement('button');
    remove.type='button';
    remove.className='remove-item';
    remove.textContent='×';
    remove.setAttribute('aria-label','Убрать из запроса: '+item.title);
    remove.addEventListener('click',()=>{
      const index=[...picked.children].indexOf(row);
      chosen.delete(item.id);
      save();
      refresh();
      const next=picked.children[Math.max(0,Math.min(index,picked.children.length-1))]?.querySelector('button');
      if(next)next.focus({preventScroll:true});
      else panel?.focus({preventScroll:true});
    });
    row.append(text,remove);
    return row;
  }
  function refresh(){
    const result=catalog.quote([...chosen]);
    const count=result.chosen.length;
    buttons.forEach(button=>{
      const id=button.dataset.add, item=byId.get(id);
      if(!item)return;
      const isOn=chosen.has(id);
      button.setAttribute('aria-pressed',String(isOn));
      button.setAttribute('aria-label',(isOn?'Убрать из запроса: ':'Добавить в запрос: ')+item.title);
      const caption=$('[data-add-copy]',button);
      if(caption)caption.textContent=isOn?'В запросе':'Добавить в запрос';
      const mark=$('[aria-hidden=true]',button);
      if(mark)mark.textContent=isOn?'✓':'+';
    });
    if(summary)summary.textContent=count?('Выбрано '+count+' '+plural(count,'процедура','процедуры','процедур')+'.'):'Пока ничего не выбрано.';
    if(picked){picked.replaceChildren(...result.chosen.map(pickRow));picked.hidden=!count;}
    if(total)total.textContent=result.total===null?(count?'Уточняется':'Не рассчитана'):catalog.formatPrice(result.total);
    if(link)link.href=catalog.whatsapp(result.chosen);
    if(clear)clear.disabled=!count;
    refreshDock(count);
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const id=button.dataset.add;
    if(!knownIds.has(id))return;
    if(chosen.has(id))chosen.delete(id);else chosen.add(id);
    save();refresh();
  }));
  clear?.addEventListener('click',()=>{
    chosen.clear();save();refresh();panel?.focus({preventScroll:true});
  });
  const dockLink=dock&&$('a',dock);
  if(paneledLink(dockLink))dockLink.addEventListener('click',()=>panel.focus({preventScroll:true}));
  function paneledLink(a){return panel&&a&&a.getAttribute('href')==='#selection';}
  if(panel&&'IntersectionObserver' in window){
    new IntersectionObserver(entries=>{
      dockObserved=Boolean(entries[0]?.isIntersecting);
      refreshDock(chosen.size);
    },{threshold:.12}).observe(panel);
  }
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null){chosen=stored();refresh();}});
  window.addEventListener('pageshow',e=>{if(e.persisted&&store){chosen=stored();refresh();}});

  const map=$('[data-body-map]');
  if(map){
    const mapButtons=$$('[data-zone]',map);
    const clearZone=$('[data-clear-zone]',map);
    const zoneState=$('[data-zone-state]',map);
    const catalogLink=$('[data-catalog-link]',map);
    const preview=$('[data-map-preview]');
    const previewTitle=$('[data-map-preview-title]');
    const previewList=$('[data-map-preview-list]');
    const results=$$('[data-card-zone]');
    const countNode=$('[data-result-count]');
    const initial=new URLSearchParams(location.search).get('zones')||'';
    const zones=new Set(allowed(initial.split(','),validZones));
    function setZones(){
      mapButtons.forEach(button=>button.setAttribute('aria-pressed',String(zones.has(button.dataset.zone))));
      clearZone?.setAttribute('aria-pressed',String(!zones.size));
      const labels=[...zones].map(z=>catalog.zones[z]);
      if(zoneState)zoneState.textContent=labels.length?'Выбрано: '+labels.join(', ')+'.':'Показаны все зоны.';
      if(catalogLink){
        const params=new URLSearchParams();
        if(zones.size)params.set('zones',[...zones].join(','));
        catalogLink.href='catalog.html'+(params.size?'?'+params+'#procedures':'');
      }
      if(preview&&previewList){
        const matching=zones.size?catalog.services.filter(x=>zones.has(x.zone)):[];
        if(previewTitle)previewTitle.textContent=labels.length===1?'Процедуры · '+labels[0]:'Процедуры для выбранных зон';
        previewList.replaceChildren(...matching.map(item=>{
          const row=document.createElement('li');
          const a=document.createElement('a');
          // Internal service IDs are checked against the built local catalog.
          a.href='procedures/'+encodeURIComponent(item.id)+'.html';
          a.textContent=item.title;
          row.append(a);
          return row;
        }));
        preview.hidden=!matching.length;
      }
      let visible=0;
      for(const row of results){
        row.hidden=zones.size>0&&!zones.has(row.dataset.cardZone);
        if(!row.hidden)visible++;
      }
      if(countNode)countNode.textContent='Показано '+visible+' '+plural(visible,'процедура','процедуры','процедур')+'.';
      if(page==='catalog'){
        try{
          const target=new URL(location.href);
          if(zones.size)target.searchParams.set('zones',[...zones].join(','));
          else target.searchParams.delete('zones');
          if(target.href!==location.href)history.replaceState(null,'',target);
        }catch(_err){}
      }
    }
    mapButtons.forEach(button=>button.addEventListener('click',()=>{
      const zone=button.dataset.zone;
      if(!validZones.has(zone))return;
      if(zones.has(zone))zones.delete(zone);else zones.add(zone);
      setZones();
    }));
    clearZone?.addEventListener('click',()=>{zones.clear();setZones();});
    setZones();
  }

  const hero=$('.hero');
  if(hero){
    let frame=0, px=0, py=0;
    function paint(){
      frame=0;
      const b=hero.getBoundingClientRect();
      if(b.bottom<=0||motion.matches)return;
      hero.style.setProperty('--hx',px.toFixed(2)+'px');
      hero.style.setProperty('--hy',(py+Math.min(18,Math.max(0,-b.top*.062))).toFixed(2)+'px');
    }
    const queue=()=>{if(!frame&&!motion.matches)frame=requestAnimationFrame(paint);};
    document.addEventListener('scroll',queue,{passive:true});
    hero.addEventListener('pointermove',e=>{
      if(!fine.matches||motion.matches||e.pointerType==='touch')return;
      const b=hero.getBoundingClientRect();
      px=((e.clientX-b.left)/b.width-.5)*12;
      py=((e.clientY-b.top)/b.height-.5)*8;
      queue();
    },{passive:true});
    hero.addEventListener('pointerleave',()=>{px=0;py=0;queue();},{passive:true});
  }
  const pause=$('[data-pearl-pause]');
  const canvas=$('[data-pearl-canvas]');
  if(pause&&canvas){
    function preparePause(){
      const scene=canvas._pearl;
      if(!scene||typeof scene.pause!=='function'||typeof scene.resume!=='function'){
        pause.hidden=true;
        return;
      }
      pause.hidden=motion.matches;
      const isPaused=scene.paused;
      pause.setAttribute('aria-pressed',String(isPaused));
      pause.textContent=isPaused?'Продолжить анимацию':'Пауза анимации';
    }
    pause.addEventListener('click',()=>{
      const scene=canvas._pearl;
      if(!scene)return;
      if(scene.paused)scene.resume();else scene.pause();
      preparePause();
    });
    if(document.readyState==='complete')preparePause();
    else window.addEventListener('load',preparePause,{once:true});
    motion.addEventListener?.('change',preparePause);
  }
  if('IntersectionObserver' in window&&!motion.matches){
    const choreo=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){
        e.target.classList.add(e.target.hasAttribute('data-flow')?'flow-shine':'chapter-in');
        choreo.unobserve(e.target);
      }
    },{threshold:.24});
    $$('[data-flow], [data-reveal]').forEach(x=>choreo.observe(x));
  }

  document.documentElement.classList.remove('no-js');
  refresh();
})();
