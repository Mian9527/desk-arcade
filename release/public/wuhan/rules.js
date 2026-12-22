'use strict';
// 0..26 万筒条，27..33 东南西北中发白。第一个座位是本地玩家。
const Wuhan = (() => {
  const types = Array.from({length:34}, (_,i)=>i);
  const tables = [
    {name:'开口番', min:4, special:'红中', repeat:false, note:'只计第一口，留赖补缺或杠出加番。'},
    {name:'七皮四赖', min:5, special:'红中、翻牌', repeat:false, note:'只计第一口，翻牌同面也要先杠走。'},
    {name:'口口番', min:6, special:'红中、翻牌及前一张', repeat:true, note:'每口都翻倍，多开口也会增加失分。'},
    {name:'红中发财杠', min:4, special:'红中、发财', repeat:false, note:'只计第一口，发财也能单张补牌。'}
  ];
  const names=['你','阿芦','江叔','小棠'];
  const suit=t=>Math.floor(t/9);
  const eye=t=>t<27 && t%3===1;
  const face=t=>t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[suit(t)] : ['东风','南风','西风','北风','红中','发财','白板'][t-27];
  const count=(a,t)=>a.filter(x=>x===t).length;
  function without(a,tiles) {
    const b=a.slice();
    for(const t of tiles) {
      const i=b.lastIndexOf(t);
      if(i<0) throw Error('缺牌');
      b.splice(i,1);
    }
    return b;
  }
  function marks(key,flip) {
    const ring=types.filter(t=>suit(t)===suit(flip));
    const step=n=>ring[(ring.indexOf(flip)+n+ring.length)%ring.length];
    const fixed=key===3?[31,32]:[31];
    // 翻中时沿字牌圈向前补足皮子种类。
    for(let i=0;fixed.length<=[0,1,2,0][key];i++) {
      if(!fixed.includes(step(-i))) fixed.push(step(-i));
    }
    let n=1;
    while(fixed.includes(step(n))) n++;
    return {fixed,wild:step(n)};
  }
  const mouths=p=>p.sets.filter(m=>m.kind!=='暗杠').length;
  function fan(p,key) {
    const open=mouths(p);
    const factors={口:tables[key].repeat?open:Math.min(1,open)};
    for(const m of [...p.sets,...p.bonus]) {
      if(m.kind.endsWith('杠')) factors[m.kind]=(factors[m.kind]||0)+(['赖子杠','暗杠'].includes(m.kind)?2:1);
    }
    return {factors,n:Object.values(factors).reduce((a,b)=>a+b,0)};
  }

  // Try every position of the first natural tile. A joker may deliberately
  // replace an available neighbour if that neighbour is needed elsewhere.
  function packs(c,w,triples) {
    const t=c.findIndex(n=>n>0);
    if(t<0) return w%3===0;
    for(let n=Math.min(3,c[t]);n>=1 && n+w>=3;n--) {
      c[t]-=n;
      const ok=packs(c,w+n-3,triples);
      c[t]+=n;
      if(ok) return true;
    }
    if(triples || t>=27) return false;
    for(let a=Math.max(t-2,9*suit(t));a<=Math.min(t,9*suit(t)+6);a++) {
      const [b,d]=[a,a+1,a+2].filter(x=>x!==t);
      for(let i=Math.min(1,c[b]);i>=0;i--) for(let j=Math.min(1,c[d]);j>=0;j--) {
        if(w+i+j<2) continue;
        c[t]--; c[b]-=i; c[d]-=j;
        const ok=packs(c,w+i+j-2,false);
        c[t]++; c[b]+=i; c[d]+=j;
        if(ok) return true;
      }
    }
    return false;
  }
  function shape(tiles,w,triples,needEye) {
    const c=Array(34).fill(0);
    for(const t of tiles) c[t]++;
    for(const t of types) {
      if(t===31 || (needEye&&!eye(t))) continue;
      for(let i=Math.min(c[t],2);i>=0 && w+i>=2;i--) {
        c[t]-=i;
        const ok=packs(c,w+i-2,triples);
        c[t]+=i;
        if(ok) return true;
      }
    }
    return false;
  }
  function pattern(p,hand,wild,soft,context) {
    const tiles=soft?hand.filter(t=>t!==wild):hand;
    const w=hand.length-tiles.length;
    const all=tiles.concat(p.sets.flatMap(m=>m.tiles));
    const big=[];
    if(all.every(eye)) big.push('将一色');
    if(all.every(t=>t>=27)) big.push('风一色');
    const trip=p.sets.every(m=>m.kind!=='吃')&&shape(tiles,w,true,false);
    if(trip) big.push('碰碰胡');
    if(all[0]<27 && all.every(t=>suit(t)===suit(all[0])) && (trip||shape(tiles,w,false,false))) big.push('清一色');
    if(!big.length&&!shape(tiles,w,false,true)) return null;
    if(context.rob) big.push('抢杠');
    if(context.after) big.push('杠上花');
    if(context.last) big.push('海底捞');
    if(!context.self && mouths(p)===4 && eye(context.tile) && shape(tiles,w,false,true)) big.push('全求人');
    if(!big.length && count(hand,wild)>1) return null;
    return {big,soft};
  }
  function settle(s,id,from,pat) {
    const self=from===id, big=pat.big.length;
    const base=big?10*big:1;
    const common=fan(s.players[id],s.key).n+(pat.soft?0:1);
    const delta=[0,0,0,0],lines=[];
    for(let i=0;i<4;i++) if(i!==id) {
      const other=fan(s.players[i],s.key).n;
      const dealer=!big&&(id===s.dealer||i===s.dealer)?1:0;
      const extra=self||from===i?(big?1.5:2):1;
      const raw=base*2**(common+other+dealer)*extra;
      const paid=Math.min(400,raw);
      delta[i]=-paid;
      delta[id]+=paid;
      lines.push({i,other,dealer,extra,raw,paid});
    }
    const low=Math.min(...lines.map(l=>l.raw));
    return {...pat,id,from,base,common,lines,delta,low,legal:low>=2**s.min};
  }
  function inspect(s,id,ctx) {
    const p=s.players[id];
    if(!mouths(p)) return {reason:'先吃、碰或明杠开口'};
    const hand=ctx.self?p.hand:[...p.hand,ctx.tile];
    if(hand.length+3*p.sets.length!==14) return {reason:'牌数不足'};
    if(hand.some(t=>s.fixed.includes(t))) return {reason:'先把固定杠牌杠出'};
    if(!ctx.self && ctx.tile===s.wild) return {reason:'赖子不能接胡'};
    let best;
    for(const soft of hand.includes(s.wild)?[false,true]:[false]) {
      const pat=pattern(p,hand,s.wild,soft,ctx);
      if(!pat) continue;
      const bill=settle(s,id,ctx.self?id:ctx.from,pat);
      if(!best||bill.delta[id]>best.delta[id]||(!best.legal&&bill.legal)) best=bill;
    }
    if(!best) return {reason:count(hand,s.wild)>1?'双赖限大胡，或牌型未成':'尚未成牌'};
    if(!best.legal) best.reason='最低 '+best.low+' 分，需每家达 '+2**s.min+' 分';
    return best;
  }

  function shuffle(seed) {
    const a=Array.from({length:136},(_,i)=>i%34);
    for(let i=a.length-1;i;i--) {
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const j=Math.floor((seed/4294967296)*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const random=()=>Math.floor(Math.random()*4294967296);
  function deal(s,seed) {
    const wall=shuffle(seed);
    const players=names.map(()=>({hand:wall.splice(0,13),sets:[],bonus:[],river:[]}));
    const flip=wall.pop();
    s.records.push({seed,moves:[]});
    Object.assign(s,{players,wall,flip,...marks(s.key,flip),result:null,last:null,log:[],round:s.records.length});
    draw(s,s.dealer,false);
    return s;
  }
  function start(key=0,rounds=1,min=tables[key].min,seed=random()) {
    if(!Number.isInteger(key)||!tables[key]||![1,8].includes(rounds)||![0,4,5,6].includes(min)) throw Error('桌规无效');
    return deal({key,min,rounds,records:[],scores:[0,0,0,0],dealer:0,history:[]},seed);
  }
  function next(s,seed=random()) {
    if(!s.result||s.round>=s.rounds) throw Error('不能续局');
    if(s.result.id>=0&&s.result.id!==s.dealer) s.dealer=(s.dealer+1)%4;
    return deal(s,seed);
  }
  function finish(s,result={id:-1,delta:[0,0,0,0]}) {
    s.phase='end';
    s.result=result;
    s.scores=s.scores.map((v,i)=>v+result.delta[i]);
    s.history.push({id:result.id,delta:result.delta});
  }
  function draw(s,id,after) {
    if(!s.wall.length) return finish(s);
    const tile=after?s.wall.pop():s.wall.shift();
    s.players[id].hand.push(tile);
    Object.assign(s,{turn:id,phase:'play',drawn:tile,after});
  }
  function note(s,id,label) {
    s.log.unshift(names[id]+' '+label);
    s.log.length=Math.min(12,s.log.length);
  }
  function context(s) {
    return s.phase==='play'?{self:true,after:s.after,last:!s.wall.length,tile:s.drawn}:
      {...s.last,self:false};
  }
  function claims(s) {
    const {tile:t,from,rob}=s.last;
    const id=s.turn, hand=s.players[id].hand;
    if(s.stage===0) return inspect(s,id,context(s)).legal?[{kind:'胡',t}]:[];
    const list=[];
    if(rob||!s.wall.length) return list;
    if(s.stage===1) {
      if(count(hand,t)>=3) list.push({kind:'明杠',t,take:[t,t,t]});
      if(count(hand,t)>=2) list.push({kind:'碰',t,take:[t,t]});
    }
    if((s.stage===2||list.length)&&id===(from+1)%4&&t<27) {
      for(let a=t-2;a<=t;a++) {
        if(a<0||suit(a)!==suit(t)||suit(a+2)!==suit(t)) continue;
        const take=[a,a+1,a+2].filter(x=>x!==t);
        if(take.every(x=>hand.includes(x)&&x!==s.wild&&!s.fixed.includes(x))) list.push({kind:'吃',t,take});
      }
    }
    return list;
  }
  function legal(s) {
    if(s.phase==='end') return [];
    if(s.phase==='claim') return [...claims(s),{kind:'过'}];
    const p=s.players[s.turn],list=[];
    if(s.drawn!==null&&inspect(s,s.turn,context(s)).legal) list.push({kind:'胡',t:s.drawn});
    for(const t of new Set(p.hand)) {
      if(s.fixed.includes(t)||t===s.wild) {
        const kind=t===s.wild?'赖子杠':t===31?'红中杠':t===32&&s.key===3?'发财杠':'皮杠';
        list.push({kind,t});
      } else {
        if(s.wall.length && p.hand.length>=4 && count(p.hand,t)===4) list.push({kind:'暗杠',t});
        if(s.wall.length && p.sets.some(m=>m.kind==='碰'&&m.tiles[0]===t)) list.push({kind:'补杠',t});
        list.push({kind:'打',t});
      }
    }
    return list;
  }
  // Contest the discard in priority order. No future bids are shown to a player.
  function advance(s) {
    const {tile:t,from,rob}=s.last;
    while(++s.cursor<=(rob?3:7)) {
      const offset=(s.cursor-1)%3+1;
      s.stage=Math.floor((s.cursor-1)/3);
      s.turn=(from+offset)%4;
      if(s.stage===2 && count(s.players[s.turn].hand,t)>=2) continue;
      if(claims(s).length) return;
    }
    if(rob) {
      const p=s.players[from],m=p.sets.find(x=>x.kind==='碰'&&x.tiles[0]===t);
      p.hand=without(p.hand,[t]);
      m.tiles.push(t); m.kind='补杠';
      draw(s,from,true);
    } else draw(s,(from+1)%4,false);
  }
  function offer(s,id,t,rob) {
    Object.assign(s,{phase:'claim',last:{tile:t,from:id,rob},cursor:0,drawn:null,after:false});
    advance(s);
  }
  function play(s,index) {
    const a=legal(s)[index];
    if(!a||!Number.isInteger(index)) throw Error('不是合法行动');
    s.records.at(-1).moves.push(index);
    const {kind,t}=a, id=s.turn,p=s.players[id];
    if(kind==='过') return advance(s);
    note(s,id,kind+(kind==='暗杠'?'':' '+face(t)));
    if(kind==='胡') return finish(s,inspect(s,id,context(s)));
    if(kind==='补杠') return offer(s,id,t,true);
    if(s.phase==='claim') {
      s.players[s.last.from].river.pop();
      p.hand=without(p.hand,a.take);
      p.sets.push({kind,tiles:[...a.take,t].sort((a,b)=>a-b),from:s.last.from});
      Object.assign(s,{last:null,drawn:null,phase:'play',after:false});
      if(kind==='明杠') draw(s,id,true);
      return;
    }
    if(kind==='暗杠') {
      const tiles=[t,t,t,t];
      p.hand=without(p.hand,tiles);
      p.sets.push({kind,tiles});
    } else {
      p.hand=without(p.hand,[t]);
      if(kind==='打') {
        p.river.push(t);p.lastOut=[t];
        return offer(s,id,t,false);
      }
      p.bonus.push({kind,t});
    }
    s.last=null;
    draw(s,id,true);
  }

  // An AI receives only its own tiles, public tiles and its available moves.
  function view(s) {
    const id=s.turn;
    const players=s.players.map((p,i)=>({
      hand:i===id?p.hand.slice():[],river:p.river.slice(),bonus:p.bonus,
      sets:p.sets.map(m=>i!==id&&m.kind==='暗杠'?{kind:m.kind,tiles:[]}:m)
    }));
    return {players,id,key:s.key,min:s.min,dealer:s.dealer,wild:s.wild,flip:s.flip,
      fixed:s.fixed,left:s.wall.length,actions:legal(s)};
  }
  function visible(v) {
    const c=Array(34).fill(0);
    c[v.flip]++;
    for(const p of v.players) for(const t of [...p.hand,...p.river,...p.bonus.map(b=>b.t),...p.sets.flatMap(m=>m.tiles)]) c[t]++;
    return c;
  }
  function waits(v,hand) {
    const p=v.players[v.id];
    if(!mouths(p)||hand.some(t=>v.fixed.includes(t))) return [];
    const seen=visible(v),out=[];
    const players=v.players.slice();
    for(const t of types) {
      if(seen[t]===4 || v.fixed.includes(t)) continue;
      players[v.id]={...p,hand:[...hand,t]};
      const result=inspect({...v,players},v.id,{self:true,tile:t});
      if(result.delta) out.push({t,n:4-seen[t],ok:result.legal,low:result.low});
    }
    return out;
  }
  function choose(v) {
    const {actions,id,wild,fixed,players}=v;
    const p=players[id],h=p.hand;
    const win=actions.find(a=>a.kind==='胡');
    if(win) return win;
    const pass=actions.find(a=>a.kind==='过');
    if(pass) {
      const kong=actions.find(a=>a.kind==='明杠');
      if(kong) return kong;
      const before=waits(v,h).some(w=>w.ok);
      if(before) return pass;
      const value=a=>{
        let score=a.kind==='碰'?5:3;
        for(const t of new Set(a.take)) {
          const n=count(h,t);
          if(n>=3) score-=4;
          if(n===2&&eye(t)&&count(a.take,t)<2) score-=2;
          if(a.kind==='碰' && eye(t)&&!h.some(x=>x!==t&&eye(x)&&count(h,x)>1)) score-=4;
        }
        return score;
      };
      const best=actions.filter(a=>a!==pass).sort((a,b)=>value(b)-value(a))[0];
      return !mouths(p)||value(best)>0?best:pass;
    }
    const must=actions.find(a=>fixed.includes(a.t)||['暗杠','补杠'].includes(a.kind));
    if(must) return must;
    const seen=visible(v);
    const jok=actions.find(a=>a.t===wild);
    if(jok&&(count(h,wild)>1||fan(p,v.key).n+2<v.min||actions.length===1)) return jok;
    const rank=a=>{
      const t=a.t;
      if(t===wild) return -100;
      const rest=without(h,[t]);
      const ready=waits(v,rest);
      const outs=ready.reduce((n,w)=>n+(w.ok?100:10)*w.n,0);
      const safe=players.reduce((n,q,i)=>n+(i!==id&&mouths(q)>=2&&q.river.includes(t)?3:0),0);
      const adjacent=k=>suit(t)===suit(t+k)&&rest.includes(t+k);
      let keep=count(rest,t)*(eye(t)?9:5)+(eye(t)?2:0);
      if(t<27) {
        for(const k of [-1,1]) keep+=3*adjacent(k)+1.5*adjacent(2*k)+5*(adjacent(k)&&adjacent(2*k));
        if(adjacent(1)&&adjacent(-1)) keep+=6;
      }
      return outs+safe+seen[t]-keep;
    };
    return actions.map(a=>({a,n:rank(a)})).sort((a,b)=>b.n-a.n)[0].a;
  }
  // Save seeds and validated decisions instead of trusting serialized scores.
  function save(s) {
    return JSON.stringify({version:1,key:s.key,min:s.min,rounds:s.rounds,records:s.records});
  }
  function load(raw) {
    try {
      if(typeof raw!=='string'||raw.length>30000) return null;
      const {version,key,min,rounds,records}=JSON.parse(raw);
      if(version!==1||!Number.isInteger(key)||![1,8].includes(rounds)||!Array.isArray(records)||!records.length||records.length>rounds||![0,4,5,6].includes(min)) return null;
      let s;
      for(const {seed,moves} of records) {
        if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Array.isArray(moves)||moves.length>800) return null;
        s=s?next(s,seed):start(key,rounds,min,seed);
        for(const index of moves) play(s,index);
      }
      return s;
    } catch {return null}
  }
  return {tables,names,face,marks,eye,fan,mouths,inspect,settle,shape,start,next,legal,play,view,choose,waits,save,load,context,without};
})();
if(typeof module!=='undefined') module.exports=Wuhan;
