'use strict';
// One definition per rank. The draft, inventory and combat use the same numbers.
const VaultGrowth=(()=>{
 const D=typeof module!=='undefined'?require('./data.js'):VaultData;
 const limit=8;
 const attrs={
   hpMax:['体魄','生命上限','heart','#8cf1b2','', [0,12,22,30,36,41]],
   strength:['力量','武器增幅','sword','#ffbc71','%',[0,7,13,18,22,25]],
   agility:['敏捷','攻速增幅','wing','#70ebd7','%',[0,8,15,21,26,30]],
   aim:['专注','暴击率','focus','#ffe284','%',[0,4,7.5,10.5,13,15]],
   armor:['护甲','受伤减免','shield','#8dcaff','%',[0,5,9,12,14.5,16.5]],
   stride:['步法','移动速度','boot','#86e9ff','%',[0,5,9,12,14.5,16.5]],
   regen:['再生','每 6 秒恢复生命','drop','#b3ff88','',[0,3,5,7,8,9]],
   gather:['感知','拾取距离','ring','#cfadff','',[0,55,100,135,160,180]]
 };

 const isAttr=id=>Object.hasOwn(attrs,id);
 const rank=(g,id)=>(isAttr(id)?g.stats[id]:g.ability[id])||0;
 const max=id=>isAttr(id)?attrs[id][5].length-1:Object.hasOwn(D.skills,id)?D.skills[id][4]:0;
 const value=(g,id)=>g.ability[id]?D.skillRanks[id][3+g.ability[id]]:0;
 const attr=(g,id)=>attrs[id][5][g.stats[id]||0];
 const price=(g,id)=>rank(g,id)+1;
 const eligible=(g,id)=>{
   if(!max(id)||price(g,id)>max(id))return false;
   if(isAttr(id))return true;
   if(!g.ability[id]&&Object.keys(g.ability).length>=limit)return false;
   if(id==='safety'&&g.growth.survived)return false;
   if(id==='scribe'&&g.rerolls>=9)return false;
   if(id==='forge'&&g.growth.forged>=6||id==='artisan'&&g.growth.crafted>=8)return false;
   return true;
 };
 function describe(id,n,compare=false){
   const [,,,format,...v]=D.skillRanks[id];
   return format.replace('@',(compare&&n>1?v[n-2]+' → ':'')+v[n-1]);
 }
 function attribute(id,n){
   const [,label,,,unit,v]=attrs[id];
   return label+' +'+v[n-1]+unit+' → +'+v[n]+unit;
 }
 function addLife(g,n){
   const old=g.p.max;
   g.p.max+=Math.min(n,Math.max(0,96-g.bonusLife));
   g.bonusLife+=g.p.max-old;
 }
 function invest(g,id){
   const cost=price(g,id);
   if(!eligible(g,id)||cost>g.points)return false;
   g.points-=cost;g.pin='';
   if(isAttr(id)){
     const inc=attrs[id][5][cost]-attr(g,id);
     g.stats[id]=cost;
     if(id==='hpMax'){g.p.max+=inc;g.p.hp+=inc}
   }else{
     const before=value(g,id);
     g.ability[id]=cost;
     if(id==='giant'){const inc=value(g,id)-before;g.p.max+=inc;g.p.hp+=inc}
     if(id==='shield'){
       if(!before){g.p.shield=true;g.cool.shield=value(g,id)}
       else g.cool.shield=Math.min(g.cool.shield,value(g,id));
     }
     if(id==='scribe')g.rerolls=Math.min(9,g.rerolls+value(g,id));
     if(id==='shatter')for(const m of g.mobs)m.ice=Math.max(m.ice,m.boss?.65:2);
   }
   return true;
 }
 function draft(g,draw,reroll=false){
   const old=reroll?g.choices:[],available=Object.keys(D.skills).filter(k=>eligible(g,k));
   const list=Object.keys(attrs).filter(k=>eligible(g,k)),out=[];
   const pick=(pool,n)=>{
     const all=pool.filter(k=>!out.includes(k));
     const fresh=all.filter(k=>!old.includes(k));
     const chosen=draw(g,fresh,n);
     out.push(...chosen);
     return n-chosen.length;
   };
   if(!reroll&&g.pin&&eligible(g,g.pin))out.push(g.pin);
   const learned=available.filter(k=>g.ability[k]),newOnes=available.filter(k=>!g.ability[k]);
   if(!out.some(k=>g.ability[k]))pick(learned,1);
   if(!out.some(k=>!isAttr(k)&&!g.ability[k]))pick(newOnes,1);
   pick(available,Math.max(0,2-out.filter(k=>!isAttr(k)).length));
   pick(list,4-out.length);pick(available,4-out.length);
   if(out.length<4)out.push(...draw(g,[...available,...list].filter(k=>!out.includes(k)),4-out.length));
   return out.sort((a,b)=>Number(isAttr(a))-Number(isAttr(b)));
 }
 // A linear opening, then diminishing returns approaching a finite ceiling.
 function curve(x,knee,ceiling){
   if(x<=knee)return x;
   const width=ceiling-knee;
   return knee+width*(x-knee)/(x-knee+width);
 }
 function damage(g,extra=0,gear=g.gear){
   return 1+curve(extra+value(g,'force')/100+(gear.charm==='prism'?.12:0),.18,.85);
 }
 function weapon(g){return 1+curve(g.power+attr(g,'strength')/100,.19,.5)}
 function speed(g,extra=0,gear=g.gear){
   return 1+curve(g.haste+(attr(g,'agility')+value(g,'swift'))/100+(gear.charm==='fang'?.16:0)+extra,.3,.92);
 }
 const crit=(g,gear=g.gear)=>Math.min(.4,.065+(attr(g,'aim')+value(g,'crit'))/100+(gear.charm==='ruby'?.12:0));
 const critPower=g=>(value(g,'precision')||165)/100;
 const armor=(g,gear=g.gear)=>1-(1-attr(g,'armor')/100)*(gear.body==='shell'?.75:1);
 const collect=(g,gear=g.gear)=>Math.max(value(g,'magnet'),gear.feet==='breeze'?330:165)+attr(g,'gather');
 const move=(g,gear=g.gear)=>1+curve(attr(g,'stride')/100+(g.ability.step?.08:0)+(gear.feet==='breeze'?.24:0)+(g.streak>0?value(g,'streak')/100:0),.25,.55);
 return {limit,attrs,isAttr,rank,max,value,attr,price,eligible,describe,attribute,addLife,invest,draft,curve,damage,weapon,speed,crit,critPower,armor,collect,move};
})();
if(typeof module!=='undefined')module.exports=VaultGrowth;
