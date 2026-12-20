'use strict';
const Tennis = (() => {
  const courts = [
    {name:'柳岸草场', note:'低弹 · 快滑', speed:.85, bounce:.54, rival:'夏禾', style:'底线相持，试着放短再打空当。'},
    {name:'陶山红土', note:'高弹 · 减速', speed:.64, bounce:.73, rival:'陆遥', style:'擅长追球，上网截击缩短回合。'},
    {name:'海湾硬地', note:'中弹 · 快球', speed:.8, bounce:.66, rival:'乔川', style:'爱抢网，挑高球越过头顶。'}
  ];
  const W=4.115, D=11.885, BOX=6.4, G=12, dt=1/120;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const side=i=>i===0?1:-1;
  const total=a=>a[0]+a[1];
  function random(m){
    m.seed=(Math.imul(m.seed,1664525)+1013904223)>>>0;
    return m.seed/4294967296;
  }
  function create(mode='quick',court=0,level=1,seed=Date.now()){
    if(!['quick','cup','duo','set'].includes(mode)||!courts[court])throw Error('赛制错误');
    const m={mode,court,level:mode==='cup'?court:level,seed:seed>>>0,
      games:[0,0],points:[0,0],tie:mode==='quick'||mode==='duo',winner:null,
      faults:0,best:0,won:[0,0],events:[]};
    ready(m);
    return m;
  }
  const computer=m=>m.mode==='quick'||m.mode==='cup';
  function server(m){
    return (total(m.games)+(m.tie?Math.ceil(total(m.points)/2):0))%2;
  }
  function label(m){
    const [a,b]=m.points;
    if(m.tie)return [String(a),String(b)];
    if(Math.min(a,b)>=3)return a===b?['40','40']:a>b?['占先','—']:['—','占先'];
    return m.points.map(n=>['0','15','30','40'][n]);
  }
  function situation(m){
    if(m.winner!==null)return '终场';
    const [a,b]=m.points,i=a>b?0:1;
    if(a===b&&a>=(m.tie?6:3))return '平分';
    if(a!==b&&Math.max(a,b)>=(m.tie?6:3)){
      return m.tie||m.games[i]===2?'赛点':server(m)===i?'局点':'破发点';
    }
    return m.tie?'抢七':'第 '+(1+total(m.games))+' 局';
  }
  function point(m,i,reason){
    if(m.winner!==null||m.phase==='break')return;
    m.won[i]++;m.points[i]++;m.faults=0;
    m.best=Math.max(m.best,m.rally);
    const game=m.points[i]>=(m.tie?7:4)&&m.points[i]-m.points[1-i]>=2;
    if(game){
      if(m.mode==='duo'||m.mode==='quick')m.winner=i;
      else{
        m.games[i]++;
        if(m.games[i]===3)m.winner=i;
        else{
          m.tie=m.games[0]===2&&m.games[1]===2;
          m.points=[0,0];
        }
      }
    }
    m.phase=m.winner===null?'break':'end';m.time=0;
    m.events.push({type:'point',i,reason,game});
  }
  function ready(m){
    m.phase='serve';m.time=0;m.ball=null;m.rally=0;
    m.server=server(m);m.sign=side(m.server)*(total(m.points)%2?-1:1);
    m.players=[0,1].map(i=>({
      x:(m.server===i?1.95:-1.65)*m.sign,y:side(i)*(m.server===i?12.1:11.6),
      swing:0,foot:0,rush:false,run:false,reach:1,wait:0
    }));
    m.serveAt=.78+random(m)*1.28;
  }
  function serveAim(m,safe=false){
    const t=m.time, r=safe?.39:m.faults?.55:.71;
    const u=.5+Math.sin(t*(m.faults?2.3:3.1))*r;
    return {x:-m.sign*W*u,y:-side(m.server)*(safe?4.4:5.6),ok:u>=0&&u<=1};
  }
  const inBox=(sign,i,x,y)=>x*sign<=1e-8&&Math.abs(x)<=W+1e-8&&y*side(i)<=0&&Math.abs(y)<=BOX+1e-8;
  const inCourt=(i,x,y)=>Math.abs(x)<=W+1e-8&&y*side(i)<=0&&Math.abs(y)<=D+1e-8;
  function fault(m,reason){
    if(m.faults)return point(m,1-m.server,'双误');
    m.faults=1;m.phase='break';m.time=0;
    m.events.push({type:'fault',reason});
  }
  // Solve the parabola for a specified first bounce, adding height for near-net shots.
  function launch(m,i,kind,x,y,z,tx,ty,t){
    const f=y/(y-ty);
    if(f>0&&f<1)t=Math.max(t,Math.sqrt(Math.max(0,1.16-z*(1-f))*2/(G*f*(1-f))));
    m.ball={x,y,z,vx:(tx-x)/t,vy:(ty-y)/t,vz:G*t/2-z/t,tx,ty,left:t,
      from:i,kind,bounces:0,age:0};
    const p=m.players[i],opp=m.players[1-i];
    p.swing=.29;p.reach=Math.sign(x-p.x)||Math.sign(tx)||1;
    opp.wait=computer(m)&&i===0?[.43,.32,.21][m.level]+random(m)*.13:0;
    m.phase='play';m.time=0;m.rally++;
    const speed=Math.round(Math.hypot(m.ball.vx,m.ball.vy)*3.6);
    m.events.push({type:'hit',i,kind,x,y,z,speed});
  }
  function serve(m,kind){
    const i=m.server,p=m.players[i],safe=kind!=='drive',a=serveAim(m,safe);
    launch(m,i,'serve',p.x,p.y,2.92,a.x,a.y,safe?1.16:.89);
  }
  function shot(m,i,input){
    const b=m.ball,p=m.players[i],s=side(i);
    const cpu=computer(m)&&i===1,opp=m.players[1-i];
    let kind=input.hit,aim=input.aim??input.x??0;
    const volley=!b.bounces;
    if(cpu){
      const r=random(m);
      kind=Math.abs(opp.y)<5.5&&r<.66?'lob':r<.12+.045*m.level&&Math.abs(opp.y)>9?'drop':'drive';
      aim=(Math.abs(opp.x)<.65||random(m)<.32-m.level*.1?(random(m)<.5?1:-1):-Math.sign(opp.x))*(.56+.44*random(m));
      p.rush=kind==='drop'||random(m)<[.07,.22,.48][m.level];
    }
    const stretch=Math.max(0,Math.abs(b.x-p.x)-.85);
    const drop=kind==='drop',lob=kind==='lob';
    const tx=clamp(aim,-1,1)*(drop?2.82:3.55)+(random(m)-.5)*(.28+stretch*2);
    const ty=-s*(drop?1.8+random(m)*1.05:lob?10.9:volley?7.7:9.85+random(m)*1.1);
    const pace=(cpu?[14.4,16.7,19.2][m.level]:18.6)*(1-.24*stretch);
    const t=lob?1.86:drop?Math.max(.7,Math.abs(b.y-ty)/12.4):Math.max(.54,Math.abs(b.y-ty)/(pace+(volley?1.3:0)));
    launch(m,i,volley&&!drop&&!lob?'volley':kind,b.x,b.y,b.z,tx,ty,t);
  }
  function bounceSpeed(m,b){
    const c=courts[m.court];
    return [c.speed*(b.kind==='drop'?.45:1),c.bounce*(b.kind==='drop'?.78:1)];
  }
  // Predict a playable intercept using the same restitution as the live bounce.
  function intercept(m,i){
    const p=m.players[i],b=m.ball,s=side(i);
    const [roll,rebound]=bounceSpeed(m,b);
    let x=b.x,y=b.y,z=b.z,vx=b.vx,vy=b.vy,vz=b.vz;
    if(!b.bounces){
      let t=clamp((p.y-y)/vy,0,b.left);
      if(b.kind!=='serve'&&t<b.left&&s*(y+t*vy)>.55&&z+t*(vz-G*t/2)<2.28)
        return {x:x+vx*t,y:y+vy*t};
      x=b.tx;y=b.ty;vz=(G*b.left-vz)*rebound;z=0;vx*=roll;vy*=roll;
    }
    const end=(vz+Math.sqrt(vz*vz+2*G*z))/G;
    const t=clamp((p.y-y)/vy,Math.min(.16,end*.45),end*.7);
    return {x:x+t*vx,y:y+t*vy};
  }
  function move(m,i,a){
    const p=m.players[i],cpu=i===1&&computer(m),s=side(i),b=m.ball;
    p.swing=Math.max(0,p.swing-dt);p.wait=Math.max(0,p.wait-dt);
    let x=a.x||0,y=a.y||0;
    const receiving=b&&b.from!==i;
    const fatigue=Math.max(.43,1-Math.max(0,m.rally-5)*.065);
    const speed=(cpu?[4,5.15,6.15][m.level]:receiving&&(a.hit||!x&&!y)?6.15:7.65)*fatigue;
    if(cpu||a.hit||(!x&&!y)){
      let target=null;
      if(receiving){
        if(!p.wait)target=intercept(m,i);
      }else if(cpu&&b)target={x:b.tx*.26,y:s*(p.rush?3.35:10.25)};
      else if(!cpu&&b&&a.hit)target={x:p.x,y:p.y+y*5};
      else if(!cpu&&a.to)target=a.to;
      x=target?target.x-p.x:0;y=target?target.y-p.y:0;
    }
    const distance=Math.hypot(x,y),step=Math.min(distance,speed*dt);
    p.run=step>.004;
    if(!distance)return;
    p.foot+=step*2.6;
    p.x=clamp(p.x+x/distance*step,-5.8,5.8);
    p.y=s*clamp(s*(p.y+y/distance*step),.85,14);
  }
  function step(m,inputs=[]){
    if(m.phase==='end')return;
    m.time+=dt;
    if(m.phase==='break'){
      if(m.time>1.18){ready(m);m.events.push({type:'ready'})}
      return;
    }
    if(m.phase==='serve'){
      const i=m.server,a=inputs[i]||{};
      if(computer(m)&&i===1){
        if(m.time>=m.serveAt)serve(m,m.faults&&random(m)<.88?'drop':'drive');
      }else if(a.hit)serve(m,a.hit);
      return;
    }
    for(let i=0;i<2;i++)move(m,i,inputs[i]||{});
    const b=m.ball,old=b.y;
    b.age+=dt;b.left-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=dt*(b.vz-G*dt/2);b.vz-=G*dt;
    const i=1-b.from,p=m.players[i],a=inputs[i]||{};
    if(old*b.y<=0&&b.z<.96){
      if(b.kind==='serve')fault(m,'下网');else point(m,i,'下网');
      return;
    }
    if(b.z<=0){
      b.z=0;
      if(b.bounces)return point(m,b.from,'二跳');
      b.x=b.tx;b.y=b.ty;
      if(b.kind==='serve'&&!inBox(m.sign,b.from,b.x,b.y))return fault(m,'发球出界');
      if(!inCourt(b.from,b.x,b.y))return point(m,i,'出界');
      const [roll,rebound]=bounceSpeed(m,b);
      b.vx*=roll;b.vy*=roll;b.vz=-b.vz*rebound;b.bounces++;
      m.events.push({type:'bounce',x:b.x,y:b.y});
    }
    if(b.kind==='serve'&&!b.bounces)return;
    if(b.y*side(i)<.4||b.z>2.36||b.z<.23||p.wait>0)return;
    if(Math.abs(p.x-b.x)<=1.39&&Math.abs(p.y-b.y)<=1.02&&(a.hit||computer(m)&&i===1))shot(m,i,a);
  }
  function save(m){
    if(m.mode!=='cup'||m.winner!==null)return null;
    const {court,games,points,won,seed,faults,best}=m;
    return JSON.stringify({v:1,court,games,points,won,seed,faults,best});
  }
  function restore(raw){
    try{
      const d=JSON.parse(raw),nat=(n,max=999999)=>Number.isInteger(n)&&n>=0&&n<=max;
      const pair=(p,max)=>Array.isArray(p)&&p.length===2&&p.every(n=>nat(n,max));
      if(d.v!==1||!nat(d.court,2)||!nat(d.seed,4294967295)||!pair(d.games,2)||!pair(d.points)||!pair(d.won)||!nat(d.best)||!nat(d.faults,1))return null;
      const tie=total(d.games)===4,[a,b]=d.points;
      if(Math.max(a,b)>=(tie?7:4)&&Math.abs(a-b)>=2)return null;
      if(d.won.some((n,i)=>n<d.points[i]+4*d.games[i]))return null;
      const m=create('cup',d.court);
      Object.assign(m,{tie,points:d.points,games:d.games,won:d.won,best:d.best,seed:d.seed,faults:d.faults});
      ready(m);return m;
    }catch{return null}
  }
  return {courts,dt,D,W,BOX,create,computer,server,label,situation,point,serveAim,inBox,inCourt,intercept,step,save,restore};
})();
if(typeof module==='object')module.exports=Tennis;
