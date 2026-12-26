'use strict';
const {randomInt}=require('node:crypto');
const {button,choice,fill,seats,seat,winner}=require('./online-utils.cjs');

const feiqi={
  max:4,kind:'flight',seats,
  help:'首局赤霞先行，以后轮换先手。掷骰后点亮起的飞机，掷出 6 点可续掷。落在同色格可跳 4 格，星标可飞越 12 格，落点上的敌机会回机库。率先全部归航获胜。三局赛按归航、胜局、撞机、飞越与连六罚分累计排名。',
  options:{
    fill,
    size:choice('机队',[2,'双机短局'],[1,'单机冲刺'],[4,'四机经典']),
    rounds:choice('赛程',[1,'单局决胜'],[3,'三局积分赛']),
    preset:choice('飞行桌规',['race','香港社赛'],['family','香港家庭'],['fleet','六点编队'],['easy','五六轻航'],['custom','自定桌规']),
    launch:choice('起飞',['246','偶数'],['6','仅六'],['56','五或六'],['123456','任意点']),
    group:choice('叠机',[false,'逐架走'],[true,'整队走']),
    three:choice('三连六',['lead','退领先机'],['all','全员重飞'],['none','不罚'],['pass','停掷']),
    air:choice('捷径',['stop','飞后停'],['chain','直飞再跳'],['jump','只跳'],['off','无']),
    exact:choice('超点',[false,'反弹'],[true,'禁走'])
  },
  create({size,rounds,preset,launch,group,three,air,exact},count,humans){
    const E=require('./public/feiqi/engine.js');
    const c={size,rounds,preset,count,humans,...(E.presets[preset]||{launch,group,three,air,exact})};
    let g=E.create(c),motion=null,last='';
    const names=['赤霞','青松','海蓝','金麦'];
    const name=i=>names[g.teams[i].color];
    const describe=m=>[
      m.ids.map(k=>k+1).join('+')+' 号',m.launch?'起飞':m.to===56?'归航':`余 ${56-m.to} 格`,
      m.jump&&'跳 4',m.fly&&'飞 12',m.back&&'反弹',m.victims.length&&`撞回 ${m.victims.length} 架`
    ].filter(Boolean).join(' · ');
    function roll(){
      const r=motion=E.roll(g,randomInt(1,7));
      last=`${name(r.seat)} 掷出 ${r.d} 点`+(r.penalty?' · 三连六处罚':r.pass?' · 无法移动':'');
    }
    function move(id){
      const m=motion=E.play(g,id);
      last=`${name(m.seat)} ${m.d} 点 · ${describe(m)}`;
    }
    return {frame(){
      const f={turn:g.turn,round:g.round,status:`第 ${g.round}/${rounds} 局 · 已掷 ${g.rolls} 次 · ${Array.from(c.launch).join('、')} 起飞`,
        board:{kind:'flight',g,motion},table:last,scores:E.totals(g),
        details:g.teams.map((t,i)=>`${name(i)} · 归航 ${E.done(t)}/${size} · 撞回 ${t.hits}`)};
      if(g.winner>=0){
        const result=`${name(g.winner)} 率先归航`;
        if(g.round===rounds){
          const champs=f.scores.flatMap((v,i)=>v===Math.max(...f.scores)?[i]:[]);
          f.finish=rounds===1?result:'积分冠军 · '+champs.map(name).join('、');
          f.winner=rounds===1?g.winner:champs.length===1?champs[0]:-1;
        }else{
          f.status=`第 ${g.round} 局 · ${result}`;
          f.turn=0;f.actions=[button('下一局',()=>{g=E.next(g);last='';motion=null})];
        }
      }else if(!g.die){
        f.actions=[button(g.streak?'再掷一次':'掷骰子',roll)];
        f.delay=motion?.steps?900:750;
      }else{
        const list=E.moves(g);
        f.actions=list.map(m=>button(describe(m),()=>move(m.id),{to:m.id}));
        f.hint=list.findIndex(m=>m.id===E.advice(g).id);
        f.delay=550;
      }
      return f;
    }};
  }
};
const side=p=>p>0?0:p<0?1:-1;
const outcome=(i,reason)=>({winner:i,finish:[winner(i),reason].filter(Boolean).join(' · ')});
const step=(label,from,to,run,path)=>button(label,run,{from,to,path});
const grid=(style,w,h,cells,links,last)=>({kind:'grid',style,w,h,cells,links,last});
const squares=(pieces,w,face,team=side)=>Array.from(pieces,(p,i)=>[i,i%w,Math.floor(i/w),p?face(p):'',team(p)]);
const squaresHelp='点己方棋子，再点标出的落点。';
const games={feiqi};
function register(id,help,options,setup,extra={}){
  games[id]={max:2,kind:'board',help,options,scripts:['/online-boards.js'],...extra,
    create(opts,count,humans){
      const E=require('./public/'+id+'/engine.js');
      return setup(E,opts,count,humans);
    }};
}
register('xiangqi',squaresHelp+'红先黑后，遵守蹩马腿、塞象眼、将帅不照面和长将规则。将死或困毙对手获胜。',{},E=>{
  const g=E.create('pair');
  return {frame(){
    const last=g.log.at(-1);
    return {turn:side(g.side),status:`第 ${g.log.length} 手${last.check?' · 将军':''}`,details:['红方','黑方'],
      board:grid('xiangqi',9,10,squares(g.board,9,E.name),null,last.m==null?null:[E.from(last.m),E.to(last.m)]),
      table:g.log.slice(-6).map(m=>m.label).filter(Boolean).join('　'),
      actions:g.result?[]:E.legal(g.board,g.side).map(m=>step(E.notation(g.board,m),E.from(m),E.to(m),()=>E.play(g,m))),
      auto:()=>E.play(g,E.choose(g,{nodes:700,depth:2}).move),
      ...(g.result&&outcome(side(g.result.win),g.result.why))};
  }};
});
register('chess',squaresHelp+'白方先行。兵抵达底线可选择升变棋子，支持王车易位和吃过路兵。将死获胜。',{},E=>{
  let g=E.position(),last;
  const history=[],seen=new Map();
  return {frame(){
    const legal=E.moves(g),key=E.key(g,legal),repeat=(seen.get(key)||0)+1;
    const end=E.result(g,legal,repeat);
    const cells=squares(g.board,8,p=>' ♟♞♝♜♛♚'[Math.abs(p)]).map(([i,x,y,...v])=>[i,x,7-y,...v]);
    const actions=legal.map(m=>step(E.coord(m),m.a,m.b,()=>{
        seen.set(key,repeat);last=[m.a,m.b];
        const next=E.apply(g,m);
        history.push(E.notation(g,m,legal,next,E.moves(next)));g=next;
      }));
    return {turn:side(g.side),status:`第 ${g.full} 回合${E.check(g)?' · 将军':''}`,details:['白方','黑方'],
      board:grid('chess',8,8,cells,null,last),table:history.slice(-8).join('　'),actions,
      auto:()=>{const m=require('./public/chess/brain.js').choose(g,1);actions.find(a=>a.label===m).run()},
      ...(end&&outcome(side(end.winner),end.reason))};
  }};
});
register('shogi',squaresHelp+'进入敌阵可按提示选择升变。点持驹可打入空格。将死或令对手无棋可走获胜。',{},E=>{
  const history=[E.initial()];
  let label='',last;
  return {frame(){
    const g=history.at(-1),turn=side(g.turn),end=E.result(history);
    const cells=squares(g.b,9,p=>E.names[Math.abs(p)]);
    const hands=g.h.map(h=>h.flatMap((n,i)=>n?[`${E.names[i]}×${n}`]:[]).join(' '));
    const board=grid('shogi',9,9,cells,null,last);
    board.reserve=g.h[turn].flatMap((n,i)=>n?[[-i,E.names[i]+' × '+n]]:[]);
    return {turn,status:`第 ${history.length} 手${E.checked(g)?' · 王手':''}`,
      details:hands.map((h,i)=>(i?'后手':'先手')+(h?' · '+h:'')),board,table:label,
      auto:()=>{const m=require('./public/shogi/mind.js').choose(g,'easy',history);label=E.notation(g,m);last=[m.from,m.to];history.push(E.advance(g,m))},
      actions:end?[]:E.legal(g).map(m=>step(E.notation(g,m),m.from,m.to,()=>{
        label=E.notation(g,m);last=[m.from,m.to];history.push(E.advance(g,m));
      })),...(end&&outcome(side(end.winner),end.reason))};
  }};
});
register('draughts',squaresHelp+'红方先行。普通子斜向前走一格，斜跳过敌子落到空格即可吃子。有吃必吃，能连跳须跳完，点终点后若有多条路线再选走法。到达底线立即升王并结束本手，王可前后斜走或跳吃。对方无子或无路可走即胜。同方同局面三次，或双方连续 80 手只走王不吃子，判和。',{},E=>{
  let g=E.state(),last;
  return {frame(){
    const cells=Array.from(g.board,(c,i)=>[i,2*(i%4)+((i>>2)&1),7-(i>>2),c==='.'?'':E.king(c)?'♛':'●',c==='.'?-1:E.owns(c,'r')?0:1]);
    return {turn:g.side==='r'?0:1,status:g.legal[0]?.taken.length?'有吃必吃':'斜走一步，底线升王',details:['红方','白方'],
      board:grid('draughts',8,8,cells,null,last?.path),table:last&&E.notation(last),
      actions:g.legal.map(m=>step(E.notation(m),m.path[0],m.path.at(-1),()=>{last=m;g=E.next(g,m)},m.path)),
      auto:()=>{last=E.choose(g,0);g=E.next(g,last)},
      ...(g.winner&&outcome(g.winner==='draw'?-1:g.winner==='r'?0:1))};
  }};
});
register('gomoku','黑先白后，轮流点空交叉点落子。横、竖或斜向率先连成五子获胜。「五连及以上」长连也赢，「正好五连」六子以上连线不算胜。棋盘落满仍无人获胜则和棋。开启首手交换时，黑方落第一子后，第二位玩家先选「保持白方」或「交换执色」，再由持白方落子。',{
  n:choice('棋盘',[15,'15 路'],[9,'9 路']),exact:choice('获胜规则',[false,'五连及以上'],[true,'正好五连']),
  swap:choice('首手交换',[false,'关闭'],[true,'开启'])
},(E,opts)=>{
  const g=E.create({kind:'pair',...opts});
  return {frame(){
    const black=g.decision?1:0,turn=(E.turn(g)-1)^black,waiting=E.pending(g);
    const board=grid('go',g.n,g.n,squares(g.board,g.n,()=>'●',p=>p-1),null,g.result?.line||g.moves.slice(-1));
    return {turn,status:waiting?'白方可选择交换执色':`第 ${g.moves.length+1} 手 · ${opts.exact?'正好五连':'五连及以上'}`,
      details:black?['白方','黑方']:['黑方','白方'],board,
      actions:waiting?[button('保持白方',()=>E.decide(g,false)),button('交换执色',()=>E.decide(g,true))]:
        g.board.flatMap((_,i)=>E.legal(g,i)?[step(E.coord(i,g.n),null,i,()=>E.play(g,i))]:[]),
      auto:()=>waiting?E.decide(g,false):E.play(g,E.choose(g,0)),
      ...(g.result&&outcome(g.result.winner?(g.result.winner-1)^black:-1))};
  }};
});
register('weiqi','黑先白后，点空交叉点落子。上下左右相连的子共享邻接空点，称为气。围尽对方最后一气即可提子，不得自杀或重现此前的盘面。双方连续「停一手」进入数子，点棋块标记死子，改动后需重新确认，也可恢复对弈。双方确认后移除死子，盘上活子加围住的空点，白方再加 7.5 子，多者胜。',{
  n:choice('棋盘',[9,'9 路'],[13,'13 路'],[19,'19 路'])
},(E,{n})=>{
  const g=E.create(n,0);
  let confirm=-1;
  return {frame(){
    const count=g.phase!=='play',turn=confirm<0?g.turn-1:1-confirm,score=count&&E.score(g);
    const board=grid('go',n,n,squares(g.board,n,()=>'●',p=>p-1),null,[g.last]);
    for(const i of g.dead)board.cells[i][3]='×';
    const actions=[];
    if(count){
      actions.push(button('确认数子',()=>{if(confirm===-1)confirm=turn;else E.finish(g)}),
        button('恢复对弈',()=>{confirm=-1;E.resume(g)}));
      g.board.forEach((p,i)=>{if(p)actions.push(step('标记死子',null,i,()=>{E.mark(g,i);confirm=-1}))});
    }else{
      actions.push(button('停一手',()=>E.play(g,E.PASS)));
      g.board.forEach((p,i)=>{if(!p&&!E.attempt(g,i).error)actions.push(step(E.coordinate(n,i),null,i,()=>E.play(g,i)))});
    }
    return {turn,status:count?'数子 · 可标记死子或确认结果':`第 ${g.moves.length+1} 手 · 白贴 ${E.KOMI} 子`,
      details:['黑方 · 提 '+g.taken[1],'白方 · 提 '+g.taken[2]],board,actions,
      table:count?`黑 ${score.black} · 白 ${score.white}`:g.passes?'对方停了一手':'',
      auto:()=>count?actions[0].run():E.play(g,g.passes||g.moves.length>n*n?E.PASS:E.suggest(g).point),
      ...(g.phase==='done'&&outcome(g.winner-1))};
  }};
});
register('morris','双方各有九子。先轮流布子，再沿线移动。连成一排可取对方一子，剩三子可飞。对手不足三子或无法行动即胜。',{},E=>{
  let g=E.initial(),last;
  return {frame(){
    const cells=E.points.map(([x,y],i)=>[i,x,y,g.board[i]?'●':'',g.board[i]-1]);
    const links=E.links.flatMap((list,i)=>list.filter(j=>j>i).map(j=>[i,j]));
    const actions=E.legal(g).map(([a,b])=>step(E.names[b],a<0?null:a,b,()=>{last=[a,b];g=E.step(g,[a,b])}));
    return {turn:g.turn-1,status:({drop:'放置棋子',take:'连成一排 · 取走对方一子',fly:'飞行阶段',move:'沿线移动'})[E.phase(g)],
      details:['白方 · 待落 '+g.stock[1],'红方 · 待落 '+g.stock[2]],board:grid('morris',7,7,cells,links,last),
      actions,auto:()=>{g=E.step(g,E.choose(g,0))},...(g.result&&outcome(g.result.winner-1,g.result.reason))};
  }};
});
register('oware','点己方坑播种。最后一粒落在对手一侧且凑成两粒或三粒，可连续往回收取。不能饿死对方，先收满 25 粒获胜。',{},E=>{
  let g=E.start(),last;
  function sow(i){last=E.play(g,i);g=last.state}
  return {frame(){
    const cells=g.p.map((n,i)=>[i,i<6?i:11-i,i<6?1:0,String(n),i<6?0:1]);
    return {turn:g.turn,status:'选坑播种 · 先收满 25 粒',details:['下方','上方'],scores:g.score,
      board:grid('oware',6,2,cells,null,last?.route),table:last&&`上手收取 ${last.gain} 粒`,
      actions:E.legal(g).map(i=>step('播种 '+g.p[i]+' 粒',null,i,()=>sow(i))),
      auto:()=>sow(E.choose(g,1)),...(g.end&&outcome(g.score[0]===g.score[1]?-1:g.score[0]>g.score[1]?0:1,g.end))};
  }};
});
register('dots','点两点之间的空线。补齐方格第四边得一分并继续，所有边画完时得分高者赢。',{
  size:choice('方格数',[3,'3 × 3'],[4,'4 × 4'],[5,'5 × 5'])
},(E,{size})=>{
  const g=E.create({...E.quick,mode:'local',w:size,h:size});
  return {frame(){
    const cells=g.edges.map(({x,y,v},i)=>[i,2*x+Number(!v),2*y+Number(v),v?'│':'─',g.lines[i]-1]);
    for(let y=0;y<=size;y++)for(let x=0;x<=size;x++)cells.push([cells.length,x*2,y*2,'•',-1]);
    g.owners.forEach((p,i)=>{if(p)cells.push([cells.length,2*(i%size)+1,2*Math.floor(i/size)+1,'■',p-1])});
    return {turn:g.turn-1,status:`还剩 ${g.left} 条边`,details:['红方','蓝方'],scores:g.scores.slice(1,3),
      board:grid('dots',size*2+1,size*2+1,cells,null,g.history.slice(-1)),
      actions:E.free(g).map(i=>step('画线',null,i,()=>E.move(g,i))),
      auto:()=>E.move(g,E.choose(g).i),...(!g.left&&outcome(E.outcome(g)-1))};
  }};
});
register('nim','每次只从一堆取石，至少一枚。点某堆的第几枚就从这堆取几枚。房主可以选择取到最后一枚赢或输。',{
  misere:choice('最后一枚',[false,'取到赢'],[true,'取到输']),count:choice('石堆',[0,'经典 3 / 5 / 7'],[4,'随机四堆'],[6,'随机六堆'])
},(E,{misere,count})=>{
  let g=E.quick(3,misere,0,count);
  return {frame(){
    const moves=E.choices(g.heaps,misere);
    const cells=moves.map(({row,take},i)=>[i,take-1,row,String(take),row%2]);
    const best=moves.findIndex(m=>m.best);
    return {turn:g.turn,status:misere?'取到最后一枚输':'取到最后一枚赢',details:['先手','后手'],
      board:grid('nim',Math.max(...g.initial),g.heaps.length,cells),hint:Math.max(best,0),
      actions:moves.map(({row,take},i)=>step(`第 ${row+1} 堆取 ${take} 枚`,null,i,()=>{g=E.play(g,row,take)})),
      ...(g.winner!==null&&outcome(g.winner))};
  }};
});
register('anqi','民间翻翻棋、台湾暗棋点暗子首翻定色，之后可翻子，或点己方明子再选落点。除炮外沿横竖走一格，按将、士、象、车、马、炮、兵从大到小吃同级或低级，兵能吃将、将不能吃兵。炮隔一子吃，民间炮不能空走，可打暗子，误中己方也损子。台湾炮可空走一格，只吃明敌。吃光或困住对方即胜。粤式揭棋红先，暗子按原位身份走第一步后揭晓，将死或困毙对手获胜。',{
  mode:choice('棋桌',['folk','民间翻翻棋'],['taiwan','台湾暗棋'],['yue','粤式揭棋'])
},(E,{mode})=>{
  const g=E.newGame(mode),s=g.s,w=E.width(s);
  return {frame(){
    const last=s.log[0],colors=['红方','黑方'];
    const cells=squares(s.board,w,p=>p===8?'暗':(E.dark(p)?'暗':'')+E.face(p),p=>p===8?-1:side(p));
    return {turn:E.seat(s),status:`${E.tables[mode].name} · 第 ${s.ply+1} 手`,
      details:s.firstColor?(s.firstColor===1?colors:colors.reverse()):['待定色','待定色'],
      board:grid('anqi',w,s.board.length/w,cells,null,last&&[last.from,last.to]),table:last?.text,
      actions:E.legal(s).map(m=>step((m.from===m.to?'翻 ':'走到 ')+E.coord(s,m.to),m.from===m.to?null:m.from,m.to,()=>E.play(g,m))),
      auto:()=>E.play(g,require('./public/anqi/brain.js').suggest(s)),...(s.result&&outcome(E.outcome(s),s.result.reason))};
  }};
});
register('douqi',squaresHelp+'鼠可游泳并吃象，狮虎可跳河。占领敌穴或吃光敌兽获胜，快局先吃三兽也可取胜。',{
  table:choice('棋桌',['taipei','台北教学'],['leiden','莱顿选例'],['delta','水乡自定']),
  format:choice('赛制',['classic','完整一局'],['quick','三猎快局'])
},(E,{table,format})=>{
  const g=E.start(format,E.rules(table));
  return {frame(){
    const last=g.log.at(-1);
    const cells=squares(g.board,7,p=>E.names[Math.abs(p)]);
    for(const c of cells)c[5]=E.river(c[0])?'river':E.trap(c[0])?'trap':[3,59].includes(c[0])?'den':'';
    return {turn:side(g.side),status:`${E.formats[format]} · 第 ${g.log.length+1} 手`,
      board:grid('douqi',7,9,cells,null,last&&[last.from,last.to]),
      details:['红方 · 下方','蓝方 · 上方'],scores:[1,-1].map(i=>E.tally(g.board,i,g.r).count),
      actions:E.legal(g).map(m=>step(E.coord(m.from)+' → '+E.coord(m.to),m.from,m.to,()=>E.play(g,m.from,m.to))),
      auto:()=>{const m=require('./public/douqi/mind.js').choose(g,0);E.play(g,m.from,m.to)},
      ...(g.result&&outcome(side(g.result.who),g.result.reason))};
  }};
});
register('tiaoqi',squaresHelp+'可以单步或连跳，点最终落点即可走完整条路线。先把本色棋子全部移到对面的星角获胜。五人时由电脑补第六席。',{
  fill:choice('参赛人数',...fill[1],[6,'电脑补至 6 人']),
  mode:choice('赛制',['quick','三子快局'],['single','十子对局']),
  table:choice('跳法',['bay','等距跳'],['near','只跳邻子'])
},(E,{mode,table},count,humans)=>{
  const g=E.create({mode,table,count,humans});
  return {frame(){
    const cells=E.holes.map(({x,y,c},i)=>[i,x+6,y+7,g.board[i]<0?'':'●',g.board[i],c<0?'':'camp'+c]);
    const paths=E.moves(g);
    return {turn:g.seats.indexOf(g.turn),status:E.tables[table].name+' · '+g.size+' 子',
      details:g.seats.map(c=>['红','蓝','绿','金','紫','青'][c]+'方 · 入营 '+E.inside(g,c)+'/'+g.size),
      board:grid('tiaoqi',13,15,cells,null,g.history.at(-1)?.path),
      actions:paths.map(p=>step(E.code(p[0])+' → '+E.code(p.at(-1)),p[0],p.at(-1),()=>E.play(g,p),p)),
      auto:()=>E.play(g,E.choose(g)),...(g.end&&outcome(g.seats.indexOf(g.end.winner),g.end.reason))};
  }};
},{max:6,seats:(o,n)=>seats(o,n)===5?6:seats(o,n)});
register('junqi',squaresHelp+'自动布阵，夺取敌方军旗。翻棋连续两次翻出同色后定阵营。三人以上自动开四国局，1、3 号位对 2、4 号位。',{
  mode:choice('棋桌',['dark','两国暗棋'],['open','两国明棋'],['flip','两国翻棋'],['four','四国军棋']),
  fast:choice('赛程',[false,'标准局'],[true,'快局'])
},(E,{mode,fast},count)=>{
  const g=E.create({mode:count>2?'four':mode,fast});
  if(g.setup)E.ready(g);
  const {w,h,nodes,edges}=E.map(g),links=edges.map(e=>[e.a,e.b,e.track]);
  return {frame(){
    const won=g.result?.winner,winSeat=g.seats.findIndex(c=>c===won);
    return {turn:g.turn,status:E.modes[g.mode]+' · 第 '+(g.ply+1)+' 手',table:g.log[0],
      details:g.seats.map(c=>c<0?'待定色':E.colors[c]+'军'+(g.active[c]?'':' · 已出局')),
      view(me){
        const visible=E.view(g,me).board;
        const cells=nodes.map(({id,x,y,camp,hq})=>{
          const p=visible[id];
          return [id,x,y,p?E.ranks[p.rank]||'暗':'',p?.side??-1,camp?'camp':hq?'hq':''];
        });
        return {board:grid('junqi',w,h,cells,links,g.last&&[g.last.from,g.last.to])};
      },
      actions:E.actions(g).map(m=>step((m[0]<0?'翻 ':'走到 ')+nodes[m[1]].label,m[0]<0?null:m[0],m[1],()=>E.play(g,m))),
      auto:()=>E.play(g,require('./public/junqi/brain.js').choose(E.view(g))),
      ...(g.result&&(count===4&&won>=0?{finish:(won?'青紫':'赤金')+'联队获胜 · '+g.result.reason}:outcome(won<0?-1:winSeat,g.result.reason)))};
  }};
},{max:4,seats:({mode},n)=>mode==='four'||n>=3?4:2});
register('ur','掷四枚四面骰，按亮面数移动。各自外道从营地向左走，中央共用道向右，最后回外道出场。花格连掷，中间花格安全。精确走到终点，全员出场获胜。',{
  size:choice('棋子数',[3,'三子快局'],[7,'七子正局'])
},(E,{size})=>{
  const g=E.game('duo',1,0,size);
  return {frame(){
    const cells=[];
    for(let s=0;s<2;s++)for(let p=0;p<=15;p++){
      if(s&&E.shared(p))continue;
      const n=E.count(g,s,p),other=E.shared(p)&&E.count(g,1,p);
      const x=p<5?4-p:p<=12?p-5:p===15?5:20-p;
      cells.push([s*16+p,x,E.shared(p)?1:s?0:2,n||other?String(n||other):p===0?'营':p===15?'终':String(p),
        n?s:other?1:-1,E.flower(g,p)?'flower':'']);
    }
    const actions=[],moving=g.phase==='move';
    if(g.phase==='roll')actions.push(button('掷骰子',()=>E.act(g,randomInt(16))));
    if(moving){
      for(const m of E.moves(g))actions.push(button(E.describe(m),()=>E.act(g,16+m.from)));
      if(!actions.length)actions.push(button('无路可走 · 停步',()=>E.act(g,31)));
    }
    return {turn:g.side,status:moving?`掷出 ${E.bitCount(g.mask)} 点`:'四骰竞走 · 花格连掷',
      details:['贝母 · 下方','青金 · 上方'],scores:[0,1].map(i=>E.count(g,i,15)+'/'+size),table:g.log[0],
      board:grid('ur',8,3,cells),actions,auto:()=>moving?E.act(g,E.choose(g)):actions[0].run(),
      ...(g.phase==='done'&&outcome(g.results.at(-1).win))};
  }};
});
register('tavli','白方从 24 走向 1，黑方反向。点棋子和落点或选择右侧走法。被击中的棋子必须先从中栏返回。全部进入内场后可收子，收完 15 子胜出。',{
  mode:choice('赛制',['sprint','短局冲刺'],['classic','经典单局'],['match','五分赛'])
},(E,{mode})=>{
  const g=E.create(mode,0);
  const move=m=>{E.move(g,m);if(!E.options(g).length)E.commit(g)};
  return {frame(){
    const cells=g.board.cells.slice(1).map((v,j)=>[j+1,j<12?11-j:j-12,j<12?1:0,v?String(Math.abs(v)):'',side(v),'',j+1]);
    const actions=[],turn=g.phase==='offer'?1-g.turn:g.turn;
    if(g.phase==='start'||g.phase==='roll'){
      actions.push(button(g.phase==='start'?'掷骰定先手':'掷骰子',()=>{while(!E.roll(g)){} }));
      if(E.canDouble(g))actions.push(button('提倍',()=>E.offer(g)));
    }else if(g.phase==='offer'){
      actions.push(button('接受加倍',()=>E.answer(g,true)),button('放弃本局',()=>E.answer(g,false)));
    }else if(g.phase==='move'){
      for(const m of E.options(g))actions.push(step(`${m.from===25?'中栏':m.from} → ${m.to||'收子'} · ${m.d} 点`,m.from,m.to,()=>move(m)));
      if(!actions.length)actions.push(button('无路可走 · 停步',()=>E.commit(g)));
    }else if(Math.max(...g.score)<g.goal)actions.push(button('下一局',()=>E.next(g)));
    return {turn,status:`第 ${g.round} 局 · ${g.cube} 倍`+(g.dice.length?' · 剩余 '+E.remaining(g).join('、')+' 点':''),
      scores:g.score,details:[0,1].map(i=>(i?'黑':'白')+'方 · 收子 '+g.board.off[i]+' · 中栏 '+g.board.bar[i]),
      board:grid('tavli',12,2,cells),actions,auto:()=>g.phase==='move'&&E.options(g).length?move(E.choose(g,0)):actions[0].run(),
      ...(!actions.length&&outcome(g.result.winner))};
  }};
});
module.exports=games;
