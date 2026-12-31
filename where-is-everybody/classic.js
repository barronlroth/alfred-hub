// Flat 2D version, used when a browser has no WebGL.
const $=id=>document.getElementById(id),TAU=Math.PI*2,RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const C={blue:'#2334A6',ink:'#1B1C5A',mustard:'#F5B82E',pink:'#F7A8B5',sky:'#A5D3F2',green:'#1F8A66',tomato:'#E8472F',white:'#fff'};
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const say=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t};
const press=(on,...all)=>all.forEach(b=>b.setAttribute('aria-pressed',b===on));
function dot(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,Math.max(0,r),0,TAU);g.fill()}
function text(g,s,x,y,c,size=15,al='center'){g.font=`700 ${size}px Atkinson,sans-serif`;g.textAlign=al;g.fillStyle=c;g.fillText(s,x,y)}
function earth(g,x,y,r,label,c=C.white){dot(g,x,y,r+3,c);dot(g,x,y,r,'#3F8FE0');g.save();g.beginPath();g.arc(x,y,r,0,TAU);g.clip();dot(g,x-r*.4,y-r*.35,r*.5,C.green);dot(g,x+r*.5,y+r*.35,r*.45,C.green);g.restore();if(label)text(g,label,x,y-r-9,c)}
// A scene only draws while it is on screen. Ambient time stands still for reduced motion.
function scene(id,ratio,draw){
 const cv=$(id),g=cv.getContext('2d');let w=0,h=0,on=false,last=0,t=0;
 const size=()=>{const d=Math.min(devicePixelRatio||1,2);w=cv.clientWidth;h=ratio?Math.round(w*(typeof ratio==='function'?ratio(w):ratio)):cv.clientHeight;if(ratio)cv.style.height=h+'px';cv.width=w*d;cv.height=h*d;g.setTransform(d,0,0,d,0,0)};
 const step=n=>{if(!on)return;const dt=Math.min(.05,(n-last)/1000||0);last=n;if(!RM)t+=dt;g.clearRect(0,0,w,h);draw(g,w,h,t,dt);requestAnimationFrame(step)};
 new ResizeObserver(size).observe(cv);size();
 new IntersectionObserver(e=>{const v=e[e.length-1].isIntersecting;if(v&&!on){on=true;last=performance.now();requestAnimationFrame(step)}else if(!v)on=false},{rootMargin:'60px'}).observe(cv);
 return{cv,at:e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]}};
}

