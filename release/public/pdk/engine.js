'use strict';
(function (root) {
  const ranks = ['3','4','5','6','7','8','9','10','J','Q','K','A','2'];
  const rank = c => c >> 2;
  const suit = c => '♠♥♣♦'[c % 4];
  const face = c => suit(c) + ranks[rank(c)];
  const asc = (a,b) => a-b;
  const seats = [0,1,2]; // bottom, right, left
  const common = {three:'two',plane:'both',top:true,force:true,quad:3,aces:false,bonus:0};
  const presets = {
    short:{...common,first:'flip',score:'plain'},
    classic:{...common,first:'winner',score:'free'},
    gate:{...common,first:'diamond',score:'double',three:'bare',quad:2,aces:true}
  };
  const options = {
    first:{flip:'每局翻明牌',winner:'首局♠3，后赢家',spade:'每局首手必含♠3',diamond:'每局♦3持有者'},
    three:{two:'三带二',pair:'三带一对',one:'三带一',bare:'三张或三带二'},
    plane:{both:'裸飞或每组带二',bare:'仅裸飞',one:'每组带一',two:'每组带二',off:'禁飞机'},
    quad:{0:'不带',2:'四带二',3:'四带三'},
    score:{plain:'按余牌',double:'全关翻倍',free:'全关翻倍，报单免扣'},
    bonus:{0:'无加分',5:'每炸另收各 5 分',10:'每炸另收各 10 分'}
  };
  function rules(table, overrides={}) {
    if (!Object.hasOwn(presets,table)) throw Error('牌桌不存在');
    const out = {...presets[table]};
    for (const [k,v] of Object.entries(overrides)) {
      if (!Object.hasOwn(out,k) || typeof v!==typeof out[k] ||
          (options[k] && !Object.hasOwn(options[k],v))) throw Error('桌规无效');
      out[k]=v;
    }
    return out;
  }
  function deck(table) {
    return Array.from({length:52},(_,i)=>i).filter(c=>
      c<=48 && c!==(table==='gate'?47:44) &&
      (table!=='short'|| ![40,46,47].includes(c)));
  }
  function deal(table,rule,seed,previous) {
    const pile=deck(table);
    let x=seed;
    function pick(n) {
      x=(Math.imul(1664525,x)+1013904223)>>>0;
      return Math.floor(x/4294967296*n);
    }
    for(let i=pile.length-1;i>0;i--){
      const j=pick(i+1);
      [pile[j],pile[i]]=[pile[i],pile[j]];
    }
    const size=pile.length/3;
    const hands=seats.map(i=>pile.slice(size*i,size*(i+1)).sort(asc));
    const marker=rule.first==='winner' && previous!=null ? null :
      rule.first==='flip'?pile[pick(pile.length)]:rule.first==='diamond'?3:0;
    const starter=marker===null?previous:hands.findIndex(h=>h.includes(marker));
    return {table,rule,seed,hands,starter,marker,turn:starter,step:table==='gate'?2:1,
      history:[],target:null,passes:0,result:null};
  }
  // Only public state and the acting seat's own cards cross this boundary.
  function view(g) {
    const next=(g.turn+g.step)%3, counts=g.hands.map(h=>h.length);
    return {rule:g.rule,hand:g.hands[g.turn].slice(),target:g.target,counts,next,
      opening:!g.history.length && g.rule.first==='spade',danger:counts[next]===1};
  }
  function beats(a,b) {
    if(!b) return true;
    if(a.type==='bomb') return b.type!=='bomb' || a.high>b.high;
    return a.type===b.type && a.cards.length===b.cards.length && a.span===b.span && a.high>b.high;
  }
  const key=cards=>cards.map(rank).sort(asc).join(',');
  function groups(hand) {
    const bins=ranks.map(()=>[]);
    for(const c of hand) bins[rank(c)].push(c);
    return bins;
  }
  // Pick by multiplicity, not suit. Keep one representative per rank pattern.
  function moves(v) {
    const {hand,rule:r,target}=v, bins=groups(hand.slice().sort(asc)), found=new Map();
    const allowed=type=>!target || type==='bomb' || target.type===type;
    function add(type,name,high,cards,span=1) {
      if (v.opening && !cards.includes(0)) return;
      if (type==='single' && r.top && v.danger && high!==Math.max(...hand.map(rank))) return;
      const play={type,name,high,cards,span};
      if(!beats(play,target)) return;
      const id=key(cards);
      if(!found.has(id)||found.get(id).high<high) found.set(id,play);
    }
    function attach(type,name,start,span,each,n,pair=false) {
      const end=start+span, high=end-1;
      if(!allowed(type)||span*each+n>hand.length ||
         (target && (high<=target.high || target.span!==span || target.cards.length!==span*each+n))) return;
      const body=bins.slice(start,end).flatMap(b=>b.slice(0,each));
      function choose(i,left,extra) {
        if(!left) {add(type,name,high,body.concat(extra),span);return;}
        for(let j=i;j<bins.length;j++) {
          if(j>=start && j<end) continue;
          for(let k=pair?2:1;k<=Math.min(bins[j].length,left);k++)
            choose(j+1,left-k,extra.concat(bins[j].slice(0,k)));
        }
      }
      choose(0,n,[]);
    }
    bins.forEach((b,i)=>{
      if(!b.length) return;
      add('single','单张',i,b.slice(0,1));
      if(b.length>=2) add('pair','对子',i,b.slice(0,2));
      if(b.length===4) {
        add('bomb','炸弹',i,b.slice());
        if(r.quad) attach('quad',r.quad===2?'四带二':'四带三',i,1,4,r.quad);
      }
      if(b.length>=3) {
        if(r.aces && i===11) add('bomb','三尖炸',i,b.slice(0,3));
        else {
          if(r.three==='bare'||hand.length===3) attach('triple','三张',i,1,3,0);
          if(r.three==='one'||hand.length===4) attach('triple','三带一',i,1,3,1);
          if(r.three!=='one') attach('triple','三带二',i,1,3,2,r.three==='pair');
        }
      }
      for(const [each,min,type,name] of [[1,5,'run','顺子'],[2,2,'pairs','连对'],[3,2,'plane','飞机']]) {
        if(!allowed(type) || (each===3 && r.plane==='off')) continue;
        for(let j=i;j<12 && bins[j].length>=each;j++) {
          const span=j-i+1;
          if(span<min) continue;
          if(each<3) attach(type,name,i,span,each,0);
          else {
            if(['both','bare'].includes(r.plane)) attach(type,name,i,span,3,0);
            if(['both','two','one'].includes(r.plane)) {
              const count=span*(r.plane==='one'?1:2);
              attach(type,'飞机带翅',i,span,3,count);
            }
          }
        }
      }
    });
    return [...found.values()];
  }
  function match(v,cards,list=moves(v)) {
    if(!Array.isArray(cards)||!cards.length||new Set(cards).size!==cards.length||
      !cards.every(c=>v.hand.includes(c)) || (v.opening&&!cards.includes(0))) return null;
    const id=key(cards), m=list.find(p=>key(p.cards)===id);
    if(!m) return null;
    const bins=groups(cards);
    return {...m,cards:m.cards.map(c=>bins[rank(c)].shift())};
  }
  const mayPass=(v,list=moves(v))=>!!v.target && (!v.rule.force||!list.length);
  function settle(g) {
    const winner=g.turn, left=g.hands.map(h=>h.length);
    const {score,bonus}=g.rule;
    const base=left.map(n=>score==='free' && n===1?0:
      -n*(score!=='plain'&&n===deck(g.table).length/3?2:1));
    base[winner]=-base.reduce((a,b)=>a+b,0);
    const bombs=seats.map(i=>g.history.filter(p=>p.seat===i&&p.type==='bomb').length);
    const total=bombs.reduce((a,b)=>a+b,0);
    const extra=bombs.map(n=>(3*n-total)*bonus);
    return {winner,left,base,bombs,extra,delta:base.map((b,i)=>b+extra[i])};
  }
  function play(g,cards) {
    if(g.result) return false;
    const v=view(g),list=moves(v),m=match(v,cards,list);
    if(!m && !(Array.isArray(cards)&&!cards.length&&mayPass(v,list))) return false;
    (g.front??=[])[g.turn]=cards.slice();
    if(m) {
      g.target={...m,seat:g.turn};
      g.history.push(g.target);
      g.hands[g.turn]=v.hand.filter(c=>!cards.includes(c));
      g.passes=0;
      if(!g.hands[g.turn].length) {g.result=settle(g);return true;}
    } else {
      g.history.push({seat:g.turn,cards:[],name:'过牌'});
      if(++g.passes===2) {g.passes=0;g.target=null;}
    }
    g.turn=(g.turn+g.step)%3;
    return true;
  }
  function suggestions(v,list=moves(v)) {
    const bins=groups(v.hand), urgent=v.counts[v.next]<=2;
    const leads=!v.target&&!v.opening&&!v.danger?list:moves({...v,target:null,opening:false,danger:false});
    const finish=new Set(leads.map(p=>key(p.cards)));
    const scored=list.map(p=>{
      const left=v.hand.filter(c=>!p.cards.includes(c)), rest=groups(left);
      let value=p.cards.length*3-p.high*.64;
      if(!left.length) value+=1000;
      else if(finish.has(key(left))) value+=32+p.high*1.3;
      for(let i=0;i<13;i++) {
        const n=bins[i].length,m=rest[i].length;
        if(m && m<n) value-=n===4?13:n===3?4:2;
        if(i>=10 && p.high!==i) value-=(n-m)*2.8;
      }
      if(p.type==='bomb') value+=urgent?7:-15+v.rule.bonus;
      if(urgent && p.cards.length===v.counts[v.next]) value+=p.high*1.8-19;
      if(urgent && v.target) value+=p.high*.55;
      return {p,value};
    });
    return scored.sort((a,b)=>b.value-a.value).map(s=>s.p);
  }
  function bot(v) {
    const p=suggestions(v)[0];
    if(!p) return [];
    if(v.target&&!v.rule.force && p.type==='bomb' && v.hand.length>6 && Math.min(...v.counts)>3 && !v.rule.bonus) return [];
    return p.cards;
  }
  const seed=()=>Math.floor(Math.random()*4294967296);
  function start(table,custom={},limit=1,s=seed(),shared=false) {
    if(![1,6].includes(limit)||typeof shared!=='boolean') throw Error('模式不符');
    return {limit,shared,rounds:[deal(table,rules(table,custom),s)]};
  }
  function next(series,s=seed()) {
    const last=series.rounds.at(-1);
    if(!last.result||series.rounds.length>=series.limit) return false;
    series.rounds.push(deal(last.table,last.rule,s,last.result.winner));
    return true;
  }
  const totals=series=>seats.map(i=>series.rounds.reduce((sum,g)=>sum+(g.result?.delta[i]||0),0));
  // Reconstruct scores and hidden hands by replaying validated actions.
  function encode(series) {
    const {table,rule}=series.rounds[0];
    return JSON.stringify({version:1,table,rule,limit:series.limit,shared:series.shared,
      rounds:series.rounds.map(g=>[g.seed,g.history.map(p=>p.cards)])});
  }
  function decode(raw) {
    try {
      if(typeof raw!=='string'||raw.length>60000) return null;
      const {version,table,rule,limit,rounds,shared}=JSON.parse(raw);
      if(version!==1 || !Array.isArray(rounds)||!rounds.length||rounds.length>limit ||
         Object.keys(rule).length!==Object.keys(presets[table]).length) return null;
      let series;
      for(const [s,plays] of rounds) {
        if(!Number.isInteger(s)||s<0||s>=4294967296||!Array.isArray(plays)||plays.length>144) return null;
        if(!series) series=start(table,rule,limit,s,shared);
        else if(!next(series,s)) return null;
        for(const cards of plays) if(!play(series.rounds.at(-1),cards)) return null;
      }
      return series;
    } catch {return null;}
  }
  const api={ranks,rank,suit,face,presets,options,rules,deck,view,beats,moves,match,mayPass,
    settle,play,suggestions,bot,start,next,totals,encode,decode};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.PDK=api;
})(globalThis);
