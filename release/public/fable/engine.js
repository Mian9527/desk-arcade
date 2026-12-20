'use strict';
(function (root) {
  const journey=typeof module==='object'&&module.exports?require('./journey.js'):root.FableJourney;
  const {duets,duetFor,tales,taleAt,choices,powers,paths}=journey;
  const types = ['木','潮','焰'];
  const zones = ['萤灯森林','丹霞岩谷','悬月神殿'];
  const weather = ['花雨','雾潮','流火'];
  const ground = ['苔泉 · 有效格挡后回复 5','碎岩 · 连携额外伤害 6','星阵 · 普攻额外蓄能 1'];
  const species = [
    ['铃枝鹿',0,58,11,'温厚','林间鸣','未倒下者回复 6','在后排每回合回复 2'],
    ['云帆鳐',1,52,12,'灵巧','叠浪','后排蓄能 2','换上时本回合减伤 5'],
    ['绯尾貂',2,48,14,'好胜','燎原','留下两次 6 点灼伤','生命过半时伤害 +3'],
    ['芽冠鸮',0,50,12,'机敏','风剪','无视护盾，削去全部护盾','面对重击时伤害 +6'],
    ['泉甲螈',1,68,10,'沉着','凝冰','本回合减伤 18','每次受击减伤 3'],
    ['炉心犀',2,64,11,'倔强','崩山','已含额外 8 点','生命不过半时伤害 +5'],
    ['森庭主',0,0,0,'守望','万叶','结盾后发动横扫',''],
    ['赤岭王',2,0,0,'震怒','熔峰','开场即重击',''],
    ['望月君',1,0,0,'孤傲','月蚀','汲能后横扫','']
  ].map(([name,type,hp,atk,temper,skill,effect,trait],id)=>({id,name,type,hp,atk,temper,skill,effect,trait}));
  const pairs = [[0,1],[1,2],[2,0]];
  for(const {a,b} of duets){
    if(a!==null&&b>=3)pairs.push([a,b]);
  }
  const habitats = [[3,4,0,2],[5,2,4,3],[1,0,5,3,4,2]];
  const plans = [
    'ahcda','dahca','achdah','hasca','adhca','cahha',
    'acshdah','hcshadh','dshcdha'
  ];
  const intents = {a:'扑击',h:'重击',c:'结盾',d:'汲能',s:'横扫'};
  const gifts = ['泉水 · 全队恢复 12','果树 · 获得 1 枚灵果','萤群 · 全队初始能量 +2'];
  const cap = (x,max)=>Math.max(0,Math.min(x,max));
  const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
  const unit=id=>({id,hp:species[id].hp,e:1,evo:0});
  const maxHP=u=>species[u.id].hp+(u.evo===2?20:0);
  const heal=(u,n)=>{u.hp=cap(u.hp+n,maxHP(u))};
  const charge=(u,n)=>{u.e=cap(u.e+n,5)};
  const living=(s,fn)=>s.team.forEach((u,i)=>{if(u.hp)fn(u,i)});
  const latest=s=>s.visits.at(-1)?.step===s.step?s.visits.at(-1):null;
  const newBattle=()=>({from:-1,echo:-1,used:[],frost:0,wall:0,revived:false,evaded:false,omen:-1});
  const journeyState=(origin,pair,startAt=0)=>({version:2,origin,pair,startAt,visits:[],songs:[],relays:0,seals:[]});
  const total=s=>s.mode==='trial'?2:9;
  const zone=s=>s.mode==='trial'?s.area:Math.floor(s.step/3);
  function random(s,n){
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return Math.floor(s.seed/4294967296*n);
  }
  function route(s){
    s.phase='route';
    s.battle=null;
    const area=zone(s), pool=[...habitats[area]], boss=s.mode==='trial'?s.step===1:s.step%3===2;
    const w=random(s,3),g=random(s,3),diff=random(s,2)+1;
    s.options=[0,1].map(i=>({
      id:boss?6+area:pool.splice(random(s,pool.length),1)[0],
      w:(w+diff*i)%3, gift:(g+i)%3
    }));
  }
  function create(mode='trial',pair=0,seed=Date.now(),area=0){
    if(!['trial','trek'].includes(mode)||!int(pair,0,pairs.length-1)||!int(area,0,2))throw Error('无效旅程');
    const s={...journeyState(seed>>>0,pair),mode,area,step:0,seed:seed>>>0,team:pairs[pair].map(unit),fruit:2,rounds:0,
      score:0,relics:[],met:[],friends:[...pairs[pair]],options:[],battle:null};
    route(s);
    if(mode==='trial'){
      s.options[0]={id:[3,5,4][area],w:[1,2,0][area],gift:2};
      enter(s,0);
    }
    return s;
  }
  function enter(s,i){
    if(s.phase!=='route'||!int(i,0,1))return false;
    const {id,w,gift}=s.options[i],boss=id>=6;
    s.team.forEach(u=>{u.e=(gift===2?3:1)+(s.relics.includes(3)?2:0);if(!gift)heal(u,12)});
    if(gift===1)s.fruit++;
    if(!s.met.includes(id))s.met.push(id);
    const max=s.mode==='trial'?(boss?144:65):boss?142+zone(s)*61:72+s.step*8;
    s.battle={...newBattle(),id,w,omen:journey.omenAt(s,i),hp:max,max,front:0,turn:1,changed:false,guarded:false,
      bond:0,shield:0,fire:0,link:-1,offset:boss||s.mode==='trial'?0:random(s,plans[id].length)};
    const event=paths(s)[i];
    if(event!==undefined){
      s.visits.push({id:event,side:i,step:s.step,pick:-1});
      s.phase='event';
    }else begin(s);
    return true;
  }
  function skyType(s){
    const sky=s.visits.find(v=>v.id===13&&v.pick===0);
    return sky?.type;
  }
  function begin(s){
    const b=s.battle,p=powers(s);
    if(p.has('wish'))charge(s.team[0],2);
    if(p.has('stars'))living(s,u=>charge(u,1));
    if(p.has('crack'))b.hp-=18;
    if(p.has('trust')&&b.id<6)b.bond++;
    if(p.has('sky'))b.w=skyType(s);
    s.phase='fight';
  }
  function decide(s,i){
    if(s.phase!=='event')return false;
    const v=latest(s),opts=choices(s,v.id);
    if(!int(i,0,opts.length-1)||opts[i].reason)return false;
    const o=opts[i],lead=s.team[0];
    v.pick=i;
    s.fruit+=(o.fruit||0)-o.cost;
    if(o.form){
      const oldMax=maxHP(lead);
      lead.evo=o.form;
      lead.hp=Math.max(1,lead.hp+maxHP(lead)-oldMax);
      heal(lead,o.healLead);
    }
    if(o.heal)living(s,u=>heal(u,o.heal));
    if(o.energy)living(s,u=>charge(u,o.energy));
    if(o.power==='sky')v.type=species[lead.id].type;
    begin(s);
    return true;
  }
  function intent(s){
    const b=s.battle, p=plans[b.id],kind=p[(b.turn-1+b.offset)%p.length];
    const power=10+(s.mode==='trial'?0:Math.floor(s.step*1.2))+(b.id>=6?3:0);
    return {kind,name:intents[kind],amount:kind==='c'?0:power+({a:0,h:11,s:-3,d:-2})[kind],
      extra:kind==='c'?12+zone(s)*4:kind==='s'?4+zone(s):kind==='d'?1:0};
  }
  // 留印的是某一只伙伴。即使两只同种，也要有不同的在场位置。
  function duetPlan(s,index,extra,incoming,kind,p){
    const b=s.battle,source=s.team[b.from],u=s.team[index];
    if(!source||b.from===index||b.link<0)return null;
    const song=duetFor(source.id,u.id),cost=p.has('light')?1:2;
    const reason=!source.hp?'留印者已倒下':!u.hp?'已倒下':b.used.includes(song.id)?'本战已用':
      source.e<cost?'留印者能量不足':u.e<1?'出战者缺 1 能':'';
    const counter=song.counter&&(kind==='h'||kind==='c');
    const reflect=song.reflect?Math.min(14,incoming):0;
    const bonus=(p.has('light')?4:0)+(p.has('gale')?7:0)+(p.has('chime')&&!b.used.length?10:0)
      +(song.rage?Math.min(16,Math.floor((maxHP(source)+maxHP(u)-source.hp-u.hp)/5)):0)
      +(song.shatter&&b.shield?14:0)+(song.ignite?7*b.fire:0)
      +(counter?14:0)+(song.reckless?12:0)+reflect;
    const shield=song.pierce||p.has('beacon')?0:b.shield;
    const damage=Math.max(0,species[u.id].atk+extra+song.base+bonus-shield);
    const block=(song.block||0)+(song.frost&&!b.frost?9:0)+(song.wall&&!b.wall?5:0)
      +(counter?14:0)+reflect;
    const third=s.team.findIndex((v,i)=>i!==index&&i!==b.from&&(v.hp||song.revive));
    return {id:song.id,cost,damage,block,reason,third};
  }
  // 同一份预览给战斗界面、候补换位提示和伤害结算使用。
  function preview(s,index=s.battle.front){
    const b=s.battle,u=s.team[index],d=species[u.id],enemy=species[b.id],act=intent(s);
    const p=powers(s),switched=b.changed||index!==b.front,echo=b.echo===index;
    const diff=(enemy.type-d.type+3)%3,combo=b.link!==-1&&b.link!==d.type;
    const extra=(s.relics.includes(0)?3:0)+(s.relics.includes(2)&&s.fruit>=3?5:0)+(diff===1?5:0)+(d.type===b.w?3:0)+(u.evo===1?4:0)
      +(u.id===2&&u.hp*2>maxHP(u)?3:u.id===3&&act.kind==='h'?6:u.id===5&&u.hp*2<=maxHP(u)?5:0)
      +(p.has('glass')?5:0);
    const bonus=combo?12+(zone(s)===1?6:0)+(p.has('gale')?7:0):0;
    const shield=b.shield;
    const relayPower=echo?8+(u.evo===1?6:0)+(p.has('prism')?9:0):0;
    const attackBlock=echo?(u.evo===2?10:0)+(p.has('prism')?9:0):0;
    const attackGain=(zone(s)===2?3:2)+(p.has('calm')?1:0)-(p.has('armor')?1:0);
    const attack=Math.max(0,d.atk+extra+relayPower-shield);
    const special=Math.max(0,d.atk+10+extra+bonus+(u.id===5?8:0)-(u.id===3||p.has('beacon')?0:shield));
    const evade=!!act.amount&&p.has('letter')&&!b.evaded;
    const raw=!act.amount||evade?0:act.amount+(enemy.type===b.w?3:0)+(diff===2?5:0)
      +(p.has('gale')?2:0)+(p.has('swarm')||p.has('crack')||p.has('glass')?3:0);
    const incoming=Math.max(0,raw-(s.relics.includes(1)?3:0)-(u.id===4?3:u.id===1&&switched?5:0)
      -(p.has('rope')&&switched?4:0)-(p.has('armor')?5:0)-(b.frost?9:0)-(b.wall?5:0));
    const duet=duetPlan(s,index,extra,incoming,act.kind,p);
    const block=(b.guarded?7:19)+(u.evo===2?6:0);
    const skillBlock=(u.id===4?18:0)+(combo?6:0);
    const low=b.hp*100<=b.max*35, trust=b.bond===2&&s.fruit>0;
    const leaf=b.omen===0&&b.turn%3===0?22:0;
    const armor=b.omen===2?9:0;
    const normal=echo?attack:Math.max(0,attack-armor-leaf);
    const skill=Math.max(0,special-(combo?0:armor)-(u.id===3||p.has('beacon')?0:leaf));
    const quake=b.omen===3&&act.kind==='h'&&!evade;
    const drain=b.omen===5&&b.turn%3===0;
    const burn=b.fire?6:0;
    return {attack:b.omen===4&&!echo&&!(b.turn%2)?Math.floor(normal/2):normal,
      special:b.omen===4&&b.turn%2?Math.floor(skill/2):skill,quake,drain,burn,
      echo,relayPower,attackBlock,attackGain,duet,evade,combo,bonus,incoming,block,skillBlock,diff,act,low,trust,canJoin:b.id<6&&(low||trust),
      cost:low?0:1,limit:b.id>=6?20:14};
  }
  function swap(s,i){
    if(!int(i,0,s.team.length-1)||s.team[i].hp===0)return false;
    if(s.phase==='route'||s.phase==='event'){
      if(i===0)return false;
      [s.team[0],s.team[i]]=[s.team[i],s.team[0]];
      return true;
    }
    const b=s.battle;
    if(s.phase!=='fight'||b.changed||i===b.front)return false;
    b.front=i;b.changed=true;
    return true;
  }
  function finish(s,join){
    const b=s.battle;
    const v=latest(s),quest=v&&taleAt(v).quest;
    if(quest){
      v.success=quest==='swift'?b.turn<=4:b.used.length>0;
      if(v.success){
        s.fruit+=quest==='swift'?2:1;
        living(s,u=>heal(u,quest==='swift'?14:18));
      }
    }
    s.score+=(b.id>=6?300:110)+Math.max(0,15-b.turn)*4+(join?45:0);
    if(b.omen>=0){
      s.seals.push(b.omen);
      s.score+=120;
      s.fruit++;
    }
    if(join){
      if(!s.friends.includes(b.id))s.friends.push(b.id);
      if(s.team.length===3){s.phase='join';return}
      s.team.push(newFriend(s));
    }else s.fruit++;
    after(s);
  }
  function newFriend(s){
    const u=unit(s.battle.id);
    if(powers(s).has('bud')){u.evo=2;u.hp=maxHP(u)}
    return u;
  }
  function after(s){
    if(s.step===total(s)-1){s.phase='won';return}
    s.team.forEach(u=>heal(u,8));
    s.phase=s.battle.id>=6?'relic':'camp';
  }
  function relic(s,i){
    if(s.phase!=='relic'||!int(i,0,3)||s.relics.includes(i)||Math.floor(i/2)!==zone(s))return false;
    s.relics.push(i);s.phase='camp';return true;
  }
  function recruit(s,i){
    if(s.phase!=='join'||!int(i,0,3))return false;
    if(i!==3)s.team[i]=newFriend(s);
    after(s);return true;
  }
  function camp(s,key,i=0){
    if(s.phase!=='camp'||!int(i,0,s.team.length-1))return false;
    if(key==='rest')s.team.forEach(u=>heal(u,22));
    else if(key==='pick')s.fruit+=2;
    else if((key==='fang'||key==='shell')&&s.fruit>=2&&!s.team[i].evo){
      s.fruit-=2;
      const u=s.team[i];u.evo=key==='fang'?1:2;heal(u,u.evo===1?12:32);
    }else return false;
    s.step++;route(s);return true;
  }
  function perform(s,plan,powers){
    const b=s.battle,source=s.team[b.from],actor=s.team[b.front],song=duets[plan.id];
    charge(source,-plan.cost);
    charge(actor,-1);
    if(powers.has('seal'))charge(source,2);
    const pairHeal=(song.pairHeal||0)+(powers.has('kin')?6:0);
    if(pairHeal){heal(source,pairHeal);heal(actor,pairHeal)}
    if(song.heal)living(s,u=>heal(u,song.heal));
    if(song.healSource)heal(source,song.healSource);
    if(song.energy)living(s,u=>charge(u,song.energy));
    if(song.revive){
      const down=s.team.find(u=>!u.hp);
      if(down)heal(down,18);else living(s,u=>heal(u,12));
    }
    if(song.reckless)source.hp=Math.max(1,source.hp-5);
    if(song.fire)b.fire=song.fire;
    if(song.wall)b.wall=song.wall;
    if(song.frost)b.frost=song.frost;
    b.echo=plan.third;
    b.link=b.from=-1;
    b.bond++;
    b.used.push(plan.id);
    if(!s.songs.includes(plan.id))s.songs.push(plan.id);
  }
  function act(s,key){
    if(s.phase!=='fight'||!['attack','skill','guard','join','duet'].includes(key))return false;
    const b=s.battle,p=preview(s),u=s.team[b.front],d=species[u.id],skill=key==='skill',guard=key==='guard';
    const together=key==='duet',song=together&&duets[p.duet?.id],boons=powers(s);
    if(skill&&u.e<3||key==='join'&&!p.canJoin||together&&(!song||p.duet.reason))return false;
    s.rounds++;
    if(key==='join'){s.fruit-=p.cost;finish(s,true);return {joined:true}}
    let hit=guard?0:skill?p.special:together?p.duet.damage:p.attack;
    if(b.fire){hit+=p.burn;b.fire--}
    b.hp=Math.max(0,b.hp-hit);
    const result={hit,hurt:0,combo:skill&&p.combo};
    b.echo=-1;
    if(together){
      result.song=song.id;
      result.source=s.team[b.from].id;
      perform(s,p.duet,boons);
    }else if(skill){
      charge(u,-3);
      if(u.id===0)s.team.forEach(v=>{if(v.hp)heal(v,6)});
      if(u.id===1)s.team.forEach(v=>{if(v!==u&&v.hp)charge(v,2)});
      if(u.id===2)b.fire=2;
      if(p.combo)b.bond++;
      b.link=b.from=-1;
    }else if(guard){
      charge(u,2);
      if(p.act.amount&&!b.guarded){
        b.bond++;
        if(zone(s)===0)heal(u,5);
        if(boons.has('oar'))living(s,v=>{if(v!==u)charge(v,1)});
      }
    }else{
      charge(u,p.attackGain);
      b.link=d.type;b.from=b.front;
      if(p.echo){
        result.relay=true;
        s.relays++;
        if(boons.has('step'))living(s,v=>heal(v,8));
      }
    }
    b.bond=Math.min(2,b.bond);
    if(!b.hp){finish(s,false);return result}
    b.shield=0;
    const cancel=p.evade||song.cancel;
    const ward=cancel||guard||song.ward||b.wall;
    if(p.evade)b.evaded=true;
    const mitigation=guard?p.block:skill?p.skillBlock:together?p.duet.block:p.attackBlock;
    result.hurt=cancel?0:Math.max(0,p.incoming-mitigation);
    heal(u,-result.hurt);
    if(p.act.kind==='c'&&!cancel)b.shield=p.act.extra;
    if((p.act.kind==='s'||p.quake)&&!cancel){
      living(s,v=>{
        if(v===u)return;
        if(boons.has('sail'))charge(v,1);
        else if(!ward&&!(p.quake&&together))heal(v,-(p.quake?9:p.act.extra));
      });
    }
    if(p.act.kind==='d'&&!ward)charge(u,-1);
    if(p.drain&&!guard&&!together)living(s,v=>{v.e=0});
    if(b.omen===1&&!result.combo&&!together&&!result.relay){
      result.regen=Math.min(8,b.max-b.hp);
      b.hp+=result.regen;
    }
    if(b.frost)b.frost--;
    if(b.wall)b.wall--;
    if(b.id>=6&&b.hp*2<=b.max&&!boons.has('sky'))b.w=species[b.id].type;
    if(boons.has('family')&&!b.revived){
      const down=s.team.find(v=>!v.hp);
      if(down){heal(down,20);b.revived=true;result.revived=down.id}
    }
    if(b.echo>=0&&!s.team[b.echo].hp)b.echo=-1;
    b.guarded=guard;b.changed=false;
    if(!u.hp)b.front=s.team.findIndex(v=>v.hp>0);
    if(b.front===-1||b.turn===p.limit){s.phase='lost';return result}
    b.turn++;
    s.team.forEach((v,i)=>{if(i!==b.front&&v.id===0&&v.hp)heal(v,2)});
    return result;
  }
  function validJourney(s){
    const ids=a=>Array.isArray(a)&&a.length<=duets.length&&new Set(a).size===a.length&&a.every(id=>int(id,0,duets.length-1));
    if(!int(s.origin,0,4294967295)||!int(s.pair,0,pairs.length-1)||!int(s.startAt,0,s.step+1)||
      !int(s.relays,0,s.rounds)||!ids(s.songs)||!Array.isArray(s.visits)||s.visits.length>6)return false;
    if(!Array.isArray(s.seals)||s.seals.length>2||s.seals.some((id,i)=>!int(id,0,5)||
      Math.floor(id/2)*3+2>s.step||i>0&&Math.floor(s.seals[i-1]/2)>=Math.floor(id/2)))return false;
    const steps=[];
    if(s.mode==='trek'){
      for(let n=s.startAt;n<=s.step;n++){
        if(n%3!==2&&(n<s.step||s.phase!=='route'))steps.push(n);
      }
    }
    if(steps.length!==s.visits.length||s.phase==='event'&&steps.at(-1)!==s.step)return false;
    for(const [i,v] of s.visits.entries()){
      if(v.step!==steps[i]||!int(v.side,0,1)||!int(v.id,0,tales.length-1)||
        !int(v.pick,-1,tales[v.id].options.length-1))return false;
      if((v.pick===-1)!==(v.step===s.step&&s.phase==='event'))return false;
      if(v.pick===-1)continue;
      const o=taleAt(v);
      if(o.power==='sky'&&!int(v.type,0,2))return false;
      const complete=v.step<s.step||['camp','join'].includes(s.phase);
      if(o.quest&&complete?typeof v.success!=='boolean':v.success!==undefined)return false;
    }
    for(const v of s.visits){
      if(paths(s,v.step)[v.side]!==v.id)return false;
      if(v.pick!==-1&&choices(s,v.id)[v.pick].locked)return false;
    }
    if(s.phase==='route')return true;
    const b=s.battle,v=latest(s),last=s.team.length-1;
    if(b.omen!==-1&&![0,1].some(i=>journey.omenAt(s,i)===b.omen))return false;
    if(v&&s.options[v.side].id!==b.id)return false;
    if(!int(b.from,-1,last)||!int(b.echo,-1,last)||!ids(b.used)||b.used.some(id=>!s.songs.includes(id))||
      !int(b.frost,0,2)||!int(b.wall,0,2)||typeof b.revived!=='boolean'||typeof b.evaded!=='boolean')return false;
    if(s.phase==='event'&&(b.turn!==1||b.link!==-1||b.changed||b.front!==0||b.hp!==b.max||s.team.some(u=>!u.hp)))return false;
    if(s.phase==='fight'&&b.from>=0&&species[s.team[b.from].id].type!==b.link)return false;
    if(b.echo>=0&&(b.link!==-1||last!==2||!b.used.length))return false;
    return true;
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>8192)return null;
      const s=JSON.parse(raw),b=s.battle;
      if(![1,2].includes(s.version)||!int(s.area,0,2)||!['trek','trial'].includes(s.mode)||!int(s.step,0,total(s)-1)||
        !int(s.seed,0,4294967295)||!int(s.fruit,0,60)||!int(s.rounds,0,180)||!int(s.score,0,5000)||
        !['route','event','fight','camp','join','relic'].includes(s.phase))return null;
      const list=(v,max)=>Array.isArray(v)&&v.length<=max+1&&v.every(n=>int(n,0,max));
      if(!list(s.relics,3)||s.relics.length!==Math.floor(s.step/3)+(s.phase==='camp'&&s.battle?.id>=6?1:0)||
        !s.relics.every((n,i)=>Math.floor(n/2)===i)||!list(s.met,8)||!list(s.friends,5)||!Array.isArray(s.team)||!int(s.team.length,2,3)||
         !s.team.every(u=>int(u.id,0,5)&&int(u.evo,0,2)&&int(u.hp,0,maxHP(u))&&int(u.e,0,5)))return null;
      const boss=s.mode==='trial'?s.step===1:s.step%3===2;
      const validId=id=>boss?id===6+zone(s):int(id,0,5);
      if(!Array.isArray(s.options)||s.options.length!==2||!s.options.every(o=>validId(o.id)&&int(o.w,0,2)&&int(o.gift,0,2)))return null;
      // 旧档没有记录留印者，保留原元素连携，下次普攻再开启合技。
      // 已经到达的战斗不插入奇遇，也不重复发放路上物资。
      if(s.version===1){
        if(s.phase==='event')return null;
        Object.assign(s,journeyState(s.seed,0,s.step+Number(s.phase!=='route')));
        if(b)Object.assign(b,newBattle());
      }
      if(!validJourney(s))return null;
      if(s.phase==='route')return !b&&s.team.every(v=>v.hp>0)?s:null;
      if(!validId(b.id)||!s.options.some(o=>o.id===b.id)||!int(b.max,1,300)||!int(b.hp,0,b.max)||!int(b.w,0,2)||!int(b.front,0,s.team.length-1)||
        !int(b.turn,1,boss?20:14)||!int(b.offset,0,8)||!int(b.link,-1,2)||!int(b.fire,0,2)||
        !int(b.bond,0,2)||!int(b.shield,0,12+zone(s)*4)||typeof b.guarded!=='boolean'||typeof b.changed!=='boolean')return null;
      if(s.phase==='fight'&&(!s.team[b.front].hp||!b.hp)||s.phase==='join'&&(boss||s.team.length!==3||!b.hp)||
        s.phase==='relic'&&!boss||['relic','camp'].includes(s.phase)&&(s.step===total(s)-1||s.team.some(v=>!v.hp)))return null;
      return s;
    }catch{return null}
  }
  const api={species,types,zones,ground,weather,gifts,pairs,create,enter,maxHP,preview,swap,act,camp,relic,recruit,
    restore,total,zone,decide,latest,skyType,...journey};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Fable=api;
})(globalThis);
