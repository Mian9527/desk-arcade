'use strict';
const {button,choice,seat,winner}=require('./online-utils.cjs');
const {result}=require('./online-card-utils.cjs');
const two=(canvas,scripts,help,options,create)=>({max:2,kind:'sport',canvas,
  scripts:['engine.js',...scripts,'/online-sports.js'],help,options,create});
const games={};
games.darts=two([600,600],['board.js'],'每回合三镖。移动准星，按住蓄力，在绿区松手。剩余分数必须正好用双倍区或内牛收尾，爆镖退回本轮开始分数。',{
  points:choice('起始分',[301,'301 分'],[501,'501 分'])
},({points})=>{
  const e=require('./public/darts/engine.js'),g=e.create('match',{points,vs:'local'});
  let last;
  function dart(p){
    if(!e.dart(g,p))throw Error('请重新瞄准');
    const h=e.hit(p);
    last=seat(g.player)+' · '+h.code+' · '+(g.bust?'爆镖':h.score+' 分');
    if(g.phase==='turn')e.next(g);
  }
  return {frame(){
    const end=g.phase==='end',goal=!end&&e.point(e.plan(g)[0]);
    return {turn:g.player,scores:g.left,details:g.throws.map(n=>n+' 镖'),
      board:{kind:'darts',g},status:`${points} 分 · 第 ${g.turn} 轮 · 本轮 ${g.shots.length} 镖`,
      table:last,prompt:'移动准星，按住靶面蓄力，绿区松手。',
      answer:({x,y,ms})=>{
        if(![x,y,ms].every(Number.isFinite)||Math.abs(x)>240||Math.abs(y)>240||ms<0||ms>10000)throw Error('请重新瞄准');
        dart(e.throwPoint({x,y},Date.now(),ms));
      },
      actions:[button('向当前目标投镖',()=>dart(e.throwPoint(goal,Date.now(),680)))],
      auto:()=>dart(goal),...(end&&{finish:winner(g.player),winner:g.player})};
  }};
});
games.tenpin=two([960,800],[],'调整站位、准星、旋转和力度，预览球路后投球。十格计分，全中和补中会把后续投球计入本格。',{
  oil:choice('油型',[1,'蓝湾中油'],[0,'蜂蜜短油'],[2,'冰川长油'],[3,'双翼干边'])
},({oil})=>{
  const e=require('./public/tenpin/engine.js'),g=e.fresh('duo',0,oil);
  let last,shot;
  function roll(a){
    const rack=g.rack,wear=e.wear(g);
    const {left,gutter}=e.simulate(rack,oil,a,false,wear),i=g.turn;
    const n=e.roll(g,left);
    last=seat(i)+' · '+(gutter?'落沟':n===10?'全中！':'击倒 '+n+' 瓶');
    shot={a,rack,wear};
  }
  return {frame(){
    const scores=g.fs.map(v=>e.score(v).total);
    return {turn:g.turn,status:`${e.oils[oil]} · 余 ${e.count(g.rack)} 瓶`,scores,table:last,
      details:g.fs.map(fs=>fs.map((f,i)=>e.marks(f,i)).join('　')),delay:1450,
      board:{kind:'tenpin',rack:g.rack,oil,wear:e.wear(g),shot},
      fields:[['start','站位',-4,4,0,1],['aim','准星',-4,4,0,.5],['spin','旋转',-4,4,0,1],['power','力度',1,3,2,1]],
      actions:[button('投球',(_,v)=>roll([v.start,v.aim,v.spin,v.power]))],auto:()=>roll(e.cpu(g)),
      ...(g.done&&result(scores))};
  }};
});
games.pool=two([2240,1240],['table.js'],'点球台瞄准，微调角度、力度与击球点。犯规后对手可自由摆放白球。先清完己方球，再合法击进黑八。',{},()=>{
  const e=require('./public/pool/engine.js');
  let g=e.create('duo'),motion;
  function shoot(input){
    const original=g;
    if(input.c&&g.hand&&!e.place(g,0,input.c.x,input.c.y))throw Error('白球不能放在这里');
    g=e.settle(g,e.simulate(g,input));motion={balls:original.balls,t:g.t,input};
  }
  return {frame(){
    const over=g.winner!==-1,plan=over?{}:e.hint(g);
    const {balls,t,hand,breaking}=g;
    const actions=[button('击球',(_,v)=>shoot({a:v.angle*Math.PI/180,p:v.power/100,x:v.x,y:v.y}))];
    const fields=[['angle','角度',-180,180,plan.a*180/Math.PI,.1],['power','力度',4,100,Math.round(plan.p*100),1],
      ['x','左右塞',-1,1,0,.1],['y','高低杆',-1,1,0,.1]];
    if(hand){
      const cue=e.get(balls,0);
      fields.push(['px','摆球横向',12,988,cue.x,.5],['py','摆球纵向',12,488,cue.y,.5]);
      actions.push(button('摆放白球',(_,v)=>{
        if(!e.place(g,0,v.px,v.py))throw Error('白球不能放在这里');
        motion=null;
      }));
    }
    return {turn:g.turn,status:`第 ${g.shots+1} 杆${hand?' · 自由球':''}`,table:g.reason,
      details:g.groups.map(i=>['未分组','全色球','花色球'][i]),scores:g.score,
      board:{kind:'pool',g:{balls,t,hand,breaking,groups:g.groups,turn:g.turn},motion},delay:1650,
      prompt:'点球台瞄准，调好力度后击球。',fields,actions,auto:()=>shoot(e.bot(g)),
      ...(over&&{finish:winner(g.winner)+' · '+g.reason,winner:g.winner})};
  }};
});
games.golf={...two([1000,620],['view.js'],'点球场选择目标，自动匹配球杆，也可调方向和力度。近旗赛三洞各打一杆，累计离旗距离最少者胜。巡回赛按十八洞总杆数排名。',{
  mode:choice('赛制',['near','三洞近旗赛'],['tour','十八洞巡回赛']),
  route:choice('路线',[0,'海湾线'],[1,'群岛线'])
},({mode,route},n)=>{
  const e=require('./public/golf/engine.js'),g=e.create(mode,['','','two','three','four'][n],route);
  let last;
  function shot(aim){
    const i=g.turn,a=e.play(g,aim,0);
    last=seat(i)+' · '+(a.sunk?'进洞':a.wet?'落水':`离旗 ${a.distance.toFixed(1)} 米`);
  }
  return {frame(){
    const c=e.course(g),p=g.players[g.turn].pos,a=e.suggest(c,p),r=e.ranges(c,p);
    const scores=g.players.map(e.total),lo=Math.min(...scores);
    return {turn:g.turn,status:`第 ${g.hole+1} 洞 · ${c.name} · ${mode==='near'?'离旗距离（米）':'标准杆 '+c.par}`,
      details:g.players.map(p=>p.card.length+' 洞完成 · 本洞 '+p.strokes+' 杆'),table:last,scores,
      board:{kind:'golf',g},prompt:'点场地选落点，或用滑块微调。',
      fields:[['dir','方向',-180,180,a.dir*180/Math.PI,.1],['power','力度 %',.5,100,100*a.power,.1],
        ['club','球杆编号',1,6,a.club+1,1]],
      actions:[button('挥杆',(_,v)=>{
        if(!r[v.club-1])throw Error('当前球位不能使用这支球杆');
        shot({dir:v.dir*Math.PI/180,club:v.club-1,power:v.power/100});
      })],auto:()=>shot(e.computer(c,p)),...(g.done&&result(scores,scores.flatMap((x,i)=>x===lo?[i]:[])))};
  }};
}),max:4,seats:(_,n)=>Math.max(2,n)};
games.curling=two([1100,570],['tour.js','tactics.js','rink.js'],'点冰面选落点，调整方向、力量、旋转和扫冰时长。每局每队四壶，较对手更靠近圆心的壶得分。三局后平分加赛。',{
  ice:choice('冰面',[0,'标准冰'],[1,'镜面冰'],[2,'雪粒冰'])
},({ice})=>{
  const e=require('./public/curling/engine.js'),g=e.create('local',{ice});
  let last;
  function play(a){
    e.play(g,a);
    if(g.phase==='end'){
      const r=g.history.at(-1);
      last=`第 ${g.history.length} 局 · `+(r.team<0?'平局':seat(r.team)+' 得 '+r.points+' 分');
      e.advance(g,0);
    }
  }
  return {frame(){
    const {reads,log,table,replay,...state}=g;
    return {turn:e.turn(g),status:`第 ${g.history.length+Number(g.phase==='aim')} 局 · 第 ${Math.min(g.throw+1,8)} 壶`,
      table:last,scores:g.totals,details:['红队','蓝队'],board:{kind:'curling',g:state},
      fields:[['aim','瞄准',-3.5,3.5,g.aim.aim,.01],['power','力量',26,100,g.aim.power,.1],
        ['spin','旋转',-2,2,g.aim.spin,1],['brush','扫冰秒数',0,8,0,.1]],
      actions:[button('投壶',(_,v)=>play(v))],auto:()=>play(e.bot(g)),...(g.phase==='done'&&result(g.totals,g.winner))};
  }};
});
module.exports=games;
