'use strict';
const DungeonPaint=(()=>{
 const E=TinyVault,D=VaultData,TAU=2*Math.PI,PI=Math.PI;
 const images={},preload=[];
 for(const file of ['rooms1.jpg','rooms2.jpg','ruins.jpg','cast.webp','monsters.webp','weapons.webp','wilds.webp','haunts.webp','lords.webp','relics.webp','music.webp','rooms3.jpg','rooms4.jpg','dahuang.webp']){
   const img=new Image();images[file.split('.')[0]]=img;
   const loaded=new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false)});
   img.src=(file==='dahuang.webp'?'/art/':'art/')+file;preload.push(loaded);
 }
 const ready=Promise.all(preload);
 const floors={ruins:['ruins',0,0],forge:['rooms1',0,0],ice:['rooms1',1,0],dune:['rooms1',0,1],gear:['rooms1',1,1],
   bridge:['rooms2',0,0],grove:['rooms2',1,0],storm:['rooms2',0,1],king:['rooms2',1,1],
   reef:['rooms3',0,0],wax:['rooms3',1,0],bamboo:['rooms3',0,1],archive:['rooms3',1,1],
   astral:['rooms4',0,0],feast:['rooms4',1,0],marsh:['rooms4',0,1],chapel:['rooms4',1,1]};
 function roomCSS(id){
   const [img,x,y]=floors[D.areas[id][4]];
   return 'background:url(art/'+img+'.jpg) '+(100*x)+'% '+(100*y)+'% / '+(img==='ruins'?'100% 100%':'200% 200%');
 }
 const canvas=document.getElementById('board'),ctx=canvas.getContext('2d',{alpha:false});
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 let now=0,shake=0,red=0,particles=[],floats=[],bg=null,room='';
 function reset(){shake=red=0;particles=[];floats=[]}
 function glow(x,y,r,color,amount=.4){
   const gr=ctx.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,color);gr.addColorStop(1,color+'00');
   ctx.save();ctx.globalAlpha*=amount;ctx.fillStyle=gr;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
 }
 function disc(x,y,r,fill,border,w=2,a=0,b=TAU){
   ctx.beginPath();ctx.arc(x,y,r,a,b);if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(border){ctx.lineWidth=w;ctx.strokeStyle=border;ctx.stroke()}
 }
 function line(x,y,x2,y2,c,w=2){
   ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
 }
 function star(x,y,r,c,n=4,rot=0){
   ctx.beginPath();ctx.fillStyle=c;
   for(let i=0;i<2*n;i++){const a=rot+PI*i/n,s=i%2?r*.34:r;ctx.lineTo(x+s*Math.cos(a),y+s*Math.sin(a))}
   ctx.closePath();ctx.fill();
 }
 function icon(id,x,y,w,flip=false,rot=0,weapon=false){
   const [file,k,columns]=D.atlas(id,weapon),img=images[file];
   if(!img.naturalWidth)return;
   const s=img.naturalWidth/columns;
   ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.rotate(rot);
   ctx.drawImage(img,Math.floor(k%columns*s)+1,Math.floor(k/columns)*s+1,s-2,s-2,-w/2,-w/2,w,w);
   ctx.restore();
 }
 function shadow(x,y,r){
   ctx.fillStyle='#000a16a1';ctx.beginPath();ctx.ellipse(x,y,r,r*.38,0,0,TAU);ctx.fill();
 }
 function label(s,x,y,size,color){
   ctx.textAlign='center';ctx.font='900 '+size+'px "Microsoft YaHei", sans-serif';
   ctx.strokeStyle='#170f23';ctx.lineWidth=4;ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);
 }
 function fillBar(x,y,w,h,pct,c){
   ctx.fillStyle='#110f20e8';ctx.beginPath();ctx.roundRect(x-2,y-2,w+4,h+4,5);ctx.fill();
   ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,Math.max(.1,w*pct),h,3);ctx.fill();
 }
 function floor(g){
   if(room!==g.area||!bg){
     const [key,x,y]=floors[D.areas[g.area][4]],img=images[key],div=key==='ruins'?1:2;
     if(!img.naturalWidth){ctx.fillStyle='#173240';ctx.fillRect(0,0,1000,600);return}
     room=g.area;bg=document.createElement('canvas');bg.width=1500;bg.height=900;
     const b=bg.getContext('2d');b.imageSmoothingQuality='high';
     const w=img.naturalWidth/div,h=img.naturalHeight/div;
     if(D.areas[room][5])b.filter='hue-rotate('+D.areas[room][5]+'deg) saturate(1.2)';
     b.drawImage(img,x*w+2,y*h+4,w-4,h-8,0,0,1500,900);b.filter='none';
     b.fillStyle=room==='garden'?'#04162026':room==='turtle'?'#68060030':room==='owl'?'#00559b22':'#05101d38';
     b.fillRect(0,0,1500,900);
     if(room==='bridge'){
       b.fillStyle='#0309189a';b.fillRect(0,0,1500,240);b.fillRect(0,660,1500,240);
       b.fillStyle='#f6ae5c98';b.fillRect(0,239,1500,3);b.fillRect(0,658,1500,3);
     }
   }
   ctx.drawImage(bg,-5,-3,1010,606);
   const c=D.areas[g.area][3];
   if(!still.matches)for(let i=0;i<48;i++){
     const x=(i*83.7+42+11*Math.sin(i+now))%1000,y=(i*112.8+600-(now*(9+i%9))%600)%600;
     ctx.globalAlpha=.21+.16*Math.sin(i+now*2);star(x,y,2.3+i%4*.6,c);
   }
   ctx.globalAlpha=1;
 }
 function objective(g){
   const t=g.trial;
   if(!t||t.done)return;
   const c=D.trials[t.id].color;
   for(const o of t.points){
     const {x,y}=o,bob=Math.sin(now*4+x*.2)*3;
     if(t.id==='guard'){
       const inside=E.dist(g.p,o)<=100;
       disc(x,y,100,inside?'#35dbb935':'#2cded619',c,2.6);
       disc(x,y,87,null,c+'8a',1.5);
       disc(x,y,96,null,'#fff8aa',8,-PI/2,TAU*t.progress/180-PI/2);
       for(let i=0;i<12;i++){
         const a=TAU*i/12+now*.38;
         star(x+87*Math.cos(a),y+87*Math.sin(a),i%3?5:11,c,4,a);
       }
       ctx.save();ctx.globalAlpha=.54;star(x,y,42,c,4,now*.25);ctx.restore();
       label((t.progress/60).toFixed(1)+' / 3',x,y+72,18,'#d7ffef');
     }else if(t.id==='lantern'){
       shadow(x,y+10,24);
       if(o.lit){
         disc(x,y,19,'#204333aa','#8effaf',2);
         line(x-8,y,x-3,y+6,'#85ffa7',4);line(x-3,y+6,x+8,y-7,'#85ffa7',4);
         continue;
       }
       disc(x,y,36,'#6b531f52',c,2);
       glow(x,y-4,54,c,.6);
       disc(x,y,40,null,c,3,now*2,now*2+2.5);
       star(x,y-6+bob,22,'#af590c');star(x,y-6+bob,19,c);star(x,y-6+bob,11,'#fffbe8');
     }else{
       shadow(x,y+12,30);glow(x,y-8,55,c,.51);
       disc(x,y,43,'#86622145',c,2.2);
       icon(7,x,y-7+bob,68,false,.06*Math.sin(now*9));
       for(let i=0;i<3;i++){
         const a=now*2+i*TAU/3;
         star(x+43*Math.cos(a),y+43*Math.sin(a),8,'#fffaad',4,a);
       }
     }
   }
 }
 function mob(m,p){
   const c=D.foes[m.kind][6],x=m.x,y=m.y,r=m.r;
   if(m.birth>0){
     disc(x,y,r+7,'#200e364a','#de8aff',2);
     disc(x,y,r+10,null,'#ffe3ff',3,-PI/2,TAU*(1-m.birth/(m.boss?.95:.53))-PI/2);star(x,y,12,c);
     if(m.birth>.28)return;
   }
   if(m.jump&&m.kind==='worm'){
     disc(x,y,18,'#654239ab','#ffa245',1);for(let i=0;i<6;i++)star(x+14*Math.cos(i+now*8),y+9*Math.sin(i+now*8),4,c);
     return;
   }
   const air=['ghost','eye','bat','owl','imp','bee','skull','sage','sprite','lantern','jelly','dragon','phoenix','oracle'].includes(m.kind),bob=air?Math.sin(now*6+m.spin)*4-6:Math.abs(Math.sin(now*6+m.spin))*-3;
   const size=m.boss?137:r*3.05,cy=y-r*.34+bob-(m.jump?Math.sin(PI*m.jump.left/m.jump.wait)*48:0);
   shadow(x,y+r*.7,r*1.15);
   if(m.elite||m.boss){glow(x,y,r*2,m.elite?'#ffb344':c,.53);disc(x,y,r+5,null,m.elite?'#ffbd62':c,2)}
   if(m.burn>0){glow(x,y,r*1.7,'#ff681d',.78);star(x-r*.5,y-r,11,'#ff9f36',5)}
   ctx.save();
   if(m.hit>0)ctx.globalAlpha=.62;
   if(m.birth>0)ctx.globalAlpha=1-m.birth/.28;
   icon(D.foes[m.kind][1],x,cy,size,x>p.x,m.rush>0?.18:0);ctx.restore();
   if(m.ward>0){disc(x,cy,r*1.5,'#8c78ed45','#edb1ff',2.4);disc(x,cy,r*1.6,null,'#9b83ff',2,now*3,now*3+3.9)}
   if(m.haste>0)for(let i=0;i<3;i++)line(x+r,y+i*5,x+r+11,y+i*5,'#ffe276',2);
   if(m.slow>0)disc(x,y+r*.73,r,'#fec6384d','#f8c02a',1.4);
   if(m.ice>0){disc(x,y-6,r+7,'#72e7ff47','#a7f6ff',2);star(x+r,y-12,7,'#efffff')}
   if(m.hit>0)star(x+r*.48,cy-r*.44,16*m.hit/.095,'#fff7b9');
   if(!m.boss&&(m.elite||m.hp<m.max)){
     const w=m.elite?62:34;
     fillBar(x-w/2,cy-size*.52-4,w,m.elite?6:4,m.hp/m.max,m.elite?'#ffc25a':'#ff7670');
     if(m.elite)label('精英',x,cy-size*.52-10,13,'#ffdb7b');
   }
 }
 function hero(g){
   const p=g.p,x=p.x,y=p.y,w=D.weapons[g.weapon],bob=p.moving?Math.abs(Math.sin(now*13))*-5:Math.sin(now*4)*1.6;
   const cy=y-12+bob;
   shadow(x,y+15,24);glow(x,y,43,'#ffeb8c',.24);
   if(p.shield||p.ifr>0){
     const c=p.shield?'#8af1ff':'#ffe9aa';disc(x,y-8,38,c+'12',c,2);
     disc(x,y-8,40,null,'#ffffff90',3,now*2,now*2+1.26);
   }
   ctx.save();ctx.globalAlpha=p.ifr>0&&Math.floor(now*15)%2?.75:1;
   icon(0,x-p.face*5,cy,71,p.face<0);ctx.restore();
   const turn=p.attack>0?.75*Math.sin(PI*p.attack/.2):0;
   icon(w.icon,x+p.face*25,cy+14,35,p.face<0,turn-.12,true);
   if(p.hp<p.max)fillBar(x-19,y+24,38,4,p.hp/p.max,'#66f5a5');
   if(g.ult){
     const a=E.art(g);
     glow(x,y,67,a.color,.43);disc(x,y,47,null,a.color,3,-PI/2,g.ult.left/a.duration*TAU-PI/2);
     for(let i=0;i<6;i++)star(x+47*Math.cos(now*4+i*TAU/6),y+47*Math.sin(now*4+i*TAU/6),6,'#ffffca');
   }
   for(const q of E.wisps(g)){glow(q.x,q.y,28,'#ff7d42',.6);star(q.x,q.y,13,'#ff941f',5,now*7);star(q.x,q.y,7,'#fff5a8')}
   if(g.weapon==='drake')icon(18,x+65*Math.cos(now*1.7),y+65*Math.sin(now*1.7),42,false,.21*Math.sin(now*4),true);
   if(g.weapon==='walker')for(const s of [-1,1])icon(22,x+s*43,y+16+Math.sin(now*9)*3,31,s<0,0,true);
   for(const q of E.escorts(g)){glow(q.x,q.y,41,'#ffcd52',.67);icon(8,q.x,q.y,48,false,.14*Math.sin(now*7))}
   for(const q of E.blades(g)){glow(q.x,q.y,26,'#ffd766',.35);star(q.x,q.y,16,'#ed8e20',5,now*6);star(q.x,q.y,12,'#fff5a6',5,now*6)}
   for(const q of E.pets(g)){glow(q.x,q.y,23,'#f8d684',.45);icon(8,q.x,q.y,35,false,.12*Math.sin(now*6))}
   ctx.save();ctx.translate(x,cy-46);ctx.fillStyle='#ffde7c';ctx.beginPath();ctx.moveTo(-7,-5);ctx.lineTo(7,-5);ctx.lineTo(0,2);ctx.fill();ctx.restore();
 }
 function hazard(f){
   const {x,y,r,kind:k}=f,warning=f.delay>0;
   const col=warning&&!f.friendly?'#ff7862':f.color,t=warning?1-f.delay/f.wait:1;
   ctx.save();ctx.translate(x,y);
   if(k==='turret'){
     glow(0,0,43,col,.52);disc(0,0,28,null,col,2,now*2,now*2+4.9);
     icon(f.weaponArt,0,-9,56,false,0,true);
   }else if(f.inner){
     const inner=Math.max(0,f.inner),mid=(inner+r)/2;
     disc(0,0,mid,null,col+(warning?'51':'af'),r-inner);
     disc(0,0,inner,null,col,2);disc(0,0,r,null,col,2);
     if(warning)disc(0,0,mid,null,'#ffe096',3,-PI/2,TAU*t-PI/2);
   }else if(f.angle!==undefined){
     ctx.rotate(f.angle);
     const end=f.charge?f.charge:1230,start=f.charge?0:-1230;
     ctx.fillStyle=col+(warning?'36':'63');ctx.fillRect(start,-r,end-start,2*r);
     line(start,-r,end,-r,col,2);line(start,r,end,r,col,2);
     if(warning){
       ctx.setLineDash([8,8]);line(start,0,end,0,'#ffe8b9',2+2*t);
       if(f.charge)for(let i=44;i<end;i+=62){line(i,-8,i+11,0,'#fc9d78',4);line(i,8,i+11,0,'#fc9d78',4)}
     }else{line(start,0,end,0,col,2*r*.57);line(start,0,end,0,'#ffeeb7',5)}
   }else{
     disc(0,0,r,col+(warning?'29':'42'),col,2);
     if(warning){
       disc(0,0,r*t,col+'39');disc(0,0,r-4,null,'#fff3c9',3,-PI/2,TAU*t-PI/2);
       if(!f.friendly)label('!',0,8,23,'#fff4c4');
       if(k==='mine')icon(f.weaponArt,0,-23,48,false,t*PI,true);
       if(k==='meteor'||k==='comet'){
         const v=182*(1-t);line(-v,-v*1.6,-v-28,-v*1.6-56,f.ice?'#85efff':'#ffbf6d',9);disc(-v,-v*1.6,13,f.ice?'#80d5ff':'#ff9c40',f.ice?'#e2ffff':'#ffe797',3);
       }
     }else{
       if(k==='vortex'){
         glow(0,0,r,'#7124e0',.58);disc(0,0,r*.29,'#200f43',col,2);
         for(let i=0;i<5;i++)disc(0,0,r*(.34+i*.125),null,col+'c2',3.2,i*2-now*4,i*2-now*4+2.6);
       }else if(k==='coil'){
         for(let i=0;i<7;i++){const a=TAU*i/7+now*.67;line(0,0,r*Math.cos(a),r*Math.sin(a),col+'8f',1.8)}
       }else if(k==='sand'||k==='pool'){
         disc(0,0,r*.38,'#693125b0','#ffd27d',2);
         for(let i=1;i<=4;i++)disc(0,0,r*i/4,null,'#ffcc71',3,now*4+i,now*4+i+2.1);
       }else if(k==='vine'||k==='thorn'){
         for(let i=0;i<11;i++){
           const a=i*TAU/11;ctx.save();ctx.rotate(a);
           ctx.beginPath();ctx.moveTo(-9,r-7);ctx.quadraticCurveTo(6,r-19,0,r*.48);ctx.lineTo(9,r-7);
           ctx.fillStyle=col;ctx.fill();ctx.restore();
         }
       }else{
         glow(0,0,r,col,.65);
         for(let i=0;i<7;i++){const a=i*TAU/7+now;star(.75*r*Math.cos(a),.75*r*Math.sin(a),9,col)}
       }
     }
   }
   ctx.restore();
 }
 function spell(s){
   const {x,y,r,color:c,kind:k}=s;ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(s.vy,s.vx));
   if(s.delay>0){ctx.restore();return}
   if(k==='roller'||k==='rotor')icon(s.weaponArt,0,0,k==='roller'?45:36,false,now*12,true);
   else if(s.skin!==undefined)icon(s.skin,0,0,28,false,0,false);
   else if(k==='note'){
     ctx.rotate(-Math.atan2(s.vy,s.vx));glow(0,0,24,c,.59);disc(-3,4,6,c,'#fff7ba',1.4);line(2,4,2,-12,c,3);line(2,-12,10,-8,c,3);
   }else if(k==='feather'||k==='petal'){
     ctx.beginPath();ctx.ellipse(0,0,14,6,0,0,TAU);ctx.fillStyle=c;ctx.fill();line(-14,0,8,0,'#fff1c1',1.7);
   }else if(k==='comet'){
     glow(0,0,27,c,.55);line(-54,0,-7,0,c+'75',11);line(-37,0,0,0,'#fffbd9',4);
     star(0,0,15,c,5,now*12);star(0,0,9,'#fff',5,now*12);
   }else if(k==='moon')icon(5,0,0,49,false,now*13,true);
   else if(k==='arrow'||k==='bolt'){
     line(-41,0,-21,0,c+'66',3);line(-21,0,5,0,c,4);line(0,0,-9,5,'#fffbd9',3);line(0,0,-9,-5,'#fffbd9',3);
   }else if(k==='crescent'){
     disc(-35,0,36,null,c,8,-.97,.97);disc(-35,0,38,null,'#fff8d1',2,-.98,.98);
   }else if(s.hostile){
     glow(0,0,23,'#ff4931',.72);disc(0,0,r+2,'#b22553','#240820',1.8);disc(0,0,r-1,c,'#ffdfbf',1.5);disc(0,0,r*.48,'#fff6c8');
   }else{
     line(-24,0,0,0,c+'75',r);disc(0,0,r,c,'#fffde0',1.4);star(0,0,r*.86,'#fff');
   }
   ctx.restore();
 }
 function fx(f){
   const {x,y,r,color:c,kind:k}=f,t=1-f.time/f.life;
   ctx.save();ctx.translate(x,y);ctx.globalAlpha=Math.min(1,(1-t)*1.52);
   if(k==='ray'){
     line(0,0,f.x2-x,f.y2-y,c+'42',r*1.76*(1-t));line(0,0,f.x2-x,f.y2-y,c,6);line(0,0,f.x2-x,f.y2-y,'#fff7cb',2.2);
   }else if(k==='fly'){
     ctx.rotate(f.angle);icon(f.weaponArt,(t-.5)*402,0,r,false,0,true);
   }else if(k==='slash'){
     ctx.rotate(f.angle);if(f.reverse)ctx.scale(1,-1);
     const end=-1.72+3.44*Math.min(t*1.6,1),start=Math.max(-1.72,end-2.8);
     ctx.beginPath();ctx.arc(0,0,r,start,end);ctx.arc(0,0,r*.72,end,start,true);ctx.fillStyle=c+'82';ctx.fill();
     disc(0,0,r,null,'#fff1b2',6,start,end);disc(0,0,r-11,null,c,4,start,end);
     star(r*Math.cos(end),r*Math.sin(end),14,'#fffdda');
   }else if(k==='lance'){
     ctx.rotate(f.angle);const q=r*Math.min(t*3.5,1);line(0,0,q,0,c+'81',18);line(0,0,q,0,'#e8fff4',4);
     line(q,0,q-34,-15,c,6);line(q,0,q-34,15,c,6);star(q,0,12,'#ffffe2');
   }else if(k==='pulse'){
     const a=r*(1-(1-t)**3);disc(0,0,a,c+'2d',c,f.heavy?8:3.5);disc(0,0,a*.84,null,'#fffbda',1.6);
     for(let i=0;i<13;i++){const b=TAU*i/13;star(a*Math.cos(b),a*Math.sin(b),f.heavy?11:5,c)}
   }else if(k==='zap'){
     ctx.beginPath();ctx.moveTo(0,0);
     for(let i=1;i<9;i++)ctx.lineTo((f.x2-x)*i/9+9*Math.cos(14*i+now*20),(f.y2-y)*i/9+14*Math.sin(12*i+now*23));
     ctx.lineTo(f.x2-x,f.y2-y);ctx.strokeStyle=c;ctx.lineWidth=7;ctx.stroke();ctx.lineWidth=2.4;ctx.strokeStyle='#fff';ctx.stroke();
   }else if(k==='trail'){const gFacing=f.face||1;ctx.globalAlpha*=.27;icon(0,0,-12,71,gFacing<0)}
   ctx.restore();
 }
 function onEvent(e){
   if(e.type==='hurt'){red=.31;shake=.17}
   if(e.type==='number'||e.type==='hurt'){
     floats.push({x:e.x+Math.random()*24-12,y:e.y-9,t:now,big:e.crit||e.type==='hurt',color:e.color||'#ff7971',value:e.type==='hurt'?'-'+e.value:e.value});
   }
   if(e.type==='pop'||e.type==='hurt'){
     for(let i=0;i<(e.big?26:10);i++){
       const a=i*2.4,speed=65+Math.random()*122;
       particles.push({x:e.x,y:e.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-50,r:2+Math.random()*5,t:now,c:e.color||'#ffba7b'});
     }
     if(e.big)shake=.21;
   }
 }
 function draw(g,dt){
   now=g.time;red=Math.max(0,red-dt);shake=Math.max(0,shake-dt);
   ctx.save();ctx.scale(canvas.width/1000,canvas.height/600);ctx.lineJoin='round';ctx.lineCap='round';
   if(shake&&!still.matches)ctx.translate(Math.sin(now*110)*shake*15,Math.cos(now*160)*shake*12);
   floor(g);objective(g);
   for(const f of g.fields)hazard(f);
   for(const m of g.mobs)if(m.wind>0)hazard({x:m.x,y:m.y,r:m.r,angle:m.charge,charge:m.velocity*(m.boss?.61:.42),delay:m.wind,wait:.87});
   for(const o of g.drops){
     const y=o.y-5+Math.sin(now*6+o.x)*3;
     glow(o.x,y,17,o.kind==='xp'?'#59ffd7':'#ff8177',.78);
     if(o.kind==='heal')icon(17,o.x,y,32);
     else{star(o.x,y,9,'#45edc6',4);star(o.x,y-1,5,'#eaffdf')}
   }
   for(const m of g.mobs)if(m.hp>0)mob(m,g.p);
   hero(g);for(const e of g.effects)fx(e);
   for(const s of g.shots)spell(s);
   particles=particles.filter(v=>now-v.t<.43);
   floats=floats.filter(v=>now-v.t<.7);
   for(const v of particles){
     const t=now-v.t;ctx.globalAlpha=1-t/.43;star(v.x+t*v.vx,v.y+t*v.vy+190*t*t,v.r,v.c,4,t*5);
   }
   for(const v of floats){
     const t=now-v.t;ctx.globalAlpha=Math.min(1,(.7-t)*3);
     label(v.value,v.x,Math.max(18,v.y-61*t),v.big?26:18,v.color);
   }
   if(red&&!still.matches){ctx.globalAlpha=red*.75;ctx.fillStyle='#ff3850';ctx.fillRect(0,0,1000,600)}
   ctx.restore();
 }
 return {ready,draw,onEvent,reset,roomCSS};
})();
