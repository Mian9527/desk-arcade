'use strict';
(function(){
const D=window.Delta, TAU=Math.PI*2,R=74,X=R*Math.sqrt(3),Y=R*.70;
const xy=t=>[(t.q+t.r*.5)*X,t.r*Y*1.5];
function hit(x,y){
  const r=y/(1.5*Y),q=x/X-r/2;
  let u=Math.round(q),v=Math.round(r),w=Math.round(-q-r);
  const a=Math.abs(u-q),b=Math.abs(v-r),c=Math.abs(w+q+r);
  if(a>b&&a>c)u=-v-w;else if(b>c)v=-u-w;
  return {q:u,r:v};
}
let ctx,time=0,scale=1;
function path(p){
  ctx.beginPath();ctx.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
}
function line(p,color,width=1){path(p);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function poly(p,color){path(p);ctx.closePath();ctx.fillStyle=color;ctx.fill()}
function dot(x,y,r,h,color){
  ctx.beginPath();ctx.ellipse(x,y,r,h,0,0,TAU);ctx.fillStyle=color;ctx.fill();
}
function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function move(x,y,z=1){ctx.save();ctx.translate(x,y);ctx.scale(z,z)}
function pop(){ctx.restore()}
const hex=[0,-Y,X/2,-Y/2,X/2,Y/2,0,Y,-X/2,Y/2,-X/2,-Y/2];
function edge(i){return [(hex[i*2]+hex[(i*2+2)%12])/2,(hex[i*2+1]+hex[(i*2+3)%12])/2]}
function border(color,w=2,k=1){line([...hex.slice(0,2),...hex.slice(2),...hex.slice(0,2)].map(n=>n*k),color,w)}
function shadow(x,y,r){dot(x+4,y,r,r*.38,'#27573146')}
function tree(x,y,z=1,n=0){
  move(x,y,z);shadow(1,0,10);box(-1.4,-13,3,14,'#905b37');
  if(n%3===0){
    for(let h=0;h<3;h++){
      move(0,-h*7,1-h*.13);
      poly([-11,-6,0,-25,10,-6,2,-3],'#216452');
      poly([-11,-6,0,-25,-1,-4],'#50963f');
      poly([-11,-6,-7,-7,0,-25],'#99bb43');pop();
    }
  }else{
    const warm=n%5===0;
    dot(0,-16,11,13,warm?'#c45b26':'#417f40');
    dot(-2,-19,10,11,warm?'#fa9429':'#80af34');
    dot(-5,-22,6.5,7,warm?'#ffd35a':'#c0d84e');
    dot(-6,-24,2,2,'#fff8a490');
  }
  pop();
}
function house(x,y,z=1,blue=false){
  move(x,y,z);
  poly([-20,0,4,11,27,2,12,-6],'#315b3959');
  poly([-16,-17,3,-10,3,8,-16,1],'#ffefc7');
  poly([3,-10,17,-16,17,2,3,8],'#d3a474');
  poly([2,-10,9,-25,17,-16,17,-8,2,-2],'#ebba85');
  line([-16,0,3,7,17,1],'#ad704c',2);
  box(-11,-10,5.5,12,'#905646');box(-3,-7,4,6,'#436363');box(-3,-8,4,1.5,'#fff');
  box(9,-8,4,6,'#43505a');box(8,-3,6,1,'#a95532');
  poly([-19,-15,-10,-31,11,-24,20,-14,16,-14,10,-20,3,-6],'#823c31');
  poly([-20,-17,-10,-32,11,-25,3,-9],blue?'#3e7781':'#de522e');
  poly([-10,-32,11,-25,20,-14,10,-22],blue?'#315466':'#ad3d29');
  for(let i=0;i<5;i++)line([-17+i*4,-17+i*1.5,-10+i*4,-30+i*1.5],blue?'#629498':'#ef7440',1.4);
  line([-11,-32,11,-25,20,-14],blue?'#a6d3ba':'#ff9e59',2);
  box(-7,-34,4,9,'#f9d099');box(-8,-35,6,2,'#97432b');
  if(time&&scale>.65)for(let i=0;i<3;i++){
    const f=(time*.35+i/3)%1;
    dot(-5+f*8+Math.sin(f*7)*2,-38-18*f,2+f*3,2+f*3,'rgba(255,255,242,'+(.68-f*.68)+')');
  }
  pop();
}
function tower(x,y,z){
  move(x,y,z);shadow(3,1,22);
  dot(0,0,14,5,'#995832');
  poly([-14,0,-9,-55,9,-55,14,0,4,4,-8,3],'#fff4cd');
  poly([3,4,3,-52,10,-54,14,0],'#dbb27f');
  for(const y of [-15,-41]){
    const w=14+y*.09;
    poly([-w,y-9,3,y-7,w,y-9,w+1,y,3,y+3,-w-1,y],'#e6482e');
    poly([3,y-7,w,y-9,w+1,y,3,y+3],'#af3325');
  }
  box(-5,-9,6,12,'#604237');box(-4,-32,4,7,'#315663');
  dot(0,-53,15,5,'#63362e');dot(0,-55,15,4,'#af6139');
  box(-8,-69,16,14,'#fff4a4');
  for(let i=-8;i<=8;i+=8)box(i-1,-69,2,15,'#78452e');
  for(let i=-14;i<=14;i+=7)box(i,-61,1,8,'#59362a');
  line([-14,-61,0,-58,14,-61],'#743e2e',1.5);
  poly([-13,-68,0,-82,13,-68,2,-65],'#ca3624');
  poly([-13,-68,0,-82,-1,-66],'#ff7c34');
  line([0,-80,0,-96],'#79533a',1.5);
  poly([1,-96,18+Math.sin(time*3)*2,-91,1,-87],'#ef4526');
  dot(-4,-63,4,4,'#fff');pop();
}
function windmill(){
  shadow(0,3,22);
  poly([-16,2,-9,-34,10,-34,16,2,5,7,-6,6],'#ffebc2');
  poly([5,7,4,-32,10,-34,16,2],'#c28450');
  poly([-14,-31,0,-48,14,-31,0,-27],'#c53e24');
  box(-4,-7,7,13,'#8a4934');box(6,-18,3,5,'#473f3f');
  move(-2,-27);ctx.rotate(time*.83+.34);
  for(let i=0;i<4;i++){
    ctx.rotate(Math.PI/2);
    poly([0,-8,6,-11,8,-31,0,-31],'#fffbe5');
    line([0,0,0,-33],'#75462b',2);
    for(let j=13;j<31;j+=6)line([0,-j,6,-j],'#c59761',1);
  }
  dot(0,0,4,4,'#713829');dot(-1,-1,2,2,'#ffb346');pop();
}
function farm(x,y,z){
  move(x,y,z);
  poly([-26,0,2,-11,27,-1,0,11],'#bb7634');
  for(let i=0;i<6;i++){
    const a=i*4;
    line([-23+a,-1+a*.4,1+a,-11+a*.4],i%2?'#ffa922':'#ffc336',4);
    line([-23+a,-2+a*.4,1+a,-12+a*.4],'#fff390',1.6);
  }
  pop();
}
function boat(x,y,z){
  move(x,y+Math.sin(x+time*2)*1.5,z);
  dot(0,4,21,4,'#0c637e66');
  line([-21,1,-12,4,4,6,16,4],'#d5ffed',1.5);
  poly([-19,-4,-9,3,8,4,18,-2,1,-1],'#843b22');
  line([-19,-4,-3,-1,18,-2],'#ffce85',2);
  line([1,0,1,-33],'#6a4835',1.6);
  poly([0,-31,-16,-8,0,-5],'#fffadc');
  poly([3,-25,4,-5,15,-6],'#ffb449');
  poly([1,-33,-9,-30,1,-28],'#ec4e29');pop();
}
function ground(t,kind){
  const n=Math.abs(t.q*137+t.r*49);
  move(0,14);poly(hex,'#9a7346');pop();
  move(0,9);poly(hex,'#e4b46a');pop();
  move(0,5);poly(hex,'#69983f');pop();
  poly(hex,['#abd455','#a6ce50','#add65a','#b2d659'][n%4]);
  ctx.save();path(hex);ctx.closePath();ctx.clip();
  for(let i=0;i<20;i++){
    const x=(i*47+n)%122-61,y=(i*i*31+n)%94-47;
    dot(x,y,i%3+1,.9,i%2?'#e4ee7655':'#7ca64077');
  }
  for(const c of ['w','r']){
    if(!t.e.includes(c))continue;
    const river=c==='w';
    for(const [width,color] of river?[[27,'#80ad43'],[24,'#ffe193'],[21,'#c6f5d3'],[18,'#369eae'],[15,'#51cdd0']]:
      [[river||!t.e.includes('w')?15:18,t.e.includes('w')?'#924727':'#bd954a'],[13,'#f4c879'],[9,'#ffe19e']]){
      dot(0,0,width/2,width*.35,color);
      for(let i=0;i<6;i++)if(t.e[i]===c){
        const [x,y]=edge(i+1===6?0:i+1);
        line([0,0,x*1.25,y*1.25],color,width);
      }
    }
    for(let i=0;i<6;i++)if(t.e[i]===c){
      const [x,y]=edge((i+1)%6);
      for(let j=1;j<=3;j++)dot(x*j/4+Math.sin(time+j)*2,y*j/4,river?3:1,1,river?'#ccffef':'#cf9f58');
    }
  }
  if(t.e.includes('r')&&t.e.includes('w')){
    for(let i=-10;i<=10;i+=5)line([i,-6,i,6],'#aa6938',1.4);
    for(const j of [-1,1])line([-14,j*7,14,j*7],'#994829',2);
  }
  pop();
}
// Locate scenery in wedges away from the open mouths.
function props(t){
  const k=D.types[t.id][1],spots=[];
  for(let i=0;i<6;i++)if(t.e[i]==='-'){
    const [x,y]=edge((i+1)%6);spots.push([x*.64,y*.64]);
  }
  const pos=(i,z=1)=>[...spots[i%spots.length],z];
  if(t.id==='terrace'){
    for(const [x,y] of spots)farm(x,y,.78);
    dot(0,0,17,9,'#d4863a');dot(0,-2,17,9,'#ffe4a5');
    dot(0,-3,13,6,'#219cba');dot(0,-5,7,3,'#92f2ee');
    for(const j of [-1,1]){
      line([j*11,-4,j*11,-21],'#814923',3);
      dot(j*4,-11-Math.sin(time*2+j)*2,2,3,'#cafff4');
    }
    poly([-17,-19,0,-32,17,-19,0,-16],'#1d8078');
    poly([-17,-19,0,-32,-3,-17],'#3dbbb1');
    dot(0,-32,2.6,2.6,'#ffe176');
  }else if(t.id==='bazaar'){
    if(spots.length)house(...pos(0,.64),true);
    poly([-23,-2,2,7,24,1,1,-8],'#945028');
    for(const i of [-16,0,16])line([i,1,i,-18],'#804126',2.5);
    for(let j=0;j<6;j++){
      const x=-21+7*j;
      poly([0,-32,x,-13,x+7,-13],j%2?'#fff0ab':'#e95b27');
      dot(x+3.5,-13,3.5,3.6,j%2?'#ebc369':'#bf3a1a');
    }
    line([0,-29,0,-43],'#754722',2);
    poly([0,-43,14,-38,0,-34],'#c73426');
    if(t.e.includes('w')){
      const [x,y]=edge((t.e.indexOf('w')+1)%6);boat(x*.61,y*.62,.56);
    }
  }else if(t.id==='beacon'){
    spots.forEach(([x,y],i)=>tree(x,y,1.05,i%2?3:5));
    move(-14,-18,1.15);facility({work:'tower'});pop();
    line([4,-42,4,-60],'#5f3a26',2);
    poly([4,-60,19,-55,4,-50],'#e34018');
  }else if(k==='town'){
    house(-36,5,.73,true);tower(33,0,.94);tree(37,14,.8);tree(-14,25,.73,1);
  }else if(k==='home'){
    const [a,b]=pos(0);
    house(a,b,.86);house(...pos(2,.75),true);
    tree(...pos(1,.86),1);tree(...pos(3,.75),0);
    if(scale>.55){
      const x=Math.cos(time*1.3+t.q)*9;
      dot(x,2,3,1.6,'#6d472755');box(x-1.6,-3,3.2,5,'#e63c20');dot(x,-5,2,2,'#ffeac1');
    }
  }else if(k==='farm'){
    spots.forEach(([x,y],i)=>i===spots.length-1?house(x,y,.52):farm(x,y,.84));
  }else if(k==='wood'){
    spots.forEach(([x,y],i)=>{tree(x-7,y,.92+(i%3)*.12,i);tree(x+7,y+4,.8,i+1)});
    if(t.id==='wood')tree(0,8,1.3);
  }else if(k==='mill'){
    farm(...pos(0,.75));tree(...pos(1,.7));windmill();
  }else if(k==='port'){
    house(...pos(0,.85),true);tree(...pos(1,.8));
    line([-16,-1,-16,-26],'#775535',2);poly([-16,-27,-3,-23,-16,-18],'#ef5029');
    const [x,y]=edge((t.e.indexOf('w')+1)%6);boat(x*.62,y*.62,.53);
  }else{
    dot(0,0,19,12,'#fff5bc');dot(0,0,14,9,'#46c2c3');
    dot(0,0,7,4,'#bdfff2');
    spots.forEach(([x,y],i)=>tree(x,y,.85,5+i));
  }
}
function drawTile(t){ground(t);props(t)}
// Keep the distant town inexpensive to pan. Cache the two layers separately
// so houses can still rise over the far edge of an adjacent tile.
const stamps=new Map();
function layer(t,draw,density){
  if(!density||draw===props&&D.types[t.id][1]==='mill')return draw(t);
  const id=draw===ground?'g'+(Math.abs(t.q*137+t.r*49)%4):'p'+t.id;
  const key=density+id+t.e;
  let sprite=stamps.get(key);
  if(!sprite){
    const target=ctx,old=time;
    sprite=new OffscreenCanvas(138*density,172*density);
    ctx=sprite.getContext('2d');
    ctx.setTransform(density,0,0,density,69*density,101*density);
    time=0;draw(t);time=old;ctx=target;
    if(stamps.size>=144)stamps.delete(stamps.keys().next().value);
    stamps.set(key,sprite);
  }
  ctx.drawImage(sprite,-69,-101,138,172);
}
function facility(t){
  if(!t.work)return;
  const tower=t.work==='tower',gate=t.work==='gate';
  const [x,y]=gate&&t.e.includes('w')?edge((t.e.indexOf('w')+1)%6):[22,31];
  move(x*.64,y*.64,1);
  shadow(0,1,15);
  if(tower){
    for(const sign of [-1,1]){
      line([sign*10,2,sign*6,-26],'#703728',3);
      line([sign*9,0,-sign*6,-18],'#d69248',2);
    }
    box(-12,-34,24,14,'#623c2b');box(-9,-33,18,10,'#ffe3a2');
    box(-1,-34,2,13,'#824427');
    poly([-17,-32,0,-47,17,-32,0,-29],'#16656b');
    poly([-17,-32,0,-47,-1,-29],'#39979a');
    line([-14,-19,14,-19],'#ffbc53',3);
    dot(3,-26,3,3,'#fff3a6');
  }else if(gate){
    ctx.rotate(Math.atan2(y,x)-Math.PI/2);
    box(-14,-4,28,8,'#644433');
    for(let i=-12;i<=12;i+=4)box(i,-4,2,8,'#db9848');
    for(const i of [-14,14]){
      box(i-3,-8,6,15,'#89623c');box(i-4,-8,8,4,'#ffde99');
    }
    line([-11,6,-4,8,5,7,10,8],'#fffcc8',2);
  }else{
    box(-12,-19,24,20,'#fff3cd');box(-7,-14,9,15,'#91472c');
    poly([-16,-17,-6,-30,9,-28,16,-17,2,-14],'#bd3320');
    line([10,-17,10,-36],'#80452d',2);
    poly([10,-36,25,-31,10,-27],'#ffc637');
  }
  pop();
}
function surveyLayer(overlay,visible){
  if(!overlay)return;
  const {sites,markers,inspected}=overlay,selected=sites[inspected];
  if(selected){
    for(const loc of sites){
      const pos=xy(loc.t);if(!visible(pos))continue;
      const road=selected.road&&selected.road===loc.road;
      const water=selected.water&&selected.water===loc.water;
      move(...pos);
      if(!road&&!water&&loc!==selected)poly(hex,'#102c3a50');
      for(let i=0;i<6;i++){
        const chan=loc.t.e[i];
        if(!(chan==='r'&&road||chan==='w'&&water))continue;
        const [x,y]=edge((i+1)%6),color=chan==='r'?'#ffdc59':'#7cfcff';
        line([0,0,x,y],'#113e4dde',8);
        line([0,0,x,y],color,4.2);
        if(loc.mouths&(1<<i)){
          dot(x,y,8,8,'#184547');dot(x,y,5.5,5.5,color);
        }
      }
      if(loc===selected){border('#07414c',8,.97);border('#fff6ad',4,.97)}
      pop();
    }
  }
  for(const {i,reason,rescue} of markers){
    const p=xy(sites[i].t);if(!visible(p))continue;
    const warn=!reason&&!rescue,col=warn?'#c73317':rescue?'#bf6a17':'#146f57';
    move(...p);
    if(warn&&scale>.2)border('#ff743d',3+Math.cos(time*3),.9);
    const size=Math.min(2.45,Math.max(.81,1/scale));
    move(0,-6,size);
    if(reason){
      dot(0,-4,8,8,'#fff4cd');dot(0,-4,6.5,6.5,col);
      line([-4,-5,-1,-2,4,-8],'white',2);
    }else{
      const y=-9+Math.sin(time*3+i)*1.5;
      move(0,y);
      poly([-12,-13,12,-13,12,5,0,15,-12,5],'#fffbe2');
      poly([-10,-11,10,-11,10,4,0,12,-10,4],col);
      if(rescue){
        poly([-7,1,7,1,4,5,-4,5],'#fff7c9');
        poly([0,-9,0,0,-6,0,1,-9,6,0,2,0],'#fff7c9');
      }else{
        box(-1.7,-8,3.4,9,'#fff9dc');dot(0,5,2,2,'#fff9dc');
      }
      pop();
    }
    pop();pop();
  }
}
function card(canvas,id,angle,ports){
  ctx=canvas.getContext('2d');time=0;scale=.6;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  move(canvas.width*.5,canvas.height*.56,canvas.width/153);
  drawTile({q:0,r:0,id,e:ports||D.rotate(id,angle)});pop();
}
function frame(canvas,opt){
  const {w,h,dpr,cx,cy,z,s,spots,ghost,focus,menu}=opt;
  scale=z;ctx=canvas.getContext('2d');time=opt.time;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  for(let i=0;i<Math.min(680,w*h/3200);i++){
    const x=(i*391.37+Math.sin(i+time*.35)*9)%w,y=(i*i*77.3)%h;
    const a=4+Math.cos(time*1.2+i)*3;
    dot(x,y,a,1,i%7?'#e9ffe942':'#ffffffb8');
    if(i%7===0)dot(x+6,y+4,2,1,'#ffffffc4');
  }
  move(cx,cy,z);
  const visible=([x,y])=>x*z+cx>-100*z&&x*z+cx<w+100*z&&y*z+cy>-80*z&&y*z+cy<h+115*z;
  const tiles=s.tiles.filter(t=>visible(xy(t)));
  const density=typeof OffscreenCanvas!=='undefined'&&tiles.length>68&&z<1.28?(z*dpr>1?2:1):0;
  const last=s.tiles.at(-1),drop=menu||opt.landing>=1?0:22*(1-opt.landing)**3;
  function position(t){
    const [x,y]=xy(t);move(x,y-(last===t?drop:0));
  }
  for(const [dist,color] of [[37,'#40bcbd'],[27,'#72d4c4'],[19,'#c9f7da'],[14,'#2c9496']]){
    for(const t of tiles){
      const [x,y]=xy(t);move(x,y+12);
      poly(hex.map(v=>v*(1+(dist+Math.sin(time*1.5)*(dist===19?2:0))/70)),color);pop();
    }
  }
  for(const p of spots){
    const v=xy(p);if(!visible(v))continue;
    move(...v);
    poly(hex.map(n=>n*.95),p.match?'#caffc58c':p.auto?'#e7fff743':'#18728a4d');
    border(p.match?'#f2ffd4':'#d6ffff83',1.7,.95);
    if(p.auto){
      dot(0,0,10,10,p.match?'#28675b':'#f6ffdd');
      const c=p.match?'#ffffff':'#278985';
      line([-5,0,5,0],c,2);line([0,-5,0,5],c,2);
    }
    pop();
  }
  if(ghost)tiles.push(ghost);
  tiles.sort((a,b)=>a.r-b.r||a.q-b.q);
  for(const t of tiles){
    position(t);
    if(t===ghost)ctx.globalAlpha=.86;
    layer(t,ground,density);
    pop();
  }
  for(const t of tiles){
    position(t);
    if(t===ghost)ctx.globalAlpha=.86;
    layer(t,props,density);facility(t);pop();
  }
  surveyLayer(opt.overlay,visible);
  if(!menu&&opt.landing<1){
    move(...xy(last));ctx.globalAlpha=1-opt.landing;
    border('#fffbc5',4,1+opt.landing*.16);pop();
  }
  if(focus){
    move(...xy(focus));
    border(ghost?'#22514d':'#a84026',7,.97);border(ghost?'#fffcac':'#ff9365',4,.97);pop();
  }
  if(menu){
    boat(-207+Math.sin(time*.22)*18,174,1.36);boat(235,-137,.85);boat(293,116,1.12);
  }
  pop();
  if(!menu){
    function atSea(x,y,k){
      if(!tiles.some(t=>{
        const [a,b]=xy(t);return Math.abs(a*z+cx-x)<98*z+20&&Math.abs(b*z+cy-y)<100*z+28;
      }))boat(x,y,k);
    }
    atSea(w*.85+Math.sin(time*.16)*w*.065,h*.16,.83);
    atSea(w*.11+Math.sin(time*.23)*36,h*.72,.66);
  }
  for(let i=0;i<4;i++){
    const x=(time*17+i*31)%(w+160)-80,y=h*.19+Math.sin(i+time*.6)*12+i*8;
    const a=Math.cos(time*4+i)*4;
    line([x-9,y-a,x-4,y-2,x,y+1,x+4,y-2,x+9,y-a],'#ffffffcc',2);
  }
}
window.DeltaArt={xy,hit,frame,card};
})();
