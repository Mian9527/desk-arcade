'use strict';
// Each physical card has a stable ID. Copies are 54 apart.
const Tractor = (() => {
  const tables = [
    {decks:1,name:'四十分',detail:'固定双抠。零分庄升 2，未上台庄升 1。闲到 80 升 1，100 起升 2。'},
    {decks:1,name:'二十分一档',detail:'固定双抠。每 20 分一档，零分庄升 3，闲从 60 起升级。'},
    {decks:2,name:'连对加倍',detail:'单抠 ×2，对抠 ×4，连对 ×4 倍对数。闲最多升 6。'},
    {decks:2,name:'四人竞赛选规',detail:'单 ×2，对 ×4，二连对 ×6，每延长一对再加 2。甩牌至少 ×3。'},
    {decks:3,name:'百二封顶抠',detail:'按最大组合张数翻倍，单 ×2，对 ×4，三同 ×8，二连对 ×16，最高 ×64。两同王即可叫无主。'},
    {decks:3,name:'四人竞赛选规',detail:'单 ×2，对 ×3，三同 ×4，二连对 ×5、二连刻 ×6，续对加 1、续刻加 2。甩牌至少 ×3。三同王叫无主。'},
    {decks:3,name:'华府选规',detail:'单 ×2，对 ×4，三同及连组 ×8。单对有对跟对，无对可保三同。三同王叫无主，闲最多升 3。'}
  ];
  const suits = ['♠','♥','♣','♦','主'];
  const face = n => n%54;
  const rank = n => face(n)>=52 ? face(n)-37 : face(n)%13+2;
  const suit = n => Math.floor(face(n)/13);
  const pip = r => ({11:'J',12:'Q',13:'K',14:'A',15:'小王',16:'大王',17:'通关'})[r]||String(r);
  const name = c => (suit(c)<4?suits[suit(c)]:'')+pip(rank(c));
  const points = a => a.reduce((t,c)=>t+({5:5,10:10,13:10}[rank(c)]||0),0);
  const lane = (s,c) => rank(c)===s.level||suit(c)===s.trump ? 4 : suit(c);
  function power(s,c){
    const r=rank(c);
    if(r>=15) return r+(s.trump===4 ? -1 : 0);
    if(r===s.level) return suit(c)===s.trump ? 14 : 13;
    return r-2-(r>s.level?1:0)+1;
  }
  function sort(s,a,byRank=false){
    return a.slice().sort((x,y)=>(byRank? rank(y)-rank(x) : lane(s,y)-lane(s,x)||power(s,y)-power(s,x))||face(y)-face(x)||x-y);
  }
  const without = (a,b)=>a.filter(c=>!b.includes(c));
  const group = a => Object.values(Object.groupBy(a,face));
  const oneLane = (s,a)=>a.length>0&&a.every(c=>lane(s,c)===lane(s,a[0]));
  const takeLane = (s,a,l)=>a.filter(c=>lane(s,c)===l);
  // Same-strength vice level cards are alternative steps, never adjacent to each other.
  function runs(s,a,w,len){
    const rows=group(a).filter(g=>g.length>=w);
    const out=[];
    function visit(cards,p,k){
      if(k===0){ out.push({cards,p:p-1,w,len});return; }
      for(const row of rows) if(power(s,row[0])===p) visit(cards.concat(row.slice(0,w)),p+1,k-1);
    }
    for(const row of rows) visit(row.slice(0,w),power(s,row[0])+1,len-1);
    return out;
  }
  function parts(s,a){
    const result=[];
    let left=a.slice();
    for(let w=3;w>=1;w--){
      const rows=group(left).filter(g=>g.length===w);
      const pool=rows.flat();
      for(let len=w===1?1:rows.length;len>0;len--){
        const choices=runs(s,pool.filter(c=>left.includes(c)),w,len).sort((a,b)=>b.p-a.p);
        for(const part of choices) if(part.cards.every(c=>left.includes(c))){
          result.push(part);
          left=without(left,part.cards);
        }
      }
    }
    return result;
  }
  function kind({w,len}){
    return len>1 ? len+(w===3?'连刻':'连对') : ['','单张','对子','三同'][w];
  }
  function describe(s,a){
    if(!oneLane(s,a))return '混垫';
    const ps=parts(s,a);
    return ps.length===1?kind(ps[0]):'甩牌 · '+ps.map(kind).join('＋');
  }

  // Fill the lead's components in order. For a broken train demand the
  // longest available sections, then matching sets, pairs, finally fillers.
  // Each choice consumes physical copies before the next obligation.
  function follow(s,pool,lead,cost,selected){
    const used=[];
    function choose(w,n,protect=false){
      let choices=runs(s,pool,w,n);
      if(protect)choices=choices.filter(x=>pool.filter(c=>face(c)===face(x.cards[0])).length===2);
      if(!choices.length)return false;
      if(selected){
        choices=choices.filter(x=>x.cards.every(c=>selected.includes(c)));
        if(!choices.length)return kind({w,len:n});
      }
      const pick=choices.sort((a,b)=>cost(a.cards)-cost(b.cards))[0].cards;
      used.push(...pick);
      pool=without(pool,pick);
      return true;
    }
    let loose=0;
    for(const part of lead){
      const {w,len}=part;
      if(w===1){loose++;continue;}
      let count=w*len;
      for(let width=w;width>=2;width--){
        for(let n=len;n>=2;n--){
          while(count>=width*n){
            const got=choose(width,n);
            if(!got)break;
            if(got!==true)return got;
            count-=width*n;
          }
        }
      }
      for(let width=w;width>=2;width--){
        while(count>=width){
          const got=choose(width,1,s.table===6&&lead.length===1&&len===1&&w===2);
          if(!got)break;
          if(got!==true)return got;
          count-=width;
        }
      }
      loose+=count;
    }
    return used.concat(pool.sort((a,b)=>cost([a])-cost([b])).slice(0,loose));
  }
  function check(s,hand,cards){
    if(!Array.isArray(cards)||!cards.length||new Set(cards).size!==cards.length||!cards.every(c=>hand.includes(c)))return '请选择手中的牌';
    if(s.phase==='bury')return cards.length===s.size?'':'须埋 '+s.size+' 张底牌';
    if(s.phase!=='play')return '还未出牌';
    if(!s.trick.length)return oneLane(s,cards)?'':'领牌只能出同一门，级牌和王归主';
    const open=s.trick[0].cards,l=lane(s,open[0]);
    if(cards.length!==open.length)return '应跟 '+open.length+' 张';
    const pool=takeLane(s,hand,l);
    if(takeLane(s,cards,l).length!==Math.min(open.length,pool.length))return '须先跟足'+suits[l]+'门，共 '+Math.min(open.length,pool.length)+' 张';
    if(pool.length<=open.length||open.length===1)return '';
    // Interchangeable copies must be mapped onto the same canonical IDs.
    const canonical=group(cards).flatMap(g=>pool.filter(c=>face(c)===face(g[0])).slice(0,g.length));
    const match=follow(s,pool,parts(s,open),()=>0,canonical);
    return typeof match==='string'?'有'+match+'须先跟，试试提示':'';
  }
  // Exact shape partition for ruff and overruff. Compare largest component first.
  function strength(s,lead,cards){
    const order=lead.slice().sort((a,b)=>b.cards.length-a.cards.length||b.w-a.w);
    function fit(pool,i){
      if(i===order.length)return [];
      const {w,len}=order[i];
      for(const r of runs(s,pool,w,len).sort((a,b)=>b.p-a.p)){
        const rest=fit(without(pool,r.cards),i+1);
        if(rest)return [r.p,...rest];
      }
      return null;
    }
    return fit(cards,0);
  }
  function higher(a,b){
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i];
    return false;
  }
  function winner(s,trick=s.trick){
    const first=trick[0],l=lane(s,first.cards[0]),lead=parts(s,first.cards);
    let best=first.seat,score=null;
    for(const {seat,cards} of trick){
      if(!oneLane(s,cards))continue;
      const suit=lane(s,cards[0]);
      if(suit!==l&&suit!==4)continue;
      const fit=strength(s,lead,cards);
      if(!fit)continue;
      const next=[Number(suit===4),...fit];
      if(!score||higher(next,score)){best=seat;score=next;}
    }
    return best;
  }
  function resolveThrow(s,seat,cards){
    const lead=parts(s,cards);
    if(lead.length===1)return cards;
    const l=lane(s,cards[0]);
    for(const part of lead.sort((a,b)=>a.cards.length-b.cards.length||a.p-b.p)){
      if(s.hands.some((hand,i)=>i!==seat&&runs(s,takeLane(s,hand,l),part.w,part.len).some(r=>r.p>part.p)))return part.cards;
    }
    return cards;
  }
  function factor(s,open){
    if(s.decks===1)return 2;
    const ps=parts(s,open);
    const {w,len}=ps.slice().sort((a,b)=>b.cards.length-a.cards.length||b.w-a.w)[0];
    if(s.table===4)return 2**Math.min(6,w*len);
    if(s.table===6)return w===1?2:w===2&&len===1?4:8;
    if(s.table===2)return w===1?2:4*len;
    const x=w===1?2:s.decks===2?2+2*len:w===3?2+2*len:len===1?3:3+len;
    return Math.max(x,ps.length>1?3:0);
  }
  function score(table,total){
    const step=tables[table].decks*20;
    const win=total>=step*2;
    let up=win?Math.floor(total/step)-2:total===0?3:total<step?2:1;
    if(table===0)up=win?Number(total>=80)+Number(total>=100):total===0?2:1;
    if(table===2)up=Math.min(6,up);
    if(table===6)up=Math.min(3,up);
    return {win,up};
  }

  function deal(table=2,long=false,seed=Math.floor(Math.random()*4294967296),levels=[2,2],dealer=0,round=1){
    if(!Number.isInteger(table)||!tables[table]||typeof long!=='boolean'||!Number.isInteger(seed)||seed<0||seed>4294967295||
      !Array.isArray(levels)||levels.length!==2||!levels.every(v=>Number.isInteger(v)&&v>=2&&v<=14)||
      !Number.isInteger(dealer)||dealer<0||dealer>3||!Number.isSafeInteger(round)||round<1)throw Error('开局数据有误');
    const decks=tables[table].decks,size=decks===2?8:6;
    const pack=Array.from({length:54*decks},(_,i)=>i);
    let state=seed;
    for(let i=pack.length-1;i>0;i--){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const j=Math.floor(state/4294967296*(i+1));
      [pack[i],pack[j]]=[pack[j],pack[i]];
    }
    const bottom=pack.splice(-size);
    return {start:[table,long,seed,levels.slice(),dealer,round],actions:[],table,long,decks,size,levels:levels.slice(),dealer,round,
      level:levels[dealer%2],hands:[0,1,2,3].map(i=>pack.filter((_,k)=>k%4===i)),bottom,
      trump:4,bid:null,passes:0,turn:dealer,phase:'bid',trick:[],history:[],captured:0,flipped:null,events:[]};
  }
  function bids(s,hand){
    const options=[];
    if(s.phase!=='bid'||s.bid?.seat===s.turn)return options;
    for(const row of group(hand)){
      const c=row[0],joker=rank(c)>=15;
      if(rank(c)!==s.level&&(!joker||s.decks===1))continue;
      const min=joker?(s.table===4?2:s.decks):1;
      for(let n=min;n<=row.length;n++){
        const value=n*3+(joker?rank(c)-14:0);
        if(value>(s.bid?.value||0))options.push({key:face(c)*4+n,value,n,c:face(c),seat:s.turn,trump:suit(c)});
      }
    }
    return options;
  }
  const seats=['你','东 · 阿禾','北 · 远山','西 · 绮云'];
  const call=b=>name(b.c)+(b.n>1?' ×'+b.n:'')+(b.trump===4?' 无主':'');
  function auction(s,key){
    if(key!==null){
      const b=bids(s,s.hands[s.turn]).find(b=>b.key===key);
      if(!b)throw Error('不能这样亮主');
      s.events.push(seats[s.turn]+(s.bid?' 反 ':' 亮 ')+call(b));
      s.bid=b;s.trump=b.trump;s.passes=0;
    }else{
      s.events.push(seats[s.turn]+' 不亮');s.passes++;
    }
    s.turn=(s.turn+1)%4;
    if(s.passes<(s.bid?3:4))return;
    if(!s.bid){
      s.flipped=s.bottom.find(c=>suit(c)!==4);
      s.trump=s.flipped===undefined?4:suit(s.flipped);
      s.events.push('无人亮 · 翻底 '+(s.trump===4?'无主':name(s.flipped)));
    }else if(s.round===1)s.dealer=s.bid.seat;
    s.turn=s.dealer;
    s.hands[s.turn].push(...s.bottom);
    s.bottom=[];
    s.phase='bury';
  }
  function finish(s,last){
    const cut=last.who%2!==s.dealer%2;
    const mult=cut?factor(s,last.trick[0].cards):0;
    const base=points(s.bottom),total=s.captured+mult*base;
    const {win,up}=score(s.table,total);
    const dealer=(s.dealer+(win?1:2))%4,team=dealer%2;
    const levels=s.levels.slice();
    levels[team]+=up;
    s.result={cut,mult,base,total,win,up,team,dealer,levels,over:!s.long||levels[team]>14};
    s.phase='done';
  }
  function move(s,action){
    if(s.phase==='done')throw Error('本局已结束');
    const seat=s.turn;
    if(s.phase==='bid')auction(s,action);
    else {
      const msg=check(s,s.hands[seat],action);
      if(msg)throw Error(msg);
      const cards=s.phase==='play'&&!s.trick.length?resolveThrow(s,seat,action):action.slice();
      s.hands[seat]=without(s.hands[seat],cards);
      if(s.phase==='bury'){
        s.bottom=cards;s.phase='play';s.events.push(seats[seat]+' 已埋底');
      }else{
        const failed=action.length!==cards.length;
        (s.front??=[])[seat]=cards.slice();
        s.trick.push({seat,cards,failed});
        s.turn=(seat+1)%4;
        if(s.trick.length===4){
          const who=winner(s),value=points(s.trick.flatMap(p=>p.cards));
          if(who%2!==s.dealer%2)s.captured+=value;
          const last={who,value,trick:s.trick};
          s.history.push(last);s.trick=[];s.turn=who;
          if(!s.hands[0].length)finish(s,last);
        }
      }
    }
    s.actions.push(Array.isArray(action)?action.slice():action);
    return s;
  }
  function next(s,seed){
    if(!s.result||s.result.over)throw Error('没有下一局');
    return deal(s.table,true,seed,s.result.levels,s.result.dealer,s.round+1);
  }

  // Deliberately omit seed, stock, other hands and private actions.
  function view(s){
    const {table,decks,size,level,trump,turn,dealer,phase,bid,trick,history,captured}=s;
    return {table,decks,size,level,trump,turn,dealer,phase,bid,trick,history,captured,hand:s.hands[turn].slice()};
  }
  function suggest(s){
    const {hand,turn,trick}=s;
    const count=c=>hand.filter(k=>face(c)===face(k)).length;
    if(s.phase==='bid'){
      const options=bids(s,hand);
      const weight=b=>takeLane({...s,trump:b.trump},hand,4).length+(b.trump===4?4*s.decks:0)+b.value/5;
      const b=options.sort((a,b)=>weight(b)-weight(a))[0];
      if(!b||s.bid&&s.bid.seat%2===turn%2)return null;
      return b.key;
    }
    const cost=(c,feed=false)=>power(s,c)+Number(lane(s,c)===4)*20+(count(c)-1)*7+points([c])*(feed?-4:2);
    const sum=(a,feed=false)=>a.reduce((t,c)=>t+cost(c,feed),0);
    if(s.phase==='bury'){
      const value=c=>cost(c)+takeLane(s,hand,lane(s,c)).length;
      return hand.sort((x,y)=>value(x)-value(y)).slice(0,s.size);
    }
    if(!trick.length){
      const known=hand.concat(s.history.flatMap(row=>row.trick.flatMap(p=>p.cards)));
      const choices=[];
      for(let l=0;l<5;l++){
        const pool=takeLane(s,hand,l);
        if(!pool.length)continue;
        const sets=parts(s,pool);
        const sure=sets.filter(p=>{
          for(let i=0;i<54;i++)if(lane(s,i)===l&&power(s,i)>p.p&&s.decks-known.filter(c=>face(c)===i).length>=p.w)return false;
          return true;
        });
        if(sure.length>1&&sure.every(p=>p.w===1))return sure.flatMap(p=>p.cards);
        for(const p of sets){
          const strength=p.p+p.cards.length*5+(sure.includes(p)?10:0)-points(p.cards)*.45-(l===4&&hand.length>5?10:0);
          choices.push({cards:p.cards,strength});
        }
      }
      return choices.sort((a,b)=>b.strength-a.strength)[0].cards;
    }
    const open=trick[0].cards,l=lane(s,open[0]),n=open.length;
    const pool=takeLane(s,hand,l),lead=parts(s,open);
    const ally=winner(s)%2===turn%2;
    const dump=(a,k)=>a.slice().sort((x,y)=>cost(x,ally)-cost(y,ally)).slice(0,k);
    const candidates=[];
    if(pool.length<n)candidates.push(pool.concat(dump(without(hand,pool),n-pool.length)));
    else{
      for(const f of [a=>sum(a,ally),a=>-sum(a),()=>0])candidates.push(follow(s,pool,lead,f));
    }
    const contest=pool.length?pool:takeLane(s,hand,4);
    if(contest.length>=n){
      for(const run of runs(s,contest,lead[0].w,lead[0].len)){
        const left=without(contest,run.cards);
        candidates.push(run.cards.concat(follow(s,left,lead.slice(1),sum)));
      }
    }
    const value=a=>{
      const winning=winner(s,trick.concat({seat:turn,cards:a}))%2===turn%2;
      const reward=winning?45+points(trick.flatMap(p=>p.cards))*2:0;
      return reward-sum(a,winning)/n;
    };
    const legal=candidates.filter(a=>!check(s,hand,a));
    return legal.sort((a,b)=>value(b)-value(a))[0];
  }

  // Save only the opening parameters and the moves. Replay validates ownership,
  // calls and follow constraints and recomputes scores even after interruption.
  const encode=s=>JSON.stringify({v:1,start:s.start,moves:s.actions});
  function decode(raw){
    if(typeof raw!=='string'||raw.length>24000)throw Error('存档异常');
    const data=JSON.parse(raw);
    if(data?.v!==1||!Array.isArray(data.start)||data.start.length!==6||!Array.isArray(data.moves)||data.moves.length>200)throw Error('存档异常');
    const s=deal(...data.start);
    for(const action of data.moves)move(s,action);
    if(encode(s)!==raw)throw Error('存档不完整');
    return s;
  }
  return {tables,seats,suits,face,suit,rank,name,pip,lane,power,sort,points,parts,describe,check,winner,factor,score,deal,bids,call,move,next,view,suggest,encode,decode};
})();
if(typeof module!=='undefined')module.exports=Tractor;
