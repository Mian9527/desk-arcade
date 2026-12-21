'use strict';
(function(root) {
  const rivals = [
    ['林潮','浪花','喜欢追身刺拳。挡住第一下，马上还击。',.18,1.8,250,.12,13,35],
    ['陶岳','石锚','贴身猛抡摆拳。后撤半步，刺拳截击。',.81,2,177,.09,11,31],
    ['江澈','逆流','刺完就退。压到边绳再出手。',.26,2.65,268,.22,8,26],
    ['罗鼎','铁门','高举双手。连续摆拳能击破抱架。',.54,2,210,.65,8,24],
    ['喻风','飞梭','频繁闪身抢攻。骗出闪避，等他回身。',.39,2.95,197,.42,5,19],
    ['钟砚','夜钟','时快时慢，擅长反击。看准拳峰再闪。',.59,2.55,201,.44,4,16]
  ].map(([name,title,tip,heavy,speed,range,defense,extra,delay]) =>
    ({name,title,tip,heavy,speed,range,defense,extra,delay}));
  const moves = {
    jab:{wind:10,recover:16,cost:12,power:7,reach:295},
    hook:{wind:21,recover:24,cost:23,power:15,reach:222},
    slip:{wind:0,recover:29,cost:18}
  };
  const cap = (v,a,b)=>Math.max(a,Math.min(b,v));
  function fresh(){
    return {sound:true,quick:0,best:0,crowns:0,stage:0,training:[0,0,0],award:false,corner:null};
  }
  function storage(getStore,onError){
    const key='boxing.profile.v1';
    return {
      load(){
        try{return decode(getStore().getItem(key))}
        catch{onError();return fresh()}
      },
      save(p){
        try{getStore().setItem(key,JSON.stringify(p));return true}
        catch{onError();return false}
      }
    };
  }
  function valid(n,max,min=0){return Number.isInteger(n)&&n>=min&&n<=max}
  function decode(raw){
    try{
      const p=JSON.parse(raw);
      if(typeof p.sound!=='boolean'||typeof p.award!=='boolean'||!valid(p.stage,12)||
        ![p.quick,p.best,p.crowns].every(n=>valid(n,1e8))||p.best>12||p.best<p.stage||
        !Array.isArray(p.training)||p.training.length!==3||!p.training.every(n=>valid(n,4))||
        p.training.reduce((a,b)=>a+b,0)+Number(p.award)!==Math.min(11,p.stage)||
        (p.stage===12&&p.award)) return fresh();
      if(p.corner!==null){
        const c=p.corner;
        if(p.award||p.stage>=12||!Array.isArray(c.hp)||c.hp.length!==2||
          !c.hp.every((n,i)=>valid(n,maxLife(p.stage,p.training,i),1))||
          !Array.isArray(c.cards)||!valid(c.cards.length,2,1)||
          !c.cards.every(a=>Array.isArray(a)&&a.length===2&&a.every(n=>valid(n,160)))) return fresh();
      }
      return p;
    }catch{return fresh()}
  }
  function maxLife(level,training,i){
    return i===0 ? 100+training[0]*6 : 90+5*(level%6)+(level>=6?18:0);
  }
  function bout(level=0,career=false,profile=fresh(),seed=Date.now()){
    if(!valid(level,11))throw RangeError('场次无效');
    const training=career?[...profile.training]:[0,0,0];
    const corner=career?profile.corner:null;
    const cards=corner?corner.cards.map(a=>[...a]):[];
    const fighters=[0,1].map(i=>{
      const max=maxLife(level,training,i);
      return {x:i?722:378,max,hp:corner?corner.hp[i]:max,energy:100,act:'idle',age:0,
        wind:0,length:0,stride:0,lock:0,counter:0,bonus:false,hurt:0,points:0,hits:0,counters:0};
    });
    return {level,career,training,cards,fighters,time:(career?32:40)*60,tick:0,
      phase:'fight',winner:null,ko:false,events:[],freeze:0,seed:seed>>>0,
      ai:{wait:24,retreat:0,cover:0,seen:false}};
  }
  function roll(s){
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function judge([a,b]){
    let margin=Math.abs(a-b);
    const low=margin===0?10:margin>=20?8:9;
    return a>b?[10,low]:[low,10];
  }
  function totals(s){
    return s.cards.map(judge).reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]);
  }
  function finish(s){
    s.cards.push(s.fighters.map(f=>f.points));
    s.ko=s.fighters.some(f=>!f.hp);
    if(!s.ko&&s.career&&s.cards.length<3){s.phase='rest';return}
    const [a,b]=s.ko?s.fighters.map(f=>f.hp):totals(s);
    s.phase='end';
    s.winner=a>b?0:a<b?1:2;
  }
  // Commit only completed rounds. An abandoned round can always be replayed.
  function record(p,s){
    if(s.phase==='fight'||s.recorded)return;
    s.recorded=true;
    if(!s.career){if(s.winner===0)p.quick++;return}
    p.corner=null;
    if(s.phase==='rest'){
      p.corner={cards:s.cards.map(a=>[...a]),hp:s.fighters.map(f=>Math.min(f.max,f.hp+16))};
    }else if(s.winner===0){
      p.stage++;
      p.best=Math.max(p.stage,p.best);
      if(p.stage===12)p.crowns++;
      else p.award=true;
    }
  }
  function train(p,i){
    if(!p.award||!valid(i,2)||p.training[i]>=4)return false;
    p.training[i]++;p.award=false;return true;
  }
  function reset(p){
    p.stage=0;p.training=[0,0,0];p.award=false;p.corner=null;
  }
  function cpu(s){
    const [p,f]=s.fighters,a=s.ai,d=f.x-p.x,r=rivals[s.level%6],pro=s.level>=6;
    a.wait--;a.retreat--;a.cover--;
    if(!moves[p.act]||p.age<2||p.age>=p.wind)a.seen=false;
    if(f.act!=='idle'&&f.act!=='guard')return {};
    if(!a.seen&&p.wind>p.age&&p.age>= (pro?3:6)&&d<=moves[p.act].reach+12){
      a.seen=true;
      if(roll(s)<r.defense+(pro?.14:0)&&f.energy>24){
        if((r.name==='喻风'||pro||r.name==='钟砚')&&roll(s)<.6)return {move:'slip'};
        a.cover=p.wind-p.age+4;
      }
    }
    if(a.cover>0)return {guard:true};
    if(f.energy<14||a.retreat>0&&!f.counter)return {dir:1};
    const ready=a.wait<=0||f.counter;
    const heavy=d<=218&&f.energy>=23&&roll(s)<r.heavy;
    if(ready&&(d<r.range+16||d<=290&&(f.counter||roll(s)<.023))){
      a.wait=r.delay+Math.floor(roll(s)*25)-(pro?9:0);
      if(r.name==='江澈'||roll(s)<.15)a.retreat=14+Math.floor(roll(s)*18);
      return {move:heavy?'hook':'jab'};
    }
    return {dir:d>r.range? -1:d<r.range-28?1:0};
  }
  function signal(s,i,type,value=0){s.events.push({i,type,value})}
  function act(s,i,input){
    const f=s.fighters[i],r=rivals[s.level%6];
    f.stride=0;
    if(f.hurt)f.hurt--;
    if(f.counter)f.counter--;
    if(f.lock)f.lock--;
    if(f.act!=='idle'&&f.act!=='guard'){
      if(++f.age<f.length)return;
      if(i===1&&moves[f.act])s.ai.wait+=f.length;
      f.act='idle';f.age=0;
    }
    f.wind=0;f.bonus=false;
    const k=input.move,m=Object.hasOwn(moves,k)?moves[k]:null;
    if(m&&f.energy>=m.cost){
      f.act=k;f.age=0;f.energy-=m.cost;f.lock=22;
      f.wind=m.wind+(m.wind&&i&&!s.pair?(r.extra+(s.level>=6?0:4)):0);
      f.length=f.wind+m.recover;
      f.bonus=!!(m.wind&&f.counter);
      f.counter=0;
      signal(s,i,k);
      return;
    }
    if(m)signal(s,i,'tired');
    if(input.guard){
      f.age=f.act==='guard'?f.age+1:0;f.act='guard';
      f.energy=Math.max(0,f.energy-.19);
      if(f.energy===0){broken(s,i);return}
    }else{
      f.act='idle';f.age=0;
      if(!f.lock)f.energy=Math.min(100,f.energy+(i&&!s.pair?.46:.55+s.training[1]*.065));
    }
    const speed=i&&!s.pair?r.speed+(s.level>=6?.35:0):3.55;
    f.stride=Math.sign(input.dir||0)*speed*(input.guard?.42:1);
    f.x=cap(f.x+f.stride,132,968);
  }
  function broken(s,i){
    const f=s.fighters[i];
    f.act='break';f.age=0;f.length=37;f.wind=0;f.energy=0;f.lock=0;f.counter=0;
    signal(s,i,'break');
  }
  function impact(s,i,d){
    const f=s.fighters[i],t=s.fighters[1-i],m=moves[f.act];
    if(!m||!f.wind||f.age!==f.wind)return;
    if(d>m.reach){
      signal(s,i,'miss');
      if(d<m.reach+55)t.counter=27;
      return;
    }
    if(t.act==='slip'&&t.age<21){
      t.counter=42;signal(s,1-i,'evade');s.freeze=3;return;
    }
    let power=m.power+(i?(s.level>=6?3:0):0)+(f.bonus?6+(i?0:s.training[2]*2):0);
    let kind=f.bonus?'counter':'hit';
    if(t.act==='guard'){
      const perfect=t.age<10;
      t.energy=Math.max(0,t.energy-(perfect?4:f.act==='hook'?34:17));
      if(!t.energy){broken(s,1-i);kind='crush'}
      else{
        if(perfect)t.counter=28;
        signal(s,1-i,perfect?'parry':'block');
        s.freeze=3;
        return;
      }
    }
    power=Math.min(t.hp,power);
    f.points+=power;f.hits++;if(f.bonus)f.counters++;
    t.hp-=power;t.hurt=13;
    signal(s,i,kind,power);
    s.freeze=Math.max(s.freeze,power>=14?7:4);
  }
  function step(s,input={},opponent){
    s.events=[];
    if(s.phase!=='fight')return;
    if(s.freeze){s.freeze--;return}
    s.tick++;s.time--;
    const other=opponent??cpu(s);
    act(s,0,input);act(s,1,other);
    const [a,b]=s.fighters;
    if(b.x-a.x<164){
      a.x=cap((a.x+b.x-164)/2,132,804);
      b.x=a.x+164;
    }
    const d=b.x-a.x;
    impact(s,0,d);impact(s,1,d);
    for(const e of s.events)if(e.value){
      const t=s.fighters[1-e.i];
      t.x=cap(t.x+(e.i?-1:1)*(e.value>=14?24:8),132,968);
    }
    if(!s.time||!a.hp||!b.hp)finish(s);
  }
  const api={rivals,moves,fresh,storage,decode,bout,train,reset,step,judge,totals,record};
  if(typeof module==='object')module.exports=api;
  else root.Boxing=api;
})(globalThis);
