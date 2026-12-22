/* «Слои заботы», a purpose-built procedural relief for Milana, 2026.
 * Original parametric surfaces; no downloaded model, texture, library or request. */
(function(root){
'use strict';
const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos,abs=Math.abs,exp=Math.exp,pow=Math.pow,mix=(a,b,t)=>a+(b-a)*t;
const ga=(x,y,a,b)=>exp(-(x*x/(a*a)+y*y/(b*b))), unit=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
// y grows from the chin to the forehead. x and z are expressed in the same model space.
function shape(y){let h=Math.max(0,1-y*y/(1.32*1.32)), jaw=1-.19*ga(0,y+.95,1,.48);return [.97*pow(h,.49)*jaw,pow(h,.48),-.18+.08*h];}
function mouthLine(x){return -.50+.032*pow(Math.min(1,abs(x)/.36),1.6)+.012*ga(x,0,.052,1);}
function eyeLine(x){let d=(x-.37)/.24;return .23+.03*d-.042*Math.max(0,1-d*d);}
function front(x,y){let w=shape(y),s=Math.max(0,1-x*x/Math.max(.0000001,w[0]*w[0])),a=abs(x),e=eyeLine(a),m=mouthLine(x),u=a/.36;
 let z=.73*pow(s,.53)-.09*ga(x,y-.88,.92,.44);
 // Frontal planes: temples, brows, orbital hollow and closed lids, cheekbone and chin.
 z+=.086*ga(a-.39,y-.42-.04*(a-.39),.265,.118)-.103*ga(a-.37,y-.235,.255,.142)
    +.062*ga(a-.37,y-e-.040,.219,.055)+.031*ga(a-.37,y-e+.068,.225,.058)
    +.095*ga(a-.53,y-.006,.265,.196)-.056*ga(a-.54,y+.37,.248,.29)
    +.105*ga(x,y+.91,.36,.175)-.033*ga(x,y+.72,.26,.073);
 // Nose bridge, tip, folded alae and shallow nostrils, blended into one shell.
 z+=.235*ga(x,y-.155,.113,.335)+.285*ga(x,y+.090,.139,.159)
    +.116*ga(a-.145,y+.16,.088,.071)-.095*ga(a-.111,y+.19,.038,.028)-.052*ga(x,y+.237,.205,.048)
    +.031*ga(a-.057,y+.31,.033,.104)-.014*ga(x,y+.32,.028,.08);
 const lip=exp(-pow(u,3.8)*1.8);z+=lip*(.095*ga(0,y-m-.040-.012*ga(a-.089,0,.051,1),1,.043)+.115*ga(0,y-m+.055,1,.054)-.034*ga(0,y-m,1,.015));
 return w[2]+w[1]*z;}
function rot(x,y,z){let a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);return [c*e,c*f,-d,b*d*e-a*f,b*d*f+a*e,b*c,a*d*e+b*f,a*d*f-b*e,a*c];}
function geom(low=false){const vertices=[],normals=[],attrs=[],index=[];
 const add=(p,n,m,group,extra=0)=>{vertices.push(...p);normals.push(...unit(n));attrs.push(m,group,extra);};
 const surface=(nu,nv,fn,mat,group,flip=false,detail=null)=>{const start=vertices.length/3,eps=.00018;
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){let u=i/nu,v=j/nv,p=fn(u,v),dx=sub(fn(Math.min(1,u+eps),v),fn(Math.max(0,u-eps),v)),dy=sub(fn(u,Math.min(1,v+eps)),fn(u,Math.max(0,v-eps))),n=cross(dx,dy);if(flip)n=n.map(x=>-x);add(p,n,mat,group,detail?detail(p,u,v):0);}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){let k=start+j*(nu+1)+i;index.push(k,k+1,k+nu+1,k+1,k+nu+2,k+nu+1);}};
 const drawTube=(path,rad,steps,sides,material,group)=>{const start=vertices.length/3;
 for(let i=0;i<=steps;i++){let t=i/steps,p=path(t),dir=unit(sub(path(Math.min(1,t+.0002)),path(Math.max(0,t-.0002)))),ref=abs(dir[2])>.89?[0,1,0]:[0,0,1],ax=unit(cross(dir,ref)),ay=unit(cross(dir,ax)),r=typeof rad==='function'?rad(t):rad;
 for(let j=0;j<=sides;j++){let a=tau*j/sides,n=ax.map((v,k)=>v*cos(a)+ay[k]*sin(a));add(p.map((v,k)=>v+n[k]*r),n,material,group);}}
 for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){let k=start+i*(sides+1)+j;index.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}};
 const shell=(u,v)=>{let y=1.3198*sin((v-.5)*pi),x=shape(y)[0]*sin((u-.5)*pi*.9995);return [x,y,front(x,y)];};
 const tint=(p)=>{let [x,y]=p, m=mouthLine(x),a=abs(x);return .70*ga(a-.53,y+.05,.255,.18)+1.4*exp(-pow(a/.30,4))*ga(0,y-m,1,.073);};
 surface(low?66:92,low?80:116,shell,0,0,false,tint);
 // Three ceramic / mother-of-pearl lamellae; bevels are geometry, not painted marks.
 function rim(t,k){let u=tau*t,y=1.3198*sin(u),x=shape(y)[0]*(cos(u)>=0?1:-1),q=shape(y),s=k===0?1:k===1?.975:.936;
 return [x*s+.025*k,y*s,q[2]-.16*k-.028+(.05*k)*sin(u)*sin(u)];}
 drawTube(t=>rim(t,0),.017,160,8,2,0);
 for(let k=1;k<=2;k++){
 const s=k===1?.975:.936;const skin=(u,v,side)=>{const y=1.3198*sin((v-.5)*pi),q=shape(y),x=q[0]*sin((u-.5)*pi*.9995);return [x*s+.025*k,y*s,q[2]-.16*k-.028+.05*k*pow(y/1.32,2)+.18*side*pow(Math.max(.00001,1-x*x/(q[0]*q[0])),.5)*q[1]]};
 surface(38,36,(u,v)=>skin(u,v,1),k===1?1:3,k,false);surface(28,30,(u,v)=>skin(u,v,-.72),k===1?1:3,k,true);drawTube(t=>rim(t,k),.018,140,8,2,k);}
 // Fine engraved closed eyes, brows, mouth seam and crescent shadows of the nostrils.
 for(const sign of [-1,1]){
 const trace=(x1,x2,yfn,r,mat)=>{let f=t=>{let a=mix(x1,x2,t),y=yfn(a,t),x=sign*a;return [x,y,front(x,y)+.004]};drawTube(f,t=>r*(.09+.91*sin(pi*t)**.62),44,6,mat,0)};
 trace(.145,.63,a=>eyeLine(a),.008,4);trace(.160,.596,(a,t)=>eyeLine(a)+.082+.017*sin(pi*t),.0025,2);
 trace(.165,.614,(a,t)=>.39+.074*sin(pi*t)+.002*t,.012,5);
 trace(.08,.159,(a,t)=>-.187-.008*sin(pi*t)+.009*t,.006,4);
 }
 drawTube(t=>{let x=(t-.5)*.62,y=mouthLine(x);return[x,y,front(x,y)+.004]},t=>.006*(.12+.88*sin(pi*t)),65,6,4,0);
 // Three gilt inlays trace a sculptor’s gesture from jaw to cheek. Tapered ends
 // stay fixed to the facial surface as the independent lamellae breathe.
 for(let k=0;k<3;k++){
  const stroke=t=>{let x=.33+.062*k+(.49-.050*k)*sin(t*pi*.48), y=-.69-.077*k+(.57+.14*k)*t+.054*sin(t*pi);return[x,y,front(x,y)+.0065];};
  drawTube(stroke,t=>.0050*(.07+.93*pow(sin(pi*t),.75)),58,6,2,0);
 }
 // Hand-traced gilded open crescent: the path of a drop, not a medical diagram.
 const orbit=t=>{let a=tau*t;return [1.32*cos(a)-.22*sin(a),.78*sin(a)+.40*cos(a)-.16,.60*sin(a)+.04*cos(a)-.015]};
 drawTube(t=>orbit(t),.010,low?96:144,8,2,3);
 function bead(r,group){surface(low?18:24,low?12:16,(u,v)=>{let a=tau*u,b=(v-.5)*pi*.9998;return [r*cos(b)*cos(a),r*sin(b),r*cos(b)*sin(a)]},1,group,true);}
 bead(.100,10);bead(.057,11);bead(.032,12);bead(.024,13);
 return {vertices,normals,attrs,index};}
