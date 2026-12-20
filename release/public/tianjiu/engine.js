'use strict';
(function (root) {
  const rules = {
    port: {name:'港式基础', detail:'仅武尊，庄家固定 ×2。四大收结 ×2，末墩照贺。'},
    streak: {name:'港式连胜', detail:'仅武尊。庄家再胜按连续胜局 ×2 计，失庄仍 ×2。四大收结 ×2，末墩照贺。', streak:true},
    south: {name:'粤式单尊', detail:'仅武尊，双铜锤仍是文对。庄倍逐局递增。文武皆可么结，四大结 ×4，末墩免贺。', south:true},
    double: {name:'粤式双尊', detail:'加文尊，可用双高脚擒尊。庄倍逐局递增。文武皆可么结，四大结 ×4，末墩免贺。', south:true, double:true}
  };
  const tiles = [];
  function tile(name, dots, civil, rank, link) {
    tiles.push({id:tiles.length, name, dots, civil, rank, link});
  }
  const names = ['天','地','人','和','梅花','长三','板凳','斧头','红头','高脚七','铜锤六'];
  ['66','11','44','31','55','33','22','65','64','61','51'].forEach((dots,i)=>{
    for(let n=0;n<2;n++) tile(names[i],dots,true,i,i<4?i:null);
  });
  ['63','54','62','53','52','43','42','41','32','21'].forEach((dots,i)=>{
    const r=[0,0,1,1,2,2,3,4,4,5][i];
    tile(['九','八','七','大六','五','小三'][r],dots,false,r,[0,1,2,null,3,null][r]);
  });
  const deck=tiles.map(t=>t.id);
  const links=['天九','地八','人七','和五'];
  const seats=[0,1,2,3];
  function combos(hand,n,start=0) {
    if(!n)return [[]];
    const a=[];
    for(let i=start;i<=hand.length-n;i++){
      for(const rest of combos(hand,n-1,i+1))a.push([hand[i],...rest]);
    }
    return a;
  }
  function valid(ids) {
    return Array.isArray(ids)&&ids.length>0&&ids.length<=4&&new Set(ids).size===ids.length&&ids.every(i=>Number.isInteger(i)&&!!tiles[i]);
  }
  // Smaller rank wins only inside the same class. A captured civil supreme locks the trick.
  function shape(ids,rule='port') {
    if(!valid(ids))return null;
    const ts=ids.map(i=>tiles[i]), a=ts[0], n=ids.length;
    const make=(kind,name,rank=a.rank)=>({kind,name,rank,n});
    if(n===1)return make(a.civil?'文单':'武单',a.name);
    if(n===2){
      if(ids.includes(28)&&ids.includes(31))return make('武尊','武尊',0);
      if(ts.every(t=>t.civil===a.civil&&t.rank===a.rank)){
        if(a.civil&&a.rank===10&&rules[rule].double)return make('文尊','文尊',0);
        return make(a.civil?'文对':'武对','双'+a.name);
      }
    }
    if(a.link===null||ts.some(t=>t.link!==a.link))return null;
    const kind=n===2?'文武':n===4?'四大':ts.filter(t=>t.civil).length===2?'三文':'三武';
    return make(kind,(n===2?'':n===4?'四':kind)+links[a.link],a.link);
  }
  function beats(x,y) {
    if(!x||!y)return false;
    if(y.kind==='文尊')return x.kind==='文对'&&x.rank===9;
    return x.kind===y.kind&&x.rank<y.rank;
  }
  function high(table) { return table.findLast(p=>!p.down); }
  function describe(v,ids){
    const top=high(v.table);
    const count=top?.face.n||0;
    const out={open:false,down:false,reason:''};
    if(!valid(ids)||ids.some(i=>!v.hand.includes(i)))return {...out,reason:'选取手中一至四张牌'};
    const face=shape(ids,v.rule);
    if(!top)return {...out,open:!!face,face,reason:face?'领出'+face.name:'不能这样组牌，试试下方组合'};
    if(ids.length!==count)return {...out,reason:'本墩须跟 '+count+' 张'};
    if(v.hand.length===1&&!v.columns[v.seat])return {...out,down:true,reason:'前七栋未取栋，末张只能暗垫'};
    if(!beats(face,top.face))return {...out,down:true,reason:'压不过'+top.face.name+'，可暗垫'};
    return {...out,open:true,down:true,face,reason:'可明压，也可留力暗垫'};
  }
  function moves(v){
    const need=high(v.table)?.face.n;
    const result=[];
    for(const n of (need?[need]:[1,2,3,4])){
      for(const ids of combos(v.hand,n)){
        const d=describe(v,ids);
        if(d.open)result.push({ids,down:false,face:d.face});
        if(d.down)result.push({ids,down:true});
      }
    }
    return result;
  }
  function shuffled(random){
    const d=deck.slice();
    for(let i=31;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [d[i],d[j]]=[d[j],d[i]];
    }
    return d;
  }
  function check(ok){if(!ok)throw new Error('无效牌局');}
  function start({rule='port',humans=1,limit=1}={},random=Math.random,dealer=0,deal=shuffled(random)){
    check(Object.hasOwn(rules,rule)&&Number.isInteger(humans)&&seats.includes(humans-1)&&[1,4,12].includes(limit)&&seats.includes(dealer));
    const s={rule,humans,limit,dealer,repeats:0,streak:0,total:[0,0,0,0],records:[],initial:dealer};
    return begin(s,deal);
  }
  function begin(s,deal){
    check(Array.isArray(deal)&&deal.length===32&&deck.every(i=>deal.includes(i)));
    const hands=seats.map(i=>deal.slice(i*8,i*8+8));
    s.records.push({deal:deal.slice(),actions:[]});
    return Object.assign(s,{hands,turn:s.dealer,table:[],history:[],ledger:[],columns:[0,0,0,0],
      delta:[0,0,0,0],winner:null,bonus:[],round:s.records.length});
  }
  function next(s,random=Math.random,deal=shuffled(random)){
    check(s.winner!==null&&s.round<s.limit);
    s.repeats=s.winner===s.dealer?s.repeats+1:0;
    s.streak=s.winner===s.dealer?s.streak+1:1;
    s.dealer=s.winner;
    return begin(s,deal);
  }
  // AI and hints receive only this public projection plus the acting hand.
  function view(s){
    const {rule,turn:seat,dealer,streak,history,table,columns,total}=s;
    check(seats.includes(seat));
    return {rule,seat,dealer,streak,history,table,columns,total,hand:s.hands[seat].slice()};
  }
  function factor(s,closing=false){
    if(rules[s.rule].south)return 2+s.repeats;
    if(rules[s.rule].streak&&closing&&s.winner===s.dealer)return 2*(s.streak+1);
    return 2;
  }
  function award(s,seat,amount,reason,mult=1,cover=null,closing=false){
    for(const i of seats){
      if(i===seat)continue;
      const base=closing?(s.columns[i]?4-s.columns[i]:5):amount;
      if(!base)continue;
      const involved=i===s.dealer||seat===s.dealer;
      const dealerMult=involved&&!(rules[s.rule].south&&base<0&&i===s.dealer)?factor(s,closing):1;
      const from=base<0?seat:(cover??i), to=base<0?i:seat;
      const points=Math.abs(base)*dealerMult*mult;
      s.ledger.push({reason,from,to,points,base:Math.abs(base),dealerMult,mult,original:i});
      s.delta[from]-=points;
      s.delta[to]+=points;
    }
  }
  function settle(s,trick){
    const {winner:w,plays}=trick, first=plays[0], last=high(plays), f=last.face;
    const south=rules[s.rule].south;
    s.winner=w;
    s.turn=null;
    let mult=1,cover=null;
    function bonus(label,m){mult*=m;s.bonus.push(label+' ×'+m);}
    if(f.kind==='四大')bonus('四大结',south?4:2);
    // 擒尊由双高脚七收结，不能再叠加至尊本身的包尊倍数。
    if(f.kind==='武尊'||f.kind==='文尊')bonus('包尊',2);
    if(f.n===1&&(last.ids[0]===31||(south&&f.kind==='文单'&&f.rank===10)))bonus('么结',2);
    if((first.ids[0]===31&&f.n===1&&last.ids[0]===28)||
       (south&&f.n===1&&first.face.kind==='文单'&&first.face.rank===10&&f.rank===9)||
       f.kind==='擒尊'){
      cover=first.seat;
      bonus(f.kind==='擒尊'?'擒尊包分':'擒么包分',south?4:1);
    }
    if(s.columns[w]===8){
      if(!south)bonus('全取',2);
      else{
        const shown=new Set(s.history.flatMap(t=>t.plays.flatMap(p=>p.ids)));
        const seven=f.n===1&&deck.some(i=>!shown.has(i)&&beats(shape([i]),f));
        bonus(seven?'七支':'八支',seven?2:4);
      }
    }
    award(s,w,0,'收结',mult,cover,true);
    for(const i of seats)s.total[i]+=s.delta[i];
  }
  function play(s,ids,down=false){
    const v=view(s),d=describe(v,ids);
    check(typeof down==='boolean'&&(down?d.down:d.open));
    const seat=s.turn;
    let face=d.face;
    if(!down&&high(s.table)?.face.kind==='文尊')face={...face,kind:'擒尊',name:'高脚擒尊'};
    s.records.at(-1).actions.push({ids:ids.slice(),down});
    s.hands[seat]=v.hand.filter(i=>!ids.includes(i));
    s.table.push(down?{seat,down,ids:[],count:ids.length}:{seat,down,ids:ids.slice(),count:ids.length,face});
    s.turn=(seat+1)%4;
    if(s.table.length!==4)return;
    const top=high(s.table), winner=top.seat, n=ids.length, end=!s.hands[seat].length;
    const trick={plays:s.table,winner,n,extra:''};
    s.columns[winner]+=n;
    s.history.push(trick);
    s.table=[];
    s.turn=winner;
    if(!end||!rules[s.rule].south){
      if(top.face.kind.endsWith('尊')){
        trick.extra=top.face.kind==='擒尊'?'擒尊':'贺尊';
        award(s,winner,2,trick.extra);
      }else if(n===4){
        trick.extra='贺四';
        award(s,winner,4,trick.extra);
      }
    }
    if(end)settle(s,trick);
    return trick;
  }
  function encode(s){
    const {rule,humans,limit,initial,records}=s;
    return JSON.stringify({version:1,rule,humans,limit,initial,records});
  }
  // Recalculate all scores by replay. Never trust stored hands, legal moves or points.
  function decode(str){
    check(typeof str==='string'&&str.length<=30000);
    const data=JSON.parse(str);
    check(data.version===1&&Array.isArray(data.records)&&data.records.length>0&&data.records.length<=data.limit);
    const {rule,humans,limit,initial,records}=data;
    check(Object.hasOwn(rules,rule)&&seats.includes(initial)&&Number.isInteger(humans)&&Number.isInteger(limit));
    let s;
    for(const r of records){
      check(Array.isArray(r.deal)&&Array.isArray(r.actions)&&r.actions.length<=32);
      if(!s)s=start({rule,humans,limit},Math.random,initial,r.deal);
      else next(s,Math.random,r.deal);
      for(const a of r.actions){
        check(typeof a.down==='boolean');
        play(s,a.ids,a.down);
      }
    }
    return s;
  }

  function choose(v,random=Math.random){
    const legal=moves(v);
    const shown=new Set([...v.hand,...v.history.flatMap(t=>t.plays.flatMap(p=>p.ids)),...v.table.flatMap(p=>p.ids)]);
    const others=deck.filter(i=>!shown.has(i));
    const singles=new Map(v.hand.map(i=>{
      const f=shape([i]);
      const threats=others.filter(j=>beats(shape([j]),f)).length;
      return [i,threats?7/(1+threats*.5):10];
    }));
    const groups=combos(v.hand,2).filter(pair=>shape(pair,v.rule));
    let best,highest=-Infinity;
    for(const m of legal){
      const n=m.ids.length, remaining=v.hand.length-n;
      const cost=m.ids.reduce((sum,i)=>sum+singles.get(i),0);
      const broken=groups.filter(pair=>pair.filter(i=>m.ids.includes(i)).length===1);
      const split=broken.reduce((sum,pair)=>sum+(shape(pair,v.rule).kind.endsWith('尊')?8:2.6),0);
      const rest=v.hand.filter(i=>!m.ids.includes(i));
      const reserve=shape(rest,v.rule);
      let weight=-cost-split;
      if(!m.down){
        if(!remaining)return m;
        const f=m.face;
        const control=n===1?cost:n===4?15:f.kind.endsWith('尊')?14:8+2*n-f.rank*.55;
        if(!v.table.length){
          weight=control-split-0.3*cost+1.7*n;
          if(reserve)weight+=reserve.n>1?6:singles.get(rest[0])*.8;
          if(v.columns[v.seat]&&remaining>2&&n===1&&cost===10)weight-=4;
        }else{
          weight+=v.columns[v.seat]?6:12;
          weight+=n*4+v.table.length;
          if(remaining<=2||reserve)weight+=9;
        }
      }else if(reserve&&reserve.n>1)weight+=3;
      weight+=random()*1.7;
      if(weight>highest){highest=weight;best=m;}
    }
    return best;
  }
  const api={rules,tiles,deck,seats,shape,beats,high,describe,moves,view,start,next,play,choose,encode,decode,factor};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Tianjiu=api;
})(globalThis);
