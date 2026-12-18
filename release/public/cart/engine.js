'use strict';
// Distances are metres along a closed centre line. Every racer, including AI,
// passes through the same fixed-step controller on the server or in solo play.
const CartRace=(()=>{
 const DT=1/30,LAPS=2,GRID=8,COUNT=3,TRAP_CD=9,WIDTH=7.6,SHORT=3.55,LAST=12;
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
 const mod=(n,l)=>(n%l+l)%l,quant=n=>Math.round(n*1000)/1000;
 const maps=[
  {name:'赤岩峡谷',level:1,cuts:[2,6],nodes:[
   [-151,15,4],[-149,-91,2],[-94,-155,6],[9,-137,9],[110,-151,4],[162,-85,1],
   [99,0,2],[161,84,7],[102,149,10],[5,122,5],[-95,153,1],[-152,106,2]]},
  {name:'蓝晶矿脉',level:2,cuts:[4,9],nodes:[
   [-151,12,2],[-150,-97,7],[-78,-143,10],[-9,-73,6],[50,-147,2],[137,-135,3],
   [170,-52,9],[84,6,12],[156,97,6],[71,150,2],[3,72,1],[-80,141,7],[-161,112,5]]},
  {name:'熔金工厂',level:3,cuts:[3,7,11],nodes:[
   [-173,15,7],[-167,-100,1],[-89,-150,2],[-40,-55,7],[39,-144,12],[140,-108,10],
   [169,-17,4],[61,21,1],[160,101,4],[78,162,11],[0,107,8],[-69,168,5],[-156,109,2]]}
 ];
 const colors=['#ff991a','#0fcbd4','#ed4565','#9372ff','#8ad939','#4286fd','#ff75be','#f5d230'];
 const bots=['火花','汽水','铁头','闪电','飞豆','矿工阿福','咔嚓','小满','旋风','钻头'];
 const items={jet:'火箭推进',shield:'晶盾',bolt:'追击雷',pulse:'冲击波'};
 function random(seed){
  let v=(seed>>>0)||1;
  return ()=>{v^=v<<13;v^=v>>>17;v^=v<<5;return (v>>>0)/4294967296};
 }
 function spline(a,b,c,d,t){
  return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
 }
 // Resample by horizontal arc length. The height curve is interpolated separately.
 function path(nodes){
  const samples=[],marks=[],n=nodes.length;
  let length=0,last;
  for(let i=0;i<=n;i++){
   const [a,b,c,d]=[-1,0,1,2].map(j=>nodes[mod(i+j,n)]);
   for(let j=0;j<(i===n?1:100);j++){
    const [x,z,y]=b.map((v,k)=>spline(a[k],v,c[k],d[k],j/100));
    if(last)length+=Math.hypot(x-last.x,z-last.z);
    if(!j)marks.push(length);
    samples.push(last={x,y,z,s:length});
   }
  }
  const points=[],steps=Math.ceil(length),unit=length/steps;
  let j=0;
  for(let i=0;i<steps;i++){
   const s=unit*i;while(samples[j+1].s<s)j++;
   const a=samples[j],b=samples[j+1],t=(s-a.s)/(b.s-a.s);
   points.push({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t)});
  }
  function point(s){
   const f=mod(s,length)/unit,i=Math.floor(f),a=points[i%steps],b=points[(i+1)%steps],t=f-i;
   return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)};
  }
  return {point,marks,length};
 }
 const courses=new Map();
 function course(id=0){
  if(!Number.isInteger(id)||!maps[id])id=0;
  if(courses.has(id))return courses.get(id);
  const {point,marks,length:L}=path(maps[id].nodes),gates=[];
  function frameAt(fn,s){
   const p=fn(s),a=fn(s-2.5),b=fn(s+2.5),dx=b.x-a.x,dz=b.z-a.z;
   const d=Math.max(.01,Math.hypot(dx,dz)),tx=dx/d,tz=dz/d;
   const k=clamp(4*((a.z+b.z-2*p.z)*tx-(a.x+b.x-2*p.x)*tz)/(d*d),-.055,.055);
   return {...p,tx,tz,k,slope:(b.y-a.y)/d};
  }
  function edge(s,x){
   const p=frameAt(point,s);return {x:p.x-x*p.tz,y:p.y,z:p.z+x*p.tx};
  }
  for(const node of maps[id].cuts){
   const mid=marks[node],span=Math.min(64,(mid-marks[node-1])*.84,(marks[node+1]-mid)*.84);
   const start=mid-span,end=mid+span,side=Math.sign(frameAt(point,mid).k)||1,shift=side*3.95;
   const a=edge(start,shift),b=edge(end,shift),pre=frameAt(point,start),post=frameAt(point,end);
   const bridge=s=>{
    const t=(s-start)/(end-start),h=t*(1-t)*2*span*.51;
    return {x:mix(a.x,b.x,t)+h*mix(pre.tx,-post.tx,t),
            z:mix(a.z,b.z,t)+h*mix(pre.tz,-post.tz,t),
            y:mix(a.y,b.y,t)+Math.sin(t*Math.PI)**2*3.6+.08};
   };
   let len=0,prev=a;
   for(let j=1;j<=60;j++){
    const p=bridge(mix(start,end,j/60));len+=Math.hypot(p.x-prev.x,p.z-prev.z);prev=p;
   }
   gates.push({id:gates.length,side,start,end,shift,bridge,ratio:clamp(2*span/len,1.13,1.34)});
  }
  function frame(s,route=-1){
   const gate=gates[route],l=mod(s,L);
   return frameAt(gate?gate.bridge:point,l);
  }
  function world(s,x=0,route=-1){
   const p=frame(s,route);p.x-=p.tz*x;p.z+=p.tx*x;return p;
  }
  // Landmark positions do not change at respawn. Only the contents of crystals are rolled.
  const props=[];
  function prop(type,s,x,route=-1){props.push({type,s,x,route,id:props.length})}
  const free=(s,r)=>!gates.some(g=>s>g.start-r&&s<g.end+r);
  let row=0;
  for(let s=42;s<L-28;s+=39+id*2){
   if(!free(s,15))continue;
   const lane=[0,1,-1,1,0,1,0,-1,1,1,0,-1,-1,0,1,1,-1,0,0,1,1,-1,0,-1,0,-1,-1,0,1,1][(row+id*7)%30];
   switch(row%6){
    case 0:case 3:for(const x of [-4.5,0,4.5])prop('gem',s,x);break;
    case 1:case 4:
     prop('rock',s,lane*4.4);
     if(id>0&&row%6===4)prop('rock',s+1,(lane===0?-1:0)*4.4);
     prop('pad',s,lane>=0?-4.5:4.5);break;
    case 2:prop('ramp',s,lane*4.2);break;
    case 5:prop('pad',s,lane*4.2);if(id===2)prop('rock',s,lane===0?4.5:0);break;
   }
   row++;
  }
  for(const g of gates){
   prop('gem',mix(g.start,g.end,.3),-3*g.side);
   prop('pad',mix(g.start,g.end,.58),-3*g.side);
   prop('rock',mix(g.start,g.end,.77),2.6*g.side);
   prop('pad',mix(g.start,g.end,.55),0,g.id);
   if(id>0)prop('rock',mix(g.start,g.end,.32),g.side*1.85,g.id);
  }
  // A final row makes the last straight worth fighting over.
  if(!props.some(p=>p.s>L-95&&p.type==='gem')){
   for(const x of [-4.5,0,4.5])prop('gem',L-86,x);
  }
  const tr={id,L,frame,world,gates,props:props.sort((a,b)=>a.s-b.s),total:L*LAPS};
  tr.props.forEach((p,i)=>p.id=i);courses.set(id,tr);return tr;
 }

 function make(seed=1,id=0,names=['我'],difficulty=1){
  difficulty=[0,1,2].includes(difficulty)?difficulty:1;
  const tr=course(id),rand=random(seed),offset=Math.floor(rand()*bots.length);
  const slots=Array.from({length:GRID},(_,i)=>(i+4)%GRID);
  if(names.length>1)for(let i=GRID-1;i>0;i--){
   const j=Math.floor(rand()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];
  }
  const cars=Array.from({length:GRID},(_,i)=>{
   const slot=slots[i],bot=!names[i];
   return {id:i,name:names[i]||bots[(i+offset)%bots.length],bot,
    s:-4-4.75*Math.floor(slot/2),x:slot%2?2.2:-2.2,v:0,vx:0,route:-1,
    rank:slot+1,finish:0,boost:0,drift:0,dir:0,spin:0,armor:0,shield:0,air:0,
    trap:2.5+i*.15,gear:'',draft:0,alert:0,source:-1,wall:0,lock:0,
    stats:{drifts:0,hits:0,cuts:0},control:{steer:0},skill:.32+rand()*.57,
    top:bot?36.35+difficulty*3.4+rand()*2.1:46,think:0,held:0,avoid:0,slide:0,side:rand()>.5?1:-1,
    pair:Array(GRID).fill(0),botWait:1.5+rand()*3
   };
  });
  return {seed,rand,tr,cars,map:tr.id,phase:'countdown',tick:0,time:-COUNT,limit:145,
   mines:[],events:[],serial:0,spent:tr.props.map(()=>0)};
 }
 function input(g,i,v){
  const c=g.cars[i];
  if(!c||c.bot||c.finish||!v||typeof v!=='object'||g.phase==='end')return;
  c.control={steer:v.steer===1?1:v.steer===-1?-1:0,brake:v.brake===true,
    drift:v.drift===true,trap:v.trap===true||!!c.control.trap,use:v.use===true||!!c.control.use};
 }
 function event(g,c,type,value=0){
  g.events.push({id:++g.serial,car:c.id,type,value,s:quant(c.s),x:quant(c.x),route:c.route,t:quant(g.time)});
 }
 function faster(c,dur,lift){
  c.boost=Math.min(3.8,Math.max(c.boost,dur)+Math.min(c.boost,dur)*.45);
  c.v=Math.min(48,c.v+lift);
 }
 function hit(g,c,reason,owner=-1){
  if(c.armor>0||c.air>.08||c.finish)return false;
  if(c.shield>0){
   c.shield=0;c.armor=1.1;event(g,c,'block');return false;
  }
  c.spin=reason==='rock'?.45:.62;c.armor=1.95;c.v*=reason==='rock'?.56:.43;
  c.vx*=-.55;c.drift=c.dir=c.boost=0;
  event(g,c,reason,owner);
  if(owner>=0){const a=g.cars[owner];a.stats.hits++;event(g,a,'hit',c.id)}
  return true;
 }
 function roll(g,c){
  const n=g.rand();
  if(c.rank===1)return n<.55?'shield':n<.85?'pulse':'jet';
  if(c.rank>=6)return n<.55?'jet':n<.86?'bolt':'pulse';
  return n<.32?'jet':n<.64?'bolt':n<.84?'pulse':'shield';
 }
 function use(g,c){
  const gear=c.gear;if(!gear)return;
  c.gear='';c.held=0;
  if(gear==='shield')c.shield=6;
  if(gear==='jet')faster(c,2.7,15);
  if(gear==='bolt'){
   const target=g.cars.filter(a=>a.s>c.s&&!a.finish&&!a.alert).sort((a,b)=>a.s-b.s)[0];
   if(target){target.alert=1.32;target.source=c.id;event(g,target,'lock',c.id)}
   else {faster(c,1.45,12);event(g,c,'jet');return}
  }
  if(gear==='pulse'){
   for(const a of g.cars)if(a!==c&&Math.abs(c.s-a.s)<19&&a.route===c.route)hit(g,a,'blast',c.id);
   faster(c,.65,6);
  }
  event(g,c,gear);
 }
 function decide(g,c,p){
  const tr=g.tr,r=g.rand,d=c.control;
  c.think-=DT;c.botWait-=DT;
  if(c.think>0)return;
  const mind=c.skill;
  c.think=.13+(1-mind)*.19+r()*.07;
  const loc=mod(c.s,tr.L),bend=clamp(p.k*125,-3.5,3.5);
  let target=(c.route===-1?c.side*1.9+bend*.42:0);
  const gate=tr.gates.find(t=>t.start>loc&&t.start-loc<45);
  const take=gate&&((g.seed+c.id*17+gate.id*31+Math.floor(c.s/tr.L)*23)%100)<(mind*46+16);
  if(c.route!==-1&&tr.id)target=-tr.gates[c.route].side*.95;
  if(gate)target=take?gate.side*4.05:-gate.side*1.8;
  let best=-Infinity;
  for(const a of tr.props){
   const dist=mod(a.s-loc,tr.L);
   if(dist>26+mind*16||dist<1||c.route!==a.route||g.spent[a.id]>g.time||gate)continue;
   if(a.type==='rock'||(a.type==='gem'&&c.gear))continue;
   const score=(a.type==='pad'?58:44)-dist-Math.abs(a.x-c.x)*1.65;
   if(score>best){best=score;target=a.x}
  }
  if(tr.total-c.s<255&&c.rank>1){
   const rival=g.cars.find(a=>a.rank===c.rank-1);
   if(rival&&!rival.finish&&rival.s-c.s<65&&rival.s-c.s>7&&r()<mind+.1)target=rival.x;
  }
  if(!c.shield&&!c.air&&r()<.45+mind*.57){
   for(const a of [...tr.props,...g.mines]){
    if(a.type!=='rock'&&a.owner===undefined)continue;
    const dist=mod(a.s-loc,tr.L);
    if(a.owner===c.id||dist>15+mind*20||dist<1||a.route!==c.route||g.spent[a.id]>g.time)continue;
    if(Math.abs(target-a.x)<2.3||Math.abs(c.x-a.x)<1.5){
     const side=Math.abs(a.x)>1?-Math.sign(a.x):Math.sign(c.x)||c.side;
     target=clamp(a.x+side*3.75,-4.9,4.9);
    }
   }
  }
  target+=(r()-.5)*(1-mind)*2.2;
  const diff=target-c.x-c.vx*.18;
  d.steer=clamp(diff*.29+p.k*c.v*c.v*.011,-1,1);
  if(c.slide>0)c.slide-=c.think;
  else if(!d.drift&&Math.abs(p.k)>.009&&Math.abs(c.x)<4&&r()<.26*mind)c.slide=.65+r()*.78;
  d.drift=c.slide>0&&c.drift<.95;
  if(c.gear&&(c.alert&&c.gear==='shield'||c.held>(tr.total-c.s<230?.35:1.3+(1-c.skill)*1.5)))d.use=true;
  if(c.trap<=0&&c.botWait<=0&&r()<.23&&g.cars.some(a=>a!==c&&c.s>a.s+4&&c.s-a.s<40&&Math.abs(c.x-a.x)<3)){
   d.trap=true;c.botWait=10+r()*6;
  }
 }

 function advance(g,c,leader){
  if(c.finish)return;
  const tr=g.tr,loc=mod(c.s,tr.L),p=tr.frame(c.s,c.route),d=c.control;
  for(const k of ['boost','spin','armor','shield','air','trap','wall','lock'])c[k]=Math.max(0,c[k]-DT);
  if(c.gear)c.held+=DT;
  if(c.bot)decide(g,c,p);
  if(c.spin<=0){
   if(d.use)use(g,c);
   if(d.trap&&c.trap<=0&&c.s>5&&c.air<=0){
    const s=loc-2.8,bridge=tr.gates[c.route];
    if(!bridge||s>bridge.start){
     c.trap=TRAP_CD;
     g.mines.push({owner:c.id,x:quant(c.x),s:quant(mod(s,tr.L)),route:c.route,born:quant(g.time),expires:quant(g.time+8.5)});
     event(g,c,'drop');
    }
   }
  }
  d.trap=d.use=false;
  if(c.alert>0&&(c.alert-=DT)<=0){c.alert=0;hit(g,c,'shock',c.source);c.source=-1}
  const steering=c.spin?0:d.steer;
  const lastDash=tr.total-c.s<260;
  const draft=g.cars.some(a=>a!==c&&!a.finish&&a.route===c.route&&a.s-c.s>1.5&&a.s-c.s<(lastDash?65:33)&&Math.abs(c.x-a.x)<(lastDash?3.1:2.3));
  c.draft=clamp(c.draft+(draft?DT*2.7:-DT*(lastDash?.94:2.4)),0,1);
  if(d.drift&&!c.spin&&!c.air&&c.v>14&&!c.lock){
   if(!c.dir&&Math.abs(steering)>.18)c.dir=Math.sign(steering);
   if(c.dir){
    const bend=clamp(Math.abs(p.k)*55,0,1),turn=clamp(Math.abs(steering),0,1);
    c.drift=clamp(c.drift+DT*((.11+turn*.34+bend*.66)*(p.k*c.dir>=0?1:.68)),0,1);
   }
  }else if(c.dir){
   if(!c.spin&&c.drift>=.32){
    const grade=c.drift>=.96?3:c.drift>=.65?2:1;
    faster(c,[0,.72,1.32,2.12][grade],5+grade*2.2);
    c.stats.drifts++;event(g,c,'drift',grade);
   }
   c.dir=c.drift=0;c.lock=.28;
  }
  const speed=c.bot?24.2+c.skill*5.6+(c.top-40)*.68:32.4;
  const tow=clamp((leader-c.s-8)/18,0,6);
  const airSpeed=lastDash?c.draft*14:c.draft*4;
  const max=c.spin?14:d.brake?17:c.boost?c.top+tow*.78+airSpeed:speed+tow+airSpeed+c.draft*3.8-(c.dir?1.75:0);
  c.v=clamp(c.v+clamp(max-c.v,-(d.brake?21:9)*DT,(c.boost?25:12)*DT),0,c.top+(lastDash?14:5.5));
  const pull=clamp(p.k*c.v*c.v*(c.dir?.067:.101),-6.1,6.1);
  const steer=(c.dir?9.7:11.1)*steering+1.25*c.dir;
  const dx=c.spin?0:(steer-pull)*clamp(c.v/14,.1,1);
  c.vx+=(dx-c.vx)*(1-Math.exp(-DT*(c.air?3:c.dir?5.8:9)));
  c.x+=c.vx*DT;
  const w=(c.route<0?WIDTH:SHORT)-1.12;
  if(Math.abs(c.x)>w){
   c.x=Math.sign(c.x)*(w-.04);
   if(!c.wall&&!c.air){
    c.v=Math.max(0,c.v*(Math.abs(c.vx)>4?.78:.92));c.drift*=.46;c.wall=.65;
    event(g,c,'scrape');
   }
   c.vx=-Math.sign(c.x)*Math.max(2.3,Math.abs(c.vx)*.38);
  }
  const old=c.s,route=c.route,rate=route<0?1:tr.gates[route].ratio;
  c.s+=DT*c.v*rate*clamp(1+c.x*p.k*.62,.9,1.1);
  if(c.s>=tr.total){
   c.finish=g.time-DT*(c.s-tr.total)/Math.max(.00001,c.s-old);
   c.s=tr.total;c.v=c.vx=c.boost=c.drift=c.dir=c.alert=0;
   g.limit=Math.min(g.limit,g.time+LAST);
   event(g,c,'finish');return;
  }
  if(old<tr.L&&c.s>=tr.L)event(g,c,'lap');
  const next=loc+(c.s-old);
  for(const gate of tr.gates){
   if(route===-1&&loc<gate.start&&next>=gate.start&&c.x*gate.side>=1.8){
    c.route=gate.id;c.x-=gate.shift;c.vx*=.38;
    c.stats.cuts++;event(g,c,'cut');break;
   }else if(route===gate.id&&next>=gate.end){
    c.route=-1;c.x+=gate.shift;c.vx*=.52;event(g,c,'merge');break;
   }
  }
  for(const a of tr.props){
   if(a.route!==route||a.s<loc||a.s>=next||g.spent[a.id]>g.time||c.spin)continue;
   const gap=Math.abs(c.x-a.x);
   if(a.type==='gem'&&!c.gear&&gap<1.97){
    c.gear=roll(g,c);c.held=0;g.spent[a.id]=g.time+.72;event(g,c,'item',c.gear);
   }else if(a.type==='rock'&&gap<1.82&&c.air<=.08){
    if(!c.armor){g.spent[a.id]=g.time+4.5;hit(g,c,'rock')}
   }else if(a.type==='pad'&&gap<2.05&&c.air<=.1){
    faster(c,1.13,10);event(g,c,'pad');
   }else if(a.type==='ramp'&&gap<2.15){
    c.air=1.02;faster(c,1.48,8);event(g,c,'jump');
   }
  }
  for(const a of g.mines){
   if(a.owner===c.id||a.expires<=g.time||g.time-a.born<.125||route!==a.route||c.air>.08)continue;
   if(a.s>=loc-1.25&&a.s<=next+1.25&&Math.abs(c.x-a.x)<1.88&&!c.armor){
    a.expires=0;hit(g,c,'blast',a.owner);
   }
  }
 }
 function bump(g,a,b){
  if(a.finish||b.finish||a.air>.05||b.air>.05||a.route!==b.route||Math.abs(a.s-b.s)>2.65)return;
  const dx=a.x-b.x;if(Math.abs(dx)>=2.16)return;
  const sign=Math.sign(dx)||(a.id>b.id?1:-1);
  const push=(2.17-Math.abs(dx))*.5*sign,limit=(a.route===-1?WIDTH:SHORT)-1.12;
  a.x=clamp(a.x+push,-limit,limit);b.x=clamp(b.x-push,-limit,limit);
  if(a.pair[b.id]>g.time)return;
  a.pair[b.id]=g.time+.75;
  const force=clamp(2+Math.abs(a.v-b.v)*.37+Math.abs(a.vx-b.vx)*.3,2,10);
  a.vx+=force*sign*(a.boost?.38:1);b.vx-=force*sign*(b.boost?.38:1);
  if(force>=4.25){event(g,a,'bump',b.id);event(g,b,'bump',a.id)}
 }
 function step(g){
  if(g.phase==='end')return;
  g.tick++;g.time=g.tick*DT-COUNT;
  if(g.time<0)return;
  g.phase='play';if(g.time===0)return;
  g.events=g.events.filter(e=>e.t>g.time-1.2);
  const leader=Math.max(...g.cars.map(c=>c.s));
  for(const c of g.cars)advance(g,c,leader);
  for(const a of g.cars)for(let j=a.id+1;j<GRID;j++)bump(g,a,g.cars[j]);
  g.mines=g.mines.filter(a=>a.expires>g.time);
  [...g.cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:b.s-a.s||a.rank-b.rank).forEach((c,i)=>c.rank=i+1);
  if(g.time>=g.limit||g.cars.every(c=>c.finish))g.phase='end';
 }
 function view(g){
  const cars=g.cars.map(c=>{
   const {name,bot,id,rank,dir,route,gear,stats}=c;
   const a={name,bot,id,rank,dir,route,gear,stats};
   for(const k of ['x','s','v','vx','finish','boost','drift','spin','armor','shield','air','trap','draft','alert'])a[k]=quant(c[k]);
   return a;
  });
  return {phase:g.phase,time:quant(g.time),limit:quant(g.limit),map:g.map,
    cars,mines:g.mines,events:g.events,spent:g.spent.map(quant)};
 }
 return {DT,COUNT,LAPS,GRID,WIDTH,SHORT,TRAP_CD,LAST,items,colors,maps,course,make,input,step,view,mod,clamp,mix,random};
})();
if(typeof module!=='undefined')module.exports=CartRace;
