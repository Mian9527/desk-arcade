'use strict';
// Axial grid, orthographic projection. Distances and impulses live on the server.
const grid=[],gap=110,row=gap*Math.sqrt(3)/2,tau=2*Math.PI;
for(let r=-3;r<=3;r++)for(let q=-3;q<=3;q++){
 const ring=Math.max(Math.abs(r),Math.abs(q),Math.abs(q+r));if(ring>3)continue;
 grid.push({x:(q+r/2)*gap,y:r*row,ring,id:grid.length});
}
const helmets=new Image();helmets.src='../art/pilots.webp';
let canvas,ctx,width=0,height=0,k=1,ky=1,cx=0,cy=0,px=1,boardCache,cacheKey='',loopId=0;
let drag=null,preview=null,replayId=0,hitIndex=0,noticeUntil=0,noticeText='',lastDraw=0,celebrate=0;
const X=x=>cx+x*k,Y=y=>cy+y*ky;
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function hasMove(g){
 return g?.phase==='aim'&&g.players[g.you].hp>0&&!g.players[g.you].locked;
}
function canAct(g=getGame()){
 return hasMove(g)&&modal.hidden&&$('#notes').hidden&&!pending&&online;
}
function resizeField(){
 const r=canvas.getBoundingClientRect();
 const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(3200000/(r.width*r.height||1)));
 if(!r.width||!r.height)return;
 if(width===r.width&&height===r.height&&px===ratio)return;
 width=r.width;height=r.height;px=ratio;
 canvas.width=Math.round(width*px);canvas.height=Math.round(height*px);
 k=Math.min(width/838,height/637);ky=k*.81;
 if(width/height<1.13){k=Math.min(width/812,height/768);ky=k*.955;}
 cx=width/2;cy=height/2+3*k;cacheKey='';
}
function fit(e){
 const rect=canvas.getBoundingClientRect();return {x:e.clientX-rect.left,y:e.clientY-rect.top};
}
function pointDirection(x,y,scale=1){
 const length=Math.hypot(x,y),f=Math.min(scale,1/Math.max(.00001,length));
 return {x:x*f,y:y*f};
}
// Use a monotonic local clock and let the room enforce the same deadline.
// A moving pointer updates its vector, never its original five-second limit.
let pull=null;
function sendPull(){
 if(!pull||!preview||!canAct())return;
 pull.sync=0;pull.sent=performance.now();
 post('pull',{phase:'aim',round:pull.round,value:preview});
}
function startPull(){
 const g=getGame(),t=performance.now();
 if(!pull){
   const limitMs=g.pullMs||5000;
   const span=g.until?Math.max(0,Math.min(limitMs,g.until-now())):limitMs;
   pull={round:g.round,end:t+span,limit:limitMs,sync:0,sent:-1000};
   pull.timer=setTimeout(autoRelease,span);
 }else if(t>=pull.end){autoRelease();return;}
 if(!pull.sync){
   const wait=60-(t-pull.sent);
   if(wait<=0)sendPull();else pull.sync=setTimeout(sendPull,wait);
 }
}
function endPull(notify){
 if(!pull)return;
 const previous=pull;pull=null;
 clearTimeout(previous.timer);clearTimeout(previous.sync);
 const g=getGame();
 if(notify&&online&&g?.phase==='aim'&&g.round===previous.round&&!g.players[g.you].locked)
   post('pull',{phase:'aim',round:previous.round,value:null});
}
function release(v){
 const wasPulling=!!pull;
 endPull(false);drag=null;preview=null;
 take('shoot',v,wasPulling);
}
function autoRelease(){
 if(!pull)return;
 if(!canAct()||!preview||getGame().round!==pull.round){cancelAim();return;}
 release(preview);
}
function aimEvent(e,final){
 const g=getGame();
 if(!drag||drag.id!==e.pointerId||!canAct(g))return;
 if(pull&&performance.now()>=pull.end){autoRelease();return;}
 const p=g.players[g.you],loc=fit(e);
 const dx=drag.x-loc.x,dy=drag.y-loc.y,d=Math.hypot(dx,dy);
 if(d>7)drag.moved=true;
 if(drag.moved){
   if(d<9){preview=null;endPull(true);if(final)cancelAim();return;}
   const maxPull=limit(k*168,64,180);
   preview=pointDirection(dx,dy*k/ky,1/maxPull);
   if(!final){startPull();return;}
 }else{
   if(!final)return;
   if(dist({x:X(p.x),y:Y(p.y)},loc)<Math.max(13,k*31)){cancelAim();return;}
   preview=pointDirection((loc.x-X(p.x))/k,(loc.y-Y(p.y))/ky,1/g.range);
 }
 if(Math.hypot(preview.x,preview.y)>=.04)release(preview);
 else cancelAim();
}
function cancelAim(){endPull(true);drag=null;preview=null;}
function keyAim(e){
 if(!canAct()||drag)return;
 const g=getGame(),p=g.players[g.you];
 const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyW:[0,-1],KeyA:[-1,0],KeyS:[0,1],KeyD:[1,0]};
 if(dirs[e.code]){
   e.preventDefault();
   if(e.repeat&&!pull)return;
   if(pull&&performance.now()>=pull.end){autoRelease();return;}
   dismissGear();
   const [x,y]=dirs[e.code],was=preview||{x:0,y:0};
   preview=pointDirection(was.x+x*.09,was.y+y*.09);
   if(Math.hypot(preview.x,preview.y)<.04)cancelAim();else startPull();return;
 }
 if(e.code==='Space'&&!e.repeat){
   e.preventDefault();unlock();
   const a=preview||pointDirection(-p.x,-p.y,1/g.range);
   if(Math.hypot(a.x,a.y)<.04){cancelAim();take('brace');}else release(a);
 }
}
function hooks(){
 canvas.addEventListener('pointerdown',e=>{
   if(!canAct()||e.button!==0||drag)return;
   cancelAim();e.preventDefault();unlock();canvas.setPointerCapture(e.pointerId);
   drag={...fit(e),id:e.pointerId,moved:false};preview=null;
 });
 canvas.addEventListener('pointermove',e=>aimEvent(e,false));
 canvas.addEventListener('pointerup',e=>aimEvent(e,true));
 for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(drag?.id===e.pointerId)cancelAim();});
 canvas.addEventListener('contextmenu',e=>{e.preventDefault();cancelAim();});
}
window.addEventListener('blur',cancelAim);
function cards(r){
 const g=r.game;
 return g.players.map(p=>{
   const me=p.i===g.you;
   const state=p.quit?'已退出':!p.hp?'已淘汰':!p.bot&&!r.members[p.i].online?'重连中':g.phase==='fly'?'':p.locked?'已锁定':'瞄准中';
   return '<div class="racer r'+p.i+(p.hp?'':' out')+(me?' self':'')+'" style="--t:'+colors[p.face]+'">'+avatar(p.face,p.portrait)+
    '<div><strong>'+(me?'你':esc(p.name))+'</strong><div class="lifes"><b>'+(p.hp>0?'♥':'♡')+(p.hp>1?'♥':'♡')+'</b><small>'+p.kos+' 击飞</small></div><span>'+state+
     (p.shield?' '+icon('shield'):'')+(p.heavy?' '+icon('heavy'):'')+'</span></div></div>';
 }).join('');
}
function showBoard(r,old){
 const g=r.game,changed=!old||g.round!==old.round||old.phase!==g.phase;
 if(main.className!=='battle'){
   main.className='battle';
   main.innerHTML='<header class="nav">'+ib('leave','退出本局','back')+
    '<div class="timer"><strong id="turn"></strong><span id="count"></span></div>'+topTools(false)+'</header>'+
    '<div class="space"><div id="racers"></div><canvas aria-label="碰碰擂台，向后拖动发射，或点击落点" id="field"></canvas><div id="flash"></div></div>'+
    '<div class="command">'+gearBar()+
    '<div id="instructions"><div class="power"><b id="message"></b><output id="draw-time" aria-label="拉弓倒计时" aria-live="off" hidden></output></div><span id="fine"></span></div>'+
    button('brace',icon('shield')+'防守','btn guard','title="本轮不移动，增强抗击退"')+'</div>';
   canvas=$('#field');ctx=canvas.getContext('2d');width=0;hooks();bindGear();resizeField();
   cancelAnimationFrame(loopId);loopId=requestAnimationFrame(drawField);
 }
 if(g.players[g.you].locked&&pull)cancelAim();
 if(changed){
   cancelAim();cacheKey='';noticeUntil=0;
   if(g.phase==='fly'){hitIndex=0;replayId=g.replay.start;celebrate=0;}
   $('#flash').textContent='';
 }
 $('#turn').textContent='第 '+g.round+' / '+g.limit+' 轮';
 $('#racers').innerHTML=cards(r);
 const me=g.players[g.you];
 // The next turn can arrive behind the notes or rules overlay.
 $('.guard').disabled=!hasMove(g);
 canvas.classList.toggle('ready',hasMove(g));
 if(changed&&g.phase==='aim'&&me.hp&&old?.replay){
  const losses=old.replay.events.filter(e=>e.k==='fall');
  const mine=losses.filter(e=>e.from===g.you).length;
  if(losses.some(e=>e.i===g.you))flash('重新入场 · 最后一条命',1250);
  else if(mine)flash((mine>1?'连环击飞 × '+mine:'击飞成功')+'  +'+(mine*120),1150);
 }
 updateHUD(g);
}
function flash(s,time=750){noticeText=s;noticeUntil=now()+time;}
function changeText(node,text){if(node&&node.textContent!==text)node.textContent=text;}
function updateHUD(g){
 const p=g.players[g.you];
 const waiting=g.players.filter(b=>b.hp&&!b.locked).length;
 const turn=g.phase==='aim'&&g.until?Math.ceil(Math.max(0,g.until-now())/1000):null;
 const cell=g.map.danger.some(id=>inside(p,grid[id]));
 const strength=preview?Math.round(Math.hypot(preview.x,preview.y)*100):0;
 let line='',sub='';
 if(g.phase==='fly'){
   line=now()<g.replay.start?'锁定完毕':now()<g.replay.start+g.replay.flight?'同步弹射':'地块塌陷';
   sub='红色区域将在本轮消失';
 }else if(!p.hp){line='观战中';sub='等待本局决出胜负';}
 else if(p.locked){line=g.own.x||g.own.y?'方向已锁定':'已进入防守';sub='等待 '+waiting+' 台机甲';}
 else if(strength){line='蓄力 '+strength+'%';sub=drag?'松手或到时发射 · 拉回取消':'空格或到时发射 · Esc 取消';}
 else{line=cell?'脚下即将塌陷，快离开':'向后拉，松手弹射';sub=cell?'防守无法阻止塌陷':'也可点目标发射 · 避开闪红地块';}
 const clock=$('#draw-time');
 clock.hidden=!pull;
 if(pull){
   const remaining=Math.max(0,pull.end-performance.now());
   changeText(clock,(Math.ceil(remaining/100)/10).toFixed(1)+' 秒');
   clock.classList.toggle('urgent',remaining<1500);
 }
 changeText($('#message'),line);changeText($('#fine'),sub);
 changeText($('#count'),turn===null?g.solo?'单人':'对战':turn+'s');
 $('#count').classList.toggle('urgent',turn!==null&&turn<=4);
 changeText($('#flash'),now()<noticeUntil?noticeText:'');
}
function inside(v,c){
 const dx=Math.abs(v.x-c.x),dy=Math.abs(v.y-c.y);
 return dx<=55.001&&dx+dy*Math.sqrt(3)<=110.001;
}
function hex(c,o,rad,drop=0){
 c.beginPath();
 for(let i=0;i<6;i++){
   const a=Math.PI/6+i*Math.PI/3,x=X(o.x+rad*Math.cos(a)),y=Y(o.y+rad*Math.sin(a))+drop;
   if(!i)c.moveTo(x,y);else c.lineTo(x,y);
 }
 c.closePath();
}
function stroke(c,col,s){c.strokeStyle=col;c.lineWidth=s;c.stroke();}
function fill(c,col){c.fillStyle=col;c.fill();}
function ellipse(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,tau);}
function beam(c,x,y,a,b,color,w){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);stroke(c,color,w);}
function gradient(c,x,y,r,color){
 const l=c.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(1,'transparent');
 c.fillStyle=l;c.fillRect(x-r,y-r,r*2,r*2);
}
function tile(c,o,danger,drop=0){
 const x=X(o.x),y=Y(o.y)+drop;
 const border=danger?'#ff537c':o.ring===0?'#74eaff':'#438dcb';
 c.save();
 for(const [i,col] of [[21,'#02091e'],[17,danger?'#e83259':'#277bcf'],[14,danger?'#461131':'#13193f'],[7,danger?'#a83256':'#27376a'],[4,'#0a1034']]){
   hex(c,o,62,drop+k*i);fill(c,col);stroke(c,'#040820',k*1.1);
 }
 const grad=c.createLinearGradient(x-25*k,y-56*ky,x+20*k,y+54*ky);
 grad.addColorStop(0,danger?'#712642':o.ring===0?'#296e97':'#203d70');
 grad.addColorStop(.65,danger?'#3b1638':o.ring===0?'#193258':'#102244');
 grad.addColorStop(1,danger?'#a93155':'#222b59');
 hex(c,o,61,drop);fill(c,grad);stroke(c,border,1.7*k);
 hex(c,o,55,drop);stroke(c,danger?'#ff447d99':'#7bb9ff35',1.1*k);
 c.save();c.clip();
 for(let i=-80;i<90;i+=12)beam(c,x+k*(i-24),y+ky*60,x+k*(i+24),y-ky*60,danger?'#ff457422':'#78bdeb09',danger?5*k:1.5*k);
 c.restore();
 if(danger){
   c.fillStyle='#ff9ea3';c.font='1000 '+Math.ceil(31*k)+'px Arial';c.textAlign='center';c.fillText('!',x,y+11*ky);
 }else{
   for(let i=0;i<6;i++){
     const a=Math.PI/6+Math.PI*i/3;
     ellipse(c,x+Math.cos(a)*49*k,y+Math.sin(a)*49*ky,2*k,2*ky);fill(c,'#060d2c');
   }
   const w=o.ring?5:11;
   beam(c,x-w*k,y,x+w*k,y,'#64dafa61',1.6*k);
   beam(c,x,y-w*ky,x,y+w*ky,'#64dafa61',1.6*k);
 }
 c.restore();
}
function paintTiles(g,drop){
 const key=[width,height,px,g.round,drop].join(':');
 if(key===cacheKey)return boardCache;
 const buffer=document.createElement('canvas');buffer.width=canvas.width;buffer.height=canvas.height;
 const c=buffer.getContext('2d');c.scale(px,px);
 c.lineJoin='round';
 const map=g.map;
 const show=map.tiles.filter(id=>!drop||!map.danger.includes(id));
 for(const i of show)tile(c,grid[i],map.danger.includes(i));
 const active=new Set(show);
 for(const i of show){
   const o=grid[i];
   for(let s=0;s<6;s++){
     const a=s*Math.PI/3;const other=grid.find(t=>Math.hypot(t.x-o.x-110*Math.cos(a),t.y-o.y-110*Math.sin(a))<1);
     if(other&&active.has(other.id))continue;
     const col=map.danger.includes(i)?'#ff547a':o.x<0?'#2de8ff':'#bb7aff';
     const path=(b)=>[X(o.x+61*Math.cos(b)),Y(o.y+61*Math.sin(b))];
     c.save();c.shadowColor=col;c.shadowBlur=k*12;
     const l=path(a-Math.PI/6),r=path(a+Math.PI/6);
     beam(c,...l,...r,col,k*4);beam(c,...l,...r,'#ffffffbc',k*1.15);c.restore();
   }
 }
 cacheKey=key;boardCache=buffer;return buffer;
}
function postArt(c,p){
 const x=X(p.x),y=Y(p.y);
 gradient(c,x,y,48*k,'#8262ffe0');
 for(const [z,col] of [[0,'#060522'],[-5,'#7556ff'],[-8,'#150d32'],[-14,'#8087b3'],[-18,'#211c59']]){
  ellipse(c,x,y+z*k,p.r*k,p.r*ky);fill(c,col);
 }
 ellipse(c,x,y-18*k,18*k,18*ky);stroke(c,'#e4c7ff',2*k);
 ellipse(c,x,y-18*k,11*k,11*ky);fill(c,'#b195ff');
 ellipse(c,x,y-19*k,6*k,6*ky);fill(c,'#fff');
}
function itemArt(c,item,t){
 const x=X(item.x),y=Y(item.y),col=tint[item.kind];
 c.save();
 const float=(16+Math.sin(t/240+item.id)*4)*k;
 gradient(c,x,y-float,47*k,col+'aa');
 ellipse(c,x,y+4*k,19*k,7*k);stroke(c,col+'8c',1.5*k);
 c.translate(x,y-float);c.scale(k,k);
 c.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6;c.lineTo(Math.cos(a)*24,Math.sin(a)*24);}c.closePath();
 fill(c,'#060b25');stroke(c,col,2.5);c.lineJoin='round';c.lineCap='round';c.shadowColor=col;c.shadowBlur=7*k;
 c.beginPath();
 if(item.kind==='shield'){
   c.moveTo(0,-12);c.lineTo(-10,-8);c.lineTo(-10,0);c.quadraticCurveTo(-9,7,0,13);c.quadraticCurveTo(9,7,10,0);c.lineTo(10,-8);c.closePath();stroke(c,col,2.8);
   beam(c,0,-9,0,10,col,2);
 }else if(item.kind==='pulse'){
   for(const r of [6,13]){c.beginPath();c.arc(0,0,r,-1,1);stroke(c,col,3);c.beginPath();c.arc(0,0,r,Math.PI-1,Math.PI+1);stroke(c,col,3);}
   ellipse(c,0,0,1.8,1.8);fill(c,'#fff');
 }else{
   ellipse(c,0,-8,4,4);stroke(c,col,2.7);
   c.beginPath();c.moveTo(-8,-4);c.lineTo(8,-4);c.lineTo(12,10);c.lineTo(-12,10);c.closePath();fill(c,col);
   beam(c,-5,3,5,3,'#492a0a',2);beam(c,0,-1,0,7,'#492a0a',2);
 }
 c.restore();
}
function racer(c,p,g,t,pos,ghost=0,elapsed=-1){
 const x=X(pos.x),y=Y(pos.y),color=colors[p.face],me=p.i===g.you;
 const flight=g.phase==='fly',hot=pos.flags&4,shield=pos.flags&2,guard=pos.flags&8;
 const bob=(Math.sin(t*.004+p.i*1.5)*1.9-8)*k;
 c.save();c.translate(x,y);c.scale(k,k);
 if(ghost>0){
   c.globalAlpha=1-ghost;c.translate(0,ghost*ghost*162);c.rotate(ghost*2);c.scale(1-ghost*.8,1-ghost*.8);
 }
 ellipse(c,0,5,37,19);fill(c,'#02041799');
 gradient(c,0,1,51,color+'86');
 if(me&&g.phase==='aim'){
   c.save();c.setLineDash([22,8]);c.lineDashOffset=-t*.03;
   ellipse(c,0,0,46+2*Math.sin(t*.006),37);stroke(c,color,2.3);c.restore();
 }
 c.translate(0,bob/k);
 if(flight&&!ghost)impactFX.kick(c,p.i,elapsed);
 if(hot){ellipse(c,0,1,41,30);stroke(c,tint.heavy,4);}
 for(const [h,b] of [[10,'#070825'],[6,color],[3,'#07091b'],[-2,'#53607c'],[-4,'#111529']]){
   ellipse(c,0,h,36,23);fill(c,b);
 }
 const gleam=c.createLinearGradient(-31,-21,29,22);
 gleam.addColorStop(0,'white');gleam.addColorStop(.27,color);gleam.addColorStop(.6,'#294166');gleam.addColorStop(.94,color);
 ellipse(c,0,-5,34,22);stroke(c,gleam,3.4);
 c.save();c.setLineDash([11,6]);c.lineDashOffset=t*.018;ellipse(c,0,-6,29,18);stroke(c,color,2.5);c.restore();
 if(helmets.complete&&helmets.naturalWidth){
   const w=helmets.naturalWidth/2,h=helmets.naturalHeight/2;
   c.drawImage(helmets,(p.face%2)*w,Math.floor(p.face/2)*h,w,h,-30,-49,60,60);
 }else{ellipse(c,0,-16,24,24);fill(c,color);}
 if(shield||guard){
   const col=shield?'#4bedff':'#f4faff';
   ellipse(c,0,-11,44,46);fill(c,col+'18');stroke(c,col,2);
   c.beginPath();c.arc(0,-11,40,3.45,4.56);stroke(c,col,4);
 }
 if(!ghost&&(!flight||me)){
   c.textBaseline='middle';c.textAlign='center';c.font='bold '+Math.max(16,Math.min(24,13/k))+'px "Microsoft YaHei",sans-serif';
   const label=me?'你':Array.from(p.name).slice(0,5).join('');
   const w=c.measureText(label).width+17;
   c.beginPath();c.roundRect(-w/2,-79,w,25,5);fill(c,me?color:'#091327ed');stroke(c,color,1.6);
   c.fillStyle=me?'#021927':'#ffffff';c.fillText(label,0,-66);
   if(me){c.beginPath();c.moveTo(-6,-52);c.lineTo(6,-52);c.lineTo(0,-45);c.closePath();fill(c,color);}
 }
 c.restore();
}
function aimArt(c,p,g,v){
 const mag=Math.hypot(v.x,v.y);if(mag<.025)return;
 const color=colors[p.face],x=X(p.x),y=Y(p.y);
 const fx=v.x*g.range,fy=v.y*g.range;
 let end=1,warning=false;
 for(let step=1;step<=60;step++){
   const f=step/60,where={x:p.x+fx*f,y:p.y+fy*f};
   if(!g.map.tiles.some(i=>inside(where,grid[i]))){end=f;warning=true;break;}
   if(g.players.some(other=>other.i!==p.i&&other.hp&&dist(other,where)<66)||g.map.posts.some(o=>dist(o,where)<55)){end=f;break;}
   if(step===60&&g.map.danger.some(id=>inside(where,grid[id])))warning=true;
 }
 const ex=X(p.x+fx*end),ey=Y(p.y+fy*end);
 const arrow=Math.atan2(ey-y,ex-x);
 c.save();c.lineCap='round';c.lineJoin='round';
 const col=warning?'#ff637b':color;
 const distPx=Math.hypot(ex-x,ey-y),sz=limit(k*12,8,24);
 if(!g.own){
   const d=limit(k*166,64,180);
   const ax=x-v.x*d,ay=y-v.y*d*ky/k;
   for(const side of [-1,1]){
     const sx=x-Math.sin(arrow)*30*k*side,sy=y+Math.cos(arrow)*24*k*side;
     beam(c,sx,sy,ax,ay,'#04071ce8',8*k);beam(c,sx,sy,ax,ay,color,3.8*k);
   }
   ellipse(c,ax,ay,8*k,8*k);fill(c,'#fff');stroke(c,color,3*k);
   if(pull){
     const ms=Math.max(0,pull.end-performance.now()),remaining=ms/pull.limit;
     const r=limit(16*k,11,22);
     ellipse(c,ax,ay,r,r);stroke(c,'#010821c9',5);
     c.beginPath();c.arc(ax,ay,r,-Math.PI/2,-Math.PI/2+tau*remaining);
     stroke(c,ms<1500?'#ff5379':ms<3000?'#ffce57':color,3);
   }
 }
 c.translate(x,y);c.rotate(arrow);
 c.shadowColor=col;c.shadowBlur=10*k;
 beam(c,0,0,distPx,0,col+'55',11*k);
 c.setLineDash([7*k,9*k]);beam(c,0,0,distPx,0,'#fff',3.5*k);c.setLineDash([]);
 c.beginPath();c.moveTo(distPx-sz,sz*.72);c.lineTo(distPx,0);c.lineTo(distPx-sz,-sz*.72);stroke(c,col,5*k);
 c.restore();
}
function position(rep,i,t){
 const f=limit(t/rep.dt,0,rep.frames.length-2),index=Math.floor(f),frac=f-index;
 const a=rep.frames[index],b=rep.frames[index+1],j=i*3;
 return {x:(a[j]+(b[j]-a[j])*frac)*.1,y:(a[j+1]+(b[j+1]-a[j+1])*frac)*.1,flags:a[j+2]};
}
function trail(c,p,rep,elapsed){
 const col=colors[p.face];c.save();c.lineCap='round';c.globalCompositeOperation='lighter';
 let prev;
 for(let i=11;i>=0;i--){
   const t=elapsed-i*18;if(t<0||t>rep.flight)continue;
   const loc=position(rep,p.i,t);
   if(!loc.flags)break;
   if(prev){
     const scale=(12-i)/12;
     if(dist(loc,prev)>.12){
       c.globalAlpha=scale*.38;beam(c,X(prev.x),Y(prev.y),X(loc.x),Y(loc.y),col,k*scale*36);
       c.globalAlpha=scale*.92;beam(c,X(prev.x),Y(prev.y),X(loc.x),Y(loc.y),col,k*scale*10);
       beam(c,X(prev.x),Y(prev.y),X(loc.x),Y(loc.y),'#f4ffff',k*scale*3.7);
     }
   }
   prev=loc;
 }
 c.restore();
}
function feedback(g,elapsed,events){
 const rep=g.replay;
 while(hitIndex<events.length&&events[hitIndex].t<=elapsed){
   const e=events[hitIndex++];
   if(elapsed-e.t>220||e.repeat)continue;
   if(e.k==='hit'){
     impactSound(e);
   }else if(e.k==='fall'){
     if(e.from===g.you)flash('击飞 '+g.players[e.i].name+'  +120',1020);
     else if(e.i===g.you)flash(e.why==='edge'?'飞出擂台  −1':'地块塌陷  −1',1050);
     sfx('fall');
   }else{
     if(e.i===g.you&&gear[e.k])flash(hint[e.k]+'  +20  ·  '+gear[e.k].brief,940);
     if(e.k==='save'&&e.i===g.you)flash('护盾救场');
     sfx(e.k,.7);
   }
 }
 if(elapsed>=rep.flight+170&&!celebrate){celebrate=1;sfx('collapse');}
}
function drawField(t){
 const g=getGame();if(!g||g.phase==='end'||!canvas.isConnected)return;
 loopId=requestAnimationFrame(drawField);
 if(document.hidden||!$('#notes').hidden||(g.phase==='aim'&&!preview&&t-lastDraw<32))return;
 lastDraw=t;resizeField();if(!width||!height)return;
 const c=ctx,rep=g.replay,elapsed=rep?now()-rep.start:-1,drop=rep&&elapsed>=rep.flight+150;
 if(rep&&elapsed>=0&&replayId){replayId=0;if(elapsed<300)sfx('shoot');}
 const fx=impactFX.timeline(g);
 if(rep)feedback(g,elapsed,fx);
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
 c.scale(px,px);c.lineJoin='round';
 if(rep)impactFX.camera(c,elapsed);
 if(drop){
   const f=limit((elapsed-rep.flight-150)/510,0,1);
   if(f<1){
    c.save();c.globalAlpha=1-f;
    for(const id of g.map.danger)tile(c,grid[id],true,f*f*180*k);
    c.restore();
   }
 }
 c.drawImage(paintTiles(g,drop),0,0,width,height);
 if(!drop){
   c.save();c.globalAlpha=.31+.24*Math.sin(t*.007);
   for(const id of g.map.danger){hex(c,grid[id],58);stroke(c,'#ff6085',5*k);}
   c.restore();
 }
 if(rep)impactFX.below(c,elapsed);
 if(!rep&&inspected){
  for(const item of g.map.items)markGear(c,item,item.kind,t,impactFX.still());
  for(const b of g.map.posts)markGear(c,b,'post',t,impactFX.still());
 }
 for(const b of g.map.posts)postArt(c,b);
 for(const item of g.map.items){
   if(!rep||!rep.events.some(e=>e.item===item.id&&e.t<=elapsed))itemArt(c,item,t);
 }
 const p=g.players[g.you];
 if(g.phase==='aim'&&p.hp&&(preview||g.own))aimArt(c,p,g,preview||g.own);
 if(rep&&elapsed<rep.flight+250)for(const pilot of g.players)trail(c,pilot,rep,elapsed);
 const draw=[];
 for(const pilot of g.players){
   if(!pilot.hp||pilot.quit)continue;
   const fall=rep?.events.find(e=>e.k==='fall'&&e.i===pilot.i&&e.t<=elapsed);
   const ghost=fall?(elapsed-fall.t)/510:0;
   if(ghost>=1)continue;
   const loc=rep?position(rep,pilot.i,elapsed):{x:pilot.x,y:pilot.y,flags:1+(pilot.shield?2:0)+(pilot.heavy?4:0)};
   if(fall){loc.x=fall.x+fall.vx*.14*ghost;loc.y=fall.y+fall.vy*.14*ghost;}
   draw.push({pilot,loc,ghost});
 }
 for(const q of draw.sort((a,b)=>a.loc.y-b.loc.y))racer(c,q.pilot,g,t,q.loc,q.ghost,elapsed);
 if(rep)impactFX.above(c,elapsed);
 updateHUD(g);
}