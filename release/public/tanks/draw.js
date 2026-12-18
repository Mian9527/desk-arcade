'use strict';
const TankArt=(()=>{
 const U=ToyWorld,{W,H,T,N,M,team,cars,maps,items}=U,PI=Math.PI,TAU=2*PI;
 const main=document.querySelector('#world'),ctx=main.getContext('2d',{alpha:false});
 const atlas=new Image();atlas.src='art/blocks.webp';
 const source=[[40,36,375,385],[438,37,380,380],[832,34,383,384],[37,437,386,379],[432,434,390,386],[834,434,380,366],[40,834,378,379],[431,827,394,383],[829,826,388,389]];
 const noMotion=matchMedia('(prefers-reduced-motion:reduce)');
 let c=ctx,ground=null,map=-1,effects=[],labels=[],marks=[],clock=0,shake=0,damage=0;
 let poses=[],trails=[],recoil=[0,0,0,0],flashes=[0,0,0,0],lastEvent=0;
 function rect(x,y,w,h,r,fill,stroke='',width=1){
   c.beginPath();c.roundRect(x,y,w,h,r);
   if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 }
 function circle(x,y,r,fill,stroke='',width=1){
   c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function line(x,y,x2,y2,col,w=1){
   c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=w;c.strokeStyle=col;c.stroke();
 }
 function poly(points,fill){
   c.fillStyle=fill;c.beginPath();
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.closePath();c.fill();
 }
 function star(x,y,r,col,arms=5,a=-PI/2){
   const pts=[];for(let i=0;i<arms*2;i++){const b=a+i*PI/arms,d=r*(i%2?.45:1);pts.push(x+Math.cos(b)*d,y+Math.sin(b)*d)}
   poly(pts,col);
 }
 function grad(y,h,...cols){
   const g=c.createLinearGradient(0,y,0,y+h);cols.forEach((s,i)=>g.addColorStop(i/(cols.length-1),s));return g;
 }
 function text(s,x,y,size,col,edge='#0b2040',limit=180){
   c.font='900 '+size+'px "Microsoft YaHei", sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
   if(edge){c.lineWidth=size*.23;c.strokeStyle=edge;c.strokeText(s,x,y,limit)}
   c.fillStyle=col;c.fillText(s,x,y,limit);
 }
 function tile(n,x,y,w){
   if(!atlas.naturalWidth)return;
   const [sx,sy,sw,sh]=source[n],k=atlas.naturalWidth/1254;
   c.drawImage(atlas,sx*k,sy*k,sw*k,sh*k,x-w*.5,y-w*.5,w,w);
 }
 function token(k,x,y,w){
   c.save();c.translate(x,y);c.scale(w/40,w/40);
   if(k<=2)tile(6+k,0,0,40);
   else{
     circle(0,1,19,'#321952','#311b5a',2);
     circle(0,-1,17,grad(-18,34,items[k].color,k===3?'#e02278':'#6b31d3'),'#fff5f8',1.7);
     if(k===3){for(const v of [-9,0,9]){line(v*.28,9,v,v===0?-11:-6,'#fff',3);circle(v,v===0?-10:-6,3.6,'white')}}
     else{line(-9,9,0,-9,'#fff',3);line(0,-9,10,6,'#fff',3);line(-9,-11,8,-11,'#fff',2);circle(9,6,4,'white')}
   }c.restore();
 }
 function tank(i,x,y,dir,a,run=0,back=0,light=0){
   const col=cars[i],ink='#0c2344';
   c.save();c.translate(x,y);c.lineJoin='round';c.lineCap='round';
   c.save();c.translate(1.4,3.6);c.rotate(dir);rect(-22,-18,44,36,9,'#04152774');c.restore();
   c.save();c.rotate(dir);
   for(const side of [-1,1]){
     const ty=side*14;
     rect(-22,ty-5.4,44,10.8,4,'#102341','#061529',1.5);
     rect(-20,ty-3.7,40,7.4,3,grad(ty-3.7,7,'#657794','#253650'));
     for(let k=0;k<7;k++){
       const px=-19+(k*5.6+run%5.6)%39;
       line(px,ty-3.8,px,ty+3.8,'#0b1b32',1.8);line(px+1,ty-3.1,px+1,ty+1.6,'#8d9baf',.64);
     }
   }
   rect(-19,-14.5,39,29,7,grad(-14,29,col.a,col.b,col.c),ink,1.6);
   rect(-17,-13,31,23,6,null,'#ffffff83',1.2);
   rect(-16,-3.5,34,7,2,'#fff8da');
   for(const sign of [-1,1]){
     const yy=sign*9;rect(13.6,yy-3.2,6.2,6.4,2.4,'#81381b');
     rect(14.5,yy-2.3,4.3,4.6,1.6,'#ffed81');rect(16,yy-1.6,2.6,2.5,1,'#fffce7');
     rect(-19,yy-2.6,4.6,5.2,1.2,'#d0452b','#5b2231',1);line(-17,yy-1.6,-17,yy+1.6,'#ffbb73',1);
   }
   rect(-16,-6,7,12,1.8,col.c);
   for(let v=-4;v<=4;v+=2)line(-14,v,-10,v,ink,.85);
   c.restore();
   c.save();c.rotate(a);
   circle(-1,1.3,15,'#08183277');
   const q=-back*5;
   rect(q+9,-5.5,21,11,3,grad(-5,10,'#fff19a','#ffc834','#b35619'),ink,1.75);
   rect(q+22,-7.5,10.5,15,3,grad(-7,14,col.a,col.b,col.c),ink,1.5);
   rect(q+29,-6,4,12,2.2,'#ffc841',ink,1.1);
   line(q+13,-2.7,q+20,-2.7,'#fffbb3',1.6);line(q+24,-5.6,q+29,-5.6,'#d3f9ff',1.2);
   rect(-14,-13.5,28,27,9,grad(-14,27,col.a,col.b,col.c),ink,1.7);
   rect(-12.4,-12.5,24.6,20.2,7.8,null,'#ffffff88',1.3);
   rect(5,-10,8.5,20,3.8,'#0a1e3b','#182b4e',1);
   for(const sign of [-1,1])line(8.2,sign*6.6,10.3,sign*3.9,col.face,2.55);
   circle(-4,0,7.1,col.c,'#ffffff40',1.4);
   star(-4,0,6.2,'#fff7c9',5);
   if(light>0)rect(-14,-13,28,26,8,'#fff3c59f');
   c.restore();c.restore();
 }
 function drawIcons(root){
   const prev=c;
   for(const el of root.querySelectorAll('canvas[data-car],canvas[data-item]')){
     c=el.getContext('2d');c.save();c.clearRect(0,0,el.width,el.height);
     c.translate(el.width/2,el.height/2);c.scale(el.width/73,el.width/73);
     if(el.dataset.car!==undefined)tank(Number(el.dataset.car),-3,3,-.45,-.75,2);
     else token(Number(el.dataset.item),0,0,68);
     c.restore();
   }c=prev;
 }
 function bake(id){
   const t=maps[id];map=id;
   const bg=document.createElement('canvas');bg.width=main.width;bg.height=main.height;ground=bg;
   c=bg.getContext('2d');c.scale(bg.width/W,bg.height/H);
   const seed=i=>Math.abs(Math.sin(7223.11*i+13.1)*483.78)%1;
   c.fillStyle=t.shade;c.fillRect(0,0,W,H);
   for(let j=0;j<M;j++)for(let i=0;i<N;i++){
     const v=i+j*N,x=i*T,y=j*T;
     const path=i===1||i===N-2||j===1||j===M-2||i===11||i===12||j===6||j===7;
     c.fillStyle=path?t.path:t.ground;c.fillRect(x,y,T,T);
     if((i+j)%2===0){c.fillStyle=id===2?'#032a431d':'#fff9c212';c.fillRect(x,y,T,T)}
     if(id===2){
       rect(x+.7,y+.7,T-1.4,T-1.4,3,null,'#04274433',1.3);circle(x+6,y+6,1.7,'#36556a8a');circle(x+42,y+42,1.7,'#36556a8a');
     }else for(let n=0;n<6;n++){
       const ex=x+seed(v*8+n)*43,ey=y+seed(4*v+n)*44;
       if(path||id===1)circle(ex,ey,1+seed(v+n)*2.2,n%2?'#b55c1c27':'#fff7c64b');
       else{
         line(ex,ey,ex-2.1,ey-2,'#34763d68',1.5);line(ex,ey,ex+1.5,ey-4,'#328d3d65',1.5);
         if(seed(v*10+n)>.94)star(ex,ey,4.7,'#fff2ad');
       }
     }
   }
   circle(W/2,H/2,85,'#fff3ca24','#ffffff4a',3);circle(W/2,H/2,73,null,'#fff6c594',2);
   star(W/2,H/2,51,'#fff9d87d');
   for(const y of [0,H-6])rect(0,y,W,6,0,t.edge);
   for(const x of [0,W-6])rect(x,0,6,H,0,t.edge);
   c=ctx;
 }
 function reset(){
   clock=0;shake=damage=lastEvent=0;effects=[];poses=[];marks=[];labels=[];trails=[];
   recoil.fill(0);flashes.fill(0);
 }
 function burst(e,col,n,speed){
   if(noMotion.matches)n=Math.min(n,5);
   for(let i=0;i<n;i++){
     const a=Math.random()*TAU,v=speed*(.2+Math.random()*.84);
     effects.push({x:e.x,y:e.y,dx:Math.cos(a)*v,dy:Math.sin(a)*v-25,life:.2+Math.random()*.3,birth:clock,r:2+Math.random()*6,col:i%3?col:'#fff5bc',flake:i%3===0});
   }
 }
 function splash(e,col,r){
   const dots=Array.from({length:9},()=>[Math.random()*TAU,Math.random()*r*1.53,r*(.11+Math.random()*.22)]);
   marks.push({x:e.x,y:e.y,col,t:clock,r,dots});if(marks.length>95)marks.shift();
 }
 function events(f,me,notify){
   for(const e of f.events){
     if(e.id<=lastEvent)continue;lastEvent=e.id;
     const col=cars[e.by??e.seat??0].b;
     if(e.type==='fire'){
       recoil[e.seat]=1;
       burst({x:e.x+Math.cos(e.a)*28,y:e.y+Math.sin(e.a)*28},'#ffda54',5,75);
     }
     if(e.type==='hit'){
       burst(e,col,9,104);flashes[e.seat]=1;
       splash(e,col,10);labels.push({x:e.x,y:e.y-27,text:'−'+e.n,col:'#fff4d2',birth:clock});
       if(e.seat===me){damage=.27;shake=.12}
     }
     if(e.type==='pop'){burst(e,col,31,242);splash(e,col,32);shake=e.seat===me?.35:.13}
     if(e.type==='splash'||e.type==='bounce'){burst(e,col,7,112);splash(e,col,9)}
     if(e.type==='crate')burst(e,'#eb8b22',16,173);
     if(e.type==='loot'){
       burst(e,items[e.kind].color,12,153);
       labels.push({x:e.x,y:e.y-30,text:items[e.kind].name,col:'#fff9ab',birth:clock});
     }
     if(e.type==='dash'||e.type==='block'||e.type==='return')burst(e,'#a9efff',12,138);
     notify(e);
   }
 }
 function rotate(a,b,f){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f}
 function draw(room,f,aim,dt){
   if(!ground||room.opts.map!==map)bake(room.opts.map);
   clock+=dt;c=ctx;c.save();
   c.scale(main.width/W,main.height/H);c.lineJoin='round';c.lineCap='round';
   shake=Math.max(0,shake-dt);damage=Math.max(0,damage-dt);
   if(shake&&!noMotion.matches)c.translate(Math.sin(clock*155)*shake*8,Math.cos(clock*133)*shake*8);
   c.drawImage(ground,0,0,W,H);
   const me=room.you,follow=1-Math.exp(-dt*21);
   marks=marks.filter(m=>clock-m.t<12);
   for(const m of marks){
     c.globalAlpha=Math.min(.58,(12-clock+m.t)*.17);circle(m.x,m.y,m.r,m.col);
     for(const [a,len,r] of m.dots)circle(m.x+Math.sin(a)*len,m.y+Math.cos(a)*len,r,m.col);
   }
   c.globalAlpha=1;
   trails=trails.filter(m=>clock-m.t<1.5);
   for(const t of trails){
     c.save();c.translate(t.x,t.y);c.rotate(t.d);c.globalAlpha=.22*(1-(clock-t.t)/1.5);
     for(const y of [-14,14])rect(-5,y-3.5,7,7,1,'#102336');c.restore();
   }
   const bushes=[];
   for(let i=0;i<f.tiles.length;i++){
     const v=f.tiles[i];if(v==='.')continue;
     const {x,y}=U.center(i);
     if(v==='g'){bushes.push([x,y]);continue}
     const type={b:0,X:1,'>':3,'~':4}[v];
     if(type<=1)rect(x-22,y-18,46,46,6,'#10253862');
     tile(type,x,y,type<=1?49:48);
     if(v==='>'){
       c.globalAlpha=.18+.12*Math.sin(clock*7);rect(x-22,y-22,44,44,8,'#fffde0');c.globalAlpha=1;
     }else if(v==='~'){
       c.globalAlpha=.68;star(x+13*Math.sin(i+clock),y-6,4+Math.sin(clock*3), '#f7ffff',4);c.globalAlpha=1;
     }
   }
   for(const [id,x,y,k,life] of f.drops){
     if(life<3&&life% .5<.18)continue;
     circle(x,y,23,items[k].color+'5c','#fffcca',1.8);
     token(k,x,y+Math.sin(clock*4+id)*2.5,35);
   }
   for(const p of f.players){
     const i=p.i;
     if(p.x<0||!p.hp){poses[i]=null;continue}
     if(!poses[i]||U.dist(poses[i],p)>105)poses[i]={x:p.x,y:p.y,a:p.a,dir:p.dir,t:0};
     const b=poses[i],travel=U.dist(b,p),fac=i===me?Math.min(1,follow*1.8):follow;
     b.t+=travel*fac;b.x+=(p.x-b.x)*fac;b.y+=(p.y-b.y)*fac;
     b.dir=rotate(b.dir,p.dir,Math.min(1,follow*1.42));
     b.a=i===me&&aim!==null?aim:rotate(b.a,p.a,Math.min(1,follow*1.8));
     if(travel>2.5&&clock-(b.last||0)>.065){trails.push({x:b.x,y:b.y,d:b.dir,t:clock});b.last=clock}
     const x=b.x,y=b.y,allegiance=team(i,room.opts.mode),ally=allegiance===team(me,room.opts.mode);
     if(i===me||room.opts.mode==='duo'){
       const color=i===me?'#fff7b9':ally?'#84fcff':'#fc6c6a';
       circle(x,y,28,'', '#17375780',5);circle(x,y,28,'',color,2.5);
     }
     if(p.dash||p.boost){
       c.save();c.translate(x,y);c.rotate(b.dir);
       for(const h of [-11,11]){poly([-15,h-5,-36-8*Math.random(),h,-15,h+5],'#ff8b24');line(-17,h,-30,h,'#ffeda1',4)}
       c.restore();
     }
     if(i===me&&aim!==null){
       c.save();c.translate(x,y);c.rotate(b.a);
       c.setLineDash([5,8]);line(36,0,104,0,'#0b18384d',4);line(36,0,104,0,'#fffcd4d9',2);c.restore();
     }
     if(p.hidden)c.globalAlpha=.74;
     tank(i,x,y,b.dir,b.a,b.t,recoil[i],flashes[i]);c.globalAlpha=1;
     recoil[i]=Math.max(0,recoil[i]-dt*8);flashes[i]=Math.max(0,flashes[i]-dt*9);
     if(p.guard||p.shield){
       circle(x,y,31,p.shield?'#5ad6ff45':'#ffffff20',p.shield?'#bcffff':'#fff6be',2.7);
       circle(x-14,y-18,4,'#fff9');circle(x-7,y-23,2,'#fff9');
     }
   }
   for(const [x,y] of bushes){
     c.globalAlpha=poses.some(b=>b&&Math.hypot(b.x-x,b.y-y)<44)?.42:1;
     tile(2,x,y,53);
   }
   c.globalAlpha=1;
   for(const [,x,y,k,dx,dy,b] of f.shots){
     const col=cars[k];
     line(x,y,x-dx*.051,y-dy*.051,col.b+'8d',9);
     circle(x,y,8.8,col.b,'#112244',1.4);circle(x-1,y-1,6.6,col.a,b?'#fffa85':'#efffff',1.4);
     circle(x-3,y-3,2.6,'white');
   }
   for(const p of f.players){
     const b=poses[p.i];if(!b)continue;
     const {x,y}=b,i=p.i,t=team(i,room.opts.mode);
     const color=room.opts.mode==='duo'?(t===0?'#88ecff':'#ffbe7d'):cars[i].a;
     const h=y<55?y+52:y-42,cx=U.clamp(x,49,W-49);
     const name=(i===me?'我 · ':'')+room.members[i].name;
     text(name,cx,h,14,i===me?'#fff294':color,'#051b30',95);
     rect(cx-23,h+10,46,7,3,'#0a1e33');rect(cx-21,h+11.5,42*p.hp/100,4,2,p.hp>34?'#7bfa74':'#ff6d51');
     if(i===me)poly([x-6,y-24,x+6,y-24,x,y-17],'#fff06c');
   }
   effects=effects.filter(e=>clock-e.birth<e.life);
   for(const e of effects){
     const t=clock-e.birth;
     c.globalAlpha=1-t/e.life;const x=e.x+e.dx*t,y=e.y+e.dy*t+150*t*t;
     if(e.flake)star(x,y,e.r,e.col,4,t*6);else circle(x,y,e.r,e.col);
   }
   labels=labels.filter(v=>clock-v.birth<.64);
   for(const v of labels){
     const t=clock-v.birth;c.globalAlpha=Math.min(1,(.64-t)*4);text(v.text,v.x,Math.max(15,v.y-t*58),18,v.col);
   }
   if(damage&&!noMotion.matches){c.globalAlpha=damage*.42;c.fillStyle='#ff4939';c.fillRect(0,0,W,H)}
   c.restore();
 }
 return {drawIcons,draw,events,reset};
})();