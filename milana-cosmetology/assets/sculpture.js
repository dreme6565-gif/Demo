/* Original "Sillage" sculpture for Milana. No libraries, textures, tracking or requests. */
(function(root){
'use strict';
const vplus=(a,b)=>a.map((x,i)=>x+b[i]),vsub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,s)=>a.map(x=>s*x),unit=a=>scale(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],tau=Math.PI*2;
function geom(nt=240,nv=32){
  function spine(t){const r=1.44+.50*Math.cos(3*t-.36)+.10*Math.sin(t+.62);return [r*Math.cos(2*t+.06*Math.sin(t)),.98*r*Math.sin(2*t+.06*Math.sin(t)),.85*Math.sin(3*t-.36)+.18*Math.cos(t+.82)];}
  function point(t,u){const c=spine(t),tang=unit(vsub(spine(t+.0001),spine(t-.0001))),out=unit(cross(tang,[0,0,1])),up=unit(cross(out,tang)),tw=.55+.89*Math.sin(t-.36)+.39*Math.sin(3*t+.52),w=.35+.095*Math.cos(2*t+.44)+.052*Math.sin(3*t-.64),h=.23+.042*Math.sin(t-.32);
  const ax=vplus(scale(out,Math.cos(tw)),scale(up,Math.sin(tw))),ay=vplus(scale(out,-Math.sin(tw)),scale(up,Math.cos(tw)));
  return vplus(c,vplus(scale(ax,w*Math.cos(u)),scale(ay,h*Math.sin(u))));}
  const vertices=[], normals=[],index=[];for(let i=0;i<nt;i++){for(let j=0;j<nv;j++){const t=tau*i/nt,u=tau*j/nv,p=point(t,u),du=vsub(point(t,u+.001),point(t,u-.001)),dt=vsub(point(t+.001,u),point(t-.001,u));vertices.push(...p);normals.push(...unit(cross(dt,du)));let a=i*nv+j,b=((i+1)%nt)*nv+j,c=((i+1)%nt)*nv+(j+1)%nv,d=i*nv+(j+1)%nv;index.push(a,b,d,b,c,d);}}
  return {vertices,normals,index};}
const vs='attribute vec3 p,n;uniform vec2 ratio;uniform mat3 turn;varying vec3 N,P;void main(){P=turn*p;N=turn*n;float w=8.5-P.z;gl_Position=vec4(P.xy*3.35*ratio, -P.z*.15, w);}';
const fs=`precision mediump float;
varying vec3 N,P;
float box(vec3 r,vec3 d,float w,float h){d=normalize(d);vec3 u=normalize(cross(d,vec3(0.,1.,0.)));vec3 v=cross(u,d);vec2 st=vec2(dot(r,u)/w,dot(r,v)/h)/max(.001,dot(d,r));return (1.-smoothstep(.68,1.04,pow(pow(abs(st.x),4.)+pow(abs(st.y),4.),.25)))*step(.15,dot(d,r));}
vec3 environment(vec3 r){float sky=smoothstep(-.8,.9,r.y);vec3 e=mix(vec3(.32,.23,.17),vec3(.96,.91,.85),sky); e=mix(e,vec3(.16,.108,.089),.81*box(r,vec3(.8,.1,-.35),.47,1.75));e=mix(e,vec3(.25,.16,.12),.65*box(r,vec3(-.25,-.2,.9),.29,1.3));e+=vec3(.91,.90,.87)*box(r,vec3(-.84,.55,.72),.21,1.46);e+=vec3(.70,.54,.39)*box(r,vec3(.64,.68,.26),.58,.33);e+=vec3(.85,.81,.78)*box(r,vec3(.69,-.04,.68),.068,1.33);return e;}
void main(){vec3 n=normalize(N),v=normalize(vec3(0.,0.,8.5)-P),r=reflect(-v,n);
float facing=clamp(dot(n,v),0.,1.),key=dot(n,normalize(vec3(-.64,.8,.58)))*.5+.5;float rim=pow(1.-facing,2.);
vec3 base=mix(vec3(.58,.42,.33),vec3(1.,.945,.84),key);vec3 e=environment(r);
vec3 shell=mix(base,e,.53+.31*rim);float bands=.5+.5*sin(r.x*5.+r.y*2.+P.z*.7);
shell+=vec3(.036,-.006,.019)*(1.-bands)*rim+vec3(-.018,.015,.02)*bands*rim;
shell*=.91+.09*smoothstep(-1.3,.65,P.z);gl_FragColor=vec4(clamp(shell,0.,1.),1.);}`;
function rot(x,y,z){const [a,b,c,d,e,f]=[Math.cos(x),Math.sin(x),Math.cos(y),Math.sin(y),Math.cos(z),Math.sin(z)];return [c*e,c*f,-d,b*d*e-a*f,b*d*f+a*e,b*c,a*d*e+b*f,a*d*f-b*e,a*c];}
function initSculpture(cv){if(!cv||cv._pearl)return cv&&cv._pearl;const m=cv.closest('[data-pearl-scene]')||cv.parentNode,mq=matchMedia('(prefers-reduced-motion: reduce)');let gl,program,resources=[],frame=0,last=0,phase=0,observer,on=true,lost=false,dead=false,px=0,py=0,mx=0,my=0;
 const clean=()=>{m.classList.remove('is-3d-ready');cancelAnimationFrame(frame);frame=0;};
 const fallback=()=>{clean();};
 if(mq.matches)return null;
 try{gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,powerPreference:'low-power'});if(!gl)return null;
 let shader=(kind,src)=>{let o=gl.createShader(kind);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));resources.push(o);return o;};program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const g=geom(192,28);for(const [attr,arr] of [['p',g.vertices],['n',g.normals]]){let b=gl.createBuffer();resources.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);let id=gl.getAttribLocation(program,attr);gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,0,0);}
 let idx=gl.createBuffer();resources.push(idx);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.index),gl.STATIC_DRAW);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);const ratio=gl.getUniformLocation(program,'ratio'),turn=gl.getUniformLocation(program,'turn');
 const fine=matchMedia('(hover: hover) and (pointer: fine)');const aim=e=>{if(!fine.matches)return;const b=m.getBoundingClientRect();px=Math.max(-1,Math.min(1,(e.clientX-b.left)/Math.max(b.width,1)*2-1));py=Math.max(-1,Math.min(1,(e.clientY-b.top)/Math.max(b.height,1)*2-1));};const resetAim=()=>{px=0;py=0;};m.addEventListener('pointermove',aim,{passive:true});m.addEventListener('pointerleave',resetAim,{passive:true});const tick=(ts)=>{frame=0;if(!on||lost||dead||mq.matches||document.hidden){last=0;return;}if(ts-last>=32||!last){phase+=last?Math.min(ts-last,70)/1000:0;last=ts;mx+=(px-mx)*.075;my+=(py-my)*.075;const w=Math.max(1,Math.round(cv.clientWidth*Math.min(devicePixelRatio||1,1.65))),h=Math.max(1,Math.round(cv.clientHeight*Math.min(devicePixelRatio||1,1.65)));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform2f(ratio,Math.min(1,h/w),Math.min(1,w/h));gl.uniformMatrix3fv(turn,false,rot(.19+.11*Math.sin(phase*.30)+my*.105,-.33+.26*Math.sin(phase*.37)+mx*.18,-.27+.037*Math.sin(phase*.29)));gl.drawElements(gl.TRIANGLES,g.index.length,gl.UNSIGNED_SHORT,0);if(!m.classList.contains('is-3d-ready')&&!gl.isContextLost())m.classList.add('is-3d-ready');}frame=requestAnimationFrame(tick);};
 const sync=()=>{if(dead||lost||mq.matches){fallback();return;}if(!document.hidden&&on&&!frame)frame=requestAnimationFrame(tick);};
 const lostFn=e=>{e.preventDefault();lost=true;fallback();};
 if('IntersectionObserver' in root){observer=new IntersectionObserver(x=>{on=x[0].isIntersecting;sync();});observer.observe(cv);}
 document.addEventListener('visibilitychange',sync);if(mq.addEventListener)mq.addEventListener('change',sync);cv.addEventListener('webglcontextlost',lostFn);sync();
 cv._pearl={destroy(){dead=true;clean();observer&&observer.disconnect();document.removeEventListener('visibilitychange',sync);mq.removeEventListener&&mq.removeEventListener('change',sync);cv.removeEventListener('webglcontextlost',lostFn);m.removeEventListener('pointermove',aim);m.removeEventListener('pointerleave',resetAim);resources.forEach(o=>{if(gl.isBuffer(o))gl.deleteBuffer(o);else if(gl.isShader(o))gl.deleteShader(o);});gl.deleteProgram(program);delete cv._pearl;}};return cv._pearl;
 }catch(e){fallback();return null;}}
if(typeof module!=='undefined'&&module.exports){module.exports={geom,rot,vs,fs};return;}
root.initSculpture=initSculpture;const auto=()=>document.querySelectorAll('[data-pearl-canvas]').forEach(c=>initSculpture(c));if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto,{once:true});else auto();
})(typeof window==='undefined'?globalThis:window);
