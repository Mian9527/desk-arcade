'use strict';
const Changma = (() => {
  const tables = {
    double: { name:'长沙双鸟', birds:2, flip:2, starters:4, openingBirds:true },
    single: { name:'长沙单鸟', birds:1, flip:1, starters:5, openingBirds:false }
  };
  const seats=[0,1,2,3], types=Array.from({length:27},(_,i)=>i);
  const rank=t=>t%9+1, suit=t=>Math.floor(t/9), eye=t=>rank(t)%3===2;
  const name=t=> '一二三四五六七八九'[t%9]+'万条筒'[suit(t)];
  const sort=h=>h.sort((a,b)=>a-b);
  const count=h=>{
    const c=Array(27).fill(0);
    for (const t of h) c[t]++;
    return c;
  };
  const same=(t,n)=>Array(n).fill(t);
  const drop=(h,tiles)=>{
    const r=h.slice();
    for(const t of tiles){
      const i=r.indexOf(t);
      if(i<0) throw Error('缺牌');
      r.splice(i,1);
    }
    return r;
  };
  function opening(hand,mode){
    const c=count(hand), tags=[];
    if(c.includes(4)) tags.push('四喜');
    if(!hand.some(eye)) tags.push('板板胡');
    if(new Set(hand.map(suit)).size<3) tags.push('缺一色');
    if(c.filter(n=>n>=3).length>=2) tags.push('六六顺');
    if(tables[mode].starters===5 && types.slice(0,9).some(i=>c[i]>=2&&c[i+9]>=2&&c[i+18]>=2))
      tags.push('三同');
    return tags;
  }
  // The lowest tile in a remaining suit can only form a triplet or start a run.
  function sets(c,i=0){
    while(i<27&&!c[i]) i++;
    if(i===27) return true;
    if(c[i]>=3){
      c[i]-=3;
      const ok=sets(c,i);
      c[i]+=3;
      if(ok) return true;
    }
    if(rank(i)>7||!c[i+1]||!c[i+2]) return false;
    c[i]--; c[i+1]--; c[i+2]--;
    const ok=sets(c,i);
    c[i]++; c[i+1]++; c[i+2]++;
    return ok;
  }
  function win(h,m=[]){
    if(h.length+3*m.length!==14) return null;
    const c=count(h);
    if(c.some(n=>n>4)) return null;
    const tags=[];
    const allEyes=h.every(eye)&&m.every(g=>g.tiles.every(eye));
    const seven=!m.length&&c.every(n=>!(n%2));
    const flush=h.every(t=>suit(t)===suit(h[0]))&&m.every(g=>suit(g.tiles[0])===suit(h[0]));
    const pong=m.every(g=>g.kind!=='chi')&&c.filter(n=>n===2).length===1&&c.every(n=>!n||n===2||n===3);
    const bare=m.length===4&&m.every(g=>g.kind!=='dark');
    if(!allEyes&&!seven&&!pong){
      let valid=false;
      for(let i=0;i<27&&!valid;i++) if(c[i]>=2&&(eye(i)||flush||bare)){
        c[i]-=2;
        valid=sets(c);
        c[i]+=2;
      }
      if(!valid) return null;
    }
    if(allEyes) tags.push('将将胡');
    if(flush) tags.push('清一色');
    if(pong) tags.push('碰碰胡');
    if(bare) tags.push('全求人');
    const quads=seven?c.filter(n=>n===4).length:0;
    if(seven) tags.push(['七巧对','豪华七对','双豪华七对','三豪华七对'][quads]);
    return {tags,big:tags.length+quads};
  }
  function waits(h,m=[]){
    const c=count(h.concat(m.flatMap(g=>g.tiles)));
    return types.filter(t=>c[t]<4&&win(h.concat(t),m));
  }
  function random(s,n){
    let x=s.rng;
    x^=x<<13; x^=x>>>17; x^=x<<5;
    s.rng=x>>>0;
    return Math.floor(s.rng/4294967296*n);
  }
  function start(mode='double',rounds=1,humans=1,seed=Date.now()){
    if(!['double','single'].includes(mode)||![1,8].includes(rounds)||![1,2].includes(humans)) throw Error('桌规有误');
    const s={mode,rounds,humans,seed:seed>>>0||1,history:[],scores:[0,0,0,0],dealer:0,round:0,log:[]};
    s.rng=s.seed;
    deal(s);
    return s;
  }
  function note(s,msg){ s.news.unshift(msg); s.news.length=Math.min(12,s.news.length); }
  function deal(s){
    const wall=types.flatMap(t=>same(t,4));
    for(let i=107;i>0;i--){
      const j=random(s,i+1);
      [wall[i],wall[j]]=[wall[j],wall[i]];
    }
    Object.assign(s,{wall,round:s.round+1,phase:'turn',actor:s.dealer,draw:'first',last:null,
      lastOut:[], pond:seats.map(()=>[]),melds:seats.map(()=>[]),locked:seats.map(()=>false),news:[],
      hands:seats.map(i=>sort(wall.splice(0,13))),pending:null,steps:0,result:null,sea:null});
    s.last=wall.shift();
    s.hands[s.dealer].push(s.last);
    s.bonuses=s.hands.map(h=>opening(h,s.mode));
    note(s,'庄家先出牌');
    s.bonuses.forEach((b,i)=>{if(b.length) note(s,'@'+i+' 起手 '+b.join('、'));});
  }
  function simulateKong(h,m,t,kind){
    const add=kind==='add', dark=kind==='dark';
    const group={kind,tiles:same(t,4)};
    return {
      h:drop(h,same(t,add?1:dark?4:3)),
      m:add?m.map(g=>g.kind==='pong'&&g.tiles[0]===t?group:g):m.concat(group)
    };
  }
  function options(s){
    const i=s.actor;
    if(s.phase==='end') return s.round<s.rounds?[{type:'next'}]:[];
    if(s.phase==='sea') return [{type:'take'},{type:'pass'}];
    const h=s.hands[i],m=s.melds[i],c=count(h),a=[],locked=s.locked[i];
    function kong(t,kind){
      if(s.wall.length<2) return;
      if(!locked) a.push({type:'supply',t,kind});
      if(tables[s.mode].flip>=s.wall.length) return;
      const after=simulateKong(h,m,t,kind);
      if(waits(after.h,after.m).length) a.push({type:'kong',t,kind});
    }
    if(s.phase==='turn'){
      if(s.draw!=='claim'&&win(h,m)) a.push({type:'win'});
      if(s.draw!=='claim'){
        for(const t of new Set(h)){
          if(locked&&t!==s.last) continue;
          if(c[t]===4) kong(t,'dark');
          if(m.some(g=>g.kind==='pong'&&g.tiles[0]===t)) kong(t,'add');
        }
      }
      for(const t of new Set(locked?[s.last]:h)) a.push({type:'out',t});
    }else{
      const p=s.pending,t=p.tiles[0];
      if(p.tiles.some(x=>win(h.concat(x),m))) a.push({type:'win'});
      if(p.reason==='out'){
        if(c[t]===3&&!locked) kong(t,'open');
        if(!locked&&c[t]>=2) a.push({type:'pong',t});
        if(!locked&&i===(p.from+1)%4){
          for(let x=t-2;x<=t;x++){
            if(x<0||x>24||suit(x)!==suit(x+2)) continue;
            const pair=[x,x+1,x+2].filter(v=>v!==t);
            if(pair.every(v=>c[v])) a.push({type:'chi',t,pair});
          }
        }
      }
      a.push({type:'pass'});
    }
    return a;
  }
  function draw(s,i){
    s.actor=i;
    s.pending=null;
    if(s.wall.length<=1){
      if(!s.wall.length) return settle(s,[],null,[],i);
      s.phase='sea';
      s.sea={first:i};
      note(s,'海底漫游 · @'+i+' 先选');
    }else{
      s.phase='turn';
      s.draw='normal';
      s.last=s.wall.shift();
      s.hands[i].push(s.last);
    }
  }
  function reactions(s,from,tiles,reason,kong=null){
    s.phase='react';
    if(reason!=='rob')s.lastOut[from]=tiles.slice();
    s.pending={from,tiles,reason,kong,answers:[],offset:0};
    advance(s);
  }
  function advance(s){
    const p=s.pending;
    while(++p.offset<4){
      s.actor=(p.from+p.offset)%4;
      if(options(s).length>1) return;
    }
    const {from,tiles,answers,reason}=p;
    s.pending=null;
    const winners=answers.filter(a=>a.type==='win').map(a=>a.by);
    if(winners.length){
      if(reason==='rob'){
        s.hands[from]=drop(s.hands[from],tiles);
        s.pond[from].push(...tiles);
      }
      return finish(s,winners,from,tiles,reason);
    }
    if(reason==='rob') return doKong(s,from,p.kong);
    if(reason==='sea') return settle(s,[],null,[],from);
    const claim=answers.find(a=>a.type!=='chi')||answers[0];
    if(!claim) return draw(s,(from+1)%4);
    const {by,type,t,pair}=claim;
    s.pond[from].pop();
    if(type==='supply'||type==='kong') return doKong(s,by,claim);
    const used=pair||[t,t];
    s.hands[by]=sort(drop(s.hands[by],used));
    s.melds[by].push({kind:type,tiles:sort(used.concat(t))});
    Object.assign(s,{phase:'turn',actor:by,last:null,draw:'claim'});
    note(s,'@'+by+(pair?' 吃 ':' 碰 ')+name(t));
  }
  function doKong(s,i,a){
    const {kind,t,type}=a, table=tables[s.mode];
    const after=simulateKong(s.hands[i],s.melds[i],t,kind);
    s.hands[i]=sort(after.h);
    s.melds[i]=after.m;
    s.actor=i;
    const label='@'+i+' '+({add:'加',dark:'暗',open:'明'})[kind]+(type==='supply'?'补':'杠')+(kind==='dark'?'':name(t));
    if(type==='supply'){
      s.phase='turn'; s.draw='supply';
      s.last=table.flip===1?s.wall.shift():s.wall.pop();
      s.hands[i].push(s.last);
      note(s,label+' · 补一张');
      return;
    }
    s.locked[i]=true;
    const die=random(s,Math.min(6,Math.floor(s.wall.length/table.flip)))+1;
    const tiles=s.wall.splice(s.wall.length-die*table.flip,table.flip);
    note(s,label+' · 骰 '+die+' 开 '+tiles.map(name).join(' '));
    s.pond[i].push(...tiles);
    if(tiles.some(t=>win(s.hands[i].concat(t),s.melds[i]))) return finish(s,[i],null,tiles,'flip');
    reactions(s,i,tiles,'flip');
  }
  function finish(s,winners,from,tiles,reason){
    const awards=winners.map(i=>{
      const matches=tiles.map(t=>({t,w:win(s.hands[i].concat(t),s.melds[i])}))
        .filter(r=>r.w).sort((a,b)=>b.w.big-a.w.big);
      const {t,w}=matches[0];
      const extra={flip:from===null?'杠上开花':'杠上炮',rob:'抢杠胡',sea:from===null?'海底捞月':'海底炮',
        first:'天胡',out:s.steps===1?'地胡':''}[reason];
      if(extra){
        w.tags.push(matches.length>1?(from===null?'双杠上花':'双杠上炮'):extra);
        w.big+=matches.length;
      }
      if(!w.tags.length) w.tags.push('平胡');
      return {i,t,...w};
    });
    const dealer=awards.length>1?from:winners[0];
    const birds=reason==='sea'?tiles:s.wall.splice(0,tables[s.mode].birds);
    settle(s,awards,from,birds,dealer);
  }
  function settle(s,awards,from,birds,dealer){
    const hits=birds.map(t=>(s.dealer+rank(t)-1)%4);
    const rows=[], delta=[0,0,0,0];
    function pay(to,by,base,label,useBird){
      for(const i of seats){
        if(i===to||(by!==null&&i!==by)) continue;
        const bonus=Number(i===s.dealer||to===s.dealer);
        const factor=useBird?2**hits.filter(x=>x===i||x===to).length:1;
        const amount=(base+bonus)*factor;
        rows.push({to,by:i,label,base,bonus,factor,amount});
        delta[i]-=amount; delta[to]+=amount;
      }
    }
    s.bonuses.forEach((b,i)=>b.forEach(tag=>pay(i,null,1,tag,tables[s.mode].openingBirds)));
    for(const a of awards) pay(a.i,from,a.big*6||1,a.tags.join('·'),true);
    s.scores=s.scores.map((v,i)=>v+delta[i]);
    s.result={delta,rows,birds,hits,awards,from,dealer};
    s.history.push(delta);
    s.phase='end'; s.actor=null; s.pending=null;
  }
  function step(s,index){
    const a=options(s)[index];
    if(!Number.isInteger(index)||!a) throw Error('非法行动');
    s.log.push(index);
    if(a.type==='next'){
      s.dealer=s.result.dealer;
      deal(s);
      return;
    }
    const i=s.actor;
    if(s.phase==='sea'){
      if(a.type==='pass'){
        note(s,'@'+i+' 放过海底');
        s.actor=(i+1)%4;
        if(s.actor===s.sea.first) settle(s,[],null,[],s.actor);
      }else{
        const t=s.wall.shift();
        s.pond[i].push(t);
        note(s,'@'+i+' 揭海底 '+name(t));
        if(win(s.hands[i].concat(t),s.melds[i])) return finish(s,[i],null,[t],'sea');
        reactions(s,i,[t],'sea');
      }
      return;
    }
    if(s.phase==='react'){
      if(a.type!=='pass') s.pending.answers.push({...a,by:i});
      advance(s);
      return;
    }
    if(a.type==='win'){
      s.hands[i].pop();
      s.pond[i].push(s.last);
      return finish(s,[i],null,[s.last],s.draw);
    }
    if(a.type==='out'){
      s.hands[i]=sort(drop(s.hands[i],[a.t]));
      s.pond[i].push(a.t);
      s.steps++;
      note(s,'@'+i+' 打 '+name(a.t));
      reactions(s,i,[a.t],'out');
    }else if(a.kind==='add'){
      note(s,'@'+i+' 亮出 '+name(a.t)+' 加杠');
      reactions(s,i,[a.t],'rob',a);
    }else doKong(s,i,a);
  }
  // A bot receives a copy of its own rack, exposed tiles and legal choices only.
  function view(s){
    const i=s.actor;
    const visible=s.pond.flat().concat(s.hands[i]);
    s.melds.forEach((groups,j)=>groups.forEach(g=>{
      if(g.kind!=='dark'||j===i) visible.push(...g.tiles);
    }));
    return {h:s.hands[i].slice(),m:s.melds[i].map(g=>({...g,tiles:g.tiles.slice()})),
      seen:count(visible),danger:s.locked.some((x,j)=>x&&j!==i),left:s.wall.length,
      acts:options(s),phase:s.phase};
  }
  // Score a partial hand by the best split into complete groups, runs in
  // progress and a legal pair. Keep a seven-pairs route open on a closed rack.
  function quality(h,m){
    const c=count(h),memo=new Map();
    function best(i,groups,pair){
      while(i<27&&!c[i]) i++;
      if(i===27) return 0;
      const key=c.slice(i).join('')+'/'+groups+Number(pair);
      if(memo.has(key)) return memo.get(key);
      c[i]--;
      let score=best(i,groups,pair);
      if(c[i]){
        c[i]--;
        if(!pair&&eye(i)) score=Math.max(score,8+best(i,groups,true));
        if(groups<4){
          score=Math.max(score,5+best(i,groups+1,pair));
          if(c[i]){
            c[i]--; score=Math.max(score,10+best(i,groups+1,pair)); c[i]++;
          }
        }
        c[i]++;
      }
      if(groups<4){
        const r=rank(i);
        if(r<9&&c[i+1]){
          c[i+1]--;
          score=Math.max(score,(r===1||r===8?4:5.7)+best(i,groups+1,pair));
          if(r<8&&c[i+2]){
            c[i+2]--; score=Math.max(score,10+best(i,groups+1,pair)); c[i+2]++;
          }
          c[i+1]++;
        }
        if(r<8&&c[i+2]){
          c[i+2]--; score=Math.max(score,4+best(i,groups+1,pair)); c[i+2]++;
        }
      }
      c[i]++;
      memo.set(key,score);
      return score;
    }
    const pairs=c.reduce((n,v)=>n+(v>>1),0);
    return Math.max(m.length*10+best(0,m.length,false),m.length?0:pairs*7);
  }
  function advise(v){
    const {acts,h,m,seen,phase}=v;
    const pick=type=>acts.findIndex(a=>a.type===type);
    if(pick('win')>=0) return pick('win');
    if(phase==='sea') return pick(waits(h,m).some(t=>seen[t]<4)?'take':'pass');
    if(pick('kong')>=0) return pick('kong');
    if(acts.length===1) return 0;
    function value(r,groups,t){
      const outs=waits(r,groups),live=outs.reduce((sum,u)=>sum+4-seen[u],0);
      const defend=v.danger||v.left<=10;
      return quality(r,groups)+(live?15+live:0)+(t===undefined?0:
        seen[t]*(defend?1.1:.18)+Math.abs(rank(t)-5)*.08);
    }
    let high=-Infinity,index=0;
    acts.forEach((a,k)=>{
      let n;
      if(a.type==='out') n=value(drop(h,[a.t]),m,a.t);
      if(a.type==='pass') n=value(h,m)+.9;
      if(a.type==='supply'){
        const after=simulateKong(h,m,a.t,a.kind);
        n=value(after.h,after.m)+3;
      }
      if(a.type==='chi'||a.type==='pong'){
        const used=a.pair||[a.t,a.t],r=drop(h,used);
        const groups=m.concat({kind:a.type,tiles:sort(used.concat(a.t))});
        n=Math.max(...Array.from(new Set(r),t=>value(drop(r,[t]),groups,t)));
      }
      if(n>high){high=n;index=k;}
    });
    return index;
  }
  // Save a deterministic deal plus choices. Never hydrate arbitrary game objects.
  function stamp(str){
    let h=5381;
    for(const ch of str) h=(Math.imul(h,33)^ch.charCodeAt(0))>>>0;
    return h;
  }
  function save(s){
    const data=JSON.stringify([1,s.mode,s.rounds,s.humans,s.seed,s.log]);
    return stamp(data)+'|'+data;
  }
  function load(raw){
    try{
      if(typeof raw!=='string'||raw.length>20000) return null;
      const [check,data]=raw.split('|');
      if(String(stamp(data))!==check) return null;
      const [v,mode,n,p,seed,moves]=JSON.parse(data);
      if(v!==1||!Number.isInteger(seed)||!Array.isArray(moves)||moves.length>3200) return null;
      const s=start(mode,n,p,seed);
      for(const move of moves) step(s,move);
      return save(s)===raw?s:null;
    }catch{return null;}
  }
  return {start,step,options,view,advise,waits,opening,win,name,rank,suit,sort,tables,save,load};
})();
if(typeof module==='object') module.exports=Changma;
