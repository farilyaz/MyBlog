// Dither({ramps:[[6 hex] x3], scene:GLSL, px, label, toggle})
// Scene defines: vec2 scene(vec2 p) -> (brightness 0..1, ramp index 0..2)
function Dither(o){
  const root=document.body, c=document.createElement('canvas');
  document.head.insertAdjacentHTML('beforeend',`<style>html,body{margin:0;height:100%;overflow:hidden;background:${o.ramps[0][0]}}
  canvas{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);image-rendering:pixelated;touch-action:none}canvas:focus{outline:none}canvas:focus-visible{outline:2px solid #fff8;outline-offset:-8px}</style>`);
  root.append(c); c.setAttribute('aria-label',o.label); c.setAttribute('role',o.toggle?'switch':'button');c.tabIndex=0;
  if(o.toggle)c.setAttribute('aria-checked','false')
  const gl=c.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
  if(!gl){root.textContent='This piece needs WebGL 2.';return}
  const fs=`#version 300 es
precision highp float; uniform vec2 uRes,uM; uniform float uT,uS,uV; uniform vec3 uR[18]; out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
${o.scene}
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float bayer(vec2 a){return b2(a*.25)*.0625+b2(a*.5)*.25+b2(a);}
void main(){vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y)*2.;vec2 s=scene(p);
 float q=clamp(floor(clamp(s.x,0.,1.)*5.+bayer(gl_FragCoord.xy)),0.,5.);
 o=vec4(uR[int(s.y+.5)*6+int(q)],1);}`;
  const P=gl.createProgram();
  for(const [t,s] of [[gl.VERTEX_SHADER,`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`],[gl.FRAGMENT_SHADER,fs]]){
    const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);
    if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(P,h)}
  gl.linkProgram(P);gl.useProgram(P);
  const U=n=>gl.getUniformLocation(P,n), u={};['uRes','uM','uT','uS','uV'].forEach(n=>u[n]=U(n));
  gl.uniform3fv(U('uR'),o.ramps.flat().flatMap(x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255)));
  const px=o.px||3, calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let rec=null;
  function size(){const w=rec?360:Math.ceil(innerWidth/px),h=rec?360:Math.ceil(innerHeight/px);
    c.width=w;c.height=h;c.style.width=w*px+'px';c.style.height=h*px+'px';gl.viewport(0,0,w,h)}
  addEventListener('resize',size);size();
  let m=[0,0],target=null,s=0,v=0,on=0,t=0,last=performance.now();
  c.addEventListener('pointermove',e=>{const b=c.getBoundingClientRect(),k=2/Math.min(b.width,b.height);target=[(e.clientX-b.left-b.width/2)*k,-(e.clientY-b.top-b.height/2)*k]});
  c.addEventListener('pointerleave',()=>target=null);
  const flip=()=>{on=1-on;if(o.toggle)c.setAttribute('aria-checked',!!on)};
  c.addEventListener('click',flip);
  const save=(b,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
  const big=()=>{const b=document.createElement('canvas');b.width=b.height=1080;b.g=b.getContext('2d');b.g.imageSmoothingEnabled=false;return b};
  function record(){ if(rec||!window.MediaRecorder)return; const b=big();rec=b;size();draw();blit();
    const type=['video/mp4','video/webm'].find(x=>MediaRecorder.isTypeSupported(x)),chunks=[];
    const r=new MediaRecorder(b.captureStream(60),{mimeType:type,videoBitsPerSecond:16e6});
    r.ondataavailable=e=>chunks.push(e.data);r.onstop=()=>{save(new Blob(chunks,{type}),document.title+(type.includes('mp4')?'.mp4':'.webm'));rec=null;size()};
    r.start();setTimeout(()=>r.stop(),8000)}
  addEventListener('keydown',e=>{if(e.repeat||e.metaKey||e.ctrlKey)return;const k=e.key.toLowerCase();
    if(k==='s'){const b=big(),d=Math.min(c.width,c.height);draw();b.g.drawImage(c,(c.width-d)/2,(c.height-d)/2,d,d,0,0,1080,1080);b.toBlob(x=>save(x,document.title+'.png'))}
    if(k==='r')record(); if(k===' '||k==='enter'){e.preventDefault();flip()}});
  function blit(){rec&&rec.g.drawImage(c,0,0,1080,1080)}
  function draw(){gl.uniform2f(u.uRes,c.width,c.height);gl.uniform2f(u.uM,...m);gl.uniform1f(u.uT,t);gl.uniform1f(u.uS,s);gl.uniform1f(u.uV,v);gl.drawArrays(gl.TRIANGLES,0,3)}
  (function loop(now){const dt=Math.max(0,Math.min(.033,(now-last)/1000));last=now;if(!calm)t+=dt;
    const g=target||[Math.cos(t*.6)*.8,.35+Math.sin(t*.6)*.35];m=m.map((x,i)=>x+(g[i]-x)*(1-Math.exp(-dt*5)));
    if(calm){s=on;v=0}else for(let i=0;i<4;i++){v+=((on-s)*90-v*11)*dt/4;s+=v*dt/4}
    draw();blit();requestAnimationFrame(loop)})(last);
}
