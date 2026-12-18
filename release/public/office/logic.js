'use strict';
const OfficeGame=(()=>{
 const W=30,H=16,DT=1/30,R=0.45,TAU=Math.PI*2;
 const RULES=Object.freeze({
  sight:6.35,darkSight:2.6,angle:Math.PI*.72,reach:2.38,patrol:4.6,chase:4.9,
  taskSeconds:2.75,wrong:3,disguise:2.35,disguiseCd:9,
  sweepRadius:9,sweepTime:2.4,sweepCd:12
 });
 const posts=[
  [3.62,3.12,'偷喝咖啡','cup','咖啡机'],[26.38,3.12,'蹭杯奶茶','drink','饮水机'],
  [3.62,8,'复印猫片','copy','复印机'],[26.38,8,'藏起零食','box','文件柜'],
  [3.62,12.94,'躺平一会','sofa','沙发'],[26.38,12.94,'偷玩一局','game','街机']
 ];
 const desks=[{x:9.35,y:4.9},{x:20.65,y:4.9},{x:9.35,y:11.1},{x:20.65,y:11.1}];
 const blocks=desks.map(d=>[d.x,d.y,2.67,1.03]).concat(posts.map(([x,y])=>[x<15?1.55:28.45,y,1.08,1.22]));
 const seats=desks.flatMap(d=>[-1,1].flatMap(sign=>[-1.37,1.37].map(dx=>[d.x+dx,d.y+sign*1.95])));
 // Reserve destination space as well as occupied chairs so staff do not stack.
 const stops=posts.flatMap(([x,y])=>[[x,y-1.35],[x,y+1.35],[x+(x<15?1.36:-1.36),y]]);
 function vacant(g,a,[x,y]){
  return !g.actors.some(b=>{
   if(b===a||b.stopped)return false;
   const to=b.path.at(-1)||b;
   return Math.hypot(to.x-x,to.y-y)<1.14;
  });
 }
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function clear(x,y,r=R){
  return x>=.4+r&&x<=W-.4-r&&y>=.35+r&&y<=H-.32-r&&!blocks.some(b=>Math.abs(x-b[0])<b[2]+r&&Math.abs(y-b[1])<b[3]+r);
 }
 function line(a,b,r=R){
  for(const [x,y,w,h] of blocks){
   let lo=0,hi=1;
   for(const [o,d,s] of [[a.x-x,b.x-a.x,w+r],[a.y-y,b.y-a.y,h+r]]){
    if(Math.abs(d)<1e-7){if(Math.abs(o)>=s){hi=-1;break}continue}
    const a1=(-s-o)/d,a2=(s-o)/d;
    lo=Math.max(lo,Math.min(a1,a2));hi=Math.min(hi,Math.max(a1,a2));
   }
   if(lo<hi)return false;
  }
  return true;
 }
 // Paths turn only at visible furniture corners. Everyone shares the same graph.
 const corners=blocks.flatMap(([x,y,w,h])=>[-1,1].flatMap(i=>[-1,1].map(j=>({x:x+i*(w+R+.12),y:y+j*(h+R+.12)})))).filter(p=>clear(p.x,p.y));
 const edges=corners.map(a=>corners.map(b=>line(a,b)?dist(a,b):Infinity));
 const next=edges.map(row=>row.map((_,i)=>i));
 for(let k=0;k<edges.length;k++)for(let i=0;i<edges.length;i++)for(let j=0;j<edges.length;j++){
  const cost=edges[i][k]+edges[k][j];
  if(cost+.0001<edges[i][j]){edges[i][j]=cost;next[i][j]=next[i][k]}
 }
 function walkable(x,y){
  x=clamp(x,.9,W-.9);y=clamp(y,.85,H-.85);
  if(clear(x,y))return {x,y};
  for(let r=.18;r<=3;r+=.18)for(let i=0;i<20;i++){
   const p={x:x+Math.cos(i*TAU/20)*r,y:y+Math.sin(i*TAU/20)*r};
   if(clear(p.x,p.y))return p;
  }
  return {x:15,y:8};
 }
 function path(p,b){
  const goal=walkable(b.x,b.y);if(line(p,goal))return [goal];
  let best=Infinity,first=-1,last=-1;
  const end=corners.map(c=>line(c,goal)?dist(c,goal):Infinity);
  corners.forEach((a,i)=>{
   if(!line(p,a))return;
   const start=dist(p,a);
   for(let j=0;j<end.length;j++){
    const v=start+edges[i][j]+end[j];
    if(v<best){best=v;first=i;last=j}
   }
  });
  const list=[];
  while(first>=0&&list.length<corners.length){
   list.push(corners[first]);if(first===last)break;first=next[first][last];
  }
  list.push(goal);return list;
 }
 function rnd(g){let s=g.seed;s^=s<<13;s^=s>>>17;s^=s<<5;g.seed=s>>>0;return g.seed/4294967296}
 const pick=(g,items)=>items[Math.floor(rnd(g)*items.length)];
 const shuffled=(g,items)=>{
  const pool=items.slice(),out=[];
  while(pool.length)out.push(pool.splice(Math.floor(rnd(g)*pool.length),1)[0]);
  return out;
 };
 function event(g,type,target=-1){
  g.alerts.push({id:++g.serial,type,target,time:g.t});
  if(g.alerts.length>6)g.alerts.shift();
 }
 const taskCount=crew=>crew>=5?4:3;
 function route(g){
  const order=[],side=pick(g,[0,1]);
  for(let i=0;i<g.tasks;i++){
   const options=posts.map((_,index)=>index).filter(index=>index%2===(side+i)%2&&!order.includes(index));
   const cross=options.filter(index=>Math.floor(index/2)!==Math.floor(order.at(-1)/2));
   order.push(pick(g,cross.length?cross:options));
  }
  return order;
 }
 function make(seed,roles=['staff']){
  const g={seed:seed>>>0||909,actors:[],seats:[],t:0,left:90,round:'play',winner:'',serial:0,alerts:[],caught:0,missed:0,
   events:[],special:'',ends:0,tick:0};
  const lead=roles.indexOf('chief'),crew=roles.map((s,i)=>i).filter(i=>i!==lead);
  const count=Math.max(crew.length,lead===-1?1:3);
  g.total=count;g.tasks=taskCount(count);
  // Compensate for simultaneous chases in crowded rooms, never for the score.
  g.chase=count<=3?RULES.patrol:RULES.chase+(count-4)*.16;
  g.taskSeconds=count<=3?2.4:RULES.taskSeconds+(count-4)*.13;
  g.scanCd=0;g.scanLeft=0;
  const specials=shuffled(g,['meeting','freeze','dark']);
  g.events=specials.map((key,i)=>({key,at:[12,35,64][i]+Math.floor(rnd(g)*4)}));
  const positions=shuffled(g,seats.concat([[5,5.6],[5.1,10.4],[24.9,5.6],[25,10.4],[8.8,8],[21.2,8],[12.4,13.9],[17.6,2.1]]));
  const sneaks=shuffled(g,Array.from({length:24},(_,i)=>i+1)).slice(0,count);
  for(let id=0;id<=24;id++){
   const [x,y]=id===0?[15,8]:positions[id-1],index=sneaks.indexOf(id);
   const seat=id===0?lead:index<0?-1:(crew[index]??-1);
   const a={id,x,y,skin:id===0?0:1+(id-1)%5,seat,sneak:index>=0,dir:0,walking:false,path:[],dest:-1,watch:-1,
    wait:2+4*rnd(g),work:0,acting:0,cd:0,done:0,task:index>=0?route(g):[],heat:0,sus:0,mark:0,stopped:false,
    checked:false,pace:1.37+.88*rnd(g),focus:0,moveX:0,moveY:0,meeting:false,trail:0,dash:0,odd:0,react:0};
   if(seat>=0)g.seats[seat]=id;
   if(id!==0){a.dir=nearDesk(a)?facing(a):rnd(g)*TAU;a.wait=index>=0?2+rnd(g)*3:rnd(g)*5}
   if(seat>=0&&id>0&&lead<0)a.dir=0;
   g.actors.push(a);
  }
  if(lead<0&&g.seats.length){
   const player=g.actors[g.seats[0]],cat=g.actors[player.id-(player.id-1)%5];
   [player.skin,cat.skin]=[cat.skin,player.skin];
  }
  return g;
 }
 const facing=p=>p.y<3.8||p.y>8&&p.y<10.4?0:Math.PI;
 function nearDesk(a){return seats.some(([x,y])=>Math.hypot(a.x-x,a.y-y)<.95)}
 const aim=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y);
 function move(p,x,y){p.path=path(p,{x,y});p.wait=0;p.watch=-1;p.acting=0}
 function walk(p,x,y,step){
  const len=Math.hypot(x,y);
  if(len<.001)return;
  const dx=x/len*Math.min(len,step),dy=y/len*Math.min(len,step);
  p.dir=Math.atan2(x,y);
  if(clear(p.x+dx,p.y)){p.x+=dx;p.walking=true}
  if(clear(p.x,p.y+dy)){p.y+=dy;p.walking=true}
 }
 function follow(p,s){
  const q=p.path[0];if(!q)return;
  walk(p,q.x-p.x,q.y-p.y,s*DT);
  if(dist(p,q)<.045){p.x=q.x;p.y=q.y;p.path.shift()}
 }
 function sees(g,a){
  const b=g.actors[0],d=dist(a,b),light=g.special==='dark'?RULES.darkSight:RULES.sight;
  return d<light&&(d<1.3||Math.cos(aim(b,a)-b.dir)>Math.cos(RULES.angle/2))&&line(b,a,0);
 }
 function hidden(g,a,b){
  return g.round==='play'&&g.special==='dark'&&a!==b&&a.id!==0&&dist(a,b)>5.5;
 }
 function available(a){return !!a&&a.id>0&&!a.stopped&&!a.checked}
 function outOfStep(g,a){
  return g.special==='freeze'&&a.walking||
    g.special==='meeting'&&g.ends-g.t<5&&Math.hypot(a.x-15,a.y-8)>4.8;
 }
 // Only observable behaviour creates a clue. Nothing here reads a role or a route.
 function clue(g,a){
  if(!available(a)||a.acting>0||hidden(g,a,g.actors[0]))return '';
  if(a.mark>0||a.sus>0||a.work>.63||a.work>.18&&sees(g,a))return 'fish';
  if(a.work>.10||a.odd>0||outOfStep(g,a))return 'odd';
  return '';
 }
 const suspect=(g,a)=>!!clue(g,a);
 function exposed(g,a){
  return a.mark>0&&a.acting<=0&&sees(g,a);
 }
 function observe(g,a){
  if(!available(a)||a.acting>0)return;
  const b=g.actors[0],inSight=sees(g,a);
  a.dash=a.walking?Math.min(a.dash+DT,3):0;
  if(outOfStep(g,a))a.odd=1.8;
  if(a.dash>1.5&&inSight&&!a.meeting&&a.movingFast)a.odd=Math.max(a.odd,.95);
  if(a.work>.40&&inSight)a.mark=2.3;
  if(g.scanLeft>0&&dist(a,b)<RULES.sweepRadius&&!hidden(g,a,b)&&line(a,b,0)){
    if(a.work>.10||a.trail>0)a.mark=3;
    else if(a.dash>1||a.odd>0)a.odd=2.5;
  }
 }
 function disguise(g,p){
  if(p.cd>0||exposed(g,p))return;
  p.acting=RULES.disguise;p.cd=RULES.disguiseCd;p.heat=Math.max(0,p.heat-32);p.path=[];p.moveX=p.moveY=0;
  p.sus=p.mark=p.work=p.dash=p.odd=0;p.dir=0;
  const b=g.actors[0];
  if(b.watch===p.id){
   b.watch=-1;b.focus=0;b.path=[];b.cd=.65;b.wait=.42;
   event(g,'escaped',p.id);
  }
 }
 function arrest(g,a){
  if(!a||a.stopped||!a.id||a.checked)return;
  const b=g.actors[0];b.dir=aim(b,a);b.watch=-1;b.path=[];b.cd=.68;b.focus=0;
  if(a.sneak){a.stopped=true;g.caught++;event(g,'caught',a.id);if(g.caught===g.total)finish(g,'chief')}
  else{a.checked=true;g.missed++;b.cd=RULES.wrong;event(g,'wrong',a.id)}
 }
 function act(g,b,id){
  if(b.cd>0)return;
  b.moveX=b.moveY=0;
  const visible=a=>available(a)&&!hidden(g,a,b);
  let a;
  if(id>0)a=g.actors[id];
  else{
   // Space favours hard evidence. Never check an unrelated bystander during a pursuit.
   const near=g.actors.filter(visible).sort((a,c)=>dist(a,b)-dist(c,b));
   a=near.find(c=>clue(g,c)==='fish')||g.actors[b.watch]||
     near.find(c=>clue(g,c)==='odd'&&dist(c,b)<RULES.reach)||near[0];
  }
  if(!visible(a)){if(id<=0)event(g,'far');return}
  if(a.acting>0){event(g,'busy',a.id);b.cd=.75;return}
  if(dist(b,a)<RULES.reach&&line(b,a,0))arrest(g,a);
  else if(id>0||clue(g,a)==='fish'){
   if(b.watch===a.id)return;
   move(b,a.x,a.y);b.watch=a.id;
   a.react=g.t+.8+(a.id%6)*.19;
  }
  else event(g,'far');
 }
 function input(g,seat,op){
  const p=g.actors[g.seats[seat]];if(!p||p.stopped||g.round!=='play'||!op)return;
  if(op.type==='axis'&&Number.isFinite(op.x)&&Number.isFinite(op.y)){
   p.moveX=clamp(op.x,-1,1);p.moveY=clamp(op.y,-1,1);
   if(p.moveX||p.moveY){p.path=[];p.watch=-1;p.acting=0}
  }
  if(op.type==='walk'&&Number.isFinite(op.x)&&Number.isFinite(op.y)){p.moveX=p.moveY=0;move(p,op.x,op.y)}
  if(op.type==='scan'&&!p.id&&g.scanCd<=0){
    g.scanCd=RULES.sweepCd;g.scanLeft=RULES.sweepTime;
  }
  if(op.type==='use'){
   if(p.id===0)act(g,p,Number.isInteger(op.id)?op.id:-1);
   else if(p.acting>0)p.acting=0;
   else disguise(g,p);
  }
 }
 function finish(g,side,id=-1){g.winner=side;g.first=id;g.round='end'}
 function change(g,mode){
  g.special=mode;g.ends=mode?g.t+(mode==='meeting'?10:7):0;
  for(const a of g.actors){
   if(a.seat>=0||a.stopped||a.id===0)continue;
   if(mode==='meeting'&&!a.sneak){
    const angle=a.id*2.4,r=1.1+(a.id%5)*.49;
    move(a,15+Math.sin(angle)*r,8+Math.cos(angle)*r*.9);a.meeting=true;
   }else if(a.meeting){a.meeting=false;a.wait=0;a.path=[]}
  }
 }
 function officeBot(g,a){
  if(g.special==='freeze')return;
  if(a.meeting){follow(a,3.65);if(!a.path.length)a.dir=aim(a,{x:15,y:8});return}
  if(a.path.length){
    follow(a,a.pace);
    if(!a.path.length){a.wait=3+rnd(g)*7;a.dir=nearDesk(a)?facing(a):a.x<15?-Math.PI/2:Math.PI/2}
  }else if((a.wait-=DT)<=0){
    const chairs=seats.filter(q=>vacant(g,a,q)),idle=stops.filter(q=>vacant(g,a,q));
    const q=pick(g,chairs.length&&(!idle.length||rnd(g)<.78)?chairs:idle.length?idle:stops);
    move(a,q[0],q[1]);
  }
 }
 function sneakBot(g,a){
  if(a.wait>0){a.wait-=DT;return}
  const spot=posts[a.task[a.done]];if(!spot)return;
  if(a.path.length)follow(a,2.1+a.pace*.21);
  else if(Math.hypot(a.x-spot[0],a.y-spot[1])>1.02)move(a,spot[0]+(rnd(g)-.5),spot[1]+(rnd(g)-.5));
 }
 function chiefBot(g,b){
  if(b.wait>0){b.wait-=DT;return}
  const spotted=g.actors.filter(a=>a.id&&!a.stopped&&a.acting<=0&&a.heat>22&&sees(g,a)).sort((a,c)=>c.heat-a.heat)[0];
  if(spotted){b.focus=1.55;b.watch=spotted.id}
  if(b.focus>0&&b.watch>0){
   const a=g.actors[b.watch];b.focus-=DT;
   if(g.tick%7===0){b.path=path(b,a)}
   if(a.stopped||a.acting>0){b.watch=-1;b.focus=0;b.path=[];return}
   if(dist(b,a)>1.16)follow(b,3.62);b.dir=aim(b,a);return;
  }
  b.watch=-1;
  if(!b.path.length){
   if(b.dest<0)b.dest=Math.floor(rnd(g)*6);
   else b.dest=(b.dest+pick(g,[1,2,3,4,5]))%6;
   const q=posts[b.dest];move(b,q[0]+(q[0]<15?1.5:-1.5),q[1]+rnd(g)-.5);
  }
  follow(b,2.79);
  if(!b.path.length){b.wait=1.4;b.dir=aim(b,{x:posts[b.dest][0],y:posts[b.dest][1]})}
 }
 function player(g,a){
  if(a.moveX||a.moveY)walk(a,a.moveX,a.moveY,(a.id?3.47:RULES.patrol)*DT);
  else if(!a.id&&a.watch>0){
   const p=g.actors[a.watch];
   if(!p||p.stopped||p.checked||hidden(g,p,a)){a.watch=-1;a.path=[];return}
   if(dist(a,p)<RULES.reach&&line(a,p,0)){arrest(g,p);return}
   if(g.tick%4===0)a.path=path(a,p);follow(a,g.chase);
  }else follow(a,a.id?3.47:RULES.patrol);
 }
 function job(g,a){
  if(a.stopped||!a.sneak||a.done>=g.tasks)return;
  const [x,y]=posts[a.task[a.done]],busy=Math.hypot(x-a.x,y-a.y)<1.2&&!a.walking&&a.acting<=0;
  if(busy){
   a.dir=x<15?-Math.PI/2:Math.PI/2;
   a.work+=DT/(a.seat<0?3.4:g.taskSeconds);
  }else if(a.acting<=0)a.work=Math.max(0,a.work-DT*1.4);
  if(g.actors[0].seat<0){
   const seen=sees(g,a);
   const abnormal=outOfStep(g,a);
   const speed=a.acting>0?-46:abnormal?23:seen?(busy?74:a.walking?37:24):-19;
   a.heat=clamp(a.heat+DT*speed,0,100);
   if(a.heat>=99.99){arrest(g,a);return}
  }
  if(a.work>=1){
   a.done++;a.work=0;a.sus=2.75;a.trail=6;event(g,'fish',a.id);
   if(a.done===g.tasks){finish(g,'staff',a.id);return}
   if(a.seat<0){
    const options=seats.filter(q=>vacant(g,a,q));
    const next=pick(g,options.length?options:seats);move(a,next[0],next[1]);a.wait=.9;a.breakAt=g.t+4+rnd(g)*3;
   }
  }
 }
 // Avoid an invisible extra frame of cooldown after a whole number of seconds.
 const remaining=t=>t<=DT+1e-8?0:t-DT;
 function step(g){
  if(g.round!=='play')return;
  g.t+=DT;g.tick++;g.left=Math.max(0,90-g.tick*DT);
  if(g.left<.0001){g.left=0;finish(g,'chief');return}
  g.scanCd=remaining(g.scanCd);g.scanLeft=remaining(g.scanLeft);
  if(g.special&&g.t>=g.ends)change(g,'');
  if(!g.special&&g.events[0]?.at<=g.t)change(g,g.events.shift().key);
  for(const a of g.actors){
   if(a.stopped)continue;
   a.acting=remaining(a.acting);a.cd=remaining(a.cd);a.sus=remaining(a.sus);a.walking=false;
   a.mark=remaining(a.mark);a.odd=remaining(a.odd);a.trail=remaining(a.trail);
   if(a.acting>0){job(g,a);continue}
   const startX=a.x,startY=a.y;
   if(a.seat>=0)player(g,a);
   else if(a.id===0)chiefBot(g,a);
   else if(a.sneak){
    const b=g.actors[0];
    if(a.id===b.watch&&a.cd<=0&&!exposed(g,a)&&g.t>=a.react&&dist(a,b)>3){
     disguise(g,a);a.wait=.25;a.breakAt=0;continue;
    }
    if(a.breakAt>g.t){if(a.path.length)follow(a,a.pace);else a.dir=facing(a)}
    else sneakBot(g,a)
   }else officeBot(g,a);
   if(g.round!=='play')break;
   job(g,a);
   a.movingFast=Math.hypot(a.x-startX,a.y-startY)>2.8*DT;
   if(a.id)observe(g,a);
   if(g.round!=='play')break;
  }
 }
 // Local and network play use the same public view. Secret routes stay server-side.
 function view(g,seat){
  const id=g.seats[seat],me=g.actors[id],b=g.actors[0];
  return {t:g.t,left:g.left,round:g.round,winner:g.winner,first:g.first,tasks:g.tasks,total:g.total,caught:g.caught,missed:g.missed,
   special:g.special,ends:g.ends,id,auto:b.seat<0,scanCd:g.scanCd,scanLeft:g.scanLeft,exposed:id!==0&&exposed(g,me),pursued:id!==0&&b.watch===id,watch:id===0?b.watch:-1,cd:me.cd,heat:me.heat,work:me.work,done:me.done,
   goal:me.task[me.done]??-1,seen:id!==0&&sees(g,me),alerts:g.alerts.filter(e=>e.time>g.t-2.4&&(e.type==='fish'?id===e.target:e.type==='escaped'?id===0||id===e.target:!['far','busy'].includes(e.type)||id===0)),
   people:g.actors.map(a=>{
     const away=hidden(g,a,me);
     if(away)return {id:a.id,skin:a.skin,out:true,caught:a.stopped};
     return {id:a.id,x:+a.x.toFixed(2),y:+a.y.toFixed(2),r:+a.dir.toFixed(2),skin:a.skin,go:a.walking,
       work:a.acting>0||!a.walking&&nearDesk(a),acting:id===a.id&&a.acting>0,caught:a.stopped,checked:a.checked,
       clue:id===0?clue(g,a):'',
       out:away,secret:g.round==='end'&&a.sneak};
    })};
 }
 return {W,H,DT,RULES,taskCount,posts,desks,seats,blocks,clear,path,line,make,input,step,view,sees,suspect,dist};
})();
if(typeof module!=='undefined')module.exports=OfficeGame;
