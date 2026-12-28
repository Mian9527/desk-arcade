'use strict';
// Shared deterministic skirmish rules. All accepted commands run on the room server.
(function(root, factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Banner=factory();
})(globalThis,function(){
// Name, price, movement, attack interval, armour, range, description.
const roster={
  marshal:['统帅',400,5,55,65,20,1,1,'可夺城、占村、修复废墟。复活保留经验，首次 400 金，之后每次加 200，最高 1000。'],
  guard:['卫剑士',150,5,50,55,5,1,1,'占领村庄、修复废墟。对突骑攻击 +18。'],
  bow:['长弓手',250,5,50,55,5,1,2,'在 1–2 格内均可反击，包括斜角。对飞行部队攻击 +15。'],
  rider:['突骑',270,7,48,48,11,1,1,'从起点突进至少 3 格后，首击增加 15 点攻击。'],
  tide:['潮灵',300,5,50,55,10,1,1,'可渡深水。水中移动消耗 1 步，攻击 +10，防御 +15。'],
  seer:['唤灵师',400,5,40,45,5,1,2,'能从 2 格内的墓碑召出一支骸卫，裂谷和深水除外。'],
  sun:['晨星使',500,5,35,40,10,1,1,'飞行。对骸卫攻击 +15。鼓舞 2 格内其他友军，攻击 +10。可为 2 格内一支友军治疗 32 点。'],
  wolf:['霜牙狼',600,6,60,65,15,1,1,'主动攻击附加寒毒，敌军攻击与防御各降低 10 点，持续到其下次行动结束。'],
  stone:['石傀儡',600,5,60,70,30,1,1,'重甲前卫，免疫寒毒。'],
  siege:['投石机',700,4,50,70,10,2,4,'移动后无法开火。能摧毁射程内的敌方村庄，不能近战。'],
  drake:['赤翼龙',1000,7,70,80,25,1,1,'飞越山河和敌军，但不享受地形防御。'],
  shade:['骸卫',0,5,40,50,2,1,1,'由墓碑召唤，不可招募。阵亡不留墓碑。']
};
const types=Object.fromEntries(Object.entries(roster).map(([id,[name,cost,move,atk,high,def,min,max,tip]],pic)=>
  [id,{id,name,cost,move,atk,high,def,min,max,tip,pic,fly:id==='drake'||id==='sun'}]));
const terrain={
 '.':['草地',1,0],'=':['石道',1,0],f:['树林',2,10],m:['山地',3,15],
 '~':['河流',3,0],b:['木桥',1,5],v:['村庄',1,14],c:['城堡',1,18],
 s:['圣坛',1,12],x:['废墟',2,4],
 '#':['裂谷',Infinity,0],O:['深水',Infinity,0]
};
// The northwest quarter includes both axes. Mirror the lanes, then place armies.
const frontiers=[
 {name:'断脊回廊',theme:1,hint:'裂谷只能飞越。沿外道包抄，或穿过交错的隘口争夺前线城堡。',rows:[
  'fm..#..mmf',
  '...=#f===.',
  'f..=#.=#..',
  '..=v===#f=',
  'f.=.#m.#.=',
  '###=#..==s',
  '..=f#=v#.=',
  '...=#=##.=',
  '..==#====c'
 ]},
 {name:'沉潮列岛',theme:2,hint:'深水仅潮灵和飞兵能过。抢桥上岛，沿两岸夺村，或从圣坛转攻侧翼。',rows:[
  'f..mOO.~.f',
  '...=OO.==.',
  'f..=OO.=..',
  '..=vbb=v==',
  'f..=OO.=.f',
  'OOObOOObOO',
  '...=OOm=..',
  'f..=OO.=f.',
  '..=vOOs==s'
 ]},
 {name:'赤砂重关',theme:3,hint:'两座前哨城能就地征兵。绕过外墙抢占城门，或沿内环穿插截援。',rows:[
  'mm..f.#..f',
  '...===#...',
  'f..=m=#..=',
  '..=v.=#f.=',
  'm.##=##==c',
  '..#..===#.',
  '###.=###.=',
  '..#.=#m..=',
  '..=v=#==.s'
 ]}
];
const maps=['双桥河谷','白霜隘口','群岛潮汐','赤枫古道',...frontiers.map(m=>m.name)];
const theme=map=>frontiers[map-4]?.theme??map;
const mapHint=map=>frontiers[map-4]?.hint;
const validMap=m=>Number.isInteger(m)&&m>=0&&m<maps.length;
const colors=['苍蓝','赤红','翠绿','紫罗兰'];
const MAX=16;
const at=(g,x,y)=>x<0||y<0||x>=g.w||y>=g.h?-1:y*g.w+x;
const xy=(g,p)=>[p%g.w,Math.floor(p/g.w)];
const dist=(g,a,b)=>Math.abs(a%g.w-b%g.w)+Math.abs(Math.floor(a/g.w)-Math.floor(b/g.w));
const unitAt=(g,p)=>g.units.find(u=>u.pos===p);
const allied=(g,a,b)=>a>=0&&b>=0&&g.players[a].team===g.players[b].team;
const neighbors=(g,p)=>{
  const [x,y]=xy(g,p);
  return [at(g,x-1,y),at(g,x+1,y),at(g,x,y-1),at(g,x,y+1)].filter(n=>n>=0);
};
function add(g,side,type,pos,done=false){
  const u={id:g.next++,type,side,pos,hp:100,xp:type==='marshal'?g.players[side].valor:0,done,poison:0};
  g.units.push(u);
  return u;
}
function frontier(g,rows){
  const cx=rows[0].length-1,cy=rows.length-1;
  g.w=cx*2+1;g.h=cy*2+1;
  for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){
    g.tiles.push(rows[cy-Math.abs(y-cy)][cx-Math.abs(x-cx)]);
    g.owner.push(-1);
  }
  const corners=[[1,1,1,1],[g.w-2,1,-1,1],[g.w-2,g.h-2,-1,-1],[1,g.h-2,1,-1]];
  const n=g.players.length;
  // The northern army in a three-way battle starts on the central road.
  // Shift neutral forts toward the two southern armies to equalize approach time.
  if(n===3&&g.map===4){
    g.tiles[at(g,cx,cy)]='=';
    g.tiles[at(g,cx,cy+3)]='c';
  }
  if(n===3&&g.map===6){
    for(const y of [4,12])g.tiles[at(g,cx,y)]='=';
    for(const x of [7,11])g.tiles[at(g,x,12)]='c';
  }
  if(n===2&&g.map===6){
    for(const x of [0,1,g.w-2,g.w-1])for(const y of [6,10])g.tiles[at(g,x,y)]='.';
  }
  const bases=n===2?[[1,cy,1,0],[g.w-2,cy,-1,0]]:
    n===3?[[cx,1,0,1],...corners.slice(2)]:corners;
  bases.forEach(([x,y,dx,dy],side)=>{
    const place=(i,j,k,owner=-1)=>{
      const p=at(g,x+i*(dx||1),y+j*(dy||dx));
      g.tiles[p]=k;g.owner[p]=owner;
      return p;
    };
    const start=(i,j,type)=>add(g,side,type,place(i,j,'.'));
    place(0,0,'c',side);
    if(!dy){
      place(0,-2,'v',side);
      start(1,0,'marshal');start(0,-1,'guard');start(0,1,'guard');start(-1,0,'bow');
    }else if(!dx){
      place(0,-1,'v',side);
      start(0,1,'marshal');start(-1,1,'guard');start(1,1,'guard');start(-1,0,'bow');
    }else{
      place(2,0,'v',side);
      start(1,1,'marshal');start(0,1,'guard');start(1,0,'guard');start(0,2,'bow');
    }
  });
}
// Coordinates are authored for one side. Opposite armies get mirrored supply lines.
function world(g){
  const n=g.players.length,map=g.map;
  if(frontiers[map-4])return frontier(g,frontiers[map-4].rows);
  const w=g.w=n===2?[13,15,15,13][map]:15;
  const h=g.h=n===2?[9,11,11,9][map]:13;
  const cx=w>>1,cy=h>>1;
  const put=(x,y,k,owner=-1)=>{
    const i=at(g,x,y);
    if(i>=0){g.tiles[i]=k;g.owner[i]=owner}
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=Math.min(x,w-1-x),b=Math.min(y,h-1-y);
    const seed=(a*19+b*37+a*b*13+map*9)%23;
    let k=seed<5?'f':seed===5?'m':'.';
    if(map===0){
      if((a===3&&b===1)||(a===4&&b===3)||(a===1&&b===0))k='f';
      if(b===2||a===2)k='=';
      if(a===cx)k=b===2?'b':'~';
      if(b===0&&a===cx-1)k='m';
      if(n>2&&b===cy)k=a===3?'b':'~';
      if(n>2&&a===cx&&b===3)k='b';
    }else if(map===1){
      if(a===cx-1||a===cx)k=b===1||b===cy?'=':'m';
      if(a===cx-2&&b===2)k='f';
      if(a===1||b===cy)k='=';
      if(n>2&&b===cy-1&&a!==3)k='m';
    }else if(map===2){
      if((a===cx-2||b===cy-2)&&!((a<2&&b===cy-2)||(b<2&&a===cx-2)))k='~';
      if((a===cx-2&&b===cy)||(b===cy-2&&a===cx))k='b';
      if((a===cx-1&&b===cy-2)||(a===cx-2&&b===cy-1))k='~';
      if(a===0&&b===0)k='~';
    }else{
      if(a===b||a+b===6||b===cy)k='=';
      else if(seed<11)k='f';
      if(a===cx&&b>0&&b<cy-1)k='m';
    }
    put(x,y,k);
  }
  if(n===2){
    for(let s=0;s<2;s++){
      const mirror=(x,y)=>s?[w-1-x,h-1-y]:[x,y];
      const start=(x,y,type)=>{const p=mirror(x,y);put(...p,'.');add(g,s,type,at(g,...p))};
      put(...mirror(1,cy),'c',s);
      put(...mirror(1,cy+2),'v',s);
      put(...mirror(4,cy-2),'v');
      put(...mirror(cx-1,h-2),map===1?'c':'v');
      start(2,cy,'marshal');start(2,cy-1,'guard');start(2,cy+1,'guard');start(1,cy-1,'bow');
      if(map===2)start(3,cy+1,'tide');
      if(map===1)start(1,cy+1,'wolf');
    }
  }else{
    const bases=n===3?[[cx,1,0,1],[w-2,h-3,-1,-1],[1,h-3,1,-1]]:
      [[1,1,1,1],[w-2,1,-1,1],[w-2,h-2,-1,-1],[1,h-2,1,-1]];
    bases.forEach(([x,y,dx,dy],side)=>{
      const local=(i,j)=>dx?[x+dx*i,y+dy*j]:[x+i,y+j];
      const start=(i,j,type)=>{const p=local(i,j);put(...p,'.');add(g,side,type,at(g,...p))};
      put(x,y,'c',side);
      put(...local(dx?2:-2,0),'v',side);
      put(...local(dx?3:2,dx?2:3),'v');
      put(...local(dx?2:-2,dx?4:3),'v');
      start(0,1,'marshal');start(1,0,'guard');start(1,1,'bow');start(dx?0:-1,dx?2:1,'guard');
    });
    if(n===3){put(1,4,'v');put(w-2,4,'v');put(cx,cy+3,'v')}
    else {put(cx,2,'v');put(cx,h-3,'v');put(2,cy,'v');put(w-3,cy,'v')}
  }
  put(cx,cy,'s');
  if(map===2){put(cx,cy-1,'=');put(cx,cy+1,'=')}
  if(map===0&&n===2){put(cx,cy-1,'~');put(cx,cy+1,'~')}
}
function create(names,opts={}){
  if(!Array.isArray(names)||names.length<2||names.length>4)throw Error('需要 2 至 4 方');
  const paired=names.length===4&&opts.teams===true;
  const g={phase:'play',map:validMap(opts.map)?opts.map:0,
    turn:Number.isInteger(opts.first)&&opts.first>=0&&opts.first<names.length?opts.first:0,round:1,ply:1,
    next:1,units:[],tiles:[],owner:[],graves:[],history:[],paired,winner:null,
    players:names.map((name,i)=>({name,team:paired?i%2:i,gold:[300,500,800,1200].includes(opts.gold)?opts.gold:500,
      out:false,valor:0,revivals:0,kills:0,captures:0,spent:0}))};
  world(g);
  return g;
}
// The expedition has its own victory clock. A fallen enemy marshal cannot
// cancel the relief column, even if the player has already taken its fort.
function bridgeBattle(name){
  const g=create([name,'赤旗先锋'],{gold:300});
  const home=at(g,1,4),village=at(g,4,2),south=at(g,6,6);
  g.bridge={home,village,south,stage:'north',saved:true,grade:null};
  g.owner[village]=0;
  // Red starts along the road east of the northern crossing.
  g.units.splice(4);g.next=5;
  for(const [type,x,y] of [['marshal',9,2],['guard',7,2],['bow',8,1],['guard',8,3],['rider',10,2]])
    add(g,1,type,at(g,x,y));
  note(g,'北桥来敌！守住 B5 主城，护住 E3 前哨村');
  return g;
}
function bridgeRound(g){
  const b=g.bridge;
  if(g.round===2){
    b.stage='warning';
    note(g,'斥候急报 · 下轮敌军将从 G7 南桥切入');
  }else if(g.round===3){
    b.stage='south';
    // Fill the nearest free cells on the bridge and eastern bank.
    const cells=g.tiles.map((_,p)=>p).filter(p=>(p===b.south||p%g.w>b.south%g.w)&&
      !unitAt(g,p)&&!['~','c'].includes(g.tiles[p]))
      .sort((a,c)=>dist(g,a,b.south)-dist(g,c,b.south));
    b.arrivals=['rider','guard','bow'].map((type,i)=>add(g,1,type,cells[i]).pos);
    note(g,'南桥告急 · 突骑、卫剑士、长弓手抵达 G7 一带');
  }
}
function finishBridge(g,won){
  g.phase='end';g.winner=won?0:1;
  g.bridge.grade=won?(g.bridge.saved?'S':'A'):'败北';
  note(g,won?'六轮已过，守军解围':g.players[0].out?'守军撤退':'B5 城防被突破');
}
function estates(g,side){
  const castles=[],villages=[];
  g.owner.forEach((v,i)=>{if(v===side)(g.tiles[i]==='c'?castles:villages).push(i)});
  return {castles,villages,income:60*castles.length+35*villages.length};
}
const water=k=>k==='~'||k==='O';
function cost(g,u,p){
  if(types[u.type].fly||(u.type==='tide'&&water(g.tiles[p])))return 1;
  return terrain[g.tiles[p]][1];
}
function paths(g,u){
  const fly=types[u.type].fly,limit=types[u.type].move,prev=new Map([[u.pos,null]]);
  const spent=new Map([[u.pos,0]]),queue=[u.pos];
  const blocked=new Set(g.units.filter(v=>!allied(g,u.side,v.side)).map(v=>v.pos));
  while(queue.length){
    const p=queue.shift();
    for(const q of neighbors(g,p)){
      if(!fly&&blocked.has(q))continue;
      const d=spent.get(p)+cost(g,u,q);
      if(d>limit||d>=(spent.get(q)??Infinity))continue;
      prev.set(q,p);spent.set(q,d);queue.push(q);
    }
  }
  const reachable=new Map();
  for(const p of spent.keys()){
    if(p!==u.pos&&unitAt(g,p))continue;
    const path=[];
    for(let q=p;q!=null;q=prev.get(q))path.unshift(q);
    reachable.set(p,path);
  }
  return reachable;
}
const rank=u=>Math.min(5,1+Math.floor(u.xp/2));
const trained=u=>(rank(u)-1)*2;
const boost=(g,u,p)=>g.units.some(v=>v!==u&&v.id!==u.id&&v.type==='sun'&&allied(g,u.side,v.side)&&dist(g,v.pos,p)<=2)?10:0;
function defense(g,u,p=u.pos){
  const t=types[u.type];
  return t.def+trained(u)+(t.fly?0:terrain[g.tiles[p]][2])+(u.type==='tide'&&water(g.tiles[p])?15:0)-(u.poison?10:0);
}
function power(g,u,p=u.pos,enemy=null,charging=false){
  // One stable roll per unit and turn, including previews and reconnects.
  const t=types[u.type];
  const seed=Math.imul(u.id,2654435761)+Math.imul(g.ply,2246822519);
  const roll=Math.imul(seed^(seed>>>16),0x45d9f3b)>>>0;
  let atk=t.atk+Math.floor(roll/4294967296*(t.high-t.atk+1))+trained(u)+boost(g,u,p)-(u.poison?10:0);
  if(u.type==='tide'&&water(g.tiles[p]))atk+=10;
  if(u.type==='rider'&&charging&&dist(g,u.pos,p)>=3)atk+=15;
  if(enemy){
    if(u.type==='bow'&&types[enemy.type].fly)atk+=15;
    if(u.type==='guard'&&enemy.type==='rider')atk+=18;
    if(u.type==='sun'&&enemy.type==='shade')atk+=15;
  }
  return atk;
}
function damage(atk,def,hp){return Math.max(2,Math.round(Math.max(6,atk-def)*hp/100))}
const inRange=(t,d)=>d>=t.min&&d<=t.max;
function forecast(g,u,p,v){
  const hit=Math.min(v.hp,damage(power(g,u,p,v,true),defense(g,v),u.hp));
  const poison=u.type==='wolf'&&v.type!=='stone'&&hit<v.hp;
  let back=0;
  const d=dist(g,p,v.pos);
  if(hit<v.hp&&inRange(types[v.type],d)&&(d===1||v.type==='bow')){
    const ret=power(g,v,v.pos,u)-(poison&&!v.poison?10:0);
    back=Math.min(u.hp,damage(ret,defense(g,u,p),v.hp-hit));
  }
  return {hit,back,poison};
}
function hasSlot(g,side,type){
  const reserve=type!=='marshal'&&!g.units.some(u=>u.side===side&&u.type==='marshal');
  return g.units.filter(u=>u.side===side).length<MAX-(reserve?1:0);
}
function actions(g,u,to){
  const t=types[u.type],tile=g.tiles[to],options=[{kind:'wait',target:to}];
  if((u.type==='marshal'||u.type==='guard')){
    if(tile==='x')options.push({kind:'repair',target:to});
    if((tile==='v'||(tile==='c'&&u.type==='marshal'))&&!allied(g,u.side,g.owner[to]))
      options.push({kind:'take',target:to});
  }
  if(t.id==='siege'&&u.pos!==to)return options;
  for(const v of g.units){
    if(v.id===u.id)continue;
    const d=dist(g,to,v.pos);
    if(allied(g,u.side,v.side)){
      if(u.type==='sun'&&v.hp<100&&d<=2)options.push({kind:'heal',target:v.pos});
    }else if(inRange(t,d))options.push({kind:'attack',target:v.pos});
  }
  if(u.type==='seer'&&hasSlot(g,u.side,'shade')){
    for(const b of g.graves)if(Number.isFinite(terrain[g.tiles[b.pos]][1])&&to!==b.pos&&dist(g,to,b.pos)<=2&&(!unitAt(g,b.pos)||b.pos===u.pos))
      options.push({kind:'raise',target:b.pos});
  }
  if(u.type==='siege')g.owner.forEach((s,i)=>{
    const d=dist(g,to,i);
    if(s>=0&&!allied(g,u.side,s)&&g.tiles[i]==='v'&&inRange(t,d))
      options.push({kind:'raze',target:i});
  });
  return options;
}
function note(g,text){
  g.history.unshift({text,round:g.round,side:g.turn});
  g.history.length=Math.min(40,g.history.length);
}
function fallen(g,u,slayer){
  g.players[slayer].kills++;
  if(u.type==='marshal')g.players[u.side].valor=u.xp;
  g.units.splice(g.units.indexOf(u),1);
  if(u.type!=='shade'){
    g.graves=g.graves.filter(b=>b.pos!==u.pos);
    g.graves.push({pos:u.pos,until:g.ply+g.players.length});
  }
}
function removeSide(g,s){
  g.players[s].out=true;
  g.units=g.units.filter(u=>u.side!==s);
  g.owner=g.owner.map(v=>v===s?-1:v);
  note(g,colors[s]+'军退出战场');
}
function check(g){
  if(g.bridge){
    const b=g.bridge;
    if(b.saved&&g.owner[b.village]!==0){
      b.saved=false;note(g,'E3 前哨村失守 · 继续守城仍可获胜');
    }
    if(g.players[0].out||unitAt(g,b.home)?.side===1)return finishBridge(g,false);
    return;
  }
  for(let i=0;i<g.players.length;i++){
    if(g.players[i].out)continue;
    if(!g.units.some(u=>u.side===i&&u.type==='marshal')&&!estates(g,i).castles.length)removeSide(g,i);
  }
  const teams=new Set(g.players.filter(p=>!p.out).map(p=>p.team));
  if(teams.size<=1){g.phase='end';g.winner=teams.size?[...teams][0]:-1}
}
function nextTurn(g){
  do{
    g.ply++;g.turn=(g.turn+1)%g.players.length;
    if((g.ply-1)%g.players.length===0)g.round++;
  }while(g.players[g.turn].out);
  g.graves=g.graves.filter(b=>b.until>=g.ply);
  const inc=g.round===1?0:estates(g,g.turn).income;
  g.players[g.turn].gold+=inc;
  for(const u of g.units){
    if(u.side!==g.turn)continue;
    u.done=false;
    if(g.tiles[u.pos]==='s'||allied(g,g.turn,g.owner[u.pos]))u.hp=Math.min(100,u.hp+20);
  }
  note(g,colors[g.turn]+'军行动'+(inc?' · 税收 +'+inc:''));
  if(g.bridge&&g.turn===0)bridgeRound(g);
}
function price(g,side,type){
  return type==='marshal'?Math.min(1000,types.marshal.cost+200*g.players[side].revivals):types[type].cost;
}
function canHire(g,side,at,type){
  const t=Object.hasOwn(types,type)?types[type]:null;
  if(!t||!t.cost)return '无法招募';
  if(!Number.isInteger(at)||g.tiles[at]!=='c'||g.owner[at]!==side)return '请选择己方城堡';
  if(unitAt(g,at))return '请先移开城堡上的部队';
  if(type==='marshal'&&g.units.some(u=>u.side===side&&u.type===type))return '统帅仍在战场';
  if(!hasSlot(g,side,type))return '军队已满';
  if(g.players[side].gold<price(g,side,type))return '金币不足';
  return '';
}
function play(g,side,cmd){
  if(g.phase!=='play'||!g.players[side]||g.players[side].out)throw Error('战斗已结束');
  if(!cmd||typeof cmd!=='object')throw Error('无效指令');
  if(cmd.kind==='resign'){
    removeSide(g,side);check(g);
    if(g.phase==='play'&&g.turn===side)nextTurn(g);
    return {kind:'resign',side};
  }
  if(g.turn!==side)throw Error('还没轮到你');
  const {kind,id,to,target}=cmd,player=g.players[side];
  if(kind==='end'){
    for(const u of g.units)if(u.side===side)u.poison=0;
    if(g.bridge&&side===1&&g.round===6)finishBridge(g,true);
    else nextTurn(g);
    return {kind,side};
  }
  if(kind==='hire'){
    const type=cmd.type;
    if(typeof type!=='string')throw Error('请选择兵种');
    const err=canHire(g,side,to,type);if(err)throw Error(err);
    const t=types[type],paid=price(g,side,type);
    player.gold-=paid;player.spent+=paid;
    if(type==='marshal')player.revivals++;
    const fresh=add(g,side,type,to);
    note(g,colors[side]+(type==='marshal'?'复活':'招募')+t.name+' −'+paid);
    return {kind,to,id:fresh.id,side,type};
  }
  const u=g.units.find(v=>v.id===id);
  if(!u||u.side!==side||u.done)throw Error('请选择未行动的己方部队');
  const path=paths(g,u).get(to);
  if(!path)throw Error('无法到达该位置');
  if(!actions(g,u,to).some(a=>a.kind===kind&&a.target===target))throw Error('无效目标');
  const ev={kind,id,side,to,target,path,type:u.type};
  const title=colors[side]+types[u.type].name;
  const v=unitAt(g,target);
  if(kind==='attack'){
    const {hit,back,poison}=forecast(g,u,to,v);
    Object.assign(ev,{hit,back,poison,victim:{...v},before:{...u}});
    v.hp-=hit;u.hp-=back;u.xp+=v.hp?1:2;
    if(poison)v.poison=1;
    if(back)v.xp+=u.hp?1:2;
    if(!v.hp)fallen(g,v,side);
    note(g,title+' → '+colors[v.side]+types[v.type].name+' −'+hit+(!v.hp?' 击破':back?' · 反击 −'+back+(!u.hp?' 阵亡':''):''));
  }
  u.pos=to;u.done=true;u.poison=0;
  if(!u.hp)fallen(g,u,v.side);
  if(kind==='take'||kind==='repair'){
    if(kind==='repair')g.tiles[to]='v';
    g.owner[to]=side;player.captures++;
    note(g,title+(kind==='repair'?'重建':'占领')+terrain[g.tiles[to]][0]);
  }else if(kind==='raze'){
    g.tiles[target]='x';g.owner[target]=-1;note(g,title+'摧毁了村庄');
  }else if(kind==='raise'){
    g.graves=g.graves.filter(b=>b.pos!==target);
    add(g,side,'shade',target,true);note(g,title+'唤醒骸卫');
  }else if(kind==='heal'){
    ev.amount=Math.min(32,100-v.hp);v.hp+=ev.amount;note(g,title+'治疗'+types[v.type].name+' +'+ev.amount);
  }
  check(g);
  if(g.phase==='play'&&player.out)nextTurn(g);
  return ev;
}
return {types,terrain,maps,theme,mapHint,validMap,colors,MAX,at,xy,dist,neighbors,unitAt,allied,create,bridgeBattle,estates,cost,paths,rank,boost,defense,power,inRange,forecast,actions,price,canHire,play};
});
