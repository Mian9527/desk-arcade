'use strict';
window.MillPaint=(()=>{
const E=window.Mill,ink='#173e39',cream='#fff6cd',gold='#f9bc49',dark='#102d2a',mint='#79b299';
let c;
function gradient(a,b,r=40){
 const g=c.createLinearGradient(-r*.3,-r,r*.3,r);g.addColorStop(0,a);g.addColorStop(1,b);return g;
}
function finish(fill,stroke=ink,w=3){
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function box(x,y,w,h,r,...args){c.beginPath();c.roundRect(x,y,w,h,r);finish(...args)}
function dot(x,y,r,...args){c.beginPath();c.arc(x,y,r,0,2*Math.PI);finish(...args)}
function poly(points,...args){
 c.beginPath();c.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.closePath();finish(...args)
}
function text(t,x,y,size,color=cream){
 c.fillStyle=color;c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y)
}
function at(x,y,s,draw,rot=0){
 c.save();c.translate(x,y);c.scale(s,s);c.rotate(rot);draw();c.restore();
}
function cog(fill){
 for(let i=0;i<10;i++)at(0,0,1,()=>box(-6,-39,12,16,2,fill,ink,3),Math.PI*i/5);
 dot(0,0,30,fill);dot(0,0,23,null,'#fff3ab',3);dot(0,0,12,ink,'#985921',4);dot(0,0,6,'#c9d9b6',null)
}
function item(t){
 const brass=gradient('#fff7ae','#e28e19'),silver=gradient('#fcfbe1','#7c9b9d'),copper=gradient('#ffdea0','#ce522d'),glass=gradient('#defffc','#3eafc9');
 dot(1,5,33,'#102b2766',null);
 if('ic'.includes(t)){
  poly([-36,-10,-23,-28,21,-28,36,-10,36,19,-36,19],t==='i'?'#81939b':'#b5532d');
  poly([-36,-10,-23,-28,21,-28,36,-10],t==='i'?silver:copper);
  box(-33,-8,66,25,3,t==='i'?silver:copper);box(-24,-4,36,4,2,cream,null)
 }else if(t==='s'||t==='p'){
  const f=t==='p'?gradient('#f3cafd','#856bdf'):glass;
  poly([0,-40,34,-8,0,37,-34,-8],f);
  poly([0,-40,12,-7,0,37,-12,-7],cream,'#61869c',2);
  box(-30,-9,60,4,1,'#589ca9',null);
  if(t==='p')dot(0,-6,9,gold)
 }else if(t==='g')cog(brass);
 else if(t==='w'){
  box(-28,-32,56,64,8,ink);
  for(let i=0;i<5;i++)box(-36,i*12-29,72,13,6,copper,'#7c3524',3);
  box(-21,-27,6,52,3,'#fff1b999',null)
 }else if(t==='f'||t==='l'||t==='d'){
  dot(0,0,35,t==='l'?silver:brass);dot(0,0,27,t==='l'?glass:t==='f'?ink:cream);
  if(t==='f'){for(let i=0;i<3;i++)at(0,0,1,()=>box(-4,-27,8,54,2,gold,null),Math.PI*i/3);dot(0,0,11,silver)}
  if(t==='d'){poly([-3,-21,3,-21,3,-3,16,5,13,10,-3,2],ink);dot(0,0,5,'#d54922')}
  if(t==='l'){dot(-9,-9,8,'#fff',null);dot(2,-16,3,'#fff',null)}
 }else if(t==='e'){
  box(-11,-38,22,14,3,silver);box(-24,-28,48,62,8,gradient('#9aff94','#4e965d'));poly([4,-22,-13,5,-2,5,-5,22,15,-3,5,-3],gold)
 }else if(t==='a'||t==='t'){
  box(-15,5,30,32,6,silver);if(t==='t')box(-29,23,58,14,4,copper);
  dot(0,-10,27,t==='t'?glass:brass);dot(-6,-15,10,'#fffacc',null);box(-14,20,28,4,2,ink,null)
 }else if(t==='k'){
  box(-22,-33,26,15,3,silver);box(-38,-23,76,52,8,ink);box(-33,-18,66,12,2,brass,null);dot(4,5,21,silver);dot(4,5,14,glass);dot(0,0,5,cream,null)
 }else if(t==='r'){
  dot(0,0,23,glass);at(0,0,1,()=>{for(const x of [-44,15]){box(x,-20,29,40,3,gradient('#a0c7ff','#525fb3'));box(x+13,-18,3,36,1,cream,null)}dot(0,0,13,brass)},-.42)
 }else if(t==='h'){
  box(-21,20,42,15,3,brass);poly([-31,-12,22,-34,22,20,-31,13],copper);box(15,-33,18,54,8,cream)
 }else{
  box(-39,-8,78,16,4,silver);box(-27,-26,54,54,9,t==='m'?gradient('#7ed6cd','#207979'):copper);
  for(let i=-1;i<=1;i++)box(i*12-3,-15,6,32,2,ink,null);
  if(t==='n'){box(-23,-36,12,15,2,silver);box(9,-36,12,15,2,silver)}
 }
}
function arrow(d,color=cream,rot=0,s=.9){
 at(0,0,s,()=>poly([20,-10,30,-10,30,-19,50,0,30,19,30,10,20,10],color,dark,3),d*Math.PI/2+rot)
}
function machine(code){
 const m=code[0],d=+code[1];
 box(-46,-40,92,88,12,'#183932',null);
 if(m==='b'||m==='o'){
  at(0,0,1,()=>{
   if(m==='o')box(-27,-50,54,100,2,'#385650');
   box(-49,-35,98,70,5,gradient('#b8c9af','#748f82'));
   box(-50,-26,100,52,1,gradient('#47645e','#203f3b'));
   for(let i=-40;i<=40;i+=20)box(i,-22,5,44,2,'#6b8980',null);
   if(m==='o'){box(-31,-38,62,76,5,gradient('#a8c9ca','#498392'));text('桥',0,1,30)}
   else poly([-30,-17,-16,-17,1,0,-16,17,-30,17,-12,0],mint,null)
  },d*Math.PI/2);
  if(m==='b')arrow(d,gold);return;
 }
 const color={q:'#419679',u:'#306b89',v:'#b4703a',x:'#8662a3',j:'#437f6a',z:'#ba472a',
  d:'#963a26',f:'#b25317',a:'#225b86',t:'#296e96',y:'#264477'}[m];
 box(-45,-46,90,87,12,gradient('#e8e6bd',color));
 box(-40,-39,80,74,9,color,ink,2);
 for(const x of [-33,33])for(const y of [-31,27])dot(x,y,3,cream,ink,1.3);
 if(m==='t'||m==='y'){
  at(0,0,1,()=>{
   for(const y of [-20,20])box(-32,y-4,56,8,2,cream,ink,2);
   for(let n=0;n<E.reach(m);n++)at(-22+n*15,0,1,()=>poly([-6,-13,1,-13,12,0,1,13,-6,13,5,0],n===0?cream:gold,dark,2))
  },d*Math.PI/2)
 }else if(m==='d'){
  box(-22,-26,44,14,3,gradient(cream,gold));box(-10,-12,20,15,2,cream);
  at(0,11,.47,()=>cog(gold));box(-26,22,52,7,2,cream)
 }else if(m==='f'){
  poly([-23,-26,-6,-15,0,-29,20,-12,24,15,0,26,-22,13],gold);
  poly([-10,-4,0,-13,13,4,0,16,-10,10],cream);box(-26,17,52,7,2,gold)
 }else if(m==='a'){
  dot(0,0,24,cream);dot(0,0,18,null,'#a68045',3);
  poly([-4,2,0,-18,5,2],color);dot(0,0,5,gold);
 }else if(m==='q'){
  box(-25,-31,50,16,3,gradient(cream,'#91a691'));box(-12,-15,24,17,1,'#b4c6b5');
  box(-28,-3,56,12,2,gold);box(-26,18,52,9,2,'#9bb5a0')
 }else if(m==='u'){
  at(-11,-11,.55,()=>cog(gradient(cream,gold)));at(10,10,.48,()=>cog('#c1ddd6'))
 }else if(m==='z'){
  poly([0,-30,21,1,17,19,0,28,-19,18,-23,3,-11,-14,-9,-1],gold);dot(0,11,10,cream,null)
 }else{
  dot(0,-2,24,cream);text(E.machines[m][0],0,-1,29,ink);
 }
 arrow(d,gold,0,.99);if('vxa'.includes(m))arrow((d+1)%4,m==='v'?'#ff9266':m==='a'?'#b1ecff':gold,0,.99)
}
function icon(t,device=false){
 const el=document.createElement('canvas');el.width=el.height=94;c=el.getContext('2d');at(47,47,.94,()=>device?machine(t+'0'):item(t));return el;
}
function tile(a,k){
 box(-49,-49,98,98,7,(k+Math.floor(k/a.W))%3?'#c4d5ac':'#c9d9b1',null);
 dot(0,0,3,'#93ae8b',null);
 for(const x of [-41,41])for(const y of [-41,41])dot(x,y,2,'#839e81',null);
 const f=a.fixed[k];
 if(f==='#'){
  box(-46,-45,92,93,7,gradient('#879180','#364e46'));
  if(a.W===13){
   box(-42,-49,84,98,3,gradient('#264845','#112b2d'),null);
   for(const x of [-40,40])for(let y=-42;y<=45;y+=25)box(x-4,y,8,12,1,gold,null);
   return
  }
  for(let i=-1;i<=1;i++)at(i*19,0,1,()=>box(-6,-30,12,60,1,'#1d3933',null),.5);
 }else if(f){
  const inlet=f==='S',type=inlet?a.sources[k].type:a.goals[k].type;
  box(-48,-48,96,96,9,inlet?'#17554c':'#a4502c');
  box(-40,-42,80,54,10,gradient('#fdf3cb','#ffe7a2'));
  [...type].forEach((t,j)=>at(type.length>1?j*36-18:0,-15,type.length>1?.49:.67,()=>item(t)));
  text(inlet?'进料':'交货',-2,30,23);
  if(inlet)arrow(0,gold,0,.98)
 }
}
let backing,lastLayout,lastSpec;
function render(el,g,ui,frac){
 const a=E.spec(g),zoom=el.width/(100*a.W);
 function each(arr,fn){
  for(const k of arr)at((k%a.W)*100+50,Math.floor(k/a.W)*100+50,1,()=>fn(+k))
 }
 if(!backing||backing.width!==el.width||lastLayout!==g.layout||lastSpec!==a){
  backing=document.createElement('canvas');backing.width=el.width;backing.height=el.height;lastLayout=g.layout;lastSpec=a;
  c=backing.getContext('2d');c.scale(zoom,zoom);c.fillStyle='#73977c';c.fillRect(0,0,a.W*100,a.H*100);
  each(Array.from({length:a.W*a.H},(_,i)=>i),k=>tile(a,k));
  each(Object.keys(g.layout),k=>machine(g.layout[k]));
 }
 c=el.getContext('2d');c.drawImage(backing,0,0);c.save();c.scale(zoom,zoom);
 if(ui.plan)each(Object.keys(a.blueprint),k=>{
  if(a.blueprint[k]===g.layout[k])return;
  box(-47,-47,94,94,8,'#dbfff3','#248a82',5);c.globalAlpha=.55;machine(a.blueprint[k]);c.globalAlpha=1;
 });
 if(g.mode==='short'&&g.level===0)each([36,40],k=>{
  if(!g.layout[k]){box(-45,-45,90,90,10,'#ffdc7b','#b96a25',4);text('铺带',0,-14,26,ink);text('→',0,17,34,ink)}
 });
 each(Object.keys(g.bins),k=>{
  if(a.sources[k])return;
  const m=g.layout[k][0],list=g.bins[k];
  list.forEach((it,i)=>{
   const offset=it.at===g.tick?(frac-1)*100*(it.flight||1):0;
   const lift=it.flight&&offset?Math.sin(frac*Math.PI)*23:0;
   const x=E.dx[it.d]*offset+(m==='j'?14*i:0),y=E.dy[it.d]*offset-lift;
   if(lift)dot(x,y+lift+8,17,'#152f3280',null);
   const pct=Math.min(1,(g.tick+frac-it.at)/(it.ready-it.at));
   if(it.input&&pct<.83){
    if(it.mate)at(-16,5,.51,()=>item(it.mate));
    at(x+(it.mate?16:0),y-5,it.mate?.52:.62,()=>item(it.input));
    at(23,-23,.36,()=>cog(gradient(cream,gold)),pct*Math.PI*2)
   }else at(x,y,m==='j'?.56:.75,()=>item(it.t));
   if((it.input&&pct<1)||it.wait)box(-35,32,it.wait?25:70*pct,8,3,it.wait?'#adceff':gold,ink,2);
   if(it.hot){box(-44,-43,34,26,6,'#bd4524',cream,2);text('热',-27,-29,20)}
  })
 });
 if(frac<1)each(Object.keys(g.arrivals),k=>{
  const d=g.arrivals[k],dist=100*(frac-1);
  at(E.dx[d]*dist,E.dy[d]*dist,.76-.4*frac,()=>item(a.goals[k].type));
  c.globalAlpha=1-frac;dot(0,0,24+24*frac,null,'#fffbc1',7)
 });
 each(Object.keys(g.jams),k=>{
  if(a.sources[k]&& !g.layout[k+1])return;
  dot(-32,-30,14,'#c83f21',cream,2);text('!',-32,-29,22)
 });
 if(g.mode==='long')each(Object.keys(g.layout),k=>{
  if(g.layout[k][0]==='x'){
   const f=g.flags[k]||{},n=+g.layout[k][1],lever=f.lever||0;
   box(-42,-43,84,24,5,lever?'#632572':'#3e3756',cream,1);
   text('→↓←↑'[n]+(f.straight||0)+' '+'→↓←↑'[(n+1)%4]+(f.side||0),0,-30,17);
   if(lever){const d=(n+lever-1)%4;dot(E.dx[d]*35,E.dy[d]*35,10,'#ffb51c',cream,2)}
   if(f.bell){dot(-28,29,13,'#973716',cream,2);text('停',-28,30,18)}
   return
  }
  if(g.layout[k][0]!=='a')return;
  const left=Math.max(0,g.quota-(g.flags[k]?.served||0)),d=+g.layout[k][1],side=(left>0)!==g.reverse;
  box(-44,16,55,29,6,side?'#164c70':'#793617',cream,2);
  text('→↓←↑'[(d+Number(side))%4]+(left||'∞'),-17,31,20);
 });
 each(Object.keys(ui.preview),k=>{
  box(-49,-49,98,98,6,'#ffdf8d',null);
  if(ui.preview[k])machine(ui.preview[k])
 });
 if(ui.hover>=0)each([ui.hover],k=>{
  if(!a.fixed[k]&&!g.layout[k]&&ui.tool.length===1&&!ui.plan&&!ui.preview[k]){
   c.globalAlpha=.48;machine(ui.tool+ui.dir);c.globalAlpha=1
  }
  box(-47,-47,94,94,9,null,'#e66a2a',6)
  const code=ui.preview[k]||g.layout[k]||(!a.fixed[k]?ui.tool+ui.dir:'');
  if(code&&E.reach(code[0])>1&&code.length===2){
   const d=+code[1],n=E.reach(code[0]);
   for(let i=1;i<n*5;i++)dot(E.dx[d]*20*i,E.dy[d]*20*i,3.5,'#d7fcff','#183a59',1);
   box(n*E.dx[d]*100-44,n*E.dy[d]*100-44,88,88,8,null,'#278bac',6)
  }
 });
 c.restore();
}
return {render,icon};
})();
