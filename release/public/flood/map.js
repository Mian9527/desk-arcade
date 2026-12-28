'use strict';
// All routes, building anchors and DOM targets share the same world coordinates.
window.FloodMap=(canvas,sites,select)=>{
 const ctx=canvas.getContext('2d'),base=document.createElement('canvas');
 let c=base.getContext('2d'),scale=1,stretch=1,dx=0,dy=0,key='',frame,view,paused=true,motion=null;
 const E=window.FloodEngine,labels={...E.places,gate:'东闸',power:'变电站',base:'安置点'};
 const nodes={hospital:[200,178],school:[287,510],dock:[668,167],farm:[942,480],gate:[713,336],power:[974,209],base:[329,325]};
 const river=[[350,-250],[370,0],[560,106],[560,175],[454,243],[454,303],[615,397],[615,456],[465,548],[465,680],[700,900]];
 const channel=[[545,356],[655,295],[836,402],[836,487],[1090,640],[1200,758]];
 const junction=[331,373],launch=[468,309];
 const paths={
  bus:{school:[junction,[208,444],[287,490]],hospital:[junction,[117,246],[206,195]],
   farm:[junction,[404,331],[729,521],[820,521],[917,465]]},
  boat:{dock:[launch,[454,256],[560,175],[610,172]],school:[launch,[464,459],[354,524]],
   hospital:[launch,[454,243],[332,174],[265,178]],farm:[launch,...channel.slice(0,4),[889,482]]}
 };
 const pins={};
 let lastTrip=null;
 for(const [id,name] of Object.entries(labels)){
  const b=document.createElement('button');
  b.type='button'; b.className='pin'; b.onclick=()=>select(id); b.textContent=name;
  sites.append(b); pins[id]=b;
 }
 let seed=99;
 function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
 function path(points){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
 }
 function poly(color,...p){path(p);c.closePath();c.fillStyle=color;c.fill()}
 function line(color,w,p,dash=[],offset=0){
  path(p);c.strokeStyle=color;c.lineWidth=w;c.lineJoin='round';c.lineCap='round';
  c.setLineDash(dash);c.lineDashOffset=offset;c.stroke();c.setLineDash([]);
 }
 function oval(color,x,y,w,h){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
 }
 function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function gradient(y,y2,...colors){
  const g=c.createLinearGradient(0,y,0,y2);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 }
 function local(x,y,s,fn){
  c.save();c.translate(x,y);c.scale(s*Math.sqrt(stretch),s/Math.sqrt(stretch));fn();c.restore();
 }
 function tile(x,y,w,d){
  return [[x-w,y],[x,y-d],[x+w,y],[x,y+d]];
 }
 function slab(x,y,w,d,h,top,left='#856f54',right='#554e46'){
  poly(left,[x-w,y-h],[x,y+d-h],[x,y+d],[x-w,y]);
  poly(right,[x+w,y-h],[x,y+d-h],[x,y+d],[x+w,y]);
  poly(top,...tile(x,y-h,w,d));
 }
 function pine(x,y,s){
  local(x,y,s,()=>{
   oval('#122f354d',8,0,19,6);rect('#493d33',-2,-16,5,17);
   const shade=rnd()>.5;
   for(let i=0;i<3;i++){
    const w=17-i*3,h=-8-i*12;
    poly(shade?'#26735e':'#29655b',[-w,h],[0,h-31],[w,h],[0,h+6]);
    poly('#0b4649',[0,h-31],[w,h],[0,h+6]);
    line(i===2?'#a1c878':'#5d9b65',2,[[-w,h],[0,h-31]]);
   }
  });
 }
 function house(x,y,s,type='town'){
  local(x,y,s,()=>{
   oval('#092c4255',12,3,51,16);
   const high=type==='hospital',levels=high?3:type==='town'?1:2;
   const h=levels*15+8,red=type==='school'||type==='base'||(type==='town'&&rnd()>.5);
   slab(0,2,38,21,h,'#efdabc','#efe1bd','#9ea99a');
   for(let j=0;j<levels;j++)for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
     const a=sign*(8+i*11),b=-j*15+6-i*6;
     rect('#27475a',a-3,b-2,7,9);
     rect(high&&!view.v.power?'#285365':'#ffd886',a-2,b,4,5);
    }
   }
   poly('#f6edcb',[0,23-h],[19,-h-7],[38,2-h]);
   poly(red?'#d45433':'#347993',[-42,1-h],[-20,-h-30],[20,-h-8],[0,25-h]);
   poly(red?'#893632':'#205166',[0,25-h],[20,-h-8],[43,1-h],[21,15-h]);
   for(let i=0;i<6;i++)line('#ffffff2e',1,[[-38+i*7,2-h+i*4],[-19+i*7,-29-h+i*4]]);
   line(red?'#ffc271':'#99e4e2',3,[[-42,1-h],[-20,-h-30],[20,-h-8],[43,1-h]]);
   line('#fbe0ad',2,[[-42,1-h],[0,25-h],[43,1-h]]);
   // Ridge caps, lit entrances, eaves and the school clock.
   line('#3b302b70',3,[[0,27-h],[-38,6-h]]);
   rect('#31434a',-12,4,10,13);rect('#f9bd55',-10,6,6,7);
   line('#f0c78b',2,[[-15,2],[0,9]]);
   if(type==='school'){
    oval('#183246',8,-h+3,9,9);oval('#fff1ce',8,-h+3,7,7);
    line('#2e545e',1.7,[[8,-h-1],[8,-h+3],[12,-h+4]]);
   }
   if(high){
    oval('#fff6db',-5,-h-3,11,11);
    rect('#de493a',-8,-h-11,6,16);rect('#de493a',-13,-h-6,16,6);
   }
   if(type==='base'){
    line('#e2e0bc',2,[[0,-h-19],[0,-h-59]]);
    poly('#ff7433',[0,-h-59],[30,-h-52],[0,-h-44]);
   }
  });
 }
 function tower(x,y,s){
  local(x,y,s,()=>{
   for(const a of [-1,1])line('#384957',4,[[a*19,0],[0,-82],[-a*19,0]]);
   for(let i=0;i<4;i++){
    const h=-16*i,w=18-i*3;
    line('#c6c8ad',2,[[-w,h],[w-3,h-16],[3-w,h-16],[w,h]]);
   }
   for(let i=0;i<2;i++)line('#5b6065',5,[[-22,-73+i*17],[22,-73+i*17]]);
  });
 }
 function road(points,w=24){
  line('#354e49',w+9,points);line('#d8c89a',w+5,points);line('#687274',w,points);
  line('#ffefb0',2,points,[9,10]);
 }
 function flow(p,w){
  line('#584e41',w+23,p);line('#927b59',w+17,p);line('#c2ba8b',w+12,p);
  line('#91e1cf',w+3,p);line('#3399ae',w,p);line('#1c819e',w*.8,p);line('#1c7895',w*.54,p);
  line('#d7fff688',2,p,[24,14,6,38]);
 }
 function waterPatch(x,y,w,d){
  for(let i=0;i<19;i++)oval('#439fb650',x+(rnd()-.5)*w,y+(rnd()-.5)*d,w*.58,d*.57);
  for(let i=0;i<55;i++){
   const a=x+(rnd()-.5)*w*1.5,b=y+(rnd()-.5)*d*1.5;
   line('#aee9e455',2,[[a,b],[a+rnd()*18,b]]);
  }
 }
 function landscape(){
  const {v,s}=view;
  seed=87;
  rect(gradient(-150,850,'#255552','#77985c','#547d56','#295750'),-2000,-1200,5200,3400);
  for(let i=0;i<1800;i++){
   const x=rnd()*2300-550,y=rnd()*1100-200;
   oval(i%2?'#b9c66b15':'#23584d1c',x,y,4+rnd()*40,1+rnd()*15);
  }
  for(let i=0;i<100;i++){
   const x=i%2?rnd()*2200-500:rnd()*480-345,y=i%2?rnd()*170-125:rnd()*700;
   const w=60+rnd()*120;
   for(let k=0;k<4;k++)slab(x,y-k*18,w-k*14,(w-k*14)*.53,25,k===3?'#548261':'#476c57','#517063','#2c5350');
   pine(x,y-76,.8);
  }
  for(let i=0;i<8;i++){
   const x=852+(i%4)*89-Math.floor(i/4)*86,y=290+(i%4)*52+Math.floor(i/4)*50;
   slab(x,y,83,48,5,i%2?'#9db253':'#cfad55');
   for(let j=1;j<11;j++)line('#6b713e88',4,[[x-81+j*7.5,y-4+j*4.4],[x+j*7.5,y-51+j*4.4]]);
  }
  for(let i=0;i<480;i++){
   const x=rnd()*2280-530,y=rnd()*1080-200;
   if(x<95||x>1110||y<65||y>610||x>680&&x<865&&y<245||x<160&&y>350)pine(x,y,.45+rnd()*.96);
  }
  flow(river,76+Math.min(v.water,9)*6);
  if(v.basin>=2)flow(channel,30+v.basin*8);
  else {line('#415643',30,channel);line(v.basin?'#468fa1':'#ad9f6b',19,channel)}
  road(paths.bus.farm);
  road(paths.bus.school);
  road(paths.bus.hospital);
  if(!v.road){
   for(let i=0;i<12;i++)slab(145+rnd()*43,254+rnd()*28,8+rnd()*8,7,7,'#b6ad95');
   line('#ff853d',6,[[162,310],[199,290]],[8,4]);
  }
  road([[739,526],[1070,334],[943,261],[1046,199],[1270,331]],16);
  road([[287,490],[163,565],[-100,720]],16);
  // Elevated causeway across the main channel.
  for(let i=0;i<4;i++)slab(437+i*38,382+i*22,16,8,33,'#a9ad9c');
  road([[419,340],[588,439]],27);
  for(const j of [-1,1])line('#ffe3a0',4,[[419,334+j*18],[588,433+j*18]]);
  if(v.wet.farm)waterPatch(941,477,164,96);
  if(v.wet.school)waterPatch(339,483,152,88);
  if(v.water>=5)waterPatch(295,171,155,68);
  if(v.wall)for(let i=0;i<9;i++)slab(358+i*16,110+i*9,15,8,21,'#ffd290');
  for(let i=0;i<7;i++)slab(592+i*10,182+i*5,12,7,7,'#ca924c');
  for(const [x,y] of [[84,189],[304,234],[350,257],[247,413],[178,494],[388,579],[408,566],[664,505],[688,523],[759,560],[1001,555],[1045,528],[806,199],[836,214],[1068,264],[1106,254]])pine(x,y,.8+rnd()*.53);
  for(const [x,y] of [[99,373],[161,353],[178,391],[330,612],[386,82],[735,219],[689,241],[1069,594],[1078,463],[1008,506],[885,440],[786,114],[1134,165]])house(x,y,.65+rnd()*.22);
  for(const id of ['hospital','base','school','dock','farm','power']){
   const [x,y]=nodes[id];
   slab(x,y+11,71,39,10,'#d1bb8c');
   if(id==='power'){
    tower(x-29,y+7,.92);tower(x+29,y+7,1.19);
    line('#263c42',2,[[x-29,y-56],[x,y-60],[x+29,y-78],[1176,145]]);
    oval(v.power?'#ffe25c':'#ff5744',x,y+11,7,5);
   }else{
    if(id!=='base')house(x+45,y-14,.77,id==='hospital'?'hospital':'town');
    house(x-8,y+9,1.18,id==='farm'?'town':id);
   }
  }
  for(const i of [-1,1])slab(713+28*i,336-17*i,17,10,39,'#ffd866','#bdb99b','#687581');
  line('#374750',19,[[685,315],[741,281]]);
  line('#ffb43a',9,[[685,315],[741,281]],[8,8]);
  if(view.p.gate)for(let i=0;i<40;i++)oval('#eaffff85',710+rnd()*41,331+rnd()*20,4,2);
  for(const id of Object.keys(E.places)){
   const [x,y]=nodes[id],n=Math.ceil(E.ready(view.s,id)/2);
   for(let j=0;j<n;j++){
    const a=x+28+(j%3)*11-(j>2?7:0),b=y+25-(j%3)*5+(j>2?9:0);
    oval('#0b283d66',a+3,b,7,3);
    rect('#20354c',a-3,b-6,6,6);
    rect(j%2?'#ff6b2c':'#ffe385',a-4,b-12,8,8);
    oval('#593f33',a,b-14,4,4);oval('#ffdda2',a-1,b-13,3,3);
   }
  }
  const twilight=(s.round-1)/(s.rounds-1);
  rect('rgba(3,25,70,'+(.04+twilight*.38)+')',-2000,-1200,5200,3400);
  for(const [id,[x,y]] of Object.entries(nodes)){
   if(!v.power&&['power','hospital'].includes(id))continue;
   const g=c.createRadialGradient(x,y,0,x,y,102);
   g.addColorStop(0,'rgba(255,199,88,'+twilight*.42+')');g.addColorStop(1,'#ffc65800');
   rect(g,x-102,y-102,204,204);
  }
 }
 function vehicle(unit,x,y,a){
  local(x,y,1.06,()=>{
   oval('#12273360',3,3,32,11);c.rotate(a);
   if(unit==='bus'){
    for(const i of [-1,1]){
     oval('#172a32',i*16,7,6,6);oval('#adb1a7',i*16,7,3,3);
    }
    rect('#ff952c',-26,-15,53,20);rect('#743d29',-26,1,53,3);
    for(let i=0;i<5;i++)rect('#183b52',-22+i*10,-13,8,9);
    poly('#ffe78a',[-26,-15],[-20,-22],[30,-22],[26,-15]);
    poly('#ffe8b0',[26,-15],[30,-22],[30,-3],[26,5]);
    rect('#e9ffff',22,-2,4,4);
   }else{
    poly('#153843',[-25,-12],[12,-12],[32,0],[12,12],[-25,12]);
    line('#ff712b',6,[[-23,-9],[10,-9],[26,0],[10,9],[-23,9],[-23,-9]]);
    rect('#ffffff',0,-7,10,14);rect('#3c7285',4,-6,4,12);rect('#23323f',-31,-6,10,12);
    oval('#ffcf67',-6,0,5,5);
   }
  });
 }
 function position(p,f){
  const dist=p.slice(1).map(([x,y],i)=>Math.hypot(x-p[i][0],y-p[i][1]));
  let d=dist.reduce((a,b)=>a+b)*f;
  for(let i=0;i<dist.length;i++){
   if(d<=dist[i]||i===dist.length-1){
    const [x,y]=p[i],a=Math.atan2(p[i+1][1]-y,p[i+1][0]-x);
    return [x+d*Math.cos(a),y+d*Math.sin(a),a];
   }
   d-=dist[i];
  }
 }
 function draw(time){
  if(!view||paused)return;
  c=ctx;c.resetTransform();c.drawImage(base,0,0);
  c.setTransform(scale,0,0,scale*stretch,dx,dy);
  for(let i=0;i<115;i++){
   const [x,y]=position(river,(i*.0137+time*.000049)%1);
   const a=x+Math.sin(i*17)*31,b=y+Math.sin(i*5)*8;
   line('#c6fff55c',1.7,[[a,b],[a+6+i%11,b]]);
  }
  for(const unit of ['bus','boat']){
   // A cooperative turn is already resolved by the server. Show both trips
   // briefly without delaying the next command or replaying it on reconnect.
   const replay=!view.p[unit]&&lastTrip&&time-lastTrip.start<1150?lastTrip:null;
   const p=paths[unit][replay?replay.plan[unit]:view.p[unit]],bus=unit==='bus';
   let pos=bus?[329,373,.48]:[469,309,-1.43];
   if(p){
    line('#051f35a6',11,p);
    line(bus?'#ffcd52':'#83faff',5,p,[12,9],-time/32);
    if(replay||motion?.unit===unit){
     const f=Math.max(0,Math.min(1,replay?(time-replay.start)/1150:(time-motion.start)/motion.ms));
     pos=position(p,1-Math.abs(2*f-1));
     if(f>.5)pos[2]+=Math.PI;
    }
   }
   vehicle(unit,...pos);
  }
  for(const [id,[x,y]] of Object.entries(nodes)){
   if(id==='base'||id==='gate'||(id==='power'&&view.v.power))continue;
   const alarm=id==='power'||(id==='hospital'&&!view.v.power)||view.v.basin===4&&id==='farm'||
    view.v.water>=6&&['school','dock'].includes(id);
   if(id==='power'||E.ready(view.s,id)){
    const f=1+Math.sin(time/370+x);
    oval(alarm?'#ff482b70':'#ffcd6455',x-42,y+12,5+f*5,5+f*5);
    oval(alarm?'#ff5831':'#fff7bd',x-42,y+12,4,4);
   }
  }
  const rain=E.forecast(view.s)[0]*38;
  for(let i=0;i<rain;i++){
   const x=(i*739-time*.08%2100+2100)%2100-460,y=(i*419+time*.39)%1100-200;
   line('#b5ebff48',1.4,[[x,y],[x-4,y+15]]);
  }
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)frame=requestAnimationFrame(draw);
 }
 function render(){
  if(!view||!canvas.clientWidth)return;
  const ratio=Math.min(2,devicePixelRatio),w=canvas.clientWidth,h=canvas.clientHeight;
  const width=Math.round(w*ratio),height=Math.round(h*ratio);
  const {v,s,p,unit}=view;
  const inset=view.board?.open&&w>=1100?Math.round((view.board.getBoundingClientRect().right+16)*ratio):0;
  const hash=[width,height,inset,s.round,s.rounds,v.water,v.basin,v.power,v.wall,v.road,p.gate,...Object.values(s.people)].join();
  if(key!==hash){
   key=hash;canvas.width=base.width=width;canvas.height=base.height=height;
   stretch=Math.min(1.86,Math.max(.85,1.84*height/(width-inset)));
   scale=Math.min((width-inset)/1160,height/(615*stretch));dx=(width+inset)/2-scale*575;dy=height/2-scale*stretch*317;
   c=base.getContext('2d');c.setTransform(scale,0,0,scale*stretch,dx,dy);landscape();
  }
  for(const [id,b] of Object.entries(pins)){
   const [x,y]=nodes[id],z=v.routes[unit];
   b.style.left=(dx+scale*x)/ratio+'px';
   b.style.top=(dy+scale*stretch*(y-93))/ratio+'px';
   const n=E.ready(s,id),later=E.pending(s,id),target=[p.bus===id?'巴士':'',p.boat===id?'舟':''].filter(Boolean).join('·');
   const suffix=id==='power'?(v.power?'有电':'断电'):id==='gate'?p.gate+' 格':id==='base'?s.saved+' 人':n?n+' 人':later?'待集结':'已撤离';
   b.dataset.site=id;
   b.textContent=labels[id]+' '+suffix+(target?' ✓'+target:'');
   if(later){
    const note=document.createElement('small');note.textContent='第 '+later+' 轮 +4 人';b.append(note);
   }
   const danger=id==='hospital'?!v.power:id==='farm'?v.basin===4:v.water>=6;
   b.dataset.risk=!!(n&&danger);
   b.dataset.state=target?'chosen':z?.[id]===''?'ready':id==='power'&&!v.power?'danger':'';
   b.title=z?.[id]||labels[id];b.setAttribute('aria-label',b.textContent);
  }
  cancelAnimationFrame(frame);draw(performance.now());
 }
 new ResizeObserver(render).observe(canvas);
 canvas.addEventListener('click',e=>{
  const x=(e.offsetX*canvas.width/canvas.clientWidth-dx)/scale,y=(e.offsetY*canvas.height/canvas.clientHeight-dy)/scale/stretch;
  let best=98,id;
  for(const [k,[a,b]] of Object.entries(nodes)){
   const d=Math.hypot(x-a,y-b+16);if(d<best){best=d;id=k}
  }
  if(Math.hypot(x-329,y-373)<34)select('bus');
  else if(id)select(id);
  else if(Math.hypot(x-469,y-309)<48)select('boat');
 });
 return {
  show(data){view=data;render()},
  replay(plan){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)lastTrip={plan,start:performance.now()}},
  pause(flag){paused=flag;cancelAnimationFrame(frame);if(!flag)render()},
  move(unit,ms){motion={unit,start:performance.now(),ms}},
  stop(){motion=null}
 };
};
