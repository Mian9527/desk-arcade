'use strict';
// Authoritative fixed-step impulse simulation. World coordinates use axial hexes.
// Each client sees only readiness until everyone has locked in a launch.
const {randomInt}=require('node:crypto');
const RAND=()=>randomInt(16777216)/16777216;
const PULL_MS=5000;
const GAP=110, ROW=GAP*Math.sqrt(3)/2, R=34, STEP=1/120, MAX=10, SPEED=760, DRAG=1.92;
const STOP=192, RATE=3, FLIGHT=STOP*1000*STEP;
const flightRange=SPEED*(1-Math.exp(-DRAG*STOP*STEP))/(120*(1-Math.exp(-DRAG*STEP)));
const names=['流光','绯翼','雷角','电弧'];
const cells=[],byQR=new Map();
for(let r=-3;r<=3;r++)for(let q=-3;q<=3;q++){
  const ring=Math.max(Math.abs(r),Math.abs(q),Math.abs(q+r));
  if(ring>3)continue;
  const c={id:cells.length,q,r,ring,x:(q+r/2)*GAP,y:r*ROW};
  cells.push(c);byQR.set(q+','+r,c);
}
// Row-major lookup avoids building a string on each preview step.
const origin=byQR.get('0,0'),indices=new Array(49);
for(const c of cells)indices[(c.r+3)*7+c.q+3]=c;
function locate(x,y){
  const fr=y/ROW,fq=x/GAP-fr/2,fs=-fr-fq;
  let q=Math.round(fq),r=Math.round(fr),s=Math.round(fs);
  const dq=Math.abs(q-fq),dr=Math.abs(r-fr),ds=Math.abs(s-fs);
  if(dq>dr&&dq>ds)q=-r-s;
  else if(dr>ds)r=-q-s;
  return q>=-3&&q<=3&&r>=-3&&r<=3?indices[(r+3)*7+q+3]:undefined;
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const shuffle=(a,rng)=>{
  const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;
};
// The middle ring has twelve pads. Enumerate legal formations once so a
// busy server never needs rejection sampling. Each gap is 60 to 120 degrees.
const openings=(()=>{
  const ring=cells.filter(c=>c.ring===2).sort((a,b)=>Math.atan2(a.y,a.x)-Math.atan2(b.y,b.x));
  const layouts=[];
  function add(indices){
    if(indices.length===4){
      const gap=ring.length+indices[0]-indices[3];
      if(gap>=2&&gap<=4)layouts.push(indices.map(i=>ring[i]));
      return;
    }
    const last=indices.at(-1);
    for(let i=last+2;i<=last+4&&i<ring.length;i++)add([...indices,i]);
  }
  for(let i=0;i<ring.length;i++)add([i]);
  return layouts;
})();
function opening(rng,previous){
  const available=previous?.length?openings.filter(s=>s.every(c=>!previous.includes(c.id))):openings;
  const pool=available.length?available:openings;
  return shuffle(pool[Math.floor(rng()*pool.length)],rng);
}
const max=(a,v)=>a.reduce((best,e)=>!best||v(e)>v(best)?e:best,null);
const round=x=>Math.round(x*10)/10;
const norm=v=>Math.hypot(v.x,v.y);
const safe=(tiles,x,y)=>tiles.has(locate(x,y)?.id);
function clean(p){
  let x=round(p.x),y=round(p.y);
  const cell=locate(p.x,p.y);
  // Keep the authoritative hex when quantising a landing on a shared edge.
  if(cell&&locate(x,y)!==cell){
    x=round(p.x+(cell.x-p.x)*.003);y=round(p.y+(cell.y-p.y)*.003);
  }
  return {i:p.i,name:p.name,portrait:p.portrait,face:p.face,bot:p.bot,x,y,hp:p.hp,
    kos:p.kos,loot:p.loot,shield:p.shield,heavy:p.heavy,quit:p.quit};
}
function knock(p,dx,dy){
  p.vx+=dx;p.vy+=dy;
  const speed=Math.hypot(p.vx,p.vy);
  if(speed>1150){p.vx*=1150/speed;p.vy*=1150/speed;}
}
function collide(a,b){
  const dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(dx)>=R*2||Math.abs(dy)>=R*2)return 0;
  const d=Math.hypot(dx,dy);
  if(d>=R*2)return 0;
  const nx=d?dx/d:1,ny=d?dy/d:0;
  const ia=1/a.mass,ib=1/b.mass;
  const correction=(R*2-d+.01)/(ia+ib);
  a.x-=nx*correction*ia;a.y-=ny*correction*ia;
  b.x+=nx*correction*ib;b.y+=ny*correction*ib;
  const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
  if(speed<=0)return 0;
  const impulse=1.94*speed/(ia+ib);
  knock(a,-nx*impulse*ia,-ny*impulse*ia);
  knock(b,nx*impulse*ib,ny*impulse*ib);
  return speed;
}
function simulate(list,aims,map,turn,preview=null){
  const bodies=list.map(p=>{
    const v=aims[p.i]||{x:0,y:0},guard=norm(v)<.01;
    return {...p,vx:v.x*SPEED,vy:v.y*SPEED,mass:(guard?2.7:1)*(p.heavy?1.85:1),
      down:p.hp<=0,guard,touched:-1,contact:null,heavyNext:false};
  });
  const floor=preview?.floor||new Set(map.tiles),danger=preview?.danger||new Set(map.danger);
  const {items,posts}=map;
  let taken=0;
  const events=[],frames=[];
  const capture=()=>frames.push(bodies.flatMap(b=>[
    Math.round(b.x*10),Math.round(b.y*10),b.down?0:1+(b.shield?2:0)+(b.heavy||b.heavyNext?4:0)+(b.guard?8:0)]));
  function event(t,k,p,detail={}){
    if(!preview)events.push({t:Math.round(t),k,i:p.i,x:round(p.x),y:round(p.y),...detail});
  }
  function fall(p,t,why){
    if(p.down)return;
    const from=p.touched;
    if(from!==-1&&from!==p.i)bodies[from].kos++;
    p.hp--;p.down=true;p.shield=false;p.heavyNext=false;
    if(!p.hp)p.out=turn;
    event(t,'fall',p,{from,why,hp:p.hp,vx:round(p.vx),vy:round(p.vy)});
  }
  // Previews group six integration steps. The geometric sum keeps free-flight
  // distances identical while using the same collision, pickup and fall rules.
  if(!preview)capture();
  const stride=preview?6:1,damping=Math.exp(-DRAG*STEP*stride);
  const dt=preview?STEP*(1-damping)/(1-Math.exp(-DRAG*STEP)):STEP;
  for(let n=stride;n<=STOP;n+=stride){
    const t=n*STEP*1000;
    for(const p of bodies){
      if(p.down)continue;
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      p.vx*=damping;p.vy*=damping;
      for(const post of posts){
        if(Math.abs(p.x-post.x)>R+post.r||Math.abs(p.y-post.y)>R+post.r)continue;
        const d=dist(p,post);
        if(d>R+post.r)continue;
        const nx=d?(p.x-post.x)/d:1,ny=d?(p.y-post.y)/d:0;
        p.x=post.x+nx*(R+post.r+.1);p.y=post.y+ny*(R+post.r+.1);
        const approach=-(p.vx*nx+p.vy*ny);
        if(approach>0){
          knock(p,nx*(approach*2.12+65),ny*(approach*2.12+65));
          if(approach>30)event(t,'bounce',p);
        }
      }
    }
    // Pickups are awarded by distance, not by packet or seat order.
    for(let j=0;j<items.length;j++){
      if(taken&(1<<j))continue;
      const item=items[j];
      let p=null,closest=R+15;
      for(const b of bodies){
        if(b.down||Math.abs(b.x-item.x)>=closest||Math.abs(b.y-item.y)>=closest)continue;
        const d=dist(b,item);
        if(d<closest){p=b;closest=d;}
      }
      if(!p)continue;
      taken|=1<<j;p.loot++;event(t,item.kind,p,{item:item.id});
      if(item.kind==='shield')p.shield=true;
      if(item.kind==='heavy'){p.mass*=p.heavy?1:1.85;p.heavyNext=true;}
      if(item.kind==='pulse'){
        for(const b of bodies){
          const d=dist(p,b);
          if(b.down||b===p||d>=250||!d)continue;
          const j=(750-d*2.4)/b.mass;
          knock(b,(b.x-p.x)/d*j,(b.y-p.y)/d*j);
          b.touched=p.i;
        }
      }
    }
    for(let pass=0;pass<2;pass++)for(const a of bodies){
      if(a.down)continue;
      for(let j=a.i+1;j<bodies.length;j++){
        const b=bodies[j];if(b.down)continue;
        const impact=collide(a,b);
        if(impact>60){
          a.touched=b.i;b.touched=a.i;
          event(t,'hit',a,{other:b.i,x:round((a.x+b.x)/2),y:round((a.y+b.y)/2),energy:Math.min(1,impact/700)});
        }
      }
    }
    for(const p of bodies){
      if(p.down||safe(floor,p.x,p.y))continue;
      if(!p.shield){fall(p,t,'edge');continue;}
      p.shield=false;
      let near,dmin=Infinity;
      for(const id of map.tiles){
        const c=cells[id],d=dist(c,p);
        if(d<dmin){near=c;dmin=d;}
      }
      const d=dist(near,p)||1,nx=(near.x-p.x)/d,ny=(near.y-p.y)/d;
      p.x+=nx*16;p.y+=ny*16;
      const speed=Math.max(135,Math.hypot(p.vx,p.vy)*.58);
      p.vx=nx*speed;p.vy=ny*speed;p.touched=-1;event(t,'save',p);
    }
    if(!preview&&n%RATE===0)capture();
  }
  for(const p of bodies){
    if(!p.down&&danger.has(locate(p.x,p.y)?.id))fall(p,FLIGHT+180,'collapse');
  }
  if(!preview)capture();
  for(const p of bodies){
    p.heavy=p.heavyNext;
    if(p.down){p.x=0;p.y=0;}
  }
  return {bodies,events,frames};
}
const {plan,observe}=require('./strategy.cjs')({cells,locate,simulate,flightRange,MAX});
function botAim({players,map,round,solo,habits,rng},p){
  return plan({players,map,round,solo,habits,rng},p);
}
class Match{
  constructor(members,solo=false,rng=RAND,previous=null){
    if(!members.length||members.length>4)throw Error('人数不合适');
    this.rng=rng;this.solo=solo;this.round=0;this.active=cells.map(c=>c.id);this.log=[];
    const assigned=[],slots=opening(rng,previous);
    this.openingIds=slots.map(c=>c.id);
    this.players=slots.map((c,i)=>{
      const u=members[i];
      const face=u&&!assigned.includes(u.face)?u.face:[0,1,2,3].find(x=>!assigned.includes(x));
      assigned.push(face);
      return {i,face,portrait:u?.portrait,bot:!u,name:u?.name||names[face],x:c.x,y:c.y,hp:2,shield:false,heavy:false,kos:0,loot:0,quit:false,out:0};
    });
    this.habits=this.players.map(()=>null);
    this.begin();
  }
  begin(){
    this.round++;this.phase='aim';this.replay=null;
    const rng=this.rng,players=this.players;
    const outer=Math.max(...this.active.map(i=>cells[i].ring));
    const rim=this.active.filter(i=>cells[i].ring===outer);
    const count=outer===3?Math.min(5,rim.length):outer===2?Math.min(3,rim.length):Math.min(2,rim.length);
    // Keep the first red tiles a full step away from every starting pad.
    const candidates=this.round===1?rim.filter(id=>players.every(p=>dist(cells[id],p)>GAP+1)):rim;
    const danger=shuffle(candidates,rng).slice(0,count);
    const safeCells=shuffle(this.active.filter(id=>!danger.includes(id)).map(id=>cells[id]),rng);
    const placed=players.filter(p=>p.hp>0&&!p.respawn);
    for(const p of shuffle(players,rng)){
      if(!p.hp||!p.respawn)continue;
      const site=max(safeCells,c=>Math.min(...placed.map(b=>dist(c,b)),200)-c.ring*6);
      p.x=site.x;p.y=site.y;p.respawn=false;placed.push(p);
    }
    const free=safeCells.filter(c=>placed.every(p=>dist(c,p)>88));
    const items=[],posts=[];
    if(this.active.length>=19&&free.length>5){
      const postSites=free.filter(c=>c.ring>(this.round===1?1:0));
      for(const c of postSites.slice(0,2)){
        posts.push({x:c.x,y:c.y,r:21});
        free.splice(free.indexOf(c),1);
      }
    }
    const kinds=shuffle(['shield','pulse','heavy'],rng);
    const center=free.indexOf(origin);
    if(center!==-1&&this.round===1){free.splice(center,1);free.unshift(origin);}
    for(const c of free.slice(0,this.active.length>15?3:2))items.push({id:c.id,x:c.x,y:c.y,kind:kinds.pop()});
    this.map={tiles:[...this.active],danger,items,posts};
    this.pulls=players.map(()=>null);
    this.aims=players.map(p=>!p.hp?{x:0,y:0}:p.bot?botAim(this,p):null);
    this.until=this.solo?0:Date.now()+(this.round===1?16000:11000);
  }
  checkAim(i){
    const p=this.players[i];
    if(!p||p.bot||p.quit||!p.hp||this.phase!=='aim'||this.aims[i])throw Error('这一轮已经锁定');
  }
  vector(value){
    if(!value||!Number.isFinite(value.x)||!Number.isFinite(value.y)||norm(value)<.04||norm(value)>1.001)
      throw Error('请向后拖动机甲再松手');
    const s=Math.max(1,norm(value));
    return {x:value.x/s,y:value.y/s};
  }
  // Draft vectors are kept only on the server and the aiming client.
  pull(i,value,now){
    this.checkAim(i);
    if(value===null){this.pulls[i]=null;return;}
    const until=this.pulls[i]?.until??Math.min(now+PULL_MS,this.until||Infinity);
    this.pulls[i]={until,value:this.vector(value)};
  }
  expire(now){
    let changed=false;
    if(this.phase==='aim'){
      for(let i=0;i<this.pulls.length&&this.phase==='aim';i++){
        const p=this.pulls[i];
        if(p&&p.until<=now){
          this.act(i,'shoot',p.value);changed=true;
          // A newly started replay must get a complete playback window.
          if(this.phase!=='aim')return true;
        }
      }
    }
    if(this.until&&this.until<=now){this.advance();changed=true;}
    return changed;
  }
  act(i,action,value){
    this.checkAim(i);
    if(action==='brace')this.aims[i]={x:0,y:0};
    else if(action==='shoot')this.aims[i]=this.vector(value);
    else throw Error('无效操作');
    this.pulls[i]=null;
    if(this.aims.every(Boolean))this.advance();
  }
  advance(){
    if(this.phase==='end')return;
    if(this.phase==='aim'){
      this.aims=this.aims.map((v,i)=>v||this.pulls[i]?.value||{x:0,y:0});
      this.pulls.fill(null);
      const {bodies,frames,events}=simulate(this.players,this.aims,this.map,this.round);
      const start=Date.now()+270;
      this.future=bodies.map(p=>({...clean(p),out:p.out,respawn:p.down&&p.hp>0}));
      this.replay={start,dt:1000*STEP*RATE,flight:FLIGHT,frames,events,aims:this.aims,after:this.future.map(clean)};
      this.phase='fly';this.until=start+FLIGHT+1060;
      return;
    }
    // Only learn from a volley everyone has already seen.
    this.habits=observe(this.players,this.replay.aims,this.map,this.habits);
    this.players=this.future;
    this.log.push({turn:this.round,events:this.replay.events.filter(e=>e.k==='fall')});
    this.active=this.active.filter(id=>!this.map.danger.includes(id));
    if(this.finished())return this.finish();
    this.begin();
  }
  finished(){
    const alive=this.players.filter(p=>p.hp>0);
    return this.round>=MAX||alive.length<=1||!alive.some(p=>!p.bot);
  }
  finish(){this.phase='end';this.until=0;this.replay=null;}
  quit(i){
    const p=this.players[i];if(!p||p.bot||p.quit||this.phase==='end')return;
    p.quit=true;p.hp=0;p.out=this.round;
    if(this.phase==='fly'){Object.assign(this.future[i],{quit:true,hp:0,out:this.round});return;}
    this.pulls[i]=null;this.aims[i]={x:0,y:0};
    if(this.players.filter(b=>b.hp).length<=1||!this.players.some(b=>!b.bot&&b.hp))this.finish();
    else if(this.aims.every(Boolean))this.advance();
  }
  ranked(){
    const compare=(a,b)=>b.hp-a.hp||(b.out-a.out)||b.kos-a.kos||b.loot-a.loot||
      (a.hp?Math.round(norm(a))-Math.round(norm(b)):0);
    return this.players.filter(p=>!p.quit).sort(compare).map((p,j,a)=>({i:p.i,place:a.findIndex(b=>!compare(b,p))+1}));
  }
  view(i){
    return {you:i,solo:this.solo,phase:this.phase,round:this.round,limit:MAX,until:this.until,pullMs:PULL_MS,
      players:this.players.map(p=>({...clean(p),locked:!!this.aims[p.i]})),
      own:this.aims[i],range:flightRange,radius:R,map:this.map,replay:this.replay,
      ...(this.phase==='end'?{ranked:this.ranked(),log:this.log}:{})};
  }
}
module.exports={Match,cells,locate,simulate,collide,botAim,flightRange,MAX};
