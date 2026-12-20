'use strict';
// The ledger stores only decisions. A save is rebuilt by replaying them against its seed.
const Elixir = (() => {
  const signs = ['','月','潮','焰','星','羽','叶','环'];
  const mats = ['露珀','雪翎','焰晶','梦蕈','雾螺','夜莲','虹鳞','岚果','星铃','云角','雨芽','暮石'];
  const chapters = ['灯塔的来信','倒悬的海','无昼星城'];
  const clients = [
    ['灯塔守夜人','引航露','让归舟在雾里看见灯塔。'],
    ['小小抄星师','流墨蓝','我想记录一颗转瞬即逝的星。'],
    ['守钟的白鹿','回声蜜','钟声睡了太久，快唤醒它。'],
    ['逆流的鲸','浮空泉','替我把海面轻轻托起。'],
    ['云顶园丁','垂雨滴','让雨从云底落回花园。'],
    ['银翼船长','平潮酒','海与天空，今夜必须分开。'],
    ['寻路的风','破晓砂','给我一条穿过永夜的路。'],
    ['月轨匠人','鎏日金','修好群星间那枚旧齿轮。'],
    ['最后的点灯人','初阳','把清晨还给这座城。']
  ];
  const skies = [
    ['静月','照委托原序','首味刻度'],
    ['回潮','倒序入瓶','末味刻度'],
    ['逐星','首味移至最后','首味刻度 + 1，超过三回一'],
    ['食日','首尾互换','四减第二味刻度'],
    ['双生','前两味互换','首尾刻度相加，超过三减三']
  ];
  const schools = [
    ['折光镜','每天免费鉴定一次','每天免费鉴定两次'],
    ['观星台','额外记录一条差值','再观测一组和数'],
    ['沙漏炉','每天免费试制一次','每天还获一份逆时砂']
  ];
  const events = [
    ['彗星过境','接下急件可多得 3 金。'],
    ['雾市开张','银露与逆时砂各减 2 金。'],
    ['静谧之夜','所有委托多 2 点经费。'],
    ['矿脉闪耀','节余每点额外换 1 金。']
  ];
  const heatNames = ['','微火','中火','烈火'];
  // Each instrument reports only what its two lenses can see. A sealed
  // anchor is a *third* sample supplied by the client, never a legal pin.
  const lenses=[
    ['星秤','sum','gap','测两数之和或绝对差。'],
    ['镜庭','low','gap','比高看谁大，测差看相隔几格。'],
    ['潮盘','fold','high','离潮看两数之和离平潮线多远。数岸看几味在上岸。'],
    ['星环','ring','weigh','首尾相邻，环距取较短的步数。称衡比较两数之和与平潮线。'],
    ['三棱镜','middle','span','两份取样加封印锚石，辨中找数值居中者，量跨取最大值减最小值。']
  ];
  const names={low:'比高',sum:'测和',gap:'测差',fold:'离潮',high:'数岸',ring:'环距',
    weigh:'称衡',middle:'辨中',span:'量跨',exact:'鉴定',twin:'辨影',test:'试制'};
  const guilds=[
    ['远帆船团','交付两单急件','急件经费 +1',14,120],
    ['守灯会','交付两单常规','常规酬金 +3',11,120],
    ['抄星馆','两单只用配对与试制','每日首次试制免费',13,110],
    ['琉璃剧社','两单不用试制或逆时','首次付费鉴定或辨影只花 1 点',13,110],
    ['双港商队','常规、急件各交一单','银露和逆时砂各减 1 金',12,100],
    ['星砂商行','两单各节余至少 2 点原始经费','节余每点多换 1 金，最多多换 2 金',12,110]
  ];
  function instruments(p) {return lenses[p.lens||0].slice(1,3)}
  function single(p) {return p.lens?'twin':'exact'}
  function instrumentText(p) {
    const extra={2:'平潮线为 '+(p.n+1)+'，上岸为 '+(Math.floor(p.n/2)+1)+' 至 '+p.n+'。',
      3:'平潮线为 '+(p.n+1)+'。',4:'锚石是 '+mats[p.ids?.[p.lock]]+'。'};
    return lenses[p.lens||0][3]+(extra[p.lens]||'');
  }
  const range = n => Array.from({length:n},(_,i)=>i);
  const same = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i]);
  const int = Number.isInteger;
  const cache = {};
  function perms(n) {
    if (!cache[n]) {
      const out=[];
      function walk(prefix, rest) {
        if (!rest.length) out.push(prefix);
        else rest.forEach(i=>walk([...prefix,i],rest.filter(j=>j!==i)));
      }
      walk([],range(n).map(i=>i+1));
      cache[n]=out;
    }
    return cache[n];
  }
  function rng(seed) {
    let x=seed>>>0;
    return n=>{
      x=(Math.imul(1664525,x)+1013904223)>>>0;
      return Math.floor(x*n/4294967296);
    };
  }
  function shuffle(items,rand) {
    const a=items.slice();
    for(let i=a.length-1;i>0;i--) {
      const j=rand(i+1);
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function order(values,sky) {
    const a=values.slice(), end=a.length-1;
    if(sky===1) a.reverse();
    if(sky===2) a.push(a.shift());
    if(sky===3) [a[0],a[end]]=[a[end],a[0]];
    if(sky===4) [a[0],a[1]]=[a[1],a[0]];
    return a;
  }
  function skyFor(p,world=p.truth) {
    return p.fork&&!measure(p,world,p.fork)?p.fork.other:p.sky;
  }
  function condition(p) {
    if(!p.fork)return '';
    const [a,b]=p.fork.ids.map(i=>mats[p.ids[i]]);
    if(p.fork.kind==='odd')return a+'为奇数';
    if(p.fork.kind==='low')return a+'＜'+b;
    return a+'＋'+b+'＞'+(p.n+1);
  }
  function heat(p,seq,world=p.truth) {
    const a=p.pips[seq[0]], b=p.pips[seq.at(-1)];
    return [a,b,a%3+1,4-p.pips[seq[1]],(a+b-1)%3+1][skyFor(p,world)];
  }
  function recipe(p,world=p.truth) {
    return order(p.need,skyFor(p,world)).map(x=>world.indexOf(x));
  }
  function feedback(p,world,seq,temp) {
    const solution=recipe(p,world);
    return [seq.filter(i=>solution.includes(i)).length,
      seq.filter((i,j)=>solution[j]===i).length,Number(temp===heat(p,solution,world))];
  }
  function measure(p,w,c) {
    const [a,b,x,y]=c.ids;
    switch(c.kind) {
      case 'sum': return w[a]+w[b];
      case 'gap': return Math.abs(w[a]-w[b]);
      case 'low': return Number(w[a]<w[b]);
      case 'odd': return w[a]%2;
      case 'pair': return Math.ceil(w[a]/2);
      case 'twin': return Math.min(w[a],p.n+1-w[a]);
      case 'side': return Number(w[a]+w[b]>p.n+1);
      case 'xor': return Number((w[a]<w[b])!==(w[x]<w[y]));
      case 'fold': return Math.abs(w[a]+w[b]-p.n-1);
      case 'high': return Number(2*w[a]>p.n)+Number(2*w[b]>p.n);
      case 'ring': return Math.min(Math.abs(w[a]-w[b]),p.n-Math.abs(w[a]-w[b]));
      case 'weigh': return Math.sign(w[a]+w[b]-p.n-1);
      case 'middle': {
        const anchor=x??p.lock;
        if((w[a]<w[b])!==(w[a]<w[anchor]))return a;
        return (w[b]<w[a])!==(w[b]<w[anchor])?b:anchor;
      }
      case 'span': return Math.max(w[a],w[b],w[p.lock])-Math.min(w[a],w[b],w[p.lock]);
      case 'test': return feedback(p,w,c.ids,c.temp).join('');
      default: return w[a];
    }
  }
  function clue(p,kind,ids,source,temp) {
    const c={kind,ids:ids.slice(),source,temp};
    c.value=measure(p,p.truth,c);
    p.logs.push(c);
    if(p.sheet&&!possible(p).some(w=>skyFor(p,w)===(p.sheet===1?p.sky:p.other)))p.sheet=0;
    return c;
  }
  function describe(p,c) {
    const [a,b,x,y]=c.ids.map(i=>mats[p.ids[i]]), v=c.value;
    if(c.kind==='test') return c.ids.map(i=>mats[p.ids[i]]).join('·')+' / '+heatNames[c.temp]+' → 命中 '+v[0]+' 味，其中 '+v[1]+' 位正确，火候'+(+v[2]?'正确':'有误');
    return {
      sum:a+' ＋ '+b+' ＝ '+v,gap:a+' 与 '+b+' 相差 '+v,
      low:a+(v?' ＜ ':' ＞ ')+b,odd:a+' 是'+(v?'奇':'偶')+'数',
      pair:a+' 是 '+(2*v-1)+(2*v<=p.n?' 或 '+2*v:''),
      twin:a+' 的镜像读数为 '+v+(2*v===p.n+1?'（重合）':' 或 '+(p.n+1-v)),
      side:a+' ＋ '+b+(v?' ＞ ':' ≤ ')+(p.n+1),
      xor:a+'＜'+b+'、'+x+'＜'+y+'，'+(v?'恰有一句为真':'同真或同假'),
      fold:a+' ＋ '+b+' 与 '+(p.n+1)+' 相差 '+v,
      high:a+'、'+b+' 中 '+v+' 味大于 '+Math.floor(p.n/2),
      ring:a+' 与 '+b+' 环距 '+v,
      weigh:a+' ＋ '+b+[' ＜ ',' ＝ ',' ＞ '][v+1]+(p.n+1),
      middle:a+'、'+b+'、'+(x||mats[p.ids[p.lock]])+' 中 '+mats[p.ids[v]]+' 居中',
      span:a+'、'+b+'、'+mats[p.ids[p.lock]]+' 跨度 '+v,
      exact:a+' ＝ '+v+' '+signs[v]
    }[c.kind];
  }
  function possible(p) {
    return perms(p.n).filter(w=>p.logs.every(c=>measure(p,w,c)===c.value));
  }
  // A delivery includes the flame. Two hidden assignments can imply the
  // same delivery, or share the same bottle but need different flames.
  function delivery(p,w) {
    const seq=recipe(p,w);
    return seq.reduce((key,i)=>key*8+i,heat(p,seq,w));
  }
  function deductions(p,worlds=possible(p)) {
    const fixed=recipe(p,worlds[0]),keys=new Set();
    let flame=heat(p,fixed,worlds[0]),sky=skyFor(p,worlds[0]);
    for(const w of worlds) {
      const seq=recipe(p,w),t=heat(p,seq,w);
      if(flame!==t)flame=0;
      if(sky!==skyFor(p,w))sky=-1;
      keys.add(seq.reduce((key,i)=>key*8+i,t));
      for(let j=0;j<fixed.length;j++)if(seq[j]!==fixed[j])fixed[j]=-1;
    }
    return {fixed,flame,sky,count:keys.size};
  }
  function scans(p,exact=false) {
    const options=[],kinds=instruments(p);
    for(let a=0;a<p.n;a++)if(a!==p.lock) {
      if(exact)options.push({kind:single(p),ids:[a]});
      for(let b=a+1;b<p.n;b++)if(b!==p.lock) {
        for(const kind of kinds)options.push({kind,ids:[a,b]});
      }
    }
    return options;
  }
  // Split by public readings only. Minimise the largest unresolved branch
  // first; on a tie prefer the smaller expected remaining set.
  function choose(p,worlds,options) {
    const keys=worlds.map(w=>delivery(p,w));
    if(keys.every(v=>v===keys[0]))return null;
    let best,score=Infinity;
    for(const scan of options) {
      const groups=new Map();
      for(let i=0;i<worlds.length;i++) {
        const w=worlds[i],val=measure(p,w,scan);
        let g=groups.get(val);
        if(!g) {g={key:keys[i],list:[]};groups.set(val,g)}
        if(g.key!==keys[i])g.key=-1;
        g.list.push(w);
      }
      if(groups.size===1)continue;
      let worst=0,total=0;
      for(const g of groups.values())if(g.key<0) {
        worst=Math.max(worst,g.list.length);total+=g.list.length*g.list.length;
      }
      const rank=worst+total/(1+worlds.length*worlds.length);
      if(rank<score) {
        best={scan,groups};score=rank;
        if(!score)break;
      }
    }
    return best;
  }
  function advice(p,worlds=possible(p)) {
    const d=deductions(p,worlds);
    if(d.count===1)return d;
    const kind=single(p),direct=p.direct!==0&&cost(p,kind)<=p.funds;
    const options=scans(p,direct).filter(c=>cost(p,c.kind)<=p.funds);
    const free=direct&&cost(p,kind)===0;
    let best=free?choose(p,worlds,options.filter(c=>c.kind===kind)):null;
    if(!best)best=choose(p,worlds,options.filter(c=>cost(p,c.kind)===1));
    if(!best&&direct)best=choose(p,worlds,options);
    return {...d,pick:best?.scan};
  }
  // Certificate for a fresh deal. No equipment, guesses, trials or extra
  // purchases. Return a pair of counterexamples if a branch cannot close.
  function checkPlan(p,worlds,budget,options=scans(p)) {
    if(worlds.length===1)return 0;
    const split=choose(p,worlds,options);
    if(split===null)return 0;
    if(!budget||!split) {
      const key=delivery(p,worlds[0]);
      return [worlds[0],worlds.find(w=>delivery(p,w)!==key)];
    }
    let depth=1;
    for(const g of split.groups.values())if(g.key<0) {
      const sub=checkPlan(p,g.list,budget-1,options);
      if(Array.isArray(sub))return sub;
      depth=Math.max(depth,1+sub);
    }
    return depth;
  }
  function create(mode,seed,version=2) {
    if(!['lesson','quick','story','cipher'].includes(mode)||!int(seed)||seed<0||seed>0xffffffff||
      ![1,2].includes(version)||mode==='cipher'&&version===1)throw Error('未知委托');
    const s={mode,seed,version,day:1,stage:'lab',gold:6,rep:3,gear:[0,0,0],dew:0,sand:0,lights:0,flame:0,
      wear:0,pact:null,completed:[],score:0,wins:0,history:[]};
    if(mode!=='story') begin(s,0);
    return s;
  }
  function partners(s) {
    if(s.version===1||s.mode!=='story')return [];
    const i=Math.floor((s.day-1)/3)*2;
    return shuffle(range(guilds.length),rng(s.seed^0x8fac1043)).slice(i,i+2);
  }
  function signed(s,id) {return s.pact?.id===id}
  function qualifies(p,id) {
    switch(id) {
      case 0:return p.risk===1;
      case 1:return p.risk===0;
      case 2:return !p.logs.some(c=>['exact','twin'].includes(c.kind)&&['实验','银露'].includes(c.source));
      case 3:return !p.logs.some(c=>c.kind==='test');
      case 4:return true;
      case 5:return p.funds-(p.bought||0)>=2;
    }
    return false;
  }
  function eligible(s) {
    const {pact,p}=s;
    return !!(pact&&p&&pact.hits.length<2&&qualifies(p,pact.id)&&
      (pact.id!==4||!pact.hits.includes(p.risk)));
  }
  function offer(s,risk) {
    const story=s.mode==='story', lesson=s.mode==='lesson', cipher=s.mode==='cipher', d=s.day;
    const chapter=cipher?2:Math.floor((d-1)/3);
    const rand=rng((s.seed ^ Math.imul(d,0x89ab123) ^ Math.imul(risk,0xbadc0ffe))>>>0);
    const event=(s.seed+d)%4;
    const late=s.version===2&&chapter>0;
    const deck=shuffle([1,2,3,4],rng(s.seed^0x5867df39));
    const lens=late?deck[(d+2*risk)%4]:0;
    const n=cipher?7:story?4+chapter+risk:lesson?4:5;
    const sky=story?(d-1+risk*2+(late?s.seed%5:0))%5:lesson?0:rand(5);
    const size=cipher||story&&(d%3===0||chapter===2||risk&&chapter>0)?4:3;
    const lock=cipher||lens===4||story&&(risk||d%3===0)?rand(n):-1;
    const client=story?d-1:lesson?0:rand(9);
    const funds=n-1+(cipher?0:story?Number(!risk)+2*Number(event===2)+Number(risk&&signed(s,0)):2);
    const other=late&&chapter===2?(sky+1+rand(4))%5:-1;
    return {n,sky,size,lock,client,risk,event,chapter,funds,lens,other,repair:risk&&s.wear===2?10:0,
      reward:story?5+risk*(5+3*Number(event===0))+3*Number(!risk&&signed(s,1)):0};
  }
  // Draw a public clue that narrows the field without deciding either sky
  // prematurely. Only the dealer sees the hidden assignment.
  function narrow(p,worlds,target,rand) {
    let best,loss=Infinity;
    const types=['gap','odd','pair','sum','low','middle','side'];
    for(let k=0;k<21;k++) {
      const kind=types[k%types.length],len=kind==='middle'?3:['odd','pair'].includes(kind)?1:2;
      const ids=shuffle(range(p.n),rand).slice(0,len);
      const c={kind,ids,source:k%2?'证词':'星图'};
      c.value=measure(p,p.truth,c);
      const next=worlds.filter(w=>measure(p,w,c)===c.value);
      if(next.length===worlds.length)continue;
      const branch=p.fork?next.reduce((a,w)=>a+measure(p,w,p.fork),0):next.length/2;
      const small=Math.min(branch,next.length-branch);
      const score=Math.abs(next.length-target)+Math.max(0,next.length*.25-small)*4+
        (small===0?worlds.length:0);
      if(score<loss){best={c,next};loss=score}
    }
    if(!best)return worlds;
    p.logs.push(best.c);
    return best.next;
  }
  function mystery(p,r,rand) {
    if(p.other!==-1) {
      const kind=['odd','low','side'][rand(3)];
      p.fork={kind,ids:kind==='odd'?[r[4]]:[r[1],r[4]],other:p.other};
    }
    clue(p,'xor',r.slice(0,4),'口供');
    let worlds=possible(p);
    const target=p.n===5?16:p.n===6?(p.fork?64:42):132;
    for(let i=0;i<4&&worlds.length>1.45*target;i++) {
      worlds=narrow(p,worlds,Math.max(target,Math.ceil(worlds.length/5)),rand);
    }
    // Each repair separates two worlds whose relative ordering differs.
    // At worst, all pairs become ordered and every value is determined.
    for(;;) {
      if(p.fork&&worlds.length>1&&worlds.every(w=>skyFor(p,w)===skyFor(p,worlds[0]))) {
        // A witness may accidentally give away the conditional sky.
        // Ask about a different, still undecided comparison instead.
        let spread=0;
        for(const i of r)for(const j of r)if(i<j) {
          const left=worlds.reduce((n,w)=>n+Number(w[i]<w[j]),0);
          const balance=Math.min(left,worlds.length-left);
          if(balance>spread){spread=balance;p.fork={kind:'low',ids:[i,j],other:p.other}}
        }
      }
      const proof=checkPlan(p,worlds,p.n-1);
      if(!Array.isArray(proof))break;
      const [a,b]=proof;
      const i=a.findIndex((v,k)=>v!==b[k]);
      const j=a.findIndex((v,k)=>(v<a[i])!==(b[k]<b[i]));
      const c=clue(p,'low',[i,j],'补证');
      worlds=worlds.filter(w=>measure(p,w,c)===c.value);
    }
  }
  function begin(s,risk) {
    const lesson=s.mode==='lesson', story=s.mode==='story';
    const p=offer(s,risk), {n}=p, rows=range(n);
    const rand=rng((s.seed ^ Math.imul(s.day,0x5bd1e995) ^ (risk?0x43215567:0))>>>0);
    const vals=rows.map(i=>i+1);
    Object.assign(p,{
      ids:lesson?rows:shuffle(range(mats.length),rand).slice(0,n),
      truth:lesson?vals:shuffle(vals,rand),
      need:lesson?[1,3,2]:shuffle(vals,rand).slice(0,p.size),
      pips:lesson?[2,1,3,1]:rows.map(()=>1+rand(3)),
      logs:[],free:s.gear[0],trial:Number(s.gear[2]>0||signed(s,2)),hints:0,spent:0,revived:false,
      direct:p.lens?Math.max(1,s.gear[0]):-1,discount:signed(s,3),usedDew:false,
      seq:[],temp:1,pins:[],marks:Array(n*n).fill(0)
    });
    const r=lesson?rows:shuffle(rows,rand);
    if(p.lens)mystery(p,r,rand);
    else {
      if(n===4) clue(p,'exact',[r[0]],'证词');
      else if(n===5) clue(p,'pair',[r[0]],'证词');
      else clue(p,'side',[r[0],r[3]],'证词');
      clue(p,n>4&&rand(2)?'gap':'sum',[r[1],r[2]],'星图');
      if(n>=5) clue(p,'low',[r[3],r[4]],'证词');
      if(n>=6) clue(p,'odd',[r[5]],'星图');
      // The sum/gap pair can be swapped. Include at least one of those
      // two signs in the commission so it isn't already solved on arrival.
      if(s.version===2&&n===5&&!p.need.some(v=>v===p.truth[r[1]]||v===p.truth[r[2]]))
        p.need[rand(p.size)]=p.truth[r[1]];
    }
    if(p.lens&&s.gear[1]) {
      // An observatory supplies extra relations but cannot select the
      // sky for the player on its own, even when fully upgraded.
      let worlds=possible(p);
      for(let level=0;level<s.gear[1];level++) {
        let best,weight=0;
        for(const kind of level?['side','low']:['odd','low'])for(const i of r) {
          const ids=kind==='odd'?[i]:[i,(i+1+level)%n];
          const mark={kind,ids,source:'观星'};
          mark.value=measure(p,p.truth,mark);
          const next=worlds.filter(w=>measure(p,w,mark)===mark.value);
          if(next.length===worlds.length||next.length<2)continue;
          if(p.fork&&next.every(w=>skyFor(p,w)===skyFor(p,next[0])))continue;
          const score=Math.min(next.length,worlds.length-next.length);
          if(score>weight){best={mark,next};weight=score}
        }
        if(best){p.logs.push(best.mark);worlds=best.next}
        else p.funds++;
      }
    } else {
      if(s.gear[1])clue(p,'gap',[r[0],r[3]],'观星');
      if(s.gear[1]===2)clue(p,'sum',[r[1],r[n-1]],'观星');
    }
    if(story&&s.gear[2]===2&&(s.version===1||s.sand<3)) s.sand++;
    if(p.fork){p.sheet=0;p.pages=[Array(n*n).fill(0),Array(n*n).fill(0)]}
    if(story&&s.version===2){
      s.gold-=p.repair;
      s.wear=risk?(p.repair?1:s.wear+1):0;
    }
    s.p=p;s.stage='play';
  }
  function cost(p,k) {return k===single(p)?(p.free?0:p.discount?1:3):k==='test'?(p.trial?0:1):1}
  function prices(s) {
    const sale=((s.seed+s.day)%4===1?2:0)+Number(signed(s,4));
    const tiers=s.gear.reduce((a,b)=>a+b,0);
    const lamp=s.version===1?18:18+s.lights*6;
    return [...s.gear.map(x=>tiers>=3?null:[6,10,null][x]),4-sale,6-sale,s.lights===3?null:lamp];
  }
  function validList(p,ids,len) {
    return ids.length===len&&new Set(ids).size===len&&ids.every(i=>int(i)&&i>=0&&i<p.n);
  }
  function settle(s,won) {
    const p=s.p, story=s.mode==='story';
    p.won=won;
    p.pins=[];p.marks.fill(0);
    if(p.fork){p.sheet=0;p.pages.forEach(page=>page.fill(0))}
    p.stars=won?Math.max(1,3-Number(p.hints>=2)-Number(p.hints>=3||p.revived||p.funds===0)):0;
    p.points=won?p.stars*100+p.n*20+10*Math.max(0,p.funds-(p.bought||0))+50*p.risk:0;
    s.score+=p.points;
    if(won) s.wins++;
    if(story) {
      p.sale=won?p.funds*(p.event===3?2:1)+(signed(s,5)?Math.min(2,p.funds):0):0;
      p.payout=won?p.reward+p.sale:2;
      if(won&&eligible(s)) {
        s.pact.hits.push(p.risk);
        p.stamp=true;
        if(s.pact.hits.length===2) {
          const id=s.pact.id;
          s.completed.push(id);
          p.bonus=guilds[id][3];
          p.payout+=p.bonus;
          p.points+=guilds[id][4];
          s.score+=guilds[id][4];
        }
      }
      s.gold+=p.payout;
      s.rep=Math.max(0,Math.min(6,s.rep+(won?1:-2)));
      if(s.day===9&&won) s.score+=100*s.lights;
    }
    s.stage=!story||s.day===9||s.rep<=0?'end':'result';
  }
  function apply(s,cmd) {
    if(!Array.isArray(cmd)||!cmd.length||cmd.length>6||cmd.slice(1).some(x=>!int(x))) return false;
    const [k,...args]=cmd, a=args[0], p=s.p;
    if(s.stage==='lab') {
      if(k==='sign'&&args.length===1&&partners(s).includes(a)&&!s.pact&&s.day%3!==0&&s.gold>=4) {
        s.gold-=4;s.pact={id:a,hits:[]};
      } else if(k==='relight'&&!args.length&&s.flame&&s.rep<6) {
        s.flame--;s.rep=Math.min(s.rep+2,6);
      } else if(k==='transfer'&&args.length===2&&s.flame&&a!==args[1]&&s.gear[a]>0&&s.gear[args[1]]<2) {
        s.flame--;s.gear[a]--;s.gear[args[1]]++;
      } else if(args.length!==1) return false;
      else if(k==='accept'&&(a===0||a===1)&&s.gold>=offer(s,a).repair)begin(s,a);
      else if(k==='buy') {
        const price=prices(s)[a];
        if(!price||s.gold<price||(a===3&&s.dew>=3)||(a===4&&s.sand>=3)) return false;
        s.gold-=price;
        if(a<3) s.gear[a]++;
        if(a===3) s.dew++;
        if(a===4) s.sand++;
        if(a===5){s.lights++;if(s.version===2)s.flame++}
      } else return false;
    } else if(s.stage==='result'&&k==='next'&&!args.length) {
      if(s.day%3===0)s.pact=null;
      s.day++;s.stage='lab';delete s.p;
    } else if(s.stage==='play') {
      if(k==='illuminate'&&!args.length&&s.flame&&p.fork&&deductions(p).sky<0) {
        s.flame--;
        clue(p,p.fork.kind,p.fork.ids,'港灯');
      } else if([single(p),'dew',...instruments(p)].includes(k)) {
        const kind=k==='dew'?'exact':k,price=k==='dew'?0:cost(p,kind);
        const solo=k==='dew'||k===single(p);
        if(!validList(p,args,solo?1:2)||args.includes(p.lock)||p.funds<price||k==='dew'&&(!s.dew||p.usedDew))return false;
        if(solo&&p.direct===0)return false;
        if(p.logs.some(c=>c.kind===kind&&c.ids.every(i=>args.includes(i)))) return false;
        if(k==='dew'){s.dew--;p.usedDew=!!p.lens}
        else if(solo&&p.free)p.free--;
        else if(solo)p.discount=false;
        if(solo&&p.direct>0)p.direct--;
        p.funds-=price;p.spent+=price;
        clue(p,kind,args,k==='dew'?'银露':'实验');
      } else if(k==='hint'&&!args.length&&p.hints<3) p.hints++;
      else if(k==='fund'&&!args.length&&s.mode==='story'&&s.gold>=3&&(p.bought||0)<3) {
        s.gold-=3;p.funds++;p.bought=(p.bought||0)+1;
      } else if(['test','deliver'].includes(k)) {
        const seq=args.slice(1),price=cost(p,'test');
        if(!validList(p,seq,p.size)||a<1||a>3) return false;
        if(k==='test') {
          if(p.funds<price||p.logs.some(c=>c.kind==='test'&&c.temp===a&&same(c.ids,seq))) return false;
          p.trial=0;p.funds-=price;p.spent+=price;
          clue(p,'test',seq,'试制',a);
        } else {
          p.seq=seq;p.temp=a;
          const won=same(recipe(p),seq)&&heat(p,seq)===a;
          if(!won&&s.sand&&!p.revived) {
            s.sand--;p.revived=true;
            clue(p,'test',seq,'逆时',a);
          } else settle(s,won);
        }
      } else return false;
    } else return false;
    s.history.push(cmd.slice());
    return true;
  }
  function save(s) {
    const {mode,seed,history}=s;
    const {seq,temp,pins,marks,sheet,pages}=s.p||{};
    return JSON.stringify({v:s.version,mode,seed,history,desk:s.stage==='play'?{seq,temp,pins,marks,sheet,pages}:null});
  }
  function load(str) {
    try {
      if(typeof str!=='string'||str.length>32000) return null;
      const v=JSON.parse(str);
      if(![1,2].includes(v.v)||!Array.isArray(v.history)||v.history.length>500) return null;
      const s=create(v.mode,v.seed,v.v);
      for(const cmd of v.history) if(!apply(s,cmd)) return null;
      if(s.stage==='play') {
        const p=s.p,{seq,temp,pins,marks,sheet,pages}=v.desk;
        const validPage=m=>Array.isArray(m)&&m.length===p.n*p.n&&m.every(x=>[0,1,2].includes(x));
        if(!Array.isArray(seq)||seq.length>p.size||!validList(p,seq,seq.length)||![1,2,3].includes(temp)||
          !Array.isArray(pins)||pins.length>2||!validList(p,pins,pins.length)||pins.includes(p.lock)||
          !validPage(marks)) return null;
        if(p.fork) {
          if(![0,1,2].includes(sheet)||!Array.isArray(pages)||pages.length!==2||!pages.every(validPage))return null;
          Object.assign(p,{sheet,pages});
        }
        Object.assign(p,{seq,temp,pins,marks});
      }
      return s;
    } catch {return null}
  }
  return {signs,mats,chapters,clients,skies,schools,events,heatNames,range,order,heat,recipe,feedback,
    lenses,names,instruments,instrumentText,single,skyFor,condition,deductions,checkPlan,guilds,partners,eligible,
    describe,possible,advice,create,offer,cost,prices,apply,save,load};
})();
if(typeof module!=='undefined'&&module.exports) module.exports=Elixir;
