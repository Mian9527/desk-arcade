'use strict';
(function(){
const E=window.Curling,canvas=document.querySelector('#sheet'),ctx=canvas.getContext('2d');
const texture=document.createElement('canvas');
let c,w,h,scale,vertical,pixel,cache='';
const venues=[
 ['#067984','#88ffed'],['#276a59','#baffbc'],['#245dae','#82e6ff'],
 ['#64418c','#ffd6fc'],['#a73c41','#ffcc9b'],['#95612b','#ffe9a9']
];
const colors=['#e9193a','#0074ce'],light=['#ff7867','#38d4ff'];
const X=x=>850+x*100,Y=y=>285+y*100;
function circle(x,y,r,color,line,width=1){
 c.beginPath();c.arc(x,y,r,0,2*Math.PI);
 if(color){c.fillStyle=color;c.fill()}
 if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
}
function rect(x,y,a,b,fill){c.fillStyle=fill;c.fillRect(x,y,a,b)}
function path(points,color,width){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function text(str,x,y,size,fill){
 c.textAlign='center';c.textBaseline='middle';c.font='900 '+size+'px system-ui,sans-serif';c.fillStyle=fill;c.fillText(str,x,y)
}
function gradient(x,y,x2,y2,...stops){
 const g=c.createLinearGradient(x,y,x2,y2);
 stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g;
}
function setup(){
 c.translate(w/2,h/2);if(vertical)c.rotate(-Math.PI/2);
 c.scale(scale,scale);c.translate(-550,-285)
}
function resize(g){
 const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
 pixel=Math.min(window.devicePixelRatio||1.0,2,3200/Math.max(box.width,box.height));
 const key=[box.width,box.height,pixel,g?.mode,g?.stage,g?.ice,g?.opponent].join('/');
 if(key===cache)return;
 cache=key;
 w=canvas.width=texture.width=Math.round(pixel*box.width);
 h=canvas.height=texture.height=Math.round(pixel*box.height);
 vertical=h>w*1.03;
 scale=vertical?Math.min(w/570,h/1100):Math.min(w/1100,h/570);
 c=texture.getContext('2d');setup();background(g)
}
function background(g){
 const league=g?.mode==='league';
 const [paint,lamp]=venues[league?g.stage:0];
 const site=league?'◆　'+E.venues[g.stage]+'　◆':'◆　冬 季 杯　◆';
 const shades=[
  ['#98c7da','#deeff8','#f3fbff','#e5f5fd','#a9d0de'],
  ['#7fb1d4','#c6e7ff','#eef9ff','#d0e9fb','#82b6dd'],
  ['#a0cfc4','#e3f2ec','#f9fcf0','#e0f2ec','#9cc7cb']
 ];
 let seed=57;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 rect(-3500,-3500,8100,7570,'#07192e');
 for(let j=0;j<2;j++){
  c.save();if(j){c.translate(1100,570);c.rotate(Math.PI)}
  for(let i=-22;i<=22;i++){
   path([[550+74*i,40],[550+95*i,-600]],'#12344a',2);
   path([[8,285],[8,-630]],'#305e78',3);
  }
  for(let y=22;y>Math.max(-370,285-(vertical?w:h)/scale/2-26);y-=24){
   rect(5,y-10,1090,17,'#0c2c44');
   for(let x=11;x<1096;x+=14){
    const tone=['#1f4d6d','#184666','#9fbac9','#2089ae','#dd5867','#293959'][Math.floor(rand()*6)];
    const lift=rand()*4;
    circle(x,y,6.7,tone);circle(x,y+lift,4.6,'#081930');
    if(rand()<.18)rect(x-8,y-2,16,3,tone)
   }
  }
  rect(-4,25,1108,23,gradient(0,25,0,48,'#5b9ab2','#153857','#061831','#6fc4e4'));
  for(let x=0;x<1100;x+=110){
   rect(x+4,28,104,15,x%330?'#1b425f':paint);
   text(x%330?(league?E.teams[j?g.opponent:0]+'　冰壶俱乐部':'冰  壶  大  师'):site,x+56,35,10,lamp)
  }
  for(let x=70;x<1100;x+=232){
   c.shadowBlur=12*scale;c.shadowColor=lamp;rect(x,24,54,3,lamp);c.shadowBlur=0;
  }
  c.restore()
 }
 c.save();c.beginPath();c.rect(7,47.5,1086,475);c.clip();
 rect(7,47,1086,476,gradient(0,42,0,530,...shades[g?.ice||0]));
 for(const [r,f] of [[183,'#157aaf'],[122,'#edfaff'],[61,'#ec4855'],[15,'#fff']])circle(850,285,r,f,'#ffffffa6',1.5);
 rect(X(E.HOG)-3,47,6,476,'#c63750bb');rect(X(E.BACK)-1,47,2,476,'#064a7088');
 rect(849,47,2,476,'#11456666');rect(0,284,1100,2,'#18496866');
 for(let k=-8;k<=2;k++)rect(849+k*100,278,2,14,'#16497a80');
 for(let x=10;x<1090;x+=25){
  const size=(x-10)%100?4:10;
  rect(x,49,1,size,'#28557677');rect(x,520-size,1,size,'#28557677')
 }
 for(const [x,t] of [[260,'前掷线'],[1033,'底线']]){
  c.save();c.translate(x-16,132);c.rotate(-Math.PI/2);text(t,0,0,16,'#174064a8');c.restore()
 }
 c.save();c.translate(460,285);c.rotate(-.19);c.globalAlpha=.105;
 for(let k=0;k<2;k++){
  c.rotate(Math.PI);path([[-63,0],[-22,-57],[15,-57],[-24,0],[5,0],[-26,37]],'#005782',12);
 }
 c.restore();
 for(let i=0;i<15;i++){
  c.save();c.translate(rand()*1150,0);c.transform(1,0,-.28,1,0,0);
  const width=10+rand()*125;
  rect(0,0,width,570,gradient(0,0,width,0,'#ffffff00','#ffffff20','#ffffff04'));c.restore()
 }
 for(let i=0;i<1200;i++){
  const x=rand()*1100,y=rand()*570;
  path([[x,y],[x+rand()*85,y+(rand()-.5)*52]],rand()<.7?'#ffffff45':'#26608f17',rand()*.95)
 }
 const grain=g?.ice===2?2.1:g?.ice===1?.8:1.4;
 for(let i=0;i<15000;i++)rect(rand()*1100,rand()*570,grain,grain,rand()<.5?'#ffffff77':'#15729816');
 for(let j=0;j<2;j++){
  c.save();if(j){c.translate(1100,570);c.rotate(Math.PI)}
  for(let x=70;x<1100;x+=232){
   rect(x,48,54,125,gradient(0,48,0,173,'#ffffff75','#ffffff11','#ffffff00'))
  }
  rect(7,48,1086,20,gradient(0,48,0,68,'#0b384948','#16436800'));c.restore()
 }
 c.restore();
 for(let x of [0,1092])rect(x,48,8,474,'#36708c');
}
function stone(s,mark){
 const x=X(s.x),y=Y(s.y);
 c.save();c.translate(x,y);
 if(mark)circle(0,0,19,null,'#ffbe29',3.3);
 c.shadowColor='#062a58a8';c.shadowOffsetY=4*scale;c.shadowBlur=5*scale;
 circle(0,0,14.5,gradient(-10,-13,10,13,'#ffffff','#82929e','#2a3d52','#0c2336'),'#102b43',1.4);
 c.shadowColor='transparent';circle(0,-1.6,12.2,'#3b5560','#e3f3ff',1.1);
 circle(0,-1.8,11,gradient(-4,-13,4,8,light[s.t],colors[s.t],s.t?'#063d82':'#940022'));
 c.translate(0,-2);c.rotate(s.angle||0);c.lineCap='round';
 path([[-6,2],[6,2]],'#03132788',5);path([[-6,0],[6,0]],'#fff7ef',4.4);
 path([[-4,0],[5,0]],light[s.t],2);
 c.restore()
}
function render(g,ghost,m,trails){
 if(!g||!w)return;
 c=ctx;c.drawImage(texture,0,0);c.save();setup();
 c.beginPath();c.rect(7,47.5,1086,475);c.clip();
 if(g.mode==='puzzle'&&g.puzzle===1)rect(570,270,40,30,'#00ac7880');
 if(ghost){
  if(m)c.globalAlpha=.56;
  ghost.paths.forEach((p,i)=>{
   if(p.length<2)return;
   const s=ghost.stones[i],pts=p.map(k=>[X(k.x),Y(k.y)]);
   path(pts,'#ffffffc9',5);
   c.setLineDash(i===ghost.paths.length-1?[10,6]:[4,4]);
   path(pts,colors[s.t],3);c.setLineDash([]);
   if(!s.out){
    circle(X(s.x),Y(s.y),15,colors[s.t]+'55','#ffffff',4);
    circle(X(s.x),Y(s.y),15,null,colors[s.t],2);
   }
  });
  c.globalAlpha=1;
  if(ghost.first)circle(X(ghost.first.x),Y(ghost.first.y),6,'#ffca32','#382c0e',2)
 }
 if(m)trails.forEach((p,i)=>{
  if(p.length<2)return;
  c.globalAlpha=.36;path(p,'white',8);path(p,colors[m.stones[i].t],3);c.globalAlpha=1
 });
 const leaders=m?[]:E.score(g.board,g.extra);
 for(const s of m?m.stones:g.board)if(!s.out)stone(s,!m&&leaders.order.indexOf(s)>=0&&leaders.order.indexOf(s)<leaders.points);
 if(ghost&&!m)stone({x:E.START,y:0,angle:g.aim.spin*.33,t:E.turn(g)});
 if(m?.brushing){
  const s=m.stone;c.save();c.translate(X(s.x)+36,Y(s.y));c.rotate(Math.atan2(s.vy,s.vx));
  rect(-18,-24,38,48,gradient(-18,0,20,0,'#fff8','white','#fff0'));
  c.translate(0,Math.sin(m.time*34)*16);c.rotate(.27);
  rect(-2,-70,4,70,'#213452');rect(-13,-7,26,14,'#134369');rect(-10,-4,20,8,'#ffca42');c.restore()
 }
 c.restore()
}
function point(e){
 const box=canvas.getBoundingClientRect(),dx=((e.clientX-box.left)/box.width-.5)*w/scale,dy=((e.clientY-box.top)/box.height-.5)*h/scale;
 return {x:((vertical?-dy:dx)-300)/100,y:(vertical?dx:dy)/100}
}
window.Rink={render,resize,point};
})();
