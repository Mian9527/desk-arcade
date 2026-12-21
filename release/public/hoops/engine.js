'use strict';
const Hoops=(()=>{
 const ARC=365, DT=1/60;
 // Ratings in order: shooting, pace, reach.
 const teams=[
  ['汽水社','夏禾','柏舟',[3,3,1],[1,2,4],'外投内抢'],
  ['风速队','飞鱼','乔鹿',[2,4,1],[2,3,2],'快切突分'],
  ['远帆队','钟屿','阿澈',[4,2,1],[3,1,3],'双枪远射'],
  ['石阶队','孟梧','大砾',[2,2,2],[1,1,4],'石阶巷'],
  ['快邮队','北北','连峰',[2,4,1],[2,3,2],'邮局坡'],
  ['高塔队','左杉','岑野',[2,2,3],[2,2,4],'水塔公园'],
  ['电台队','阿频','周澜',[4,3,1],[3,2,3],'电台天台'],
  ['港湾队','晴川','陆桥',[4,4,2],[3,3,4],'灯港码头']
 ];
 const perks=['准星','快步','制空'];
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 const dist=(p,q={x:0,y:0})=>Math.hypot(p.x-q.x,p.y-q.y);
 const side=i=>i>>1;
 const mate=i=>i^1;
 const sign=x=>x<0?-1:1;
 function random(g){
  g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;
  return g.seed/4294967296;
 }
 function create({team=0,stage=-1,boost=[0,0,0],seed=Date.now()}={}){
  const s=stage<0?5:0;
  const g={team,stage,boost:boost.slice(),seed:seed>>>0,time:0,target:s?7:11,score:[s,s],winner:-1,
   stats:[[0,0,0,0,0],[0,0,0,0,0]],players:[],opponent:stage<0?3+(seed>>>0)%4:3+stage,
   clock:16,live:0,owner:0,turn:0,control:0,clear:false,charge:0,aim:false,
   ball:null,order:'',orderTime:0,catchTime:0,decision:0,freeze:0,announce:'',notice:0,event:0,sound:''};
  for(let i=0;i<4;i++){
   const t=teams[i<2?team:g.opponent], [shot,speed,height]=t[3+i%2].map((v,j)=>v+(i<2?boost[j]*.65:0));
   g.players.push({id:i,name:t[1+i%2],shot,speed,height,x:0,y:0,vx:0,vy:0,
    jump:0,lock:0,burst:0,rest:0,swipe:0,reach:0,daze:0});
  }
  check(g,0,'我方开球','start');
  return g;
 }
 function announce(g,text,sound='tap',time=1.15){
  g.announce=text;g.notice=time;g.sound=sound;g.event++;
 }
 function check(g,t,text,sound){
  g.turn=t;g.owner=t*2;g.control=0;g.charge=0;g.aim=false;g.ball=null;
  if(g.duo)g.away=2;
  g.clear=false;g.clock=16;g.live=0;g.freeze=1.05;g.order='';g.orderTime=0;g.catchTime=0;
  // Perimeter teams can pull up early, especially when chasing a lead.
  g.decision=t&&g.opponent>=6&&(g.score[0]>g.score[1]||g.stats[1][1]%2===0)?.17:1.3;
  const dir=random(g)<.5?-1:1;
  for(const p of g.players){
   const attack=side(p.id)===t, wing=p.id%2;
   Object.assign(p,{x:wing?dir*320:0,y:wing?225:425,vx:0,vy:0,jump:0,lock:0,burst:0,rest:0,swipe:0,reach:0,daze:0});
   if(!attack){p.x*=.75;p.y-=135}
  }
  announce(g,text,sound,1.45);
 }
 const ideal=p=>dist(p)<110?.46:.64;
 const lift=p=>Math.sin(Math.PI*p.jump/.68);
 function nearest(g,t,pos){
  const a=g.players[2*t], b=g.players[2*t+1];
  return dist(a,pos)<dist(b,pos)?a:b;
 }
 function take(g,p,reason){
  const t=side(p.id),flip=t!==g.turn;
  if(flip||reason==='篮板')g.clock=16;
  if(flip)g.clear=true;
  g.owner=p.id;g.turn=t;g.ball=null;g.aim=false;g.charge=0;g.live=0;
  g.order=reason==='接球'?'cut':'';g.orderTime=g.order?1.65:0;
  g.catchTime=reason==='接球'?.85:0;g.decision=.56+random(g)*.76;
  g.control=t===0?p.id:nearest(g,0,p).id;
  if(g.duo)g.away=t===1?p.id:nearest(g,1,p).id;
  if(g.clear&&dist(p)>=ARC)g.clear=false;
  if(reason==='篮板')g.stats[t][2]++;
  if(reason==='抢断')g.stats[t][3]++;
  announce(g,(t?'对方':'我方')+reason+(g.clear?' · 先出线':''),reason==='接球'?'catch':'turn',.88);
 }
 function jump(p){p.jump=.68;p.lock=.86}
 function pass(g){
  const p=g.players[g.owner], q=g.players[mate(p.id)];
  g.ball={type:'pass',from:p.id,x:p.x,y:p.y,age:0,duration:clamp(dist(p,q)/1020,.16,.62)};
  g.aim=false;g.charge=0;g.owner=-1;g.order='cut';g.orderTime=1.6;
  if(!g.turn)g.control=q.id;
  else if(g.duo)g.away=q.id;
  announce(g,'传切','pass',.48);
 }
 function shoot(g,quality){
  const p=g.players[g.owner], d=dist(p),value=d>=ARC?3:2;
  const foe=nearest(g,1-g.turn,p),gap=dist(p,foe);
  const contest=clamp((126-gap)/94,0,1)*(foe.daze>0||foe.jump>0&&foe.jump<.26?.14:1);
  const close=d<110;
  let odds=(close?.86:value===3?.48:.64)+.052*p.shot+.07*(g.catchTime>0)
    -.4*contest-.48*(1-quality)-Math.max(0,d-435)*.0018;
  if(quality>.93&&contest<.17&&d<445)odds=1;
  if(g.turn&&!g.duo)odds-=.12-.025*Math.max(0,g.stage);
  g.stats[g.turn][1]++;
  g.ball={type:'shot',from:p.id,x:p.x,y:p.y,duration:.54+d*.00085,age:0,value,
   good:random(g)<clamp(odds,.04,1),quality};
  jump(p);g.owner=-1;g.charge=0;g.aim=false;g.order='';g.orderTime=0;
  if(!g.turn)g.control=mate(p.id);
  else if(g.duo)g.away=mate(p.id);
  announce(g,(g.turn?'对手':quality>.93?'完美释放':quality>.65?'稳稳出手':'节奏偏差')+
   ' · '+(contest>.5?'强干扰':close?'上篮':value===3?'三分':'中投'),'shoot',.8);
 }
 function command(g,key,team=0){
  if(g.winner!==-1||g.freeze>0)return;
  const control=team&&g.duo?'away':'control';
  const p=g.players[g[control]], hold=g.owner===p.id;
  if(key==='up'){
   if(hold&&g.aim){
    if(g.charge<.17){
     g.aim=false;g.charge=0;
     const f=nearest(g,1-team,p);
     if(dist(p,f)<123&&!f.lock&&!f.daze){jump(f);announce(g,'骗起防守！','fake')}
     else announce(g,'假投','fake',.56);
    }else shoot(g,clamp(1-(Math.abs(g.charge-ideal(p))-.04)/(.39+.022*p.shot),0,1));
   }
   return;
  }
  if(key==='pass'&&!hold&&(g.turn!==team||g.ball&&g.ball.type!=='pass')){
   g[control]=mate(p.id);return;
  }
  if(p.daze||p.lock||p.jump)return;
  if(key==='dash'&&!p.rest&&!g.aim){
   p.burst=.22;p.rest=1.52;announce(g,'加速','rush',.35);
  }
  if(hold){
   if(key==='shot'&&!g.aim){
    if(g.clear){announce(g,'先带球或传到弧线外','turn');return}
    g.aim=true;g.charge=0;
   }
   if(key==='pass')pass(g);
   if(key==='pick'){
    g.order='screen';g.orderTime=2.6;announce(g,'挡拆 · 绕过队友','pass');
   }
  }else if(key==='shot'){
   jump(p);announce(g,g.ball?.type==='loose'?'争板':'起跳','rush',.36);
  }else if(key==='pick'&&g.turn!==team&&!p.swipe){
   p.swipe=1.18;p.reach=.23;
   const q=g.players[g.owner];
   if(q&&dist(p,q)<65+3*p.height&&!q.burst&&!g.aim){
    q.daze=.35;take(g,p,'抢断');
   }else{p.daze=.29;announce(g,'扑空','fake',.48)}
  }
 }
 function move(p,x,y,factor){
  const len=Math.max(1,Math.hypot(x,y)), v=(163+14*p.speed)*factor*(p.burst?1.96:1)*(p.daze?.06:p.jump?.16:1);
  p.vx=x/len*v;p.vy=y/len*v;
  p.x+=p.vx*DT;p.y+=p.vy*DT;
 }
 function seek(p,x,y,factor){
  const dx=x-p.x,dy=y-p.y;
  move(p,dx,dy,factor*Math.min(1,Math.hypot(dx,dy)/22));
 }
 function defend(g,p,q){
  const active=q.id===g.owner, d=dist(q)||1;
  const gap=active?(g.turn&&!g.duo||g.live>2.2?46:72):95;
  const rate=g.duo?.75:g.turn?.81:.69+Math.max(0,g.stage)*.04;
  seek(p,q.x*(1-gap/d),q.y*(1-gap/d),rate);
  if(!active||p.lock||p.daze||g.clear)return;
  if(g.aim&&g.charge>.36&&dist(p,q)<86&&random(g)<(g.duo?.04:g.turn?.06:.028))jump(p);
  if(!g.aim&&(!g.turn||g.duo)&&dist(p,q)<55&&g.live>2.2&&!p.swipe&&!q.burst){
   p.swipe=1.5;p.reach=.2;
   if(random(g)<.32){q.daze=.25;take(g,p,'抢断')}else p.daze=.32;
  }
 }
 function offense(g,p,q){
  if(p.id===q.id){
   const threat=nearest(g,0,p), gap=dist(p,threat), d=dist(p);
   if(g.clear){seek(p,p.x+sign(p.x)*100,490,1);return}
   if(g.aim){move(p,0,0,0);if(g.charge>=ideal(p)+.04)shoot(g,.62+random(g)*.36);return}
   const wing=g.players[mate(p.id)];
   if(!p.lock&&(g.decision<=0||g.clock<1)){
    g.decision=.72+random(g)*.52;
    if(g.clock>3&&gap<100&&dist(wing,nearest(g,0,wing))>92&&random(g)<.72){pass(g);return}
    if(d<125||g.clock<3||d<440&&(gap>108||d>=ARC&&p.shot>=3||g.live>3.3)){
     g.aim=true;g.charge=0;return;
    }
    if(gap<114&&!p.rest){p.burst=.21;p.rest=2}
   }
   seek(p,gap<130&&d>100?sign(p.x-threat.x)*175:0,40,.88);return;
  }
  const dir=sign(p.x||-q.x);
  if(g.clear){seek(p,dir*340,265,1);return}
  if(g.order==='screen'){
   const f=nearest(g,1-g.turn,q);
   seek(p,q.x+dir*44,q.y-55,1.32);
   if(dist(p,f)<64||dist(p,q)<76||g.orderTime<1){
    f.daze=dist(p,f)<85?.76:f.daze;
    g.order='roll';g.orderTime=1.85;announce(g,'顺下 · 传球！','catch',.8);
   }
  }else if(g.orderTime>0||g.turn&&!g.duo&&Math.sin(g.time*1.9)>0){
   seek(p,dir*54,44,1);
  }else{
   const spread=dir*q.x>95?-dir:dir;
   seek(p,spread*(p.shot>2?354:272),p.shot>2?162:120,.89);
  }
 }
 function loose(g,x,y,from,blocked){
  const a=random(g)*2.65+.24,r=92+random(g)*74;
  g.ball={type:'loose',from,x,y,tx:clamp(x+Math.cos(a)*r,-460,460),ty:clamp(y+Math.sin(a)*r,-48,556),age:0,duration:blocked?.42:.63};
  announce(g,blocked?'封盖！':'打铁 · 抢篮板',blocked?'block':'rim',.75);
 }
 function flight(g){
  const b=g.ball; b.age+=DT;
  const t=b.age/b.duration, p=g.players[b.from];
  if(b.type==='pass'){
   const q=g.players[mate(p.id)], defender=nearest(g,1-g.turn,position(g));
   if(t>.14&&t<.91&&!defender.daze&&dist(defender,position(g))<(defender.jump?48:22)){
    take(g,defender,'抢断');return;
   }
   if(t>=1)take(g,q,'接球');
  }else if(b.type==='shot'){
   for(const f of g.players){
    if(side(f.id)!==g.turn&&b.age<.205&&f.jump>.22&&f.jump<.67&&dist(f,b)<65+f.height*7){
     g.stats[1-g.turn][4]++;loose(g,b.x,b.y,p.id,true);return;
    }
   }
   if(t<1)return;
   if(!b.good){loose(g,0,0,p.id,false);return}
   const team=g.turn;
   g.stats[team][0]++;g.score[team]+=b.value;
   const msg=(team?'对方':'我方')+' +'+b.value+'  '+(b.value===3?'远投命中':'进球！');
   if(g.score[team]>=g.target){
    g.winner=team;g.ball=null;announce(g,msg,team?'lose':'win');return;
   }
   check(g,1-team,msg,'score');
  }else if(t>.72){
   const pos=position(g);
   let best=null,min=Infinity;
   for(const f of g.players){
    const delta=dist(f,pos)-6*f.height-40*lift(f);
    if(delta<min&&delta<42&&(t>=1||lift(f)>.42)){min=delta;best=f}
   }
   if(best)take(g,best,'篮板');
  }
 }
 function position(g){
  const b=g.ball;
  if(!b){
   const p=g.players[g.owner];
   return p?{x:p.x+sign(-p.x)*23,y:p.y,z:g.aim?78+20*Math.min(1,g.charge/ideal(p)):12+36*Math.abs(Math.sin(g.time*9))}:{x:0,y:0,z:94};
  }
  const t=Math.min(1,b.age/b.duration), end=b.type==='pass'?g.players[mate(b.from)]:b.type==='shot'?{x:0,y:0}:{x:b.tx,y:b.ty};
  return {x:b.x+(end.x-b.x)*t,y:b.y+(end.y-b.y)*t,
   z:b.type==='pass'?54+18*Math.sin(t*Math.PI):b.type==='shot'?100+t*8+Math.sin(t*Math.PI)*107:
    11+97*(1-t)+42*Math.sin(t*Math.PI)+Math.abs(Math.sin(Math.max(0,b.age-b.duration)*11))*18};
 }
 function step(g,input={},away={}){
  if(g.winner!==-1)return;
  g.time+=DT;g.notice=Math.max(0,g.notice-DT);
  if(g.freeze>0){g.freeze=Math.max(0,g.freeze-DT);return}
  if(!g.ball||g.ball.type==='pass'){
   g.clock-=DT;
   if(g.clock<=0){check(g,1-g.turn,'16 秒违例 · 换权','turn');return}
  }
  g.live+=DT;g.decision-=DT;g.orderTime=Math.max(0,g.orderTime-DT);g.catchTime=Math.max(0,g.catchTime-DT);
  if(!g.orderTime)g.order='';
  if(g.aim)g.charge+=DT;
  for(const p of g.players){
   for(const k of ['jump','lock','burst','rest','swipe','reach','daze'])p[k]=Math.max(0,p[k]-DT);
   const q=g.players[g.owner];
   if(p.id===g.control)move(p,input.x||0,input.y||0,g.aim&&!g.turn?.13:1);
   else if(g.duo&&p.id===g.away)move(p,away.x||0,away.y||0,g.aim&&g.turn?.13:1);
   else if(!q){
    const b=g.ball;
    if(b.type==='pass'){
     if(p.id===b.from)seek(p,sign(p.x)*50,45,1);
     else if(p.id===mate(b.from))move(p,0,0,0);
     else defend(g,p,g.players[mate(b.from)]);
    }else{
     const x=b.type==='loose'?b.tx:sign(p.x)*59,y=b.type==='loose'?b.ty:64;
     seek(p,x,y,.83);
     if(b.type==='loose'&&b.age>.25&&!p.lock&&dist(p,{x,y})<85&&random(g)<.06)jump(p);
    }
   }else if(side(p.id)===g.turn)offense(g,p,q);
   else{
    const mark=g.duo?g.players[p.id^2]:g.turn?(dist(g.players[g.control],q)>dist(p,q)+75?q:g.players[mate(q.id)]):g.players[p.id-2];
    defend(g,p,mark);
   }
  }
  for(const p of g.players){
   for(const q of g.players){
    if(p.id>=q.id||p.jump||q.jump||p.burst||q.burst)continue;
    const d=dist(p,q);
    if(d>=46)continue;
    const a=Math.atan2(q.y-p.y,q.x-p.x),r=(46-d)*.5;
    p.x-=Math.cos(a)*r;p.y-=Math.sin(a)*r;q.x+=Math.cos(a)*r;q.y+=Math.sin(a)*r;
   }
  }
  for(const p of g.players){p.x=clamp(p.x,-475,475);p.y=clamp(p.y,-60,580)}
  if(g.clear&&g.owner!==-1&&dist(g.players[g.owner])>=ARC){g.clear=false;announce(g,'已出线 · 可进攻','catch')}
  if(g.aim&&(!g.turn||g.duo)&&g.charge>1.18)command(g,'up',g.turn);
  if(g.ball)flight(g);
 }
 const KEY='hoops.league.v1';
 const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
 function valid(g){
  if(!g||!int(g.stage,0,4)||!int(g.team,0,2)||g.opponent!==3+g.stage||g.target!==11||
   !int(g.seed,0,4294967295)||!['','screen','cut','roll'].includes(g.order)||g.order==='screen'&&(g.turn||g.owner<0)||
   g.aim&&(g.clear||g.owner<0)||g.time<0||g.freeze<0||g.freeze>1.1||g.charge<0||g.charge>1.2||
   !Array.isArray(g.boost)||g.boost.length!==3||!g.boost.every(n=>int(n,0,4))||g.boost.reduce((a,b)=>a+b,0)!==g.stage)return false;
  function matches(v,m){
   if(Array.isArray(m))return Array.isArray(v)&&v.length===m.length&&m.every((a,i)=>matches(v[i],a));
   if(m&&typeof m==='object')return !!v&&Object.keys(m).every(k=>matches(v[k],m[k]));
   if(typeof m==='number')return Number.isFinite(v);
   return typeof v===typeof m;
  }
  const template=create(g),b=g.ball;
  if(!matches({...g,ball:null},template)||!int(g.turn,0,1)||!int(g.owner,-1,3)||!int(g.control,0,1)||
    !int(g.winner,-1,1)||!(g.clock>0&&g.clock<=16)||!g.score.every(s=>int(s,0,13))||
    g.score.some((s,i)=>(s>=11)!==(i===g.winner))||!g.stats.flat().every(n=>int(n,0,999999))||
    !g.players.every((p,i)=>p.id===i&&Math.abs(p.x)<=475&&p.y>=-60&&p.y<=580&&
     ['jump','lock','rest','burst','daze','reach','swipe'].every(k=>p[k]>=0&&p[k]<=2)&&
     ['name','speed','height','shot'].every(k=>p[k]===template.players[i][k])))return false;
  if(g.owner!==-1)return b===null&&g.turn===side(g.owner)&&g.winner===-1&&(g.turn===1||g.control===g.owner);
  if(g.winner!==-1)return b===null;
  return !!b&&int(b.from,0,3)&&side(b.from)===g.turn&&['shot','loose','pass'].includes(b.type)&&
   matches(b,{x:0,y:0,duration:0,age:0})&&b.duration>0&&b.duration<=1.3&&b.age>=0&&
   (b.type!=='shot'||[2,3].includes(b.value)&&typeof b.good==='boolean')&&
   (b.type!=='loose'||matches(b,{tx:0,ty:0})&&Math.abs(b.tx)<=460&&b.ty>=-48&&b.ty<=556);
 }
 function load(store){
  try{
   const raw=store.getItem(KEY);
   if(raw===null)return {};
   const g=JSON.parse(raw);
   if(!valid(g))return {error:'联赛存档损坏，可重新开赛'};
   return {game:g};
  }catch{return {error:'联赛存档不可读，可重新开赛'}}
 }
 function save(store,g){
  try{if(!valid(g))return false;store.setItem(KEY,JSON.stringify(g));return true}catch{return false}
 }
 function next(g,i){
  if(g.winner!==0||g.stage<0||g.stage>=4||!int(i,0,2))return null;
  const boost=g.boost.slice();boost[i]++;
  return create({team:g.team,stage:g.stage+1,boost,seed:g.seed});
 }
 return {teams,perks,create,dist,ideal,lift,step,command,position,save,load,valid,next,ARC,DT};
})();
if(typeof module!=='undefined')module.exports=Hoops;