/* Hero */
{const r=rng(7),stars=[...Array(95)].map(()=>({x:r(),y:r()*.8,s:1.5+r()*r()*7,c:[C.white,C.mustard,C.pink,C.sky][r()*4|0]}));
let call=null,calls=0,wait=1.2;
const go=s=>{call={s,p:0};calls++;$('tally').textContent=`Stars called: ${calls}. Replies: 0.`};
const measure=()=>{const b=$('c-hero').getBoundingClientRect(),q=[...document.querySelectorAll('.hero h1,.hero p')].map(e=>{const r=document.createRange();r.selectNodeContents(e);const c=r.getBoundingClientRect();return[c.left-b.left-16,c.top-b.top-10,c.right-b.left+16,c.bottom-b.top+10]});for(const s of stars)s.off=q.some(z=>s.x*b.width>z[0]&&s.x*b.width<z[2]&&s.y*b.height>z[1]&&s.y*b.height<z[3])};
new ResizeObserver(measure).observe($('c-hero'));document.fonts.ready.then(measure);
const S=scene('c-hero',0,(g,w,h,t,dt)=>{
 const ex=w*.5,ey=h+Math.max(w*.42,300)-130,R=Math.max(w*.42,300),dx=w*.5,dy=ey-R-44;
 for(const s of stars){if(s.off)continue;const tw=1+.18*Math.sin(t*1.6+s.x*40);dot(g,s.x*w,s.y*h,s.s*tw,s.c)}
 if(call){call.p+=RM?1:dt/1.5;const x=call.s.x*w,y=call.s.y*h,p=Math.min(1,call.p);
  g.strokeStyle=C.mustard;g.lineWidth=4;g.lineCap='round';
  for(let k=0;k<3;k++){const q=p-k*.07;if(q>0&&q<1){const X=dx+(x-dx)*q,Y=dy+(y-dy)*q,a=Math.atan2(y-dy,x-dx);g.beginPath();g.arc(X-Math.cos(a)*14,Y-Math.sin(a)*14,16,a-.7,a+.7);g.stroke()}}
  if(p>=1){g.lineWidth=3;g.strokeStyle=C.white;g.beginPath();g.arc(x,y,call.s.s+9,0,TAU);g.stroke();text(g,'No answer',clamp(x,50,w-50),y+call.s.s+30,C.white,17)}
  if(call.p>2.4&&!RM){call=null;wait=.8}
 }else if(!RM&&(wait-=dt)<0){const pool=stars.filter(s=>!s.off&&s.y>.5&&s.s>2.5&&s.x>.06&&s.x<.94&&s.y*h<dy-60);if(pool.length)go(pool[Math.random()*pool.length|0])}
 dot(g,ex,ey,R,C.mustard);
 g.strokeStyle=C.white;g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(dx-16,ey-R+5);g.lineTo(dx,dy+16);g.lineTo(dx+16,ey-R+5);g.stroke();
 let a=-Math.PI/2;if(call)a=Math.atan2(call.s.y*h-dy,call.s.x*w-dx);
 g.save();g.translate(dx,dy);g.rotate(a+Math.PI/2);g.fillStyle=C.white;g.beginPath();g.arc(0,-14,34,0,Math.PI);g.fill();g.lineWidth=4;g.beginPath();g.moveTo(0,-10);g.lineTo(0,-34);g.stroke();dot(g,0,-36,6,C.tomato);g.restore();
});
S.cv.addEventListener('click',e=>{const[x,y]=S.at(e),b=S.cv.getBoundingClientRect();let m=stars[0],d=1e9;for(const s of stars){if(s.off)continue;const q=Math.hypot((s.x-x)*b.width,(s.y-y)*b.height);if(q<d){d=q;m=s}}go(m)})}

/* Zoom */
{const r=rng(3),bg=[...Array(60)].map(()=>[r(),r(),1+r()*1.6]),gal=[...Array(900)].map((_,i)=>{const a=i%2*Math.PI,d=Math.pow(r(),.7);return[a+d*5+(r()-.5)*.9,d,r()*2+.8,r()]}),uni=[...Array(150)].map(()=>[r(),r(),3+r()*9,r()*3,r()*4|0]);
const words=["This is Earth. It's the only place where we know anything is alive.","This is our solar system: the Sun and eight planets. The Sun is one star. Its light takes about 8 minutes to reach us.","This is our galaxy, the Milky Way. It holds at least 100 billion stars and is about 100,000 light-years wide. Five of the six theories are mostly about this.","This is the universe we can see. Every smudge is a whole galaxy, and there are hundreds of billions of them, maybe trillions. Grabby aliens play on this board."];
let n=0,prev=0,p=1;
const dr=[(g,w,h)=>earth(g,0,0,h*.32),
(g,w,h,t)=>{const m=Math.min(w*.47,h*.95);dot(g,0,0,h*.07,C.mustard);[.13,.19,.26,.34,.52,.68,.83,.97].forEach((o,i)=>{const R=o*m,a=t*.5/Math.pow(o+.2,1.5)+i*2.1;g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=1.5;g.beginPath();g.ellipse(0,0,R,R*.45,0,0,TAU);g.stroke();const x=Math.cos(a)*R,y=Math.sin(a)*R*.45;if(i==2)earth(g,x,y,6,'Earth');else dot(g,x,y,[3,5,0,4,12,10,7,7][i],[C.sky,C.pink,0,C.tomato,C.mustard,'#F2D9A0',C.sky,'#6C8BF0'][i])})},
(g,w,h,t)=>{const R=Math.min(w*.46,h*.8);g.save();g.scale(1,.55);for(const[a,d,s,c]of gal){const A=a-t*.05;dot(g,Math.cos(A)*d*R,Math.sin(A)*d*R,s,c<.12?C.pink:c<.3?C.mustard:c<.5?C.sky:C.white)}g.restore();dot(g,0,0,R*.1,C.mustard);const x=R*.42,y=R*.2;dot(g,x,y,5,C.tomato);text(g,'We are here',x,y+24,C.white)},
(g,w,h,t)=>{for(const[x,y,s,a,c]of uni){g.save();g.translate((x-.5)*w,(y-.5)*h);g.rotate(a);g.scale(1,.42);dot(g,0,0,s,[C.white,C.mustard,C.pink,C.sky][c]);g.restore()}g.strokeStyle=C.tomato;g.lineWidth=3;g.beginPath();g.arc(0,0,16,0,TAU);g.stroke();g.save();g.scale(1,.42);dot(g,0,0,9,C.white);g.restore();text(g,'Our whole galaxy',0,38,C.white)}];
say('s-zoom',words[0]);
scene('c-zoom',w=>w<500?.85:.66,(g,w,h,t,dt)=>{g.fillStyle=C.blue;g.fillRect(0,0,w,h);for(const[x,y,s]of bg)dot(g,x*w,y*h,s,'rgba(255,255,255,.45)');
 p=Math.min(1,p+(RM?1:dt/1.1));const e=ease(p),d=(i,s,a)=>{g.save();g.translate(w/2,h/2);g.scale(s,s);g.globalAlpha=a;dr[i](g,w,h,t);g.restore()};
 if(p<1)d(prev,Math.max(.001,1-e),1-e);d(n,p<1?1+(1-e)*5:1,e)});
$('b-zoom').onclick=()=>{prev=n;n=(n+1)%4;p=0;say('s-zoom',words[n]);$('b-zoom').textContent=n==3?'Back to Earth':'Zoom out'}}

