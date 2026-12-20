'use strict';
// All coordinates are in metres on a 68 × 42 m pitch. In the simulation the
// attacking side always goes right. Only the renderer mirrors away attacks.
const ClubMotion=(()=>{
  const formations=['231','321','222','132'];
  const lines=formations.map(s=>[0,...Array.from(s).flatMap((v,r)=>Array(Number(v)).fill(r+1))]);
  const slots=f=>lines[f].slice();
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const dist=(a,b)=>Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2);
  const at=(x,y,z=0)=>({x,y,z});
  const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
  const between=(a,b,t)=>at(lerp(a.x,b.x,t),lerp(a.y,b.y,t),lerp(a.z||0,b.z||0,t));
  const lane=(s,i)=>(i-(s.indexOf(s[i])+s.lastIndexOf(s[i]))/2)*(s.lastIndexOf(s[i])-s.indexOf(s[i])===2?11:15);
  const group=(s,r)=>s.flatMap((v,i)=>v===r?[i]:[]);
  const step=.16;
  // Independent scene RNG means watching, pausing and replaying use no match RNG.
  function random(seed){
    return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  }
  function shape(f,side){
    const s=lines[f];
    return s.map((r,i)=>at(side?68-[2.1,15,25,31][r]:[2.1,15,25,31][r],lane(s,i)*1.13))
  }
  const labels=['撞墙配合','斜插身后','抢断快攻','大脚转移','边路套上','倒三角回传','回做远射','内切打门','二点跟进','角球争顶','任意球配合','中圈开球'];
  // Build a sequence of calls for the ball. A destination is a run target, not
  // a warp point. The pass is aimed at where that runner can actually arrive.
  function pattern(e){
    const s=lines[e.forms[0]], w=e.wing?1:-1, r=e.route, f=e.shooter;
    const mids=group(s,2).filter(i=>i!==f),fw=group(s,3),dm=group(s,1);
    const near=arr=>w>0?arr.at(-1):arr[0];
    const far=arr=>w>0?arr[0]:arr.at(-1);
    const wing=near(mids),pivot=far(mids),back=near(dm),target=near(fw);
    const rand=random(e.run),roll=rand(),skew=rand()*3-1.5;
    let id=r*3+Math.floor(roll*3);
    if(e.plans[0]===1&&r===0&&roll<.7)id=2;
    if(e.plans[0]===0&&r===0&&roll>.4)id=0;
    if(e.origin===1)id=11;
    if(e.origin===2)id=9;
    if(e.origin===3)id=10;
    const calls=[];
    function receive(i,x,y,kind='pass',hold=.48){
      // A sole midfielder may be both pivot and wide player.
      if(calls.at(-1)?.i===i){
        const prev=calls.at(-1);
        prev.x=x;prev.y=w*y;prev.hold=Math.min(1.5,prev.hold+hold);
        return
      }
      calls.push({i,x,y:w*y,kind,hold:hold*(.87+rand()*.24)})
    }
    const counter=id===2||e.plans[0]===1;
    if(id===9){
      receive(wing,67.4,20.5,'corner',.81);
      receive(f,62+skew,skew-1,'header',.11)
    }else if(id===10){
      receive(wing,47,5+skew,'free',.8);
      receive(f,49,-1+skew,'roll',.31)
    }else{
      if(id===11){
        receive(target,33.75,0,'kickoff',.38);
        receive(back,29,7,'pass',.4)
      }else if(id===2){
        receive(back,30+skew,9,'steal',.47)
      }else if(id===3){
        receive(far(dm),21,-11,'carry',.68)
      }else if(id===6){
        receive(back,27+skew,5,'carry',.42)
      }else if(id===8){
        receive(far(dm),26+skew,-10,'steal',.41)
      }else if(!counter&&e.origin===4){
        receive(0,5,skew,'restart',.43);
        receive(back,22,10,'drive',.46)
      }else{
        receive(back,24+skew,7+rand()*5,'carry',counter?.36:.65)
      }
      if(r===0){
        if(id===0){
          receive(wing,38,8,'pass',.35);
          receive(f,45,3,'pass',.19);
          receive(wing,45,9,'layoff',.51)
        }else{
          if(!counter&&mids.length>1)receive(pivot,34,-6,'pass',.37);
          receive(wing,45,10+skew,'drive',counter?.43:.75)
        }
        receive(f,59+skew,-3+skew,'through',.45)
      }else if(r===1){
        if(id!==3&&!counter&&wing!==pivot)receive(pivot,36,-4,'pass',.38);
        receive(wing,55,17.5,'switch',id===5?1.54:1.16);
        if(id===5)receive(f,56,2+skew,'cutback',.33);
        else receive(f,62+skew,-2+skew,'header',.13)
      }else{
        if(id===8){
          receive(target,46,-5,'drive',.28);
          receive(wing,47,11,'pass',.32);
          receive(f,51+skew,1,'layoff',.28)
        }else{
          receive(wing,43,14,'pass',.53);
          if(id!==7)receive(target,54,6+skew,'drive',.37);
          receive(f,49+skew,id===7?5:-3,'layoff',id===7?.82:.58)
        }
      }
    }
    return {id,calls,wing,pivot,counter}
  }
  function init(e,scheme){
    const {id,calls,counter}=scheme, first=calls[0], w=e.wing?1:-1;
    const rand=random(e.run+911);
    const out=[];
    for(let i=0;i<14;i++){
      const defending=i>=7,k=i%7,s=lines[e.forms[+defending]], r=s[k];
      const width=lane(s,k),high=e.plans[1]===2?3:0;
      let x=defending?[66.2,47,37,26][r]-high:[2.8,19,30,39][r];
      let y=width+(r?rand()*3-1.5:0);
      if(counter&&r)x+=defending?-3:2;
      if(id===11&&r)x=defending?[0,51,42,39][r]:[0,20,26,31][r];
      if(id===9&&r){
        x=defending?[0,62,56,44][r]:[0,40,51,57][r];y*=.68;
        if(!defending&&i===e.shooter)y=3*w
      }
      if(id===10&&r){x=defending?[0,60,54,42][r]:[0,32,45,55][r];y*=.8}
      if(!defending&&k===first.i){x=first.x;y=first.y}
      if(!defending&&k===scheme.wing&&id===3)y=14*w;
      if(!defending&&k===e.shooter&&e.route===2)y=clamp(y,-6,6);
      if(defending&&!r&&id===9){x=66;y=1.6*w}
      if(!defending&&r===3&&id===11&&k!==first.i)x=31;
      out.push({x,y,vx:0,vy:0,d:0})
    }
    return out
  }
  function predict(p,target,seconds,speed){
    const gap=dist(p,target);
    const travel=clamp(speed*seconds-.75,0,gap);
    return between(p,target,gap?travel/gap:0)
  }
  // Field players arrive with inertia. Defenders face their own goal while
  // recovering, close the lane from its goal side, and leave cover behind.
  function move(state,e,scheme,part,owner,recv,progress,dt,ball){
    const {calls,id}=scheme, w=e.wing?1:-1;
    const high=e.plans[1]===2,slow=e.plans[1]===1;
    const stride=e.order*(e.side?-1:1);
    const shift=ball.x,offset=ball.y;
    const next=calls[part+1],last=part>=calls.length-2;
    const backLine=clamp(43+(shift-24)*.47+(slow?2:high?-3:0)+stride,37,62);
    const press=high?1.1:slow?.18:.57;
    let close=8,small=1e6;
    for(let k=8;k<14;k++){
      const a=state[k],gap=dist(a,ball)+Math.max(0,a.x-ball.x-5)*.16;
      if(gap<small){small=gap;close=k}
    }
    for(let k=0;k<14;k++){
      const p=state[k],guard=k>=7,index=k%7,s=lines[e.forms[+guard]],role=s[index];
      const wide=lane(s,index);
      let x,y,urgency=.74;
      if(!role){
        if(guard){
          // Cut down the angle, not a fixed animation towards the shot.
          x=66.7-clamp((shift-43)*.12,0,2.55);
          y=clamp(offset*(68-x)/Math.max(5,68-shift),-2.65,2.65)
        }else{x=clamp(shift*.18,2,9);y=offset*.13}
      }else if(!guard){
        const ahead=clamp(shift+(e.plans[0]===1?4:2)+stride,13,59);
        x=clamp(ahead+[0,-15,-2,10][role],[0,15,25,35][role],[0,43,54,62][role]);
        y=wide*(role===3?.78:1)+offset*.18;
        if(role===3&&k!==e.shooter){
          // A second forward peels away from the near post.
          y=(last?-w*8:wide);x+=last?2:0
        }
        if(k===e.shooter){
          x=Math.min(backLine-.95,shift+15);
          y=last?3*w:clamp(wide*.6+w*3,-9,9);
          if(e.route===2){x=Math.min(x,47);y=-3*w}
          if(id===9){x=60;y=1*w}
        }
        if(k===scheme.wing&&e.route===1&&k!==e.shooter){y=w*17.4;x=Math.min(59,shift+12)}
        // Look two passes ahead: run off the ball before the kick.
        const goal=calls[part+2];
        if(goal?.i===k&&k!==owner&&k!==recv){
          x=Math.min(goal.x,role===3?backLine-.45:shift+17);
          y=lerp(y,goal.y,.61);urgency=.93
        }
        if(k===owner){
          const a=calls[part],fixed=['kickoff','free','corner','restart'].includes(a.kind);
          x=fixed?a.x:a.x+(a.kind==='switch'?6:2.5);
          y=fixed?a.y:a.y*.87;
          urgency=.79
        }
        if(k===recv&&next){
          x=next.x;y=next.y;urgency=1;
          if(next.kind==='through'&&progress<.23)x=Math.min(x,backLine)
        }
      }else{
        x=backLine-[0,0,9,17][role];
        y=wide*.82+offset*.28;
        // Cover the nearest run from the inside. A correct call draws an
        // extra defender to the lane, a bad one opens up the far side.
        if(role===1||role===2&&last){
          const mark=state[role===1?e.shooter:scheme.wing];
          const near=Math.abs(mark.y-y)<(role===1?12:8);
          if(near){
            const weight=clamp((last?.68:.32)+e.read*.14,.15,.92);
            x=lerp(x,mark.x+1.5,weight);y=lerp(y,mark.y*.87,weight)
          }
        }
        if(k===close&&small<13){
          x=lerp(x,shift+.88,press+.14);y=lerp(y,offset,Math.min(1,press+.26));urgency=1
        }
        if(last&&role===1&&e.read===1){
          x=lerp(x,calls.at(-1).x+.55,.42);y=lerp(y,calls.at(-1).y,.49)
        }
      }
      // Separation forces keep runners from stacking into a single sprite.
      let sx=0,sy=0;
      for(let j=1;j<14;j++){
        if(k===j||j===7)continue;
        const other=state[j],dx=p.x-other.x,dy=p.y-other.y;
        if(Math.abs(dx)>3||Math.abs(dy)>3)continue;
        const gap=Math.sqrt(dx*dx+dy*dy)||.01;
        const space=(j>=7)===guard?2.9:1.55;
        if(gap<space){sx+=dx*(space-gap)/gap;sy+=dy*(space-gap)/gap}
      }
      const dx=x-p.x,dy=y-p.y,len=Math.sqrt(dx*dx+dy*dy);
      const max=urgency*(5.1+e.pace[k]*.027);
      const scale=Math.min(1.85,max/Math.max(len,.001));
      let u=dx*scale+sx*3.4,v=dy*scale+sy*3.4;
      const ratio=Math.min(1,max/Math.max(.001,Math.sqrt(u*u+v*v)));
      u=u*ratio-p.vx;v=v*ratio-p.vy;
      const accel=Math.min(1,dt*(role?10.8:13)/Math.max(.001,Math.sqrt(u*u+v*v)));
      p.vx+=u*accel;p.vy+=v*accel;
    }
    for(const p of state){
      p.x=clamp(p.x+p.vx*dt,.5,67.55);p.y=clamp(p.y+p.vy*dt,-20.5,20.5);
      p.d+=Math.sqrt(p.vx*p.vx+p.vy*p.vy)*dt
    }
  }
  const foot=(p,z=0)=>at(p.x+(z?.08:.49),p.y+.1,z);
  function flight(link,u){
    const t=clamp(u,0,1),h=4*t*(1-t);
    const q=between(link.from,link.to,t+link.drag*h*.25);
    q.z+=h*link.height;
    q.y+=h*link.curve;
    return q
  }
  function leg(kind,a,b,t0,t1,height=0,curve=0,drag=.1){
    return {kind,from:a,to:b,t0,t1,height,curve,drag}
  }
  function plan(e,keep=false){
    const scheme=pattern(e),{calls}=scheme;
    const rand=random(e.run+127),state=init(e,scheme);
    const frames=[],links=[],risks=[];
    let t=0,holder=calls[0].i;
    const snap=()=>{if(keep)frames.push({t,players:state.map(p=>({...p}))})};
    snap();
    function run(seconds,index,owner,receiver,from,to){
      const count=Math.ceil(seconds/step),dt=seconds/count;
      for(let j=0;j<count;j++){
        const u=(j+.5)/count;
        move(state,e,scheme,index,owner,receiver,u,dt,from?between(from,to,u):state[owner]);
        t+=dt;snap()
      }
    }
    for(let n=0;n<calls.length;n++){
      const a=calls[n],b=calls[n+1];
      const wait=a.hold,start=t;
      const z=a.kind==='header'?1.65:0;
      const before=foot(state[holder],z);
      run(wait,n,holder,b?.i??-1);
      const from=foot(state[holder],z);
      links.push({...leg('control',before,from,start,t),actor:holder,action:a.kind});
      if(!b)break;
      const first=t,wide=b.kind==='header'||b.kind==='switch';
      const velocity=wide?17+rand()*3:b.kind==='through'?16+rand()*3:13+rand()*4;
      const speed=4.8+e.pace[b.i]*.026;
      const target=predict(state[b.i],b,dist(from,state[b.i])/velocity,speed);
      const duration=clamp(dist(from,target)/velocity,.36,2.35);
      const opposition=state.slice(8).map(p=>at(p.x,p.y));
      run(duration,n,-1,b.i,from,target);
      const to=foot(state[b.i],b.kind==='header'?1.65:0);
      const loft=b.kind==='header'?clamp(duration*duration*1.23,1.2,4.7):
        b.kind==='switch'&&duration>1.18?duration*duration*1.12:b.kind==='drive'?.51:.085;
      const curve=(e.wing?1:-1)*(wide?1.55:.22)*(e.sky===2?1.35:1);
      const pass=leg(b.kind,from,to,first,t,loft,curve,wide?.09:.18);
      pass.actor=holder;pass.receiver=b.i;
      links.push(pass);
      // Compare arrival times, including ball altitude. A cross may fly over a
      // perfectly placed marker but still lose the aerial duel at the far post.
      let best={gap:1e4};
      for(let j=8;j<14;j++){
        for(const u of [.24,.42,.60,.79,.97]){
          const q=flight(pass,u);
          const guard=between(opposition[j-8],state[j],u);
          const gap=dist(q,guard)+Math.max(0,q.z-1.65)*3;
          if(gap<best.gap)best={gap,guard,u,q,j,link:links.length-1}
        }
      }
      risks.push(best);holder=b.i
    }
    const strike=links.at(-1).to;
    const pressure=Math.min(...state.slice(8).map(p=>dist(strike,p)));
    let blocker=-1;
    for(let j=8;j<14;j++){
      const p=state[j];
      if(p.x>strike.x+.58&&Math.abs(p.y-strike.y)<1.45&&dist(strike,p)<3.1&&
        (blocker<0||p.x<state[blocker].x))blocker=j
    }
    const distance=dist(strike,{x:68,y:0});
    let cut=risks.at(-1);
    for(let i=0;i<risks.length-1;i++){
      const k=risks[i];
      if(k.gap+1.1<cut.gap&&k.link>1)cut=k
    }
    return {frames,links,cut,pressure,blocker,distance,strike,scheme,state,t}
  }

  // Interpolate samples at the renderer's refresh rate. Nothing in this
  // function changes simulation state. A replay can seek in either direction.
  function pose(frames,t){
    let l=0,r=frames.length-1;
    while(l+1<r){const k=(l+r)>>1;if(frames[k].t<=t)l=k;else r=k}
    const a=frames[l],b=frames[r],u=clamp((t-a.t)/(b.t-a.t),0,1);
    return a.players.map((p,i)=>{
      const q=b.players[i];
      return {x:lerp(p.x,q.x,u),y:lerp(p.y,q.y,u),vx:lerp(p.vx,q.vx,u),vy:lerp(p.vy,q.vy,u),d:lerp(p.d,q.d,u)}
    })
  }
  function clip(e){
    const data=plan(e,true),{frames,links,scheme,cut}=data;
    const rand=random(e.run+319);
    let end,owner,dive=0,brace=0;
    if(e.result==='cut'){
      // The closest defender steps across the line. For overhit passes the
      // ball travels beyond the intended receiver, not back into their feet.
      links.length=cut.link+1;
      const ball=links.at(-1);
      const part=clamp(cut.u,.29,.99);
      end=lerp(ball.t0,ball.t1,part);
      owner=cut.j;
      const p=pose(frames,end)[owner];
      const contact=between(p,flight(ball,part),Math.min(.82,1/Math.max(.01,cut.gap)));
      contact.z=Math.min(1.74,cut.q.z);
      ball.to=contact;ball.t1=end;ball.curve*=part;ball.height*=part*part;
      ball.receiver=owner;
      brace=clamp(contact.y-p.y,-1,1)
    }else{
      const source=data.strike,near=source.y>0?1:-1;
      const post=rand()<.35?near:-near;
      const keeper=data.state[7];
      const distance=data.distance;
      const header=source.z>1;
      const speed=header?15+rand()*5:e.route===2?23+rand()*6:19+rand()*6;
      const target=at(68.65,post*(1.3+rand()*2.02),.18+rand()*1.83);
      let kind='shot';
      owner=7;
      if(e.result==='post'){target.x=68;target.y=post*3.77}
      if(e.result==='miss'){
        if(rand()<.54)target.y=post*(4.4+rand()*3.2);
        else target.z=2.9+rand()*1.3;
        target.x=69.8
      }
      if(e.result==='save'){
        target.x=keeper.x-.5;
        target.y=clamp(keeper.y+post*clamp(distance*.13,.7,2.5),-3.45,3.45);
        target.z=clamp(target.z,.45,1.98)
      }
      if(e.result==='block'){
        owner=data.blocker<0?8:data.blocker;
        const mark=data.state[owner];
        target.x=mark.x-.14;target.y=mark.y;target.z=.46;
        kind='block'
      }
      dive=owner===7?clamp((target.y-keeper.y)*.64,-1,1):0;
      if(e.result==='goal')dive*=rand()<.34?-.77:.76;
      end=data.t+clamp(dist(source,target)/speed,kind==='block'?.064:.17,1.55);
      const bend=kind==='block'?0:e.route===2?near*1.06:near*.32;
      const shot=leg(kind,source,target,data.t,end,header?.14:distance>17?.52:.21,bend,.04);
      shot.actor=e.shooter;
      links.push(shot)
    }
    const last=links.at(-1),point=last.to;
    const goal=e.result==='goal';
    const stay=goal?1.88:(e.result==='cut'?.68:1.11);
    const loose=e.result==='post'||e.result==='block'||e.result==='save'&&Math.abs(dive)>.74;
    const bounce=goal?at(69.54,point.y*.85,.18):loose?
      at(clamp(point.x-3.7,1,66.6),point.y+(point.y>0?1:-1)*3,.14):
      e.result==='miss'?at(71.4,point.y*1.1,.12):
      at(point.x+(owner===7?-.28:-.51),point.y,owner===7?.82:.11);
    const tail=leg('rebound',point,bounce,end,end+Math.min(stay,.74),loose?.56:goal?.19:.04,0,.71);
    const finish=pose(frames,Math.min(end,data.t));
    const after=goal?1.4:.93;
    const speed=clamp((end+stay)/6.1,1.05,1.69);
    return {e,frames,links,end,owner,loose,dive,brace,finish,tail,after,scheme,
      time:end+stay,ms:Math.round((end+stay)/speed*1000)}
  }
  function sample(scene,t){
    const {e,end,owner,links,finish,frames,tail,dive,brace}=scene;
    t=clamp(t,0,scene.time);
    const last=links.at(-1),finalTime=Math.min(end,frames.at(-1).t);
    const players=t<finalTime?pose(frames,t):finish.map(p=>({...p}));
    const elapsed=Math.max(0,t-finalTime),after=Math.max(0,t-end);
    const active=t<end?links.find(k=>k.t1>t):tail;
    const segment=active||tail;
    const progress=clamp((t-segment.t0)/(segment.t1-segment.t0),0,1);
    let ball=flight(segment,progress);
    let carrier=-1;
    if(segment.kind==='control'){
      const p=players[segment.actor];
      carrier=segment.actor;
      const step=Math.sin(p.d*3.62);
      ball=foot(p,segment.to.z);
      if(!ball.z){
        const dribble=Math.sin(Math.PI*progress);
        ball.x+=.26*dribble*(step+.5);
        ball.y+=.25*dribble*Math.cos(p.d*3.62);
        ball.z=.13*dribble*Math.abs(step)
      }
    }else if(t>=end&&!scene.loose&&['cut','save'].includes(e.result))carrier=owner;
    for(let i=0;i<players.length;i++){
      const p=players[i];
      if(elapsed){
        const drift=(1-Math.exp(-elapsed*3))*.32;
        p.x+=p.vx*drift;p.y+=p.vy*drift;p.d+=Math.sqrt(p.vx*p.vx+p.vy*p.vy)*drift;
        p.vx*=Math.exp(-elapsed*3);p.vy*=Math.exp(-elapsed*3)
      }
      p.kick=0;p.dive=0;p.jump=0;p.hands=0;p.stretch=0;
      for(const link of links){
        if(i!==link.actor||link.kind!=='control')continue;
        const delta=t-link.t1;
        if(link.from.z>1){
          p.jump=Math.max(0,1-(delta+.07)**2/.18);
        }else if(delta>-.24&&delta<.24){
          p.kick=Math.sin((delta+.072)*11)*Math.max(0,1-(delta/.24)**2)
        }
      }
      if(i===owner&&e.result==='cut'){
        const reach=smooth((t-end+.37)/.37);
        p.x=lerp(p.x,last.to.x+.26,reach);
        p.y=lerp(p.y,last.to.y,reach);p.stretch=brace*reach;
        if(last.to.z>1)p.jump=Math.max(0,1-(t-end)**2/.19)
      }
      if(i===7&&e.result!=='cut'&&e.result!=='block'){
        const react=Math.min(.42,(last.t1-last.t0)*.87);
        const reach=smooth((t-end+react)/react);
        p.dive=dive*reach;
        p.x-=.33*Math.abs(p.dive);
        p.y+=p.dive*(e.result==='save'?Math.max(.22,Math.abs(last.to.y-finish[i].y)-.52):.85);
        p.hands=reach;
        if(last.to.z>1.55)p.jump=reach*.58*(1-smooth(after/.55))
      }
      if(i===e.shooter&&e.result==='goal'&&after>0){
        p.hands=smooth(after/.48);p.jump=Math.max(0,1-(after-.91)**2/.12);
        p.y+=Math.sign(p.y||1)*2.4*smooth(after/1.55)
      }
      p.x=clamp(p.x,.32,67.7);p.y=clamp(p.y,-20.7,20.7)
    }
    return {players,ball,carrier,segment,progress,t,after,done:t>=end}
  }
  return {formations,slots,shape,labels,plan,clip,sample,flight}
})();
if(typeof module!=='undefined')module.exports=ClubMotion;
