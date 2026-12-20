'use strict';
(function (root) {
  const order = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const modes = ['quick','clock','match','cup'];
  const rivals = ['学徒','熟手','高手'];
  const stops = ['橡木厅','铜灯阁','钟楼决赛'];
  const names = [['阿朗','小雀'],['红衫','木匠'],['船长','老钟表师']];
  const step = Math.PI / 10;
  const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
  // All board-space coordinates are millimetres, positive y down.
  function hit({x,y}) {
    const r = Math.hypot(x,y);
    if (!(r<=170)) return {code:'—',score:0,n:0,double:false};
    if (r<=15.9) return r<=6.35
      ? {code:'内牛',score:50,n:25,double:true}
      : {code:'外牛',score:25,n:25,double:false};
    const n=order[(Math.floor(Math.atan2(x,-y)/step+.5)+20)%20];
    const mult = r>=162 ? 2 : r>=99 && r<=107 ? 3 : 1;
    return {n,score:n*mult,code:['','','D','T'][mult]+n,double:mult===2};
  }
  function aim(n,ring='') {
    const a=step*order.indexOf(n);
    const r=n===25 ? (ring==='D'?0:11) : ring==='D'?166:ring==='T'?103:134;
    return {x:r*Math.sin(a),y:-r*Math.cos(a)};
  }
  const doubles=[16,20,18,12,10,8,4,2,1,6,14,15,17,19,13,11,9,7,5,3,25].map(n=>aim(n,'D'));
  const singles=Array.from({length:20},(_,i)=>aim(20-i));
  const triples=singles.map((_,i)=>aim(20-i,'T'));
  const options=[...singles,...triples,aim(25),...doubles].map(p=>({...p,...hit(p)}));
  const outs = new Map(doubles.map(p=>[hit(p).score,[{...p,...hit(p)}]]));
  // Prefer short routes, a wide single to set up, and doubles that split well.
  const paths=[new Map(),outs];
  for (let count=2;count<=3;count++) {
    const pathsN=new Map(paths[count-1]), costs=new Map();
    for(const p of options) for (const [left,end] of paths[count-1]){
      const total=p.score+left;
      if (paths[count-1].has(total)) continue;
      const route=[p,...end];
      const cost=route.slice(0,-1).reduce((s,t)=>s+(t.double?16:t.n===25?7:t.score>t.n?3:0)-t.score/1000,0)
        +doubles.findIndex(d=>hit(d).score===route.at(-1).score)*.21;
      if(cost<(costs.get(total)??Infinity)){ costs.set(total,cost); pathsN.set(total,route); }
    }
    paths.push(pathsN);
  }
  function checkout(left,count=3){ return paths[count]?.get(left)?.map(t=>t.code) || []; }
  // Offer equally short finishes on different doubles. A route only changes
  // the recommendation, never the aim point or the scoring rules.
  function routes(left,count=3){
    const best=checkout(left,count);
    if(best.length<2)return best.length?[best]:[];
    const choices=[best],used=new Set([best.at(-1)]);
    const before=best.length===2?[[]]:[...triples,...singles,aim(25)].map(p=>[hit(p)]);
    for(const d of doubles){
      const end=hit(d);
      if(used.has(end.code))continue;
      for(const head of before){
        const n=left-end.score-(head[0]?.score||0);
        const mid=options.find(t=>t.score===n&&!t.double);
        if(!mid)continue;
        choices.push([...head.map(t=>t.code),mid.code,end.code]);
        used.add(end.code);break;
      }
      if(choices.length===3)break;
    }
    return choices;
  }
  function throwPoint(center,time,ms) {
    const s=-Math.cos(Math.PI*ms/1360);
    const lift=31*(.36*s+.64*s*s*s);
    const drift=5*Math.sin(time/425)+1.3*Math.sin(time/182);
    return {x:clamp(center.x+drift,-240,240),
      y:clamp(center.y-lift+1.3*Math.cos(time/370),-240,240),lift,drift,power:(s+1)/2};
  }
  const pair = n=>[n,n];
  function leg(g) {
    g.total=g.mode==='cup'?[301,501,501][g.stage]:g.mode==='match'?g.points:0;
    g.player=g.mode==='cup'?(g.wins[0]+g.wins[1]+g.stage)%2:0;
    g.left=pair(g.total);
    g.open=pair(!g.gate);
    g.throws=pair(0);
    g.hits=pair(0);
    g.turn=1;
    g.target=1;
    g.bestOut=0;
    begin(g);
    return g;
  }
  function begin(g){
    g.phase='play';
    g.start=g.left[g.player];
    g.wasOpen=g.open[g.player];
    g.shots=[];
    g.bust=false;
  }
  function create(mode='quick', config={}) {
    if(!modes.includes(mode)) throw new Error('未知赛制');
    const vs=mode==='cup'?'cpu':mode==='match'&&['local','cpu'].includes(config.vs)?config.vs:'solo';
    const g=leg({mode,vs,points:config.points===501?501:301,stage:0,wins:pair(0),
      level:[0,1,2].includes(config.level)?config.level:1,gate:false,retry:true,
      seed:(config.seed??Date.now())>>>0});
    if(mode==='cup'){g.phase='route';g.level=0;}
    return g;
  }
  function choose(g,gate){
    if(g.phase!=='route')return false;
    g.level=g.stage;
    g.gate=!!gate;
    leg(g);
    return true;
  }
  const need = g=>g.mode==='cup'&&g.stage===2?2:1;
  const won = g=>g.mode==='quick'||g.mode==='clock'||g.player===0;
  function finish(g) {
    g.wins[g.player]++;
    g.phase='end';
    if(g.mode==='cup'){
      if(g.wins[g.player]<need(g))g.phase='leg';
      else if(won(g)&&g.stage<2)g.phase='advance';
      else if(!won(g)&&g.retry)g.phase='retry';
    }
  }
  function next(g){
    switch(g.phase){
      case 'turn':
        if(g.vs==='solo'||g.player!==((g.wins[0]+g.wins[1]+g.stage)%2))g.turn++;
        if(g.vs!=='solo')g.player=1-g.player;
        begin(g);break;
      case 'leg':leg(g);break;
      case 'advance':case 'retry':
        if(g.phase==='retry')g.retry=false;
        else g.stage++;
        g.wins=pair(0);g.gate=false;g.level=g.stage;
        leg(g);g.phase='route';break;
      default:return false;
    }
    return true;
  }
  function dart(g,p){
    if(g.phase!=='play'||!p||![p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=240))return false;
    const h=hit(p),i=g.player;
    let gain=h.score;
    g.throws[i]++;
    if(g.mode==='clock'){
      gain=Number(h.n===(g.target===21?25:g.target));
      g.target+=gain;
    }else if(g.total){
      if(h.double)g.open[i]=true;
      if(!g.open[i])gain=0;
      const left=g.left[i]-gain;
      if(left<2 && !(left===0 && h.double)){
        g.bust=true;
        g.left[i]=g.start;
        g.open[i]=g.wasOpen;
        gain=0;
      }else g.left[i]=left;
    }
    g.shots.push({x:p.x,y:p.y,gain});
    if(gain)g.hits[i]++;
    if(g.mode==='quick'&&g.shots.length===3||g.mode==='clock'&&g.target===22||g.total&&g.left[i]===0){
      if(g.total&&i===0)g.bestOut=g.start;
      finish(g);
    }else if(g.bust||g.shots.length===3)g.phase='turn';
    return true;
  }
  const sum=g=>g.bust?0:g.shots.reduce((s,p)=>s+p.gain,0);
  function plan(g){
    if(g.mode==='clock')return [g.target>=21?'牛眼':String(g.target)];
    if(!g.total)return ['T20'];
    const i=g.player, left=g.left[i];
    if(!g.open[i])return ['D16'];
    const out=checkout(left,3-g.shots.length);
    if(out.length)return out;
    if(left<=60){
      const p=singles.find(t=>[32,40,24,16,8,4,2].includes(left-hit(t).score));
      return [p?hit(p).code:String(Math.min(left-2,20))];
    }
    if(left<=80)return ['20'];
    const safe=g.gate?'T19':'T20';
    const p=[safe,'T20','T19','T18','T17'].find(c=>![169,168,166,165,163,162,159].includes(left-options.find(t=>t.code===c).score));
    return [p||safe];
  }
  function point(code) {
    if(code==='牛眼'||code==='内牛')return {x:0,y:0};
    return options.find(o=>o.code===code);
  }
  // Preview is pure, so pausing in flight cannot reroll a CPU throw.
  function computer(g){
    if(g.phase!=='play'||g.player!==1||g.vs!=='cpu')return null;
    let seed=g.seed;
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return (seed+.5)/4294967296;
    }
    const t=point(plan(g)[0]);
    const sigma=[19,11,6.8][g.level]*(g.gate?(t.double ? .78 : 1.32):1);
    const r=Math.sqrt(-2*Math.log(random()))*sigma,a=random()*2*Math.PI;
    return {x:clamp(t.x+r*Math.sin(a),-235,235),y:clamp(t.y+r*Math.cos(a),-235,235),seed};
  }
  function playCPU(g){
    const p=computer(g);
    if(!p)return false;
    g.seed=p.seed;
    return dart(g,p);
  }
  function stats(data) {
    const result={quick:0,rounds:0,clock:0,runs:0,legs:0,wins:0,cups:0,high:0,out:0,darts:0,bulls:0};
    for(const k in result){
      const n=data?.[k];
      if(Number.isSafeInteger(n)&&n>=0&&n<=({quick:180,high:180,out:170}[k]??1e9))result[k]=n;
    }
    return result;
  }
  // Called once after a committed throw. Only seat one owns local records.
  function record(s,g){
    if(g.player===0){
      s.darts++;
      if(hit(g.shots.at(-1)).n===25)s.bulls++;
      if(g.phase!=='play'&&g.mode!=='clock')s.high=Math.max(s.high,sum(g));
    }
    if(['play','turn'].includes(g.phase))return;
    if(g.mode==='quick'){ s.quick=Math.max(s.quick,sum(g));s.rounds++; }
    else if(g.mode==='clock'){ s.clock=Math.min(s.clock||Infinity,g.throws[0]);s.runs++; }
    else{
      s.legs++;
      if(won(g)){
        s.wins++;
        s.out=Math.max(s.out,g.bestOut);
        if(g.mode==='cup'&&g.phase==='end')s.cups++;
      }
    }
  }
  const int=(n,hi=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=hi;
  const two=(a,f)=>Array.isArray(a)&&a.length===2&&a.every(v=>f(v));
  function restore(raw,mode){
    try {
      if(typeof raw!=='string'||raw.length>4096)return null;
      const g=JSON.parse(raw);
      if(!g||!modes.includes(mode)||g.mode!==mode||
        Object.keys(g).sort().join('|')!==Object.keys(create(mode)).sort().join('|')||
        !['play','turn','route','advance','retry','leg'].includes(g.phase)||
        !int(g.seed,4294967295)||!int(g.level,2)||!int(g.stage,2)||!int(g.player,1)||
        ![301,501].includes(g.points)||!two(g.wins,v=>int(v,2))||
        typeof g.retry!=='boolean'||typeof g.gate!=='boolean'||
        g.vs!==create(mode,g).vs)return null;
      if(mode==='cup'&&g.phase==='route'){
        if(g.wins.some(Boolean))return null;
        const route=create(mode,g);
        route.stage=g.stage;route.retry=g.retry;route.level=g.stage;
        leg(route);route.phase='route';
        return route;
      }
      if(mode!=='cup'&&(g.stage||g.gate||!g.retry)||mode==='cup'&&g.level!==g.stage)return null;
      const base=leg({...g});
      if(g.total!==base.total||!int(g.turn)||!g.turn||!int(g.target,21)||!g.target||
        !two(g.left,v=>int(v,g.total)&&(g.total===0||v!==1))||
        !two(g.open,v=>typeof v==='boolean')||!two(g.throws,int)||!two(g.hits,int)||
        !int(g.start,g.total)||typeof g.wasOpen!=='boolean'||
        g.vs==='solo'&&g.player!==0||!Array.isArray(g.shots)||g.shots.length>3||
        mode==='quick'&&(g.turn!==1||g.throws[0]!==g.shots.length)||
        mode!=='clock'&&g.target!==1||g.total&&(g.start<2||g.left[1-g.player]<2)||
        !g.gate&&(!g.wasOpen||!g.open.every(Boolean)))return null;
      const b=JSON.parse(raw),i=g.player;
      b.left[i]=g.start;b.open[i]=g.wasOpen;
      b.throws[i]-=g.shots.length;b.hits[i]-=g.shots.filter(p=>p.gain).length;
      if(mode==='clock')b.target-=sum(g);
      if(['advance','leg','retry'].includes(g.phase))b.wins[i]--;
      b.bestOut=0;
      if(!two(b.wins,v=>int(v,need(g)-1))||!two(b.throws,int)||b.hits.some((v,j)=>!int(v,b.throws[j]))||
         b.target<1||mode==='clock'&&b.hits[0]!==b.target-1||
         b.vs==='solo'&&b.throws[1]!==0)return null;
      const first=(b.stage+b.wins[0]+b.wins[1])%2;
      for(let j=0;j<(b.vs==='solo'?1:2);j++){
        const rounds=b.turn-1+Number(i!==first&&j===first);
        if(b.throws[j]<rounds||b.throws[j]>3*rounds||
          b.total&&(b.left[j]<2||b.total-b.left[j]>60*b.throws[j]||
          !b.open[j]&&b.left[j]!==b.total))return null;
      }
      begin(b);
      for(const p of g.shots)if(!dart(b,p))return null;
      return JSON.stringify(g)===JSON.stringify(b)?b:null;
    }catch{return null;}
  }
  const api={order,modes,rivals,stops,names,step,clamp,hit,aim,checkout,routes,throwPoint,create,choose,need,won,next,dart,sum,plan,point,computer,playCPU,stats,record,restore};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Darts=Object.freeze(api);
})(globalThis);
