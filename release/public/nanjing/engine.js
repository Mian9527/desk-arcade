'use strict';
const Nanjing = (() => {
  const tables = {
    south:{name:'跑二十', base:20, big:40, pure:60, seven:80, openKong:true, double:false, threshold:4},
    north:{name:'城北跑十', base:10, big:30, pure:50, seven:50, openKong:false, double:true, threshold:4},
    garden:{name:'进园子', base:10, big:40, pure:60, seven:60, openKong:false, double:true, threshold:4, pool:300}
  };
  const seats=[0,1,2,3], kinds=Array.from({length:31},(_,i)=>i);
  const names=kinds.map(t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)]:'东南西北'[t-27]+'风')
    .concat([... '中发白春夏秋冬梅兰竹菊']);
  const sorted=a=>a.slice().sort((x,y)=>x-y);
  const count=(a,t)=>a.filter(i=>i===t).length;
  function counts(hand){
    const c=Array(31).fill(0);
    for(const t of hand)c[t]++;
    return c;
  }
  function remove(a,t){
    const i=a.indexOf(t);
    if(i<0)throw Error('牌不在手中');
    a.splice(i,1);
  }
  function dealWall(seed){
    const a=Array.from({length:144},(_,i)=>i<136?i>>2:i-102);
    for(let i=143;i>0;i--){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      const j=Math.floor((seed>>>0)/4294967296*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }

  // Enumerate every grouping so a winning tile with two uses scores just once.
  function shapes(hand,melds){
    if(hand.length!==14-3*melds.length)return [];
    const c=counts(hand), out=[], runs=[], trips=[];
    if(c.some(n=>n>4)||hand.some(t=>!kinds.includes(t)))return [];
    if(!melds.length&&c.every(n=>!(n%2)))out.push({seven:1+c.filter(n=>n===4).length,trips:[],runs:[]});
    function visit(pair){
      const t=c.findIndex(n=>n>0);
      if(t<0){out.push({pair,trips:[...trips],runs:[...runs]});return}
      if(c[t]>=3){
        c[t]-=3;trips.push(t);visit(pair);trips.pop();c[t]+=3;
      }
      if(t<27&&t%9<=6&&c[t+1]&&c[t+2]){
        c[t]--;c[t+1]--;c[t+2]--;runs.push(t);
        visit(pair);
        runs.pop();c[t]++;c[t+1]++;c[t+2]++;
      }
    }
    for(const t of kinds)if(c[t]>=2){c[t]-=2;visit(t);c[t]+=2}
    return out;
  }
  const closed=(p,r)=>!p.melds.some(m=>r.openKong||m.type==='peng'||m.type==='add');
  function liability(p){
    return seats.find(i=>p.melds.filter(m=>m.from===i).length>=3)??-1;
  }
  function snap(p){
    const three=p.melds.filter(m=>m.type==='peng');
    if(three.length!==3)return false;
    const tiles=p.hand.concat(three.map(m=>m.t));
    return liability(p)>=0||tiles.every(t=>t<27&&Math.floor(t/9)===Math.floor(tiles[0]/9));
  }
  function score(p,t,r,event='hit'){
    const hand=p.hand, hard=p.flowers.length, clear=closed(p,r);
    const tiles=hand.concat(p.melds.map(m=>m.t));
    const suits=new Set(tiles.filter(x=>x<27).map(x=>Math.floor(x/9)));
    const wind=tiles.some(x=>x>=27);
    let best=null;
    const groups=event==='snap'?[{trips:[],runs:[]}]:shapes(hand,p.melds);
    for(const g of groups){
      const rows=[],soft=[];
      let big=false, factor=1;
      function add(name,value,isBig=false){rows.push([name,value]);if(isBig)big=true}
      add('成牌',r.base);
      if(g.seven)add(['','七对','豪华七对','超豪华七对','三豪华七对'][g.seven],r.seven*g.seven,true);
      else if(clear)add('门清',r.base);
      if(suits.size===1)add(wind?'混一色':'清一色',wind?r.big:r.pure,true);
      if(!g.seven&&!g.runs.length)add('对对胡',r.big,true);
      if(p.melds.length===4)add('全球独钓',r.pure,true);
      if(suits.size===2)soft.push('缺一门');
      for(const x of g.trips)if(x>=27)soft.push('风刻');
      for(const m of p.melds){
        if(m.type==='peng'){if(m.t>=27)soft.push('风碰')}
        else{
          const n=1+Number(m.t>=27)+Number(m.type==='dark');
          for(let i=0;i<n;i++)soft.push(m.t>=27?'风杠':'数杠');
        }
      }
      const gap=g.runs.some(x=>x+1===t), edge=g.runs.some(x=>(x%9===0&&x+2===t)||(x%9===6&&x===t));
      if((gap||edge)&&p.melds.some(m=>m.type==='peng'&&m.t===t))add('压绝',40,true);
      else if(g.pair===t)soft.push('独占');
      else if(gap||edge)soft.push(gap?'压档':'边枝');
      if(!big&&!clear&&hard<r.threshold)continue;
      if(!hard)add('无花果',40,true);
      if(event==='flower')add('小杠开花',20);
      if(event==='kong'){
        if(r.double)factor=2;
        else add('大杠开花',40);
      }
      if(event==='bloom')factor=4;
      add('硬花 '+hard+' × 2',hard*2);
      add('软花 '+soft.length+' × 2',soft.length*2);
      const unit=rows.reduce((n,x)=>n+x[1],0)*factor;
      if(!best||unit>best.unit)best={rows,soft,big,unit,factor,event,t};
    }
    return best;
  }

  function create(mode='south',length=1,seed=1,bonus=false){
    if(!Object.hasOwn(tables,mode)||![1,8].includes(length)||!Number.isInteger(seed)||seed<=0||seed>4294967295||typeof bonus!=='boolean')throw Error('桌规异常');
    const s={mode,length,seed,bonus,history:[],round:1,dealer:0,mult:1,points:seats.map(()=>tables[mode].pool||0),record:[]};
    start(s);
    return s;
  }
  function start(s){
    Object.assign(s,{players:seats.map(()=>({hand:[],melds:[],flowers:[],river:[],played:[]})),
      wall:dealWall(s.seed),before:s.points.slice(),turn:s.dealer,phase:'deal',pending:null,
      draw:null,log:[],ledger:[],last:null,end:null,chain:[],special:false});
    for(let j=0;j<13;j++)for(let i=0;i<4;i++){
      draw(s,(s.dealer+i)%4,true);
      if(s.end)return;
    }
    for(const p of s.players)p.hand=sorted(p.hand);
    draw(s,s.dealer);
  }
  function pay(s,from,to,value,why){
    if(from===to)return;
    const want=value*s.mult;
    const amount=tables[s.mode].pool?Math.min(want,s.points[from]):want;
    s.points[from]-=amount;s.points[to]+=amount;
    s.ledger.push({from,to,amount,want,why});
  }
  function announce(s,seat,msg){
    s.log.unshift({seat,msg});s.log.length=Math.min(s.log.length,6);
  }
  function finish(s,wins=[]){
    const big=wins.some(w=>w.big);
    const again=!wins.length||big||wins.some(w=>w.seat===s.dealer);
    const diff=s.points.map((v,i)=>v-s.before[i]);
    const dry=!!tables[s.mode].pool&&s.points.filter(n=>!n).length>=2;
    s.end={wins,diff,again,dry,over:dry||s.round===s.length,
      nextMult:s.bonus&&(again||s.special)?2:1};
    s.record.push({diff,who:wins.map(w=>w.seat)});
    s.phase='end';s.pending=null;
  }
  function settle(s,wins){
    for(const w of wins){
      const {seat,event,source}=w;
      let owner=liability(s.players[seat]);
      if(event==='rob'||(event==='kong'&&source>=0))owner=source;
      const all=event!=='hit';
      w.owner=owner;
      if(owner>=0||['flower','kong','bloom'].includes(event))s.special=true;
      const why=owner>=0?'包牌':all?'自摸':'放铳';
      if(owner>=0)pay(s,owner,seat,w.unit*(all?3:1),why);
      else if(!all)pay(s,source,seat,w.unit,why);
      else for(const i of seats)pay(s,i,seat,w.unit,why);
    }
    finish(s,wins);
  }
  function draw(s,i,dealing=false,kong=null){
    const p=s.players[i];
    let event=kong?'kong':'self', back=!!kong;
    s.turn=i;
    while(s.wall.length){
      const t=back?s.wall.pop():s.wall.shift();
      if(t<31){
        p.hand.push(t);
        if(!dealing){s.draw={t,event,source:kong?.from??-1};s.phase='play'}
        return;
      }
      p.flowers.push(t);back=true;
      announce(s,i,'补花 · '+names[t]);
      if(count(p.flowers,t)===4){
        for(const j of seats)pay(s,j,i,6,'花杠');
        event='bloom';s.special=true;
      }else if(event!=='bloom')event='flower';
      if(tables[s.mode].pool&&p.flowers.length===14){
        for(const j of seats)pay(s,j,i,s.points[j],'整铲');
        finish(s,[{seat:i,event:'sweep',source:-1,owner:-1,unit:0,rows:[],soft:[],big:true,factor:1}]);
        return;
      }
    }
    finish(s);
  }
  function kong(s,i,m){
    if(m.type==='dark')for(const j of seats)pay(s,j,i,3,'暗杠');
    else pay(s,m.from,i,6,'明杠');
    s.chain=[];
    announce(s,i,({dark:'暗杠',add:'补杠',direct:'明杠'})[m.type]+' · '+names[m.t]);
    draw(s,i,false,m);
  }
  function claimScore(s,i){
    const {from,t,rob}=s.pending,p=s.players[i];
    const w=score({...p,hand:p.hand.concat(t)},t,tables[s.mode],rob?'rob':'hit');
    return w&&{...w,seat:i,source:from};
  }
  // Ask all winners first, then the sole possible pung/kong caller.
  function advance(s){
    const q=s.pending;
    if(q.queue.length){s.turn=q.queue.shift();s.phase='win';return}
    if(q.wins.length){settle(s,q.wins);return}
    const {from,t,rob}=q;
    if(rob){
      const p=s.players[from],m=p.melds.find(x=>x.t===t&&x.type==='peng');
      remove(p.hand,t);m.type='add';s.pending=null;
      kong(s,from,m);return;
    }
    if(q.caller>=0){s.turn=q.caller;q.caller=-1;s.phase='claim';return}
    s.pending=null;
    draw(s,(from+1)%4);
  }
  function offer(s,from,t,rob){
    const q=s.pending={from,t,rob,queue:[],wins:[],caller:-1};
    s.draw=null;
    for(let j=1;j<=3;j++){
      const i=(from+j)%4;
      if(claimScore(s,i))q.queue.push(i);
      if(!rob&&count(s.players[i].hand,t)>=2)q.caller=i;
    }
    advance(s);
  }
  function actions(s){
    const p=s.players[s.turn],q=s.pending;
    if(s.phase==='end')return s.end.over?[]:['next'];
    if(s.phase==='win')return ['hu','pass'];
    if(s.phase==='claim'){
      const a=['peng','pass'];
      if(s.wall.length&&count(p.hand,q.t)===3)a.unshift('direct');
      return a;
    }
    const a=[];
    if(s.draw&&score(p,s.draw.t,tables[s.mode],s.draw.event))a.push('hu');
    for(const t of new Set(p.hand)){
      if(s.wall.length&&s.draw){
        if(count(p.hand,t)===4)a.push('dark'+t);
        if(p.melds.some(m=>m.type==='peng'&&m.t===t))a.push('add'+t);
      }
      a.push('d'+t);
    }
    return a;
  }
  function act(s,a){
    if(!actions(s).includes(a))throw Error('当前不能这样出牌');
    s.history.push(a);
    const i=s.turn,p=s.players[i],q=s.pending;
    if(a==='next'){
      if(!s.end.again)s.dealer=(s.dealer+1)%4;
      s.mult=s.end.nextMult;s.round++;
      s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0||1;
      start(s);return;
    }
    if(s.phase==='win'){
      if(a==='hu')q.wins.push(claimScore(s,i));
      advance(s);return;
    }
    if(a==='pass'){advance(s);return}
    if(a==='hu'){
      const {t,event,source}=s.draw;
      settle(s,[{...score(p,t,tables[s.mode],event),source,seat:i}]);return;
    }
    if(a==='peng'||a==='direct'){
      const {from,t}=q, instant=a==='peng'&&snap(p);
      s.players[from].river.pop();s.last=null;s.chain=[];s.pending=null;
      remove(p.hand,t);remove(p.hand,t);
      const m={from,t,type:a};p.melds.push(m);
      if(a==='direct'){remove(p.hand,t);kong(s,i,m);return}
      announce(s,i,'碰 · '+names[t]);s.phase='play';
      if(instant)settle(s,[{...score(p,t,tables[s.mode],'snap'),seat:i,source:from}]);
      return;
    }
    const t=Number(a.match(/\d+$/)[0]);
    if(a.startsWith('add')){announce(s,i,'拟补杠 · '+names[t]);offer(s,i,t,true);return}
    if(a.startsWith('dark')){
      p.hand=p.hand.filter(x=>x!==t);
      const m={t,type:'dark',from:-1};p.melds.push(m);
      kong(s,i,m);return;
    }
    remove(p.hand,t);p.hand=sorted(p.hand);p.river.push(t);p.lastOut=[t];p.played.push(t);
    s.last={from:i,t};announce(s,i,'打出 · '+names[t]);
    s.chain.push({from:i,t});if(s.chain.length>4)s.chain.shift();
    const fine=count(p.played,t)===4?i:s.chain.length===4&&s.chain.every(x=>x.t===t)?s.chain[0].from:-1;
    if(fine>=0){for(const j of seats)pay(s,fine,j,6,'四同罚');s.special=true}
    offer(s,i,t,false);
  }

  // Only the observer's concealed tiles and face-up information cross this boundary.
  function view(s,i=s.turn){
    const p=s.players[i];
    return {me:i,p,rule:tables[s.mode],visible:s.players.map(x=>({river:x.river,melds:x.melds,flowers:x.flowers})),
      offered:s.pending?.t,from:s.pending?.from,legal:i===s.turn?actions(s):[]};
  }
  function visibleCounts(v){
    const c=counts(v.p.hand);
    for(const p of v.visible){
      for(const t of p.river)c[t]++;
      for(const m of p.melds)c[m.t]+=m.type==='peng'?3:4;
    }
    return c;
  }
  function waits(v,discard){
    const hand=v.p.hand.slice(),c=visibleCounts(v);
    if(discard!==undefined)remove(hand,discard);
    const out=[];
    for(const t of kinds)if(c[t]<4){
      const w=score({...v.p,hand:hand.concat(t)},t,v.rule);
      if(w)out.push({t,left:4-c[t],unit:w.unit});
    }
    return out;
  }
  function distance(hand,opened){
    const c=counts(hand);
    let best=opened?8:6-c.reduce((n,x)=>n+(x>>1),0);
    function search(start,sets,partial,pair){
      let t=start;
      while(t<31&&!c[t])t++;
      if(t===31||sets===4){
        best=Math.min(best,8-2*sets-Math.min(4-sets,partial)-pair);
        return;
      }
      if(c[t]>=3){c[t]-=3;search(t,sets+1,partial,pair);c[t]+=3}
      if(t<27&&t%9<=6&&c[t+1]&&c[t+2]){
        c[t]--;c[t+1]--;c[t+2]--;search(t,sets+1,partial,pair);c[t]++;c[t+1]++;c[t+2]++;
      }
      if(c[t]>=2){
        c[t]-=2;
        if(!pair)search(t,sets,partial,1);
        if(partial+sets<4)search(t,sets,partial+1,pair);
        c[t]+=2;
      }
      c[t]--;
      if(t<27&&partial+sets<4)for(let j=1;j<=2;j++)if(t%9+j<=8&&c[t+j]){
        c[t+j]--;search(t,sets,partial+1,pair);c[t+j]++;
      }
      search(t,sets,partial,pair);c[t]++;
    }
    search(0,opened,0,0);return best;
  }
  function suggest(v){
    const {p,legal,offered:t,rule:r}=v,n=p.melds.length;
    if(legal.includes('hu'))return 'hu';
    const ready=p.flowers.length>=r.threshold;
    const pairs=counts(p.hand).filter(x=>x>=2).length;
    const pushTriples=pairs+n>=4;
    if(legal.includes('peng')){
      if(snap(p))return 'peng';
      if(!n&&pairs>=5)return 'pass';
      if(!ready&&!pushTriples&&closed(p,r)&&!(!r.openKong&&legal.includes('direct')))return 'pass';
      if(legal.includes('direct'))return 'direct';
      const h=p.hand.slice();remove(h,t);remove(h,t);
      return distance(h,n+1)<distance(p.hand,n)||pushTriples?'peng':'pass';
    }
    const k=legal.find(a=>/^(dark|add)/.test(a));
    if(k&&(ready||!r.openKong||!closed(p,r)||pushTriples)&&!(pairs>=5&&!n))return k;
    const seen=visibleCounts(v);
    let best=-Infinity, move;
    for(const x of new Set(p.hand)){
      const h=p.hand.slice();remove(h,x);
      const d=distance(h,n);
      let value=-100*d;
      if(!d){
        const w=waits(v,x);
        value+=w.length?Math.min(75,w.reduce((a,b)=>a+b.left*(3+b.unit/35),0)):-85;
      }
      if(h.includes(x))value-=6;
      if(x<27)for(const y of h)if(Math.floor(x/9)===Math.floor(y/9)){
        const gap=Math.abs(x-y);
        if(gap===1)value-=3;
        if(gap===2)value-=1;
      }
      value+=seen[x]+(x>=27?2:0);
      for(const u of v.visible)if(u!==v.visible[v.me]&&u.melds.length>=2){
        if(u.river.includes(x))value+=3;
        if(u.melds.filter(m=>m.from===v.me).length>=2&&seen[x]<=2)value-=9;
      }
      if(value>best){best=value;move='d'+x}
    }
    return move;
  }
  // Store the initial seed plus accepted moves only. Replay revalidates every decision.
  function save(s){
    return JSON.stringify([1,s.mode,s.length,s.initial,s.bonus,s.history]);
  }
  function newGame(mode='south',length=1,seed=1,bonus=false){
    return {...create(mode,length,seed,bonus),initial:seed};
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>30000)return null;
      const [version,mode,length,seed,bonus,history]=JSON.parse(raw);
      if(version!==1||typeof mode!=='string'||!Array.isArray(history)||history.length>2400)return null;
      const s=newGame(mode,length,seed,bonus);
      for(const a of history)act(s,a);
      return save(s)===raw?s:null;
    }catch{return null}
  }
  return {tables,names,seats,sorted,newGame,save,restore,view,suggest,waits,score,actions,act,liability,closed,snap,distance};
})();
if(typeof module!=='undefined')module.exports=Nanjing;
