/* Milana: position-driven editorial masks and image depth, no scroll lock. */
(() => {
  'use strict';
  function measure(top,height,view){
    const clamp=n=>Math.max(0,Math.min(1,n));
    const enter=clamp((view-top)/Math.min(height*.83,view*.64));
    const eased=enter*enter*(3-2*enter);
    return {zoom:1+(1-eased)*.107,inset:(1-eased)*11.5};
  }
  if(typeof module!=='undefined'){module.exports={measure};return;}
  const windows=[...document.querySelectorAll('[data-window]')];
  if(!windows.length)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const visible=new Set();
  let frame=0;
  function paint(){
    frame=0;
    if(document.hidden||reduce.matches)return;
    const view=innerHeight;
    const samples=[...visible].map(el=>[el,el.getBoundingClientRect()]);
    for(const [el,box] of samples){
      const {zoom,inset}=measure(box.top,box.height,view);
      el.style.setProperty('--lens-zoom',zoom.toFixed(4));
      el.style.setProperty('--lens-inset',inset.toFixed(2)+'%');
      el.classList.add('lens-near');
    }
  }
  function queue(){if(!frame&&!reduce.matches&&!document.hidden)frame=requestAnimationFrame(paint);}
  const reset=()=>{
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    if(reduce.matches)for(const el of windows){el.classList.remove('lens-near');el.style.removeProperty('--lens-inset');el.style.removeProperty('--lens-zoom');}
    queue();
  };
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting)visible.add(entry.target);
        else{visible.delete(entry.target);entry.target.classList.remove('lens-near');entry.target.style.removeProperty('--lens-inset');entry.target.style.removeProperty('--lens-zoom');}
      }
      queue();
    },{rootMargin:'10% 0px'});
    windows.forEach(el=>observer.observe(el));
  }else windows.forEach(el=>visible.add(el));
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue,{passive:true});
  document.addEventListener('visibilitychange',reset);
  reduce.addEventListener?.('change',reset);
  queue();
})();