/* Grabby: births [time, x, y] on a 16 by 9 billion light-year patch. Territory grows at 0.6 of light speed. */
{const civ=[[8.61,13.82,6.5],[9.26,13.23,1.31],[10.75,2.06,5.78],[11.26,11.68,4.86],[11.55,11.41,8.3],[11.76,9,.76],[11.78,5.19,1.83],[12.81,2.29,1.82],[13.95,7.37,3.95],[15.4,5.51,4.52],[16.69,5.48,8.07]];
const col=[[232,71,47],[245,184,46],[247,168,181],[63,143,224],[31,150,110],[165,211,242],[245,184,46],[232,71,47],[247,168,181],[165,211,242],[31,150,110]],S=.6,NOW=13.8,GW=400,GH=225,N=GW*GH,own=new Uint8Array(N),arr=new Float32Array(N),see=new Float32Array(N);
for(let j=0,k=0;j<GH;j++)for(let i=0;i<GW;i++,k++){const x=(i+.5)/25,y=(j+.5)/25;let b=1e9,o=0;civ.forEach(([t,a,c],q)=>{const v=t+Math.hypot(x-a,y-c)/S;if(v<b){b=v;o=q}});own[k]=o;arr[k]=b;see[k]=b+Math.hypot(x-8,y-4.5)}
const land=Math.min(...civ.map(([t,a,c])=>t+Math.hypot(a-8,c-4.5)/S)),glimpse=Math.min(...civ.map(([t,a,c])=>t+Math.hypot(a-8,c-4.5)));
const off=document.createElement('canvas');off.width=GW;off.height=GH;const og=off.getContext('2d'),im=og.createImageData(GW,GH);
const r=rng(11),bg=[...Array(130)].map(()=>[r(),r(),.8+r()*1.3]);let T=NOW,play=false,seen=false,key='',frac=0;
const sl=$('r-grab'),bt=$('b-grab'),by=x=>{const v=Math.abs(x);return v<1?`${Math.round(v*10)*100} million`:`${v.toFixed(1)} billion`};
const stop=()=>{play=false;bt.textContent='Play from the start'};
scene('c-grab',.5625,(g,w,h,t,dt)=>{
 if(play){T+=dt*.75;if(T>=17){T=17;stop()}sl.value=T}
 const k=T.toFixed(3)+seen;if(k!==key){key=k;const F=seen?see:arr;let n=0;for(let i=0;i<N;i++){const q=i*4;if(F[i]<=T){n++;const c=col[own[i]],e=T-F[i]<.09?40:0;im.data[q]=c[0]+e;im.data[q+1]=c[1]+e;im.data[q+2]=c[2]+e;im.data[q+3]=255}else im.data[q+3]=0}og.putImageData(im,0,0);frac=n/N;
  const pc=frac>0&&frac<.01?'under 1':Math.round(frac*100),d=T-NOW,when=Math.abs(d)<.03?'Today.':d<0?`${by(d)} years ago.`:`${by(d)} years from now.`;let m;
  if(seen)m=T<glimpse?'From Earth the sky looks empty. The light from their territory is still on its way.':T<land?`Now we can see them. They cover ${pc}% of this view, and they arrive in about ${by(land-T)} years.`:'They have already reached us.';
  else m=T>=land?`They've reached Earth. ${pc}% of this patch is taken.`:frac===0?'Nobody has started spreading yet.':`Grabby civilizations hold ${pc}% of this patch of space. Earth is still in a gap.`;
  say('s-grab',when+' '+m)}
 g.fillStyle='#0E0F3D';g.fillRect(0,0,w,h);for(const[x,y,s]of bg)dot(g,x*w,y*h,s,'rgba(255,255,255,.6)');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(off,0,0,w,h);
 for(const[b,x,y]of civ){const on=seen?b+Math.hypot(x-8,y-4.5)<=T:b<=T;if(on)dot(g,x/16*w,y/9*h,4,C.ink)}
 const X=w/2,Y=h/2;g.fillStyle=C.ink;g.beginPath();g.roundRect(X-30,Y-40,60,24,12);g.fill();earth(g,X,Y,8);text(g,'Earth',X,Y-23,C.white)});
sl.oninput=()=>{stop();T=+sl.value;if(Math.abs(T-NOW)<.06)T=NOW};
bt.onclick=()=>{if(play){stop();return}T=8;if(RM){T=17;sl.value=17}else{play=true;bt.textContent='Pause'}};
$('v-real').onclick=e=>{seen=false;press(e.target,$('v-real'),$('v-seen'))};$('v-seen').onclick=e=>{seen=true;press(e.target,$('v-real'),$('v-seen'))}}

