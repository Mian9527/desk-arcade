'use strict';
const Qilu = (() => {
  const seats = [0,1,2,3], types = Array.from({length:34},(_,i)=>i);
  const names = ['你','小满','海生','阿岚'];
  const cities = {
    ji:{name:'济南',lock:'明楼',flowers:true,eyes:true},
    qing:{name:'青岛',lock:'扣听',wild:true,float:true},
    yan:{name:'烟台',lock:'明楼'}
  };
  const label = t => t<27 ? (t%9+1)+'万筒条'[Math.floor(t/9)] : '东南西北中发白春夏秋冬梅兰竹菊'[t-27];
  const eye = t => t<27 && t%3===1;
  const sorted = a => a.slice().sort((a,b)=>a-b);
  const range = (a,n)=>Array.from({length:n},(_,i)=>a+i);
  const without = (a,t)=>{const b=a.slice(); b.splice(b.indexOf(t),1); return b};
  function counts(a){
    const c=Array(34).fill(0);
    for(const t of a) c[t]++;
    return c;
  }
  function rules(city,opts={}){
    if(!Object.hasOwn(cities,city)) throw Error('未知桌');
    const r={city,flowers:false,eyes:false,wild:false,float:false,...cities[city]};
    for(const key of city==='qing'?['wild','float','eyes']:city==='yan'?['flowers','eyes']:[]){
      if(typeof opts[key]==='boolean') r[key]=opts[key];
    }
    return r;
  }
  // Deduct real tiles and fill only missing positions with jokers. The
  // lowest remaining tile may be at the end or middle of a sequence.
  function sets(c,w,triples=false){
    const i=c.findIndex(x=>x>0);
    if(i<0) return w%3===0;
    const n=Math.min(c[i],3);
    if(n+w>=3){
      c[i]-=n;
      const ok=sets(c,w+n-3,triples);
      c[i]+=n;
      if(ok)return true;
    }
    if(!triples && i<27){
      for(let start=i;start>=i-2 && start>=0 && Math.floor(start/9)===Math.floor(i/9);start--){
        if(start%9>6)continue;
        const used=range(start,3).filter(t=>c[t]>0);
        if(used.length+w<3)continue;
        used.forEach(t=>c[t]--);
        const ok=sets(c,w+used.length-3);
        used.forEach(t=>c[t]++);
        if(ok)return true;
      }
    }
    return false;
  }
  const ends=[0,8,9,17,18,26,27,28,29,30,31,32,33];
  function shape(hand,melds,r,wild=-1){
    if(hand.length+melds.length*3!==14)return null;
    const c=counts(hand), w=c[wild]||0;
    if(wild>=0)c[wild]=0;
    if(w===4 && r.city==='qing')return '满混';
    if(!melds.length){
      if(ends.filter(t=>!c[t]).length<=w && ends.reduce((n,t)=>n+c[t],w)===14)return '十三幺';
      if(c.reduce((n,x)=>n+(x%2),0)<=w)return '七对';
    }
    let plain=false;
    for(const i of types){
      if(r.eyes && !eye(i))continue;
      const n=Math.min(2,c[i]);
      if(n+w<2)continue;
      c[i]-=n;
      const rest=w+n-2;
      if(!melds.some(m=>m.kind==='吃') && sets(c,rest,true))return '碰碰胡';
      if(!plain)plain=sets(c,rest);
      c[i]+=n;
      if(plain && melds.some(m=>m.kind==='吃'))break;
    }
    return plain?'平胡':null;
  }
  function waits(hand,melds,r,wild=-1){
    const c=counts(hand.concat(melds.flatMap(m=>m.tiles)));
    return types.filter(t=>c[t]<4 && shape([...hand,t],melds,r,wild));
  }
  function nextWild(t){
    const base=t<27?t-t%9:t<31?27:31;
    return base+(t-base+1)%(t<27?9:t<31?4:3);
  }
  function shuffle(r,seed){
    const a=types.flatMap(t=>Array(4).fill(t));
    if(r.flowers)a.push(...range(34,8));
    let x=seed;
    for(let i=a.length-1;i>0;i--){
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      const j=Math.floor((x/4294967296)*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function game(city,total,seed,opts={}){
    if(![1,8].includes(total)||seed!==(seed>>>0))throw Error('开局参数无效');
    const r=rules(city,opts);
    const g={r,seed,total,history:[],scores:[0,0,0,0],dealer:0,multi:1,record:[]};
    deal(g);
    return g;
  }
  const say=(g,msg)=>{g.log.unshift(msg);g.log.length=Math.min(g.log.length,20)};
  function deal(g){
    const wall=shuffle(g.r,(g.seed+Math.imul(g.history.length,2654435761))>>>0);
    const p=seats.map(()=>({hand:[],melds:[],river:[],flowers:[],locked:false,turns:0,passed:false}));
    Object.assign(g,{wall,p,log:[],result:null,indicator:-1,wild:-1,last:null,split:false,
      drawn:-1,kong:false,bloom:false,phase:'play',actor:g.dealer,step:0});
    for(let i=0;i<13;i++)for(const a of seats)take(g,a,false);
    if(g.r.wild){g.indicator=wall.pop();g.wild=nextWild(g.indicator)}
    say(g,names[g.dealer]+'坐庄');
    draw(g,g.dealer);
  }
  function take(g,a,tail){
    let t=tail?g.wall.pop():g.wall.shift();
    while(t>=34){
      g.p[a].flowers.push(t);
      say(g,names[a]+' 补花 · '+label(t));
      g.bloom=true;
      t=g.wall.pop();
    }
    if(t==null)throw Error('牌墙已空');
    g.p[a].hand.push(t);
    return t;
  }
  function reserve(g){
    if(g.r.city==='qing' && g.r.float)return 0;
    const extra=g.r.city==='yan'?g.p.flatMap(p=>p.melds).reduce((n,m)=>n+(m.kind==='暗杠'?4:m.tiles.length===4?2:0),0):0;
    return 14+extra-(g.indicator>=0?1:0);
  }
  const left=g=>Math.max(0,g.wall.length-reserve(g));
  function draw(g,a,kong=false){
    if(!left(g))return finish(g);
    if(g.r.city==='qing' && left(g)===4 && !g.split){g.split=true;say(g,'分张 · 每家最后一摸')}
    Object.assign(g,{phase:'play',actor:a,kong,bloom:false});
    g.drawn=take(g,a,kong);
  }
  const action=(k,t=-1,start=-1)=>({k,t,start});
  function canLock(g,p){
    if(p.locked||g.split||!left(g))return false;
    if(g.r.city==='ji')return g.wall.length>=16;
    if(g.r.city==='qing')return p.turns===0;
    return true;
  }
  function legal(g){
    if(g.phase==='end')return [];
    const a=g.actor,p=g.p[a],{hand:h,melds:m}=p, c=counts(h),r=g.r,w=g.wild;
    const win=tiles=>shape(tiles,m,r,w);
    const out=[];
    if(g.phase==='claim'){
      const {t}=g.last;
      if(t===w)return [];
      if(g.level===0){
        if(!p.passed && (!p.locked || r.city==='qing') && !h.includes(w) && win([...h,t]))out.push(action('胡',t));
      }else if(!p.locked && left(g)>0 && !fourStop(g)){
        if(g.level===1){
          if(c[t]>=3 && canKong(g))out.push(action('明杠',t));
          if(c[t]>=2)out.push(action('碰',t));
        }else if(t<27){
          for(let s=t-2;s<=t;s++){
            if(s<0||s%9>6)continue;
            const seq=range(s,3);
            if(!seq.includes(w) && seq.every(x=>x===t||c[x]))out.push(action('吃',t,s));
          }
        }
      }
      if(out.length)out.push(action('过',t));
      return out;
    }
    if(g.drawn>=0 && win(h))out.push(action('自摸',g.drawn));
    if(g.split||fourStop(g))return [...out,action('过',g.drawn)];
    if(p.locked)return [...out,action('打',g.drawn)];
    for(const t of new Set(sorted(h))){
      if(g.drawn>=0 && t!==w && canKong(g)){
        if(c[t]===4)out.push(action('暗杠',t));
        if(m.some(x=>x.kind==='碰'&&x.tiles[0]===t))out.push(action('补杠',t));
      }
      out.push(action('打',t));
      if(canLock(g,p)&&waits(without(h,t),m,r,w).length)out.push(action(r.lock,t));
    }
    return out;
  }
  const canKong=g=>left(g)>(g.r.city==='qing'?4:0);
  function fourStop(g){
    return g.r.city==='qing'&&!g.r.float&&g.p.flatMap(p=>p.melds).filter(m=>m.tiles.length===4).length>=4;
  }
  // Visit reaction opportunities in priority order, never asking a bot
  // to inspect another player's decision or possible moves.
  function advance(g){
    const {from,t,rob}=g.last;
    while(++g.cursor<(rob?3:7)){
      g.actor=(from+g.cursor%3+1)%4;
      g.level=Math.floor(g.cursor/3);
      if(legal(g).length)return;
    }
    if(rob){
      const p=g.p[from],m=p.melds.find(x=>x.kind==='碰'&&x.tiles[0]===t);
      m.tiles.push(t);m.kind='补杠';
      p.hand=without(p.hand,t);
      draw(g,from,true);
    }else draw(g,(from+1)%4);
  }
  function step(g,index){
    const move=legal(g)[index];
    if(!move||!Number.isInteger(index))throw Error('非法动作');
    const a=g.actor,p=g.p[a],{k,t,start}=move;
    g.record.push(index);
    g.step++;
    if(k==='胡'||k==='自摸')return finish(g,a);
    if(k==='过'){
      if(g.phase==='claim'){
        if(g.r.city==='qing' && g.level===0)p.passed=true;
        advance(g);
      }else if(fourStop(g))finish(g);
      else draw(g,(a+1)%4);
      return;
    }
    say(g,names[a]+' · '+k+' '+label(t));
    if(g.phase==='claim'){
      const tiles=k==='吃'?range(start,3):Array(k==='碰'?3:4).fill(t);
      for(const v of without(tiles,t))p.hand=without(p.hand,v);
      p.melds.push({kind:k,tiles,from:g.last.from});
      g.p[g.last.from].river.pop();
      Object.assign(g,{phase:'play',drawn:-1,last:null,kong:false,bloom:false});
      if(k==='明杠')draw(g,a,true);
      return;
    }
    if(k==='暗杠'){
      p.hand=p.hand.filter(v=>v!==t);
      p.melds.push({kind:k,tiles:Array(4).fill(t),from:a});
      draw(g,a,true);
      return;
    }
    if(k!=='补杠'){
      if(k===g.r.lock)p.locked=true;
      p.turns++;
      p.hand=without(p.hand,t);
      p.river.push(t);p.lastOut=[t];
      p.passed=false;
    }
    Object.assign(g,{phase:'claim',last:{from:a,t,rob:k==='补杠'},cursor:-1,drawn:-1});
    advance(g);
  }
  function bill(g,a){
    const self=g.phase==='play',p=g.p[a],r=g.r;
    const h=self?p.hand.slice():[...p.hand,g.last.t];
    const tiles=h.concat(p.melds.flatMap(m=>m.tiles)).filter(t=>t!==g.wild);
    const suits=new Set(tiles.map(t=>Math.min(3,Math.floor(t/9))));
    const kind=shape(h,p.melds,r,g.wild);
    const quad=counts(h).filter(n=>n===4).length;
    const items=[],times=[];
    const add=(str,n)=>items.push([str,n]);
    const mul=(str,n=2)=>times.push([str,n]);
    const q=r.city==='qing',j=r.city==='ji';
    if(kind==='七对')add(['七对','豪华七对','双豪七对','三豪七对'][quad],2<<quad);
    else add(q&&kind==='碰碰胡'?'飘胡':kind,kind==='平胡'?1:kind==='满混'?8:kind==='十三幺'&&!q?8:2);
    if(suits.size===1)add(suits.has(3)?'字一色':'清一色',q?2:5);
    if(!q&&suits.size===2&&suits.has(3))add('混一色',2);
    if(kind==='平胡' && [0,9,18].some(s=>{
      const seq=range(s,9);
      return seq.every(t=>h.includes(t))&&shape(seq.reduce(without,h),[...p.melds,...[0,3,6].map(i=>({kind:'吃',tiles:range(s+i,3)}))],r,g.wild);
    }))mul('暗一条龙');
    if(p.flowers.length)add('花牌',p.flowers.length);
    for(const m of p.melds)if(m.tiles.length===4)add(m.kind,(m.kind==='暗杠'?2:1)+Number(j&&m.tiles[0]>=27));
    if(self && g.kong)mul('杠上开花');
    if(self && g.bloom)mul('花开');
    if(self && p.turns===0 && !p.melds.length)add(a===g.dealer?'天胡':'地胡',5);
    if(self && r.city==='yan'&&p.melds.every(m=>m.kind==='暗杠'))mul('门清');
    if(p.melds.length===4)mul('大吊车');
    if(self && (q?left(g)===4:r.city==='yan'?left(g)<4:left(g)===0))mul('海底捞');
    if(p.locked)mul(r.lock);
    if(g.multi>1)mul('连荒',g.multi);
    const base=items.reduce((n,x)=>n+x[1],0);
    const unit=times.reduce((n,x)=>n*x[1],base);
    const delta=[0,0,0,0],reason=[];
    const feeder=j?seats.find(i=>i!==a&&p.melds.filter(m=>m.from===i).length>=3):undefined;
    const rob=!self&&g.last.rob;
    for(const i of seats){
      if(i===a)continue;
      let n=self||rob&&j?1:i===g.last.from?(j?3:r.city==='yan'?2:1):0;
      if(feeder!=null)n=i===feeder?3:0;
      if(n&&g.p[i].locked&&r.city==='yan'){n*=2;reason.push(names[i]+'明楼失分翻倍')}
      delta[i]=-n*unit||0;
      delta[a]+=n*unit;
    }
    if(feeder!=null)reason.push(names[feeder]+'供三口包付');
    else if(rob&&j)reason.push('济南抢杠按自摸分摊');
    else reason.push(self?'其余三家各付一份':names[g.last.from]+'点炮付'+(j?3:r.city==='yan'?2:1)+'份');
    return {winner:a,how:self?'自摸':rob?'抢杠胡':'接炮',tile:h.at(-1),hand:h,delta,items,times,unit,reason};
  }
  function finish(g,a=-1){
    const b=a<0?{winner:-1,how:fourStop(g)?'四杠荒庄':'荒庄',delta:[0,0,0,0]}:bill(g,a);
    g.scores=g.scores.map((n,i)=>n+b.delta[i]);
    g.result=b;
    g.history.push({winner:a,how:b.how,delta:b.delta});
    g.phase='end';
  }
  function next(g){
    if(!g.result||g.history.length>=g.total)throw Error('不能续局');
    const a=g.result.winner;
    if(g.r.city==='yan'){
      if(a>=0)g.dealer=a;
      else if(g.p.some(p=>p.melds.some(m=>m.tiles.length===4)))g.dealer=(g.dealer+1)%4;
    }else if(a!==g.dealer && !(a<0&&g.r.city==='qing'))g.dealer=(g.dealer+1)%4;
    g.multi=a<0&&g.r.city!=='yan'?Math.min(g.multi*2,8):1;
    g.record.push(-1);
    deal(g);
  }
  function encode(g){
    return JSON.stringify([1,g.r.city,g.total,g.seed,g.r,g.record]);
  }
  function restore(raw){
    if(typeof raw!=='string'||raw.length>30000)return null;
    try{
      const [v,city,total,seed,r,record]=JSON.parse(raw);
      if(v!==1||!Array.isArray(record)||record.length>4000)return null;
      const g=game(city,total,seed,r);
      for(const n of record)n===-1?next(g):step(g,n);
      return encode(g)===raw?g:null;
    }catch{return null}
  }
  function view(g,a=g.actor){
    const p=g.p[a];
    const known=[...p.hand];
    let danger=false;
    for(const [i,x] of g.p.entries()){
      known.push(...x.river);
      for(const m of x.melds)if(i===a||m.kind!=='暗杠')known.push(...m.tiles);
      if(i!==a && x.locked){
        danger=true;
        if(g.r.city!=='qing')known.push(...x.hand);
      }
    }
    if(g.indicator>=0)known.push(g.indicator);
    return {hand:p.hand.slice(),melds:p.melds.map(m=>({...m,tiles:m.tiles.slice()})),
      r:{...g.r},wild:g.wild,seen:counts(known),danger,left:left(g)};
  }
  // Enumerate complete and incomplete groups. Extra pairs remain useful
  // as potential triplets. A Jinan pair only counts as eyes on 2/5/8.
  function distance(h,m,r,w){
    const c=counts(h),j=c[w]||0;
    if(w>=0)c[w]=0;
    let best=8;
    if(!m){
      best=Math.min(6-c.reduce((n,x)=>n+Math.floor(x/2),0),
        13-ends.filter(t=>c[t]).length-Number(ends.some(t=>c[t]>=2)));
    }
    function walk(start,done,part,pair){
      while(start<34&&!c[start])start++;
      if(start>=34){
        best=Math.min(best,8-2*done-Math.min(4-done,part)-pair);
        return;
      }
      const i=start;
      c[i]--;
      if(c[i]){
        c[i]--;
        if(!pair&&(!r.eyes||eye(i)))walk(i,done,part,1);
        walk(i,done,part+1,pair);
        if(c[i]){
          c[i]--;walk(i,done+1,part,pair);c[i]++;
        }
        c[i]++;
      }
      if(i<27){
        if(i%9<=6&&c[i+1]&&c[i+2]){
          c[i+1]--;c[i+2]--;walk(i,done+1,part,pair);c[i+1]++;c[i+2]++;
        }
        for(let d=1;d<=2;d++)if(i%9+d<9&&c[i+d]){
          c[i+d]--;walk(i,done,part+1,pair);c[i+d]++;
        }
      }
      walk(i,done,part,pair);
      c[i]++;
    }
    walk(0,m,0,0);
    return Math.max(0,best-j);
  }
  function outs(v,h,m=v.melds){
    return waits(h,m,v.r,v.wild).map(t=>({t,n:Math.max(0,4-v.seen[t])}));
  }
  function rank(v,h,m,t){
    const d=distance(h,m.length,v.r,v.wild);
    const good=d?[]:outs(v,h,m);
    const copies=good.reduce((n,x)=>n+x.n,0);
    let support=0;
    for(const x of h){
      if(x===t)support+=v.seen[t]<4?4:1;
      else if(x<27&&Math.floor(x/9)===Math.floor(t/9))support+=Math.max(0,3-Math.abs(t-x));
    }
    const bonus=t===v.wild?-100:0;
    const safety=v.danger?v.seen[t]*1.5:0;
    return {score:bonus+safety-40*d+(copies?30+copies*4:0)-support-(v.r.eyes&&eye(t)?1:0),copies};
  }
  function advice(v,moves){
    const pick=(move,why)=>({index:moves.indexOf(move),why});
    const find=k=>moves.find(x=>x.k===k);
    const win=find('胡')||find('自摸');
    if(win)return pick(win,'牌型已齐，可以'+win.k+'。');
    if(find('过')){
      const pass=find('过');
      if(moves.length===1)return pick(pass,'这张不能胡，继续分张。');
      const current=distance(v.hand,v.melds.length,v.r,v.wild);
      let best=current,chosen;
      for(const move of moves){
        if(move===pass)continue;
        const tiles=move.k==='吃'?range(move.start,3):Array(move.k==='碰'?3:4).fill(move.t);
        const h=without(tiles,move.t).reduce(without,v.hand);
        const d=distance(h,v.melds.length+1,v.r,v.wild);
        if(d<best || (!chosen&&d===best&&move.k==='明杠'&&current>0)){
          best=d;chosen=move;
        }
      }
      return chosen?pick(chosen,'先收成一组，缩短成牌距离。'):pick(pass,'保留手里的搭子和改听机会。');
    }
    const kong=find('暗杠')||find('补杠');
    if(kong && (kong.k==='补杠'||distance(v.hand.filter(t=>t!==kong.t),v.melds.length+1,v.r,v.wild)<=distance(v.hand,v.melds.length,v.r,v.wild)))
      return pick(kong,'开杠补一张，胡牌另计杠分。');
    const discards=moves.filter(x=>x.k==='打');
    if(discards.length===1)return pick(discards[0],'只可打出这张牌。');
    const options=discards.map(x=>({move:x,...rank(v,without(v.hand,x.t),v.melds,x.t)}));
    options.sort((a,b)=>b.score-a.score);
    const {move,copies}=options[0];
    const declare=moves.find(x=>x.k===v.r.lock&&x.t===move.t);
    if(declare && copies>=(v.r.city==='qing'?1:6) && v.left>10)
      return pick(declare,'听口有余，锁牌争取翻倍。');
    return pick(move,copies?'打出即听，最多还剩 '+copies+' 张。':'保留成组机会较多的牌。');
  }
  return {cities,names,seats,label,sorted,without,rules,shape,waits,game,left,reserve,legal,step,next,encode,restore,
    view,outs,advice,bill,nextWild,distance};
})();
if(typeof module!=='undefined')module.exports=Qilu;
