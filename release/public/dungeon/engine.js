'use strict';
// All lasting effects are plain data, so a page reload can restore a mid-fight run.
const TinyVault=(()=>{
const D=typeof module!=='undefined'?require('./data.js'):VaultData;
const G=typeof module!=='undefined'?require('./growth.js'):VaultGrowth,V=G.value;
const {arms,weapons,skills,gear,foes,areas,stages,bosses,rewards}=D;
const W=1000,H=600,PI=Math.PI,TAU=2*PI,dt=1/60;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),offset=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)});
function rand(g){let x=g.seed;x^=x<<13;x^=x>>>17;x^=x<<5;g.seed=x>>>0;return g.seed/4294967296}
function pick(g,array){return array[Math.floor(rand(g)*array.length)]}
function draw(g,list,n,avoid=[]){
  let pool=list.filter(a=>!avoid.includes(a)),out=[];
  if(pool.length<n)pool.push(...list.filter(a=>avoid.includes(a)));
  while(pool.length&&out.length<n)out.push(pool.splice(Math.floor(rand(g)*pool.length),1)[0]);
  return out;
}
const talents=(typeof module!=='undefined'?require('./talents.js'):VaultTalents)({
  V,PI,TAU,angle,offset,dist,nearest,areaHit,hit,arc,shot,field,heal,effect,chargeStar,clearNear,scale
});
const patterns=(typeof module!=='undefined'?require('./patterns.js'):VaultPatterns)({
  PI,TAU,W,H,offset,angle,dist,nearest,rand,pick,clamp,confine,charge,ring,enemyShot,spawn,edge,field,shot,hit,areaHit,arc,effect,event,clearNear,talents,D,rules
});
function bossFloor(floor){return floor>0&&floor%5===0}
function finalFloor(g){return !g.endless&&g.floor===D.goal}
function targetCount(floor){return bossFloor(floor)?1:Math.min(48,14+3*floor)}
function depth(floor){return Math.max(0,floor-D.goal)}
function startExtras(){
  return {survived:false,criticals:0,crafted:0,forged:0,crystals:0,bossKills:0,quests:0,legacy:0};
}
function rules(g){return D.difficulties[g.difficulty]}
function init(seed,level=0,endless=false){
  const difficulty=Object.hasOwn(D.difficulties,Number(level))?Number(level):0,hard=difficulty>0;
  const g={version:4,points:0,stats:{},pin:'',bonusLife:0,seed:seed>>>0||99,hard,difficulty,endless:!!endless,energy:35,ult:null,casts:0,trial:null,completed:[],phase:'start',time:0,tick:0,floor:0,area:'',route:[],ability:{},gear:{},power:0,haste:0,
    p:{x:W/2,y:H/2,hp:100,max:100,lv:1,xp:0,face:1,ax:1,ay:0,ifr:0,cd:0,dash:0,shield:false},
    weapon:'',kills:0,damage:0,revived:false,streak:0,combo:0,topCombo:0,rerolls:2,events:[],choices:[],nextId:1,
    mobs:[],shots:[],fields:[],drops:[],schedule:[],effects:[],boss:'',loot:[],
    growth:startExtras(),defeated:[],affix:'',floorHits:0,still:0,timed:[]};
  g.boss=pick(g,bosses);
  const slot=pick(g,['body','feet','charm']);
  g.gear[slot]=pick(g,Object.keys(gear).filter(id=>gear[id][1]===slot));
  g.choices=starterArms(g);
  g.trialOrder=draw(g,Object.keys(D.trials),3);
  return g;
}
function starterArms(g,avoid=[]){
  return draw(g,D.groups,3).map(group=>pick(g,arms.filter(w=>w.group===group&&!avoid.includes(w.id))).id);
}
function event(g,type,data={}){
  if(g.events.length<120||!['number','pop','pickup','attack'].includes(type))g.events.push({type,...data});
}
function phase(g,next,choices=[]){g.phase=next;g.choices=choices;event(g,'phase')}
function nearest(g,o,r=2000,ignore=[]){
  let best=null;
  for(const m of g.mobs){
    if(m.hp<=0||m.birth>0||ignore.includes(m.id))continue;
    const d=dist(o,m)-m.r;
    if(d<r){r=d;best=m}
  }return best;
}
function begin(g,id){
  if(g.phase!=='start'||!Object.hasOwn(weapons,id))return false;
  g.weapon=id;g.loot=[id];enter(g,pick(g,['garden','forge','lake','dune','grove','wax','bamboo','reef','feast']),null,g.difficulty===3?pick(g,Object.keys(D.affixes)):'');return true;
}
function enter(g,id,trial,affix=''){
  const p=g.p,boss=bosses.includes(id);
  g.route.push(id);if(g.route.length>16)g.route.shift();
  g.floor++;g.area=id;g.roomTime=0;g.floorKills=0;g.floorHits=0;g.still=0;g.affix=affix;
  g.mobs=[];g.shots=[];g.drops=[];g.fields=[];g.schedule=[];g.effects=[];g.combo=0;
  g.target=targetCount(g.floor);g.spawned=0;g.wave=0;g.pack=0;g.nextSpawn=.28;g.hazard=3.2;
  g.limit=g.area==='bridge'?[178,422]:[59,554];
  g.ult=null;g.trial=makeTrial(g,trial);
  const rescue=g.cool?.mercy??0;
  g.attacks=0;g.cool={regen:g.cool?.regen??6,pressure:4.3,attack:.15,hail:1.7,lightning:.9,meteor:1.2,shield:0,spirit:.5,surge:1,dew:5,ember:.1,quiver:0,mod:3.5,mercy:rescue};
  Object.assign(p,{x:boss?266:500,y:310,face:1,ax:1,ay:0,ifr:1,cd:0,dash:0,shield:!!g.ability.shield,attack:0,moving:false});
  talents.refresh(g);
  if(g.ability.reservoir)chargeStar(g,V(g,'reservoir'));
  phase(g,'play');event(g,'room');
  if(boss)spawn(g,id,{x:727,y:302},false,true);
}
function need(g){return 4+g.p.lv*2+Math.floor((g.p.lv-1)/5)}
function awakened(g){return g.floor>=3}
function grant(g){
  if(g.pin&&!G.eligible(g,g.pin))g.pin='';
  const cards=G.draft(g,draw);
  if(!cards.length){heal(g,12);event(g,'mastery');return false}
  g.points=Math.min(9,g.points+1);
  phase(g,'skill',cards);return true;
}
function level(g){
  g.p.xp-=need(g);g.p.lv++;
  if(g.ability.thrive)G.addLife(g,2);
  heal(g,2+V(g,'thrive'));
  return grant(g);
}
function raise(g,key,delta){
  const cap=key==='power'?.70:.75;
  if(g[key]>=cap)heal(g,12);
  else g[key]=Math.min(cap,g[key]+delta);
}
function routes(g){
  const next=g.floor+1;
  if(bossFloor(next)){phase(g,'route',[{area:g.boss,bonus:'heart'}]);return}
  const bonuses=draw(g,Object.keys(rewards),2);
  if(g.p.hp<g.p.max*.42&&!bonuses.includes('heart'))bonuses[0]='heart';
  const extra=rand(g)<.5?0:1;
  const avoid=g.route.filter(id=>!bosses.includes(id)).slice(-12);
  const cursed=next>D.goal||g.difficulty===3?draw(g,Object.keys(D.affixes),2,[g.affix]):[];
  if(g.floor%5===0)g.trialOrder=draw(g,Object.keys(D.trials),3);
  const trial=g.trialOrder[((next-1)%5+2)%3];
  const choices=draw(g,stages.filter(s=>!avoid.includes(s)),2).map((area,i)=>({
    area,bonus:bonuses[i],trial:i===extra?trial:null,affix:cursed[i]||''
  }));
  phase(g,'route',choices);
}
function gearChoices(g){
  const slots=draw(g,Object.keys(D.slots),2);
  const opts=slots.map(slot=>pick(g,Object.keys(gear).filter(k=>gear[k][1]===slot&&k!==g.gear[slot]&&!(k==='soul'&&g.revived))));
  const all=arms.filter(w=>w.id!==g.weapon),unseen=all.filter(w=>!g.loot.includes(w.id));
  opts.push(pick(g,unseen.length?unseen:all).id);
  return opts;
}
function clear(g){
  if(bossFloor(g.floor)){
    g.growth.bossKills++;
    if(!g.defeated.includes(g.area))g.defeated.push(g.area);
    event(g,'bossDown',{id:g.area});
    if(finalFloor(g)){phase(g,'won');return}
    if(g.defeated.length===bosses.length)g.defeated=[g.area];
    const left=bosses.filter(b=>!g.defeated.includes(b));
    g.boss=pick(g,left.length?left:bosses.filter(b=>b!==g.area));
    g.mobs=[];g.rerolls=Math.min(9,g.rerolls+1);chargeStar(g,35);
  }
  if(g.trial&&!g.trial.done)g.trial.missed=true;
  for(const d of g.drops)talents.collect(g,d.kind,false);
  g.drops=[];g.shots=[];g.fields=[];g.schedule=[];g.ult=null;
  g.cleared=true;
  while(g.p.xp>=need(g))if(level(g))return;
  chest(g);
}
function chest(g){
  g.cleared=false;heal(g,(bossFloor(g.floor)?22:8)+(V(g,'rations')));phase(g,'chest',gearChoices(g));
}
function reroll(g){
  if(!['start','skill'].includes(g.phase)||!g.rerolls)return false;
  const next=g.phase==='start'?starterArms(g,g.choices):G.draft(g,draw,true);
  if(!next.length||next.every(k=>g.choices.includes(k)))return false;
  if(g.phase==='skill')g.pin='';g.rerolls--;g.choices=next;event(g,'phase');return true;
}
function choose(g,i){
  const key=g.choices[i],p=g.p;
  if(!Number.isInteger(i)||(!key&&!(i===-1&&['skill','chest'].includes(g.phase))))return false;
  switch(g.phase){
    case 'start':return begin(g,key);
    case 'skill':{
      if(i===-1)g.pin='';
      else if(!G.eligible(g,key))return false;
      else if(G.price(g,key)>g.points){g.pin=key;event(g,'reserve',{id:key})}
      else if(!G.invest(g,key))return false;
      talents.refresh(g);
      if(g.awaitRoom){const a=g.awaitRoom;g.awaitRoom=null;enter(g,a.area,a.trial,a.affix);break}
      while(p.xp>=need(g))if(level(g))return true;
      if(g.cleared)chest(g);
      else {phase(g,'play');p.ifr=Math.max(.65,p.ifr)}
      break;
    }
    case 'chest':{
      if(i===-1){
        if(g.ability.rest){G.addLife(g,V(g,'rest'));g.energy=100}
        heal(g,22);
      }else if(weapons[key]){
        if(g.ability.forge&&g.growth.forged<6){raise(g,'power',V(g,'forge')/100);g.growth.forged++}
        g.weapon=key;if(!g.loot.includes(key))g.loot.push(key);
      }else{
        if(g.ability.artisan&&g.growth.crafted<8){raise(g,'haste',V(g,'artisan')/100);g.growth.crafted++}
        g.gear[gear[key][1]]=key;
      }
      routes(g);break;
    }
    case 'route':{
      const {area,bonus,trial,affix}=key;
      if(bonus==='skill'&&grant(g)){g.awaitRoom={area,trial,affix};break}
      if(bonus==='life'){G.addLife(g,15);heal(g,15)}
      if(bonus==='power')raise(g,'power',.12);
      if(bonus==='speed')raise(g,'haste',.1);
      if(bonus==='heart')heal(g,32);
      enter(g,area,trial,affix);break;
    }
    default:return false;
  }
  return true;
}
function heal(g,n){
  let p=g.p,amount=Math.min(p.max-p.hp,n);if(amount<=0)return;
  p.hp+=amount;event(g,'number',{x:p.x,y:p.y-29,value:'+'+amount,color:'#81ffaf'});
}
function spawn(g,kind,pos,elite=false,boss=false){
  const f=foes[kind],rule=rules(g),beyond=depth(g.floor);
  const progress=Math.min(g.floor-1,9);
  const base=boss?(g.floor===5?.88:1.90):1+.218*progress;
  const factor=(1+.039*beyond+.00029*beyond*beyond)*(1+progress*g.difficulty*.007);
  const hp=Math.ceil(f[2]*base*factor*(elite?3.03:1)*rule.hp);
  const m={kind,id:g.nextId++,...pos,hp,max:hp,speed:f[3]*(1+.035*progress+Math.min(.33,beyond*.007))*rule.speed,
    r:f[4]*(elite?1.34:1),attack:f[5]+(elite?4:0),elite,boss,birth:boss?.95:g.affix==='mist'?.32:.53,
    vx:0,vy:0,ice:0,hit:0,cd:.94+rand(g),rush:0,stage:boss&&g.difficulty===3?2:1,pattern:0,burn:0,spin:rand(g)*TAU};
  if(g.ability.winter&&(boss||(!bossFloor(g.floor)&&g.wave===1)))m.ice=V(g,'winter')*(boss?.32:1);
  if(g.affix==='guards'&&m.id%3===0)m.ward=2.9;
  g.mobs.push(m);return m;
}
function edge(g){
  const [t,b]=g.limit;
  let v;
  for(let k=0;k<12;k++){
    const side=Math.floor(rand(g)*(g.area==='bridge'?2:4));
    v=side<2?{x:side?937:63,y:t+20+rand(g)*(b-t-40)}:{x:72+rand(g)*856,y:side===2?t+10:b-10};
    if(dist(v,g.p)>285)return v;
  }
  return v;
}
function wave(g,dt){
  if(bossFloor(g.floor)||g.spawned>=g.target)return;
  g.nextSpawn-=dt;
  if(g.nextSpawn>0&&g.mobs.some(m=>m.hp>0))return;
  if(g.mobs.length>16)return;
  g.wave++;
  const list=areas[g.area][2].split(' ');
  const count=Math.min(g.target-g.spawned,21-g.mobs.length,3+Math.min(5,Math.floor(g.floor*.68))+(g.wave%2)+(g.difficulty>=2?1:0));
  for(let i=0;i<count;i++){
    const elite=((g.floor>=2||g.difficulty>0)&&g.spawned===g.target-1)||
      (g.difficulty>=2&&g.spawned===Math.floor(g.target*.46))||(g.floor>20&&g.spawned===4);
    const k=g.wave===1&&i<2?list[0]:pick(g,list);
    spawn(g,k,edge(g),elite);g.spawned++;
  }
  g.nextSpawn=(2.65+rand(g)*.77)*rules(g).tempo;
}
function effect(g,kind,o,r,color,life=.34,extra={}){
  if(g.effects.length<140)g.effects.push({kind,x:o.x,y:o.y,r,color,time:life,life,...extra});
}
function field(g,kind,o,r,delay,duration,damage,color,extra={}){
  if(g.fields.length>=135)return;
  g.fields.push({kind,x:o.x,y:o.y,r,delay,wait:delay,time:duration,life:duration,damage,color,cd:0,lucky:!!g.luckyStrike,...extra});
}
function shot(g,kind,o,a,speed,r,life,damage,color,extra={}){
  if(g.shots.length>=350)return;
  g.shots.push({kind,x:o.x,y:o.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r,time:life,life,damage,color,hit:[],lucky:!!g.luckyStrike,...extra});
}
function enemyShot(g,m,a,v=175,d=10,r=8,c='#ff7569'){
  shot(g,'danger',m,a,v*rules(g).shot*(1-V(g,'ward')/100),r,5,d,c,{hostile:true});
}
function ring(g,m,count,a,v,d,r,c){
  for(let i=0;i<count;i++)enemyShot(g,m,a+TAU*i/count,v,d,r,c);
}
function kill(g,m){
  g.kills++;g.floorKills++;g.combo=g.streak>0?g.combo+1:1;g.streak=g.ability.streak?5:2.6;g.topCombo=Math.max(g.topCombo,g.combo);
  event(g,'pop',{x:m.x,y:m.y,color:foes[m.kind][6],big:m.elite||m.boss});
  if(!m.boss){
    g.drops.push({x:m.x,y:m.y,kind:'xp',age:0});
    if(m.elite||m.kind==='mimic'||rand(g)<.035+(V(g,'drops')/100))g.drops.push({x:m.x+13,y:m.y,kind:'heal',age:0});
  }
  const k=g.ability;
  if(g.fields.some(f=>f.owner===m.id))g.fields=g.fields.filter(f=>f.owner!==m.id);
  if(m.kind==='lantern'||(g.affix==='malice'&&m.id%3===0))field(g,'burst',m,73,.93,.28,12,'#ff744d');
  if(k.roll&&g.kills%V(g,'roll')===0)g.p.cd=0;
  if(k.snack&&(m.elite||m.boss))heal(g,V(g,'snack'));
  if(k.siphon)chargeStar(g,V(g,'siphon'));
  if(k.wildfire&&g.kills%4===0)field(g,'trail',m,107,0,2.2,V(g,'wildfire'),'#ff8444',{friendly:true,burn:5,period:.42});
  if(g.ability.leech&&g.kills%6===0)heal(g,V(g,'leech'));
  if(g.ability.nova)field(g,'blast',m,82,.07,.13,V(g,'nova'),'#ffae51',{friendly:true});
}
function hit(g,m,dmg,options={}){
  if(!m||m.hp<=0||m.birth>0)return;
  const a=g.ability;
  const crit=options.crit||g.luckyStrike||rand(g)<G.crit(g);
  const scale=G.damage(g,talents.multiplier(g,m))*(crit?G.critPower(g):1);
  const n=Math.max(1,Math.round(dmg*scale*(m.ward>0?.48:1)));
  if(crit&&a.aftershock&&++g.growth.criticals%3===0&&!(g.cool.quake>0)){
    field(g,'blast',m,97,.21,.16,V(g,'aftershock'),'#ffa786',{friendly:true});g.cool.quake=.45;
  }
  const damage=Math.min(m.hp,n);
  if(!g.ult){
    const weight=rules(g).hp*(1+.036*(g.floor-1));
    chargeStar(g,damage*.015/weight+(damage===m.hp?1.75:0));
  }
  g.damage+=damage;m.hp-=n;m.hit=.095;
  if(options.knock&&!m.boss){
    const dir=angle(options.from||g.p,m),force=options.knock*(m.elite?.45:1);
    m.vx+=Math.cos(dir)*force;m.vy+=Math.sin(dir)*force;
  }
  if(options.ice)m.ice=Math.max(m.ice,options.ice*(m.boss?.17:m.elite?.5:1));
  if(options.burn){m.burn=1.55;m.fire=options.burn;m.tick=.45}
  event(g,'number',{x:m.x,y:m.y-m.r,value:n,crit:!!crit,color:crit?'#ffe257':'#fff9dd'});
  if(m.hp<=0)kill(g,m);
}
function areaHit(g,o,r,dmg,options={}){
  for(const m of g.mobs)if(dist(o,m)<r+m.r)hit(g,m,dmg,{from:o,...options});
}
function hurt(g,n){
  const p=g.p;
  if(p.ifr>0||g.phase!=='play'||p.hp<=0)return;
  if(p.shield){
    p.shield=false;p.ifr=.85;g.cool.shield=V(g,'shield');
    effect(g,'pulse',p,75,'#82eaff');return;
  }
  const k=g.ability;
  n*=rules(g).hurt*(1+depth(g.floor)*.019)*(1-G.armor(g));
  if(k.rampart&&g.still>.6)n*=1-V(g,'rampart')/100;
  if(k.bulwark&&g.floorHits<2)n*=1-V(g,'bulwark')/100;
  n=Math.max(1,Math.ceil(n)-V(g,'plated'));
  g.floorHits++;p.hp=Math.max(0,p.hp-n);p.ifr=V(g,'grit')+rules(g).grace;g.combo=0;
  event(g,'hurt',{x:p.x,y:p.y,value:n});
  if(k.safety&&!p.hp&&!g.growth.survived){
    g.growth.survived=true;heal(g,Math.ceil(p.max*V(g,'safety')/100));p.ifr=2;event(g,'revive');
  }
  if(g.gear.body==='rose'){areaHit(g,p,154,56,{knock:220});effect(g,'pulse',p,154,'#c5f390')}
  if(!p.hp){
    if(g.gear.body==='soul'&&!g.revived){
      g.revived=true;heal(g,Math.ceil(p.max/2));p.ifr=2.5;event(g,'revive');effect(g,'pulse',p,190,'#ffae62');
    }else phase(g,'lost');
  }
  if(p.hp>0)talents.onHurt(g);
}
// Weapon patterns and independent skills
function arc(g,from,target,count,damage,color,returnHit=false){
  let a=from,b=target;const ids=[];
  for(let i=0;b&&i<count;i++){
    ids.push(b.id);
    effect(g,'zap',a,0,color,.2,{x2:b.x,y2:b.y});
    hit(g,b,damage*(i?.8:1));a=b;b=nearest(g,a,252,ids);
  }
  if(returnHit&&target){effect(g,'zap',a,0,color,.27,{x2:target.x,y2:target.y});hit(g,target,damage*.72)}
}
function scale(g){return 1+V(g,'reach')/100}
function blades(g){
  if(g.weapon!=='orbit')return [];
  const count=awakened(g)?5:3,r=(81+13*Math.sin(g.time*3))*scale(g);
  return Array.from({length:count},(_,i)=>offset(g.p,g.time*4+i*TAU/count,r));
}
function art(g){return D.arts[weapons[g.weapon].group]}
function escorts(g){
  if(!g.ult||weapons[g.weapon].group!=='召唤')return [];
  return Array.from({length:4},(_,i)=>offset(g.p,-g.time*2.8+i*PI/2,95));
}
function pets(g){
  const n=(g.weapon==='lamp'?(awakened(g)?3:2):0)+(g.ability.spirit?1:0);
  return Array.from({length:n},(_,i)=>offset(g.p,g.time*1.85+i*TAU/n,53+7*Math.sin(g.time*4+i)));
}
function attack(g,echo=false){
  const {p,weapon:id}=g,w=weapons[id],awake=awakened(g),s=scale(g),r=w.range*s;
  const m=nearest(g,p,r);
  if(!m)return false;
  const a=angle(p,m),d=w.damage*G.weapon(g)*(echo?V(g,'echo')/100:1),c=w.color;
  p.face=Math.sign(m.x-p.x)||1;p.aim=a;p.attack=.2;
  if(!echo)g.attacks++;
  g.luckyStrike=!echo&&g.attacks<=V(g,'lucky');
  event(g,'attack',{id});
  switch(id){
    case 'sword':{
      effect(g,'slash',p,r,c,.24,{angle:a,reverse:g.attacks%2});
      for(const e of g.mobs){
        if(dist(e,p)<r+e.r&&Math.cos(angle(p,e)-a)>-.22)hit(g,e,d,{knock:117});
      }
      if(awake||g.attacks%3===0)shot(g,'crescent',p,a,558,28,.78,d*.74,c,{pierce:99});
      break;
    }
    case 'pike':{
      effect(g,'lance',p,r,c,.25,{angle:a});
      for(const e of g.mobs){
        const t=angle(p,e)-a,len=dist(p,e),fwd=Math.cos(t)*len;
        if(fwd>=-12&&fwd<=r+e.r&&Math.abs(Math.sin(t)*len)<23*s+e.r)hit(g,e,fwd>r*.65?d*1.6:d,{knock:130});
      }
      if(awake)field(g,'blast',offset(p,a,Math.min(r,dist(p,m))),84*s,.075,.16,d*.72,'#ffd77c',{friendly:true});
      break;
    }
    case 'hammer': case 'orbit':{
      areaHit(g,p,r,d,{knock:id==='orbit'?45:345});
      effect(g,'pulse',p,r,c,.35,{heavy:id==='hammer'});
      if(id==='hammer'&&awake)field(g,'blast',p,r,.22,.15,d*.6,c,{friendly:true});
      break;
    }
    case 'bow':
      for(let i=awake?-2:-1;i<=(awake?2:1);i++)shot(g,'arrow',p,a+i*.14,706,6,1.17,d,c,{pierce:1});
      break;
    case 'cross':{
      const crit=g.attacks%(awake?3:5)===0;
      shot(g,'bolt',offset(p,a+PI/2,g.attacks%2?8:-8),a,805,7,1.1,d,c,{crit,pierce:crit&&awake?3:0});
      break;
    }
    case 'moon':
      for(const n of (awake?[-.12,.12]:[0]))shot(g,'moon',p,a+n,640,18,1.72,d,c,{pierce:99,turn:Math.min(.67,(dist(m,p)+72)/640)});
      break;
    case 'fire':
      field(g,'meteor',m,87*s,.24,.18,d,c,{friendly:true,burn:6});
      if(awake)field(g,'meteor',nearest(g,m,190,[m.id])||m,76*s,.44,.15,d*.62,c,{friendly:true,burn:6});
      break;
    case 'frost':
      shot(g,'frost',p,a,645,12,1.4,d,c,{burst:awake?2:1});
      break;
    case 'bolt':arc(g,p,m,4,d,c,awake);break;
    case 'lamp':{
      const targets=[];
      pets(g).slice(0,awake?3:2).forEach(o=>{
        const enemy=nearest(g,o,810,targets)||m;targets.push(enemy.id);
        shot(g,'spark',o,angle(o,enemy),508,9,1.8,d,c,{seek:enemy.id});
      });break;
    }
    case 'vine':field(g,'vine',m,(awake?119:85)*s,.11,1.34,d,c,{friendly:true,period:.36,ice:awake?.34:0});break;
    default:patterns.attack(g,w,m,a,d,r,s,awake);
  }
  delete g.luckyStrike;
  if(!echo)talents.strike(g,m,a);
  if(!echo&&g.ability.echo&&g.attacks%4===0)g.schedule.push({time:.14,kind:'echo'});
  return true;
}
// Each floor offers a marked optional route. The objective never gates the exit.
function makeTrial(g,id){
  if(!id)return null;
  const [top,bottom]=g.limit,mid=(top+bottom)/2,dy=(bottom-top)*.29;
  const side=rand(g)<.5?1:-1;
  const t={id,done:false,points:[],progress:0};
  if(id==='lantern'){
    t.points=[{x:237,y:mid-dy*side},{x:500,y:mid+dy*side},{x:763,y:mid-dy*side}];
  }else if(id==='guard'){
    t.points=[{x:500+side*153,y:mid}];
  }else{
    t.angle=side===1?0:PI;t.points=[{x:500+side*250,y:mid}];
  }
  return t;
}
function advanceTrial(g,dt){
  const t=g.trial;if(!t||t.done)return;
  const p=g.p,[goal]=t.points;
  if(t.id==='lantern'){
    for(const pos of t.points)if(!pos.lit&&dist(p,pos)<50){
      pos.lit=true;t.progress++;
      effect(g,'pulse',pos,72,'#ffe797');
      event(g,'lit');
    }
    if(t.progress<3)return;
    raise(g,'power',.15);
  }else if(t.id==='chase'){
    const [top,bottom]=g.limit;
    t.angle+=dt*.57;
    goal.x=500+250*Math.cos(t.angle);
    goal.y=(top+bottom)/2+(bottom-top)*.3*Math.sin(t.angle);
    if(dist(p,goal)>51)return;
    t.progress=1;raise(g,'haste',.12);
  }else{
    if(dist(p,goal)>100)return;
    t.progress=Math.min(180,t.progress+1);
    if(t.progress<180)return;
    G.addLife(g,20);heal(g,30);
  }
  t.done=true;if(!g.completed.includes(t.id))g.completed.push(t.id);g.growth.quests++;chargeStar(g,30);
  if(g.ability.scout){heal(g,V(g,'scout'));g.rerolls=Math.min(9,g.rerolls+1)}
  effect(g,'pulse',p,165,D.trials[t.id].color,.54,{heavy:true});
  event(g,'trial',{id:t.id});
}
function chargeStar(g,amount){
  if(g.energy>=100)return;
  g.energy=Math.min(100,g.energy+amount);
  if(g.energy===100)event(g,'charged');
}
function clearNear(g,r,center=g.p){
  const before=g.shots.length;
  g.shots=g.shots.filter(s=>{
    if(!s.hostile||dist(center,s)>r)return true;
    effect(g,'pulse',s,22,'#c6feff',.18);return false;
  });
  return before-g.shots.length;
}
function starArt(g,input,dt){
  const {p}=g,group=weapons[g.weapon].group,style=art(g),c=style.color;
  if(!g.ult){
    chargeStar(g,(V(g,'focus')||3.1)*dt);
    if(!input.cast||g.energy<100)return;
    if(!nearest(g,p)){event(g,'noTarget');return}
    g.energy=0;g.casts++;
    g.ult={left:style.duration,cd:0,waves:0};
    p.ifr=Math.max(p.ifr,.42);
    effect(g,'pulse',p,160,c,.42,{heavy:true});
    talents.art(g,true);event(g,'cast');
    if(group==='法术'){
      clearNear(g,1500);
      for(const m of g.mobs)if(m.hp>0&&m.birth<=0){
        m.ice=Math.max(m.ice,m.boss?1.1:2.05);
        effect(g,'zap',p,0,c,.29,{x2:m.x,y2:m.y});
      }
    }
  }
  const u=g.ult;
  u.left-=dt;u.cd-=dt;
  if(group==='近战')clearNear(g,175*scale(g));
  if(u.cd<=0){
    const n=u.waves++,m=nearest(g,p);
    switch(group){
      case '近战':{
        const r=219*scale(g);
        areaHit(g,p,r,43,{knock:42});
        effect(g,'slash',p,r,c,.26,{angle:g.time*9,reverse:n%2});
        effect(g,'slash',p,r,c,.26,{angle:g.time*9+PI,reverse:n%2});
        u.cd+=.37;break;
      }
      case '远程':
        if(m&&n<12){
          const a=angle(p,m)+(n%2?1:-1)*.69;
          shot(g,'comet',offset(p,a,37),a,660,11,2,22,c,{seek:m.id});
        }
        u.cd+=.157;break;
      case '法术':
        if(n<2)for(const e of g.mobs)if(e.hp>0&&e.birth<=0){
          field(g,'meteor',e,78,.34,.16,88,c,{friendly:true,ice:.25});
        }
        u.cd+=1.05;break;
      case '召唤':
        if(n<7)for(const o of escorts(g)){
          const enemy=nearest(g,o);
          if(enemy)shot(g,'spark',o,angle(o,enemy),508,8,1.92,11,c,{seek:enemy.id});
        }
        u.cd+=.6;break;
      default:patterns.art(g,group,n,c);u.cd+=.8;
    }
  }
  if(u.left<=0){g.ult=null;talents.art(g,false)}
}
function dashCD(g){return 2*(g.gear.feet==='flash'?.65:1)*(1-V(g,'step')/100)}
function confine(g,o,r=14){
  o.x=clamp(o.x,39+r,W-39-r);o.y=clamp(o.y,g.limit[0]+r*.64,g.limit[1]-r*.64);
}
function player(g,input,dt){
  const {p,cool:t,ability:k,gear:b}=g;
  p.ifr-=dt;p.cd=Math.max(0,p.cd-dt);p.attack-=dt;
  const x=input.x||0,y=input.y||0,len=Math.hypot(x,y);
  if(len>.01){p.ax=x/len;p.ay=y/len;if(Math.abs(p.ax)>.15&&p.attack<=0)p.face=Math.sign(p.ax)}
  if(input.dash&&p.cd<=0){
    p.cd=dashCD(g);p.dash=.165*(1+V(g,'longDash')/100);p.dx=p.ax;p.dy=p.ay;p.ifr=Math.max(p.ifr,V(g,'ghoststep')||(b.feet==='flash'?.53:.34));
    talents.dash(g,'begin');
    event(g,'dash');
  }
  p.moving=len>.01;
  g.still=p.moving||p.dash>0?0:g.still+dt;
  if(p.dash>0){
    p.x+=p.dx*866*dt;p.y+=p.dy*866*dt;p.dash-=dt;
    confine(g,p);
    talents.dash(g,'move');if(p.dash<=0)talents.dash(g,'end');
    if(g.tick%2===0)effect(g,'trail',p,24,'#a2ffed',.2,{face:p.face});
    if(k.wave&&g.tick%3===0)field(g,'blast',p,45,.08,.1,V(g,'wave'),'#96ffed',{friendly:true});
    if(p.dash<=0&&b.feet==='snow'){areaHit(g,p,141,30,{ice:1.22});effect(g,'pulse',p,141,'#75efff')}
  }else if(p.moving){
    const v=204*G.move(g)*(p.slow>g.time?.62:1)*dt*Math.min(1,len);
    p.x+=p.ax*v;p.y+=p.ay*v;
    if(b.feet==='ember'&&t.ember<=0){field(g,'trail',p,30,0,.92,8,'#ff9b4e',{friendly:true,period:.36});t.ember=.24}
  }
  confine(g,p);
  starArt(g,input,dt);
  advanceTrial(g,dt);
  for(const a of Object.keys(t))t[a]-=dt;
  if(t.regen<=0){heal(g,G.attr(g,'regen'));t.regen=6}
  if(t.attack<=0&&attack(g))t.attack=weapons[g.weapon].cd/G.speed(g,talents.speed(g));
  if(g.weapon==='orbit'){
    for(const o of blades(g)){
      for(const e of g.mobs)if(!(e.orbit>g.time)&&dist(o,e)<22+e.r){
        hit(g,e,26*G.weapon(g));e.orbit=g.time+.204;
      }
    }
  }
  if(k.shield&&!p.shield&&t.shield<=0){p.shield=true;effect(g,'pulse',p,53,'#91eeff')}
  if(k.hail&&t.hail<=0&&nearest(g,p,175*scale(g))){
    const r=(168+18*k.hail)*scale(g);areaHit(g,p,r,V(g,'hail'),{ice:1.28});
    effect(g,'pulse',p,r,'#84efff',.55);t.hail=4.5;
  }
  const target=nearest(g,p);
  if(k.lightning&&t.lightning<=0&&target){
    arc(g,p,target,3,V(g,'lightning'),'#a4bcff');t.lightning=3;
  }
  if(k.meteor&&t.meteor<=0&&target){
    field(g,'meteor',target,110*scale(g),.38,.2,V(g,'meteor'),'#ffb554',{friendly:true,burn:5});t.meteor=4;
  }
  if(k.spirit&&t.spirit<=0&&target){
    for(const o of pets(g).slice(-1))shot(g,'spark',o,angle(o,target),545,8,1.76,V(g,'spirit'),'#ffe08a',{seek:target.id});
    t.spirit=.85;
  }
  if(k.surge&&t.surge<=0&&target){
    const n=14;
    for(let i=0;i<n;i++)shot(g,'spark',p,i*TAU/n,375,10,1.68,V(g,'surge'),'#ffd382',{pierce:9});
    t.surge=6;
  }
  talents.periodic(g);
  if(b.body==='dew'&&t.dew<=0){heal(g,4);t.dew=8}
}
function missiles(g,dt){
  for(const s of g.shots){
    if(s.delay>0){s.delay-=dt;continue}
    s.time-=dt;
    if(s.kind==='moon'&&!s.returning&&(s.life-s.time>=s.turn||s.x<14||s.x>986||s.y<6||s.y>594)){
      s.returning=true;s.hit=[];
    }
    if(s.seek||s.returning){
      const target=s.returning?g.p:g.mobs.find(m=>m.id===s.seek&&m.hp>0)||nearest(g,s);
      if(target){
        const a=angle(s,target),v=s.returning?731:520;
        s.vx=Math.cos(a)*v;s.vy=Math.sin(a)*v;
        if(s.returning&&dist(s,target)<13){s.time=0;continue}
      }
    }
    s.x+=s.vx*dt;s.y+=s.vy*dt;
    if(s.bounces)patterns.bounce(g,s);
    if(s.x< -42||s.y< -42||s.x>W+42||s.y>H+42){s.time=0;continue}
    if(s.hostile){
      if(dist(g.p,s)<s.r+12){hurt(g,s.damage);s.time=0}
      continue;
    }
    for(const m of g.mobs){
      if(m.hp<=0||m.birth>0||s.hit.includes(m.id)||dist(s,m)>m.r+s.r)continue;
      s.hit.push(m.id);
      if(s.burst){
        const r=75*scale(g);
        areaHit(g,s,r,s.damage,{ice:.58});effect(g,'pulse',s,r,s.color);
        if(s.burst===2)for(let j=0;j<6;j++)shot(g,'shard',s,j*PI/3,403,6,.57,s.damage*.32,s.color,{hit:[m.id]});
      }else hit(g,m,s.damage,{crit:s.crit||s.lucky,knock:20,ice:s.ice,burn:s.burn,from:s});
      if(patterns.impact(g,s,m))break;
      if(!s.pierce){s.time=0;break}
      s.pierce--;
    }
  }
  g.shots=g.shots.filter(b=>b.time>0);
}
// Warnings are separate from damage. The displayed shape and collision test use the same data.
function hazard(g,dt){
  if(bossFloor(g.floor))return;
  if(g.affix)patterns.modifier(g);
  if((g.hazard-=dt)>0)return;
  const {area:id,p}=g,c=areas[id][3];
  g.hazard=Math.max(3.4,4.96-.167*g.floor)*rules(g).tempo;
  patterns.hazard(g,id,p,c);
  const at=()=>({x:132+rand(g)*736,y:128+rand(g)*344});
  if(id==='garden')field(g,'poison',p,74,1.16,3,8,'#b0eb68');
  if(id==='forge')for(let i=0;i<4;i++)field(g,'lava',i===0?p:at(),67,1.11+.23*i,.5,12,c);
  if(id==='lake'){
    for(let i=-1;i<=1;i++)field(g,'line',{x:0,y:p.y+i*147},30,1.38,.5,10,c,{angle:0});
  }
  if(id==='bridge'){
    for(let i of [-1,1])field(g,'line',{x:0,y:300+i*112},35,1.12,1.4,9,'#ffa767',{angle:0});
    field(g,'lava',{x:p.x,y:300},47,1.65,.38,10,'#ffc778');
  }
  if(id==='dune')field(g,'sand',p,132,.74,3.6,9,'#ffcd6e');
  if(id==='gear')field(g,'beam',{x:500,y:300},9,1.32,3.55,9,c,{angle:rand(g)*PI});
  if(id==='grove'){
    const x=clamp(p.x,170,830),gap=Math.floor(rand(g)*4)+1;
    for(let i=0;i<6;i++)if(i!==gap)field(g,'thorn',{x,y:88+i*86},43,1.18,2.94,10,c);
  }
  if(id==='storm')for(let a of [0,PI/2])field(g,'line',p,32,1.16,.47,12,c,{angle:a});
}
function inside(f,p){
  const d=dist(f,p);
  if(f.angle!==undefined)return Math.abs(Math.sin(f.angle)*(p.x-f.x)-Math.cos(f.angle)*(p.y-f.y))<f.r+7;
  return (!f.inner||d>f.inner-7)&&d<(['sand','pool'].includes(f.kind)?f.r*.38:f.r)+7;
}
function fields(g,dt){
  const p=g.p;
  for(const f of g.fields){
    if(f.delay>0){f.delay-=dt;continue}
    if(f.kind==='beam')f.angle+=dt*(f.turn??.71);
    if(f.vx)f.x+=f.vx*dt;
    if(f.pull)for(const m of g.mobs){
      if(!m.boss&&m.hp>0&&dist(m,f)<f.r+m.r&&dist(m,f)>11){
        const a=angle(m,f);m.x+=Math.cos(a)*f.pull*dt;m.y+=Math.sin(a)*f.pull*dt;confine(g,m,m.r);
      }
    }
    const d=dist(f,p);
    if(f.kind==='pool'&&d<f.r)p.slow=g.time+.3;
    if(f.kind==='sand'&&d<f.r&&p.dash<=0){
      const a=angle(p,f);p.x+=dt*98*Math.cos(a);p.y+=dt*98*Math.sin(a);confine(g,p);
    }
    f.cd-=dt;f.time-=dt;
    if(f.friendly&&f.cd<=0){
      g.luckyStrike=f.lucky===true;
      if(!patterns.fieldTick(g,f))areaHit(g,f,f.r,f.damage,{ice:f.ice,burn:f.burn,knock:f.knock});
      delete g.luckyStrike;
      if(f.kind==='blast'||f.kind==='meteor'||f.kind==='mine')effect(g,'pulse',f,f.r,f.color,.34,{heavy:f.kind==='meteor'});
      f.cd=f.period||5;
    }else if(!f.friendly&&inside(f,p))hurt(g,f.damage);
  }
  g.fields=g.fields.filter(f=>f.time>0);
}
function charge(m,p,velocity,delay=.7){
  m.wind=delay;m.charge=angle(m,p);m.velocity=velocity;
}
function bossAct(g,m,a){
  const p=g.p,k=m.kind,n=m.pattern++%4,phase=m.stage,c=foes[k][6];
  m.cd=(phase===1?2.35:phase===2?1.87:1.58)*rules(g).tempo*Math.max(.76,1-.008*depth(g.floor));
  if(g.difficulty>=2&&n===1&&g.mobs.length<5)spawn(g,pick(g,areas[k][2].split(' ')),edge(g),g.difficulty===3);
  if(n===3&&g.mobs.length<6){
    for(let i=0;i<phase+1;i++)spawn(g,pick(g,areas[k][2].split(' ')),edge(g));
  }
  if(k==='king'){
    if(n===0||n===3){
      ring(g,m,9+phase*3,a,146+12*phase,12,9,c);
      if(phase>=2)g.schedule.push({kind:'ring',time:.48,source:m.id,a:a+.19});
    }else if(n===1){
      field(g,'crown',p,104,1.18,.4,16,c);
      for(let i=0;i<phase+1;i++)field(g,'crown',offset(p,TAU*i/(phase+1),156),70,1.43,.42,13,c);
    }else charge(m,p,577);
  }else if(k==='turtle'){
    if(n%2===0)charge(m,p,715,.87);
    else{
      for(let i=-phase;i<=phase;i++)field(g,'lava',{x:p.x+97*i,y:p.y},73,1+.17*Math.abs(i),1.17,15,c);
      ring(g,m,7+phase,a,165,13,10,'#ff8748');
    }
  }else if(k==='owl'){
    if(n===1||n===3){
      field(g,'line',p,30,1.02,.6,14,c,{angle:a});
      field(g,'line',p,30,1.02,.6,14,c,{angle:a+PI/2});
      if(phase>1)field(g,'frost',p,122,1.55,.68,12,c);
    }else{
      for(let j=-3-phase;j<=3+phase;j++)enemyShot(g,m,a+j*.219,223+phase*17,12,8,c);
      g.schedule.push({kind:'fan',source:m.id,a:a+.12,time:.47});
    }
  }else patterns.boss(g,m,a,n,phase,c);
}
function enemies(g,dt){
  const p=g.p;
  for(const m of g.mobs){
    if(m.hp<=0)continue;
    m.birth-=dt;m.hit-=dt;
    if(m.birth>0)continue;
    if(m.elite&&m.birth<=0&&g.difficulty>=2){
      if(m.volley==null)m.volley=1.29;
      m.volley-=dt;
      if(m.volley<=0&&m.ice<=0){
        const a=angle(m,p);
        for(let j=-1;j<=1;j++)enemyShot(g,m,a+j*.38,177,10,8,'#ffbe64');
        m.volley=3.27;
      }
    }
    if(m.ward>0)m.ward-=dt;
    if(m.haste>0)m.haste-=dt;
    if(m.slow>0)m.slow-=dt;
    if(m.burn>0){
      m.burn-=dt;m.tick-=dt;
      if(m.tick<=0){m.tick=.45;hit(g,m,m.fire)}
      if(m.hp<=0)continue;
    }
    const a=angle(m,p),d=dist(m,p),k=m.kind,time=g.time+m.spin;
    let dir=a,v=m.speed*(g.affix==='rush'?1.15:1)*(m.slow>0?.56:1)*(m.haste>0?1.31:1);
    if(patterns.jump(g,m,dt))continue;
    m.ice-=dt;
    if(m.ice>0)continue;
    if(m.boss){
      const next=m.hp>m.max*.65?1:m.hp>m.max*.32?2:3;
      if(next>m.stage){
        m.stage=next;m.cd=.46;event(g,'rage',{stage:next});
        effect(g,'pulse',m,125,foes[k][6],.68);
      }
      v*=1+.12*(m.stage-1);
    }
    if(m.wind>0){
      m.wind-=dt;v=0;
      if(m.wind<=0)m.rush=m.boss?.61:.42;
    }else if(m.rush>0){
      dir=m.charge;v=m.velocity;m.rush-=dt;
      if(k==='wolf'&&g.tick%6===0)field(g,'trace',m,32,.49,.88,9,'#8aabff');
      if(k==='turtle'&&g.tick%5===0)field(g,'lava',m,39,.57,1.51,13,'#ff8e46');
      if(m.rush<=0&&m.boss)ring(g,m,7+m.stage,m.charge,142,11,8,foes[k][6]);
    }else{
      m.cd-=dt/(m.boss?1:rules(g).tempo);
      if(m.boss){
        if(m.cd<=0)bossAct(g,m,a);
        if(['owl','oracle','phoenix'].includes(k)&&d<216)dir+=Math.sin(time*.73)>0?1.96:-1.96;
      }else{
        switch(k){
          case 'bat':dir+=Math.sin(time*5)*.76;break;
          case 'snake':dir+=Math.sin(time*6)*.6;v*=1.16+.42*Math.cos(time*3);break;
          case 'beetle':case 'sting':
            if(m.cd<=0&&d<380){charge(m,p,k==='beetle'?470:550);m.cd=2.96}
            break;
          case 'cap':
            if(m.cd<=0&&d<285){field(g,'poison',m,95,.9,2.15,8,'#bfdf57');m.cd=4.6}
            break;
          case 'imp':case 'eye':case 'guard':
            if(d<246)dir+=(Math.sin(m.spin)>0?1:-1)*(d<154?1.76:1.43);
            if(m.cd<=0){
              m.cd=k==='eye'?2.95:2.6;
              if(k==='guard')ring(g,m,5,time,129,9,7,'#ffad5d');
              else if(k==='eye')field(g,'line',m,15,1.06,.31,10,'#ff75b7',{angle:a});
              else enemyShot(g,m,a,197,10,9);
            }break;
          case 'ghost':v*=1.05+Math.sin(time*3)*.76;break;
          case 'slime':v*=1+.67*Math.cos(time*5);break;
          default:({dir,v}=patterns.mob(g,m,a,d,time,dir,v));
        }
      }
    }
    m.x+=(v*Math.cos(dir)+m.vx)*dt;m.y+=(v*Math.sin(dir)+m.vy)*dt;
    m.vx*=.86;m.vy*=.86;
    for(const n of g.mobs){
      if(n===m||n.hp<=0||n.birth>0||m.boss||m.rush>0)continue;
      const gap=m.r+n.r-dist(m,n);
      if(gap>0){const q=angle(n,m);m.x+=Math.cos(q)*gap*.25;m.y+=Math.sin(q)*gap*.25}
    }
    confine(g,m,m.r);
    if(dist(m,p)<m.r+12){
      hurt(g,m.attack);
      if(!m.boss&&!m.rush){m.vx-=Math.cos(a)*34;m.vy-=Math.sin(a)*34}
    }
  }
}
function cleanup(g,dt){
  g.mobs=g.mobs.filter(m=>m.hp>0);
  for(const e of g.effects)e.time-=dt;
  g.effects=g.effects.filter(e=>e.time>0);
  const p=g.p;
  for(const d of g.drops){
    d.age+=dt;
    const len=dist(d,p);
    if(len<19){
      talents.collect(g,d.kind,true);
      d.taken=true;event(g,'pickup',{kind:d.kind});
    }else if(d.age>3.4||len<G.collect(g)||!g.mobs.length){
      const a=angle(d,p),v=Math.min(len,dt*(373+145*d.age));d.x+=Math.cos(a)*v;d.y+=Math.sin(a)*v;
    }
  }
  g.drops=g.drops.filter(d=>!d.taken);
  if(g.phase!=='play')return;
  if(bossFloor(g.floor)?!g.mobs.some(m=>m.boss):g.floorKills>=g.target){clear(g);return}
  if(p.xp>=need(g))level(g);
}
function step(g,input={}){
  if(g.phase!=='play')return;
  g.tick++;g.time+=dt;g.roomTime+=dt;g.streak-=dt;
  wave(g,dt);hazard(g,dt);
  if(g.difficulty)patterns.pressure(g);
  for(const ev of g.schedule){
    ev.time-=dt;if(ev.time>0)continue;
    if(ev.kind==='echo'){attack(g,true);continue}
    const m=g.mobs.find(b=>b.id===ev.source&&b.hp>0);if(!m)continue;
    if(ev.kind==='ring')ring(g,m,12,ev.a,168,12,8,'#e187ff');
    if(ev.kind==='fan')for(let j=-4;j<=4;j++)enemyShot(g,m,ev.a+j*.22,233,11,8,'#9bffff');
  }
  g.schedule=g.schedule.filter(e=>e.time>0);
  player(g,input,dt);missiles(g,dt);fields(g,dt);
  if(g.phase==='play')enemies(g,dt);
  cleanup(g,dt);
}
function save(g){return JSON.stringify({...g,events:[]})}
// Treat a local save as a complete snapshot. Never enter a partially usable
// battle or put a player into a draft without a valid choice.
function restore(data){
  try{
    const g=JSON.parse(data),nums=(o,keys)=>keys.split(' ').every(k=>Number.isFinite(o?.[k]));
    const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
    const id=(table,k)=>typeof k==='string'&&Object.hasOwn(table,k);
    const distinct=(a,valid)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(valid);
    const quest=k=>id(D.trials,k),room=r=>id(areas,r?.area)&&bossFloor(g.floor+1)===bosses.includes(r.area)&&
      (r.trial==null||quest(r.trial))&&(!r.affix||id(D.affixes,r.affix));
    if(g?.version===2){
      // v2 runs in progress keep their room, cards and checkpoint. The old final
      // boss is now a midpoint. Five-floor completion times stay in the old book.
      if(g.floor>5||!Array.isArray(g.completed))return null;
      Object.assign(g,{version:3,difficulty:g.hard?1:0,endless:false,affix:'',floorHits:0,still:0,defeated:[],
        growth:{...startExtras(),quests:g.completed.length}});
      g.cool.quiver=0;g.cool.mod=3.5;g.cool.pressure=4.3;g.cool.mercy=0;
      talents.refresh(g);
    }
    if(g?.version===3){
      Object.assign(g,{version:4,points:g.phase==='skill'?1:0,stats:{},pin:'',bonusLife:Math.min(96,Math.max(0,g.p.max-100))});
      g.cool.regen=6;
      g.power=Math.min(.70,g.power);g.haste=Math.min(.75,g.haste);
      if(g.phase==='skill'&&g.choices?.every(k=>id(skills,k)))g.choices=G.draft(g,draw);
    }
    if(g?.version!==4||!record(g.stats)||Object.entries(g.stats).some(([k,n])=>!G.isAttr(k)||!Number.isInteger(n)||n<1||n>G.max(k))||
       !Number.isInteger(g.points)||g.points<0||g.points>9||!Number.isFinite(g.bonusLife)||g.bonusLife<0||g.bonusLife>96||
       (g.pin!==''&&(typeof g.pin!=='string'||!G.max(g.pin)))||!Number.isFinite(g.cool?.regen)||
       !Number.isInteger(g.difficulty)||!rules(g)||typeof g.endless!=='boolean'||
       !record(g.growth)||!nums(g.growth,'bossKills crystals criticals legacy quests crafted forged')||
       !nums(g,'floorHits still')||!distinct(g.defeated,k=>bosses.includes(k))||
       (g.affix!==''&&!id(D.affixes,g.affix))||!['skill','route','play','chest'].includes(g.phase)||
       !id(weapons,g.weapon)||!bosses.includes(g.boss)||!id(areas,g.area)||
       !Number.isSafeInteger(g.floor)||g.floor<1||(!g.endless&&g.floor>D.goal)||bossFloor(g.floor)!==bosses.includes(g.area)||
       !Array.isArray(g.route)||!g.route.every(k=>id(areas,k))||g.route.length!==Math.min(16,g.floor)||g.route.at(-1)!==g.area||
       !distinct(g.loot,k=>id(weapons,k))||!g.loot.includes(g.weapon)||
       !distinct(g.completed,quest)||!distinct(g.trialOrder,quest)||g.trialOrder.length!==3||
       !nums(g,'seed energy casts tick time roomTime target floorKills kills spawned nextSpawn hazard damage power haste rerolls nextId')||
       g.energy<0||g.energy>100||!nums(g.p,'x y hp max lv xp ax ay ifr cd dash face attack')||
       g.p.hp<=0||g.p.hp>g.p.max||(g.p.dash>0&&!nums(g.p,'dx dy'))||
       !nums(g.cool,'attack hail lightning meteor shield spirit surge dew ember')||
       !Array.isArray(g.limit)||g.limit.length!==2||!g.limit.every(Number.isFinite)||g.limit[0]>=g.limit[1])return null;
    if(!record(g.ability)||Object.entries(g.ability).some(([k,n])=>!id(skills,k)||!Number.isInteger(n)||n<1||n>skills[k][4])||
       !record(g.gear)||Object.entries(g.gear).some(([slot,k])=>!id(gear,k)||gear[k][1]!==slot)||
       (g.ult!==null&&!nums(g.ult,'cd left waves'))||
       (g.awaitRoom!=null&&(g.phase!=='skill'||!room(g.awaitRoom))))return null;
    const t=g.trial;
    if(t!==null&&(!quest(t.id)||!Array.isArray(t.points)||t.points.length!==(t.id==='lantern'?3:1)||
        !t.points.every(p=>nums(p,'x y'))||!nums(t,'progress')||typeof t.done!=='boolean'||
        (t.id==='chase'&&!nums(t,'angle'))))return null;
    for(const k of ['mobs','shots','drops','fields','effects','schedule','events','choices']){
      if(!Array.isArray(g[k]))return null;
    }
    if(g.mobs.some(m=>!id(foes,m.kind)||!nums(m,'id x y hp max speed r attack birth vx vy cd'))||
       g.shots.some(s=>!nums(s,'x y vx vy r time damage')||!Array.isArray(s.hit))||
       g.fields.some(f=>!nums(f,'x y r time delay cd'))||g.drops.some(d=>!nums(d,'x y age'))||
       g.effects.some(e=>!nums(e,'x y time r life'))||g.schedule.some(e=>!nums(e,'time')))return null;
    const cards=g.choices;
    if(g.phase==='play'&&cards.length)return null;
    if(g.phase==='skill'&&(!cards.length||cards.length>4||!distinct(cards,k=>G.eligible(g,k))))return null;
    if(g.phase==='chest'&&(cards.length!==3||!cards.every(k=>id(gear,k)||id(weapons,k))))return null;
    if(g.phase==='route'&&(!cards.length||!cards.every(r=>room(r)&&id(rewards,r.bonus))))return null;
    if(g.mobs.some(m=>m.jump&&!nums(m.jump,'x y startX startY wait left')))return null;
    if(g.phase==='play'&&bossFloor(g.floor)&&!g.mobs.some(m=>m.boss&&m.kind===g.area))return null;
    talents.refresh(g);
    return g;
  }catch{return null}
}
return {growth:G,bonusSpeed:talents.speed,bossFloor,rules,wisps:talents.wisps,init,begin,choose,reroll,step,save,restore,blades,pets,escorts,art,awakened,dashCD,nearest,need,dist,angle,inside,dt,W,H};
})();
if(typeof module!=='undefined')module.exports=TinyVault;
