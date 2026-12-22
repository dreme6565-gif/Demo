/* Milana • ambient pearl. One existing photo, one texture lookup per fragment.
   Distortion/light are evaluated on a coarse grid, not for each screen pixel. */
(() => {
  'use strict';
  const VS = `attribute vec2 point;
    uniform vec2 fit;
    uniform vec3 phase;
    uniform float strength;
    varying vec2 uv;
    varying vec2 original;
    varying float sheen;
    void main(){
      gl_Position=vec4(point.x*2.0-1.0,1.0-point.y*2.0,0.,1.);
      vec2 p=vec2((point.x-.5)/fit.x+.5, point.y/fit.y);
      original=p;
      vec2 margin=smoothstep(vec2(0.),vec2(.105),min(p,1.-p));
      float lens=margin.x*margin.y*strength;
      float body=.40+.60*smoothstep(.04,.71,p.x+.23*(1.-p.y));
      float fold=sin(5.8*p.y-2.7*p.x+phase.x);
      float curl=sin(6.7*p.x+3.4*p.y-phase.y);
      float drift=sin(3.1*p.y+5.0*p.x-phase.z);
      uv=p+lens*body*vec2(.017*fold+.008*drift,.016*curl-.006*fold);
      float ridge=sin(8.7*p.x+5.8*p.y-phase.y+.6*curl);
      sheen=lens*body*(.014*ridge+.008*drift);
    }`;
  const FS = `precision mediump float;
    uniform sampler2D pearl;
    varying vec2 uv;
    varying vec2 original;
    varying float sheen;
    void main(){
      if(min(min(original.x,original.y),min(1.-original.x,1.-original.y))<0.) discard;
      vec4 c=texture2D(pearl,uv);
      float light=smoothstep(.28,.92,c.g)*sheen;
      gl_FragColor=vec4(clamp(c.rgb+light*vec3(1.,.91,.79),0.,1.),c.a);
    }`;
  // Export only in an offline test, never a global in the browser.
  if(typeof document==='undefined'){if(typeof module!=='undefined')module.exports={VS,FS};return;}
  const pic=document.querySelector('picture.hero-picture'), img=pic?.querySelector('img');
  if(!img) return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'), narrow=matchMedia('(max-width: 700px)');
  const layer=document.createElement('span');let canvas=document.createElement('canvas');
  layer.className='hero-picture hero-flow-layer'; layer.setAttribute('aria-hidden','true');layer.appendChild(canvas);pic.after(layer);
  let gl, program, vertices, indices, texture, U, count=0, source='',gpuFailed=false;
  let onscreen=typeof IntersectionObserver==='undefined',eligible=false,frame=0,timer=0,primed=false;
  let elapsed=0,previous=0,w=0,h=0,needSize=true,painted=false;
  function showSource(){layer.classList.remove('is-painted');pic.classList.remove('is-flow-source');painted=false;}
  function pause(){clearTimeout(timer);cancelAnimationFrame(frame);frame=timer=previous=0;}
  function gpu(){
    gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});
    if(!gl) return false;
    const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('shader');}return s;};
    program=gl.createProgram(); const v=sh(gl.VERTEX_SHADER,VS),f=sh(gl.FRAGMENT_SHADER,FS);
    gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('link');gl.useProgram(program);
    const xy=[],tri=[],nx=32,ny=24;
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){xy.push(x/nx,y/ny);if(x<nx&&y<ny){let i=y*(nx+1)+x;tri.push(i,i+1,i+nx+1,i+1,i+nx+2,i+nx+1);}}
    const buffer=(target,data)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;};
    vertices=buffer(gl.ARRAY_BUFFER,new Float32Array(xy));const attr=gl.getAttribLocation(program,'point');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
    indices=buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri));count=tri.length;
    texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    for(const [name,value] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D,name,value);
    U={};for(const name of ['fit','phase','strength','pearl'])U[name]=gl.getUniformLocation(program,name);
    gl.uniform1i(U.pearl,0);gl.clearColor(0,0,0,0);return true;
  }
  let soft,cache,cw,ch,pad,left;
  function dropGL(){
    if(gl&&!gl.isContextLost()){gl.deleteTexture(texture||null);gl.deleteBuffer(indices||null);gl.deleteBuffer(vertices||null);gl.deleteProgram(program||null);}
    program=vertices=indices=texture=gl=null;
  }
  function software(){
    try{
      dropGL();
      // A canvas previously bound to WebGL cannot be rebound to a 2D context.
      const next=document.createElement('canvas');soft=next.getContext('2d',{alpha:true});if(!soft)return false;
      cache=document.createElement('canvas');if(!cache.getContext('2d')){soft=null;return false;}
      canvas.replaceWith(next);canvas=next;canvas.setAttribute('data-flow','canvas2d');
      source='';needSize=true;return true;
    }catch{soft=null;return false;}
  }
  function fallback(){
    gpuFailed=true;pause();showSource();dropGL();soft=cache=null;
    pic.classList.toggle('flow-drift',!reduce.matches);pic.classList.toggle('flow-visible',eligible);
  }
  function prepareSoft(){
    const W=canvas.width,H=canvas.height,fit=(narrow.matches?Math.max:Math.min)(W/img.naturalWidth,H/img.naturalHeight);
    cw=Math.max(1,Math.round(img.naturalWidth*fit));ch=Math.max(1,Math.round(img.naturalHeight*fit));left=(W-cw)/2;
    // Decode/resize once, not 36 times per frame. Pad with real edge colours so
    // a locally sheared band never reveals a transparent side of the photo.
    pad=Math.ceil(cw*.033)+2;cache.width=cw+2*pad;cache.height=ch;
    const c=cache.getContext('2d');c.drawImage(img,pad,0,cw,ch);
    c.drawImage(img,0,0,1,img.naturalHeight,0,0,pad,ch);
    c.drawImage(img,img.naturalWidth-1,0,1,img.naturalHeight,pad+cw,0,pad,ch);
  }
  function drawSoft(t){
    const n=36,s=Math.min(t*1.6,1),ctx=soft;
    // Each band is an affine shear interpolating between neighbouring knots.
    // Both endpoints are pinned; local swirls and highlights travel with the photo.
    let x0=0,y0=0;ctx.save();ctx.beginPath();ctx.rect(left,0,cw,ch);ctx.clip();
    for(let i=1;i<=n;i++){
      const v=i/n,amp=Math.sin(Math.PI*v)*s;
      const x1=cw*amp*(.018*Math.sin(6.7*v+t*.61)+.008*Math.sin(3.2*v-t*.44));
      const y1=ch*(v+amp*(.014*Math.sin(8.1*v-t*.46)+.007*Math.sin(3.6*v+t*.52)));
      const sy=(i-1)*ch/n,sh=ch/n,dh=y1-y0,shear=(x1-x0)/dh;
      ctx.setTransform(1,0,shear,1,x0-shear*y0,0);
      // Subpixel overlap samples neighbouring source rows too, avoiding hairlines.
      const bleed=i<n?Math.min(.8,(ch-sy-sh)*dh/sh):0;
      ctx.drawImage(cache,0,sy,cache.width,sh+bleed*sh/dh,left-pad,y0,cache.width,dh+bleed);
      x0=x1;y0=y1;
    }ctx.restore();
  }
  function render(now){
    frame=0;if(!eligible||gpuFailed||!img.complete||!img.naturalWidth)return;
    try{
      if(!program&&!soft&&!gpu()&&!software()){fallback();return;}
      if(source!==(img.currentSrc||img.src)){
        if(!soft)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);source=img.currentSrc||img.src;needSize=true;
      }
      if(needSize){
        needSize=false;w=layer.clientWidth;h=layer.clientHeight;if(!w||!h){needSize=true;return;}
        const cap=soft?(narrow.matches?620:820):(narrow.matches?660:1120);
        const ratio=Math.min(window.devicePixelRatio||1,narrow.matches?1.4:1.2,cap/Math.max(w,h));
        canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
        if(soft){prepareSoft();}else{
          gl.viewport(0,0,canvas.width,canvas.height);
          const fit=(narrow.matches?Math.max:Math.min)(w/img.naturalWidth,h/img.naturalHeight);
          gl.uniform2f(U.fit,img.naturalWidth*fit/w,img.naturalHeight*fit/h);
        }
      }
      if(previous)elapsed+=Math.min((now-previous)/1000,.12);previous=now;
      if(soft){drawSoft(elapsed);}else{
        const p=elapsed,k=Math.PI*2;gl.uniform3f(U.phase,(p*.64)%k,(p*.41)%k,(p*.52)%k);
        gl.uniform1f(U.strength,Math.min(p*1.6,1));gl.clear(gl.COLOR_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
      }
      if(!painted){layer.classList.add('is-painted');pic.classList.add('is-flow-source');painted=true;}
      // Sleep between frames; avoid a 60/120-Hz rAF loop for a slow effect.
      timer=setTimeout(()=>{timer=0;if(eligible)frame=requestAnimationFrame(render);},soft?43:34);
    }catch{if(!soft&&software()){sync();}else fallback();}
  }
  function sync(){
    eligible=onscreen&&!document.hidden&&!reduce.matches;
    if(gpuFailed){pic.classList.toggle('flow-drift',!reduce.matches);pic.classList.toggle('flow-visible',eligible);}
    if(!eligible){pause();if(reduce.matches)showSource();return;}
    if(!gpuFailed&&!frame&&!timer&&img.complete&&img.naturalWidth){
      if(primed){frame=requestAnimationFrame(render);return;}
      // A full browser paint with the native photo first, also on a memory-cache hit.
      frame=requestAnimationFrame(()=>{frame=0;primed=true;sync();});
    }
  }
  function resized(){needSize=true;sync();}
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(resized).observe(pic);else window.addEventListener('resize',resized,{passive:true});
  const listen=(m,f)=>m.addEventListener?m.addEventListener('change',f):m.addListener(f);
  listen(reduce,sync);listen(narrow,resized);img.addEventListener('load',resized);document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',()=>{eligible=false;pause();});window.addEventListener('pageshow',sync);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();showSource();if(software())sync();else fallback();});
  if(typeof IntersectionObserver!=='undefined'){
    new IntersectionObserver(entries=>{onscreen=entries[entries.length-1].isIntersecting;sync();}).observe(pic);
  }
  // Leave the native responsive image in place for initial paint and non-JS users.
  sync();
})();