/* Steps */
{const names=['Life','Oxygen','Cells','Animals','Us'],open=[.8,2.2,3.4,4.6,5.6];let mode='dice',T=0,pl=[],done=false,began=false;
const start=m=>{mode=m;T=0;done=false;began=true;pl=[...Array(60)].map((_,i)=>{let a=0;const slow=Math.random(),f=slow<.35?1.9+Math.random()*.9:.9+Math.random()*.5;return{i,x:0,t:open.map(o=>m==='dice'?(a+=-Math.log(1-Math.random())*5):o*f+Math.random()*.25)}});press(m==='dice'?$('m-dice'):$('m-door'),$('m-dice'),$('m-door'))};
$('m-dice').onclick=()=>start('dice');$('m-door').onclick=()=>start('door');
scene('c-step',w=>w<500?.95:.68,(g,w,h,t,dt)=>{if(!began)start('dice');if(!done){T+=RM?20:dt*1.05;if(T>=10){T=10;done=true}}
 g.fillStyle='#FFE8B0';g.fillRect(0,0,w,h);const top=44,L=w*.1,G=(w*.94-L)/5,wall=k=>L+G*(k+.55);
 for(let k=0;k<5;k++){const x=wall(k),o=mode==='door'?ease(clamp((T-open[k]*.9)/.5,0,1)):0;g.fillStyle=k===4?C.green:C.tomato;const H=h-top-14;g.fillRect(x-3,top,6,H*(1-o)+(o?6:0));text(g,names[k],x,28,C.ink,w<500?13:16)}
 let won=0;for(const p of pl){let s=0;while(s<5&&p.t[s]<=T)s++;if(s===5)won++;const j=(p.i*7%5)*7,goal=s===5?wall(4)+14+(p.i*7%3)*8:wall(s)-13-j;if(RM||done&&p.x===0)p.x=goal;p.x+=(goal-(p.x||goal-20))*Math.min(1,dt*6);if(!p.x)p.x=goal;const y=top+12+(p.i+.5)*(h-top-34)/60;dot(g,clamp(p.x,8,w-7),y,w<500?5:7,s===5?C.green:C.ink);if(s<5)dot(g,clamp(p.x,8,w-7)-2,y-2,w<500?1.5:2,C.sky)}
 const yr=`${T.toFixed(0)} billion years in.`,how=mode==='dice'?'Every stage is a lucky roll.':'Each stage opens when the planet is ready.';
 say('s-step',done?`Time's up. ${won} of 60 planets got all the way to someone like us. ${mode==='dice'?'Now try it on waiting.':'The rest changed too slowly.'}`:`${yr} ${how} ${won} of 60 have made it.`)})}

