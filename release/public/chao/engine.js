'use strict';
const Chao = (() => {
  const faces = '♦♣♥♠', ranks = ['','','2','3','4','5','6','7','8','9','10','J','Q','K','A','小王','大王'];
  const regions = {
    river: {name:'浙西 · 江山', target:80, step:40},
    garden: {name:'苏州 · 双副改编', target:120, step:60}
  };
  const face = c => c % 54;
  const suit = c => Math.floor(face(c)/13);
  const rank = c => suit(c)===4 ? face(c)-37 : face(c)%13+2;
  const label = c => (faces[suit(c)]||'')+ranks[rank(c)];
  const value = c => rank(c)===5 ? 5 : [10,13].includes(rank(c)) ? 10 : 0;
  const points = cards => cards.reduce((n,c)=>n+value(c),0);
  const red = (g,c) => g.region==='river' && face(c)===29;
  const group = (g,c) => red(g,c)||rank(c)===g.level||suit(c)===g.trump ? 4 : suit(c);
  const of = (g,h,m) => h.filter(c=>group(g,c)===m);
  const minus = (h,cards) => h.filter(c=>!cards.includes(c));
  const next = p => (p+1)%4;
  function strength(g,c) {
    if(red(g,c))return 20;
    const r=rank(c);
    if(r>14)return r+(g.trump<0?-1:0);
    if(r===g.level)return suit(c)===g.trump?14:13;
    return r-1-Number(r>g.level);
  }
  function sorted(g,h,byRank=false) {
    return h.slice().sort((a,b)=>(byRank?rank(b)-rank(a):group(g,b)-group(g,a)) ||
      strength(g,b)-strength(g,a)||face(b)-face(a)||a-b);
  }
  const pairs = h => h.filter(c=>c<54&&h.includes(c+54));
  const expand = ps => ps.flatMap(c=>[c,c+54]);
  // Equal-strength off-suit level pairs are alternatives, never adjacent.
  function runs(g,h,limit=Infinity) {
    const ps=pairs(h), out=[];
    function grow(list) {
      if(list.length>=2)out.push(expand(list));
      if(list.length>=limit)return;
      const first=list[0], last=list.at(-1);
      for(const c of ps)if(group(g,first)===group(g,c)&&strength(g,c)===strength(g,last)+1)grow([...list,c]);
    }
    ps.forEach(c=>grow([c]));
    return out.sort((a,b)=>b.length-a.length);
  }
  function gold(g,h,m) {
    if(g.region!=='river')return [];
    const s=m===4?g.trump:m;
    if(s<0)return [];
    const set=[5,10,13].map(r=>h.find(c=>rank(c)===r&&suit(c)===s));
    return set.every(c=>c!==undefined)?set:[];
  }
  function shape(g,h) {
    if(!h.length)return null;
    const m=group(g,h[0]), n=h.length, high=Math.max(...h.map(c=>strength(g,c)));
    if(n===3&&gold(g,h,suit(h[0])).length)return {m:suit(h[0])===g.trump?4:suit(h[0]),n,high:30,type:'五十K'};
    if(!h.every(c=>group(g,c)===m))return null;
    if(n===1)return {m,n,high,type:'单张'};
    if(n===2&&face(h[0])===face(h[1]))return {m,n,high,type:'对子'};
    if(n>=4&&n%2===0&&runs(g,h)[0]?.length===n)return {m,n,high,type:'拖拉机'};
    return null;
  }
  function check(g,h,cards,lead) {
    if(!Array.isArray(cards)||new Set(cards).size!==cards.length||cards.some(c=>!h.includes(c)))return '请从手中选牌';
    if(g.phase==='bury')return cards.length===8?'':'选满 8 张打底';
    if(!lead)return shape(g,cards)?'':'领出单张、对子、拖拉机'+(g.region==='river'?'或同花五十K':'');
    const {m,n,type}=lead;
    if(cards.length!==n)return '本轮要跟 '+n+' 张';
    const pool=of(g,h,m), used=of(g,cards,m);
    if(type==='五十K'&&gold(g,h,m).length)return gold(g,cards,m).length?'':'请跟同门五十K';
    if(used.length!==Math.min(n,pool.length))return '须先跟足'+(m===4?'主牌':faces[m])+'，不足再垫';
    if(pool.length<=n||n===1)return '';
    if(type==='五十K'){
      if(m===4&&Math.min(...used.map(c=>strength(g,c)))<Math.max(...minus(pool,used).map(c=>strength(g,c))))return '请跟最大的三张主牌';
      return '';
    }
    const need=Math.min(n/2,pairs(pool).length);
    if(pairs(used).length<need)return '有对必跟，至少出 '+need+' 对';
    if(n>=4){
      const longest=runs(g,pool,n/2)[0]?.length||0;
      if((runs(g,used)[0]?.length||0)<longest)return '先跟 '+longest/2+' 连对';
    }
    return '';
  }
  function winner(g,table) {
    const lead=shape(g,table[0].cards);
    let best=table[0].p, max=lead.high+(lead.m===4?50:0);
    for(const {p,cards} of table.slice(1)){
      const s=shape(g,cards);
      if(!s||s.type!==lead.type||s.n!==lead.n||(s.m!==4&&s.m!==lead.m))continue;
      const score=s.high+(s.m===4?50:0);
      if(score>max){max=score;best=p}
    }
    return best;
  }
  function bids(g,h) {
    const opts=[];
    for(let m=0;m<4;m++){
      const card=m*13+g.level-2;
      if(!h.some(c=>face(c)===card)||red(g,card))continue;
      if(!g.bid)opts.push({power:1,m,text:label(card)});
      if(h.includes(card)&&h.includes(card+54))opts.push({power:m+2,m,text:label(card)+'对'});
    }
    if(g.phase==='fry'){
      for(const [c,power] of [[52,6],[53,7],[29,8]]){
        if(c===29&&g.region!=='river')continue;
        if(h.includes(c)&&h.includes(c+54))opts.push({power,m:-1,text:label(c)+'对 · 无主'});
      }
      if(g.region==='garden'&&[52,53,106,107].every(c=>h.includes(c))){
        for(let m=-1;m<4;m++)opts.push({power:8,m,text:'四王 · '+(faces[m]||'无主')});
      }
    }
    return opts.filter(o=>o.power>(g.bid?.power||0));
  }
  function shuffle(rng=Math.random){
    const a=Array.from({length:108},(_,i)=>i);
    for(let i=107;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    return a;
  }
  const validInt=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
  function create({region='river',swap=false,long=false,round=1,levels=[2,2],dealer=0,deck=shuffle()}={}){
    if(!Object.hasOwn(regions,region)||typeof swap!=='boolean'||typeof long!=='boolean'||
       !validInt(round,1,100000)||!validInt(dealer,0,3)||!Array.isArray(levels)||levels.length!==2||
       !levels.every(n=>validInt(n,2,14))||!Array.isArray(deck)||deck.length!==108||
       new Set(deck).size!==108||!deck.every(c=>validInt(c,0,107)))throw Error('坏牌局');
    const init={region,swap,long,round,levels:[...levels],dealer,deck:[...deck]};
    return {init,region,swap,long,round,levels:[...levels],dealer,level:levels[dealer%2],trump:-1,
      turn:dealer,phase:'call',hands:[0,1,2,3].map(p=>deck.slice(p*25,p*25+25)),bottom:deck.slice(100),
      passes:0,bid:null,holder:null,lit:false,table:[],history:[],log:[],trace:[],score:0,result:null};
  }
  function pickup(g,p){
    g.holder=g.turn=p;g.phase='bury';g.passes=0;
    g.hands[p].push(...g.bottom);g.bottom=[];
  }
  function startPlay(g){
    g.phase='play';g.turn=g.dealer;g.log.push({p:g.dealer,text:'坐庄首出'});
  }
  function auction(g,id) {
    const p=g.turn,opts=bids(g,g.hands[p]);
    if(!validInt(id,0,opts.length))throw Error('无效叫牌');
    if(id){
      const o=opts[id-1];
      g.log.push({p,text:(g.phase==='fry'?'炒底 ':g.bid?'反主 ':'亮主 ')+o.text});
      g.bid={...o,p};g.trump=o.m;g.passes=0;
      if(g.phase==='fry'){
        if(g.swap)g.dealer=p;
        pickup(g,p);return;
      }
      if(g.round===1)g.dealer=p;
    }else{
      g.passes++;
      g.log.push({p,text:'过'});
      if(g.passes===(g.bid?3:4)){
        if(g.phase==='fry'){startPlay(g);return}
        if(!g.bid){
          const b=g.bottom;
          const top=b.find(c=>rank(c)===g.level)??sorted(g,b,true)[0];
          g.trump=suit(top)===4?-1:suit(top);g.lit=true;
          g.log.push({p:g.dealer,text:'照底 '+label(top)+' · 封炒'});
        }
        pickup(g,g.dealer);return;
      }
    }
    g.turn=next(p);
  }
  function settle(g,last){
    const {target,step}=regions[g.region], caught=last.win%2!==g.dealer%2;
    const n=last.table[0].cards.length, base=points(g.bottom);
    const times=caught?(n===3?8:n*2):0;
    const total=g.score+base*times, takeover=total>=target;
    const rise=takeover?Math.floor((total-target)/step):total===0?3:total<step?2:1;
    const dealer=takeover?next(g.dealer):next(next(g.dealer)), team=dealer%2;
    const levels=g.levels.slice();
    levels[team]+=rise;
    const over=!g.long||levels[team]>14;
    return {base,times,total,takeover,rise,dealer,team,levels,over};
  }
  function act(g,move){
    if(g.phase==='done')throw Error('本副已结束');
    if(g.phase==='call'||g.phase==='fry')auction(g,move);
    else{
      const p=g.turn,h=g.hands[p];
      const error=check(g,h,move,g.table.length?shape(g,g.table[0].cards):null);
      if(error)throw Error(error);
      g.hands[p]=minus(h,move);
      if(g.phase==='bury'){
        g.bottom=move.slice();g.log.push({p,text:'打底八张'});
        if(g.lit)startPlay(g);
        else {g.phase='fry';g.turn=next(p);g.passes=0}
      }else{
        (g.front??=[])[p]=move.slice();
        g.table.push({p,cards:move.slice()});g.turn=next(p);
        if(g.table.length===4){
          const win=winner(g,g.table), score=points(g.table.flatMap(t=>t.cards));
          const last={win,score,table:g.table};
          g.history.push(last);
          if(win%2!==g.dealer%2)g.score+=score;
          g.table=[];g.turn=win;
          if(!g.hands[win].length){g.result=settle(g,last);g.phase='done'}
        }
      }
    }
    g.trace.push(Array.isArray(move)?move.slice():move);
    return g;
  }
  function advance(g,deck){
    if(!g.result||g.result.over)throw Error('不可续副');
    return create({...g.init,levels:g.result.levels,dealer:g.result.dealer,round:g.round+1,deck:deck||shuffle()});
  }
  function encode(g){return JSON.stringify([1,g.init,g.trace])}
  function decode(raw){
    try{
      if(typeof raw!=='string'||raw.length>5000)return null;
      const [v,init,trace]=JSON.parse(raw);
      if(v!==1||!init?.deck||!Array.isArray(trace)||trace.length>180)return null;
      const g=create(init);
      for(const move of trace)act(g,move);
      return encode(g)===raw?g:null;
    }catch{return null}
  }
  // A seat receives its own cards and public information only.
  function view(g) {
    const {region,level,trump,dealer,phase,turn,bid,table,score}=g;
    return {region,level,trump,dealer,phase,turn,bid,table,score,hand:g.hands[turn].slice(),
      played:g.history.flatMap(t=>t.table.flatMap(x=>x.cards))};
  }
  function options(g) {
    const h=g.hand;
    if(['call','fry'].includes(g.phase))return [0,...bids(g,h).map((_,i)=>i+1)];
    const cost=c=>Number(group(g,c)===4)*26+strength(g,c)+value(c)*2+(h.includes((c+54)%108)?16:0);
    const low=h.slice().sort((a,b)=>cost(a)-cost(b));
    if(g.phase==='bury'){
      const weight=c=>cost(c)+of(g,h,group(g,c)).length*1.5;
      return [low.sort((a,b)=>weight(a)-weight(b)).slice(0,8)];
    }
    const lead=g.table.length?shape(g,g.table[0].cards):null;
    const n=lead?.n||0;
    const combos=[];
    if(n<=1)combos.push(...low.map(c=>[c]));
    if(!n||n===2)combos.push(...pairs(h).map(c=>[c,c+54]));
    if(!n||n>=4)combos.push(...runs(g,h,n?n/2:Infinity));
    if(!n||n===3)for(let m=0;m<4;m++){
      const set=gold(g,h,m);
      if(set.length)combos.push(set);
    }
    if(!lead)return combos;
    if(n>1){
      const pool=of(g,low,lead.m), extras=minus(low,pool);
      if(pool.length<=n){
        const count=n-pool.length;
        combos.push([...pool,...extras.slice(0,count)],[...pool,...extras.reverse().slice(0,count)]);
      }else if(n===3){
        combos.push(pool.slice(0,n),sorted(g,pool).slice(0,n));
      }else{
        for(const order of [pool,pool.slice().reverse()]){
          const chain=runs(g,order,n/2)[0]||[];
          const remaining=minus(order,chain);
          const ps=expand(pairs(remaining)).slice(0,n-chain.length);
          combos.push([...chain,...ps,...minus(remaining,ps)].slice(0,n));
        }
      }
    }
    return combos.filter(cs=>!check(g,h,cs,lead));
  }
  function recommend(g){
    const choices=options(g);
    if(g.phase==='bury')return choices[0];
    const h=g.hand;
    if(g.phase!=='play'){
      const bidsHere=bids(g,h);
      if(!bidsHere.length)return 0;
      const quality=o=>of({...g,trump:o.m},h,4).length+(o.m<0?6:0)+(o.power===1?2:0);
      const best=bidsHere.slice().sort((a,b)=>quality(b)-quality(a))[0];
      if(g.bid&&g.bid.p%2===g.turn%2&&quality(best)<=of(g,h,4).length+2)return 0;
      if(g.phase==='call'&&g.bid&&quality(best)<10)return 0;
      return bidsHere.indexOf(best)+1;
    }
    const leading=!g.table.length;
    const partner=!leading&&winner(g,g.table)%2===g.turn%2;
    const pot=points(g.table.flatMap(t=>t.cards));
    const weight=cs=>{
      const trump=cs.filter(c=>group(g,c)===4).length;
      const high=Math.max(...cs.map(c=>strength(g,c)));
      const broken=cs.filter(c=>minus(h,cs).includes((c+54)%108)).length;
      if(leading){
        const solid=high>=12||cs.length>1;
        const lane=of(g,h,group(g,cs[0])).length;
        const seen=g.played.filter(c=>group(g,c)===group(g,cs[0])).length;
        return cs.length*10+(solid?high:-high)-trump*3-broken*14-(solid?0:points(cs)*2)-lane*.35-seen*.6;
      }
      const taking=winner(g,[...g.table,{p:g.turn,cards:cs}])===g.turn;
      const friendly=partner||taking;
      const push=taking&&!partner?20+pot+(cs.length===h.length?100:0):0;
      return push+points(cs)*(friendly?1.6:-2)-high*.65-trump*7-broken*6-(taking&&partner?6:0);
    };
    return choices.map(cs=>[cs,weight(cs)]).sort((a,b)=>b[1]-a[1])[0][0];
  }
  return {faces,ranks,regions,face,suit,rank,label,value,points,group,strength,of,sorted,shape,check,winner,bids,
    shuffle,create,act,settle,advance,encode,decode,view,options,recommend};
})();
if(typeof module!=='undefined')module.exports=Chao;
