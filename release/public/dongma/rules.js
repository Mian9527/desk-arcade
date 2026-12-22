'use strict';
const Dongma = (() => {
  const rules = {
    ice: {city:'哈尔滨', title:'单宝换宝', n:28, open:true, suits:2, ready:true, bao:1},
    snow:{city:'哈尔滨', title:'四宝同桌', n:28, open:true, suits:2, ready:true, bao:4},
    pine:{city:'长春', title:'立胡对宝', n:34, open:false, suits:3, bao:1},
    red: {city:'沈阳', title:'边夹单', n:34, open:true, suits:3, bao:0},
    drum:{city:'沈阳', title:'碰开门', n:34, open:true, suits:3, bao:0, pong:true},
    gap: {city:'沈阳', title:'只胡夹张 · 自定', n:34, open:true, suits:3, bao:0, gap:true}
  };
  const seats=[0,1,2,3], names=['你','冬青','松子','阿霜'];
  const label=t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)]:['红中','发财','白板','东风','南风','西风','北风'][t-27];
  const terminal=t=>t>=27||t%9===0||t%9===8;
  const sorted=a=>a.slice().sort((x,y)=>x-y);
  const counts=a=>{const c=Array(34).fill(0); for(const t of a)c[t]++;return c};
  const remove=(a,t)=>{const b=a.slice(),i=b.indexOf(t);if(i<0)throw Error('缺牌');b.splice(i,1);return b};
  const open=m=>m.some(g=>['chi','pong','kong','add'].includes(g.k));
  const exposed=m=>m.flatMap(g=>g.a);
  const colors=a=>new Set(a.filter(t=>t<27).map(t=>Math.floor(t/9))).size;
  const specials={wind:[30,31,32,33],joy:[27,28,29],ones:[0,9,18],nines:[8,17,26]};
  const verbs={chi:'吃',pong:'碰',kong:'明杠',dark:'暗杠',add:'补杠',wind:'旋风杠',joy:'喜杠',ones:'幺蛋',nines:'九蛋',skip:'过',hu:'胡',out:'出',ready:'报听',sea:'分张过'};
  // Try every legal partition. The winning tile can only belong to a concealed group.
  function shape(r,h,m,t) {
    if(h.length+3*m.length!==13 || (r.open&&!open(m)) || (r.ready&&h.length===1))return null;
    const all=h.concat(exposed(m)),full=all.concat(t);
    if(colors(full)<r.suits || !(r.ready?all:full).some(terminal) || counts(full)[t]>4)return null;
    const c=counts(h.concat(t)), runs=[],triples=[];
    let best=null;
    function search(i,pair) {
      while(i<34&&!c[i])i++;
      if(i===34){
        if(pair<0)return;
        const seq=runs.length||m.some(g=>g.k==='chi');
        if((r.ready&&!seq)||(!r.ready&&seq&&h.length===1))return;
        if(!triples.length&&!m.some(g=>g.k!=='chi')&&!(pair>=27&&pair<=29))return;
        const gap=runs.includes(t-1), edge=(t%9===2&&runs.includes(t-2))||(t%9===6&&runs.includes(t));
        const single=pair===t, end=terminal(t)&&!all.some(terminal)&&t<27;
        if(r.gap&&!gap)return;
        const rank=(!seq?8:0)+(gap?4:edge?3:single?2:end?1:0);
        if(!best||rank>best.rank)best={rank,gap,edge,single,end,pair,piao:!seq,runs:[...runs],triples:[...triples]};
        return;
      }
      if(pair<0&&c[i]>=2){c[i]-=2;search(i,i);c[i]+=2}
      if(c[i]>=3){c[i]-=3;triples.push(i);search(i,pair);triples.pop();c[i]+=3}
      if(i<27&&i%9<7&&c[i+1]&&c[i+2]){
        c[i]--;c[i+1]--;c[i+2]--;runs.push(i);search(i,pair);runs.pop();c[i]++;c[i+1]++;c[i+2]++;
      }
    }
    search(0,-1);return best;
  }
  function waits(r,h,m) {
    if((r.open&&!open(m))||h.length===1&&(r.ready||m.some(g=>g.k==='chi')))return [];
    // A suit left with one tile modulo three needs the draw for the pair.
    const sizes=Array(10).fill(0),bucket=t=>t<27?Math.floor(t/9):t-24;
    for(const t of h)sizes[bucket(t)]++;
    const a=[];
    for(let t=0;t<r.n;t++){
      const j=bucket(t); sizes[j]++;
      let ok=true,pairs=0;
      for(const x of sizes){if(x%3===1||x%3===2&&++pairs>1){ok=false;break}}
      sizes[j]--;
      if(ok&&shape(r,h,m,t))a.push(t);
    }
    return a;
  }
  function deal(id='ice',limit=1,seed=Math.floor(Math.random()*4294967296),round=1,dealer=0,score=[0,0,0,0]){
    const r=rules[id], wall=Array.from({length:r.n*4},(_,i)=>i>>2);
    let x=seed;
    for(let i=wall.length-1;i>0;i--){
      x=(Math.imul(1664525,x)+1013904223)>>>0;
      const j=Math.floor((x/4294967296)*(i+1));
      [wall[i],wall[j]]=[wall[j],wall[i]];
    }
    const ps=seats.map(()=>({h:sorted(wall.splice(0,13)),m:[],river:[],ready:0,passed:false,first:true}));
    const s={id,limit,seed,round,dealer,score:score.slice(),ps,wall,treasure:wall.splice(wall.length-r.bao),cold:[],
      turn:dealer,phase:'play',draw:null,byKong:false,log:['新雪初落 · '+names[dealer]+'坐庄'],history:[],result:null};
    draw(s,dealer); return s;
  }
  function next(s,seed){
    if(!s.result||s.round>=s.limit)throw Error('无法续局');
    return deal(s.id,s.limit,seed,s.round+1,s.result.winner<0||s.result.winner===s.dealer?s.dealer:(s.dealer+1)%4,s.result.total);
  }
  function note(s,a){s.log.unshift(a);s.log.length=Math.min(6,s.log.length)}
  function draw(s,i,kong=false){
    if(!s.wall.length)return finish(s,-1);
    s.phase='play';s.turn=i;s.byKong=kong;s.draw=kong?s.wall.pop():s.wall.shift();
    s.ps[i].passed=false;s.ps[i].h.push(s.draw); s.last=null;
  }
  function sea(s){return !rules[s.id].bao&&s.wall.length<4&&s.phase==='play'&&s.draw!==null}
  function shown(s,i){
    const n=s.ps.filter(p=>p.ready).length;
    return s.ps[i].ready?s.treasure.slice(0,n):[];
  }
  function swap(s){
    if(s.id!=='ice')return;
    const publicTiles=s.ps.flatMap(p=>p.river.concat(exposed(p.m)));
    while(s.wall.length&&publicTiles.filter(t=>t===s.treasure[0]).length===3){
      s.cold.push(s.treasure.pop());s.treasure.push(s.wall.pop());
      note(s,'三张见光 · 换宝');
    }
  }
  function win(s,i,t,self){
    const r=rules[s.id],p=s.ps[i];
    if((r.ready&&!p.ready)||(!self&&p.passed))return null;
    const h=self?remove(p.h,t):p.h;
    let as=t,form=shape(r,h,p.m,t);
    const bao=self&&shown(s,i).includes(t);
    if(!form&&!bao)return null;
    const w=waits(r,h,p.m);
    if(!form){as=w[0];if(as===undefined)return null;form=shape(r,h,p.m,as)}
    return {form,as,t,bao,unique:w.length===1};
  }
  function canKong(s){return s.wall.length>=(rules[s.id].bao?1:5)}
  function legal(s,i){
    if(s.result)return [];
    const p=s.ps[i],r=rules[s.id],a=[],c=counts(p.h);
    if(s.phase==='play'){
      if(i!==s.turn)return [];
      if(s.draw!==null&&win(s,i,s.draw,true))a.push('hu');
      if(sea(s))return a.concat('sea');
      if(p.ready)return a.concat('out:'+s.draw);
      for(const t of new Set(p.h)){
        a.push('out:'+t);
        if(r.bao&&waits(r,remove(p.h,t),p.m).length)a.push('ready:'+t);
        if(s.draw!==null&&canKong(s)){
          if(c[t]===4)a.push('dark:'+t);
          if(p.m.some(g=>g.k==='pong'&&g.a[0]===t))a.push('add:'+t);
        }
      }
      if(p.first&&!r.ready&&canKong(s)){
        for(const [k,b] of Object.entries(specials)){
          if((s.id==='pine'||['wind','joy'].includes(k))&&b.every(t=>c[t]))a.push(k);
        }
      }
      return a;
    }
    if(i===s.turn)return [];
    const t=s.last;
    if(win(s,i,t,false))a.push('hu');
    if(s.phase==='claim'&&!p.ready&&s.wall.length){
      const last=p.m.length===3;
      if(c[t]>=2&&(!last||!r.ready&&!p.m.some(g=>g.k==='chi')&&!r.gap)){
        a.push('pong'); if(c[t]===3&&canKong(s))a.push('kong');
      }
      if(!last&&i===(s.turn+1)%4&&t<27&&(!r.pong||open(p.m))){
        for(let j=t-2;j<=t;j++){
          if(j>=0&&j%9<7&&[j,j+1,j+2].every(b=>b===t||c[b]))a.push('chi:'+j);
        }
      }
    }
    return a.concat('skip');
  }
  function finish(s,winner,from=-1,detail=null){
    const delta=[0,0,0,0], r=rules[s.id],fan=[],bills=[];
    const pay=(i,j,n,why)=>{delta[i]-=n;delta[j]+=n;bills.push({i,j,n,why})};
    if(winner>=0){
      const p=s.ps[winner],{form:f,bao,unique,t,as}=detail;
      const plus=(name,n=1)=>fan.push([name,n]);
      if(from<0)plus('自摸');
      if(!open(p.m))plus('立胡');
      if(bao){
        const own=s.id==='snow'&&s.treasure[p.ready-1]===t;
        plus(detail.hit?'对宝':own?'大宝':s.id==='snow'?'小宝':'摸宝',own||s.id==='pine'?2:1);
        if(r.ready&&f.gap&&unique&&as===t)plus('宝中宝');
      }
      if(unique){
        if(f.gap)plus(r.ready?'卡当':'夹胡');
        else if(!r.ready&&(f.edge||f.single||(!r.bao&&f.end)))plus(f.edge?'边张':f.single?'单吊':'单胡幺九');
      }
      if(f.piao)plus('飘胡',r.bao?2:p.m.length===4?4:3);
      if(s.phase==='rob')plus('抢杠');
      if(s.byKong&&from<0&&!detail.hit)plus('杠上花');
      if(sea(s))plus('海底捞月');
      if(!r.bao){
        for(const g of p.m){
          const d=g.a[0]>=27&&g.a[0]<=29;
          if(g.k==='pong'){if(d)plus('箭刻')}
          else if(g.k!=='chi')plus(verbs[g.k],specials[g.k]?2:(g.k==='dark'?2:1)+Number(d));
        }
        for(const b of f.triples)if(b>=27&&b<=29)plus('箭刻');
      }
      const base=fan.reduce((n,g)=>n+g[1],0);
      for(const i of seats)if(i!==winner&&(from<0||i===from||r.bao)){
        const extra=[];
        if(winner===s.dealer||i===s.dealer)extra.push('庄');
        if(i===from)extra.push('点炮');
        if(!r.bao&&!open(s.ps[i].m))extra.push('闭门');
        pay(i,winner,2**Math.min(8,base+extra.length),['胡分',...extra].join('＋'));
      }
    }
    if(r.bao)for(const j of seats)for(const g of s.ps[j].m){
      if(!['chi','pong'].includes(g.k))for(const i of seats)if(i!==j)pay(i,j,g.k==='dark'?2:1,verbs[g.k]);
    }
    s.result={winner,from,detail,delta,total:s.score.map((v,i)=>v+delta[i]),fan,bills};
    s.phase='done';
  }
  function play(s,a){
    const i=s.turn,p=s.ps[i], [k,num]=a.split(':'),t=Number(num);
    if(k==='hu')return finish(s,i,-1,win(s,i,s.draw,true));
    if(k==='sea'){
      p.h.pop();s.cold.push(s.draw);note(s,names[i]+' · 分张未胡');return draw(s,(i+1)%4);
    }
    if(k==='dark'||specials[k]){
      const b=specials[k]||[t,t,t,t];
      for(const z of b)p.h=remove(p.h,z);
      p.m.push({k,a:b.slice()});note(s,names[i]+' · '+verbs[k]);
      swap(s);
      if(b.length===3){s.draw=null;s.byKong=false;return}
      return draw(s,i,true);
    }
    if(k==='add'){
      s.phase='rob';s.last=t;note(s,names[i]+' 补杠 '+label(t));return;
    }
    p.h=sorted(remove(p.h,t)); p.first=false;p.river.push(t);p.lastOut=[t];
    if(k==='ready')p.ready=1+s.ps.filter(q=>q.ready).length;
    note(s,names[i]+(k==='ready'?' 报听 · ':' 打出 ')+label(t));
    s.last=t;s.phase='claim';s.draw=null;swap(s);
  }
  function respond(s,choices){
    const i=s.turn,t=s.last,p=s.ps[i],order=[1,2,3].map(d=>(i+d)%4);
    for(const j of order){
      if(choices[j]==='hu')return finish(s,j,i,win(s,j,t,false));
      if(win(s,j,t,false))s.ps[j].passed=true;
    }
    if(s.phase==='rob'){
      const g=p.m.find(b=>b.k==='pong'&&b.a[0]===t);
      g.k='add';g.a.push(t);p.h=remove(p.h,t);swap(s);return draw(s,i,true);
    }
    if(s.id==='pine'&&p.ready&&shape(rules.pine,p.h,p.m,s.treasure[0])){
      const b=s.treasure[0];
      return finish(s,i,-1,{form:shape(rules.pine,p.h,p.m,b),t:b,as:b,bao:true,hit:true,unique:waits(rules.pine,p.h,p.m).length===1});
    }
    const j=order.find(j=>['pong','kong'].includes(choices[j]))??order.find(j=>choices[j].startsWith('chi'));
    if(j===undefined)return draw(s,(i+1)%4);
    const q=s.ps[j],[k,num]=choices[j].split(':'),z=Number(num);
    const b=k==='chi'?[z,z+1,z+2]:Array(k==='pong'?3:4).fill(t);
    for(const u of remove(b,t))q.h=remove(q.h,u);
    p.river.pop();q.m.push({k,a:b});q.first=false;
    note(s,names[j]+' '+verbs[k]+' '+label(t));swap(s);
    if(k==='kong')return draw(s,j,true);
    s.turn=j;s.phase='play';s.draw=null;s.last=null;s.byKong=false;
  }
  function step(s,move){
    if(s.result)throw Error('本局结束');
    if(s.phase==='play'){
      if(!legal(s,s.turn).includes(move))throw Error('非法出牌');
      play(s,move);
    }else{
      if(!Array.isArray(move)||move.length!==4||seats.some(i=>i!==s.turn&&!legal(s,i).includes(move[i])))throw Error('非法应牌');
      respond(s,move);
    }
    s.history.push(move);
    return s;
  }
  // Only this projection crosses into the adviser. Even an unrevealed reserve
  // and the order of the next draws are absent.
  function view(s,i){
    const p=s.ps[i];
    return {id:s.id,i,h:p.h.slice(),m:p.m.map(g=>({k:g.k,a:g.a.slice()})),moves:legal(s,i),
      phase:s.phase,last:s.last,left:s.wall.length,bao:shown(s,i),
      public:s.ps.map(q=>({ready:q.ready,river:q.river.slice(),meld:exposed(q.m.filter(g=>g.k!=='dark'))}))};
  }
  function distance(h,m){
    const c=counts(h);
    let best=8;
    function scan(i,sets,partial,pair){
      while(i<34&&!c[i])i++;
      if(i===34){
        best=Math.min(best,8-2*sets-Math.min(4-sets,partial)-pair);return;
      }
      c[i]--;
      if(c[i]>=2){c[i]-=2;scan(i,sets+1,partial,pair);c[i]+=2}
      if(c[i]){
        c[i]--;
        if(!pair)scan(i,sets,partial,1);
        if(sets+partial<4)scan(i,sets,partial+1,pair);
        c[i]++;
      }
      if(i<27){
        if(i%9<7&&c[i+1]&&c[i+2]){
          c[i+1]--;c[i+2]--;scan(i,sets+1,partial,pair);c[i+1]++;c[i+2]++;
        }
        if(sets+partial<4)for(let d=1;d<=2;d++)if(i%9+d<9&&c[i+d]){
          c[i+d]--;scan(i,sets,partial+1,pair);c[i+d]++;
        }
      }
      scan(i+1,sets,partial,pair);c[i]++;
    }
    scan(0,m.length,0,0);return best;
  }
  function advise(v){
    const {moves:a,h,m,last:t}=v,r=rules[v.id];
    if(!a.length)return null;
    if(a.includes('hu'))return 'hu';
    if(a.length===1)return a[0];
    const seen=counts(v.public.flatMap(p=>p.river.concat(p.meld)).concat(h,v.bao));
    if(v.phase!=='play'){
      const d=distance(h,m);
      let best='skip',top=0;
      for(const move of a){
        if(move==='skip')continue;
        const [k,x]=move.split(':'),j=Number(x);
        const b=k==='chi'?[j,j+1,j+2]:Array(k==='kong'?4:3).fill(t);
        const q=remove(b,t).reduce(remove,h),mm=m.concat({k,a:b});
        const gain=d-distance(q,mm);
        const value=gain*5+(r.open&&!open(m)?3:0)+(k==='chi'?0:1)+(k==='kong'?2:0);
        if(value>top){top=value;best=move}
      }
      return best;
    }
    const ready=a.filter(z=>z.startsWith('ready:'));
    if(ready.length){
      const live=z=>waits(r,remove(h,+z.split(':')[1]),m).reduce((n,b)=>n+4-seen[b],0);
      return ready.sort((x,y)=>live(y)-live(x))[0];
    }
    const bonus=a.find(z=>!z.startsWith('out:'));
    if(bonus)return bonus;
    const c=counts(h),known=h.concat(exposed(m)), made=m.some(g=>g.k!=='chi');
    const danger=v.public.filter((q,i)=>i!==v.i&&q.ready);
    let best,low=Infinity;
    for(const z of a){
      const b=+z.split(':')[1],q=remove(h,b),all=remove(known,b);
      let loss=distance(q,m)*12;
      if(colors(all)<Math.min(r.suits,colors(known)))loss+=14;
      if(terminal(b)&&!all.some(terminal))loss+=12;
      if(!made&&c[b]>=2)loss+=4;
      loss+=danger.length*(4-seen[b])*1.7;
      if(b<27)for(const d of [-2,-1,1,2]){
        if(b%9+d>=0&&b%9+d<9&&c[b+d])loss+=Math.abs(d)===1?2:1;
      }
      loss+=(4-seen[b])*.25+(c[b]-1)*2;
      if(loss<low){low=loss;best=z}
    }
    return best;
  }
  function advance(s,human){
    const choose=i=>i===0&&human!==undefined?human:advise(view(s,i));
    return step(s,s.phase==='play'?choose(s.turn):seats.map(i=>i===s.turn?null:choose(i)));
  }
  // Save only the initial deal and checked moves. Restore by replay, not by
  // trusting serialized hands, turn flags or a supplied outcome.
  function hash(a){let h=7;for(const ch of a)h=(Math.imul(31,h)+ch.charCodeAt(0))>>>0;return h}
  function pack(s){
    const data=JSON.stringify([1,s.id,s.limit,s.seed,s.round,s.dealer,s.score,s.history]);
    return JSON.stringify([hash(data),data]);
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>32000)return null;
      const [code,data]=JSON.parse(raw);
      if(typeof data!=='string'||code!==hash(data))return null;
      const [version,id,limit,seed,round,dealer,score,hist]=JSON.parse(data);
      if(version!==1||!Object.hasOwn(rules,id)||![1,8].includes(limit)||!Number.isInteger(seed)||seed<0||seed>4294967295||
        !Number.isInteger(round)||round<1||round>limit||!seats.includes(dealer)||!Array.isArray(score)||score.length!==4||
        score.some(n=>!Number.isInteger(n)||Math.abs(n)>10000)||score.reduce((a,b)=>a+b)!==0||
        !Array.isArray(hist)||hist.length>300)return null;
      const s=deal(id,limit,seed,round,dealer,score);
      hist.forEach(a=>step(s,a));return s;
    }catch{return null}
  }
  return {rules,seats,names,label,terminal,counts,colors,exposed,open,remove,sorted,shape,waits,verbs,specials,deal,next,shown,win,legal,step,view,advise,advance,pack,restore,sea};
})();
if(typeof module!=='undefined')module.exports=Dongma;