/* Plates: 10,000 dots, 100 keep land and sea (1%), 17 of those keep plates (17%) */
{const r=rng(21),ord=[...Array(10000).keys()];for(let i=9999;i>0;i--){const j=r()*(i+1)|0;[ord[i],ord[j]]=[ord[j],ord[i]]}
// survivors keep away from the edge so their larger circles stay in frame
const inner=ord.filter(k=>{const x=k%100,y=k/100|0;return x>4&&x<95&&y>4&&y<95}).slice(0,100),keep=new Uint8Array(10000);inner.forEach((k,i)=>keep[k]=i<17?2:1);
const delay=Float32Array.from({length:10000},()=>r());let stage=0,a=[1,1],b=document.querySelectorAll('[data-p]');
const words=['Imagine 10,000 planets that have simple life, like germs. Each dot is one of them.','About 100 are left. Most planets end up with too much water or too little, so they never have both oceans and dry land.','17 are left out of 10,000, and that\'s the generous estimate. The gloomy one leaves fewer than 1.'];
say('s-plate',words[0]);b.forEach(x=>x.onclick=()=>{stage=+x.dataset.p;press(x,...b);say('s-plate',words[stage])});
scene('c-plate',w=>w<500?1:.8,(g,w,h,t,dt)=>{g.fillStyle='#0A4031';g.fillRect(0,0,w,h);for(let i=0;i<2;i++){const go=stage>i?0:1,v=RM?9:dt/1.6;a[i]+=clamp(go-a[i],-v,v)}
 const m=10,sx=(w-2*m)/100,sy=(h-2*m)/100,grow1=1-a[0],grow2=1-a[1];
 for(let k=0;k<10000;k++){const x=m+(k%100+.5)*sx,y=m+((k/100|0)+.5)*sy,q=keep[k];
  if(!q){const s=clamp(a[0]*2-delay[k],0,1);if(s>0){const z=Math.min(sx,sy)*.62*s;g.fillStyle=k%7?'#8FD3B6':'#D8F0E4';g.fillRect(x-z/2,y-z/2,z,z)}}
  else if(q===1){const s=clamp(a[1]*2-delay[k],0,1);if(s>0)dot(g,x,y,s*(1.4+grow1*3.6),C.sky)}
 }
 for(let i=0;i<17;i++){const k=inner[i],x=m+(k%100+.5)*sx,y=m+((k/100|0)+.5)*sy,R=1.4+grow1*3.6+grow2*(5+Math.sin(t*2+i));dot(g,x,y,R,grow2>.3?C.mustard:C.sky);if(grow2>.5)dot(g,x,y,R*.45,C.tomato)}})}

