'use strict';
function createCourt(canvas){
 const W=1100,H=768,scale=1.5,ink='#101930',cream='#fff6ce',teal='#3effda',orange='#ff7449',gold='#ffdf53';
 const back=document.createElement('canvas');
 for(const el of [canvas,back]){el.width=W*scale;el.height=H*scale}
 let c=back.getContext('2d');
 c.scale(scale,scale);
 const X=p=>550+p.x,Y=p=>236+p.y*.82;
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function shape(color,line,width){
  if(color){c.fillStyle=color;c.fill()}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
 }
 function oval(x,y,w,h,color,line,width=3){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);shape(color,line,width);
 }
 function path(points,color,line,width=3){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(color)c.closePath();shape(color,line,width);
 }
 const line=(points,col,w)=>path(points,null,col,w);
 function text(s,x,y,size,col,edge=0){
  c.font='950 '+size+'px system-ui,"Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
  if(edge){c.strokeStyle=ink;c.lineWidth=edge;c.strokeText(s,x,y)}
  c.fillStyle=col;c.fillText(s,x,y);
 }
 function gradient(y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 }
 function arc(color,width){
  c.beginPath();c.ellipse(550,236,Hoops.ARC,Hoops.ARC*.82,0,-.22,Math.PI+.22);shape(null,color,width)
 }
 function backdrop(){
  rect(0,0,W,H,gradient(0,173,'#5d5997','#fa7c68','#ffd15b'));
  oval(801,92,84,84,'#fff29b');
  for(let i=0;i<4;i++)rect(705,51+11*i,178,2+i,'#ff9566');
  for(let i=0;i<36;i++){
   const x=i*33,y=60+Math.sin(i*48)*27;
   rect(x,y,41,120,'#794769');rect(x+7,y-7,9,9,'#794769');
  }
  for(let i=0;i<16;i++){
   const x=i*72,y=89+Math.sin(i*23)*26;
   rect(x,y,75,160,ink);rect(x+55,y-25,3,28,ink);
   for(let j=0;j<4;j++)for(let k=0;k<4;k++)rect(x+7+j*16,y+9+k*14,9,5,(i*j+k)%4?'#354568':'#ffd569');
  }
  c.save();c.beginPath();c.rect(0,32,W,115);c.clip();
  for(let i=-150;i<1250;i+=27){line([i,32,i+95,147],'#10193088',2);line([i,32,i-95,147],'#10193088',2)}
  c.restore();
  line([0,32,W,32],ink,5);
  for(let i=20;i<W;i+=133)rect(i,22,6,114,ink);
  for(const x of [110,990]){
   rect(x-4,0,8,154,ink);rect(x-62,8,124,25,ink);
   for(let i=-2;i<=2;i++){
    oval(x+23*i,20,8,8,cream);oval(x+23*i,20,16,16,'#fff6ce26')
   }
  }
  rect(0,129,W,639,ink);rect(0,136,W,8,'#34446b');
  for(let i=0;i<14;i++)path([i*83,149,i*83+56,149,i*83+44,160,i*83-12,160],i%2?teal:orange);
  rect(29,164,1042,588,gradient(164,588,'#336584','#387691','#254d71'));
  rect(53,169,994,563,'#19365199');
  for(let i=0;i<8;i++)path([55,361+i*40,356,730,312,730,55,421+i*40],'#14315235');
  c.beginPath();c.ellipse(550,236,365,299.3,0,-.22,Math.PI+.22);c.closePath();shape(gradient(169,359,'#ed9b62','#c96149'));
  rect(416,169,268,263,'#922f42');
  oval(550,432,134,109,'#f789514d',cream,4);
  rect(418,170,264,260,'#a43844');
  line([416,169,416,432,684,432,684,169],cream,5);
  for(const x of [416,684])for(let j=0;j<5;j++)rect(x+(x<500?-16:0),235+j*39,16,4,cream);
  c.beginPath();c.ellipse(550,236,91,75,0,0,Math.PI);shape(null,cream,4);
  for(let i=0;i<32;i++)rect(31,176+i*18,1038,1,'#11193221');
  let seed=731;
  const rand=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296);
  for(let i=0;i<5600;i++)rect(31+rand()*1035,169+rand()*569,1+rand()*3,1+rand()*2,rand()>.5?'#fff8e121':'#11255029');
  arc(cream,6);
  line([53,169,1047,169,1047,732,53,732,53,169],cream,5);
  for(const x of [139,961]){
   c.save();c.translate(x,389);c.rotate(x<500?-Math.PI/2:Math.PI/2);
   text('落 日 球 场',0,0,29,'#99e6e3ab');c.restore();
  }
  c.save();c.translate(550,641);c.transform(1,0,-.33,.72,0,0);
  oval(0,0,107,107,'#102b48','#59b7ba',6);
  path([-3,-90,-73,15,-14,15,-34,92,72,-24,13,-24,39,-90],gold,ink,5);
  for(const s of [-1,1])for(let i=0;i<3;i++)rect(124*s,-32+i*28,(115-i*26)*s,12,'#59b7ba');
  c.restore();
  // Backboard and steel support.
  rect(539,17,22,160,ink);rect(545,20,6,145,'#6b83a0');
  path([445,35,655,35,655,144,445,144],'#cbede9da',ink,10);
  line([451,139,451,41,649,41,649,139,451,139],cream,5);
  line([505,126,505,73,595,73,595,126],ink,6);
  path([454,44,486,44,458,110],'#ffffff9c');
 }
 function rim(){
  for(let i=-3;i<=3;i++){
   line([550+i*11,131,550+i*7+6,171],'#fffceb',2);
   line([550+i*11,131,550+i*7-6,171],'#fffceb',2);
  }
  oval(550,151,28,5,null,cream,2);oval(550,169,22,5,null,cream,2);
  oval(550,128,37,9,'#301c37',ink,10);oval(550,128,37,9,null,'#ff5229',6);
 }
 c.lineJoin=c.lineCap='round';backdrop();
 c=canvas.getContext('2d');c.scale(scale,scale);c.lineJoin=c.lineCap='round';
 function athlete(g,p){
  const x=X(p),y=Y(p),selected=p.id===g.control,home=p.id<2,col=home?teal:orange,shade=home?'#087e89':'#bd343e';
  const type=((home?g.team:g.opponent)*2+p.id%2)%5;
  const skin=['#f4ae73','#ae6147','#f7bf82','#824338','#df8959'][type];
  const hair=['#22213a','#301e37','#733047','#161228','#382a4b'][type];
  const pace=Math.min(1,Math.hypot(p.vx,p.vy)/155),wave=Math.sin(g.time*17+p.id)*pace;
  const air=Hoops.lift(p),face=p.vx>30?1:p.vx< -30?-1:p.x>0?-1:1;
  const charging=g.owner===p.id&&g.aim;
  const tall=p.height*1.6;
  if(p.burst)for(let j=0;j<3;j++)line([x,y-29-j*12,x-p.vx*.21,y-29-j*12-p.vy*.12],col,4);
  if(selected){
   oval(x,y,40,17,'#28ffbf44',ink,8);oval(x,y,40,17,null,teal,4);
  }else oval(x,y,31,13,null,col,3);
  c.save();c.translate(x,y-air*44-Math.abs(wave)*4);
  if(selected){
   const top=-134-tall+Math.sin(g.time*8)*4;
   path([-14,top,14,top,0,top+14],teal,ink,4);
  }
  if(p.daze)text('✦',26,-109,26,gold,3);
  c.scale(face,1);
  c.rotate(.07*pace);
  function limb(points,color,width){
   line(points,ink,width+6);line(points,color,width);
  }
  for(const s of [-1,1]){
   const k=wave*s*12,foot=s*14+k,fy=-7-Math.max(0,k)-air*8;
   limb([s*9,-34,s*14+k,-22,foot,fy],skin,10);
   limb([foot-4,fy,foot+9,fy+1],cream,8);line([foot+1,fy-2,foot+4,fy+1],shade,3);
  }
  path([-20,-43,18,-43,23,-24,3,-24,0,-31,-4,-24,-24,-24],shade,ink,4);
  c.translate(0,-tall);
  for(const s of [-1,1]){
   const raised=charging||air>.02;
   const ex=s*(raised?21:31),ey=raised?-86-air*16:p.reach?-66:-48+wave*s*9;
   limb([s*15,-64,s*28,raised?-70:-52,ex+(p.reach?14:0),ey],skin,10);
  }
  path([-19,-71,-9,-73,0,-65,10,-73,19,-70,19,-39,-19,-39],col,ink,4);
  path([-17,-65,-10,-54,-13,-43,-17,-42],shade);
  line([-16,-43,15,-43],cream,3);
  c.save();c.scale(face,1);text(String(7+p.id%2*16),0,-54,16,ink);c.restore();
  oval(0,-87,23,21,skin,ink,4);oval(-20,-83,6,6,skin,ink,3);
  if(type===1||type===4)oval(-14,-111,14,12,hair,ink,3);
  if(type===3)for(let j=0;j<5;j++)oval(-21+j*10,-103+Math.abs(2-j)*3,10,11,hair,ink,3);
  path([-23,-85,-27,-102,-17,-100,-19,-111,-6,-108,4,-115,22,-108,26,-95,16,-95,12,-100,0,-94,-13,-93,-15,-85],hair,ink,3);
  if(type===0||type===2)line([-22,-94,21,-97],col,6);
  for(const j of [-3,14]){
   oval(j,-85,2.8,4,ink);line([j-4,-92,j+4,-90],ink,2)
  }
  line([4,-76,10,-77],ink,2);
  c.restore();
  if(selected||g.owner===p.id)text(p.name,x,y+27,19,home?teal:'#ffb085',5);
  if(charging){
   const mx=x>980?x-56:x+47,my=y-118,h=99;
   rect(mx-3,my-3,20,h+6,ink);rect(mx,my,14,h,'#59607e');
   rect(mx,my+h*(1-(Hoops.ideal(p)+.07)/1.18),14,h*.14/1.18,teal);
   rect(mx-4,my+h*(1-g.charge/1.18)-2,22,5,'white');
  }
 }
 function basketball(pos,t){
  c.save();c.translate(X(pos),Y(pos)-pos.z);c.rotate(t*7);
  oval(0,0,17,17,'#ff802c',ink,3);
  line([-16,0,16,0],ink,2);line([0,-16,0,16],ink,2);
  for(const s of [-1,1]){
   c.beginPath();c.moveTo(s*12,-12);c.quadraticCurveTo(0,0,s*12,12);shape(null,ink,2)
  }
  oval(-7,-8,3,2,cream);c.restore();
 }
 return g=>{
  c.drawImage(back,0,0,W,H);
  if(g.clear){
   arc('rgba(255,219,72,'+(.38+.22*Math.sin(g.time*9))+')',24);arc(gold,7);
   text('↓　出 线　↓',550,561,25,gold,5)
  }
  const b=g.ball,pos=Hoops.position(g);
  if(b?.type==='loose'){
   oval(X({x:b.tx}),Y({y:b.ty}),38,17,null,gold,4);
  }
  if(g.order==='screen'){
   const p=g.players[g.owner],q=g.players[g.owner^1];
   line([X(p),Y(p),X(q),Y(q)],'#ffffac88',3);
  }
  for(const p of g.players)oval(X(p)-7,Y(p),36,14,'#18122e68');
  oval(X(pos),Y(pos),16,7,'#18122e55');
  rim();
  const sorted=g.players.slice().sort((a,b)=>a.y-b.y);
  for(const p of sorted)athlete(g,p);
  if(b?.type==='shot'){
   for(let i=1;i<5;i++)oval(X(pos)+b.x*i*.024,Y(pos)-pos.z+(b.y*.82*i*.024),16-i*2,16-i*2,'#ffde654d');
  }
  basketball(pos,g.time);
  if(g.notice>0){
   c.save();c.globalAlpha=Math.min(1,g.notice*5);
   const big=g.freeze>0||g.sound==='block';
   const w=g.announce.length*(big?31:22)+48;
   c.translate(big?550:844,big?365:75);c.rotate(-.04);
   path([-w/2,-29,w/2,-29,w/2-10,29,-w/2-10,29],ink,g.sound==='turn'?orange:gold,3);
   text(g.announce,-4,1,big?32:22,cream);c.restore();
  }
 };
}
