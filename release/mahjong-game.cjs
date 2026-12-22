'use strict';
const {randomInt}=require('node:crypto');
const R=require('./public/mahjong/rules.js');
const {face,suit}=R;
const seats=[0,1,2,3];
const sorted=hand=>hand.sort((a,b)=>a-b);
const inGame=(g,i)=>g.mode==='flow'||!g.players[i].hu;
const opponents=(g,i)=>[1,2,3].map(d=>(i+d)%4).filter(j=>inGame(g,j));
function shuffle(red=false){
  const wall=Array.from({length:red?112:108},(_,i)=>i);
  for(let i=wall.length-1;i>0;i--){
    const j=randomInt(i+1);
    [wall[i],wall[j]]=[wall[j],wall[i]];
  }
  return wall;
}
function create(users,opts={},dealer=randomInt(4),pack=shuffle(opts.red===true),direction=randomInt(1,4)){
  const red=opts.red===true,size=red?112:108;
  if(users.length!==4||!seats.includes(dealer)||![1,2,3].includes(direction))throw Error('牌桌参数错误');
  if(pack.length!==size||new Set(pack).size!==size||!pack.every(id=>Number.isInteger(id)&&id>=0&&id<size))throw Error('牌墙不完整');
  const players=users.map(({name,face,total=0})=>({
    name,face,total,delta:0,hu:0,hand:[],melds:[],river:[],won:[],give:null,received:[],
    lack:null,drawn:null,passed:0
  }));
  const g={players,red,mode:opts.mode==='flow'?'flow':'battle',dealer,wall:pack.slice(),direction,
    phase:'exchange',step:1,turn:dealer,offer:null,last:null,afterKong:false,
    log:[],first:null,reason:'',roundEnd:[]};
  for(let n=0;n<53;n++)players[(dealer+n)%4].hand.push(g.wall.pop());
  for(const p of players)sorted(p.hand);
  return g;
}
function phase(g,next){
  g.phase=next;
  g.step++;
}
function exchange(g,p,ids){
  if(p.give)throw Error('已经提交换牌');
  if(!R.exchangeOK(p.hand,ids))throw Error('请选择同一花色的三张手牌');
  p.give=ids.slice();
  if(g.players.some(q=>!q.give))return;
  // All four selections are sealed before a single tile changes owner.
  g.players.forEach((q,i)=>{
    q.received=g.players[(i+4-g.direction)%4].give.slice();
    q.hand=sorted(q.hand.filter(id=>!q.give.includes(id)).concat(q.received));
  });
  phase(g,'lack');
}
function declare(g,p,s){
  if(p.lack!==null)throw Error('已经定缺');
  if(![0,1,2].includes(s))throw Error('请选择万、筒或条');
  p.lack=s;
  if(g.players.every(q=>q.lack!==null))phase(g,'play');
}
function settle(g,kind,seat,from,points,details={}){
  const delta=[0,0,0,0];
  for(const i of from){delta[i]-=points;delta[seat]+=points}
  g.players.forEach((p,i)=>{p.delta+=delta[i];p.total+=delta[i]});
  g.log.push({kind,seat,from,points,delta,...details});
}
function close(g,reason){
  g.reason=reason;
  g.offer=null;
  phase(g,'end');
  if(reason==='三家已胡')return;
  const stats=g.players.map(p=>{
    if(p.hu)return {state:'已胡'};
    if(R.missing(p.hand,p.lack))return {state:'花猪'};
    const list=R.waits(p.hand,p.melds,p.lack,g.red);
    return list.length?{state:'听牌',points:Math.max(...list.map(x=>x.points))}:{state:'未听'};
  });
  g.roundEnd=stats;
  const lost=seats.filter(i=>['花猪','未听'].includes(stats[i].state));
  for(const ev of g.log.slice()){
    if(ev.kong&&lost.includes(ev.seat)){
      for(const i of ev.from)settle(g,'退税',i,[ev.seat],ev.points);
    }
  }
  for(const i of seats){
    if(stats[i].state!=='花猪'){
      const pigs=seats.filter(j=>stats[j].state==='花猪');
      if(pigs.length)settle(g,'查花猪',i,pigs,16);
    }
    if(stats[i].state==='听牌'){
      const payers=lost.filter(j=>stats[j].state==='未听');
      if(payers.length)settle(g,'查大叫',i,payers,stats[i].points);
    }
  }
}
function draw(g,seat,kong=false){
  if(!g.wall.length)return close(g,'牌墙已摸完');
  g.turn=seat;
  const p=g.players[seat];
  p.drawn=kong?g.wall.shift():g.wall.pop();
  p.passed=0;
  p.hand.push(p.drawn);
  sorted(p.hand);
  g.afterKong=kong;
  phase(g,'play');
}
function advance(g,from){
  if(g.mode==='battle'&&g.players.filter(p=>p.hu).length>=3)return close(g,'三家已胡');
  draw(g,opponents(g,from)[0]);
}
function result(g,seat,offer=null){
  const p=g.players[seat],base=R.win(p.hand,p.melds,p.lack,offer?.t??null);
  if(!base)return null;
  const labels=base.labels.slice();
  let fan=base.fan;
  if(!offer){fan++;labels.push('自摸')}
  if(offer?.rob){fan++;labels.push('抢杠胡')}
  else if(g.afterKong){fan++;labels.push(offer?'杠上炮':'杠上花')}
  if(!g.wall.length){fan++;labels.push(offer?'海底炮':'海底捞月')}
  return {labels,fan,points:2**Math.min(fan,4)};
}
function hu(g,i,offer=null){
  const p=g.players[i],self=!offer;
  const value=result(g,i,offer);
  const tile=self?p.drawn??p.hand.at(-1):offer.id;
  if(self){
    // The winning draw leaves the concealed hand. In flow the original wait stays locked.
    p.hand.splice(p.hand.indexOf(tile),1);
    p.drawn=null;
    p.won.push(tile);
  }
  const from=self?opponents(g,i):[offer.from];
  settle(g,self?'自摸':offer.rob?'抢杠胡':'点炮胡',i,from,value.points,{...value,t:face(tile),hu:true});
  if(g.first===null)g.first=i;
  p.hu++;
}
function sameWait(p,t,kind,red){
  if(!p.hu)return true;
  // After the first win, a kong must leave exactly the same set of winning faces.
  if(p.drawn!==null&&face(p.drawn)!==t)return false;
  const before=p.hand.filter(x=>x!==p.drawn);
  const after=p.hand.filter(x=>face(x)!==t);
  const sets=p.melds.filter(m=>m.t!==t).concat({kind,t});
  const key=(hand,melds)=>R.waits(hand,melds,p.lack,red).map(w=>w.t).join(',');
  return key(before,p.melds)===key(after,sets);
}
function ownOptions(g,i){
  const p=g.players[i],c=R.count(p.hand),kongs=[];
  // No second draw, win or self-declared kong directly after claiming a pung.
  const fresh=p.drawn!==null||!g.last;
  if(fresh&&g.wall.length){
    for(let t=0;t<27;t++)if(c[t]&&suit(t)!==p.lack){
      const kind=c[t]===4?'hidden':p.melds.some(m=>m.t===t&&m.kind==='peng')?'added':null;
      if(kind&&sameWait(p,t,kind,g.red))kongs.push({kind,t});
    }
  }
  return {hu:fresh?result(g,i):null,kongs,legal:R.legal(p.hand,p.lack,p.hu>0,p.drawn)};
}
function reactOptions(g,i,o){
  const p=g.players[i];
  if(o.t===27||suit(o.t)===p.lack)return null;
  let hu=result(g,i,o);
  if(hu&&hu.points<=p.passed)hu=null;
  const n=p.hand.filter(id=>face(id)===o.t).length;
  const peng=!o.rob&&!p.hu&&n>=2;
  const kong=!o.rob&&g.wall.length>0&&n===3&&sameWait(p,o.t,'open',g.red);
  return hu||peng||kong?{hu,peng,kong}:null;
}
function offerTile(g,from,id,rob=false){
  const o={from,id,t:face(id),rob,choices:{},answers:{}};
  for(const seat of opponents(g,from)){
    const options=reactOptions(g,seat,o);
    if(options)o.choices[seat]=options;
  }
  g.offer=o;
  phase(g,'react');
  resolve(g);
}
function discard(g,i,id){
  const p=g.players[i];
  if(!p.hand.includes(id))throw Error('这张牌不在手中');
  if(!R.legal(p.hand,p.lack,p.hu>0,p.drawn).includes(id))
    throw Error(p.hu?'胡牌后只能打刚摸的牌':'请先打完缺门牌（'+R.suits[p.lack]+'）');
  p.hand.splice(p.hand.indexOf(id),1);
  p.river.push(id);p.lastOut=id;
  p.drawn=null;
  g.last={seat:i,id,kind:'discard'};
  offerTile(g,i,id);
}
function kong(g,seat,kind,t,from=null,id=null){
  const p=g.players[seat];
  const hand=p.hand.filter(x=>face(x)===t);
  p.hand=p.hand.filter(x=>face(x)!==t);
  p.drawn=null;
  if(kind==='added'){
    const m=p.melds.find(m=>m.t===t);
    m.kind=kind;m.ids.push(...hand);
  }else{
    if(kind==='open')hand.push(id);
    p.melds.push({kind,t,ids:hand,from});
  }
  const label={hidden:'暗杠',open:'直杠',added:'补杠'}[kind];
  const payers=kind==='open'?[from]:opponents(g,seat);
  settle(g,label,seat,payers,kind==='added'?1:2,{kong:true,...(kind==='hidden'?{}:{t})});
  g.last={seat,kind,...(kind==='hidden'?{}:{t})};
  draw(g,seat,true);
}

