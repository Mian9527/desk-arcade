'use strict';
// Board coordinates increase towards the near right (+x) and near left (+y).
const Shadow = (() => {
  const N=9, x=p=>p%N, y=p=>Math.floor(p/N), at=(i,j)=>i+j*N;
  const dist=(a,b)=>Math.abs(x(a)-x(b))+Math.abs(y(a)-y(b));
  const dirs=[-N,1,N,-1], names=['右上','右下','左下','左上'];
  const valid=p=>Number.isInteger(p)&&p>=0&&p<N*N;
  const near=(a,b)=>valid(a)&&valid(b)&&dist(a,b)===1;
  const step=(p,d)=>near(p,p+dirs[d])?p+dirs[d]:-1;
  const face=(a,b)=>Math.abs(x(a)-x(b))>Math.abs(y(a)-y(b))?(b>a?1:3):(b>a?2:0);
  const goals={
    clean:'全程零目击', coin:'带走金印', pure:'不用任何工具',
    pace:'至少剩 6 拍撤离', closed:'不开铜门', night:'不用墨瓶',
    bell:'钟响时取宝',cross:'穿越蓝镜',petals:'唤醒两朵蓝莲',drizzle:'在雨拍取宝'
  };
  const effects={
    calm:'常夜 · 平稳巡逻', echo:'回廊 · 门与珍品声响范围 +2',
    pulse:'月蚀 · 每 6 拍的最后 2 拍自动熄灯',
    watch:'长明 · 守卫视距 +1', hush:'帷幕 · 所有藏身处均可立刻消去 1 格警戒',
    gala:'终展 · 取宝后所有守卫视距 +1',
    chime:'雾钟 · 每逢第 4 拍巡卫停步，仍会听声转向',
    mirrors:'双镜 · 踏进蓝镜，瞬间抵达另一面',
    bloom:'花房 · 每朵蓝莲可降一格警戒并断灯两拍',
    waltz:'华尔兹 · 取宝时巡卫沿原路反向巡逻',
    rain:'阵雨 · 每第 3 拍掩去门、珍品和风铃声',
    stars:'星轨 · 蓝镜互通，每 6 拍末两拍熄灯',
    surf:'潮音 · 取宝后每第 3 拍脚下响起 3 格回声'
  };
  const kits=[
    ['纸鹤','诱饵 +2'],['墨瓶','断灯 +1'],['绒手套','本馆开门、取宝无声'],['月白斗篷','本馆警戒上限 +2']
  ];
  // # marble partition, H velvet shelter, D brass door, ! chimes, * collector seal.
  function gallery(name,item,effect,goal,limit,rows,lines){
    const grid=rows.join(''), pos=c=>grid.indexOf(c);
    const routes=lines.map(([initial,...nodes])=>{
      const path=[];
      for(let i=0;i<nodes.length;i++){
        const a=nodes[i],b=nodes[(i+1)%nodes.length];
        if(x(a)!==x(b)&&y(a)!==y(b))throw Error('巡线拐点');
        for(let p=a;p!==b;p=step(p,face(p,b))){
          if(!valid(p)||!'.!L'.includes(grid[p])) throw Error(name+' 巡线障碍 '+p);
          path.push(p);
        }
      }
      if(initial>=path.length)throw Error(name+' 巡线起点');
      return {path,initial};
    });
    const tiles=sym=>[...grid].flatMap((c,i)=>c===sym?[i]:[]);
    return {name,item,effect,goal,limit,grid,routes,start:pos('S'),treasure:pos('T'),exit:pos('E'),seal:pos('*'),
      doors:tiles('D'),mirrors:tiles('M'),flowers:tiles('L')};
  }
  const maps=[
    gallery('月白序厅','月之泪','calm','coin',32,[
      '...#...T.',
      '.#.#.##..',
      'H..D...H.',
      '.#.#.#.#.',
      '.........',
      '.#.#.###.',
      '.*H#..D..',
      '.#...H.#.',
      'S..#.##.E'
    ],[[2,36,44],[1,24,22,40,42]]),
    gallery('回声拱廊','海妖耳坠','echo','clean',36,[
      'E...#..*.',
      '.##.H.##.',
      '....D...H',
      '.#..#.##.',
      '.#H.D.H.T',
      '.##.#.#..',
      '....!....',
      '.#.#.##H.',
      '..S#.....'
    ],[[5,18,21,57,54],[2,23,25],[3,59,62]]),
    gallery('蚀刻天井','残月仪','pulse','pure',34,[
      'H...T...H',
      '.##...##.',
      '.........',
      '.#.###.#.',
      '.*.DHD...',
      '.#.###.#.',
      '.........',
      '.##...##.',
      'S...#...E'
    ],[[4,18,26],[1,54,62],[6,20,56]]),
    gallery('无眠长廊','琥珀之眼','watch','night',38,[
      'T...HD.E.',
      '.##..#.#.',
      '.........',
      'D#.#.#.#.',
      '..HD.*.#.',
      '.#.#.#H#.',
      '....!...D',
      '.#H.#.##.',
      'H...S....'
    ],[[3,18,26],[0,22,58],[7,54,61]]),
    gallery('丝绒剧场','红皇后','hush','closed',36,[
      '..H.#..T.',
      '.#..D.##.',
      '.........',
      '.##.#.##H',
      '..D.*.D..',
      '.##.#.##.',
      '.........',
      '.#H.#.H#.',
      'E...#...S'
    ],[[1,18,21,57,54],[4,23,26],[2,59,62]]),
    gallery('水银花园','银杏化石','pulse','pace',36,[
      '...#E#..T',
      '.#.....#.',
      '.#.###.#.',
      '...DHD...',
      'H#.....#H',
      '.#.###.#.',
      '.........',
      '.#.!#..#.',
      'S..*#....'
    ],[[3,11,15],[4,54,62],[1,38,42]]),
    gallery('黑曜王座','永夜之冠','gala','clean',38,[
      '.#.HTH.#.',
      '..##D##..',
      '.........',
      '.#.#.#.#.',
      'H..!.!..H',
      '.#.#D#.#.',
      '.........',
      '.##.H.##.',
      'S...*...E'
    ],[[0,18,26],[4,20,56,60,24],[5,54,62]]),
    // The seven night exhibitions appear in numbered commissions.
    gallery('雾钟车站','午夜车票','chime','bell',38,[
      'S..#..H..',
      '.#.D.##..',
      '.........',
      '.#H..#.#.',
      '..*#..D.T',
      '.#.#.##..',
      '.........',
      '.#.H.H#.#',
      'E..#.....'
    ],[[5,18,26],[2,54,62],[1,22,58]]),
    gallery('双镜回廊','对影胸针','mirrors','cross',40,[
      'T..#..M..',
      'H#.#.#.#.',
      '...D.....',
      '.#H#.###.',
      'H..#...H.',
      '.#.#D#.#.',
      '.....#...',
      'H#.#.#.#.',
      'S.*M.#..E'
    ],[[0,18,20],[5,22,26],[2,54,58]]),
    gallery('琉光花房','不凋之蕊','bloom','petals',40,[
      '..H...#E.',
      '.#.#..#..',
      '.L...#D#.',
      '.##..#...',
      '....L....',
      '.#.#..##.',
      '.#.#...L.',
      '.#...#.#.',
      'T..#*#..S'
    ],[[2,36,44],[1,38,74],[2,4,40]]),
    gallery('天鹅舞池','白羽面具','waltz','closed',36,[
      'E.H...H.*',
      '.##.#.#..',
      '.....D...',
      '.#.#.#.#.',
      '.!.#T#.!.',
      '.#.###.#.',
      '.........',
      'H##.#.##H',
      '....S....'
    ],[[3,20,56],[0,24,60],[6,54,62]]),
    gallery('缄默工坊','雨幕底片','rain','drizzle',38,[
      'S..#...H.',
      '.#.#.#.#.',
      '...!.D...',
      '.##H#H##.',
      '..*D#D..T',
      '.##H#H##.',
      '...!..H..',
      '.#.#.#.#.',
      'H..#....E'
    ],[[2,18,22],[1,24,26],[3,54,59]]),
    gallery('星轨穹庭','彗尾星图','stars','pace',38,[
      '..M.H.T..',
      '.#..#.#..',
      '....#....',
      'D#.###.#.',
      '..L.*.L..',
      '.#.###.#D',
      '.........',
      '.##.#.##.',
      'E...#M..S'
    ],[[1,20,56],[2,23,26],[7,54,62],[1,8,44]]),
    gallery('深蓝拍卖厅','海底之月','surf','night',40,[
      'H..D...*H',
      '.#.#.#.#.',
      '.........',
      '.#.###.#.',
      'T#..!..#E',
      '.#.###.#.',
      '.........',
      '.##.D.##.',
      '..L.S.L..'
    ],[[5,18,26],[2,20,56],[1,24,60],[5,54,62]])
  ];

  const stages=[[0],[1,2],[3,4],[5,6]],shortCount=7;
  // The order of files, rooms, relics and action codes is part of the replay format.
  const books=[
    ['月白来信','信封里没有署名，只有四张展票和一瓣干花。','完成三馆契约','contracts',3,0,[1,8],[9,4],[13,6]],
    ['沉船清单','三枚未拆的金印，才能换回那艘邮轮的乘客名册。','终局留存三枚金印','bank',3,7,[2,11],[3,10],[6,12]],
    ['无声首演','今夜只为一位听众演出。请让两座展厅保持沉默。','两馆全程零目击','clean',2,8,[0,11],[7,4],[6,13]],
    ['纸鹤谜题','每当两人同时回头，折纸上便会浮现一行小字。','两馆用一只纸鹤引动至少两人','chorus',2,9,[1,10],[5,8],[12,3]],
    ['末班钟声','渡船只在午夜靠岸。把省下的每一拍交给船长。','四馆共剩至少 22 拍','time',22,2,[9,7],[11,3],[13,5]],
    ['雾港旧照','镜头对准四道青门，留下三张没有警报红光的照片。','三馆撤离时警戒低于 2','calm',3,10,[8,1],[9,5],[6,12]],
    ['门外之客','铜门上封着一场未拆的梦。尽量从侧廊绕过它。','三馆不打开铜门','doors',3,11,[4,2],[8,7],[13,12]],
    ['猩红尾声','纸页散落在潮声里，最后一封信讲述月亮的来历。','带出三封密函','mail',3,12,[10,0],[4,11],[3,13]]
  ].map(([name,story,task,key,target,start,...pairs])=>({name,story,task,key,target,stages:[[start],...pairs]}));
  const relics=[
    ['飞燕靴','沿直线跃两格，可越过巡卫，不能穿墙或闭门'],
    ['烟晶盒','降一格警戒，本拍和后两拍免目击，仍会碰撞'],
    ['逆行表','让巡卫原地转身，此后沿原路反向巡逻']
  ];
  const letters=[13,5,12,13,12,33,53,53,7,34,12,11,12,9];
  const isBook=s=>Number.isInteger(s?.book);
  const itinerary=s=>isBook(s)?books[s.book].stages:stages;
  const seals=s=>isBook(s)?s.bank+Number(s.seal):0;
  const canForge=(s,k)=>isBook(s)&&s.status==='win'&&s.level<3&&Number.isInteger(k)&&!!relics[k]&&
    (s.relic===-1||s.relic===k)&&s.rank<2&&seals(s)>0;
  function start(id=0,mode='short',previous=null,kit=-1,book=null,forge=-1){
    const level=previous?previous.level+1:0;
    if(!Number.isInteger(id)||!maps[id]||!['short','tour'].includes(mode))return null;
    if(previous)book=previous.book;
    if(book!==null&&(!Number.isInteger(book)||!books[book]||mode!=='tour'))return null;
    if(book===null&&id>=shortCount)return null;
    if(previous){
      if(previous.mode!=='tour'||mode!=='tour'||previous.status!=='win'||
        !itinerary(previous)[level]?.includes(id)||!Number.isInteger(kit)||!kits[kit]||previous.used.includes(kit)||
        (forge!==-1&&!canForge(previous,forge)))return null;
    }else if((mode==='tour'&&id!==(books[book]?.stages[0][0]??0))||kit!==-1||forge!==-1)return null;
    const m=maps[id];
    const rank=(previous?.rank??0)+Number(forge!==-1);
    return {mode,id,level,kit,book,used:previous?[...previous.used,kit]:[],
      bank:previous?seals(previous)-Number(forge!==-1):0,
      rank,relic:forge===-1?(previous?.relic??-1):forge,charges:rank,
      history:previous?[...previous.history,receipt(previous)]:[],
      mail:false,chorus:false,smoke:0,reverse:false,bloom:0,cross:false,lootTurn:0,
      total:previous?previous.total+score(previous):0,
      turn:0,p:m.start,loot:false,seal:false,heat:0,max:kit===3?6:4,seen:0,
      lures:(previous?.lures??2)+(kit===0?2:0),inks:(previous?.inks??1)+(kit===1?1:0),
      spent:0,dark:0,open:0,noise:null,status:'play',event:'潜入展厅',hit:0,
      guards:m.routes.map(({path,initial:i})=>({i,p:path[i],d:face(path[i],path[(i+1)%path.length]),hold:0}))};
  }
  function wall(s,p){
    if(!valid(p))return true;
    const m=maps[s.id],c=m.grid[p];
    return c==='#'||(c==='D'&&!(s.open&(1<<m.doors.indexOf(p))));
  }
  const curtain=s=>maps[s.id].grid[s.p]==='H';
  const hidden=s=>curtain(s)||s.smoke>0;
  const eclipse=s=>['pulse','stars'].includes(maps[s.id].effect)&&s.turn%6>=4;
  const dark=s=>s.dark>0||eclipse(s);
  const radius=s=>dark(s)?1:3+Number(s.mail)+(s.heat>=2?1:0)+(maps[s.id].effect==='watch'||(maps[s.id].effect==='gala'&&s.loot)?1:0);
  const freshBloom=(s,p)=>maps[s.id].grid[p]==='L'&&!(s.bloom&(1<<maps[s.id].flowers.indexOf(p)));
  const mirror=(s,p)=>maps[s.id].mirrors.find(pos=>pos!==p);
  const letter=s=>isBook(s)?letters[s.id]:-1;
  function stepTarget(s,a){
    if(a>=0&&a<4)return step(s.p,a);
    if(a>=6&&a<=9){
      const middle=step(s.p,a-6);
      return wall(s,middle)?-1:step(middle,a-6);
    }
    return -1;
  }
  function field(s,g){
    const set=[], r=radius(s),dx=[0,1,0,-1][g.d],dy=[-1,0,1,0][g.d];
    for(let n=1;n<=r;n++){
      for(let j=n<2?0:-1;j<=(n<2?0:1);j++){
        let p;
        for(let k=1;k<=n;k++){
          const offset=k*2>n?j:0;
          const a=x(g.p)+dx*k-dy*offset,b=y(g.p)+dy*k+dx*offset;
          if(a<0||b<0||a>=N||b>=N||wall(s,at(a,b))){p=-1;break}
          p=at(a,b);
        }
        if(p!==-1)set.push(p);
      }
    }
    return set;
  }
  const vision=s=>new Set(s.guards.flatMap(g=>field(s,g)));
  const sees=s=>!hidden(s)&&s.guards.some(g=>field(s,g).includes(s.p));
  function contract(s){
    const m=maps[s.id];
    return {coin:s.seal,clean:!s.seen,pure:!s.spent&&s.rank===s.charges,pace:s.turn<=m.limit-6,
      closed:!s.open,night:!s.spentInk,bell:s.loot&&s.lootTurn%4===0,drizzle:s.loot&&s.lootTurn%3===0,
      cross:s.cross,petals:!!(s.bloom&(s.bloom-1))}[m.goal];
  }
  function receipt(s){
    return {id:s.id,contracts:contract(s),clean:!s.seen,calm:s.heat<2,doors:!s.open,
      time:maps[s.id].limit-s.turn,chorus:s.chorus,mail:s.mail,seal:s.seal};
  }
  function progress(s){
    if(!isBook(s))return null;
    const book=books[s.book],rows=s.status==='win'?[...s.history,receipt(s)]:s.history;
    const sum=k=>rows.reduce((n,row)=>n+Number(row[k]),0);
    const points=book.key==='bank'?seals(s):sum(book.key);
    const final=rows.length===4,done=points>=book.target;
    const stamps=final?1+(done?2:0)+(sum('contracts')===4?4:0)+(sum('mail')===4?8:0):0;
    // Each successive fork occupies one bit. Scoring and branch discovery depend
    // only on completed rooms, never on a preview or on the current failed try.
    const route=rows.slice(1).reduce((bits,row,i)=>bits|(book.stages[i+1].indexOf(row.id)<<i),0);
    return {rows,points,done,stamps,route,contracts:sum('contracts'),mail:sum('mail'),
      bonus:final?(done?600:0)+seals(s)*70:0};
  }
  function pathsAfter(s,id){
    if(!isBook(s)||s.status!=='win'||s.level>=3)return [];
    const side=itinerary(s)[s.level+1].indexOf(id);
    if(side<0)return [];
    const prefix=progress(s).route|(side<<s.level);
    return Array.from({length:1<<(2-s.level)},(_,i)=>prefix|(i<<(s.level+1)));
  }
  const score=s=>s.status!=='win'?0:500+10*(maps[s.id].limit-s.turn)+
    (contract(s)?300:0)+(s.seal?150:0)+(s.seen===0?180:0)+Math.max(0,100-25*s.spent)+
    (s.mail?240:0)+(progress(s)?.bonus??0);
  // Each beat is immutable. Invalid inputs spend nothing.
  function act(prev,a){
    if(!prev||prev.status!=='play'||!Number.isInteger(a))return null;
    const s={...prev,noise:null,hit:0},m=maps[s.id];
    const noise=(p,r)=>{if(m.effect!=='rain'||s.turn%3!==2||a>=10)s.noise={p,r}};
    const leap=a>=6&&a<=9;
    if((a>=0&&a<4)||leap){
      let q=stepTarget(s,a);
      if(q<0||s.guards.some(g=>g.p===q))return null;
      if(leap){
        if(s.relic!==0||!s.charges||wall(s,q))return null;
        s.charges--;
      }
      if(wall(s,q)){
        if(m.grid[q]!=='D')return null;
        s.open|=1<<m.doors.indexOf(q);
        if(s.kit!==2)noise(q,m.effect==='echo'?4:2);
        s.event='铜门开启 · 再走一步进入';
      }else{
        s.event=leap?'飞燕跃步':'轻步';
        if(m.grid[q]==='M'){q=mirror(s,q);s.cross=true;s.event='穿镜而过'}
        s.p=q;
        if(q===m.treasure&&!s.loot){
          s.loot=true;s.lootTurn=s.turn+1;s.event='取得'+m.item+' · 前往青色出口';
          if(m.effect==='waltz'){s.reverse=!s.reverse;s.event+=' · 巡卫反向'}
          if(s.kit!==2)noise(q,m.effect==='echo'?5:3);
        }else if(q===m.seal&&!s.seal){s.seal=true;s.event='收下金印 · +150'}
        else if(m.grid[q]==='!'){noise(q,4);s.event='触动风铃'}
        else if(freshBloom(s,q)){
          s.bloom|=1<<m.flowers.indexOf(q);s.heat=Math.max(0,s.heat-1);
          s.dark=Math.max(s.dark,2);s.event='蓝莲绽放 · 消警断灯';
        }else if(curtain(s))s.event='藏入帷幕';
        else if(q===letter(s)&&!s.mail)s.event='发现密函 · 按 C 取走或径直离开';
        else if(q===m.exit&&!s.loot)s.event='先取得珍品才能撤离';
      }
    }else if(a===4)s.event='屏息等待';
    else if(a===5&&s.inks){
      s.dark=3;s.inks--;s.spent++;s.spentInk=true;s.event='落墨 · 连续三拍断灯';
    }else if(a===91&&s.p===letter(s)&&!s.mail){
      s.mail=true;s.event='密函入袋 · 常亮视距 +1';
    }else if(a===92&&s.charges&&s.relic>=1){
      s.charges--;
      if(s.relic===1){
        s.smoke=3;s.heat=Math.max(0,s.heat-1);s.event='烟晶 · 三拍免目击';
      }else{
        s.reverse=!s.reverse;s.event='逆行表 · 巡卫掉头';
      }
    }else if(a>=10&&valid(a-10)&&a-10!==s.p&&!wall(s,a-10)&&dist(s.p,a-10)<=5&&s.lures){
      noise(a-10,6);s.lures--;s.spent++;s.event='投掷纸鹤';
    }else return null;
    if(m.effect==='surf'&&s.loot&&s.turn%3===2&&!s.noise){
      noise(s.p,3);s.event+=' · 潮音';
    }
    const occupied=new Set(s.guards.map(g=>g.p));
    let contact=false,heard=0;
    s.guards=s.guards.map((old,j)=>{
      const g={...old},path=m.routes[j].path;
      const ahead=i=>(i+(s.reverse?-1:1)+path.length)%path.length;
      if(a===92&&s.relic===2){
        g.hold=0;g.d=face(g.p,path[ahead(g.i)]);
        return g;
      }
      if(s.noise&&dist(s.noise.p,g.p)<=s.noise.r){
        heard++;
        if(s.noise.p!==g.p)g.d=face(g.p,s.noise.p);
        g.hold=2;
      }
      if(g.hold){g.hold--;return g}
      if(m.effect==='chime'&&s.turn%4===3)return g;
      const i=ahead(g.i),p=path[i];
      if(p===s.p){contact=true;g.d=face(g.p,p)}
      else if(!occupied.has(p)){
        occupied.delete(g.p);occupied.add(p);g.p=p;g.i=i;
        g.d=face(p,path[ahead(i)]);
      }else g.d=face(g.p,p);
      return g;
    });
    if(s.noise)s.event+=' · '+heard+' 人转向';
    if(a>=10&&a<=90&&heard>=2)s.chorus=true;
    // A noise turns the listeners immediately. Only their new facing counts.
    const before={...s,guards:a===92&&s.relic===2?[]:prev.guards.filter(g=>!s.noise||dist(s.noise.p,g.p)>s.noise.r)};
    s.hit=contact?2:(sees(before)||sees(s)?1:0);
    if(s.hit){
      s.heat+=s.hit;s.seen++;
      s.event+=contact?' · 撞上巡卫 +2':' · 被看见 +1';
    }else if(s.heat&&curtain(s)&&(a===4||m.effect==='hush')){
      s.heat--;s.event+=' · 警戒 −1';
    }
    s.turn++;s.dark=Math.max(0,s.dark-1);s.smoke=Math.max(0,s.smoke-1);
    if(s.heat>=s.max)s.status='caught';
    else if(s.p===m.exit&&s.loot)s.status='win';
    else if(s.turn>=m.limit)s.status='late';
    return s;
  }
  // Save only the bounded input trail. Rebuild the whole run, including carry-over,
  // to reject malformed saves and allow undo across a reload.
  function create(mode='short',id=0){
    const s=start(id,mode);
    return s&&{s,trail:[],log:{v:1,mode,legs:[{id,kit:-1,actions:[]}]}};
  }
  function commission(book){
    if(!Number.isInteger(book)||!books[book])return null;
    const id=books[book].stages[0][0],s=start(id,'tour',null,-1,book);
    return {s,trail:[],log:{v:2,mode:'tour',book,legs:[{id,kit:-1,forge:-1,actions:[]}]}};
  }
  function play(run,a){
    const next=act(run.s,a);
    if(!next)return false;
    run.trail.push(run.s);run.log.legs.at(-1).actions.push(a);run.s=next;return true;
  }
  function undo(run){
    if(!run.trail.length)return false;
    run.s=run.trail.pop();run.log.legs.at(-1).actions.pop();return true;
  }
  function restart(run){while(undo(run)){}}
  function advance(run,id,kit,forge=-1){
    const next=start(id,run.s.mode,run.s,kit,null,forge);
    if(!next)return false;
    run.log.legs.push(isBook(next)?{id,kit,forge,actions:[]}:{id,kit,actions:[]});
    run.trail=[];run.s=next;return true;
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>4096)return null;
      const {v,mode,legs,book}=JSON.parse(raw);
      if(![1,2].includes(v)||!['short','tour'].includes(mode)||!Array.isArray(legs)||!legs.length||legs.length>4)return null;
      if(v===2&&(mode!=='tour'||legs[0].forge!==-1))return null;
      if(legs[0].kit!==-1||!Number.isInteger(legs[0].id))return null;
      const run=v===2?commission(book):create(mode,legs[0].id);
      if(!run||run.s.id!==legs[0].id)return null;
      for(const [i,l] of legs.entries()){
        if(v===2&&!Number.isInteger(l.forge))return null;
        if(i&&!advance(run,l.id,l.kit,v===2?l.forge:-1))return null;
        if(!Array.isArray(l.actions)||l.actions.length>maps[run.s.id].limit)return null;
        for(const a of l.actions)if(!play(run,a))return null;
      }
      return run;
    }catch{return null}
  }
  const serialize=run=>JSON.stringify(run.log);
  return {N,x,y,at,valid,near,dist,step,face,names,goals,effects,kits,maps,stages,start,wall,hidden,eclipse,dark,radius,field,vision,contract,score,act,create,play,undo,restart,advance,restore,serialize,
    shortCount,books,relics,commission,progress,pathsAfter,canForge,isBook,itinerary,seals,stepTarget,curtain,mirror,freshBloom,letter};
})();
if(typeof module!=='undefined')module.exports=Shadow;
