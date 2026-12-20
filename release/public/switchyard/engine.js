'use strict';
(function (root) {
  const travel=typeof module==='object'&&module.exports?require('./travel.js'):root.RailTravel;
  const stops = [
    { name:'枫林', color:'#e74739', dark:'#ac302a', light:'#ff9570' },
    { name:'海湾', color:'#217bdb', dark:'#1751a1', light:'#75cfff' },
    { name:'蜜田', color:'#f8ac1c', dark:'#a65b0a', light:'#ffe770' },
    { name:'紫藤', color:'#9755d4', dark:'#6e399f', light:'#d6a0ff' }
  ];
  const levels = [
    ['初上岗','先看车顶的字母。扳动 1 号岔，再用 2 或 3 号岔选站。', '0A 5B 10D 15C',108,23],
    ['双线晨班','两座车库轮流发车。道岔在车头经过时生效。', '0B 3c 6A 9b 12D 15a 18C',118,20],
    ['窄桥相逢','两车同时到桥头会急刹。先发一列，或亮红灯让车。', '0A 0c 6D 6b 12B 12c 18D 18a',122,19],
    ['山间快线','4 号岔上行直达 A，5 号岔下行直达 D，不经过窄桥。', '0A 0d 4C 4b 9A 9c 13B 13d 17D 17a',133,18],
    ['落日专列','带闪电的是特快，限时更短。提前发车能留出余量。', '0B! 0d 4A 4c! 8D 8b 12A! 12d! 16C 16a 20B 20c!',141,17],
    ['星光末班','连续调度十四列车。用外线分流，守住最后一班。', '0C 0a! 3.5A 3.5d 7B! 7b 10.5C 10.5d! 14A 14c 17.5D 17.5a! 21A! 21d!',150,16],
    ['长途值班','每段结束选择下一条线路，完成任务集章。', '',117,20],
    ['今日班表','同一天的三段铁路，挑战自己的最佳成绩。', '',117,20]
  ];
  const ENDLESS=6, DAILY=7;
  const nodes = {
    N:[32,205], S:[32,515], 4:[180,205], 5:[180,515],
    Q:[345,205], W:[345,515], M:[511,360], 1:[655,360],
    2:[870,205], 3:[870,515], U:[1030,96], V:[1030,624],
    A:[1140,96], B:[1140,287], C:[1140,433], D:[1140,624]
  };
  // Sample by distance so curves and straight track run at the same speed.
  const edges = {};
  function track(a,b,bend=.5) {
    const [x,y]=nodes[a], [X,Y]=nodes[b], dx=(X-x)*bend;
    let length=0, prev, points=[];
    for(let i=0;i<=100;i++){
      const t=i/100,k=1-t;
      const p={x:x*k*k*k+3*(x+dx)*k*k*t+3*(X-dx)*k*t*t+X*t*t*t,
        y:y*k*k*(1+2*t)+Y*t*t*(1+2*k)};
      if(prev) length+=Math.hypot(p.x-prev.x,p.y-prev.y);
      points.push({...p,d:length});
      prev=p;
    }
    edges[a+b]={a,b,length,points};
  }
  for(const pair of ['N4','S5','4Q','5W','QM','WM','M1','12','13','2U','2B','3C','3V','UA','VD']) track(...pair);
  track('4','U',.21);
  track('5','V',.21);
  // Outer loops rise early, leaving space for the signal and its platform.
  for(const [key,sign] of [['4U',-1],['5V',1]]){
    const edge=edges[key];
    let length=0,prev;
    for(const p of edge.points){
      const t=Math.min(1,(p.x-180)/250);
      p.y=nodes[edge.a][1]+sign*109*t*t*(3-2*t);
      if(prev) length+=Math.hypot(p.x-prev.x,p.y-prev.y);
      p.d=length;
      prev=p;
    }
    edge.length=length;
  }
  function locate(edge,d){
    const pts=edges[edge].points;
    let l=0,h=100;
    while(h-l>1){
      const m=(l+h)>>1;
      if(pts[m].d<d) l=m;
      else h=m;
    }
    const a=pts[l],b=pts[h],f=(d-a.d)/(b.d-a.d);
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,angle:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  // Distances along the outer tracks where their centre lines cross the river.
  const spans={'4U':539,'5V':503};
  function position(t,behind=0){
    let d=t.d-behind, i=t.path.length-1;
    while(d<0 && i>0) d+=edges[t.path[--i]].length;
    return locate(t.path[i],d);
  }
  const choices={'1':'23','2':'UB','3':'CV','4':'UQ','5':'WV'};
  const fixed={N:'4',S:'5',Q:'M',W:'M',M:'1',U:'A',V:'D'};
  function outlet(s,node){
    return fixed[node] || choices[node]?.[s.switches[node]];
  }
  function route(s,start){
    const path=[];
    let b;
    while((b=outlet(s,start))){
      path.push(start+b);
      start=b;
    }
    return path;
  }
  const letter=i=>'ABCD'[i];
  const destination=(s,slot)=>s.tour?.order[slot]??slot;
  const platform=(s,dest)=>letter(s.tour?s.tour.order.indexOf(dest):dest);
  const lengths=new Map();
  function shortest(node,slot,outer){
    if(node===slot)return 0;
    const key=node+slot+Number(outer);
    if(lengths.has(key))return lengths.get(key);
    let length=Infinity;
    for(const next of fixed[node]||choices[node]||''){
      if(!outer&&['4U','5V'].includes(node+next))continue;
      length=Math.min(length,edges[node+next].length+shortest(next,slot,outer));
    }
    lengths.set(key,length);
    return length;
  }
  function slack(s,t){
    const edge=edges[t.path?.at(-1)??(t.lane?'S5':'N4')];
    const outer=s.level>=3&&travel.blocked(s.tour)!==(t.lane?'5':'4');
    // Optimistic waiting budget. A switch behind the head can no longer
    // shorten the route; future waits and other trains are not predicted.
    const remaining=edge.length-(t.d||0)+shortest(edge.b,platform(s,t.dest),outer);
    if(!Number.isFinite(remaining))return null;
    return t.due-s.time-Math.ceil(remaining/s.speed/DT)*DT;
  }
  const reachable={2:'AB',3:'CD',U:'A',V:'D',A:'A',B:'B',C:'C',D:'D'};
  function wrongWay(s,t,next){
    return !!reachable[next]&&!reachable[next].includes(platform(s,t.dest));
  }
  // Look only as far as each train's next decision. A second train may need
  // a different setting, so its alert must not pre-empt the first train.
  function alerts(s){
    const nearest={},result={};
    for(const t of s.trains){
      const e=edges[t.path.at(-1)],k=e.b,seconds=(e.length-t.d)/s.speed;
      if(!choices[k]||seconds>1.65||(nearest[k]??Infinity)<=seconds)continue;
      nearest[k]=seconds;
      const next=outlet(s,k);
      result[k]=wrongWay(s,t,next)?'turn':t.mail&&'UV'.includes(next)?'mail':'';
    }
    return result;
  }
  function enqueue(s,lane,ready,dest,fast){
    const limit=levels[s.level][4];
    s.queues[lane].push({id:++s.serial, lane,ready,dest,fast,
      due:ready+(fast ? 12 : limit)});
  }
  function create(level=0,seed=1,origin='mill'){
    const s={level,seed,rng:seed,time:0,serial:0,queues:[[],[]],trains:[],
      switches:{1:0,2:0,3:0,4:1,5:0},red:[false,false],lives:3,score:0,combo:0,
      best:0,delivered:0,missed:0,status:'running',events:[],speed:levels[level][3]};
    if(level>=ENDLESS) travel.begin(s,level===DAILY,origin);
    else for(const token of levels[level][2].split(' ')){
      const [,at,name,fast]=token.match(/^([\d.]+)([a-dA-D])(!?)$/);
      enqueue(s,Number(name===name.toLowerCase()),+at,'ABCD'.indexOf(name.toUpperCase()),!!fast);
    }
    return s;
  }
  function toggle(s,key){
    if(s.status!=='running'||String(key)===travel.blocked(s.tour)) return false;
    if(key==='Q'||key==='W'){
      const i=key==='Q'?0:1;
      s.red[i]=!s.red[i];
    }else if(Object.hasOwn(choices,key) && (+key<4 || s.level>=3)) s.switches[key]^=1;
    else return false;
    return true;
  }
  const clearance=t=>t.freight?166:110;
  function ready(s,lane){
    const job=s.queues[lane][0];
    return !!job && job.ready<=s.time && !s.trains.some(t=>t.lane===lane && t.total<clearance(t));
  }
  function emit(s,type,t,x,y,msg){
    s.events.push({type,id:t.id,x,y,msg,time:s.time});
  }
  function send(s,lane){
    if(s.status!=='running'||!ready(s,lane)) return false;
    const t=s.queues[lane].shift();
    s.trains.push({...t,path:[lane?'S5':'N4'],d:0,total:0});
    emit(s,'start',t,88,lane?515:205,'');
    return true;
  }
  function fail(s,t,reason,x,y){
    s.lives--;
    s.combo=0;
    if(s.tour){s.tour.faults++;s.tour.chain=0}
    emit(s,'fault',t,x,y,reason+'  −♥');
    if(t.wrongAt!=null)s.events.at(-1).undoAt=t.wrongAt-1.35;
    else if(reason.includes('超时'))s.events.at(-1).undoAt=t.ready;
    if(!s.lives) s.status='lost';
  }
  function arrive(s,t,node){
    const [x,y]=nodes[node];
    if(platform(s,t.dest)!==node){
      s.missed++;
      fail(s,t,'误入 '+letter(destination(s,'ABCD'.indexOf(node))),x-50,y);
    }else{
      s.delivered++;
      s.combo++;
      s.best=Math.max(s.best,s.combo);
      const prior=s.tour?.done;
      const bonus=100+Math.min(10,s.combo-1)*10+Math.ceil((t.due-s.time)*4)+(t.fast?80:0)+travel.award(s,t);
      s.score+=bonus;
      const heal=s.tour && !(s.combo%8) && s.lives<3;
      if(heal) s.lives++;
      const earned=s.tour&&prior<s.tour.done;
      emit(s,'arrive',t,x-62,y,(earned?'★ ':'')+'+'+bonus+(heal?'  +♥':''));
      if(earned&&s.tour.done===s.tour.target)emit(s,'stamp',t,590,136,'任务达成');
    }
  }
  // Distance since the head passed a node, including a change of track.
  function past(t,node){
    let d=t.d;
    for(let i=t.path.length-1;i>=0;i--){
      if(t.path[i][0]===node) return d;
      if(i) d+=edges[t.path[i-1]].length;
    }
    return Infinity;
  }
  function approach(s,t){
    const edge=t.path.at(-1),left=edges[edge].length-t.d;
    if(edge==='QM'||edge==='WM') return left;
    if(edge==='4Q'||edge==='5W') return left+edges[edge[1]+'M'].length;
    if(edge==='N4'&&s.switches[4]) return left+edges['4Q'].length+edges.QM.length;
    if(edge==='S5'&&!s.switches[5]) return left+edges['5W'].length+edges.WM.length;
    return Infinity;
  }
  const RELAY=88;
  // A little less than one carriage pair of spare track. Leave a four-unit
  // margin on the cue to accommodate a simulation tick at either edge.
  function opportunity(s,lane,signal=false){
    if(!s.tour||s.status!=='running'||travel.lock(s)?.closed)return false;
    let distance;
    if(signal){
      if(!s.red[lane])return false;
      const held=s.trains.find(t=>t.lane===lane&&t.wait==='red');
      if(!held)return false;
      distance=approach(s,held);
    }else{
      if(!ready(s,lane)||s.red[lane])return false;
      distance=approach(s,{path:[lane?'S5':'N4'],d:0});
      if(!Number.isFinite(distance))return false;
    }
    return s.trains.some(u=>{
      if(u.lane===lane||u.wait)return false;
      if(s.red[u.lane]&&!['QM','WM'].includes(u.path.at(-1)))return false;
      const extra=distance-approach(s,u)-clearance(u);
      return extra>=4&&extra<RELAY-4;
    });
  }
  function traffic(s){
    const dist=[Infinity,Infinity],gap=[0,0],front=[null,null];
    for(const t of s.trains){
      const d=approach(s,t);
      if(d<dist[t.lane]){dist[t.lane]=d;gap[t.lane]=clearance(t);front[t.lane]=t}
    }
    // Signal advice is based on the two approaching heads, not on the lamp
    // alone. A red lamp cannot catch a train already beyond the signal.
    const caution=Math.abs(dist[0]-dist[1])<gap[Number(dist[1]<dist[0])]+4;
    const before=front.map(t=>!!t&&!['QM','WM'].includes(t.path.at(-1)));
    const protectedBy=before.map((b,i)=>b&&s.red[i]);
    let lane=protectedBy.indexOf(true);
    if(travel.lock(s)?.closed)return {state:'gate',caution,lane};
    if(caution){
      if(protectedBy.every(Boolean))return {state:'both',caution,lane};
      if(lane>=0)return {state:'hold',caution,lane};
      if(!before.some(Boolean))return {state:'late',caution,lane};
      return {state:'risk',caution,lane:before.every(Boolean)?-1:before.indexOf(true)};
    }
    lane=front.findIndex((t,i)=>t?.wait==='red'&&s.red[i]);
    if(lane>=0)return {state:'clear',caution,lane};
    return {state:'open',caution,lane:-1};
  }
  const warning=s=>traffic(s).caution;
  function move(s,t,delta){
    const key=t.path.at(-1),e=edges[key], left=e.length-t.d;
    let step=delta,relay=false;
    t.wait='';
    const closed=travel.lock(s)?.closed;
    if((e.b==='Q'||e.b==='W')&&(s.red[t.lane]||closed)){
      step=Math.min(step,Math.max(0,left-25));
      if(step<1e-6){step=0;t.wait=closed?'gate':'red'}
    }
    for(const u of s.trains){
      if(t===u||u.done) continue;
      // Keep followers behind the last car, even across a switch.
      const ahead=past(u,e.a);
      if(ahead>t.d && u.path.includes(key)) step=Math.min(step,Math.max(0,ahead-t.d-clearance(u)));
      if(e.b==='M'||e.b==='U'||e.b==='V'){
        const gap=past(u,e.b);
        if(e.b==='M'&&s.tour&&u.lane!==t.lane&&!u.braked&&!t.braked&&
          gap>=clearance(u)&&gap<clearance(u)+RELAY)relay=true;
        if(gap<clearance(u) && left<=step){
          if(e.b==='M'&&!t.braked){
            t.braked=true;
            u.hit=true;
            fail(s,t,'抢桥急刹',511,360);
          }
          step=0;
        }
      }
    }
    if(!step&&!t.wait) t.wait='queue';
    t.d+=step;
    t.total+=step;
    if(closed&&spans[key]&&t.d-step<spans[key]&&t.d>=spans[key]&&!wrongWay(s,t,e.b)){
      t.ferry=true;
      const p=locate(key,spans[key]);
      emit(s,'bypass',t,p.x,p.y,'外线过河');
    }
    if(t.d<e.length) return;
    const next=outlet(s,e.b);
    if(!next){
      t.done=true;
      arrive(s,t,e.b);
    }else{
      t.path.push(e.b+next);
      t.d-=e.length;
      if(relay&&!t.braked){
        t.relay=true;
        emit(s,'relay',t,566,407,'接力过桥');
      }
      if(wrongWay(s,t,next))t.wrongAt??=s.time;
      if(e.b==='1'&&travel.clockwork(s.tour)){
        s.switches[1]^=1;
        emit(s,'spring',t,655,199,'自动换向');
      }
    }
  }
  const DT=1/60;
  function tick(s){
    if(s.status!=='running') return;
    s.time+=DT;
    s.events=s.events.filter(e=>s.time-e.time<2);
    const gate=s.tour?.lock;
    if(gate&&(s.time-DT<gate.from&&s.time>=gate.from||s.time-DT<gate.to&&s.time>=gate.to)){
      emit(s,'ferry',{id:0},0,0,'');
    }
    for(let i=0;i<2;i++){
      const q=s.queues[i],job=q[0];
      if(!job) continue;
      if(s.time>=job.due){
        s.missed++;
        q.shift();
        fail(s,job,'积压超时',126,i?515:205);
        if(s.status==='lost') return;
      }else if(s.time>=job.ready+4) send(s,i);
    }
    for(const t of s.trains){
      if(s.time>=t.due){
        t.done=true;
        s.missed++;
        const p=position(t);
        fail(s,t,'超时',p.x,p.y);
      }else move(s,t,s.speed*DT);
      if(s.status==='lost') break;
    }
    s.trains=s.trains.filter(t=>!t.done);
    if(s.status==='running' && s.delivered+s.missed===s.serial){
      if(s.tour)travel.finish(s);
      else s.status='won';
    }
  }
  function stars(s){
    return s.status==='won'&&!s.tour ? s.lives : 0;
  }
  function remember(frames,s){
    if(s.status!=='running')return;
    if(frames.at(-1)?.time===s.time)frames.pop();
    frames.push({time:s.time,data:JSON.stringify(s)});
    while(frames.length>1&&frames[1].time<s.time-25)frames.shift();
  }
  function canRewind(frames,s){
    return (s.status==='running'||s.status==='lost')&&frames[0]?.time<s.time&&(!s.tour||s.tour.passes>0);
  }
  function rewind(frames,s){
    if(!canRewind(frames,s))return null;
    const fault=s.events.findLast(e=>e.type==='fault');
    const wrong=s.trains.find(t=>t.wrongAt!=null);
    const late=s.trains.find(t=>t.wrongAt==null&&slack(s,t)<=0);
    const target=Math.min(s.time-5,fault?.undoAt??Infinity,wrong?wrong.wrongAt-1.35:Infinity,late?.ready??Infinity);
    while(frames.length>1&&frames.at(-1).time>target+1e-6)frames.pop();
    const previous=JSON.parse(frames.at(-1).data);
    // Ticket use belongs to the journey, not to the moment being restored.
    if(s.tour){
      previous.tour.passes=s.tour.passes-1;
      previous.tour.used=s.tour.used+1;
    }
    remember(frames,previous);
    return previous;
  }
  const api={levels,ENDLESS,DAILY,travel,stops,nodes,edges,spans,choices,letter,platform,destination,
    create,toggle,ready,send,route,position,locate,tick,warning,traffic,opportunity,slack,stars,alerts,remember,canRewind,rewind,DT};
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.Switchyard=api;
})(globalThis);
