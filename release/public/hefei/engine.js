'use strict';
const Anhui = (() => {
  const seats = [0,1,2,3], names = ['你','小满','白露','谷雨'];
  const suit = t => Math.floor(t/9), rank = t => t%9+1;
  const label = (id,t) => t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[suit(t)] :
    id==='wh' ? '风' : ['东','南','西','北','中','发','白'][t-27];
  const range = n => Array.from({length:n},(_,i)=>i);
  const hf = range(27).filter(t=>rank(t)>1 && rank(t)<9);
  const rules = {
    hf:{city:'合肥',title:'八支',tiles:hf,gate:true,closed:true},
    que:{city:'合肥',title:'必缺一门',tiles:hf,gate:true,closed:true,strict:true},
    bb:{city:'蚌埠',title:'推倒胡',tiles:range(34),tail:14},
    wh:{city:'芜湖',title:'风牌八支',tiles:range(28),gate:true}
  };
  function deck(id){return rules[id].tiles.flatMap(t=>[t,t,t,t])}
  function counts(cards) {
    const c=Array(34).fill(0);
    for(const t of cards)c[t]++;
    return c;
  }
  function groups(melds){return melds.flatMap(m=>Array(m.kind==='碰'?3:4).fill(m.t))}
  function suits(cards){
    const a=[0,0,0,0];
    for(const t of cards)a[suit(t)]++;
    return a;
  }
  function gate(id,a){
    return (!rules[id].gate || Math.max(...a.slice(0,3))>=8) &&
      (!rules[id].strict || a.slice(0,3).includes(0));
  }
  // Enumerate instead of greedily removing runs. A quad may also form two pairs.
  function shapes(id,hand,melds=[]){
    const out=[], all=hand.concat(groups(melds)), r=rules[id];
    if(hand.length!==14-3*melds.length || !gate(id,suits(all)) ||
      all.some(t=>!r.tiles.includes(t)) || counts(all).some(n=>n>4))return out;
    const c=counts(hand), runs=[], sets=[];
    if(r.closed && !melds.length && c.every(n=>n%2===0))
      out.push({seven:true,runs:[],sets:[]});
    function split(pair){
      const t=c.findIndex(n=>n>0);
      if(t<0){
        if(pair>=0)out.push({pair,runs:[...runs],sets:[...sets]});
        return;
      }
      if(pair<0 && c[t]>=2){c[t]-=2;split(t);c[t]+=2}
      if(c[t]>=3){c[t]-=3;sets.push(t);split(pair);sets.pop();c[t]+=3}
      if(t<27 && rank(t)<=7 && c[t+1] && c[t+2]){
        c[t]--;c[t+1]--;c[t+2]--;runs.push(t);
        split(pair);
        runs.pop();c[t]++;c[t+1]++;c[t+2]++;
      }
    }
    split(-1);
    return out;
  }
  function waits(id,h,m=[]){return rules[id].tiles.filter(t=>shapes(id,h.concat(t),m).length)}
  function without(h,t,n=1){
    const a=h.slice();
    while(n--){const i=a.indexOf(t);if(i<0)throw Error('缺牌');a.splice(i,1)}
    return a;
  }
  function price(id,h,m,ctx){
    const options=shapes(id,h,m);
    if(!options.length)return null;
    const {self,after,t,first}=ctx, all=h.concat(groups(m)), a=suits(all);
    const peak=Math.max(...a.slice(0,3)), colors=a.slice(0,3).filter(Boolean).length;
    const single=id==='wh' && t<27 && waits(id,without(h,t),m).length===1;
    let best;
    for(const {seven,sets,runs} of options){
      let sum=0,dealer=0;
      const lines=[];
      function add(name,n){if(n){sum+=n;lines.push([name,n])}}
      const dark=m.filter(x=>x.kind==='暗杠').length;
      const open=m.filter(x=>x.kind==='明杠'||x.kind==='补杠').length;
      const alive=sets.concat(m.filter(x=>x.kind==='碰').map(x=>x.t))
        .filter(x=>runs.some(y=>y<=x && x<=y+2)).length;
      const double=a.slice(0,3).filter(n=>n>=8).length===2;
      if(rules[id].closed){
        add('底分',15);add('超八支',peak-8);
        if(colors===1)add('清一色',100);
        if(colors===2)add('缺一门',2);
        if(double)add('双八支',50);
        if(seven){
          const k=counts(h).filter(n=>n===4).length;
          add(k>1?'双豪华七对':k?'豪华七对':'七对',k>1?100:k?50:10);
        }
        add('暗杠',dark*4);add('坎',sets.length);add('活',alive*4);
        for(const x of new Set(runs)){
          const n=Math.floor(runs.filter(y=>y===x).length/2);
          add('双铺子',n*4);
        }
        for(const n of counts(all.map(rank)))if(n>=5)add(n>=10?'十会':'会',n>=10?100:n-4);
        if(after)add('杠上开花翻倍',sum);
      }else if(id==='bb'){
        add(self?'自摸':'接炮',self?2:1);
        add('明杠',open);add('暗杠',dark*2);
        dealer=1;
        if(after || ctx.shot){dealer*=2;add(after?'杠上花翻倍':'杠后炮翻倍',sum)}
      }else{
        const middle=single && runs.includes(t-1);
        dealer=(self?8:4)+(middle?2:0);
        add(middle?'压档底分':'底分',dealer);
        add('支分'+(self?'':'折半'),Math.ceil((peak+(middle?rank(t):0))/(self?1:2)));
        add('明杠',open*2);add('暗杠',dark*4);
        const bonus=[];
        if(!runs.length)bonus.push('对对胡');
        if(runs.some(y=>rank(y)===1 && runs.includes(y+3) && runs.includes(y+6)))bonus.push('通天');
        if(alive)bonus.push('四核');
        if(colors===1 && a[3])bonus.push('混一色');
        const big=first?'天胡':double?'双八支':alive>=2?'双四核':colors===1&&!a[3]?'清一色':
          bonus.length+Number(!!after)>2?'三嘴起交':'';
        if(big)add(big+' · 交',100);
        else{
          for(const key of bonus)add(key,self?40:20);
          if(after)add('杠后开花',20);
        }
      }
      if(!best || best.sum<sum)best={sum,lines,dealer};
    }
    return best;
  }

  function start(id='hf',length=1,seed=Math.floor(Math.random()*4294967296)){
    if(!Object.hasOwn(rules,id) || ![1,8].includes(length) || !Number.isInteger(seed) ||
      seed<0 || seed>4294967295)throw Error('牌桌参数错误');
    const s={id,length,seed,rng:seed,dealer:0,history:[],scores:[0,0,0,0],moves:[]};
    deal(s);return s;
  }
  function deal(s){
    const wall=deck(s.id);
    for(let i=wall.length-1;i>0;i--){
      s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;
      const j=Math.floor((i+1)*s.rng/4294967296);
      [wall[i],wall[j]]=[wall[j],wall[i]];
    }
    Object.assign(s,{wall,hands:seats.map(()=>wall.splice(0,13)),melds:seats.map(()=>[]),
      lastOut:[], rivers:seats.map(()=>[]),passed:seats.map(()=>[]),events:[],result:null,
      pending:null,last:null,throws:0,raised:false,queue:[],first:[],sea:[],drawn:null});
    draw(s,s.dealer,false);
  }
  const left=s=>s.wall.length-(rules[s.id].tail||0);
  function announce(s,msg){s.events.unshift(msg);s.events.length=Math.min(7,s.events.length)}
  function draw(s,p,after){
    if(left(s)<=0)return finish(s,-1);
    s.passed[p]=[];
    const t=after?s.wall.shift():s.wall.pop();
    const sea=rules[s.id].closed && left(s)<4;
    Object.assign(s,{turn:p,phase:sea?'sea':'turn',drawn:t,after});
    s.hands[p].push(t);
    if(sea && !shapes(s.id,s.hands[p],s.melds[p]).length)skipSea(s);
  }
  function skipSea(s){
    s.sea.push(s.hands[s.turn].pop());
    announce(s,names[s.turn]+' 海底过');
    draw(s,(s.turn+1)%4,false);
  }
  function actions(s){
    if(s.result)return [];
    const p=s.turn,h=s.hands[p],m=s.melds[p],out=[];
    if(s.phase==='react')return [...s.queue[0].choices,'过'];
    if(s.phase==='sea')return ['胡','过'];
    if(s.drawn!==null && shapes(s.id,h,m).length)out.push('胡');
    if(s.drawn!==null && left(s)>(rules[s.id].closed?4:0)){
      const c=counts(h);
      for(const t of new Set(h)){
        if(c[t]===4)out.push('暗杠'+t);
        if(m.some(x=>x.t===t && x.kind==='碰'))out.push('补杠'+t);
      }
    }
    return out.concat([...new Set(h)].map(t=>'打'+t));
  }
  function offer(s,t,rob){
    const from=s.turn,r=rules[s.id],queue=[],others=[];
    s.pending={t,from,rob,shot:s.after&&!rob};
    for(let i=1;i<4;i++){
      const p=(from+i)%4,h=s.hands[p];
      if(!s.passed[p].includes(t) && shapes(s.id,h.concat(t),s.melds[p]).length)
        queue.push({p,choices:['胡']});
      if(!rob && !r.closed && left(s)>0){
        const n=counts(h)[t];
        if(n>=2)others.push({p,choices:n===3?['明杠','碰']:['碰']});
      }
    }
    s.queue=queue.concat(others);
    advance(s);
  }
  function advance(s){
    if(s.queue.length){s.phase='react';s.turn=s.queue[0].p;return}
    const {from,t,rob}=s.pending;
    s.pending=null;
    if(rob){
      s.hands[from]=without(s.hands[from],t);
      s.melds[from].find(x=>x.t===t).kind='补杠';
      draw(s,from,true);
    }else draw(s,(from+1)%4,false);
  }
  function finish(s,w){
    const delta=[0,0,0,0],q=s.pending,self=!q;
    let bill=null,reason='流局',tiles=[],t=null;
    if(s.raised){for(const p of seats)delta[p]=p===s.dealer?-3:1}
    if(w>=0){
      reason=self?(s.phase==='sea'?'海底自摸':s.after?'杠上开花':'自摸'):q.rob?'抢补杠':'接炮';
      t=self?s.drawn:q.t;
      tiles=self?s.hands[w].slice():s.hands[w].concat(t);
      bill=price(s.id,tiles,s.melds[w],{t,self,after:self&&s.after,shot:q?.shot,
        first:self&&!s.throws&&!s.after});
      for(const p of seats)if(p!==w && (self || p===q.from)){
        const amount=bill.sum+([p,w].includes(s.dealer)?bill.dealer:0);
        delta[p]-=amount;delta[w]+=amount;
      }
    }
    s.phase='done';
    s.result={w,reason,delta,bill,t,tiles,from:q?.from??null};
    s.history.push({w,reason,delta,dealer:s.dealer});
    seats.forEach(p=>s.scores[p]+=delta[p]);
  }
  function step(s,a){
    if(a==='下一局' && s.result && s.history.length<s.length){
      if(s.id!=='bb'||(s.result.w>=0 && s.result.w!==s.dealer))s.dealer=(s.dealer+1)%4;
      s.moves.push(a);deal(s);return s;
    }
    if(!actions(s).includes(a))throw Error('不合法的行动');
    s.moves.push(a);
    const p=s.turn,q=s.pending,h=s.hands[p],who=names[p];
    if(a==='胡')finish(s,p);
    else if(a==='过'){
      if(s.phase==='sea')skipSea(s);
      else{
        if(s.queue.shift().choices.includes('胡') && rules[s.id].closed)s.passed[p].push(q.t);
        advance(s);
      }
    }else if(q){
      s.rivers[q.from].pop();s.last=null;
      s.hands[p]=without(h,q.t,a==='碰'?2:3);
      s.melds[p].push({kind:a,t:q.t,from:q.from});
      announce(s,who+' '+a+' '+label(s.id,q.t));
      Object.assign(s,{phase:'turn',drawn:null,after:false,pending:null,queue:[]});
      if(a==='明杠')draw(s,p,true);
    }else{
      const t=Number(a.slice(a.startsWith('打')?1:2));
      const kind=a.replace(/\d+$/,'');
      // The solo log is read by seat zero, even during another seat's turn.
      announce(s,who+' '+kind+(kind==='暗杠' && p!==0?'':' '+label(s.id,t)));
      if(a.startsWith('补'))offer(s,t,true);
      else if(a.startsWith('暗')){
        s.hands[p]=without(h,t,4);s.melds[p].push({kind:'暗杠',t});
        draw(s,p,true);
      }else{
        s.hands[p]=without(h,t);s.rivers[p].push(t);s.lastOut[p]=[t];s.last={p,t};s.throws++;
        if(s.id==='bb' && s.throws<=4){
          s.first.push(t);
          if(s.throws===4 && s.first.every(x=>x===t) && s.melds.every(ms=>!ms.length)){
            s.raised=true;announce(s,'四家同首张 · 抬庄');
          }
        }
        offer(s,t,false);
      }
    }
    return s;
  }

  function visibleTiles(s,viewer){
    return s.rivers.flat().concat(s.melds.flatMap((sets,seat)=>
      groups(seat===viewer?sets:sets.filter(m=>m.kind!=='暗杠'))));
  }
  // Decision boundary: no remaining wall, shuffle seed, replay or other hands.
  function view(s){
    const p=s.turn;
    return {id:s.id,hand:s.hands[p].slice(),melds:s.melds[p].map(x=>({...x})),
      visible:visibleTiles(s,p),left:left(s),
      pending:s.pending?.t,choices:actions(s)};
  }
  // Standard shanten. Branch on the first tile and restore the multiset on return.
  function distance(id,h,m){
    const c=counts(h);
    let best=8;
    if(!m.length && rules[id].closed)best=6-c.reduce((a,b)=>a+Math.floor(b/2),0);
    function visit(i,g,d,pair){
      if(best===0)return;
      while(i<34 && !c[i])i++;
      if(i===34){best=Math.min(best,8-2*g-Math.min(4-g,d)-pair);return}
      c[i]--;
      if(c[i]>=2){c[i]-=2;visit(i,g+1,d,pair);c[i]+=2}
      if(i<27 && rank(i)<=7 && c[i+1] && c[i+2]){
        c[i+1]--;c[i+2]--;visit(i,g+1,d,pair);c[i+1]++;c[i+2]++;
      }
      if(c[i]){
        c[i]--;
        if(!pair)visit(i,g,d,1);
        if(g+d<4)visit(i,g,d+1,pair);
        c[i]++;
      }
      if(i<27 && g+d<4)for(const gap of [1,2])if(rank(i)+gap<=9 && c[i+gap]){
        c[i+gap]--;visit(i,g,d+1,pair);c[i+gap]++;
      }
      visit(i+1,g,d,pair);
      c[i]++;
    }
    visit(0,m.length,0,0);
    return best;
  }
  function evaluate(v,h,m,seen){
    const a=suits(h.concat(groups(m))).slice(0,3);
    const d=distance(v.id,h,m), r=rules[v.id];
    const gap=Math.max(0,r.gate?7-Math.max(...a):0,r.strict?Math.min(...a):0);
    const listen=d===0 && gap===0?waits(v.id,h,m):[];
    const live=listen.reduce((n,x)=>n+4-seen[x],0);
    let value=live?500+live*6:-Math.max(d,gap)*23-d*7-gap*6;
    if(r.gate)value+=Math.min(8,Math.max(...a))*2;
    const c=counts(h);
    for(const t of new Set(h)){
      if(c[t]===1 && seen[t]===4)value-=1;
      if(t<27){
        if(rank(t)<9 && c[t+1])value+=1.1;
        if(rank(t)<8 && c[t+2])value+=0.42;
        if(rank(t)>=3 && rank(t)<=7)value+=0.15;
      }
    }
    if(!listen.length && d===0)value-=18;
    return {value,listen,live,d,gap};
  }
  function advise(v){
    const {id,hand,choices,melds,pending}=v;
    if(choices.includes('胡'))return {a:'胡',note:'牌型与桌规都已满足，可以胡牌。'};
    const seen=counts(hand.concat(v.visible));
    if(choices.includes('过')){
      const stay=evaluate(v,hand,melds,seen);
      const m=melds.concat({kind:'碰',t:pending});
      const h=without(hand,pending,2);
      const take=Math.max(...[...new Set(h)].map(t=>evaluate(v,without(h,t),m,seen).value));
      const kong=choices.includes('明杠') && evaluate(v,without(hand,pending,3),
        melds.concat({kind:'明杠',t:pending}),seen).value>=stay.value-4;
      return kong?{a:'明杠',note:'四张成杠，还能补摸一张。'}:
        take>stay.value+2?{a:'碰',note:'碰成一副后，余牌更容易成形。'}:
        {a:'过',note:'先保留原来的搭子。'};
    }
    let best={value:-Infinity};
    for(const a of choices)if(a.startsWith('打')){
      const t=Number(a.slice(1)),x=evaluate(v,without(hand,t),melds,seen);
      x.value+=seen[t]*(v.left<10?0.45:0.08);
      if(x.value>best.value)best={...x,a,t};
    }
    for(const a of choices)if(a.includes('杠')){
      const t=Number(a.slice(2)),dark=a.startsWith('暗');
      const m=dark?melds.concat({kind:'暗杠',t}):melds.map(x=>x.t===t?{kind:'补杠',t}:x);
      if(evaluate(v,without(hand,t,dark?4:1),m,seen).value>=best.value-5)
        return {a,note:'成杠补摸，保留余牌组合。'};
    }
    best.note=best.live?'听 '+best.listen.map(t=>label(id,t)).join('、')+' · 未见 '+best.live+' 张':
      best.gap?'先集中花色，照顾本桌胡牌门槛。':'优先保留成组牌和相邻牌。';
    return best;
  }
  // Reconstruct only legal states. The checksum detects truncated or damaged journals.
  function digest(str){
    let n=5381;
    for(let i=0;i<str.length;i++)n=(Math.imul(n,33)^str.charCodeAt(i))>>>0;
    return n;
  }
  function save(s){
    const data=JSON.stringify([1,s.id,s.length,s.seed,s.moves]);
    return JSON.stringify([digest(data),data]);
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>30000)return null;
      const [sum,data]=JSON.parse(raw);
      if(typeof data!=='string'||digest(data)!==sum)return null;
      const [version,id,length,seed,moves]=JSON.parse(data);
      if(version!==1||!Array.isArray(moves)||moves.length>2000)return null;
      const s=start(id,length,seed);
      for(const a of moves)step(s,a);
      return s;
    }catch{return null}
  }
  return {names,rules,label,deck,suits,groups,shapes,waits,price,start,actions,step,left,
    visibleTiles,view,advise,save,restore,without,counts};
})();
if(typeof module!=='undefined')module.exports=Anhui;
