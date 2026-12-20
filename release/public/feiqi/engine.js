'use strict';

const Feiqi = (() => {
  // -1 机库，0 独立起飞坪，1..50 公共航路，51..56 本色跑道
  const END = 56;
  const presets = {
    race:   {name:'香港社赛', launch:'246', group:false, three:'lead', air:'stop', exact:false},
    family: {name:'香港家庭', launch:'246', group:false, three:'all', air:'chain', exact:false},
    fleet:  {name:'六点编队', launch:'6', group:true, three:'none', air:'chain', exact:false},
    easy:   {name:'五六轻航', launch:'56', group:false, three:'none', air:'chain', exact:false}
  };
  const has = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  const int = (n,min,max) => Number.isSafeInteger(n) && n>=min && n<=max;
  const valid = c => c && int(c.count,2,4) && int(c.humans,1,c.count)
    && [1,2,4].includes(c.size) && [1,3].includes(c.rounds)
    && (c.preset==='custom' || (has(presets,c.preset) &&
      Object.keys(presets[c.preset]).every(k=>k==='name'||presets[c.preset][k]===c[k])))
    && ['6','56','246','123456'].includes(c.launch)
    && ['lead','all','none','pass'].includes(c.three)
    && ['chain','stop','jump','off'].includes(c.air)
    && typeof c.group==='boolean' && typeof c.exact==='boolean';
  function create(config) {
    if(!valid(config)) throw Error('桌规无效');
    const c={...config};
    return {v:1,c, round:1, turn:0, die:0, streak:0, rolls:0, winner:-1, history:[],
      teams:Array.from({length:c.count},(_,i)=>({
        color:c.count===2?2*i:i, pos:Array(c.size).fill(-1), hits:0, flights:0, penalties:0
      }))};
  }

  const ring = (color,p) => (color*13 + 2 + p)%52;
  const done = t => t.pos.filter(p=>p===END).length;
  const bonus = c => ({'6':12,'56':10,'246':8,'123456':6})[c.launch];
  function score(g,i) {
    const t=g.teams[i];
    const parts=[done(t)*10,i===g.winner?bonus(g.c):0,Math.min(t.hits,5),Math.min(t.flights,3),-2*t.penalties];
    return {parts,total:parts.reduce((a,b)=>a+b,0)};
  }
  const totals = g => g.teams.map((_,i)=>g.history.reduce((sum,row)=>sum+row[i],0)
    +(g.winner<0?0:score(g,i).total));
  function restart(g) {
    return {...create(g.c),round:g.round,turn:(g.round-1)%g.c.count,history:g.history.map(row=>row.slice())};
  }
  function next(g) {
    if(g.winner<0 || g.round===g.c.rounds) return null;
    const n=restart(g);
    n.history.push(g.teams.map((_,i)=>score(g,i).total));
    n.turn=n.round++%g.c.count;
    return n;
  }

  function path(c,from,die) {
    if(from===END) return null;
    if(from===-1) return c.launch.includes(String(die)) ?
      {steps:[0],stops:[],to:0,launch:true} : null;
    const first=from+die, back=Math.max(0,first-END);
    if(back && c.exact) return null;
    const steps=Array.from({length:die},(_,i)=>END-Math.abs(END-from-i-1));
    const stops=[steps.at(-1)];
    let jump=false,fly=false;
    if(first<=46 && first%4===2 && c.air!=='off') {
      if(first!==18 || c.air==='jump') {
        jump=true;
        stops.push(first+4);
      }
      if(stops.at(-1)===18 && c.air!=='jump') {
        fly=true;
        stops.push(30);
        if(!jump && c.air==='chain') {jump=true; stops.push(34)}
      }
    }
    steps.push(...stops.slice(1));
    return {steps,stops,to:stops.at(-1),back,jump,fly};
  }
  // Interception applies at actual landings, and on the runway under a crossing.
  function strikes(own,route,color,p) {
    return (p>=1 && p<=50 && route.stops.some(q=>q<=50 && ring(own,q)===ring(color,p)))
      || (route.fly && color===(own+2)%4 && p===54);
  }
  function moves(g) {
    if(!g.die || g.winner!==-1) return [];
    const t=g.teams[g.turn], list=[];
    t.pos.forEach((from,id)=>{
      const route=path(g.c,from,g.die);
      if(!route) return;
      const ids=[id];
      if(from>=0 && g.c.group) {
        if(t.pos.indexOf(from)!==id) return;
        t.pos.forEach((p,j)=>{if(j>id && p===from) ids.push(j)});
      }
      const victims=[];
      g.teams.forEach((other,seat)=>{
        if(seat!==g.turn) other.pos.forEach((p,j)=>{
          if(strikes(t.color,route,other.color,p)) victims.push({seat,id:j,p});
        });
      });
      list.push({...route,id,ids,from,victims,stack:route.to!==END &&
        t.pos.some((p,j)=>p===route.to&&!ids.includes(j))});
    });
    return list;
  }
  function advance(g,again) {
    g.die=0;
    if(!again) {g.turn=(g.turn+1)%g.teams.length;g.streak=0}
  }
  function roll(g,d=1+Math.floor(Math.random()*6)) {
    if(g.winner!==-1 || g.die || !int(d,1,6)) return null;
    g.rolls++;
    g.die=d;
    const team=g.teams[g.turn],event={seat:g.turn,d};
    if(d===6) g.streak++; else g.streak=0;
    if(g.streak===3 && g.c.three!=='none') {
      team.penalties++;
      event.penalty=g.c.three;
      if(event.penalty==='all') team.pos.fill(-1);
      if(event.penalty==='lead') {
        const lead=Math.max(...team.pos.filter(p=>p<END));
        if(lead>=0) {event.lost=team.pos.indexOf(lead);team.pos[event.lost]=-1}
      }
      advance(g,false);
    } else if(!moves(g).length) {
      event.pass=true;
      advance(g,d===6);
    }
    return event;
  }
  function play(g,id) {
    const m=moves(g).find(x=>x.id===id);
    if(!m) return null;
    const t=g.teams[g.turn];
    m.seat=g.turn;
    m.d=g.die;
    m.ids.forEach(j=>t.pos[j]=m.to);
    for(const v of m.victims) g.teams[v.seat].pos[v.id]=-1;
    t.hits+=m.victims.length;
    if(m.fly) t.flights++;
    if(done(t)===g.c.size) {g.winner=g.turn;g.die=0;g.streak=0}
    else advance(g,g.die===6);
    return m;
  }
  // Estimate risk over the six possible rolls using only planes on the board.
  function advice(g) {
    const t=g.teams[g.turn];
    return moves(g).map(m=>{
      let risk=0;
      g.teams.forEach((other,seat)=>{
        if(seat===g.turn) return;
        const live=other.pos.filter((p,i)=>p>=0 && p<END && !m.victims.some(v=>v.seat===seat&&v.id===i));
        for(let d=1;d<=6;d++) if(live.some(p=>{
          const r=path(g.c,p,d);
          return r && strikes(other.color,r,t.color,m.to);
        })) risk++;
      });
      const gain=m.launch?8:(m.to-m.from)+(m.to===END?60:m.from<=50&&m.to>50?10:0);
      const value=gain*m.ids.length + m.victims.reduce((s,v)=>s+10+v.p*.6,0)
        + (m.stack&&g.c.group?6:0) - risk*(m.to+6)*(m.ids.length+Number(m.stack))*.12;
      return {...m,risk,value};
    }).sort((a,b)=>b.value-a.value)[0];
  }
  function restore(raw) {
    try {
      const g=JSON.parse(raw),c=g.c;
      if(g.v!==1 || !valid(c) || !int(g.round,1,c.rounds) || !int(g.turn,0,c.count-1)
        || !int(g.die,0,6) || !int(g.rolls,0,1e7) || !int(g.streak,0,Math.min(g.rolls,c.three==='none'?1e7:2))
        || (g.die && (!g.rolls || (g.die===6)!==!!g.streak))
        || !int(g.winner,-1,c.count-1) || !Array.isArray(g.history) || g.history.length!==g.round-1
        || !g.history.every(row=>Array.isArray(row)&&row.length===c.count&&row.every(x=>int(x,-2e7,60)))
        || !Array.isArray(g.teams) || g.teams.length!==c.count) return null;
      const occupied=new Map();
      for(const [i,t] of g.teams.entries()) {
        if(t.color!==(c.count===2?i*2:i) || !Array.isArray(t.pos) || t.pos.length!==c.size
          || !int(t.hits,0,12*g.rolls) || !int(t.flights,0,g.rolls) || !int(t.penalties,0,g.rolls)
          || (done(t)===c.size)!==(i===g.winner)) return null;
        for(const p of t.pos) {
          if(!int(p,-1,END)) return null;
          if(p>0&&p<=50) {
            const k=ring(t.color,p);
            if(occupied.has(k)&&occupied.get(k)!==i) return null;
            occupied.set(k,i);
          }
        }
      }
      if(g.winner>=0 && (g.die||g.streak||g.turn!==g.winner) || g.die&&!moves(g).length) return null;
      return g;
    } catch {return null}
  }
  return {presets,END,create,ring,done,bonus,score,totals,restart,next,path,moves,roll,play,advice,restore};
})();
if(typeof module!=='undefined') module.exports=Feiqi;
