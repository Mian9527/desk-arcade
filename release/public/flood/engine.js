'use strict';
const FloodEngine=(()=>{
 const waves={6:[3,5,2,2,6,3],10:[3,4,5,2,1,3,5,6,2,3]};
 const places={dock:'老码头',farm:'东圩村',school:'小学',hospital:'医院'};
 const works={road:'修山路',wall:'筑堤',pump:'抽水',power:'抢修供电'};
 const blank=()=>({gate:0,work:'',bus:'',boat:''});
 function create(rounds=6){
  if(![6,10].includes(rounds))throw Error('时限错误');
  return {rounds,round:1,water:2,basin:0,power:true,outages:0,stock:rounds===6?3:4,
   road:false,wall:false,busy:false,people:{dock:12,farm:12,school:8,hospital:8},
   saved:0,lost:0,done:false,history:[]};
 }
 const forecast=s=>waves[s.rounds].slice(s.round-1,s.round+1);
 // In the long mission two groups are still on high ground. Their four
 // people count towards the town total but cannot board or be exposed yet.
 const assembly={dock:6,farm:8};
 const pending=(s,id)=>s.rounds===10&&s.round<assembly[id]?assembly[id]:0;
 const ready=(s,id)=>Math.max(0,s.people[id]-(pending(s,id)?4:0));
 function preview(s,p){
  const errors={},routes={bus:{},boat:{}};
  const available=Math.max(0,s.water+forecast(s)[0]-2);
  const gate=[0,1,2].includes(p.gate)?p.gate:0;
  const pool=Math.max(0,s.basin-1);
  if(gate!==p.gate||gate>available||pool+gate>4)errors.gate='分洪超过可用水量或蓄洪上限';
  const work=p.work;
  if(work!==''&&(!Object.hasOwn(works,work)||typeof work!=='string'))errors.work='未知工程';
  else if(work&&!s.stock)errors.work='建材不足';
  else if(work==='pump'&&!s.power)errors.work='水泵断电';
  else if(work&&s[work]&&work!=='power')errors.work='已完成';
  const road=s.road||work==='road',wall=s.wall||work==='wall';
  const water=Math.max(0,available-gate-(work==='pump'?2:0)),basin=pool+gate;
  const power=work==='power'||(water<(wall?8:6)&&basin<4);
  const wet={dock:true,farm:basin>=2,school:water>=4,hospital:water>=5};
  for(const id of Object.keys(places)){
   const waiting=!s.people[id]?'已撤离':!ready(s,id)?'第 '+pending(s,id)+' 轮集结':'';
   routes.bus[id]=waiting||(s.busy?'巴士返程中':id==='hospital'?(road?'':'山路塌方'):wet[id]?'道路积水':'');
   routes.boat[id]=waiting||(!wet[id]?'水深不足':'');
  }
  for(const unit of ['bus','boat']){
   const id=p[unit];
   if(id!==''&&(!Object.hasOwn(places,id)||typeof id!=='string'||routes[unit][id]))
    errors[unit]=routes[unit][id]||'目的地无效';
  }
  return {road,wall,errors,water,basin,power,routes,wet};
 }
 function step(s,p){
  const v=preview(s,p);
  if(s.done||Object.keys(v.errors).length)throw Error('指令无效');
  const {water,basin,power}=v;
  const t={...s,road:v.road,wall:v.wall,stock:s.stock-Number(!!p.work),busy:s.rounds===10&&!!p.bus,water,basin,power,people:{...s.people}};
  for(const [unit,limit] of [['bus',8],['boat',4]]){
   const id=p[unit];
   if(!id)continue;
   const n=Math.min(limit,ready(t,id));
   t.people[id]-=n;
   t.saved+=n;
  }
  // Rescue precedes exposure. Only people still on site can go missing.
  const risks={dock:water>=6,school:water>=6,farm:basin>=4,hospital:!power},missing={};
  for(const [id,risk] of Object.entries(risks)){
   if(!risk)continue;
   const n=Math.min(2,ready(t,id));
   if(n)missing[id]=n;
   t.people[id]-=n;
   t.lost+=n;
  }
  t.outages+=Number(!power);
  t.history=s.history.concat({round:s.round,plan:{gate:p.gate,work:p.work,bus:p.bus,boat:p.boat},
   water,basin,power,missing,saved:t.saved-s.saved,lost:t.lost-s.lost});
  t.done=s.round===s.rounds;
  if(!t.done)t.round++;
  return t;
 }
 function retry(s,round){
  if(!Number.isInteger(round)||round<1||round>s.history.length+1)throw Error('轮次错误');
  return s.history.slice(0,round-1).reduce((state,h)=>step(state,h.plan),create(s.rounds));
 }
 function grade(s){
  return s.saved<32?'救援未完成':s.saved<40?'救援达标':s.outages?'优秀救援':'完美救援';
 }
 return {grade,retry,create,step,preview,forecast,places,works,blank,assembly,ready,pending};
})();
if(typeof module!=='undefined')module.exports=FloodEngine;
else window.FloodEngine=FloodEngine;
