/* A ceramic portrait, not a 360° turntable. The photographed texture is registered
   to a very shallow relief: silhouette distance + low-frequency modelling light.
   All drawing is local WebGL 1; where unavailable the same hand-lit image remains. */
(function (root) {
  'use strict';
  const VS = `
    attribute vec3 point; // unit-square u/v (v=0 at the top), sculptural relief
    uniform vec2 fit, turn, drift;
    uniform float roll;
    varying vec2 uv;
    void main() {
      uv=point.xy;
      vec3 p=vec3(point.x*2.-1.,1.-point.y*2.,point.z-.12);
      float sx=sin(turn.y),cx=cos(turn.y),sy=sin(turn.x),cy=cos(turn.x);
      p=vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);
      p=vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);
      vec2 xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.xy;
      gl_Position=vec4((xy*(1.+p.z*.055)+drift)*fit,0.,1.);
    }`;
  const FS = `
    precision mediump float;
    uniform sampler2D portrait;
    uniform float glint;
    varying vec2 uv;
    void main(){
      vec4 c=texture2D(portrait,uv);
      // The subtle turn changes reflected light on one side, not skin colour.
      c.rgb*=1.+glint*(uv.x-.5)*.045;
      gl_FragColor=c;
    }`;
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function relief(pixels, n) {
    // Chamfer distance from the *actual* porcelain contour shapes the silhouette.
    const a=new Float32Array(n*n), dist=new Float32Array(n*n);
    const inside=(i)=>pixels[4*i+3]>64;
    const d=Math.SQRT2;
    for(let i=0;i<dist.length;i++) dist[i]=inside(i)?n:0;
    for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
      const i=y*n+x;dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-n]+1,dist[i-n-1]+d,dist[i-n+1]+d);
    }
    for(let y=n-2;y>0;y--)for(let x=n-2;x>0;x--){
      const i=y*n+x;dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+n]+1,dist[i+n-1]+d,dist[i+n+1]+d);
    }
    for(let i=0;i<a.length;i++){
      const lum=(pixels[4*i]*.3+pixels[4*i+1]*.6+pixels[4*i+2]*.1)/255;
      const weight=clamp(dist[i]/(n*.135),0,1);
      const envelope=Math.sin(weight*Math.PI/2);
      a[i]=inside(i)?(.055+.255*envelope+(.085*(lum-.65))*envelope):0;
    }
    const coords=[],indices=[];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=y*n+x; coords.push(x/(n-1),y/(n-1),a[i]);
      if(x<n-1&&y<n-1)indices.push(i,i+1,i+n,i+n,i+1,i+n+1);
    }
    return {points:new Float32Array(coords),indices:new Uint16Array(indices)};
  }
  function prepareGL(canvas,img) {
    let gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,stencil:false,powerPreference:'low-power'});
    if(!gl)return null;
    const n=55,thumb=document.createElement('canvas');thumb.width=thumb.height=n;
    const cx=thumb.getContext('2d',{willReadFrequently:true});cx.drawImage(img,0,0,n,n);
    const shape=relief(cx.getImageData(0,0,n,n).data,n);
    const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('porcelain shader');return s;};
    const vs=shader(gl.VERTEX_SHADER,VS),fs=shader(gl.FRAGMENT_SHADER,FS),p=gl.createProgram();
    gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('porcelain program');gl.useProgram(p);
    const vb=gl.createBuffer(),eb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,shape.points,gl.STATIC_DRAW);
    const ai=gl.getAttribLocation(p,'point');gl.enableVertexAttribArray(ai);gl.vertexAttribPointer(ai,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,shape.indices,gl.STATIC_DRAW);
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(p,'portrait'),0);
    const loc=Object.fromEntries(['fit','turn','drift','roll','glint'].map(k=>[k,gl.getUniformLocation(p,k)]));
    gl.clearColor(0,0,0,0);
    return {
      draw(w,h,yaw,pitch,roll,dx,dy){if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(loc.fit,Math.min(1,h/w),Math.min(1,w/h)); gl.uniform2f(loc.turn,yaw,pitch);gl.uniform2f(loc.drift,dx,dy);
        gl.uniform1f(loc.roll,roll);gl.uniform1f(loc.glint,Math.sin(yaw)*2.);
        gl.drawElements(gl.TRIANGLES,shape.indices.length,gl.UNSIGNED_SHORT,0);
      },
      destroy(){gl.deleteTexture(tex);gl.deleteBuffer(vb);gl.deleteBuffer(eb);gl.deleteProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);}
    };
  }
  function pose(phase, ox=0, oy=0) {
    return {
      yaw:Math.sin(phase*.78)*.145+ox*.085,
      pitch:Math.sin(phase*.48+.55)*.047+oy*.040,
      roll:Math.sin(phase*.51)*.013,
      dx:Math.sin(phase*.60)*.015,
      dy:Math.sin(phase*.66)*.017
    };
  }
  function initSculpture(cv){
    if(cv._pearl)return cv._pearl;const m=cv.closest('[data-pearl-scene]'),img=m?.querySelector('picture img, img');if(!img)return null;
    const mq=root.matchMedia('(prefers-reduced-motion: reduce)'),dpr=Math.min(root.devicePixelRatio||1,1.65);
    let gpu=null,attempted=false,lost=false,paused=false,dead=false,visible=false,req=0,last=0,phase=0,ox=0,oy=0,tx=0,ty=0,w=1,h=1,io,ro;
    const stop=()=>{if(req)root.cancelAnimationFrame(req);req=0;last=0;};
    const active=()=>!dead&&!paused&&!mq.matches&&!document.hidden&&visible;
    const flat=()=>{m.classList.remove('is-3d-ready');img.style.transform='';};
    function size(){const b=cv.getBoundingClientRect();const k=Math.min(dpr,1000/Math.max(1,b.width,b.height));w=Math.max(1,Math.round(b.width*k));h=Math.max(1,Math.round(b.height*k));}
    function draw(ts){
      req=0;if(!active())return;
      if(!last||ts-last>=32){
        const dt=last?Math.min(.08,(ts-last)/1000):0;last=ts;phase+=dt;
        const s=1-Math.exp(-9*dt);ox+=(tx-ox)*s;oy+=(ty-oy)*s;
        const {yaw,pitch,roll,dx,dy}=pose(phase,ox,oy);
        if(!gpu&&!attempted&&!lost&&img.complete&&img.naturalWidth){attempted=true;try{gpu=prepareGL(cv,img);}catch(_){gpu=null;}}
        if(gpu&&!lost){
          img.style.transform='';gpu.draw(w,h,yaw,pitch,roll,dx,dy);m.classList.add('is-3d-ready');
        }else if(img.complete&&img.naturalWidth){
          // Lightweight compositor-only treatment; never request another image.
          img.style.transform='perspective(850px) translate('+(dx*45).toFixed(2)+'%,'+(-dy*45).toFixed(2)+'%) rotateY('+(yaw*30).toFixed(2)+'deg) rotateX('+(-pitch*23).toFixed(2)+'deg) rotate('+(-roll*40).toFixed(2)+'deg)';
        }
      }
      req=root.requestAnimationFrame(draw);
    }
    function sync(){if(mq.matches||dead){stop();flat();return;}if(!active()||!img.complete||!img.naturalWidth){stop();return;}if(!req)req=root.requestAnimationFrame(draw);}
    const aim=e=>{const b=m.getBoundingClientRect();tx=clamp((e.clientX-b.left)/Math.max(1,b.width)*2-1,-1,1);ty=clamp((e.clientY-b.top)/Math.max(1,b.height)*2-1,-1,1);};
    const reset=()=>{tx=ty=0;};const lose=e=>{e.preventDefault();lost=true;gpu=null;flat();sync();};const restore=()=>{lost=false;attempted=false;sync();};
    const handlers=[['pointermove',aim],['pointerdown',aim],['pointerup',reset],['pointerleave',reset],['pointercancel',reset]];
    for(const [e,f]of handlers)m.addEventListener(e,f,{passive:true});
    cv.addEventListener('webglcontextlost',lose);cv.addEventListener('webglcontextrestored',restore);img.addEventListener('load',sync);
    document.addEventListener('visibilitychange',sync);if(mq.addEventListener)mq.addEventListener('change',sync);else mq.addListener(sync);
    size();if('ResizeObserver'in root){ro=new ResizeObserver(size);ro.observe(cv);}else root.addEventListener('resize',size,{passive:true});
    cv._pearl={get paused(){return paused;},pause(){paused=true;stop();},resume(){paused=false;sync();},destroy(){
      dead=true;stop();flat();io?.disconnect();ro?.disconnect();root.removeEventListener('resize',size);
      img.removeEventListener('load',sync);document.removeEventListener('visibilitychange',sync);
      if(mq.removeEventListener)mq.removeEventListener('change',sync);else mq.removeListener(sync);
      cv.removeEventListener('webglcontextlost',lose);cv.removeEventListener('webglcontextrestored',restore);
      for(const [e,f]of handlers)m.removeEventListener(e,f);gpu?.destroy();delete cv._pearl;
    }};
    if('IntersectionObserver'in root){io=new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync();});io.observe(m);}else{visible=true;sync();}
    return cv._pearl;
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={relief,pose,VS,FS,initSculpture};return;}
  root.initSculpture=initSculpture;
  const auto=()=>document.querySelectorAll('[data-pearl-canvas]').forEach(initSculpture);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto,{once:true});else auto();
})(typeof window==='undefined'?globalThis:window);
