'use strict';
const Beacon = (() => {
  const maps = [
    {
      name:'双月湾', level:'初航', hint:'双流汇于西礁，共守中段长弯。',
      sea:['#20546a','#123955','#09223e'], rock:'#357974',
      routes:[
        [[-20,110],[210,110],[340,320],[585,320],[585,115],[806,115],[806,500],[970,500]],
        [[-20,550],[210,550],[340,320],[585,320],[585,115],[806,115],[806,500],[970,500]]
      ],
      pads:[[145,211],[150,452],[340,185],[350,451],[484,232],[493,418],[695,213],[702,405],[906,250],[868,590],[694,558],[234,330]]
    },
    {
      name:'鲸骨峡', level:'险滩', hint:'北路绕远，留心南岸急流。',
      sea:['#1d5862','#0e4148','#0a2639'],rock:'#689063',
      routes:[
        [[-20,128],[277,128],[277,403],[491,403],[491,105],[787,105],[787,334],[972,334]],
        [[-20,544],[130,544],[130,265],[390,265],[390,544],[787,544],[787,334],[972,334]]
      ],
      pads:[[89,196],[203,355],[231,510],[383,158],[466,477],[597,215],[687,440],[879,163],[879,493],[670,309],[555,322],[684,603]]
    },
    {
      name:'风暴角', level:'孤城', hint:'三路夹击，优先覆盖交叉水域。',
      sea:['#464679','#25375f','#171f40'],rock:'#646896',
      routes:[
        [[-20,92],[400,92],[655,547],[845,547],[845,326],[974,326]],
        [[-20,328],[270,328],[270,555],[510,555],[735,107],[845,107],[845,326],[974,326]],
        [[-20,569],[130,569],[130,202],[338,202],[455,326],[974,326]]
      ],
      pads:[[60,440],[195,426],[315,266],[375,453],[523,178],[480,414],[606,163],[669,424],[770,208],[754,465],[943,121],[942,556]]
    }
  ];
  const towers = [
    {name:'鱼叉台',color:'#ffcb76',cost:60,damage:19,delay:.54,range:200,desc:'快速点射，擅长单体输出',
      paths:[['贯甲','无视护甲，对精英双倍伤害'],['双弦','同时射击两个目标']]},
    {name:'霜晶塔',color:'#6aeeff',cost:70,damage:10,delay:.9,range:173,desc:'寒雾群伤，减速 40%',
      paths:[['极寒','减速至 65%，持续 3 秒'],['碎冰','寒雾中的敌人多受 40% 伤害']]},
    {name:'熔火炮',color:'#ff8968',cost:95,damage:46,delay:1.76,range:219,desc:'范围爆破，擅长清理密集敌群',
      paths:[['烈焰','爆炸半径扩大，伤害再增 25%'],['震荡','范围眩晕 0.8 秒']]},
    {name:'引雷针',color:'#c6acff',cost:110,damage:27,delay:1.13,range:169,desc:'电弧弹跳，穿甲命中 3 个目标',
      paths:[['连锁','最多命中 6 个目标，跳跃距离增加'],['聚能','电弧集中，单体三倍伤害']]}
  ];
  const forging = [
    '每 3 发鱼叉追加一次半伤射击',
    '寒雾范围扩大，敌人额外受伤 15%',
    '爆炸后 0.55 秒追加半伤余震',
    '雷击额外跳跃 2 次'
  ];
  const foes = {
    wisp:{name:'幽灵鳐',hp:58,speed:64,coin:4,loss:1,color:'#76f5cd',desc:'随潮成群，适合用范围伤害清除'},
    dart:{name:'飞梭鱼',hp:43,speed:108,coin:4,loss:1,color:'#ffc36a',desc:'高速突进，留意短航路'},
    crab:{name:'铁甲蟹',hp:134,speed:50,coin:8,loss:2,color:'#ff8c82',armor:.38,desc:'抵消 38% 普通伤害，惧怕穿甲'},
    king:{name:'潮汐领主',hp:455,speed:48,coin:22,loss:4,color:'#ec98ff',elite:true,armor:.2,desc:'抗控，贯甲鱼叉可造成双倍伤害'},
    bell:{name:'星灯水母',hp:105,speed:57,coin:9,loss:2,color:'#74f4a5',desc:'每 4 秒治疗附近同伴，建议优先集火'},
    shell:{name:'孵潮螺',hp:155,speed:52,coin:10,loss:3,color:'#ffac91',armor:.16,desc:'击退后孵出两尾幼鱼，灯镜照射可阻止孵化'},
    fry:{name:'幼鱼',hp:27,speed:104,coin:1,loss:1,color:'#ffd994',desc:'孵潮螺释放的小鱼，奔向出口'},
    eel:{name:'闪电鳗',hp:79,speed:84,coin:6,loss:2,color:'#a7caff',desc:'游过航程三分之一时加速，冰霜或眩晕可打断'},
    abyss:{name:'深渊巨鲸',hp:1090,speed:43,coin:55,loss:10,color:'#ff769e',elite:true,boss:true,armor:.22,
      skill:'冲潮',desc:'蓄力后冲刺 4 秒，命中灯镜可打断'},
    kraken:{name:'墨渊章鱼',hp:970,speed:46,coin:66,loss:10,color:'#dc95ff',elite:true,boss:true,armor:.16,
      skill:'唤鳗',desc:'两次蓄力召唤闪电鳗，命中灯镜可打断'},
    wyrm:{name:'镜海龙',hp:1050,speed:52,coin:66,loss:10,color:'#75efff',elite:true,boss:true,armor:.2,
      skill:'蜕鳞',desc:'两次蓄力恢复 15% 生命，命中灯镜可打断'}
  };
  const perks = [
    ['顺风','所有塔攻速 +20%'],['望远镜','所有塔射程 +14%'],['鲸油','灯镜伤害 +60%，自然充能 +30%'],
    ['火药','所有塔伤害 +20%'],['打捞','获得随潮次增长的金币'],['补给','灯火上限与当前值 +5，每潮修复 1 点'],
    ['联防旗','附近 210 距离内有异种塔时，伤害 +22%'],
    ['冰导线','引雷针对减速目标额外造成 75% 伤害'],
    ['余烬','熔火炮附加 3 秒灼烧，总计 65% 伤害'],
    ['三连发','鱼叉台每第 3 轮射击伤害 +100%'],
    ['回光','灯镜每命中一个目标返还 6 点能量，最多 36 点'],
    ['捕鲸索','所有塔对精英和首领的伤害 +32%']
  ];
  const lenses = [
    {name:'灯塔聚光',short:'聚光',color:'#ffe397',radius:145,factor:1,stun:2,desc:'圆形穿甲爆发，眩晕 2 秒。适合紧急拦截。'},
    {name:'贯日长光',short:'贯日',color:'#ff9975',radius:45,factor:1.38,stun:.45,desc:'从灯塔贯穿整条直线，对精英额外削去 7% 生命上限。'},
    {name:'月影漩涡',short:'月影',color:'#83e8ff',radius:178,factor:.52,stun:.65,desc:'留下 6 秒漩涡，减速 60%，圈内目标受到的伤害增加 35%。'}
  ];
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
  // Smooth the turns once. Units and route art share the same arc length coordinates.
  function route(points) {
    const list = [];
    function add([x,y]) {
      const last=list.at(-1);
      list.push({x,y,d:last ? last.d+distance(last,{x,y}):0});
    }
    add(points[0]);
    for(let i=1;i<points.length-1;i++) {
      const p=points[i], edge=q=>mix(p,q,Math.min(.42,64/Math.hypot(q[0]-p[0],q[1]-p[1])));
      const a=edge(points[i-1]), b=edge(points[i+1]);
      for(let j=0;j<=10;j++){
        const t=j/10;
        add(mix(mix(a,p,t),mix(p,b,t),t));
      }
    }
    add(points.at(-1));
    return {list,length:list.at(-1).d};
  }
  for(const map of maps) map.lines=map.routes.map(route);
  function point(line,d) {
    const pts=line.list;
    let lo=0, hi=pts.length-1;
    while(hi-lo>1) {
      const mid=(hi+lo)>>1;
      if(pts[mid].d<d) lo=mid;
      else hi=mid;
    }
    const a=pts[lo], b=pts[hi],t=Math.min(1,Math.max(0,(d-a.d)/(b.d-a.d)));
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,angle:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  function create(map=0,mode='short',{seed=1,day=0,lens=0}={}) {
    return {version:2,map,mode,seed,day,lens,phase:'ready',wave:1,hp:10,max:10,gold:230,light:100,
      time:0,elapsed:0,sent:0,kills:0,leaks:0,flashes:0,effects:[],units:[],zones:[],
      serial:0,focus:0,rerolled:false,bounty:false,leaksBefore:0,bounties:0,interrupts:0,repairs:0,
      payout:0,bonus:0,riftClosed:false,seals:0,perks:perks.map(()=>0),towers:maps[map].pads.map(()=>null)};
  }

  // Each forecast is reproducible. Looking at the chart or saving never advances a random stream.
  function dice(s,channel,wave=s.wave) {
    let x=(s.seed+Math.imul(wave+11,0x45d9f3b)+Math.imul(channel+7,0x9e3779b1)+s.map*1009)>>>0;
    return n=>{
      x=(x+0x6D2B79F5)>>>0;
      let t=Math.imul(x^(x>>>15),1|x);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return Math.floor(((t^(t>>>14))>>>0)/4294967296*n);
    };
  }
  const formations=[
    {name:'疾风鱼群',mix:['dart','wisp','dart','eel','crab','dart','eel','wisp'],style:'rush'},
    {name:'铁甲纵队',mix:['crab','wisp','crab','dart','crab','bell','wisp','dart'],style:'line'},
    {name:'星灯巡游',mix:['wisp','bell','crab','wisp','eel','dart','bell','crab'],style:'pairs'},
    {name:'螺湾暗涌',mix:['shell','wisp','dart','crab','shell','wisp','dart','shell'],style:'line'},
    {name:'双翼夹击',mix:['dart','wisp','crab','bell','eel','wisp','shell','eel'],style:'pairs'},
    {name:'雷暴突袭',mix:['eel','crab','eel','dart','shell','wisp','eel','dart'],style:'rush'}
  ];
  const conditions=[
    {id:'current',text:'急流 · 海怪移速 +15%',speed:1.15},
    {id:'fog',text:'浓雾 · 射程 −12%',range:.88},
    {id:'aurora',text:'极光 · 充能翻倍',charge:2},
    {id:'red',text:'赤潮 · 海怪生命 +18%',health:1.18},
    {id:'rain',text:'雷雨 · 雷击伤害 +35%',thunder:1.35},
    {id:'moon',text:'满月 · 灯镜伤害 +40%',beam:1.4}
  ];
  function weather(s) {
    if(s.wave<7)return null;
    // The first four tides introduce the basic conditions. Later nights mix all six.
    if(s.wave<=10)return conditions[(s.wave-7+s.map)%4];
    const start=Math.floor((s.wave-11)/6);
    return conditions[(s.wave-11+s.map+dice(s,6,start)(6))%6];
  }
  function boss(s) {
    return s.wave%6===0?['abyss','kraken','wyrm'][(s.wave/6-1)%3]:null;
  }
  function formation(s) {
    if(s.wave<=6)return null;
    const offset=dice(s,7,Math.floor((s.wave-7)/6))(6);
    return formations[(s.wave-7+offset)%6];
  }
  function tideName(s) {
    return foes[boss(s)]?.name||formation(s)?.name||['','试探','飞梭潮','领主潮','急袭','铁甲潮'][s.wave];
  }
  // A side entrance opens in the middle of the shipping lane. It can be sealed with any lens.
  function rift(s) {
    if(s.mode!=='endless'||s.wave<13||(s.wave%3!==1&&!(s.wave>=24&&s.wave%6===0)))return null;
    const lanes=maps[s.map].lines,roll=dice(s,32);
    const lane=roll(lanes.length),line=lanes[lane];
    const portion=Math.min(.65,.34+roll(11)/100+Math.floor((s.wave-13)/6)*.07);
    const d=line.length*portion;
    return {lane,d,...point(line,d)};
  }
  function contract(s) {
    if(s.mode!=='endless'||s.wave<2)return null;
    const roll=dice(s,12),lane=roll(maps[s.map].lines.length);
    const choices=[['dart',5],['crab',2],['king',1],['eel',4],['shell',3]];
    const [type,number]=choices[roll(s.wave<4?2:s.wave<7?3:5)];
    return {lane,type,number,prize:48+Math.min(150,7*s.wave)};
  }
  function toggleBounty(s) {
    if(s.phase!=='ready'||!contract(s))return false;
    s.bounty=!s.bounty;
    return true;
  }
  function plan(s) {
    const w=s.wave,lanes=maps[s.map].lines.length;
    const count=8+Math.min(w*3,40),list=[],roll=dice(s,1);
    const gap=Math.max(.40,1.02-w*.055);
    const group=formation(s),lead=roll(lanes),shift=roll(8);
    const reverse=s.mode==='endless'&&s.wave>1&&roll(2);
    let at=0;
    for(let i=0;i<count;i++){
      let type='wisp',lane=(i+w-1+(reverse?1:0))%lanes;
      if(!group){
        if(w>=2&&(i%5<2||(w===4&&i%3)))type='dart';
        if(w>=3&&(i%6===3||(w===5&&i%4===2)))type='crab';
      } else {
        type=group.mix[(i+shift)%group.mix.length];
        if(group.style==='line')lane=(lead+Math.floor(i/5))%lanes;
        if(group.style==='rush')lane=i%4===0?(lead+1+roll(lanes-1))%lanes:lead;
        if(group.style==='pairs')lane=(lead+i+Math.floor(i/lanes))%lanes;
        if(i%14===2)type='king';
      }
      if(w%3===0&&i===Math.floor(count*.55))type=boss(s)||'king';
      list.push({type,lane,at});
      if(group?.style==='rush')at+=gap*(i%5===4?2.4:.65);
      else if(group?.style==='pairs')at+=gap*(i%2?1.76:.24);
      else at+=gap;
    }
    const gate=rift(s);
    if(gate){
      for(let i=Math.floor(count*.28);i<count;i+=4){
        if(!foes[list[i].type].elite)Object.assign(list[i],{rift:true,lane:gate.lane});
      }
    }
    const job=s.bounty&&contract(s);
    if(job){
      for(let i=0;i<job.number;i++){
        list.push({type:job.type,lane:job.lane,at:at*.26+i*.47,bounty:true});
      }
      list.sort((a,b)=>a.at-b.at);
    }
    return list;
  }
  function strength(s) {
    const w=s.wave;
    return Math.pow(1.22,Math.min(w-1,5))*Math.pow(1.156,Math.min(6,Math.max(0,w-6)))*
      Math.pow(1.14,Math.max(0,w-12))*Math.pow(1.03,Math.max(0,w-30));
  }
  function health(s,type) {
    return Math.round(foes[type].hp*strength(s)*(weather(s)?.health||1));
  }
  function forecast(s) {
    const units=s.phase==='running'?s.queue:plan(s);
    const lanes=maps[s.map].lines.map(()=>({count:0,boss:false,bounty:false}));
    const counts={},gate=rift(s);
    let shortcuts=0;
    for(const u of units){
      counts[u.type]=(counts[u.type]||0)+1;
      lanes[u.lane].count++;
      if(foes[u.type].boss)lanes[u.lane].boss=true;
      if(u.bounty)lanes[u.lane].bounty=true;
      if(u.rift&&!s.riftClosed)shortcuts++;
    }
    return {counts,lanes,total:units.length,name:tideName(s),gate:shortcuts?gate:null,shortcuts};
  }

  function linked(s,t) {
    if(!s.perks[6])return false;
    const pads=maps[s.map].pads,pos=pads[s.towers.indexOf(t)];
    return !!pos&&s.towers.some((other,i)=>other&&other.kind!==t.kind&&
      Math.hypot(pads[i][0]-pos[0],pads[i][1]-pos[1])<=210);
  }
  function stats(s,t) {
    const base=towers[t.kind],p=t.path,star=t.star||0;
    const scale=[0,1,1.65,2.55][t.level]*(1+star*.38);
    const flag=linked(s,t),sea=weather(s);
    const factor=(1+s.perks[3]*.2)*(flag?1+s.perks[6]*.22:1)*(t.kind===3?(sea?.thunder||1):1);
    return {
      damage:Math.round(base.damage*scale*factor*(t.kind===2&&p===1?1.25:t.kind===3&&p===2?3:1)),
      range:Math.round((base.range+12*(t.level-1)+Math.min(star,4)*5)*(1+s.perks[1]*.14)*(sea?.range||1)),
      delay:base.delay/(1+s.perks[0]*.2),cost:Math.round(base.cost*(t.level===1?1:1.6)),flag
    };
  }
  function open(s){return s.phase==='ready'||s.phase==='running'}
  function build(s,i,kind) {
    const b=towers[kind];
    if(!open(s)||!Number.isInteger(i)||s.towers[i]!==null||!Number.isInteger(kind)||!b||s.gold<b.cost)return false;
    s.towers[i]={kind,level:1,path:0,priority:0,spent:b.cost,cool:0,angle:-Math.PI/2,star:0,shots:0,kills:0};
    s.gold-=b.cost;
    return true;
  }
  function upgrade(s,i,path=0) {
    const t=s.towers[i];
    if(!open(s)||!t||t.level===3||(t.level===1?![1,2].includes(path):path!==0))return false;
    const {cost}=stats(s,t);
    if(s.gold<cost)return false;
    t.spent+=cost;s.gold-=cost;t.level++;
    if(path)t.path=path;
    return true;
  }
  function forgeCost(t) {return Math.round(towers[t.kind].cost*(2.2+t.star*1.15))}
  function forge(s,i) {
    const t=s.towers[i];
    if(!open(s)||s.mode!=='endless'||s.wave<7||t?.level!==3)return false;
    const cost=forgeCost(t);
    if(s.gold<cost)return false;
    t.spent+=cost;s.gold-=cost;t.star++;
    effect(s,'forge',...maps[s.map].pads[i],towers[t.kind].color,.63,{r:74});
    return true;
  }
  function move(s,i,j) {
    if(s.phase!=='ready'||!Number.isInteger(i)||!Number.isInteger(j)||!s.towers[i]||
        s.towers[j]===undefined||i===j)return false;
    [s.towers[i],s.towers[j]]=[s.towers[j],s.towers[i]];
    return true;
  }
  function repairCost(s){return 55+s.repairs*18}
  function repair(s){
    const cost=repairCost(s);
    if(s.phase!=='ready'||s.hp>=s.max||s.gold<cost)return false;
    s.gold-=cost;s.hp=Math.min(s.max,s.hp+3);s.repairs++;
    return true;
  }
  const refund=t=>Math.floor(.8*t.spent);
  function sell(s,i) {
    const t=s.towers[i];
    if(!open(s)||!t)return false;
    s.gold+=refund(t);
    s.towers[i]=null;
    for(const z of s.zones)if(z.source===i)z.source=-1;
    return true;
  }
  const priorities=['临近出口','生命上限最高','基础移速最快'];
  function retarget(s,i) {
    const t=s.towers[i];
    if(!open(s)||!t)return false;
    t.priority=(t.priority+1)%priorities.length;
    return true;
  }
  function focus(s,id) {
    if(s.phase!=='running'||(id&&!s.units.some(u=>u.id===id&&u.hp>0)))return false;
    s.focus=s.focus===id?0:id;
    return true;
  }
  function setLens(s,id) {
    if(s.phase!=='ready'||!Number.isInteger(id)||!lenses[id])return false;
    s.lens=id;
    return true;
  }
  function launch(s) {
    if(s.phase!=='ready')return false;
    s.phase='running';s.queue=plan(s);s.elapsed=s.sent=0;
    s.leaksBefore=s.leaks;s.payout=s.bonus=0;s.focus=0;s.zones=[];
    for(const t of s.towers)if(t)t.cool=0;
    return true;
  }
  function supplies(s) {return 150+s.wave*12}
  function offers(s) {
    if(s.mode==='short'){
      const n=s.map;
      return [n,n+2,(n+5)%6];
    }
    const roll=dice(s,19);
    const pools=[[0,1,3,11],[6,7,8,9],[2,4,5,10]];
    // Include a general buff, a build-specific perk and a utility pick in every hand.
    return pools.map(values=>{
      const a=roll(values.length),b=(a+1+roll(values.length-1))%values.length;
      return values[s.rerolled?b:a];
    });
  }
  const redrawCost=60;
  function redraw(s) {
    if(s.phase!=='reward'||s.mode!=='endless'||s.rerolled||s.gold<redrawCost)return false;
    s.gold-=redrawCost;s.rerolled=true;return true;
  }
  function choose(s,id) {
    if(s.phase!=='reward'||!offers(s).includes(id))return false;
    s.perks[id]++;
    if(id===4)s.gold+=supplies(s);
    if(id===5){s.max+=5;s.hp+=5}
    s.wave++;s.phase='ready';s.rerolled=false;
    return true;
  }
  function continueEndless(s) {
    if(s.mode!=='short'||s.wave!==6||s.phase!=='won')return false;
    // A cleared short run earned the same wave-six payout. Only open the supply draft.
    s.mode='endless';s.phase='reward';s.day=0;
    return true;
  }

  function effect(s,kind,x,y,color,life,extra={}) {
    s.effects.push({kind,x,y,color,ttl:life,life,...extra});
  }
  function recharge(s,amount) {
    s.light=Math.min(100,s.light+amount);
  }
  function spawn(s,type,lane,d=0,bounty=false) {
    const line=maps[s.map].lines[lane],max=health(s,type);
    return {type,lane,id:++s.serial,d,hp:max,max,bounty,blink:0,stun:0,slow:0,chill:0,brittle:0,
      burn:0,ember:0,flame:0,scald:0,charge:0,casts:0,haste:0,heal:0,resolve:0,sealed:false,wet:false,
      left:line.length-d,...point(line,d)};
  }
  function hit(s,u,dmg,pierce=false,t=null) {
    if(u.hp<=0)return;
    const base=foes[u.type];
    const factor=(u.brittle>0?1.4:1)*(u.wet?1.35:1)*(u.scald>0?1.15:1);
    const elite=t&&base.elite?1+s.perks[11]*.32:1;
    u.hp-=dmg*(pierce?1:1-(base.armor||0))*factor*elite;
    u.blink=.09;
    if(u.hp<=0){
      if(t)t.kills++;
      s.gold+=base.coin;s.kills++;recharge(s,1.75*(weather(s)?.charge||1));
      if(s.focus===u.id)s.focus=0;
      effect(s,'kill',u.x,u.y,base.color,.54,{coin:base.coin,large:!!base.elite});
    }
  }
  function settle(s) {
    // Resolve death spawns after an attack, never mutate a collection that an area hit is iterating.
    const living=[];
    for(const u of s.units){
      if(u.hp>0)living.push(u);
      else if(u.type==='shell'&&!u.sealed&&u.left>0){
        for(const back of [0,32])living.push(spawn(s,'fry',u.lane,Math.max(0,u.d-back)));
        effect(s,'hatch',u.x,u.y,'#ffd994',.45,{r:42});
      }
    }
    s.units=living.sort((a,b)=>a.left-b.left);
  }

  const radius=lenses[0].radius;
  function flashDamage(s) {
    const scale=Math.pow(1.11,Math.min(5,s.wave-1))*Math.pow(strength(s)/Math.pow(1.22,Math.min(5,s.wave-1)),.86);
    return Math.round(170*(1+s.perks[2]*.6)*scale*lenses[s.lens].factor*(weather(s)?.beam||1));
  }
  function beam(s,x,y) {
    const end=maps[s.map].lines[0].list.at(-1);
    const ox=end.x+25,oy=end.y-78;
    const angle=Math.atan2(y-oy,x-ox);
    return {ox,oy,dx:Math.cos(angle),dy:Math.sin(angle)};
  }
  function lit(s,u,p,line) {
    const size=lenses[s.lens].radius;
    if(s.lens!==1)return distance(u,p)<=size;
    const {ox,oy,dx,dy}=line||beam(s,p.x,p.y);
    return (u.x-ox)*dx+(u.y-oy)*dy>=0&&Math.abs((u.x-ox)*dy-(u.y-oy)*dx)<=size;
  }
  function flash(s,x,y) {
    if(s.phase!=='running'||s.light<100||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1080||y<0||y>660)return false;
    const lens=lenses[s.lens],line=beam(s,x,y),damage=flashDamage(s);
    const targets=s.units.filter(u=>u.hp>0&&lit(s,u,{x,y},line));
    const gate=rift(s);
    const seal=gate&&!s.riftClosed&&s.queue.some((u,i)=>i>=s.sent&&u.rift)&&lit(s,gate,{x,y},line);
    if(!targets.length&&s.lens!==2&&!seal)return false;
    s.light=0;s.flashes++;
    if(seal){
      s.riftClosed=true;s.seals++;
      effect(s,'break',gate.x,gate.y,'#a5fbe9',1.1,{r:80});
    }
    effect(s,'light',x,y,lens.color,.7,{r:lens.radius,lens:s.lens,...line});
    if(s.lens===2)s.zones.push({kind:'moon',x,y,r:lens.radius,ttl:6});
    let broken=false;
    for(const u of targets) {
      const elite=foes[u.type].elite;
      u.stun=Math.max(u.stun,lens.stun*(elite ? .5 : 1));
      u.sealed=true;u.haste=0;
      const disrupt=u.charge>0;
      if(disrupt){
        u.charge=0;u.stun=Math.max(2,u.stun);
        s.interrupts++;broken=true;
        effect(s,'break',u.x,u.y,'#fff5ae',.95,{r:94});
      }
      hit(s,u,damage+(s.lens===1&&elite ? .07*u.max : 0)+(disrupt ? .12*u.max : 0),true);
    }
    if(broken)recharge(s,25);
    recharge(s,Math.min(36,targets.length*6)*s.perks[10]);
    settle(s);
    return true;
  }

  function fire(s,t,from,index) {
    const {damage,delay,range}=stats(s,t),base=towers[t.kind],p=t.path;
    const targets=s.units.filter(u=>u.hp>0&&distance(from,u)<=range);
    if(!targets.length)return;
    if(t.priority===1)targets.sort((a,b)=>b.max-a.max);
    if(t.priority===2)targets.sort((a,b)=>foes[b.type].speed-foes[a.type].speed);
    const focusIndex=s.focus?targets.findIndex(u=>u.id===s.focus):-1;
    if(focusIndex>0)targets.unshift(targets.splice(focusIndex,1)[0]);
    const first=targets[0],star=t.star>0;
    t.angle=Math.atan2(first.y-from.y,first.x-from.x);t.cool=delay;t.shots++;
    function bolt(a,b,heavy=false) {
      effect(s,t.kind===3?'arc':'ray',a.x,a.y,base.color,.17,{tx:b.x,ty:b.y,heavy});
    }
    if(t.kind===0){
      const third=t.shots%3===0;
      for(const u of targets.slice(0,p===2?2:1)){
        const force=damage*(p===1&&foes[u.type].elite?2:1)*(third?1+s.perks[9]:1);
        bolt(from,u,third&&(star||s.perks[9]>0));
        hit(s,u,force,p===1,t);
        if(star&&third)hit(s,u,force*.5,p===1,t);
      }
    } else if(t.kind===3){
      const chain=[];
      let a=from,b=first;
      while(b&&chain.length<[3,6,1][p]+(star?2:0)){
        chain.push(b);bolt(a,b);
        hit(s,b,damage*(b.chill||b.wet?1+s.perks[7]*.75:1),true,t);
        a=b;
        b=s.units.find(u=>u.hp>0&&!chain.includes(u)&&distance(a,u)<(p===1?157:113));
      }
    } else {
      bolt(from,first);
      const ice=t.kind===1,r=ice?(star?114:82):(p===1?121:88);
      effect(s,'splash',first.x,first.y,base.color,.37,{r,ice});
      if(!ice&&star)s.zones.push({kind:'echo',x:first.x,y:first.y,r,ttl:.55,damage:damage*.5,source:index});
      for(const u of s.units){
        if(u.hp<=0||distance(first,u)>r)continue;
        const elite=foes[u.type].elite;
        if(ice){
          u.slow=Math.max(u.slow,p===1?3:1.7);
          u.chill=Math.max(u.chill,(p===1 ? .65 : .4)*(elite ? .5 : 1));
          if(p===2)u.brittle=1.7;
          if(star)u.scald=2;
        } else {
          // Multiple mortars cannot hold an enemy forever. An aimed lens always works.
          if(p===2&&!u.stun&&!u.resolve){
            u.stun=elite ? .24 : .8;
            u.resolve=u.stun+(elite?1.25:.85);
          }
          if(s.perks[8]){
            if(!u.burn)u.flame=.5;
            u.burn=3;
            u.ember=Math.max(u.ember,damage*.65*s.perks[8]/6);
          }
        }
        hit(s,u,damage,false,t);
      }
    }
  }
  function areas(s,dt) {
    for(const u of s.units)u.wet=false;
    for(const z of s.zones){
      z.ttl-=dt;
      if(z.kind==='moon'){
        for(const u of s.units)if(distance(z,u)<=z.r)u.wet=true;
      } else if(z.ttl<=0){
        effect(s,'splash',z.x,z.y,'#ffcc66',.4,{r:z.r});
        for(const u of s.units)if(distance(z,u)<=z.r)hit(s,u,z.damage,false,s.towers[z.source]);
      }
    }
    s.zones=s.zones.filter(z=>z.ttl>0);
  }

  const warningTime=3;
  function advance(s,u,line,dt,extra,sea) {
    const b=foes[u.type];
    const ratio=u.d/line.length;
    for(const key of ['slow','stun','blink','brittle','scald','haste','heal','resolve'])u[key]=Math.max(0,u[key]-dt);
    if(!u.slow)u.chill=0;
    if(u.burn>0){
      u.burn-=dt;u.flame-=dt;
      if(u.flame<1e-8){
        u.flame+=.5;
        hit(s,u,u.ember,true);
        if(u.hp<=0)return;
      }
      if(u.burn<1e-8)u.burn=u.ember=0;
    }
    if(u.type==='bell'&&!u.stun){
      if(u.casts===0){u.heal=4;u.casts++}
      if(!u.heal){
        u.heal=4;
        effect(s,'heal',u.x,u.y,b.color,.65,{r:128});
        for(const a of s.units){
          if(a===u||a.hp<=0||a.hp===a.max||distance(a,u)>128)continue;
          a.hp=Math.min(a.max,a.hp+a.max*(foes[a.type].elite ? .035 : .13));
        }
      }
    }
    if(u.type==='eel'){
      if(!u.casts&&ratio>=.33){u.casts++;u.haste=2.7}
      if(u.stun||u.chill||u.wet)u.haste=0;
    }
    if(b.boss){
      const at=u.type==='abyss'?[.48]:[.31,.64];
      if(u.charge>0){
        u.charge=Math.max(0,u.charge-dt);
        if(!u.charge){
          if(u.type==='abyss')u.haste=4;
          if(u.type==='wyrm')u.hp=Math.min(u.max,u.hp+.15*u.max);
          if(u.type==='kraken'){
            for(const d of [0,34,68])extra.push(spawn(s,'eel',u.lane,u.d-d));
          }
          effect(s,'skill',u.x,u.y,b.color,.63,{r:110});
        }
      } else if(!u.stun&&ratio>=at[u.casts]){
        u.charge=warningTime;u.casts++;
        effect(s,'warning',u.x,u.y,b.color,.7,{r:100});
      }
    }
    const slow=Math.max(u.chill,u.wet?(b.elite ? .3 : .6):0);
    const boost=u.haste?(b.boss?1.8:1.7):1;
    if(!u.stun)u.d+=dt*b.speed*(1-slow)*boost*(u.charge ? .35 : 1)*
      (1+Math.min(.42,(s.wave-1)*.025))*(sea?.speed||1);
    u.left=line.length-u.d;
    Object.assign(u,point(line,u.d));
    if(u.left<=0) {
      s.hp=Math.max(0,s.hp-b.loss);s.leaks++;u.hp=0;
      if(s.focus===u.id)s.focus=0;
      effect(s,'leak',u.x,u.y,'#ff6f68',.55,{loss:b.loss});
      if(!s.hp)s.phase='lost';
    }
  }
  function complete(s) {
    s.bonus=s.bounty&&s.leaksBefore===s.leaks?contract(s).prize:0;
    if(s.bonus)s.bounties++;
    s.payout=38+s.wave*4+s.bonus;
    s.gold+=s.payout;
    s.hp=Math.min(s.max,s.hp+s.perks[5]);
    s.zones=[];s.focus=0;s.bounty=false;s.riftClosed=false;
    if(s.mode==='short'&&s.wave===6)s.phase='won';
    else if(s.wave%3===0)s.phase='reward';
    else {s.wave++;s.phase='ready'}
    delete s.queue;
  }
  function step(s,dt) {
    for(const fx of s.effects)fx.ttl-=dt;
    s.effects=s.effects.filter(f=>f.ttl>0);
    if(s.phase!=='running')return;
    const map=maps[s.map],sea=weather(s),extra=[];
    s.elapsed+=dt;s.time+=dt;
    recharge(s,dt*2.9*(1+s.perks[2]*.3)*(sea?.charge||1));
    while(s.sent<s.queue.length&&s.queue[s.sent].at<=s.elapsed){
      const entry=s.queue[s.sent++];
      const gate=entry.rift&&!s.riftClosed?rift(s):null;
      s.units.push(spawn(s,entry.type,entry.lane,gate?.d||0,!!entry.bounty));
      if(gate)effect(s,'hatch',gate.x,gate.y,'#ee9eff',.45,{r:48});
    }
    areas(s,dt);
    for(const u of s.units){
      if(u.hp>0)advance(s,u,map.lines[u.lane],dt,extra,sea);
      if(s.phase==='lost')return;
    }
    s.units.push(...extra);
    settle(s);
    s.towers.forEach((t,i)=>{
      if(!t)return;
      t.cool=Math.max(0,t.cool-dt);
      if(!t.cool&&s.units.length){
        const [x,y]=map.pads[i];
        fire(s,t,{x,y},i);
      }
    });
    if(s.units.some(u=>u.hp<=0))settle(s);
    if(s.sent===s.queue.length&&!s.units.length)complete(s);
  }
  function save(s){return JSON.stringify({...s,effects:[]})}
  function migrate(old) {
    // Version one persisted the actual queue. Finish that tide in the same order on resume.
    const s={...create(old.map,old.mode),...old,version:2};
    s.perks=perks.map((_,i)=>old.perks[i]??0);
    s.towers=old.towers.map(t=>t&&{priority:0,star:0,shots:0,kills:0,...t});
    s.units=old.units.map(u=>({...spawn(s,u.type,u.lane,u.d),...u}));
    return s;
  }
  const natural=v=>Number.isSafeInteger(v)&&v>=0;
  const positiveOrZero=v=>Number.isFinite(v)&&v>=0;
  function restore(raw) {
    try {
      let s=JSON.parse(raw);
      if(![1,2].includes(s?.version)||!natural(s.map)||!maps[s.map]||!['short','endless'].includes(s.mode)||
        !natural(s.wave)||!s.wave||s.wave>2500||(s.mode==='short'&&s.wave>6)||(!open(s)&&s.phase!=='reward')||
        !Array.isArray(s.perks)||s.perks.length!==(s.version===1?6:perks.length)||
        !Array.isArray(s.towers)||s.towers.length!==maps[s.map].pads.length||!Array.isArray(s.units))return null;
      if(s.version===1)s=migrate(s);
      if(![s.gold,s.hp,s.max,s.seed,s.day,s.serial,s.sent,s.focus,s.kills,s.leaks,s.flashes,s.leaksBefore,
        s.bounties,s.interrupts,s.repairs,s.bonus,s.payout,s.seals,...s.perks].every(natural)||
        ![s.light,s.time,s.elapsed].every(positiveOrZero)||!natural(s.lens)||!lenses[s.lens]||
        s.hp<1||s.hp>s.max||s.light>100||s.sent>53||s.units.length>150||
        typeof s.riftClosed!=='boolean'||typeof s.rerolled!=='boolean'||typeof s.bounty!=='boolean'||(s.bounty&&!contract(s))||
        (s.phase==='reward'&&(s.wave%3!==0||(s.mode==='short'&&s.wave===6))))return null;
      for(const t of s.towers)if(t!==null){
        if(!natural(t.kind)||!towers[t.kind]||![1,2,3].includes(t.level)||
          (t.level===1?t.path!==0:![1,2].includes(t.path))||![0,1,2].includes(t.priority)||
          ![t.spent,t.star,t.shots,t.kills].every(natural)||!positiveOrZero(t.cool)||!Number.isFinite(t.angle))return null;
      }
      const validUnit=u=>typeof u.type==='string'&&Object.hasOwn(foes,u.type)&&natural(u.lane)&&maps[s.map].lines[u.lane];
      if(s.phase==='running'){
        if(!Array.isArray(s.queue)||s.queue.length<s.sent||s.queue.length>53||
          !s.queue.every(u=>validUnit(u)&&positiveOrZero(u.at)))return null;
      }else if(s.units.length)return null;
      for(const u of s.units){
        if(!validUnit(u)||!natural(u.id)||!u.id||!natural(u.casts)||u.max<=0||
          ![u.x,u.y,u.d,u.hp,u.max,u.slow,u.chill,u.stun,u.brittle,u.blink,u.angle,u.burn,u.ember,
            u.flame,u.scald,u.charge,u.haste,u.heal,u.resolve,u.left].every(Number.isFinite))return null;
      }
      if(!Array.isArray(s.zones)||!s.zones.every(z=>[z.x,z.y,z.r,z.ttl].every(positiveOrZero)&&
        (z.kind==='moon'||(z.kind==='echo'&&positiveOrZero(z.damage)&&Number.isInteger(z.source)))))return null;
      s.effects=[];
      return s;
    } catch {return null}
  }
  return {maps,towers,foes,perks,forging,lenses,priorities,point,create,plan,forecast,health,weather,boss,contract,rift,
    toggleBounty,stats,build,upgrade,forgeCost,forge,move,repairCost,repair,refund,sell,retarget,focus,setLens,
    launch,offers,redrawCost,redraw,supplies,choose,continueEndless,warningTime,beam,lit,flashDamage,radius,flash,step,save,restore};
})();
if(typeof module!=='undefined')module.exports=Beacon;
