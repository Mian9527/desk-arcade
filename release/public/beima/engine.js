'use strict';
const Beima = (() => {
  const tables = [
    { name:'素牌推倒胡', tag:'入门', info:'不翻混，四组一对即可胡。吃碰后能接炮，点炮者付双份，另两家各付一份。', wild:false },
    { name:'混儿推倒胡', tag:'百搭', info:'翻混儿，加七对、素胡等牌型。开门仍可接炮，点炮者包三家。', wild:true, pack:true },
    { name:'捉五魁 · 吃碰提', tag:'进阶', info:'翻混儿，单听五万可捉魁。开门或持三混只能自摸。点炮者付双份，另两家各付一份。荒庄上楼。', wild:true, strict:true }
  ];
  const ids = Array.from({length:34},(_,i)=>i);
  const name = t => t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)] : '东南西北中发白'[t-27];
  const wildOf = t => [8,17,26,30,33].includes(t) ? t-(t<27?8:t===30?3:2) : t+1;
  const count = (h,t)=>h.filter(x=>x===t).length;
  const counts = h => {const c=ids.map(()=>0); for(const t of h)c[t]++; return c};
  const sorted = (h,w)=>h.slice().sort((a,b)=>(a===w?-1:a)-(b===w?-1:b));
  const seq = x => [x,x+1,x+2];
  function without(h,tiles) {
    const copy=h.slice();
    for(const t of tiles) {
      const i=copy.indexOf(t);
      if(i<0) return null;
      copy.splice(i,1);
    }
    return copy;
  }
  // Use the lowest remaining natural tile. A wildcard may precede it in a run.
  function groups(c,j,pair,setsOnly=false) {
    const x=c.findIndex(n=>n>0);
    if(x<0)return !pair || j>=2;
    function take(a,nextPair) {
      let missing=0;
      for(const t of a)if(--c[t]<0)missing++;
      const ok=missing<=j && groups(c,j-missing,nextPair,setsOnly);
      for(const t of a)c[t]++;
      return ok;
    }
    if(pair && take([x,x],false))return true;
    if(take([x,x,x],pair))return true;
    if(!setsOnly && x<27)for(let i=x;i>=x-2 && i>=x-x%9;i--)
      if(i%9<=6 && take(seq(i),pair))return true;
    return false;
  }
  function shape(h,m,w) {
    if(h.length!==14-m*3)return null;
    const c=counts(h), j=c[w]||0;
    if(j)c[w]=0;
    const seven=w>=0 && !m && c.reduce((n,a)=>n+a%2,0)<=j;
    if(!seven && !groups(c,j,true))return null;
    return {seven,c,j};
  }
  function waits(h,m,w) {
    const own=h.concat(m.flatMap(a=>a.tiles));
    return ids.filter(t=>count(own,t)<4 && ((t===w && count(h,w)===3)||shape([...h,t],m.length,w)));
  }
  function catchesFive(h,m,w,last,seven) {
    if(last!==4 || w===4)return false;
    const rest=without(h,[4]);
    if(waits(rest,m,w).some(t=>t!==4 && t!==w))return false;
    if(seven && rest.includes(4))return true;
    const tail=without(rest,[3,5]);
    return !!tail && !!shape(tail,m.length+1,w);
  }
  const closed = melds=>melds.every(a=>a.type==='暗杠');
  function award(v,self) {
    const {hand, melds:m, wild:w, mode, pending, drawn, kong}=v;
    const last=self?drawn:pending.tile;
    const h=self?hand:[...hand,last];
    const table=tables[mode];
    if(self && last===null)return null;
    if(!self && table.strict && (!closed(m)||count(h,w)>=3))return null;
    if(self && w>=0 && count(h,w)===4)return [['四混齐',20]];
    const f=shape(h,m.length,w);
    if(!f)return null;
    const b=[];
    if(table.wild) {
      if(!f.j)b.push(['素胡',2]);
      if(f.seven) {
        const n=count(f.c,4);
        b.push([['七对','豪华七对','双豪华七对','三豪华七对'][n],2**(n+1)]);
      } else {
        if(closed(m))b.push(['门清',2]);
        if(m.every(a=>a.type!=='吃') && groups(f.c,f.j,true,true))b.push(['大对胡',2]);
      }
      const suits=new Set([...h,...m.flatMap(a=>a.tiles)].filter(x=>x!==w).map(x=>Math.floor(x/9)));
      if(suits.size===1 && !suits.has(3))b.push(['清一色',4]);
      if(table.strict && catchesFive(h,m,w,last,f.seven))b.push(['捉五魁',2]);
    }
    if(self)b.push(['自摸',2]);
    if(self && kong)b.push(['杠上花',2]);
    if(!self && pending.rob)b.push(['抢补杠',2]);
    return b;
  }
  function score(v,self) {
    const bonus=award(v,self);
    if(!bonus)return null;
    const winner=v.seat, from=self?null:v.pending.from;
    if(v.up)bonus.push(['上楼',2]);
    const base=bonus.reduce((a,b)=>a*b[1],1);
    const extra=v.melds.reduce((n,a)=>n+(a.type==='暗杠'?2:a.tiles.length===4?1:0),0);
    const pack=!self && tables[v.mode].pack;
    const parts=[0,1,2,3].map(i=>i===winner?0:(base+extra)*
      (winner===v.dealer||i===v.dealer?2:1)*(!pack && from===i?2:1));
    const sum=parts.reduce((n,x)=>n+x,0);
    const delta=parts.map((x,i)=>i===winner?sum:pack?(i===from?-sum:0):-x);
    return {winner,from,bonus,base,extra,parts,delta,pack,tile:self?v.drawn:v.pending.tile};
  }
  function random(seed) {
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  }
  function deal(s) {
    const deck=ids.flatMap(i=>[i,i,i,i]), rng=random(s.seed+Math.imul(s.round,2654435761));
    for(let i=135;i>0;i--){
      const k=Math.floor(rng()*(i+1));
      [deck[i],deck[k]]=[deck[k],deck[i]];
    }
    s.players=[0,1,2,3].map(()=>({hand:deck.splice(0,13),melds:[],river:[]}));
    s.wall=deck;
    s.reserve=deck.splice(0,14);
    s.turn=s.dealer;
    s.players[s.turn].hand.push(s.drawn=deck.shift());
    s.indicator=tables[s.mode].wild?deck.shift():-1;
    s.wild=s.indicator<0?-1:wildOf(s.indicator);
    s.phase='play';s.pending=null;s.kong=false;s.result=null;
    s.event={seat:s.turn,text:'坐庄'};
    return s;
  }
  function start(mode=0,total=1,seed=Math.floor(Math.random()*4294967296)) {
    if(!tables[mode]||!Number.isInteger(mode)||![1,8].includes(total)||seed!==(seed>>>0))throw Error('开局参数无效');
    return deal({mode,total,seed,round:1,dealer:0,up:false,scores:[0,0,0,0],history:[],log:[]});
  }
  // Only these public fields and the seat's own hand reach the policy.
  function view(s,seat) {
    const {mode,dealer,up,wild,indicator,phase,turn,kong,pending}=s;
    const players=s.players.map((p,i)=>({
      river:p.river.slice(),lastOut:p.lastOut,length:p.hand.length,
      melds:p.melds.map(a=>({type:a.type,tiles:a.type==='暗杠' && i!==seat?[]:a.tiles.slice()}))
    }));
    return {mode,dealer,up,wild,indicator,phase,turn,kong,pending:pending && {...pending},players,
      seat,hand:s.players[seat].hand.slice(),melds:players[seat].melds,drawn:seat===turn?s.drawn:null,
      left:s.wall.length,reserve:s.reserve.length};
  }
  function needed(a,t) {
    return a==='p'?[t,t]:a==='g'?[t,t,t]:without(seq(+a.slice(1)),[t]);
  }
  function options(v) {
    const {seat,turn,phase,hand:h,wild:w,pending:q,drawn}=v;
    const out=[];
    if(phase==='play' && turn===seat) {
      if(award(v,true))out.push('w');
      if(count(h,w)===4)return out;
      for(const t of new Set(sorted(h,w)))if(t!==w) {
        out.push('d'+t);
        if(drawn!==null && v.reserve) {
          if(count(h,t)===4)out.push('k'+t);
          if(v.melds.some(a=>a.type==='碰' && a.tiles[0]===t))out.push('u'+t);
        }
      }
    } else if(phase==='claim' && turn!==seat) {
      if(award(v,false))out.push('w');
      if(!q.rob && v.left) {
        const t=q.tile;
        if(count(h,t)>=3 && v.reserve)out.push('g');
        if(count(h,t)>=2 && h.some(x=>x!==w && (x!==t||count(h,t)>2)))out.push('p');
        if(seat===(turn+1)%4 && t<27)for(let x=t-2;x<=t;x++) {
          if(x<0 || x%9>6 || !seq(x).includes(t) || seq(x).includes(w))continue;
          const rest=without(h,needed('c'+x,t));
          if(rest?.some(y=>y!==w))out.push('c'+x);
        }
      }
      out.push('-');
    }
    return out;
  }
  function finish(s,winner=null) {
    const r=winner===null?{winner:null,delta:[0,0,0,0]}:score(view(s,winner),s.phase==='play');
    s.result=r;
    s.phase='end';
    s.scores=s.scores.map((x,i)=>x+r.delta[i]);
    s.history.push({dealer:s.dealer,winner,delta:r.delta});
    return s;
  }
  function draw(s,i,kong=false) {
    if(!kong && !s.wall.length)return finish(s);
    s.turn=i;s.kong=kong;s.pending=null;s.phase='play';
    s.drawn=kong?s.reserve.pop():s.wall.shift();
    s.players[i].hand.push(s.drawn);
    return s;
  }
  const order = a=>a==='w'?3:a==='g'||a==='p'?2:a.startsWith('c')?1:0;
  function priority(turn,moves) {
    let best=null;
    for(let d=1;d<=3;d++) {
      const i=(turn+d)%4;
      if(order(moves[i])>(best===null?0:order(moves[best])))best=i;
    }
    return best;
  }
  function step(s,input) {
    const i=s.turn,p=s.players[i];
    if(s.phase==='end') {
      if(input!=='next'||s.round>=s.total)throw Error('本桌已结束');
      if(s.result.winner!==null && s.result.winner!==s.dealer)s.dealer=(s.dealer+1)%4;
      s.up=!!tables[s.mode].strict && s.result.winner===null;
      s.round++;s.log.push(input);return deal(s);
    }
    if(s.phase==='play') {
      if(!options(view(s,i)).includes(input))throw Error('出牌不合法');
      s.log.push(input);
      if(input==='w')return finish(s,i);
      const t=+input.slice(1);
      if(input[0]==='k') {
        p.hand=without(p.hand,[t,t,t,t]);
        p.melds.push({type:'暗杠',tiles:[t,t,t,t]});
        s.event={seat:i,text:'暗杠'};return draw(s,i,true);
      }
      const rob=input[0]==='u';
      p.hand=without(p.hand,[t]);
      if(!rob){p.river.push(t);p.lastOut=[t];}
      s.event={seat:i,text:rob?'补杠':'出牌',tile:t};
      s.phase='claim';s.pending={from:i,tile:t,rob};s.drawn=null;
      return s;
    }
    if(!Array.isArray(input)||input.length!==4)throw Error('应牌人数不符');
    for(let j=0;j<4;j++)if(j===i?input[j]!=='-':!options(view(s,j)).includes(input[j]))throw Error('应牌不合法');
    s.log.push(input.slice());
    const who=priority(i,input),t=s.pending.tile;
    if(who!==null && input[who]==='w')return finish(s,who);
    if(s.pending.rob) {
      const m=p.melds.find(a=>a.type==='碰' && a.tiles[0]===t);
      m.type='补杠';m.tiles.push(t);
      return draw(s,i,true);
    }
    if(who===null)return draw(s,(i+1)%4);
    const a=input[who],take=needed(a,t),q=s.players[who];
    p.river.pop();q.hand=without(q.hand,take);
    const type=a==='g'?'明杠':a==='p'?'碰':'吃';
    q.melds.push({type,tiles:sorted([...take,t],-1)});
    s.event={seat:who,text:type,tile:t};
    if(a==='g')return draw(s,who,true);
    s.pending=null;s.kong=false;s.turn=who;s.phase='play';
    return s;
  }

  // Score each suit separately. Memoizing suit fragments keeps discard hints cheap.
  const cache=new Map();
  function value(c) {
    const i=c.findIndex(n=>n>0);
    if(i<0)return 0;
    const key=c.join('');
    if(cache.has(key))return cache.get(key);
    c[i]--;
    let best=value(c);
    function tryGroup(tiles,points) {
      let valid=true;
      for(const x of tiles)if(--c[x]<0)valid=false;
      if(valid)best=Math.max(best,value(c)+points);
      for(const x of tiles)c[x]++;
    }
    if(c[i])tryGroup([i],16);
    if(c[i]>=2)tryGroup([i,i],33);
    if(c.length===9) {
      if(c[i+1])tryGroup([i+1],i===0||i===7?12:15);
      if(c[i+2])tryGroup([i+2],12);
      if(c[i+1]&&c[i+2])tryGroup([i+1,i+2],33);
    }
    c[i]++;
    if(cache.size>30000)cache.clear();
    cache.set(key,best);
    return best;
  }
  function strength(h,m,w) {
    const c=counts(h),j=c[w]||0;
    if(j)c[w]=0;
    let n=m*33;
    for(let i=0;i<34;i+=9)n+=value(c.slice(i,i+9));
    if(!m && w>=0)n=Math.max(n,c.reduce((a,b)=>a+Math.floor(b/2),0)*21);
    return n+j*12;
  }
  function advise(v) {
    const allowed=options(v),{hand:h,melds:m,wild:w}=v;
    if(!allowed.length)return null;
    if(allowed.includes('w'))return 'w';
    const seen=counts([...h,...v.players.flatMap(p=>[...p.river,...p.melds.flatMap(a=>a.tiles)]),
      ...(v.indicator>=0?[v.indicator]:[])]);
    if(v.phase==='claim') {
      if(allowed.length===1)return '-';
      let top=strength(h,m.length,w)+(tables[v.mode].strict && closed(m)?8:2);
      let best='-';
      for(const a of allowed)if(a!=='-') {
        const rem=without(h,needed(a,v.pending.tile));
        const score=a==='g'?strength(rem,m.length+1,w)+10:
          Math.max(...rem.filter(t=>t!==w).map(t=>strength(without(rem,[t]),m.length+1,w)));
        if(score>top){top=score;best=a}
      }
      return best;
    }
    let best=null,top=-Infinity;
    for(const a of allowed) {
      const t=+a.slice(1);
      if(a[0]!=='d') {
        const n=a[0]==='k'?4:1;
        const score=strength(without(h,Array(n).fill(t)),m.length+(n===4?1:0),w)+6;
        if(score>top){best=a;top=score}
        continue;
      }
      const rem=without(h,[t]);
      let score=strength(rem,m.length,w);
      if(score>=107 || m.length>=3 || h.includes(w)) {
        const live=waits(rem,m,w).reduce((n,x)=>n+4-seen[x],0);
        if(live>0)score=190+live;
      }
      // Early on keep connected ranks. Late, prefer discarding visibly exhausted tiles.
      score+=seen[t]*(v.left<20?1.25:.38)+(t>=27?1:Math.abs(4-t%9)*.16);
      if(score>top){best=a;top=score}
    }
    return best;
  }
  function respond(s,move) {
    return [0,1,2,3].map(i=>s.turn===i?'-':i===0 && move?move:advise(view(s,i)));
  }
  function save(s) {
    return JSON.stringify([1,s.mode,s.total,s.seed,s.log]);
  }
  function restore(raw) {
    try {
      if(typeof raw!=='string'||raw.length>60000)return null;
      const a=JSON.parse(raw);
      if(!Array.isArray(a)||a.length!==5||a[0]!==1||!Array.isArray(a[4])||a[4].length>2400)return null;
      const s=start(a[1],a[2],a[3]);
      for(const x of a[4])step(s,x);
      return s;
    }catch{return null}
  }
  return {tables,name,seq,wildOf,shape,waits,award,score,sorted,without,start,step,view,options,
    priority,advise,respond,save,restore};
})();
if(typeof module!=='undefined')module.exports=Beima;
