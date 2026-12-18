'use strict';
// Shared deterministic skirmish rules. All accepted commands run on the room server.
(function(root, factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Banner=factory();
})(globalThis,function(){
const roster={
  marshal:['统帅',260,5,59,16,1,1,'可占领城堡和村庄，能修复废墟。阵亡后可从己方城堡复活。'],
  guard:['卫剑士',100,4,43,11,1,1,'占领村庄、修复废墟。对突骑造成额外 18 点攻击。'],
  bow:['长弓手',160,4,40,6,1,2,'隔格射击，对飞行部队额外增加 30 点攻击。'],
  rider:['突骑',270,7,48,11,1,1,'从起点突进至少 3 格后，首击增加 15 点攻击。'],
  tide:['潮灵',190,5,41,9,1,1,'涉水只消耗 1 步，在水中攻击和防御各提高 17 点。'],
  seer:['唤灵师',300,4,39,7,1,2,'能从 2 格内的墓碑召出一支骸卫。法术对石傀儡额外增加 20 点攻击。'],
  sun:['晨星使',260,5,33,7,1,1,'飞行。鼓舞 2 格内其他友军，攻击 +10。可为 2 格内一支友军治疗 32 点。'],
  wolf:['霜牙狼',240,6,45,8,1,1,'主动攻击附加寒毒，敌军攻击与防御各降低 10 点，持续到其下次行动结束。'],
  stone:['石傀儡',400,3,63,26,1,1,'重甲前卫，免疫寒毒。'],
  siege:['投石机',470,3,71,7,2,4,'移动后无法开火。能摧毁射程内的敌方村庄，不能近战。'],
  drake:['赤翼龙',640,7,67,17,1,1,'飞越山河和敌军，但不享受地形防御。'],
  shade:['骸卫',0,4,36,6,1,1,'由墓碑召唤，不可招募。阵亡不留墓碑。']
};
const types=Object.fromEntries(Object.entries(roster).map(([id,[name,cost,move,atk,def,min,max,tip]],pic)=>
  [id,{id,name,cost,move,atk,def,min,max,tip,pic,fly:id==='drake'||id==='sun'}]));
const terrain={
 '.':['草地',1,0],'=':['石道',1,0],f:['树林',2,10],m:['山地',3,15],
 '~':['河流',3,0],b:['木桥',1,5],v:['村庄',1,14],c:['城堡',1,18],
 s:['圣坛',1,12],x:['废墟',2,4]
};
const maps=['双桥河谷','白霜隘口','群岛潮汐','赤枫古道'];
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
// Coordinates are authored for one side. Opposite armies get mirrored supply lines.
function world(g){
  const n=g.players.length,map=g.map;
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
  const g={phase:'play',map:Number.isInteger(opts.map)&&maps[opts.map]?opts.map:0,
    turn:Number.isInteger(opts.first)&&opts.first>=0&&opts.first<names.length?opts.first:0,round:1,ply:1,
    next:1,units:[],tiles:[],owner:[],graves:[],history:[],paired,winner:null,
    players:names.map((name,i)=>({name,team:paired?i%2:i,gold:[300,500,800,1200].includes(opts.gold)?opts.gold:500,
      out:false,valor:0,kills:0,captures:0,spent:0}))};
  world(g);
  return g;
}
function estates(g,side){
  const castles=[],villages=[];
  g.owner.forEach((v,i)=>{if(v===side)(g.tiles[i]==='c'?castles:villages).push(i)});
  return {castles,villages,income:60*castles.length+35*villages.length};
}
function cost(g,u,p){
  if(types[u.type].fly||(u.type==='tide'&&g.tiles[p]==='~'))return 1;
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
const trained=u=>(rank(u)-1)*4;
const boost=(g,u,p)=>g.units.some(v=>v!==u&&v.id!==u.id&&v.type==='sun'&&allied(g,u.side,v.side)&&dist(g,v.pos,p)<=2)?10:0;
function defense(g,u,p=u.pos){
  const t=types[u.type];
  return t.def+trained(u)+(t.fly?0:terrain[g.tiles[p]][2])+(u.type==='tide'&&g.tiles[p]==='~'?17:0)-(u.poison?10:0);
}
function power(g,u,p=u.pos,enemy=null,charging=false){
  let atk=types[u.type].atk+trained(u)+boost(g,u,p)-(u.poison?10:0);
  if(u.type==='tide'&&g.tiles[p]==='~')atk+=17;
  if(u.type==='rider'&&charging&&dist(g,u.pos,p)>=3)atk+=15;
  if(enemy){
    if(u.type==='bow'&&types[enemy.type].fly)atk+=30;
    if(u.type==='guard'&&enemy.type==='rider')atk+=18;
    if(u.type==='seer'&&enemy.type==='stone')atk+=20;
  }
  return atk;
}
function damage(atk,def,hp){return Math.max(2,Math.round(Math.max(6,atk-def)*hp/100))}
function forecast(g,u,p,v){
  const hit=Math.min(v.hp,damage(power(g,u,p,v,true),defense(g,v),u.hp));
  const poison=u.type==='wolf'&&v.type!=='stone'&&hit<v.hp;
  let back=0;
  if(hit<v.hp&&dist(g,p,v.pos)===1&&types[v.type].min===1){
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
    }else if(d>=t.min&&d<=t.max)options.push({kind:'attack',target:v.pos});
  }
  if(u.type==='seer'&&hasSlot(g,u.side,'shade')){
    for(const b of g.graves)if(to!==b.pos&&dist(g,to,b.pos)<=2&&(!unitAt(g,b.pos)||b.pos===u.pos))
      options.push({kind:'raise',target:b.pos});
  }
  if(u.type==='siege')g.owner.forEach((s,i)=>{
    const d=dist(g,to,i);
    if(s>=0&&!allied(g,u.side,s)&&g.tiles[i]==='v'&&d>=t.min&&d<=t.max)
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
}
function canHire(g,side,at,type){
  const t=Object.hasOwn(types,type)?types[type]:null;
  if(!t||!t.cost)return '无法招募';
  if(!Number.isInteger(at)||g.tiles[at]!=='c'||g.owner[at]!==side)return '请选择己方城堡';
  if(unitAt(g,at))return '请先移开城堡上的部队';
  if(type==='marshal'&&g.units.some(u=>u.side===side&&u.type===type))return '统帅仍在战场';
  if(!hasSlot(g,side,type))return '军队已满';
  if(g.players[side].gold<t.cost)return '金币不足';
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
    nextTurn(g);
    return {kind,side};
  }
  if(kind==='hire'){
    const type=cmd.type;
    if(typeof type!=='string')throw Error('请选择兵种');
    const err=canHire(g,side,to,type);if(err)throw Error(err);
    const t=types[type];player.gold-=t.cost;player.spent+=t.cost;
    const fresh=add(g,side,type,to);
    note(g,colors[side]+(type==='marshal'?'复活':'招募')+t.name+' −'+t.cost);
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
return {types,terrain,maps,colors,MAX,at,xy,dist,neighbors,unitAt,allied,create,estates,cost,paths,rank,boost,defense,power,forecast,actions,canHire,play};
});
