'use strict';
const Holdem = (() => {
  const faces = '23456789TJQKA';
  const face = n => n === 10 ? '10' : faces[n-2];
  const label = c => face(c%13+2)+'♠♥♣♦'[Math.floor(c/13)];
  const streets = ['翻牌前','翻牌','转牌','河牌'];
  const names = ['你','海棠','钟叔','小鹿','墨鱼','珍珠','大帆','九月','阿川','霞姐'];
  const styles = ['本机','紧凶','谨慎','松跟','多变','主动','松跟','谨慎','主动','多变'];
  const sum = a => a.reduce((x,y)=>x+y,0);
  const pot = g => sum(g.players.map(p=>p.total));
  const compare = (a,b) => {
    for(let i=0;i<a.length;i++) if(a[i]!==b[i]) return a[i]-b[i];
    return 0;
  };
  const ranks = ['高牌','一对','两对','三条','顺子','同花','葫芦','四条','同花顺'];
  const reasons = [
    ['高牌','次高牌','第三张','第四张','第五张'],['对子','第一踢脚','第二踢脚','第三踢脚'],
    ['大对','小对','踢脚'],['三条','第一踢脚','第二踢脚'],['顶张'],
    ['高牌','次高牌','第三张','第四张','第五张'],['三条','对子'],['四条','踢脚'],['顶张']
  ];
  function describe(a){
    return ranks[a[0]]+' '+a.slice(1).map(face).join('·');
  }
  function reason(a,b){
    if(!b) return '唯一有资格的玩家';
    if(a[0]!==b[0]) return ranks[a[0]]+' 胜 '+ranks[b[0]];
    const i=a.findIndex((x,i)=>x!==b[i]);
    return i<0?'同值平分':reasons[a[0]][i-1]+' '+face(a[i])+' 胜 '+face(b[i]);
  }
  function straight(values){
    let run=0;
    for(let i=14;i>=1;i--){
      run=values.includes(i===1?14:i)?run+1:0;
      if(run===5) return i+4;
    }
    return 0;
  }
  // Evaluate the best five directly from rank multiplicities and suited runs.
  function score(cards,kicker=false){
    const counts=Array(15).fill(0), suits=[[],[],[],[]];
    for(const c of cards){
      const v=c%13+2;
      counts[v]++;
      suits[Math.floor(c/13)].push(v);
    }
    const flush=suits.find(s=>s.length>=5);
    const sf=flush&&straight(flush);
    if(sf) return [8,sf];
    const all=[],trips=[],pairs=[];
    let quad=0;
    for(let v=14;v>=2;v--){
      if(counts[v]) all.push(v);
      if(counts[v]>=2) pairs.push(v);
      if(counts[v]>=3) trips.push(v);
      if(counts[v]===4) quad=v;
    }
    const rest=(exclude,n)=>all.filter(v=>!exclude.includes(v)).slice(0,n);
    if(quad) return kicker?[7,quad,...rest([quad],1)]:[7,quad];
    const other=pairs.find(v=>v!==trips[0]);
    if(trips.length&&other) return [6,trips[0],other];
    if(flush) return [5,...flush.sort((a,b)=>b-a).slice(0,5)];
    const high=straight(all);
    if(high) return [4,high];
    if(trips.length) return [3,trips[0],...rest(trips,2)];
    if(pairs.length>=2) return [2,...pairs.slice(0,2),...rest(pairs.slice(0,2),1)];
    if(pairs.length) return [1,pairs[0],...rest(pairs,3)];
    return [0,...all.slice(0,5)];
  }
  function best(cards,kicker){
    const value=score(cards,kicker);
    // Keep the strongest possible fifth card visible even when it scores zero.
    const sorted=cards.slice().sort((a,b)=>b%13-a%13);
    for(let i=sorted.length-1;i>=0&&sorted.length>5;i--){
      const smaller=sorted.filter((_,j)=>j!==i);
      if(compare(value,score(smaller,kicker))===0) sorted.splice(i,1);
    }
    return sorted;
  }
  function shuffle(deck,random){
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  const pack=()=>Array.from({length:52},(_,i)=>i);
  function check(ok){if(!ok) throw Error('牌桌数据或操作无效')}
  const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  function create(opts={},random=Math.random){
    const {n=6,bb=10,depth=100,rate=4,kicker=false,free=true,button=0,hand=1,invested=depth*bb}=opts;
    check(int(n,2,10)&&[2,10,50].includes(bb)&&[40,100,200].includes(depth)&&int(rate,3,5)
      &&typeof kicker==='boolean'&&typeof free==='boolean'&&int(button,0,n-1)&&int(hand,1,1e7)&&int(invested,1,1e12));
    const stacks=opts.stacks?.slice()??Array(n).fill(bb*depth);
    const deck=opts.deck?.slice()??shuffle(pack(),random);
    check(Array.isArray(stacks)&&stacks.length===n&&stacks.every(x=>int(x,1,1e12)));
    check(Array.isArray(deck)&&deck.length===52&&new Set(deck).size===52&&deck.every(x=>int(x,0,51)));
    const small=n===2?button:(button+1)%n, big=(small+1)%n;
    const players=stacks.map((stack,id)=>({id,stack,cards:[],total:0,bet:0,fold:false,acted:null,last:''}));
    const g={config:{n,bb,depth,rate,kicker,free,button,hand,invested,stacks,deck},players,small,big,
      dealer:Math.floor((n-1)/2),board:[],burn:[],cursor:0,street:0,high:bb,increment:bb,log:[],moves:[],line:[],actor:-1,result:null};
    log(g,'第 '+hand+' 手 · 按钮 '+names[button]+' · 翻牌前');
    for(const [i,blind,type] of [[small,bb/2,'小盲'],[big,bb,'大盲']]){
      const p=players[i];
      put(p,Math.min(p.stack,blind));
      p.last=type+' '+p.bet+(p.stack?'':' 全下');
      log(g,names[i]+' '+p.last);
    }
    for(let r=0;r<2;r++) for(let j=1;j<=n;j++) players[(button+j)%n].cards.push(deck[g.cursor++]);
    seek(g,big);
    return g;
  }
  function log(g,msg){g.log.push(msg)}
  function put(p,x){p.stack-=x;p.bet+=x;p.total+=x}
  function alive(g){return g.players.filter(p=>!p.fold)}
  function seek(g,after){
    const live=alive(g), able=live.filter(p=>p.stack>0);
    g.actor=-1;
    if(live.length>1){
      // A short blind still sets the big blind bring-in except in a dry side pot.
      if(able.length===1) g.high=Math.max(...live.map(p=>p.bet));
      for(let j=1;j<=g.players.length;j++){
        const p=g.players[(after+j)%g.players.length];
        if(!p.fold&&p.stack&&(p.bet<g.high||(able.length>1&&p.acted===null))){
          g.actor=p.id;
          return;
        }
      }
    }
    const [first,second]=g.players.slice().sort((a,b)=>b.bet-a.bet);
    const refund=first.bet-second.bet;
    if(refund>0){
      put(first,-refund);
      log(g,names[first.id]+' 收回无人跟注的 '+refund);
    }
    if(live.length===1||g.street===3) settle(g);
  }
  function legal(g){
    if(g.actor<0) return null;
    const p=g.players[g.actor], max=p.stack+p.bet,call=Math.min(p.stack,g.high-p.bet);
    const min=g.high+g.increment;
    // Facing several short all-ins reopens only on a cumulative full increase.
    const reopened=p.acted===null||g.high-p.acted>=g.increment;
    const raise=reopened&&max>g.high&&alive(g).some(q=>q!==p&&q.stack>0);
    return {max,min,call,raise,reopened};
  }
  function play(g,type,to){
    const l=legal(g);
    check(l&&['fold','call','raise'].includes(type));
    const p=g.players[g.actor],before=pot(g),high=g.high;
    if(type==='fold'){
      p.fold=true;
      p.last='弃牌';
    }else if(type==='call'){
      put(p,l.call);
      p.last=l.call?(p.stack?'跟注 ':'全下跟注 ')+l.call:'过牌';
    }else{
      check(l.raise&&int(to,Math.min(l.min,l.max),l.max));
      const diff=to-g.high,open=!g.high;
      put(p,to-p.bet);
      p.last=(p.stack?'':'全下')+(open?'下注 ':'加到 ')+to;
      if(diff>=g.increment) g.increment=diff;
      else p.last+=' · 不足额';
      g.high=to;
    }
    p.acted=g.high;
    // Public voluntary bets only. Replaying moves rebuilds this without changing saved games.
    if(type==='raise'||(type==='call'&&l.call)){
      const raise=type==='raise';
      g.line.push({id:p.id,street:g.street,raise,to:p.bet,
        pressure:raise?(to-high)/(before+l.call):l.call/before});
    }
    log(g,names[p.id]+' '+p.last);
    g.moves.push(type==='raise'?to:type);
    seek(g,p.id);
    return g;
  }
  function advance(g){
    check(g.actor===-1&&!g.result&&g.street<3);
    g.moves.push('deal');
    g.street++;
    g.high=0;
    g.increment=g.config.bb;
    for(const p of g.players){
      p.bet=0;p.acted=null;
      if(!p.fold) p.last=p.stack?'':'全下';
    }
    const draw=()=>g.config.deck[g.cursor++];
    g.burn.push(draw());
    const cards=Array.from({length:g.street===1?3:1},draw);
    g.board.push(...cards);
    log(g,'烧 1 张 · '+streets[g.street]+' '+cards.map(label).join(' '));
    seek(g,g.config.button);
    return g;
  }
  function settle(g){
    const {kicker,free,rate,bb,n}=g.config,live=alive(g);
    const show=live.length>1, gross=pot(g);
    const fee=free&&!g.board.length?0:Math.min(5*bb,Math.floor(gross*rate/100));
    if(show) for(const p of live){
      const cards=p.cards.concat(g.board);
      p.value=score(cards,kicker);
      p.best=best(cards,kicker);
      log(g,names[p.id]+' 亮牌 '+p.cards.map(label).join(' ')+' · '+describe(p.value));
    }
    // Folded contributions count at every level but never qualify for awards.
    const levels=[...new Set(live.map(p=>p.total))].sort((a,b)=>a-b);
    const pots=[];
    let prev=0,used=0,charged=0;
    for(const level of levels){
      const eligible=live.filter(p=>p.total>=level);
      const amount=level===levels.at(-1)?gross-used:sum(g.players.map(p=>Math.max(0,Math.min(level,p.total)-prev)));
      prev=level;
      if(!amount) continue;
      used+=amount;
      const cut=Math.floor(fee*used/gross)-charged;
      charged+=cut;
      if(show) eligible.sort((a,b)=>compare(b.value,a.value));
      const top=eligible[0];
      const winners=eligible.filter(p=>!show||compare(top.value,p.value)===0);
      const order=p=>(p.id-g.dealer-1+n)%n;
      winners.sort((a,b)=>order(a)-order(b));
      const each=Math.floor((amount-cut)/winners.length),odd=(amount-cut)%winners.length;
      const shares=winners.map((p,i)=>{
        const chips=each+Number(i<odd);
        p.stack+=chips;
        return {id:p.id,chips,extra:i<odd};
      });
      const why=!show?'其余玩家弃牌':describe(top.value)+' · '+reason(top.value,eligible[1]?.value);
      const title=pots.length?'边池 '+pots.length:'主池';
      pots.push({title,amount,cut,shares,why,eligible:eligible.map(p=>p.id)});
      log(g,title+' '+amount+' − '+cut+' · '+shares.map(s=>names[s.id]+' +'+s.chips).join('、'));
    }
    g.result={show,gross,fee,pots,delta:g.players[0].stack-g.config.stacks[0]};
  }
  function next(g,rebuy=false,random=Math.random){
    check(g.result&&(g.players[0].stack||rebuy));
    const {n,bb,depth,rate,kicker,free,button,hand,invested}=g.config;
    return create({n,bb,depth,rate,kicker,free,button:(button+1)%n,hand:hand+1,
      invested:invested+(g.players[0].stack?0:bb*depth),stacks:g.players.map(p=>p.stack||bb*depth)},random);
  }
  const record=g=>({config:g.config,moves:g.moves.slice()});
  function restore(data,limit=data.moves.length){
    check(Array.isArray(data.moves)&&int(data.moves.length,0,5000)&&int(limit,0,data.moves.length)&&Array.isArray(data.config.deck)&&Array.isArray(data.config.stacks));
    const g=create(data.config);
    for(const m of data.moves.slice(0,limit)){
      if(m==='deal') advance(g);
      else if(typeof m==='number') play(g,'raise',m);
      else play(g,m);
    }
    return g;
  }
  // Approximate starting ranges, from premiums to heads-up opens. Unlisted hands are tier 9.
  const tiers=[
    'AA KK',
    'QQ JJ AKs AKo',
    'TT 99 AQs AQo AJs KQs',
    '88 77 ATs AJo KJs KQo QJs JTs T9s',
    '66 55 A9s A8s A5s A4s ATo KTs KJo QTs QJo J9s 98s 87s',
    '44 33 22 A7s A6s A3s A2s A9o K9s K8s KTo Q9s QTo JTo T8s 97s 76s 65s',
    'A8o A7o A6o A5o A4o A3o A2o K7s K6s K5s K4s K3s K2s K9o Q8s Q7s Q6s Q5s Q9o J8s J7s J9o T7s T9o 98o 86s 75s 64s 54s',
    'K8o K7o K6o K5o K4o Q4s Q3s Q2s Q8o Q7o J6s J5s J8o T6s T8o 96s 97o 87o 85s 76o 74s 65o 63s 53s 43s',
    'K3o K2o Q6o Q5o Q4o J4s J3s J2s J7o J6o T5s T4s T3s T2s T7o 95s 94s 96o 84s 86o 73s 75o 64o 54o 52s 42s 32s'
  ];
  const tierOf=new Map(tiers.flatMap((row,i)=>row.split(' ').map(hand=>[hand,i])));
  const rank=c=>c%13+2,suit=c=>Math.floor(c/13);
  function tier(a,b){
    const x=rank(a),y=rank(b);
    const key=faces[Math.max(x,y)-2]+faces[Math.min(x,y)-2]+(x===y?'':suit(a)===suit(b)?'s':'o');
    return tierOf.get(key)??9;
  }
  const combos=[];
  for(let a=0;a<52;a++) for(let b=0;b<a;b++) combos.push({a,b,t:tier(a,b)});
  const profiles={
    紧凶:{width:0,attack:.82,bluff:.26,margin:.02},
    谨慎:{width:-1,attack:.54,bluff:.09,margin:.055},
    松跟:{width:1,attack:.37,bluff:.08,margin:-.035},
    主动:{width:0,attack:.93,bluff:.44,margin:0},
    多变:{width:1,attack:.68,bluff:.52,margin:.01}
  };
  // Distance from the button in postflop action order. The button acts last even heads-up.
  const position=(g,id)=>(id-g.config.button+g.config.n-1)%g.config.n;
  function openTier(g,id){
    if(g.config.n===2) return 8;
    if(id===g.small) return 6;
    return Math.max(3,7-g.config.n+position(g,id));
  }

  // A raiser's range narrows with repeated raises and large commitments. A blind
  // who checked for free has supplied no information about their starting hand.
  function rangeFor(g,q,pool,pre){
    const last=pre.findLastIndex(m=>m.id===q.id);
    const post=g.line.findLast(m=>m.street&&m.id===q.id);
    let limit=9;
    if(last>=0){
      const action=pre[last],raises=pre.slice(0,last+1).filter(m=>m.raise).length;
      const size=action.to/g.config.bb;
      if(raises>=3||size>=25) limit=1;
      else if(raises===2||size>=8) limit=action.raise?2:3;
      else if(raises) limit=action.raise?openTier(g,q.id):q.id===g.big?7:5;
      else limit=8;
      if(action.to===q.total&&!q.stack&&size<=8) limit=Math.max(limit,5);
    }
    const target=limit===9?pool:pool.filter(h=>h.t<=limit);
    const board=post?g.board.slice(0,post.street+2):null;
    return {target,post,board};
  }
  // Weight the last action on the board as it looked THEN, so later cards
  // cannot turn a missed draw into an implausible call on an earlier street.
  function likelihood(range,h,kicker){
    const {post,board}=range;
    if(!post) return 1;
    const cards=[h.a,h.b],value=score(board.concat(cards),kicker);
    const pair=cards.some(c=>rank(c)===value[1]);
    if(value[0]>=2&&(pair||value[0]>=4||cards.some(c=>rank(c)===value[2]))) return 1;
    const aggressive=post.raise&&post.pressure>=.55;
    if(value[0]===1&&pair) return value[1]>=Math.max(...board.map(rank)) ? 0.85 : aggressive ? 0.22 : .55;
    if(board.length<5&&drawInfo(cards,board).draw) return aggressive ? 0.48 : .72;
    return aggressive ? 0.055 : post.raise ? 0.22 : .12;
  }
  function sample(range,pool,used,random,kicker){
    // Keep some off-range hands for bluffs. Bound retries even with a constant test RNG.
    const options=random()<.94&&range.target.length?range.target:pool;
    let fallback;
    for(let i=0;i<18;i++){
      const h=options[Math.floor(random()*options.length)];
      if(used[h.a]||used[h.b]) continue;
      fallback=h;
      if(!range.post||random()<likelihood(range,h,kicker)) return h;
    }
    return fallback||options.find(h=>!used[h.a]&&!used[h.b])||pool.find(h=>!used[h.a]&&!used[h.b]);
  }

  function estimate(g,p,rivals,call,random,trials){
    const {kicker,bb,rate}=g.config;
    const used=Array(52).fill(false);
    for(const c of p.cards.concat(g.board)) used[c]=true;
    const pool=combos.filter(h=>!used[h.a]&&!used[h.b]);
    const pre=g.line.filter(m=>!m.street);
    const ranges=rivals.map(q=>rangeFor(g,q,pool,pre));
    // Only count chips we can contest. A short all-in can win the main pot
    // without beating us in a side pot. Folded money still contributes.
    const cap=p.total+call,levels=[...new Set([cap,...rivals.filter(q=>!q.stack&&q.total<cap).map(q=>q.total)])].sort((a,b)=>a-b);
    let prev=0;
    const pots=levels.map(level=>{
      const amount=sum(g.players.map(q=>Math.max(0,Math.min(level,q.total+(q===p?call:0))-prev)));
      prev=level;
      return {amount,opponents:rivals.flatMap((q,i)=>q.total+q.stack>=level?[i]:[])};
    });
    const gross=pot(g)+call,fee=Math.min(5*bb,Math.floor(gross*rate/100));
    const payable=sum(pots.map(t=>t.amount));
    const price=call?call/(payable*(1-fee/gross)):0;
    // On a heads-up river, enumerate all 990 unseen pairs instead of guessing.
    if(g.street===3&&rivals.length===1){
      const hero=score(g.board.concat(p.cards),kicker),range=ranges[0];
      const main=new Set(range.target);
      let won=0,total=0;
      for(const h of pool){
        const weight=likelihood(range,h,kicker)*(.06/pool.length+(main.has(h) ? 0.94/main.size : 0));
        const diff=compare(hero,score(g.board.concat(h.a,h.b),kicker));
        total+=weight;
        won+=weight*(diff>0?1 : diff===0 ? 0.5 : 0);
      }
      return {equity:won/total,price};
    }
    let won=0;
    for(let t=0;t<trials;t++){
      const holes=[];
      for(const range of ranges){
        const h=sample(range,pool,used,random,kicker);
        holes.push(h);
        used[h.a]=used[h.b]=true;
      }
      const board=g.board.slice();
      if(board.length<5){
        const remaining=pack().filter(c=>!used[c]);
        while(board.length<5){
          const i=Math.floor(random()*remaining.length);
          board.push(remaining[i]);
          remaining[i]=remaining[remaining.length-1];
          remaining.pop();
        }
      }
      const hero=score(board.concat(p.cards),kicker);
      const diffs=holes.map(h=>compare(hero,score(board.concat(h.a,h.b),kicker)));
      for(const {amount,opponents} of pots){
        if(opponents.every(i=>diffs[i]>=0)) won+=amount/(1+opponents.filter(i=>!diffs[i]).length);
      }
      for(const h of holes) used[h.a]=used[h.b]=false;
    }
    return {equity:won/(payable*trials),price};
  }

  function drawInfo(cards,board){
    const suits=[0,0,0,0],values=new Set(board.map(rank));
    for(const c of board) suits[suit(c)]++;
    const suited=Math.max(...suits);
    const blocker=cards.some(c=>rank(c)===14&&suits[suit(c)]>=3);
    const flush=cards.some(c=>suits[suit(c)]+cards.filter(x=>suit(x)===suit(c)).length===4);
    // Count distinct straight-completing ranks, including the wheel, requiring
    // at least one private rank. A four-straight on the board alone is no draw.
    const outs=new Set();
    let connected=false;
    for(let lo=1;lo<=10;lo++){
      const run=Array.from({length:5},(_,i)=>lo+i===1?14:lo+i);
      const missing=run.filter(v=>!values.has(v));
      if(missing.length<=2) connected=true;
      const left=missing.filter(v=>!cards.some(c=>rank(c)===v));
      if(missing.length>1&&left.length===1) outs.add(left[0]);
    }
    return {blocker,draw:board.length<5&&(flush||outs.size>=2),
      wet:connected||suited>=2,monotone:suited===board.length||suited>=4};
  }
  function preflop(ctx){
    const {g,p,l,rivals,profile,random,raiseTo,effective}=ctx;
    const bb=g.config.bb,t=tier(...p.cards),big=p.id===g.big;
    const raises=g.line.filter(m=>m.raise),last=raises.at(-1);
    const limit=Math.min(8,openTier(g,p.id)+profile.width);
    const depth=effective/bb;
    if(!last&&l.raise){
      const limpers=g.line.length,first=!limpers;
      const open=t<=limit&&(t<=6||g.config.n===2);
      const isolationLimit=(big?6+profile.width:limit)-Math.min(3,limpers);
      const isolate=!first&&t<=Math.max(2,isolationLimit)&&(t<=2||random()<profile.attack);
      if(first&&open||isolate){
        if(depth<=10&&t<=4) return raiseTo(effective);
        const base=p.id===g.small&&g.config.n>2?3:depth<55||g.config.n===2?2.25:2.5;
        return raiseTo((base+limpers)*bb);
      }
      if(big||!first&&t<=limit+(p.id===g.small?1:0)) return ['call'];
      if(profile===profiles.松跟&&t<=limit+1&&t<9) return ['call'];
      return ['fold'];
    }
    const {equity,price}=estimate(g,p,rivals,l.call,random,ctx.trials);
    const inPosition=last&&position(g,p.id)>position(g,last.id);
    const late=last&&openTier(g,last.id)>=6;
    const headsUp=g.config.n===2;
    const value=t===0||t===1&&(raises.length===1||depth<=40||equity>.55)
      ||t===2&&raises.length===1&&late&&g.high<=4*bb;
    // Suited wheel aces block strong Ax hands and can still make a nut flush.
    const wheel=p.cards.some(c=>rank(c)===14)&&Math.min(...p.cards.map(rank))<=5&&suit(p.cards[0])===suit(p.cards[1]);
    const bluff=raises.length===1&&g.high<=3*bb&&depth>=40&&wheel&&rivals.every(q=>q.stack)&&random()<profile.bluff;
    if(l.raise&&(bluff||value&&(t===0||random()<profile.attack))){
      const callers=g.line.slice(g.line.lastIndexOf(last)+1).length;
      const multiple=raises.length>1?2.3:(inPosition?3:3.7)+callers;
      const target=g.high*multiple;
      return raiseTo(depth<=16||target>=effective*.4?effective:target);
    }
    if(t===0||!l.call) return ['call'];
    const defend=raises.length>1||g.high>=8*bb?3:big?7:Math.min(6,limit+(inPosition?1:0));
    const margin=profile.margin+(inPosition||big?0 : .035)+(raises.length>1 ? 0.025 : 0);
    const cheap=price<.15||l.call<=bb&&big;
    if(!cheap&&t>defend&&!(headsUp&&g.high<=2.5*bb&&t<=8)) return ['fold'];
    return [equity>=price+margin||t<=1&&g.high<=5*bb?'call':'fold'];
  }

  // With no bet to face, choose both a reason to bet and a fraction of the pot.
  // A check around to the last seat is a better opportunity than acting first.
  function lead(ctx,hand){
    const {g,p,profile,random,rivals}=ctx;
    const {equity,draw,wet,monotone,blocker,inPosition,initiative,spr,value}=hand;
    const {attack,bluff}=profile;
    const multi=rivals.length>1,river=g.street===3;
    const checkedTo=inPosition&&rivals.some(q=>q.acted===0);
    const checkedThrough=g.street>1&&!g.line.some(m=>m.street===g.street-1);
    const dryCbet=initiative&&g.street===1&&!wet;
    const made=value[0]>0&&p.cards.some(c=>rank(c)===value[1]||value[0]===2&&rank(c)===value[2]);
    const size=multi||monotone ? 0.4 : dryCbet ? 0.33 : wet ? 0.72 : .55;
    if(equity>=.88) return river&&!multi ? 0.9 : size;
    const advantage=equity-1/(rivals.length+1);
    const valueEdge=multi ? 0.15 : .12;
    if(advantage>=valueEdge&&random()<.38+.6*attack){
      return size;
    }
    // Thin value or protection with a vulnerable made hand. Offer a price
    // worse hands can call instead of using the same big sizing as a polar bet.
    if(made&&advantage<valueEdge&&advantage>=(river ? 0.045 : -.015)&&random()<.15+.42*attack+(checkedTo ? 0.18 : 0)) return .36;
    if(spr<.8||rivals.some(q=>!q.stack)) return 0;
    if(draw&&equity>.18&&random()<(.26+.58*attack)/(multi?1.65:1)) return size;
    if(rivals.length>2) return 0;
    const scale=multi ? 0.36 : 1;
    if(initiative&&!river){
      const frequency=(dryCbet ? 0.42 : .15)+.5*bluff+(checkedTo ? 0.08 : 0);
      return random()<scale*frequency?(wet ? 0.5 : .33) : 0;
    }
    if(checkedTo||checkedThrough){
      // After missed bets, stab more with little showdown value. On the river
      // prefer blockers to missed draws that leave opponents fewer folds.
      const frequency=river?(blocker ? 0.36 : .07)+bluff*.68 : .17+bluff*.7;
      if(equity<.46&&random()<scale*frequency) return river ? 0.62 : .42;
    }
    return 0;
  }
  function postflop(ctx){
    const {g,p,l,rivals,profile,random,raiseTo,effective,trials}=ctx;
    const {equity,price}=estimate(g,p,rivals,l.call,random,trials);
    const {draw,wet,monotone,blocker}=drawInfo(p.cards,g.board);
    const river=g.street===3,multi=rivals.length>1;
    const value=score(g.board.concat(p.cards),g.config.kicker);
    const sharedQuads=!g.config.kicker&&g.board.filter(c=>rank(c)===value[1]).length===4;
    const playsBoard=sharedQuads||river&&compare(value,score(g.board,g.config.kicker))===0;
    const inPosition=rivals.every(q=>!q.stack||position(g,q.id)<position(g,p.id));
    const prior=g.line.findLast(m=>m.raise&&m.street<g.street);
    const initiative=prior?.id===p.id&&prior.street===g.street-1;
    const afterCall=pot(g)+l.call,spr=(effective-g.high)/afterCall;
    const raised=g.line.filter(m=>m.street===g.street&&m.raise).length;
    const pressure=l.call/afterCall;
    const margin=profile.margin+(multi ? 0.035 : 0)+(!river&&!inPosition ? 0.035 : 0);
    // Never pay extra to play a universally shared board. On a faced bet,
    // compare the possible split to the actual price including the table fee.
    if(playsBoard) return [l.call&&equity<price?'fold':'call'];
    if(l.raise){
      let fraction=0;
      if(!l.call){
        fraction=lead(ctx,{equity,draw,wet,monotone,blocker,inPosition,initiative,spr,value});
      }else{
        const valueRaise=equity>=.9||equity>=(raised>1 ? 0.85 : .77)&&random()<profile.attack;
        const semi=!multi&&spr>1&&draw&&equity>.2&&raised===1&&pressure<.34&&random()<profile.bluff*.65;
        if(valueRaise||semi) fraction=multi ? 0.55 : .75;
      }
      if(fraction) return raiseTo(spr<=fraction*1.35?effective:g.high+afterCall*fraction);
    }
    const implied=draw&&!river&&spr>2&&pressure<.28 ? 0.045 : 0;
    return [l.call&&equity+implied<price+margin?'fold':'call'];
  }
  function decide(g,random=Math.random,trials=96){
    const p=g.players[g.actor],l=legal(g),rivals=alive(g).filter(q=>q!==p);
    const profile=profiles[styles[p.id]]||profiles.紧凶;
    const effective=Math.min(l.max,Math.max(...rivals.map(q=>q.bet+q.stack)));
    const raiseTo=to=>['raise',Math.min(l.max,Math.max(l.min,Math.round(Math.min(to,effective))))];
    const ctx={g,p,l,rivals,profile,random,trials,effective,raiseTo};
    return g.street?postflop(ctx):preflop(ctx);
  }
  return {create,advance,legal,play,score,best,compare,describe,reason,label,streets,names,styles,pot,decide,next,record,restore};
})();
if(typeof module!=='undefined') module.exports=Holdem;
