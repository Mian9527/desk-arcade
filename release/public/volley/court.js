'use strict';
(function(){
const V=window.Volley;
const palettes=[
 ['#058bde','#8ff8ea','#008fb6','#32dfcd','#ffd675','#ffb450','#326e89'],
 ['#1267b9','#cbeff9','#0879b9','#66edfb','#ffdf98','#ecac59','#225982'],
 ['#e877a2','#ffddb0','#1e7aaf','#6de6d9','#ffc592','#e88f73','#754c83'],
 ['#037d99','#c3ffe6','#008898','#60ffd3','#fff0aa','#edbe75','#166b71'],
 ['#ab396b','#ffad50','#6d5284','#ff996c','#ffbb72','#ed7856','#553966'],
 ['#10104f','#646cd6','#152778','#0bd8de','#bca7ea','#7879c7','#262669']
];
const kits=[['#ff492f','#a92639','#ffdd32'],['#1674f7','#1c38a8','#73fff1']];
const navy='#092448',white='#fffde8',pi=Math.PI;
const sin=Math.sin,cos=Math.cos;
function project(x,y,h=0){
 const z=.824+y*.00043;
 return [540+(x-500)*z,218+.74*y-z*h,z];
}
function pick(x,y){
 const v=Math.max(0,Math.min(400,(y-218)/.74));
 return {x:(x-540)/(.824+v*.00043)+500,y:v};
}
function create(canvas){
 const screen=canvas.getContext('2d'),back=document.createElement('canvas');
 let ctx=screen,stage=-1,particles=[],trails=[],words=[],t=0,ratio=0,serial=-1;
 function resize(){
  const r=Math.min(2,Math.max(1,Math.ceil(canvas.clientWidth*(window.devicePixelRatio||1)/1080*2)/2));
  if(r===ratio)return;
  ratio=r;canvas.width=back.width=1080*r;canvas.height=back.height=562*r;
  screen.setTransform(r,0,0,r,0,0);stage=-1;
 }
 function stroke(color,w){ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()}
 function path(coords,color,w=0){
  ctx.beginPath();ctx.moveTo(...coords[0]);
  for(let i=1;i<coords.length;i++)ctx.lineTo(...coords[i]);
  if(w)stroke(color,w);else{ctx.fillStyle=color;ctx.fill()}
 }
 function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function oval(x,y,rx,ry,color,angle=0,border=0){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,2*pi);ctx.fillStyle=color;ctx.fill();
  if(border)stroke(navy,border);
 }
 function ring(x,y,rx,ry,c,w,a=0,b=2*pi){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,a,b);stroke(c,w)
 }
 function grad(a,b,y,h){
  const f=ctx.createLinearGradient(0,y,0,y+h);f.addColorStop(0,a);f.addColorStop(1,b);return f;
 }
 function caption(text,x,y,size,color=white,outline=navy){
  ctx.font='1000 '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';ctx.textAlign='center';
  ctx.lineWidth=size*.23;ctx.strokeStyle=outline;ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);
 }
 function local(x,y,scale,draw){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);draw();ctx.restore();
 }
 function palm(x,y,k,c,dir){
  local(x,y,k,()=>{
   ctx.scale(dir,1);
   path([[0,0],[27,-65],[68,-116],[98,-132],[71,-109],[37,-58],[19,0]],c);
   for(let i=0;i<7;i++)local(88,-126,1,()=>{
    ctx.rotate(i*.5-.93);if(i>3)ctx.scale(-1,-1);
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(54,-50,119,-1);
    ctx.lineTo(88,-7);ctx.lineTo(94,-2);ctx.lineTo(66,-8);ctx.lineTo(72,-3);ctx.lineTo(40,-9);
    ctx.quadraticCurveTo(23,-9,0,0);ctx.fillStyle=c;ctx.fill();
   });
  });
 }
 function backdrop(n){
  stage=n;ctx=back.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.lineJoin='round';ctx.lineCap='round';
  const [sky,air,water,foam,sand,edge,rock]=palettes[n];
  rect(0,0,1080,122,grad(sky,air,0,118));
  const sun=n===4?738:355;
  oval(sun,77,68,68,'#fffecd26');oval(sun,77,53,53,'#fff4ac55');oval(sun,77,43,43,n===5?'#c0fbff':'#fffdc9');
  if(n===5){
   for(let i=0;i<83;i++)oval((i*473)%1080,(i*i*17)%98,1.2,1.2,'#c0faff');
  }else for(const [x,y,k] of [[90,81,1.4],[293,64,.7],[663,50,.85],[907,76,1.25]]){
   local(x,y,k,()=>{
    for(let i=0;i<6;i++)oval((i-2)*28,-5,29,10+13*Math.sin(i*1.3)**2,'#fffbe7');
    oval(4,5,121,7,'#fffbe7');oval(-46,13,57,1.8,white)
   });
  }
  for(let i=0;i<2;i++)local(i?1080:0,120,1,()=>{
   if(i)ctx.scale(-1,1);
   path([[0,-60],[78,-33],[146,-43],[190,-25],[253,-31],[318,-3],[415,2],[0,2]],rock);
   path([[0,-32],[100,-17],[146,-33],[174,-18],[218,-14],[247,-2],[340,3],[0,3]],'#03385777');
   for(let j=0;j<5;j++)palm(65+j*33,-12,.17+(j%3)*.08,rock,1);
  });
  rect(0,120,1080,76,grad(water,foam,120,76));rect(0,118,1080,2,air);
  for(let i=0;i<41;i++)rect(sun+sin(i*18)*i*1.9-24,120+i*1.6,18+i*1.5,1.5,'#fffebe80');
  rect(0,184,1080,385,grad(edge,sand,184,340));
  for(let i=0;i<85;i++)oval(i*13,184+sin(i*.37)*4,17,5+i%4,'#fff9dc');
  for(let i=0;i<1450;i++){
   const x=(i*313.67)%1080,y=194+((i*81.27)%370);
   oval(x,y,1+i%3,1,i%2?'#ffeecb61':'#7c3c4223')
  }
  palm(-37,209,1.24,navy,1);palm(1122,212,1.3,navy,-1);
  for(let i=0;i<2;i++){
   local(i?1000:85,209,1,()=>{
    ctx.rotate(i?.19:-.19);
    path([[0,0],[0,-53]],navy,4);
    for(let j=0;j<5;j++){
     const x=-60+j*24;
     path([[x,-40],[0,-69],[x+24,-40],[x+12,-35]],j%2?white:kits[i][0]);
    }
   });
  }
  const line=[[0,0],[1000,0],[1000,400],[0,400],[0,0]].map(p=>project(...p).slice(0,2));
  path(line,'#fffbe428');path(line,'#ab4d4740',10);path(line,white,5);
  for(let i=0;i<2;i++)local(i?817:263,363,.92,()=>{
   ctx.scale(1,.6);ctx.globalAlpha=.24;
   ring(0,0,74,74,white,6);
   for(let j=-1;j<=1;j++)path([[-55,22+j*21],[-18,6+j*21],[14,16+j*21],[52,-1+j*21],[17,34+j*21],[-18,23+j*21]],white);
  });
  path([[540,213],[593,227],[606,544],[540,528]],'#7440582c');
  ctx=screen;
 }
 function sea(){
  for(let i=0;i<56;i++){
   const x=(i*347+35*t)%1120-40;
   rect(x,127+i*37%50,17+13*sin(t*1.2+i),2,'#ffffff94');
  }
  for(let i=0;i<4;i++){
   const x=235+i*209+18*sin(t*.35+i),y=42+sin(t*.7+i*2)*12;
   path([[x-12,y-4*sin(t*4+i)],[x,y+4],[x+11,y-4*sin(t*4+i)]],navy,2.4);
  }
  local(804+95*sin(.07*t),145+sin(t*2)*2,.88,()=>{
   path([[-24,-6],[29,-6],[17,1],[-17,1]],navy);
   path([[0,-9],[0,-67],[-23,-9]],white);path([[4,-51],[24,-9],[4,-9]],'#ff7645')
  });
  for(const x of [163,917]){
   path([[x,206],[x,133]],navy,3);
   path([[x,133],[x+43,143+sin(t*4)*4],[x,155]],kits[x<500?0:1][0]);
  }
 }
 function net(){
  for(let d=-20;d<=420;d+=18){
   path([project(499,d,91).slice(0,2),project(512,d,3).slice(0,2)],'#1139588a',1.5)
  }
  for(let h=0;h<92;h+=15)path([project(512-h*.14,-20,h).slice(0,2),project(512-h*.14,420,h).slice(0,2)],'#153f5e88',1.5);
  for(const y of [-20,420]){
   const [x,b,z]=project(500,y);
   rect(x-9,b-110*z,18,110*z,navy);rect(x-6,b-93*z,12,91*z,'#0482aa');
   rect(x-6,b-45*z,12,14*z,'#ffd548');
   for(let j=0;j<5;j++)rect(x-2,b-110*z-6*j,4,6,j%2?white:'#ff463b');
  }
  path([[540,129],[540,437]],'#23516e',9);path([[539,129],[539,437]],white,5);
 }
 function player(g,p){
  const [x,y,z]=project(p.x,p.y),control=V.manual(g,p);
  const [jersey,shade,trim]=kits[p.s];
  const jump=sin(p.jump/.41*pi),active=p.anim>0;
  const walk=p.move&&!jump&&g.phase==='live'?sin(p.walk):0;
  const swing=active?sin(p.anim/.36*pi):0;
  const skin=p.i?'#b9613d':'#fc9e5b',hair=p.i?'#38213b':'#122746';
  const high=active&&['set','block','smash','serve','drop','strike'].includes(p.pose);
  local(x,y,z,()=>{
   oval(5,2,32,10,'#60273644');
   if(control){
    ring(0,0,35,13,navy,7);ring(0,0,35,13,trim,4);
   }
   if(walk)for(let i=0;i<3;i++)oval((i*10-6)*p.face,Math.abs(walk)*(-5-i*2),2.5,2,white);
   ctx.translate(0,-jump*48-Math.abs(walk)*4+sin(t*4+p.i)*1.8);
   ctx.scale(p.face,1);
   const limb=(a,b,c,w=10)=>{
    path([a,b,c],navy,w+5);path([a,b,c],skin,w);
   };
   for(const i of [-1,1]){
    const ax=i*12+walk*i*10,ay=-6-jump*9;
    limb([i*7,-29],[ax+5,-17],[ax,ay]);
    path([[ax-3,ay],[ax+6,ay]],navy,10);path([[ax-3,ay-1],[ax+6,ay-1]],white,6);
   }
   const hand=high?[22,-66-swing*29]:active?[31,-33+swing*6]:[20+walk*6,-30];
   limb([10,-46],[20,-44],hand,9);
   path([[-17,-34],[15,-34],[18,-21],[2,-19],[0,-24],[-2,-18],[-18,-20]],navy);
   oval(0,-41,18,19,jersey,0,3);
   path([[-15,-37],[15,-32],[14,-28],[-13,-32]],trim);
   path([[-16,-48],[-8,-33],[-15,-31]],shade);
   if(!p.i)oval(-23,-65,10,18,hair,.49+walk*.25,2);
   if(p.i)oval(-7,-80,12,11,hair,0,2);
   oval(0,-67,23,22,skin,0,3);
   oval(0,-76,24,16,hair,0,2);
   oval(-16,-67,7,14,hair);
   oval(-14,-61,5,6,skin);
   path([[-23,-77],[19,-78],[28,-73],[-22,-70]],trim);
   path([[-20,-72],[21,-74],[29,-71],[-18,-67]],jersey);
   for(let i=0;i<2;i++)oval(5+i*12,-62,2.6,4.7,navy);
   path([[10,-53],[15,-54]],navy,2.3);
   limb([-11,-45],high?[-25,-63]:active?[0,-27]:[-23,-36],high?[-9,-72-swing*26]:active?[24,-32+swing*5]:[-18-walk*8,-24],9);
   if(control){
    ctx.scale(p.face,1);
    path([[-10,-101],[10,-101],[0,-92]],navy);
    caption((p.s+1)+'P',0,-105,19,trim)
   }
  });
 }
 function target(g){
  const b=g.ball;
  if(g.phase==='serve'||g.phase==='live'){
   for(let s=0;s<(g.mode==='duo'?2:1);s++){
    if(g.phase==='serve'?g.server!==s:!b.build||b.side!==s)continue;
    const a=g.aim[s],[x,y]=project(a.x,a.y);
    local(x,y,1,()=>{
     ctx.scale(1,.63);ctx.rotate(t);
     for(let i=0;i<4;i++){
      const start=i*pi/2;
      ring(0,0,29,29,navy,8,start,start+1);
      ring(0,0,29,29,kits[s][0],5,start,start+1)
     }
     oval(0,0,6,6,kits[s][0],0,2);
    });
   }
  }
  if(g.phase!=='live')return;
  const [x,y]=project(b.to.x,b.to.y),progress=b.t/b.duration;
  oval(x,y,40,23,'#fff7b36b');
  ring(x,y,42,24,navy,6);ring(x,y,42,24,'#ffe62c',4,-pi/2,2*pi*progress-pi/2);
  ring(x,y,38-28*progress,21-16*progress,'#fff',4);
  if(b.h>70){
   for(let j=1;j<7;j++){
    const f=b.t/b.duration+(1-progress)*j/7;
    const q=project(b.origin.x+(b.to.x-b.origin.x)*f,b.origin.y+(b.to.y-b.origin.y)*f,(1-f)*(b.origin.h+4*b.arc*f));
    oval(q[0],q[1],2.5,2.5,'#fffcdfc4');
   }
  }
 }
 function ball(b){
  const [x,y,z]=project(b.x,b.y,b.h);
  for(let i=0;i<trails.length;i++){
   const p=trails[i];oval(p[0],p[1],3+i,3+i,b.rush?'#ff742b87':'#fffbe774');
  }
  local(x,y,z*1.08,()=>{
   ctx.rotate(t*(b.rush?14:6));
   oval(0,0,16,16,'#fffdf3',0,3);
   for(let i=0;i<3;i++){
    ctx.rotate(2*pi/3);ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-12,-8,-8,-13);
    ctx.quadraticCurveTo(1,-18,9,-12);ctx.quadraticCurveTo(1,-13,0,0);
    ctx.fillStyle=i?'#ffb300':'#0876d7';ctx.fill();stroke(navy,1.3)
   }
   oval(0,-8,5,2,'#ffffffa6');
  })
 }
 function pop(ev){
  const [x,y]=project(ev.x,ev.y,ev.h);
  const labels={pass:'好垫！',set:'托起',serve:'发球',block:'拦网！',drop:'轻吊',strike:'快攻',smash:'重扣！'};
  words.push({x:Math.min(998,Math.max(82,x+(ev.s?-66:66))),y:Math.max(75,y-30),life:.72,text:ev.quality?'强力发球！':labels[ev.kind]});
  for(let i=0;i<13;i++){
   const a=i*2.4,v=70+(i*37)%140;
   particles.push({x,y,u:v*cos(a),v:v*sin(a),life:.36,color:i%2?white:'#ffea36'});
  }
 }
 function draw(g,dt=0){
  t=g.time;resize();
  if(stage!==g.stage)backdrop(g.stage);
  ctx.lineJoin='round';ctx.lineCap='round';ctx.drawImage(back,0,0,1080,562);
  sea();target(g);
  const b=g.ball;
  if(b.serial!==serial||g.phase!=='live'){trails=[];serial=b.serial}
  const [x,y]=project(b.x,b.y);
  oval(x,y,14,6,'#39264d65');
  const order=g.teams.flat().sort((a,b)=>a.y-b.y);
  net();order.forEach(p=>player(g,p));
  ball(b);
  if(dt&&g.phase==='live'){
   trails.push(project(b.x,b.y,b.h));if(trails.length>8)trails.shift();
  }
  for(const p of particles){
   p.life-=dt;p.x+=p.u*dt;p.y+=p.v*dt;p.v+=500*dt;
   if(p.life>0)oval(p.x,p.y,5*p.life/.36,2,p.color,Math.atan2(p.v,p.u));
  }
  particles=particles.filter(p=>p.life>0);
  for(const w of words){
   w.life-=dt;w.y-=dt*50;
   ctx.globalAlpha=Math.min(1,Math.max(0,w.life*4));caption(w.text,w.x,w.y,26,'#ffef69');
  }
  words=words.filter(w=>w.life>0);ctx.globalAlpha=1;
  if(g.phase==='serve'){
   const s=g.server,cpu=g.mode!=='duo'&&s===1;
   local(s?832:248,64,1,()=>{
    caption(cpu?'对方准备发球':(s+1)+'P 发球',0,0,27);
    if(!cpu){
     rect(-115,15,230,21,navy);rect(-110,20,220,11,'#7697ae');rect(57,20,53,11,'#75ff9b');
     rect(-112+220*V.power(g),12,6,27,white);
    }
   })
  }else if(g.phase==='point'||g.phase==='end'){
   local(540,265,1,()=>{
    ctx.rotate(-.04);rect(-220,-68,440,125,navy);rect(-220,-68,440,8,kits[g.server][0]);
    caption((g.server===0?'浪花':g.mode==='duo'?'蓝鲸':V.beaches[g.stage][1])+'  +1',0,-3,47,'#ffdf3f');
    caption(g.reason+'  ·  '+g.hits+' 次触球',0,36,23);
   });
  }else if(g.hits>5){
   caption('回合 '+g.hits+'　体力 '+Math.round(100-100*V.fatigue(g))+'%',540,38,21);
  }
 }
 return {draw,pop,reset(){words=[];trails=[];particles=[]}};
}
window.VolleyCourt={create,pick};
})();
