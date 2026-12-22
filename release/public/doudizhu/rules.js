'use strict';
const Landlord = (() => {
  const tables = {
    score: ['三人叫分','17 张起手，留底 3 张。轮叫 1 至 3 分，炸弹和火箭各翻倍。'],
    grab: ['三人抢地主','17 张起手，留底 3 张。先叫后抢，每抢一次翻倍，首叫者有回抢权。'],
    wild: ['单癞子','三人叫分。取底后随机定癞，单独出按本值。软炸 ×2，硬炸、纯癞炸和火箭 ×4。'],
    wuhan: ['武汉赖子','三人叫分，双王必叫满。第二张底牌加一为赖，赖不能独出。硬炸 ×4，软炸和火箭 ×2。'],
    double: ['江浙沪双副','四人叫分，25 张起手，留底 8 张。禁带单、四带。六张起炸和四王火箭才翻倍。']
  };
  const labels = ['','','','3','4','5','6','7','8','9','10','J','Q','K','A','2','小王','大王'];
  const rank = id => id%54 < 52 ? 3+Math.floor(id%54/4) : id%54-36;
  const range = n => Array.from({length:n},(_,i)=>i);
  function groups(hand) {
    const g=range(18).map(()=>[]);
    for(const id of hand) g[rank(id)].push(id);
    return g;
  }
  function beats(m,t) {
    if(!t) return true;
    if(m.level!==t.level) return m.level>t.level;
    if(m.level && m.ids.length!==t.ids.length) return m.ids.length>t.ids.length;
    return m.type===t.type && m.ids.length===t.ids.length && m.high>t.high;
  }
  const key = m => m.type+'-'+m.high;
  // With exact=true the whole selection must be used. Hints sample inexpensive
  // wings for each body, while validation examines every possible body.
  function moves(hand,ctx,exact=false) {
    const {mode,wild=0,top}=ctx, four=mode==='double', wh=mode==='wuhan';
    const g=groups(hand), n=hand.length, ws=g[wild], out=[], seen=new Set();
    if(!n || top?.level===4 || (wh && ws.length===n)) return out;
    function add(type,high,level,ids,as) {
      if(wild && ids.every(id=>rank(id)===wild) && (wh||as.some(r=>r!==wild))) return false;
      const m={type,high,level,ids,as};
      if(!beats(m,top)) return false;
      const k=key(m)+(exact?'':':'+ids.join(','));
      if(!seen.has(k)){seen.add(k);out.push(m)}
      return true;
    }
    const j=four?2:1;
    if(g[16].length===j && g[17].length===j && (!exact||n===j*2))
      add('火箭',17,4,g[16].concat(g[17]),[...Array(j).fill(16),...Array(j).fill(17)]);
    // Immutable body allocation. Use matching natural cards first. Any
    // leftovers of the same face cannot be wings, so this is also exact.
    function shape(type,width,len,wing=0,howMany=0,bomb=false) {
      const size=width*len+wing*howMany;
      if(size>n || (exact&&size!==n)) return;
      if(!bomb && top && (top.level || type!==top.type || size!==top.ids.length)) return;
      const last=len>1?14:(width===1 || (four&&width===2))?17:15;
      for(let hi=Math.max(len+2,!bomb&&top?top.high+1:3);hi<=last;hi++){
        const lo=hi-len+1, ids=[], as=[];
        let used=0;
        for(let r=lo;r<=hi;r++){
          const natural=r===wild?[]:g[r].slice(0,width);
          ids.push(...natural);
          used+=width-natural.length;
          as.push(...natural.map(()=>r));
        }
        if(used>ws.length || (hi>=16&&used) || (wh&&used===width*len)) continue;
        if(wh && width===4 && wing && used) continue;
        if(used===size && hi!==wild) continue;
        if(used){
          ids.push(...ws.slice(0,used));
          for(let r=lo;r<=hi;r++)
            for(let a=r===wild?0:g[r].length;a<width;a++) as.push(r);
        }
        if(!wing){
          const level=!bomb?0:!used?2:used===4?3:1;
          add(['', '软炸','炸弹','纯癞炸'][level]||type,hi,level,ids,as);
          continue;
        }
        let found=0;
        const options=range(15).map(i=>i+3).filter(r=>r<lo||r>hi);
        const cost=r=>r+(r===wild?18:g[r].length===wing?0:g[r].length===0?40:12);
        options.sort((a,b)=>cost(a)-cost(b));
        function tails(start,left,w,cards,faces,joker) {
          if(found>=(exact?1:3)) return;
          if(!left) {
            if(add(type,hi,0,cards,faces)) found++;
            return;
          }
          for(let i=start;i<options.length;i++){
            const r=options[i];
            if(!four&&joker&&r>=16) continue;
            const max=wing===1 && width===3 && r<16?Math.min(2,left):1;
            for(let count=1;count<=max;count++){
              const want=count*wing;
              const take=r===wild?[]:g[r].slice(0,want);
              const miss=want-take.length;
              if(w+miss>ws.length || (miss&&r>=16)) continue;
              tails(i+1,left-count,w+miss,cards.concat(take,ws.slice(w,w+miss)),
                faces.concat(Array(want).fill(r)),joker||r>=16);
            }
          }
        }
        tails(0,howMany,used,ids,as,false);
      }
    }
    for(let i=4;i<=(four?8:4);i++) shape('炸弹',i,1,0,0,true);
    shape('单张',1,1);shape('对子',2,1);shape('三张',3,1);
    for(let i=5;i<=12;i++) shape('顺子',1,i);
    for(let i=3;i<=12;i++) shape('连对',2,i);
    for(let i=1;i<=Math.min(12,n/3);i++){
      if(i>1) shape('飞机',3,i);
      if(!four) shape(i===1?'三带一':'飞机带单',3,i,1,i);
      shape(i===1?'三带对':'飞机带对',3,i,2,i);
    }
    if(!four){
      shape('四带二',4,1,1,2);
      if(!wh) shape('四带两对',4,1,2,2);
    }
    return out;
  }

  function check(ok){if(!ok) throw new Error('无效的牌局或操作')}
  function random(s) {
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function deal(s,again=false) {
    s.front=[];
    const n=s.n, deck=range(n===4?108:54);
    for(let i=deck.length-1;i>0;i--){
      const k=Math.floor(random(s)*(i+1));
      [deck[i],deck[k]]=[deck[k],deck[i]];
    }
    const bottom=deck.splice(n===4?100:51);
    Object.assign(s,{hands:range(n).map(i=>deck.filter((_,a)=>a%n===i)),bottom,
      phase:'bid',turn:(s.round-1+(again?1:0))%n,best:-1,bid:0,land:-1,passes:0,
      wild:0,top:null,leader:-1,open:false,counts:Array(n).fill(0),again,
      grabs:0,queue:[],bombs:1,factors:[],marks:Array(n).fill(''),record:[],result:null});
    if(again) s.record.push('全员不叫，重发。再流局由起叫者坐庄。');
  }
  function create(mode='score',rounds=1,humans=1,seed=Math.floor(Math.random()*4294967296)) {
    const n=mode==='double'?4:3;
    check(Object.hasOwn(tables,mode)&&typeof mode==='string'&&[1,6].includes(rounds)
      &&Number.isInteger(humans)&&humans>0&&humans<=n&&seed===(seed>>>0));
    const s={mode,n,humans,seed,initial:[mode,rounds,humans,seed],round:1,rounds,
      scores:Array(n).fill(0),history:[],actions:[]};
    deal(s);
    return s;
  }
  function name(s,i){return s.humans===1&&i===0?'你':['青竹','白鹭','金桂','赤狐'][i]}
  function mark(s,str) {
    s.marks[s.turn]=str;
    s.record.push(name(s,s.turn)+' · '+str);
  }
  function appoint(s) {
    s.land=s.turn=s.best;
    s.hands[s.land].push(...s.bottom);
    s.phase='show';s.passes=0;s.marks.fill('');
    if(s.mode==='wild') s.wild=3+Math.floor(random(s)*13);
    if(s.mode==='wuhan') s.wild=rank(s.bottom[1])>=15?3:rank(s.bottom[1])+1;
    mark(s,'成为地主');
  }
  // The decision layer receives only one hand and the public table.
  function view(s) {
    return {hand:s.hands[s.turn].slice(),sizes:s.hands.map(h=>h.length),mode:s.mode,phase:s.phase,
      land:s.land,turn:s.turn,bid:s.bid,leader:s.leader,top:s.top,wild:s.wild,grabs:s.grabs};
  }
  function choices(v) {
    if(v.phase==='show') return ['暗打','明牌 ×2'];
    if(v.phase==='grab') return ['不抢','抢地主'];
    if(v.phase!=='bid') return [];
    if(v.mode==='grab') return ['不叫','叫地主'];
    if(v.mode==='wuhan'&&[16,17].every(r=>v.hand.some(id=>rank(id)===r))) return ['3 分'];
    return ['不叫',...['1 分','2 分','3 分'].slice(v.bid)];
  }
  function bid(s,a) {
    check(choices(view(s)).includes(a));
    const i=s.turn,next=(i+1)%s.n;
    mark(s,a);
    if(s.phase==='show'){
      s.open=a==='明牌 ×2';s.phase='play';return;
    }
    if(s.phase==='grab'){
      if(a==='抢地主'){s.grabs++;s.best=i}
      if(!s.queue.length || (s.queue.length===1&&!s.grabs)) appoint(s);
      else s.turn=s.queue.shift();
      return;
    }
    if(a==='叫地主'){
      s.best=i;s.bid=1;
      // Prior passes withdrew. Remaining players each get one challenge.
      s.queue=range(s.n-1-s.passes).map(k=>(next+k)%s.n);
      if(!s.queue.length) return appoint(s);
      s.queue.push(i);s.turn=s.queue.shift();s.phase='grab';return;
    }
    if(a==='不叫') s.passes++;
    else {s.bid=Number(a[0]);s.best=i;s.passes=0}
    if(s.bid===3 || (s.bid&&s.passes===s.n-1)) appoint(s);
    else if(s.passes===s.n){
      if(!s.again) deal(s,true);
      else {s.bid=1;s.best=next;appoint(s)}
    } else s.turn=next;
  }

  const multiplier=s=>2**s.grabs*(s.open?2:1)*s.bombs;
  function settle(s,i,stranded) {
    const landlordWins=(i===s.land)!==stranded;
    const spring=stranded?'':landlordWins?
      (s.counts.every((c,j)=>j===s.land||!c)?'春天':''):(s.counts[s.land]===1?'反春':'');
    const unit=s.bid*multiplier(s)*(spring?2:1);
    const delta=range(s.n).map(j=>unit*(j===s.land?s.n-1:-1)*(landlordWins?1:-1));
    s.result={i,stranded,landlordWins,spring,unit,delta};
    s.history.push(delta);
    s.scores=s.scores.map((v,j)=>v+delta[j]);s.phase='end';
  }
  function play(s,a) {
    const i=s.turn, h=s.hands[i];
    if(a==='过'){
      check(s.top);(s.front??=[])[i]=[];
      mark(s,'不出');
      if(++s.passes===s.n-1){s.top=null;s.marks.fill('');s.passes=0}
    }else{
      check(a && Array.isArray(a.ids)&&a.ids.length<=h.length&&new Set(a.ids).size===a.ids.length&&a.ids.every(id=>h.includes(id)));
      const m=moves(a.ids,s,true).find(x=>key(x)===a.key);
      check(m);
      (s.front??=[])[i]=a.ids.slice();
      s.top=m;s.leader=i;s.passes=0;s.counts[i]++;
      s.hands[i]=h.filter(id=>!m.ids.includes(id));
      const faces=m.as.map((r,k)=>rank(m.ids[k])===r?labels[r]:'赖→'+labels[r]);
      mark(s,m.type+' '+faces.join(' '));
      if(m.level){
        let f=s.mode==='double'&&m.level!==4&&m.ids.length<6?1:2;
        if((s.mode==='wild'&&m.level>=2)||(s.mode==='wuhan'&&m.level===2)) f=4;
        s.factors.push([m.type,f]);
        s.bombs=Math.min(s.bombs*f,s.mode==='wuhan'?64:Infinity);
      }
      const stranded=s.mode==='wuhan'&&s.hands[i].length>0&&s.hands[i].every(id=>rank(id)===s.wild);
      if(stranded||!s.hands[i].length) return settle(s,i,stranded);
    }
    s.turn=(i+1)%s.n;
  }
  function step(s,a) {
    if(s.phase==='end'){
      check(a==='下一局'&&s.round<s.rounds);
      s.round++;deal(s);
    } else if(s.phase==='play') play(s,a);
    else bid(s,a);
    s.actions.push(typeof a==='string'?a:{key:a.key,ids:a.ids.slice()});
    return s;
  }
  const action=m=>({key:key(m),ids:m.ids.slice()});
  function save(s){return JSON.stringify([1,s.initial,s.actions])}
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>150000) return null;
      const [v,args,list]=JSON.parse(raw);
      check(v===1&&Array.isArray(args)&&args.length===4&&Array.isArray(list)&&list.length<=3000);
      const s=create(...args);
      for(const a of list) step(s,a);
      return s;
    }catch{return null}
  }

  function hints(v) {
    const all=moves(v.hand,v),g=groups(v.hand),n=v.hand.length;
    const enemy=i=>v.land===i||v.turn===v.land;
    const danger=v.sizes.some((size,i)=>i!==v.turn&&enemy(i)&&size<=2);
    const next=(v.turn+1)%v.sizes.length;
    const finishes=new Map();
    function oneMore(m) {
      const left=v.hand.filter(id=>!m.ids.includes(id));
      const signature=left.join(',');
      if(!finishes.has(signature))
        finishes.set(signature,moves(left,{mode:v.mode,wild:v.wild},true).length>0);
      return finishes.get(signature);
    }
    function cost(m){
      const rest=n-m.ids.length;
      if(!rest) return -1000-m.level;
      if(v.mode==='wuhan'&&v.hand.every(id=>rank(id)===v.wild||m.ids.includes(id))) return 1000;
      // In a two-play finish, try to keep initiative with the stronger play.
      if(rest<=8&&oneMore(m))return -100-m.high-m.level*16;
      let c=m.high*0.72-m.ids.length*3.3;
      const used=groups(m.ids);
      for(let r=3;r<=17;r++){
        if(!used[r].length) continue;
        if(used[r].length<g[r].length&&r!==v.wild) c+=g[r].length>=4?23:g[r].length===3?6:3;
        if(r>=15) c+=(r-14)*1.9;
        if(r===v.wild)c+=used[r].length*2;
      }
      if(m.level)c+=danger?10:34;
      if(!v.top&&m.ids.length===v.sizes[next]&&m.ids.length<=2)c+=enemy(next)?16:-16;
      if(v.top&&danger&&enemy(v.leader)&&!m.level)c-=m.high*1.4;
      return c;
    }
    return all.map(m=>[m,cost(m)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
  }
  function ai(v) {
    if(v.phase!=='play'){
      const g=groups(v.hand),opts=choices(v);
      const power=(g[17].length*3+g[16].length*2+g[15].length*1.6+g[14].length*.6+
        g.filter(p=>p.length>=4).length*3+g.filter(p=>p.length===3).length*.65)/(v.mode==='double'?1.55:1);
      if(v.phase==='show') return opts[Number(power>12)];
      if(v.phase==='grab') return opts[Number(power>=6.3+v.grabs*1.3)];
      if(v.mode==='grab') return opts[Number(power>=5)];
      const amount=power>=8.6?3:power>=6.5?2:power>=4.8?1:0;
      return opts.find(o=>parseInt(o)===amount)||opts[0];
    }
    const m=hints(v)[0];
    if(!m)return '过';
    if(v.top&&m.ids.length!==v.hand.length){
      if(v.mode==='wuhan'&&v.hand.every(id=>rank(id)===v.wild||m.ids.includes(id)))return '过';
      if(v.turn!==v.land&&v.leader!==v.land&&(v.sizes[v.leader]<=3||m.level||m.high>=13||v.top.high>=11)) return '过';
      if(m.level&&v.hand.length>7&&v.sizes[v.leader]>4){
        const rest=v.hand.filter(id=>!m.ids.includes(id));
        if(!moves(rest,{mode:v.mode,wild:v.wild},true).length)return '过';
      }
    }
    return action(m);
  }
  return {tables,labels,rank,groups,moves,key,beats,create,step,choices,multiplier,action,save,restore,view,hints,ai,name};
})();
if(typeof module!=='undefined') module.exports=Landlord;
