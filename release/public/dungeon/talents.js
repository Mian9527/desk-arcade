'use strict';
// Skills operate on the same state and collision primitives as the base attacks.
// Periodic attacks share the per-run clock so no timers survive pause or reroll.
function VaultTalents(api){
 const {V,PI,TAU,angle,offset,dist,nearest,areaHit,hit,arc,shot,field,heal,effect,chargeStar,clearNear,scale}=api;
 function spray(g,o,num,speed,damage,color,angle=0){
   for(let i=0;i<num;i++)shot(g,'spark',o,angle+TAU*i/num,speed,9,1.65,damage,color,{pierce:3});
 }
 function homing(g,p,m,a,d,c,extra={}){
   shot(g,'spark',p,a,468,9,1.8,d,c,{seek:m.id,...extra});
 }
 function multiplier(g,m){
   const k=g.ability,life=m.hp/m.max;
   let bonus=0;
   if(k.opener&&life===1)bonus+=V(g,'opener')/100;
   if(k.finish&&life<.3)bonus+=V(g,'finish')/100;
   if(k.cull&&(m.boss||m.elite))bonus+=V(g,'cull')/100;
   if(k.brawl&&dist(g.p,m)<=155)bonus+=V(g,'brawl')/100;
   if(k.sniper&&dist(g.p,m)>245)bonus+=V(g,'sniper')/100;
   if(k.combo)bonus+=Math.min(V(g,'combo'),g.combo*2)/100;
   if(k.rend){
     if((m.sunder||0)>=3)bonus+=V(g,'rend')/100;
     else m.sunder=(m.sunder||0)+1;
   }
   if(k.shatter&&m.ice>0)bonus+=V(g,'shatter')/100;
   if(k.overload&&g.ult)bonus+=V(g,'overload')/100;
   if(k.treasure)bonus+=Object.keys(g.gear).length*V(g,'treasure')/100;
   if(k.apex)bonus+=Math.min(5,g.growth.bossKills)*V(g,'apex')/100;
   if((m.elite||m.boss)&&g.gear.charm==='sun')bonus+=.22;
   return bonus;
 }
 function speed(g){
   let bonus=0;
   const k=g.ability;
   if(k.tempo)bonus+=V(g,'tempo')/100*(g.attacks%8);
   if(k.wrath)bonus+=V(g,'wrath')/100*Math.floor(10*(1-g.p.hp/g.p.max));
   if(g.cool.quiver>0)bonus+=V(g,'quiver')/100;
   return bonus;
 }
 function strike(g,m,a){
   const k=g.ability,p=g.p,n=g.attacks;
   if(k.volley&&n%3===0)for(const side of [-1,1])homing(g,offset(p,a+side*PI/2,37),m,a,V(g,'volley'),'#ffd373');
   if(k.crossfire&&n%5===0)for(const side of [-1,1]){
     const o=offset(m,a+side*PI/2,68);
     shot(g,'arrow',o,angle(o,m),672,10,1,V(g,'crossfire'),'#ffba74',{pierce:8});
   }
   if(k.flurry&&n%6===0){
     areaHit(g,p,214,V(g,'flurry'),{knock:390});effect(g,'slash',p,214,'#ffdf8a',.35,{angle:a});effect(g,'slash',p,214,'#ffdf8a',.35,{angle:a+PI});
   }
   if(k.ember&&n%4===0)hit(g,m,31,{burn:V(g,'ember')});
   if(k.fork&&n%5===0){
     const other=nearest(g,p,1000,[m.id]);
     arc(g,p,m,3,V(g,'fork'),'#aef8ff');arc(g,p,other||m,3,V(g,'fork'),'#dfbcff');
   }
 }
 function onHurt(g){
   const p=g.p,k=g.ability;
   if(k.thorns)spray(g,p,8,367,V(g,'thorns'),'#bded68',g.time);
   if(k.retaliate){
     clearNear(g,210);areaHit(g,p,210,28,{ice:V(g,'retaliate')});effect(g,'pulse',p,210,'#8ee7ff',.4);
   }
 }
 function dash(g,phase){
   const k=g.ability,p=g.p;
   if(phase==='begin'){
     if(k.dashfire)field(g,'trail',p,95,0,2.4,V(g,'dashfire'),'#ff8f55',{friendly:true,burn:6,period:.36});
     if(k.quiver)g.cool.quiver=2;
     if(k.battery)chargeStar(g,V(g,'battery'));
     if(k.ram)p.dashHits=[];
   }else if(phase==='move'){
     if(k.cometDash)clearNear(g,V(g,'cometDash'));
     if(k.ram)for(const e of g.mobs){
       if(e.hp<=0||e.birth>0||dist(p,e)>e.r+44||(p.dashHits??=[]).includes(e.id))continue;
       p.dashHits.push(e.id);hit(g,e,V(g,'ram'),{knock:495});effect(g,'pulse',e,47,'#ffcf7a');
     }
   }else{
     if(k.dashice){areaHit(g,p,156,V(g,'dashice'),{ice:1.7});effect(g,'pulse',p,156,'#96efff')}
     if(k.paw){
       const m=nearest(g,p);
       if(m)for(let i=-1;i<=1;i++){
         const o=offset(m,i*PI/2,16);effect(g,'slash',o,77,'#ffdea2',.3,{angle:i*.29});hit(g,m,V(g,'paw'));
       }
     }
   }
 }
 function art(g,on){
   const p=g.p,k=g.ability;
   if(on){
     if(k.cascade)spray(g,p,16,455,V(g,'cascade'),'#ffe197',g.time);
     if(k.barrier)p.ifr=Math.max(p.ifr,V(g,'barrier'));
     if(k.channel)heal(g,V(g,'channel'));
   }else{
     if(k.starburst){areaHit(g,p,315,V(g,'starburst'),{knock:150});effect(g,'pulse',p,315,'#ffd091',.48,{heavy:true})}
     if(k.refill)chargeStar(g,V(g,'refill'));
   }
 }
 function collect(g,kind,live){
   const p=g.p,k=g.ability;
   if(kind==='xp'){
     p.xp++;
     if(k.scholar&&++g.growth.crystals%V(g,'scholar')===0)p.xp+=2;
     if(live&&k.spark){const m=nearest(g,p);if(m)arc(g,p,m,1,V(g,'spark'),'#99dfff')}
   }else{
     heal(g,V(g,'tonic')||14);
     if(live&&k.blossom){areaHit(g,p,245,V(g,'blossom'),{knock:150});effect(g,'pulse',p,245,'#8effb1')}
   }
 }
 function wisps(g){
   if(!g.ability.wisp)return [];
   return [offset(g.p,g.time*3.85,92),offset(g.p,g.time*3.85+PI,92)];
 }
 function periodic(g){
   const {p,ability:k,cool:t}=g;
   if(k.dew&&!(t.rain>0)){heal(g,V(g,'dew'));t.rain=7}
   if(k.sprout&&g.still>=2&&!(t.sprout>0)){heal(g,V(g,'sprout'));t.sprout=2}
   if(k.mercy&&p.hp>0&&p.hp<p.max*.3&&t.mercy<=0){heal(g,V(g,'mercy'));t.mercy=20}
   if(k.wisp)for(const o of wisps(g))for(const m of g.mobs){
     if(m.birth<=0&&dist(o,m)<m.r+21&&!(m.wisp>g.time)){
       hit(g,m,V(g,'wisp'),{burn:5});m.wisp=g.time+.28;
     }
   }
   const target=nearest(g,p);
   if(!target)return;
   const live=()=>g.mobs.filter(m=>m.hp>0&&m.birth<=0);
   const strongest=()=>live().reduce((m,e)=>e.hp>m.hp?e:m,target);
   const close=()=>live().sort((a,b)=>dist(p,a)-dist(p,b));
   // Only skills actually acquired get a timer. Stagger new cooldowns so their
   // effects remain legible and don't fire together at the start of the room.
   for(const id of g.timed){
     const period=V(g,id),run=timers[id];
     if(t[id]===undefined)t[id]=Math.min(2.5,period*.31)+g.timed.indexOf(id)*.11;
     if(t[id]>0)continue;
     if(run(g,p,target,live,strongest,close)!==false)t[id]=period;
   }
 }
 const timers={
   icicle:(g,p,m)=>shot(g,'frost',p,angle(p,m),645,14,1.9,54,'#9ff8ff',{burst:1}),
   blaze:(g,p,m,live,strongest)=>field(g,'trail',strongest(),125,.21,2.35,24,'#ff9847',{friendly:true,burn:7,period:.42}),
   solstice:(g,p)=>{
     if(!nearest(g,p,256))return false;
     areaHit(g,p,256,47,{burn:6});effect(g,'pulse',p,256,'#ff9778');
     field(g,'blast',p,256,.61,.2,50,'#9ae2ff',{friendly:true,ice:1.2});
   },
   permafrost:(g,p,m)=>{
     for(let i=-2;i<=2;i++)shot(g,'shard',p,angle(p,m)+i*.25,546,11,1.6,57,'#91ffff',{pierce:7,ice:.87});
   },
   zapper:(g,p,m,live,strongest,close)=>arc(g,p,close().at(-1),1,71,'#ae9aff'),
   storm:(g,p)=>{
     if(!nearest(g,p,196))return false;
     field(g,'coil',p,196,0,2,32,'#a7c5ff',{period:.29,friendly:true});
   },
   pulse:(g,p)=>{clearNear(g,194);areaHit(g,p,194,51,{knock:540});effect(g,'pulse',p,194,'#cde7ff')},
   gravity:(g,p,m,live,strongest)=>field(g,'vortex',strongest(),161,0,2.3,19,'#be93ff',{friendly:true,period:.4,pull:178}),
   lookout:(g,p,m,live,strongest,close)=>{
     const targets=close();for(let i=0;i<5&&targets.length;i++)arc(g,offset(targets[i%targets.length],-PI/2,154),targets[i%targets.length],1,49,'#a7dfff');
   },
   pack:(g,p,m,live,strongest,close)=>{
     for(const enemy of close().slice(0,3))field(g,'meteor',enemy,62,.24,.14,63,'#ffcf6d',{friendly:true});
   },
   sunpet:(g,p,m)=>beam(g,p,angle(p,m),28,93,'#ffe596'),
   icepet:(g,p,m)=>{effect(g,'zap',p,0,'#86f4ff',.36,{x2:m.x,y2:m.y});hit(g,m,65,{ice:1.65})},
   fox:(g,p,m)=>shot(g,'moon',p,angle(p,m),650,24,2.2,86,'#ffb478',{pierce:99,turn:.72}),
   willow:(g,p,m,live,strongest)=>field(g,'vine',strongest(),97,.1,2.2,22,'#c2ff94',{friendly:true,period:.39,ice:.32}),
   falcon:(g,p,m,live)=>{
     const victim=live().reduce((a,b)=>a.hp<b.hp?a:b,m);
     effect(g,'slash',victim,65,'#fdf8a4',.3,{angle:g.time});hit(g,victim,75);
   },
   swarm:(g,p,m)=>{for(let i=0;i<6;i++)homing(g,offset(p,i*PI/3,52),m,i*PI/3,26,'#ffd467',{skin:19})}
 };
 function beam(g,o,a,width,d,c){
   const v=offset(o,a,1260);
   effect(g,'ray',o,width,c,.27,{x2:v.x,y2:v.y});
   for(const m of g.mobs){
     const x=m.x-o.x,y=m.y-o.y;
     if(x*Math.cos(a)+y*Math.sin(a)>=-m.r&&Math.abs(x*Math.sin(a)-y*Math.cos(a))<=width+m.r)hit(g,m,d);
   }
 }
 function refresh(g){g.timed=Object.keys(timers).filter(k=>g.ability[k])}
 return {strike,periodic,dash,onHurt,collect,art,speed,multiplier,refresh,wisps,beam,homing};
}
if(typeof module!=='undefined')module.exports=VaultTalents;