/* Boring aliens */
function galaxy(seed,n,r=rng(seed)){return[...Array(n)].map((_,i)=>{const d=Math.pow(r(),.62),a=i%2*Math.PI+d*4.6+(r()-.5)*1.1;return[Math.cos(a)*d,Math.sin(a)*d,.6+r()*1.5]})}
{const r=rng(35),gs=galaxy(4,1100),E=[.38,.3];let ci=[];while(ci.length<14){const d=Math.sqrt(r())*.92,a=r()*TAU,p=[Math.cos(a)*d,Math.sin(a)*d,r()];if([E,...ci].every(q=>Math.hypot(q[0]-p[0],q[1]-p[1])>.24))ci.push(p)}
const sl=$('r-mun');let v=12;
scene('c-mun',w=>w<500?.9:.72,(g,w,h,t,dt)=>{v+=(+sl.value-v)*(RM?1:Math.min(1,dt*8));g.fillStyle=C.ink;g.fillRect(0,0,w,h);const R=Math.min(w*.47,h*.6),sq=.78,P=p=>[w/2+p[0]*R,h/2+p[1]*R*sq],reach=.05+1.75*Math.pow(v/100,1.7);
 for(const s of gs){const[x,y]=P(s);dot(g,x,y,s[2],'rgba(255,255,255,.5)')}
 let n=0;const[ex,ey]=P(E);for(const c of ci){const[x,y]=P(c),hit=Math.hypot(c[0]-E[0],c[1]-E[1])<reach;n+=hit;
  g.save();g.translate(x,y);g.scale(1,sq);g.lineWidth=2;const col=hit?C.mustard:C.pink;g.strokeStyle=col;g.globalAlpha=v>55?.4:.95;g.beginPath();g.arc(0,0,reach*R,0,TAU);g.stroke();const q=(t*.45+c[2])%1;g.globalAlpha*=1-q;g.beginPath();g.arc(0,0,reach*R*q,0,TAU);g.stroke();g.restore();
  if(v>60){g.strokeStyle=C.mustard;g.lineWidth=3;const s=(v-60)/40;for(let k=0;k<8;k++){const a=k/8*TAU+t*.4;g.beginPath();g.moveTo(x+Math.cos(a)*8,y+Math.sin(a)*8);g.lineTo(x+Math.cos(a)*(8+10*s),y+Math.sin(a)*(8+10*s));g.stroke()}}
  dot(g,x,y,5+v*.03,col)}
 earth(g,ex,ey,8,'Us');
 say('s-mun',n===0&&v>25?'Their signals reach further now, but still not as far as us.':n===0?'There are 14 civilizations here, and none of their signals reach us. This is where the theory says the slider gets stuck.':n<14?`We'd notice ${n} of the 14 by now. We haven't noticed any, so maybe nobody gets this far.`:'Everyone is impossible to miss. Since we see nothing like this, Corbet suspects nobody ever gets here.')})}

/* Quiet spread */
{const r=rng(50),st=[];let g0=0;while(st.length<230&&g0++<9e4){const p=[.03+r()*.94,.05+r()*.9];if(st.every(q=>Math.hypot((q[0]-p[0])*1.4,q[1]-p[1])>.052))st.push(p)}
let ei=0,bd=9;st.forEach((p,i)=>{const d=Math.hypot(p[0]-.62,p[1]-.55);if(d<bd){bd=d;ei=i}});let at=null,par,T=0;
const D=(a,b)=>Math.hypot((st[a][0]-st[b][0])*1.4,st[a][1]-st[b][1]);
const go=s=>{const n=st.length,ok=new Uint8Array(n);at=new Float64Array(n).fill(1e9);par=new Int16Array(n).fill(-1);at[s]=0;for(let k=0;k<n;k++){let u=-1;for(let i=0;i<n;i++)if(!ok[i]&&(u<0||at[i]<at[u]))u=i;ok[u]=1;for(let i=0;i<n;i++)if(!ok[i]){const c=at[u]+Math.pow(D(u,i),1.8)+.0015;if(c<at[i]){at[i]=c;par[i]=u}}}const m=Math.max(...at);for(let i=0;i<n;i++)at[i]*=10/m;T=RM?10:0};
const S=scene('c-quiet',w=>w<500?.9:.7,(g,w,h,t,dt)=>{g.fillStyle=C.blue;g.fillRect(0,0,w,h);const X=i=>st[i][0]*w,Y=i=>st[i][1]*h;let n=0;
 if(at){T=Math.min(10,T+dt*1.15);g.lineCap='round';for(let i=0;i<st.length;i++){const p=par[i];if(p<0)continue;const q=clamp((T-at[p])/(at[i]-at[p]),0,1);if(q<=0)continue;const x=X(p)+(X(i)-X(p))*q,y=Y(p)+(Y(i)-Y(p))*q;g.strokeStyle='rgba(245,184,46,.45)';g.lineWidth=1.5;g.beginPath();g.moveTo(X(p),Y(p));g.lineTo(x,y);g.stroke();if(q<1)dot(g,x,y,3,C.white)}}
 for(let i=0;i<st.length;i++){const on=at&&at[i]<=T;n+=on;if(i===ei)continue;dot(g,X(i),Y(i),at&&par[i]<0?9:on?4.5:3,at&&par[i]<0?C.tomato:on?C.mustard:C.sky)}
 earth(g,X(ei),Y(ei),8,'Us');
 const here=at&&at[ei]<=T;say('s-quiet',!at?'Tap any star to give it robots, then watch how far they get.':T<10?`${T.toFixed(1)} million years. Robots at ${n} of ${st.length} stars${here?', including ours':''}.`:`Every star reached in about 10 million years. The galaxy has had time for that roughly 1,000 times over, and we've found no robots.`)});
S.cv.addEventListener('click',e=>{const[x,y]=S.at(e);let m=0,d=9;st.forEach((p,i)=>{const q=Math.hypot(p[0]-x,p[1]-y);if(q<d&&i!==ei){d=q;m=i}});go(m)});
$('b-quiet').onclick=()=>{let i;do i=Math.random()*st.length|0;while(i===ei);go(i)}}

