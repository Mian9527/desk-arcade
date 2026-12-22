'use strict';
const ZhaoJia = (() => {
  const tables = {
    cs: {name:'长沙 · 八底', ranks:'5689TJQKA', bottom:8, max:80, noTrump:true, multi:[1,1,1]},
    xt: {name:'湘潭 · 去六', ranks:'589TJQKA', bottom:8, max:70, noTrump:false, multi:[1,2,2]},
    home: {name:'自定 · 四底', ranks:'5689TJQKA', bottom:4, max:80, noTrump:true, multi:[1,2,4]}
  };
  const suits = ['S','H','C','D'];
  const sum = cards => cards.reduce((s,c)=>s+points(c),0);
  const points = c => c[1]==='5'?5:'TK'.includes(c[1])?10:0;
  const hard = c => c[0]==='J'||'27'.includes(c[1]);
  const suit = (c,t) => hard(c)||c[0]===t?'M':c[0];
  const face = c => c.slice(0,2);
  function rank(c,t,rule) {
    if (c[0]==='J') return c[1]==='B'?15:14;
    if (hard(c)) return (c[1]==='7'?12:10)+Number(c[0]===t);
    return 10-rule.ranks.length+rule.ranks.indexOf(c[1]);
  }
  function deck(rule) {
    return ['0','1'].flatMap(i=>['JB'+i,'JS'+i,...suits.flatMap(s=>[...rule.ranks+'27'].map(r=>s+r+i))]);
  }
  function shuffle(rule,random) {
    const d=deck(rule);
    for(let i=d.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [d[i],d[j]]=[d[j],d[i]];
    }
    return d;
  }
  function groups(cards,key) {
    const map = new Map();
    for(const c of cards){
      const k=key(c);
      if(!map.has(k)) map.set(k,[]);
      map.get(k).push(c);
    }
    return [...map.values()];
  }
  const pairs = cards=>groups(cards,face).filter(p=>p.length===2);
  // Each train needs one physical pair per consecutive strength.
  // Several off-suit twos or sevens can share a strength.
  function trains(cards,t,r,limit=Infinity) {
    if(!cards.length || (t==='N' && suit(cards[0],t)==='M'))return [];
    const pool=pairs(cards), out=[];
    function extend(run,h){
      if(run.length>=4)out.push(run);
      if(run.length<limit)for(const p of pool)if(rank(p[0],t,r)===h+1)extend(run.concat(p),h+1);
    }
    for(const p of pool) extend(p,rank(p[0],t,r));
    return out;
  }
  function shape(cards,t,r){
    if(!cards.length || cards.some(c=>suit(c,t)!==suit(cards[0],t)))return '';
    if(cards.length===1)return '单张';
    if(cards.length===2)return face(cards[0])===face(cards[1])?'对子':'';
    if(cards.length%2 || pairs(cards).length*2!==cards.length)return '';
    return trains(cards,t,r).some(run=>run.length===cards.length)?'拖拉机':'';
  }
  function follow(hand,lead,t,r){
    const s=suit(lead[0],t), pool=hand.filter(c=>suit(c,t)===s), n=lead.length;
    const runs=n>=4?trains(pool,t,r,n):[];
    return {s,pool,n,need:Math.min(pool.length,n),run:Math.max(0,...runs.map(a=>a.length)),
      pair:Math.min(Math.floor(n/2),pairs(pool).length),runs};
  }
  function check(hand,cards,lead,t,r){
    if(!Array.isArray(cards)||!cards.length)return '请点选手牌';
    if(new Set(cards).size!==cards.length||cards.some(c=>!hand.includes(c)))return '手牌无效';
    if(!lead)return shape(cards,t,r)?'':'请出单张、同牌对子或同门连续对子';
    const f=follow(hand,lead,t,r);
    if(cards.length!==f.n)return '要跟 '+f.n+' 张牌';
    const used=cards.filter(c=>f.pool.includes(c));
    if(used.length!==f.need)return '须跟足首门 '+f.need+' 张';
    if(f.run&&!trains(used,t,r).some(a=>a.length===f.run))return '须跟 '+f.run/2+' 连对';
    if(pairs(used).length<f.pair)return '须带足首门 '+f.pair+' 对';
    return '';
  }
  function power(cards,lead,t,r){
    if(cards.length!==lead.length||!shape(cards,t,r))return -1;
    const s=suit(cards[0],t);
    if(s!=='M'&&s!==suit(lead[0],t))return -1;
    return (s==='M'?20:0)+Math.max(...cards.map(c=>rank(c,t,r)));
  }
  function winning(trick,t,r){
    return trick.reduce((a,b)=>power(b.cards,trick[0].cards,t,r)>power(a.cards,trick[0].cards,t,r)?b:a);
  }
  function settle(rule,bid,dealer,caught,bottom,last,t){
    const cut=last.seat!==dealer&&suit(last.cards[0],t)==='M';
    const factor=cut?rule.multi[last.cards.length===1?0:last.cards.length===2?1:2]:0;
    const buried=sum(bottom),total=caught+buried*factor,win=total<bid;
    const level=win?(total===0?3:total<30?2:1):(total>=bid+70?3:total>=bid+40?2:1);
    const tier=rule===tables.xt?(bid<=30?3:bid<=50?2:1):1;
    const title=(win?['','保庄','小光','清光']:['','垮庄','小倒','大倒'])[level];
    const delta=[0,1,2,3].map(i=>(i===dealer?3:-1)*(win?1:-1)*tier*level);
    return {factor,buried,total,win,level,tier,title,delta};
  }
  function deal(g,d){
    g.front=[];
    const r=tables[g.key], size=(d.length-r.bottom)/4;
    const first=g.result?(g.dealer+Number(!g.result.win))%4:0;
    g.round++;
    Object.assign(g,{phase:'bid',first,turn:first,bid:0,dealer:null,out:[],calls:[],t:null,
      hands:[0,1,2,3].map(i=>d.slice(size*i,size*(i+1))),bottom:d.slice(size*4),
      trick:[],history:[],caught:0,result:null});
    g.log.push(d.slice());
  }
  function start(key='cs',length=1,random=Math.random){
    if(!Object.hasOwn(tables,key)||![1,6].includes(length))throw Error('桌规无效');
    const g={key,length,scores:[0,0,0,0],round:0,log:[]};
    deal(g,shuffle(tables[key],random));
    return g;
  }
  function next(g,random=Math.random){
    if(!g.result||g.round>=g.length)throw Error('本场无法续局');
    deal(g,shuffle(tables[g.key],random));
  }
  // The decision functions receive no other hands, undealt cards or replay log.
  function view(g){
    return {r:tables[g.key],seat:g.turn,hand:g.hands[g.turn].slice(),phase:g.phase,
      dealer:g.dealer,bid:g.bid,t:g.t,trick:g.trick,history:g.history,caught:g.caught};
  }
  function bids(v){
    const many=v.r===tables.xt&&v.hand.filter(hard).length>=6;
    const forced=many&&v.bid>60;
    const max=forced?60:v.bid?v.bid-5:v.r.max;
    const list=Array.from({length:max/5},(_,i)=>max-5*i);
    if(v.bid&&!forced)list.push(0);
    return list;
  }
  function trumpOptions(r){return r.noTrump?suits.concat('N'):suits.slice()}
  function error(v,a){
    if(v.phase==='bid')return bids(v).includes(a)?'':'请选择更低的分数';
    if(v.phase==='trump')return trumpOptions(v.r).includes(a)?'':'请选择主牌';
    if(v.phase==='bury'){
      if(!Array.isArray(a)||a.length!==v.r.bottom)return '埋底需选 '+v.r.bottom+' 张';
      return new Set(a).size===a.length&&a.every(c=>v.hand.includes(c))?'':'底牌无效';
    }
    if(v.phase==='play')return check(v.hand,a,v.trick[0]?.cards,v.t,v.r);
    return '本局已结束';
  }
  function move(g,a){
    const v=view(g),why=error(v,a);
    if(why)throw Error(why);
    const {seat,r}=v;
    if(Array.isArray(a))a=a.slice();
    g.log.push(a);
    if(g.phase==='bid'){
      g.calls.push({seat,bid:a});
      if(a){g.bid=a;g.dealer=seat}else g.out.push(seat);
      if(g.out.length===3||a===5){
        g.turn=g.dealer;
        g.hands[g.turn].push(...g.bottom);
        g.bottom=[];
        g.phase='trump';
      }else{
        do{g.turn=(g.turn+1)%4}while(g.out.includes(g.turn));
      }
    }else if(g.phase==='trump'){
      g.t=a;
      g.phase='bury';
    }else{
      g.hands[seat]=v.hand.filter(c=>!a.includes(c));
      if(g.phase==='bury'){
        g.bottom=a;
        g.phase='play';
      }else{
        (g.front??=[])[seat]=a.slice();
        g.trick.push({seat,cards:a});
        g.turn=(seat+1)%4;
        if(g.trick.length===4){
          const best=winning(g.trick,g.t,r), pts=sum(g.trick.flatMap(p=>p.cards));
          if(best.seat!==g.dealer)g.caught+=pts;
          g.history.push({trick:g.trick,win:best.seat,pts});
          g.trick=[];
          g.turn=best.seat;
          if(!g.hands[seat].length){
            g.phase='end';
            g.result=settle(r,g.bid,g.dealer,g.caught,g.bottom,best,g.t);
            g.scores=g.scores.map((s,i)=>s+g.result.delta[i]);
          }
        }
      }
    }
  }
  function save(g){return JSON.stringify({version:1,key:g.key,length:g.length,log:g.log})}
  function load(raw){
    try{
      if(typeof raw!=='string'||raw.length>90000)return null;
      const {version,key,length,log}=JSON.parse(raw);
      if(version!==1||typeof key!=='string'||!Array.isArray(log)||!log.length||log.length>720)return null;
      const g=start(key,length,()=>0);
      g.log=[];g.round=0;
      const expected=deck(tables[key]).sort().join('|');
      for(const a of log){
        if(!g.round||g.phase==='end'){
          if(g.round>=length||!Array.isArray(a)||a.some(c=>typeof c!=='string'||c.length!==3)||
            a.slice().sort().join('|')!==expected)return null;
          deal(g,a);
        }else move(g,a);
      }
      return g;
    }catch{return null}
  }

  function leads(hand,t,r){
    return groups(hand,c=>suit(c,t)).flatMap(h=>[...h.map(c=>[c]),...pairs(h),...trains(h,t,r)]);
  }
  function choices(v){
    const {hand,t,r,trick}=v,lead=trick[0]?.cards;
    if(!lead)return leads(hand,t,r);
    const f=follow(hand,lead,t,r);
    const options=leads(hand,t,r).filter(a=>a.length===f.n&&!check(hand,a,lead,t,r));
    if(f.n===1)return options;
    // Build legal partial matches with different priorities for feeding or saving points.
    const cost=c=>rank(c,t,r)+20*Number(suit(c,t)==='M');
    for(const value of [cost,c=>-cost(c),c=>cost(c)+5*points(c),c=>cost(c)-5*points(c)]){
      const sorted=hand.slice().sort((a,b)=>value(a)-value(b)),pool=sorted.filter(c=>f.pool.includes(c));
      const seed=f.run?f.runs.filter(a=>a.length===f.run).sort((a,b)=>value(a[0])-value(b[0]))[0]:[];
      const take=seed.slice();
      for(const p of pairs(pool))if(!take.includes(p[0])&&take.length<f.pair*2)take.push(...p);
      for(const c of pool.concat(sorted))if(!take.includes(c)&&take.length<f.n)take.push(c);
      if(!check(hand,take,lead,t,r))options.push(take);
    }
    return options;
  }
  function best(items,score){
    let max=-Infinity,pick;
    for(const item of items){const s=score(item);if(s>max){max=s;pick=item}}
    return pick;
  }
  function recommend(v){
    const {r,hand,t,trick,seat,dealer}=v;
    const strength=s=>{
      const pool=hand.filter(c=>suit(c,s)==='M');
      return pool.length+pairs(pool).length*1.7+pool.filter(c=>c[0]==='J'||c[1]==='7').length*.8+
        pool.filter(c=>c[0]===s&&hard(c)).length*.5;
    };
    if(v.phase==='bid'){
      const list=bids(v),quality=Math.max(...suits.map(strength))+hand.filter(c=>c[1]==='A').length*.65;
      const floor=r.max-Math.floor((quality-(r===tables.home?17:14))*.6)*5;
      return list.includes(0)&&list[0]<floor?0:list[0];
    }
    if(v.phase==='trump')return best(suits,strength);
    const trump=c=>suit(c,t)==='M',h=c=>rank(c,t,r),paired=new Set(pairs(hand).flat());
    if(v.phase==='bury'){
      const keep=c=>trump(c)*60+h(c)*1.8+paired.has(c)*9+hand.filter(x=>suit(x,t)===suit(c,t)).length*2-
        points(c)*(r.multi[1]===1?1:.45);
      return hand.slice().sort((a,b)=>keep(a)-keep(b)).slice(0,r.bottom);
    }
    const options=choices(v);
    if(!trick.length){
      const draw=seat===dealer&&hand.filter(trump).length>hand.length*.55;
      return best(options,a=>{
        const top=Math.max(...a.map(h)),main=trump(a[0]);
        const exposed=v.history.flatMap(x=>x.trick).flatMap(p=>p.cards).filter(c=>suit(c,t)===suit(a[0],t)).length;
        return a.length*7+(main?(draw?9:-6):top-exposed*.35+(top===9?5:0))+(main?top*.45:0)
          -sum(a)*.26-(a.length===1&&paired.has(a[0])?9:0);
      });
    }
    const high=winning(trick,t,r),lead=trick[0].cards,ally=dealer!==seat&&high.seat!==dealer;
    const pot=sum(trick.flatMap(p=>p.cards)),last=hand.length===lead.length;
    return best(options,a=>{
      const p=power(a,lead,t,r),wins=p>power(high.cards,lead,t,r);
      const safe=ally||wins,feed=safe?1:-1;
      const expense=a.reduce((n,c)=>n+h(c)*.4+trump(c)*6+Number(paired.has(c)&&a.length===1)*6,0);
      return (wins&&!ally?24+pot*1.7:0)+sum(a)*feed-expense+(wins&&last?80:0)+
        (wins&&trick.length<3&&!ally&&pot>=10?p*.52:0)+(last&&wins&&trump(a[0])?50:0);
    });
  }
  return {tables,deck,face,suit,hard,points,sum,rank,pairs,shape,follow,check,winning,settle,start,next,
    view,bids,trumpOptions,error,move,save,load,choices,recommend};
})();
if(typeof module!=='undefined')module.exports=ZhaoJia;
