'use strict';
const Zhongyuan = (() => {
  const seats = [0,1,2,3], kinds = Array.from({length:34},(_,i)=>i);
  const name = t => t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)] : ['东风','南风','西风','北风','红中','发财','白板'][t-27];
  const successor = t => t>=27 ? 27+(t-26)%7 : t%9===8 ? t-8 : t+1;
  function counts(hand) {
    const c = Array(34).fill(0);
    for (const t of hand) c[t]++;
    return c;
  }
  function without(hand,t,n=1) {
    const a = hand.slice();
    while(n--) {
      const i = a.indexOf(t);
      if(i<0) throw Error('手中无此牌');
      a.splice(i,1);
    }
    return a;
  }
  // Partition the smallest remaining natural tile. A joker can precede it,
  // or stand in for an available neighbour needed in a different group.
  function complete(c,w,pair=true) {
    const t = c.findIndex(Boolean);
    if(t<0) return w%3===(pair?2:0);
    for(const size of pair?[2,3]:[3]) {
      for(let n=Math.min(c[t],size); n>=1 && size-n<=w; n--) {
        c[t]-=n;
        const ok=complete(c,w-size+n,size===3 && pair);
        c[t]+=n;
        if(ok) return true;
      }
    }
    if(t>=27) return false;
    for(let start=t-Math.min(w,2,t%9); start<=t && start%9<=6; start++) {
      const others=[start,start+1,start+2].filter(i=>i!==t);
      const [a,b]=others;
      c[t]--;
      for(let x=Number(c[a]>0);x>=0;x--) for(let y=Number(c[b]>0);y>=0;y--) {
        if(2-x-y>w) continue;
        c[a]-=x; c[b]-=y;
        const ok=complete(c,w-2+x+y,pair);
        c[a]+=x; c[b]+=y;
        if(ok){c[t]++;return true}
      }
      c[t]++;
    }
    return false;
  }
  function shape(r,hand,melds,via='draw') {
    if(hand.length!==14-3*melds.length) return '';
    const c=counts(hand);
    if(c.some(v=>v>4)) return '';
    if(r.city==='l') {
      if(c[r.mark]===3 && via!=='ci') return '皮次';
      if(r.option && via!=='ci') return '';
    }
    const w=c[r.wild]||0;
    if(w===4) return '四混';
    if((r.city==='z'||r.city==='x'||r.city==='k'&&r.option) && !melds.length && c.every(v=>v%2===0)) return '七对';
    if(w) c[r.wild]=0;
    if(!complete(c,w)) return '';
    if(r.city==='x' && r.option && melds.every(m=>m.type==='暗杠') &&
       !mouths(hand,melds).some(([k])=>['清缺','一条龙','十张','清一色'].includes(k))) return '';
    return '平胡';
  }
  function mouths(hand,melds) {
    const c=counts(hand);
    for(const m of melds) c[m.t]+=m.type==='碰'?3:4;
    const suits=[0,9,18].map(i=>c.slice(i,i+9));
    const sizes=suits.map(a=>a.reduce((s,v)=>s+v));
    const max=Math.max(...sizes), gap=sizes.includes(0), pure=!c.slice(27).some(Boolean);
    const out=[['牌钱',1],['小跑',1]];
    if(melds.every(m=>m.type==='暗杠')) out.push(['门清',3]);
    if(gap) out.push(['断门',1]);
    if(gap && pure) out.push(['清缺',3]);
    if(max>=8) out.push(['八张',1]);
    if(max>=10) out.push(['十张',2]);
    if(suits.some(a=>a.every(Boolean))) out.push(['一条龙',2]);
    if(pure && sizes.filter(Boolean).length===1) out.push(['清一色',0]);
    return out;
  }

  function start({city='z',option=false,run=0,length=1,round=1,dealer=0,
      base=[0,0,0,0],seed=Math.floor(Math.random()*4294967295)+1}={}) {
    if(!['z','l','x','k'].includes(city)||typeof option!=='boolean'||!seats.includes(run)||
       ![1,8].includes(length)||!Number.isInteger(round)||round<1||round>length||
       !seats.includes(dealer)||!Array.isArray(base)||base.length!==4||
       !base.every(n=>Number.isInteger(n)&&Math.abs(n)<10000)||base.reduce((s,n)=>s+n)!==0||
       !Number.isInteger(seed)||seed<1||seed>4294967295) throw Error('无效牌局');
    let v=seed;
    const random=n=>{
      v^=v<<13; v^=v>>>17; v^=v<<5;
      return Math.floor((v>>>0)/4294967296*n);
    };
    const runs=city==='z'?[run,random(4),random(4),random(4)]:[0,0,0,0];
    const wall=Array.from({length:136},(_,i)=>i%34);
    for(let i=135;i>0;i--){
      const j=random(i+1);
      [wall[i],wall[j]]=[wall[j],wall[i]];
    }
    const mark=city==='z'&&!option?wall.splice(-14,1)[0]:city==='l'?wall.pop():-1;
    const reserve=city==='z'&&mark>=0?wall.splice(-13):[];
    const players=seats.map(()=>({hand:wall.splice(0,13),melds:[],river:[]}));
    const s={city,option,runs,length,round,dealer,base:base.slice(),seed,wall,reserve,mark,
      wild:city==='z'&&mark>=0?successor(mark):-1,players,history:[],log:[],end:null};
    draw(s,dealer);
    return s;
  }
  function next(s,run=0,seed) {
    if(!s.end || s.round>=s.length) throw Error('没有下一局');
    return start({city:s.city,option:s.option,length:s.length,round:s.round+1,
      dealer:s.end.winner??s.dealer,base:s.end.total,run,seed});
  }
  function draw(s,i,kong=false) {
    if(!s.wall.length) return finish(s,null);
    const t=kong?(s.reserve.length?s.reserve.pop():s.wall.pop()):s.wall.shift();
    s.players[i].hand.push(t);
    Object.assign(s,{turn:i,phase:'turn',drawn:t,source:kong?'kong':'draw',pending:null});
  }
  function event(s,i,msg) {
    s.log.push([i,msg]);
    if(s.log.length>8) s.log.shift();
  }
  function finish(s,winner,via='',kind='',from=null) {
    const delta=seats.map(()=>0), lines=[], detail=[];
    const pay=(a,b,n,why)=>{
      lines.push({a,b,n,why});delta[a]-=n;delta[b]+=n;
    };
    if(winner!==null) {
      const p=s.players[winner], z=s.city==='z', k=s.city==='k', x=s.city==='x';
      const amount=(a,b)=>1+s.runs[a]+s.runs[b];
      if(!x) s.players.forEach((player,i)=>{
        for(const m of player.melds) if(m.type!=='碰'){
          const dark=m.type==='暗杠';
          for(const j of dark?seats.filter(j=>j!==i):[m.from])
            pay(j,i,k?(dark?10:5):z?amount(j,i):1,m.type+'·'+name(m.t));
        }
      });
      let value=1;
      if(x) {
        const items=mouths(p.hand,p.melds);
        const special=kind==='七对'||items.some(([key])=>key==='清一色');
        const sum=items.reduce((a,[,n])=>a+n,0);
        const mult=from===null||special?2:1, bonus=special&&from===null?4:0;
        value=sum*mult+bonus;
        detail.push(items.map(([key,n])=>key+(n?'+'+n:'')).join('　'),
          sum+' × '+mult+' + '+bonus+' = '+value);
      } else if(k) value=from===null?10:5;
      else if(s.city==='l') value=kind==='皮次'||via==='暗次'?4:via==='明次'?2:1;
      else {
        value=kind==='四混'||kind==='七对'||via==='杠上花'?2:1;
        detail.push('胡分按（1 + 双方跑数）× '+value+' 计算');
      }
      for(const j of from===null?seats.filter(j=>j!==winner):[from])
        pay(j,winner,value*(z?amount(j,winner):1),via);
    }
    s.end={winner,from,kind,via,detail,lines,delta,total:delta.map((v,i)=>v+s.base[i])};
    s.phase='end'; s.pending=null;
  }
  function canRon(s){return s.city==='k'||s.city==='x'}
  function reactions(s,from,t) {
    const queue=[];
    const order=[1,2,3].map(d=>(from+d)%4);
    if(canRon(s)) for(const i of order) {
      const p=s.players[i];
      if(shape(s,[...p.hand,t],p.melds)) queue.push([i,['hu','pass']]);
    }
    if(s.wall.length && t!==s.wild) for(const i of order) {
      const n=counts(s.players[i].hand)[t];
      if(n>=2) queue.push([i,n===3?['gang','peng','pass']:['peng','pass']]);
    }
    s.pending={from,t,queue};
    advance(s);
  }
  function advance(s){
    const {queue,from}=s.pending;
    if(!queue.length) return draw(s,(from+1)%4);
    s.phase='claim';s.turn=queue[0][0];s.drawn=null;
  }
  function legal(s) {
    if(s.end) return [];
    if(s.phase==='claim') return s.pending.queue[0][1].slice();
    const {hand,melds}=s.players[s.turn];
    const a=[...new Set(hand)].map(t=>'d'+t);
    if(s.source!=='peng') {
      if(shape(s,hand,melds)) a.push('hu');
      if(s.wall.length) {
        const c=counts(hand);
        for(const t of kinds) if(t!==s.wild && (c[t]===4 || c[t] && melds.some(m=>m.type==='碰'&&m.t===t))) a.push('g'+t);
      }
    }
    return a;
  }
  function act(s,action) {
    if(!legal(s).includes(action)) throw Error('不能这样出牌');
    s.history.push(action);
    const i=s.turn,p=s.players[i];
    if(action==='pass') {
      s.pending.queue.shift();
      advance(s);
      return;
    }
    if(action[0]==='d') {
      const t=Number(action.slice(1));
      p.hand=without(p.hand,t);
      p.river.push(t);p.lastOut=[t];
      event(s,i,'打出 '+name(t));
      reactions(s,i,t);
      return;
    }
    const from=s.pending?.from??null;
    if(from!==null) {
      s.players[from].river.pop();
      p.hand.push(s.pending.t);
    }
    if(action==='hu') {
      const kind=shape(s,p.hand,p.melds);
      finish(s,i,from!==null?'接炮':s.source==='kong'?'杠上花':'自摸',kind,from);
      return;
    }
    const t=from!==null?s.pending.t:Number(action.slice(1));
    const added=p.melds.find(m=>m.type==='碰'&&m.t===t);
    const type=action==='peng'?'碰':added?'补杠':from===null?'暗杠':'明杠';
    p.hand=without(p.hand,t,added?1:type==='碰'?3:4);
    if(added) added.type=type;
    else p.melds.push({type,t,from});
    event(s,i,type+(type==='暗杠'?'':' '+name(t)));
    if(type==='碰') {
      s.phase='turn';s.source='peng';s.pending=null;s.drawn=null;
      return;
    }
    if(s.city==='l' && shape(s,[...p.hand,s.mark],p.melds,'ci')) {
      p.hand.push(s.mark);s.usedMark=true;
      finish(s,i,type==='暗杠'?'暗次':'明次','杠次');
    } else draw(s,i,true);
  }
  // Only these fields cross the boundary into computer play and hints.
  function view(s) {
    const me=s.players[s.turn];
    const seen=counts([...me.hand,...s.players.flatMap(p=>p.river)]);
    if(s.mark>=0) seen[s.mark]++;
    for(const p of s.players) for(const m of p.melds)
      if(p===me||m.type!=='暗杠') seen[m.t]+=m.type==='碰'?3:4;
    return {city:s.city,option:s.option,mark:s.mark,wild:s.wild,hand:me.hand.slice(),
      melds:me.melds.map(m=>({...m})),seen,actions:legal(s),offer:s.pending?.t,
      rivers:s.players.filter(p=>p!==me).map(p=>p.river.slice()),left:s.wall.length};
  }
  function waits(v,discard) {
    const hand=without(v.hand,discard);
    const out=[];
    for(const t of kinds) if(v.seen[t]<4 && shape(v,[...hand,t],v.melds)) out.push({t,n:4-v.seen[t]});
    return out;
  }
  // Maximise complete sets first, then useful pairs and two-tile runs.
  function potential(hand,v,meldCount) {
    const c=counts(hand),w=c[v.wild]||0;
    if(w) c[v.wild]=0;
    let best=0;
    function visit(i,g,p,d) {
      while(i<34&&!c[i]) i++;
      if(i===34){
        const head=Number(p>0);
        best=Math.max(best,2*g+head+Math.min(4-g,d+p-head));
        return;
      }
      const seq=i<27&&i%9<7;
      c[i]--;
      if(c[i]>=2){c[i]-=2;visit(i,g+1,p,d);c[i]+=2}
      if(seq&&c[i+1]&&c[i+2]){
        c[i+1]--;c[i+2]--;visit(i,g+1,p,d);c[i+1]++;c[i+2]++;
      }
      if(c[i]){c[i]--;visit(i,g,p+1,d);c[i]++}
      for(let j=1;j<=2;j++) if(i<27&&i%9+j<=8&&c[i+j]){
        c[i+j]--;visit(i,g,p,d+1);c[i+j]++;
      }
      visit(i+1,g,p,d);
      c[i]++;
    }
    visit(0,meldCount,0,0);
    if(!meldCount && ('xz'.includes(v.city)||v.city==='k'&&v.option)) best=Math.max(best,2+c.reduce((s,n)=>s+Math.floor(n/2),0));
    return best+w;
  }
  function advice(v) {
    const {actions,hand,melds,offer}=v;
    if(actions.includes('hu')) return {action:'hu',reason:'已满足本桌起胡条件'};
    const kong=actions.find(a=>a[0]==='g');
    if(kong) return {action:kong,reason:v.city==='l'?'先试次牌，再从尾部补牌':'开杠可再补一张'};
    const c=counts(hand);
    if(actions.includes('pass')){
      const take=potential(without(hand,offer,2),v,melds.length+1);
      const accept=take>potential(hand,v,melds.length) || (offer>=27 && take>=potential(hand,v,melds.length));
      return accept?{action:'peng',reason:'碰成刻子，手牌更容易成组'}:{action:'pass',reason:'保留手中的对子和顺子机会'};
    }
    let best={score:-Infinity};
    for(const action of actions) {
      const t=Number(action.slice(1));
      const rank=potential(without(hand,t),v,melds.length);
      const ready=rank>=8?waits(v,t):[];
      const outs=ready.reduce((s,o)=>s+o.n,0);
      let link=(c[t]-1)*4;
      if(t<27) for(const j of [-2,-1,1,2]) if(Math.floor((t+j)/9)===Math.floor(t/9)) link+=(3-Math.abs(j))*c[t+j];
      if(t===v.wild) link+=65;
      if(v.city==='l'&&t===v.mark) link+=v.option?80:9;
      const safe=canRon(v)&&v.left<36?v.rivers.filter(a=>a.includes(t)).length:0;
      const score=rank*100-link+safe*2+v.seen[t]+(outs?500+outs*10:0);
      if(score>best.score) best={action,score,reason:outs?'可听 '+ready.length+' 种，至多 '+outs+' 张未见':link===0?'先舍孤张，留住搭子':'保留更多成组机会'};
    }
    return best;
  }
  // Restore by replaying legal inputs. Never trust persisted hands or totals for this deal.
  function save(s) {
    const {city,option,length,round,dealer,base,seed,history}=s;
    return JSON.stringify({version:1,city,option,length,round,dealer,base,seed,run:s.runs[0],history});
  }
  function load(raw) {
    try {
      if(typeof raw!=='string'||raw.length>6000) return null;
      const data=JSON.parse(raw);
      if(data.version!==1||!Array.isArray(data.history)||data.history.length>400) return null;
      const s=start(data);
      for(const a of data.history) act(s,a);
      return save(s)===raw?s:null;
    } catch {return null}
  }
  return {start,next,act,legal,shape,name,view,advice,waits,save,load,successor,mouths};
})();
if(typeof module!=='undefined') module.exports=Zhongyuan;