const vs='attribute vec3 p,n,attr;uniform vec2 ratio;uniform mat3 turn;uniform float sec;varying vec3 N,P,K;void main(){float id=attr.y;vec3 q=p;if(id>0.5&&id<2.5)q.z-=id*(.12+.105*sin(sec*.52));if(id>9.5){float a=sec*.43+(id-10.)*.24;q+=vec3(1.32*cos(a)-.22*sin(a),.78*sin(a)+.40*cos(a)-.16,.60*sin(a)+.04*cos(a)-.015);}P=turn*q+vec3(0.,.025*sin(sec*.57),0.);N=turn*n;K=attr;float w=7.6-P.z;gl_Position=vec4(P.xy*4.55*ratio,-P.z*.35,w);}';
const fs=`precision mediump float;
varying vec3 N,P,K;
float panel(vec3 r,vec3 d,float w,float h){d=normalize(d);vec3 u=normalize(cross(d,vec3(0.,1.,0.)));vec3 v=cross(u,d);vec2 st=abs(vec2(dot(r,u)/w,dot(r,v)/h)/max(.001,dot(d,r)));return (1.-smoothstep(.74,1.04,max(st.x,st.y)))*step(.15,dot(d,r));}
vec3 studio(vec3 r){vec3 e=mix(vec3(.29,.18,.21),vec3(.99,.93,.87),smoothstep(-.82,.77,r.y));e=mix(e,vec3(.21,.12,.17),panel(r,vec3(.8,.1,-.35),.47,1.65)*.78);e+=vec3(.63,.62,.56)*panel(r,vec3(-.84,.55,.72),.22,1.38);e+=vec3(.64,.52,.39)*panel(r,vec3(.64,.68,.26),.56,.31);e+=vec3(.75,.72,.69)*panel(r,vec3(.69,-.04,.68),.075,1.22);return e;}
void main(){vec3 n=normalize(N),v=normalize(vec3(0.,0.,7.6)-P),r=reflect(-v,n),l=normalize(vec3(-.68,.78,.62));float nd=dot(n,l),key=clamp(nd*.59+.53,0.,1.),rim=pow(1.-clamp(dot(n,v),0.,1.),2.6);vec3 env=studio(r);
vec3 por=mix(vec3(.53,.359,.345),vec3(.997,.964,.898),key);por=mix(por,por*vec3(1.,.79,.79),clamp(K.z,0.,1.)*.72);float spec=pow(max(0.,dot(n,normalize(l+v))),42.);por+=vec3(.10,.091,.077)*spec;vec3 col=mix(por,env,.064+.13*rim);
if(K.x>.5&&K.x<1.5){vec3 nac=mix(vec3(.68,.46,.54),vec3(.94,.91,.89),key);nac+=.048*sin(5.*dot(n,v)+vec3(2.4,.7,-.5));col=mix(nac,env,.41+.38*rim);}
if(K.x>1.5&&K.x<2.5){col=mix(vec3(.47,.29,.17),vec3(.93,.76,.53),key)*(.57+.64*env)+.14*spec;}
if(K.x>2.5&&K.x<3.5){col=mix(vec3(.47,.32,.39),vec3(.85,.70,.70),key)*(.61+.43*env);}
if(K.x>3.5&&K.x<4.5)col=mix(vec3(.33,.19,.19),vec3(.65,.44,.40),key);
if(K.x>4.5)col=mix(vec3(.54,.36,.32),vec3(.70,.54,.47),key);
gl_FragColor=vec4(clamp(col,0.,1.),1.);}`;
function pose(sec,px=0,py=0){return rot(.065+.072*sin(sec*.39)+py*.10,-.62+.51*sin(sec*.285-.18)+px*.22,-.065+.06*sin(sec*.31));}
function initSculpture(cv){if(!cv||cv._pearl)return cv&&cv._pearl;const m=cv.closest('[data-pearl-scene]')||cv.parentNode,mq=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer:coarse)'),small=coarse.matches||Math.min(innerWidth,innerHeight)<620;
let gl,prog,idx,timer=0,phase=0,last=0,drawTS=0,px=0,py=0,mx=0,my=0,visible=false,dead=false,lost=false,observer,rObs,ratio,turn,sec,size=[0,0],count=0,buffers=[],shaders=[],stillAnim=null,unavailable=false,paused=false;
function stop(){if(timer)cancelAnimationFrame(timer);timer=0;last=drawTS=0;}
function fallback(){stop();m.classList.remove('is-3d-ready');}
// Some mobile browsers save battery by disabling WebGL. Keep the approved CGI
// gently alive there as a lightweight compositor animation, never during reduced motion.
function fallbackMovement(run){if(mq.matches||dead){if(stillAnim)stillAnim.cancel();stillAnim=null;return;}if(!run){if(stillAnim)stillAnim.pause();return;}const still=m.querySelector('picture img, img');if(!still||!still.animate)return;if(!stillAnim)stillAnim=still.animate([{transform:'perspective(700px) translate(0,0) rotateY(-7deg) rotate(-1.5deg)'},{transform:'perspective(700px) translate(1.2%,-1.7%) rotateY(8deg) rotate(2deg)'},{transform:'perspective(700px) translate(0,0) rotateY(-7deg) rotate(-1.5deg)'}],{duration:9400,easing:'ease-in-out',iterations:Infinity});else stillAnim.play();}
function alloc(){if(unavailable)return false;if(gl||dead||mq.matches)return !!gl;try{gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,powerPreference:'low-power'});if(!gl){unavailable=true;return false;}
 function shader(k,s){let o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error('compile');shaders.push(o);return o;}
 prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('link');gl.useProgram(prog);const g=geom(small);
 for(let [name,a] of [['p',g.vertices],['n',g.normals],['attr',g.attrs]]){let b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);let id=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,0,0);}
 idx=gl.createBuffer();buffers.push(idx);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.index),gl.STATIC_DRAW);count=g.index.length;ratio=gl.getUniformLocation(prog,'ratio');turn=gl.getUniformLocation(prog,'turn');sec=gl.getUniformLocation(prog,'sec');gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);resize();return true;}catch(_){unavailable=true;fallback();return false;}}
