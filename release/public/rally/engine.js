'use strict';
(function (root) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
  const mod = (v, n) => ((v % n) + n) % n;
  const circuits = [
    { name:'蓝湾公路', weather:'晴', road:'柏油', tip:'长直道接海湾大弯，过桥后开涡轮。', cut:[2,5], goal:0,
      points:[[0,0],[430,0],[700,-60],[975,-130],[1100,-360],[925,-550],[585,-605],[245,-735],[-190,-675],[-380,-430],[-310,-95]] },
    { name:'暮松山口', weather:'落日', road:'砂石', tip:'林间连续弯，砂石胎能走林道抢线。', cut:[3,6], goal:0,
      points:[[0,0],[340,0],[510,-200],[785,-225],[1130,-215],[1270,-540],[950,-690],[675,-580],[475,-790],[115,-900],[-165,-760],[-90,-490],[-370,-250],[-280,-45]] },
    { name:'雨港折返', weather:'阵雨', road:'柏油', tip:'湿滑回头弯前收油，沿码头进弯。', cut:[6,9], goal:0,
      points:[[0,0],[470,0],[865,-40],[1000,-265],[820,-395],[350,-300],[195,-475],[445,-720],[275,-1010],[-55,-900],[-310,-650],[-480,-330],[-345,-60]] },
    { name:'白夜冰湖', weather:'飘雪', road:'冻土', tip:'结冰下坡连着发卡弯，留意转向不足。', cut:[5,8], goal:0,
      points:[[0,0],[290,0],[530,-160],[835,-40],[1200,-80],[1390,-385],[1350,-760],[1075,-955],[810,-720],[915,-470],[630,-390],[325,-710],[-130,-825],[-400,-530],[-310,-120]] }
  ];
  // Bake smooth closed roads and a tangent-matched dirt spur into arc length tables.
  function bake(spec, id) {
    const pts = spec.points, nodes = [], marks = [];
    const at = i => pts[mod(i,pts.length)];
    function push(list, x, y) {
      const p = list[list.length-1];
      list.push({x,y,d:p ? p.d + Math.hypot(x-p.x,y-p.y) : 0});
    }
    for(let i=0;i<pts.length;i++){
      for(let j=0;j<80;j++){
        const t=j/80;
        const xy=at(i).map((b,k)=>{
          const a=at(i-1)[k], c=at(i+1)[k], d=at(i+2)[k];
          return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
        });
        push(nodes,...xy);
        if(!j) marks.push(nodes[nodes.length-1]);
      }
    }
    push(nodes,...pts[0]);
    const L=nodes[nodes.length-1].d;
    function sample(list,d) {
      let l=0, r=list.length-1;
      while(r-l>1){const m=(l+r)>>1;if(list[m].d<=d)l=m;else r=m}
      const a=list[l], b=list[r], t=(d-a.d)/(b.d-a.d);
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    }
    const start=marks[spec.cut[0]].d, end=marks[spec.cut[1]].d;
    const branch=[];
    function raw(d){return sample(nodes,mod(d,L))}
    function tangent(d){
      const a=raw(d-8),b=raw(d+8);
      return Math.atan2(b.y-a.y,b.x-a.x);
    }
    const a=raw(start),b=raw(end),h=tangent(start),g=tangent(end);
    const arm=Math.hypot(a.x-b.x,a.y-b.y)*.27;
    for(let i=0;i<=240;i++){
      const t=i/240,u=1-t;
      push(branch,...['x','y'].map((k,j)=>{
        const fn=j?Math.sin:Math.cos;
        return a[k]*(u*u*u+3*u*u*t)+3*arm*u*t*(u*fn(h)-t*fn(g))+b[k]*(3*u*t*t+t*t*t);
      }));
    }
    const ratio=branch[240].d/(end-start);
    const inside=s=>s>=start&&s<end;
    function point(s,cut=false) {
      s=mod(s,L);
      return cut && inside(s) ? sample(branch,(s-start)*ratio) : raw(s);
    }
    function bearing(s,cut) {
      const p=point(s-12,cut),q=point(s+12,cut);
      return Math.atan2(q.y-p.y,q.x-p.x);
    }
    function pose(s,offset=0,cut=false){
      const p=point(s,cut), r=bearing(s,cut);
      return {x:p.x-offset*Math.sin(r),y:p.y+offset*Math.cos(r),r};
    }
    // Work in metres of track geometry (not elapsed time). A shortcut has
    // different apexes and a shorter run-in, even at the same race progress.
    function distance(s,cut){
      return cut?s-clamp(s-start,0,end-start)*(1-ratio):s;
    }
    function bends(cut){
      const out=[];
      for(let s=0;s<L;s+=8){
        const turn=angle(bearing(s+48,cut)-bearing(s,cut));
        if(Math.abs(turn)<.142)continue;
        const last=out.at(-1),dir=Math.sign(turn);
        if(!last||last.dir!==dir||distance(s,cut)-distance(last.end,cut)>68){
          out.push({dir,end:s,peak:Math.abs(turn),apex:s+24});
        }else{
          last.end=s;
          if(Math.abs(turn)>last.peak){last.peak=Math.abs(turn);last.apex=s+24}
        }
      }
      return out.map(q=>({...q,along:distance(q.apex,cut)}));
    }
    const corners=[bends(false),bends(true)];
    const gates=[.095,.28,.48,.68,.865].filter(q=>!inside(q*L)).map((q,i)=>({s:q*L,off:i%2?-22:22}));
    return {...spec,id,corners,distance,goal:[26,32,31,40][id],gates,nodes,branch,marks,L,start,end,ratio,inside,point,bearing,pose};
  }
  const tracks=circuits.map(bake);
  const tyres=['公路','砂石','雨雪'], gears=['均衡','短齿','长齿'];
  const drivers=['你','林隼','赤狐','雪鸮'];
  const dt=1/60, score=[10,7,5,3], serviceTicks=90;
  // Rivals spend two upgrade points before round three and two before
  // round four. Their setups never depend on the human's position.
  const rivalParts=[[0,0,0],[0,0,0],[1,0,0],[1,1,0]];
  const forecasts=['阵雨','浓雾','落日','暴雪'];
  const contracts=[
    {name:'精准收漂',need:3,field:'perfects',reward:'后续轮胎磨损减半',cash:1},
    {name:'穿补能门',need:4,field:'hits',reward:'立即充满涡轮',cash:1},
    {name:'尾流超车',need:1,field:'passes',reward:'本次尾流加速延长 1 秒',cash:2}
  ];
  function challenge(c){
    const job=contracts[c.job];
    return {...job,count:Math.min(job.need,c[job.field]),done:c[job.field]>=job.need};
  }
  const defaults=()=>({tyre:0,gear:0,assist:true});
  function car(i,setup){
    return {i,s:0,lap:0,off:[-12,12,-36,36][i],v:0,yaw:0,slip:0,charge:45,
      boost:0,drift:0,heat:0,hot:false,gate:0,flash:0,skid:false,cut:false,take:false,time:0,split:0,lapTime:0,
      tyre:setup.tyre,gear:setup.gear,assist:setup.assist,edge:false,
      wheel:0,tail:0,slide:0,apex:0,driftHeld:false,boostHeld:false,window:false,
      kick:0,perfects:0,hits:0,lock:0,cool:0,
      draft:0,target:-1,side:0,pull:0,wake:0,block:false,passes:0,passed:0,passFlash:0,seen:0,lastPass:0,draftPass:false,
      gridTyre:setup.tyre,service:-1,pit:0,wear:0,job:0,paid:false,prize:0};
  }
  function cup(){
    return {stage:0,points:[0,0,0,0],wins:[0,0,0,0],parts:[0,0,0],cash:2,history:[],service:-1,job:0};
  }
  function tune(c,k){
    if(!c||c.stage>=4||![0,1,2].includes(k)||c.parts[k]>=2||c.cash<2)return false;
    c.cash-=2;c.parts[k]++;return true;
  }
  function race(id=0,setup=defaults(),season=null){
    const cupMode=!!season;
    if(season)id=season.stage;
    const cars=[car(0,setup)];
    if(cupMode){
      cars[0].service=season.service;
      cars[0].job=season.job;
    }
    if(cupMode) for(let i=1;i<=3;i++){
      const bot=car(i,{tyre:[0,1,2,2][id],gear:[0,0,1,2][i],assist:true});
      bot.take=i===2||i===1&&id===1||i===3&&id>=2;
      if(i===2)bot.tyre=1;
      if(i===3)bot.tyre=2;
      bot.service=[[-1,2,-1,-1],[-1,-1,1,-1],[-1,0,1,-1],[-1,2,-1,-1]][id][i];
      bot.gridTyre=bot.tyre;
      bot.job=[0,0,2,1][i];
      cars.push(bot);
    }
    return {id,cars,laps:cupMode?2:1,season,tick:0,done:false,rank:0,trace:[]};
  }
  function weather(r,c=r.cars[0]){
    return c.lap>=1&&r.laps===2?forecasts[r.id]:tracks[r.id].weather;
  }
  function grip(tyre,road,sky) {
    const wet=['阵雨','飘雪','暴雪'].includes(sky);
    return (road==='砂石'?[.72,1,.82]:road==='冻土'?[.59,.8,.98]:
      wet?[.69,.74,1]:[1,.85,.89])[tyre]*(wet&&road==='砂石'?.88:1);
  }
  function bend(t,c){
    const use=c.cut||(!t.inside(c.s)&&c.take);
    const h=t.bearing(c.s,use);
    const near=angle(t.bearing(c.s+48,use)-h);
    const far=angle(t.bearing(c.s+145,use)-h);
    return {near,far};
  }
  function route(t,c){return t.inside(c.s)?c.cut:c.take}
  function corner(t,c){
    const cut=route(t,c),along=t.distance(c.s,cut);
    // The current drift keeps its original apex even on the way out.
    if(c.slide)return {dir:c.slide,dist:t.distance(c.apex,cut)-along,apex:c.apex};
    const next=t.corners[+cut].find(q=>q.along>along+5&&q.apex>c.lock);
    return next?{dir:next.dir,dist:next.along-along,apex:next.apex}:null;
  }
  function canSlide(c,q){
    return !!(q&&q.dist<=136&&c.v>49&&!c.hot&&!c.pit&&!c.edge&&!c.cool&&!c.slide);
  }
  function earnings(r){
    const p=r.cars[0];
    return (r.rank<=2?2:1)+(p.paid?contracts[p.job].cash:0);
  }
  function changePlan(r,tyre){
    if(!r.season||r.done||r.cars[0].lap||!Number.isInteger(tyre)||tyre< -1||tyre>2)return false;
    r.cars[0].service=r.season.service=tyre;
    return true;
  }
  function approach(value,target,step){return value+clamp(target-value,-step,step)}
  function startSlide(c,q,input,parts,t){
    const held=!!input.drift;
    c.kick=Math.max(0,c.kick-dt);
    c.boost=Math.max(0,c.boost-dt);
    c.cool=Math.max(0,c.cool-dt);
    c.heat=clamp(c.heat+(held?.53:-.94)*dt,0,1);
    if(c.heat>=1)c.hot=true;
    if(c.heat<=.1)c.hot=false;
    if(held&&!c.driftHeld&&canSlide(c,q)&&!input.brake&&(input.steer||0)*q.dir>-.8){
      c.slide=q.dir;c.apex=q.apex;c.drift=0;
    }
    const pushed=!!input.boost;
    if(pushed&&!c.boostHeld&&!c.boost&&c.charge>=40&&c.v>18&&!input.brake){
      c.boost=1.42+.23*parts[2];c.charge-=40;
    }
    c.boostHeld=pushed&&(c.v>18||c.boostHeld);
    c.driftHeld=held;
    if(c.slide){
      const broken=c.edge||c.hot||c.v<38||input.brake||q.dist< -92;
      c.window=!broken&&c.drift>=.30&&q.dist<=15&&q.dist>=-52;
      if(!held||broken){
        if(c.window){
          c.perfects++;
          c.charge=Math.min(100,c.charge+24+parts[2]*3);
          c.kick=.78;
          c.v=Math.min(204,c.v+15);
        }else if(!broken&&c.drift>.30){
          c.charge=Math.min(100,c.charge+6);
        }
        // A missed release cannot be retried by reversing back across the apex.
        c.lock=Math.max(c.lock,c.apex);c.cool=.18;
        c.drift=0;c.slide=0;c.apex=0;c.window=false;
      }else{
        c.drift+=dt;
        const feed=clamp(1-Math.abs(c.off)/(t.inside(c.s)&&c.cut?29:47),.25,1);
        c.charge=Math.min(100,c.charge+dt*(8+feed*8)*(1+.22*parts[2]));
      }
    }
    c.skid=!!c.slide;
  }
  // Traffic is read once at the start of a tick, so the player and the bots
  // see the same gaps. Different arms of the fork never tow or block each other.
  function gap(t,c,a){
    if(a.time||c.time||a.pit||c.pit||c.lap!==a.lap&&Math.abs(a.s-c.s)<t.L-220)return Infinity;
    const fork=t.inside(c.s)||t.inside(a.s);
    if(fork&&route(t,c)!==route(t,a))return Infinity;
    const cut=fork&&route(t,c);
    return (a.lap-c.lap)*t.L+t.distance(a.s,cut)-t.distance(c.s,cut);
  }
  function traffic(r,c){
    const t=tracks[r.id];
    let lead=null,dist=165;
    for(const a of r.cars){
      if(a===c||Math.abs(a.off-c.off)>18)continue;
      const d=gap(t,c,a);
      if(d>=29&&d<dist){lead=a;dist=d}
    }
    if(!lead)return null;
    let side=lead.off>0?-1:1;
    // Prefer the open side when a third car is already alongside.
    const busy=dir=>r.cars.some(a=>a!==c&&a!==lead&&
      Math.abs(gap(t,c,a))<60&&Math.abs(a.off-lead.off-dir*25)<20);
    if(Math.abs(lead.off)<12&&busy(side)&&!busy(-side))side=-side;
    return {i:lead.i,off:lead.off,v:lead.v,side,dist};
  }
  function tow(r,c,front,input){
    c.block=false;
    c.wake=Math.max(0,c.wake-dt);
    c.passFlash=Math.max(0,c.passFlash-dt);
    const inWake=front&&front.v>45&&c.v>48&&input.gas&&!input.brake&&!c.edge&&
      Math.abs(front.off-c.off)<16&&front.dist<128;
    const target=r.cars[c.target];
    const lateral=target?c.off-target.off:0;
    const ahead=target?gap(tracks[r.id],c,target):Infinity;
    const pullOut=ahead>22&&ahead<132&&Math.abs(lateral)>=15&&
      ((input.steer||c.wheel)*lateral>1.5||c.pull*lateral>0);
    if(c.wake)return;
    c.pull=approach(c.pull,0,dt);
    if(c.draft>=.55&&Math.abs(input.steer||0)>.38)c.pull=Math.sign(input.steer)*.44;
    if(inWake){
      if(c.target!==front.i){c.draft=0;c.pull=0}
      c.target=front.i;c.side=front.side;
      c.draft=Math.min(1,c.draft+dt*1.8);
    }else if(c.draft>=.62&&pullOut&&c.v>46&&!input.brake&&!c.edge){
      c.wake=2.30;c.pull=0;c.side=Math.sign(lateral);c.draft=0;c.v=Math.min(204,c.v+17);
    }else{
      c.draft=Math.max(0,c.draft-2*dt);
      if(!c.draft){c.target=-1;c.side=0}
    }
  }
  function botLine(t,c,b,front){
    const gate=t.gates[c.gate],q=corner(t,c);
    const lane=[0,9,-13,14][c.i]*Math.cos(c.s/365+c.i);
    let aim=lane;
    if(c.i===3&&gate&&gate.s-c.s<148)aim=gate.off;
    if(c.i===1)aim=clamp(b.near*44,-15,15);
    if(front&&front.dist<126){
      if(c.draft>.67||front.dist<63||front.v<50)aim=front.off+front.side*32;
      else if(c.i===2)aim=front.off;
    }else if(c.wake)aim=c.off;
    const driftStart=[0,100,83,106][c.i];
    const chosen=q&&(c.i===1||c.i===2&&(c.cut&&t.inside(c.s)||q.apex%5<3)||c.i===3&&(t.id>1||(q.apex/8)%3===0));
    const drift=c.slide?q.dist>(c.i===1?-7:0)||c.drift<.31:
      !!(chosen&&canSlide(c,q)&&q.dist<driftStart&&q.dist>34&&c.heat<.62&&!c.driftHeld);
    const boost=!c.boost&&c.charge>=40&&c.v>74&&Math.abs(b.far)<.36&&(!front||front.dist>90||c.wake);
    return {gas:true,steer:clamp(aim*.019,-.65,.65),drift,boost};
  }
  // Frenet coordinates: progress is integrated along the selected road only.
  // Negative velocity never wraps at the start or erases a completed sector.
  function drive(r,c,input,front,curve){
    const t=tracks[r.id],sky=weather(r,c);
    const parts=!r.season?[0,0,0]:c.i?rivalParts[r.id]:r.season.parts;
    const dirt=c.cut&&t.inside(c.s),road=dirt?'砂石':t.road;
    const rubber=grip(c.tyre,road,sky);
    const fatigue=clamp((c.wear-.44)*2,0,1);
    const mu=rubber*(1+.055*parts[0])*(1-.17*fatigue);
    const width=dirt?32:51;
    c.edge=Math.abs(c.off)>width-6;
    c.flash=Math.max(0,c.flash-dt);
    c.prize=Math.max(0,c.prize-dt);
    if(c.pit){
      c.pit--;c.v=0;
      if(!c.pit){c.wear=0;c.tyre=c.service;c.v=58}
      return;
    }
    const brake=!!input.brake;
    const raw=clamp(input.steer||0,-1,1);
    const counter=c.wheel*raw<0;
    c.wheel=approach(c.wheel,raw,dt*(counter?12:raw===0?9:7.6-.012*Math.abs(c.v)));
    const q=corner(t,c);
    startSlide(c,q,input,parts,t);
    tow(r,c,front,input);
    const drift=c.skid;
    const effort=Math.max(Math.abs(curve.near)*2.4,Math.abs(curve.far)*.88);
    const grid=r.season&&!c.lap?clamp(1-c.s/105,0,1):0;
    const lane=grid*[-12,12,-36,36][c.i]+c.slide*(dirt?3:6);
    const heading=c.yaw-c.tail;
    const aim=clamp(curve.near*c.v/98-(c.off-lane)*.020-heading*.6,-1,1);
    const steer=clamp((c.assist?aim:0)+c.wheel*(c.assist?.91:1),-1,1);
    const power=1+parts[1]*.037;
    const speed=[136,124,150][c.gear]*power;
    const accel=[66,84,52][c.gear]*power;
    const surface=dirt?[.61,.89,.70][c.tyre]:.79+.21*mu;
    const burst=Math.max(c.boost?45:0,c.kick?29:0,c.wake?49:0);
    const limit=speed*surface*(1-.115*fatigue)+burst+(c.draft?6:0);
    const safe=Math.sqrt(mu)*152/Math.sqrt(.80+effort*2.2);
    if(brake)c.v=Math.max(-28,c.v-dt*(c.v>0?138*mu:35));
    else if(input.gas||c.boost){
      c.v+=dt*(accel*(1-.32*Math.max(0,c.v)/speed)+burst*1.36+c.draft*12);
    }else c.v=approach(c.v,0,dt*35);
    if(c.hot&&input.drift&&c.v>70)c.v=Math.max(70,c.v-185*dt);
    if(c.v>limit)c.v=Math.max(limit,c.v-dt*151);
    if(c.assist){
      const cap=safe+(drift?34:0)+burst*1.12;
      if(c.v>cap)c.v=Math.max(cap,c.v-dt*175);
    }
    if(c.edge)c.v=Math.max(-17,c.v>41?c.v-235*dt:c.v);
    if(front&&front.dist<54&&Math.abs(front.off-c.off)<18&&c.v>0){
      // Match speed at a car length; a player can still brake or pull out.
      // A stopped car is an obstacle that can be steered around. Never
      // lock the whole queue at zero speed with no steering authority.
      const cap=Math.max(front.v<18?38:0,front.v+(front.dist-40)*4);
      if(c.v>cap){c.block=true;c.v=cap}
    }
    const prev=c.s,sign=Math.sign(c.v);
    const line=clamp(1+c.off*curve.near/68,.925,1.075);
    const travel=c.v*Math.cos(c.slip)*dt*line;
    c.s=Math.max(0,c.s+travel/(dirt?t.ratio:1));
    if(r.season){
      const wear=Math.abs(travel)/t.L*(.245+(1-rubber)*.41+(dirt?.13:0))+
        dt*((drift?.016:0)+(c.edge&&c.v>15?.038:0));
      c.wear=clamp(c.wear+wear*(c.paid&&c.job===0?.5:1),0,1);
    }
    if(prev<t.start&&c.s>=t.start)c.cut=c.take;
    const delta=angle(t.bearing(c.s,c.cut)-t.bearing(prev,c.cut));
    const response=Math.min(1,Math.abs(c.v)/36);
    const turnRate=(drift?3.55:2.32)*(brake||!input.gas?1.13:1)*Math.sqrt(mu);
    const body=clamp(heading+dt*response*(steer*turnRate*sign-heading*(drift?2.4:3.55))-delta,-.99,.99);
    // Nose rotates into the corner before the rear tyres regain grip.
    const targetTail=c.slide*clamp(.19+Math.abs(curve.near)*.32+c.wheel*c.slide*.085,.12,.40);
    c.tail=approach(c.tail,targetTail,dt*(drift?1.65:2.45));
    c.yaw=clamp(body+c.tail,-1.04,1.04);
    c.slip=clamp(c.slip-delta+(body-c.slip)*dt*(drift?4.3:11.6)*mu,-1.08,1.08);
    c.off+=c.v*Math.sin(c.slip)*dt;
    if(Math.abs(c.off)>width+10){
      c.off=Math.sign(c.off)*(width+10);
      c.slip*=.45;c.yaw*=.7;c.tail*=.7;
    }
    const gate=t.gates[c.gate];
    if(gate&&c.s>=gate.s){
      c.gate++;
      if(Math.abs(c.off-gate.off)<=13){
        c.charge=Math.min(100,c.charge+26);c.flash=.92;c.hits++;
        c.v=Math.min(204,c.v+16);
      }
    }
    if(c.s>=t.L){
      c.gate=0;c.lock=0;c.passed=0;c.seen=0;
      c.lap++;c.s-=t.L;
      c.lapTime=r.tick*dt-c.split;c.split=r.tick*dt;
      c.cut=false;
      if(c.i===1)c.take=r.id<3;
      if(c.i===3)c.take=r.id===2||r.id===3;
      if(c.lap===r.laps){c.time=r.tick*dt;c.s=0}
      else if(c.service>=0){
        clearMotion(c);c.pit=serviceTicks;c.off=38;c.heat=0;c.hot=false;
      }
    }
  }
  function clearMotion(c){
    c.yaw=c.slip=c.off=c.v=c.drift=c.boost=c.kick=c.wheel=c.tail=c.slide=c.apex=0;
    c.skid=c.edge=c.window=c.block=c.driftHeld=c.boostHeld=false;
    c.wake=c.draft=c.pull=c.side=0;c.target=-1;
  }
  function resolveTraffic(r){
    const t=tracks[r.id];
    // Keep neighbouring cars on parallel lines; no shunts and no rubber banding.
    for(let i=0;i<4;i++)for(let j=0;j<i;j++){
      const a=r.cars[i],b=r.cars[j];
      if(Math.abs(gap(t,a,b))>=31||Math.abs(a.off-b.off)>=21)continue;
      const left=a.off<b.off?a:b,right=left===a?b:a;
      const shift=(21-right.off+left.off)*.5;
      if(left.v<12&&right.v>=12)right.off+=2*shift;
      else if(right.v<12&&left.v>=12)left.off-=2*shift;
      else {left.off-=shift;right.off+=shift}
    }
    for(const c of r.cars){
      c.off=clamp(c.off,-61,61);
      if(!c.i&&!c.pit&&c.v>35){
        for(const foe of r.cars.slice(1)){
          const delta=(foe.lap-c.lap)*t.L+foe.s-c.s,bit=1<<foe.i;
          if(delta>38)c.seen|=bit;
          if(delta< -12&&(c.seen&bit)){
            c.seen&=~bit;
            c.passFlash=.95;c.lastPass=foe.i;c.draftPass=false;
          }
        }
      }
      if(c.wake&&c.target>=0&&!c.edge&&c.v>50){
        const other=r.cars[c.target],dist=gap(t,c,other);
        if(dist<=-12&&dist>=-80&&other.v>35&&!(c.passed&(1<<c.target))){
          c.passed|=1<<c.target;c.passes++;c.passFlash=1.1;c.lastPass=c.target;c.draftPass=true;
          c.charge=Math.min(100,c.charge+15);
        }
      }
      const job=contracts[c.job];
      if(!c.paid&&c[job.field]>=job.need){
        c.paid=true;c.prize=1.5;
        if(c.job===1)c.charge=100;
        if(c.job===2)c.wake+=1;
      }
    }
  }
  function positions(r) {
    return [...r.cars].sort((a,b)=>a.time&&b.time?a.time-b.time||a.i-b.i:
      b.lap-a.lap||b.s-a.s||a.i-b.i);
  }
  function step(r,input={}){
    if(r.done)return;
    r.tick++;
    const t=tracks[r.id];
    const fronts=r.season?r.cars.map(c=>traffic(r,c)):[null];
    for(const c of r.cars){
      if(c.time)continue;
      const front=fronts[c.i],curve=bend(t,c);
      drive(r,c,r.online?input[c.i]:c.i?botLine(t,c,curve,front):input,front,curve);
    }
    if(r.online){
      r.done=r.cars.some(c=>c.time);
      return;
    }
    if(r.season)resolveTraffic(r);
    const p=r.cars[0];
    if(!r.season && r.tick%6===0&&r.tick<=60*240){
      r.trace.push([Math.round(p.time?tracks[r.id].L:p.s),Math.round(p.off)||0,Math.round(p.yaw*100)||0,+p.cut]);
    }
    if(p.time){
      r.done=true;
      const order=positions(r);
      r.rank=order.indexOf(p)+1;
      if(r.season){
        const c=r.season;
        order.forEach((v,i)=>{c.points[v.i]+=score[i];if(!i)c.wins[v.i]++});
        c.cash+=earnings(r);c.stage++;c.history.push(r.rank);c.service=-1;
      }
    }
  }
  function standings(c){
    return [0,1,2,3].sort((a,b)=>c.points[b]-c.points[a]||c.wins[b]-c.wins[a]||a-b);
  }
  function reset(r){
    const p=r.cars[0];
    if(r.done||p.pit)return;
    clearMotion(p);
  }
  const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  const validSetup=s=>s&&integer(s.tyre,2)&&integer(s.gear,2)&&typeof s.assist==='boolean';
  const list=(v,n,test)=>Array.isArray(v)&&v.length===n&&v.every(test);
  const validService=x=>x===-1||integer(x,2);
  function validCup(c){
    return c&&integer(c.stage,4)&&integer(c.cash,18)&&list(c.history,c.stage,n=>integer(n,4)&&n>0)
      &&list(c.parts,3,n=>integer(n,2))&&list(c.points,4,n=>integer(n,10*c.stage))
      &&list(c.wins,4,n=>integer(n,c.stage))&&c.points.reduce((a,b)=>a+b,0)===25*c.stage
      &&c.wins.reduce((a,b)=>a+b,0)===c.stage&&validService(c.service)&&integer(c.job,2);
  }
  const schema=car(0,defaults());
  const fields=Object.keys(schema);
  const legacyFields=fields.slice(0,fields.indexOf('wheel'));
  function migrate(c,i){
    // Preserve the legacy tyres, pace, lap, charge and score. There is no
    // way to infer the old drift's apex, so release it without a reward.
    if(!validSetup(c)||!legacyFields.every(k=>Object.hasOwn(c,k)))return null;
    const fresh=car(i,c);
    for(const k of legacyFields)fresh[k]=c[k];
    fresh.skid=false;fresh.drift=0;
    return fresh;
  }
  function validCar(c,i,season,tick){
    if(!validSetup(c)||c.i!==i||!integer(c.lap,2))return false;
    const t=tracks[season.stage];
    return fields.every(k=>typeof schema[k]==='boolean'?typeof c[k]==='boolean':Number.isFinite(c[k])&&Math.abs(c[k])<=86400)
      &&c.time>=0&&c.time<=tick*dt&&c.split>=0&&c.split<=tick*dt&&c.lapTime>=0
      &&c.drift>=0&&c.drift<2&&c.flash>=0&&c.flash<=1
      &&c.s>=0&&c.s<t.L&&Math.abs(c.off)<=62&&Math.abs(c.v)<=230
      &&Math.abs(c.yaw)<=1.1&&Math.abs(c.slip)<=1.1&&c.charge>=0&&c.charge<=100
      &&integer(c.gate,t.gates.length)&&c.heat>=0&&c.heat<=1&&c.boost>=0&&c.boost<=2
      &&(c.lap===2)===(c.time>0)&&(!c.time||i>0)
      &&integer(c.job,2)&&integer(c.gridTyre,2)&&validService(c.service)
      &&(i>0||c.job===season.job&&c.service===season.service)
      &&integer(c.pit,serviceTicks)&&(!c.pit||c.lap===1&&c.service>=0&&c.v===0)
      &&c.wear>=0&&c.wear<=1&&Math.abs(c.wheel)<=1&&Math.abs(c.tail)<=.41
      &&[-1,0,1].includes(c.slide)&&c.skid===!!c.slide&&(!c.window||c.skid)
      &&c.apex>=0&&c.apex<t.L&&c.lock>=0&&c.lock<t.L
      &&Math.abs(c.pull)<=.45&&c.draft>=0&&c.draft<=1&&integer(c.target+1,4)&&c.target!==i
      &&(!c.wake&&!c.draft||c.target>=0)&&[-1,0,1].includes(c.side)
      &&integer(c.hits,2*t.gates.length)&&integer(c.perfects,64)&&integer(c.passes,6)
      &&integer(c.passed,15)&&integer(c.seen,15)&&integer(c.lastPass,3)
      &&c.paid===challenge(c).done
      &&c.wake>=0&&c.wake<=3.31&&c.prize>=0&&c.prize<=1.51&&c.passFlash>=0&&c.passFlash<=1.11
      &&c.kick>=0&&c.kick<=.8&&c.cool>=0&&c.cool<=.2;
  }
  function restore(raw){
    try{
      const {v,season,run}=JSON.parse(raw);
      if(v===1){season.service=-1;season.job=0}
      if((v!==1&&v!==2)||!validCup(season))return null;
      if(run===null)return {season,run:null};
      if(season.stage>3||!integer(run.tick,60*86400)||run.done!==false||
        !Array.isArray(run.cars)||run.cars.length!==4)return null;
      const cars=v===1?run.cars.map(migrate):run.cars;
      if(!cars.every((c,i)=>validCar(c,i,season,run.tick)))return null;
      const r=race(0,cars[0],season);
      r.tick=run.tick;r.cars=cars;
      return {season,run:r};
    }catch{return null}
  }
  function save(season,r){
    return JSON.stringify({v:2,season,run:r&&!r.done?{cars:r.cars,tick:r.tick,done:false}:null});
  }
  function record(raw,id){
    try{
      const {time,trace}=JSON.parse(raw);
      if(!Number.isFinite(time)||time<10||time>86400)return null;
      return {time,trace:list(trace,Math.floor(time*10+1e-5),p=>list(p,4,Number.isInteger)&&
        integer(p[0],Math.ceil(tracks[id].L))&&Math.abs(p[1])<=62&&Math.abs(p[2])<=105&&integer(p[3],1))?trace:[]};
    }catch{return null}
  }
  const api={earnings,forecasts,challenge,contracts,corner,canSlide,changePlan,serviceTicks,tracks,drivers,tyres,gears,dt,defaults,cup,tune,race,step,positions,standings,weather,grip,bend,reset,save,restore,record,validSetup,clamp,angle};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Rally=api;
})(globalThis);
