'use strict';
const {button,choice,seat}=require('./online-utils.cjs');
const {cardGame,selection,tips,handTable,result,teams,teamScores}=require('./online-card-utils.cjs');
const games={};
const suits='♠♥♣♦';
const faceOf={
  doudizhu:e=>c=>(e.rank(c)<16?suits[c%4]:'')+e.labels[e.rank(c)],
  guandan:e=>e.name,shangyou:e=>e.label,chudi:e=>e.label,
  zhengfen:e=>c=>(c>=52?'':suits[e.suit(c)])+e.ranks[e.rank(c)],
  qianfen:e=>e.label,shuangkou:e=>e.face,pdk:e=>e.face,
  paoyao:e=>c=>e.ranks[e.rank(c)]+(e.rank(c)>12?'王':suits[e.suit(c)]),
  wsk:e=>c=>e.ranks[e.rank(c)]+(e.rank(c)>12?'王':e.suits[e.suit(c)])
};
function finish(id,s){
  const r=s.result,n=s.hands.length;
  switch(id){
    case 'doudizhu':if(r)return result(r.delta,r.landlordWins?s.land:s.hands.flatMap((_,i)=>i===s.land?[]:[i]),
      (r.landlordWins?'地主胜':'农民胜')+(r.spring?' · '+r.spring:''));break;
    case 'shangyou':if(s.stage==='end')return result(s.totals,s.places[0]);break;
    case 'zhengfen':if(r)return result(r.score,r.winners);break;
    case 'qianfen':if(s.phase!=='play')return result(s.scores);break;
    case 'wsk':if(r)return result(teamScores(n,r.gain),teams(n,r.win));break;
    case 'paoyao':if(r)return result(teamScores(n,s.score),teams(n,r.winner));break;
    case 'shuangkou':if(r)return result(r.delta);break;
    case 'guandan':if(r)return result(teamScores(n,r.after),teams(n,r.team));break;
    case 'chudi':if(s.winner!==null)return result(s.bill.map(b=>b.points),s.winner);break;
    case 'pdk':if(r)return result(r.delta,r.winner);break;
  }
}
function driver(id,e,s){
  const face=faceOf[id](e),paired=['shuangkou','guandan','paoyao','wsk'].includes(id)||id==='shangyou'&&s.mode==='hai';
  let last='',variants;
  function play(cards){
    if(!Array.isArray(cards))throw Error('请重新选牌');
    if(id==='doudizhu'||id==='guandan'){
      const landlord=id==='doudizhu';
      if(!cards.length)return landlord?e.step(s,'过'):e.act(s,[]);
      const choices=landlord?e.moves(cards,s,true):e.choices(s,cards);
      if(!choices.length)return false;
      const use=m=>landlord?e.step(s,e.action(m)):e.act(s,cards,m.kind,m.main);
      if(choices.length===1)return use(choices[0]);
      variants=choices.map(m=>button(landlord?`${m.type} · ${m.as.map(r=>e.labels[r]).join(' ')}`:e.title(m),
        ()=>{use(m);variants=null}));
      return;
    }
    return (e.play||e.act)(s,cards);
  }
  return {frame(){
    const end=finish(id,s),turn=s.turn,hands=s.hands.map(h=>h.slice().sort((a,b)=>e.rank?e.rank(a)-e.rank(b)||a-b:a-b));
    const top=id==='shuangkou'?s.table:s.top||s.target;
    const pot=Number.isFinite(s.pot)?s.pot:id==='zhengfen'?e.sum(s.pot):null;
    const f=handTable(hands,turn,face,(top?'跟牌':'自由领出')+(pot!=null?' · 桌面 '+pot+' 分':''),{center:[],table:last});
    f.front=s.front?.map(play=>play?.map(face));
    if(paired)f.details=f.details.map((d,i)=>(i%2?'蓝队':'红队')+' · '+d);
    if(id==='doudizhu'){
      if(s.land>=0){
        f.center.push({label:'底牌',cards:s.bottom.map(face)});
        f.details=f.details.map((d,i)=>(i===s.land?'地主':'农民')+' · '+d);
        if(s.open)f.center.push({label:'地主明牌',cards:hands[s.land].map(face)});
      }
      f.status=({bid:'叫分',grab:'抢地主',show:'是否明牌',play:'出牌',end:'本局结束'})[s.phase]+
        ` · 底分 ${s.bid} × ${e.multiplier(s)}`+(s.wild?' · 癞子 '+e.labels[s.wild]:'');
    }
    if(id==='guandan')f.status+=' · 级牌 '+e.pip(s.level)+' · 红桃级牌可代牌';
    if(id==='shangyou'&&s.first)f.status='首手须带 ♠3';
    if(id==='chudi'&&s.must!=null)f.status='首手须带 '+face(s.must);
    if(id==='pdk'&&!s.history.length&&s.rule.first==='spade')f.status='首手须带 ♠3';
    if(top){
      const label=id==='guandan'?e.title(top):id==='zhengfen'?e.label(top):top.name||top.kind||top.type;
      f.center.push({label:[seat(s.owner??s.leader??s.lead??top.seat),label].filter(Boolean).join(' · '),cards:(top.cards||top.ids).map(face)});
    }
    if(end)return {...f,...end,status:'本局结算'};
    const v=e.view(s),hand=hands[turn];
    if(variants){
      f.status='确认所选牌型';
      f.actions=[...variants,button('重新选牌',()=>variants=null)];
      return f;
    }
    if(id==='doudizhu'&&s.phase!=='play'){
      const best=e.ai(v),list=e.choices(v);
      f.actions=list.map(x=>button(x,()=>{e.step(s,x);last=seat(turn)+' · '+x}));
      f.hint=list.indexOf(best);
      return f;
    }
    const use=cards=>{
      if(play(cards)===false)return false;
      last=seat(turn)+(cards.length?' · 出 '+cards.length+' 张':' · 不出');
    };
    if(top&&(id!=='pdk'||e.mayPass(v))&&(id!=='chudi'||!e.check(v,[])))f.actions.push(button('不出',()=>use([])));
    selection(f,hand,use);
    let picks,auto;
    switch(id){
      case 'doudizhu':picks=e.hints(v).map(m=>m.ids);auto=()=>e.step(s,e.ai(v));break;
      case 'guandan':picks=e.suggestions(v);auto=()=>e.bot(s);break;
      case 'shangyou':picks=e.options(v);auto=()=>use(e.bot(v));break;
      case 'zhengfen':picks=e.choices(v);auto=()=>use(e.decide(v));break;
      case 'qianfen':picks=e.legal(v.hand,e.tables[s.table],s.top);auto=()=>use(e.choose(v));break;
      case 'wsk':{const a=e.advise(v);picks=a.moves;auto=()=>use(a.pick);break}
      case 'paoyao':{const a=e.advise(v);picks=a.moves;auto=()=>use(a.pass?[]:picks[0].cards);break}
      case 'shuangkou':picks=e.options(v);auto=()=>use(picks[0].cards);break;
      case 'pdk':picks=e.suggestions(v);auto=()=>use(e.bot(v));break;
      case 'chudi':picks=e.advice(v);auto=()=>use(e.choose(v));break;
    }
    tips(f,hand,face,picks);
    f.auto=()=>{
      if(auto()===false)throw Error('无法出牌');
      if(id==='guandan'||id==='doudizhu')last=seat(turn)+' · '+(hands[turn].length===s.hands[turn].length?'不出':'出牌');
    };
    return f;
  }};
}
function add(id,max,help,modes,start,extra){
  games[id]=cardGame(id,max,help,modes,(e,opts,n)=>driver(id,e,start(e,opts.mode,n)),extra);
}
add('doudizhu',4,'轮流叫分或抢地主，地主取底牌先出，其余人联手。点选手牌后确认出牌，同型同张数压过上家，或出炸弹。双副桌为四人局，第四位好友加入后请选双副桌。',{
  score:'三人叫分',grab:'三人抢地主',wild:'单癞子',wuhan:'武汉赖子',double:'江浙沪双副'
},(e,m)=>e.create(m),{seats:({mode})=>mode==='double'?4:3});
add('guandan',4,'对家组队，先走完争头游。级牌仅次于王，红桃级牌是逢人配。按一副牌的名次结算双方升级数。',{classic:'淮安经典',sport:'竞技桌'},(e,m)=>e.fresh(m));
add('pdk',3,'先走完者胜，按桌规执行首手、有牌必压和报单顶大。选牌后点出牌，提示可轮换合适的组合。',{short:'湖南十五张',classic:'湖南十六张',gate:'关牌桌'},(e,m)=>e.start(m).rounds[0]);
add('chudi',4,'首手带上指定的 3。单张、对子、三条与五张牌组合均可出牌。按地区规则比较花色和顺子，先出完者胜。',{gd:'广东桌',hk:'香港桌',tw:'台湾桌'},(e,m)=>e.start({id:m}));
add('shangyou',6,'同型压过上家，先走完争头游。经典四人、上海三人、大怪路子六人，按所选桌规补位。',{classic:'经典四人',lane:'上海三人',hai:'大怪路子六人'},(e,m)=>e.create(m),
  {seats:({mode})=>({classic:4,lane:3,hai:6})[mode]});
