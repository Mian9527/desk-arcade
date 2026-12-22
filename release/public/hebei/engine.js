'use strict';
// Tiles 0..26 are the three suits, then E S W N and the three dragons.
const Hebei = (() => {
  const tables = {
    shi: {name:'石家庄', size:108, tag:'缺一门', extra:'带风字 · 136 张'},
    tang:{name:'唐山', size:136, tag:'翻混', extra:'打过混就禁胡'},
    bao: {name:'保定', size:136, tag:'够八张', extra:'七对免够八'}
  };
  const names = ['你','小满','青禾','冬生'];
  const list = n => Array.from({length:n},(_,i)=>i);
  const seats = list(4);
  const suit = t => Math.floor(t/9);
  const label = t => t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[suit(t)] : ['东','南','西','北','中','发','白'][t-27];
  const size = (id,opt) => id==='shi' && opt ? 136 : tables[id].size;
  const successor = t => t<27 ? suit(t)*9+(t+1)%9 : t<31 ? 27+(t-26)%4 : 31+(t-30)%3;
  const tally = a => {const c=Array(34).fill(0); for(const t of a)c[t]++; return c};
  const groups = a => {const c=[0,0,0,0]; for(const t of a)c[suit(t)]++;return c};
  const tiles = melds => melds.flatMap(m=>m.tiles);
  const open = melds => melds.filter(m=>m.kind!=='暗杠').length;
  const without = (a,b) => {
    const r=a.slice();
    for(const t of b){
      const i=r.indexOf(t);
      if(i<0)throw Error('缺牌');
      r.splice(i,1);
    }
    return r;
  };

  // Enumerate the group containing the lowest remaining natural tile.
  // A wild can fill either end of a run, including positions before this tile.
  function fits(c,j,pair,dragons,setsOnly=false){
    const t=c.findIndex(n=>n);
    if(t<0)return j>=(pair?2:0);
    function tryGroup(g,needPair){
      // Only remove real tiles. A missing tile paid by a wild must not
      // reappear as a negative count in the next recursive search.
      const used=[];
      for(const x of g)if(c[x]>0){c[x]--;used.push(x)}
      const cost=g.length-used.length;
      const ok=cost<=j && fits(c,j-cost,needPair,dragons,setsOnly);
      for(const x of used)c[x]++;
      return ok;
    }
    if(pair && tryGroup([t,t],false))return true;
    if(tryGroup([t,t,t],pair))return true;
    if(!setsOnly){
      if(dragons && t>=31 && tryGroup([31,32,33],pair))return true;
      if(t<27)for(let k=Math.max(t-2,9*suit(t));k<=Math.min(t,9*suit(t)+6);k++)
        if(tryGroup([k,k+1,k+2],pair))return true;
    }
    return false;
  }

  function dragonRun(c,j,ms,tang){
    for(const s of [0,9,18]){
      const a=c.slice(),others=ms.slice();
      let cost=0;
      for(const t of [s,s+3,s+6]){
        const i=others.findIndex(m=>m.kind==='吃'&&m.tiles[0]===t);
        if(i>=0)others.splice(i,1);
        else for(const x of [t,t+1,t+2])if(--a[x]<0){cost++;a[x]=0}
      }
      if(cost<=j && fits(a,j-cost,true,tang))return true;
    }
    return false;
  }

  function shape(r,h,ms=[],played=[]){
    if(h.length+3*ms.length!==14)return null;
    const tang=r.id==='tang', shi=r.id==='shi', bao=r.id==='bao';
    if(tang&&r.opt&&played.includes(r.wild))return null;
    const all=h.concat(tiles(ms)), g=groups(all);
    if(shi && g.slice(0,3).every(Boolean))return null;
    const c=tally(h), j=tang&&!open(ms)?c[r.wild]||0:0;
    if(j)c[r.wild]=0;
    const seven=!ms.length && c.filter(x=>x%2).length<=j;
    if(bao && Math.max(...g)<8 && !(r.opt&&seven))return null;
    const normal=fits(c,j,true,tang);
    if(!normal&&!seven)return null;
    const quads=c.filter(n=>n===4).length;
    const setHand=tang && normal && !ms.some(m=>m.kind==='吃') && fits(c,j,true,true,true);
    const run=normal && dragonRun(c,j,ms,tang);
    const colors=groups(all.filter(t=>!(j&&t===r.wild)));
    const one=colors.slice(0,3).filter(Boolean).length===1;
    const bonus=[];
    if(seven && (!run || quads || bao))bonus.push([quads?'豪华七对':'七对',bao?2:2**(1+quads)]);
    else if(run)bonus.push(['一条龙',bao?3:2]);
    else if(setHand)bonus.push(['对对胡',2]);
    if(one&&!colors[3])bonus.push(['清一色',tang?4:bao?3:2]);
    if(one&&colors[3]&&!shi)bonus.push(['混一色',2]);
    if(tang&&!open(ms))bonus.push(['门清',2]);
    if(tang&&!all.includes(r.wild))bonus.push(['素胡',2]);
    return {bonus,j};
  }

  function shuffled(n,rng){
    const a=list(n).map(i=>Math.floor(i/4));
    for(let i=n-1;i>0;i--){
      const k=Math.floor(rng()*(i+1));
      [a[i],a[k]]=[a[k],a[i]];
    }
    return a;
  }
  function deal(game,deck){
    const {id,opt,dealer}=game;
    const n=size(id,opt);
    if(!Array.isArray(deck)||deck.length!==n||deck.some(t=>!Number.isInteger(t)||t<0||t>=n/4)||tally(deck).some(x=>x>4))throw Error('牌组异常');
    const wall=deck.slice();
    const marker=id==='tang'?wall.shift():-1;
    const players=seats.map(()=>({h:[],ms:[],river:[],played:[],blocked:[]}));
    for(let i=0;i<52;i++)players[(dealer+i)%4].h.push(wall.pop());
    const s={id,opt,dealer,wall,players,marker,wild:marker<0?-1:successor(marker),
      tail:id==='shi'?0:14-(marker>=0?1:0),result:null,log:[],last:null,follow:0,queue:[]};
    game.round=s;
    game.records.push({deck:deck.slice(),moves:[]});
    draw(s,dealer,false);
    return game;
  }
  function start(id='shi',opt=false,limit=1,rng=Math.random){
    return create(id,opt,limit,shuffled(size(id,opt),rng));
  }
  function create(id,opt,limit,deck){
    if(!Object.hasOwn(tables,id)||typeof opt!=='boolean'||![1,8].includes(limit))throw Error('桌规异常');
    return deal({id,opt,limit,dealer:0,records:[],scores:[0,0,0,0]},deck);
  }
  function next(g,rng=Math.random,deck){
    const res=g.round.result;
    if(!res||g.records.length>=g.limit)throw Error('局次异常');
    if(g.id==='shi')g.dealer=res.win>=0?res.win:(g.dealer+1)%4;
    else if(res.win>=0&&res.win!==g.dealer)g.dealer=(g.dealer+1)%4;
    return deal(g,deck||shuffled(size(g.id,g.opt),rng));
  }
  const left=s=>Math.max(0,s.wall.length-s.tail);
  function draw(s,i,kong){
    const p=s.players[i];
    s.turn=i;
    s.phase='play';
    s.kong=kong;
    s.drawn=kong?s.wall.shift():s.wall.pop();
    p.h.push(s.drawn);
    p.blocked=[];
  }
  const canKong=s=>left(s)>(s.id==='bao'?2:0);
  const action=(kind,t,need=[])=>({kind,t,need,key:[kind,t,...need].join('.')});
  function choices(s){
    if(s.result)return [];
    const p=s.players[s.turn],c=tally(p.h),a=[];
    if(s.phase==='claim'){
      const {t,by}=s.last;
      if(s.band===0){
        if(shape(s,[...p.h,t],p.ms,p.played))a.push(action('胡',t));
      }else if(s.band===1 && left(s)){
        if(c[t]>=3 && canKong(s))a.push(action('明杠',t,[t,t,t]));
        if(c[t]>=2)a.push(action('碰',t,[t,t]));
      }else if(s.band===2&&left(s)&&t<27&&s.id!=='bao'&&s.turn===(by+1)%4){
        for(let k=Math.max(t-2,9*suit(t));k<=Math.min(t,9*suit(t)+6);k++){
          const need=[k,k+1,k+2].filter(x=>x!==t);
          if(need.every(x=>c[x]))a.push(action('吃',t,need));
        }
      }
      if(a.length)a.push(action('过',t));
    }else{
      if(s.drawn>=0){
        if(shape(s,p.h,p.ms,p.played))a.push(action('自摸',s.drawn));
        if(canKong(s))c.forEach((n,t)=>{
          if(n===4)a.push(action('暗杠',t,[t,t,t,t]));
          if(n && p.ms.some(m=>m.kind==='碰'&&m.tiles[0]===t))a.push(action('补杠',t,[t]));
        });
      }
      for(const t of new Set(p.h))a.push(action('打',t,[t]));
    }
    return a;
  }

  function settle(g,win,from){
    const s=g.round,delta=[0,0,0,0],lines=[],bonus=[];
    let hand=[],value=0;
    function transfer(i,k,v,why){
      if(!v||i===k)return;
      delta[i]-=v;delta[k]+=v;
      lines.push(why+'　'+names[i]+' → '+names[k]+'　'+v+' 分');
    }
    if(s.follow)for(const i of seats)transfer(s.dealer,i,2*s.follow,'跟庄 ×'+s.follow);
    if(win>=0){
      const p=s.players[win], self=win===from;
      hand=self?p.h.slice():[...p.h,s.last.t];
      bonus.push(...shape(s,hand,p.ms,p.played).bonus);
      if(self||s.id==='shi')bonus.push([self?'自摸':'点炮',2]);
      if(self&&s.kong)bonus.push(['杠上开花',2]);
      if(s.id==='shi'&&!s.last&&self&&win===s.dealer)bonus.push(['天胡',2]);
      if(s.id==='tang'&&s.dealer===win)bonus.push(['庄胡',2]);
      value=bonus.reduce((v,b)=>v*b[1],1);
      const bKong=p.ms.reduce((n,m)=>n+(m.kind==='暗杠'?2:+(m.tiles.length===4)),0);
      if(s.id==='bao'&&bKong){value+=bKong;lines.push('赢家杠花　每份 +'+bKong)}
      for(const i of seats){
        if(i===win)continue;
        if(s.id==='tang'){
          const count=open(s.players[i].ms);
          transfer(self?i:from,win,value*2**count,(self?'自摸':'包'+names[i]+'份')+(count?' · 开口 ×'+2**count:''));
        }else if(self||i===from)transfer(i,win,value,self?'自摸':'点炮');
      }
      if(s.id!=='bao')for(const i of seats)for(const m of s.players[i].ms){
        if(m.tiles.length!==4)continue;
        const v=(m.kind==='暗杠'?2:1)*(s.id==='tang'?2:1);
        for(const k of seats)if(k!==i)transfer(s.id==='tang'&&!self&&from!==i?from:k,i,v,m.kind+' '+label(m.tiles[0]));
      }
    }
    g.scores=g.scores.map((v,i)=>v+delta[i]);
    s.phase='end';s.result={win,from,delta,lines,bonus,hand,value,t:win<0?-1:win===from?s.drawn:s.last.t};
  }

  function resolve(g){
    const s=g.round,{by,t}=s.last;
    while(s.queue.length){
      [s.turn,s.band]=s.queue.shift();
      if(s.id==='bao' && s.players[s.turn].blocked.includes(t))continue;
      if(choices(s).length)return;
    }
    if(!left(s))settle(g,-1,-1);
    else draw(s,(by+1)%4,false);
  }
  function move(g,key){
    const s=g.round,i=s.turn,p=s.players[i],a=choices(s).find(x=>x.key===key);
    if(!a)throw Error('当前不能这样出牌');
    g.records.at(-1).moves.push(key);
    const {kind,t,need}=a;
    if(kind==='胡'||kind==='自摸')return settle(g,i,kind==='胡'?s.last.by:i);
    if(kind==='过'){
      if(s.id==='bao' && (s.band===1||p.h.filter(x=>x===t).length<2))p.blocked.push(t);
      return resolve(g);
    }
    p.h=without(p.h,need);
    s.log.unshift(names[i]+(kind==='暗杠'&&i!==0?' 暗杠':' '+kind+' '+label(t)));
    if(kind==='打'){
      p.river.push(t);p.lastOut=[t];p.played.push(t);
      s.last={by:i,t};
      if(s.id!=='shi' && (!s.follow||s.id==='bao') && s.players.every(q=>!q.ms.length&&q.played.length===s.follow+1&&q.played.at(-1)===t))s.follow++;
      s.phase='claim';
      s.queue=[0,1].flatMap(b=>[1,2,3].map(d=>[(i+d)%4,b]));
      s.queue.push([(i+1)%4,2]);
      return resolve(g);
    }
    let by=i,group=need;
    if(s.phase==='claim'){
      by=s.last.by;
      s.players[by].river.pop();
      group=need.concat(t).sort((x,y)=>x-y);
      s.last.taken=true;
    }
    if(kind==='补杠'){
      const m=p.ms.find(m=>m.kind==='碰'&&m.tiles[0]===t);
      m.kind=kind;m.tiles.push(t);
    }else p.ms.push({kind,tiles:group,by});
    s.phase='play';s.queue=[];s.drawn=-1;
    if(group.length===4||kind==='补杠'){
      if(s.id==='bao')s.tail+=2;
      draw(s,i,true);
    }
  }

  // No wall order, opponents' hands, concealed kong faces or private passes.
  function view(s,i=s.turn){
    const me=s.players[i];
    const publicTiles=s.players.flatMap((p,k)=>p.river.concat(tiles(p.ms.filter(m=>k===i||m.kind!=='暗杠'))));
    if(s.marker>=0)publicTiles.push(s.marker);
    return {id:s.id,opt:s.opt,wild:s.wild,h:me.h.slice(),played:me.played.slice(),
      ms:me.ms.map(m=>({...m,tiles:m.tiles.slice()})),seen:tally(publicTiles.concat(me.h)),
      rivers:s.players.map((p,k)=>k===i?[]:p.river.slice()),remaining:left(s)};
  }
  function waits(v,h){
    const out=[];
    for(let t=0;t<size(v.id,v.opt)/4;t++){
      if(v.seen[t]===4)continue;
      const w=shape(v,h.concat(t),v.ms,v.played);
      if(w)out.push({t,n:4-v.seen[t]});
    }
    return out;
  }

  // Weigh complete groups, flexible connections and progress toward the local gate.
  function strength(v,h,ms){
    const c=tally(h),g=groups(h.concat(tiles(ms)));
    let score=ms.length*11;
    if(v.id==='shi')score-=Math.min(...g.slice(0,3))*4;
    if(v.id==='bao')score+=Math.min(8,Math.max(...g))*3.6;
    if(v.id==='tang'&&!open(ms)){score+=c[v.wild]*10+2;c[v.wild]=0}
    const pairs=c.filter(n=>n>=2).length;
    if(!ms.length&&pairs>=5)score+=pairs*1.5;
    for(let i=0;i<34;i++){
      if(c[i]>=3){score+=11;c[i]-=3}
      const isRun=i<27&&i%9<7||v.id==='tang'&&i===31;
      if(isRun)while(c[i]&&c[i+1]&&c[i+2]){
        score+=11;c[i]--;c[i+1]--;c[i+2]--;
      }
    }
    for(let i=0;i<34;i++){
      if(!c[i])continue;
      if(c[i]===2)score+=v.seen[i]<4?5.8:3.4;
      if(i<27){
        score+=Math.min(i%9,8-i%9)*.18;
        if(i%9<8&&c[i+1])score+=i%9===0||i%9===7?2.7:4.4;
        if(i%9<7&&c[i+2])score+=2;
      }
      if(c[i]===1)score-=v.seen[i]*.3;
    }
    return score;
  }

  function recommend(v,actions){
    const win=actions.find(a=>a.kind==='胡'||a.kind==='自摸');
    if(win)return win;
    const pass=actions.find(a=>a.kind==='过');
    if(pass){
      if(v.id==='tang'&&!open(v.ms)&&(v.h.includes(v.wild)||v.h.filter(t=>v.h.filter(x=>x===t).length===2).length>=8))return pass;
      const g=groups(v.h.concat(tiles(v.ms)));
      let best=pass,high=strength(v,v.h,v.ms)+(v.id==='tang'?3:.5);
      for(const a of actions){
        if(a===pass)continue;
        const k=suit(a.t);
        if(v.id==='shi'&&k<3&&Math.min(...g.slice(0,3))===g[k]&&g[k]<=3)continue;
        if(v.id==='bao'&&g[k]<Math.max(...g)&&Math.max(...g)<7&&g[k]<4)continue;
        const h=without(v.h,a.need),ms=v.ms.concat({kind:a.kind,tiles:a.need.concat(a.t)});
        const score=a.kind==='明杠'?strength(v,h,ms)+4:Math.max(...[...new Set(h)].map(t=>strength(v,without(h,[t]),ms)));
        if(score>high){best=a;high=score}
      }
      return best;
    }
    const kong=actions.find(a=>a.kind.endsWith('杠')&&a.t!==v.wild);
    if(kong)return kong;
    let best,high=-Infinity;
    for(const a of actions){
      if(a.kind!=='打')continue;
      const h=without(v.h,[a.t]);
      const outs=waits({...v,played:v.played.concat(a.t)},h).reduce((n,w)=>n+w.n,0);
      const safe=v.rivers.filter(r=>r.includes(a.t)).length;
      let score=strength(v,h,v.ms)+(outs?100+outs*3:0)+safe*(v.remaining<16?1.1:.15);
      if(v.id==='tang'&&v.opt&&a.t===v.wild)score-=500;
      if(score>high){best=a;high=score}
    }
    return best;
  }
  function save(g){
    return JSON.stringify({version:1,id:g.id,opt:g.opt,limit:g.limit,records:g.records});
  }
  // Rebuild all scores, claims and hidden state from validated deals and legal moves.
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>60000)return null;
      const {version,id,opt,limit,records}=JSON.parse(raw);
      if(version!==1||!Array.isArray(records)||!records.length||records.length>limit)return null;
      let g;
      for(const r of records){
        if(!Array.isArray(r.deck)||!Array.isArray(r.moves)||r.moves.length>600)return null;
        g=g?next(g,null,r.deck):create(id,opt,limit,r.deck);
        for(const key of r.moves)move(g,key);
      }
      return g;
    }catch{return null}
  }
  return {tables,names,list,seats,label,size,suit,tally,groups,tiles,open,without,successor,shape,start,next,left,choices,move,view,waits,recommend,save,restore};
})();
if(typeof module!=='undefined')module.exports=Hebei;
