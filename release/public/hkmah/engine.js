'use strict';
/* Tile ids: 0..26 characters, circles, bamboo; 27..33 honours; 34..41 flowers. */
const HKMah = (() => {
  const presets = {
    old: {min:3, cap:10, flowers:'full', closed:false, bao:'both'},
    clean: {min:3, cap:8, flowers:'off', closed:true, bao:'four'}
  };
  const fields = {min:[1,3], cap:[8,10,13], flowers:['full','bonus','off'], closed:[true,false], bao:['both','four','dragon','off']};
  function rules(input) {
    const r = typeof input === 'string' ? presets[input] : input;
    const result = {};
    for (const [key, allowed] of Object.entries(fields)) {
      if (!allowed.includes(r?.[key])) throw Error('桌规不完整');
      result[key] = r[key];
    }
    return result;
  }
  const winds = '东南西北';
  const names = Array.from({length:42},(_,i)=> i<27 ? '一二三四五六七八九'[i%9]+'万筒索'[suit(i)] :
    ['东风','南风','西风','北风','红中','发财','白板',...'梅兰菊竹春夏秋冬'][i-27]);
  const orphans = [0,8,9,17,18,26,27,28,29,30,31,32,33];
  const points = [1,2,4,8,16,24,32,48,64,96,128,192,256,384];
  const seats = [0,1,2,3];
  const ascending = (a,b)=>a-b;
  function suit(t) { return Math.floor(t/9); }
  function counts(a) {
    const c = Array(34).fill(0);
    for (const t of a) c[t]++;
    return c;
  }
  const tiles = m => m.kind==='chi' ? [m.t,m.t+1,m.t+2] : Array(m.kind==='pong'?3:4).fill(m.t);
  function shapes(hand, melds) {
    if (hand.length+3*melds.length!==14) return [];
    const c = counts(hand), found = [], sets = melds.slice();
    if (!melds.length && orphans.every(i=>c[i]) && orphans.some(i=>c[i]===2))
      return [{special:'十三幺'}];
    function visit(pair) {
      const t = c.findIndex(n=>n>0);
      if (t===-1) {
        found.push({pair,sets:sets.slice()});
        return;
      }
      if (c[t]>=3) {
        c[t]-=3; sets.push({kind:'pong',t}); visit(pair); sets.pop(); c[t]+=3;
      }
      if (t<27 && t%9<=6 && c[t+1] && c[t+2]) {
        c[t]--; c[t+1]--; c[t+2]--;
        sets.push({kind:'chi',t}); visit(pair); sets.pop();
        c[t]++; c[t+1]++; c[t+2]++;
      }
    }
    c.forEach((n,t)=>{if (n>=2) {c[t]-=2; visit(t); c[t]+=2;}});
    return found;
  }
  function flowerFan(flowers, seat, rule) {
    if (rule.flowers==='off') return [];
    if (!flowers.length) return [['无花',1]];
    const lines = [];
    for (const start of [34,38]) {
      if (seats.every(i=>flowers.includes(start+i))) lines.push(['一台花',2]);
      else if (flowers.includes(start+seat)) lines.push(['正花 · '+names[start+seat],1]);
    }
    return lines;
  }
  // A complete shape can still fall below the table minimum. Keep its breakdown for the UI.
  function score(p, context) {
    const {rule,seat,round,self=false,rob=false,afterKong=false,last=false,tile} = context;
    const hand = self ? p.hand : [...p.hand,tile];
    const melds = p.melds;
    const options = shapes(hand,melds);
    if (rule.flowers!=='off' && self && p.flowers.length>=7)
      options.push({special:p.flowers.length===8?'八仙过海':'七花胡'});
    if (!options.length) return null;
    const all = [...hand,...melds.flatMap(tiles)];
    const suits = new Set(all.filter(t=>t<27).map(suit));
    const honours = all.some(t=>t>=27);
    let best=null;
    for (const shape of options) {
      let lines=[], excluded=0;
      const add = (name,fan=1)=>lines.push([name,fan]);
      if (shape.special) add(shape.special,shape.special==='七花胡'?3:13);
      else {
        const {sets,pair} = shape;
        const trip = sets.filter(m=>m.kind!=='chi').map(m=>m.t);
        const dragons = trip.filter(t=>t>=31), wind = trip.filter(t=>t>=27 && t<31);
        const c = counts(hand);
        const gates = !melds.length && !honours && suits.size===1 &&
          [3,1,1,1,1,1,1,1,3].every((n,i)=>c[9*suit(hand[0])+i]>=n);
        if (gates) add('九莲宝灯',13);
        else if (wind.length===4) add('大四喜',13);
        else if (!suits.size) add('字一色',13);
        else if (!honours && all.every(t=>orphans.includes(t))) add('清幺九',13);
        else if (melds.length===4 && melds.every(m=>tiles(m).length===4)) add('十八罗汉',13);
        else if (trip.length===4 && melds.every(m=>m.kind==='hidden') && (self || pair===tile)) add('四暗刻',13);
        else {
          if (!trip.length) add('平胡');
          if (trip.length===4) add('对对胡',3);
          if (suits.size===1) honours ? add('混一色',3) : add('清一色',7);
          if (all.every(t=>orphans.includes(t))) add('混幺九',3);
          if (dragons.length===3) add('大三元',8);
          else {
            if (dragons.length===2 && pair>=31) add('小三元',3);
            for (const t of dragons) add(names[t]+'刻');
          }
          if (wind.length===3 && pair>=27 && pair<31) add('小四喜',8);
          else {
            if (wind.includes(27+seat)) add('门风');
            if (wind.includes(27+round)) add('圈风');
          }
          if (rule.closed && !melds.length) add('门前清');
          if (self) add('自摸');
          if (rob) add('抢杠');
          if (afterKong && self) add('杠上开花');
          if (last && self) add('海底捞月');
          const flowers=flowerFan(p.flowers,seat,rule);
          lines.push(...flowers);
          if (rule.flowers==='bonus') excluded=flowers.reduce((sum,f)=>sum+f[1],0);
        }
      }
      const raw=lines.reduce((sum,f)=>sum+f[1],0), qualify=raw-excluded;
      const fan=Math.min(raw,rule.cap), ok=qualify>=rule.min;
      if (!best || (ok && !best.ok) || (ok===best.ok && raw>best.raw))
        best={lines,raw,qualify,fan,ok,base:points[fan],shape};
    }
    return best;
  }
  function liability(melds, rule) {
    let dragons=0;
    for (let i=0;i<melds.length;i++) {
      const m=melds[i];
      if (m.t>=31) dragons++;
      if (m.from==null) continue;
      if (m.t>=31 && dragons===3 && ['both','dragon'].includes(rule.bao)) return {payer:m.from,why:'大三元包'};
      if (i===3 && ['both','four'].includes(rule.bao)) return {payer:m.from,why:'十二章包'};
    }
    return null;
  }
  function settle(winner,source,base,bao) {
    const delta=[0,0,0,0];
    if (winner===source) {
      if (bao) delta[bao.payer]=-3*base;
      else for (const i of seats) if (i!==winner) delta[i]=-base;
      delta[winner]=3*base;
    } else {
      delta[source]=-2*base; delta[winner]=2*base;
    }
    return delta;
  }
  function shuffled(rule,seed) {
    const deck=Array.from({length:rule.flowers==='off'?136:144},(_,i)=>i<136?i%34:i-102);
    let x=seed>>>0;
    for (let i=deck.length-1;i>0;i--) {
      x=(Math.imul(1664525,x)+1013904223)>>>0;
      const j=Math.floor(x/4294967296*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function log(s,i,event,t=null) {
    s.events.unshift({i,event,t});
    s.events.length=Math.min(s.events.length,8);
  }
  function take(s,i,back) {
    const p=s.players[i];
    while (s.wall.length) {
      const t=back?s.wall.pop():s.wall.shift();
      if (t<34) {p.hand.push(t); return t;}
      p.flowers.push(t); log(s,i,'补花',t);
      back=true; s.afterKong=false;
    }
    return null;
  }
  function draw(s,i,back=false) {
    s.actor=i; s.phase='turn'; s.afterKong=back;
    s.tile=take(s,i,back);
    if (s.tile===null && s.players[i].flowers.length<7) finish(s);
  }
  function deal({rule='old',length=1,humans=1,seed=Math.floor(Math.random()*4294967296),index=0,scores=[0,0,0,0]}={}) {
    rule=rules(rule);
    if (![1,8].includes(length) || !Number.isInteger(index) || index<0 || index>=length ||
      ![1,2,3,4].includes(humans) || seed!==(seed>>>0) || !Array.isArray(scores) || scores.length!==4 ||
      !scores.every(v=>Number.isInteger(v)&&Math.abs(v)<=index*1152) || scores.reduce((a,b)=>a+b)!==0) throw Error('局次错误');
    const dealer=index%4;
    const s={rule,length,humans,seed,index,start:[...scores],scores:[...scores],dealer,round:index>>2,
      players:seats.map(()=>({hand:[],melds:[],river:[],flowers:[]})), wall:shuffled(rule,seed),events:[],history:[],result:null};
    for (let j=0;j<52;j++) take(s,(dealer+j)%4,false);
    for (const p of s.players) p.hand.sort(ascending);
    draw(s,dealer);
    return s;
  }
  function next(s,seed) {
    if (s.phase!=='end' || s.index+1>=s.length) throw Error('没有下一局');
    return deal({...s,index:s.index+1,seed});
  }
  const seatOf=(s,i)=>(i+4-s.dealer)%4;
  function context(s,i) {
    return {rule:s.rule,seat:seatOf(s,i),round:s.round,self:s.phase==='turn',tile:s.tile,rob:s.phase==='rob',last:!s.wall.length,afterKong:s.afterKong};
  }
  function finish(s,winner=null) {
    const source=s.actor;
    const value=winner===null?null:score(s.players[winner],context(s,winner));
    const bao=winner===source?liability(s.players[winner].melds,s.rule):null;
    const delta=value ? settle(winner,source,value.base,bao) : [0,0,0,0];
    s.result={winner,source,value,bao,delta,rob:s.phase==='rob',tile:s.tile};
    s.scores=s.scores.map((v,i)=>v+delta[i]);
    s.phase='end';
  }
  function legal(s,i) {
    const turn=s.phase==='turn';
    if (s.phase==='end' || (i===s.actor)!==turn) return [];
    const p=s.players[i], c=counts(p.hand), t=s.tile, a=[];
    if ((!turn || t!==null || p.flowers.length>=7) && score(p,context(s,i))?.ok) a.push('win');
    if (turn) {
      if (t!==null && s.wall.length) {
        for (const m of p.melds) if (m.kind==='pong' && c[m.t]) a.push('add:'+m.t);
        c.forEach((n,j)=>{if (n===4) a.push('hidden:'+j);});
      }
      if (p.hand.length+3*p.melds.length===14)
        c.forEach((n,j)=>{if (n) a.push('out:'+j);});
    } else {
      if (s.phase==='claim' && s.wall.length) {
        if (c[t]>=3) a.push('kong:'+t);
        if (c[t]>=2) a.push('pong:'+t);
        if (i===(s.actor+1)%4 && t<27) {
          for (let j=t-2;j<=t;j++) {
            if (j>=0 && j%9<=6 && [j,j+1,j+2].every(k=>k===t || c[k])) a.push('chi:'+j);
          }
        }
      }
      if (a.length) a.push('pass');
    }
    return a;
  }
  function remove(hand,t) {
    const k=hand.indexOf(t);
    if (k<0) throw Error('缺牌');
    hand.splice(k,1);
  }
  function step(s,moves) {
    if (s.phase==='end') throw Error('本局已结束');
    // All seats decide independently. Never use an earlier seat's response as information.
    const choices=seats.map(i=>{
      const a=legal(s,i), action=moves[i]??null;
      if (a.length?!a.includes(action):action!==null) throw Error('不合法的操作');
      return action;
    });
    s.history.push(choices);
    const from=s.actor, p=s.players[from];
    if (s.phase==='turn') {
      const [kind,n]=choices[from].split(':'), t=Number(n);
      if (kind==='win') finish(s,from);
      else if (kind==='add') {
        s.phase='rob'; s.tile=t; log(s,from,'拟加杠',t);
      } else {
        remove(p.hand,t); p.hand.sort(ascending);
        if (kind==='hidden') {
          for (let j=0;j<3;j++) remove(p.hand,t);
          p.melds.push({kind,t}); log(s,from,'暗杠'); draw(s,from,true);
        } else {
          p.river.push(t);p.lastOut=[t]; log(s,from,'打',t);
          s.tile=t; s.phase='claim';
        }
      }
    } else {
      const order=[1,2,3].map(offset=>(from+offset)%4);
      const winner=order.find(i=>choices[i]==='win');
      const who=order.find(i=>/^(pong|kong):/.test(choices[i])) ?? order.find(i=>choices[i]?.startsWith('chi:'));
      if (winner!=null) finish(s,winner);
      else if (s.phase==='rob') {
        const m=p.melds.find(m=>m.kind==='pong' && m.t===s.tile);
        m.kind='add'; remove(p.hand,s.tile); p.hand.sort(ascending);
        log(s,from,'加杠',s.tile); draw(s,from,true);
      } else if (who!=null) {
        const [kind,n]=choices[who].split(':'), m={kind,t:Number(n),from};
        const q=s.players[who], need=tiles(m);
        remove(need,p.river.pop());
        need.forEach(t=>remove(q.hand,t));
        q.melds.push(m); log(s,who,{chi:'吃',pong:'碰',kong:'明杠'}[kind],s.tile);
        if (kind==='kong') draw(s,who,true);
        else {s.actor=who; s.tile=null; s.phase='turn'; s.afterKong=false;}
      } else draw(s,(from+1)%4);
    }
    return s;
  }

  // Only the player's own concealed tiles and the visible parts of this deal cross this boundary.
  function view(s,i) {
    const p=s.players[i];
    return {hand:[...p.hand],melds:p.melds.map(m=>({...m})),flowers:[...p.flowers],context:{
      ...context(s,i),tile:s.phase==='turn' && s.actor!==i?null:s.tile,rule:{...s.rule}
    },remaining:s.wall.length,others:[1,2,3].map(k=>{
      const q=s.players[(i+k)%4];
      return {river:[...q.river],melds:q.melds.map(m=>m.kind==='hidden'?{kind:'hidden'}:{...m})};
    }),river:[...p.river],actions:legal(s,i)};
  }
  function seen(v) {
    const visible=[...v.hand,...v.river,...v.melds.flatMap(tiles)];
    for (const q of v.others) visible.push(...q.river,...q.melds.filter(m=>m.kind!=='hidden').flatMap(tiles));
    return counts(visible);
  }
  function waits(v,discard) {
    const hand=v.hand.slice(), used=seen(v), result=[];
    if (discard!=null) remove(hand,discard);
    for (let i=0;i<34;i++) {
      if (used[i]>=4) continue;
      const context={...v.context,self:false,tile:i,rob:false,afterKong:false,last:false};
      const other=score({...v,hand},context);
      if (!other) continue;
      const own=score({...v,hand:[...hand,i]},{...context,self:true});
      result.push({t:i,left:4-used[i],other:other.ok?other.fan:0,self:own.ok?own.fan:0});
    }
    return result;
  }
  // Standard hand distance, considering competing ways to use adjacent tiles as incomplete sets.
  function distance(hand,open=0) {
    const c=counts(hand);
    let best=open?8:13-orphans.filter(i=>c[i]).length-Number(orphans.some(i=>c[i]>1));
    function search(t,m,d,pair) {
      while(t<34 && !c[t]) t++;
      best=Math.min(best,8-2*m-Math.min(d,4-m)-pair);
      if (t>=34 || best===-1) return;
      c[t]--;
      if (c[t]>=2) {
        c[t]-=2; search(t,m+1,d,pair); c[t]+=2;
      }
      const next=t<27 && t%9<8 && c[t+1], gap=t<27 && t%9<7 && c[t+2];
      if (next && gap) {
        c[t+1]--; c[t+2]--; search(t,m+1,d,pair); c[t+1]++; c[t+2]++;
      }
      if (c[t]) {
        c[t]--;
        if (!pair) search(t,m,d,1);
        if (d+m<4) search(t,m,d+1,pair);
        c[t]++;
      }
      if (m+d<4 && next) { c[t+1]--; search(t,m,d+1,pair); c[t+1]++; }
      if (m+d<4 && gap) { c[t+2]--; search(t,m,d+1,pair); c[t+2]++; }
      const left=c[t]; c[t]=0; search(t+1,m,d,pair); c[t]=left+1;
    }
    search(0,open,0,0);
    return best;
  }
  const valueTile=(t,ctx)=>Number(t>=31)+Number(t===27+ctx.seat)+Number(t===27+ctx.round);
  function plan(v) {
    const {rule,seat}=v.context;
    const all=[...v.hand,...v.melds.flatMap(tiles)];
    const freq=[0,1,2].map(s=>all.filter(t=>suit(t)===s).length);
    const big=freq.indexOf(Math.max(...freq)), c=counts(v.hand);
    const pairs=c.filter(n=>n>=2).length;
    const fixed=v.melds.reduce((sum,m)=>sum+valueTile(m.t,v.context),0);
    const flower=rule.flowers==='full'?flowerFan(v.flowers,seat,rule).reduce((n,f)=>n+f[1],0):0;
    const bank=fixed+flower+(rule.closed&&!v.melds.length?1:0);
    const pure=freq[big]>=7 && v.melds.every(m=>m.t>=27 || suit(m.t)===big);
    const trip=!v.melds.some(m=>m.kind==='chi') && pairs+v.melds.length>=4;
    return {big,pure,trip,bank,flower,fixed};
  }
  function choose(v) {
    const {actions,context:ctx,hand}=v;
    if (!actions.length) return null;
    if (actions.includes('win')) return 'win';
    const target=plan(v), c=counts(hand);
    if (!ctx.self) {
      const base=distance(hand,v.melds.length);
      let best='pass', gain=-Infinity;
      for (const a of actions) {
        if (a==='pass') continue;
        const [kind,n]=a.split(':'), t=Number(n), m={kind,t};
        const h=[...hand], need=tiles(m);
        remove(need,ctx.tile); need.forEach(x=>remove(h,x));
        const clean=target.pure && (t>=27 || suit(t)===target.big);
        const worth=valueTile(t,ctx);
        if (kind==='chi' && target.trip) continue;
        if (target.pure && !clean) continue;
        const future=target.fixed+target.flower+worth+Number(!v.melds.some(x=>x.kind!=='chi') && kind==='chi');
        if (!clean && !target.trip && !worth && future+1<ctx.rule.min) continue;
        if (!clean && !target.trip && base===0 && !worth) continue;
        const d=distance(h,v.melds.length+1);
        const score=(base-d)*4+worth*2+(kind==='kong'?1:0)+(target.trip||clean?1:0);
        if (score>gain && score>0 && d<=base) {gain=score; best=a;}
      }
      return best;
    }
    const kong=actions.find(a=>/^(add|hidden):/.test(a));
    if (kong && (!ctx.rule.closed || v.melds.length || target.pure || target.trip || target.bank>=ctx.rule.min))
      return kong;
    const used=seen(v);
    let best,highest=-Infinity;
    for (const a of actions) {
      if (!a.startsWith('out:')) continue;
      const t=Number(a.slice(4)), h=[...hand]; remove(h,t);
      const d=distance(h,v.melds.length);
      let rank=-d*12;
      if (target.pure) rank+=t>=27?0:suit(t)===target.big?-5:9;
      if (target.trip && c[t]>1) rank-=10;
      if (c[t]>1) rank-=3;
      if (t>=27) rank+=3-valueTile(t,ctx)*(used[t]>2?0:2.6);
      else {
        for (const k of [-2,-1,1,2]) if (suit(t+k)===suit(t) && c[t+k]) rank-=Math.abs(k)===1?2:1;
        if (t%9===0 || t%9===8) rank+=0.8;
      }
      rank+=used[t]-c[t];
      for (const q of v.others) {
        const threat=q.melds.length>=3 || v.remaining<21;
        if (threat && q.river.includes(t)) rank+=1.8;
        if (q.melds.length===3 && !q.river.includes(t) && used[t]===1) rank-=2;
        if (t>=31 && q.melds.filter(m=>m.t>=31).length===2 && used[t]<=2) rank-=14;
      }
      if (d===0) {
        const out=waits(v,t);
        const chance=out.reduce((total,w)=>total+w.left*(w.other?2:w.self?1:0),0);
        rank+=chance?8+Math.min(12,chance):-15;
      }
      if (rank>highest) {highest=rank; best=a;}
    }
    return best??actions[0];
  }
  function advance(s,humans={}) {
    const moves=seats.map(i=>i<s.humans?humans[i]:choose(view(s,i)));
    return step(s,moves);
  }
  // Replaying a bounded transcript validates even mid-claim saves without trusting stored hands.
  function encode(s) {
    const {rule,length,humans,index,seed,start,history}=s;
    return JSON.stringify({version:1,rule,length,humans,index,seed,scores:start,history});
  }
  function decode(str) {
    if (typeof str!=='string' || str.length>32000) throw Error('存档过长');
    const r=JSON.parse(str);
    if (r?.version!==1 || !Array.isArray(r.history) || r.history.length>300 ||
        !['rule','length','humans','index','seed','scores'].every(k=>r[k]!=null)) throw Error('无效存档');
    const s=deal(r);
    for (const moves of r.history) {
      if (!Array.isArray(moves) || moves.length!==4) throw Error('牌谱损坏');
      step(s,moves);
    }
    return s;
  }
  return {presets,rules,names,points,winds,tiles,shapes,score,flowerFan,liability,settle,deal,next,
    context,seatOf,legal,step,advance,view,choose,plan,waits,distance,encode,decode};
})();
if (typeof module!=='undefined') module.exports=HKMah;
