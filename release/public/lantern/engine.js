'use strict';
// World coordinates are feet on the street. All durations are 60 Hz ticks.
const Lantern = (() => {
  const streets = [
    {name:'桂花巷', sign:'桂花酿', boss:'铜铃狸', pattern:'dash ring aim', mob:['ppk','pfpk','Bp']},
    {name:'锦鲤渡', sign:'渡口鱼行', boss:'翻江鲤', pattern:'fan aim dash fan', mob:['fkpk','spfp','Bkf']},
    {name:'伞匠街', sign:'听雨伞铺', boss:'百骨伞', pattern:'aim ring fan aim', mob:['spkp','kfskf','Bps']},
    {name:'焰火坊', sign:'万焰花炮', boss:'飞火鸢', pattern:'fan dash aim dash', mob:['ffkpk','ssfpk','Bfkf']},
    {name:'望月楼', sign:'望月楼', boss:'蚀月魁', pattern:'dash fan ring aim fan', mob:['spfkk','ssffkp','Bskf']}
  ];
  const gifts = {
    claw:['金爪','每一击狮舞伤害 +1'],
    hide:['锦袍','体力上限 +3，立即补满'],
    roar:['震鼓','招架范围扩大，反击伤害 +4'],
    spring:['踏云','腾跃冷却减半，落地伤害 +3'],
    silk:['流苏','绣球伤害 +3，接球范围加大'],
    glow:['长明','每波多 10 秒，收灯吸附范围翻倍']
  };
  const hp = {p:10,k:8,f:9,s:16,B:90};
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const dist = (a,b) => Math.hypot(a.x-b.x,(a.y-b.y)*1.6);
  function nearest(list,a,test=()=>true) {
    let best=null,d=Infinity;
    for(const b of list) {
      const r=dist(a,b);
      if(test(b) && r<d){ best=b; d=r; }
    }
    return best;
  }
  function random(s) {
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function event(s,kind,o,label='',side=0) {
    s.events.push({kind,x:o.x,y:o.y,label,side});
  }
  function move(o,dx,dy) {
    o.x=clamp(o.x+dx,54,1066);
    o.y=clamp(o.y+dy,333,560);
  }
  function score(s,n) {
    s.score+=Math.round(n*(1+Math.min(s.combo,30)/20));
  }
  const beats = s=>Math.abs(((s.tick+20)%40)-20);
  const has=(s,k)=>s.perks.includes(k);
  function lineup(s) {
    return (s.mode==='short'?['ppkp','pkfsp','Bpk']:streets[s.stage].mob)[s.wave]+
      (s.mode==='long'?['pk','fp',s.stage>1?'ps':'k'][s.wave]:'')+
      (s.count===2?['pk','pf','k'][s.wave]:'');
  }
  function create(mode='short',count=1,seed=1) {
    const s={mode:mode==='long'?'long':'short',count:count===2?2:1,seed:seed>>>0,
      stage:0,wave:0,perks:[],score:0,lamps:0,peak:0,parries:0,catches:0,events:[]};
    wave(s);
    return s;
  }
  function checkpoint(s){
    const {count,seed,stage,wave,perks,score,lamps,peak,parries,catches}=s;
    return {v:1,count,seed,stage,wave,perks:[...perks],score,lamps,peak,parries,catches};
  }
  function restore(data){
    try{
      const c=typeof data==='string'?JSON.parse(data):data;
      if(!c||c.v!==1||![1,2].includes(c.count)||!Array.isArray(c.perks)||
        c.perks.length!==c.stage||new Set(c.perks).size!==c.stage||
        c.perks.some(k=>typeof k!=='string'||!Object.hasOwn(gifts,k)))return null;
      const s=create('long',c.count);
      for(const key of ['seed','stage','wave','score','lamps','peak','parries','catches']){
        if(!Number.isInteger(c[key])||c[key]<0||c[key]>(key==='seed'?4294967295:99999999))return null;
        s[key]=c[key];
      }
      if(s.stage>=streets.length||s.wave>2)return null;
      s.perks=[...c.perks];
      wave(s);
      return s;
    }catch{return null;}
  }
  // Each wave is its own challenge. A retry recreates its formation and score.
  function wave(s) {
    s.save=checkpoint(s);
    const max=has(s,'hide')?13:10;
    Object.assign(s,{tick:0,phase:'play',combo:0,comboTime:0,clear:0,
      time:60*((s.wave===2?65:45)+(has(s,'glow')?10:0)),enemies:[],drops:[],shots:[],events:[],
      players:Array.from({length:s.count},(_,i)=>({id:i,x:222-i*110,y:422+68*i,
        hp:max,max,dir:1,hurt:0,safe:54,guard:0,drum:0,jump:0,leap:0,hit:0,chain:0,link:0})),
      ball:{owner:0,cd:0,stack:0,bonus:0},pending:lineup(s).split(''),spawn:0,lastLamp:-1});
    // Keep the lead pair (or the boss) predictable. The rest arrive in a seeded order.
    const lead=s.wave===2?1:2;
    for(let j=s.pending.length-1;j>lead;j--){
      const i=lead+Math.floor(random(s)*(j-lead+1));
      [s.pending[i],s.pending[j]]=[s.pending[j],s.pending[i]];
    }
    for(let i=0;i<Math.min(3,s.wave===2?1:2+s.count-1);i++)spawn(s);
  }
  function spawn(s) {
    const kind=s.pending.shift(),boss=kind==='B';
    const max=Math.round((hp[kind]+(boss?s.stage*25:s.stage))*(s.count===2?(boss?1.65:1.2):1));
    const n=lineup(s).length-s.pending.length;
    const index=(n+Math.floor(random(s)*2))%3;
    const late=s.tick>0;
    const x=late?(s.players[0].x>560?64:1056):boss?854:540+n*107;
    const y=boss?447:late?350+random(s)*195:362+index*84;
    s.enemies.push({kind,boss,x,y,max,hp:max,dir:x>450?-1:1,flash:0,stun:0,
      cd:late?42:22,wind:0,pattern:0,variant:n,armor:kind==='s'?1:0});
    s.spawn=boss?195:142-s.stage*10;
    event(s,'spawn',{x,y},boss?streets[s.stage].boss:'');
  }
  function damage(s,e,n,from,power=false) {
    if(e.hp<=0)return;
    if(e.armor&&!power&&e.dir*(from.x-e.x)>0){
      n=1;
      event(s,'block',e,'破盾用跃');
    }else if(power)e.armor=0;
    e.hp=Math.max(0,e.hp-n);
    e.flash=7;
    if(!e.boss&&!e.wind) {
      e.stun=Math.max(e.stun,power?26:11);
      move(e,Math.sign(e.x-from.x)*(power?32:9),0);
    }
    s.combo++;s.comboTime=124;s.peak=Math.max(s.peak,s.combo);
    score(s,25*n);
    event(s,'hit',e,'',Math.sign(e.x-from.x));
    if(e.hp===0) {
      score(s,e.boss?1200:120);
      s.drops.push({x:e.x,y:e.y,age:0,boss:e.boss});
      event(s,'break',e);
    }
  }
  function area(s,o,rx,ry,n) {
    for(const e of s.enemies)
      if(Math.hypot((e.x-o.x)/rx,(e.y-o.y)/ry)<=1)damage(s,e,n,o,true);
  }
  function parry(s,p,source){
    if(p.guard<=0)return false;
    if(p.counter!==s.tick){
      p.counter=s.tick;s.parries++;
      const big=has(s,'roar');
      const r=big?310:207;
      const n=(big?10:6)+(p.perfect?3:0);
      event(s,'counter',p,p.perfect?'合拍反震':'反震');
      area(s,p,r,r*.69,n);
      if(source&&Math.hypot((source.x-p.x)/r,(source.y-p.y)/(r*.69))>1)damage(s,source,n,p,true);
      for(const e of s.enemies)if(e===source||dist(p,e)<r){
        e.stun=50;e.wind=0;e.cd=55;
      }
      score(s,200);p.safe=32;
    }
    return true;
  }
  function hurt(s,p,n,source){
    if(p.hp<=0||p.jump>0||parry(s,p,source)||p.safe)return;
    p.hp=Math.max(0,p.hp-n);
    p.safe=72;p.hurt=17;p.hit=0;s.combo=0;
    move(p,Math.sign(p.x-source.x)*38,0);
    event(s,'ouch',p,p.hp?'-'+n:'击鼓救援');
    if(!p.hp&&s.ball.owner===p.id)s.ball.owner=1-p.id;
  }
  function toss(s,p) {
    const b=s.ball;
    const target=nearest(s.enemies,p,e=>e.hp>0);
    if(b.owner!==p.id||b.cd||!target)return;
    p.dir=Math.sign(target.x-p.x)||p.dir;
    Object.assign(b,{owner:-1,x:p.x,y:p.y,age:0,sender:p.id,target,seen:[],back:false,
      stack:b.bonus?Math.min(3,b.stack+1):0,bonus:0});
    event(s,'throw',p,b.stack?'彩连 ×'+(b.stack+1):'');
  }
  function catchBall(s,p,manual){
    const b=s.ball;
    Object.assign(b,{owner:p.id,cd:manual?(p.id===b.sender?51:22):26,bonus:manual?132:0});
    if(manual){
      s.catches++;score(s,130);
      event(s,'catch',p,'接彩');
    }else b.stack=0;
    delete b.target;delete b.seen;
  }
  function ballStep(s){
    const b=s.ball;
    if(b.owner>=0){
      if(b.cd)b.cd--;
      if(b.bonus)b.bonus--;
      return;
    }
    b.age++;
    const t=b.target,d=dist(t,b);
    const speed=b.back?15:23;
    const f=Math.min(1,speed/Math.max(d,1));
    b.x+=(t.x-b.x)*f;b.y+=(t.y-b.y)*f;
    for(const e of s.enemies){
      if(e.hp<=0||b.seen.includes(e)||dist(e,b)>69)continue;
      b.seen.push(e);
      damage(s,e,4+b.stack*2+(has(s,'silk')?3:0),b,true);
    }
    if(!b.back&&(d<=speed||b.age>=62)){
      const p=s.players.find(p=>p.hp&&p.id!==b.sender)||s.players[b.sender];
      b.target={x:p.x,y:p.y};b.back=true;b.wait=0;
    }else if(b.back){
      const p=nearest(s.players,b,p=>p.hp>0);
      if(!p)return;
      const receiver=s.players.find(q=>q.hp&&q.id!==b.sender);
      if(receiver&&dist(receiver,b)<(has(s,'silk')?142:82))catchBall(s,receiver,true);
      else if((!receiver||b.wait>12)&&dist(p,b)<(has(s,'silk')?142:82))catchBall(s,p,true);
      else if(d<=speed&&++b.wait>=95)catchBall(s,p,false);
    }
  }
  function playerStep(s,p,i) {
    if(!p.hp)return;
    for(const k of ['safe','hurt','guard','drum','hit','link','leap'])if(p[k])p[k]--;
    if(p.jump){
      move(p,p.vx,p.vy);
      if(p.jump<=10&&p.jump>=4){
        for(const e of s.enemies){
          if(!e.hp||p.rammed.includes(e)||dist(e,p)>83)continue;
          p.rammed.push(e);
          damage(s,e,2,p,true);
          event(s,'ram',e,'顶撞');
        }
      }
      if(--p.jump===0){
        delete p.rammed;
        area(s,p,148,86,has(s,'spring')?8:5);
        event(s,'land',p);p.safe=14;
      }
      return;
    }
    if(p.hurt)return;
    const x=clamp(i.x||0,-1,1),y=clamp(i.y||0,-1,1);
    const norm=Math.max(1,Math.hypot(x,y));
    if(i.drum&&!p.drum){
      p.perfect=beats(s)<=6;
      p.guard=p.perfect?28:20;p.drum=52;p.hit=0;
      event(s,'drum',p,p.perfect?'合拍':'');
      for(const q of s.players)if(!q.hp&&dist(q,p)<158){
        q.hp=4;q.safe=100;
        event(s,'catch',q,'起狮');
      }
    }
    if(p.guard)return;
    if(i.ball)toss(s,p);
    if(i.leap&&!p.leap){
      p.jump=32;p.rammed=[];p.leap=has(s,'spring')?66:116;p.hit=0;
      p.vx=(x||y?x/norm:p.dir*.68)*7.6;p.vy=y/norm*4.2;
      p.dir=Math.sign(p.vx)||p.dir;
      event(s,'leap',p);
      return;
    }
    if(x&&!p.hit)p.dir=Math.sign(x);
    const v=p.hit?3.6:5.4;
    move(p,x*v/norm,y*v*.69/norm);
    if(i.attack&&!p.hit){
      const target=nearest(s.enemies,p,e=>e.hp>0);
      if(target&&dist(p,target)<192){
        p.dir=Math.sign(target.x-p.x)||p.dir;
        move(p,0,clamp(target.y-p.y,-17,17));
      }
      p.chain=p.link?p.chain%3+1:1;
      p.link=41;p.hit=p.chain===3?26:16;
      const perfect=beats(s)<=5;
      event(s,'swipe',p,'',p.dir);
      for(const e of s.enemies){
        const dx=p.dir*(e.x-p.x);
        if(Math.abs(e.y-p.y)<(e.boss?74:56)&&dx>-48&&dx<(e.boss?159:137)){
          damage(s,e,(p.chain===3?4:2)+Number(has(s,'claw'))+Number(perfect),p,p.chain===3);
        }
      }
    }
  }
  function intent(s,e,p) {
    const seq=streets[s.stage].pattern.split(' ');
    const type=e.boss?seq[e.pattern++%seq.length]:({p:'cut',s:'smash',k:'dash',f:'fan'})[e.kind];
    const furious=e.boss&&e.hp<=e.max*.5;
    const duration=(e.boss?58:e.kind==='k'?37:44)-s.stage*2-(furious?9:0);
    const dx=p.x-e.x,dy=p.y-e.y;
    const dir=Math.sign(dx)||e.dir;
    const a={type,x:e.x,y:e.y,rx:115,ry:61,dir,angle:Math.atan2(dy,dx),duration};
    if(type==='aim') Object.assign(a,{x:p.x,y:p.y,rx:161,ry:95});
    if(type==='ring') Object.assign(a,{rx:244,ry:151});
    if(type==='dash'){
      const end=clamp(p.x+dir*(e.boss?220:92),54,1066);
      Object.assign(a,{end,x:(e.x+end)/2,rx:Math.abs(e.x-end)/2+60,ry:e.boss?66:47});
    }
    if(type==='smash') Object.assign(a,{rx:149,ry:91});
    if(type==='cut')a.x+=dir*44;
    e.action=a;e.wind=duration;e.dir=dir;
    event(s,'warn',e);
  }
  function attack(s,e) {
    const a=e.action;
    e.cd=e.boss?(e.hp<e.max/2?28:50):65;
    if(a.type==='fan'){
      const spread=e.boss?2:0;
      for(let k=-spread;k<=spread;k++){
        const r=a.angle+k*.24;
        s.shots.push({x:e.x,y:e.y,vx:Math.cos(r)*6.1,vy:Math.sin(r)*6.1,source:e});
      }
      event(s,'fan',e);
    }else{
      event(s,'strike',a,'',a);
      for(const p of s.players){
        const dx=Math.abs(p.x-a.x)/a.rx,dy=Math.abs(p.y-a.y)/a.ry;
        if((a.type==='dash'?Math.max(dx,dy):Math.hypot(dx,dy))<=1){
          hurt(s,p,e.boss||e.kind==='s'?3:2,e);
          if(e.stun)break;
        }
      }
      if(a.type==='dash'&&!e.stun)e.x=a.end;
    }
  }
  function enemyStep(s,e){
    if(!e.hp)return;
    if(e.flash)e.flash--;
    if(e.stun){e.stun--;return;}
    if(e.wind){if(!--e.wind)attack(s,e);return;}
    const p=nearest(s.players,e,p=>p.hp>0);
    if(!p)return;
    const dx=p.x-e.x,dy=p.y-e.y;
    e.dir=Math.sign(dx)||e.dir;
    const type=e.boss?streets[s.stage].pattern.split(' ')[e.pattern%streets[s.stage].pattern.split(' ').length]:e.kind;
    const far=['k','dash','f','fan','aim'].includes(type);
    const ranged=['f','fan','aim'].includes(type);
    const reach=ranged?620:far?450:e.boss?182:99;
    const speed=({p:1.74,f:1.41,s:1.23,k:2.65,B:2.25})[e.kind]+s.stage*.18;
    const ready=Math.abs(dx)<reach&&(ranged||Math.abs(dy)<(e.boss?82:38));
    if(e.cd)e.cd--;
    if(ready&&!e.cd){intent(s,e,p);return;}
    if(!ready||e.cd>20){
      const space=ranged?288:far?146:65;
      move(e,e.dir*speed*clamp((Math.abs(dx)-space)/28,ranged?-1:0,1),
        clamp(dy,-speed*.76,speed*.76));
    }
    for(const m of s.enemies)if(e!==m&&m.hp&&dist(e,m)<69)move(e,e.x>m.x?.75:-.75,e.y>m.y?.5:-.5);
  }
  function collect(s){
    s.drops=s.drops.filter(l=>{
      l.age++;
      const p=nearest(s.players,l,p=>p.hp>0);
      if(!p)return true;
      const d=dist(l,p);
      if(d<(has(s,'glow')?240:120)||l.age>420){
        l.x+=(p.x-l.x)*.17;l.y+=(p.y-l.y)*.17;
      }
      if(d>45)return true;
      for(const q of s.players)if(q.hp)q.hp=Math.min(q.max,q.hp+1);
      const relay=s.lastLamp!==-1&&s.lastLamp!==p.id;
      s.lastLamp=p.id;
      s.lamps++;score(s,relay?360:180);event(s,'lamp',l,relay?'接力双分':'收灯 +1');
      return false;
    });
  }
  function step(s,inputs=[]){
    s.events=[];
    if(s.phase==='scroll'){
      if(--s.clear===0){s.wave++;wave(s);}
      return;
    }
    if(s.phase!=='play')return;
    s.tick++;
    if(s.comboTime&&!--s.comboTime)s.combo=0;
    if(s.pending.length&&(--s.spawn<=0||!s.enemies.length))spawn(s);
    s.players.forEach((p,k)=>playerStep(s,p,inputs[k]||{}));
    ballStep(s);
    for(const e of s.enemies)enemyStep(s,e);
    s.shots=s.shots.filter(o=>{
      o.x+=o.vx;o.y+=o.vy;
      const p=nearest(s.players,o,p=>p.hp&&!p.jump);
      if(p&&dist(o,p)<46){hurt(s,p,2,o.source);return false;}
      return o.x>0&&o.x<1120&&o.y>280&&o.y<610;
    });
    s.enemies=s.enemies.filter(e=>e.hp>0);
    collect(s);
    if(!s.players.some(p=>p.hp)||--s.time<=0){
      s.phase='lost';event(s,'lost',s.players[0]);return;
    }
    if(!s.pending.length&&!s.enemies.length&&!s.drops.length){
      score(s,Math.ceil(s.time/60)*12);
      s.phase=s.wave!==2?'scroll':s.mode==='short'||s.stage===4?'won':'gift';
      s.clear=92;
      event(s,'win',s.players[0]);
    }
  }
  function choices(s){
    return Object.keys(gifts).filter(k=>!has(s,k));
  }
  function choose(s,key){
    if(s.phase!=='gift'||!choices(s).includes(key))return false;
    s.perks.push(key);s.stage++;s.wave=0;wave(s);return true;
  }
  return {create,restore,step,choose,choices,streets,gifts,beats,dist};
})();
if(typeof module!=='undefined')module.exports=Lantern;
