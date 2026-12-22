'use strict';
const Guangxi = (() => {
  const regions = { nn:'南宁', lz:'柳州', gl:'桂林' };
  const seats = [0,1,2,3];
  const suit = t => Math.floor(t / 9);
  const name = t => t < 27 ? (t % 9 + 1) + '万筒条'[suit(t)] : '东南西北中发白'[t-27];
  const counts = hand => {
    const c = Array(34).fill(0);
    for (const t of hand) c[t]++;
    return c;
  };
  function shuffled(random) {
    const deck = Array.from({length:136}, (_,i) => i%34);
    for (let i=135; i>0; i--) {
      const j = Math.floor(random()*(i+1));
      [deck[i],deck[j]] = [deck[j],deck[i]];
    }
    return deck;
  }
  function groups(c) {
    const t = c.findIndex(x=>x);
    if (t<0) return true;
    if (c[t]>=3) {
      c[t]-=3;
      const ok=groups(c);
      c[t]+=3;
      if (ok) return true;
    }
    if (t<27 && t%9<7 && c[t+1] && c[t+2]) {
      c[t]--; c[t+1]--; c[t+2]--;
      const ok=groups(c);
      c[t]++; c[t+1]++; c[t+2]++;
      return ok;
    }
    return false;
  }
  // 同花色从小到大取间隔至少三的最大子集。
  function spaced(c) {
    let n=0;
    for(let start=0;start<27;start+=9) {
      for(let i=start;i<start+9;i++) if(c[i]) { n++; i+=2; }
    }
    return n+c.slice(27).filter(Boolean).length;
  }
  function shape(hand,melds,city) {
    if (hand.length+melds.length*3!==14) return null;
    const c=counts(hand);
    const pairs=!melds.length && c.every(n=>!(n%2));
    const loose=city!=='nn' && !melds.length && spaced(c)===14;
    let trip=false, normal=false;
    for(let i=0;i<34;i++) if(c[i]>=2) {
      c[i]-=2;
      if(!normal) normal=groups(c);
      if(c.every(n=>n%3===0) && melds.every(m=>m.type!=='chi')) trip=true;
      c[i]+=2;
    }
    if (!(pairs||loose||normal)) return null;
    const all=hand.concat(melds.flatMap(m=>m.tiles));
    const pure=all[0]<27 && all.every(t=>suit(t)===suit(all[0]));
    const honors=all.every(t=>t>=27);
    const closed=melds.every(m=>m.type==='dark');
    return {pairs,loose,stars:loose && c.slice(27).every(Boolean),trip,pure,honors,closed,
      quads:pairs?c.filter(n=>n===4).length:0, exposed:melds.length===4 && !melds.some(m=>m.type==='dark')};
  }
  function horseSeat(tile,dealer) {
    return (dealer+(tile<27?tile%9:tile-27))%4;
  }
  function price(city,h,winner,dealer,from,event='') {
    if(!h) return null;
    const self=from===winner;
    const labels=[];
    const {pure,honors,pairs,trip,quads,closed,stars,loose}=h;
    if(pure) labels.push('清一色');
    if(honors && city==='lz') labels.push('字一色');
    if(trip) labels.push('碰碰胡');
    if(pairs) labels.push(city==='nn'?['七对','大七对','双豪华七对','三豪华七对'][quads]:'七对');
    if(loose) labels.push(stars?'七星烂':city==='lz'?'十三幺（疏牌）':'乱烂');
    if(!labels.length) labels.push('平胡');
    let unit,extra=0;
    if(city==='nn') {
      // 九分桌按整手算门槛。普通接炮的半分只用于门槛判断。
      const factor=(pure?2:1)*(trip?2:1)*(pairs?2*2**quads:1)*
        (h.exposed && !self?2:1)*(event?2:1);
      if(closed) labels.push('门清');
      if(h.exposed && !self) labels.push('全求人');
      const total=(closed?12:9)*factor/(self?1:2);
      if(total<9) return null;
      unit=self?total/3:total;
    } else if(city==='lz') {
      const big=trip || stars || pairs || pure || honors;
      if(big) unit=(self?15:35)*((pure||honors)&&(trip||pairs)?2:1);
      else {
        unit=(self?2:5)+(loose?1:0)+(winner===dealer?2:0);
        if(!self && loose) unit+=2;
        if(self && winner!==dealer) extra=2;
      }
      if(event) { unit*=2; extra*=2; }
    } else {
      unit=stars?8:(loose||pairs||pure)?4:trip?2:1;
      if(self) unit++;
      if(event==='杠上花') unit++;
    }
    if(event) labels.push(event);
    return {labels,unit,extra};
  }

  function start(city='nn',limit=1,horses=2,random=Math.random) {
    if(!Object.hasOwn(regions,city)||![1,8].includes(limit)||![0,2].includes(horses)) throw Error('桌规错误');
    return deal({city,limit,horses:city==='nn'?horses:0,history:[],records:[],totals:[0,0,0,0]},0,shuffled(random));
  }
  function deal(g,dealer,deck) {
    g.records.push({deck:deck.slice(),moves:[]});
    const hands=seats.map(()=>deck.splice(0,13));
    hands[dealer].push(deck.shift());
    Object.assign(g,{hands,wall:deck,dealer,actor:dealer,draw: hands[dealer].at(-1),
      round:g.records.length,melds:seats.map(()=>[]),lastOut:[], rivers:seats.map(()=>[]),phase:'play',
      last:null,afterKong:false,opening:[],feed:[],ledger:[],result:null,pending:null,lastDraw:dealer});
    return g;
  }
  function next(g,random=Math.random) {
    if(!g.result||g.round>=g.limit) throw Error('不能续局');
    return deal(g,g.result.next,shuffled(random));
  }
  function evaluate(g,p,from,tile,rob=false) {
    const self=from===p;
    const event=rob?'抢杠胡':g.afterKong?(self?'杠上花':'杠上炮'):
      g.city==='nn' && !g.wall.length?(self?'海底捞月':'海底炮'):'';
    return price(g.city,shape(self?g.hands[p]:[...g.hands[p],tile],g.melds[p],g.city),p,g.dealer,from,event);
  }
  function action(type,tile,tiles=[]) { return {type,tile,tiles,id:[type,tile,...tiles].join('.')}; }
  function responses(g,p) {
    const {from,tile:t,rob}=g.last;
    const c=counts(g.hands[p]), a=[];
    if(evaluate(g,p,from,t,rob)) a.push(action('win',t));
    if(!rob && g.wall.length) {
      if(c[t]>=3) a.push(action('kong',t,[t,t,t]));
      if(c[t]>=2) a.push(action('pong',t,[t,t]));
      if(g.city!=='nn' && (from+1)%4===p && t<27) {
        for(let i=t-2;i<=t;i++) if(suit(i)===suit(t) && suit(i+2)===suit(t)) {
          const rest=[i,i+1,i+2].filter(v=>v!==t);
          if(rest.every(v=>c[v])) a.push(action('chi',t,rest));
        }
      }
    }
    if(a.length) a.push(action('pass',t));
    return a;
  }
  function legal(g) {
    if(g.phase==='done') return [];
    const p=g.actor;
    if(g.phase==='react') return responses(g,p);
    const hand=g.hands[p], a=[];
    if(g.draw!==null) {
      if(evaluate(g,p,p,g.draw)) a.push(action('win',g.draw));
      if(g.wall.length) for(const t of new Set(hand)) {
        if(hand.filter(x=>x===t).length===4) a.push(action('dark',t,[t,t,t,t]));
        if(g.melds[p].some(m=>m.type==='pong' && m.tiles[0]===t)) a.push(action('add',t,[t]));
      }
    }
    for(const t of new Set(hand)) a.push(action('out',t));
    return a;
  }
  function transfer(g,from,to,value,reason) {g.ledger.push({from,to,value,reason});}
  function kongPay(g,p,m) {
    const dark=m.type==='dark';
    const value=g.city==='lz'?(dark?2:3):g.city==='gl' && dark?2:1;
    const title=dark?'暗杠':m.type==='add'?'补杠':'明杠';
    for(const i of seats) if(i!==p && (dark||m.from===i)) transfer(g,i,p,value,title);
  }
  function partner(g,p) {
    return seats.find(i=>i!==p && (g.melds[p].filter(m=>m.from===i).length>=3 ||
      g.melds[i].filter(m=>m.from===p).length>=3));
  }
  function settle(g,winner=null) {
    const draw=winner===null, self=g.phase==='play';
    const from=draw?null:self?winner:g.last.from;
    const tile=draw?null:self?g.draw:g.last.tile;
    const r={winner,from,tile,labels:[],horses:[],hits:0,next:draw?(g.city==='gl'?g.lastDraw:g.dealer):winner};
    if(draw) {
      if(g.city==='gl') g.ledger=g.ledger.filter(e=>e.reason==='追牌');
      if(g.city==='nn') g.ledger=g.ledger.filter(e=>e.reason!=='暗杠');
    } else {
      const score=evaluate(g,winner,from,tile,!self && g.last.rob);
      Object.assign(r,score);
      r.horses=g.wall.slice(0,g.horses);
      r.hits=r.horses.filter(t=>horseSeat(t,g.dealer)===winner).length;
      const pair=g.city==='gl'?partner(g,winner):undefined;
      if(pair!==undefined && (self||from===pair)) {
        transfer(g,pair,winner,r.unit*(self?6:2),self?'三口包付 ×6':'三口点炮 ×2');
      } else {
        for(const i of seats) if(i!==winner && (self||i===from)) {
          transfer(g,i,winner,(r.unit+(i===g.dealer?r.extra:0))*(1+r.hits),self?'自摸':'点炮');
        }
      }
    }
    r.delta=[0,0,0,0];
    for(const e of g.ledger) { r.delta[e.from]-=e.value; r.delta[e.to]+=e.value; }
    g.totals=g.totals.map((v,i)=>v+r.delta[i]);
    g.history.push({winner,delta:r.delta});
    g.phase='done'; g.result=r; g.pending=null;
  }
  function drawTile(g,p,kong=false) {
    if(!g.wall.length) return settle(g);
    g.draw=kong?g.wall.pop():g.wall.shift();
    g.hands[p].push(g.draw);
    g.phase='play'; g.actor=g.lastDraw=p; g.afterKong=kong;
  }
  function remove(hand,t) {
    const i=hand.indexOf(t);
    if(i<0) throw Error('手牌不符');
    hand.splice(i,1);
  }
  function log(g,p,type,t) {
    g.feed.unshift({p,type,t}); g.feed.length=Math.min(g.feed.length,5);
  }
  function offer(g,from,tile,rob) {
    g.phase='react'; g.draw=null; g.last={from,tile,rob};
    const queue=[1,2,3].map(n=>(from+n)%4).filter(p=>responses(g,p).length);
    g.pending={queue,claims:[]};
    resolve(g);
  }
  // 同轮收齐意向后裁定，优先级相同按出牌者下家起算。
  function resolve(g) {
    const {queue,claims}=g.pending;
    if(queue.length) { g.actor=queue.shift(); return; }
    g.pending=null;
    const {from,tile,rob}=g.last;
    const priority={win:3,kong:2,pong:2,chi:1};
    const claim=claims.sort((a,b)=>priority[b.type]-priority[a.type])[0];
    if(!claim) {
      if(!rob) return drawTile(g,(from+1)%4);
      remove(g.hands[from],tile);
      const m=g.melds[from].find(m=>m.type==='pong' && m.tiles[0]===tile);
      m.type='add'; m.tiles.push(tile);
      kongPay(g,from,m);
      return drawTile(g,from,true);
    }
    const {p,type,tiles}=claim;
    if(type==='win') return settle(g,p);
    g.rivers[from].pop();
    for(const t of tiles) remove(g.hands[p],t);
    const m={type,from,tiles:[...tiles,tile].sort((a,b)=>a-b)};
    g.melds[p].push(m); log(g,p,type,tile);
    g.opening=null; g.last=null;
    if(type==='kong') { kongPay(g,p,m); drawTile(g,p,true); }
    else { g.actor=p; g.afterKong=false; g.phase='play'; }
  }
  function step(g,id) {
    const a=legal(g).find(x=>x.id===id);
    if(!a) throw Error('非法行动');
    g.records.at(-1).moves.push(id);
    const p=g.actor, {type,tile}=a;
    if(g.phase==='react') {
      if(type!=='pass') g.pending.claims.push({...a,p});
      resolve(g);
    } else if(type==='win') settle(g,p);
    else if(type==='dark') {
      for(const t of a.tiles) remove(g.hands[p],t);
      const m={type,from:p,tiles:a.tiles};
      g.melds[p].push(m); kongPay(g,p,m); log(g,p,type,null);
      drawTile(g,p,true);
    } else if(type==='add') {
      log(g,p,type,tile); offer(g,p,tile,true);
    } else {
      remove(g.hands[p],tile); g.rivers[p].push(tile);g.lastOut[p]=[tile]; log(g,p,type,tile);
      if(g.opening) {
        g.opening.push(tile);
        if(g.opening.length===4) {
          if(g.city!=='lz' && g.opening.every(t=>t===tile)) {
            for(const i of seats) if(i!==g.dealer) transfer(g,g.dealer,i,1,'追牌');
          }
          g.opening=null;
        }
      }
      offer(g,p,tile,false);
    }
    return g;
  }

  // 只交给决策层本家可见的副本，暗杠仅自己可见。
  function view(g,p=g.actor) {
    return {p,city:g.city,dealer:g.dealer,hand:g.hands[p].slice(),left:g.wall.length,
      rivers:g.rivers.map(r=>r.slice()),
      melds:g.melds.map((set,i)=>set.map(m=>({...m,tiles:i!==p&&m.type==='dark'?[]:m.tiles.slice()}))),
      actions:p===g.actor?legal(g):[]};
  }
  function distance(hand,open,city) {
    const c=counts(hand);
    let best=open?8:Math.min(6-c.filter(n=>n>=2).length-c.filter(n=>n===4).length,
      city==='nn'?8:13-spaced(c));
    function visit(i,m,d,pair) {
      while(i<34 && !c[i]) i++;
      if(i===34 || m===4) {
        if(m===4 && !pair && c.some(n=>n>=2)) pair=1;
        best=Math.min(best,8-2*m-Math.min(d,4-m)-pair);
        return;
      }
      const near=i<27 && i%9<8 && c[i+1];
      const far=i<27 && i%9<7 && c[i+2];
      c[i]--;
      if(c[i]>=2) {
        c[i]-=2; visit(i,m+1,d,pair); c[i]+=2;
      }
      if(near && far) {
        c[i+1]--; c[i+2]--; visit(i,m+1,d,pair); c[i+1]++; c[i+2]++;
      }
      if(c[i]) {
        c[i]--;
        if(!pair) visit(i,m,d,1);
        if(d+m<4) visit(i,m,d+1,pair);
        c[i]++;
      }
      if(d+m<4) for(const j of [1,2]) if(j===1?near:far) {
        c[i+j]--; visit(i,m,d+1,pair); c[i+j]++;
      }
      visit(i+1,m,d,pair);
      c[i]++;
    }
    visit(0,open,0,0);
    return best;
  }
  function visible(v) {
    return counts(v.hand.concat(v.rivers.flat(),v.melds.flat().flatMap(m=>m.tiles)));
  }
  function waits(v,hand=v.hand) {
    const seen=visible(v), result=[];
    for(let t=0;t<34;t++) if(seen[t]<4) {
      const h=shape([...hand,t],v.melds[v.p],v.city);
      if(h) result.push({t,n:4-seen[t],selfOnly:!price(v.city,h,v.p,v.dealer,(v.p+1)%4)});
    }
    return result;
  }
  function discard(v) {
    const seen=visible(v), c=counts(v.hand);
    const options=v.actions.filter(a=>a.type==='out');
    const ranks=options.map(a=>{
      const t=a.tile, hand=v.hand.slice();
      remove(hand,t);
      const d=distance(hand,v.melds[v.p].length,v.city);
      const ready=d===0?waits(v,hand):[];
      const outs=ready.reduce((sum,r)=>sum+r.n*(r.selfOnly?1:2),0);
      let keep=(c[t]-1)*8;
      if(t<27) {
        for(const j of [-2,-1,1,2]) if(suit(t+j)===suit(t)) keep+=(c[t+j]?4:0)/Math.abs(j);
        keep+=Math.min(t%9,8-t%9)*0.35;
      }
      let danger=0;
      for(const i of seats) if(i!==v.p && !v.rivers[i].includes(t)) {
        danger+=(v.melds[i].length+1)*(4-seen[t])*(v.left<23?0.35:0.05);
      }
      return {a,d,ready,value:d*200-outs*5+keep+danger};
    });
    return ranks.sort((a,b)=>a.value-b.value)[0];
  }
  function suggest(v) {
    const find=type=>v.actions.find(a=>a.type===type);
    if(find('win')) return find('win');
    const pass=find('pass');
    const open=v.melds[v.p].length;
    if(!pass && !find('dark') && !find('add')) return discard(v).a;
    const baseline=pass?distance(v.hand,open,v.city):discard(v).d;
    let choice, high=-100;
    for(const a of v.actions) {
      if(!a.tiles.length) continue;
      const rest=v.hand.slice();
      for(const t of a.tiles) remove(rest,t);
      const meldCount=open+(a.type==='add'?0:1);
      const delta=baseline-distance(rest,meldCount,v.city);
      const kong=['dark','add','kong'].includes(a.type);
      const score=10*delta+(kong?4:a.type==='pong'?2:1);
      if((delta>0 || (delta===0 && kong)) && score>high) { high=score; choice=a; }
    }
    return choice || pass || discard(v).a;
  }
  // 存档只保存原始牌序和动作，回放重建计分与轮次。
  function encode(g) {
    return JSON.stringify({v:1,city:g.city,limit:g.limit,horses:g.horses,records:g.records});
  }
  function decode(raw) {
    try {
      if(typeof raw!=='string'||raw.length>100000) return null;
      const {v,city,limit,horses,records}=JSON.parse(raw);
      if(v!==1 || !Array.isArray(records) || !records.length || records.length>limit) return null;
      const g=start(city,limit,horses,()=>0);
      if(g.city!==city || g.limit!==limit || g.horses!==horses) return null;
      g.records=[];
      for(const {deck,moves} of records) {
        if(!Array.isArray(deck)||deck.length!==136||!deck.every(Number.isInteger)||counts(deck).some(n=>n!==4)||
          !Array.isArray(moves)||moves.length>512 || (g.records.length&&!g.result)) return null;
        deal(g,g.result?.next??0,deck);
        for(const id of moves) step(g,id);
      }
      return g;
    } catch { return null; }
  }
  return {regions,seats,name,start,next,legal,step,view,shape,price,distance,waits,discard,suggest,horseSeat,encode,decode};
})();
if(typeof module!=='undefined') module.exports=Guangxi;
