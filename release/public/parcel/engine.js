'use strict';
// A room and a solo game use the same fixed-step simulation. Positions use
// metres on the board, before camera projection. Only actions cross the wire.
const Parcel=(()=>{
 const DT=.05,WAVES=7,PERIOD=16,PREP=14,LAST=WAVES*PERIOD,LIFE=20,FREEZE=24;
 const colors=['#17cfba','#ff7163','#b394ff','#ffba35'];
 const levels=['轻松','标准','挑战'];
 const towers=[
  {name:'速射弩',cost:55,range:3.52,power:11,delay:.37,color:'#41ce88',desc:'连续射击最前方的怪物',skill:'连射两箭'},
  {name:'南瓜炮',cost:85,range:3.32,power:32,delay:1.62,color:'#ff9942',desc:'炮弹溅射，适合打成群的小怪',skill:'爆炸范围扩大'},
  {name:'霜冻塔',cost:70,range:3.17,power:8,delay:.96,color:'#4bdafb',desc:'范围减速 40%，持续 1.6 秒',skill:'减速提高至 55%'},
  {name:'电弧塔',cost:105,range:3.38,power:25,delay:1.09,color:'#b794ff',desc:'无视护甲，闪电可连锁 3 个目标',skill:'最多连锁 5 个'},
  {name:'鹰眼塔',cost:125,range:5.42,power:96,delay:2.16,color:'#ff727e',desc:'优先重击生命上限最高的怪物',skill:'对首领和重甲增伤 60%'}
 ];
 const units={
  puff:{name:'毛球',hp:42,speed:2.7,hurt:1,color:'#23cbb8'},
  rush:{name:'疾跑兔',hp:29,speed:4.33,hurt:1,color:'#ff7095'},
  tank:{name:'铁甲犀',hp:152,speed:1.95,hurt:3,color:'#6273ab'},
  split:{name:'分裂菇',hp:86,speed:2.47,hurt:2,color:'#ea6b4b'},
  mini:{name:'小蘑菇',hp:19,speed:3.34,hurt:1,color:'#ffc377'},
  haste:{name:'号角怪',hp:112,speed:2.74,hurt:2,color:'#9762e7'},
  boss:{name:'暴君',hp:610,speed:1.78,hurt:6,color:'#e53366'},
  gold:{name:'金豆',hp:88,speed:3.05,hurt:1,color:'#ffce40'}
 };
 const cargo=[
  {kind:'rush',n:5,cost:42,add:5,cd:5,open:1,desc:'5 只快兔冲锋，适合偷袭慢炮'},
  {kind:'tank',n:1,cost:66,add:8,cd:8,open:1,desc:'精英重甲，弩箭和炮弹伤害减半'},
  {kind:'split',n:2,cost:92,add:11,cd:11,open:2,desc:'2 只精英菇，阵亡各分裂为 3 只小菇'},
  {kind:'haste',n:1,cost:116,add:14,cd:14,open:2,desc:'带 3 只毛球，附近同伴加速 35%'},
  {kind:'boss',n:1,cost:220,add:24,cd:27,open:3,desc:'首领冲关扣 6 点，半血后狂奔'}
 ];
 const maps=[
  {name:'风铃牧场',route:[[-9.65,-3.85],[-2.7,-3.85],[-2.7,.05],[-7.48,.05],[-7.48,4.05],[1,4.05],[1,-3.85],[7.05,-3.85],[7.05,.05],[4.5,.05],[4.5,4.05],[9.25,4.05]],
   slots:[[-7,-1.92],[-4.78,-1.92],[-.92,-2.95],[-9.13,1.85],[-5.5,2.01],[-2.95,2.05],[-.65,1.2],[2.79,2.36],[2.9,-1.86],[5.16,-1.9],[8.73,-1.45],[6.75,2],[.05,5.67]]},
  {name:'糖霜海湾',route:[[-9.65,3.8],[-7,3.8],[-7,-3.8],[-2,-3.8],[-2,3.8],[3.05,3.8],[3.05,-3.8],[7.27,-3.8],[7.27,1.75],[9.3,1.75]],
   slots:[[-8.77,.1],[-5.18,2],[-5.18,-1.65],[-3.79,4.36],[-.25,-3.58],[.37,-.86],[.44,1.86],[1.28,5.46],[5.13,3.06],[5.2,.24],[5.18,-2.1],[8.82,-1.97],[-4.45,-5.43]]},
  {name:'萤火林地',route:[[-9.65,-.15],[-6.83,-.15],[-6.83,-4],[-.48,-4],[-.48,.05],[-5.55,.05],[-5.55,4.02],[5.44,4.02],[5.44,.05],[2.52,.05],[2.52,-4],[8.55,-4]],
   slots:[[-8.52,-2.94],[-4.91,-2],[-2.38,-2],[1.03,-2.18],[4.67,-2.02],[7.18,-2.1],[-7.48,1.97],[-3.66,2.07],[-1.2,2.06],[1.29,2.07],[3.71,2.07],[7.21,2.9],[.51,5.68]]}
 ];
 const routeCache=new Map();
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,f)=>a+(b-a)*f;
 const lerp=(a,b,u)=>({x:mix(a.x,b.x,u),z:mix(a.z,b.z,u)});
 function board(map=0){
  if(!Number.isInteger(map)||!maps[map])map=0;
  if(routeCache.has(map))return routeCache.get(map);
  const points=maps[map].route.map(([x,z])=>({x,z})),slots=maps[map].slots.map(([x,z])=>({x,z}));
  const path=[];let len=0;
  function add(p){if(path.length)len+=dist(p,path.at(-1));path.push({...p,s:len})}
  add(points[0]);
  for(let i=1;i<points.length-1;i++){
   const p=points[i],a=points[i-1],b=points[i+1];
   const start=lerp(p,a,Math.min(.42,.84/dist(p,a))),end=lerp(p,b,Math.min(.42,.84/dist(p,b)));
   for(let j=0;j<=8;j++){
    const u=j/8;add(lerp(lerp(start,p,u),lerp(p,end,u),u));
   }
  }
  add(points.at(-1));
  function at(s){
   let i=0,k=path.length-1;
   while(k-i>1){const m=(k+i)>>1;if(path[m].s<=s)i=m;else k=m}
   const a=path[i],b=path[k],d=b.s-a.s;
   return {...lerp(a,b,clamp((s-a.s)/d,0,1)),dx:(b.x-a.x)/d,dz:(b.z-a.z)/d};
  }
  const scale=len/46;
  const tr={id:map,slots,path,len,at,scale};
  routeCache.set(map,tr);return tr;
 }
 function random(seed){let v=(seed>>>0)||7;return ()=>{v^=v<<13;v^=v>>>17;v^=v<<5;return (v>>>0)/4294967296}}
 const getTower=(id,tier=1)=>{
  const t=towers[id];return {...t,id,tier,power:Math.round(t.power*[0,1,1.85,2.74][tier]),
   delay:t.delay*(1-(tier-1)*.08),range:t.range+(tier-1)*.26,
   up:tier===3?0:Math.round(t.cost*(tier===1?1.08:1.58))};
 };
 const stats=towers.map((_,i)=>[null,getTower(i),getTower(i,2),getTower(i,3)]);
 const statsFor=(id,lvl=1)=>stats[id][lvl];
 function wavePlan(seed){
  const r=random(seed^0x4321);
  const variants=['常规件','加急件','大件日','金豆节','团购潮'];
  const set=[
   'pppprppprp','prpprrtppprr','ptprrsprptpr','ppshrrptpprtsr','trsprhrrsprprtps','thrsrprptrshrtprp','pthrssrbprthrsrpt'
  ];
  const kinds={p:'puff',r:'rush',t:'tank',s:'split',h:'haste',b:'boss',g:'gold'};
  let prev=0;
  return set.map((src,i)=>{
   let mode=i===0||i===6?0:1+Math.floor(r()*4);
   if(mode&&mode===prev)mode=mode%4+1;prev=mode;
   if(mode===2)src+='t';
   if(mode===3)src='g'+src+'g';
   if(mode===4)src+='ppprr';
   if(i===1)src='g'+src;
   const list=Array.from(src,(v,j)=>({kind:kinds[v],t:i*PERIOD+j*(10.3/(src.length-1)),speed:mode===1?1.18:1}));
   return {name:i===6?'暴君压境':variants[mode],list};
  });
 }
 const bots=['阿栗','小扳手','咕噜','邮差豆','团团','闪电丸'];
 function make(seed=1,map=0,names=['我'],size=2,difficulty=1){
  const tr=board(map),rnd=random(seed),plan=wavePlan(seed);
  const n=Math.min(4,Math.max(2,names.length,size===4?4:2));
  const offset=Math.floor(rnd()*bots.length);
  const players=Array.from({length:n},(_,i)=>{
   const bot=!names[i],towers=tr.slots.map(()=>null);
   towers[tr.id===0?1:tr.id===1?2:1]={type:0,lvl:1,spent:55,cool:0,aim:0};
   return {id:i,name:names[i]||bots[(i+offset)%bots.length],bot,hp:LIFE,cash:200,income:23,
    towers,enemies:[],sent:0,trade:0,damage:0,kills:0,returned:0,freeze:0,
    target:(i+1)%n,deadAt:null,rank:i+1,nextSend:0,cool:cargo.map(()=>0),
    ai:{act:rnd()*1.5,style:rnd(),want:1+Math.floor(rnd()*3),post:4.5+rnd()*6}};
  });
  return {seed,tr,rnd,plan,map:tr.id,players,level:[0,1,2].includes(difficulty)?difficulty:1,
   phase:'plan',time:-PREP,tick:0,roundTick:0,wave:0,next:0,serial:0,q:[],events:[],winner:-1,reason:''};
 }
 function event(g,seat,type,data={}){
  g.events.push({id:++g.serial,t:g.time,seat,type,...data});
 }
 function start(g){
  if(g.phase!=='plan')return;
  g.phase='play';g.time=0;g.wave=1;g.roundTick=0;
  g.events=[];event(g,-1,'wave',{wave:1});
 }
 function opponents(g,id){return g.players.filter(a=>a.id!==id&&a.hp>0)}
 const returnFee=pack=>cargo[pack].cost/2;
 const returnShortage=(fee,cash)=>cash<fee?'拒收需 '+fee+' 金币，还差 '+(fee-cash)+' 金币':'';
 function incoming(g,id){
  return g.q.filter(a=>a.to===id&&a.box&&!a.back&&a.at>g.time&&g.players[a.from]?.hp>0)
     .sort((a,b)=>cargo[b.pack].cost-cargo[a.pack].cost||a.at-b.at);
 }
 function wait(g,p,id){return Math.max(0,Math.max(p.cool[id],p.nextSend)-g.time)}
 function issue(g,seat,cmd){
  const p=g.players[seat];if(!p||p.hp<=0||g.phase==='end')return '已结束对局';
  if(!cmd||typeof cmd!=='object')return '操作无效';
  const {op,slot,type}=cmd;
  const valid=Number.isInteger(slot)&&slot>=0&&slot<g.tr.slots.length;
  if(op==='build'){
   if(!valid||!Number.isInteger(type)||!towers[type])return '选择塔和空地';
   if(p.towers[slot])return '此处已有防御塔';
   const {cost}=towers[type];
   if(p.cash<cost)return '还差 '+(cost-p.cash)+' 金币';
   p.cash-=cost;p.towers[slot]={type,lvl:1,spent:cost,cool:0,aim:0};event(g,seat,'build',{slot});return '';
  }
  if(op==='upgrade'||op==='sell'){
   if(!valid||!p.towers[slot])return '请选择已有的塔';
   const obj=p.towers[slot],s=statsFor(obj.type,obj.lvl);
   if(op==='upgrade'){
    if(!s.up)return '已到最高级';
    if(p.cash<s.up)return '还差 '+(s.up-p.cash)+' 金币';
    p.cash-=s.up;obj.lvl++;obj.spent+=s.up;event(g,seat,'upgrade',{slot});return '';
   }
   const coins=Math.floor(obj.spent*.75);p.cash+=coins;p.towers[slot]=null;
   event(g,seat,'sell',{slot,coins});return '';
  }
  if(op==='target'){
   if(!Number.isInteger(cmd.to)||!opponents(g,seat).some(a=>a.id===cmd.to))return '目标不可用';
   p.target=cmd.to;return '';
  }
  if(g.phase==='plan')return '发车后解锁';
  if(op==='post'){
   const item=Number.isInteger(type)?cargo[type]:null;
   if(!item||!Number.isInteger(cmd.to)||!opponents(g,seat).some(a=>a.id===cmd.to))return '选择在场对手';
   if(g.time>=LAST)return '最后一班已发出';
   if(g.wave<item.open)return '第 '+item.open+' 波解锁';
   if(wait(g,p,type)>.001)return '正在装货';
   if(p.cash<item.cost)return '还差 '+(item.cost-p.cash)+' 金币';
   p.cash-=item.cost;p.income=Math.min(87,p.income+item.add);p.sent++;p.trade+=item.cost;
   p.nextSend=g.time+1.6;p.cool[type]=g.time+item.cd;p.target=cmd.to;
   const a={id:++g.serial,from:seat,to:p.target,box:true,pack:type,back:false,at:g.time+4.2,wave:g.wave};
   g.q.push(a);event(g,seat,'post',{from:seat,to:a.to,pack:type});return '';
  }
  if(op==='return'){
   const a=incoming(g,seat)[0];if(!a)return '没有可拒收的在途包裹';
   // A more expensive shipment can arrive between drawing the prompt and
   // receiving the click. Never charge a different order in its place.
   if(cmd.boxId!==undefined&&cmd.boxId!==a.id)return '在途包裹已变化，请重新确认';
   const fee=returnFee(a.pack);
   if(p.cash<fee)return returnShortage(fee,p.cash);
   p.cash-=fee;p.returned++;
   a.back=true;a.to=a.from;a.from=seat;a.at=g.time+2.6;
   event(g,seat,'return',{from:seat,to:a.to,pack:a.pack,fee});return '';
  }
  if(op==='freeze'){
   if(p.freeze>g.time)return '急冻正在冷却';
   if(!p.enemies.length)return '路上还没有怪物';
   p.freeze=g.time+FREEZE;
   for(const m of p.enemies){m.ice=g.time+(m.kind==='boss'?1.7:2.6);m.hp-=Math.ceil(m.max*14/100)}
   event(g,seat,'freeze');return '';
  }
  return '操作无效';
 }

 const scaleHP=[0,1,1.29,1.63,2.04,2.51,3.04,3.63];
 function spawn(g,p,kind,wave,from=-1,at=0,factor=1){
  const u=units[kind],stat=scaleHP[wave];
  const max=Math.round(u.hp*stat*(from<0?.84:kind==='boss'?1.48:1.9));
  const m={id:++g.serial,kind,from,hp:max,max,wave,s:at,speed:u.speed*g.tr.scale*factor,slow:0,chill:0,ice:0,aura:false};
  p.enemies.push(m);
  return m;
 }
 function deliver(g){
  const keep=[];
  for(const a of g.q){
   const p=g.players[a.to];
   if(!p.hp)continue;
   if(a.at>g.time){keep.push(a);continue}
   if(!a.box){spawn(g,p,a.kind,a.wave,a.from);continue}
   const item=cargo[a.pack],group=Array(item.n).fill(item.kind);
   if(item.kind==='haste')group.push('puff','puff','puff');
   group.forEach((kind,i)=>{
    if(i===0)spawn(g,p,kind,a.wave,a.from);
    else keep.push({kind,at:g.time+.42*i,wave:a.wave,to:a.to,from:a.from});
   });
   event(g,p.id,'arrive',{from:a.from,pack:a.pack,back:a.back});
  }
  g.q=keep;
 }
 function attack(g,p,t,spot,slot){
  const k=t.type,lv=t.lvl,s=statsFor(k,lv),d2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
  const candidates=p.enemies.filter(a=>a.hp>0&&d2(spot,a.pos)<=s.range*s.range);
  if(!candidates.length)return;
  if(k===4)candidates.sort((a,b)=>b.max-a.max||b.s-a.s);
  else candidates.sort((a,b)=>b.s-a.s);
  const target=candidates[0],aim=target.pos,chain=[];
  t.aim=Math.atan2(aim.x-spot.x,aim.z-spot.z);t.cool=s.delay;
  function hurt(a,power){
   const armor=a.kind==='tank'&&(k===0||k===1);
   a.hp-=Math.round(power*(armor?.5:1));chain.push(a.id);
  }
  if(k===0){
   hurt(target,s.power);
   if(lv===3)hurt(target.hp>0?target:candidates[1]||target,s.power*.56);
  }else if(k===1||k===2){
   const radius=k===1?(lv===3?2.52:1.78):1.5;
   for(const a of p.enemies)if(a.hp>0&&d2(aim,a.pos)<=radius*radius){
    hurt(a,a===target?s.power:s.power*.79);
    if(k===2){
     const amount=lv===3?.55:.4;
     a.slow=a.chill>g.time?Math.max(a.slow,amount):amount;a.chill=g.time+1.6;
    }
   }
  }else if(k===3){
   let last=target;
   for(let i=0;i<(lv===3?5:3)&&last;i++){
    hurt(last,s.power*Math.pow(.85,i));
    let next=null,min=2.94**2;
    for(const m of p.enemies){
     if(m.hp<=0||chain.includes(m.id))continue;
     const d=d2(m.pos,last.pos);if(d<min){min=d;next=m}
    }
    last=next;
   }
  }else hurt(target,s.power*(lv===3&&['tank','boss'].includes(target.kind)?1.6:1));
  event(g,p.id,'shot',{slot,k,aim:target.id,s:target.s,chain:k===3?chain:[]});
 }
 function combat(g,p){
  const tr=g.tr,group=p.enemies;
  const bands=group.filter(m=>m.kind==='haste'&&m.hp>0);
  for(const m of group){
   m.aura=bands.some(b=>m!==b&&Math.abs(b.s-m.s)<4.1);
   const slowed=m.chill>g.time?m.slow*(m.kind==='boss'?.6:1):0;
   const rage=m.kind==='boss'&&m.hp<m.max*.5;
   if(m.ice<=g.time&&m.hp>0)m.s+=DT*m.speed*(1-slowed)*(m.aura?1.35:1)*(rage?1.53:1);
   m.pos=tr.at(m.s);
  }
  p.towers.forEach((t,i)=>{
   if(!t)return;
   t.cool=Math.max(0,t.cool-DT);
   if(!t.cool&&group.length)attack(g,p,t,tr.slots[i],i);
  });
  const next=[];
  for(const m of group){
   if(m.hp<=0){
    p.kills++;
    const coins=m.kind==='gold'?26:m.kind==='boss'?25:m.kind==='mini'?0:m.from===-1?2:0;
    p.cash+=coins;
    event(g,p.id,'kill',{s:m.s,coins,kind:m.kind,idKilled:m.id});
    if(m.kind==='split'){
     for(let i=0;i<3;i++){
      const temp={enemies:next};
      spawn(g,temp,'mini',m.wave,m.from,Math.max(0,m.s-i*.48));
     }
    }
   }else if(m.s>=tr.len){
    const hurt=Math.min(p.hp,units[m.kind].hurt);
    if(hurt<=0)continue;
    p.hp-=hurt;
    if(m.from>=0){
     const a=g.players[m.from];a.damage+=hurt;
     if(a.hp>0)a.cash+=hurt*5;
    }
    event(g,p.id,'leak',{from:m.from,hurt,kind:m.kind});
    if(!p.hp){p.deadAt=g.time;event(g,p.id,'out')}
   }else next.push(m);
  }
  p.enemies=p.hp?next:[];
 }
 function rank(g){
  const order=[...g.players].sort((a,b)=>b.hp-a.hp||(b.deadAt||0)-(a.deadAt||0)||b.damage-a.damage||b.trade-a.trade||b.kills-a.kills||a.id-b.id);
  for(let i=0;i<order.length;i++){
   const p=order[i],a=order[i-1];
   p.rank=a&&p.hp===a.hp&&p.damage===a.damage&&p.trade===a.trade&&p.kills===a.kills&&p.deadAt===a.deadAt?a.rank:i+1;
  }
  return order;
 }
 function end(g,reason){
  g.phase='end';g.reason=reason;
  const order=rank(g);g.winner=order[1].rank===1?-1:order[0].id;
 }
 // The bots see the same lanes, balances, incoming deliveries and prices as
 // humans. A strong opponent makes earlier decisions, without free currency.
 function bot(g,p){
  const ai=p.ai,r=g.rnd,t=g.time,d=g.level;
  if(t<ai.act)return;
  ai.act=t+[2.55,1.44,.85][d]*(.7+r()*.65);
  const act=(op,obj)=>issue(g,p.id,{op,...obj});
  const inFlight=incoming(g,p.id);
  if(inFlight.length&&p.cash>=returnFee(inFlight[0].pack)){
   const a=inFlight[0];
   if(a.pack>=4||g.wave>=6||a.pack>=2&&r()<[.69,.33,.17][d]||d===0&&r()<.16)act('return');
  }
  const pressure=p.enemies.reduce((s,m)=>s+(m.hp/m.max)*units[m.kind].hurt*(m.s/g.tr.len)**2,0);
  if(p.freeze<=t&&(pressure>[3.8,2.34,1.54][d]||p.enemies.some(m=>m.kind==='boss'&&m.s/g.tr.len>.61)))act('freeze');
  const available=opponents(g,p.id);
  if(!available.length)return;
  const own=p.towers.filter(Boolean);
  const defense=own.reduce((a,v)=>a+v.spent,0);
  const wave=Math.max(1,g.wave);
  const need=132+wave*[100,126,153][d]+(p.hp<10?74:0);
  const push=ai.style>.62||g.wave>=6;
  const sendNow=g.phase==='play'&&t<LAST&&t>=ai.post&&p.nextSend<=t;
  const invest=t<41&&p.income<[35,43,48][d]&&defense>=Math.min(185,t*4+100)&&pressure<2;
  const bossRun=wave>=3&&p.cool[4]<=t&&t<LAST-3&&sendNow&&pressure<4&&defense>=need*(d===2?.79:.84)&&(ai.want===4||wave>=5&&(available.some(b=>b.cash<returnFee(4))||t>85||d===2&&t>69));
  const saving=bossRun&&p.cash<220;
  if(sendNow&&p.cash>=42&&!saving&&(invest||bossRun||defense>=need*(push?.72:.9)||t>LAST-12)){
   const targets=available.map(b=>{
    const marks=g.q.filter(a=>a.to===b.id&&a.box).length;
    const score=b.hp*.6+marks*8+b.towers.filter(Boolean).length*1.33+r()*(d===2?6:17);
    return {b,score};
   }).sort((x,y)=>x.score-y.score);
   const v=targets[0].b;
   const types=v.towers.filter(Boolean).map(m=>m.type);
   let choices=[ai.want,0,1,3,2];
   if(d>0){
    if(wave>=3&&p.cash>=cargo[4].cost&&(v.cash<returnFee(4)||t>80))choices.unshift(4);
    else if(types.filter(a=>a===3||a===4).length<1)choices.unshift(1);
    else if(!types.includes(1))choices.unshift(2);
   }
   if(invest)choices.unshift(r()<.6?1:0);
   if(bossRun)choices.unshift(4);
   for(const type of choices){
    if(!act('post',{type,to:v.id})){
     ai.post=t+[10,6,4][d]*(.73+r()*.7);
     ai.want=(r()<.36&&wave>=2)?4:Math.floor(r()*4);return;
    }
   }
  }
  if(saving||p.cash<55||(invest&&t>0&&p.cash<100&&ai.post<t+2))return;
  if(defense>=need*(push?.87:1.03)&&t<LAST-10&&p.cash<180&&g.phase==='play')return;
  const types=own.map(a=>a.type);
  let type=types.length<=1?(ai.style>.5?3:1):
    !types.includes(2)?2:!types.includes(3)?3:!types.includes(4)?4:
    !types.includes(1)?1:[1,0,3,4,3,0,2][Math.floor(r()*7)];
  if(!d&&r()<.45)type=Math.floor(r()*5);
  const slots=g.tr.slots.map((s,i)=>{
   let score=0;
   for(let j=.4;j<g.tr.len;j+=.6){
    const pos=g.tr.at(j);
    if(dist(pos,s)<towers[type].range)score+=.6*(type===2&&j<g.tr.len*.5?1.27:1);
   }
   return {slot:i,score:score+r()*[24,8,2][d]};
  }).filter(a=>!p.towers[a.slot]).sort((a,b)=>b.score-a.score);
  const up=p.towers.map((a,i)=>a&&{a,i,price:statsFor(a.type,a.lvl).up,score:r()*3+(a.type===4||a.type===3?1:0)+(a.lvl===2?.5:0)})
   .filter(a=>a&&a.price&&a.price<=p.cash).sort((a,b)=>b.score-a.score);
  if(up.length&&(!slots.length||own.length>=4&&r()<[.27,.54,.75][d]))act('upgrade',{slot:up[0].i});
  else if(slots.length&&p.cash>=towers[type].cost)act('build',{slot:slots[0].slot,type});
  else if(slots.length&&pressure>3)act('build',{slot:slots[0].slot,type:0});
 }
 function step(g){
  if(g.phase==='end')return;
  g.tick++;
  if(g.phase==='plan'){
   g.time=g.tick*DT-PREP;
   for(const p of g.players)if(p.bot&&g.time<-1&&p.towers.filter(Boolean).length<3){
    if(p.ai.act>=0)p.ai.act=-PREP+g.rnd()*2;
    bot(g,p);
   }
   if(g.time>=0)start(g);
   return;
  }
  g.roundTick++;g.time=g.roundTick*DT;
  g.events=g.events.filter(e=>g.time-e.t<1.7);
  const wave=Math.min(WAVES,1+Math.floor(g.time/PERIOD));
  if(wave!==g.wave){g.wave=wave;g.next=0;event(g,-1,'wave',{wave})}
  const list=g.plan[wave-1].list;
  while(g.next<list.length&&list[g.next].t<=g.time){
   const a=list[g.next++];
   for(const p of g.players)if(p.hp>0)spawn(g,p,a.kind,wave,-1,0,a.speed);
  }
  deliver(g);
  for(const p of g.players)if(p.hp>0){
   if(g.roundTick%100===0&&g.time<=LAST+10){p.cash+=p.income;event(g,p.id,'income',{coins:p.income})}
   if(p.bot)bot(g,p);
  }
  for(const p of g.players)if(p.hp>0)combat(g,p);
  const live=g.players.filter(p=>p.hp>0);
  for(const p of g.players)if(!g.players[p.target]?.hp)p.target=opponents(g,p.id)[0]?.id??-1;
  if(live.length<=1)end(g,'survival');
  else if(g.time>=LAST&&(!g.q.length&&live.every(p=>!p.enemies.length)||g.time>=LAST+49))end(g,'points');
  else rank(g);
 }
 function view(g){
  const q=n=>Math.round(n*1000)/1000;
  return {map:g.map,phase:g.phase,wave:g.wave,time:q(g.time),level:g.level,winner:g.winner,reason:g.reason,
   plan:g.plan.map(x=>({name:x.name})),q:g.q.filter(a=>a.box),events:g.events,
   players:g.players.map(p=>{
    const {ai,enemies,towers,...data}=p;
    return {...data,towers:towers.map(t=>t&&{type:t.type,lvl:t.lvl,spent:t.spent,aim:q(t.aim)}),
     enemies:enemies.map(m=>({id:m.id,kind:m.kind,from:m.from,hp:m.hp,max:m.max,s:q(m.s),ice:q(m.ice),chill:q(m.chill),aura:m.aura}))};
   })};
 }
 return {DT,PREP,WAVES,PERIOD,LAST,LIFE,FREEZE,levels,towers,units,cargo,maps,colors,statsFor,board,random,clamp,mix,dist,make,step,issue,incoming,returnFee,returnShortage,wait,opponents,rank,start,view};
})();
if(typeof module!=='undefined')module.exports=Parcel;