/* Missed calls: disk radius 50,000 light-years, link when distance < lifetime in light-years */
{const r=rng(8),gs=galaxy(9,900),all=[...Array(300)].map(()=>{const d=Math.sqrt(r()),a=r()*TAU;return[Math.cos(a)*d,Math.sin(a)*d,r()]});
const L=$('r-life'),M=$('r-num');let links=[],big=new Set(),n=75,key='';
const calc=()=>{const raw=100*Math.pow(400,L.value/100),life=raw<1000?Math.round(raw/50)*50:raw<10000?Math.round(raw/100)*100:Math.round(raw/1000)*1000;n=+M.value;const k=life+'/'+n;if(k===key)return;key=k;
 const reach=life/50000,f=[...Array(n).keys()],root=i=>f[i]===i?i:f[i]=root(f[i]),has=new Uint8Array(n);links=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.hypot(all[i][0]-all[j][0],all[i][1]-all[j][1])<reach){has[i]=has[j]=1;f[root(i)]=root(j);links.push([i,j])}
 const c={};for(let i=0;i<n;i++)(c[root(i)]??=[]).push(i);const top=Object.values(c).sort((a,b)=>b.length-a.length)[0];big=new Set(top.length>2?top:[]);
 const alone=n-has.reduce((a,b)=>a+b,0),eta=n*reach*reach;$('o-life').textContent=life.toLocaleString('en-US')+' years';$('o-num').textContent=n;
 say('s-web',alone===n?`All ${n} are alone. Nobody lasts long enough for a signal to reach anyone else.`:eta<1?`${alone} of ${n} are alone. A few lucky pairs can reach each other.`:eta<4.33?`${n-alone} of ${n} can reach a neighbor. There are groups, but not one big network.`:`The galaxy is linking up. The biggest group has ${top.length} of the ${n} civilizations.`)};
L.oninput=M.oninput=calc;calc();
scene('c-web',w=>w<500?.95:.78,(g,w,h,t)=>{g.fillStyle='#141F6B';g.fillRect(0,0,w,h);const R=Math.min(w,h/.9)*.48,P=p=>[w/2+p[0]*R,h/2+p[1]*R*.9];
 for(const s of gs){const[x,y]=P(s);dot(g,x,y,s[2]*.8,'rgba(255,255,255,.28)')}
 const dense=links.length>1500;g.lineWidth=dense?.6:1.6;links.forEach(([i,j],k)=>{const[a,b]=P(all[i]),[c,d]=P(all[j]);g.strokeStyle=big.has(i)?(dense?'rgba(245,184,46,.25)':'rgba(245,184,46,.75)'):C.pink;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();if(!dense&&k<400){const q=(t*.5+all[i][2])%1;dot(g,a+(c-a)*q,b+(d-b)*q,2,C.white)}});
 for(let i=0;i<n;i++){const[x,y]=P(all[i]);dot(g,x,y,5,big.has(i)?C.mustard:C.pink)}})}
