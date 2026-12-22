'use strict';
const Guima = (() => {
  const seats = [0,1,2,3], types = Array.from({length:27}, (_,i)=>i);
  const names = ['你','阿岚','小禾','石桥'];
  const labels = {peng:'碰',kong:'点豆',dark:'闷豆',add:'转弯豆',hu:'胡牌',pass:'过',d:'打',ready:'报听'};
  const tile = t => '一二三四五六七八九'[t%9] + '条筒万'[suit(t)];
  const suit = t => Math.floor(t/9);
  const successor = t => t%9===8 ? t-8 : t+1;
  const count = hand => {
    const c = Array(27).fill(0);
    for(const t of hand) c[t]++;
    return c;
  };
  function remove(hand,t,n=1){
    while(n--){
      const i=hand.lastIndexOf(t);
      if(i<0) throw Error('没有这张牌');
      hand.splice(i,1);
    }
    return hand;
  }
  const totalTiles = p => p.hand.concat(p.sets.flatMap(m=>Array(m.k==='peng'?3:4).fill(m.t)));
  const bean = p => p.sets.some(m=>m.k!=='peng');
  const chicken = (r,t) => t===0 || (r.black && t===16);
  const rules = (zy=false) => ({zy,permit:!zy,black:zy,wide:false});
  function runs(c,i=0){
    while(i<27 && !c[i]) i++;
    if(i===27) return true;
    if(c[i]>=3){
      c[i]-=3;
      const ok=runs(c,i);
      c[i]+=3;
      if(ok) return true;
    }
    if(i%9>6 || !c[i+1] || !c[i+2]) return false;
    c[i]--;c[i+1]--;c[i+2]--;
    const ok=runs(c,i);
    c[i]++;c[i+1]++;c[i+2]++;
    return ok;
  }
  function shape(hand,sets,r){
    if(hand.length!==14-sets.length*3) return null;
    const suits=new Set([...hand,...sets.map(m=>m.t)].map(suit));
    if(r.zy && suits.size===3) return null;
    const pure=suits.size===1, c=count(hand);
    const seven=!sets.length && c.every(n=>!(n%2));
    if(seven){
      if(c.includes(4)) return pure?['清龙七对',20]:['龙七对',10];
      if(!r.zy && pure) return ['清七对',17];
      return pure?['清一色',10]:['七对',r.zy?5:7];
    }
    for(let i=0;i<27;i++){
      if(c[i]<2) continue;
      c[i]-=2;
      if(c.every(n=>n%3===0)) return pure?['清大对',r.zy?10:15]:['大对子',5];
      c[i]+=2;
    }
    for(let i=0;i<27;i++) if(c[i]>=2){
      c[i]-=2;
      if(runs(c)) return pure?['清一色',10]:['平胡',r.zy?3:1];
      c[i]+=2;
    }
    return null;
  }
  function waits(p,r){
    const c=count(totalTiles(p)), out=[];
    for(const t of types) if(c[t]<4){
      const a=shape([...p.hand,t],p.sets,r);
      if(a) out.push({t,name:a[0],points:a[1]});
    }
    if(r.zy && r.wide){
      const wide=out.length===3 && suit(out[0].t)===suit(out[2].t)
        && out[1].t-out[0].t===3 && out[2].t-out[1].t===3;
      for(const a of out) if(a.name==='平胡'){
        if(out.length===1) Object.assign(a,{name:'边卡吊',points:4});
        if(wide) Object.assign(a,{name:'大宽张',points:5});
      }
    }
    return out;
  }
  function win(s,i,offer=null){
    const p=s.players[i], r=s.r;
    if(offer && p.lock) return null;
    const from=offer?.from, t=offer?offer.t:s.draw;
    if(t==null) return null;
    const hand=offer?[...p.hand,t]:p.hand;
    const a=shape(hand,p.sets,r);
    if(!a) return null;
    let [name,points]=a;
    if(r.zy && r.wide && name==='平胡'){
      const w=waits({...p,hand:remove(hand.slice(),t)},r).find(x=>x.t===t);
      name=w.name;points=w.points;
    }
    const rob=offer?.rob, hot=offer?.hot, kill=offer && s.players[from].ready;
    const first=r.zy && !s.players.some(x=>x.sets.length) && !p.turns;
    const earth=first && offer && s.discards===1;
    if(offer && r.permit && !rob && !hot && !kill && !earth && !p.ready && !bean(p) && points<5) return null;
    if(p.ready){name+='·报听';points=Math.max(points,10)}
    if(kill){name+='·杀报';points=Math.max(points,10)}
    if(earth || (first && !offer)){
      name+=i===s.dealer?'·天胡':'·地胡';points=Math.max(points,10);
    }
    const how=rob?'抢杠':hot?'杠后炮':offer?'接炮':s.extra?'杠开':'自摸';
    if(rob) points=(points+1)*3;
    else if(hot) points+=2;
    else if(!offer) points=s.extra && r.zy?Math.max(10,points):points+1+Number(s.extra);
    return {i,t,from:from??null,name,points,how,burn:!!(hot||rob)};
  }
  function shuffle(random=Math.random){
    const deck=Array.from({length:108},(_,i)=>i%27);
    for(let i=107;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function start(r=rules(),limit=1,deck=shuffle(),history=[]){
    const dealer=history.at(-1)?.next??0;
    const wall=deck.slice();
    const players=seats.map(()=>({hand:wall.splice(0,13),sets:[],river:[],ready:false,turns:0,lock:false}));
    const s={r:{...r},limit,deck,history,dealer,wall,players,discards:0,first:{},result:null,
      actions:[],log:[],queue:[],offer:null};
    draw(s,dealer,false);
    return s;
  }
  const turn = s => s.queue[0]?.i??s.actor;
  function draw(s,i,extra){
    if(!s.wall.length) return settle(s,null);
    s.actor=i;s.extra=extra;
    s.draw=extra?s.wall.pop():s.wall.shift();
    const p=s.players[i];
    p.hand.push(s.draw);p.lock=false;
  }
  function maySet(p,r,t){
    return !p.ready && (!r.zy || new Set([...p.sets.map(m=>m.t),t].map(suit)).size<3);
  }
  function legal(s){
    if(s.result) return [];
    if(s.queue.length) return [...s.queue[0].moves,'pass'];
    const i=s.actor, p=s.players[i], c=count(p.hand), a=[];
    if(win(s,i)) a.push('hu');
    if(p.ready) return [...a,'d:'+s.draw];
    for(const t of types) if(c[t]){
      a.push('d:'+t);
      if(s.wall.length && s.draw!==null && maySet(p,s.r,t)){
        if(c[t]===4) a.push('dark:'+t);
        if(p.sets.some(m=>m.t===t && m.k==='peng')) a.push('add:'+t);
      }
      if(!p.turns && !s.players.some(x=>x.sets.length) &&
         waits({...p,hand:remove(p.hand.slice(),t)},s.r).length) a.push('ready:'+t);
    }
    return a;
  }
  // Resolve wins clockwise before allowing any meld. A pass on a win locks
  // other discards until the passing seat actually draws again.
  function offerTile(s,t,rob){
    const from=s.actor, offer=s.offer={from,t,rob,hot:!rob && s.extra};
    const melds=[];
    for(let n=1;n<=3;n++){
      const i=(from+n)%4,p=s.players[i];
      if(win(s,i,offer)) s.queue.push({i,moves:['hu']});
      if(rob || !s.wall.length || !maySet(p,s.r,t)) continue;
      const num=count(p.hand)[t];
      if(num>=2) melds.push({i,moves:num===3?['kong','peng']:['peng']});
    }
    s.queue.push(...melds);
    advance(s);
  }
  function advance(s){
    if(s.queue.length) return;
    const {from,t,rob}=s.offer;
    s.offer=null;
    if(rob){
      const p=s.players[from];
      remove(p.hand,t);
      p.sets.find(m=>m.t===t).k='add';
      s.log.push(names[from]+' 转弯豆 '+tile(t));
      draw(s,from,true);
    }else draw(s,(from+1)%4,false);
  }
  function play(s,move){
    if(!legal(s).includes(move)) throw Error('当前不能这样出牌');
    const i=turn(s), p=s.players[i], o=s.offer;
    s.actions.push(move);
    if(move==='pass'){
      if(s.queue.shift().moves.includes('hu')) p.lock=true;
      advance(s);
    }else if(move==='hu'){
      const w=win(s,i,o);
      if(o){
        const other=s.players[o.from];
        if(o.rob) remove(other.hand,o.t);
        else other.river.pop();
        p.hand.push(o.t);
        if(s.first[o.t]?.at===s.discards && !o.rob) s.first[o.t].taken=true;
      }
      s.offer=null;s.queue=[];
      settle(s,w);
    }else if(o){
      const {from,t}=o;
      s.players[from].river.pop();
      remove(p.hand,t,move==='kong'?3:2);
      p.sets.push({t,k:move,from});
      if(s.first[t]?.at===s.discards) s.first[t].to=i;
      s.log.push(names[i]+' '+labels[move]+' '+tile(t));
      s.queue=[];s.offer=null;s.actor=i;s.draw=null;s.extra=false;
      if(move==='kong') draw(s,i,true);
    }else{
      const [k,n]=move.split(':'),t=Number(n);
      if(k==='dark'){
        remove(p.hand,t,4);p.sets.push({k,t,from:i});
        s.log.push(names[i]+' 闷豆');
        draw(s,i,true);
      }else if(k==='add'){
        offerTile(s,t,true);
      }else{
        remove(p.hand,t);p.river.push(t);p.lastOut=[t];p.turns++;s.discards++;
        if(k==='ready') p.ready=true;
        const rush=chicken(s.r,t) && !s.first[t];
        if(rush) s.first[t]={from:i,at:s.discards};
        s.log.push(names[i]+(k==='ready'?' 报听 ':' 打 ')+tile(t)+(rush?' · 冲锋':''));
        offerTile(s,t,false);
      }
    }
    return s;
  }
  function settle(s,w){
    const {players,r}=s, delta=[0,0,0,0], rows=[];
    const listen=players.map((p,i)=>i===w?.i?[]:waits(p,r));
    const live=listen.map((a,i)=>!!a.length || i===w?.i);
    function pay(to,label,n,source=null){
      const from=source===null?seats.filter(i=>i!==to):[source];
      for(const f of from){delta[f]-=n;delta[to]+=n}
      rows.push({from,to,label,n});
    }
    let next=w?.i??s.dealer;
    if(!w){
      const dry=seats.filter(i=>!live[i]);
      for(const i of seats) if(live[i]){
        const best=listen[i].reduce((a,b)=>a.points>=b.points?a:b);
        for(const j of dry) pay(i,'查叫·'+best.name,Math.max(players[i].ready?10:0,best.points),j);
      }
      if(dry.length===1) next=dry[0];
      else if(dry.length<4 && !live[next]) while(!live[next]) next=(next+1)%4;
    }else{
      if(w.from===null){
        for(const i of seats) if(i!==w.i){
          const kill=players[i].ready;
          pay(w.i,w.how+'·'+w.name+(kill?'·杀报':''),kill?Math.max(10,w.points):w.points,i);
        }
      }else pay(w.i,w.how+'·'+w.name,w.points,w.from);
    }
    const flip=w && !w.burn && s.wall.length?s.wall[0]:null;
    const bird=flip===null?null:successor(flip);
    if(w && !w.burn){
      for(const i of seats){
        const p=players[i], c=count([...totalTiles(p),...p.river]);
        if(live[i]) for(const m of p.sets) if(m.k!=='peng'){
          const n=r.zy?3:{dark:2,kong:1,add:3}[m.k];
          pay(i,labels[m.k]+'·'+tile(m.t),n,m.k==='kong'?m.from:null);
        }
        for(const t of new Set([0,r.black?16:null,bird])){
          if(t===null || !c[t]) continue;
          const first=s.first[t], gold=chicken(r,t) && bird===t;
          const rush=first?.from===i && first.to==null && !first.taken;
          const base=t===0?(gold?(r.zy?3:2):1):t===16 && r.black?(gold?4:2):1;
          const bonus=t===0?(gold?4:2):(gold?5:3);
          const title=(gold?'金鸡':t===0?'幺鸡':t===16 && r.black?'乌骨鸡':'翻鸡')+'·'+tile(t);
          if(rush){
            if(live[i]) pay(i,'冲锋'+title,bonus);
            else for(const j of seats) if(live[j]) pay(j,'未听赔冲·'+tile(t),bonus,i);
          }
          if(!live[i]) continue;
          const num=c[t]-Number(rush);
          if(num) pay(i,title+' ×'+num,num*base);
          if(first?.to===i) pay(i,'责任鸡·'+tile(t),1,first.from);
        }
      }
    }
    s.result={w,delta,rows,flip,bird,next,live,listen};
  }
  function totals(s){
    return seats.map(i=>s.history.reduce((n,a)=>n+a.delta[i],s.result?.delta[i]??0));
  }
  function nextRound(s,deck=shuffle()){
    if(!s.result || s.history.length+1>=s.limit) throw Error('没有下一局');
    const {delta,next,w}=s.result;
    return start(s.r,s.limit,deck,[...s.history,{delta,next,winner:w?.i??-1}]);
  }

  // Only pass visible information to the strategist, including its own legal moves.
  function view(s,i=turn(s)){
    const p=s.players[i], known=totalTiles(p);
    for(const q of s.players){
      known.push(...q.river);
      if(q!==p) for(const m of q.sets) if(m.k!=='dark')
        known.push(...Array(m.k==='peng'?3:4).fill(m.t));
    }
    if(s.offer?.rob) known.push(s.offer.t);
    return {r:{...s.r},hand:p.hand.slice(),sets:p.sets.map(m=>({...m})),known:count(known),
      exposed:s.players.filter(q=>q!==p && (q.ready || q.sets.length>=3)).map(q=>q.river.slice()),
      claim:s.offer?.t,remaining:s.wall.length,moves:i===turn(s)?legal(s):[]};
  }
  // All useful decompositions of one suit into complete groups, partial
  // groups and a reserved pair. Pack as decimal digits for a bounded cache.
  const cache=new Map();
  function parts(c){
    const key=c.join('');
    if(cache.has(key)) return cache.get(key);
    const i=c.findIndex(n=>n>0);
    if(i<0) return [0];
    const out=new Set();
    function use(indices,score){
      for(const j of indices) c[j]--;
      for(const v of parts(c)){
        if(score===1 && v%10) continue;
        if(score===10 && Math.floor(v/10)%10>=4) continue;
        out.add(v+score);
      }
      for(const j of indices) c[j]++;
    }
    use([i],0);
    if(c[i]>=3) use([i,i,i],100);
    if(c[i]>=2){use([i,i],1);use([i,i],10)}
    if(c[i+1]) use([i,i+1],10);
    if(c[i+2]) use([i,i+2],10);
    if(c[i+1] && c[i+2]) use([i,i+1,i+2],100);
    const best=[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1];
    for(const n of out){
      const index=Math.floor(n/100)*2+n%10;
      best[index]=Math.max(n,best[index]);
    }
    const answer=best.filter(n=>n>=0);
    if(cache.size>16000) cache.clear();
    cache.set(key,answer);
    return answer;
  }
  function distance(hand,sets,r){
    const c=count(hand), groups=[0,1,2].map(i=>c.slice(i*9,i*9+9));
    const options=groups.map(parts);
    let best=9;
    for(const drop of r.zy?[0,1,2]:[-1]){
      if(sets.some(m=>suit(m.t)===drop)) continue;
      if(!sets.length) best=Math.min(best,6-c.reduce((n,v,i)=>n+(suit(i)===drop?0:Math.floor(v/2)),0));
      const [a,b,d]=options.map((v,j)=>j===drop?[0]:v);
      for(const x of a) for(const y of b) for(const z of d){
        const q=x+y+z, pair=q%10;
        if(pair>1) continue;
        const m=sets.length+Math.floor(q/100);
        best=Math.min(best,8-2*m-Math.min(4-m,Math.floor(q/10)%10)-pair);
      }
    }
    return best;
  }
  function rank(v,t){
    const hand=remove(v.hand.slice(),t), c=count(hand);
    const d=distance(hand,v.sets,v.r);
    let score=-d*100;
    if(d===0){
      for(const a of waits({hand,sets:v.sets},v.r)){
        const ron=!v.r.permit || a.points>=5 || bean(v);
        score+=Math.max(0,4-v.known[a.t])*(ron?6:4)+a.points/2;
      }
    }
    for(const j of types) if(c[j]){
      if(c[j]>=2) score+=1.2;
      if(j%9<8 && c[j+1]) score+=1.8;
      if(j%9<7 && c[j+2]) score+=0.9;
    }
    if(chicken(v.r,t)) score+=d<=1?1:-1;
    score+=v.known[t]*.25+Math.abs(4-t%9)*.15;
    for(const river of v.exposed) if(river.includes(t)) score+=v.remaining<22?5:2;
    return score;
  }
  function advise(v){
    const a=v.moves;
    if(a.includes('hu')) return 'hu';
    const ready=a.filter(m=>m.startsWith('ready:'));
    if(ready.length) return ready.sort((x,y)=>rank(v,+y.slice(6))-rank(v,+x.slice(6)))[0];
    const d=distance(v.hand,v.sets,v.r);
    for(const m of a){
      const [k,n]=m.split(':');
      if(k==='add' || k==='dark'){
        const hand=remove(v.hand.slice(),+n,k==='dark'?4:1);
        const sets=k==='dark'?[...v.sets,{t:+n,k}]:v.sets;
        if(distance(hand,sets,v.r)<=Math.max(0,d)) return m;
      }
    }
    if(a.includes('pass')){
      const t=v.claim;
      for(const k of ['kong','peng']) if(a.includes(k)){
        const hand=remove(v.hand.slice(),t,k==='kong'?3:2);
        const after=distance(hand,[...v.sets,{t,k}],v.r);
        if(after<d || (after===d && (k==='kong' || (chicken(v.r,t) && d>0)))) return k;
      }
      return 'pass';
    }
    let choice, best=-Infinity;
    for(const m of a) if(m.startsWith('d:')){
      const score=rank(v,+m.slice(2));
      if(score>best){best=score;choice=m}
    }
    return choice;
  }
  // Rebuild each live state from a verified deck and legal actions only.
  function save(s){
    const {r,limit,deck,history,actions}=s;
    return JSON.stringify({version:1,r,limit,deck,history,actions});
  }
  function restore(raw){
    try{
      if(typeof raw!=='string' || raw.length>10000) return null;
      const {version,r,limit,deck,history,actions}=JSON.parse(raw);
      if(version!==1 || ![1,8].includes(limit) || Object.keys(r).length!==4 ||
         !Object.keys(rules()).every(k=>typeof r[k]==='boolean') ||
         !Array.isArray(deck) || deck.length!==108 || !deck.every(t=>types.includes(t)) ||
         count(deck).some(n=>n!==4) || !Array.isArray(history) || history.length>=limit ||
         !Array.isArray(actions) || actions.length>400) return null;
      for(const h of history) if(!seats.includes(h.next) || ![-1,...seats].includes(h.winner) ||
        !Array.isArray(h.delta) || h.delta.length!==4 ||
        !h.delta.every(n=>Number.isInteger(n) && Math.abs(n)<2000) ||
        h.delta.reduce((a,b)=>a+b)!==0) return null;
      const s=start(r,limit,deck,history);
      for(const m of actions) play(s,m);
      return s;
    }catch{return null}
  }
  return {seats,names,labels,tile,suit,successor,totalTiles,bean,chicken,rules,shape,waits,win,shuffle,
    start,turn,legal,play,totals,nextRound,view,distance,advise,save,restore};
})();
if(typeof module!=='undefined') module.exports=Guima;
