'use strict';
// An entire crossing is deterministic, including the shuffled draw pile.
(function (root) {
  const {stories,relics}=typeof module==='object'&&module.exports ? require('./stories.js') : root.ConvoyStories;
  const openStories=Object.keys(stories).filter(key=>stories[key].kind==='open');
  const goods = ['红茶', '黄铜', '绸缎', '香料', '瓷器', '琥珀'];
  const ports = [
    ['茶雾港', 19, 55], ['铜炉湾', 34, 21], ['织霞岛', 68, 19],
    ['辛风港', 79, 51], ['青窑镇', 66, 80], ['金珀礁', 35, 82]
  ];
  const hazards = [
    ['雷暴', '破防时逆风拖慢 2 海里'],
    ['空盗', '破防时损失至多 6 金币'],
    ['暗礁', '破防时额外损伤 1 点']
  ];
  const captains=[
    {name:'赤鸢',test:'burst',limit:9,hint:'单回合推进 9 海里',icon:'kite'},
    {name:'黑铳',test:'combo',limit:4,hint:'单回合出 4 张牌',icon:'drum'},
    {name:'沉锚',test:'peak',limit:8,hint:'护盾达到 8',icon:'anchor'}
  ];
  // Endless play rotates through all six conditions before repeating one.
  const seasons=[
    {name:'余火季',icon:'valve',rule:'每回合首张 2 费牌额外推进 4 海里，零费牌推进 −1。'},
    {name:'通商季',icon:'seal',rule:'航程 +3 海里。带 3 种货时首回合多抽 1 张，护盾 +3。'},
    {name:'长风季',icon:'feather',rule:'每回合前两张牌各推进 +2 海里，第 4 张起推进 −2。'},
    {name:'雷鸣季',icon:'eel',rule:'每回合蒸汽 +1，敌方攻击 +2。'},
    {name:'雾航季',icon:'lens',rule:'每回合多抽 1 张，所有航线都有悬赏追兵。'},
    {name:'逆浪季',icon:'anchor',rule:'每回合首张加盾牌额外推进 3 海里，敌方攻击 +1。'}
  ];
  function nextSeason(s) {
    const turn=Math.max(0,s.tours-1), cycle=s.v>=3?Math.floor(turn/seasons.length):0;
    const plan=n=>take({seed:(s.world^0x2b7142a5^Math.imul(n,2654435761))>>>0},
      seasons.map((_,i)=>i),seasons.length);
    const order=plan(cycle);
    // Swapping only the first two preserves the previous cycle's final
    // season without replaying every earlier cycle on very long voyages.
    if(cycle&&order[0]===plan(cycle-1).at(-1)) [order[0],order[1]]=[order[1],order[0]];
    return order[turn%seasons.length];
  }
  function bounty(s) {
    const f=s.fight;
    if(f?.hunter==null) return null;
    const c=captains[f.hunter], value=f[c.test];
    return {...c,value,caught:value>=c.limit};
  }
  const detours = [
    {name:'观测风眼', extra:5, gold:24, fuel:0, rep:0},
    {name:'护送邮船', extra:6, gold:8, fuel:0, rep:2},
    {name:'打捞物资', extra:4, gold:8, fuel:3, rep:0}
  ];
  // Name, steam cost, distance, shield, extra text, illustration.
  const cards = {
    drive: ['开足马力',1,3,0,'','prop'],
    plate: ['钢板护舷',1,0,4,'','shield'],
    boost: ['全速冲刺',2,7,0,'','prop'],
    fix: ['紧急铆接',1,0,1,'修复 2 船体','tools'],
    stoke: ['添煤升压',0,0,0,'蒸汽 +1，抽 1 张','fire'],
    ram: ['破浪船首',2,3,5,'','shield'],
    slip: ['顺风帆',1,2,0,'抽 2 张','sail'],
    jet: ['回流涡轮',1,2,0,'额外前进当前护盾值','prop'],
    flare: ['信号弹',0,1,2,'','fire'],
    salvage: ['打捞磁钩',1,2,0,'获得 5 金币','hook'],
    forge: ['锻钢熔炉',2,0,7,'修复 3 船体','tools'],
    bolt: ['过载推进',1,7,0,'消耗 1 燃料','fire'],
    wake: ['尾流编队',1,2,2,'每张已出牌再 +2 海里','sail'],
    coil: ['蓄压飞轮',1,0,3,'下回合蒸汽 +2','prop'],
    chart: ['暗流海图',0,2,0,'抽 2 张','chart'],
    vent: ['汽缸迸发',1,2,0,'每点剩余蒸汽再前进 1，最多 +4','valve'],
    spark: ['燃油喷嘴',0,0,0,'烧 1 油，蒸汽 +2','fuel'],
    piston: ['末段活塞',2,5,0,'用尽蒸汽时护盾 +5','piston'],
    boil: ['蒸汽帷幕',1,1,2,'每点剩余蒸汽再加 1 护盾','fire'],
    anchor: ['深水锚',0,0,2,'下回合起始护盾 +2','anchor'],
    plow: ['铁甲犁波',1,3,0,'已有 5 护盾再前进 3','whale'],
    press: ['弹射装甲',1,1,0,'消耗至多 4 护盾，每点再前进 2','shield'],
    relay: ['接力信鸥',0,1,0,'抽 1 张，非首张再抽 1 张','feather'],
    rudder: ['交错转舵',1,0,2,'每张已出牌再加 2 护盾','wheel'],
    tailwind: ['乘风追击',2,6,0,'本回合已出 3 张则免费','kite'],
    manifest: ['万国货单',1,2,0,'每种货再前进 1 并赚 2 金，限 4 种','seal'],
    ballast: ['压舱货箱',1,0,1,'每箱货再加 1 护盾，限 7 箱','chest'],
    escort: ['雇佣快艇',1,6,1,'支付 5 金','sail'],
    barter: ['以物易物',0,0,0,'花 4 金抽 2 张，带 3 种货再加 1 汽','gold']
  };
  const initial = ['drive','drive','drive','plate','plate','boost','fix','stoke','ram'];
  // These turn-two opportunities never enter the deck, shop or discard pile.
  const finds = {
    chute: ['暗潮捷径',0,6,0,'船体 −2，会打破无伤','kite'],
    medic: ['船医小艇',1,0,2,'修复 4 船体','hull'],
    ink: ['墨鱼烟雾',1,2,1,'本段敌人攻击 −2','squid'],
    echo: ['回声海螺',1,0,0,'复制上张牌的推进，至多 8 海里','conch'],
    eel: ['发光电鳗',0,0,0,'耗 1 油，蒸汽 +1，抽 2 张','eel'],
    drift: ['漂流货箱',1,0,0,'装入 1 箱目的港急购货物','chest'],
    crane: ['浮吊残骸',1,0,2,'打捞 14 金币','hook'],
    bunker: ['海上煤站',1,1,0,'补充 2 燃料','fuel'],
    pod: ['鲸背伴游',1,2,3,'每种货再前进 1，限 3 种','whale'],
    lifeboat: ['落水水手',2,0,3,'救人抵港后声望 +1','buoy'],
    sailfish: ['飞鱼领航',0,4,0,'消耗 3 护盾','feather'],
    jelly: ['水母灯阵',0,1,1,'抽 1 张','jelly']
  };
  // Rule versions are part of the replay format. An old command history
  // must resolve identically until the player changes rules in port.
  const legacyCards={};
  function revise(id,fields) {
    legacyCards[id]=cards[id];
    cards[id]=Object.assign(cards[id].slice(),fields);
  }
  revise('jet',{4:'借护盾推进，每回合合计最多 6，同一护盾只借一次'});
  revise('wake',{3:0,4:'消耗接力，每层再前进 2'});
  revise('relay',{4:'抽 1 张，有接力再抽 1 张'});
  revise('rudder',{4:'消耗接力，每层再加 2 护盾'});
  revise('tailwind',{4:'消耗接力，满 3 层时免费'});
  revise('chart',{4:'抽 1 张'});
  revise('barter',{4:'花 6 金抽 1 张，带 3 种货再抽 1 张'});
  revise('ballast',{4:'每箱货再加 1 护盾，限 5 箱'});
  const isFind=id=>Object.hasOwn(finds,id);
  const cardData=(id,s)=>isFind(id)?finds[id]:s?.v<3&&legacyCards[id]?legacyCards[id]:cards[id];
  const finisher=id=>['rudder','tailwind','wake'].includes(id);
  const inHand=f=>f.hand.filter(id=>!isFind(id)).length;
  // Preserve the original order and PRNG consumption for version 1 save replays.
  const rares = ['slip','jet','flare','salvage','forge','bolt','wake','coil','chart'];
  const ships=[
    {name:'红隼号',style:'蒸汽爆发',icon:'valve',signature:'vent',support:'coil',
      trait:'每回合首次加汽、蓄压或烧油出牌，额外前进 3 海里。',tip:'先添煤升压，再用汽缸迸发。把末段活塞留到最后。'},
    {name:'铁鲸号',style:'护盾反击',icon:'whale',signature:'jet',support:'anchor',
      trait:'每回合首张加护盾的牌额外加 2 护盾。',tip:'先叠护盾再用回流涡轮。弹射装甲可把多余护盾变成航程。'},
    {name:'飞燕号',style:'连携快攻',icon:'feather',signature:'wake',support:'relay',
      trait:'每回合第 3 张牌额外加 1 护盾，抽 1 张。',tip:'用零费牌接力，等连出三张后，再打尾流编队或乘风追击。'},
    {name:'金穗号',style:'货舱经营',icon:'seal',signature:'manifest',support:'ballast',
      trait:'带至少 4 箱货时，每回合开始获得 2 护盾。',tip:'委托以外搭配不同货物，让万国货单提速。金币可以换取手牌和航程。'}
  ];
  const schools=[
    ['boost','stoke','bolt','coil','vent','spark','piston','boil'],
    ['plate','ram','fix','jet','forge','anchor','plow','press'],
    ['drive','slip','flare','wake','chart','relay','rudder','tailwind'],
    ['salvage','manifest','ballast','escort','barter']
  ];
  const oldShips=ships.map(ship=>({...ship}));
  Object.assign(ships[0],{trait:'每回合首次加汽、蓄压或烧油时，推进 +3、护盾 +1。付汽点火多加 1 盾。',tip:'添煤或蓄压都能点火。免费添煤多留余汽，付汽蓄压能挡更多伤害。'});
  Object.assign(ships[1],{tip:'先叠盾，再借最多 6 点护盾提速。第二张涡轮不能重复借用，盾富余时可用弹射装甲。'});
  Object.assign(ships[2],{trait:'每回合前三张牌各不相同，第 3 张额外抽 1 张。',tip:'出牌积累接力，最多 3 层。编队、转舵、追击会清空接力，分别用来赶路、防守或省汽。'});
  Object.assign(ships[3],{tip:'4 箱货稳住船身，3 种货能多抽牌。留出现金雇艇赶路，留空位接委托。'});
  const vessel=(s,i=s.ship)=>s?.v<3?oldShips[i]:ships[i];
  const school=id=>schools.findIndex(list=>list.includes(id));
  // A reserve is played immediately, never shuffled, and still costs steam.
  // Its oil is a dispatch fee, not a fuel card for the engine passive.
  const teams=[
    ['boost','plate','flare','manifest'],
    ['piston','jet','chart','ballast'],
    ['coil','ram','relay','escort'],
    ['vent','forge','rudder','barter'],
    ['boil','plow','tailwind','salvage'],
    ['stoke','ram','slip','escort']
  ];
  const reserves=(s,to=s.to)=>teams[s.routes?.[to]?.team??0];
  const currents=[
    {name:'迎浪',text:'首张牌加盾',icon:'shield',missed:f=>f.played>0,test:(f,p)=>!f.played&&p.block>0},
    {name:'冲滩',text:'首张牌推进至少 3',icon:'prop',missed:f=>f.played>0,test:(f,p)=>!f.played&&p.move>=3},
    {name:'破冰',text:'打出实付 2 汽的牌',icon:'piston',test:(f,p)=>p.cost===2},
    {name:'轻帆',text:'前两张合计至多 1 汽',icon:'feather',missed:f=>f.played>=2||f.costs>1,test:(f,p)=>f.played===1&&f.costs+p.cost<=1},
    {name:'并航',text:'打两张同流派的不同牌',icon:'wheel',test:(f,p,id)=>school(id)>=0&&
      f.sequence.some(k=>k!==id&&school(k)===school(id))},
    {name:'会船',text:'打出 3 种流派',icon:'mail',test:(f,p,id)=>
      new Set([...f.sequence,id].map(school).filter(i=>i>=0)).size>=3},
    {name:'泄压',text:'出牌后蒸汽归零',icon:'valve',test:(f,p)=>f.steam-p.cost+p.steam===0},
    {name:'急弯',text:'一张牌同时推进和加盾',icon:'anchor',test:(f,p)=>p.move>0&&p.block>0}
  ];
  function offshore(s,upcoming=false) {
    if(s.v<3 || s.mode!=='free'&&!upcoming) return null;
    const lap=Math.max(1,s.tours,1+Math.floor((s.legs-(s.freeStart??s.legs))/6));
    const level=Math.min(6,lap);
    return {level,drag:Math.min(6,1+level),cover:3+Number(level>=3),
      risk:[8,8,9,10,10,11][level-1],extra:level-1,pattern:Math.min(4,2+Math.floor(level/2)),
      repairs:level<=2?3:2,overheat:level>=4};
  }
  function setCurrents(s) {
    const sea=offshore(s);
    if(!sea) return;
    const rng={seed:(s.world^Math.imul(s.legs+53,2246822519)^Math.imul(s.tours,3266489917))>>>0};
    random(rng,100);
    const pool=currents.map((_,i)=>i), first=take(rng,pool,5);
    for(const r of s.routes) if(r) {
      const start=first.pop();
      r.currents=[start,...take(rng,pool.filter(i=>i!==start),sea.pattern-1)];
    }
    const order=take(rng,teams.map((_,i)=>i),5);
    for(const r of s.routes) if(r) r.team=sea.level===1?0:order.pop();
  }
  function current(s,offset=0) {
    const f=s.fight, list=s.routes?.[s.to]?.currents;
    return list?currents[list[((f?.turn||1)-1+offset)%list.length]]:null;
  }
  function tideMissed(s) {
    const f=s.fight;
    if(!f||f.passed) return false;
    return current(s)?.missed?.(f)||false;
  }
  function repairQuote(s) {
    const sea=offshore(s);
    const used=s.repairs||0;
    const cost=sea?8+used*8:8;
    const remaining=sea?sea.repairs-used:Infinity;
    return {cost,remaining,available:s.hull<maxHull(s)&&remaining>0&&s.gold>=cost};
  }
  const library=Object.keys(cards).filter(k=>!initial.includes(k));
  function recipe(s,id) {
    const index=library.indexOf(id);
    const count=s.deck.concat(s.locker||[]).filter(card=>card===id).length;
    const price=Math.min(68,28+8*(s.crafts||0));
    const disabled=index<0?'基础牌':count>=2?'已有两张':s.deck.length>=24?'牌组已满':
      s.made?'已定制':s.gold<price?'金币不足':'';
    return {index,count,price,disabled};
  }
  const variety=s=>s.hold.filter(Boolean).length;
  const has=(s,key)=>!!s.relics?.[key];
  const redrawCost=s=>has(s,'compass')?0:1;
  const canRefit=s=>s.v>=2 && s.phase==='dock' && s.legs===s.launchLeg;
  const lockedCard=(s,i)=>canRefit(s)&&i<2;
  const signature=s=>s.v>=2?s.deck[s.lead]:null;
  const upgrades = [
    ['扩建货舱','货位 +2',32],
    ['加固龙骨','船体上限 +5，修复 5',36],
    ['增压锅炉','每航段首回合蒸汽 +1',58]
  ];
  const total = s => s.hold.reduce((sum,n) => sum+n,0);
  const capacity = s => 5 + s.mods[0]*2;
  const maxHull = s => 12 + s.mods[1]*5;
  const upgradeCost = (s,i) => upgrades[i][2] + s.mods[i]*20;
  function random(s,n) {
    s.seed = (Math.imul(s.seed,1664525) + 1013904223) >>> 0;
    return Math.floor(s.seed / 4294967296 * n);
  }
  function take(s,list,n) {
    const pool = list.slice();
    return Array.from({length:n}, () => pool.splice(random(s,pool.length),1)[0]);
  }
  function draft(s,previous=[]) {
    if (s.v===1) return take(s,rares,3);
    const pool=library.filter(id=>!previous.includes(id));
    const focus=pool.filter(id=>school(id)===s.ship);
    const first=take(s,focus,1)[0];
    const other=take(s,pool.filter(id=>school(id)!==s.ship),1)[0];
    const wild=take(s,pool.filter(id=>id!==first && id!==other),1)[0];
    return [first,other,wild];
  }
  // Route information is generated once per stop, independently of shuffles,
  // dice in the market, and how often the player inspects the chart.
  function chart(s,next=null) {
    const rng={seed:(s.world^Math.imul(s.legs+1,2654435761)^Math.imul(s.port+1,2246822519))>>>0};
    for(let i=0;i<4;i++) random(rng,100);
    const ids=take(rng,openStories.filter(id=>!s.recent.includes(id)),5);
    const weather=take(rng,[0,1,2,random(rng,3),random(rng,3)],5);
    s.routes=ports.map((_,i)=>{
      if(i===s.port) return null;
      s.weather[i]=weather.pop();
      return {story:next && i===s.to ? next : ids.pop(), pattern:random(rng,3)};
    });
    // The five importing ports each need a different non-local product.
    // Do not touch the arrival board: its prices were quoted on the last leg.
    const foreign=ports.map((_,i)=>i).filter(i=>i!==s.port);
    const shift=1+random(rng,foreign.length-1);
    foreign.forEach((to,i)=>{
      const wanted=foreign[(i+shift)%foreign.length];
      s.routes[to].wanted=wanted;
      s.rates[to][wanted]=29+random(rng,8);
    });
    // Keep both adjacent routes clear for a new ship. The homecoming is
    // guarded, and even then the ship can slip past without claiming the bounty.
    const finale=s.visited.length===6 && s.port!==0;
    const targets=ports.map((_,i)=>i).filter(i=>i!==s.port && (s.legs>0||[2,3,4].includes(i)));
    if(finale) targets.splice(targets.indexOf(0),1);
    const patrol=take(rng,targets,(s.legs>=3?2:1)-Number(finale));
    if(finale) patrol.push(0);
    for(const i of s.season===4?foreign:patrol) s.routes[i].hunter=random(rng,captains.length);
    setCurrents(s);
  }
  function outfit(s,i) {
    s.ship=i;
    s.lead=0;
    s.deck[0]=ships[i].signature;
    s.deck[1]=ships[i].support;
  }
  function modernize(s,seed,migration=false) {
    s.v=migration?2:s.v; s.world=seed>>>0;
    s.recent=[]; s.relics={}; s.logbook=[]; s.rerolled=false;s.seenFinds=[];
    s.launchLeg=s.legs;
    const rng={seed:s.world};
    random(rng,4);
    const ship=random(rng,ships.length);
    // Reserve new slots when an existing player elects to refit in port.
    if(migration) s.deck.unshift(null,null);
    outfit(s,ship);
    if(s.mode==='free') s.season=nextSeason(s);
    chart(s);
  }
  function market(s) {
    s.rates = ports.map((_,p) => goods.map((_,g) =>
      g===p ? 5+random(s,4) : 10 + 2*Math.min(Math.abs(g-p),6-Math.abs(g-p)) + random(s,10)));
    s.weather = ports.map(() => random(s,3));
    s.offer = take(s,s.v>=2?library:rares,2);
  }
  function route(s,to=s.to) {
    const delta = Math.abs(s.port-to);
    const fuel = Math.min(delta,6-delta);
    const hunter=s.routes?.[to]?.hunter;
    const sea=offshore(s);
    const risk = fuel + (s.v>=2?Math.min(sea?.risk??9,Math.floor(s.legs*1.35)):Math.min(7,s.legs))+
      (s.season===3?2:s.season===5?1:0);
    const length=(s.v>=2?Math.min(12,Math.floor(s.legs*1.5)):Math.min(10,s.legs))+(sea?.extra||0);
    return {fuel, risk, hunter, hazard:s.weather[to], miles:9+fuel*5+length+(hunter!=null?4:0)+(s.season===1?3:0),
      rep: fuel===3 ? 3 : 2, pay: 10+fuel*5};
  }
  function create(mode,seed=Date.now(),version=3) {
    const s = {v:version, seed:seed>>>0, mode, phase:'dock', legs:0, rep:0, gold:32, fuel:5, hull:12,
      port:0, to:1, hold:[2,0,0,0,0,0], mods:[0,0,0], deck:initial.slice(), visited:[0],
      fight:null, reward:[], receipt:null, tours:0, traded:0};
    market(s);
    if(version===1) {s.weather[1]=0; s.weather[5]=1; s.weather[3]=2;}
    else modernize(s,seed);
    return s;
  }
  function quote(s,i) {
    const buy = s.rates[s.port][i];
    const sell = buy-1;
    const there = s.rates[s.to][i]-1;
    return {buy,sell,there,profit:there-buy,wanted:s.routes?.[s.to]?.wanted===i};
  }
  function insured(s) { return s.hold[s.port]>=2; }
  function obstacle(s) {
    if (s.mode==='short' && !insured(s)) return '请装好 2 箱红茶';
    if (s.fuel < route(s).fuel) return '燃料不足';
    return '';
  }
  function target(s) {
    return s.mode==='short' ? '送达 2 箱红茶' : '走遍六港 · 声望 ≥12 · 回茶雾港';
  }
  function score(s) {
    return s.rep*40+s.gold+total(s)*5+s.fuel*4+s.hull*8+s.tours*200+s.mods.reduce((a,b)=>a+b)*30+
      (s.challenges||0)*25;
  }
  function incident(s,to=s.to) {
    return stories[s.routes?.[to]?.story]||null;
  }
  function option(s,i) {
    const choice=incident(s)?.choices[i];
    if(!choice) return null;
    const r=route(s), miles=r.miles+(choice.extra||0);
    const limit={rush:Math.ceil(miles/9),clean:0,wall:7,combo:4,burst:10}[choice.goal];
    // The route fuel has already been paid on the event screen.
    const fuel=s.fuel-(s.phase==='dock'?r.fuel:0);
    let reason='';
    if(fuel<(choice.oil||0)) reason='燃料不足';
    else if(s.gold<choice.cost) reason='金币不足';
    else if(capacity(s)-total(s)<choice.space) reason='需要 '+choice.space+' 个空货位';
    else if(total(s)<choice.load) reason='需要 '+choice.load+' 箱货';
    else if(variety(s)<choice.variety) reason='需要 '+choice.variety+' 种货';
    return {...choice,miles,limit,reason,choice:i};
  }
  function objective(f) {
    const {goal,limit}=f.order||{};
    if(!goal) return null;
    const value={rush:f.turn,clean:f.hits,wall:f.peak,combo:f.combo,burst:f.burst}[goal];
    const timed=goal==='rush'||goal==='clean';
    const met=timed ? value<=limit : value>=limit;
    const text={rush:limit+' 回合内抵港',clean:'不受船体伤害',wall:'护盾达到 '+limit,
      combo:'单回合出 '+limit+' 张牌',burst:'单回合出牌前进 '+limit+' 海里'}[goal];
    return {text,met,value,limit,timed};
  }
  const patterns=[
    [[3,6,2,5],[5,2,6,3],[2,4,4,6]],
    [[4,3,5,4],[3,3,6,4],[5,4,2,5]],
    [[2,5,6,3],[4,6,3,3],[3,3,4,6]]
  ];
  function attack(hazard,pattern,risk,turn) {
    return Math.max(1,patterns[hazard][pattern][(turn-1)%4]+risk-1+Math.max(0,turn-5));
  }
  function forecast(s,choice=0) {
    const r=route(s);
    const risk=r.risk+(option(s,choice)?.threat||0)+(r.hunter!=null?3:0);
    return [1,2,3,4].map(turn=>attack(r.hazard,s.routes?.[s.to]?.pattern||0,risk,turn));
  }
  function draw(s,n) {
    const f = s.fight;
    while (n-- > 0 && f.hand.length<7) {
      if (!f.draw.length) {
        if (!f.bin.length) break;
        f.draw=take(s,f.bin,f.bin.length);
        f.bin=[];
      }
      f.hand.push(f.draw.pop());
    }
  }
  function begin(s) {
    const f=s.fight;
    f.turn++;
    const first=f.turn===1;
    const fair=first&&s.season===1&&variety(s)>=3;
    f.steam=3+f.bank+(first?s.mods[2]+(f.order?.steam||0):0)+(f.turn===2&&has(s,'valve')?2:0)+Number(s.season===3);
    f.block=f.reserve+(s.ship===3 && total(s)>=4?2:0);
    if(first) f.block+=(f.order?.shield||0)+(has(s,'seal')&&total(s)>=4?4:0);
    if(fair) f.block+=3;
    f.bank=f.reserve=f.played=f.moved=0;
    if(s.v>=3) {
      f.borrowed=f.freePlays=f.link=f.costs=0;
      f.spent=f.sequence||[];
      f.sequence=[];f.passed=false;
    }
    f.ignited=f.fortified=f.rang=f.refund=f.heavy=f.armored=false;
    f.peak=Math.max(f.peak,f.block);
    draw(s,4+Number(fair)+Number(s.season===4)+(first?(f.order?.draw||0)+Number(has(s,'lens')):0));
    if(s.v>=2 && f.turn===2) {
      const rng={seed:(s.world+Math.imul(s.legs+3,3266489917)+s.to*997)>>>0};
      random(rng,100);
      const pool=Object.keys(finds).filter(id=>!s.seenFinds.includes(id));
      const find=take(rng,pool,1)[0];
      f.hand.push(find);
      s.seenFinds=[...s.seenFinds.slice(-7),find];
    }
    f.previous=0;
  }
  function danger(s,offset=0) {
    const f=s.fight;
    const target=bounty(s);
    return attack(f.hazard,f.pattern,f.risk+(target&&!target.caught?3:0),f.turn+offset);
  }
  // Preview and resolution share this calculation, including bonuses that
  // change when the previous card changes the steam, guard or combo count.
  function preview(s,id,assisted=false) {
    const f=s.fight, [,base,speed,shield]=cardData(id,s);
    const tuned=s.v>=3;
    const link=tuned?f.link:f.played;
    const discount=id==='tailwind'&&link>=3;
    const taxed=tuned&&!base&&!isFind(id)&&f.freePlays>=2;
    // In high seas, open with a different card to let last turn's machinery cool.
    const heated=!!(!f.played && offshore(s)?.overheat && f.spent.includes(id));
    const cost=(discount?0:base+Number(taxed))+Number(heated);
    const left=Math.max(0,f.steam-cost);
    let move=speed, block=shield, drawCount=0, steam=0, gold=0;
    const oil=assisted?1:id==='bunker'?-Math.min(2,9-s.fuel):['bolt','spark','eel'].includes(id)?1:0;
    const repair=id==='fix'?2:id==='forge'?3:id==='medic'?4:id==='chute'?-2:0;
    const bank=id==='coil'?2:0, reserve=id==='anchor'?2:0;
    const cargo=Math.min(4,variety(s));
    const borrowed=id==='jet'?(tuned?Math.max(0,Math.min(6,f.block)-f.borrowed):f.block):0;
    switch(id) {
      case 'stoke': steam=1; drawCount=1; break;
      case 'spark': steam=2; break;
      case 'jet': move+=borrowed;break;
      case 'wake': move+=2*link;break;
      case 'chart':drawCount=tuned?1:2;break;
      case 'slip': drawCount=2; break;
      case 'salvage': gold=5; break;
      case 'vent': move+=Math.min(4,left); break;
      case 'piston': if(left===0) block+=5;break;
      case 'boil': block+=left;break;
      case 'plow': if(f.block>=5) move+=3;break;
      case 'press': block=-Math.min(f.block,4); move-=2*block;break;
      case 'relay': drawCount=link?2:1;break;
      case 'rudder': block+=2*link;break;
      case 'manifest': move+=cargo;gold=2*cargo;break;
      case 'ballast': block+=Math.min(tuned?5:7,total(s));break;
      case 'escort': gold=-5;break;
      case 'barter':
        if(tuned) {gold=-6;drawCount=1+Number(cargo>=3);}
        else {gold=-4;drawCount=2;steam=Number(cargo>=3);}
        break;
      case 'echo':move=Math.min(8,f.previous);break;
      case 'eel':steam=1;drawCount=2;break;
      case 'crane':gold=14;break;
      case 'pod':move+=Math.min(3,cargo);break;
      case 'sailfish':block=-3;break;
      case 'jelly':drawCount=1;break;
    }
    const refund=cost===2 && has(s,'drum') && !f.refund;
    if(refund) steam++;
    const rang=!cost && has(s,'bell') && !f.rang;
    if(rang) block+=2;
    if(f.played===2 && has(s,'plume')) move+=3;
    const ignited=s.ship===0 && !f.ignited && ((!assisted&&oil>0) || steam>0 || bank>0);
    const fortified=s.ship===1 && !f.fortified && block>0;
    const chain=s.ship===2 && f.played===2 && (!tuned||new Set([...f.sequence,id]).size===3);
    if(ignited) {move+=3;if(tuned)block+=1+Number(cost>0);}
    if(fortified) block+=2;
    if(chain) {if(!tuned)block++;drawCount++;}
    if(s.season===0) move+=cost===2&&!f.heavy?4:cost===0?-1:0;
    if(s.season===2) move+=f.played<2?2:f.played>=3?-2:0;
    if(s.season===5 && !f.armored && block>0) move+=3;
    move=Math.max(0,move);
    const reason=assisted&&(!offshore(s)||!reserves(s).includes(id)||f.rescue)?'无法支援':
      cost>f.steam?'蒸汽不足':oil>s.fuel?'燃料不足':s.gold+gold<0?'金币不足':
      s.hull+repair<1?'船体不足':id==='echo'&&!f.previous?'先打推进牌':
      id==='sailfish'&&f.block<3?'护盾不足':id==='drift'&&total(s)>=capacity(s)?'货舱已满':'';
    const bonus=ignited?'点火':fortified?'铁壁':chain?'三连':'';
    drawCount=Math.min(drawCount,(assisted?7:8)-f.hand.length,f.draw.length+f.bin.length);
    const flow=current(s);
    const armored=block>0;
    const passes=!!flow&&!f.passed&&!reason&&flow.test(f,{cost,move,block,steam},id);
    // Withheld movement is released in full on meeting the signal, even
    // when a later card completes it. Passive movement is never withheld.
    let travel=move;
    if(flow&&!f.passed) {
      const sea=offshore(s);
      const before=Math.max(0,f.moved-sea.drag);
      travel=(passes?f.moved+move:Math.max(0,f.moved+move-sea.drag))-before;
      if(passes) block+=sea.cover;
    }
    return {cost,move,travel,passes,block,drawCount,steam,oil,gold,repair,bank,reserve,bonusCargo:id==='drift'?s.routes[s.to].wanted:null,
      ignited,fortified,refund,rang,armored,bonus,reason,borrowed,taxed,heated,discount};
  }
  function playable(s,id) {
    return !preview(s,id).reason;
  }
  function distance(s,id) {
    return preview(s,id).travel;
  }
  function play(s,i,assisted=false) {
    const f=s.fight, id=assisted?reserves(s)[i]:f.hand[i];
    if (!id) return false;
    const p=preview(s,id,assisted);
    if(p.reason) return false;
    if(!assisted) f.hand.splice(i,1);
    else f.rescue=id;
    f.steam+=p.steam-p.cost;
    f.left=Math.max(0,f.left-p.travel);
    f.block+=p.block;
    f.bank+=p.bank; f.reserve+=p.reserve;
    f.ignited||=p.ignited; f.fortified||=p.fortified;
    f.rang||=p.rang; f.refund||=p.refund;
    f.heavy||=p.cost===2; f.armored||=p.armored;
    f.moved+=p.move;
    f.previous=p.move;
    if(s.v>=3) {
      f.costs+=p.cost; f.sequence.push(id);
      if(p.passes) {f.passed=true;f.tides=(f.tides||0)+1;}
    }
    f.burst=Math.max(f.burst,f.moved-(f.passed?0:offshore(s)?.drag||0));
    f.peak=Math.max(f.peak,f.block);
    f.combo=Math.max(f.combo,f.played+1);
    s.hull=Math.min(maxHull(s),s.hull+p.repair);
    s.fuel-=p.oil; s.gold+=p.gold;
    if(p.repair<0) f.hits-=p.repair;
    if(p.bonusCargo!=null) s.hold[p.bonusCargo]++;
    if(id==='ink') f.risk-=2;
    if(isFind(id)) f.find=id;
    draw(s,p.drawCount);
    // Cards played this turn cannot be drawn again until the next round.
    if(!isFind(id)&&!assisted) f.used.push(id);
    if(s.v>=3) {
      f.borrowed+=p.borrowed;
      if(!isFind(id)&&!cards[id][1]) f.freePlays++;
      f.link=finisher(id)?0:Math.min(3,f.link+1);
    }
    f.played++;
    return true;
  }
  function projection(s) {
    const f=s.fight;
    const hit=f.left<=1 ? 0 : Math.max(0,danger(s)-f.block);
    const breach=hit && !has(s,'keel');
    return {damage:hit+(breach&&f.hazard===2 ? 1:0), loss:breach&&f.hazard===1 ? Math.min(6,s.gold):0,
      setback:breach&&f.hazard===0 ? Math.min(2,f.miles-f.left+1):0};
  }
  function finishStory(s) {
    const f=s.fight, order=f.order, test=objective(f);
    const prize=(!test || test.met) ? order.prize : null;
    const resolved=!!order.choice && (!test || test.met);
    const event={id:incident(s).key,choice:order.choice,resolved,test,
      peak:f.peak,combo:f.combo,burst:f.burst,hits:f.hits,prize,find:f.find};
    if(offshore(s)) {
      event.tides=f.tides||0; event.rescue=f.rescue; event.level=offshore(s).level;
    }
    if(f.find==='lifeboat') s.rep++;
    if(bounty(s)?.caught) {
      event.captured=f.hunter;
      s.gold+=24;s.rep++;
    }
    for(const key of Object.keys(s.relics)) {
      if(--s.relics[key]===0) delete s.relics[key];
    }
    if(test?.met) s.challenges=(s.challenges||0)+1;
    if(prize) {
      s.gold+=prize.gold||0; s.rep+=prize.rep||0;
      event.oil=Math.min(9-s.fuel,prize.fuel||0);
      s.fuel+=event.oil;
      if(prize.relic) s.relics[prize.relic]=3;
    }
    s.recent=[...s.recent.slice(-11),event.id];
    s.logbook=[...s.logbook.slice(-8),{...event,to:s.to}];
    return event;
  }
  function arrive(s) {
    const r=route(s), contract=insured(s);
    const sale=contract ? 2*quote(s,s.port).there : 0;
    if (contract) s.hold[s.port]-=2;
    s.gold+=sale+(contract?r.pay:0);
    s.rep+=contract?r.rep:0;
    const bonus=s.fight.detour ? detours[r.hazard] : null;
    if (bonus) {
      s.gold+=bonus.gold;
      s.rep+=bonus.rep;
      s.fuel=Math.min(9,s.fuel+bonus.fuel);
    }
    s.receipt={from:s.port, pay:contract?r.pay:0, sale, rep:contract?r.rep:0, turns:s.fight.turn, bonus};
    if(s.v>=2) s.receipt.event=finishStory(s);
    if (s.mode==='short') {
      s.receipt.extra=s.hold.reduce((sum,n,i)=>sum+n*quote(s,i).there,0);
      s.gold+=s.receipt.extra;
      s.hold.fill(0);
    }
    s.legs++;
    s.port=s.to;
    if (!s.visited.includes(s.port)) s.visited.push(s.port);
    s.to=s.visited.length===6 && s.port!==0 ? 0 : ports.findIndex((_,i)=>!s.visited.includes(i));
    if (s.to<0) s.to=(s.port+1)%6;
    s.fight=null;
    s.rerolled=false;s.made=false;
    if(s.v>=3) s.repairs=0;
    if (s.mode==='short'|| (s.port===0 && s.visited.length===6 && s.rep>=12)) {
      s.phase='won'; s.tours++;
    } else if (s.legs>=9 && s.mode==='tour') {
      s.phase='late';
    } else {
      s.phase='reward'; s.reward=draft(s);
    }
    // The arrival board must honour every price shown before departure.
    const locked=s.rates[s.port];
    market(s);
    s.rates[s.port]=locked;
    if(s.v>=2) chart(s,s.receipt.event.prize?.next);
  }
  function end(s) {
    const f=s.fight;
    if (f.left<=1) { arrive(s); return; }
    const p=projection(s);
    s.hull=Math.max(0,s.hull-p.damage);
    f.hits+=p.damage;
    s.gold-=p.loss;
    f.left+=p.setback-1;
    f.last=p;
    if (!s.hull) { s.phase='sunk'; return; }
    f.bin.push(...f.hand.filter(id=>!isFind(id)),...f.used);
    f.hand=[]; f.used=[];
    begin(s);
  }
  function dock(s,key,i) {
    const q=quote(s,i);
    switch(key) {
      case 'retune':
        if(s.v!==2) return false;
        s.v=3;s.repairs=0;
        if(s.mode==='free') {s.freeStart=s.legs;setCurrents(s);}
        break;
      case 'refit':
        if(s.v!==1||s.deck.length>22) return false;
        modernize(s,s.seed,true);break;
      case 'ship':
        if(!canRefit(s)||!ships[i]) return false;
        outfit(s,i);break;
      case 'lead':
        if(s.v<2||!s.deck[i]||s.lead===i) return false;
        s.lead=i;break;
      // A separate locker lets the captain keep alternate builds on a long
      // voyage. The lead exchange works even at either deck size limit.
      case 'stow':
        if(!offshore(s)||!s.deck[i]||s.deck.length<=6||(s.locker?.length||0)>=4) return false;
        (s.locker??=[]).push(s.deck.splice(i,1)[0]);
        if(s.lead===i) s.lead=0;
        else if(s.lead>i) s.lead--;
        break;
      case 'equip':
        if(!offshore(s)||!s.locker?.[i]||s.deck.length>=24) return false;
        s.deck.push(s.locker.splice(i,1)[0]);break;
      case 'swap':
        if(!offshore(s)||!s.locker?.[i]||s.locker[i]===signature(s)) return false;
        [s.deck[s.lead],s.locker[i]]=[s.locker[i],s.deck[s.lead]];break;
      case 'craft': {
        if(s.v<2 || !library[i]) return false;
        const item=recipe(s,library[i]);
        if(item.disabled) return false;
        s.gold-=item.price;
        s.deck.push(library[i]);
        s.crafts=(s.crafts||0)+1;
        s.made=true;
        break;
      }
      case 'select':
        if (!ports[i]||s.port===i) return false;
        s.to=i; break;
      case 'buy':
        if (!goods[i]||s.gold<q.buy||total(s)>=capacity(s)) return false;
        s.gold-=q.buy; s.hold[i]++; break;
      case 'supply': {
        const amount=2-s.hold[s.port], cost=amount*quote(s,s.port).buy;
        if(s.v<2||amount<=0||total(s)+amount>capacity(s)||s.gold<cost) return false;
        s.gold-=cost; s.hold[s.port]+=amount; break;
      }
      case 'sell':
        if (!s.hold[i]||(s.mode==='short' && i===0 && s.hold[i]<=2)) return false;
        s.hold[i]--; s.gold+=q.sell; s.traded++; break;
      case 'fuel':
        if (s.gold<5||s.fuel>=9) return false;
        s.gold-=5; s.fuel++; break;
      case 'repair': {
        const q=repairQuote(s);
        if(!q.available) return false;
        s.gold-=q.cost; s.hull=Math.min(maxHull(s),s.hull+4);
        if(offshore(s)) s.repairs=(s.repairs||0)+1;
        break;
      }
      case 'aid':
        if (s.gold>=5||s.fuel>0||total(s)>0) return false;
        s.rep=Math.max(0,s.rep-2); s.fuel=1; break;
      case 'upgrade':
        if (!upgrades[i]||s.mods[i]>=2||s.gold<upgradeCost(s,i)) return false;
        s.gold-=upgradeCost(s,i); s.mods[i]++;
        if (i===1) s.hull+=5;
        break;
      case 'recruit':
        if (s.gold<20||!s.offer[i]||s.deck.length>=24) return false;
        s.gold-=20; s.deck.push(s.offer.splice(i,1)[0]); break;
      case 'remove':
        if (s.gold<10||s.deck.length<=6||!s.deck[i]||lockedCard(s,i)) return false;
        if(s.lead===i) s.lead=0;
        else if(s.lead>i) s.lead--;
        s.gold-=10; s.deck.splice(i,1); break;
      case 'depart':
        if (obstacle(s)) return false;
        s.fuel-=route(s).fuel;
        s.phase='event'; break;
      default:return false;
    }
    return true;
  }
  function act(s,key,i=0) {
    if (!Number.isInteger(i)||i<0) return false;
    if (s.phase==='dock') return dock(s,key,i);
    if (s.phase==='event' && key==='choose' && i<=2) {
      const order=option(s,i);
      if(order) {
        if(order.reason) return false;
        s.gold-=order.cost||0; s.fuel-=order.oil||0;
        s.hull=Math.min(maxHull(s),s.hull+(order.repair||0));
      } else if(i===2) {
        if(s.fuel<1) return false;
        s.fuel--;
      }
      const {miles,hazard,risk,hunter}=route(s);
      const length=order?.miles??(miles+[0,detours[hazard].extra,-4][i]);
      const pile=take(s,s.deck,s.deck.length);
      const slot=pile.indexOf(signature(s));
      if(slot!==-1) pile.push(pile.splice(slot,1)[0]);
      s.fight={miles:length,left:length,turn:0,hazard,hunter,risk:risk+(order?.threat||0),
        pattern:s.routes?.[s.to]?.pattern||0,bank:0,reserve:0,hand:[],used:[],bin:[],
        draw:pile,last:null,detour:!order&&i===1,redrawn:false,order,peak:0,hits:0,combo:0,burst:0};
      s.phase='battle'; begin(s); return true;
    }
    if (s.phase==='battle') {
      if(key==='assist' && offshore(s) && !s.fight.rescue) return play(s,i,true);
      if (key==='redraw' && !s.fight.redrawn && s.fuel>=redrawCost(s) && inHand(s.fight) &&
          s.fight.draw.length+s.fight.bin.length) {
        const f=s.fight;
        s.fuel-=redrawCost(s); f.redrawn=true;
        const n=inHand(f);
        f.used.push(...f.hand.filter(id=>!isFind(id)));
        f.hand=f.hand.filter(isFind);
        draw(s,n);
        return true;
      }
      if (key==='play') return play(s,i);
      if (key==='end') { end(s); return true; }
    }
    if (s.phase==='reward' && s.v>=2 && key==='reroll' && !s.rerolled && s.gold>=6 && s.deck.length<24) {
      s.reward=draft(s,s.reward);
      s.gold-=6;s.rerolled=true;return true;
    }
    if (s.phase==='reward' && key==='reward' && i<=5) {
      if (i<3) {
        if (s.deck.length>=24) return false;
        s.deck.push(s.reward[i]);
      }
      if (i===3) s.hull=Math.min(maxHull(s),s.hull+5);
      if (i===4) s.fuel=Math.min(9,s.fuel+3);
      s.phase='dock'; s.reward=[]; return true;
    }
    if (s.phase==='won' && key==='continue') {
      if(s.v>=3) s.freeStart??=s.legs;
      s.mode='free'; s.visited=[s.port]; s.rep=0; s.to=(s.port+1)%6;
      s.phase='reward'; s.reward=draft(s);
      if(s.v>=2) {
        s.season=nextSeason(s);
        chart(s,s.receipt.event?.prize?.next);
      }
      return true;
    }
    return false;
  }
  function restore(save) {
    if (![1,2,3].includes(save?.v) || !['short','tour'].includes(save.mode) ||
        !Number.isSafeInteger(save.seed) || !Array.isArray(save.moves)) return null;
    const s=create(save.mode,save.seed,save.v);
    for (const move of save.moves) {
      if (!Array.isArray(move) || move.length!==2 || typeof move[0]!=='string' ||
          !act(s,move[0],move[1])) return null;
    }
    return s;
  }
  const api={goods,ports,hazards,detours,cards,upgrades,create,act,restore,total,capacity,maxHull,upgradeCost,
    preview,stories,relics,ships,captains,bounty,incident,option,objective,forecast,variety,redrawCost,canRefit,lockedCard,signature,school,
    finds,cardData,isFind,inHand,seasons,nextSeason,recipe,
    vessel,finisher,currents,offshore,current,tideMissed,teams,reserves,repairQuote,
    route,quote,insured,obstacle,target,score,danger,playable,distance,projection};
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.Convoy=api;
})(globalThis);
