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
      dealer:Math.floor((n-1)/2),board:[],burn:[],cursor:0,street:0,high:bb,increment:bb,log:[],moves:[],actor:-1,result:null};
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
    const p=g.players[g.actor];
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
  // Roll out unseen cards only. The actual deck and opponents' holes are never sampled as information.
  function decide(g,random=Math.random,trials=70){
    const p=g.players[g.actor],{call,min,max,raise}=legal(g);
    const rivals=alive(g).length-1,known=p.cards.concat(g.board),pool=pack().filter(c=>!known.includes(c));
    let equity=0;
    for(let t=0;t<trials;t++){
      shuffle(pool,random);
      let i=5-g.board.length;
      const board=g.board.concat(pool.slice(0,i));
      const hero=score(board.concat(p.cards),g.config.kicker);
      let split=1;
      for(let j=0;j<rivals;j++){
        const diff=compare(hero,score(board.concat(pool[i++],pool[i++]),g.config.kicker));
        if(diff<0){split=0;break}
        if(!diff) split++;
      }
      if(split) equity+=1/split;
    }
    const [bias,attack,bluff]=({
      紧凶:[-.025,.71,.05],谨慎:[-.055,.4,.01],松跟:[.07,.25,.02],主动:[.015,.79,.12],多变:[0,.55,.16]
    })[styles[p.id]]||[0,.5,.05];
    const fair=1/(1+rivals),strength=equity/trials+bias+(random()-.5)*.12;
    const payable=sum(g.players.map(q=>Math.min(q.total,p.total+call)));
    const price=call/(payable+call||1);
    const steal=random()<bluff/Math.sqrt(rivals)&&call<=g.config.bb*2;
    const strong=strength>fair*1.32+(g.street?.1:.015)&&strength>price+.12;
    if(raise&&(strong&&random()<attack||steal)){
      const size=g.high+Math.floor((pot(g)+call)*(.34+random()*.6));
      return ['raise',Math.min(max,Math.max(min,size))];
    }
    return [call&&strength<price+(call>g.config.bb*4?.045:0)?'fold':'call'];
  }
  return {create,advance,legal,play,score,best,compare,describe,reason,label,streets,names,styles,pot,decide,next,record,restore};
})();
if(typeof module!=='undefined') module.exports=Holdem;
