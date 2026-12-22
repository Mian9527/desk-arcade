'use strict';
(function(root){
  const tables={
    quick:{name:'新手快桌',size:12,burn:false,points:false,sweep:8},
    coast:{name:'青岛民间桌',size:36,burn:true,points:true,sweep:12},
    cup:{name:'青岛积分桌',size:36,burn:true,points:false,sweep:8}
  };
  const names=['你','阿礁','松子','海生','小满','冬青'];
  const places=['头科','二科','三科','四科','二落','大落'];
  const values=[4,2,0,0,-2,-4];
  const label=n=>({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王'}[n]||String(n));
  const seats=[0,1,2,3,4,5],opposite=i=>(i+3)%6,ally=(a,b)=>a%2===b%2;
  const sorted=a=>a.slice().sort((x,y)=>x-y);
  const count=(h,r)=>h.filter(x=>x===r).length;
  function describe(h){
    return [...new Set(h)].map(r=>label(r)+(count(h,r)>1?'×'+count(h,r):'')).join(' + ');
  }
  function shape(cards){
    if(!Array.isArray(cards)||!cards.length||cards.some(r=>!Number.isInteger(r)||r<3||r>17))return null;
    let base=Math.min(...cards);
    if(cards.some(r=>r!==base&&r<15))return null;
    const small=count(cards,16),big=count(cards,17),n=cards.length;
    const enough=!!(big||small||n>=({10:5,11:4,12:3,13:2,14:2,15:1}[base]||Infinity));
    return {base,small,big,n,enough,pure:enough&&cards.every(r=>r<15)};
  }
  // The ranks after substituting attached twos are base ... base, small ... small, big ... big.
  function beats(a,b){
    return !!a&&!!b&&a.n===b.n&&!b.big&&a.big>=b.small&&a.base>b.base;
  }
  function shuffle(deck,seed){
    let x=seed;
    for(let i=deck.length-1;i>0;i--){
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      const j=Math.floor((x/4294967296)*(i+1));
      [deck[j],deck[i]]=[deck[i],deck[j]];
    }
    return deck;
  }
  function deal(mode,seed){
    const deck=[],hands=seats.map(()=>[]);
    for(let r=3;r<=17;r++){
      let number=mode==='quick'?(r<10?4:r<15?6:r===15?10:2):r<16?16:4;
      if(mode==='coast'&&r<=4){
        for(const h of hands)h.push(r);
        number-=6;
      }
      deck.push(...Array(number).fill(r));
    }
    shuffle(deck,seed).forEach((r,i)=>hands[i%6].push(r));
    return hands.map(sorted);
  }
  function tribute(hands,debts){
    // Set received cards aside to prevent passing them straight on.
    const received=seats.map(()=>[]),report=[];
    for(const {from,to,type} of debts){
      const card=hands[from].at(-1)>=15?hands[from].pop():0;
      if(card)received[to].push(card);
      let back=0;
      if(card&&type==='落'){
        const r=hands[to].find(v=>v>=5&&v<=14&&hands[from].includes(v));
        if(r){
          back=r;
          hands[to].splice(hands[to].indexOf(r),1);
          received[from].push(r);
        }
      }
      report.push({from,to,type,card,back});
    }
    hands.forEach((h,i)=>{hands[i]=sorted(h.concat(received[i]))});
    return report;
  }
  function score(order,mode){
    const net=order.reduce((n,p,i)=>n+(p%2===0?values[i]:0),0);
    const sweep=order.slice(0,3).every(i=>ally(i,order[0]));
    const amount=sweep?tables[mode].sweep:Math.abs(net);
    return {net,sweep,earned:[net>0?amount:0,net<0?amount:0]};
  }
  function start(mode='quick',seed=Math.floor(Math.random()*4294967296),limit=1,previous=null){
    if(!Object.hasOwn(tables,mode)||![1,3,6].includes(limit)||!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('桌号有误');
    const hands=deal(mode,seed);
    const orders=previous?previous.orders.concat([previous.result.order]):[];
    const payments=tribute(hands,previous?previous.result.debts:[]);
    const turn=previous?previous.result.order[5]:0;
    return {mode,seed,limit,orders,payments,hands,turn,top:null,queue:[],passed:[],waited:false,
      open:seats.map(()=>false),lost:seats.map(()=>false),chance:-1,burning:null,
      out:[],bottom:[],debts:[],result:null,log:[names[turn]+'先行'],actions:[],
      past:previous?previous.past.concat([[previous.seed,previous.actions]]):[]};
  }
  function next(s,seed){
    if(!s.result||s.orders.length+1>=s.limit)throw Error('不能续局');
    return start(s.mode,seed,s.limit,s);
  }
  function total(s){
    const t=[0,0];
    for(const o of s.orders.concat(s.result?[s.result.order]:[])){
      const {earned}=score(o,s.mode);
      t[0]+=earned[0];t[1]+=earned[1];
    }
    return t;
  }
  const live=(s,i)=>!s.out.includes(i)&&!s.bottom.includes(i);
  const melee=s=>s.out.length+s.bottom.length>=2;
  const around=(s,p)=>[1,2,3,4,5].map(i=>(p+i)%6).filter(i=>live(s,i));
  const duel=s=>s.top&&!melee(s)&&shape(s.top.cards).enough&&live(s,opposite(s.top.seat));
  const fireTurn=s=>!!duel(s)&&s.turn!==opposite(s.top.seat)&&live(s,opposite(s.turn));
  function replies(s){
    const p=s.top.seat,other=opposite(p),all=around(s,p);
    if(melee(s))return all;
    const can=all.filter(i=>!s.passed.includes(i));
    if(!duel(s))return can;
    const special=can.filter(i=>i!==other&&(!live(s,opposite(i))||
      (tables[s.mode].burn&&live(s,p)&&(s.mode!=='coast'||s.open[i]))));
    return special.sort((a,b)=>Number(ally(b,p))-Number(ally(a,p))).concat(other);
  }
  function canWait(s){
    return !!s.top&&!s.waited&&!melee(s)&&!shape(s.top.cards).enough&&
      s.turn===opposite(s.top.seat)&&s.queue.length>0;
  }
  function remove(h,cards){
    const left=h.slice();
    for(const c of cards){
      const j=left.indexOf(c);
      if(j<0)return null;
      left.splice(j,1);
    }
    return left;
  }
  function canFinish(left,coast){
    // Each remaining group needs a joker except the final one. Twos can join any group.
    const groups=new Set(left.filter(r=>r<15));
    const bare=groups.size||Number(left.includes(15));
    const extra=coast&&left.includes(15)&&groups.size===1&&groups.has(3);
    return bare+Number(extra)<=1+left.filter(r=>r>=16).length;
  }
  function problem(s,cards){
    if(s.result)return '本局已结束';
    const a=shape(cards);
    if(!a)return cards?.length?'只出同点数，另可贴 2 或挂王':'先点手牌选张数';
    const left=remove(s.hands[s.turn],cards);
    if(!left)return '没有这些手牌';
    const coast=s.mode==='coast';
    if(coast&&a.base===3&&(left.length||cards.some(r=>r!==3)))return '所有 3 留到最后单独走';
    if(coast&&a.base===4&&left.includes(4))return '4 要一次出齐';
    if(s.top){
      const b=shape(s.top.cards);
      if(a.n!==b.n)return '跟牌需要 '+b.n+' 张';
      if(!beats(a,b))return b.big?'含大王，无法再压':a.big<b.small?'要用足够的大王压小王':'主体点数要更大';
    }
    if(fireTurn(s)||(s.burning&&s.burning.seat===s.turn)){
      if(!fireTurn(s)&&left.length&&!a.big&&!a.small)return '烧牌中途每手都要挂王';
      if(!canFinish(left,coast))return '余牌的王不够一路烧完';
    }
    return '';
  }
  function moves(s){
    if(s.result)return [];
    const h=s.hands[s.turn],counts=Array(18).fill(0),list=[];
    for(const r of h)counts[r]++;
    const n=s.top?.cards.length;
    if(s.top?.cards.includes(17))return [];
    // Pick the lowest physical rank once, then fill higher slots with 2 and jokers.
    for(let base=3;base<=17;base++){
      if(!counts[base])continue;
      for(let k=1;k<=counts[base]&&(!n||k<=n);k++){
        const cards=Array(k).fill(base);
        function extend(r){
          if(r>17||(n&&cards.length===n)){
            if((!n||cards.length===n)&&!problem(s,cards))list.push(cards.slice());
            return;
          }
          const max=Math.min(counts[r],n?n-cards.length:Infinity);
          for(let i=0;i<=max;i++){
            extend(r+1);
            if(i<max)cards.push(r);
          }
          cards.length-=max;
        }
        extend(Math.max(base+1,15));
      }
    }
    return list;
  }
  function finish(s){
    const order=[...s.out,...seats.filter(i=>live(s,i)),...s.bottom.slice().reverse()];
    const debts=[];
    if(s.mode==='coast'){
      for(const type of ['闷','烧'])debts.push(...s.debts.filter(d=>d.type===type));
      seats.forEach(i=>{if(!s.open[i])debts.push({from:i,to:opposite(i),type:'点'})});
      for(const i of [0,0,1])debts.push({from:order[5-i],to:order[i],type:'落'});
    }
    s.result={order,...score(order,s.mode),debts};
    s.turn=-1;s.queue=[];s.chance=-1;
  }
  function note(s,msg){
    s.log.unshift(msg);
    if(s.log.length>80)s.log.pop();
  }
  function advance(s){
    if(s.queue.length){s.turn=s.queue.shift();return}
    const {seat:p,cards}=s.top;
    s.turn=live(s,p)?p:around(s,p)[0];
    if(s.mode==='coast'&&duel(s)&&live(s,p)&&!s.lost[p]&&!s.open[p]&&shape(cards).pure){
      s.chance=p;
      note(s,names[p]+'站住纯够级，出 4 可开点');
    }else note(s,names[s.turn]+(s.turn===p?'拿回牌权':'接风'));
    s.top=null;s.passed=[];s.waited=false;
  }
  function act(s,action){
    if(s.result)throw Error('已经结算');
    const i=s.turn;
    if(action==='pass'||action==='wait'){
      if(!s.top||action==='wait'&&!canWait(s))throw Error('现在不能过或让');
      (s.front??=[])[i]=[];
      s.actions.push(action);
      if(action==='wait'){
        s.waited=true;s.queue.push(i);s.passed.push(i);note(s,names[i]+'让牌');
      }else{
        if(!s.passed.includes(i))s.passed.push(i);
        if(!fireTurn(s))note(s,names[i]+'过');
      }
      advance(s);
      return;
    }
    const issue=problem(s,action);
    if(issue)throw Error(issue);
    const cards=sorted(action),a=shape(cards),coast=s.mode==='coast';
    (s.front??=[])[i]=cards.slice();
    s.actions.push(cards);
    const p=s.top?.seat,fire=fireTurn(s);
    if(s.burning&&s.burning.seat!==i){
      note(s,names[i]+'解烧');s.burning=null;
    }
    if(fire)s.burning={seat:i,target:p};
    if(coast&&a.base===4){
      if(s.chance===i&&cards.every(r=>r===4)){
        s.open[i]=true;note(s,names[i]+'开点成功');
      }else s.lost[i]=true;
    }
    s.chance=-1;
    s.hands[i]=remove(s.hands[i],cards);
    note(s,names[i]+(fire?' 烧 ':' 出 ')+describe(cards)+(a.enough?' · 够级':''));
    if(coast&&p!=null&&live(s,p)&&s.hands[p].every(r=>r===3)){
      s.bottom.push(p);s.debts.push({from:p,to:i,type:'闷'});
      note(s,names[p]+'被闷，记'+places[6-s.bottom.length]);
    }
    if(!s.hands[i].length){
      s.out.push(i);
      note(s,names[i]+'走'+places[s.out.length-1]);
      if(s.burning){
        s.debts.push({from:s.burning.target,to:i,type:'烧'});
        note(s,names[i]+'烧成');s.burning=null;
      }
    }
    s.top={seat:i,cards};s.waited=false;
    if(s.out.length+s.bottom.length>=5){finish(s);return}
    if(melee(s))s.passed=[];
    s.queue=coast&&a.base===3?[]:replies(s);
    advance(s);
  }
  // This projection contains only the acting player's cards and public observations.
  function view(s){
    return {mode:s.mode,turn:s.turn,hands:s.hands.map((h,i)=>i===s.turn?h.slice():Array(h.length)),
      top:s.top,queue:s.queue,passed:s.passed,waited:s.waited,open:s.open,lost:s.lost,
      out:s.out,bottom:s.bottom,chance:s.chance,burning:s.burning,result:s.result};
  }
  function ranked(v,list=moves(v)){
    const i=v.turn,h=v.hands[i],coast=v.mode==='coast',threat=around(v,i).some(p=>!ally(i,p)&&v.hands[p].length<=4);
    function weight(c){
      const a=shape(c),left=h.length-c.length;
      if(!left)return 10000;
      if(coast&&v.chance===i&&c.every(r=>r===4))return 9000;
      const whole=count(h,a.base)===count(c,a.base);
      const attached=count(c,15)*(a.base<15?1:0);
      const ready=coast&&!v.open[i]&&!v.lost[i]&&!melee(v)&&live(v,opposite(i));
      let w=c.length*4-a.base+(whole?9:0)-attached*6-(a.small*12+a.big*16);
      if(a.pure&&ready)w+=24;
      if(a.base===4&&ready)w-=65;
      if(a.enough&&whole)w+=3;
      if(left<=4||threat)w+=a.base*0.75+(a.enough?7:0);
      if(!v.top&&a.base>=15&&h.some(r=>r>4&&r<15))w-=10;
      if(!v.top&&!a.enough&&a.base<10&&whole)w+=5;
      return w;
    }
    return list.map(c=>[c,weight(c)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  }
  function choose(v,list=moves(v)){
    const best=ranked(v,list)[0],i=v.turn;
    if(!best)return 'pass';
    if(!v.top||best.length===v.hands[i].length)return best;
    const p=v.top.seat;
    if(ally(i,p)&&(!v.hands[p].length||v.hands[p].length<6||shape(v.top.cards).enough||shape(best).base>=13))return 'pass';
    if(canWait(v)&&v.hands[p].length>5&&shape(best).base>=13)return 'wait';
    if(v.mode==='coast'&&best[0]===4&&!melee(v)&&v.hands[p].length>4)return 'pass';
    return best;
  }
  function save(s){
    return JSON.stringify([1,s.mode,s.limit,s.past.concat([[s.seed,s.actions]])]);
  }
  function restore(str){
    if(typeof str!=='string'||str.length>100000)throw Error('存档有误');
    const [ver,mode,limit,rounds]=JSON.parse(str);
    if(ver!==1||!Array.isArray(rounds)||!rounds.length||rounds.length>limit)throw Error('存档有误');
    let s;
    for(const entry of rounds){
      if(!Array.isArray(entry)||!Number.isInteger(entry[0])||!Array.isArray(entry[1])||entry[1].length>1600)throw Error('牌谱有误');
      s=s?next(s,entry[0]):start(mode,entry[0],limit);
      for(const action of entry[1])act(s,action);
    }
    return s;
  }
  const api={tables,names,places,values,label,opposite,ally,describe,shape,beats,deal,tribute,score,start,next,total,
    live,melee,duel,fireTurn,canWait,problem,moves,act,view,ranked,choose,save,restore};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Gouji=api;
})(globalThis);
