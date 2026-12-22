'use strict';
(function (root) {
  const tables = {
    spring: {name:'昆明 · 春城', wild:-1, eat:true, km:true, note:'无万能牌 · 可吃碰杠，平胡可接炮。七对、幺牌和软烂都能胡，摸完牌墙。'},
    bird: {name:'曲靖 · 飞小鸡', wild:18, eat:false, km:false, note:'一条百搭 · 只碰杠，零番须自摸。杠后挑明牌，留二十张，三番封顶。'},
    snow: {name:'曲靖 · 飞白板', wild:33, eat:true, km:false, note:'白板百搭 · 可吃碰杠，零番须自摸。杠后挑明牌，留二十张，三番封顶。'},
    mix: {name:'昆明 · 飞小鸡', wild:18, eat:true, km:true, note:'自定混合桌 · 昆明计分与吃碰杠，加一条百搭和双明补杠。平胡可接炮，留两张明牌。'}
  };
  const seats=[0,1,2,3], kinds=Array.from({length:34},(_,i)=>i);
  const names=['你','阿竹','云生','小满'];
  const tile=t=>t>=27?['东风','南风','西风','北风','红中','发财','白板'][t-27]:
    '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)];
  const count=(a,t)=>a.filter(x=>x===t).length;
  const tally=a=>{const c=kinds.map(()=>0); for(const t of a)c[t]++;return c};
  const terminal=t=>t>=27||t%9===0||t%9===8;
  const remove=(a,t)=>{const i=a.indexOf(t); if(i<0)throw Error('缺牌');a.splice(i,1)};
  const filled=(n,t)=>Array(n).fill(t);
  const groups=m=>m.flatMap(g=>g.tiles);
  const zeros=()=>[0,0,0,0];

  // Split the lowest remaining tile into a pair, a triplet, or a run.
  // A run may begin one or two ranks earlier when the gap is a wild.
  function complete(c,w,pair=true,runs=true){
    const i=c.findIndex(Boolean);
    if(i<0)return w%3===(pair?2:0);
    function take(set,nextPair){
      let left=w;
      const used=[];
      for(const x of set){
        if(c[x]){c[x]--;used.push(x)}else left--;
      }
      const ok=left>=0&&complete(c,left,nextPair,runs);
      for(const x of used)c[x]++;
      return ok;
    }
    if(pair&&take([i,i],false))return true;
    if(take([i,i,i],pair))return true;
    if(runs&&i<27)for(let j=i-Math.min(i%9,2);j<=i;j++)
      if(j%9<=6&&take([j,j+1,j+2],pair))return true;
    return false;
  }

  function scattered(c,km){
    if(c.some(n=>n>1))return false;
    for(let i=0;i<27;i+=9){
      const ranks=kinds.slice(i,i+9).filter(t=>c[t]);
      if(ranks.some((t,j)=>j&&(km?t-ranks[j-1]<3:(t-ranks[j-1])%3!==0)))return false;
    }
    return true;
  }
  // The incoming discard is always natural. Closed wilds stay in hand.
  function evaluate(mode,hand,melds=[],ctx={}){
    const {km,wild}=tables[mode], self=ctx.out==null;
    const all=self?hand:hand.concat(ctx.out);
    if(all.length!==14-3*melds.length)return null;
    const closed=!melds.length, w=count(hand,wild);
    if(!km&&self&&w===4)return {fan:3,parts:['四张百搭 3']};
    const natural=tally(all), c=natural.slice();
    if(w)c[wild]-=w;
    const regular=complete(c,w);
    const pairs=closed&&c.filter(n=>n%2).length<=w;
    const loose=closed&&scattered(natural,km);
    const ends=closed&&all.every(terminal);
    const orphan=ends&&kinds.filter(terminal).every(i=>natural[i]);
    if(!regular&&!pairs&&!loose&&!(km?ends:orphan))return null;
    // If the only use of the incoming tile is to pair with the singleton
    // wild, a discard cannot complete that wait on the flying tables.
    if(!km&&!self&&w===1&&ctx.out!==wild&&regular&&!pairs&&!loose&&!orphan){
      const base=c.slice();base[ctx.out]--;
      if(complete(base,0,false)){
        const alternative=kinds.some(t=>{
          if(!c[t])return false;
          const n=t===ctx.out?2:1;
          if(c[t]<n)return false;
          c[t]-=n;
          const ok=complete(c,n-1,false);
          c[t]+=n;
          if(ok||n===2||c[t]<2)return ok;
          c[t]-=2;const naturalPair=complete(c,1,false);c[t]+=2;
          return naturalPair;
        });
        if(!alternative)return null;
      }
    }
    const faces=kinds.filter(i=>c[i]).concat(melds.flatMap(g=>g.kind==='eat'?g.tiles:[g.t]));
    const suits=new Set(faces.filter(t=>t<27).map(t=>Math.floor(t/9)));
    const pure=suits.size===1&&faces.every(t=>t<27);
    const mix=suits.size===1&&!pure;
    const quad=natural.filter(n=>n===4).length;
    const stars=natural.slice(27).filter(Boolean).length;
    let fan=0,parts=['平胡 0'];
    function best(b,n){if(n>fan){fan=n;parts=[b+' '+n]}}
    function add(b,n){parts.push(b+' +'+n);fan+=n}
    if(km){
      if(ends)best('幺牌',1);
      if(loose)best(stars===7?'七星':'软烂',stars===7?2:1);
      if(pairs)best(quad>=2?'双龙七对':quad?'龙七对':'七对',quad>=2?8:quad?4:2);
      if(pure&&(regular||pairs))best('清一色',4);
      if(self&&ctx.after)best('杠上花',4);
      if(self&&ctx.last)best('海底捞月',4);
      if(self&&ctx.first)best('天胡',12);
    }else{
      if(loose)best(stars+'星烂',stars===7?3:2);
      if(orphan)best('手提十三幺',3);
      if(pairs)best('七对',3);
      if(regular){
        if(!melds.some(g=>g.kind==='eat')&&complete(c,w,true,false))best('大对胡',2);
        if(mix)best('混一色',2);
        if(pure)best('清一色',3);
        if(!self&&melds.length===4&&!melds.some(g=>g.kind==='dark'))best('全求人',3);
      }
      if(self&&melds.every(g=>g.kind==='dark'))add('门清',1);
      if(!melds.some(g=>g.j)&&(!w||complete(natural,0)||loose||orphan||(pairs&&natural.every(n=>n%2===0))))add(w?'百搭归位':'无百搭',1);
      if(ctx.rob)add('抢杠',1);
      if(ctx.after){
        const plum=self&&ctx.draw===13;
        add(self?(plum?'杠上五梅花':'杠上花'):'杠上炮',plum?2:1);
      }
      if(!self&&!fan)return null;
      fan=Math.min(fan,3);
    }
    return {fan,parts};
  }
  function shuffled(random=Math.random){
    const a=kinds.flatMap(i=>filled(4,i));
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function fresh(mode='bird',limit=1,bonus=false,deck=shuffled(),prev=null){
    if(!Object.hasOwn(tables,mode)||![1,8].includes(limit)||typeof bonus!=='boolean'||(bonus&&mode!=='bird'))throw Error('桌规错误');
    if(!Array.isArray(deck)||deck.length!==136||!deck.every(Number.isInteger)||tally(deck).some(x=>x!==4))throw Error('牌墙损坏');
    const dealer=prev?prev.result.next:0;
    const s={mode,limit,bonus,round:prev?prev.round+1:1,dealer,actor:dealer,turn:dealer,phase:'play',
      scores:prev?prev.scores.slice():zeros(),books:prev?prev.books.slice():[],log:[],wall:deck.slice(),tail:[],
      hands:seats.map(()=>[]),melds:seats.map(()=>[]),lastOut:[], rivers:seats.map(()=>[]),owned:zeros(),
      passed:seats.map(()=>({fan:-1,skip:[]})),last:null,after:false,draw:null,steps:0,
      records:[...(prev?prev.records:[]),{deck:deck.slice(),moves:[]}]};
    if(tables[mode].wild>=0)s.tail=s.wall.splice(-2);
    for(let n=0;n<13;n++)for(const p of seats)receive(s,p,s.wall.shift());
    drawTile(s,dealer);
    return s;
  }
  function next(s,deck){
    if(!s.result||s.round>=s.limit)throw Error('不能续局');
    return fresh(s.mode,s.limit,s.bonus,deck,s);
  }
  const left=s=>Math.max(0,s.wall.length-(tables[s.mode].km?0:18));
  const canKong=s=>s.wall.length>0;
  function receive(s,p,t){
    s.hands[p].push(t);if(t===18)s.owned[p]++;
  }
  function reset(s,p){
    s.actor=s.turn=p;s.phase='play';s.draw=null;s.after=false;
    s.passed[p]={fan:-1,skip:[]};
  }
  function drawTile(s,p,slot=-1){
    reset(s,p);
    if(slot>=0){
      s.draw=s.tail[slot];s.tail[slot]=s.wall.pop();
    }else s.draw=s.wall.shift();
    receive(s,p,s.draw);
  }
  function note(s,t){s.log.unshift(t);s.log.length=Math.min(8,s.log.length)}
  function outcome(s,p){
    if(s.phase==='play'){
      if(s.draw==null)return null;
      return evaluate(s.mode,s.hands[p],s.melds[p],{draw:s.draw,after:s.after,first:!s.steps,last:!left(s)});
    }
    const r=evaluate(s.mode,s.hands[p],s.melds[p],{out:s.last.t,after:s.after&&!s.last.rob,rob:s.last.rob});
    return r&&r.fan>s.passed[p].fan?r:null;
  }
  function choices(s,p=s.actor){
    if(s.phase==='done')return [];
    if(s.phase==='tail')return s.tail.map((t,i)=>({type:'pick',t,i}));
    const {wild,km,eat}=tables[s.mode],h=s.hands[p],c=tally(h),w=c[wild]||0;
    const win=outcome(s,p),a=win?[{type:'win',win}]:[];
    if(s.phase==='play'){
      if(canKong(s)){
        for(const t of kinds)if(c[t]){
          if(c[t]===4)a.push({type:'dark',t,j:0});
          if(t!==wild)for(let j=1;j<=Math.min(3,w);j++)if(c[t]>=4-j)a.push({type:'dark',t,j});
        }
        for(const g of s.melds[p])if(g.kind==='pong'){
          if(c[g.t])a.push({type:'add',t:g.t,j:0});
          if(w&&g.t!==wild)a.push({type:'add',t:g.t,j:1});
        }
      }
      for(const t of kinds)if(c[t])a.push({type:'drop',t});
    }else{
      const {t,from,rob}=s.last;
      if(!rob){
        if(km||!s.passed[p].skip.includes(t)){
          if(canKong(s)&&c[t]>=3)a.push({type:'kong',t,j:0});
          if(canKong(s)&&t!==wild&&c[t]>=2&&w)a.push({type:'kong',t,j:1});
          if(c[t]>=2)a.push({type:'pong',t});
        }
        if(eat&&t<27&&p===(from+1)%4){
          for(let i=t-Math.min(t%9,2);i<=t;i++)if(i%9<=6){
            const take=[i,i+1,i+2].filter(x=>x!==t);
            if(take.every(x=>c[x]))a.push({type:'eat',t,take});
          }
        }
      }
      a.push({type:'pass'});
    }
    return a;
  }
  const labels={drop:'打出',eat:'吃',pong:'碰',kong:'明杠',dark:'暗杠',add:'补杠',win:'胡',pick:'补摸',pass:'过'};
  function describe(a){
    if(a.type==='win')return '胡 · '+a.win.fan+'番';
    if(a.type==='pass')return '过';
    return labels[a.type]+(a.take?a.take.concat(a.t).sort((x,y)=>x-y).map(t=>t%9+1).join('')+tile(a.t)[1]:tile(a.t))+(a.j?'＋'+a.j+'飞':'');
  }
  function supplement(s,p){
    reset(s,p);
    if(s.tail.length)s.phase='tail';
    else {drawTile(s,p);s.after=true}
  }
  function meld(s,p,a,from){
    const h=s.hands[p],wild=tables[s.mode].wild;
    reset(s,p);
    const t=a.t,j=a.j||0;
    if(a.type==='add'){
      const g=s.melds[p].find(g=>g.kind==='pong'&&g.t===t);
      g.kind='add';g.tiles.push(j?wild:t);g.j=j;
      s.melds[p].splice(s.melds[p].indexOf(g),1);s.melds[p].push(g);
    }else{
      const take=a.take||filled((a.type==='pong'?2:a.type==='dark'?4:3)-j,t).concat(filled(j,wild));
      take.forEach(x=>remove(h,x));
      const tiles=a.type==='dark'?take:take.concat(t);
      s.melds[p].push({kind:a.type,t,tiles:tiles.sort((x,y)=>x-y),from,j});
    }
    note(s,names[p]+(a.type==='dark'?' 暗杠': ' '+describe(a)));
    if(!['eat','pong'].includes(a.type))supplement(s,p);
  }
  function settle(s,wins=[]){
    const {km}=tables[s.mode],delta=zeros(),lines=[],self=s.phase==='play';
    const from=self?null:s.last.from,rob=!self&&s.last.rob;
    function pay(payers,to,n,why){
      if(!payers.length)return;
      for(const p of payers){delta[p]-=n;delta[to]+=n}
      lines.push(why+' · '+payers.map(p=>names[p]).join('、')+' 各给 '+names[to]+' '+n+' 分');
    }
    for(const {p,win} of wins){
      const n=km?Math.max(1,win.fan):2**win.fan;
      if(self)pay(seats.filter(i=>i!==p),p,km?n*2:n,'自摸');
      else{
        pay([from],p,km?n*2:rob?3*n:n,rob?'抢杠':'点炮');
        if(km)pay(seats.filter(i=>i!==from&&!wins.some(x=>x.p===i)),p,n,'旁家');
      }
    }
    if(km)for(const p of seats)for(const g of s.melds[p]){
      if(g.tiles.length!==4)continue;
      if(wins.length&&s.after&&!rob&&p===from&&s.melds[p].at(-1)===g){lines.push('杠上炮 · 末杠免分');continue}
      pay(seats.filter(i=>i!==p),p,g.kind==='dark'?2:1,labels[g.kind]);
    }
    if(s.bonus)for(const p of seats)if(s.owned[p])pay(seats.filter(i=>i!==p),p,s.owned[p],'点鸡 ×'+s.owned[p]);
    const dealer=wins.length>1?from:wins.length?wins[0].p:km?(s.dealer+1)%4:s.dealer;
    s.scores=s.scores.map((n,i)=>n+delta[i]);
    s.books.push(delta);
    s.result={wins,delta,lines,from,rob,next:dealer};s.phase='done';
  }

  function reactions(s,last){
    s.last=last;s.phase='claim';s.votes=[];
    s.queue=[1,2,3].map(i=>(last.from+i)%4).filter(p=>choices(s,p).length>1);
    advance(s);
  }
  function advance(s){
    if(s.queue.length){s.actor=s.queue.shift();return}
    const {from,rob,add}=s.last;
    const wins=s.votes.filter(v=>v.type==='win');
    if(wins.length){settle(s,wins);return}
    if(rob){meld(s,from,add,from);return}
    for(const type of ['kong','pong','eat']){
      const pick=s.votes.find(v=>v.type===type);
      if(pick){
        s.rivers[from].pop();s.last.taken=true;
        meld(s,pick.p,pick,from);return;
      }
    }
    if(!left(s)){settle(s);return}
    drawTile(s,(from+1)%4);
  }
  function step(s,index){
    const legal=choices(s),a=legal[index];
    if(!Number.isInteger(index)||!a)throw Error('不能这样出牌');
    const p=s.actor,pass=s.passed[p],km=tables[s.mode].km;
    s.steps++;s.records.at(-1).moves.push(index);
    if(s.phase==='claim'){
      if(a.type!=='win'&&legal[0].type==='win')pass.fan=km?legal[0].win.fan:99;
      if(!km&&a.type==='pass'&&legal.some(x=>['pong','kong'].includes(x.type)))pass.skip.push(a.t??s.last.t);
      s.votes.push({...a,p});advance(s);
    }else if(a.type==='win')settle(s,[{p,win:a.win}]);
    else if(a.type==='pick'){
      drawTile(s,p,a.i);s.after=true;note(s,names[p]+' '+describe(a));
    }else if(a.type==='drop'){
      if(!km&&legal[0].type==='win')pass.fan=99;
      remove(s.hands[p],a.t);s.rivers[p].push(a.t);s.lastOut[p]=[a.t];
      note(s,names[p]+' 打出'+tile(a.t));
      reactions(s,{from:p,t:a.t,rob:false});
    }else if(a.type==='add'){
      const t=a.j?tables[s.mode].wild:a.t;
      remove(s.hands[p],t);note(s,names[p]+' 尝试补杠'+tile(a.t));
      reactions(s,{from:p,t,rob:true,add:a});
    }else meld(s,p,a,p);
    return s;
  }

  // This is the complete input to the computer player. In particular, votes,
  // deck order, other hands and the faces of closed kongs are absent.
  function view(s,p=s.actor){
    const known=s.hands[p].concat(s.tail,...s.rivers);
    s.melds.forEach((row,i)=>known.push(...groups(row.filter(g=>p===i||g.kind!=='dark'))));
    if(s.phase==='claim'&&s.last.rob)known.push(s.last.t);
    return {mode:s.mode,h:s.hands[p].slice(),melds:s.melds[p].map(g=>({...g,tiles:g.tiles.slice()})),
      left:left(s),tail:s.tail.slice(),known:tally(known),river:tally(s.rivers.flat()),legal:p===s.actor?choices(s):[]};
  }
  function waits(v,drop){
    const h=v.h.slice();if(drop!=null)remove(h,drop);
    if(h.length+v.melds.length*3!==13)return [];
    const list=[];
    for(const t of kinds)if(v.known[t]<4){
      const win=evaluate(v.mode,h.concat(t),v.melds,{draw:t});
      if(win)list.push({t,n:4-v.known[t],fan:win.fan,ron:!!evaluate(v.mode,h,v.melds,{out:t})});
    }
    return list;
  }
  // Maximise complete groups and useful two-tile shapes without sharing tiles.
  function potential(hand,open,wild){
    const c=tally(hand),w=c[wild]||0;
    if(w)c[wild]=0;
    let best=0;
    if(!open)best=2*Math.min(7,c.reduce((n,x)=>n+Math.floor(x/2),0))+Math.min(w,2)*1.2;
    function visit(start,m,d,head){
      while(start<34&&!c[start])start++;
      if(start===34){
        best=Math.max(best,m*3.6+Math.min(d,4-m)*1.56+head*1.9+Math.max(0,d-4+m)*0.18);
        return;
      }
      const t=start;
      c[t]--;
      if(c[t]>=2){
        c[t]-=2;visit(t,m+1,d,head);c[t]+=2;
      }
      if(c[t]){
        c[t]--;if(!head)visit(t,m,d,1);visit(t,m,d+1,head);c[t]++;
      }
      if(t<27){
        if(t%9<=6&&c[t+1]&&c[t+2]){
          c[t+1]--;c[t+2]--;visit(t,m+1,d,head);c[t+1]++;c[t+2]++;
        }
        for(let j=1;j<=2;j++)if(t%9+j<9&&c[t+j]){
          c[t+j]--;visit(t,m,d+1,head);c[t+j]++;
        }
      }
      visit(t+1,m,d,head);c[t]++;
    }
    visit(0,open,0,0);
    return best+w*2.15;
  }
  function recommend(v){
    const {legal,h,known,river,melds,tail}=v;
    const {wild}=tables[v.mode],open=melds.length;
    if(!legal.length)return null;
    if(legal[0].type==='win')return legal[0];
    const c=tally(h);
    function value(t){
      if(t===wild)return 20;
      let n=c[t]>=3?9:c[t]===2?3.8:0;
      if(t<27)for(const j of [-2,-1,1,2])if(t%9+j>=0&&t%9+j<9&&c[t+j])n+=Math.abs(j)===1?1.35:0.75;
      if(t<27)n+=(4-Math.abs(t%9-4))*.105;
      return n-known[t]*.13-river[t]*(v.left<20?.42:.09);
    }
    let best=-Infinity,pick;
    const base=legal.some(a=>a.type==='pass')?potential(h,open,wild):0;
    for(const a of legal){
      let score=base;
      const copy=h.slice(),t=a.t;
      if(a.type==='drop'){
        remove(copy,t);
        score=potential(copy,open,wild)-value(t)*.09;
        if(score>=15){
          const ready=waits(v,t);
          if(ready.length)score=40+ready.reduce((sum,r)=>sum+r.n*(1+r.fan*.12+(r.ron?.4:0)),0);
        }
      }else if(a.type==='pick'){
        score=evaluate(v.mode,h.concat(t),melds,{draw:t,after:true})?100:value(t);
      }else if(a.type==='eat'||a.type==='pong'){
        for(const x of a.take||[t,t])remove(copy,x);
        score=potential(copy,open+1,wild)-(a.type==='eat'?.46:.35);
      }else if(a.type!=='pass'){
        const size=a.type==='dark'?4:a.type==='add'?1:3;
        for(let i=0;i<size;i++)remove(copy,i<a.j?wild:t);
        const more=a.type==='add'?open:open+1;
        const target=potential(copy,more,wild);
        score=target+.65-a.j*1.8;
        if(tail.some(x=>evaluate(v.mode,copy.concat(x),more===open?melds:melds.concat({kind:a.type,t,tiles:filled(4,t)}),{after:true,draw:x})))score=90;
      }
      if(score>best||(a.type==='pass'&&score===best)){best=score;pick=a}
    }
    return pick;
  }
  const save=s=>JSON.stringify({v:1,mode:s.mode,limit:s.limit,bonus:s.bonus,records:s.records});
  function load(str){
    if(typeof str!=='string'||str.length>50000)return null;
    try{
      const o=JSON.parse(str);
      if(o.v!==1||!Array.isArray(o.records)||!o.records.length||o.records.length>o.limit||
        typeof o.mode!=='string'||typeof o.bonus!=='boolean'||![1,8].includes(o.limit))return null;
      let s=null;
      for(const r of o.records){
        if(!Array.isArray(r.moves)||r.moves.length>600||!Array.isArray(r.deck))return null;
        s=s?next(s,r.deck):fresh(o.mode,o.limit,o.bonus,r.deck);
        for(const i of r.moves)step(s,i);
      }
      return s;
    }catch{return null}
  }
  const api={tables,names,tile,describe,labels,shuffled,fresh,next,step,choices,view,waits,recommend,save,load,left,evaluate};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Yunma=api;
})(globalThis);
