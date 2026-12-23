(function(){
  'use strict';
  function mountPage(){
  const cleanups=[];
  let alive=true;
  const listen=(target,type,callback,options)=>{target.addEventListener(type,callback,options);cleanups.push(()=>target.removeEventListener(type,callback,options));};
  const watch=(callback,options)=>{const observer=new IntersectionObserver(callback,options);cleanups.push(()=>observer.disconnect());return observer;};
  const catalog=window.CosmetologyDemoCatalog;
  if(!catalog)return ()=>{};
  const $=(query,target=document)=>target.querySelector(query);
  const $$=(query,target=document)=>Array.from(target.querySelectorAll(query));
  const key='cosmetology-editorial-demo-v1-selection';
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
  const demoDialog=$('#demo-dialog');
  const demoText=$('#demo-draft-copy');
  const demoClose=$('#demo-dialog-close');
  if(typeof demoDialog?.showModal==='function'&&demoText&&demoClose){
    $$('[data-demo-preview]').forEach(trigger=>listen(trigger,'click',e=>{
      e.preventDefault();
      demoText.textContent=catalog.draft(catalog.quote([...chosen]).chosen);
      if(!demoDialog.open)demoDialog.showModal();
    }));
    listen(demoClose,'click',()=>demoDialog.close());
    listen(demoDialog,'click',e=>{if(e.target===demoDialog)demoDialog.close();});
  }
  const byId=new Map(catalog.services.map(x=>[x.id,x]));
  const summary=$('#quote-summary');
  const picked=$('#picked-services');
  const total=$('#quote-total');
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
      const shortCaption=$('[data-short-add]',button);
      if(shortCaption)shortCaption.textContent=isOn?'Убрать':'Добавить';
      const mark=$('[aria-hidden=true]',button);
      if(mark)mark.textContent=isOn?'✓':'+';
    });
    if(summary)summary.textContent=count?('Выбрано '+count+' '+plural(count,'процедура','процедуры','процедур')+'.'):'Пока ничего не выбрано.';
    if(picked){picked.replaceChildren(...result.chosen.map(pickRow));picked.hidden=!count;}
    if(total)total.textContent=result.total===null?(count?'Уточняется':'Не рассчитана'):catalog.formatPrice(result.total);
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
    watch(entries=>{
      if(!alive)return;
      dockObserved=Boolean(entries[0]?.isIntersecting);
      refreshDock(chosen.size);
    },{threshold:.12}).observe(panel);
  }
  listen(window,'storage',e=>{if(e.key===key||e.key===null){chosen=stored();refresh();}});
  listen(window,'pageshow',e=>{if(e.persisted&&store){chosen=stored();refresh();}});

  const scope=$('[data-filter-scope]');
  if(scope){
    const controls=$$('[data-filter]',scope);
    const rows=$$('[data-card-zone]',scope);
    const result=$('[data-result-count]',scope);
    const figure=$('[data-filter-visual]',scope);
    const photos=Object.freeze({
      all:['editorial-treatment-glass','Иллюстрация уходовой сцены'],
      face:['editorial-treatment-glass','Иллюстрация ухода за лицом'],
      body:['editorial-body-glass','Иллюстрация ухода за телом'],
      legs:['editorial-legs-glass','Иллюстрация ухода за ногами']
    });
    let visualRequest=0;
    const photoSizes='(max-width: 700px) 260px, (max-width: 850px) 42vw, 40vw';
    const photoWidths={treatment:1200,body:1040,legs:1040};
    const photoCache=new Map();
    const initialPhoto=figure&&$('img',figure);
    const locationZones=()=>new Set(allowed((new URLSearchParams(location.search).get('zones')||'').split(','),validZones));
    let active=page==='home'?new Set(['face']):locationZones();
    function getPhoto(file){
      const existing=photoCache.get(file);
      if(existing)return existing;
      const source='./assets/'+file+'.webp';
      const img=initialPhoto?.getAttribute('src')===source&&(!initialPhoto.complete||initialPhoto.naturalWidth)?initialPhoto:new Image();
      const record={img,state:'loading',waiters:[]};
      photoCache.set(file,record);
      const settle=ok=>{
        if(record.state==='ready'||record.state==='failed')return;
        record.state=ok?'ready':'failed';
        if(!ok)photoCache.delete(file);
        for(const callback of record.waiters.splice(0))callback(ok?img:null);
      };
      const loaded=()=>{
        if(record.state!=='loading')return;
        if(!img.naturalWidth){settle(false);return;}
        record.state='decoding';
        // decode() makes the first paint of the detached image ready for the next tap.
        try{
          if(typeof img.decode==='function')img.decode().then(()=>settle(true),()=>settle(Boolean(img.naturalWidth)));
          else settle(true);
        }catch(_err){settle(Boolean(img.naturalWidth));}
      };
      img.addEventListener('load',loaded,{once:true});
      img.addEventListener('error',()=>settle(false),{once:true});
      if(img!==initialPhoto){
        const kind=file.split('-')[1];
        img.alt='';img.decoding='async';
        img.sizes=photoSizes;
        img.srcset='./assets/'+file+'-mobile.webp 820w, '+source+' '+photoWidths[kind]+'w';
        img.src=source;
      }else if(img.complete){
        if(img.naturalWidth)loaded();else settle(false);
      }else{
        // The HTML image starts lazy; warming only once the hero is loaded is intentional.
        img.loading='eager';
      }
      return record;
    }
    function showPhoto(zone){
      if(!figure)return;
      const serial=++visualRequest, [file,caption]=photos[zone];
      const current=$('img',figure), figcaption=$('figcaption',figure);
      const source='./assets/'+file+'.webp';
      if(current.getAttribute('src')===source&&(!current.complete||current.naturalWidth)){figcaption.textContent=caption;return;}
      const use=next=>{
        if(!alive||!next||serial!==visualRequest)return;
        const visible=$('img',figure);
        if(next!==visible){
          next.width=next.naturalWidth;next.height=next.naturalHeight;
          next.className='photo-change';
          visible.replaceWith(next); // keep the previous image visible until decoding succeeds
        }
        figcaption.textContent=caption;
      };
      const record=getPhoto(file);
      if(record.state==='ready')use(record.img);
      else if(record.state!=='failed')record.waiters.push(use);
    }
    if(figure){
      let warmed=false;
      const warm=()=>{
        if(warmed||!alive)return;
        warmed=true;
        Object.values(photos).forEach(([file])=>getPhoto(file));
      };
      const hero=$('.hero-image img');
      if(hero&&!hero.complete){
        listen(hero,'load',warm,{once:true});
        listen(hero,'error',warm,{once:true});
        listen(window,'load',warm,{once:true});
      }else warm();
    }
    function updateZone(){
      controls.forEach(button=>{
        const zone=button.dataset.filter;
        button.setAttribute('aria-pressed',String(zone==='all'?!active.size:active.has(zone)));
      });
      let visible=0;
      for(const row of rows){
        row.hidden=active.size>0&&!active.has(row.dataset.cardZone);
        if(!row.hidden)visible++;
      }
      const labels=[...active].map(z=>catalog.zones[z]);
      if(result)result.textContent=(labels.length?labels.join(', '):'Все зоны')+': '+visible+' '+plural(visible,'процедура','процедуры','процедур')+'.';
      showPhoto(active.size===1?[...active][0]:'all');
      if(page==='catalog'){
        try{
          const target=new URL(location.href);
          if(active.size)target.searchParams.set('zones',[...active].join(','));else target.searchParams.delete('zones');
          if(target.href!==location.href)history.replaceState(null,'',target);
        }catch(_err){}
      }
    }
    controls.forEach(button=>button.addEventListener('click',()=>{
      const zone=button.dataset.filter;
      if(zone==='all')active.clear();
      else if(validZones.has(zone)){
        if(page==='home')active=new Set([zone]);
        else if(active.has(zone))active.delete(zone);
        else active.add(zone);
      }else return;
      updateZone();
    }));
    if(page==='catalog')listen(window,'popstate',()=>{if(new URL(location.href).pathname.endsWith('/catalog.html')){active=locationZones();updateZone();}});
    updateZone();
  }

  // Independent, one-shot reveals. Text and controls never wait for the art.
  if('IntersectionObserver' in window&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    const images=watch((entries,observer)=>{
      for(const entry of entries)if(entry.isIntersecting){
        entry.target.classList.add('is-revealed');observer.unobserve(entry.target);
      }
    },{threshold:.12});
    $$('[data-photo-reveal]').forEach(node=>images.observe(node));
    const hero=$('.hero');
    if(hero){
      const light=watch(entries=>hero.classList.toggle('has-light',entries[0].isIntersecting),{threshold:.04});
      light.observe(hero);
    }
  }
  document.documentElement.classList.remove('no-js');
  refresh();
  return ()=>{alive=false;for(const cleanup of cleanups)cleanup();};
  }
  // Brief, compositor-only feedback replaces the browser's rectangular tap flash.
  // Single delegated listener covers new local pages and existing detail pages.
  const tapSelector='button:not(:disabled),.button,.masthead nav a,.brand,.text-link';
  const tapAnimations=new WeakMap();
  document.addEventListener('click',event=>{
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||
       window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const control=event.target.closest?.(tapSelector);
    if(!control||control.disabled||control.getAttribute('aria-disabled')==='true'||typeof control.animate!=='function')return;
    tapAnimations.get(control)?.cancel();
    const animation=control.animate([
      {transform:'scale(1.015)'},{transform:'scale(1.032)',offset:.33},{transform:'scale(1)'}
    ],{duration:280,easing:'ease-out'});
    tapAnimations.set(control,animation);
  },{capture:true});
  // The actual catalog and home files remain independently addressable. Their other
  // main regions are present in inert templates, activated only for ordinary local links.
  let dispose=mountPage();
  const initialPage=document.body.dataset.page;
  const main=document.querySelector('main');
  const alternate=document.querySelector('template[data-local-page]');
  if(!main||!alternate||!alternate.content||!['home','catalog'].includes(initialPage)||!window.history?.pushState)return;
  const rootURL=new URL('./',window.location.href);
  const homePath=rootURL.pathname;
  const catalogPath=new URL('catalog.html',rootURL).pathname;
  const templates=new Map([[initialPage,main.outerHTML],[alternate.dataset.localPage,alternate.innerHTML]]);
  const metadata=new Map([[initialPage,{title:document.title,description:$meta()?.content||''}],[alternate.dataset.localPage,{title:alternate.dataset.title,description:alternate.dataset.description}]]);
  const pageFor=url=>url.origin===rootURL.origin?(url.pathname===homePath||url.pathname===homePath+'index.html'?'home':url.pathname===catalogPath?'catalog':null):null;
  const nav=()=>Array.from(document.querySelectorAll('.masthead nav a'));
  function $meta(){return document.querySelector('meta[name="description"]');}
  function setHeader(page){
    const links=nav();
    if(links.length===3){
      links[0].setAttribute('href',page==='home'?'#main':'./');
      links[1].setAttribute('href',page==='catalog'?'#main':'./catalog.html');
      links[2].setAttribute('href',page==='home'?'#contact':'./#contact');
      links.forEach((link,i)=>{if((page==='home'&&i===0)||(page==='catalog'&&i===1))link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
    }
    for(const brand of document.querySelectorAll('a.brand'))brand.setAttribute('href',page==='home'?'#main':'./');
    // Demo nav CTA uses its own local dialog; preserve that trigger.
    const cta=document.querySelector('.nav-cta[data-demo-preview]');
    if(cta)cta.setAttribute('href',page==='home'?'#contact':'./#contact');
  }
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let scrollFrame=0;
  function cancelScroll(){
    if(scrollFrame){window.cancelAnimationFrame(scrollFrame);scrollFrame=0;}
  }
  function focusTarget(node){
    if(!node)return;
    node.setAttribute('tabindex','-1');
    node.focus({preventScroll:true});
  }
  function jump(url,position,focus,animate){
    cancelScroll();
    let target;
    try{target=url.hash&&url.hash!=='#main'&&document.getElementById(decodeURIComponent(url.hash.slice(1)));}catch(_err){}
    const focusNode=target||document.querySelector('main');
    const immediate=()=>{
      if(target)target.scrollIntoView({behavior:'auto',block:'start'});
      else window.scrollTo({top:position||0,left:0,behavior:'auto'});
      if(focus)focusTarget(focusNode);
    };
    if(!animate||motion?.matches||!window.requestAnimationFrame||!window.cancelAnimationFrame||!window.getComputedStyle)return immediate();
    const root=document.scrollingElement||document.documentElement;
    const start=window.scrollY||0;
    const padding=parseFloat(window.getComputedStyle(document.documentElement).scrollPaddingTop)||0;
    const desired=target?start+target.getBoundingClientRect().top-padding:position||0;
    const end=Math.max(0,Math.min(desired,root.scrollHeight-root.clientHeight));
    const distance=end-start;
    if(Math.abs(distance)<2)return immediate();
    const duration=Math.min(680,500+Math.abs(distance)*.075);
    let begun;
    const step=time=>{
      if(motion?.matches){scrollFrame=0;return immediate();}
      if(begun===undefined)begun=time;
      const t=Math.min(1,(time-begun)/duration);
      const ease=.5-.5*Math.cos(Math.PI*t);
      window.scrollTo({top:start+distance*ease,left:0,behavior:'auto'});
      if(t<1)scrollFrame=window.requestAnimationFrame(step);
      else{scrollFrame=0;if(focus)focusTarget(focusNode);}
    };
    scrollFrame=window.requestAnimationFrame(step);
  }
  function render(page,url,position,focus,animate){
    if(document.body.dataset.page!==page){
      const inert=document.createElement('template');
      inert.innerHTML=templates.get(page);
      const next=inert.content.querySelector('main');
      if(!next){window.location.assign(url.href);return;}
      dispose();
      if(animate&&!motion?.matches)next.classList?.add('nav-enter');
      document.querySelector('main').replaceWith(next);
      document.body.dataset.page=page;
      setHeader(page);
      const meta=metadata.get(page);document.title=meta.title;if($meta())$meta().content=meta.description;
      dispose=mountPage();
    }else if(!animate)document.querySelector('main')?.classList?.remove('nav-enter');
    jump(url,position,focus,animate);
  }
  // Manual scrolling or a newer navigation always takes over from the animation.
  for(const event of ['wheel','touchstart','pagehide'])window.addEventListener(event,cancelScroll,{passive:true});
  window.addEventListener('keydown',event=>{
    if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','Spacebar'].includes(event.key))cancelScroll();
  });
  function remember(){try{history.replaceState({...history.state,localScroll:window.scrollY||0},'',window.location.href);}catch(_err){}}
  setHeader(initialPage);
  // A real href is retained so opening in another tab, navigating without JS, or detail pages remain native.
  document.addEventListener('click',event=>{
    const a=event.target.closest?.('a[href]');
    if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.hasAttribute('download')||a.hasAttribute('data-demo-preview')||(a.target&&a.target!=='_self'))return;
    const url=new URL(a.href,window.location.href),page=pageFor(url);
    if(!page)return;
    event.preventDefault();
    if(url.href!==window.location.href){
      remember();
      try{history.pushState({localScroll:0},'',url.href);}catch(_err){window.location.assign(url.href);return;}
    }
    render(page,url,0,true,true);
  });
  try{history.scrollRestoration='manual';}catch(_err){}
  window.addEventListener('popstate',event=>{
    const url=new URL(window.location.href),page=pageFor(url);
    if(page)render(page,url,event.state?.localScroll||0,false);
  });
})();
