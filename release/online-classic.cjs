'use strict';
const {button,choice,seat}=require('./online-utils.cjs');
const {cardGame,seed,selection,tips,handTable,publicTable,result,teams,teamScores}=require('./online-card-utils.cjs');
const games={};
const suits='♠♥♣♦',ranks=['','A','2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const standard=(e,symbols=suits)=>c=>symbols[e.suit(c)]+ranks[e.rank(c)];
function card(f,hand,id,label,run){
  f.actions.push(button(label,run,{cards:[hand.indexOf(id)]}));
}
games.hearts=cardGame('hearts',4,'每人向下家传三张。梅花 2 先出，有同花必须跟。每张红心罚 1 分，黑桃 Q 罚 13 分，包揽全部罚牌则其余三家各罚 26 分。罚分最低者赢。',null,e=>{
  const s=e.start('quick',1,seed()),face=standard(e,'♣♦♠♥'),passes=[];
  return {frame(){
    if(s.phase==='take')e.act(s,'take');
    const passing=s.phase==='pass',turn=passing?passes.length:s.turn??0;
    const f=handTable(s.hands,turn,face,passing?'选三张传给下家':`已收 ${s.tricks.length} / 13 墩 · 罚分越低越好`,
      {scores:s.raw,center:[{label:'本墩',cards:s.table.map(a=>face(a.card))}]});
    publicTable(f,s.hands,{scoreUnit:'罚分'});
    f.front=s.front?.map(play=>play?.map(face));
    if(s.phase==='done')return {...f,...result(s.total,e.winners(s))};
    const hand=s.hands[turn];
    if(passing){
      f.prompt='选 3 张传给下家';
      selection(f,hand,cards=>{
        passes.push(cards);
        if(passes.length===4){e.act(s,passes[0],passes);e.act(s,'go')}
      },{min:3,max:3,label:'确认传牌'});
      tips(f,hand,face,[e.bot(s,turn,true).cards]);
    }else{
      const legal=e.legal(hand,s.table,!s.tricks.length,s.broken);
      f.hint=legal.indexOf(e.bot(s,turn).card);
      for(const c of legal)card(f,hand,c,'出 '+face(c),()=>e.act(s,c));
    }
    return f;
  }};
});
games.whist=cardGame('whist',4,'对家搭档，跟首张花色，无同花可出王牌或垫牌。王牌最大，否则首花最大者收墩并领出。赢得七墩以上的一方得分。',{full:'完整十三墩',short:'四墩残局'},(e,{mode})=>{
  const s=e.start(mode==='short'?'short':'long',seed()),face=standard(e);
  return {frame(){
    if(s.phase==='trick')e.act(s);
    const turn=Math.max(0,e.turn(s)),hand=s.hands[turn];
    const previous=s.history.at(-1),played=s.table.includes(s.face)||s.history.some(t=>t.cards.includes(s.face));
    const lead=s.table.length?seat(s.leader)+' 领出 · '+seat(e.ahead(s))+' 领先':
      previous?seat(previous.winner)+' 赢墩':seat(s.leader)+' 领出';
    const f=handTable(s.hands,turn,face,`王牌 ${suits[s.trump]} · 已收 ${s.history.length} / 13 墩`,
      {scores:teamScores(4,s.tricks),details:s.hands.map((_,i)=>i%2?'蓝队':'红队'),
        center:[{label:played?'明将 · 已出':'明将',cards:[face(s.face)]},{label:lead,cards:s.table.map(face)}]});
    publicTable(f,s.hands,{dealer:s.dealer,scoreUnit:'墩'});
    f.front=s.front?.map(play=>play?.map(face));
    if(s.phase!=='play')return {...f,...result(f.scores,teams(4,Number(s.tricks[0]<s.tricks[1])))};
    const legal=e.legal(hand,s.table);
    f.hint=legal.indexOf(e.choose(e.view(s)).card);
    for(const c of legal)card(f,hand,c,'出 '+face(c),()=>e.act(s,c,true));
    return f;
  }};
});
games.cribbage=cardGame('cribbage',2,'各选两张扣入庄家底牌。交替出牌，点数之和不能超过 31。凑十五、对子、顺子和正好 31 都可得分。每轮再算双方手牌和底牌，先到目标分获胜。',{31:'短局 31 分',121:'标准 121 分'},(e,{mode})=>{
  const s=e.start(+mode,1,seed()),face=standard(e);
  let first;
  return {frame(){
    while(['reset','count','flip'].includes(s.phase))e.step(s,'next');
    const discard=s.phase==='discard',turn=discard?Number(!!first):s.turn;
    const hands=discard?s.six:s.hands,hand=hands[turn];
    const f=handTable(hands,turn,face,`第 ${s.round} 轮 · 目标 ${s.goal} 分 · ${seat(s.dealer)}坐庄`,
      {scores:s.score,center:discard?[{label:'各自选两张入底'}]:[
        {label:'翻牌 '+face(s.cut)+' · 当前点数 '+e.sum(s.trail),cards:[face(s.cut)]},{label:'本段出牌',cards:s.trail.map(face)}]});
    publicTable(f,hands,{dealer:s.dealer});
    f.front=s.front?.map(play=>play?.map(face));
    if(s.phase==='done')return {...f,...result(s.score,s.winner)};
    if(discard){
      selection(f,hand,cards=>{
        if(!first){first=cards;return}
        if(!e.step(s,[...first,s.goal===31?-1:0],cards))throw Error('请重新选牌');
        first=null;
      },{min:2,max:2,label:'确认入底'});
      tips(f,hand,face,e.recommend(s,turn).slice(0,3).map(x=>x.drop));
    }else{
      const legal=e.legal(s);
      if(!legal.length)f.actions.push(button('停叫',()=>e.step(s,'go',true)));
      else{
        for(const c of legal)card(f,hand,c,'出 '+face(c),()=>e.step(s,c,true));
        f.hint=legal.indexOf(e.choose(s,turn,1));
      }
    }
    return f;
  }};
});
games.domino=cardGame('domino',2,'把手牌接在骨牌链任意一端，接触的两点必须相同。无牌可接时摸牌，牌堆空后停手。先出完或封局后余点更少者胜。',null,e=>{
  const s=e.start(),face=t=>t[0]+'·'+t[1];
  return {frame(){
    const f=handTable(s.hands,s.turn,face,'牌库余 '+s.stock.length+' 张',
      {center:[{label:s.chain.length?'两端 '+e.ends(s.chain).join(' / '):'自由开局',cards:s.chain.map(face)}]});
    if(s.result)return {...f,...result(s.scores,s.result.winner)};
    const list=e.legal(s);
    f.hint=list.indexOf(e.choose(e.view(s)));
    for(const a of list){
      const play=()=>e.act(s,a);
      if(a==='D'||a==='P')f.actions.push(button(a==='D'?'摸一张':'停手',play));
      else card(f,s.hands[s.turn],a.slice(1),(a[0]==='L'?'接左端 ':'接右端 ')+face(a.slice(1)),play);
    }
    return f;
  }};
});
games.eights=cardGame('eights',4,'跟出同花或同点的牌，8 可指定新花色。无牌能接时摸一张，可接则继续，否则换人。先出完获胜。',null,(e,opts,n)=>{
  const s=e.start({n}),face=standard(e);
  return {frame(){
    const f=handTable(s.hands,s.turn,face,`跟 ${suits[s.color]} 或同点 · 余 ${s.stock.length} 张`,
      {center:[{label:'上一张',cards:[face(e.top(s))]}]});
    publicTable(f,s.hands);
    f.front=s.front?.map(play=>play?.map(face));
    if(s.result)return {...f,...result(s.scores,s.result.winners)};
    const pick=e.choose(s);
    for(const c of e.legal(s))for(const color of e.wild(c)?[0,1,2,3]:[e.suit(c)]){
      if(c===pick?.card&&(!e.wild(c)||color===pick.color))f.hint=f.actions.length;
      card(f,s.hands[s.turn],c,'出 '+face(c)+(e.wild(c)?' · 改为 '+suits[color]:''),()=>e.play(s,c,color));
    }
    if(!f.actions.length)f.actions.push(button('摸牌',()=>e.draw(s)));
    return f;
  }};
},{seats:(_,n)=>Math.max(2,n)});
games.gin=cardGame('gin',2,
  '两人各十张，尽量把手牌组成牌组。首张明牌可以拿或过，两人都过则首家摸暗牌。之后轮流选「拿弃牌」或「摸暗牌」，再选一张丢掉。刚拿的弃牌不能当场丢回。'+
  '【成组】三张以上同点或同花连续牌可成组，一张牌只能用一次。A 算 1 点，只能接在 2 前，J、Q、K 各 10 点。未成组的为散牌。丢牌后散牌不超过 10 点，可选「敲门」结束本手。'+
  '【胜负】敲门后对方可以把散牌贴到敲门者的牌组。双方比剩余散牌，敲门者更少就赢点数差。若对方追平或更少，则对方反敲，赢点数差再加 25 分。'+
  '零散牌敲门叫全配，对方不能贴牌，敲门者赢对方散牌点数再加 25 分。普通丢牌后暗牌只剩两张，或已丢牌 100 次，流局不计分。',null,e=>{
  const s=e.start(),face=standard(e);
  return {frame(){
    const turn=s.turn,hand=s.hands[turn];
    const f=handTable(s.hands,turn,face,'暗牌余 '+s.stock.length+' 张',
      {center:[{label:'弃牌堆',cards:s.pile.slice(-1).map(face)}]});
    publicTable(f,s.hands);
    f.front=s.front?.map(play=>play?.map(face));
    if(s.result)return {...f,...result(s.scores,s.result.winner)};
    const [what,pick]=e.decide(e.view(s));
    if(s.phase!=='discard'){
      for(const a of e.allowed(s)){
        if(a===what)f.hint=f.actions.length;
        f.actions.push(button(({pass:'过',stock:'摸暗牌',take:'拿弃牌'})[a],()=>e.play(s,a)));
      }
    }else for(const c of hand){
      if(c===s.blocked)continue;
      const rest=e.best(hand.filter(x=>x!==c));
      for(const a of rest.cost<=10?['drop','knock']:['drop']){
        if(a===what&&c===pick)f.hint=f.actions.length;
        card(f,hand,c,(a==='drop'?'丢 ':'敲门 · 丢 ')+face(c)+` · 散牌 ${rest.cost} 点`,()=>e.play(s,a,c));
      }
    }
    return f;
  }};
});
games.holdem=cardGame('holdem',10,
  '每人两张底牌，桌面依次发出三张翻牌、一张转牌和一张河牌，共五张公共牌。每轮可弃牌、跟注，或在无需补注时过牌。加注时拖动「本轮加到」滑块选定本轮总额，再点「确认加注」，也可按提示全下。'+
  '【赢池】若其他人都弃牌，只剩一人就直接赢得底池。摊牌时从底牌和公共牌中任取最佳五张，也可只用公共牌。'+
  '从小到大为高牌、一对、两对、三条、顺子、同花、葫芦、四条、同花顺。A2345 是最小顺子。牌型相同比有效点数，四条不比第五张，花色不分高低。'+
  '【结算】同值者平分。全下时按投入分主池与边池，只能争自己投入覆盖的部分。见翻牌后扣底池的 4%，向下取整，最多五个大盲。联机只打一手，按净增减结算，虚拟筹码没有兑换价值。',null,(e,{bb},n)=>{
  const s=e.create({n,bb}),face=e.label;
  return {frame(){
    while(s.actor<0&&!s.result)e.advance(s);
    const center=[{label:'公共牌',cards:s.board.map(face)}];
    const f=handTable(s.players.map(p=>p.cards),s.actor,face,`${e.streets[s.street]} · 底池 ${e.pot(s)}`,
      {center,view:me=>({hand:s.players[me].cards.map(face),center}),scores:s.players.map(p=>p.stack),
        details:s.players.map((p,i)=>(i===s.config.button?'庄 · ':'')+(p.fold?'弃牌':`已投 ${p.total} · ${p.last||'等待'}`))});
    if(s.result){
      if(s.result.show)for(const p of s.players)if(!p.fold)f.center.push({label:seat(p.id)+' · '+e.describe(p.value),cards:p.cards.map(face)});
      return {...f,...result(s.players.map((p,i)=>p.stack-s.config.stacks[i]))};
    }
    const l=e.legal(s);
    f.actions.push(button(l.call?'跟注 '+l.call:'过牌',()=>e.play(s,'call'),{kind:'primary'}),button('弃牌',()=>e.play(s,'fold')));
    if(l.raise){
      const min=Math.min(l.min,l.max);
      f.fields=[['to','本轮加到',min,l.max,min,1]];
      f.actions.push(button('确认加注',(_,v)=>e.play(s,'raise',v.to)),button('全下 '+l.max,()=>e.play(s,'raise',l.max)));
    }
    f.auto=()=>e.play(s,...e.decide(s));
    return f;
  }};
},{scripts:['/gdy/rules.js','/gdy/cards.js','cards.js','/online-table.js'],
  options:{bb:choice('大盲注',[10,'10'],[2,'2'],[50,'50']),fill:choice('人数',[0,'仅真人'],[4,'补至 4 人'],[6,'补至 6 人'],[10,'补至 10 人'])},seats:(o,n)=>Math.max(2,n,o.fill)});
module.exports=games;
