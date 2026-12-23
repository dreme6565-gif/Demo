/* Milana: the Living Atlas. A local, UV-mapped sculptural relief, pearl meridians,
   and a moving optical section. No libraries, analytics, remote fonts or requests. */
(function(glob){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t;
const zones={all:[.5,.498,1.025,-.03],face:[.5,.118,4.35,-.11],body:[.5,.368,2.38,.115],legs:[.5,.733,1.88,-.08]};
const marks={face:[.50,.111],body:[.50,.398],legs:[.565,.724]};
const PI=Math.PI;
/* Each band is [vertical UV, horizontal center, half width, forward depth].
   The contours follow this project's original authored mannequin image. */
const crown=[[.014,.494,.010,.008],[.025,.496,.047,.021],[.055,.495,.069,.055],[.080,.496,.073,.085],[.106,.497,.062,.105],[.128,.497,.051,.098],[.149,.497,.030,.073],[.161,.495,.010,.040]];
const trunk=[[.139,.497,.022,.042],[.164,.496,.030,.059],[.181,.499,.048,.073],[.201,.499,.113,.082],[.222,.498,.142,.094],[.258,.497,.102,.107],[.288,.497,.087,.095],[.326,.496,.064,.076],[.360,.496,.075,.079],[.405,.498,.098,.094],[.443,.500,.114,.105],[.481,.500,.112,.100],[.517,.500,.095,.073],[.562,.499,.015,.007]];
const arm=[[.201,.374,.010,.012],[.220,.371,.038,.057],[.25,.365,.035,.057],[.288,.359,.027,.049],[.329,.352,.024,.044],[.352,.337,.025,.041],[.383,.322,.027,.042],[.421,.298,.018,.032],[.464,.288,.013,.024],[.485,.282,.018,.032],[.512,.279,.019,.030],[.541,.290,.015,.017],[.555,.299,.004,.005]];
const leg=[[.421,.446,.013,.012],[.446,.440,.045,.068],[.474,.431,.058,.084],[.51,.432,.054,.083],[.548,.440,.049,.075],[.595,.448,.040,.060],[.631,.442,.040,.057],[.665,.429,.035,.046],[.702,.421,.041,.060],[.744,.425,.036,.057],[.792,.427,.026,.041],[.847,.429,.018,.030],[.882,.426,.021,.032],[.909,.426,.026,.031],[.930,.416,.032,.030],[.948,.413,.035,.025],[.963,.419,.016,.009]];
function dims(k,v,flip){if(v<k[0][0]||v>k[k.length-1][0])return null;let j=1;while(j<k.length-1&&v>k[j][0])j++;let a=k[j-1],b=k[j],t=(v-a[0])/(b[0]-a[0]);let c=mix(a[1],b[1],t);return [flip?1-c:c,mix(a[2],b[2],t),mix(a[3],b[3],t)];}
function surface(u,v){
 let h=0;
 for(const a of [[crown,0],[trunk,0],[arm,0],[arm,1],[leg,0],[leg,1]]){
  const d=dims(a[0],v,a[1]);if(!d)continue;const q=(u-d[0])/d[1],r=1-q*q;if(r>0)h=Math.max(h,d[2]*Math.sqrt(r));
 }
 if(v>.06&&v<.155&&h>.03){
  const bump=(x,y,s,t)=>Math.exp(-Math.pow((u-x)/s,2)-Math.pow((v-y)/t,2));
  h+=.026*bump(.497,.106,.011,.020)-.013*(bump(.472,.091,.010,.007)+bump(.522,.091,.010,.007))+.006*bump(.498,.130,.020,.006);
 }
 return h;
}
function mesh(){
 // Skirt exactly extends the image's outside edge, even on a wide mobile stage.
 const cols=[-4,-1,...Array.from({length:89},(_,i)=>i/88),2,5],
 rows=[-3,-1,...Array.from({length:127},(_,i)=>i/126),2,4];
 const a=[],idx=[];for(const v of rows)for(const u of cols){const d=surface(u,v);a.push(u,v,d);}
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<cols.length-1;i++){let p=j*cols.length+i,w=cols.length;idx.push(p,p+1,p+w,p+w,p+1,p+w+1);}
 return {v:new Float32Array(a),i:new Uint16Array(idx)};
}
function opticalShape(v,kind){let c=.499,r=.092,d=.083;if(kind===1){const q=dims(crown,clamp(v,.033,.146),0);[c,r,d]=q||[.496,.07,.07];}else if(kind===3){const q=dims(leg,clamp(v,.51,.91),1);[c,r,d]=q||[.565,.035,.05];}else{const q=dims(trunk,clamp(v,.20,.485),0);[c,r,d]=q||[.5,.09,.08];}return[c,r,d];}
const vert=`attribute vec3 a;uniform vec4 cam;uniform vec3 box;uniform vec2 rot;varying vec3 uvz;
void main(){float dx=(a.x-cam.x)*0.6666667,dz=a.z;float ax=rot.x;
  float x=dx*cos(ax)+dz*sin(ax);float z=dz*cos(ax)-dx*sin(ax); float dy=a.y-cam.y;
  float y=dy*cos(rot.y)-z*sin(rot.y);float z1=dy*sin(rot.y)+z*cos(rot.y);
  float ps=1./max(.7,1.-z1*.37); vec2 q=vec2(x*box.x/box.y,-y)*2.*cam.z*ps;
  gl_Position=vec4(q,(.1-z1*.45),1.);uvz=a;}`;
const frag=`precision mediump float;uniform sampler2D skin;uniform vec4 light;uniform float clock;varying vec3 uvz;
void main(){vec2 uv=clamp(uvz.xy,0.,1.);vec3 col=texture2D(skin,uv).rgb;
  float y=uvz.y;float strength=smoothstep(.011,.043,uvz.z);float around=exp(-19.*abs(y-light.x));
  float diag=(uvz.x-.5)*.8+y*.48+uvz.z*1.35;
  float sheen=pow(max(0.,cos((diag-.14*sin(clock*.36))*13.5)),12.)*strength;
  col+=strength*around*vec3(.016,-.004,.026)+sheen*vec3(.033,.023,.043);
  gl_FragColor=vec4(col,1.);}`;
function camera(zone,asp){const preset=zones[zone]||zones.all;let zoom=preset[2];
 // At extreme landscape ratios a head still fills the stage's height, not its width.
 return [preset[0],preset[1],zoom,preset[3]];}
function projected(u,v,z,s,w,h){const dx=(u-s.x)*2/3, a=s.yaw,b=s.pitch,x=dx*Math.cos(a)+z*Math.sin(a),nz=z*Math.cos(a)-dx*Math.sin(a),dy=v-s.y,y=dy*Math.cos(b)-nz*Math.sin(b),z1=dy*Math.sin(b)+nz*Math.cos(b),ps=1/Math.max(.7,1-z1*.37);return[(x*ps*s.zoom*h+w*.5),(y*ps*s.zoom*h+h*.5)];}
function createGL(canvas,img){
 const g=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'low-power'})||canvas.getContext('experimental-webgl',{alpha:false,antialias:false});if(!g)return null;
 function shader(k,s){const o=g.createShader(k);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(o));return o;}
 const pg=g.createProgram();g.attachShader(pg,shader(g.VERTEX_SHADER,vert));g.attachShader(pg,shader(g.FRAGMENT_SHADER,frag));g.linkProgram(pg);if(!g.getProgramParameter(pg,g.LINK_STATUS))throw Error('link');g.useProgram(pg);
 const m=mesh(),ab=g.createBuffer(),eb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,ab);g.bufferData(g.ARRAY_BUFFER,m.v,g.STATIC_DRAW);const attr=g.getAttribLocation(pg,'a');g.enableVertexAttribArray(attr);g.vertexAttribPointer(attr,3,g.FLOAT,false,0,0);
 g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,eb);g.bufferData(g.ELEMENT_ARRAY_BUFFER,m.i,g.STATIC_DRAW);
 const tx=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,img);
 [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T].forEach(k=>g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE));[g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER].forEach(k=>g.texParameteri(g.TEXTURE_2D,k,g.LINEAR));
 const ul=n=>g.getUniformLocation(pg,n), cc=ul('cam'),box=ul('box'),rot=ul('rot'),li=ul('light'),tm=ul('clock');g.uniform1i(ul('skin'),0);g.clearColor(.91,.888,.946,1);g.disable(g.CULL_FACE);g.disable(g.DEPTH_TEST);
 return (s,w,h,t)=>{g.viewport(0,0,canvas.width,canvas.height);g.clear(g.COLOR_BUFFER_BIT);g.uniform4f(cc,s.x,s.y,s.zoom,0);g.uniform3f(box,h,w,0);g.uniform2f(rot,s.yaw,s.pitch);g.uniform4f(li,s.line,0,0,0);g.uniform1f(tm,t);g.drawElements(g.TRIANGLES,m.i.length,g.UNSIGNED_SHORT,0);};
}
function overlay(ctx,s,w,h,t){
 const scale=Math.min(1.38,Math.max(.72,h/530));const ring=(v,kind,opacity,ambient=false)=>{
 const [c,r,d]=opticalShape(v,kind),expand=ambient?1.9:1.55,
 rgb=ambient?'122,95,142':(kind===2?'137,94,129':'130,102,159');
 function bead(th){const xx=c+Math.cos(th)*(r+.014)*expand, yy=v+Math.sin(th)*.009+Math.cos(th)*.014,
 zz=Math.sin(th)*(d+.034)*1.02;return projected(xx,yy,zz,s,w,h);}
 for(let layer=0;layer<2;layer++){ctx.beginPath();const start=layer===0?PI:0;for(let i=0;i<=52;i++){const p=bead(start+PI*i/52);i?ctx.lineTo(...p):ctx.moveTo(...p);}ctx.lineWidth=(layer?.96:.63)*scale;ctx.strokeStyle='rgba('+rgb+','+(opacity*(layer?.79:.28))+')';ctx.stroke();}
 // A three-dimensional ribbon, not a flat selection border: two silk-light paths
 // pass behind the contour, then part as they cross in front, with an edge highlight.
 for(let k=0;k<2;k++){ctx.beginPath();for(let i=0;i<=80;i++){
   const th=2*PI*i/80, lift=Math.sin(th+.5)*(k?-.010:.012)+Math.sin(th*2+t*.24)*.004,
   xx=c+Math.cos(th)*(r+.018)*(expand+.11*(k+1)),zz=Math.sin(th)*(d+.039),
   p=projected(xx,v+.013*Math.cos(th)+lift,zz,s,w,h);i?ctx.lineTo(...p):ctx.moveTo(...p);
 }ctx.strokeStyle=k?'rgba(255,255,255,.55)':'rgba(167,139,172,.35)';ctx.lineWidth=(k?1.7:1.04)*scale;ctx.stroke();}
 const ang=(t*.36+kind*1.2)%(2*PI),p=bead(ang);ctx.beginPath();ctx.arc(...p,2.0*scale,0,PI*2);ctx.fillStyle='rgba('+rgb+','+opacity*.92+')';ctx.fill();ctx.beginPath();ctx.arc(...p,4.7*scale,0,PI*2);ctx.strokeStyle='rgba('+rgb+','+opacity*.27+')';ctx.lineWidth=.8*scale;ctx.stroke();
 };
 // An orbital light section: rear and front halves are distinct; a pearl moves in depth.
 const y=s.line,kind=y<.19?1:y<.55?2:3;ring(y,kind,.91);
 // Meridian dust rises only along the model, with the highest point density near focus.
 for(let i=0;i<104;i++){const v=.052+((i*.61803398875+t*.006)%1)*.84,kind=v<.17?1:v<.49?2:3;
  const [c,r,d]=opticalShape(v,kind),th=i*2.39996+t*.083;const z=Math.sin(th)*(d+.017),
    pr=projected(c+(r+.013)*Math.cos(th),v,z,s,w,h);if(pr[0]<0||pr[0]>w||pr[1]<0||pr[1]>h)continue;
  const glow=.09+.46*Math.exp(-Math.abs(v-y)*16);ctx.globalAlpha=glow*(.66+.34*Math.sin(i+t));ctx.fillStyle=(i%3===0?'#fffdfd':'#836a98');ctx.beginPath();ctx.arc(...pr,(i%7===0?1.6:.93)*scale,0,PI*2);ctx.fill();
 }ctx.globalAlpha=1;
}
function mount(node){
 if(node.dataset.atlasInit)return;node.dataset.atlasInit='true';
 const cv=node.querySelector('[data-atlas-canvas]'),im=node.querySelector('[data-atlas-photo]');if(!cv||!im)return;
 function start(){
 if(node.classList.contains('atlas-live'))return;
 // The photo remains a usable no-JS/failed-texture fallback. The overlay holds
 // only tiny moving markers. The same camera drives GPU and Canvas2D fallback.
 let glDraw=null;try{glDraw=createGL(cv,im);}catch(_){glDraw=null;}
 const fx=document.createElement('canvas');fx.setAttribute('aria-hidden','true');fx.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;display:block;border-radius:inherit';cv.insertAdjacentElement('afterend',fx);const ct=fx.getContext('2d');if(!ct)return;
 const media=window.matchMedia('(prefers-reduced-motion: reduce)'), reduce=()=>media.matches;
 let zone='all',s={x:.5,y:.498,zoom:1.025,yaw:0,pitch:0,line:.37}, manualX=0,manualY=0,last=0,
  width=0,height=0,ratio=1,frames=0,inView=true,playing=false,animTime=0,goal=null,atRest=false,resizePend=true,hotLast=0;
 let connected=true;function set(v){if(!(v in zones))v='all';zone=v;goal=camera(v,width/Math.max(1,height));atRest=false;kick();}
 function size(){const b=node.getBoundingClientRect();width=Math.max(1,b.width);height=Math.max(1,b.height);ratio=Math.min(window.devicePixelRatio||1,width<600?1.55:1.65);cv.width=fx.width=Math.max(1,Math.round(width*ratio));cv.height=fx.height=Math.max(1,Math.round(height*ratio));resizePend=false;hotLast=-1;goal=camera(zone,width/height);}
 function updateHot(tt){if(tt-hotLast<85&&hotLast>=0&&!reduce())return;hotLast=tt;let points={};for(const k in marks){let [u,v]=marks[k];const p=projected(u,v,surface(u,v),s,width,height);points[k]={x:p[0]/width,y:p[1]/height};node.style.setProperty('--atlas-'+k+'-x',(100*points[k].x).toFixed(2)+'%');node.style.setProperty('--atlas-'+k+'-y',(100*points[k].y).toFixed(2)+'%');}node.dispatchEvent(new CustomEvent('atlas:project',{detail:{points}}));}
 function softenEdges(){const m='linear-gradient(to right,transparent,#000 13%,#000 87%,transparent)';im.style.maskImage=m;im.style.webkitMaskImage=m;}
 function fallback(){cv.style.visibility='hidden';im.style.visibility='visible';softenEdges();node.dataset.atlasRenderer='canvas2d';glDraw=null;atRest=false;kick();}
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();});
 function frame(tt){playing=false;if(!node.isConnected){connected=false;return;}if(!inView||document.hidden)return;
  if(tt-last<1000/(width<640?24:30)-1&&!resizePend&&!reduce()){kick();return;}
  if(resizePend)size();const dt=last?Math.min(.10,(tt-last)/1000):1/30;last=tt;animTime+=reduce()?0:dt;const t=animTime;
  const snap=reduce()||frames===0, ease=snap?1:1-Math.exp(-dt*5.2), lineGoal=zone==='all'?(reduce()?.373:.38+.052*Math.sin(t*.30)):(zone==='face'?.139:marks[zone][1]);
  if(!goal)goal=camera(zone,width/height);s.x=mix(s.x,goal[0],ease);s.y=mix(s.y,goal[1],ease);s.zoom=mix(s.zoom,goal[2],ease);s.line=mix(s.line,lineGoal,ease);s.yaw=mix(s.yaw,goal[3]+(reduce()?0:.115*Math.sin(t*.32)+.08*manualX),ease);s.pitch=mix(s.pitch,reduce()?0:.021*Math.sin(t*.26)+.011*manualY,ease);
  let iw=height*(2/3)*s.zoom,ih=height*s.zoom,ix=width/2-s.x*iw,iy=height/2-s.y*ih;
  // Absolute sizing avoids intrinsic image aspect changes from site CSS.
  if(!glDraw){const dx=Math.sin(s.yaw)*.058*height*s.zoom,dy=-Math.sin(s.pitch)*.065*height*s.zoom;im.style.transform='translate3d('+(ix+dx).toFixed(2)+'px,'+(iy+dy).toFixed(2)+'px,0)';im.style.width=iw.toFixed(2)+'px';im.style.height=ih.toFixed(2)+'px';}
  if(glDraw){try{glDraw(s,width,height,t);}catch(_){fallback();}}
  ct.setTransform(ratio,0,0,ratio,0,0);ct.clearRect(0,0,width,height);overlay(ct,s,width,height,t);updateHot(tt);
  frames++;atRest=reduce();if(!atRest)kick();
 }
 function kick(){if(connected&&inView&&!document.hidden&&!playing&&!atRest){playing=true;requestAnimationFrame(frame);}}
 function wake(){atRest=false;kick();} function onZone(){set(node.getAttribute('data-atlas-active')||'all');}
 new MutationObserver(onZone).observe(node,{attributes:true,attributeFilter:['data-atlas-active']});
 node.addEventListener('atlas:focus',e=>set(e.detail?.zone||node.dataset.atlasActive||'all'));
 if(window.PointerEvent){node.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||reduce())return;const r=node.getBoundingClientRect();manualX=(e.clientX-r.left)/width-.5;manualY=(e.clientY-r.top)/height-.5;},{passive:true});node.addEventListener('pointerleave',()=>{manualX=manualY=0;});}
 if(window.ResizeObserver)new ResizeObserver(()=>{resizePend=true;wake();}).observe(node);else window.addEventListener('resize',()=>{resizePend=true;wake();},{passive:true});
 if(window.IntersectionObserver)new IntersectionObserver(ents=>{inView=ents[0].isIntersecting;if(inView){last=0;wake();}},{rootMargin:'60px'}).observe(node);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){last=0;wake();}});if(media.addEventListener)media.addEventListener('change',wake);else if(media.addListener)media.addListener(wake);
 im.style.cssText+=';position:absolute;inset:0 auto auto 0;max-width:none;transform-origin:0 0;object-fit:fill;transition:none;pointer-events:none;';cv.style.cssText+=';position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;';
 node.classList.add('atlas-live');node.dataset.atlasRenderer=glDraw?'webgl':'canvas2d';if(!glDraw){cv.style.visibility='hidden';softenEdges();}onZone();
 }
 if(im.complete&&im.naturalWidth)start();else im.addEventListener('load',start,{once:true});
}
const api={mesh,surface,projected,overlay,vert,frag,camera,marks,mount};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.MilanaAtlas=api;const run=()=>document.querySelectorAll('[data-atlas-scene]').forEach(mount);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();}
})(typeof window!=='undefined'?window:null);

