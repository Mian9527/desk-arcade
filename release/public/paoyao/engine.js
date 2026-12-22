'use strict';
(function(root){
  const ranks=['3','4','5','6','7','8','9','10','J','Q','K','A','2','小','大'];
  const tables={
    river:{name:'松江 · 大三',summary:'3 大过 2，龙从 4 起。大小王合炸压四路，胜后可追雪。',min:1,depth:2,
      kings:[0,0,350,450,550,560,690,850]},
    forest:{name:'林海 · 小三',summary:'3 最小，龙从 3 起，可出多重龙。大小王合炸低于四路，胜时计雪。',min:0,depth:8,
      kings:[0,0,350,350,450,550,550,750]}
  };
  // Each 54-card pack is in suit-major order. Card 13 is the marked heart three.
  const rank=c=>c%54<52?c%54%13:c%54-39;
  const suit=c=>Math.floor(c%54/13);
  const valid=c=>Number.isInteger(c)&&c>=0&&c<108;
  const strength=(r,key)=>key==='river'&&r===0?12.5:r;
  const points=cards=>cards.reduce((v,c)=>v+([7,10].includes(rank(c))?10:rank(c)===2?5:0),0);
  function piles(cards){
    const g=ranks.map(()=>[]);
    for(const c of cards)g[rank(c)].push(c);
    return g;
  }
  function classify(cards,key){
    if(!Array.isArray(cards)||!cards.length||cards.length>27||!cards.every(valid)||new Set(cards).size!==cards.length)return null;
    const t=tables[key], n=cards.length, g=piles(cards), rs=g.flatMap((a,i)=>a.length?[i]:[]);
    const r=rs[0], hi=rs[rs.length-1];
    const move=(kind,name,power=0,width=1)=>({kind,name,power,width,high:strength(hi,key),length:rs.length,cards:cards.slice()});
    if(n===1)return move('one','单张');
    if(r>=13){
      const big=g[14].length;
      return move('king',n===4?'四王':n===3?(big===2?'两大一小':'两小一大'):['双小王','大小王','双大王'][big],t.kings[n===2?2+big:n===3?4+big:7]);
    }
    if(rs.length===1)return n===2?move('pair','对子'):move('bomb',n+' 路炸',n*100+strength(r,key));
    if(g[1].length>=2&&g[11].length===1&&rs.length===2)
      return move('yao',n===3?'小幺':n===4?'中幺':n===5?'老幺':'老老幺 · '+(n-1)+' 四',n===3?480:n===4?680:880+n);
    const w=g[r].length;
    if(r>=t.min&&hi<=11&&rs.length>=3&&hi-r+1===rs.length&&w<=t.depth&&rs.every(i=>g[i].length===w))
      return move('run',['','单龙','双龙'][w]||w+' 重龙',0,w);
    return null;
  }
  function beats(a,b){
    if(!a)return false;
    if(!b)return true;
    if(a.power||b.power)return a.power>b.power&&(b.kind!=='run'||a.power>=(b.width+2)*100);
    if(a.kind!==b.kind||a.high<=b.high)return false;
    return a.kind!=='run'||(a.width===b.width&&a.length>=b.length);
  }
  // Enumerate one representative per rank pattern. Suits are interchangeable after dealing.
  function options(hand,key,top=null){
    const g=piles(hand), t=tables[key], out=[];
    function add(cs){
      const a=classify(cs,key);
      if(beats(a,top))out.push(a);
    }
    for(let i=0;i<15;i++){
      const p=g[i];
      for(let n=1;n<=(i>=13?Math.min(1,p.length):p.length);n++)add(p.slice(0,n));
      if(i<t.min||i>9||top&&top.kind!=='run')continue;
      for(let w=1;w<=Math.min(t.depth,p.length);w++){
        const cs=[];
        for(let j=i;j<=11&&g[j].length>=w;j++){
          cs.push(...g[j].slice(0,w));
          if(j-i>=2)add(cs);
        }
      }
    }
    for(let a=0;a<=g[13].length;a++)for(let b=0;b<=g[14].length;b++)
      if(a+b>=2)add([...g[13].slice(0,a),...g[14].slice(0,b)]);
    if(g[11].length)for(let i=2;i<=g[1].length;i++)add([g[11][0],...g[1].slice(0,i)]);
    return out;
  }
  function shuffle(random=Math.random){
    const deck=Array.from({length:108},(_,i)=>i);
    for(let i=107;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function start(key='river',goal=1,deck=shuffle(),previous=null){
    if(!Object.hasOwn(tables,key)||![1,6].includes(goal)||!Array.isArray(deck)||deck.length!==108||
      !deck.every(valid)||new Set(deck).size!==108)throw Error('发牌数据有误');
    const opener=previous?(previous.order[0]??((previous.opener%2===previous.result.winner?previous.opener+2:previous.opener+1)%4)):deck.indexOf(13)%4;
    return {key,goal,deck:deck.slice(),moves:[],history:previous?[...previous.history,{deck:previous.deck,moves:previous.moves}]:[],
      hands:[0,1,2,3].map(i=>deck.filter((_,j)=>j%4===i)),score:[0,0],tally:previous?previous.tally.slice():[0,0],
      opener,turn:opener,order:[],top:null,owner:null,passed:[],pot:0,round:1,log:[],locked:null,result:null};
  }
  function next(s,deck){
    if(!s.result||Math.max(...s.tally)>=s.goal)throw Error('无法续局');
    return start(s.key,s.goal,deck,s);
  }
  function adjudicate(s){
    const first=s.order[0]%2;
    const flown=[0,1].find(i=>s.order.filter(p=>p%2===i).length===2);
    if(!s.locked){
      const full=s.score.findIndex(n=>n>=140);
      if(full>=0)s.locked={winner:full,reason:'抓满 140'};
      else if(s.score[first]>=90)s.locked={winner:first,reason:'头游扛旗'};
      else if(flown!==undefined)s.locked={winner:flown,reason:'双飞出清'};
      else return;
    }
    const {winner,reason}=s.locked, loser=s.score[1-winner];
    if(s.key==='river'&&loser<25&&flown===undefined)return;
    const award=loser===0?4:loser<25?2:1;
    s.tally[winner]+=award;
    s.result={winner,reason,award,grade:award===4?'大雪':award===2?'小雪':'平胜'};
  }
  function play(s,cards){
    if(s.result||!Array.isArray(cards))return false;
    const p=s.turn,h=s.hands[p],a=classify(cards,s.key);
    if(!cards.length){
      if(!s.top)return false;
      s.passed.push(p);
    }else{
      if(!beats(a,s.top)||!cards.every(c=>h.includes(c)))return false;
      s.hands[p]=h.filter(c=>!cards.includes(c));
      s.top=a;s.owner=p;s.passed=[];s.pot+=points(cards);
      if(!s.hands[p].length)s.order.push(p);
    }
    (s.front??=[])[p]=cards.slice();
    s.moves.push(cards.slice());
    const event={p,a,round:s.round};
    s.log.push(event);
    adjudicate(s);
    if(s.result)return true;
    const active=s.hands.map((hand,i)=>hand.length?i:-1).filter(i=>i>=0);
    if(active.every(i=>i===s.owner||s.passed.includes(i))){
      const q=s.owner;
      s.score[q%2]+=s.pot;
      s.turn=s.hands[q].length?q:(q+2)%4;
      event.take={p:q,points:s.pot,lead:s.turn};
      s.pot=0;s.owner=null;s.top=null;s.passed=[];s.round++;
      adjudicate(s);
    }else{
      do{s.turn=(s.turn+1)%4}while(!s.hands[s.turn].length);
    }
    return true;
  }
  // The advisor only receives a private hand and public table data.
  function view(s){
    return {key:s.key,p:s.turn,hand:s.hands[s.turn].slice(),counts:s.hands.map(h=>h.length),
      top:s.top,owner:s.owner,pot:s.pot,score:s.score.slice(),first:s.order[0],locked:s.locked};
  }
  function advise(v){
    const {hand,key,p,top,owner,pot,counts,first,score}=v;
    const ally=(p+2)%4, team=p%2, rival=1-team;
    const pool=options(hand,key,top),g=piles(hand);
    const threat=[counts[rival],counts[rival+2]].some(n=>n>0&&n<=3);
    const target=i=>v.locked?(v.locked.winner===i?Infinity:25):first%2===i?90:140;
    const urgent=threat||pot>0&&(pot+score[team]>=target(team)||pot+score[rival]>=target(rival));
    function cost(m){
      const left=hand.length-m.cards.length;
      if(!left)return -1000;
      const used=piles(m.cards);
      let cut=0;
      for(let r=0;r<13;r++)if(used[r].length&&used[r].length<g[r].length)
        cut+=g[r].length>=3?8:1.8;
      if(g[1].length>=2&&g[11].length&&m.kind!=='yao'&&(used[1].length||used[11].length===g[11].length))cut+=8;
      if(m.kind==='one'&&m.high>=13&&g[13].length+g[14].length>=2)cut+=7;
      const power=m.power?8+m.power/65:m.high*.35;
      const feed=!top&&counts[ally]===m.cards.length?-6:0;
      const block=threat&&!top&&counts[(p+1)%4]===m.cards.length?6:0;
      const close=left<=6&&classify(hand.filter(c=>!m.cards.includes(c)),key)?-14:0;
      return cut+power+feed+block+close-m.cards.length*(top?0.7:2.2)+points(m.cards)*.09;
    }
    const sorted=pool.map(m=>({m,c:cost(m)})).sort((a,b)=>a.c-b.c);
    const moves=sorted.map(o=>o.m),best=moves[0];
    let pass=false,why='先走整组，留住幺和炸弹';
    if(!best){pass=true;why='没有能压过的牌'}
    else if(best.cards.length===hand.length)why='一次走完手牌';
    else if(top&&owner===ally){pass=true;why='让搭档收牌或接风'}
    else if(top&&!urgent&&pot<10&&sorted[0].c>6&&hand.length>6){pass=true;why='桌分少，留大牌等下一手'}
    else if(top)why=urgent?'守住关键一轮':pot?'争这一轮的 '+pot+' 分':'争回领出权';
    return {moves,pass,why};
  }
  // Persist the deal and legal actions, reconstruct every derived field on restore.
  function save(s){
    return JSON.stringify({v:1,key:s.key,goal:s.goal,deals:[...s.history,{deck:s.deck,moves:s.moves}]});
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>80000)return null;
      const {v,key,goal,deals}=JSON.parse(raw);
      if(v!==1||typeof key!=='string'||![1,6].includes(goal)||!Array.isArray(deals)||!deals.length||deals.length>goal*2-1)return null;
      let s=null;
      for(const {deck,moves} of deals){
        if(!Array.isArray(deck)||!Array.isArray(moves)||moves.length>432)return null;
        s=s?next(s,deck):start(key,goal,deck);
        for(const cs of moves)if(!play(s,cs))return null;
      }
      return s;
    }catch{return null}
  }
  const api={tables,ranks,rank,suit,points,strength,classify,beats,options,shuffle,start,next,play,view,advise,save,restore};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Paoyao=api;
})(globalThis);
