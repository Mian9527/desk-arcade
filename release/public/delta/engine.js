'use strict';
(function(root){
const dirs=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
const types={
  town:['钟楼港','town','rw-rw-','道路商站与灌溉水源'],
  lane:['巷尾人家','home','---r--','住户 +1 · 接商站多得 1 金'],
  row:['长街民居','home','r--r--','住户 +1 · 直路贯通'],
  bend:['弯巷民居','home','r-r---','住户 +1 · 道路转弯'],
  pond:['河畔稻田','farm','----w-','产粮 2 · 连水源再 +2'],
  canal:['水渠梯田','farm','-w--w-','产粮 2 · 连水源再 +2'],
  field:['麦田','farm','------','产粮 2 · 不需要接路'],
  wood:['松林','wood','------','产木 1 · 生态 +2'],
  spring:['泉林','wood','w-----','水源 · 产木 1 · 生态 +2'],
  stream:['溪谷林场','wood','w-w---','产木 1 · 生态 +2'],
  mill:['风车工坊','mill','r--r--','商站 · 1 木制 4 金 · 生态 −2'],
  market:['集市工坊','mill','r-r-r-','商站 · 1 木制 4 金 · 生态 −2'],
  port:['拱桥码头','port','rw-rw-','路通民居、水通田园建地标'],
  dock:['渡口','port','r-w---','路通民居、水通田园建地标'],
  terrace:['泉田','farm','w-----','自带水源，沿水网供灌 · R 选出水方向'],
  bazaar:['驿市','port','r-----','自带商站，可成水陆地标 · R 选出路方向'],
  beacon:['烽林','wood','------','产木并守护周边六格，邻两户可成林园'],
  park:['堤岸公园','park','------','按邻边收口 · 生态 +1']
};
const modes={
  isle:['初晴岛',12,2,'在小岛上安置三户，收好路网或水网的所有端点。'],
  port:['双帆港',24,2,'建造水陆地标，发展工坊贸易，积累金库。'],
  vale:['青谷围垦',36,2,'在旱季维持灌溉，兼顾人口与山林。'],
  free:['无尽河湾',0,2,'从灯塔小港到河湾大城。兴修水利，应对灾年，守住民心。']
};
const events={
  rain:['春雨','每块田多产 1 粮'],heat:['伏旱','未灌溉田减产 2 粮'],fair:['秋市','每间开工工坊多得 3 金'],
  snow:['寒潮','每户多耗 1 粮'],mild:['暖风','山林多产 1 木'],boat:['船会','每处水陆地标多得 5 金'],
  sun:['丰收','灌溉田多产 2 粮'],ice:['封河','灌溉加成暂停一季']
};
const policies={
  wild:['护林令','每片林地额外 +1 生态，工坊只产 2 金'],
  trade:['通商令','接通商站的住户多赚 2 金，工坊额外 −1 生态'],
  water:['水利令','灌溉田多产 2 粮，每季付 2 金（缺金则停用）'],
  craft:['匠作令','工坊产值翻倍，木耗也翻倍']
};
const works={
  gate:['分水闸','整条水网防潮供灌，独立麦田也能灌溉'],
  post:['驿站','整条道路视为接通商站，沿线民居免受雪阻'],
  tower:['望楼','本格与相邻六格可防所有险情，不改变生产']
};
const hazards={
  flood:['海潮','封闭整条水网，或在水网上修分水闸'],
  drought:['久旱','田园接通水源，或在田上修分水闸'],
  snow:['雪阻','民居通钟楼港、工坊或驿站'],
  fire:['山火','林地或工坊本格带水，或邻接水路、公园']
};
const guilds={
  terrace:['渠师','泉田自带水源，可给整条水网灌溉。'],
  bazaar:['商帮','驿市就是商站，路通住户且水通田园时也是水陆地标。'],
  beacon:['山社','烽林如望楼，守本格和邻六格。还能产木、组成林园。']
};
function fee(s,id){
  const y=yearOf(s);
  if(id==='terrace')return {food:2*y,logs:2*y,gold:20*y};
  if(id==='bazaar')return {food:5*y,logs:y,gold:16*y};
  if(id==='beacon')return {food:4*y,logs:2*y,gold:24*y};
  return null;
}
const growth=[
  ['closed','封闭网络',2],['trade','商站住户',2],['wet','灌溉田',2],
  ['garden','林园',2],['land','水陆地标',1]
];
const yearOf=s=>1+Math.floor(s.turn/16);
const age=s=>s.bay?yearOf(s)-s.bay.since:0;
const established=s=>s.mode==='free'&&age(s)>1;
function charter(s){
  return {chart:s.seed,since:yearOf(s)-1,trust:6,clears:0,streak:0,best:0,
    built:false,imports:0,relief:0,route:0,initial:0,departures:s.voyages,guild:'',issued:false};
}
const key=(q,r)=>q+','+r;
const distance=(q,r)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
const near=(t,i)=>key(t.q+dirs[i][0],t.r+dirs[i][1]);
const rotate=(id,a=0)=>Array.from({length:6},(_,i)=>types[id][2][(i-a+6)%6]).join('');
const tile=(id,q,r,a=0)=>({id,q,r,e:rotate(id,a)});
function roll(s,n){
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
  return Math.floor(s.seed/4294967296*n);
}
function draw(s){
  if(!s.deck.length){
    const pick=a=>a[roll(s,a.length)];
    const batch=['lane',pick(['row','bend']),pick(['canal','pond']),'wood',pick(['stream','spring']),pick(['mill','market']),pick(['port','dock']),'field'];
    if(s.mode==='port')batch[7]='dock';
    if(s.mode==='vale'){batch[4]='spring';batch[7]='canal'}
    while(batch.length)s.deck.push(batch.splice(roll(s,batch.length),1)[0]);
  }
  return s.deck.shift();
}
function weather(s){
  const i=(s.turn/4)%4;
  return s.mode==='isle'?['rain','mild','fair'][i]:
    s.mode==='vale'&&i===1?'heat':[['rain','mild'],['heat','sun'],['fair','boat'],['snow','ice']][i][roll(s,2)];
}
function start(mode='isle',seed=Date.now()){
  if(!Object.hasOwn(modes,mode))throw Error('未知河湾');
  const s={mode,seed:seed>>>0,turn:0,radius:modes[mode][2],tiles:[tile('town',0,0)],
    hand:['lane','pond','wood'],deck:[],food:5,logs:2,gold:6,hunger:0,policy:'',choice:[],orders:0,bonus:0,voyages:0,sailed:false,end:'',last:''};
  s.event=weather(s);
  s.deck=mode==='isle'?['lane','spring','row','mill','field','wood','dock','bend','pond','canal','wood','lane']:
    ['lane','spring','dock','mill','pond','row','wood'];
  if(mode==='free')s.bay=charter(s);
  return s;
}
const index=s=>new Map(s.tiles.map(t=>[key(t.q,t.r),t]));
function frontier(s,b=index(s)){
  const out=new Map();
  for(const t of s.tiles)for(let i=0;i<6;i++){
    const q=t.q+dirs[i][0],r=t.r+dirs[i][1],k=key(q,r);
    if(!b.has(k)&&distance(q,r)<=s.radius)out.set(k,{q,r});
  }
  return [...out.values()];
}
function fit(s,id,q,r,a=0,b=index(s)){
  if(!Number.isInteger(q)||!Number.isInteger(r)||distance(q,r)>s.radius||b.has(key(q,r))||
    !Object.hasOwn(types,id)||id==='town'||!Number.isInteger(a)||a<0||a>5)return null;
  const t=tile(id,q,r,a);
  let touches=0;
  for(let i=0;i<6;i++){
    const n=b.get(near(t,i));
    if(!n)continue;
    touches++;
    const want=n.e[(i+3)%6];
    if(id==='park'||Object.hasOwn(guilds,id))t.e=t.e.slice(0,i)+want+t.e.slice(i+1);
    if(t.e[i]!==want)return null;
  }
  return touches?t:null;
}
// Every matching port shares one component of that color on the tile.
// A rim facing empty space (even beyond the chart) stays open.
function network(b,color){
  const seen=new Map(),groups=[];
  for(const [k,t] of b){
    if(!t.e.includes(color)||seen.has(k))continue;
    const g={size:0,open:0,kinds:new Set(),source:false,gate:false,post:false};
    const todo=[t]; seen.set(k,g);
    while(todo.length){
      const u=todo.pop();
      g.size++;
      g.kinds.add(types[u.id][1]);
      if(u.id==='town'||u.id==='spring'||u.id==='terrace')g.source=true;
      if(color==='w'&&u.work==='gate')g.gate=g.source=true;
      if(color==='r'&&(u.work==='post'||u.id==='bazaar'))g.post=true;
      for(let d=0;d<6;d++)if(u.e[d]===color){
        const k2=near(u,d),v=b.get(k2);
        if(!v||v.e[(d+3)%6]!==color)g.open++;
        else if(!seen.has(k2)){seen.set(k2,g);todo.push(v)}
      }
    }
    groups.push(g);
  }
  return {seen,groups};
}
function survey(s){
  const b=index(s),roads=network(b,'r'),waters=network(b,'w');
  const m={home:0,farm:0,wood:0,mill:0,port:0,park:0,town:0,trade:0,wet:0,land:0,garden:0,closed:0,green:0,open:0,points:0,works:0};
  for(const g of [...roads.groups,...waters.groups]){
    m.open+=g.open;
    if(!g.open){m.closed++;m.points+=10+g.size*3}
  }
  const sites=[];
  for(const [k,t] of b){
    const kind=types[t.id][1],road=roads.seen.get(k),water=waters.seen.get(k);
    const trade=!!(road?.kinds.has('town')||road?.kinds.has('mill')||road?.post||t.id==='bazaar');
    const wet=!!(water?.source||t.work==='gate'||t.id==='terrace');
    const land=kind==='port'&&road?.kinds.has('home')&&water?.kinds.has('farm');
    let sheltered=t.work==='tower'||t.id==='beacon',cool=!!water,homes=0,mouths=0;
    if(s.bay||kind==='wood')for(let d=0;d<6;d++){
      const n=b.get(near(t,d));
      if(!n){
        if(t.e[d]!=='-')mouths|=1<<d;
        continue;
      }
      if(n.work==='tower'||n.id==='beacon')sheltered=true;
      if(n.id==='park'||n.e.includes('w'))cool=true;
      if(types[n.id][1]==='home')homes++;
    }
    sites.push({t,kind,road,water,trade,wet,land,sheltered,cool,homes,mouths});
    m[kind]++;
    if(t.work)m.works++;
    if(kind==='home'&&trade)m.trade++;
    if(kind==='farm'&&wet)m.wet++;
    if(land)m.land++;
    if(kind==='wood'&&homes>=2)m.garden++;
  }
  m.green=m.wood*(s.policy==='wild'?3:2)+m.garden*2+m.park-m.mill*(s.policy==='trade'?3:2);
  m.points+=s.turn*4+m.home*6+m.trade*3+m.wet*5+m.land*18+m.green*2+s.gold+s.bonus;
  return {m,sites};
}
function stats(s){return survey(s).m}
// Only empty frontier cells in the selected network (or adjacent firebreaks).
// An off-chart mouth is retained as a destination for a future expansion.
function openings(board,i,type){
  const origin=board.sites[i],out=new Set();
  if(!origin)return out;
  if(type==='fire'||(!origin.water&&!origin.road)){
    for(let d=0;d<6;d++)out.add(near(origin.t,d));
    for(const site of board.sites)out.delete(key(site.t.q,site.t.r));
    return out;
  }
  for(const site of board.sites)if(site.mouths){
    const road=type!=='flood'&&type!=='drought'&&origin.road&&site.road===origin.road;
    const water=type!=='snow'&&origin.water&&site.water===origin.water;
    for(let d=0;d<6;d++)if(site.mouths&(1<<d)){
      const edge=site.t.e[d];
      if(edge==='r'&&road||edge==='w'&&water)out.add(near(site.t,d));
    }
  }
  return out;
}
function income(s,m=stats(s)){
  const ev=s.event,p=s.policy,water=p==='water'&&s.gold>=2;
  const grain=m.farm*(ev==='rain'?3:2)+m.wet*((ev==='ice'?0:2)+(water?2:0)+(ev==='sun'?2:0))
    -(ev==='heat'?2*(m.farm-m.wet):0)-m.home*(ev==='snow'?2:1);
  const mult=p==='craft'?2:1,wood=m.wood*(ev==='mild'?2:1);
  const work=Math.min(m.mill,Math.floor((s.logs+wood)/mult));
  const gold=2*m.home+m.trade*(p==='trade'?3:1)+work*((p==='wild'?2:4)*mult+(ev==='fair'?3:0))
    +m.land*(ev==='boat'?8:3)-(water?2:0);
  const cleanup=age(s)>=4?Math.max(0,m.home+m.mill-m.green):0;
  const upkeep=established(s)?m.open+m.works+cleanup:0;
  return {food:grain-m.works,logs:wood-work*mult,gold:Math.max(-s.gold,gold-upkeep),work,upkeep,cleanup};
}
function growthGoal(s){return growth[((s.bay.chart>>>10)+age(s)-2)%growth.length]}
function contracts(s,m=stats(s)){
  if(!established(s))return [];
  const [key,name,n]=growthGoal(s);
  return [['新增'+name,m[key]-s.bay.initial,n],['商船出航',s.voyages-s.bay.departures,age(s)<6?2:3]];
}
function goals(s,m=stats(s)){
  const a=['住户',m.home,3],b=['封闭路网或水网',m.closed,1],c=['生态',m.green,4];
  if(s.mode==='isle')return [a,b,c];
  if(s.mode==='port')return [['水陆地标',m.land,2],['金库',s.gold,80],['封闭路网或水网',m.closed,2]];
  if(s.mode==='vale')return [['灌溉田',m.wet,4],['住户',m.home,7],['生态',m.green,12]];
  if(established(s))return [contracts(s,m)[s.bay.route]];
  const y=Math.floor(s.turn/16);
  return [[['商站住户',m.trade,2+y],['生态',m.green,4+2*y],['水陆地标',m.land,2+y],['灌溉田',m.wet,2+y]][y%4]];
}
const met=goals=>goals.every(([,v,n])=>v>=n);
// A year's survey looks only at plots that existed on New Year's Day.
// Recompute the same sample from immutable terrain and a separate seed so
// placing a tile, building a tower or loading the game never moves a warning.
function fronts(s){
  const n=age(s);
  if(n<2)return [];
  const types=['flood','drought','snow','fire'];
  const first=(n-2)%4;
  const order=[types[first]];
  if(n>=5){
    const offset=1+(s.bay.chart+Math.floor((n-5)/4))%3;
    order.push(types[(first+offset)%4]);
    if(n>=8&&n%4===0)order.push(types[(first+offset%3+1)%4]);
  }
  return order;
}
function eligible(site,type){
  switch(type){
    case 'flood':return !!site.water;
    case 'drought':return site.kind==='farm';
    case 'snow':return site.kind==='home';
    case 'fire':return site.kind==='wood'||site.kind==='mill';
  }
}
function protectedBy(site,type){
  if(type==='flood'&&!site.water.open)return '水网已封闭';
  if(type==='flood'&&site.water.gate)return '闸门护河';
  if(type==='drought'&&site.wet)return '灌溉充足';
  if(type==='snow'&&site.trade)return '商路畅通';
  if(type==='fire'&&site.cool)return '水岸隔火';
  return site.sheltered?'林防守护':'';
}
function risk(s,board=survey(s)){
  if(!s.bay)return null;
  const n=age(s),waves=fronts(s),sites=[],seen=new Set();
  const limit=s.turn-s.turn%16;
  const count=waves.length===3?Math.min(24,10+n):Math.min(18,n+(n>=5?2:1));
  const rng={seed:(s.bay.chart^Math.imul(yearOf(s),2654435761))>>>0};
  for(let j=0;j<waves.length;j++){
    const type=waves[j],pool=[];
    for(let i=1;i<=limit;i++)if(!seen.has(i)&&eligible(board.sites[i],type))pool.push(i);
    const quota=Math.floor(count/waves.length)+(j<count%waves.length?1:0);
    for(let k=0;k<quota&&pool.length;k++){
      // Alternate recent districts with the whole city, keeping future
      // expansion relevant without abandoning the old town.
      const span=k%2?pool.length:Math.min(12,pool.length);
      const i=pool.splice(pool.length-1-roll(rng,span),1)[0];
      seen.add(i);
      sites.push({i,type,reason:protectedBy(board.sites[i],type)});
    }
  }
  const exposed=sites.filter(x=>!x.reason);
  const rescued=Math.min(s.bay.relief,exposed.length);
  const pending=exposed.length-rescued;
  const fulfilled=met(goals(s,board.m));
  const loss=Math.max(0,Math.min(n<=3?2:3,pending)-Number(fulfilled));
  const change=!waves.length?0:pending?0-loss:Math.min(1,6-s.bay.trust);
  const reward=waves.length&&!pending?30*n+10*Math.min(5,s.bay.streak):0;
  return {sites,waves,exposed,rescued,pending,change,reward,fulfilled};
}
function importDeal(s){
  if(!established(s))return {food:5,gold:4};
  const n=yearOf(s);
  return {food:5+n,gold:(4+2*n)*2**Math.min(8,s.bay.imports)};
}
function reliefDeal(s){
  const y=yearOf(s);
  return {food:3*y,logs:2*y,gold:6*y};
}
function reliefLimit(m){return m.land>=2?2:1}
function affordable(s,cost){
  return s.gold>=cost.gold&&s.logs>=cost.logs&&s.food>=cost.food;
}
function pay(s,cost){
  s.gold-=cost.gold;s.logs-=cost.logs;s.food-=cost.food;
}
function buildable(t,id){
  if(!t||t.id==='town')return false;
  if(id==='post'&&t.id==='bazaar'||id==='tower'&&t.id==='beacon')return false;
  return id==='tower'||id==='post'&&t.e.includes('r')||
    id==='gate'&&(t.e.includes('w')||types[t.id][1]==='farm');
}
function workCost(s,id){
  const y=yearOf(s);
  if(id==='gate')return {gold:5*y+4,logs:y,food:0};
  if(id==='post')return {gold:4*y+4,logs:Math.ceil(y/2),food:y};
  if(id==='tower')return {gold:7*y+4,logs:Math.ceil(1.5*y),food:0};
  return null;
}
function workPlan(s,i,id){
  if(!established(s)||!Number.isInteger(i)||i<=0||i>=s.tiles.length||
    !buildable(s.tiles[i],id)||s.tiles[i].work===id)return null;
  const tiles=s.tiles.slice();
  tiles[i]={...tiles[i],work:id};
  const cost=workCost(s,id);
  const ready=!s.bay.built&&affordable(s,cost);
  return {tiles,cost,ready};
}
function review(v,m,report){
  const b=v.bay;
  if(report.fulfilled){
    v.orders++;v.bonus+=100;v.gold+=10;v.last+='　委托达成 +100 分 +10 金';
  }
  if(report.waves.length){
    b.trust+=report.change;
    if(report.pending){
      b.streak=0;b.trust=Math.max(0,b.trust);
      v.last+='　失守 '+report.pending+' 处，民心'+signed(report.change);
    }else{
      b.clears++;b.streak++;b.best=Math.max(b.best,b.streak);
      v.bonus+=report.reward;
      v.last+='　全城安然 +'+report.reward+' 分，民心'+signed(report.change);
    }
    if(!b.trust)v.end='desert';
  }
  b.route=0;b.relief=0;b.initial=m[growthGoal(v)[0]];b.departures=v.voyages;b.guild='';
}
// Optional exports consume the same stores as winter, workshops and new land.
function shipment(s,m=stats(s)){
  const year=Math.floor(s.turn/16)+1;
  const [name,food,logs,gold]=[
    ['春耕种船',4,1,3],['暑期粮船',7,0,2],['秋造新船',1,4,4],['冬赈物资',5,2,5]
  ][Math.floor(s.turn/4)%4];
  const cargo={name,food:food*year,logs:logs*year,gold:gold*year,points:year*20+5*m.land};
  cargo.ready=s.mode==='free'&&!s.sailed&&m.land>0&&['food','logs','gold'].every(k=>s[k]>=cargo[k]);
  return cargo;
}
function price(s){return 4*(s.radius-1)}
function playable(s){return !s.end&&!s.choice.length}
function step(s,act){
  if(!act||s.end)return null;
  const v={...s};
  if(s.bay)v.bay={...s.bay};
  if(s.choice.length){
    if(act.type!=='policy'||!s.choice.includes(act.id))return null;
    v.policy=act.id;v.choice=[];return v;
  }
  switch(act.type){
    case 'finish':if(s.mode!=='free'||!s.turn)return null;v.end='retire';return v;
    case 'hire':{
      if(age(s)<4||s.turn%16>=4||s.bay.guild)return null;
      const cost=fee(s,act.id);
      if(!cost||!affordable(s,cost))return null;
      v.bay.guild=act.id;pay(v,cost);
      return canContinue(v)?v:null;
    }
    case 'contract':
      if(!established(s)||s.turn%16>=4||![0,1].includes(act.route)||s.bay.route===act.route)return null;
      v.bay.route=act.route;return v;
    case 'work':{
      const plan=workPlan(s,act.i,act.id);
      if(!plan?.ready)return null;
      v.tiles=plan.tiles;v.bay.built=true;pay(v,plan.cost);
      return canContinue(v)?v:null;
    }
    case 'relief':{
      const cost=reliefDeal(s);
      if(!established(s)||s.sailed||!affordable(s,cost))return null;
      const board=survey(s);
      if(s.bay.relief>=2*reliefLimit(board.m)||!risk(s,board).pending)return null;
      v.bay.relief+=2;v.sailed=true;pay(v,cost);
      return canContinue(v)?v:null;
    }
    case 'ship':{
      const cargo=shipment(s);
      if(!cargo.ready)return null;
      for(const k of ['food','logs','gold'])v[k]-=cargo[k];
      v.voyages++;v.sailed=true;v.bonus+=cargo.points;return canContinue(v)?v:null;
    }
    case 'buy':{
      const deal=importDeal(s);
      if(s.gold<deal.gold)return null;
      v.gold-=deal.gold;v.food+=deal.food;
      if(established(s))v.bay.imports++;
      return canContinue(v)?v:null;
    }
    case 'expand':
      if(s.mode==='isle'||s.gold<price(s))return null;
      v.gold-=price(s);v.radius++;
      if(!available(v))v.logs=Math.max(2,v.logs);
      return v;
    case 'place':break;
    default:return null;
  }
  const {slot,q,r,a=0,park=false,special=false}=act;
  if(!Number.isInteger(slot)||slot<0||slot>2||typeof park!=='boolean'||typeof special!=='boolean')return null;
  if(special&&(park||!s.bay?.guild||s.bay.issued))return null;
  const t=fit(s,park?'park':special?s.bay.guild:s.hand[slot],q,r,a);
  if(!t)return null;
  if(special)v.bay.issued=true;
  if(park){
    if(v.logs>=2)v.logs-=2;
    else if(v.gold>=4)v.gold-=4;
    else return null;
  }
  v.tiles=s.tiles.concat(t);
  v.hand=s.hand.slice();v.deck=s.deck.slice();v.hand[slot]=draw(v);
  v.turn++;v.last='';
  const limit=modes[s.mode][1];
  if(v.turn%4===0){
    v.sailed=false;
    // The last placement belongs to the outgoing season. Do not inspect
    // next year's sites, charge its upkeep or count its contracts early.
    const outgoing={...v,turn:s.turn},board=survey(v),m=board.m,prod=income(outgoing,m);
    if(v.bay){v.bay.built=false;v.bay.imports=0;v.bay.issued=false}
    v.gold+=prod.gold;v.logs+=prod.logs;v.food+=prod.food;
    v.hunger=v.food<0?s.hunger+1:0;v.food=Math.max(0,v.food);
    v.last=events[s.event][0]+'结算　粮'+signed(prod.food)+'　木'+signed(prod.logs)+'　金'+signed(prod.gold);
    if(v.hunger>=2)v.end='famine';
    else if(limit===v.turn)v.end=met(goals(v,m))?'win':'miss';
    else {
      if(!limit&&v.turn%16===0)review(v,m,risk(outgoing,board));
      if(!v.end){
        v.event=weather(v);
        if(v.turn%8===0&&v.mode!=='isle')v.choice=(v.turn%16===8?['wild','trade']:['water','craft']);
      }
    }
  }
  // A boxed-in chart always offers a rescue. Paid alterations remain optional.
  if(!v.end&&!available(v)){
    v.logs=Math.max(2,v.logs);
    if(!frontier(v).length)v.gold=Math.max(v.gold,price(v));
    v.last+='　应急物资已到，可修堤或拓地';
  }
  return v;
}
function canContinue(s){
  return (s.mode!=='isle'&&s.gold>=price(s))||available(s);
}
function available(s){
  const b=index(s),spots=frontier(s,b);
  if(spots.length&&(s.logs>=2||s.gold>=4||s.bay?.guild&&!s.bay.issued))return true;
  for(const p of spots)for(const id of s.hand)for(let i=0;i<6;i++)if(fit(s,id,p.q,p.r,i,b))return true;
  return false;
}
function signed(n){return (n>=0?'+':'')+n}
function validCharter(s){
  if(s.mode!=='free')return !Object.hasOwn(s,'bay');
  const b=s.bay;
  if(!b||typeof b.built!=='boolean'||typeof b.issued!=='boolean'||
    !['',...Object.keys(guilds)].includes(b.guild)||b.issued&&!b.guild||b.guild&&age(s)<4)return false;
  for(const k of ['chart','since','trust','clears','streak','best','imports','relief','route','initial','departures']){
    if(!Number.isSafeInteger(b[k])||b[k]<0||b[k]>4294967295)return false;
  }
  if(!established(s)&&(b.built||b.relief||b.route||b.imports||b.initial||b.trust!==6))return false;
  return b.since<yearOf(s)&&b.trust<=6&&(!b.trust)===(s.end==='desert')&&
    b.streak<=b.best&&b.best<=b.clears&&b.clears<age(s)&&
    b.relief<=4&&b.relief%2===0&&b.route<=1&&b.initial<=2*s.turn&&b.departures<=s.voyages;
}
function valid(s){
  try{
    if(!s||typeof s!=='object'||!Object.hasOwn(modes,s.mode)||!Object.hasOwn(events,s.event)||typeof s.mode!=='string'||typeof s.event!=='string')return false;
    for(const k of ['turn','radius','seed','food','logs','gold','orders','bonus','voyages','hunger'])
      if(!Number.isSafeInteger(s[k])||s[k]<0||s[k]>4294967295)return false;
    if(typeof s.sailed!=='boolean'||s.voyages>Math.floor(s.turn/4)+1)return false;
    if((modes[s.mode][1]&&s.turn>modes[s.mode][1])||s.radius<2||s.radius>100000||s.hunger>2||
      !Array.isArray(s.tiles)||s.tiles.length!==s.turn+1||s.tiles.length>100001||typeof s.last!=='string'||s.last.length>160||/[<>&]/.test(s.last)||
      !['','miss','win','retire','famine','desert'].includes(s.end)||!['',...Object.keys(policies)].includes(s.policy)||
      !Array.isArray(s.choice)||!['[]','["wild","trade"]','["water","craft"]'].includes(JSON.stringify(s.choice))||s.choice.some(i=>typeof i!=='string'||!Object.hasOwn(policies,i))||
      !Array.isArray(s.hand)||s.hand.length!==3||!Array.isArray(s.deck)||s.deck.length>12||
      [...s.hand,...s.deck].some(id=>typeof id!=='string'||!Object.hasOwn(types,id)||Object.hasOwn(guilds,id)||['town','park'].includes(id)))return false;
    const limit=modes[s.mode][1];
    if(!validCharter(s)||!s.end&&limit&&s.turn>=limit)return false;
    if(limit&&['retire','desert'].includes(s.end)||!limit&&['win','miss'].includes(s.end))return false;
    if(s.mode==='isle'&&(s.radius!==2||s.policy||s.choice.length))return false;
    if(s.choice.length&&(s.end||!s.turn||s.turn%8||s.choice[0]!==((s.turn%16)?'wild':'water')))return false;
    if(s.hunger===2&&s.end!=='famine')return false;
    const b=new Map(),used=new Set(),hired=new Map();
    let structures=0;
    for(const t of s.tiles){
      if(typeof t.id!=='string'||!Object.hasOwn(types,t.id)||typeof t.e!=='string')return false;
      if(Object.hasOwn(guilds,t.id)){
        const step=b.size-1,season=Math.floor(step/4),year=Math.floor(step/16);
        if(!s.bay||year<s.bay.since+3||used.has(season)||hired.has(year)&&hired.get(year)!==t.id)return false;
        used.add(season);hired.set(year,t.id);
      }
      if(Object.hasOwn(t,'work')&&(!established(s)||!buildable(t,t.work)))return false;
      if(t.work)structures++;
      if(!b.size){if(t.id!=='town'||t.q!==0||t.r!==0||t.e!==types.town[2])return false}
      else if(!dirs.some((_,a)=>fit(s,t.id,t.q,t.r,a,b)?.e===t.e))return false;
      b.set(key(t.q,t.r),t);
    }
    if(s.bay&&(structures>Math.max(0,Math.floor(s.turn/4)-4*(s.bay.since+1)+Number(s.bay.built))||
      s.bay.issued!==used.has(Math.floor(s.turn/4))||
      hired.has(yearOf(s)-1)&&hired.get(yearOf(s)-1)!==s.bay.guild))return false;
    return true;
  }catch{return false}
}
function save(s){return JSON.stringify({v:2,state:s})}
function load(str){
  try{
    const x=JSON.parse(str),s=x.state;
    if(x.v===1){
      if(Object.hasOwn(s,'bay'))return null;
      if(s.mode==='free')s.bay=charter(s);
    }else if(x.v!==2)return null;
    return valid(s)?s:null;
  }catch{return null}
}
function nextCard(s){return s.deck[0]||draw({...s,deck:[]})}
const api={shipment,nextCard,start,step,stats,goals,fit,index,rotate,frontier,modes,types,events,policies,price,income,playable,signed,key,save,load,
  established,age,survey,risk,fronts,works,hazards,guilds,fee,workPlan,contracts,importDeal,reliefDeal,reliefLimit,exitKey:near,openings};
if(typeof module!=='undefined')module.exports=api;else root.Delta=api;
})(globalThis);
