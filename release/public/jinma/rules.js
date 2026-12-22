'use strict';
(function(root){
const modes = {
  push:{name:'山西推倒胡',tag:'不报听 · 可多响',desc:'默认去字，摸齐就胡。可以追七对、清一色和一条龙。明杠由出牌者独付。'},
  four:{name:'太原立四',tag:'首四立牌 · 青龙',desc:'首抓四张锁在手左。只能扣下一张立牌来报听，碰杠必须留一张。青龙另加 20 分。'},
  jin:{name:'晋中榆次',tag:'缺门上架 · 包胡',desc:'万、筒、条至多留两门，才可扣牌报听。未报听就点炮要包三份，可抢补杠。'}
};
const seats=[0,1,2,3], names=['你','小禾','砚秋','青松'];
const types=Array.from({length:34},(_,i)=>i);
const suit=t=>Math.floor(t/9);
const label=t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[suit(t)]:['东风','南风','西风','北风','红中','发财','白板'][t-27];
const tally=a=>{const c=Array(34).fill(0);for(const t of a)c[t]++;return c};
const count=(a,t)=>a.filter(x=>x===t).length;
function minus(a,t,n=1){
  a=a.slice();
  while(n--){const i=a.indexOf(t);if(i<0)throw Error('缺牌');a.splice(i,1)}
  return a;
}
function all(p){return p.lock.concat(p.hand)}
const suits=a=>new Set(a.filter(t=>t<27).map(suit)).size;
const orphans=[0,8,9,17,18,26,27,28,29,30,31,32,33];
// Retain all decompositions so ambiguous straights and pairs score at their best.
function splits(a,m,mode){
  if(a.length!==14-3*m.length)return [];
  if(mode==='jin'&&suits(a.concat(m.map(x=>x.t)))>2)return [];
  const c=tally(a),out=[],runs=[],sets=[];
  if(mode!=='four'&&!m.length&&c.every(n=>!(n%2)))out.push({seven:true,lux:c.includes(4)});
  if(mode==='push'&&!m.length&&orphans.every(t=>c[t])&&orphans.some(t=>c[t]===2))out.push({rare:true});
  function walk(i,pair){
    while(i<34&&!c[i])i++;
    if(i===34){out.push({pair,runs:runs.slice(),sets:sets.slice()});return}
    if(pair<0&&c[i]>=2){c[i]-=2;walk(i,i);c[i]+=2}
    if(c[i]>=3){c[i]-=3;sets.push(i);walk(i,pair);sets.pop();c[i]+=3}
    if(i<27&&i%9<7&&c[i+1]&&c[i+2]){
      c[i]--;c[i+1]--;c[i+2]--;runs.push(i);walk(i,pair);runs.pop();c[i]++;c[i+1]++;c[i+2]++;
    }
  }
  walk(0,-1);
  return out;
}
function waits(a,m,mode,size=34){
  const c=tally(a);
  for(const x of m)c[x.t]+=x.k==='pong'?3:4;
  return types.slice(0,size).filter(t=>c[t]<4&&splits([...a,t],m,mode).length);
}
function score(a,m,mode,t,self,dealer,unready=false){
  const full=a.concat(m.map(x=>x.t)),n=suits(full),pure=n===1&&full.every(x=>x<27);
  const single=mode!=='push'&&waits(minus(a,t),m,mode).length===1;
  let best=null;
  for(const f of splits(a,m,mode)){
    const runs=f.runs||[],dragon=[0,9,18].some(x=>[x,x+3,x+6].every(y=>runs.includes(y)));
    const edge=single&&runs.some(x=>(x%9===0&&x+2===t)||(x%9===6&&x===t));
    const middle=single&&runs.includes(t-1);
    let base=0,mul=1,extra=0,lines=[];
    function add(s,v){base+=v;lines.push(s+' +'+v)}
    if(mode==='push'){
      if(f.rare)add('十三幺',9);
      else if(f.seven)add((pure?'清一色':'')+(f.lux?'豪华七对':'七对'),3+(pure?3:0)+(f.lux?3:0));
      else if(pure||dragon)add((pure?'清一色':'')+(dragon?'一条龙':''),pure&&dragon?6:3);
      else add('平胡',1);
      if(self)mul=base===1?2:3;
    }else{
      if(mode==='four'){
        add('底分',1);
        if(n===2)add('缺门',1);
        if(dragon)add('青龙',20);
      }else{
        add('底分',2);
        if(!n)add('字一色',20);
        if(dragon&&pure)add('龙套龙',20);
        else if(dragon)add('一条龙',10);
        else if(pure)add('清一色',10);
        if(f.seven)add('七对',7);
        else if(!runs.length)add('碰碰胡',5);
        if(full.every(x=>x<27&&x%9!==0&&x%9!==8))add('断幺',1);
        if(!self&&m.every(x=>x.k==='dark'))add('门清',1);
        if(unready)add('未听点炮',1);
      }
      if(middle)add('嵌张',1);
      else if(edge)add('边张',1);
      else if(mode==='jin'&&single&&f.pair===t)add('单钓',1);
      if(dealer)add('庄家',1);
      if(self)mul=2;
      for(const x of m)if(x.k!=='pong')extra+=x.k==='dark'?2:1;
    }
    if(self)lines.push('自摸 ×'+mul);
    if(extra)lines.push('赢家杠 +'+extra);
    const unit=base*mul+extra;
    if(!best||unit>best.unit)best={unit,lines};
  }
  return best;
}
function shuffle(n,rng){
  const a=types.slice(0,n).flatMap(t=>[t,t,t,t]);
  for(let i=a.length-1;i;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
function start(mode='push',limit=1,wind=false,rng=Math.random){
  if(!Object.hasOwn(modes,mode)||![1,8].includes(limit))throw Error('桌规错误');
  const size=wind||mode!=='push'?34:27;
  return deal({mode,limit,size,round:0,totals:[0,0,0,0],history:[],records:[]},0,shuffle(size,rng));
}
function deal(g,dealer,deck){
  const ps=seats.map(()=>({hand:[],lock:[],river:[],meld:[],ready:false,miss:[],skip:[],out:false}));
  Object.assign(g,{round:g.round+1,dealer,ps,wall:deck.slice(),kongs:0,last:null,result:null,log:[],wins:[],queue:[],added:false});
  g.records.push({deck:deck.slice(),moves:[]});
  for(let i=0;i<13;i++)for(let d=0;d<4;d++){
    const p=ps[(dealer+d)%4];
    (g.mode==='four'&&i<4?p.lock:p.hand).push(g.wall.shift());
  }
  draw(g,dealer,false);
  return g;
}
function next(g,rng=Math.random){
  if(!g.result||g.round>=g.limit)throw Error('已到尾局或本局未结束');
  return deal(g,g.result.next,shuffle(g.size,rng));
}
function left(g,k=g.kongs){
  return Math.max(0,g.wall.length-(g.mode==='push'?0:14+Math.max(0,k-1)*2+k%2));
}
function note(g,s){g.log.unshift(s);g.log.length=Math.min(20,g.log.length)}
function draw(g,i,tail){
  if(!tail&&!left(g)){finish(g);return}
  g.turn=i;g.phase='play';g.drawn=tail?g.wall.pop():g.wall.shift();
  const p=g.ps[i];p.hand.push(g.drawn);p.miss=[];p.skip=[];
}
function finish(g){
  const {mode,ps,wins,dealer,last}=g,delta=[0,0,0,0],lines=[],hands=[];
  const pay=(i,j,n)=>{delta[i]-=n;delta[j]+=n};
  if(mode==='push')for(const i of seats)for(const x of ps[i].meld){
    if(x.k==='pong')continue;
    if(x.k==='open'){pay(x.from,i,3);lines.push(names[i]+' 明杠，'+names[x.from]+' 付 3')}
    else{
      for(const j of seats)if(j!==i)pay(j,i,x.k==='dark'?2:1);
      lines.push(names[i]+(x.k==='dark'?' 暗杠，各付 2':' 补杠，各付 1'));
    }
  }
  for(const i of wins){
    const p=ps[i],self=g.phase==='play',t=self?g.drawn:last.t;
    const a=self?all(p):all(p).concat(t),unready=!self&&!ps[last.from].ready;
    const s=score(a,p.meld,mode,t,self,i===dealer,unready);
    hands.push({i,t,a:minus(a,t),kind:self?'自摸':g.added?'抢杠胡':'接炮'});
    const bundle=mode==='jin'&&unready;
    for(const j of seats)if(!wins.includes(j))pay(bundle?last.from:j,i,s.unit);
    lines.push(names[i]+' · '+s.lines.join('，')+' → '+(bundle?names[last.from]+' 包三份':'每位未胡者')+' '+s.unit+' 分'+(bundle?' ×3':''));
    if(mode==='four'&&unready){pay(last.from,i,1);lines.push(names[last.from]+' 未听点炮，另付 1')}
  }
  const nextDealer=mode==='push'?(wins[0]??dealer):((wins.length?!wins.includes(dealer):g.kongs>0)?(dealer+1)%4:dealer);
  g.result={delta,lines,hands,next:nextDealer};
  for(const i of seats)g.totals[i]+=delta[i];
  g.history.push({delta,wins:wins.slice()});g.phase='end';
}
// n counts tiles taken from the four standing tiles. Leave a legal discard after a pong.
function choices(g,p,k,t,num){
  const out=[];
  for(let n=Math.max(0,num-count(p.hand,t));n<=Math.min(num,count(p.lock,t));n++){
    if(g.mode==='four'&&n>=p.lock.length)continue;
    if(k==='pong'&&p.hand.length===num-n){
      const a=minus(p.lock,t,n);
      if(!a.some(x=>waits(minus(a,x),p.meld.concat({k,t}),g.mode).length))continue;
    }
    out.push({k,t,n});
  }
  return out;
}
function canKong(g){return left(g)>0&&g.wall.length>0}
function response(g,i,win){
  const p=g.ps[i],t=g.last.t;
  if(win){
    if((g.mode!=='push'&&!p.ready)||p.out||p.miss.includes(t)||(g.mode==='jin'&&p.miss.length))return [];
    return splits([...all(p),t],p.meld,g.mode).length?[{k:'win',t}]:[];
  }
  if(p.ready||p.skip.includes(t))return [];
  return [...choices(g,p,'pong',t,2),...(canKong(g)?choices(g,p,'open',t,3):[])];
}
function actions(g){
  if(g.phase==='end')return [];
  if(g.phase!=='play')return [...response(g,g.turn,g.phase==='ron'),{k:'pass'}];
  const p=g.ps[g.turn],a=all(p),out=[];
  if(g.drawn!==null&&!p.out&&(g.mode==='push'||p.ready)&&splits(a,p.meld,g.mode).length)out.push({k:'win',t:g.drawn});
  if(p.ready)return out.length?out:[{k:'drop',t:g.drawn}];
  for(const t of new Set(p.hand))out.push({k:'drop',t});
  if(g.mode!=='push'){
    for(const t of new Set(g.mode==='four'?p.lock:p.hand)){
      const w=waits(minus(a,t),p.meld,g.mode);
      if(w.length)out.push({k:'ready',t,w});
    }
  }
  if(g.drawn!==null&&canKong(g)){
    for(const t of new Set(a)){
      if(count(a,t)===4)out.push(...choices(g,p,'dark',t,4));
      if(p.meld.some(x=>x.k==='pong'&&!x.leak&&x.t===t))out.push(...choices(g,p,'add',t,1));
    }
  }
  return out;
}
function offers(g,win){
  g.phase=win?'ron':'claim';
  g.queue=[1,2,3].map(d=>(g.last.from+d)%4).filter(i=>response(g,i,win).length);
  advance(g);
}
function advance(g){
  if(g.queue.length){g.turn=g.queue.shift();return}
  if(g.wins.length){finish(g);return}
  const {from,t}=g.last;
  if(g.added){
    g.ps[from].meld.find(x=>x.t===t&&x.k==='pong').k='add';
    g.added=false;g.kongs++;draw(g,from,true);return;
  }
  if(g.phase==='ron'){offers(g,false);return}
  draw(g,(from+1)%4,false);
}
const verbs={drop:'打出',ready:'扣牌报听',pong:'碰',open:'明杠',dark:'暗杠',add:'补杠',win:'胡',pass:'过'};
function act(g,index){
  const list=actions(g),a=list[index];
  if(!Number.isInteger(index)||!a)throw Error('非法行动');
  g.records.at(-1).moves.push(index);
  const {k,t,n}=a,i=g.turn,p=g.ps[i];
  if(k==='win'){
    g.wins.push(i);
    if(g.phase==='play'||g.mode!=='push')finish(g);else advance(g);
    return;
  }
  if(k==='pass'){
    if(g.phase==='ron'){
      if(g.mode==='four')p.out=true;
      else p.miss.push(g.last.t);
    }else p.skip.push(g.last.t);
    advance(g);return;
  }
  note(g,names[i]+' '+verbs[k]+(['ready','dark'].includes(k)?'':' '+label(t)));
  if(k==='drop'||k==='ready'){
    const area=k==='ready'&&g.mode==='four'?'lock':'hand';
    p[area]=minus(p[area],t);
    g.last={from:i,t,hidden:k==='ready'};p.river.push(t);p.lastOut=[k==='ready'?-1:t];g.drawn=null;
    if(k==='ready'){p.ready=true;p.cover=p.river.length-1;draw(g,(i+1)%4,false)}
    else offers(g,true);
    return;
  }
  const num={pong:2,open:3,add:1,dark:4}[k];
  const leak=g.mode==='push'&&k==='pong'&&count(all(p),t)===3;
  p.lock=minus(p.lock,t,n);p.hand=minus(p.hand,t,num-n);
  const from=k==='dark'||k==='add'?i:g.last.from;
  if(from!==i){g.ps[from].river.pop();g.last=null}
  g.drawn=null;
  if(k==='add'){
    g.last={from:i,t};g.added=true;
    if(g.mode==='jin')offers(g,true);else advance(g);
    return;
  }
  p.meld.push({k,t,from,leak});
  if(k==='pong')g.phase='play';
  else{g.kongs++;draw(g,i,true)}
}

// Public information boundary: no wall order, concealed kongs or covered discards.
function view(g){
  const i=g.turn,p=g.ps[i],seen=tally(all(p)),exposed=[];
  for(const j of seats){
    const q=g.ps[j];
    q.river.forEach((t,k)=>{if(k!==q.cover||i===j)seen[t]++});
    for(const m of q.meld)if(i===j||m.k!=='dark')seen[m.t]+=m.k==='pong'?3:4;
    if(i!==j&&q.ready)exposed.push(q.river.slice(q.cover+1));
  }
  return {p:JSON.parse(JSON.stringify(p)),mode:g.mode,size:g.size,seen,exposed,options:actions(g),left:left(g)};
}
// Enumerate complete groups, eye and partial groups to find distance from tenpai.
function distance(a,open,mode){
  const c=tally(a);
  let best=8;
  if(!open&&mode!=='four')best=6-c.reduce((s,v)=>s+(v>>1),0);
  if(!open&&mode==='push')best=Math.min(best,13-orphans.filter(t=>c[t]).length-Number(orphans.some(t=>c[t]>1)));
  function walk(i,m,h,b){
    while(i<34&&!c[i])i++;
    if(i===34){best=Math.min(best,8-m*2-h-Math.min(4-m,b));return}
    const run=i<27&&i%9<8,wide=run&&i%9<7;
    c[i]--;
    if(c[i]>=2){c[i]-=2;walk(i,m+1,h,b);c[i]+=2}
    if(wide&&c[i+1]&&c[i+2]){
      c[i+1]--;c[i+2]--;walk(i,m+1,h,b);c[i+1]++;c[i+2]++;
    }
    if(c[i]){
      c[i]--;
      if(!h)walk(i,m,1,b);
      if(m+b<4)walk(i,m,h,b+1);
      c[i]++;
    }
    if(m+b<4&&run){
      if(c[i+1]){c[i+1]--;walk(i,m,h,b+1);c[i+1]++}
      if(wide&&c[i+2]){c[i+2]--;walk(i,m,h,b+1);c[i+2]++}
    }
    walk(i+1,m,h,b);c[i]++;
  }
  walk(0,open,0,0);
  return best;
}
function choose(v){
  const {options,mode,p,seen,exposed}=v,a=all(p),m=p.meld,c=tally(a);
  if(options.length===1||options[0].k==='win')return 0;
  const load=[0,1,2].map(s=>a.filter(t=>suit(t)===s).length+(m.some(x=>suit(x.t)===s)?25:0));
  const remove=mode==='jin'&&load.every(Boolean)?load.indexOf(Math.min(...load)):-1;
  const live=w=>w.reduce((s,t)=>s+Math.max(0,4-seen[t]),0);
  const before=options.some(x=>x.k==='pass')?distance(a,m.length,mode):0;
  let best=-Infinity,id=0;
  options.forEach(({k,t,w,n},i)=>{
    let value=0;
    const unwanted=suit(t)===remove;
    if(k==='ready')value=live(w)?500+live(w):-450;
    if(k==='drop'){
      const b=minus(a,t),d=distance(b,m.length,mode);
      const waitsNow=d===0?waits(b,m,mode,v.size):[];
      const adj=offset=>t<27&&suit(t+offset)===suit(t)?c[t+offset]:0;
      value=-50*d+live(waitsNow)*4+seen[t]-(c[t]-1)*6-4*(adj(1)+adj(-1))-2*(adj(2)+adj(-2))
        +(t>=27?4:t%9===0||t%9===8?2:0)+(unwanted?90:0);
      for(const river of exposed)if(river.includes(t))value+=v.left<20?30:10;
      if(mode==='four'&&p.lock.length>1&&p.lock.includes(t))value+=3;
    }
    if(k==='pong'){
      const d=distance(minus(a,t,2),m.length+1,mode);
      value=unwanted||d>=before?-5:8-n+(t>=27?4:0);
    }
    if(['dark','add','open'].includes(k))value=unwanted?-10:20-n;
    if(value>best){best=value;id=i}
  });
  return id;
}
// Save only shuffled decks and legal choice indices. Rebuild all derived state.
function pack(g){return JSON.stringify({v:1,mode:g.mode,limit:g.limit,size:g.size,records:g.records})}
function unpack(raw){
  try{
    if(typeof raw!=='string'||raw.length>30000)return null;
    const {v,mode,limit,size,records}=JSON.parse(raw);
    if(v!==1||typeof mode!=='string'||!Object.hasOwn(modes,mode)||![1,8].includes(limit)||
       !(size===34||size===27&&mode==='push')||!Array.isArray(records)||!records.length||records.length>limit)return null;
    let g={mode,limit,size,round:0,totals:[0,0,0,0],history:[],records:[]};
    for(const {deck,moves} of records){
      if(g.round&&!g.result)return null;
      if(!Array.isArray(deck)||deck.length!==size*4||deck.some(t=>!Number.isInteger(t)||t<0||t>=size)||
        tally(deck).some(n=>n>4)||!Array.isArray(moves)||moves.length>500)return null;
      deal(g,g.result?.next??0,deck);
      for(const i of moves)act(g,i);
    }
    return g;
  }catch{return null}
}
const api={modes,names,seats,label,start,next,left,actions,act,view,choose,pack,unpack,waits,splits,score,verbs,distance,all};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.Jinma=api;
})(globalThis);
