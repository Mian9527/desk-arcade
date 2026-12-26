'use strict';
const {button,choice,seat}=require('./online-utils.cjs');
const {seed}=require('./online-card-utils.cjs');
const games={};
const levels=(n,title='关卡')=>choice(title,...Array.from({length:n},(_,i)=>[i,'第 '+(i+1)+' 关']));
function add(id,help,options,setup,scripts=['engine.js']){
  games[id]={kind:'coop',max:4,seats:(_,n)=>Math.max(2,n),cooperative:true,help,options,
    scripts:[...scripts,'/online-coop.js'],
    create(opts,n){
      const e=require(`./public/${id}/engine.js`),match=setup(e,opts);
      const moves=Array(n).fill(0);
      let last='';
      return {frame(){
        const f=match();
        function record(i){
          moves[i]++;last=seat(i)+' 刚刚操作';
        }
        const actions=f.actions?.map(m=>({...m,run(i){m.run(i);record(i)}}));
        return {turn:-1,details:moves.map(k=>'操作 '+k+' 次'),table:last,...f,actions,
          board:{kind:id,...f.board},answer:f.answer&&((data,i)=>{f.answer(data,i);record(i)})};
      }};
    }};
}
const win='合作通关！';
const undo=fn=>button('撤销上一步',fn);
function requireMove(ok){if(!ok)throw Error('这一步不可用，请重新选择')}
add('fifteen','大家共用一块拼图。点空格同行或同列的数字即可整排滑动，按从小到大、空格在右下角的顺序复原。',{
  n:choice('棋盘',[3,'3 × 3'],[4,'4 × 4'],[5,'5 × 5'])
},(e,{n})=>{
  const g=e.create('race',n,1+seed()%999999999);
  return ()=>({status:`已移动 ${g.moves.length} 步`,board:{n,cells:g.board},
    answer:i=>requireMove(e.move(g,i)),actions:g.moves.length?[undo(()=>e.undo(g))]:[],
    finish:g.status==='won'?win:''});
});
add('hanoi','先点一根柱子，再点目标柱。每次只能移动最上方一个盘子，大盘不能放在小盘上。一起移到最右侧。',{
  disks:choice('盘数',...[3,4,5,6,7,8].map(n=>[n,n+' 盘'])),p:choice('柱数',[3,'三柱'],[4,'四柱']),
  near:choice('移动',[false,'任意柱'],[true,'仅相邻'])
},(e,{disks,p,near})=>{
  const g=new e.Run({p,near,start:Array(disks).fill(0),goal:Array(disks).fill(p-1)});
  return ()=>({status:`${near?'仅邻柱 · ':''}已移动 ${g.cursor} 步 · 最短 ${g.par} 步`,board:{p,pos:g.pos},
    answer:data=>requireMove(Array.isArray(data)&&data.length===2&&g.move(...data)),
    actions:g.cursor?[undo(()=>g.undo())]:[],finish:g.won?win:''});
});
add('knight','骑士按日字跳，经过每个可用格一次。点亮起的格子前进，遇到死路可撤销。闭环关最后须能跳回起点。',{
  level:levels(28)
},(e,{level})=>{
  const map=[...e.quick,...e.atlas][level],g=new e.Run(map);
  return ()=>({status:`${map.name} · ${map.closed?'闭环':'开路'} · ${g.path.length}/${map.total}`,
    board:{w:map.w,h:map.h,blocks:map.blocks,path:g.path,choices:g.moves},
    answer:i=>requireMove(g.move(i)),actions:g.canUndo?[undo(()=>g.undo())]:[],
    prompt:g.status==='play'?'点下一步的落点。':'没有通路，请撤销。',
    finish:g.status==='won'?win:''});
});
add('pegs','选择一枚棋子，横向或纵向跳过相邻棋子，落在空孔并移除中间的棋子。合力将棋子减到一枚。',{
  level:choice('棋盘',...[...Array(8).keys()].map(i=>[i,'练习 '+(i+1)]),[8,'经典十字盘'])
},(e,{level})=>{
  const g=e.fresh(level===8?e.puzzle('classic'):e.puzzle('lesson',level));
  return ()=>{
    const state=e.status(g);
    return {status:`剩余 ${state.left} 枚 · 已跳 ${g.moves.length} 步`,
      board:{holes:g.level.shape.holes,pegs:g.level.shape.holes.filter(i=>e.has(g.board,i)),
        choices:e.available(g).map(({from,to})=>[from,to])},
      answer:a=>requireMove(Array.isArray(a)&&a.length===2&&a.every(Number.isInteger)&&e.jump(g,...a)),
      actions:g.moves.length?[undo(()=>e.undo(g))]:[],prompt:state.done?'已无走法，可撤销。':'点棋子后再点空孔。',
      finish:state.won?win:''};
  };
});
add('latin','合作完成同一张数独，横行、竖列、每个九宫格都要包含 1 到 9。先选数字再点空格，全队共用三次失误机会。',{
  grade:choice('难度',[-1,'九格尾盘'],[0,'入门'],[1,'进阶'],[2,'挑战'],[3,'大师'])
},(e,{grade})=>{
  const g=e.create(grade<0?'q'+seed():'p'+(grade*12+seed()%12));
  return ()=>({status:`${e.spec(g.key).name} · 余 ${g.grid.filter(x=>!x).length} 格 · 失误 ${g.mistakes}/3`,
    board:{cells:g.grid,fixed:g.puzzle.map(Boolean)},
    answer:a=>{
      requireMove(Array.isArray(a)&&a.length===2&&Number.isInteger(a[0])&&g.grid[a[0]]===0&&e.digits.includes(a[1]));
      g.selected=a[0];e.move(g,'write',a[1]);
    },finish:({won:win,lost:'失误达到三次'})[e.status(g)]});
});
add('nonogram','按行列边缘的数字填色。每个数字代表一段连续色块，段与段之间至少隔一格。可标空格，三次失误机会全队共用。',{
  level:levels(40)
},(e,{level})=>{
  const p=require('./public/nonogram/charts.js').catalog[level],g=e.start(p);
  return ()=>({status:`${p.name} · 还可失误 ${g.lives} 次`,board:{n:p.n,cells:g.cells,clues:p.lines.map(x=>x.clue)},
    answer:a=>requireMove(Array.isArray(a)&&a.length===2&&Number.isInteger(a[0])&&g.cells[a[0]]===0&&e.mark(g,a[0],a[0],a[1])),
    actions:g.history.length?[undo(()=>e.undo(g))]:[],finish:({won:win,lost:'失误达到三次'})[g.status]});
});
add('klondike',
  '两至四人共用一副牌。房主可选残局或完整牌局，设置每次翻单张或三张。把 52 张牌全部移到上方四个回收位就合作通关。'+
  '【移牌】先点来源列，再点高亮目标，标记显示会移几张。七列明牌按红黑交错、点数递减相接，空列只能放 K 或以 K 开头的一串牌。移开最后一张明牌会自动翻开下面的暗牌。'+
  '【翻牌】点牌堆翻牌，只能使用弃牌堆顶牌。牌堆空后可重新翻牌。每个回收位只收同花色，按 A 到 K 逐张递增。'+
  '【协作】所有人都能操作，同一局面只接受最先成功的一步。遇到死局提示可点「撤销上一步」另找走法。走满 2400 步仍未收齐，本局结束。',{
  mode:choice('牌局',['short','残局'],['full','完整牌局']),draw:choice('翻牌',[1,'单张'],[3,'三张'])
},(e,{mode,draw})=>{
  const g=e.create({mode,draw,id:seed()%e.size(mode,draw)});
  const face=c=>'♠♥♣♦'[e.suit(c)]+(['','A','2','3','4','5','6','7','8','9','10','J','Q','K'][e.rank(c)]);
  return ()=>{
    const s=g.state,actions=[];
    const piles=Array.from(e.sources,key=>{
      const h=s[key],column=e.tabs.includes(key);
      return {key,down:column?s.down[key-1]:0,faces:(column?h.slice(s.down[key-1]):h.slice(-1)).map(face),
        moves:e.options(s,key).map(m=>[m.to,m.count])};
    });
    if(s.stock.length||s.w.length)actions.push(button(s.stock.length?'翻牌 · 余 '+s.stock.length:'重新翻牌',()=>e.play(g,'.')));
    if(g.moves.length)actions.push(undo(()=>e.undo(g)));
    return {status:`归位 ${e.banked(s)}/52 · ${g.moves.length} 步 · ${e.score(g)} 分`,
      board:{piles,stock:s.stock.length,dead:e.stuck(s)},actions,
      answer:code=>requireMove(typeof code==='string'&&/^[1-7wabcd][1-7abcd]$/.test(code)&&e.play(g,code)),
      finish:e.won(s)?win:g.moves.length>=2400?'达到本桌步数上限':''};
  };
},['deals.js','engine.js','/gdy/rules.js','/gdy/cards.js','faces.js']);
add('cascade','点列投下下一块彩陶。按本关要求凑直线或三角，消除后转动窑盘并结算连锁。可选旋转方向和换色。',{
  level:levels(30)
},(e,{level})=>{
  let g=e.make(level);
  return ()=>({status:`${g.cfg.title} · ${e.recipes[g.cfg.recipe]} · 消除 ${g.fired}/${g.cfg.target} · 连锁 ${g.best}/${g.cfg.chain}`,
    board:{cells:g.board,queue:g.queue.slice(0,2),swaps:g.swaps},
    table:`还剩 ${g.cfg.limit-g.history.length} 步 · ${g.score} 分`,
    answer:a=>{
      requireMove(Array.isArray(a)&&a.length===3&&typeof a[2]==='boolean');
      const next=e.play(g,...a);requireMove(next);g=next.state;
    },actions:g.history.length?[undo(()=>{g=e.undo(g)})]:[],finish:({won:win,lost:'未达到本关目标'})[g.status]});
},['engine.js']);
add('prism','点击光学元件旋转它们，让每朵花只收到对应颜色。双光关要同时满足白昼和月夜。冰封元件需要先用红光解冻。',{
  level:levels(60)
},(e,{level})=>{
  const g=e.create(e.campaign(level));
  return ()=>({status:`${g.board.title} · 已旋转 ${g.history.length} 次`,board:{level,state:g.state},
    answer:k=>requireMove(Number.isInteger(k)&&e.turn(g,k)),
    actions:g.history.length?[undo(()=>e.undo(g))]:[],finish:g.status==='won'?win:''});
},['engine.js','art.js']);
add('signal','在空位安装元件，使左边的信号通过线路变成指定输出。数字表示延迟几拍，斜接可向上或向下，开销不能超过预算。',{
  level:levels(26)
},(e,{level})=>{
  const l=e.stations[level],g=e.resume(l);
  return ()=>{
    const r=e.evaluate(l,g.board);
    return {status:`${l.title} · 开销 ${r.spent}/${l.budget} · 输出 ${r.matched}/${r.targets}`,
      board:{cells:g.board,initial:l.initial,advanced:l.advanced,beats:l.beats,
        phases:l.phases.map((p,i)=>({source:p.source,goal:p.goal,actual:r.results[i].outputs}))},
      table:l.tip,answer:a=>requireMove(Array.isArray(a)&&a.length===2&&e.place(l,g,...a)),
      actions:g.undo.length?[undo(()=>e.undo(g))]:[],finish:r.won?win:''};
  };
},['engine.js']);
add('tangram','共用一套七巧板。先选拼片，再点画布放置；可旋转、翻面或收回。拼片必须完整覆盖轮廓且不能重叠。',{
  level:levels(20)
},(e,{level})=>{
  const g=e.create('single',level),target=e.target(g),outline=e.outline(target);
  return ()=>{
    const report=e.judge(g);
    return {status:`第 ${level+1} 幅 · 已放 ${report.count}/7 · 覆盖 ${Math.round(report.cover*100)}%`,
      board:{pieces:g.pieces,outline},
      answer:a=>{
        requireMove(Array.isArray(a)&&a.length===6);
        const [i,x,y,r,f,on]=a;
        requireMove(Number.isInteger(i)&&i>=0&&i<7&&[x,y].every(v=>Number.isFinite(v)&&Math.abs(v)<=9)&&
          Number.isInteger(r)&&r>=0&&r<8&&(f===false||i===4&&f===true)&&typeof on==='boolean');
        const p={x,y,r,f,on};
        requireMove(e.change(g,i,on?e.snap(g.pieces,i,p,target):p));
      },finish:report.done?win:''};
  };
},['engine.js']);
add('stack','共建浮塔。选择木料、转向、落点及是否铆接，保证重心与承载稳定。达到高度后合作完成试载。',{
  level:levels(15)
},(e,{level})=>{
  let g=e.create(level);
  return ()=>{
    const actions=[];
    if(g.ready)actions.push(button('开始试载',()=>e.proof(g)));
    if(g.moves.length)actions.push(undo(()=>{g=e.undo(g)}));
    const {moves,stages,...state}=g;
    return {status:`${g.job.name} · 高度 ${g.height}/${g.job.target} · 剩余铆钉 ${g.pins}`,board:{state},actions,
      answer:a=>requireMove(Array.isArray(a)&&a.length===4&&a.slice(0,3).every(Number.isInteger)&&
        a[1]>=0&&a[1]<4&&a[2]>=0&&a[2]<16&&typeof a[3]==='boolean'&&e.place(g,...a)),
      finish:g.status==='won'?win:g.status!=='build'?'塔身失稳，挑战结束':''};
  };
},['engine.js']);
module.exports=games;