add('zhengfen',6,'按牌型争墩，5、10、K 是分牌。收墩赢得桌分，出完牌后按所选桌规转交末家得分。',{classic:'传统争分',draw:'补牌桌',keep:'留分桌'},(e,m,n)=>e.newGame({table:m,count:n}),
  {seats:(_,n)=>Math.max(3,n)});
add('qianfen',3,'同型压过，也能出炸弹。收墩获得桌分，名次和炸弹按桌规另计。同点手牌逐张点选。',{quick:'两副快桌',river:'长沙湘江',lake:'岳阳洞庭'},(e,m)=>e.start(m));
add('paoyao',4,'对家组队，5、10、K 计分。按所选桌规出龙和炸弹，争头游和桌分。',{river:'松江大三',forest:'林海小三'},(e,m)=>e.start(m));
add('wsk',4,'对家组队，按同型压牌或出炸弹，5、10、K 组成特殊组合。争取收墩和尽早出完。',{gf:'江西广丰',ss:'湖北石首',fz:'福建福州'},(e,m)=>e.start(e.options(m)));
add('shuangkou',4,'对家组队，抢先出完。两位队友包揽前两名就是双扣，百变桌和千变桌另计炸弹星数。',{0:'温州传统',1:'百变双扣',2:'千变双扣'},(e,m)=>e.start(+m));
module.exports=games;
