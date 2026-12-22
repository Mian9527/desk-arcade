'use strict';
const Ximah = (() => {
  const seats = [0,1,2,3], names = ['你','阿槐','小雁','秦叔'];
  const profiles = [
    {name:'关中炮子', desc:'108 张 · 无字禁吃 · 庄分翻倍'},
    {name:'长安带字', desc:'136 张 · 可吃上家 · 庄分翻倍'},
    {name:'西安推倒胡', desc:'108 张 · 无炮子 · 一炮多响'},
    {name:'五墩留底', desc:'108 张 · 留十张 · 胡家计杠'}
  ];
  function rules(id, opts={}) {
    if(!Number.isInteger(id)||!profiles[id]) throw Error('桌号');
    return {...profiles[id],id, size:id===1?34:27, chi:id===1, multi:id===2,
      pao:id!==2, reserve:id===3?10:0, double:id<2, winner:id>=2,
      seven:id===2 || (id<2 && !!opts.seven), eyes:id<2 && !!opts.eyes,
      only:id<2 && !!opts.only, direct:id<2 && opts.two?2:1,
      rotate:!!opts.rotate};
  }
  const label = t=> t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)] : ['东风','南风','西风','北风','红中','发财','白板'][t-27];
  const count = h=>{const c=Array(34).fill(0); for(const t of h)c[t]++; return c};
  const unique = a=>[...new Set(a)];
  function remove(a,t,n=1){
    while(n--){const i=a.indexOf(t);if(i<0)throw Error('缺牌');a.splice(i,1)}
  }
  function groups(c,i=0) {
    while(i<34&&!c[i])i++;
    if(i===34)return true;
    if(c[i]>=3){
      c[i]-=3; const ok=groups(c,i);c[i]+=3;
      if(ok)return true;
    }
    if(i>=27||i%9>6||!c[i+1]||!c[i+2])return false;
    c[i]--;c[i+1]--;c[i+2]--;
    const ok=groups(c,i);c[i]++;c[i+1]++;c[i+2]++;
    return ok;
  }
  const eye=(t,r)=>!r.eyes || (t<27 && t%3===1);
  function win(h,m,r) {
    if(h.length+3*m.length!==14)return null;
    const c=count(h);
    if(c.some(x=>x>4))return null;
    const seven=r.seven&&!m.length&&c.every(x=>x%2===0);
    const tags=[];
    if(seven)tags.push(c.includes(4)?'龙七对':'七对');
    let ok=false;
    for(let i=0;i<r.size;i++)if(c[i]>=2&&eye(i,r)){
      c[i]-=2;ok=groups(c);c[i]+=2;if(ok)break;
    }
    if(!ok&&!seven)return null;
    if(r.multi){
      if(m.length===4)tags.push('金钩钓');
      if(!seven&&m.every(a=>a.k!=='chi')&&c.every(x=>x===0||x===2||x===3))tags.push('大对');
      if(unique(h.concat(m.flatMap(a=>a.tiles)).map(x=>Math.floor(x/9))).length===1)tags.push('清一色');
    }
    return {type:tags.join(' · ')||'平胡',base:tags.length?2:1};
  }
  // One match keeps a deterministic action log. Restoring it also validates every move.
  function start(id=0, rounds=1, opts={}, seed=Math.floor(Math.random()*4294967296)){
    if(![1,8].includes(rounds)||seed!==(seed>>>0))throw Error('开桌参数');
    const r=rules(id,opts);
    const s={r,rounds,seed,rand:seed,history:[],round:0,total:[0,0,0,0],records:[]};
    s.dealer=Math.floor(random(s)*4);
    deal(s);return s;
  }
  function random(s){
    s.rand=(Math.imul(1664525,s.rand)+1013904223)>>>0;
    return s.rand/4294967296;
  }
  function deal(s){
    s.round++;
    const deck=Array.from({length:s.r.size*4},(_,i)=>i>>2);
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(random(s)*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];
    }
    s.p=seats.map(()=>({h:deck.splice(0,13),m:[],d:[],pao:0,miss:[],pass:[],noAdd:[]}));
    s.p[s.dealer].h.push(deck.pop());
    Object.assign(s,{deck,turn:s.dealer,phase:s.r.pao?'pao':'play',drawn:true,
      ledger:[],delta:[0,0,0,0],last:null,result:null,note:names[s.dealer]+'坐庄',events:[]});
  }
  const left=s=>s.deck.length-s.r.reserve;
  function log(s,n){s.events.push(n);s.note=n}
  function pay(s,a,b,value,why){
    if(!value)return;
    s.delta[a]-=value;s.delta[b]+=value;
    s.ledger.push({from:a,to:b,value,why});
  }
  function kong(s,i,k,t,source){
    if(s.r.id===3)return;
    const v=k==='open'?s.r.direct:k==='dark'&&!s.r.multi?2:1;
    for(const j of seats)if(j!==i&&(k!=='open'||j===source))
      pay(s,j,i,v,k==='dark'?'暗杠':(k==='open'?'点杠 ':'补杠 ')+label(t));
  }
  function finish(s,winners=[],mode='流局'){
    const r=s.r, from=s.turn, self=mode==='自摸', tile=self?s.p[from].h.at(-1):s.last?.t;
    const details=[];
    for(const i of winners){
      const p=s.p[i], w=win(self?p.h:p.h.concat(tile),p.m,r);
      details.push({i,...w});
      for(const j of seats)if(self?j!==i:j===from){
        const x=self&&r.double?2:1;
        const z=r.double&&(j===s.dealer||i===s.dealer)?2:1;
        const rob=mode==='抢杠胡'&&r.multi?3:1;
        pay(s,j,i,w.base*x*z*rob,w.type+' '+mode+(z===2?' 庄×2':'')+(rob===3?' ×3':''));
        pay(s,j,i,(p.pao+s.p[j].pao)*x,'炮子 ('+p.pao+'+'+s.p[j].pao+')×'+x);
        if(r.id===3)for(const a of p.m)if(['add','dark','open'].includes(a.k))
          pay(s,j,i,a.k==='dark'?2:1,a.k==='dark'?'胡家暗杠':'胡家明杠');
      }
    }
    const next=(s.dealer+1)%4;
    s.next=!winners.length?(r.rotate?next:s.dealer):r.winner?(winners.length>1?from:winners[0]):winners.includes(s.dealer)?s.dealer:next;
    s.phase='end';s.result={mode,details,tile,from};
    s.total=s.total.map((v,i)=>v+s.delta[i]);
    s.records.push({mode,delta:s.delta,winners});
    log(s,mode+(winners.length?' · '+winners.map(i=>names[i]).join('、'):''));
  }
  function reset(p){p.miss=[];p.pass=[]}
  function draw(s,i,tail=false){
    if(left(s)<=0)return finish(s);
    const p=s.p[i];reset(p);p.h.push(tail?s.deck.shift():s.deck.pop());
    s.turn=i;s.phase='play';s.drawn=true;
    log(s,names[i]+(tail?'杠后补牌':'摸牌'));
  }
  // Only a player's own concealed hand and public table information cross this boundary.
  function view(s,i){
    const p=s.p[i];
    return {i,r:s.r,turn:s.turn,dealer:s.dealer,last:s.last,phase:s.phase,left:left(s),drawn:s.drawn,
      ...p,table:s.p.map((a,j)=>({pao:s.phase==='pao'?null:a.pao,d:a.d,
        m:a.m.map(b=>j!==i&&b.k==='dark'?{k:'dark',tiles:[]}:b)}))};
  }
  function options(v){
    const {i,r,turn,phase,h,m,last}=v;
    if(phase==='end')return [];
    if(phase==='pao')return ['p0','p1','p2','p3','p4'];
    const c=count(h),a=[];
    if(phase==='play'){
      if(turn!==i)return [];
      if(v.drawn){
        if(win(h,m,r))a.push('win');
        if(v.left>0){
          for(const t of unique(h))if(c[t]===4)a.push('dark'+t);
          for(const b of m)if(b.k==='pong'&&c[b.t]&&!v.noAdd.includes(b.t))a.push('add'+b.t);
        }
      }
      return a.concat(unique(h).map(t=>'d'+t));
    }
    if(i===turn)return [];
    const t=last.t;
    if(!r.only&&!v.miss.includes(t)&&win(h.concat(t),m,r))a.push('win');
    if(phase==='react'&&v.left>0){
      if(c[t]>=3)a.push('open');
      if(c[t]>=2&&!v.pass.includes(t))a.push('pong');
      if(r.chi&&i===(turn+1)%4&&t<27){
        for(let b=t-2;b<=t;b++)if(b>=0&&b%9<=6&&[b,b+1,b+2].every(x=>x===t||c[x]))a.push('chi'+b);
      }
    }
    return a.length?[...a,'pass']:[];
  }
  function legal(s,i=0){
    if(s.phase==='end')return s.round<s.rounds?['next']:[];
    return options(view(s,i));
  }
  function seen(v){
    return count(v.h.concat(v.table.flatMap(a=>a.d.concat(a.m.flatMap(b=>b.tiles)))));
  }
  function waits(v,discard){
    const c=seen(v),h=v.h.slice(),a=[];
    if(discard!=null)remove(h,discard);
    for(let t=0;t<v.r.size;t++)if(c[t]<4&&win(h.concat(t),v.m,v.r))a.push({t,n:4-c[t]});
    return a;
  }

  // Minimum improvements before listening. Complete groups, partial groups and eyes compete for tiles.
  function distance(h,open,r){
    const c=count(h);
    let best=r.seven&&!open?6-c.reduce((s,n)=>s+(n>>1),0):8;
    function visit(i,g,b,e){
      while(i<34&&!c[i])i++;
      if(i===34||g===4&&e){
        best=Math.min(best,8-2*g-Math.min(4-g,b)-e);return;
      }
      const seq=i<27&&i%9<=6, adj=i<27&&i%9<8;
      c[i]--;
      if(c[i]>=2){c[i]-=2;visit(i,g+1,b,e);c[i]+=2}
      if(seq&&c[i+1]&&c[i+2]){
        c[i+1]--;c[i+2]--;visit(i,g+1,b,e);c[i+1]++;c[i+2]++;
      }
      if(c[i]){
        c[i]--;
        if(!e&&eye(i,r))visit(i,g,b,1);
        if(b+g<4)visit(i,g,b+1,e);
        c[i]++;
      }
      if(b+g<4){
        if(adj&&c[i+1]){c[i+1]--;visit(i,g,b+1,e);c[i+1]++}
        if(seq&&c[i+2]){c[i+2]--;visit(i,g,b+1,e);c[i+2]++}
      }
      visit(i,g,b,e);c[i]++;
    }
    visit(0,open,0,0);return best;
  }
  function bestDrop(v){
    const c=seen(v),own=count(v.h);
    let best=-Infinity,pick;
    for(const t of unique(v.h)){
      const h=v.h.slice();remove(h,t);
      const d=distance(h,v.m.length,v.r);
      let score=-100*d;
      if(d===0)score+=waits(v,t).reduce((n,a)=>n+a.n,0)*3;
      let links=(own[t]-1)*4;
      if(t<27)for(const j of [-2,-1,1,2])if(Math.floor((t+j)/9)===Math.floor(t/9))
        links+=(own[t+j]||0)*(3-Math.abs(j));
      const safe=v.table.filter((p,i)=>i!==v.i&&p.d.includes(t)).length;
      score+=c[t]+safe*(v.left<22?5:1)-links-(t>=27?0:Math.min(t%9,8-t%9)*0.3);
      if(score>best){best=score;pick=t}
    }
    return pick;
  }
  const num=a=>Number(a.match(/\d+$/)?.[0]);
  function claimTiles(a,t){
    const x=num(a);
    return a.startsWith('chi')?[x,x+1,x+2]:Array(a==='open'?4:3).fill(t);
  }
  function choose(v,opts=options(v)){
    if(!opts.length)return null;
    if(v.phase==='pao')return 'p'+Math.max(0,Math.min(4,4-distance(v.h,0,v.r)+(v.i===2?1:0)));
    if(opts.includes('win'))return 'win';
    const k=opts.find(a=>/^(dark|add|open)/.test(a));
    if(k&&(!v.r.seven||v.m.length||count(v.h).filter(n=>n>=2).length<5))return k;
    if(v.phase==='play')return 'd'+bestDrop(v);
    const before=distance(v.h,v.m.length,v.r);
    let best=before,pick='pass';
    for(const a of opts.filter(x=>/^(chi|pong)/.test(x))){
      const hand=v.h.concat(v.last.t);
      for(const t of claimTiles(a,v.last.t))remove(hand,t);
      const after=distance(hand,v.m.length+1,v.r);
      if(after<best||after===best&&pick==='pass'&&before>=2&&a==='pong'){best=after;pick=a}
    }
    return pick;
  }
  function play(s,a){
    const p=s.p[s.turn],t=num(a),who=names[s.turn];
    if(a==='win')return finish(s,[s.turn],'自摸');
    if(s.r.multi)for(const b of options(view(s,s.turn)))
      if(b.startsWith('add')&&a!==b)p.noAdd.push(num(b));
    if(a.startsWith('dark')){
      remove(p.h,t,4);p.m.push({k:'dark',t,tiles:Array(4).fill(t)});
      kong(s,s.turn,'dark',t);log(s,who+'暗杠');return draw(s,s.turn,true);
    }
    if(a.startsWith('add')){
      s.phase='rob';s.last={i:s.turn,t};log(s,who+'要补杠 '+label(t));return;
    }
    remove(p.h,t);p.d.push(t);p.lastOut=[t];s.last={i:s.turn,t};s.phase='react';
    log(s,who+'打出 '+label(t));
  }
  function resolve(s,answers){
    const from=s.turn,t=s.last.t,winners=[];
    let call=null;
    for(let n=1;n<4;n++){
      const i=(from+n)%4,p=s.p[i],v=view(s,i),o=options(v);
      if(!o.length)continue;
      const a=answers[i];
      if(a==='win')winners.push(i);
      else{
        if(o.includes('win'))p.miss.push(t);
        if(s.r.multi&&o.includes('pong')&&a==='pass')p.pass.push(t);
        if(a!=='pass'&&(!call||call.a.startsWith('chi')))call={i,a};
      }
    }
    if(winners.length)return finish(s,s.r.multi?winners:winners.slice(0,1),s.phase==='rob'?'抢杠胡':'点炮胡');
    if(s.phase==='rob'){
      const p=s.p[from],b=p.m.find(x=>x.k==='pong'&&x.t===t);
      remove(p.h,t);b.k='add';b.tiles.push(t);kong(s,from,'add',t);
      return draw(s,from,true);
    }
    if(!call)return draw(s,(from+1)%4);
    const {i,a}=call,p=s.p[i],tiles=claimTiles(a,t);
    s.p[from].d.pop();p.h.push(t);for(const x of tiles)remove(p.h,x);
    const k=a.startsWith('chi')?'chi':a;
    p.m.push({k,t,tiles,from});reset(p);s.turn=i;s.phase='play';s.drawn=false;
    log(s,names[i]+({chi:'吃',pong:'碰',open:'明杠'})[k]+label(t));
    if(k==='open'){kong(s,i,k,t,from);draw(s,i,true)}
  }
  // Network seats submit independently. Validate the entire batch before any
  // player is charged, locked out of a claim or given a draw.
  function tableStep(s,answers){
    if(s.phase==='end'||!Array.isArray(answers)||answers.length!==4)throw Error('当前不可操作');
    for(const i of seats){
      const o=legal(s,i);
      if(o.length?!o.includes(answers[i]):answers[i]!=null)throw Error('当前不可操作');
    }
    if(s.phase==='pao'){
      for(const i of seats)s.p[i].pao=num(answers[i]);
      s.phase='play';log(s,'下炮完毕 · '+names[s.dealer]+'先出');
    }else if(s.phase==='play')play(s,answers[s.turn]);
    else resolve(s,answers);
    return s;
  }
  function step(s,a='auto'){
    const o=legal(s);
    if(o.length?!o.includes(a):a!=='auto'||s.phase==='end')throw Error('当前不可操作');
    s.history.push(a);
    if(s.phase==='end'){s.dealer=s.next;deal(s);return s}
    return tableStep(s,seats.map(i=>i?choose(view(s,i)):o.length?a:null));
  }
  function pack(s){
    const r=s.r;
    return JSON.stringify([1,r.id,s.rounds,{seven:r.seven,eyes:r.eyes,only:r.only,two:r.direct===2,rotate:r.rotate},s.seed,s.history]);
  }
  function unpack(raw){
    try{
      if(typeof raw!=='string'||raw.length>48000)return null;
      const [v,id,n,o,seed,h]=JSON.parse(raw);
      if(v!==1||!Array.isArray(h)||h.length>2400||!Number.isInteger(seed))return null;
      const s=start(id,n,o,seed);
      for(const a of h)step(s,a);
      return pack(s)===raw?s:null;
    }catch{return null}
  }
  return {names,profiles,rules,label,count,win,left,start,step,tableStep,view,options,legal,waits,distance,choose,pack,unpack};
})();
if(typeof module!=='undefined')module.exports=Ximah;
