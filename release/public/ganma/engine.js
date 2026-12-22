'use strict';
const Ganma = (() => {
  const seats = [0,1,2,3];
  const types = Array.from({length:34}, (_,i)=>i);
  const names = types.map(t => t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)] : '东南西北中发白'[t-27]);
  const rules = {
    nc:{city:'南昌',tag:'上下翻精',desc:'开局下翻 · 留十七墩 · 用精可接炮'},
    gz:{city:'赣州',tag:'四向冲关',desc:'终局三次下翻 · 摸到精墩止 · 用精平胡限自摸'}
  };
  const next = t => t<27 ? (t%9===8?t-8:t+1) : t===30?27:t===33?31:t+1;
  const value = (t,j) => t===j ? 2 : t===next(j) ? 1 : 0;
  const count = a => {const c=Array(34).fill(0);for(const t of a)c[t]++;return c};
  const remove = (a,t) => {const i=a.indexOf(t);if(i<0)throw Error('缺牌');a.splice(i,1)};
  const sum = a=>a.reduce((n,x)=>n+x,0);
  const unique = a=>[...new Set(a)];
  const seq = types.filter(t=>t<27 && t%9<7).map(t=>[t,t+1,t+2]);
  for (const t of seats) seq.push([27,28,29,30].filter(x=>x!==27+t));
  seq.push([31,32,33]);
  const runs = types.map(t=>seq.filter(a=>a.includes(t)));

  // Remove the lowest remaining tile. Its partners may be real tiles or wild,
  // even when a matching real tile would also fit a later group.
  function groups(c,w,pair,pungs=false) {
    const t=c.findIndex(n=>n>0);
    if(t<0)return w>=(pair?2:0) && (w-(pair?2:0))%3===0;
    for(let n=pair?2:3;n<=3;n++){
      const take=Math.min(c[t],n);
      if(n-take>w)continue;
      c[t]-=take;
      const ok=groups(c,w-n+take,pair && n===3,pungs);
      c[t]+=take;
      if(ok)return true;
    }
    if(pungs)return false;
    for(const row of runs[t]){
      const [a,b]=row.filter(x=>x!==t);
      if(a<t && b<t) continue; // two wild partners already covered by a triplet
      c[t]--;
      for(let i=Number(c[a]>0);i>=0;i--)for(let k=Number(c[b]>0);k>=0;k--){
        if(i+k===0 || 2-i-k>w)continue;
        c[a]-=i;c[b]-=k;
        const ok=groups(c,w-2+i+k,pair);
        c[a]+=i;c[b]+=k;
        if(ok){c[t]++;return true}
      }
      c[t]++;
    }
    return false;
  }
  function scattered(c){
    if(c.some(n=>n>1))return false;
    let capacity=7;
    for(let s=0;s<27;s+=9){
      let last=-3,used=0;
      for(let i=0;i<9;i++)if(c[s+i]){
        if(i-last<3)return false;
        used+=1+Math.floor((i-last-3)/3);last=i;
      }
      capacity+=used+Math.floor((8-last)/3);
    }
    return capacity>=14;
  }
  function shape(hand,melds,j,wild) {
    const c=count(hand);
    let w=0;
    if(wild){w=c[j]+c[next(j)];c[j]=c[next(j)]=0}
    if(!melds.length){
      if(scattered(c)){
        const stars=types.slice(27).every(t=>hand.includes(t));
        return stars?['七星十三烂',4]:['十三烂',2];
      }
      if(sum(c.map(n=>n%2))<=w)return ['七对',2];
    }
    if(!melds.some(m=>m.kind==='吃') && groups(c,w,true,true))return ['碰碰胡',2];
    return groups(c,w,true)?['平胡',1]:null;
  }
  function win(hand,melds,j) {
    if(hand.length!==14-3*melds.length)return null;
    const natural=shape(hand,melds,j,false);
    const result=natural || (hand.some(t=>value(t,j)) && shape(hand,melds,j,true));
    return result?{name:result[0],factor:result[1],german:!!natural}:null;
  }
  function fishing(before,j){
    const c=count(before),w=c[j]+c[next(j)];
    c[j]=c[next(j)]=0;
    return w>0 && groups(c,w-1,false);
  }
  function jingRow(hands,j){
    const raw=hands.map(h=>sum(h.map(t=>value(t,j))));
    const solo=raw.filter(Boolean).length===1;
    const points=raw.map(n=>n*Math.max(1,n-3)*(solo?2:1));
    return {raw,solo,points,delta:points.map(n=>4*n-sum(points))};
  }
  const owned = p=>p.hand.concat(p.melds.flatMap(m=>m.tiles));
  function deal(seed,rule='nc',dealer=0){
    if(!Object.hasOwn(rules,rule)||!seats.includes(dealer))throw Error('牌桌无效');
    let n=seed>>>0;
    const random=max=>{
      n=(n+0x6D2B79F5)>>>0;
      let x=Math.imul(n^n>>>15,1|n);
      x^=x+Math.imul(x^x>>>7,61|x);
      return Math.floor(((x^x>>>14)>>>0)/4294967296*max);
    };
    const deck=Array.from({length:136},(_,i)=>i%34);
    for(let i=135;i>0;i--){const k=random(i+1);[deck[i],deck[k]]=[deck[k],deck[i]]}
    const players=seats.map(()=>({hand:[],melds:[],river:[]}));
    for(let i=0;i<53;i++)players[(dealer+i)%4].hand.push(deck.shift());
    const dice=[random(6)+1,random(6)+1];
    const at=deck.length-2*sum(dice);
    const j=deck[at],lower=rule==='nc'?[deck[at+1]]:[deck[at+1],deck[at-1],deck[at+3]];
    // In the four-direction game the adjacent lower tile is also reserved.
    const wall=deck.splice(0,rule==='nc'?deck.length-34:at);
    if(rule==='gz')wall.pop();
    const opening=rule==='nc'?jingRow(players.map(owned),lower[0]):null;
    return {seed,rule,dealer,dice,j,lower,opening,players,wall,turn:dealer,actor:dealer,
      phase:'play',draw:players[dealer].hand.at(-1),kong:false,discards:0,history:[],log:[],pending:null,result:null};
  }
  function settle(s,winner=-1,from=-1,rob=false){
    const {players,j,dealer,rule}=s;
    const hands=players.map(owned),rows=[];
    function bonus(name,t,r=jingRow(hands,t)){rows.push({name,t,...r})}
    if(s.opening)bonus('起手下翻',s.lower[0],s.opening);
    else s.lower.forEach((t,i)=>bonus(['下翻','左翻','右翻'][i],t));
    bonus('上精',j);
    const kong=players.map(p=>sum(p.melds.map(m=>m.tiles.length===4?(value(m.tiles[0],j)?10:2):0)));
    if(kong.some(Boolean))rows.push({name:'杠分',points:kong,delta:kong.map(x=>4*x-sum(kong))});
    const tags=[];
    let tile=null;
    if(winner>=0){
      const p=players[winner],self=from<0;
      tile=p.hand.at(-1);
      const h=win(p.hand,p.melds,j);
      const earth=self?s.discards===0:s.discards===1&&!rob;
      const hook=self && fishing(p.hand.slice(0,-1),j);
      const pure=h.german && !hands.flat().some(t=>value(t,j));
      const german=pure?4:h.german?2:1;
      let base=h.factor,add=0;
      tags.push(h.name+' ×'+base);
      if(earth){
        tags.push((self?'天胡':'地胡')+' ×'+(rule==='nc'?20:32));
        base*=rule==='nc'?20:32;
      }else if(self){
        tags.push(s.kong?'杠开 ×4':'自摸 ×2');base*=s.kong?4:2;
      }else tags.push(rob?'抢杠 · 补杠家 ×4':'接炮 · 出牌家 ×2');
      if(h.german){tags.push((pure?'德中德':'德国')+' ×'+german+' +5');base*=german;add+=5}
      if(hook){tags.push('精钓 ×2'+(rule==='nc'?' +5':''));base*=2;if(rule==='nc')add+=5}
      tags.push('涉及庄家 ×2');
      const delta=seats.map(i=>i===winner?0:-(base*(i===dealer||winner===dealer?2:1)*(i===from&&!earth?(rob?4:2):1)+add));
      delta[winner]=-sum(delta);
      rows.push({name:'胡分',delta});
    }
    s.result={winner,from,rob,tile,tags,rows,delta:seats.map(i=>sum(rows.map(r=>r.delta[i])))};
    s.phase='end';s.pending=null;s.actor=-1;
  }
  function draw(s,i,kong=false){
    if(!s.wall.length)return settle(s);
    s.turn=s.actor=i;s.phase='play';s.kong=kong;s.pending=null;
    s.draw=kong?s.wall.pop():s.wall.shift();
    s.players[i].hand.push(s.draw);
  }
  function response(s,i,stage){
    const {t,rob}=s.pending,p=s.players[i],c=count(p.hand);
    if(stage===0){
      const h=win([...p.hand,t],p.melds,s.j);
      return h && (s.rule==='nc'||rob||h.german||h.name!=='平胡')?['胡']:[];
    }
    if(rob || !s.wall.length)return [];
    if(stage===1)return c[t]>=3?['明杠','碰']:c[t]>=2?['碰']:[];
    return runs[t].filter(a=>a.every(x=>x===t||c[x])).map(a=>'吃'+a.join(','));
  }
  function advance(s){
    const q=s.pending;
    while(++q.pos<7){
      const i=(s.turn+1+q.pos%3)%4;
      const options=response(s,i,Math.floor(q.pos/3));
      if(options.length){s.actor=i;s.phase='claim';q.options=options;return}
    }
    if(q.rob){
      const p=s.players[s.turn],m=p.melds.find(m=>m.kind==='碰'&&m.tiles[0]===q.t);
      m.kind='补杠';m.tiles.push(q.t);draw(s,s.turn,true);
    }else draw(s,(s.turn+1)%4);
  }
  function legal(s){
    if(s.phase==='end')return [];
    if(s.phase==='claim')return [...s.pending.options,'过'];
    const p=s.players[s.turn],a=unique(p.hand).map(t=>'打'+t);
    if(s.draw!==null){
      if(win(p.hand,p.melds,s.j))a.unshift('胡');
      if(s.wall.length && s.discards>0){
        count(p.hand).forEach((n,t)=>{if(n===4)a.push('暗杠'+t)});
        for(const m of p.melds)if(m.kind==='碰'&&p.hand.includes(m.tiles[0]))a.push('补杠'+m.tiles[0]);
      }
    }
    return a;
  }
  function step(s,a){
    if(!legal(s).includes(a))throw Error('当前不能这样出牌');
    s.history.push(a);
    const i=s.actor,p=s.players[i],q=s.pending;
    if(a==='过')return advance(s);
    if(a==='胡'){
      if(!q)return settle(s,i);
      if(!q.rob)s.players[s.turn].river.pop();
      p.hand.push(q.t);return settle(s,i,s.turn,q.rob);
    }
    if(q){
      s.players[s.turn].river.pop();
      const chi=a.startsWith('吃');
      const tiles=chi?a.slice(1).split(',').map(Number):Array(a==='碰'?3:4).fill(q.t);
      const use=tiles.slice();remove(use,q.t);use.forEach(t=>remove(p.hand,t));
      const kind=chi?'吃':a;
      p.melds.push({kind,tiles,from:s.turn});
      s.log.push([i,kind,q.t]);
      s.turn=i;s.phase='play';s.pending=null;s.draw=null;s.kong=false;
      if(a==='明杠')draw(s,i,true);
      return;
    }
    const kind=a.startsWith('打')?'打':a.slice(0,2),t=Number(a.slice(kind.length));
    s.log.push([i,kind,t]);
    if(kind==='暗杠'){
      const tiles=Array(4).fill(t);tiles.forEach(x=>remove(p.hand,x));
      p.melds.push({kind,tiles,from:i});return draw(s,i,true);
    }
    remove(p.hand,t);
    if(kind==='打'){p.river.push(t);p.lastOut=[t];s.discards++}
    s.pending={t,rob:kind==='补杠',pos:-1};advance(s);
  }

  // This is the entire input to the adviser and computer seats.
  function view(s){
    const p=s.players[s.actor];
    return {hand:p.hand.slice(),melds:p.melds.slice(),j:s.j,rule:s.rule,
      seen:[s.j,...(s.opening?s.lower:[]),...s.players.flatMap(x=>x.river.concat(x.melds.flatMap(m=>m.tiles))),
        ...(s.pending?.rob?[s.pending.t]:[])],
      tile:s.pending?.t,options:legal(s)};
  }
  function waits(v,hand){
    const c=count(hand.concat(v.seen));
    return types.filter(t=>c[t]<4 && win([...hand,t],v.melds,v.j)).map(t=>({t,n:4-c[t]}));
  }
  // Prefer an actual ready hand, then intact groups, then flexible pairs.
  function potential(hand,j,open){
    const c=count(hand);
    let score=open*12;
    for(const t of [j,next(j)]){score+=c[t]*(12+value(t,j));c[t]=0}
    const pairs=sum(c.map(x=>x>>1));
    let loose=0;
    for(let t=0;t<34;t++)if(c[t]){
      if(c[t]>=3){score+=12;c[t]-=3}
      while(c[t]){
        const row=runs[t].find(a=>a.every(x=>c[x]));
        if(!row)break;
        for(const x of row)c[x]--;
        score+=12;
      }
    }
    for(let t=0;t<34;t++)if(c[t]){
      if(c[t]===2)score+=5;
      for(const x of unique(runs[t].flat()))if(x>t && c[x])loose+=t>=27?2.7:x-t===1?3.4:2;
      if(t<27)score+=Math.min(t%9,8-t%9)*0.11;
    }
    score+=loose;
    if(!open){
      let far=0,last=-9;
      for(const t of unique(hand).sort((a,b)=>a-b)){
        if(t>=27||Math.floor(last/9)!==Math.floor(t/9)||t-last>=3){far++;last=t}
      }
      score=Math.max(score,pairs*7.8,far>=11?far*3.2:0);
    }
    return score;
  }
  function advice(v){
    const {options,hand,j,melds,tile}=v;
    if(options.includes('胡'))return {action:'胡',why:'已经成牌，可以直接收局。'};
    const gang=options.find(a=>a.includes('杠'));
    if(gang)return {action:gang,why:'杠有独立积分，还能补摸一张。'};
    if(options.includes('过')){
      let action='过',best=potential(hand,j,melds.length)+0.5;
      const ready=waits(v,hand).length>0;
      for(const a of options){
        if(a==='过'||ready)continue;
        const use=a==='碰'?[tile,tile,tile]:a.slice(1).split(',').map(Number);
        remove(use,tile);
        if(use.some(x=>value(x,j)))continue;
        const rest=hand.slice();use.forEach(t=>remove(rest,t));
        for(const d of unique(rest)){
          const h=rest.slice();remove(h,d);
          const score=potential(h,j,melds.length+1)+value(tile,j)*5;
          if(score>best){action=a;best=score}
        }
      }
      return {action,why:action==='过'?'保留目前的搭子和精牌。':'先固定一副，减少散张。'};
    }
    let best=-Infinity,result;
    for(const t of unique(hand)){
      const rest=hand.slice();remove(rest,t);
      const ready=waits({...v,seen:[...v.seen,t]},rest);
      const n=sum(ready.map(x=>x.n));
      const score=potential(rest,j,melds.length)+(n?100+n*1.7:0)-value(t,j)*7;
      if(score>best){
        best=score;
        result={action:'打'+t,ready,why:n?'可自摸 '+ready.length+' 种，未见约 '+n+' 张。':'保留精牌和较易成组的搭子。'};
      }
    }
    return result;
  }
  function create(seed,rule='nc',humans=1,limit=1){
    if(![1,2,4].includes(humans)||![1,8].includes(limit))throw Error('模式无效');
    return {rule,humans,limit,round:deal(seed,rule),records:[],totals:[0,0,0,0]};
  }
  function play(m,a){
    step(m.round,a);
    if(m.round.result)m.totals=m.totals.map((x,i)=>x+m.round.result.delta[i]);
  }
  function again(m,seed){
    const r=m.round;
    if(!r.result || m.records.length+1>=m.limit)throw Error('不能换局');
    m.records.push({seed:r.seed,history:r.history,delta:r.result.delta,winner:r.result.winner});
    m.round=deal(seed,m.rule,r.result.winner<0?r.dealer:r.result.winner);
  }
  function save(m){
    const games=m.records.concat(m.round).map(({seed,history})=>[seed,history]);
    return JSON.stringify([1,m.rule,m.humans,m.limit,games]);
  }
  function restore(str){
    try{
      if(typeof str!=='string'||str.length>64000)return null;
      const [version,rule,h,l,games]=JSON.parse(str);
      if(version!==1 || !Array.isArray(games)||!games.length||games.length>l)return null;
      let m;
      for(const [seed,history] of games){
        if(seed!==(seed>>>0)||!Array.isArray(history)||history.length>600)return null;
        if(!m)m=create(seed,rule,h,l);else again(m,seed);
        for(const a of history)play(m,a);
      }
      return save(m)===str?m:null;
    }catch{return null}
  }
  return {rules,names,next,value,win,fishing,jingRow,deal,legal,step,view,waits,advice,create,play,again,save,restore};
})();
if(typeof module!=='undefined')module.exports=Ganma;
