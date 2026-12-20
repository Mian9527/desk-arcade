'use strict';
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Grapple = factory();
})(globalThis, () => {
  const HZ = 120, dt = 1/HZ, clamp = (n, l, h) => Math.max(l, Math.min(n, h));
  const LAND_TICKS=21, PUSH_TICKS=42, BUFFER=22, CENTER=48;
  const routes = [
    ['铃木村','林间初飞','ssfs',0],
    ['瀑布栈道','上升气流','swfws',1],
    ['风车岭','游动吊环','smsfmw',2],
    ['红棘谷','收绳避棘','stfwmt',3],
    ['落星渡','长峡接力','fwcmctf',4],
    ['暮云峰','混合挑战','mtcwftcm',5]
  ];
  const targets=[280,460,510,500,750,820];
  function seals(g) {
    if(g.status!=='won'||g.trip||g.trial)return 0;
    return (g.falls===0?1:0)|(count(g.banked)===g.map.mail.length?2:0)|(score(g)<=targets[g.index]?4:0);
  }
  const tools = [
    ['猫爪索','挂索距离 +8 米，空中更易接索',3],
    ['燕尾翼','滑翔更久，逆风阻力减半',3],
    ['磁石扣','收信半径翻倍',4],
    ['软木靴','更远也能抓住栈台边缘',4],
    ['怀表','每站多 12 秒，失手少罚 2 秒',3],
    ['修补包','恢复 2 格包裹耐久，最多 6 格',2]
  ];
  const legs = 8;
  const paths = [
    ['ssfs','swfs'], ['swmfs','mfwtm'], ['fswms','tfcwm'], ['tsmfw','mctwtf'],
    ['awmtaf','ctafca'], ['bsacwb','tcbwmbc'], ['wrmftbr','rfarbtw'], ['fabtwmaz','tmrafrbtz']
  ];
  const weather = ['晨雾','顺风','逆风','晴空','顺风','逆风','晨雾','晴空'];
  // Each lantern belongs to one route, never to a random offer. Goals can be rehearsed.
  const jobs=[
    ['花下双笺','收下两封花棚信',2,550],
    ['长风一跃','不接第二环飞过长峡',1,670],
    ['稳稳着陆','落在栈台金心',2,640],
    ['踏风疾行','趁落地余势再挂索',4,790],
    ['星河架桥','三环峡连续接两环',2,970],
    ['星湾邮袋','带回沿途信件',6,950],
    ['云端舞步','落在金心后借力起跳',2,970],
    ['天际接力','在空中接住后续吊环',5,1230]
  ];
  const wraps=[
    ['轻装','按常规投递',0],
    ['护封','首次失手免损伤和罚时',2],
    ['急件','点灯且达标，获金灯和 4 票',2]
  ];
  function jobId(index,high){return (index-4)*2+Number(high)}
  function job(g){
    const id=g.spec.job;
    if(id<0)return null;
    const [name,goal,need,limit]=jobs[id];
    const values=[g.map.arches.reduce((n,a)=>n+((g.banked>>a.gap)&1),0),g.skips,g.centers,g.links,
      g.triples,count(g.banked),g.perfectLinks,g.relays];
    const progress=Math.min(need,values[id]),lit=progress===need;
    return {id,name,goal,progress,need,limit,lit,gold:lit&&g.status==='won'&&score(g)<=limit&&(g.wrap===2||g.trial)};
  }
  function info(mode, index, high=false) {
    const short = mode === 'short', r = routes[index];
    const code = short ? r[2] : paths[index][+high];
    return {
      name: short ? r[0] : ['白桦哨','栖鹭桥','浮木港','铜铃堡','茶花涧','长虹隘','星灯湾','云上邮局'][index],
      code, job:short||index<4?-1:jobId(index,high),theme:short ? r[3] : [0,1,2,3,4,2,4,5][index],
      desc: short ? r[1] : (high?'峭壁线':'林间线')+' · '+weather[index],
      breeze: short?0:[0,80,-110,0,100,-120,0,0][index],
      limit: (short? 25:18)+code.length*(short?6:5)
    };
  }
  // The last four stops introduce flower tunnels, buoyant platforms and triple relays.
  // Both routes retain the original number of crossings for checkpoint compatibility.
  function makeMap(spec) {
    const pads = [{x:0,y:400}], rings=[], winds=[], thorns=[], arches=[], mail=[], gaps=[];
    [...spec.code].forEach((kind,i)=>{
      const a=pads[i], x=a.x, y=a.y;
      const len = {s:510,w:625,f:530,m:510,t:510,c:965,a:555,b:540,r:1360,z:1360}[kind];
      const b={x:x+len,y:400+[0,12,-10,8,18,-8,5,0,-12][i%9]};
      if(kind==='b'||kind==='z'){b.lift=32;b.phase=i*1.97+spec.theme}
      pads.push(b);
      const ring=(dx,dy,branch=false,motion=0)=>rings.push({id:rings.length,x:x+dx,y:y-dy,gap:i,branch,motion,phase:i*1.9});
      ring(231,205,false,kind==='m'?37:0);
      if(kind==='f')ring(272,300,true);
      if('crz'.includes(kind)){
        rings.at(-1).relay=1;
        ring(633,222);
        if(kind!=='c'){rings.at(-1).relay=2;ring(1030,212)}
      }
      if(kind==='w')winds.push({x:x+310,y:y-115,w:214,h:194});
      if(kind==='t')thorns.push({x:x+158,y:y+8,w:163});
      if(kind==='a')arches.push({x:x+322,y:y-76,w:102,gap:i});
      const letter = {x:x+({s:301,w:474,m:293,t:278,c:655,f:350,a:376,b:313,r:1025,z:1025}[kind]),y:y+({s:-4,w:-65,m:-27,t:-54,c:-19,f:-79,a:-20,b:-9,r:-18,z:-18}[kind])};
      mail.push(letter);
      gaps.push({kind,x,y,len});
    });
    return {pads,rings,mail,winds,thorns,arches,gaps};
  }
  function padY(pad,ticks) {
    return pad.lift?pad.y+pad.lift*Math.sin(ticks*dt*2.08+pad.phase):pad.y;
  }
  function newTrip() {return {leg:0, high:false, stamps:2, life:5, kit:0, delivered:0, total:0, stops:false, record:null,wrap:0,lit:0,gold:0}}
  const has=(g,n)=>Boolean(g.trip && (g.trip.kit & (1<<n)));
  function wrap(t,n){
    if(!t.stops||t.leg<4||!integer(n,2)||n===t.wrap)return false;
    const stamps=t.stamps+wraps[t.wrap][2]-wraps[n][2];
    if(stamps<0)return false;
    t.stamps=stamps;t.wrap=n;return true;
  }
  function buy(trip,n) {
    if(!trip.stops || !integer(n,tools.length-1) || trip.stamps<tools[n][2] || (n===5?trip.life>=6:trip.kit&(1<<n)))return false;
    trip.stamps-=tools[n][2];
    if(n===5)trip.life=Math.min(6,trip.life+2);
    else trip.kit|=1<<n;
    return true;
  }
  function resetAt(g) {
    const pad=g.map.pads[g.check];
    Object.assign(g,{x:pad.x,y:padY(pad,g.ticks),vx:0,vy:0,rope:null,ground:true,ready:false,gliding:false,
      wing:has(g,1)?2.2:1.15,down:false,collected:g.banked,restore:0,settle:0,impact:0,
      braking:false,brakeReady:false,perfect:false,linked:false,airCasts:0,charge:0,
      prevRing:-1,centerStart:false,segmentRelays:0,groups:0,buffered:false,launchUntil:0});
  }
  function practice(id){
    if(!integer(id,7))return null;
    return create(4+(id>>1),null,Boolean(id&1));
  }
  function create(index=0,trip=null,practiceHigh=null) {
    const trial=practiceHigh!==null;
    if(trip)index=trip.leg;
    const spec=info(trip||trial?'trip':'short',index,trip?.high??practiceHigh);
    const g={index,trip,spec,map:makeMap(spec),check:0,banked:0, ticks:0, penalty:0, falls:0,
      status:'play',event:'',trace:[],casts:0,reason:'',centers:0,relays:0,links:0,
      skips:0,triples:0,perfectLinks:0,trial,wrap:trip?.wrap||0,guarded:false};
    g.limit=spec.limit+(has(g,4)?12:0);
    if(trip){
      trip.stops=false;
      if(trip.record) Object.assign(g,trip.record);
    }
    resetAt(g);
    return g;
  }
  const recorded=['check','banked','ticks','penalty','falls','casts','centers','relays','links','skips','triples','perfectLinks'];
  function saveTrip(t,g) {
    if(g && g.status==='play' && t===g.trip) {
      t.record=Object.fromEntries(recorded.map(k=>[k,g[k]]));
    }
    return JSON.stringify({version:2,trip:t});
  }
  const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  function loadTrip(raw) {
    try{
      const data=JSON.parse(raw), t=data.trip;
      if(![1,2].includes(data.version)||!t||!integer(t.leg,legs-1)||!integer(t.kit,31)||!integer(t.life,6)||!t.life||
        !integer(t.stamps,150)||!integer(t.delivered,100)||!integer(t.total,100000)||
        typeof t.high!=='boolean'||typeof t.stops!=='boolean')return null;
      const out={...newTrip(),leg:t.leg,kit:t.kit,life:t.life,stamps:t.stamps,delivered:t.delivered,total:t.total,high:t.high,stops:t.stops};
      if(data.version===2){
        if(!integer(t.wrap,t.leg>=4?2:0)||!integer(t.lit,255)||!integer(t.gold,255)||(t.gold&~t.lit))return null;
        out.wrap=t.wrap;out.lit=t.lit;out.gold=t.gold;
      }
      const r=t.record;
      if(r!==null){
        const len=paths[t.leg][+t.high].length;
        if(t.stops||!r||!integer(r.check,len-1)||!integer(r.banked,(1<<r.check)-1)||
          !integer(r.ticks,12000)||!integer(r.falls,20)||!integer(r.casts,12000)||!integer(r.penalty,100))return null;
        out.record=Object.fromEntries(recorded.map((key,i)=>[key,i>=6&&data.version===1?0:r[key]]));
        for(const k of recorded.slice(6))if(!integer(out.record[k],k==='relays'?28:r.check))return null;
        if(out.record.perfectLinks>out.record.links)return null;
        if(timeLeft(create(t.leg,out))<=0)return null;
      }
      return out;
    }catch{return null}
  }
  function ringAt(r,ticks) {
    const a=ticks*dt*1.68+r.phase;
    return {x:r.x+Math.sin(a)*r.motion,y:r.y,vx:1.68*r.motion*Math.cos(a)};
  }
  function target(g,reel=false) {
    let best=null,score=Infinity;
    for(const r of g.map.rings){
      if(r.gap<g.check||!g.ground&&r.id<g.prevRing||r.branch&&!reel)continue;
      const a=ringAt(r,g.ticks), dx=a.x-g.x, dy=g.y-a.y;
      if(dx<10 || dy<14)continue;
      const distance=Math.hypot(dx,dy);
      if(distance>(has(g,0)?475:395)+(r.branch?60:0))continue;
      const priority=dx-(r.branch?120:0);
      if(priority<score){best=r;score=priority}
    }
    return best;
  }
  const count=mask=>{let n=0;while(mask){mask&=mask-1;n++}return n};
  const timeLeft=g=>g.limit-g.ticks*dt-g.penalty;
  const score=g=>Math.max(1,Math.round((g.ticks*dt+g.penalty)*100)-count(g.banked)*40);
  function fail(g,reason) {
    g.reason=reason;
    if(reason!=='超时'){
      g.falls++;g.guarded=g.wrap===1;
      if(g.guarded){g.wrap=0;g.trip.wrap=0}
      else {
        g.penalty+=has(g,4)?1:3;
        if(g.trip)g.trip.life--;
      }
    }
    if(timeLeft(g)<=0 || g.trip?.life===0){
      g.status='lost';g.event='lost';return;
    }
    g.event='fall';g.restore=0.52;g.rope=null;g.gliding=g.buffered=false;
  }
  function land(g,i) {
    const b=g.map.pads[i];
    g.perfect=i>g.check&&Math.abs(g.x-b.x)<=CENTER;
    g.impact=Math.max(0,g.vx);g.landedAt=clamp(g.x-b.x,-104,101);
    g.launchUntil=i>g.check?g.ticks+PUSH_TICKS:0;
    g.x=b.x+g.landedAt;
    g.y=padY(b,g.ticks);g.vx=g.vy=0;g.ground=true;g.braking=g.gliding=false;g.settle=LAND_TICKS;g.wing=has(g,1)?2.2:1.15;
    if(i<=g.check)return;
    if(g.perfect)g.centers++;
    if(g.linked){g.links++;if(g.centerStart)g.perfectLinks++}
    if(g.map.gaps[g.check].kind==='c'&&g.airCasts===0)g.skips++;
    g.triples+=g.groups;
    g.relays+=g.airCasts;
    g.check=i;g.banked=g.collected&((1<<i)-1);g.event='land';
    if(i===g.map.gaps.length){
      g.status='won';g.event='won';
      if(g.trip){
        const t=g.trip;
        t.delivered+=count(g.banked);
        t.stamps+=reward(g);
        const result=job(g);
        if(result?.lit)t.lit|=1<<result.id;
        if(result?.gold)t.gold|=1<<result.id;
        t.wrap=0;
        t.leg++;t.record=null;t.total+=score(g);t.stops=t.leg<legs;
      }
    }
  }
  function reward(g) {
    const letters=count(g.banked);
    return 1+Math.floor(letters/2)+(g.trip?.high&&letters*2>=g.map.mail.length?3:0)+(g.trip&&job(g)?.gold?4:0);
  }
  // Gold is a landing window. Blue indicates the transfer to the second ring.
  function guide(g,glide=false,draw=true) {
    if(!g.rope)return null;
    const pred=predict(g,glide,false,draw);
    const ring=g.map.rings[g.rope.id],dx=g.x-ring.x;
    // The incoming arc can cross a single valid sample while the hook is still
    // overhead. Only cue the settled arc, so the player has time to react.
    pred.go=pred.pad>g.check&&(!g.airCasts||dx>=-85);
    pred.transfer=!pred.go&&!!ring.relay&&dx>26&&dx<104&&g.vx>320;
    return pred;
  }
  // Measure this arc's actual release window, not just the current horizontal speed.
  // Simulations are bounded to 30 ticks, and run only on entering a new cue.
  function focus(g,u,hint,fast=false) {
    if(!g.rope||(!hint?.go&&!hint?.transfer))return null;
    const probe={...g,rope:{...g.rope}};
    let span=1;
    while(span<30){
      probe.ticks++;swing(probe,u);
      if(unsafe(g,probe)||probe.y>590)break;
      const p=guide(probe,u.glide,false);
      if(p.pad!==hint.pad||p.transfer!==hint.transfer)break;
      span++;
    }
    const duration=fast?.235:g.index===0?.54:.43;
    return {span,scale:Math.min(1,span/(HZ*duration)),start:g.ticks};
  }
  function flight(g,u){
    if(g.rope||g.ground||g.restore)return null;
    const p=predict(g,u.glide,g.brakeReady&&u.reel&&!u.hook);
    p.go=p.pad>g.check;
    const next=target(g,u.reel);
    p.relay=!p.go&&!!next&&next.id===g.prevRing+1&&!!g.map.rings[g.prevRing]?.relay;
    return p;
  }
  function wind(g,x,y) {
    for(const w of g.map.winds)if(x>=w.x&&x<=w.x+w.w&&y>w.y&&y<w.y+w.h)return -710;
    return 0;
  }
  function fly(g,p,glide,brake=false) {
    const breeze=g.spec.breeze;
    p.braking=brake&&p.vx>110;
    p.gliding=!p.braking&&glide&&p.wing>0&&p.vy>=-5;
    if(p.gliding)p.wing=Math.max(0,p.wing-dt);
    if(p.braking)p.vx*=Math.exp(-dt*3.9);
    p.vx=clamp(p.vx+dt*(breeze<0&&has(g,1)?breeze/2:breeze),-680,810);
    p.vy+=dt*((p.braking?1620:p.gliding?295:1120)+wind(g,p.x,p.y));
    if(p.gliding)p.vy=Math.min(p.vy,117);
    p.x+=p.vx*dt;p.y+=p.vy*dt;
  }
  function release(p) {
    if(p.vx>80)p.vy-=86;
    p.rope=null;
  }
  function swing(g,u) {
    const rope=g.rope;
    const upper=g.map.rings[rope.id+1];
    if(u.reel&&g.ticks-rope.since<=26&&upper?.branch&&upper.gap===g.map.rings[rope.id].gap){
      // Permit an upward swipe just after casting. Switch without moving the body.
      rope.id=g.prevRing=upper.id;
      rope.len=Math.hypot(upper.x-g.x,upper.y-g.y);
    }
    const r=g.map.rings[rope.id],a=ringAt(r,g.ticks);
    // A powered take-up removes slack on the first arc. The extra winch is player controlled.
    const takeup=rope.len>218?222+(u.reel?rope.boost||0:0):u.reel?168:0;
    // A short line caught in mid-air must not grow. A locked drum cannot add energy.
    const shortening=Math.min(Math.max(0,rope.len-129),takeup*dt);
    rope.len-=shortening;
    rope.reeling=shortening>0&&takeup===168;
    g.vy+=1120*dt;
    g.vx+=(g.x<a.x?565:160)*dt;
    const x=g.x+g.vx*dt-a.x,y=g.y+g.vy*dt-a.y;
    const d=Math.hypot(x,y)||1,nx=x/d,ny=y/d;
    if(d>=rope.len) {
      g.x=a.x+nx*rope.len;g.y=a.y+ny*rope.len;
      // Keep tangential velocity in the moving anchor frame, including momentum from winding in.
      const vt=clamp(((g.vx-a.vx)*ny-g.vy*nx)*(1+shortening/rope.len*0.62),-715,715);
      g.vx=ny*vt+a.vx;g.vy=-nx*vt;
    }else {
      // On a running catch the courier is still flying towards the anchor.
      // Ratchet in loose line without pumping it. Otherwise the rope can snap
      // taut after the bottom of the arc and reverse the vertical speed in one tick.
      if(g.airCasts){
        rope.len=Math.min(rope.len,Math.max(129,d));
        g.vx=Math.min(g.vx,715);
      }
      g.x+=g.vx*dt;g.y+=g.vy*dt;
    }
    g.gliding=false;
  }
  const reach=g=>has(g,3)?148:112;
  function catchPad(g,p,prevY,ticks) {
    for(let i=g.check;i<g.map.pads.length;i++){
      const b=g.map.pads[i];
      if(Math.abs(p.x-b.x)>reach(g))continue;
      const base=padY(b,ticks),last=b.lift?padY(b,ticks-1):base;
      if(p.y-prevY>=base-last&&prevY<=last+16&&p.y>=base)return i;
    }
    return -1;
  }
  function unsafe(g,p) {
    if(g.map.thorns.some(t=>p.x>=t.x-6&&p.x<=t.x+t.w+6&&p.y>=t.y-3))return '红棘';
    if(g.map.arches.some(a=>p.x>=a.x-7&&p.x<=a.x+a.w+7&&p.y<=a.y+22))return '花棚';
    return '';
  }
  function predict(g,glide=false,brake=false,draw=true) {
    const p={x:g.x,y:g.y,vx:g.vx,vy:g.vy,wing:g.wing};
    if(g.rope)release(p);
    const points=[];
    for(let i=1;i<=204;i++){
      const prev=p.y;
      fly(g,p,glide,brake);
      if(draw&&i%6===0)points.push([p.x,p.y]);
      if(p.y>590||unsafe(g,p))break;
      const pad=catchPad(g,p,prev,g.ticks+i);
      if(pad>=0)return {pad,points,ticks:i,x:p.x,y:padY(g.map.pads[pad],g.ticks+i),perfect:Math.abs(p.x-g.map.pads[pad].x)<=CENTER};
    }
    return {pad:-1,points,x:p.x,y:p.y};
  }
  function takeStep(g) {
    // Run forward from the near edge, plant the feet at the far edge. No snap back.
    const pad=g.map.pads[g.check];
    const f=1-(--g.settle/LAND_TICKS);
    const x=g.landedAt;
    g.x=pad.x+(x<0?x*(1-f)*(1-f*.36):x);
  }
  function push(g) {
    return g.ground?clamp((g.launchUntil-g.ticks)/PUSH_TICKS,0,1):0;
  }
  function cast(g,r) {
    const a=ringAt(r,g.ticks);
    if(g.ground){
      g.charge=push(g)*Math.min(225,g.impact*(g.perfect?.33:.21));
      g.linked=g.charge>0;
      g.centerStart=g.perfect;
      g.vx=g.linked?g.charge:0;
      g.settle=0;g.airCasts=0;g.segmentRelays=0;g.groups=0;
    }else if(r.id>g.prevRing){
      g.airCasts++;
      if(r.gap===g.map.rings[g.prevRing]?.gap&&g.map.rings[g.prevRing]?.relay&&r.id===g.prevRing+1)g.segmentRelays++;
      else g.segmentRelays=0;
      if(g.segmentRelays===2)g.groups++;
    }
    g.buffered=false;
    g.prevRing=r.id;
    const pad=g.map.pads[g.check];
    const boost=g.ground?g.vx*.34+Math.max(0,pad.x-g.x)*1.4+Math.max(0,g.y-pad.y)*3:0;
    g.rope={id:r.id,len:Math.hypot(a.x-g.x,a.y-g.y),boost,since:g.ticks};
    g.ground=false;g.braking=false;g.ready=true;g.casts++;g.event='cast';
  }
  function step(g,u={}) {
    if(g.status!=='play')return;
    g.event='';
    if(g.restore>0){
      g.restore-=dt;
      if(g.restore<=0)resetAt(g);
      g.down=!!u.hook;
      return;
    }
    if(g.ground)g.y=padY(g.map.pads[g.check],g.ticks);
    if(g.ground&&g.settle>0){
      takeStep(g);
      if(!(u.hook&&g.settle<=LAND_TICKS-7&&g.x>=g.map.pads[g.check].x-25)){
        g.ticks++;
        g.y=padY(g.map.pads[g.check],g.ticks);
        if(timeLeft(g)<=0)fail(g,'超时');
        if(!g.trip&&g.ticks%8===1)g.trace.push([Math.round(g.x),Math.round(g.y)]);
        return;
      }
      g.down=false;
    }
    const press=!!u.hook&&!g.down;
    g.down=!!u.hook;
    // A press just before touchdown belongs to the next jump. Banking the
    // checkpoint must precede the new cast, even if the next anchor is in reach.
    if(!u.hook)g.buffered=false;
    if(press&&!g.ground&&!g.rope&&g.vy>=0){
      const arrival=predict(g,!!u.glide,false,false);
      g.buffered=arrival.pad>g.check&&arrival.ticks<=BUFFER;
    }
    if((press||(!g.ground&&u.hook))&&!g.rope&&(!g.buffered||g.ground)){
      const r=target(g,u.reel);
      if(r)cast(g,r);
      else if(press)g.event='miss';
    }
    if(!g.ready)return;
    g.ticks++;
    if(timeLeft(g)<=0){fail(g,'超时');return}
    if(g.rope&&!u.hook){release(g);g.brakeReady=false;g.event='release'}
    if(g.ground)g.y=padY(g.map.pads[g.check],g.ticks);
    else{
      const prev=g.y;
      if(g.rope)swing(g,u);
      else {
        // Holding the winch through release never triggers a dive. Tap again to brake.
        if(!u.reel)g.brakeReady=true;
        fly(g,g,!!u.glide,g.brakeReady&&u.reel&&!u.hook);
      }
      const danger=unsafe(g,g);
      if(danger)fail(g,danger);
      else if(g.y>590 || g.x>g.map.pads.at(-1).x+190 || g.x<g.map.pads[g.check].x-200)fail(g,'坠谷');
      else {
        const radius=has(g,2)?98:49;
        for(let j=g.check;j<g.map.mail.length;j++){
          const m=g.map.mail[j];
          if(!(g.collected&(1<<j))&&Math.hypot(g.x-m.x,g.y-m.y)<radius){g.collected|=1<<j;g.event='mail'}
        }
        if(!g.rope){
          const i=catchPad(g,g,prev,g.ticks);
          if(i>=0)land(g,i);
        }
      }
    }
    if(!g.trip&&g.ticks%8===1)g.trace.push([Math.round(g.x),Math.round(g.y)]);
  }
  return {HZ,routes,targets,seals,paths,legs,tools,info,create,newTrip,buy,saveTrip,loadTrip,ringAt,padY,target,step,predict,count,timeLeft,score,reward,guide,
    CENTER,LAND_TICKS,PUSH_TICKS,BUFFER,push,practice,jobs,job,jobId,wraps,wrap,focus,flight};
});
