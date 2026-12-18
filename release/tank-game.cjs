'use strict';
const U=require('./public/tanks/world.js');
const {T,M,N,W,H,DT,R,idx,center,dist,angle,team,clamp,solid,move,obstacle}=U;
const PI=Math.PI,TAU=2*PI;
const input=()=>({x:0,y:0,a:0,shoot:false,auto:false,dash:false});
function player(i,p){
  const pos=U.spawn(i),a=angle(pos,{x:W/2,y:H/2});
  return {i,name:p?.name||U.bots[i],bot:!p,offline:!!p?.offline,...pos,a,dir:a,hp:100,kills:0,deaths:0,damage:0,points:0,
    vx:0,vy:0,reload:0,respawn:0,iframe:1.5,swift:0,boost:0,dash:0,cd:0,shield:0,shell:0,power:0,buff:0,hidden:false,reveal:0,
    spree:0,top:0,ai:{delay:0,turn:0,side:i%2?1:-1,move:input(),plan:[],goal:-1}};
}
function create(opts,players,seed=Date.now()){
  const g={map:opts.map,mode:opts.mode,difficulty:opts.difficulty,seed:seed>>>0||223,tiles:U.layout(opts.map),phase:'ready',tick:0,
    countdown:3,time:90,players:[0,1,2,3].map(i=>player(i,players[i])),shots:[],drops:[],events:[],serial:0,revision:0,
    ttl:4,teamPoints:[0,0,0,0],winner:-1,rank:[],overtime:false,elapsed:0};
  for(const x of [6,17])for(const y of [3,10]){
    const cell=freeItemCell(g,{x:T*(x+.5),y:T*(y+.5)});
    if(cell!==-1)item(g,cell,(x+y)%2?1:2);
  }
  return g;
}
function rand(g){
  let x=g.seed;x^=x<<13;x^=x>>>17;x^=x<<5;g.seed=x>>>0;
  return g.seed/4294967296;
}
function event(g,type,o,detail={}){
  g.events.push({id:++g.serial,type,x:Math.round(o.x),y:Math.round(o.y),...detail});
}
function freeItemCell(g,o){
  let best=-1,min=1e6;
  for(let i=0;i<g.tiles.length;i++){
    if(g.tiles[i]!=='.')continue;
    const c=center(i),d=dist(c,o);
    if(d<min&&!g.drops.some(b=>dist(c,b)<65)){min=d;best=i}
  }return best;
}
function item(g,cell,k){
  g.drops.push({id:++g.serial,...center(cell),kind:k,life:20});
}
function give(g,p,k){
  if(k===0)p.hp=Math.min(100,p.hp+45);
  else if(k===1){p.shield=5;p.shell=2}
  else{p.power=k;p.buff=k===4?8:6}
  event(g,'loot',p,{seat:p.i,kind:k});
}
function enemies(g,p){
  return g.players.filter(t=>t.hp>0&&t!==p&&team(t.i,g.mode)!==team(p.i,g.mode)&&(!t.hidden||dist(t,p)<135));
}
function ray(g,p,t){
  const dx=t.x-p.x,dy=t.y-p.y,n=Math.ceil(Math.hypot(dx,dy)/14);
  for(let j=1;j<n;j++){
    const cell=idx(p.x+dx*j/n,p.y+dy*j/n),v=g.tiles[cell];
    if(v==='X'||v==='b')return v;
  }return '';
}
function route(g,p,goal){
  const start=idx(p.x,p.y),end=idx(goal.x,goal.y);
  const parent=new Int16Array(N*M).fill(-2),q=[start];parent[start]=-1;
  for(let i=0;i<q.length&&parent[end]===-2;i++){
    const k=q[i],x=k%N;
    for(const j of [k-N,k+N,k-1,k+1]){
      if(j<0||j>=N*M||Math.abs(j%N-x)>1||solid(g.tiles[j])||parent[j]!==-2)continue;
      parent[j]=k;q.push(j);
    }
  }
  const path=[];
  if(parent[end]!==-2)for(let i=end;i!==start;i=parent[i])path.push(i);
  return path.reverse();
}
function computer(g,p){
  const ai=p.ai,l=g.difficulty;
  if((ai.delay-=DT)>0){ai.move.dash=false;return steer(g,p,ai.move)}
  ai.delay=[.27,.15,.092][l]*(.86+.28*rand(g));ai.turn-=ai.delay;
  const m=ai.move=input();
  const score=t=>dist(p,t)+(ray(g,p,t)==='X'?322:0)+(t.iframe>0?220:0)+t.hp*.65;
  const targets=enemies(g,p);
  const target=(ai.sticky>g.elapsed&&targets.find(t=>t.i===ai.locked))||targets.sort((a,b)=>score(a)-score(b))[0];
  if(target?.i!==ai.locked||!(ai.sticky>g.elapsed)){ai.locked=target?.i;ai.sticky=g.elapsed+1.4}
  const bonus=g.drops.filter(b=>b.kind!==0||p.hp<82).sort((a,b)=>dist(p,a)-dist(p,b))[0];
  const d=target?dist(p,target):9999;
  const cover=target?ray(g,p,target):'';
  const want=bonus&&dist(bonus,p)<(bonus.kind===0&&p.hp<60?390:162)&&(d>128||p.hp<36);
  const goal=want?bonus:target||{x:W/2,y:H/2};
  if(ai.turn<=0){ai.turn=.64+rand(g)*.9;ai.side=-ai.side}
  let dir=angle(p,goal);
  ai.pathing=!!(cover||want||d>310);
  if(ai.pathing){
    if(!ai.plan.length||ai.goal!==idx(goal.x,goal.y)||ai.next<g.elapsed){
      ai.plan=route(g,p,goal);ai.next=g.elapsed+.58;ai.goal=idx(goal.x,goal.y);
    }
    while(ai.plan.length&&dist(p,center(ai.plan[0]))<10)ai.plan.shift();
    if(ai.plan.length)dir=angle(p,center(ai.plan[0]));
  }else dir+=ai.side*(d<119?2.3:d<261?1.49:.78);
  m.x=Math.cos(dir);m.y=Math.sin(dir);
  m.a=dir;
  if(target){
    const lead=d/510*[.1,.54,.81][l],noise=([.29,.145,.068][l])*(rand(g)*2-1);
    m.a=angle(p,{x:target.x+lead*target.vx,y:target.y+lead*target.vy})+noise;
    m.shoot=cover!=='X'&&d<727&&(target.iframe<.15||cover==='b')&&rand(g)>[.26,.09,.01][l];
  }
  if(l>0)for(const s of g.shots){
    if(team(s.by,g.mode)===team(p.i,g.mode))continue;
    const t=((p.x-s.x)*s.vx+(p.y-s.y)*s.vy)/(s.vx*s.vx+s.vy*s.vy);
    if(t<=0||t>[0,.18,.29][l]||Math.hypot(p.x-s.x-t*s.vx,p.y-s.y-t*s.vy)>32)continue;
    const sign=((p.x-s.x)*s.vy-(p.y-s.y)*s.vx)>0?1:-1;
    m.x=sign*s.vy/510;m.y=-sign*s.vx/510;
    ai.pathing=false;m.dash=p.cd<=0&&rand(g)<(l===2?.68:.25);break;
  }
  return steer(g,p,m);
}
function steer(g,p,m){
  const ai=p.ai;
  if(ai.pathing){
    while(ai.plan.length&&dist(p,center(ai.plan[0]))<6)ai.plan.shift();
    if(ai.plan.length){
      const dir=angle(p,center(ai.plan[0]));m.x=Math.cos(dir);m.y=Math.sin(dir);
    }
  }
  return m;
}
function fire(g,p,a){
  const spread=p.power===3,rapid=p.power===2,bounce=p.power===4;
  p.reload=rapid?.205:spread?.53:.405;p.reveal=1.12;p.hidden=false;p.iframe=0;
  for(const offset of spread?[-.24,0,.24]:[0]){
    const dir=a+offset,speed=bounce?553:510,dx=Math.cos(dir),dy=Math.sin(dir);
    const s={id:++g.serial,x:p.x+dx*12,y:p.y+dy*12,by:p.i,vx:dx*speed,vy:dy*speed,damage:spread?24:bounce?43:34,bounce:bounce?2:0,life:1.93};
    g.shots.push(s);
  }
  event(g,'fire',p,{seat:p.i,a:Math.round(a*100)/100});
}
function respawn(g,p){
  let best=U.spawn(p.i),weight=-Infinity;
  for(let j=0;j<4;j++){
    const pos=U.spawn((p.i+j)%4),value=Math.min(...g.players.filter(q=>q.hp>0).map(q=>dist(q,pos)),425)+(j===0?63:0);
    if(value>weight){best=pos;weight=value}
  }
  const a=angle(best,{x:W/2,y:H/2});
  Object.assign(p,{...best,hp:100,respawn:0,dir:a,a,iframe:1.75,cd:0,buff:0,power:0,dash:0,shield:0,shell:0,hidden:false,reload:.25,reveal:0,swift:0,vx:0,vy:0});
  p.ai.delay=0;p.ai.plan=[];event(g,'return',p,{seat:p.i});
}
function drive(g,p,m){
  if(!p.hp){if((p.respawn-=DT)<=0)respawn(g,p);return}
  for(const key of ['cd','dash','shield','reload','buff','reveal','iframe','swift'])p[key]=Math.max(0,p[key]-DT);
  if(!p.shield)p.shell=0;
  if(!p.buff)p.power=0;
  if(g.tiles[idx(p.x,p.y)]==='>')p.swift=1.75;
  const len=Math.hypot(m.x,m.y),a=len>.03?Math.atan2(m.y,m.x):p.dir;
  p.a=m.a;
  if(m.dash&&p.cd<=0){
    p.dir=len>.03?a:p.a;p.dash=.165;p.cd=3.5;p.reveal=.6;event(g,'dash',p,{seat:p.i});
  }
  if(!p.dash)p.dir=a;
  const speed=p.dash?612:(p.swift?244:174)*Math.min(1,len);
  const x=p.x,y=p.y;
  move(p,Math.cos(p.dir)*speed*DT,Math.sin(p.dir)*speed*DT,g.tiles);
  p.vx=(p.x-x)/DT;p.vy=(p.y-y)/DT;
  for(const other of g.players){
    if(other===p||!other.hp)continue;
    const gap=R*2-dist(p,other);
    if(gap>0){
      const dir=angle(other,p),dx=Math.cos(dir)*gap*.55,dy=Math.sin(dir)*gap*.55;
      move(p,dx,dy,g.tiles);move(other,-dx,-dy,g.tiles);
    }
  }
  p.hidden=g.tiles[idx(p.x,p.y)]==='g'&&!p.reveal&&!p.shield&&!p.iframe;
  if(m.auto){
    const list=enemies(g,p);
    const score=t=>dist(p,t)+(ray(g,p,t)==='X'?1000:0)+(t.iframe?370:0);
    const t=list.sort((l,r)=>score(l)-score(r))[0];
    if(t){
      const lead=dist(p,t)/510*.71;p.a=angle(p,{x:t.x+t.vx*lead,y:t.y+t.vy*lead});
    }else p.a=p.dir;
  }
  if((m.shoot||m.auto)&&!p.dash&&!p.reload)fire(g,p,p.a);
  for(const b of g.drops)if(b.life>0&&dist(b,p)<32&&(b.kind!==0||p.hp<100)){
    b.life=0;give(g,p,b.kind);
  }
}
function hit(g,s,t){
  const p=g.players[s.by];t.reveal=1.2;t.hidden=false;
  if(t.shell>0){
    if(--t.shell===0)t.shield=0;event(g,'block',t,{seat:t.i});return;
  }
  const n=Math.min(t.hp,s.damage);
  p.damage+=n;t.hp-=n;
  event(g,'hit',t,{seat:t.i,by:p.i,n});
  if(t.hp)return;
  t.respawn=2.18;t.deaths++;t.spree=0;t.hidden=false;t.vx=t.vy=0;
  p.kills++;p.spree++;p.top=Math.max(p.top,p.spree);g.teamPoints[team(p.i,g.mode)]++;
  event(g,'pop',t,{seat:t.i,by:p.i,streak:p.spree});
}
function shots(g){
  for(const s of g.shots){
    s.life-=DT;
    // Small substeps keep the fast projectiles from crossing thin obstacles or a moving character.
    for(let step=0;step<2&&s.life>0;step++){
      const dx=s.vx*DT/2,dy=s.vy*DT/2,x=s.x+dx,y=s.y+dy;
      const wall=obstacle(g.tiles,x,y,5,true);
      if(wall!==-1){
        if(wall>=0&&g.tiles[wall]==='b'){
          g.tiles[wall]='.';g.revision++;event(g,'crate',center(wall),{cell:wall});
          if(rand(g)<.38&&g.drops.length<9)item(g,wall,Math.floor(rand(g)*U.items.length));
        }else if(s.bounce>0){
          const reflectX=obstacle(g.tiles,x,s.y,5,true)!==-1,reflectY=obstacle(g.tiles,s.x,y,5,true)!==-1;
          if(reflectX||!reflectY)s.vx*=-1;
          if(reflectY||!reflectX)s.vy*=-1;
          s.bounce--;event(g,'bounce',s,{by:s.by});continue;
        }
        s.life=0;event(g,'splash',s,{by:s.by});break;
      }
      s.x=x;s.y=y;
      for(const t of g.players){
        if(t.hp&&t.dash<=0&&t.iframe<=0&&team(t.i,g.mode)!==team(s.by,g.mode)&&dist(s,t)<R+6){
          hit(g,s,t);s.life=0;break;
        }
      }
    }
  }
  g.shots=g.shots.filter(s=>s.life>0);
}
function result(g){
  const scores=g.teamPoints.slice(0,g.mode==='duo'?2:4),max=Math.max(...scores);
  const leaders=scores.map((v,i)=>v===max?i:-1).filter(i=>i>=0);
  if(g.time>0&&max<U.target(g.mode)&&!g.overtime)return;
  if(leaders.length>1&&!g.overtime){
    g.overtime=true;g.time=15;event(g,'extra',{x:W/2,y:H/2});return;
  }
  if(leaders.length>1&&g.time>0)return;
  g.phase='end';g.winner=leaders.length===1?leaders[0]:-1;
  g.rank=g.players.slice().sort((a,b)=>scores[team(b.i,g.mode)]-scores[team(a.i,g.mode)]||b.kills-a.kills||b.damage-a.damage||a.deaths-b.deaths).map(p=>p.i);
}
function step(g,controls=[]){
  if(g.phase==='end'||g.paused)return;
  g.tick++;
  if(g.phase==='ready'){
    g.countdown=Math.max(0,g.countdown-DT);
    if(g.countdown<.00001){g.countdown=0;g.phase='fight'}
    return;
  }
  g.time=Math.max(0,g.time-DT);g.elapsed+=DT;
  for(let i=0;i<4;i++){
    const p=g.players[(i+g.tick)%4];
    drive(g,p,p.bot||p.offline?computer(g,p):controls[p.i]||input());
  }
  shots(g);
  for(const b of g.drops)b.life-=DT;
  g.drops=g.drops.filter(b=>b.life>0);
  if((g.ttl-=DT)<=0&&g.drops.length<7){
    const pos={x:W*(.2+rand(g)*.6),y:H*(.16+rand(g)*.68)};
    const cell=freeItemCell(g,pos);
    if(cell!==-1)item(g,cell,Math.floor(rand(g)*U.items.length));
    g.ttl=5.6;
  }
  result(g);
}
const dec=x=>Math.round(x*100)/100;
function frame(g,viewer){
  const self=g.players[viewer];
  const players=g.players.map(p=>{
    const hide=p.hidden&&team(p.i,g.mode)!==team(viewer,g.mode)&&(!self.hp||dist(p,self)>135)&&g.phase!=='end';
    return {i:p.i,x:hide?-1:dec(p.x),y:hide?-1:dec(p.y),a:hide?0:dec(p.a),dir:hide?0:dec(p.dir),hp:p.hp,
      hidden:p.hidden,k:p.kills,d:p.deaths,top:p.top,dmg:p.damage,back:dec(p.respawn),guard:dec(p.iframe),dash:dec(p.dash),cd:dec(p.cd),
      shell:p.shell,shield:dec(p.shield),boost:dec(p.swift),power:p.power,buff:dec(p.buff),bot:p.bot||p.offline};
  });
  return {type:'frame',tick:g.tick,phase:g.phase,paused:!!g.paused,count:dec(g.countdown),time:dec(g.time),extra:g.overtime,players,
    score:g.teamPoints,winner:g.winner,rank:g.rank,tiles:g.tiles.join(''),rev:g.revision,
    shots:g.shots.map(s=>[s.id,dec(s.x),dec(s.y),s.by,Math.round(s.vx),Math.round(s.vy),s.bounce]),
    drops:g.drops.map(b=>[b.id,b.x,b.y,b.kind,dec(b.life)]),events:g.events.slice(-64)};
}
module.exports={create,input,step,frame,team,route,DT};
