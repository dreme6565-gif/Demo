/* Milana: single-texture optical lens; sphere normal per fragment, then diffuse caustic.
   WebGL is an enhancement. The picture + CSS caustic are always available. */
(() => {
  'use strict';
  const VERT=`attribute vec2 a;varying vec2 uv;
    void main(){gl_Position=vec4(a,0.,1.);uv=vec2(.5+.5*a.x,.5-.5*a.y);}`;
  const FRAG=`precision mediump float;
    varying vec2 uv;uniform sampler2D plate;uniform vec2 cover;uniform vec2 aim;
    uniform float t;uniform float ar;uniform float compact;uniform float force;
    void main(){
      vec2 p=(uv-.5)/cover+.5;
      vec2 xy=(uv-vec2(.50+.014*sin(t*.57)+aim.x*.018,.50+.012*cos(t*.62)+aim.y*.013))*vec2(ar,1.);
      float rad=mix(.48,.37,compact);
      vec2 sphere=xy/rad;
      float rr=dot(sphere,sphere);
      float depth=sqrt(max(0.,1.-rr));
      vec3 normal=normalize(vec3(sphere,depth));
      float shape=1.-smoothstep(.72,1.03,rr);
      float phase=2.3*t;
      float ripple=sin(10.*xy.y-6.*xy.x+phase*.47)*.009+sin(7.*xy.x+9.*xy.y-phase*.39)*.006;
      vec2 refraction=(normal.xy*(ripple+.003*depth)+aim*.005)*shape*force/cover;
      vec3 color=texture2D(plate,clamp(p+refraction,.001,.999)).rgb;
      float band=sin(15.*xy.x-12.*xy.y+t*.94+.9*depth);
      float sparkle=(pow(max(0.,band),4.)*.044+sin(phase*.21)*.012)*shape*force;
      vec3 light=vec3(1.,.86,.98);
      color=clamp(color+sparkle*light*(.65+.35*depth),0.,1.);
      gl_FragColor=vec4(color,1.);
    }`;
  if(typeof module!=='undefined'){module.exports={VERT,FRAG};return;}
  const stage=document.querySelector('[data-focus-stage]');
  const source=stage?.querySelector('picture img');
  const canvas=stage?.querySelector('[data-lens-canvas]');
  if(!stage||!source||!canvas)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const narrow=matchMedia('(max-width:700px)');
  const pointer=matchMedia('(hover:hover) and (pointer:fine)');
  let gl,program,tex,buffer,U;
  let visible=typeof IntersectionObserver==='undefined',failed=false,ready=false,dirty=true,lastSource='',timer=0,frame=0,last=0,seconds=0;
  let px=0,py=0,ax=0,ay=0;
  function fallback(){ready=false;stage.classList.remove('has-lens');}
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    clearTimeout(timer);
    timer=frame=last=0;
  }
  function initialize(){
    gl=canvas.getContext('webgl',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'low-power'});
    if(!gl)return false;
    const shader=(type,code)=>{
      const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(error);}
      return s;
    };
    program=gl.createProgram();
    const v=shader(gl.VERTEX_SHADER,VERT),f=shader(gl.FRAGMENT_SHADER,FRAG);
    gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
    gl.deleteShader(v);gl.deleteShader(f);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return false;
    gl.useProgram(program);
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(program,'a');
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const k of ['TEXTURE_WRAP_S','TEXTURE_WRAP_T'])gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.CLAMP_TO_EDGE);
    for(const k of ['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER'])gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.LINEAR);
    U=Object.fromEntries(['plate','cover','aim','t','ar','compact','force'].map(k=>[k,gl.getUniformLocation(program,k)]));
    gl.uniform1i(U.plate,0);return true;
  }
  const eligible=()=>visible&&!reduce.matches&&!document.hidden;
  function step(now){
    frame=0;
    if(!eligible()||failed)return;
    try{
      if(!source.complete||!source.naturalWidth)return;
      if(!gl&&!initialize())throw Error('WebGL unavailable');
      if(lastSource!==source.currentSrc){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Texture upload failed');
        lastSource=source.currentSrc;dirty=true;
      }
      if(dirty){
        const {width:w,height:h}=stage.getBoundingClientRect();
        if(!(w&&h))return;
        const cap=narrow.matches?560:1024,k=Math.min(1,cap/Math.max(w,h));
        canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));
        gl.viewport(0,0,canvas.width,canvas.height);
        const ratio=Math.max(w/source.naturalWidth,h/source.naturalHeight);
        gl.uniform2f(U.cover,source.naturalWidth*ratio/w,source.naturalHeight*ratio/h);
        gl.uniform1f(U.ar,w/h);gl.uniform1f(U.compact,narrow.matches?1:0);
        dirty=false;
      }
      if(last)seconds+=Math.min(.123,Math.max(0,(now-last)/1000));
      last=now;ax+=(px-ax)*.13;ay+=(py-ay)*.13;
      gl.uniform2f(U.aim,ax,ay);gl.uniform1f(U.t,seconds%300);
      gl.uniform1f(U.force,Math.min(seconds*1.9,1));
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      if(!ready){ready=true;stage.classList.add('has-lens');}
      timer=setTimeout(()=>{timer=0;if(eligible()&&!failed)frame=requestAnimationFrame(step);},30);
    }catch(_err){failed=true;stop();fallback();}
  }
  function sync(){
    stage.classList.toggle('is-live',eligible());
    if(!eligible()){stop();return;}
    if(!failed&&!frame&&!timer&&source.complete&&source.naturalWidth)frame=requestAnimationFrame(step);
  }
  if('IntersectionObserver'in window)new IntersectionObserver(([entry])=>{visible=Boolean(entry?.isIntersecting);sync();},{threshold:.03}).observe(stage);
  if('ResizeObserver'in window)new ResizeObserver(()=>{dirty=true;sync();}).observe(stage);
  document.addEventListener('visibilitychange',sync);
  addEventListener('resize',()=>{dirty=true;sync();},{passive:true});
  addEventListener('pagehide',stop);
  addEventListener('pageshow',sync);
  source.addEventListener('load',()=>{dirty=true;sync();});
  reduce.addEventListener?.('change',()=>{if(reduce.matches)fallback();sync();});
  narrow.addEventListener?.('change',()=>{dirty=true;sync();});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();failed=true;stop();fallback();});
  canvas.addEventListener('webglcontextrestored',()=>{gl=null;lastSource='';dirty=true;failed=false;sync();});
  stage.addEventListener('pointermove',event=>{
    if(!pointer.matches||reduce.matches)return;
    const b=stage.getBoundingClientRect();
    px=Math.max(-1,Math.min(1,2*(event.clientX-b.left)/b.width-1));
    py=Math.max(-1,Math.min(1,2*(event.clientY-b.top)/b.height-1));
    stage.style.setProperty('--aim-x',(px*8).toFixed(2)+'deg');stage.style.setProperty('--aim-y',(-py*8).toFixed(2)+'deg');
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{px=py=0;stage.style.removeProperty('--aim-x');stage.style.removeProperty('--aim-y');});
  sync();
})();