function resize(){const b=cv.getBoundingClientRect(),d=Math.min(root.devicePixelRatio||1,small?1.35:1.75,1000/Math.max(1,b.width,b.height));size=[Math.max(1,Math.round(b.width*d)),Math.max(1,Math.round(b.height*d))];}
function draw(ts){timer=0;if(!visible||lost||dead||mq.matches||document.hidden){last=0;return;}if(!drawTS||ts-drawTS>=(small?38:29)){let dt=last?Math.min(.08,(ts-last)/1000):0;last=drawTS=ts;phase+=dt;mx+=(px-mx)*.095;my+=(py-my)*.095;const [w,h]=size;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform2f(ratio,Math.min(1,h/w),Math.min(1,w/h));gl.uniformMatrix3fv(turn,false,pose(phase,mx,my));gl.uniform1f(sec,phase);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);if(!gl.isContextLost())m.classList.add('is-3d-ready');}timer=requestAnimationFrame(draw);}
function sync(){if(mq.matches||dead){fallback();fallbackMovement(false);return;}if(paused||document.hidden||!visible){stop();fallbackMovement(false);return;}if(lost||!alloc()){fallback();fallbackMovement(true);return;}fallbackMovement(false);if(!timer)timer=requestAnimationFrame(draw);}
const aim=e=>{let b=m.getBoundingClientRect();px=Math.max(-1,Math.min(1,2*(e.clientX-b.left)/Math.max(1,b.width)-1));py=Math.max(-1,Math.min(1,2*(e.clientY-b.top)/Math.max(1,b.height)-1));},reset=()=>{px=py=0;};const lose=e=>{e.preventDefault();lost=true;fallback();sync();};const restore=()=>{lost=unavailable=false;gl=null;buffers=[];shaders=[];sync();};
 m.addEventListener('pointermove',aim,{passive:true});m.addEventListener('pointerdown',aim,{passive:true});m.addEventListener('pointerleave',reset,{passive:true});m.addEventListener('pointercancel',reset,{passive:true});m.addEventListener('pointerup',reset,{passive:true});cv.addEventListener('webglcontextlost',lose);cv.addEventListener('webglcontextrestored',restore);document.addEventListener('visibilitychange',sync);if(mq.addEventListener)mq.addEventListener('change',sync);
 if('ResizeObserver'in root){rObs=new ResizeObserver(resize);rObs.observe(cv);}else root.addEventListener('resize',resize,{passive:true});if('IntersectionObserver'in root){observer=new IntersectionObserver(x=>{visible=x[0].isIntersecting;sync();});observer.observe(cv);}else{visible=true;sync();}
 cv._pearl={get paused(){return paused;},pause(){paused=true;stop();fallbackMovement(false);},resume(){paused=false;sync();},destroy(){dead=true;fallback();fallbackMovement(false);observer&&observer.disconnect();rObs&&rObs.disconnect();root.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',sync);mq.removeEventListener&&mq.removeEventListener('change',sync);cv.removeEventListener('webglcontextlost',lose);cv.removeEventListener('webglcontextrestored',restore);for(const [e,f]of [['pointermove',aim],['pointerdown',aim],['pointerup',reset],['pointerleave',reset],['pointercancel',reset]])m.removeEventListener(e,f);if(gl){buffers.forEach(b=>gl.deleteBuffer(b));shaders.forEach(s=>gl.deleteShader(s));gl.deleteProgram(prog);}delete cv._pearl;}};return cv._pearl;}
if(typeof module!=='undefined'&&module.exports){module.exports={geom,rot,pose,vs,fs};return;}root.initSculpture=initSculpture;const auto=()=>document.querySelectorAll('[data-pearl-canvas]').forEach(c=>initSculpture(c));if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto,{once:true});else auto();
})(typeof window==='undefined'?globalThis:window);
