'use strict';
const deck=require('./puffer-deck.cjs');
const LIMIT=99999999, ROUNDS=8, MAX_ROUNDS=30;
const records=[],sourced=[],regular=[],scenarios=[];
for(const card of deck){
  if(card.scenario)scenarios.push(card);
  else if(card.source?.includes('guinnessworldrecords.com'))records.push(card);
  else {
    if(card.source)sourced.push(card);
    regular.push(card);
  }
}
function draw(pool){
  const i=Math.floor(Math.random()*pool.length);
  const card=pool[i];
  pool[i]=pool.at(-1);
  pool.pop();
  return card;
}
function deal(rounds,recent){
  const used=new Set(recent),families=new Set(),pool=[];
  function take(cards,featured=false){
    const available=c=>!used.has(c.question)&&(!c.family||!families.has(c.family));
    let card;
    for(let i=0;i<16;i++){
      const candidate=cards[Math.floor(Math.random()*cards.length)];
      if(available(candidate)){card=candidate;break}
    }
    card??=cards.find(available);
    if(!card)throw Error('可用题目不足');
    used.add(card.question);
    if(card.family)families.add(card.family);
    return {...card,featured};
  }
  // Categories are display hints only. Keep one sourced curiosity per hand.
  for(let i=0;i<rounds;i++){
    const hand=[take(Math.random()<1/3?records:sourced,true)];
    while(hand.length<3)hand.push(take(Math.random()<0.4?scenarios:regular));
    while(hand.length)pool.push(draw(hand));
  }
  return pool;
}
function roundCount(rounds=ROUNDS){
  if(!Number.isInteger(rounds)||rounds<1||rounds>MAX_ROUNDS)throw Error('请选择 1 至 '+MAX_ROUNDS+' 轮');
  return rounds;
}
function pickCards(g){
  g.round++;
  g.phase='pick';
  g.cards=[];
  g.bids=[];
  g.defended=false;
  g.mustRaise=false;
  g.question=null;
  g.result=null;
  for(let i=1;i<=3;i++){
    const q=g.pool.pop();
    g.cards.push({...q,cost:i+(g.round%4===0?1:0)});
  }
}
function create(names,advanced,recent=[],rounds=ROUNDS){
  roundCount(rounds);
  const g={advanced,rounds,round:0,turn:0,history:[],pool:deal(rounds,recent),
    players:names.map(name=>({name,points:0,shells:0}))};
  pickCards(g);
  return g;
}
function advance(g){
  if(g.phase!=='reveal')throw Error('还没到揭晓环节');
  if(g.round===g.rounds)g.phase='end';
  else pickCards(g);
}
function settle(g,double){
  const {answer,unit,cost,question}=g.question;
  const bid=g.bids.at(-1), over=bid.value>answer;
  const loser=over?bid.seat:g.challenger;
  const penalty=cost*(double?2:1);
  g.players[loser].points+=penalty;
  g.result={question,answer,unit,over,loser,penalty,double,challenger:g.challenger,bid};
  if(g.question.source)g.result.source=g.question.source;
  g.history.push(g.result);
  g.turn=g.challenger;
  g.phase='reveal';
}
function act(g,seat,op,value){
  if(seat!==g.turn)throw Error('还没轮到你');
  if(g.phase==='pick'&&op==='pick'&&Number.isInteger(value)&&g.cards[value]){
    g.question=g.cards[value];
    g.phase='bid';
    // Each computer forms a fallible estimate once, before seeing any bids.
    g.estimates=g.players.map(()=>Math.max(1,Math.round(g.question.answer*Math.exp((Math.random()-.54)*1.5))));
    return;
  }
  const last=g.bids.at(-1);
  if(g.phase==='bid'&&op==='bid'){
    if(!Number.isInteger(value)||value<=(last?.value||0)||value>LIMIT)
      throw Error('请报更大的正整数，最多 8 位');
    const bonus=!!(g.advanced&&last&&value>=2*last.value&&!g.bids.some(b=>b.seat===seat&&b.bonus));
    if(bonus)g.players[seat].shells++;
    g.mustRaise=false;
    g.bids.push({seat,value,bonus});
    g.turn=(seat+1)%g.players.length;
    return;
  }
  if(op==='challenge'&&g.phase==='bid'&&last){
    if(g.mustRaise)throw Error('撤回后请先加码');
    g.challenger=seat;
    if(!g.advanced||g.defended||last.value===LIMIT)return settle(g,false);
    g.phase='defend';
    g.turn=last.seat;
    return;
  }
  if(g.phase==='defend'){
    if(op==='open')return settle(g,false);
    if(op==='counter'){
      g.defended=true;
      g.phase='decide';
      g.turn=g.challenger;
      return;
    }
  }
  if(g.phase==='decide'){
    if(op==='insist')return settle(g,true);
    if(op==='withdraw'){g.mustRaise=true;g.phase='bid';return}
  }
  throw Error('当前无法这样操作');
}
function automatic(g){
  const last=g.bids.at(-1)?.value||0;
  const estimate=g.estimates?.[g.turn];
  switch(g.phase){
    case 'pick': return ['pick',Math.floor(Math.random()*3)];
    case 'defend':return [Math.random()<(estimate>=last ? .6 : .22)?'counter':'open'];
    case 'decide':return [last>estimate*1.12||Math.random()<.4?'insist':'withdraw'];
    case 'bid':{
      if(last===LIMIT||(!g.mustRaise&&last&&((last>estimate&&Math.random()<.86)||g.bids.length>=14)))return ['challenge'];
      let bid=Math.round(last+Math.max(0,estimate-last)*(.32+Math.random()*.46));
      if(g.advanced&&last&&last*2<=estimate*1.12)bid=Math.max(bid,last*2);
      if(bid>100){const step=10**(Math.floor(Math.log10(bid))-1);bid=Math.round(bid/step)*step}
      return ['bid',Math.min(LIMIT,Math.max(last+1,bid))];
    }
    default:throw Error('本轮已结束');
  }
}
function view(g){
  const {phase,advanced,round,turn,bids,players,history,result,defended}=g;
  const q=g.question;
  return {phase,advanced,round,rounds:g.rounds,turn,bids:bids.slice(-20),players,history,result,defended,mustRaise:g.mustRaise,
    challenger:['defend','decide'].includes(phase)?g.challenger:null,
    cards:phase==='pick'?g.cards.map(({category,cost,featured})=>({category,cost,featured:!!featured})):[],
    question:q?{text:q.question,category:q.category,unit:q.unit,cost:q.cost}:null};
}
module.exports={create,act,automatic,view,advance,roundCount,LIMIT,ROUNDS,MAX_ROUNDS};
