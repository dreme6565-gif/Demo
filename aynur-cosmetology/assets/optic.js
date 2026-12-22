/* AYNUR • optical study. Original closed, parametrically moulded optical stone.
   Two mesh layers: porcelain relief plane and tinted glass; no models/textures fetched. */
(function(){
'use strict';
const VS=`precision mediump float;attribute vec3 p,n; uniform vec2 span,turn; varying vec3 wp,wn; varying float floorFlag;
void main(){
 float a=turn.x,c=cos(a),s=sin(a);float b=turn.y,cb=cos(b),sb=sin(b);
 floorFlag=step(9.0,n.y);
 vec3 pp=p,nn=n;
 if(floorFlag<0.5){
 pp.yz=mat2(cb,sb,-sb,cb)*pp.yz;
 pp.xz=mat2(c,s,-s,c)*pp.xz;
 nn.yz=mat2(cb,sb,-sb,cb)*nn.yz;
 nn.xz=mat2(c,s,-s,c)*nn.xz;
 pp.y+=.36;
 }
 wp=pp;wn=nn;
 vec3 q=pp-vec3(0.,.26,0.);
 gl_Position=vec4(q.x/span.x, dot(q,vec3(0.,.78,-.626))/span.y,-dot(q,vec3(0.,.626,.78))*.075,1.);
}`;
const FS=`precision mediump float;
varying vec3 wp,wn;varying float floorFlag; uniform vec2 turn;
vec3 porcelain(vec2 at) {
 vec2 v=at+vec2(.33,-.74);
 float p=length(v*vec2(.81,1.08))+.12*sin(v.x*2.7+v.y*1.1)+.08*cos(v.x*1.9-v.y*1.4);
 float k=.5+.5*cos(p*39.);
 float grain=(k*k-.38)*.022;
 float sun=.012*(v.x+.6*v.y);
 return clamp(vec3(.958,.934,.898)+grain+sun,0.,1.);
}
void main(){
 vec3 V=normalize(vec3(.0,.626,.78));
 if(floorFlag>.5){
 vec2 at=wp.xz;
 float c=cos(turn.x),s=sin(turn.x);
 vec2 f=mat2(c,-s,s,c)*(at-vec2(.08,.095));
 float d=length(f/vec2(1.0,.62));
 float shadow=.17*exp(-2.2*d*d)+.13*exp(-5.4*d*d);
 float caust=.10*exp(-pow(abs((d-.93)*9.),2.))*smoothstep(-.4,.8,f.x);
 gl_FragColor=vec4(porcelain(at)*(1.-shadow)+vec3(1.,.51,.18)*caust,1.);return;
 }
 vec3 N=normalize(wn);if(dot(N,V)<0.)N=-N;
 float nv=clamp(dot(N,V),0.,1.);
 vec3 through=refract(-V,N,.64);
 vec2 hit=wp.xz+through.xz*max(.04,wp.y)/max(.21,-through.y);
 // Refracted ceramic striations remain legible through the glass. The floor is sampled
 // in world space so the image changes coherently when the solid rotates.
 vec2 grainAt=hit+N.xz*.34+vec2(.04,-.65);
 float phase=length(grainAt*vec2(.9,1.12))+.17*sin(grainAt.x*2.7+grainAt.y*1.1)+.09*cos(grainAt.x*1.9-grainAt.y*1.4);
 float relief=.5+.5*cos(phase*61.);
 float reliefLight=smoothstep(.70,1.,relief);
 vec3 P=porcelain(hit+N.xz*.26);
 float thickness=.42+.35*nv+.26*smoothstep(-.2,.65,N.z);
 vec3 glass=P*exp(-vec3(.78,1.40,1.84)*thickness);
 glass*=.90+.10*relief+.055*reliefLight;
 vec3 R=reflect(-V,N);
 float sky=smoothstep(-.4,.94,R.y);
 vec3 studio=mix(vec3(.09,.044,.026),vec3(.79,.76,.69),sky);
 float strip=exp(-pow(abs((R.x+.52)*14.),2.))*smoothstep(-.1,.38,R.y);
 float softbox=pow(max(0.,dot(R,normalize(vec3(-.6,.6,.54)))),65.);
 float line=exp(-pow(abs((R.z+.67)*20.),2.))*smoothstep(-.3,.7,R.y);
 float fres=.06+.89*pow(1.-nv,3.8);
 vec3 outc=mix(glass,studio,fres)+vec3(1.,.96,.89)*(.70*strip+.34*softbox+.37*line);
 outc+=vec3(.065,.022,.005)*(1.-nv);
 gl_FragColor=vec4(clamp(outc,0.,1.),1.);
}`;
function profile(a,b){
 const ca=Math.cos(a),sa=Math.sin(a), cb=Math.cos(b), sb=Math.sin(b);
 const diff=t=>Math.atan2(Math.sin(a-t),Math.cos(a-t));
 const r=1+.14*Math.cos(3*a+.6)-.27*Math.exp(-Math.pow(diff(.39)/.33,2));
 const shape=Math.pow(Math.max(0,cb),.67);
 return [1.035*(ca*r+.17*sa)*shape,.206*Math.sign(sb)*Math.pow(Math.abs(sb),.78),.745*sa*r*shape];
}
function mesh(){
 const points=[],indices=[];
 const vert=(p,n)=>points.push(...p,...n);
 [[-9,0,-9],[9,0,-9],[9,0,9],[-9,0,9]].forEach(p=>vert(p,[0,10,0]));
 indices.push(0,1,2,0,2,3);
 const nx=72, ny=30, eps=.001;
 for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
 const a=i/nx*Math.PI*2,b=(j/ny-.5)*Math.PI;
 const bp=Math.min(Math.PI/2-.0001,Math.max(-Math.PI/2+.0001,b));
 const p=profile(a,bp),a1=profile(a+eps,bp),a0=profile(a-eps,bp),b1=profile(a,Math.min(1.57075,bp+eps)),b0=profile(a,Math.max(-1.57075,bp-eps));
 const u=a1.map((x,k)=>x-a0[k]),v=b1.map((x,k)=>x-b0[k]);
 const n=[v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]];
 const l=Math.hypot(...n)||1;vert(p,n.map(x=>x/l));
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=4+j*(nx+1)+i;indices.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);}
 return {points,indices};
}
if(typeof module!=='undefined'&&module.exports){module.exports={VS,FS,mesh};}
if(typeof document==='undefined')return;
document.querySelectorAll('[data-optic]').forEach(host=>{
 if(!window.WebGLRenderingContext)return;
 let front=false,ready=false,failed=false,raf=0,t=0,last=0,spun=0,holdY=0,active=false,canvas,g,geom,aSpan,aTurn,buttons,drag=0,px=0,py=0;
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}
 function vanish(){stop();failed=true;ready=false;host.classList.remove('optic-ready');buttons?.remove();canvas?.remove();}
 function draw(){
  if(!ready||failed||document.hidden||!front)return;
  const r=host.getBoundingClientRect(); if(!r.width||!r.height)return;
  const ratio=Math.min(1.35,window.devicePixelRatio||1,(r.width<600?630:880)/r.width);
  const w=Math.max(2,Math.round(r.width*ratio)),h=Math.max(2,Math.round(r.height*ratio));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const aspect=w/h;const hx=1.35*Math.max(1,aspect*.87),hy=hx/aspect;
  g.viewport(0,0,w,h);g.uniform2f(aSpan,hx,hy);
  g.uniform2f(aTurn,-.64+spun+(motion.matches?0:.19*Math.sin(t*.43)),.11+holdY+(motion.matches?0:.045*Math.sin(t*.61)));
  g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.drawElements(g.TRIANGLES,geom.indices.length,g.UNSIGNED_SHORT,0);
 }
 function loop(now){raf=0;if(!front||document.hidden||!ready||motion.matches)return;
 if(now-last>=1000/25){if(last)t+=Math.min(.10,(now-last)/1000);last=now;draw();}
 raf=requestAnimationFrame(loop);}
 function refresh(){stop();if(front&&!document.hidden&&ready){draw();if(!motion.matches)raf=requestAnimationFrame(loop);}}
 function init(){
  if(ready||failed)return;canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.className='optic-canvas';
  try{
   g=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});if(!g){failed=true;return;}
   const pg=g.createProgram();
   for(const [k,s] of [[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,FS]]){const z=g.createShader(k);g.shaderSource(z,s);g.compileShader(z);if(!g.getShaderParameter(z,g.COMPILE_STATUS))throw Error('compile');g.attachShader(pg,z);g.deleteShader(z);}
   g.linkProgram(pg);if(!g.getProgramParameter(pg,g.LINK_STATUS))throw Error('link');
   g.useProgram(pg);geom=mesh();const vb=g.createBuffer(),ib=g.createBuffer();
   g.bindBuffer(g.ARRAY_BUFFER,vb);g.bufferData(g.ARRAY_BUFFER,new Float32Array(geom.points),g.STATIC_DRAW);
   for(const [key,off] of [['p',0],['n',12]]){const l=g.getAttribLocation(pg,key);g.enableVertexAttribArray(l);g.vertexAttribPointer(l,3,g.FLOAT,false,24,off);}
   g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(geom.indices),g.STATIC_DRAW);
   aSpan=g.getUniformLocation(pg,'span');aTurn=g.getUniformLocation(pg,'turn');g.enable(g.DEPTH_TEST);g.clearColor(.96,.94,.91,1);
   host.appendChild(canvas);ready=true;draw();if(g.getError()!==g.NO_ERROR)throw Error('draw');
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();vanish();},{once:true});
   const row=document.createElement('div');buttons=row;row.className='optic-controls';row.setAttribute('role','group');row.setAttribute('aria-label','Поворот оптического камня');
   for(const [delta,label,char] of [[-.35,'Повернуть влево','←'],[.35,'Повернуть вправо','→']]){
    const b=document.createElement('button');b.type='button';b.textContent=char;b.setAttribute('aria-label',label);b.addEventListener('click',()=>{spun+=delta;draw();});row.appendChild(b);
   }host.appendChild(row);host.classList.add('optic-ready');
   canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag=e.pointerId;active=false;px=e.clientX;py=e.clientY;});
   canvas.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;const dx=e.clientX-px,dy=e.clientY-py;if(!active&&Math.abs(dx)<5)return;if(!active&&Math.abs(dy)>Math.abs(dx)){drag=0;return;}
    active=true;canvas.setPointerCapture?.(e.pointerId);spun+=dx*.011;holdY=Math.max(-.11,Math.min(.21,holdY+dy*.002));px=e.clientX;py=e.clientY;draw();});
   for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,()=>{drag=0;active=false;});
  }catch(_){vanish();}
 }
 function visibility(next){front=next;if(front)init();refresh();}
 if('IntersectionObserver' in window)new IntersectionObserver(items=>visibility(items.some(it=>it.isIntersecting)),{threshold:.01}).observe(host);else visibility(true);
 document.addEventListener('visibilitychange',refresh);if(motion.addEventListener)motion.addEventListener('change',refresh);else motion.addListener(refresh);
 if('ResizeObserver'in window)new ResizeObserver(()=>{if(front)draw();}).observe(host);
 });
})();
