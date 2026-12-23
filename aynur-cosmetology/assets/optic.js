(function(){"use strict";const P=`precision mediump float;attribute vec3 p,n; uniform vec2 span,turn; varying vec3 wp,wn; varying float floorFlag;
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
}`,I=`precision mediump float;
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
}`;function L(i,f){const h=Math.cos(i),c=Math.sin(i),p=Math.cos(f),u=Math.sin(f),o=g=>Math.atan2(Math.sin(i-g),Math.cos(i-g)),s=1+.14*Math.cos(3*i+.6)-.27*Math.exp(-Math.pow(o(.39)/.33,2)),r=Math.pow(Math.max(0,p),.67);return[1.035*(h*s+.17*c)*r,.206*Math.sign(u)*Math.pow(Math.abs(u),.78),.745*c*s*r]}function C(){const i=[],f=[],h=(o,s)=>i.push(...o,...s);[[-9,0,-9],[9,0,-9],[9,0,9],[-9,0,9]].forEach(o=>h(o,[0,10,0])),f.push(0,1,2,0,2,3);const c=72,p=30,u=.001;for(let o=0;o<=p;o++)for(let s=0;s<=c;s++){const r=s/c*Math.PI*2,g=(o/p-.5)*Math.PI,a=Math.min(Math.PI/2-1e-4,Math.max(-Math.PI/2+1e-4,g)),e=L(r,a),y=L(r+u,a),_=L(r-u,a),S=L(r,Math.min(1.57075,a+u)),z=L(r,Math.max(-1.57075,a-u)),m=y.map((x,E)=>x-_[E]),b=S.map((x,E)=>x-z[E]),M=[b[1]*m[2]-b[2]*m[1],b[2]*m[0]-b[0]*m[2],b[0]*m[1]-b[1]*m[0]],w=Math.hypot(...M)||1;h(e,M.map(x=>x/w))}for(let o=0;o<p;o++)for(let s=0;s<c;s++){const r=4+o*(c+1)+s;f.push(r,r+1,r+c+1,r+1,r+c+2,r+c+1)}return{points:i,indices:f}}typeof module<"u"&&module.exports&&(module.exports={VS:P,FS:I,mesh:C}),!(typeof document>"u")&&document.querySelectorAll("[data-optic]").forEach(i=>{if(!window.WebGLRenderingContext)return;let f=!1,h=!1,c=!1,p=0,u=0,o=0,s=0,r=0,g=!1,a,e,y,_,S,z,m=0,b=0,M=0;const w=window.matchMedia("(prefers-reduced-motion: reduce)");function x(){p&&cancelAnimationFrame(p),p=0,o=0}function E(){x(),c=!0,h=!1,i.classList.remove("optic-ready"),z?.remove(),a?.remove()}function A(){if(!h||c||document.hidden||!f)return;const n=i.getBoundingClientRect();if(!n.width||!n.height)return;const R=Math.min(1.35,window.devicePixelRatio||1,(n.width<600?630:880)/n.width),F=Math.max(2,Math.round(n.width*R)),v=Math.max(2,Math.round(n.height*R));(a.width!==F||a.height!==v)&&(a.width=F,a.height=v);const t=F/v,d=1.35*Math.max(1,t*.87),l=d/t;e.viewport(0,0,F,v),e.uniform2f(_,d,l),e.uniform2f(S,-.64+s+(w.matches?0:.19*Math.sin(u*.43)),.11+r+(w.matches?0:.045*Math.sin(u*.61))),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.drawElements(e.TRIANGLES,y.indices.length,e.UNSIGNED_SHORT,0)}function B(n){p=0,!(!f||document.hidden||!h||w.matches)&&(n-o>=1e3/25&&(o&&(u+=Math.min(.1,(n-o)/1e3)),o=n,A()),p=requestAnimationFrame(B))}function N(){x(),f&&!document.hidden&&h&&(A(),w.matches||(p=requestAnimationFrame(B)))}function U(){if(!(h||c)){a=document.createElement("canvas"),a.setAttribute("aria-hidden","true"),a.className="optic-canvas";try{if(e=a.getContext("webgl",{alpha:!1,antialias:!0,depth:!0,stencil:!1,powerPreference:"low-power",preserveDrawingBuffer:!1}),!e){c=!0;return}const n=e.createProgram();for(const[t,d]of[[e.VERTEX_SHADER,P],[e.FRAGMENT_SHADER,I]]){const l=e.createShader(t);if(e.shaderSource(l,d),e.compileShader(l),!e.getShaderParameter(l,e.COMPILE_STATUS))throw Error("compile");e.attachShader(n,l),e.deleteShader(l)}if(e.linkProgram(n),!e.getProgramParameter(n,e.LINK_STATUS))throw Error("link");e.useProgram(n),y=C();const R=e.createBuffer(),F=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,R),e.bufferData(e.ARRAY_BUFFER,new Float32Array(y.points),e.STATIC_DRAW);for(const[t,d]of[["p",0],["n",12]]){const l=e.getAttribLocation(n,t);e.enableVertexAttribArray(l),e.vertexAttribPointer(l,3,e.FLOAT,!1,24,d)}if(e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,F),e.bufferData(e.ELEMENT_ARRAY_BUFFER,new Uint16Array(y.indices),e.STATIC_DRAW),_=e.getUniformLocation(n,"span"),S=e.getUniformLocation(n,"turn"),e.enable(e.DEPTH_TEST),e.clearColor(.96,.94,.91,1),i.appendChild(a),h=!0,A(),e.getError()!==e.NO_ERROR)throw Error("draw");a.addEventListener("webglcontextlost",t=>{t.preventDefault(),E()},{once:!0});const v=document.createElement("div");z=v,v.className="optic-controls",v.setAttribute("role","group"),v.setAttribute("aria-label","\u041F\u043E\u0432\u043E\u0440\u043E\u0442 \u043E\u043F\u0442\u0438\u0447\u0435\u0441\u043A\u043E\u0433\u043E \u043A\u0430\u043C\u043D\u044F");for(const[t,d,l]of[[-.35,"\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u044C \u0432\u043B\u0435\u0432\u043E","\u2190"],[.35,"\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u044C \u0432\u043F\u0440\u0430\u0432\u043E","\u2192"]]){const T=document.createElement("button");T.type="button",T.textContent=l,T.setAttribute("aria-label",d),T.addEventListener("click",()=>{s+=t,A()}),v.appendChild(T)}i.appendChild(v),i.classList.add("optic-ready"),a.addEventListener("pointerdown",t=>{t.button===0&&(m=t.pointerId,g=!1,b=t.clientX,M=t.clientY)}),a.addEventListener("pointermove",t=>{if(t.pointerId!==m)return;const d=t.clientX-b,l=t.clientY-M;if(!(!g&&Math.abs(d)<5)){if(!g&&Math.abs(l)>Math.abs(d)){m=0;return}g=!0,a.setPointerCapture?.(t.pointerId),s+=d*.011,r=Math.max(-.11,Math.min(.21,r+l*.002)),b=t.clientX,M=t.clientY,A()}});for(const t of["pointerup","pointercancel","lostpointercapture"])a.addEventListener(t,()=>{m=0,g=!1})}catch{E()}}}function k(n){f=n,f&&U(),N()}"IntersectionObserver"in window?new IntersectionObserver(n=>k(n.some(R=>R.isIntersecting)),{threshold:.01}).observe(i):k(!0),document.addEventListener("visibilitychange",N),w.addEventListener?w.addEventListener("change",N):w.addListener(N),"ResizeObserver"in window&&new ResizeObserver(()=>{f&&A()}).observe(i)})})();
