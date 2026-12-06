(()=>{
  const cv=document.getElementById('st'),ctx=cv.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W=0,H=0,dpr=1,t=0,col={};
  const M={x:0,y:0,tx:0,ty:0,user:false};
  // Colours are cached for speed. Never cache them from the print layout: Safari re-evaluates media
  // queries when it prints, and the page would keep the print ink after it returns to the screen.
  const pm=matchMedia('print');
  function readCols(){if(pm.matches)return;const s=getComputedStyle(document.documentElement);
    col={grid:s.getPropertyValue('--rule').trim(),blue:s.getPropertyValue('--blue').trim(),red:s.getPropertyValue('--red').trim(),muted:s.getPropertyValue('--muted').trim()}}
  function size(){skyG=null;readCols();dpr=Math.min(devicePixelRatio||1,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    if(!M.user){M.x=M.tx=W*.68;M.y=M.ty=H*.42}}
  // test particles
  const P=[];function seed(){P.length=0;for(let i=0;i<7;i++){const r=60+i*28,a=Math.random()*6.28,v=Math.sqrt(1800/r);
    P.push({x:M.x+r*Math.cos(a),y:M.y+r*Math.sin(a),vx:-v*Math.sin(a),vy:v*Math.cos(a),tr:[]})}}
  function warp(x,y){const dx=M.x-x,dy=M.y-y,r=Math.hypot(dx,dy)+1,k=Math.min(2400/(r+40),r*.55);return[x+dx/r*k,y+dy/r*k]}
  // Gravitational lensing of the real starfield behind the hero: a point lens, so a source at angle β
  // appears at θ with β = θ − θE²/θ. Stars near the cursor smear into arcs; one right behind it becomes an Einstein ring.
  const sky=document.getElementById('sky'),buf=document.createElement('canvas'),bctx=buf.getContext('2d');
  const RE=36,RL=RE*3.6,RS=8;let img=null;
  function lens(){
    if(!sky||sky.hidden||!(window.SpaceSky&&SpaceSky.active))return false;
    const b=cv.getBoundingClientRect(),ps=sky.width/innerWidth,vx=b.left+M.x,vy=b.top+M.y;
    if(vy+RL<0||vy-RL>innerHeight)return false;
    const n=Math.ceil(RL*2*ps),h=n/2,x0=Math.round(vx*ps-h),y0=Math.round(vy*ps-h);
    const src=sky.getContext('2d',{willReadFrequently:true}).getImageData(x0,y0,n,n).data;
    if(!img||img.width!==n){buf.width=buf.height=n;img=bctx.createImageData(n,n)}
    const out=img.data,re2=(RE*ps)**2,rl=RL*ps,rs=RS*ps,fade0=rl*.65;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const dx=i-h,dy=j-h,r2=dx*dx+dy*dy,o=(j*n+i)*4;
      if(r2>rl*rl){out[o+3]=0;continue}
      const r=Math.sqrt(r2);
      if(r<rs){out[o]=out[o+1]=out[o+2]=0;out[o+3]=255;continue}
      const w=r>fade0?1-(r-fade0)/(rl-fade0):1,f=1-re2/r2*w*w*(3-2*w);
      const si=Math.round(h+dx*f),sj=Math.round(h+dy*f);
      if(si<0||sj<0||si>=n||sj>=n){out[o]=out[o+1]=out[o+2]=0;out[o+3]=255;continue}
      const q=(sj*n+si)*4;out[o]=src[q];out[o+1]=src[q+1];out[o+2]=src[q+2];out[o+3]=255}
    bctx.putImageData(img,0,0);
    ctx.drawImage(buf,M.x-RL,M.y-RL,RL*2,RL*2);
    // photon ring
    const g=ctx.createRadialGradient(M.x,M.y,RS*.8,M.x,M.y,RS*2.2);g.addColorStop(0,'rgba(255,220,170,.0)');g.addColorStop(.35,'rgba(255,214,160,.55)');g.addColorStop(1,'rgba(255,190,130,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(M.x,M.y,RS*2.2,0,6.28);ctx.fill();
    return true}
  // Light theme: the header is the daytime sky where the visitor is, coloured by Rayleigh scattering.
  // Sun height from the date, the time and a longitude guessed from the time zone (latitude 50°).
  // Each channel (680, 550, 440 nm) scatters with optical depth τ ∝ λ^-4; sunlight is dimmed along its
  // path through the air before it scatters, so a low Sun leaves only red light to scatter.
  let skyG=null,skyAt=0,sunAlt=0;
  function sunAltitude(now){const d=new Date(now),n=(d-Date.UTC(d.getUTCFullYear(),0,0))/864e5,
    LON=-d.getTimezoneOffset()/60*15,LAT=50*Math.PI/180,dec=-23.44*Math.PI/180*Math.cos(2*Math.PI*(n+10)/365),
    H=((d.getUTCHours()+d.getUTCMinutes()/60+LON/15)-12)*15*Math.PI/180;
    return Math.asin(Math.sin(LAT)*Math.sin(dec)+Math.cos(LAT)*Math.cos(dec)*Math.cos(H))*180/Math.PI}
  const airmass=a=>{a=Math.max(a,0);return 1/(Math.sin(a*Math.PI/180)+.15*Math.pow(a+3.885,-1.253))};
  // Ozone (Chappuis band) takes some green and red from the low Sun's long path, which keeps the
  // zenith blue at sunset. The camera adapts: each sky is exposed for its brightest point.
  const TR=[.042,.0995,.244],TA=.02,OZ=[.022,.035,.002],NIGHT=[38,48,92],PAPER=[244,246,249];
  function radiance(elev,alt){const ms=airmass(alt),mv=airmass(elev);
    return TR.map((t,c)=>{const tot=t+TA;return Math.exp(-(tot+OZ[c]*3)*ms)*(1-Math.exp(-tot*mv))*(t+TA*1.2)/tot})}
  function skyStops(alt){const es=[0,1,2,3,4,5,6,7,8].map(i=>90-87*Math.pow(i/8,.7)),Is=es.map(e=>radiance(e,alt)),
      mx=Math.max(...Is.flat()),lit=alt>0?1:Math.max(0,1+alt/12)**2,w=.2+.4*lit;
    return Is.map(I=>I.map((v,c)=>{const lin=1-Math.exp(-2.2*v/mx),s=255*(1.055*Math.pow(lin,1/2.4)-.055),
      sky=NIGHT[c]+(s-NIGHT[c])*lit;return Math.round(PAPER[c]+(sky-PAPER[c])*w)}))}
  function daySky(){const now=Date.now();if(skyG&&now-skyAt<6e4)return skyG;skyAt=now;const q=new URLSearchParams(location.search).get('sun');sunAlt=q!==null&&isFinite(q)?+q:sunAltitude(now);
    skyG=ctx.createLinearGradient(0,0,0,H);skyStops(sunAlt).forEach((c,i)=>skyG.addColorStop(i/8,`rgb(${c})`));
    const el=document.getElementById('sunline');if(el){const a=Math.round(sunAlt);
      el.textContent=a>=0?` In this frame the sky is coloured by Rayleigh scattering for the Sun where you are: ${a}° above the horizon.`
        :` In this frame the sky is coloured by Rayleigh scattering for the Sun where you are: ${-a}° below the horizon, so it is ${a>-6?'dusk':a>-12?'twilight':'night'}.`}
    return skyG}
  function draw(){
    ctx.clearRect(0,0,W,H);if(document.documentElement.dataset.theme==='light'){ctx.fillStyle=daySky();ctx.fillRect(0,0,W,H)}const lensed=lens();const g=34;ctx.lineWidth=1;ctx.strokeStyle=document.documentElement.dataset.theme==='light'?'rgba(255,255,255,.5)':col.grid;
    for(let y=-g;y<=H+g;y+=g){ctx.beginPath();for(let x=-g;x<=W+g;x+=8){const[p,q]=warp(x,y);x===-g?ctx.moveTo(p,q):ctx.lineTo(p,q)}ctx.stroke()}
    for(let x=-g;x<=W+g;x+=g){ctx.beginPath();for(let y=-g;y<=H+g;y+=8){const[p,q]=warp(x,y);y===-g?ctx.moveTo(p,q):ctx.lineTo(p,q)}ctx.stroke()}
    // horizon + photon sphere
    if(!lensed){ctx.fillStyle=col.blue;ctx.beginPath();ctx.arc(M.x,M.y,5,0,6.28);ctx.fill()}
    ctx.setLineDash([3,4]);ctx.strokeStyle=col.muted;ctx.beginPath();ctx.arc(M.x,M.y,22,0,6.28);ctx.stroke();ctx.setLineDash([]);
    ctx.font='500 11px "IBM Plex Mono",monospace';ctx.fillStyle=col.muted;ctx.fillText('r = 3GM/c²',M.x+26,M.y-24);
    for(const p of P){if(p.tr.length<2)continue;ctx.strokeStyle=col.red;ctx.globalAlpha=.75;ctx.beginPath();ctx.moveTo(p.tr[0][0],p.tr[0][1]);
      for(const s of p.tr)ctx.lineTo(s[0],s[1]);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle=col.red;ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,6.28);ctx.fill()}
  }
  function step(){
    t+=1/60;if(!M.user){M.tx=W*(.66+.12*Math.sin(t*.23));M.ty=H*(.42+.12*Math.sin(t*.31))}
    M.x+=(M.tx-M.x)*.06;M.y+=(M.ty-M.y)*.06;
    for(const p of P){for(let s=0;s<3;s++){const dx=M.x-p.x,dy=M.y-p.y,r2=dx*dx+dy*dy+400,r=Math.sqrt(r2),a=1800/r2*(1+3600/r2);
      p.vx+=a*dx/r/3;p.vy+=a*dy/r/3;p.x+=p.vx/3;p.y+=p.vy/3}
      p.tr.push([p.x,p.y]);if(p.tr.length>90)p.tr.shift();
      const d=Math.hypot(p.x-M.x,p.y-M.y);if(d<10||d>Math.max(W,H)){const r=80+Math.random()*180,a=Math.random()*6.28,v=Math.sqrt(1800/r);
        Object.assign(p,{x:M.x+r*Math.cos(a),y:M.y+r*Math.sin(a),vx:-v*Math.sin(a),vy:v*Math.cos(a),tr:[]})}}
    draw();requestAnimationFrame(step)}
  cv.parentElement.addEventListener('pointermove',e=>{const b=cv.getBoundingClientRect();M.user=true;M.tx=e.clientX-b.left;M.ty=e.clientY-b.top});
  cv.parentElement.addEventListener('pointerleave',()=>{M.user=false});
  addEventListener('resize',size);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{readCols();if(reduce)draw()});
  if(pm.addEventListener)pm.addEventListener('change',e=>{if(!e.matches){size();if(reduce)draw()}});
  // Changing frame: the new frame spreads out from the button like a light cone. The frame coming
  // towards you is blueshifted, the one you leave behind is redshifted, and both settle as it passes.
  const btn=document.getElementById('frame');
  btn.addEventListener('click',()=>{const r=document.documentElement;
    const dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
    const apply=()=>{r.dataset.theme=dark?'light':'dark';try{localStorage.setItem('theme',r.dataset.theme)}catch(e){}readCols();skyG=null;draw()};
    if(reduce||!document.startViewTransition){apply();return}
    const b=btn.getBoundingClientRect();r.style.setProperty('--cx',b.left+b.width/2+'px');r.style.setProperty('--cy',b.top+b.height/2+'px');
    r.classList.add('cone');document.startViewTransition(apply).finished.finally(()=>r.classList.remove('cone'))});
  readCols();size();seed();
  if(reduce){for(let i=0;i<120;i++){for(const p of P){const dx=M.x-p.x,dy=M.y-p.y,r2=dx*dx+dy*dy+400,r=Math.sqrt(r2),a=1800/r2;p.vx+=a*dx/r;p.vy+=a*dy/r;p.x+=p.vx;p.y+=p.vy;p.tr.push([p.x,p.y])}}draw()}
  else requestAnimationFrame(step);
})();
