'use strict';
// Long-haul timetables and station challenges. The journey is part of the
// simulation snapshot. No timers, current date or local storage live here.
(function(root){
  const lines={
    mill:{
      name:'风车牧场', scene:'meadow', target:3, task:'外线送达',
      tip:'北库 A 走 4 号向上，南库 D 走 5 号向下。外线不用过窄桥。'
    },
    post:{
      name:'山谷邮局', scene:'autumn', target:3, task:'过桥取信并送达',
      tip:'带信封的车要走中间的木桥取信。走外线能到站，但收不到信。'
    },
    twin:{
      name:'双星灯会', scene:'night', target:2, task:'双车相差 ≤ 2 秒到站',
      tip:'同一批带星的两车要在 2 秒内先后到站。两车都过桥时，错开发车约 1.3 秒。'
    },
    coast:{
      name:'海岸快线', scene:'coast', target:3, task:'特快提前 1 秒到',
      tip:'闪电特快先发车。送到时至少剩 1 秒才算完成一次任务。'
    },
    mine:{
      name:'雪岭矿场', scene:'snow', target:3, task:'货车安全送达',
      tip:'货车多拖一节矿石，过桥要多让半个车身。卷入急刹的货车不算。'
    },
    garden:{
      name:'花市换站', scene:'spring', target:4, task:'集齐四站',
      tip:'四个站台全换了位置。按右侧的新站牌调度，每站至少送到一列。'
    },
    clock:{
      name:'发条工坊', scene:'copper', target:6, task:'本段连续送达',
      tip:'车头过 1 号岔后，箭头会自动反向。同方向的下一列要记得扳回来。'
    },
    port:{
      name:'轮渡码头', scene:'port', target:2, task:'封桥绕行并送达',
      tip:'渡船来时主线自动拦车。封桥期间让列车从外线跨过河，再送到站。'
    }
  };
  const keys=Object.keys(lines);
  const TICKETS=3, DAYS=3;
  const EXPRESS_LIMIT=12;
  const TWIN_WINDOW=2;
  const extras={garden:'站台换位',clock:'1 号自动反向',north:'北外线检修',south:'南外线检修'};
  const clockwork=v=>v?.key==='clock'||v?.extra==='clock';
  const blocked=v=>v?.extra==='north'?'4':v?.extra==='south'?'5':'';
  function target(key,extra){
    if(!extra||key==='port'||key==='garden')return lines[key].target;
    return lines[key].target+(key==='clock'?2:1);
  }
  function random(s){
    s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;
    return s.rng/4294967296;
  }
  const pick=(s,items)=>items[Math.floor(random(s)*items.length)];
  function shuffle(s,items){
    const out=items.slice();
    for(let i=out.length-1;i>0;i--){
      const j=Math.floor(random(s)*(i+1));
      [out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function dateSeed(now){
    return now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate();
  }
  function dailyLines(seed){
    // Calendar days, not elapsed local hours. Neighbouring days have no
    // common line and three consecutive days expose all eight destinations.
    const serial=Date.UTC(Math.floor(seed/10000),Math.floor(seed/100)%100-1,seed%100);
    const n=(Math.floor(serial/86400000)%30+30)%30;
    const ring=['twin','coast','mine','port','clock'];
    const pair=[ring[2*n%5],ring[(2*n+1)%5]];
    if(Math.floor(n/5)%2)pair.reverse();
    return [['mill','post','garden'][n%3],...pair];
  }
  function begin(s,daily,origin){
    const day=daily?dailyLines(s.seed):[];
    s.tour={number:0,daily,passes:2,stamps:0,gold:0,bag:[],
      day,origin:daily?day[0]:keys.includes(origin)?origin:'mill',choices:[]};
    open(s,s.tour.origin,'normal');
  }
  function resetLeg(s,key,pace){
    const v=s.tour;
    Object.assign(v,{
      key,pace,number:v.number+1,first:s.serial+1,start:s.time,base:s.score,
      faults:0,used:0,done:0,target:lines[key].target,chain:0,seen:0,relays:0,
      windows:{},lock:null,award:0,bonus:0,choices:[],legacy:false,fresh:false,extra:'',
      order:[0,1,2,3]
    });
  }
  function open(s,key,pace,extra=''){
    resetLeg(s,key,pace);
    const v=s.tour;
    v.extra=extra;
    v.target=target(key,extra);
    s.status='running';
    s.switches={1:0,2:0,3:0,4:1,5:0};
    s.red=[false,false];
    s.events=[];
    const heavy=pace==='rush';
    const stage=Math.min(8,v.number-1);
    s.speed=Math.min(165,117+6*stage+(key==='coast'?12:0)+(heavy?5:0));
    const waves=(v.number===1?6:7)+Number(heavy)+Number(stage>=5);
    const interval=Math.max(3.6,4.6-.13*stage-(heavy?.2:0));
    const pairs=Math.min(waves-1,2+Math.floor(v.number/2)+Number(heavy));
    if(key==='garden'||extra==='garden'){
      // All four moves are visible for the whole shift. No mid-run relabelling.
      v.order=pick(s,[[1,0,3,2],[1,2,3,0],[1,3,0,2],[2,0,3,1],[2,3,0,1],[3,2,1,0]]);
    }
    if(key==='port'){
      v.lock={from:s.time+interval+2.75,to:s.time+3*interval+3};
    }
    // Waves have one or two jobs. Reserve enough valid candidates for the
    // mission first, then vary everything that is not required for solvability.
    const indices=Array.from({length:waves},(_,i)=>i);
    const paired=new Set();
    if(key==='port'){paired.add(1);paired.add(3)}
    if(key==='mill')paired.add(1);
    if(key==='twin'){paired.add(0);paired.add(2);paired.add(4)}
    for(const i of shuffle(s,indices.slice(1))){
      if(paired.size>=pairs)break;
      paired.add(i);
    }
    const special=new Set(shuffle(s,indices).slice(0,4+Number(heavy)));
    const garden=shuffle(s,[0,1,2,3]);
    let pairNo=0,previous=-1,same=0,ready=s.time;
    // Alternate a short burst and a breather later in the journey. The
    // ferry runs to a fixed timetable, as the gate times depend on it.
    const rhythm=stage>=2&&key!=='port'?pick(s,[
      [-.48,-.32,.8,0],[.12,-.54,.66,-.24],[.6,-.4,-.6,.4]
    ]):[0];
    for(const i of indices){
      if(i)ready+=Math.max(3.15,interval+rhythm[(i-1)%rhythm.length]);
      let lane=pick(s,[0,1]);
      if(same>=2)lane=1-previous;
      if(key==='mill'&&i===0)lane=0;
      if(key==='mill'&&i===1)lane=1;
      same=lane===previous?same+1:1;
      previous=lane;
      const twin=key==='twin'&&paired.has(i)?++pairNo:0;
      for(let side=0;side<=Number(paired.has(i));side++){
        const track=lane^side,outer=v.order[track*3];
        const marked=special.has(i)&&side===0;
        const mail=key==='post'&&marked;
        const freight=key==='mine'&&marked;
        const scenic=(key==='mill'&&(i===0||i===1||i===3||i===waves-1)&&!side)
          ||(key==='port'&&(i===1||i===2))||mail;
        let dest=scenic?outer:pick(s,[0,1,2,3,outer]);
        if(key==='garden'&&garden.length)dest=garden.pop();
        if(key==='port'&&i===3)dest=pick(s,[1,2,3-outer]);
        const fast=key==='coast'?marked:
          stage>=3 && !mail && !freight && !twin && !side && key!=='port' && random(s)<.18;
        const limit=(fast?EXPRESS_LIMIT:20)+(pace==='easy'?2:0);
        s.queues[track].push({id:++s.serial,lane:track,ready,dest,fast,mail,freight,twin,due:ready+limit});
      }
    }
    v.count=s.serial-v.first+1;
  }
  function migrate(s){
    // Older saves have a rolling queue. Let every ticket in it finish before
    // offering the first branch, keeping time, active routes and all scores.
    if(s.tour)return;
    s.tour={number:Math.floor((s.delivered+s.missed)/10),daily:false,origin:'mill',
      passes:2,stamps:0,gold:0,bag:[],day:[],choices:[]};
    resetLeg(s,'mill','normal');
    const v=s.tour;
    v.count=s.trains.length+s.queues[0].length+s.queues[1].length;
    v.first=s.serial-v.count+1;
    v.legacy=true;
    v.target=Math.min(v.count,3);
  }
  function info(v){
    if(v.legacy)return {...lines.mill,name:'接续班次',task:'正确送达',tip:'已接回原班次。送完在途和候车列车，就能选择下一条线路。'};
    if(!v.extra)return lines[v.key];
    let tip=lines[v.key].tip;
    if(v.key==='mill')tip='北库送最上站走 4 号向上，南库送最下站走 5 号向下。';
    return {...lines[v.key],tip:extras[v.extra]+'。'+tip};
  }
  function task(v){
    return info(v).task+' '+Math.min(v.done,v.target)+'/'+v.target;
  }
  function lock(s){
    const gate=s.tour?.lock;
    if(!gate||s.time>=gate.to)return null;
    const closed=s.time>=gate.from;
    return {closed,seconds:Math.ceil((closed?gate.to:gate.from)-s.time),
      elapsed:s.time-gate.from,duration:gate.to-gate.from};
  }
  function match(s,t){
    const v=s.tour;
    if(v.legacy)return true;
    switch(v.key){
      case 'mill':return t.path.includes('4U')||t.path.includes('5V');
      case 'post':return t.mail&&t.path.includes('M1');
      case 'mine':return t.freight&&!t.braked&&!t.hit;
      case 'port':return t.ferry;
      case 'coast':return t.fast&&t.due-s.time>=1-1e-6;
      case 'clock':
        v.done=Math.max(v.done,++v.chain);
        return false;
      case 'garden':{
        const flag=1<<t.dest;
        if(v.seen&flag)return false;
        v.seen|=flag;
        return true;
      }
      case 'twin':{
        if(!t.twin)return false;
        const until=v.windows[t.twin];
        if(until==null){
          v.windows[t.twin]=s.time+TWIN_WINDOW;
          return false;
        }
        delete v.windows[t.twin];
        return s.time<=until+1e-6;
      }
    }
    return false;
  }
  function award(s,t){
    const v=s.tour;
    if(!v)return 0;
    const before=v.done;
    if(match(s,t))v.done++;
    const reward=v.done>before?(v.key==='twin'?180:v.key==='clock'?35:90):0;
    if(t.relay){
      v.relays++;
      v.totalRelays=(v.totalRelays||0)+1;
    }
    return reward+(v.pace==='rush'?50:0)+(t.relay?80:0);
  }
  function offers(s){
    const v=s.tour;
    if(v.daily){
      return v.number<DAYS?[{key:v.day[v.number],pace:v.number===2?'rush':'normal'}]:[];
    }
    // Deal from a bag rather than rolling the same destination twice.
    // Chosen and declined routes both cycle back after the other tickets.
    const choices=[];
    for(const pace of ['easy','rush']){
      if(!v.bag.length)v.bag=shuffle(s,keys.filter(k=>k!==v.key&&!choices.some(o=>o.key===k)));
      const key=v.bag.pop();
      let extra='';
      if(v.number>=3&&pace==='rush'){
        const pool=Object.keys(extras).filter(e=>e!==key&&e!==v.extra&&
          (!['mill','port'].includes(key)||!['north','south'].includes(e)));
        extra=pick(s,pool.length?pool:['clock']);
      }
      choices.push({key,pace,extra});
    }
    return choices;
  }
  function finish(s){
    const v=s.tour;
    if(v.done>=v.target){
      v.award=v.faults||v.used?1:2;
      v.stamps++;
      if(v.award===2)v.gold++;
      v.bonus=v.award*250;
      s.score+=v.bonus;
      v.passes=Math.min(TICKETS,v.passes+1);
    }
    v.choices=offers(s);
    s.status=v.choices.length?'station':'won';
  }
  function proceed(s,index){
    if(s.status!=='station'||!Number.isInteger(index))return false;
    const choice=s.tour.choices[index];
    if(!choice)return false;
    open(s,choice.key,choice.pace,choice.extra);
    return true;
  }
  const api={lines,keys,extras,TICKETS,DAYS,dateSeed,dailyLines,begin,info,task,target,lock,
    clockwork,blocked,award,finish,proceed,migrate};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RailTravel=api;
})(globalThis);
