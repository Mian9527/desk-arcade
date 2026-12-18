'use strict';
// Extended weapon and enemy patterns use the same fixed-step simulation,
// including telegraphed fields, hitboxes and checkpointable timers.
function VaultPatterns(api){
 const {PI,TAU,W,H,offset,angle,dist,nearest,rand,pick,clamp,confine,charge,ring,enemyShot,spawn,edge,field,shot,hit,areaHit,arc,effect,event,clearNear,talents,D,rules}=api;
 function attack(g,w,m,a,d,r,s,awake){
   const p=g.p,c=w.color,n=g.attacks;
   const blast=(o,radius,delay,factor,extras={})=>field(g,'blast',o,radius,delay,.13,d*factor,c,{friendly:true,...extras});
   switch(w.id){
     case 'scythe':
       for(const e of g.mobs)if(dist(e,p)<r+e.r)hit(g,e,d,{knock:dist(e,p)>110?-265:35});
       for(const dir of [a,a+PI])effect(g,'slash',p,r,c,.31,{angle:dir});
       if(awake)blast(p,r,.26,.66,{inner:69});
       break;
     case 'aegis':{
       const blocked=clearNear(g,r);
       areaHit(g,p,r,d,{knock:201});effect(g,'pulse',p,r,c,.32,{heavy:true});
       if(awake)for(let i=0;i<blocked;i++)talents.homing(g,offset(p,i*2.4,38),m,a,32,c);
       if(awake)blast(m,58,.16,.31);
       break;
     }
     case 'fan':{
       for(let i=-1;i<=1;i++){
         const target=awake&&i?(nearest(g,p,r,[m.id])||m):null;
         shot(g,'feather',offset(p,a+i*.97,27),a+i*.23,601,12,1.61,d,c,{burn:7,seek:target?.id});
       }
       break;
     }
     case 'shuriken':
       shot(g,'rotor',p,a,648,14,2.2,d,c,{jumps:2,splinter:awake,weaponArt:w.icon});break;
     case 'tide':{
       const len=Math.min(dist(p,m),r);
       for(let i=-1;i<=1;i++){
         const center=offset(p,a,len+i*83*s);
         blast(center,108*s,.17+i*.09,1,{knock:75,push:a});
         if(awake)blast(center,105*s,.65-i*.09,.47,{knock:55,push:a+PI});
       }break;
     }
     case 'void':
       field(g,'vortex',m,150*s,0,1.17,d,c,{period:.35,friendly:true,pull:259});
       if(awake)blast(m,121*s,1.18,1.25);
       break;
     case 'drake':{
       const head=offset(p,g.time*1.7,65);
       arc(g,head,m,awake?5:3,d,c);
       if(awake)hit(g,m,4,{burn:7});
       break;
     }
     case 'hive':
       for(let i=-1;i<=1;i++)talents.homing(g,offset(p,a+i*1.05,53),m,a,d,c,{skin:19,honey:awake});
       break;
     case 'tesla':
       field(g,'turret',p,780,0,2.43,d,c,{period:.51,friendly:true,beams:awake?2:1,weaponArt:w.icon});
       break;
     case 'squirrel':
       for(const v of awake?[a,a+PI]:[a])shot(g,'roller',p,v,445,17,2.18,d,c,{bounces:4,pierce:99,weaponArt:w.icon});
       break;
     case 'walker':{
       for(const side of awake&&n%3===0?[-1,1]:[n%2?1:-1]){
         const o={x:p.x+side*43,y:p.y+16};
         talents.beam(g,o,angle(o,m),19*s,d,c);
       }break;
     }
     case 'hourglass':
       if(awake)blast(m,125*s,.02,.24,{ice:1.3});
       field(g,'mine',m,139*s,.44,.22,d,c,{friendly:true,ice:.75,weaponArt:w.icon});
       break;
     case 'kite':
       for(let i=-2;i<=2;i++)blast(offset(m,a+PI/2,i*60),s*(awake?115:81),.09+(i+2)*.083,.89,{knock:55});
       effect(g,'fly',m,54,c,.63,{angle:a+PI/2,weaponArt:w.icon});
       break;
     case 'drum':{
       const accent=n%4===0;
       areaHit(g,p,r,d*(accent?1.96:1),{knock:accent?275:30,ice:awake&&accent?.83:0});
       effect(g,'pulse',p,r,c,.44,{heavy:accent});
       if(awake&&accent)blast(p,r,.32,1);
       break;
     }
     case 'zither':
       for(let i=-1;i<=1;i++){
         const o=offset(p,a+PI/2,i*36);
         talents.beam(g,o,a,24*s,d,c);
         if(awake&&n%3===0)talents.beam(g,offset(m,a,i*36),a+PI/2,24*s,d,c);
       }break;
     case 'flute':{
       const seen=[];
       for(let i=0;i<3;i++){
         const target=nearest(g,p,r,seen)||m;seen.push(target.id);
         shot(g,'note',offset(p,a+PI*(i+1)/2,32),a,517,10,1.9,d,c,{seek:target.id,blossom:awake,delay:i*.077});
       }break;
     }
     case 'pipa':
       for(let i=-3;i<=3;i++){
         const repeat=awake&&n%2===0;
         shot(g,repeat?'moon':'petal',p,a+i*.143,610,11,1.81,d,c,repeat?{pierce:88,turn:.59}:{});
       }break;
     case 'chime':
       for(const side of [-1,1])blast(offset(m,a+PI/2,side*38),106*s,side<0?.085:.31,1,{ice:awake&&side>0?.82:0,clean:awake&&side>0});
       break;
   }
 }
 function art(g,group,n,c){
   const p=g.p;
   if(group==='机关'&&n===0){
     for(let j=0;j<3;j++){
       const o=offset(p,j*TAU/3,122);confine(g,o,15);
       field(g,'turret',o,825,0,3.14,22,c,{friendly:true,period:.49,beams:1,weaponArt:D.weapons.tesla.icon});
     }
   }
   if(group==='音律'&&n<4){
     areaHit(g,p,1510,49,{ice:n===3?1.3:0,knock:39});clearNear(g,204);
     effect(g,'pulse',p,535,c,.62,{heavy:n===3});effect(g,'pulse',p,195,'#ffebb0',.46);
   }
 }
 function fieldTick(g,f){
   if(f.clean)clearNear(g,f.r,f);
   if(f.kind==='turret'){
     const ids=[];
     for(let i=0;i<f.beams;i++){
       const m=nearest(g,f,f.r,ids)||nearest(g,f,f.r);
       if(m){ids.push(m.id);arc(g,f,m,1,f.damage*(i?.57:1),f.color)}
     }
   }else if(f.inner||f.push!==undefined){
     for(const m of g.mobs){
       const d=dist(f,m);
       if(d>f.r+m.r||d<(f.inner||0)-m.r)continue;
       hit(g,m,f.damage,{knock:f.knock,from:f.push===undefined?f:offset(m,f.push+PI,43)});
     }
     effect(g,'pulse',f,f.r,f.color,.25);
   }else return false;
   return true;
 }
 function impact(g,s,m){
   if(s.blossom)field(g,'blast',m,71,0,.16,11,s.color,{friendly:true});
   if(s.honey){m.slow=1.04;effect(g,'pulse',m,26,'#ffc958')}
   if(s.kind!=='rotor')return false;
   const next=s.jumps>0&&nearest(g,m,421,s.hit);
   if(next){s.jumps--;s.seek=next.id;return true}
   if(s.splinter)for(let i=0;i<4;i++)shot(g,'shard',m,PI/2*i,447,9,.71,s.damage*.7,s.color,{hit:[m.id]});
   return false;
 }
 function bounce(g,s){
   if(!s.bounces)return;
   const [top,bottom]=g.limit;
   if(s.x<33||s.x>967||s.y<top||s.y>bottom){
     if(s.x<33||s.x>967)s.vx*=-1;
     if(s.y<top||s.y>bottom)s.vy*=-1;
     s.x=clamp(s.x,33,967);s.y=clamp(s.y,top,bottom);
     s.hit=[];s.bounces--;effect(g,'pulse',s,29,s.color,.16);
   }
 }
 function warningRing(g,o,r,wait,damage,c,width=33){
   field(g,'wave',o,r,wait,.33,damage,c,{inner:Math.max(0,r-width)});
 }
 function hazard(g,id,p,c){
   const a=rand(g)*TAU;
   switch(id){
     case 'reef':{
       const sign=rand(g)<.5?1:-1,gap=1+Math.floor(rand(g)*4);
       for(let j=0;j<6;j++)if(j!==gap)field(g,'bubble',{x:clamp(p.x,130,870),y:97+j*84},39,1,.98,11,c,{vx:sign*142});break;
     }
     case 'wax':
       for(let i=0;i<6;i++)field(g,'honey',offset(p,i*PI/3,112),47,.89,1.57,9,c);
       field(g,'honey',p,65,1.39,.65,10,c);break;
     case 'bamboo':
       for(const sign of [-1,1])for(let i=-1;i<=1;i++)field(g,'line',{x:p.x+183*i,y:p.y},16,sign===1?.92:1.65,.29,11,c,{angle:sign*1.14});
       break;
     case 'archive':
       for(let i=0;i<2;i++)field(g,'beam',{x:260+480*i,y:300},10,1.21,2.3,9,c,{angle:PI/2,turn:i?-1.14:1.14});
       break;
     case 'astral':
       for(let i=-3;i<=3;i++)field(g,'comet',offset(p,a,98*i),58,1.15+i*.13,.39,12,c);break;
     case 'feast':
       for(let j=0;j<2;j++)for(let i=0;i<6;i++)field(g,'bloom',offset(p,a+i*PI/3+j*.51,70+j*114),43,1.02+j*.54,.32,10,c);
       break;
     case 'marsh':
       for(let i=0;i<4;i++)warningRing(g,p,64+i*57,1+i*.41,10,c);break;
     case 'chapel':
       for(let j=0;j<2;j++)for(let i=-1;i<=1;i++)field(g,'line',{x:p.x+204*i,y:p.y+151*i},17,1.35,.45,11,c,{angle:j*PI/2});break;
   }
 }
 // At higher tiers the vault marks the space ahead of the adventurer.
 // Every attack shows its full footprint before it can cause damage.
 function pressure(g){
   if(g.cool.pressure>0||!g.mobs.length)return;
   const p=g.p,z=g.difficulty,m=g.mobs.find(e=>e.boss);
   if(z===1&&!m&&g.floor<3)return;
   const a=p.moving?Math.atan2(p.ay,p.ax):g.time;
   const origin=offset(p,a,p.moving?(z===1?124:106):0);confine(g,origin,28);
   if(z===1){
     field(g,'stone',origin,98,.98,.38,11,'#f39367');
     if(m){const ahead=offset(origin,a,127);confine(g,ahead,36);field(g,'stone',ahead,82,1.35,.34,11,'#f39367')}
   }
   if(z===2){
     field(g,'line',origin,27,.96,.5,12,'#ff8c62',{angle:a});
     if(m||g.floor>5)field(g,'comet',origin,79,1.12,.48,12,'#ff6a65');
   }
   if(z===3){
     const count=m?3:2;
     for(let j=0;j<count;j++)field(g,'line',origin,25,.91+.115*j,.38,12,'#ff7176',{angle:a+j*PI/count});
     warningRing(g,origin,169,1.3,12,'#ff9f4b',49);
   }
   g.cool.pressure=(z===1?5.15:z===2?4.7:3.83)*(m?.89:1);
 }
 function modifier(g){
   if(g.cool.mod>0)return;
   if(g.affix==='meteor')field(g,'comet',g.p,85,1,.42,11,'#ff9262');
   if(g.affix==='arrows'){
     const start={x:rand(g)<.5?24:976,y:130+rand(g)*330};
     for(let i=-1;i<=1;i++)enemyShot(g,start,angle(start,g.p)+i*.22,178,10,8,'#ffc56f');
   }
   g.cool.mod=4;
 }
 function ally(g,m,check){
   let best=null,range=290;
   for(const n of g.mobs){
     if(n===m||n.birth>0||n.boss||n.hp<=0||!check(n))continue;
     const d=dist(n,m);if(d<range){best=n;range=d}
   }return best;
 }
 function support(g,m){
   const heal=m.kind==='bloom',target=ally(g,m,n=>heal?n.hp<n.max:!(n.ward>0));
   if(!target)return;
   if(heal)target.hp=Math.min(target.max,target.hp+Math.ceil(target.max*.22));
   else target.ward=2.4;
   const color=heal?'#88f794':'#c992ff';
   effect(g,'zap',m,0,color,.38,{x2:target.x,y2:target.y});
   effect(g,'pulse',target,40,color,.29);m.cd=heal?3.5:4;
 }
 function mob(g,m,a,d,time,dir,v){
   const {p}=g,k=m.kind,c=D.foes[k][6],side=Math.sin(m.spin)>0?1:-1;
   const space=r=>{if(d<r)dir+=side*(d<.6*r?1.98:1.42)};
   const fire=(angle,speed=182,damage=9,r=8)=>enemyShot(g,m,angle,speed,damage,r,c);
   const fan=(count,step,speed)=>{for(let j=0;j<count;j++)fire(a+(j-(count-1)*.5)*step,speed)};
   switch(k){
     case 'crab':
       dir+=.76*Math.sin(time*2.45);if(m.cd<=0){m.ward=1.12;m.cd=3.42}if(m.ward>0)v*=.58;break;
     case 'bee':
       dir+=1.1*side*Math.sin(time*3);if(m.cd<=0&&d<282){charge(m,p,566,.54);m.cd=3.4}break;
     case 'hare':case 'worm':{
       const leap=k==='hare';v*=leap?1+.6*Math.cos(time*5):.77;
       if(m.cd<=0&&d<425){
         m.jump={x:p.x,y:p.y,startX:m.x,startY:m.y,wait:leap?.81:1.19};
         m.jump.left=m.jump.wait;m.cd=leap?3.82:4.32;
         field(g,leap?'leap':'worm',p,leap?51:63,m.jump.wait,.28,leap?8:13,c,{owner:m.id});
       }break;
     }
     case 'mimic':v*=d>273?.45:1.33;if(d<230&&m.cd<=0){charge(m,p,395,.45);m.cd=2.25}break;
     case 'skull':space(262);if(m.cd<=0){fan(2,.31,199);m.cd=2.37}break;
     case 'hog':if(m.cd<=0){ring(g,m,8,time,137,8,7,c);m.cd=3.25}if(m.cd>2.6)v=0;break;
     case 'jelly':dir+=.53*Math.cos(time*2.6);if(m.cd<=0){field(g,'bubble',m,64,1.19,1.21,8,c);m.cd=2.37}break;
     case 'panda':space(156);if(m.cd<=0){fan(3,.29,244);m.cd=2.57}break;
     case 'giant':if(m.cd<=0){field(g,'stone',p,78,1.04,.27,13,c);m.cd=3.1}break;
     case 'sage':space(298);if(m.cd<=0){fan(4,.36,146);m.cd=2.8}break;
     case 'bloom':case 'sprite':
       space(k==='bloom'?185:217);if(m.cd<=0){support(g,m);if(m.cd<=0)m.cd=.33}break;
     case 'wolf':if(m.cd<=0&&d>145){charge(m,p,635,.62);m.cd=3.4}break;
     case 'mare':
       dir+=.78*side;v*=1+.38*Math.sin(time*3);
       if(m.cd<=0){field(g,'trace',m,39,.64,1.74,9,c);m.cd=.89}break;
     case 'clock':
       if(m.cd<=0){
         for(const n of g.mobs)if(!n.boss&&dist(n,m)<214)n.haste=2;
         effect(g,'pulse',m,214,c,.44);m.cd=4.33;
       }break;
     case 'pot':space(197);if(m.cd<=0){field(g,'pool',p,108,1,2.47,8,c);m.cd=3.52}break;
     case 'lantern':dir+=Math.sin(time*3)*1.06;v*=1.15;break;
     case 'golem':if(m.cd<=0&&d<385){for(const a of [0,PI/2])field(g,'line',m,17,1.13,.31,12,c,{angle:a});m.cd=4.5}break;
     case 'drummer':
       if(m.cd<=0&&d<241){field(g,'boom',m,90,.94,.32,10,c);warningRing(g,m,155,1.45,11,c,58);m.cd=4.1}break;
   }
   return {dir,v};
 }
 function jump(g,m,dt){
   const j=m.jump;if(!j)return false;
   j.left-=dt;
   const t=1-Math.max(0,j.left)/j.wait;
   m.x=j.startX+(j.x-j.startX)*t;m.y=j.startY+(j.y-j.startY)*t;
   if(j.left<=0){delete m.jump;confine(g,m,m.r)}
   return true;
 }
 function boss(g,m,a,n,z,c){
   const p=g.p,spin=m.spin+n*PI*.2;
   const rays=(center,rotation,count,thickness,delay,duration,step=PI/count)=>{
     for(let j=0;j<count;j++)field(g,'line',center,thickness,delay,duration,13,c,{angle:rotation+j*step});
   };
   const bloom=(o,count,r,reach,delay,kind='thorn')=>{
     for(let j=0;j<count;j++)field(g,kind,offset(o,spin+j*TAU/count,reach),r,delay,.63,12,c);
   };
   switch(m.kind){
     case 'treant':
       if(n%2===0){bloom(p,5+z,51,179,1);bloom(p,4+z,41,95,1.53);field(g,'thorn',p,57,2.1,.63,14,c)}
       else{rays(p,spin,1+z,20,1.14,.5);ring(g,m,7+z,spin,133,10,8,'#acfe76')}
       break;
     case 'emperor':
       if(n%2===0){
         for(const side of [-1,1])for(let i=0;i<3;i++)field(g,'line',{x:p.x+side*(155-i*56),y:p.y},22,.83+i*.31,.28,12,c,{angle:PI/2});
         ring(g,m,8+z,spin,146,11,8,c);
       }else charge(m,p,595,.77);
       break;
     case 'oracle':
       if(n%2===0){rays(p,spin,2+z,19,1.25,.3);rays(p,spin+.39,2+z,18,1.95,.34)}
       else for(let j=-3-z;j<=3+z;j++)enemyShot(g,m,a+j*.273,155+22*(j%3+1),12,10,c);
       break;
     case 'dragon':
       if(n===1||n===3)charge(m,p,707,.85);
       else for(let j=0;j<Math.min(2,z);j++)field(g,'beam',m,15,1.09,2.4,13,c,{angle:a+PI/2*j,turn:(z*.21+.72)*(n===0?1:-1)});
       break;
     case 'phoenix':
       if(n%2===0){for(let j=-2-z;j<=2+z;j++)field(g,'lava',offset(p,a+PI/2,j*89),55,.97+.11*Math.abs(j),1.55,13,c)}
       else{warningRing(g,p,166,.91,14,c,74);ring(g,m,9+z*2,a,176,11,9,c)}break;
     case 'kraken':
       if(n%2===0){field(g,'sand',p,159,1.06,2.68,12,c);bloom(p,3+z,56,224,1.48,'bubble')}
       else{rays(p,spin,1+z,25,1.22,.67);bloom(m,5+z,69,184,1.06,'bubble')}
       break;
     case 'lion':
       if(n===2)charge(m,p,746,.76);
       else if(n===0){ring(g,m,10+z*2,a,160,12,10,c);warningRing(g,m,240,1.3,14,c,59)}
       else{for(let i=-2-z;i<=2+z;i++)field(g,'comet',offset(p,spin,i*80),55,1.1+.11*Math.abs(i),.46,12,c);rays(p,spin+PI/2,2,17,1.62,.24)}break;
   }
 }
 return {attack,art,pressure,fieldTick,bounce,impact,modifier,hazard,mob,jump,boss};
}
if(typeof module!=='undefined')module.exports=VaultPatterns;
