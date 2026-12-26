'use strict';
const {randomInt}=require('node:crypto');
const {button,choice,seat,winner}=require('./online-utils.cjs');
const seed=()=>randomInt(1,2**32);
const options=modes=>modes?{mode:choice('桌规',...Object.entries(modes))}:{};
function cardGame(id,max,help,modes,setup,extras={}){
  return {kind:'cards',max,help,scripts:['/online-table.js'],options:options(modes),...extras,
    create(opts,n,humans){
      const file=['dazi','wakeng','doudizhu'].includes(id)?'rules':'engine';
      return setup(require(`./public/${id}/${file}.js`),opts,n,humans);
    }};
}
// Card ids are server-side only. Count repeated ranks one occurrence at a
// time (some engines represent all copies by the very same integer).
function indexes(hand,cards){
  const used=new Set();
  return cards.map(c=>{
    const i=hand.findIndex((v,j)=>v===c&&!used.has(j));
    if(i<0)throw Error('牌已不在手中');
    used.add(i);return i;
  });
}
function selection(f,hand,run,{min=1,max=hand.length,label='出牌',ordered=false}={}){
  f.select={min,max,label,ordered};
  f.submit=ids=>{
    if(ids.length<min||ids.length>max||ids.some(i=>i>=hand.length))throw Error('请检查选牌数量');
    if(run(ids.map(i=>hand[i]))===false)throw Error('所选牌不符合当前桌规，请重新选择');
  };
}
function tips(f,hand,face,choices){
  const seen=new Set();
  for(const item of choices){
    const cards=item?.cards||item;
    if(!Array.isArray(cards)||!cards.length)continue;
    const refs=indexes(hand,cards),key=refs.join();
    if(seen.has(key))continue;
    seen.add(key);
    f.hint??=f.actions.length;
    f.actions.push(button(cards.map(face).join(' '),()=>f.submit(refs),{cards:refs}));
    if(seen.size>=12)break;
  }
}
function handTable(hands,turn,face,status,extra={}){
  return {turn,status,actions:[],details:hands.map(h=>'余 '+h.length+' 张'),
    reveal:()=>hands.map(hand=>hand.map(face)),view:me=>({hand:hands[me].map(face)}),...extra};
}
// A climbing game already puts this play at its owner's seat. Keep the
// description in the middle and fall back to faces if the seat lacks them.
function topPlay(front,owner,kind,cards){
  const label=[seat(owner),kind].filter(Boolean).join(' · ');
  const shown=front?.[owner];
  if(shown?.length===cards.length&&shown.toSorted().join('|')===cards.toSorted().join('|'))return {label};
  return {label,cards};
}
// Opt in only after a driver has chosen what may be shown. A generic table
// may hold face-down plays in f.center. Never forward it from handTable itself.
function publicTable(f,hands,{dealer,scoreUnit}={}){
  const counts=hands.map(h=>h.length),view=f.view;
  f.keepSeatNames=true;
  f.view=me=>{
    const own=view(me),details=own.details||f.details;
    const benches=counts.map((count,i)=>({
      count,dealer:i===dealer,scoreUnit,
      info:(details[i]||'').split(' · ').filter(v=>!/^余 \d+ 张$/.test(v)).join(' · ')
    }));
    return {center:f.center,benches,...own};
  };
}
function topScores(scores){
  const high=Math.max(...scores);
  return scores.flatMap((x,i)=>x===high?[i]:[]);
}
function result(scores,who=topScores(scores),reason=''){
  const wins=Array.isArray(who)?who:[who];
  const label=wins.length===1?winner(wins[0]):!wins.length||wins.length===scores.length?'平局':wins.map(seat).join('、')+' 获胜';
  return {finish:reason||label,scores,winner:wins.length===1?wins[0]:-1};
}
const teams=(n,team)=>Array.from({length:n},(_,i)=>i).filter(i=>i%2===team);
const teamScores=(n,scores)=>Array.from({length:n},(_,i)=>scores[i%2]);
module.exports={cardGame,seed,indexes,selection,tips,handTable,publicTable,topPlay,result,teams,teamScores};
