/* Native page scrolling controls the camera; selection is independent in site.js. */
(function(){
  'use strict';
  const world=document.querySelector('[data-atlas-scroll]');
  if(!world)return;
  const scene=world.querySelector('[data-atlas-scene]');
  const rig=world.querySelector('.atlas-rig');
  const label=world.querySelector('[data-atlas-active-label]');
  if(!scene||!rig)return;
  const sections=[...world.querySelectorAll('[data-atlas-chapter]')];
  const links=[...world.querySelectorAll('[data-atlas-control]')];
  const jumpers=[...world.querySelectorAll('[data-atlas-jump]')];
  const labels={all:'Выберите зону',face:'Лицо и шея',body:'Тело и руки',legs:'Ноги'};
  const valid=zone=>Object.prototype.hasOwnProperty.call(labels,zone);
  const mobileQuery=window.matchMedia('(max-width:760px)');
  let frame=0, pinned=null, active='';
  function setActive(zone, explicit=false){
    if(!valid(zone)||(active===zone&&!explicit))return;
    if(active!==zone){
      active=zone;
      scene.dataset.atlasActive=zone;
      world.dataset.atlasCurrent=zone;
      sections.forEach(section=>section.classList.toggle('is-active',section.dataset.atlasChapter===zone));
      links.forEach(link=>{
        if(link.dataset.atlasControl===zone)link.setAttribute('aria-current','true');
        else link.removeAttribute('aria-current');
      });
      if(label)label.textContent=labels[zone];
    }
    if(explicit)scene.dispatchEvent(new CustomEvent('atlas:focus',{bubbles:true,detail:{zone}}));
  }
  function keyboardFocusGuard(event){
    // If someone tabs into an off-screen chapter link, cameras follow normal browser focus scroll.
    if(event.key==='Tab'||event.key==='PageUp'||event.key==='PageDown'||event.key==='Home'||event.key==='End'||event.key==='Escape'||event.key===' ')pinned=null;
  }
  function detect(){
    frame=0;
    const viewport=window.innerHeight;
    const marker=mobileQuery.matches&&getComputedStyle(rig).position==='sticky'
      ?Math.min(viewport*.82,Math.max(viewport*.22,rig.getBoundingClientRect().bottom+33))
      :Math.min(185,viewport*.23);
    let zone='all';
    for(const section of sections){
      if(section.getBoundingClientRect().top<=marker)zone=section.dataset.atlasChapter;
    }
    if(pinned){
      if(zone===pinned.zone||Date.now()>pinned.until)pinned=null;
      else return;
    }
    if(world.getBoundingClientRect().bottom<=0||world.getBoundingClientRect().top>=viewport)return;
    setActive(zone);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(detect);}
  for(const node of [...links,...jumpers]){
    node.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button>0)return;
      const zone=node.dataset.atlasControl||node.dataset.atlasJump;
      if(!valid(zone))return;
      pinned={zone,until:Date.now()+1400};
      setActive(zone,true);
      // A repeated hash click need not produce either scroll or hashchange.
      setTimeout(schedule,1450);
    });
  }
  const touched=()=>{pinned=null;schedule();};
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('wheel',touched,{passive:true});
  window.addEventListener('touchmove',touched,{passive:true});
  window.addEventListener('keydown',keyboardFocusGuard);
  window.addEventListener('hashchange',schedule);
  window.addEventListener('pageshow',schedule);
  const initial=location.hash.match(/^#atlas-(face|body|legs)$/)?.[1];
  if(initial){
    pinned={zone:initial,until:Date.now()+1000};
    setTimeout(schedule,1050);
  }
  setActive(initial||'all');
  schedule();
})();
