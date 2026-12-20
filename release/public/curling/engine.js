'use strict';
(function (root) {
const R=.145, START=-8, HOG=-5.9, BACK=1.83, EDGE=2.375, DT=1/90;
const ice=[
 {name:'标准冰',speed:1,curl:1,info:'标准滑速，旋行均衡'},
 {name:'镜面冰',speed:1.09,curl:.79,info:'滑程 +9%，弧线较浅，易出界'},
 {name:'雪粒冰',speed:.91,curl:1.28,info:'滑程 −9%，弧线更大，适合绕障'}
];
const roles=[
 {name:'控线手',curl:1,brush:1.75,zone:.26,info:'定点绿区宽，擦冰较短'},
 {name:'弧线手',curl:1.42,brush:2,zone:.16,info:'大弧线绕障，定点要求高'},
 {name:'追风手',curl:.79,brush:3.25,zone:.19,info:'长时间擦冰，旋行较弱'}
];
const teams=['赤隼','霜狼','极光','潮汐','山猫','雷鸟'];
const styles=['控心','清障','筑垒'];
const levels=['新秀','劲旅','大师'];
const modes={quick:['一局快赛',1,4],match:['四局对抗',4,5],league:['巡回联赛',3,4],local:['同屏双人',3,4],puzzle:['战术训练',1,1]};
const perks=['稳握 · 绿区 +5%','刷速 · 擦冰 +0.5 秒','旋腕 · 强旋弧度 +18%'];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const dist=s=>Math.hypot(s.x,s.y);
const near=s=>dist(s)<=BACK+R+1e-8;
const guard=s=>!near(s)&&s.x<0;
function score(stones,open=false){
 const order=stones.filter(s=>open||near(s)).slice().sort((a,b)=>dist(a)-dist(b));
 const first=order[0],other=first&&order.find(s=>s.t!==first.t);
 const count=order.filter(s=>!other||dist(s)<dist(other)-.0005).length;
 return {team:count?first.t:-1,points:open?Math.min(count,1):count,order};
}
function shot(a={}) {
 return {aim:clamp(+a.aim||0,-3.5,3.5),power:clamp(+a.power||60,26,100),spin:clamp(Math.round(+a.spin||0),-2,2)};
}
function config(g,team=turn(g)){
 const cpu=g.mode!=='local'&&g.mode!=='puzzle'&&team===1;
 const opponentRole=g.tour?api.Tour.clubs[g.opponent].role:g.stage%3;
 const role=roles[cpu?opponentRole:g.role],surface=ice[g.ice],p=cpu?[0,0,0]:g.skills;
 const load=cpu?0:g.tour?.fatigue[g.role]||0;
 return {friction:.27/surface.speed,curl:role.curl*surface.curl,strong:1+.18*p[2],
   zone:role.zone+.05*p[0]-.03*load,brush:role.brush+.5*p[1]-.3*load};
}
function launch(board,input,t,cfg,protect=false){
 const a=shot(input),angle=Math.atan(a.aim/-START);
 const speed=Math.sqrt(-2*START*.27)*a.power/60;
 const stones=board.map(s=>({...s,vx:0,vy:0,w:0}));
 const stone={x:START,y:0,t,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),
  w:a.spin*(Math.abs(a.spin)===2?cfg.strong:1),angle:0};
 stones.push(stone);
 return {stones,stone,cfg,input:a,time:0,brush:cfg.brush,touch:false,guarded:protect?stones.filter(s=>s.t!==t&&guard(s)):[],original:board,done:false};
}
// Fixed steps, SI units. The transverse component rotates the velocity without
// adding energy. Brushing lowers drag and limits late curl.
function step(m,sweep=false){
 if(m.done)return;
 const list=m.stones,c=m.cfg;
 m.time+=DT;m.hit=0;
 m.brushing=sweep&&m.brush>0&&!m.touch&&!m.stone.out;
 if(m.brushing)m.brush=Math.max(0,m.brush-DT);
 for(const s of list){
  if(s.out)continue;
  const speed=Math.hypot(s.vx,s.vy);
  if(speed===0)continue;
  const b=s===m.stone&&m.brushing;
  const next=Math.max(0,speed-DT*c.friction*(b?.67:1));
  const turnRate=.044*c.curl*s.w*(b?.26:1)/(.45+speed*.55);
  const d=Math.atan2(s.vy,s.vx)+DT*turnRate;
  s.angle=(s.angle||0)+DT*s.w*Math.min(speed,1)*1.9;
  s.vx=next*Math.cos(d);s.vy=next*Math.sin(d);
  s.x+=s.vx*DT;s.y+=s.vy*DT;
 }
 for(let i=0;i<list.length;i++){
  const a=list[i]; if(a.out)continue;
  for(let j=i+1;j<list.length;j++){
   const b=list[j];if(b.out)continue;
   const dx=b.x-a.x,dy=b.y-a.y;
   if(Math.abs(dx)>=2*R||Math.abs(dy)>=2*R)continue;
   const d=Math.hypot(dx,dy);if(d>=2*R)continue;
   const nx=d?dx/d:1,ny=d?dy/d:0,move=R-d/2;
   a.x-=move*nx;a.y-=move*ny;b.x+=move*nx;b.y+=move*ny;
   const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
   if(v<=0)continue;
   const impulse=.965*v;
   a.vx-=nx*impulse;a.vy-=ny*impulse;b.vx+=nx*impulse;b.vy+=ny*impulse;
   a.w*=.44;b.w*=.44;m.hit=Math.max(m.hit,v);
   if(b===m.stone){m.touch=true;m.first??={x:b.x,y:b.y,index:i};}
  }
 }
 let moving=false;
 for(const s of list){
  if(s.out)continue;
  if(!m.free&&(s.x>BACK+R||Math.abs(s.y)>=EDGE-R||s.x<START-R))s.out=true;
  else if(s.vx||s.vy)moving=true;
 }
 if(!moving||m.time>20){
  for(const s of list)if(s.x<HOG+R&&!(s===m.stone&&m.touch))s.out=true;
  m.foul=m.guarded.some(s=>s.out);
  m.result=m.foul?m.original.slice():list.filter(s=>!s.out).map(({x,y,t,angle})=>({x,y,t,angle:angle||0}));
  m.done=true;
 }
}
function simulate(board,a,t,c,protect=false,brush=0,trace=false){
 const m=launch(board,a,t,c,protect);
 return run(m,brush,trace);
}
function forecast(m){
 const stones=m.stones.map(s=>({...s}));
 return run({...m,stones,stone:stones.at(-1),guarded:m.guarded.map(s=>stones[m.stones.indexOf(s)])},0,true);
}
function run(m,brush,trace){
 if(trace)m.paths=m.stones.map(s=>[{x:s.x,y:s.y}]);
 for(let n=0;!m.done;n++){
  step(m,m.time<brush);
  if(trace&&(n%7===0||m.done))m.stones.forEach((s,i)=>{
   const p=m.paths[i],last=p[p.length-1];
   if(s.x!==last.x||s.y!==last.y)p.push({x:s.x,y:s.y});
  });
 }
 return m;
}
// A free draw's endpoint rotates rigidly with the delivery angle. Solve
// length and angle iteratively, using the same integrator as the live ice.
function draw(x,y,spin,c,brush=0){
 const len=Math.hypot(x-START,y),dir=Math.atan2(y,x-START);
 let power=60*Math.sqrt(len*c.friction/(-START*.27)),aim=0;
 for(let i=0;i<3;i++){
  const m=launch([],{aim,power,spin},0,c),s=m.stone;
  m.free=true;while(!m.done)step(m,m.time<brush);
  const r=Math.hypot(s.x-START,s.y);
  power*=Math.sqrt(len/r);
  aim=-START*Math.tan(Math.atan(aim/-START)+dir-Math.atan2(s.y,s.x-START));
 }
 return shot({aim,power,spin});
}
function strike(target,spin,c,power=76,offset=0){
 const x=target.x-2*R;
 let aim=-START*(target.y+offset)/(x-START);
 for(let i=0;i<3;i++){
  const m=launch([],{aim,spin,power},0,c);
  while(!m.done&&m.stone.x<x)step(m);
  aim+=(-START)*(target.y+offset-m.stone.y)/Math.max(.3,m.stone.x-START);
 }
 return shot({aim,spin,power});
}
function release(a,error,c){
 const miss=Math.sign(error)*Math.max(0,Math.abs(error)-c.zone);
 return shot({...a,aim:a.aim+.34*miss,power:a.power+miss*1.45});
}
function random(seed){
 let x=seed|0;
 return ()=>{x=(Math.imul(x,1664525)+1013904223)|0;return (x>>>0)/4294967296};
}
function turn(g){return g.hammer^(g.throw%2===0?1:0)}
function quota(g){return g.extra?1:modes[g.mode][2]}
function protectedTurn(g){return !g.extra&&g.throw<3&&g.mode!=='puzzle'}

const puzzles=[
 ['压住圆心','停在圆心 8 厘米内。试试点击靶心。',[],m=>!m.stone.out&&dist(m.stone)<.08],
 ['封锁中路','在大圆前立保护壶，距圆心 2.4–2.8 米，偏线小于 15 厘米。',[[0,0,0]],m=>!m.stone.out&&m.stone.x< -2.4&&m.stone.x> -2.8&&Math.abs(m.stone.y)<.15&&!m.touch],
 ['打定','清出蓝壶，红壶留在小红圈内。',[[0,0,1]],m=>m.result.length===1&&!m.stone.out&&dist(m.stone)<.61],
 ['绕过门卫','不要碰任何壶，绕过保护壶并拿到 1 分。',[[-4.05,0,1],[.32,.15,1]],m=>!m.touch&&score(m.result).team===0],
 ['一箭双雕','一次击出两只蓝壶，至少留住一只红壶。',[[-.6,0,1],[.34,-.65,1],[.72,.95,0]],m=>m.result.length>0&&m.result.every(s=>!s.t)],
 ['接力入营','推自己的前壶进小红圈，让两只红壶都得分。',[[-1.48,0,0],[.25,1.81,1]],m=>dist(m.stones[0])<.61&&score(m.result).team===0&&score(m.result).points===2]
];
const venues=['北港','雾松','星湾','极昼','白峰','天穹决赛'];
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
function create(mode='quick',opts={}){
 if(!Object.hasOwn(modes,mode))mode='quick';
 const g={mode,role:0,ice:0,style:0,level:0,seed:Math.floor(Math.random()*2**30),puzzle:0,stage:0,reads:[],
   skills:[0,0,0],table:teams.map((_,id)=>({id,wins:0,diff:0})),opponent:1};
 for(const [key,max] of Object.entries({role:2,ice:2,style:2,level:2,puzzle:5,seed:2147483647}))
  if(integer(opts[key],max))g[key]=opts[key];
 if(mode==='puzzle'){g.ice=0;g.role=1;}
 if(mode==='league'&&!opts.classic)g.tour=api.Tour.create();
 fixture(g);
 return g;
}
function fixture(g){
 g.hammer=g.mode==='league'?g.stage%2:0;
 if(g.tour)api.Tour.fixture(g);
 else if(g.mode==='league'){
  g.opponent=g.stage===5?standings(g).find(r=>r.id!==0).id:g.stage+1;
  g.ice=[0,2,1,2,0,1][g.stage];g.style=[2,0,1,2,1,0][g.opponent-1];
  if(g.stage===5)g.style=0;
 }
 g.totals=[0,0];g.history=[];g.extra=false;g.winner=-1;
 resetEnd(g);
 if(g.mode==='puzzle'){
  g.board=puzzles[g.puzzle][2].map(([x,y,t])=>({x,y,t,angle:0}));g.throw=1;
 }
}
function resetEnd(g){
 delete g.replay;
 g.board=[];g.throw=0;g.phase='aim';g.log=[];
 if(g.tour)api.Tour.reset(g);
 g.aim=draw(0,0,-1,config(g));
}
function standings(g){return g.table.slice().sort((a,b)=>b.wins-a.wins||b.diff-a.diff||a.id-b.id)}
function updateTable(g){
 if(g.tour){api.Tour.results(g);return}
 function record(a,b,d){
  g.table[d>0?a:b].wins++;
  g.table[a].diff+=d;g.table[b].diff-=d;
 }
 record(0,g.opponent,g.totals[0]-g.totals[1]);
 const rng=random(g.seed+g.stage*179);
 for(let i=1;i<=2;i++){
  const a=(g.stage+i)%5+1,b=(g.stage-i+5)%5+1;
  record(a,b,(rng()+.05*(a-b)>.5?1:-1)*(1+Math.floor(rng()*3)));
 }
}
function finish(g,m){
 if(g.phase!=='aim'||!m.done||m.stone.t!==turn(g)||m.original!==g.board)return false;
 // Keep just the pre-decision state. Training from this branch must recompute
 // the rival's reply to the new shot, not play a recording of the previous one.
 if(api.Tour.critical(g))g.replay=save(g);
 if(g.tour)api.Tour.observe(g,m);
 if(g.mode!=='puzzle')api.Tactics.record(g,m);
 g.board=m.result;g.throw++;
 if(g.mode==='puzzle'){
  g.winner=puzzles[g.puzzle][3](m)?0:1;g.phase='done';return true;
 }
 if(g.throw<quota(g)*2){g.aim=draw(0,0,-1,config(g));return true;}
 const {team,points}=score(g.board,g.extra);
 if(team>=0)g.totals[team]+=points;
 g.history.push({team,points,hammer:g.hammer,...(g.tour?{call:g.tour.call}:{})});
 if(g.tour)api.Tour.end(g,team,points);
 g.phase='end';
 if(g.history.length>=modes[g.mode][1]&&g.totals[0]!==g.totals[1]){
  g.winner=g.totals[0]>g.totals[1]?0:1;
  g.phase='done';
  if(g.mode==='league'&&g.stage<5){
   updateTable(g);
   if(g.stage<4||standings(g).findIndex(r=>!r.id)<2)g.phase='upgrade';
  }
  if(g.tour)api.Tour.close(g);
 }
 return true;
}
function advance(g,choice){
 if(g.phase==='upgrade'&&integer(choice,2)){
  if(g.tour)api.Tour.travel(g);
  g.skills[choice]++;g.stage++;fixture(g);return true;
 }
 if(g.phase!=='end')return false;
 const last=g.history.at(-1);
 if(last.team>=0)g.hammer=1-last.team;
 g.extra=g.history.length>=modes[g.mode][1];
 if(g.extra)g.hammer=1-last.hammer;
 resetEnd(g);return true;
}
function play(g,a,brush=a.brush||0){
 const m=simulate(g.board,a,turn(g),config(g),protectedTurn(g),brush);
 m.intent=a.intent;
 finish(g,m);return m;
}
function digest(text){
 let h=2166136261;
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 return (h>>>0).toString(36);
}
function save(g){
 const raw=JSON.stringify(g);
 return '1.'+digest(raw)+'.'+raw;
}
function load(data,allowReplay=true){
 try{
  if(typeof data!=='string'||data.length>150000)return null;
  const start=data.indexOf('.',2)+1,raw=data.slice(start);
  if(!data.startsWith('1.'+digest(raw)+'.'))return null;
  const g=JSON.parse(raw),arr=(v,n,check)=>Array.isArray(v)&&v.length===n&&v.every(check);
  if(typeof g.mode!=='string'||!Object.hasOwn(modes,g.mode)||!['aim','end','upgrade','done'].includes(g.phase))return null;
  for(const [key,max] of Object.entries({role:2,ice:2,style:2,level:2,puzzle:5,seed:2147483647,stage:5,opponent:5,hammer:1,throw:10}))
   if(!integer(g[key],max))return null;
  if(!g.opponent||typeof g.extra!=='boolean'||![-1,0,1].includes(g.winner)||!arr(g.skills,3,v=>integer(v,5))||
    !arr(g.totals,2,v=>integer(v,1000))||!arr(g.table,6,(r,i)=>r.id===i&&integer(r.wins,5)&&integer(Math.abs(r.diff),1000)))return null;
  if(!Array.isArray(g.history)||!g.history.every(r=>integer(r.hammer,1)&&integer(r.points,5)&&[-1,0,1].includes(r.team)))return null;
  if(!Array.isArray(g.board)||g.board.length>10||!g.board.every(s=>integer(s.t,1)&&Number.isFinite(s.x)&&s.x>=START-R&&s.x<=BACK+R&&Math.abs(s.y)<=EDGE-R&&Number.isFinite(s.y)&&Number.isFinite(s.angle)))return null;
  if(!Object.keys(shot()).every(k=>shot(g.aim)[k]===g.aim[k])||g.throw>2*quota(g)||g.phase==='aim'&&g.throw===2*quota(g))return null;
  if(g.phase!=='aim'&&g.mode!=='puzzle'&&!g.history.length)return null;
  if(g.phase==='upgrade'&&(g.mode!=='league'||g.stage>=5))return null;
  if(g.tour!==undefined&&!api.Tour.valid(g))return null;
  if(!api.Tactics.restore(g))return null;
  if(g.replay!==undefined){
   if(!allowReplay||!g.tour)return null;
   const before=load(g.replay,false);
   if(!before||!api.Tour.critical(before)||before.seed!==g.seed||before.stage!==g.stage||
      before.hammer!==g.hammer||before.throw>=g.throw||
      before.history.length!==g.history.length-Number(g.phase!=='aim'))return null;
  }
  return g;
 }catch{return null}
}
const api={ice,roles,styles,levels,teams,venues,perks,puzzles,modes,R,START,BACK,EDGE,HOG,DT,dist,near,guard,score,turn,quota,protectedTurn,config,shot,launch,step,simulate,forecast,draw,strike,release,random,create,standings,finish,advance,play,save,load};
if(typeof module==='object'&&module.exports){
 module.exports=api;
 require('./tour.js')(api);
 require('./tactics.js')(api);
}
else root.Curling=api;
})(globalThis);
