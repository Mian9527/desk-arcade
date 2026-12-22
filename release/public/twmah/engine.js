'use strict';
const TwMah = (() => {
  const rules = {
    south:{name:'南部桌', heaven:24, human:16, loose:false},
    north:{name:'北部桌', heaven:16, human:8, loose:false},
    open:{name:'北部宽平桌', heaven:16, human:8, loose:true}
  };
  const winds='东南西北', names=['你','小满','阿榕','青禾'];
  const range=n=>Array.from({length:n},(_,i)=>i);
  const seats=range(4), kinds=range(34);
  const label=t=>t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)] :
    t<31 ? winds[t-27]+'风' : ['红中','发财','白板',...'春夏秋冬梅兰竹菊'][t-31];
  const count=hand=>{const c=Array(34).fill(0);for(const t of hand)c[t]++;return c};
  const sorted=h=>h.slice().sort((a,b)=>a-b);
  const remove=(h,t)=>{const i=h.indexOf(t);if(i<0)throw Error('缺牌');h.splice(i,1)};
  const seat=(s,i)=>(i-s.dealer+4)%4;
  const left=s=>Math.max(0,s.wall.length-16);
  const tiles=m=>m.k==='chi'?[m.t,m.t+1,m.t+2]:Array(m.k==='pong'?3:4).fill(m.t);
  const fresh=()=>({hand:[],flowers:[],melds:[],river:[],draws:0,passed:[]});

  // Enumerate every use of the pair, then consume the lowest tile first.
  function shapes(hand, first=false){
    const c=count(hand), result=[], sets=[];
    function visit(t,eye){
      while(t<34&&!c[t])t++;
      if(t===34){result.push({eye,sets:sets.slice()});return first}
      const choices=[];
      if(c[t]>=3)choices.push([t,t,t]);
      if(t<27&&t%9<7&&c[t+1]&&c[t+2])choices.push([t,t+1,t+2]);
      for(const group of choices){
        for(const x of group)c[x]--;
        sets.push(group);
        if(visit(t,eye))return true;
        sets.pop();
        for(const x of group)c[x]++;
      }
      return false;
    }
    for(const t of kinds)if(c[t]>=2){
      c[t]-=2;
      if(visit(0,t))break;
      c[t]+=2;
    }
    return result;
  }
  function waits(hand,melds=[]){
    if(hand.length+3*melds.length!==16)return [];
    const own=count(hand.concat(melds.flatMap(tiles)));
    return kinds.filter(t=>own[t]<4&&shapes([...hand,t],true).length);
  }
  function score(p,win,ctx){
    const {self,wind,round,first,last,kong,rob}=ctx, rule=rules[ctx.rule];
    const hand=p.hand.slice();
    if(self)remove(hand,win);
    if(hand.length+3*p.melds.length!==16)return null;
    const listening=waits(hand,p.melds);
    if(!listening.includes(win))return null;
    const all=[...hand,win,...p.melds.flatMap(tiles)];
    const honors=all.some(t=>t>=27), suits=new Set(all.filter(t=>t<27).map(t=>Math.floor(t/9))).size;
    const opened=p.melds.filter(m=>m.k!=='hidden').length;
    let best=null;
    for(const {eye,sets} of shapes([...hand,win])){
      const trip=sets.filter(a=>a[0]===a[1]).map(a=>a[0]);
      const groups=trip.concat(p.melds.filter(m=>m.k!=='chi').map(m=>m.t));
      const dragons=groups.filter(t=>t>=31).length;
      const windsHeld=groups.filter(t=>t>=27&&t<31).length;
      const canUseSequence=sets.some(a=>a[0]!==a[1]&&a.includes(win));
      const exposedWin=!self&&eye!==win&&!canUseSequence&&trip.includes(win);
      const concealed=trip.length+p.melds.filter(m=>m.k==='hidden').length-Number(exposedWin);
      const lines=[];
      function add(name,n){if(n)lines.push([name,n])}
      if(first)add(first==='heaven'?'天胡':self?'地胡':'人胡',first==='heaven'?rule.heaven:self?16:rule.human);
      if(!opened)add(self?'门清自摸':'门清',self?3:1);
      else if(self)add('自摸',1);
      if(opened===5)add(self?'半求人':'全求人',self?1:2);
      else if(listening.length===1)add('独听',1);
      if(last&&!rob)add(self?'海底捞月':'河底捞鱼',1);
      if(kong&&self)add('杠上开花',1);
      if(rob)add('抢杠',1);
      if(!rule.loose)add('正花',p.flowers.filter(t=>(t-34)%4===wind).length);
      if(!groups.length&&!self&&listening.length>1&&(rule.loose||(!honors&&!p.flowers.length)))add('平胡',2);
      if(!suits)add('字一色',16);
      else if(suits===1)add(honors?'混一色':'清一色',honors?4:8);
      if(groups.length===5)add('碰碰胡',4);
      if(concealed>=3)add('三四五'[concealed-3]+'暗刻',[2,5,8][concealed-3]);
      if(dragons===3)add('大三元',8);
      else if(dragons===2&&eye>=31)add('小三元',4);
      else for(const t of groups)if(t>=31)add(label(t),1);
      if(windsHeld===4)add('大四喜',16);
      else if(windsHeld===3&&eye>=27&&eye<31)add('小四喜',8);
      else {
        if(groups.includes(wind+27))add('门风',1);
        if(groups.includes(round+27))add('圈风',1);
      }
      const tai=lines.reduce((a,b)=>a+b[1],0);
      if(!best||tai>best.tai)best={tai,lines,eye,sets};
    }
    return best;
  }
  function pay(dealer,streak,winner,from,tai){
    const delta=[0,0,0,0],bills=[];
    for(const i of seats)if(i!==winner&&(from===winner||from===i)){
      const bonus=(dealer===winner||dealer===i)?1+2*streak:0;
      const total=3+tai+bonus;
      bills.push({i,bonus,total});
      delta[i]-=total;delta[winner]+=total;
    }
    return {delta,bills};
  }
  function finish(s,winner=-1,from=-1,t=null,special=''){
    const self=winner===from, p=s.players[winner], rob=s.phase==='rob';
    let value={tai:0,lines:[],sets:[],eye:null};
    if(special)value={...value,tai:8,lines:[[special,8]]};
    else if(p){
      const first=!s.players.some(q=>q.melds.length)&&
        (winner===s.dealer ? s.discards===0&&self&&'heaven' : p.draws===Number(self)&&'early');
      value=score(p,t,{rule:s.rule,wind:seat(s,winner),round:Math.floor(s.rotation/4),
        first,self,last:!left(s),kong:s.kong,rob});
    }
    const paid=p?pay(s.dealer,s.streak,winner,from,value.tai):{delta:[0,0,0,0],bills:[]};
    const rotate=!!p&&winner!==s.dealer;
    const done=s.limit===1||s.rotation+Number(rotate)>=s.limit;
    s.scores=s.scores.map((a,i)=>a+paid.delta[i]);
    s.result={winner,from,t,special,rotate,done,rob,...value,...paid};
    s.phase='over';s.queue=[];
  }
  function log(s,msg){s.events.unshift(msg);s.events.length=Math.min(6,s.events.length)}
  function flower(s,i,t){
    s.players[i].flowers.push(t);
    log(s,names[i]+' 补花 · '+label(t));
    if(s.players.reduce((n,p)=>n+p.flowers.length,0)===8){
      const w=s.players.findIndex(p=>p.flowers.length>=7);
      if(w>=0){
        const eight=s.players[w].flowers.length===8;
        const from=eight?w:s.players.findIndex((p,j)=>j!==w&&p.flowers.length);
        finish(s,w,from,t,eight?'八仙过海':'七抢一');
      }
    }
  }
  function draw(s,i,kong=false){
    const p=s.players[i];
    s.turn=i;s.kong=kong;s.phase='play';s.block=-1;
    p.draws++;p.passed=[];
    let tail=kong;
    while(left(s)){
      const t=tail?s.wall.pop():s.wall.shift();
      if(t<34){p.hand.push(t);s.drawn=t;return}
      flower(s,i,t);
      if(s.result)return;
      tail=true;
    }
    finish(s);
  }
  function deal(s,rng){
    const d=[...kinds,...kinds,...kinds,...kinds,...range(8).map(i=>34+i)];
    for(let i=d.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [d[i],d[j]]=[d[j],d[i]];
    }
    Object.assign(s,{wall:d,players:seats.map(fresh),turn:s.dealer,phase:'play',discards:0,
      result:null,queue:[],events:[],block:-1,kong:false,last:null,drawn:-1});
    const packets=seats.map(()=>[]);
    for(let n=0;n<4;n++)for(const a of seats)packets[(s.dealer+a)%4].push(...d.splice(0,4));
    packets[s.dealer].push(d.shift());
    for(const a of seats){
      const i=(s.dealer+a)%4,h=s.players[i].hand;
      for(let t of packets[i]){
        while(t>=34){
          flower(s,i,t);
          if(s.result){
            // Complete the initial inventory even on an instant flower win.
            for(const j of seats)s.players[j].hand.push(...packets[j].slice(s.players[j].hand.length+Number(j===i)));
            return s;
          }
          t=d.pop();
        }
        h.push(t);
      }
    }
    s.drawn=s.players[s.dealer].hand.at(-1);
    log(s,names[s.dealer]+' 坐庄 · 开牌');
    return s;
  }
  // Each suit returns the most partial groups for every (melds, pair) choice.
  function start(rule='south',limit=1,rng=Math.random){
    if(!Object.hasOwn(rules,rule)||![1,4,16].includes(limit))throw Error('桌规无效');
    return deal({rule,limit,rotation:0,dealer:0,streak:0,handNo:1,scores:[0,0,0,0]},rng);
  }
  function next(s,rng=Math.random){
    if(!s.result||s.result.done)throw Error('不可续局');
    if(s.result.rotate){s.rotation++;s.dealer=s.rotation%4;s.streak=0}
    else s.streak++;
    s.handNo++;
    return deal(s,rng);
  }
  function responses(s,rob=false){
    const {i:source,t}=s.last;
    const wins=[],calls=[],chis=[];
    for(const distance of [1,2,3]){
      const i=(source+distance)%4,p=s.players[i],c=count(p.hand);
      if(!p.passed.includes(t)&&shapes([...p.hand,t],true).length)wins.push({i,moves:[{k:'win',t}]});
      if(rob||!left(s))continue;
      const options=[];
      if(c[t]>=3)options.push({k:'kong',t});
      if(c[t]>=2&&p.hand.some(x=>x!==t))options.push({k:'pong',t});
      if(distance===1&&t<27){
        for(let a=t-2;a<=t;a++){
          if(a<0||a%9>6||Math.floor(a/9)!==Math.floor(t/9))continue;
          const m={k:'chi',t:a},rest=p.hand.slice();
          const need=tiles(m).filter(x=>x!==t);
          if(!need.every(x=>c[x]))continue;
          for(const x of need)remove(rest,x);
          if(rest.some(x=>x!==t))options.push(m);
        }
      }
      if(options.length)(c[t]>=2?calls:chis).push({i,moves:options});
    }
    s.queue=[...wins,...calls,...chis];
    s.phase=rob?'rob':'claim';
    advance(s);
  }
  function advance(s){
    if(s.queue.length){s.turn=s.queue[0].i;return}
    const {i,t}=s.last;
    if(s.phase==='rob'){
      const p=s.players[i];
      remove(p.hand,t);p.melds.find(m=>m.k==='pong'&&m.t===t).k='add';
      draw(s,i,true);
    }else draw(s,(i+1)%4);
  }
  function legal(s){
    if(s.result)return [];
    if(s.phase!=='play')return [...s.queue[0].moves,{k:'pass'}];
    const p=s.players[s.turn],c=count(p.hand),a=[];
    if(s.drawn>=0){
      if(shapes(p.hand,true).length)a.push({k:'win',t:s.drawn});
      if(left(s)){
        for(const t of kinds)if(c[t]===4)a.push({k:'hidden',t});
        for(const m of p.melds)if(m.k==='pong'&&c[m.t])a.push({k:'add',t:m.t});
      }
    }
    for(const t of kinds)if(c[t]&&t!==s.block)a.push({k:'drop',t});
    return a;
  }
  function act(s,choice){
    const m=legal(s).find(x=>x.k===choice.k&&x.t===choice.t);
    if(!m)throw Error('当前不可这样操作');
    const {k,t}=m,i=s.turn,p=s.players[i];
    if(k==='win')finish(s,i,s.phase==='play'?i:s.last.i,t);
    else if(k==='pass'){
      if(s.queue.shift().moves[0].k==='win')p.passed.push(s.last.t);
      advance(s);
    }else if(k==='drop'){
      remove(p.hand,t);p.river.push(t);p.lastOut=[t];s.discards++;s.last={i,t};
      log(s,names[i]+' 打出 '+label(t));responses(s);
    }else if(k==='add'){
      s.last={i,t};log(s,names[i]+' 加杠 '+label(t));responses(s,true);
    }else{
      const need=tiles(m);
      if(k!=='hidden'){
        const claimed=s.players[s.last.i].river.pop();
        remove(need,claimed);
        s.block=claimed;
      }
      for(const x of need)remove(p.hand,x);
      p.melds.push(m);s.queue=[];s.phase='play';s.drawn=-1;s.kong=false;
      log(s,names[i]+(k==='hidden'?' 暗杠':k==='kong'?' 明杠 '+label(t):k==='pong'?' 碰 '+label(t):' 吃 '+label(s.last.t)));
      if(k==='hidden'||k==='kong')draw(s,i,true);
    }
    return s;
  }
  const cache=new Map();
  function suitPlans(c){
    const key=c.join('');
    if(cache.has(key))return cache.get(key);
    const first=c.findIndex(n=>n);
    if(first<0)return [[0,0,0]];
    const out=new Map(),i=first;
    function use(ids,m=0,e=0,b=0){
      for(const x of ids)c[x]--;
      for(const [full,eye,part] of suitPlans(c)){
        if(eye+e>1)continue;
        const k=(full+m)*2+eye+e;
        if(!out.has(k)||out.get(k)[2]<part+b)out.set(k,[full+m,eye+e,part+b]);
      }
      for(const x of ids)c[x]++;
    }
    use([i]);
    if(c[i]>=2){use([i,i],0,1);use([i,i],0,0,1)}
    if(c[i]>=3)use([i,i,i],1);
    if(c.length===9){
      if(c[i+1])use([i,i+1],0,0,1);
      if(c[i+2])use([i,i+2],0,0,1);
      if(c[i+1]&&c[i+2])use([i,i+1,i+2],1);
    }
    if(cache.size>30000)cache.clear();
    const answer=[...out.values()];
    cache.set(key,answer);
    return answer;
  }
  function distance(hand,open){
    const c=count(hand),groups=[0,9,18,27].map(i=>suitPlans(c.slice(i,i+9)));
    let best=10;
    function combine(j,m,e,b){
      if(j===4){best=Math.min(best,10-m*2-e-Math.min(5-m,b));return}
      for(const [full,eye,part] of groups[j])if(eye+e<=1)combine(j+1,m+full,e+eye,b+part);
    }
    combine(0,open,0,0);
    return best;
  }
  // The adviser never receives the wall, opponents' hands or hidden kong faces.
  function view(s,i){
    const p=s.players[i],exposed=s.players.flatMap((q,j)=>[
      ...q.river,...q.melds.filter(m=>j===i||m.k!=='hidden').flatMap(tiles)]);
    return {hand:p.hand.slice(),melds:p.melds.map(m=>({...m})),known:count([...exposed,...p.hand]),
      wind:seat(s,i),round:Math.floor(s.rotation/4),remaining:left(s),
      last:s.last?.t,threats:s.players.filter((q,j)=>i!==j&&q.melds.length>=3).map(q=>q.river.slice())};
  }
  function rankDrops(v,moves){
    const c=count(v.hand);
    return moves.filter(a=>a.k==='drop').map(move=>{
      const t=move.t,rest=v.hand.slice();remove(rest,t);
      const away=distance(rest,v.melds.length);
      let keep=(c[t]-1)*7+(4-v.known[t])*.8;
      if(t<27){
        for(const d of [-2,-1,1,2])if(Math.floor((t+d)/9)===Math.floor(t/9))
          keep+=Math.min(2,c[t+d])*(Math.abs(d)===1?3:1.4);
        keep+=4-Math.abs(t%9-4);
      }else if(t>=31||t===27+v.wind||t===27+v.round)keep+=2.5;
      if(v.remaining<25)for(const river of v.threats)if(river.includes(t))keep-=6;
      const live=away===0?waits(rest,v.melds).reduce((n,x)=>n+4-v.known[x],0):0;
      return {move,away,cost:away*500+keep-live*50};
    }).sort((a,b)=>a.cost-b.cost);
  }
  function advise(v,moves){
    const win=moves.find(a=>a.k==='win');
    if(win)return win;
    const base=distance(v.hand,v.melds.length);
    const drops=rankDrops(v,moves);
    let best=drops[0]?.move||moves.find(a=>a.k==='pass'),value=drops[0]?.away??base;
    for(const m of moves){
      if(m.k==='pass'||m.k==='drop')continue;
      const hand=v.hand.slice(),need=tiles(m);
      const call=['pong','chi','kong'].includes(m.k);
      if(call)remove(need,v.last);
      if(m.k==='add')need.length=1;
      for(const t of need)remove(hand,t);
      const melds=m.k==='add'?v.melds:[...v.melds,m];
      const kong=need.length!==2;
      const after=kong?distance(hand,melds.length):
        rankDrops({...v,hand,melds},[...new Set(hand)].filter(t=>t!==v.last).map(t=>({k:'drop',t})))[0]?.away;
      const premium=m.k==='pong'&&(m.t>=31||m.t===27+v.wind||m.t===27+v.round);
      const cost=after-(kong?.18:premium?.1:0);
      if(cost<value){value=cost;best=m}
    }
    return best;
  }
  function auto(s){return advise(view(s,s.turn),legal(s))}

  function checksum(str){
    let sum=0;
    for(let i=0;i<str.length;i++)sum=(Math.imul(sum,31)+str.charCodeAt(i))>>>0;
    return sum;
  }
  function encode(s){
    const body=JSON.stringify(s);
    return JSON.stringify([1,checksum(body),body]);
  }
  function decode(raw){
    try{
      const [v,id,body]=JSON.parse(raw);
      if(v!==1||body.length>60000||checksum(body)!==id)return null;
      const s=JSON.parse(body);
      if(!Object.hasOwn(rules,s.rule)||![1,4,16].includes(s.limit)||!seats.includes(s.turn)||
        !Number.isInteger(s.rotation)||s.rotation<0||s.rotation>=s.limit||s.dealer!==s.rotation%4||
        !['play','claim','rob','over'].includes(s.phase)||!!s.result!==(s.phase==='over')||
        s.scores.length!==4||!s.scores.every(Number.isSafeInteger)||s.scores.reduce((a,b)=>a+b)!==0||
        s.players.length!==4||!Array.isArray(s.events)||!Array.isArray(s.queue))return null;
      if(!Number.isSafeInteger(s.handNo)||s.handNo<1||!Number.isSafeInteger(s.streak)||s.streak<0||
        !s.events.every(x=>typeof x==='string')||!Array.isArray(s.wall)||s.wall.length<16||
        s.last!==null&&(!seats.includes(s.last.i)||!kinds.includes(s.last.t)))return null;
      if((s.phase==='claim'||s.phase==='rob')&&(!s.last||s.queue[0]?.i!==s.turn||
        s.queue.some(q=>!seats.includes(q.i)||!Array.isArray(q.moves)||!q.moves.length||
          q.moves.some(m=>!['win','chi','pong','kong'].includes(m.k)||!kinds.includes(m.t)))))return null;
      if(s.result){
        const r=s.result;
        if(![-1,...seats].includes(r.winner)||![-1,...seats].includes(r.from)||
          !Array.isArray(r.sets)||!r.sets.every(a=>Array.isArray(a)&&a.every(t=>kinds.includes(t)))||
          !Array.isArray(r.lines)||!r.lines.every(a=>Array.isArray(a)&&typeof a[0]==='string'&&Number.isInteger(a[1]))||
          !Array.isArray(r.bills)||!r.bills.every(b=>seats.includes(b.i)&&Number.isInteger(b.bonus)&&Number.isInteger(b.total))||
          !Array.isArray(r.delta)||r.delta.length!==4||!r.delta.every(Number.isSafeInteger)||
          !Number.isSafeInteger(r.tai)||!['','八仙过海','七抢一'].includes(r.special))return null;
      }
      const inventory=s.wall.slice();
      for(const [i,p] of s.players.entries()){
        if(!p.melds.every(m=>['chi','pong','kong','add','hidden'].includes(m.k)&&kinds.includes(m.t))||
          !p.river.every(t=>kinds.includes(t)))return null;
        if(!p.hand.every(t=>kinds.includes(t))||!p.flowers.every(t=>t>=34&&t<=41)||!Array.isArray(p.passed))return null;
        if(!s.result&&p.hand.length+3*p.melds.length!==16+Number(
          s.phase==='play'?s.turn===i:s.phase==='rob'&&s.last.i===i))return null;
        inventory.push(...p.hand,...p.flowers,...p.river,...p.melds.flatMap(tiles));
      }
      if(inventory.length!==144||sorted(inventory).some((t,i)=>t!==(i<136?Math.floor(i/4):i-102)))return null;
      if(!s.result&&!legal(s).length)return null;
      return s;
    }catch{return null}
  }
  return {rules,winds,names,label,seat,left,tiles,sorted,shapes,waits,score,pay,start,next,
    legal,act,view,advise,auto,distance,encode,decode};
})();
if(typeof module!=='undefined')module.exports=TwMah;
