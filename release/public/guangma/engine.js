'use strict';
const Guangma = (() => {
  const seats = [0,1,2,3], faces = Array.from({length:34},(_,i)=>i);
  const names = ['你','阿晴','荣叔','小棠'];
  const tables = [
    {name:'广州推倒胡', push:true, cap:2, min:0, horses:2, detail:'只碰杠 · 自摸或抢补杠', tip:'大胡翻倍，留两张马。适合练组牌。'},
    {name:'广州鸡平胡', push:false, cap:3, min:0, horses:0, detail:'可吃可接炮 · 零番起胡', tip:'普通三番爆，例牌可越顶。吃上家，抢速度。'},
    {name:'五番爆胡', push:false, cap:5, min:1, horses:0, detail:'可吃可接炮 · 一番起胡', tip:'普通五番爆。留意门风、圈风、三元刻。'},
    {name:'四马抓马', push:false, cap:3, min:0, horses:4, detail:'禁吃 · 小牌限自摸或抢杠', tip:'自定桌 · 三番表配四马，大牌可接炮。',catch:true}
  ];
  const orphans = [0,8,9,17,18,26,27,28,29,30,31,32,33];
  const face = t => t<27 ? '一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)] : ['东','南','西','北','红中','发财','白板'][t-27];
  const wind = (i,dealer)=> (i+4-dealer)%4;
  const count = tiles => {
    const c = Array(34).fill(0);
    for(const t of tiles)c[t]++;
    return c;
  };
  const sorted = a=>a.slice().sort((a,b)=>a-b);
  function remove(hand,t){
    const n=hand.indexOf(t);
    if(n<0)throw Error('缺牌');
    hand.splice(n,1);
  }
  function block(kind,t,from){
    const tiles=kind==='c'?[t,t+1,t+2]:Array(kind==='p'?3:4).fill(t);
    return {kind,tiles,from};
  }
  // Try every pair and every decomposition. A hand may be both all runs and all sets.
  function shapes(hand,sets,seven){
    const results=[];
    if(hand.length+sets.length*3!==14)return results;
    const c=count(hand);
    if(!sets.length && orphans.every(t=>c[t]) && orphans.some(t=>c[t]===2))return ['十三幺'];
    if(seven && !sets.length && c.every(n=>n%2===0))results.push('七对');
    function split(start,runs){
      let t=start;
      while(t<34 && !c[t])t++;
      if(t===34){
        results.push(runs===4?'平胡':runs===0?'碰碰胡':'鸡胡');
        return;
      }
      if(c[t]>=3){
        c[t]-=3; split(t,runs); c[t]+=3;
      }
      if(t<27 && t%9<=6 && c[t+1] && c[t+2]){
        c[t]--;c[t+1]--;c[t+2]--;
        split(t,runs+1);
        c[t]++;c[t+1]++;c[t+2]++;
      }
    }
    const runs=sets.filter(s=>s.kind==='c').length;
    for(const t of faces)if(c[t]>=2){
      c[t]-=2;split(0,runs);c[t]+=2;
    }
    return [...new Set(results)];
  }
  const three = {'鸡胡':0,'平胡':1,'碰碰胡':2,'混一色':2,'混碰':4,'清一色':4,'清碰':5,'混幺九':5,'小三元':5,'小四喜':5,'字一色':6,'清幺九':6,'大三元':6,'大四喜':6,'九莲宝灯':6,'十三幺':6};
  const five = {...three,'碰碰胡':3,'混一色':3,'混碰':5,'清一色':5,'清碰':6,'混幺九':6,'小三元':7,'小四喜':7,'字一色':8,'清幺九':8,'大三元':9,'大四喜':9,'九莲宝灯':9,'十三幺':9};
  function evaluate(hand,sets,{mode,seat=0,round=0,way='self',last=false,kong=false}){
    const table=tables[mode], self=way!=='shot';
    if(!self && table.push)return null;
    const choices=shapes(hand,sets,table.push);
    if(!choices.length)return null;
    const all=hand.concat(sets.flatMap(s=>s.tiles)), c=count(all);
    const suits=new Set(all.filter(t=>t<27).map(t=>Math.floor(t/9)));
    const honor=all.some(t=>t>=27), pure=suits.size===1&&!honor;
    const trip=t=>c[t]>=3, dragons=[31,32,33], winds=[27,28,29,30];
    function group(types,big,small){
      if(types.every(trip))choices.push(big);
      else if(types.filter(trip).length===types.length-1 && types.some(t=>c[t]===2))choices.push(small);
    }
    if(!choices.includes('十三幺')){
      group(dragons,'大三元','小三元');group(winds,'大四喜','小四喜');
      if(!suits.size)choices.push('字一色');
      if(suits.size===1)choices.push(pure?'清一色':'混一色');
      if(choices.includes('碰碰胡')&&suits.size===1)choices.push(pure?'清碰':'混碰');
      if(suits.size && all.every(t=>orphans.includes(t)))choices.push(honor?'混幺九':'清幺九');
      if(pure && !sets.length && c.slice([...suits][0]*9).slice(0,9).every((n,i)=>n>=(i===0||i===8?3:1)))choices.push('九莲宝灯');
    }
    const chart=table.cap===5?five:three;
    const base=choices.reduce((x,y)=>(chart[x]??2)>(chart[y]??2)?x:y);
    const value=chart[base]??2;
    if(table.catch && !self && value<2)return null;
    if(table.push){
      const fan=value>=2?2:1;
      return {base,fan,points:2**fan,detail:base+' · '+(fan===2?'大胡翻倍':'自摸档')};
    }
    if(value>table.cap)return {base,fan:value,points:2**value,detail:base+' '+value+'番 · 例牌'};
    const extra=[];
    if(self)extra.push(way==='rob'?'抢杠':'自摸');
    if(trip(27+seat))extra.push('门风');
    if(trip(27+round))extra.push('圈风');
    for(const t of dragons)if(trip(t))extra.push(face(t));
    const raw=value+extra.length;
    let fan=Math.min(table.cap,raw);
    let detail=base+' '+value+'番'+extra.map(s=>' + '+s+'1').join('');
    if(way==='self'&&(last||kong)){
      fan=table.cap;detail+=kong?' · 杠开满番':' · 海底满番';
    }else if(raw>=table.cap)detail+=' · 爆胡';
    return fan<table.min?null:{base,fan,points:2**fan,detail};
  }
  function shuffle(seed){
    let x=seed;
    const wall=faces.flatMap(t=>[t,t,t,t]);
    for(let i=135;i>0;i--){
      x^=x<<13;x^=x>>>17;x^=x<<5;
      const j=Math.floor((x>>>0)/4294967296*(i+1));
      [wall[i],wall[j]]=[wall[j],wall[i]];
    }
    return wall;
  }
  function deal(g,seed){
    if(!Number.isInteger(seed)||seed<1||seed>4294967295)throw Error('牌局编号无效');
    const wall=shuffle(seed),horses=wall.splice(0,tables[g.mode].horses);
    const players=seats.map(()=>({hand:[],sets:[],river:[]}));
    for(let i=0;i<52;i++)players[(g.dealer+i)%4].hand.push(wall.pop());
    g.records.push({seed,steps:[]});
    Object.assign(g,{wall,players,horses,phase:'turn',actor:g.dealer,round:Math.floor((g.records.length-1)/4),
      result:null,offer:null,news:[],drawn:null,after:null});
    draw(g,g.dealer);
    note(g,names[g.dealer]+'坐庄 · '+(g.dealer===0?'请出牌':'开局'));
    return g;
  }
  function start(mode=1,length=1,seed=randomSeed()){
    if(!Number.isInteger(mode)||!tables[mode]||![1,8].includes(length))throw Error('桌规无效');
    return deal({mode,length,dealer:0,scores:[0,0,0,0],records:[]},seed);
  }
  function randomSeed(){return 1+Math.floor(Math.random()*4294967295)}
  function next(g,seed=randomSeed()){
    if(!g.result||g.records.length>=g.length)throw Error('不能续局');
    g.dealer=(g.dealer+1)%4;
    return deal(g,seed);
  }
  function note(g,text){g.news.unshift(text);g.news.length=Math.min(6,g.news.length)}
  function draw(g,i,kong=null){
    if(!g.wall.length)return settle(g,[]);
    const t=kong?g.wall.shift():g.wall.pop();
    g.players[i].hand.push(t);
    Object.assign(g,{actor:i,phase:'turn',drawn:t,after:kong,offer:null});
  }
  function win(g,i){
    const p=g.players[i],way=g.phase==='turn'?'self':g.phase==='rob'?'rob':'shot';
    if(way==='self'&&g.drawn===null)return null;
    return evaluate(way==='self'?p.hand:[...p.hand,g.offer.tile],p.sets,{
      mode:g.mode,seat:wind(i,g.dealer),round:g.round,way,last:!g.wall.length,kong:!!g.after
    });
  }
  function actions(g){
    if(g.phase==='end')return [];
    const i=g.actor,p=g.players[i],c=count(p.hand),a=[];
    if(win(g,i))a.push('h');
    if(g.phase==='turn'){
      if(g.wall.length && g.drawn!==null){
        for(const t of faces)if(c[t]===4)a.push('a'+t);
        for(const s of p.sets)if(s.kind==='p'&&c[s.tiles[0]])a.push('b'+s.tiles[0]);
      }
      return a.concat(faces.filter(t=>c[t]).map(t=>'d'+t));
    }
    const {tile:t,from}=g.offer;
    if(g.phase==='claim'&&g.wall.length){
      if(c[t]===3)a.push('k');
      if(c[t]>=2)a.push('p');
      if(!tables[g.mode].push&&!tables[g.mode].catch&&t<27&&i===(from+1)%4){
        for(let j=t-2;j<=t;j++)if(j>=0&&j%9<7&&[j,j+1,j+2].every(v=>v===t||c[v]))a.push('c'+j);
      }
    }
    return [...a,'x'];
  }
  // All three seats answer independently. No other seat's choices are included in its view.
  function offer(g,from,t,phase){
    Object.assign(g,{phase,offer:{from,tile:t,answers:[]},drawn:null,after:null});
    poll(g);
  }
  function poll(g){
    const o=g.offer;
    while(o.answers.length<3){
      g.actor=(o.from+1+o.answers.length)%4;
      if(actions(g).length>1)return;
      o.answers.push('x');
    }
    const winners=[];
    o.answers.forEach((a,n)=>{if(a==='h')winners.push((o.from+n+1)%4)});
    if(winners.length)return settle(g,winners);
    const t=o.tile;
    if(g.phase==='rob'){
      const p=g.players[o.from];
      remove(p.hand,t);
      const set=p.sets.find(s=>s.kind==='p'&&s.tiles[0]===t);
      set.kind='b';set.tiles.push(t);
      note(g,names[o.from]+' 补杠 '+face(t));
      return draw(g,o.from,set);
    }
    let n=o.answers.findIndex(a=>a==='p'||a==='k');
    if(n<0)n=o.answers.findIndex(a=>a[0]==='c');
    if(n<0)return draw(g,(o.from+1)%4);
    const a=o.answers[n],i=(o.from+n+1)%4,p=g.players[i];
    const s=block(a[0],a[0]==='c'?+a.slice(1):t,o.from);
    g.players[o.from].river.pop();
    p.hand.push(t);s.tiles.forEach(v=>remove(p.hand,v));p.sets.push(s);
    note(g,names[i]+' '+({k:'明杠',p:'碰',c:'吃'})[a[0]]+' '+face(t));
    if(a==='k')return draw(g,i,s);
    Object.assign(g,{phase:'turn',actor:i,drawn:null,offer:null});
  }
  function act(g,a){
    if(!actions(g).includes(a))throw Error('非法行动');
    g.records.at(-1).steps.push(a);
    const i=g.actor,p=g.players[i],t=+a.slice(1);
    if(g.phase!=='turn'){
      g.offer.answers.push(a);poll(g);
    }else if(a==='h')settle(g,[i]);
    else if(a[0]==='d'){
      remove(p.hand,t);p.river.push(t);p.lastOut=[t];
      note(g,names[i]+' 打出 '+face(t));
      offer(g,i,t,'claim');
    }else if(a[0]==='b'){
      note(g,names[i]+' 要补杠 '+face(t));
      offer(g,i,t,'rob');
    }else{
      const s=block('a',t,i);
      s.tiles.forEach(v=>remove(p.hand,v));p.sets.push(s);
      note(g,names[i]+' 暗杠'+(i===0?' '+face(t):''));
      draw(g,i,s);
    }
    return g;
  }
  function horseSeat(t,origin){
    return (origin+(t<27?t%9:t-27))%4;
  }
  function settle(g,winners){
    const table=tables[g.mode],entries=[],delta=[0,0,0,0],hands=[];
    const from=g.offer?.from, tile=g.offer?.tile??g.drawn;
    const pay=(payer,to,amount,label)=>{
      delta[payer]-=amount;delta[to]+=amount;
      entries.push({payer,to,amount,label});
    };
    if(winners.length){
      for(const i of seats)for(const s of g.players[i].sets){
        if(s.kind==='k')pay(s.from,i,3,'明杠');
        if(s.kind==='b'||s.kind==='a')for(const j of seats)if(i!==j)
          pay(j,i,s.kind==='a'?2:1,s.kind==='a'?'暗杠':'补杠');
      }
      for(const i of winners){
        const score=win(g,i);
        if(winners.length===3&&score.fan<table.cap&&g.phase==='claim'){
          score.fan=table.cap;score.points=2**table.cap;score.detail+=' · 三响满番';
        }
        const rob=g.phase==='rob',shot=g.phase==='claim';
        const method=rob?'抢杠胡':shot?'接炮':g.after?'杠上开花':!g.wall.length?'海底捞月':'自摸';
        const horses=g.horses.map(t=>horseSeat(t,table.catch?i:g.dealer));
        const pack=rob?from:g.after?.kind==='k'?g.after.from:null;
        for(const j of seats){
          if(j===i || (shot&&j!==from))continue;
          const hits=horses.filter(k=>k===i||(table.catch&&k===j)).length;
          const label=(pack!=null?'包'+names[j]+' · ':'')+method+' '+score.points+(hits?' × '+(hits+1):'');
          pay(pack??j,i,score.points*(1+hits),label);
        }
        hands.push({i,method,score,horses,tile,external:shot||rob});
      }
    }
    g.scores=g.scores.map((v,i)=>v+delta[i]);
    g.phase='end';g.result={hands,entries,delta};
    note(g,winners.length?hands.map(h=>names[h.i]+h.method).join(' · '):'流局 · 不计杠分');
  }
  function view(g){
    const i=g.actor,p=g.players[i];
    const exposed=g.players.map((v,j)=>({
      river:v.river.slice(),sets:v.sets.filter(s=>s.kind!=='a'||j===i).map(s=>({...s,tiles:s.tiles.slice()}))
    }));
    const seen=count([...p.hand,...exposed.flatMap(v=>v.river.concat(v.sets.flatMap(s=>s.tiles)))]);
    return {i,mode:g.mode,seat:wind(i,g.dealer),round:g.round,hand:p.hand.slice(),sets:exposed[i].sets,
      exposed,seen,left:g.wall.length,offer:g.offer?.tile,legal:actions(g)};
  }
  // Standard hand distance plus the two concealed alternatives.
  function distance(hand,open,seven){
    const c=count(hand);
    let best=8;
    if(!open){
      best=Math.min(best,13-orphans.filter(t=>c[t]).length-Number(orphans.some(t=>c[t]>=2)));
      if(seven)best=Math.min(best,6-c.reduce((v,n)=>v+Math.floor(n/2),0));
    }
    function search(t,m,d,p){
      while(t<34&&!c[t])t++;
      if(t===34||m===4){
        best=Math.min(best,8-2*m-Math.min(4-m,d)-p);
        if(m===4&&!p&&c.slice(t).some(n=>n>=2))best=-1;
        return;
      }
      if(c[t]>=3){
        c[t]-=3;search(t,m+1,d,p);c[t]+=3;
      }
      if(t<27&&t%9<=6&&c[t+1]&&c[t+2]){
        c[t]--;c[t+1]--;c[t+2]--;search(t,m+1,d,p);c[t]++;c[t+1]++;c[t+2]++;
      }
      if(c[t]>=2){
        c[t]-=2;
        if(!p)search(t,m,d,1);
        if(d+m<4)search(t,m,d+1,p);
        c[t]+=2;
      }
      if(t<27&&d+m<4)for(let k=1;k<=2&&t%9+k<=8;k++)if(c[t+k]){
        c[t]--;c[t+k]--;search(t,m,d+1,p);c[t]++;c[t+k]++;
      }
      const old=c[t];c[t]=0;search(t+1,m,d,p);c[t]=old;
    }
    search(0,open,0,0);
    return best;
  }
  function waits(v,discard){
    const hand=v.hand.slice();
    if(discard!=null)remove(hand,discard);
    if(hand.length+3*v.sets.length!==13)return [];
    const out=[];
    for(const t of faces)if(v.seen[t]<4){
      const shape=evaluate([...hand,t],v.sets,v);
      if(shape)out.push({t,left:4-v.seen[t],shot:!!evaluate([...hand,t],v.sets,{...v,way:'shot'})});
    }
    return out;
  }
  function choose(v){
    if(v.legal.includes('h'))return 'h';
    const push=tables[v.mode].push,c=count(v.hand),open=v.sets.length;
    if(v.legal.includes('x')){
      const now=distance(v.hand,open,push);
      let best=now,action='x';
      for(const a of v.legal){
        if(a==='x')continue;
        const h=[...v.hand,v.offer],set=block(a[0],a[0]==='c'?+a.slice(1):v.offer,0);
        set.tiles.forEach(t=>remove(h,t));
        const d=distance(h,open+1,push);
        if(d<best || (a==='k'&&d<=best)){
          best=d;action=a;
        }
      }
      return action;
    }
    let best=Infinity,action;
    for(const a of v.legal){
      const t=+a.slice(1),h=v.hand.slice();
      remove(h,t);
      if(a[0]==='a')for(let n=0;n<3;n++)remove(h,t);
      let cost=distance(h,open+Number(a[0]==='a'),push)*100;
      if(a[0]!=='d')cost-=38;
      else{
        // Prefer isolated, exhausted and publicly safer discards when distances tie.
        cost+=c[t]*4+(4-v.seen[t])*1.5;
        if(t<27){
          for(const n of [-2,-1,1,2])if(t%9+n>=0&&t%9+n<=8&&c[t+n])cost+=Math.abs(n)===1?4:2;
          if(t%9>0&&t%9<8)cost+=2;
        }else if(t>=31||t===27+v.seat||t===27+v.round)cost+=push?0:2;
        if(!push && v.left<35)for(const [j,p] of v.exposed.entries())if(j!==v.i&&p.river.includes(t))cost-=3;
        if(cost<100){
          const options=waits(v,t);
          cost-=options.reduce((n,x)=>n+x.left*(x.shot?3:2),0);
        }
      }
      if(cost<best){best=cost;action=a}
    }
    return action;
  }
  // Save only the deal seeds and checked decisions. Never trust stored scores or hands.
  function save(g){return JSON.stringify([1,g.mode,g.length,g.records])}
  function restore(raw){
    if(typeof raw!=='string'||raw.length>40000)throw Error('存档异常');
    const [version,mode,length,records]=JSON.parse(raw);
    if(version!==1||!Array.isArray(records)||!records.length||records.length>length)throw Error('存档异常');
    let g;
    for(const {seed,steps} of records){
      if(!Number.isInteger(seed)||!Array.isArray(steps)||steps.length>520)throw Error('存档异常');
      g=g?next(g,seed):start(mode,length,seed);
      for(const a of steps)act(g,a);
    }
    return g;
  }
  return {names,seats,tables,three,five,face,wind,count,sorted,block,shapes,evaluate,start,next,win,actions,act,view,choose,waits,distance,save,restore,horseSeat};
})();
if(typeof module!=='undefined')module.exports=Guangma;
