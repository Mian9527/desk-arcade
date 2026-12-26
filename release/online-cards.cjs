'use strict';
const {button,choice,seat}=require('./online-utils.cjs');
const {cardGame,selection,tips,handTable,publicTable,topPlay,result,teams,teamScores}=require('./online-card-utils.cjs');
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
// Match the in-progress scoreboard of each game. Team levels are not points,
// and neither an undealt stock nor a face-down kitty belongs to a seat.
function points(id,e,s){
  if(id==='zhengfen')return s.taken.map(a=>e.sum(a));
  if(id==='qianfen')return s.captures;
  if(id==='paoyao')return teamScores(s.hands.length,s.score);
  if(id==='wsk')return s.bank;
  if(id==='shangyou')return s.totals;
  if(id==='doudizhu'||id==='shuangkou')return s.scores;
}
function mark(id,e,s,c){
  if(id==='doudizhu'&&s.wild&&e.rank(c)===s.wild)return '赖';
  if(id==='guandan'&&e.rank(c)===s.level)return e.wild(c,s.level)?'配':'级';
  if(id==='shangyou'&&s.mode==='hai'&&e.rank(c)===s.level)return '级';
  if(id==='shuangkou'&&e.rank(c)>=e.tables[s.mode].wild)return '变';
  return '';
}
function finish(id,s){
  const r=s.result,n=s.hands.length;
  switch(id){
    case 'doudizhu':if(r)return result(r.delta,r.landlordWins?s.land:s.hands.flatMap((_,i)=>i===s.land?[]:[i]),
      (r.landlordWins?'地主胜':'农民胜')+(r.spring?' · '+r.spring:''));break;
    case 'shangyou':
      if(s.stage!=='end')break;
      if(s.mode==='hai'){
        const [boat,tide]=s.totals;
        return result(s.totals,undefined,boat===tide?'并列第一 · 舟队、潮队':boat>tide?'舟队胜出':'潮队胜出');
      }
      return result(s.totals,s.places[0]);
    case 'zhengfen':if(r)return result(r.score,r.winners);break;
    case 'qianfen':if(s.phase!=='play')return result(s.scores,s.history.at(-1).standings[0]);break;
    case 'wsk':if(r)return result(teamScores(n,r.gain),teams(n,r.win));break;
    case 'paoyao':if(r)return result(teamScores(n,s.score),teams(n,r.winner));break;
    case 'shuangkou':if(r)return result(r.delta,undefined,seat(s.order[0])+'头游 · '+r.type);break;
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
        ()=>{const i=s.turn;use(m);variants=null;last=seat(i)+' · 出 '+cards.length+' 张'}));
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
    f.scores=points(id,e,s)?.slice();
    if(id==='zhengfen'&&s.stock.length)f.status+=' · 余牌 '+s.stock.length+' 张';
    if(id==='qianfen'&&s.bottom.length)f.status+=' · 留底 '+s.bottom.length+' 张';
    if(paired){
      const sides=id==='shangyou'?['舟队','潮队']:['红队','蓝队'];
      f.details=f.details.map((d,i)=>sides[i%2]+' · '+d);
    }
    if(id==='guandan')f.details=f.details.map((d,i)=>d+' · '+e.pip(s.levels[i%2])+' 级');
    if(id==='qianfen')f.details=f.details.map((d,i)=>d+' · 炸分 '+s.bombs[i]);
    if(id==='shuangkou')f.details=f.details.map((d,i)=>{
      const place=['头游','二游','三游','末游'][s.order.indexOf(i)]||(end?'同负':'');
      return place?d+' · '+place:d;
    });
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
    if(id==='shangyou'&&s.mode==='hai')f.status+=' · 级牌 '+e.face(s.level);
    if(id==='shuangkou'&&s.mode)f.status+=' · '+e.tables[s.mode].tag;
    if(id==='chudi'&&s.must!=null)f.status='首手须带 '+face(s.must);
    if(id==='pdk'&&!s.history.length&&s.rule.first==='spade')f.status='首手须带 ♠3';
    if(top){
      let label=id==='guandan'?e.title(top):id==='zhengfen'?e.label(top):id==='shuangkou'?e.describe(top):top.name||top.kind||top.type;
      if(id==='doudizhu'&&s.wild){
        const as=top.as.filter((r,i)=>r!==e.rank(top.ids[i]));
        if(as.length)label+=' · 赖作 '+as.map(r=>e.labels[r]).join(' ');
      }
      f.center.push(topPlay(f.front,s.owner??s.leader??s.lead??top.seat,label,(top.cards||top.ids).map(face)));
    }
    f.view=me=>{
      const marks=hands[me].map(c=>mark(id,e,s,c));
      return {hand:hands[me].map(face),marks:marks.some(Boolean)?marks:undefined};
    };
    publicTable(f,hands,id==='chudi'&&end?{scoreUnit:'罚分'}:undefined);
    if(id==='paoyao'&&end){
      // Network tables deal a single game. Only the engine awards stars.
      const table=f.view,{winner,award}=s.result;
      f.view=me=>{
        const v=table(me);
        v.benches.forEach((b,i)=>{
          b.scoreUnit='抓分';
          b.starGain=i%2===winner?award:0;
        });
        return v;
      };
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
      if(variants)return;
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
add('doudizhu',4,
  '按提示叫分或抢地主。地主收底牌，选明牌或暗打后先出。地主先出完则地主胜，任一农民先出完则农民方胜。'+
  '【出牌】点选手牌后点「出牌」，有多种牌型时再选一种确认。普通牌同型同张数比主点。炸弹压普通牌，火箭最大。跟牌可点「不出」，其余人都过后重新领出。'+
  '【计分】底分乘倍数为每位农民的输赢，地主承担合计。明牌翻倍。地主胜且农民都没出过牌叫春天，农民胜且地主只出过一手叫反春，均再翻倍。'+
  '三人叫分从 1 到 3 分，三人抢地主每抢一次翻倍，首叫者被抢后可回抢。这两桌炸弹和火箭都翻倍。'+
  '【单癞子】随机定癞，单出算本点。软炸翻倍，硬炸、纯癞炸和火箭乘四。武汉赖子持双王必叫 3 分，赖不能独出，出牌后只剩赖子的一方立即判负。硬炸乘四，软炸和火箭翻倍，炸弹倍率最多 64 倍。'+
  '【江浙沪双副】四人局，每人 25 张，留底八张，禁带单和四带。六张及以上的炸弹和四王火箭才翻倍。',{
  score:'三人叫分',grab:'三人抢地主',wild:'单癞子',wuhan:'武汉赖子',double:'江浙沪双副'
},(e,m)=>e.create(m),{seats:({mode})=>mode==='double'?4:3});
add('guandan',4,
  '四人对家组队，每人 27 张。淮安经典和竞技桌联机都打一副，从 2 级开始。点选手牌后点「出牌」。有多种牌型时再选一种确认。领出不能过，跟牌可点「不出」。'+
  '【压牌】单、对、三张、三带对、五张顺子、三连对、两组三张的钢板须同型压过。级牌仅次于王，连牌仍按原点数。红桃级牌可代普通牌，不能代王。'+
  '同点四张起炸，炸弹压普通牌，张数多的优先，同张数比点数。同花顺压四张和五张炸，六张及以上的炸弹能压同花顺。四王炸最大。'+
  '【升级】其他人都不出，最后出牌者领出，已走完则由搭档接风。先出完的是头游，头游队胜。搭档获第二、第三、第四名，本队分别升 3、2、1 级。结算显示双方级数。',{classic:'淮安经典',sport:'竞技桌'},(e,m)=>e.fresh(m));
add('pdk',3,
  '三人各自出牌，先出完者胜。点选手牌后点「出牌」，「提示」可轮看组合。湖南十五张由翻出的牌定先手，湖南十六张由持 ♠3 者先出，关牌桌由持 ♦3 者先出。'+
  '【压牌】单张、对子、三带二、顺子、连对和飞机等要同型同张数，比主牌大小。顺子至少五张，连对和飞机至少两组，连牌不含 2。四张同点是炸弹，能压普通牌。'+
  '有牌必压，能炸也要跟，无法压过才能点「不出」。下家报单时，出单张必须出手中最大的。另两家都不出后重新领牌。'+
  '【计分】每张余牌扣 1 分，赢家收取扣分。十六张和关牌桌全关翻倍，只有十六张剩一张免扣。关牌桌还能单出三张，三张 A 算炸弹。',{short:'湖南十五张',classic:'湖南十六张',gate:'关牌桌'},(e,m)=>e.start(m).rounds[0]);
add('chudi',4,
  '四人各打 13 张，先出完者胜。首手在广东桌、香港桌须带 ♦3，在台湾桌须带 ♣3。点选手牌后点「出牌」。通常同张数比大小，跟牌可点「不出」。无人再压，最后出牌者领出。'+
  '【比较】单张、对子和三条先比点数，3 最小、2 最大，同点再比最高花色。五张从小到大为顺子、同花、葫芦、铁支、同花顺。广东和香港花色从小到大为 ♦♣♥♠，台湾互换 ♦ 和 ♣。'+
  '【罚分】每张余牌罚 1 分。广东桌下家报单时出单须顶大，能压单张不能过。A2345 最小。余 8 至 9 张罚两倍，10 至 12 张三倍，13 张四倍。余八张以上还留 ♠2 再翻倍。'+
  '香港桌起手集齐 13 种点数直接胜，A2345 最大。余 10 至 12 张罚两倍，13 张三倍。台湾桌 23456 最大，无普通同花，须同型压或用更强的铁支、同花顺跨型压。余八张以上或留有 2，罚分翻倍一次。',{gd:'广东桌',hk:'香港桌',tw:'台湾桌'},(e,m)=>e.start({id:m}));
const modeSeats={classic:4,lane:3,hai:6};
add('shangyou',6,
  '点选手牌后点「出牌」，跟牌可点「不出」。无人再压，最后出牌者重新领出，已走完则顺延。经典四人和上海三人首手必须带 ♠3，先出完的头游获胜。'+
  '【经典四人】单、对、三张、顺子、连对、连三同型同长度比点数，四张同点炸弹可压普通牌。顺子至少五张，连对至少两对。头游得 1 分。'+
  '【上海三人】顺子至少三张，连对至少三对。同花顺可压等长顺子，双王大过炸弹。头游得 2 分，二游得 1 分。'+
  '【大怪路子六人】隔位组队，每队三人。单张、对子、三张和五张牌只能同张数压。王可代牌，五张从小到大为杂顺、同花、三带对、四带一、同花顺、五同。'+
  '头游队最后一人走完时，对方还有一、二、三人没出完，本队分别得 1、3、6 分并胜出。若头游的队友落末，两队都得 0 分，并列第一。',{classic:'经典四人',lane:'上海三人',hai:'大怪路子六人'},(e,m)=>e.create(m),
  {modeSeats,seats:({mode})=>modeSeats[mode]});
add('zhengfen',6,
  '三至六人各自争分。点选手牌后点「出牌」。领出不能过，跟牌可点「不出」，有人加压后还能再跟。同型先比主点。连牌先比最高点，同点时更长的能压。'+
  '【出牌】可出单张、对子、三张、四张和三带二等。同花顺至少五张，连对、连三和连四至少三组。特牌能压普通牌，从小到大为杂五十K、同花五十K、四个 2。'+
  '【收分】5 值 5 分，10 和 K 各值 10 分。无人再压，最后出牌者收桌分并领出。先出完的是头家，末家手中的余分归头家。结算总分最高者胜，同分可并列。'+
  '【桌规】传统争分发完 54 张。补牌桌每人先发七张，每墩由收墩者起依次补一张，补回手牌就继续打。这两桌王可代牌，末家已收的墩分也交给头家。留分桌去王，末家保留墩分。',{classic:'传统争分',draw:'补牌桌',keep:'留分桌'},(e,m,n)=>e.newGame({table:m,count:n}),
  {seats:(_,n)=>Math.max(3,n)});
add('qianfen',3,
  '三人各自争分。逐张点选后点「出牌」，领出不能过。跟牌须同型同张数、点数更大，也可点「不出」。四张以上同点为炸弹，能压普通牌，先比张数再比点数。'+
  '【收分】5 值 5 分，10 和 K 各值 10 分。无人再压，最后出牌者收桌分。第二人出完立即收墩。末游已抓的分保留，手中余分和暗底分归头游。抓分、尾底、名次和炸分相加，本局总分最高者胜。同分按出完顺序，先出完者在前。'+
  '【桌规】头游加分、末游等额扣分。两副快桌为 30 分，长沙湘江为 60 分，岳阳洞庭为 40 分。湘江留六张底，按原点数连牌，六张起出炸即计。快桌和洞庭可跳过缺点连牌，分别从四张、五张起收墩才计炸分。'+
  '达到起计张数，另两家各付 10 分，湘江各付 20 分。每多一张再各付一份。洞庭的 5、10、K 可合压普通牌，炸弹能压它。',{quick:'两副快桌',river:'长沙湘江',lake:'岳阳洞庭'},(e,m)=>e.start(m));
add('paoyao',4,
  '对家搭档，每人 27 张。点选手牌后点“出牌”。领出不能过，跟牌时可点“不出”过牌，有人加压后还能再跟。'+
  '【压牌】单张、对子用同型大牌压。龙至少连续三个点，每点等张，如 556677。跟龙须同重、长度不少、最高点更大。'+
  '同点三张起为炸弹，先比张数，再比点数。三张叫三路，能压单、对和单龙，龙每多一重至少多一路。一张 A 配至少两张 4 是幺，两张以上的王能合炸。'+
  '【胜负】5 值 5 分，10 和 K 各值 10 分。无人再跟，最后出牌方收桌分。先达成任一项即胜。① 本队抓满 140 分。② 本队有人最先出完（头游），且全队抓满 90 分。③ 本队两人都出完（双飞）。'+
  '【松江大三】3 大过 2，龙限 4 到 A 的单龙、双龙。大小王合炸能压四路。胜方锁定后追雪，直到败方满 25 分或任一队双飞。'+
  '【林海小三】3 最小，3 到 A 可出多重龙。大小王合炸低于四路，胜出立即结算。'+
  '两桌均按败方抓分计星。败方 0 分、5 至 20 分、至少 25 分，胜方分别得 4、2、1 星。',
  {river:'松江大三',forest:'林海小三'},(e,m)=>e.start(m));
add('wsk',4,
  '四人对家组队。点选手牌后点「出牌」。单张、对子等同型同长度比主牌大小，跟牌可点「不出」。其他人都过，最后出牌者收桌分并领出。5 值 5 分，10 和 K 各值 10 分。'+
  '【五十K】各取一张 5、10、K。杂色是副五十K，能压普通牌。同花是正五十K，能压副牌。正牌之间、副牌之间都不能互压。四张起的同点炸弹压五十K，先比张数再比点数。'+
  '【桌规】江西广丰可出单顺、连对、三带二和飞机，王可配炸，四王炸最大。末游手分给对方，已抓的分归头游队。湖北石首可出三张和连三，不能出连对。头游与二游同队从对方转入 100 分，与三游同队转入 50 分。'+
  '福建福州去王，可出三张、三带对、连对和连三，只比抓分。广丰由下家接风，另两桌优先搭档接风。第三人出完立即收墩，队分高者胜，同分看头游。',{gf:'江西广丰',ss:'湖北石首',fz:'福建福州'},(e,m)=>e.start(e.options(m)));
add('shuangkou',4,
  '四人对家组队，点选手牌后点「出牌」，跟牌可点「不出」。无人再压，最后出牌者领出，已走完就由搭档接风。单、对、三张、顺子、连对、连三须同型同张数且点数更大。'+
  '【炸弹】同点四张起炸，连炸至少三组，三王和四王也能炸。炸弹压普通牌，星数高的压低的。同星四王优先，三王靠后，其余先比张数少，再比点数大。'+
  '【名次】一队出完即结算。头游的搭档获第二、第三、第四名，依次叫双扣、单扣、平扣。温州传统不变牌，头游方每人分别得 2、1、0 分。'+
  '【变牌】百变双扣大王可变，名次分为 4、2、1。千变双扣大小王可变，名次分为 4、2、0。双扣和单扣由对方等额扣分，平扣对方不扣名次分。'+
  '最高星从五星起每多一星翻倍。百变看头游方，最高 256 倍。千变看全桌，最高 16 倍。六星起另计炸分，百变由另三家付给出炸者，千变给出炸队加分、对方扣分。',{0:'温州传统',1:'百变双扣',2:'千变双扣'},(e,m)=>e.start(+m));
module.exports=games;