function resolve(g){
  const o=g.offer,order=opponents(g,o.from);
  if(order.some(i=>o.choices[i]?.hu&&!o.answers[i]))return;
  const winners=order.filter(i=>o.answers[i]==='hu');
  if(!winners.length&&order.some(i=>o.choices[i]&&!o.answers[i]))return;
  g.offer=null;
  const source=g.players[o.from];
  if(winners.length){
    if(o.rob){
      source.hand.splice(source.hand.indexOf(o.id),1);
      source.river.push(o.id);
      source.drawn=null;
    }
    for(const i of winners)hu(g,i,o);
    g.last={seat:o.from,kind:o.rob?'rob':'hu',id:o.id,winners};
    return advance(g,winners.at(-1));
  }
  if(o.rob)return kong(g,o.from,'added',o.t);
  const seat=order.find(i=>['peng','kong'].includes(o.answers[i]));
  if(seat===undefined)return advance(g,o.from);
  source.river.pop();
  if(o.answers[seat]==='kong')return kong(g,seat,'open',o.t,o.from,o.id);
  const p=g.players[seat];
  const two=p.hand.filter(x=>face(x)===o.t).slice(0,2);
  p.hand=p.hand.filter(id=>!two.includes(id));
  p.melds.push({kind:'peng',t:o.t,ids:two.concat(o.id),from:o.from});
  g.last={seat,kind:'peng',t:o.t};
  g.turn=seat;
  g.afterKong=false;
  phase(g,'play');
}
function pending(g){
  switch(g.phase){
    case 'exchange':return seats.filter(i=>!g.players[i].give);
    case 'lack':return seats.filter(i=>g.players[i].lack===null);
    case 'play':return [g.turn];
    case 'react':return seats.filter(i=>g.offer.choices[i]&&!g.offer.answers[i]);
    default:return [];
  }
}
function act(g,seat,m){
  if(!seats.includes(seat)||!pending(g).includes(seat))throw Error('当前无需你操作');
  const p=g.players[seat],op=m?.op;
  if(g.phase==='exchange'){
    if(op!=='exchange')throw Error('请先换三张');
    return exchange(g,p,m.ids);
  }
  if(g.phase==='lack'){
    if(op!=='lack')throw Error('请先定缺');
    return declare(g,p,m.suit);
  }
  if(g.phase==='react'){
    const o=g.offer,c=o.choices[seat];
    if(op!=='pass'&&(!['hu','peng','kong'].includes(op)||!c[op]))throw Error('不能这样接牌');
    if(c.hu&&op!=='hu')p.passed=c.hu.points;
    o.answers[seat]=op;
    return resolve(g);
  }
  if(op==='discard')return discard(g,seat,m.id);
  const opts=ownOptions(g,seat);
  if(op==='hu'&&opts.hu){
    hu(g,seat);
    g.last={seat,kind:'self',t:face(p.won.at(-1))};
    return advance(g,seat);
  }
  if(op==='kong'){
    const k=opts.kongs.find(x=>x.t===m.tile);
    if(!k)throw Error('这张牌不能杠');
    if(k.kind==='added')return offerTile(g,seat,p.hand.find(x=>face(x)===k.t),true);
    return kong(g,seat,'hidden',k.t);
  }
  throw Error('请确认当前可用的操作');
}
function auto(g,i){
  const p=g.players[i];
  if(g.phase==='exchange')return {op:'exchange',ids:R.suggestExchange(p.hand)};
  if(g.phase==='lack')return {op:'lack',suit:R.suggestLack(p.hand)};
  if(g.phase==='react'){
    const c=g.offer.choices[i];
    if(c.hu)return {op:'hu'};
    if(c.kong)return {op:'kong'};
    if(c.peng){
      const pairs=R.count(p.hand).filter(n=>n>=2).length;
      if((p.melds.length||pairs<5)&&!R.waits(p.hand,p.melds,p.lack,g.red).length)return {op:'peng'};
    }
    return {op:'pass'};
  }
  const opts=ownOptions(g,i);
  if(opts.hu)return {op:'hu'};
  if(opts.kongs.length)return {op:'kong',tile:opts.kongs[0].t};
  return {op:'discard',id:R.suggestDiscard(p,g.red)};
}
function view(g,me){
  const ended=g.phase==='end',choosing=g.phase==='exchange'||g.phase==='lack';
  const players=g.players.map((p,i)=>{
    const self=i===me;
    const publicInfo={name:p.name,face:p.face,total:p.total,delta:p.delta,hu:p.hu,count:p.hand.length,
      river:p.river.slice(),lastOut:p.lastOut,won:p.won.slice(),
      melds:p.melds.map(({kind,t,from})=>kind==='hidden'&&!self&&!ended?{kind}:{kind,t,from}),
      lack:choosing&&!self?null:p.lack};
    if(choosing)publicInfo.ready=g.phase==='exchange'?!!p.give:p.lack!==null;
    if(self||ended)publicInfo.hand=p.hand.slice();
    if(self){
      publicInfo.drawn=p.drawn;
      if(choosing){publicInfo.give=p.give?.slice();publicInfo.received=p.received.slice()}
    }
    return publicInfo;
  });
  const offer=g.offer?{from:g.offer.from,t:g.offer.t,rob:g.offer.rob}:null;
  const needed=pending(g).includes(me);
  let actions=null;
  if(needed){
    if(choosing)actions={};
    else if(offer)actions=g.offer.choices[me];
    else actions=ownOptions(g,me);
  }
  return {players,red:g.red,mode:g.mode,phase:g.phase,step:g.step,turn:g.turn,dealer:g.dealer,left:g.wall.length,
    direction:g.phase==='exchange'?null:g.direction,last:g.last,offer,actions,
    log:g.log.slice(),reason:g.reason,roundEnd:g.roundEnd};
}
module.exports={create,shuffle,pending,act,auto,view};
