'use strict';
(function (root) {
const DT=1/120, KEY='volley.coast.v1';
const beaches=[
 ['椰风湾','苏打','试探中路，先练三触球'],
 ['贝壳港','飞鱼','爱打后排，守住底线'],
 ['粉盐滩','红鹭','二次偷袭，提前靠网'],
 ['翡翠角','藤浪','拦网积极，多用轻吊'],
 ['落日礁','烈火','强攻两翼，盯住前场'],
 ['星沙岛','极光','攻守均衡，变换落点']
];
const perks=[['踏浪','全队跑速 +9%'],['飞扑','接球范围 +10'],['重炮','强扣飞行时间 −7%']];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
const world=(s,x)=>s?1000-x:x;
const pos=(s,x,y)=>({x:world(s,x),y});
function fresh(){return {sound:true,wins:0,best:0,cups:0,tour:null}}
function tour(){return {stage:0,skills:[0,0,0],score:[0,0],server:0,reward:false}}
const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
function restore(raw){
 const d=fresh();
 try{
  const v=JSON.parse(raw);
  for(const k of ['wins','best','cups'])if(valid(v[k],999999))d[k]=v[k];
  if(typeof v.sound==='boolean')d.sound=v.sound;
  const t=v.tour;
  if(t&&valid(t.stage,beaches.length-1)&&valid(t.server,1)&&typeof t.reward==='boolean'&&
    Array.isArray(t.skills)&&t.skills.length===3&&t.skills.every(n=>valid(n,3))&&
    t.skills.reduce((a,b)=>a+b,0)===t.stage-Number(t.reward)&&
    Array.isArray(t.score)&&t.score.length===2&&t.score.every(n=>valid(n,6))&&
    (!t.reward||!t.score.some(Boolean))&&(!t.score.some(Boolean)||t.score[t.server]>0)){
   d.tour={stage:t.stage,skills:t.skills,score:t.score,server:t.server,reward:t.reward};
  }
 }catch{}
 return d;
}
function save(storage,data){
 try{storage.setItem(KEY,JSON.stringify(data));return true}catch{return false}
}
function train(t,i){
 if(!t?.reward||!valid(i,2)||t.skills[i]>=3)return false;
 t.skills[i]++; t.reward=false;return true;
}
function random(g){
 g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;
 return g.seed/4294967296;
}
function start(mode='quick',t=null,seed=Date.now()){
 const profile=mode==='tour'&&t&&!t.reward?t:tour();
 const g={mode,seed,stage:profile.stage,skills:profile.skills.slice(),score:profile.score.slice(),
  server:profile.server,goal:mode==='tour'?7:5,events:[],time:0,points:0,longest:0,
  selected:[0,0],aim:[pos(1,125,310),pos(0,125,90)],winner:null,stats:[0,0,0],serial:0};
 ready(g);return g;
}
function ready(g){
 g.phase='serve';g.age=0;g.hits=0;g.shade=[200,200];
 // Rotate the receiving formation. A line drive can exploit the uncovered corner.
 const flip=(g.score[0]+g.score[1])%2===1;
 g.teams=[0,1].map(s=>[0,1].map(i=>{
  const server=s===g.server;
  const deep=flip?144:256;
  const place=server?i?pos(s,367,150):pos(s,16,245):pos(s,i?346:142,i?400-deep:deep);
  return {...place,s,i,face:s?-1:1,move:0,walk:0,jump:0,pose:'',anim:0};
 }));
 g.selected[g.server]=0;
 g.ball={...pos(g.server,48,245),h:62,kind:'ready',side:g.server};
 g.serveDelay=1.45+random(g)*.6;
 g.waitRelease=[false,false];
}
function restart(g){return start(g.mode,{stage:g.stage,skills:g.skills,score:[0,0],server:0},g.seed+1)}
// Called exactly once for each point, including the last.
function checkpoint(d,g){
 d.best=Math.max(g.longest,d.best);
 if(g.winner===0&&g.mode!=='duo')d.wins++;
 if(g.mode!=='tour')return;
 const t=d.tour={...tour(),stage:g.stage,skills:g.skills.slice()};
 if(g.winner===null){t.score=g.score.slice();t.server=g.server}
 if(g.winner===0){
  if(++t.stage===beaches.length){d.cups++;d.tour=null}
  else t.reward=true;
 }
}
const power=g=>1-Math.abs((g.age*1.12)%2-1);
const cpu=(g,s)=>s===1&&g.mode!=='duo';
const skill=(g,s,i)=>s?0:g.skills[i];
const manual=(g,p)=>!cpu(g,p.s)&&g.selected[p.s]===p.i;
const tempo=g=>g.stage*.07+(g.mode==='quick'?.04:0);
function award(g,s,why){
 g.score[s]++;g.server=s;g.phase='point';g.age=0;g.points++;
 g.longest=Math.max(g.longest,g.hits);
 if(g.score[s]===g.goal){g.winner=s;g.phase='end'}
 g.reason=why;g.events.push({type:'point',s,why});
}
function nearest(team,target){
 return dist(team[0],target)<dist(team[1],target)?0:1;
}
function aimAI(g,s,kind){
 const opponent=g.teams[1-s];
 const r=random(g);
 let x=kind==='drop'?405:kind==='serve'||g.stage===1?88:65+random(g)*165;
 let y=r<.5?48:352;
 if(random(g)<.53+tempo(g)){
  let best=-1;
  for(const yy of [44,356]){
   const gap=Math.min(...opponent.map(p=>dist(p,pos(1-s,x,yy))))+random(g)*78;
   if(gap>best){best=gap;y=yy}
  }
 }
 if(random(g)<.47-tempo(g))y=110+random(g)*180;
 return pos(1-s,x,y);
}
function animate(p,kind){
 p.pose=kind;p.anim=.36;
 if(!p.jump&&['smash','block','serve','drop','strike'].includes(kind))p.jump=.41;
}
const fatigue=g=>clamp((g.hits-5)/15,0,1);
function launch(g,p,kind,to,duration,arc,h,quality=false){
 const s=p.s,build=kind==='pass'||kind==='set';
 const side=build?s:1-s;
 const from=g.ball;
 const id=build?1-p.i:nearest(g.teams[side],to);
 const rush=kind==='smash'||kind==='block'||kind==='strike';
 if(!build&&kind!=='block')g.shade[side]=clamp(200+(to.y-200)*.52,115,285);
 g.ball={x:from.x,y:from.y,h,origin:{x:from.x,y:from.y,h},to,duration,arc,t:0,
  from:s,side,id,kind,build,rush,quality,serial:++g.serial,
  reaction:cpu(g,side)?.245-tempo(g)*.36+random(g)*.08:.075,
  cover:random(g)<(g.stage===3?.96:.52+tempo(g)),crossed:false};
 animate(p,kind);
 g.hits++;
 if(s===0){
  if(build)g.stats[0]++;
  if(kind==='smash')g.stats[1]++;
  if(kind==='block')g.stats[2]++;
 }
 g.events.push({type:'hit',kind,s,x:from.x,y:from.y,h,quality});
}
function serve(g,input){
 const s=g.server,ai=cpu(g,s),p=g.teams[s][0];
 const fast=ai?random(g)<.6+tempo(g):input.attack;
 const strong=fast&&(ai?random(g)<.3+tempo(g):power(g)>=.76);
 const to=ai?aimAI(g,s,'serve'):g.aim[s];
 g.phase='live';g.age=0;
 launch(g,p,'serve',{...to},strong?.85:fast?1.29:1.56,130,107,strong);
}
function attack(g,p,kind){
 const s=p.s,ai=cpu(g,s);
 let to=ai?aimAI(g,s,kind):{...g.aim[s]};
 if(kind==='drop')to.x=world(1-s,399);
 if(kind==='block')to=pos(1-s,202,p.y<200?356:44);
 const level=ai?tempo(g):0;
 let speed=1-.07*skill(g,s,2);
 if(ai)speed=1.17-level*.49;
 const spec={
  smash:[.51*speed,32,158],strike:[.98,101,106],drop:[.81,84,145],block:[.53,46,132]
 }[kind];
 launch(g,p,kind,to,...spec);
}
function touch(g,p,input){
 const b=g.ball,s=p.s,hand=manual(g,p);
 if(b.kind==='set'){
  const tip=hand?!input.attack:cpu(g,s)&&random(g)<.19;
  attack(g,p,tip?'drop':'smash');return;
 }
 if((hand&&input.attack&&!input.pass)||(cpu(g,s)&&b.kind==='pass'&&random(g)<(g.stage===2?.52:.09))){
  attack(g,p,'strike');return;
 }
 const other=g.teams[s][1-p.i];
 const set=b.kind==='pass';
 // Allow a long recovery run after a deep dig.
 const to=pos(s,set?427:300,clamp(other.y,78,322));
 launch(g,p,set?'set':'pass',to,set?1.18:1.05,set?167:132,set?95:61);
}
function move(p,to,speed){
 const d=dist(p,to);
 p.move=d>3?1:0;
 if(!p.move)return;
 const f=Math.min(1,speed*DT/d);
 p.walk+=DT*17;
 p.x+=f*(to.x-p.x);p.y+=f*(to.y-p.y);
 p.x=world(p.s,clamp(world(p.s,p.x),10,480));p.y=clamp(p.y,8,392);
}
function formation(g,p){
 const b=g.ball,s=p.s;
 if(b.side===s){
  if(p.i===b.id)return b.to;
  if(b.build)return pos(s,b.kind==='pass'?420:244,clamp(p.y,70,330));
  return pos(s,world(s,b.to.x)>250?155:382,b.to.y<200?280:120);
 }
 const other=g.teams[s][1-p.i];
 const front=world(s,p.x)>world(s,other.x)||(p.x===other.x&&p.i===1);
 return front?pos(s,457,b.kind==='set'?b.to.y:200):pos(s,135,g.shade[s]);
}
function players(g,inputs){
 const b=g.ball;
 for(const team of g.teams){
  for(const p of team){
   const s=p.s,c=inputs[s],hand=manual(g,p);
   const steer=hand&&(!b.build||s!==b.side)&&(c.x||c.y||c.move);
   let to=formation(g,p);
   let speed=(cpu(g,s)?308+tempo(g)*228:364)*(1+.09*skill(g,s,0));
   if(steer){
    to=c.move||{x:p.x+(c.x||0)*100,y:p.y+(c.y||0)*100};
    speed*=1.28;
   }else if(s===b.side&&!b.build){
    if(b.t<b.reaction+fatigue(g)*.23)speed=0;
    speed*=(1-fatigue(g)*.86)*(hand?.64:.87);
   }
   move(p,to,speed);
   if(s===b.side&&p.i===b.id&&b.kind==='set'&&b.duration-b.t<.48&&b.duration-b.t>.42&&!p.jump&&dist(p,to)<130)p.jump=.4;
  }
 }
}
function flight(g,inputs){
 const b=g.ball;
 b.t+=DT;
 const f=Math.min(1,b.t/b.duration),a=b.origin;
 b.x=a.x+(b.to.x-a.x)*f;b.y=a.y+(b.to.y-a.y)*f;
 b.h=(1-f)*(a.h+4*b.arc*f);
 const s=b.side,team=g.teams[s],input=inputs[s];
 if(!b.build&&!b.crossed&&world(s,b.x)<=500){
  b.crossed=true;
  if(b.h<91){award(g,s,'触网');return}
  if(b.kind==='smash'||b.kind==='strike'){
   const block=team.find(p=>world(s,p.x)>=408&&Math.abs(p.y-b.y)<(manual(g,p)?79:57)&&
    (manual(g,p)?input.attack:!cpu(g,s)||b.cover));
   if(block){
    b.x=world(s,487);
    attack(g,block,'block');return;
   }
  }
 }
 // The last segment is the catch window. The setter can only feed the other hitter.
 const threshold=b.kind==='set'?.79:b.kind==='pass'?.865:b.kind==='smash'?.87:.90;
 if(f>=threshold){
  const eligible=b.build?[team[b.id]]:[team[b.id],team[1-b.id]];
  for(const p of eligible){
   if(manual(g,p)&&!(input.attack||input.pass))continue;
   const reach=(b.build?100:(cpu(g,s)?61+tempo(g)*32:76)*(1-.75*fatigue(g)))+skill(g,s,1)*10;
   if(dist(p,b.to)<=reach&&dist(p,b)<=reach+12){
    touch(g,p,input);return;
   }
  }
 }
 if(f>=1)award(g,1-s,b.kind==='block'?'拦回落地':b.build?'配合失误':b.kind==='serve'?'发球得分':'界内落地');
}
function tick(g,inputs=[]){
 if(g.phase==='end')return;
 const controls=[inputs[0]||{},inputs[1]||{}];
 g.time+=DT;g.age+=DT;
 for(const team of g.teams)for(const p of team){
  p.anim=Math.max(0,p.anim-DT);p.jump=Math.max(0,p.jump-DT);
 }
 if(g.phase==='point'){
  if(g.age>=1.46){
   ready(g);
   g.waitRelease=controls.map(c=>!!(c.pass||c.attack));
  }
  return;
 }
 for(let s=0;s<2;s++){
  const c=controls[s];
  if(cpu(g,s))continue;
  if(c.swap&&(g.phase==='live'||s!==g.server))g.selected[s]=1-g.selected[s];
  const aim=g.aim[s];
  if(c.aim){aim.x=c.aim.x;aim.y=c.aim.y}
  else if(g.phase==='serve'||(g.ball.build&&g.ball.side===s)){
   aim.x+=(c.x||0)*345*DT;aim.y+=(c.y||0)*345*DT;
  }
  aim.x=world(1-s,clamp(world(1-s,aim.x),33,392));aim.y=clamp(aim.y,29,371);
  if(!c.pass&&!c.attack)g.waitRelease[s]=false;
 }
 if(g.phase==='serve'){
  const s=g.server,c=controls[s];
  if(cpu(g,s)?g.age>g.serveDelay:!g.waitRelease[s]&&(c.pass||c.attack))serve(g,c);
 }else{
  players(g,controls);
  flight(g,controls);
 }
}
const api={DT,KEY,beaches,perks,fresh,tour,restore,save,train,start,restart,checkpoint,tick,power,world,manual,fatigue};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.Volley=api;
})(globalThis);
