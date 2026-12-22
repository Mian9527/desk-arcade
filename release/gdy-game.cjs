'use strict';
const {randomInt}=require('node:crypto');
const R=require('./public/gdy/rules.js');
function shuffle(seats=4){
  const deck=Array.from({length:R.deckSize(seats)},(_,i)=>i);
  for(let i=deck.length-1;i>0;i--){
    const j=randomInt(i+1);
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  return deck;
}
// Seats are numbered clockwise on the felt. Play goes to the right.
const nextSeat=(seat,n,steps=1)=>(seat+n-steps%n)%n;
function draw(g,seat,opening=false){
  if(!g.deck.length)return false;
  const p=g.players[seat],id=g.deck.pop();
  p.hand.push(id);
  p.hand.sort((a,b)=>R.faceId(a)-R.faceId(b)||a-b);
  if(!opening)p.fresh=id;
  return true;
}
function create(seats,options={},dealer=randomInt(seats.length),pack=shuffle(seats.length)){
  const n=seats.length;
  if(n<2||n>6||!Number.isInteger(dealer)||dealer<0||dealer>=n)throw Error('牌桌需要 2 至 6 人');
  const size=R.deckSize(n);
  if(!Array.isArray(pack)||pack.length!==size||new Set(pack).size!==size||
     !Array.from(pack).every(id=>Number.isInteger(id)&&id>=0&&id<size))throw Error('牌组不完整');
  const players=seats.map(({name,face,total=0,wins=0})=>({name,face,total,wins,hand:[],played:0,fresh:null}));
  const g={phase:'play',rules:R.rules(options),players,dealer,turn:dealer,trick:1,
    top:null,bombs:0,deck:pack.slice(),log:[],winner:null};
  for(let i=0;i<5*n+1;i++)draw(g,nextSeat(dealer,n,i),true);
  return g;
}
function settle(g,winner){
  g.winner=winner;g.phase='end';
  let payout=0;
  g.players.forEach((p,i)=>{
    p.shut=winner>=0&&i!==winner&&!p.played;
    p.delta=winner<0||i===winner?0:-p.hand.length*R.bombMultiplier(g.bombs)*(p.shut?2:1);
    payout-=p.delta;
  });
  if(winner>=0){
    g.players[winner].delta=payout;
    g.players[winner].wins++;
  }
  for(const p of g.players)p.total+=p.delta;
}
function finishTrick(g,event){
  const seats=g.players.length;
  g.top=null;g.trick++;
  event.draw=[];
  const count=g.rules.all?seats:1;
  for(let j=0;j<count&&g.deck.length;j++){
    const seat=nextSeat(g.turn,seats,j);
    if(draw(g,seat))event.draw.push(seat);
  }
  // Only an entirely blocked table is a draw. A player holding a lone
  // joker still gets a turn and must explicitly pass the opening lead.
  if(!g.deck.length&&g.players.every(p=>!R.hasMove(p.hand,null,g.rules)))settle(g,-1);
}
function act(g,seat,cmd){
  if(g.phase!=='play')throw Error('本局已结束');
  if(g.turn!==seat)throw Error('还没轮到你');
  const p=g.players[seat],ev={seat,trick:g.trick};
  if(cmd?.op==='pass'){
    if(!g.top&&R.hasMove(p.hand,null,g.rules))throw Error('你先出牌，不能过');
    if(g.rules.forced&&R.hasMove(p.hand,g.top,g.rules))throw Error('本桌有牌必接');
    ev.pass=true;
  }else if(cmd?.op==='play'){
    const ids=cmd.cards;
    if(!Array.isArray(ids)||!ids.length||ids.length>p.hand.length||new Set(ids).size!==ids.length||
       !ids.every(i=>Number.isInteger(i)&&p.hand.includes(i)))throw Error('请重新选择手中的牌');
    const possible=R.forms(ids,g.top,g.rules);
    const move=cmd.key===undefined?possible[0]:possible.find(m=>m.key===cmd.key);
    if(!move)throw Error(possible.length?'请确认大小王的用法':R.invalid(ids,g.top,g.rules));
    g.top=ev.move={...move,seat};
    p.hand=p.hand.filter(i=>!ids.includes(i));
    p.played++;
    if(R.bomb(move))g.bombs++;
  }else throw Error('未知操作');
  p.fresh=null;
  g.log.push(ev);
  if(!p.hand.length)settle(g,seat);
  else{
    g.turn=nextSeat(seat,g.players.length);
    if(g.top&&g.turn===g.top.seat)finishTrick(g,ev);
  }
  return ev;
}
// A computer sees its own hand, the public combination and opponents' counts.
// Deliberately avoid taking the deck or any other hand as AI input.
function choose(hand,top,options,opponents){
  const threat=opponents.some(n=>n===1);
  const list=R.suggest(hand,top,options,threat);
  const best=list[0];
  if(!best)return {op:'pass'};
  if(top&&!options.forced&&best.n!==hand.length&&!threat){
    // Save a joker or a complete bomb instead of breaking it on an early trick.
    const left=hand.filter(id=>!best.cards.includes(id));
    if(left.length===1&&R.isJoker(left[0]))return {op:'pass'};
    if(!R.bomb(best)&&best.n===1&&hand.length>3&&hand.filter(i=>R.rank(i)===best.low).length>=3)return {op:'pass'};
  }
  return {op:'play',cards:best.cards,key:best.key};
}
function auto(g){
  return choose(g.players[g.turn].hand,g.top,g.rules,
    g.players.filter((_,i)=>i!==g.turn).map(p=>p.hand.length));
}
function view(g,me){
  // Public move history contains only cards that have already been played.
  // Draws name their recipients, never the cards that they picked up.
  const players=g.players.map((p,i)=>{
    const result={name:p.name,face:p.face,count:p.hand.length,total:p.total,wins:p.wins};
    if(i===me||g.phase==='end')result.hand=p.hand.slice();
    if(i===me)result.fresh=p.fresh;
    if(g.phase==='end')Object.assign(result,{delta:p.delta,shut:p.shut});
    return result;
  });
  return {phase:g.phase,dealer:g.dealer,turn:g.turn,trick:g.trick,top:g.top,bombs:g.bombs,
    deckSize:R.deckSize(g.players.length),left:g.deck.length,winner:g.winner,log:g.log,players};
}
module.exports={shuffle,create,act,choose,auto,view};
