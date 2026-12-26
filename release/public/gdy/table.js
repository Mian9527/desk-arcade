'use strict';
const hand=$('#hand'),strip=$('#strip'),desk=$('#center');
const selected=new Set(),bubbles=new Map();
const mine=()=>state.game.players[state.me];
const mineNow=()=>state.game.turn===state.me;
const onAuto=()=>state.users.find(u=>u.seat===state.me)?.auto===true;
const signed=n=>n>0?'+'+n:String(n);
const person=i=>i===state.me?'你':esc(state.game.players[i].name);
let descending=read('order')==='desc',hints=[],hintIndex=0,meaning='',drag=null,blastTimer,handKey='';
function cancelTable(){
  selected.clear();drag=null;handKey='';meaning='';hintIndex=0;
  clearTimeout(blastTimer);$('#blast').hidden=true;
  for(const {timer} of bubbles.values())clearTimeout(timer);
  bubbles.clear();
}
function bubble(seat,text){
  clearTimeout(bubbles.get(seat)?.timer);
  const timer=setTimeout(()=>{
    $('#bubble-'+seat)?.remove();bubbles.delete(seat);
  },3000);
  bubbles.set(seat,{text,timer});showBubble(seat);
}
function showBubble(i){
  const data=bubbles.get(i),seat=$('[data-seat="'+i+'"]');
  if(!data||!seat)return;
  $('#bubble-'+i)?.remove();
  const el=document.createElement('span');
  el.className='speech';el.id='bubble-'+i;el.textContent=data.text;seat.append(el);
}
function seatMove(g,i){
  const last=g.log.findLast(e=>e.seat===i);
  return last?.move?'<div class="last-move spread" data-play-seat="'+i+'">'+
    last.move.cards.map((id,k)=>C.front(id,false,last.move.values[k])).join('')+'</div>':last?.pass?'<em>不出</em>':'';
}
const seatLabels={
  bot:'电脑',auto:'托管',offline:'离线待回',offlineAuto:'离线 · 托管',
  takenOver:'已离开 · 电脑接手',expired:'已超时 · 电脑接手',left:'已离席'
};
function renderSeat(i,where){
  const g=state.game,p=g.players[i],mode=state.seatStates[i];
  const me=i===state.me,turn=i===g.turn;
  const status=seatLabels[mode];
  const action=me?'':seatMove(g,i)||(turn?'<em>'+(mode==='offline'?'等候重连':'出牌中')+'</em>':'');
  const backs=Array.from({length:Math.min(p.count,5)},()=>'<i class="back"></i>').join('');
  const count='<span class="count '+(p.count===1?'one':'')+'">'+p.count+' 张</span>';
  return '<div class="seat '+where+(turn?' current':'')+'" data-seat="'+i+'">'+
    '<div class="photo">'+C.avatar(p.face)+(g.dealer===i?'<b class="dealer">庄</b>':'')+'</div>'+
    '<div class="seatInfo"><b class="name">'+esc(p.name)+'</b>'+
    '<small class="score" title="累计分数">'+signed(p.total)+' 分</small>'+
    (me?'':'<div class="backs">'+backs+count+'</div>')+
    (status?'<small class="tag">'+status+'</small>':'')+'</div>'+action+'</div>';
}
const layout=[[],[],['north'],['upperL','upperR'],['left','north','right'],
    ['left','upperL','upperR','right'],['left','farL','north','farR','right']];
function seats(){
  const g=state.game;
  // Draw seats clockwise from the viewer. The next turn is the rightmost seat.
  $('#seats').innerHTML=layout[g.players.length].map((pos,j)=>renderSeat((state.me+j+1)%g.players.length,pos)).join('')+
    '<div id="myPlay">'+seatMove(g,state.me)+'</div>';
  $('#me').innerHTML=renderSeat(state.me,'self');
  fitSpread();
  for(const seat of bubbles.keys())showBubble(seat);
}
function pile(changed){
  const g=state.game,m=g.top,event=g.log.at(-1);
  const pack=g.deckSize>R.PACK_SIZE?'<span class="twoPacks">两副牌 · </span>':'';
  $('#stock').innerHTML='<span class="stockBack back"></span><b>'+pack+'余 '+g.left+' 张</b><span class="multiple">× '+R.bombMultiplier(g.bombs)+'</span>';
  if(!changed)return;
  if(m){
    desk.innerHTML='<div class="lead"><b>'+person(m.seat)+'</b><span>'+R.caption(m)+'</span></div>';
  }else{
    const won=event?.draw;
    const note=!won?'':!won.length?'牌堆已空':won.length===1?person(won[0])+'补了 1 张':won.length===g.players.length?'每人补了 1 张':'最后 '+won.length+' 张已补完';
    desk.innerHTML='<div class="openTurn"><small>第 '+g.trick+' 圈</small><strong>'+person(g.turn)+'先出</strong>'+(note?'<span>'+note+'</span>':'')+'</div>';
  }
  if(event?.move&&R.bomb(event.move)){
    const el=$('#blast');
    clearTimeout(blastTimer);el.hidden=false;
    el.innerHTML='<b>'+R.caption(event.move)+'</b>'+Array.from({length:16},(_,i)=>'<i style="--i:'+i+'"></i>').join('');
    blastTimer=setTimeout(()=>el.hidden=true,760);
  }
}
function fitSpread(){
  const board=$('#board');
  for(const row of play.querySelectorAll('.last-move')){
    const n=row.childElementCount,seat=row.parentElement;
    const own=seat.id==='myPlay',side=seat.matches('.left,.right');
    const width=board.clientWidth,height=board.clientHeight;
    const narrow=matchMedia("(max-width:720px),(max-aspect-ratio:4/5)").matches;
    const space=own?Math.min(390,width*.68):side?
      Math.min(280,width*(narrow ? .265 : .17)):Math.min(310,width*.285);
    const size=Math.min(own?60:81.6,Math.max(31.2,height*(narrow ? .1104 : .126)),space/(1+(n-1)*.42));
    const step=Math.min(size+3,(space-size)/Math.max(1,n-1));
    row.classList.toggle('overlap',step<size);
    row.style.setProperty('--cw',size+'px');
    row.style.setProperty('--step',step+'px');
  }
}
function layoutHand(){
  if(play.hidden||!hand.clientWidth)return;
  const n=hand.childElementCount;
  if(!n)return;
  const space=hand.clientWidth-4,height=hand.clientHeight;
  const rows=n>(space<490?10:16)?2:1,cols=Math.ceil(n/rows);
  const size=Math.min(151,Math.max(44,(height-24)/(rows===1?1.4:2.02)),space/(1+(cols-1)*.42));
  const step=Math.min(size+6,(space-size)/Math.max(cols-1,1));
  hand.classList.toggle('overlap',step<size);
  hand.style.setProperty('--cw',size+'px');
  hand.style.setProperty('--span',(size+(cols-1)*step)+'px');
  for(const [i,c] of [...hand.children].entries()){
    const line=Math.floor(i/cols),count=line?n-cols:cols;
    c.style.left=((hand.clientWidth-size)/2+(i%cols-(count-1)/2)*step)+'px';
    c.style.bottom=(rows===2&&line===0?size*.62:0)+'px';
    c.style.zIndex=String(i+1);
  }
}
function renderHand(){
  const p=mine(),ids=descending?p.hand.slice().reverse():p.hand;
  const key=ids.join('.')+'/'+p.fresh;
  if(key===handKey)return;
  handKey=key;
  hand.innerHTML=ids.map(id=>C.front(id,true)).join('');
  [...hand.children].forEach((c,i)=>{
    if(+c.dataset.id===p.fresh)c.classList.add('fresh');
    if(!state.game.log.length){c.classList.add('deal');c.style.setProperty('--i',i)}
  });
  layoutHand();
}
function syncSelection(){
  for(const b of hand.children){
    const pressed=selected.has(+b.dataset.id);
    if(b.getAttribute('aria-pressed')!==String(pressed))b.setAttribute('aria-pressed',pressed);
  }
}
function interpretations(list,current){
  const allRuns=list.every(m=>m.kind==='run');
  return '<span class="meanings" role="group" aria-label="选择王的用法">'+list.map(m=>{
    const active=m.key===current.key;
    const label=R.caption(m)+' · '+R.wildText(m);
    const title=allRuns?m.values.map(n=>R.faces[n]).join('·'):R.caption(m);
    return btn('wild','<i aria-hidden="true">'+(active?'✓':'')+'</i>'+title,'change',
      'data-meaning="'+m.key+'" aria-pressed="'+active+'" aria-label="'+label+'" title="'+label+'"');
  }).join('')+'</span>';
}
function controls(){
  if(play.hidden)return;
  const g=state.game,turn=mineNow(),auto=onAuto(),ready=turn&&!auto&&!pending;
  const possible=R.forms([...selected],g.top,state.opts);
  const choice=possible.find(c=>c.key===meaning)||possible[0];
  meaning=choice?.key||'';
  syncSelection();
  const label=$('#turn');
  let info;
  if(state.seatStates[g.turn]==='offline')info='等待 <b>'+person(g.turn)+'</b> 重连';
  else if(auto)info='电脑托管中';
  else if(!turn)info='<b>'+person(g.turn)+'</b> 出牌中';
  else if(pending)info='';
  else if(!hints.length)info=g.top?'要不起':'大小王不能单出';
  else if(choice){
    const sub=R.wildText(choice);
    const text=R.caption(choice)+(sub?' · '+sub:'');
    info=possible.length>1?interpretations(possible,choice):text;
  }else if(selected.size)info=R.invalid([...selected],g.top,state.opts,hints);
  else info=g.top?R.follow(g.top,hints):'';
  const cue='<strong>'+icon('cards')+(possible.length>1?(possible.every(m=>m.kind==='run')?'选顺子':'选牌型'):'轮到你出牌')+'</strong>';
  label.innerHTML=ready?cue+(info?'<span class="advice">'+info+'</span>':''):info;
  play.classList.toggle('myturn',ready);
  $('#myMove').hidden=!ready;
  updateTitle();
  $('#pass').disabled=!ready||!!(hints.length&&(!g.top||state.opts.forced));
  $('#pass').classList.toggle('gold',ready&&!hints.length);
  $('#hint').disabled=!ready||!hints.length;
  $('#go').disabled=!ready||!choice;
  $('#auto').innerHTML=icon('bot')+(auto?'取消托管':'托管');
  $('#auto').classList.toggle('lit',auto);
  $('#speed').hidden=!state.solo;
  $('#speed').innerHTML=icon('speed')+(state.fast?'快速':'常速');
  $('#speed').classList.toggle('lit',state.fast);
}
function paintTable(prev,changed){
  const g=state.game;
  if(prev?.game?.phase!=='play'||prev.handNo!==state.handNo){
    cancelTable();
  }
  if(changed){
    drag=null;
    if(prev?.game?.turn===state.me||prev?.handNo!==state.handNo)selected.clear();
    hintIndex=0;meaning='';
    hints=mineNow()?R.suggest(mine().hand,g.top,state.opts,g.players.some((p,i)=>i!==state.me&&p.count===1)):[];
    const e=g.log.at(-1);
    tone(mineNow()&&!onAuto()?'turn':e?.move&&R.bomb(e.move)?'bomb':e?.draw?.includes(state.me)?'draw':e?.move?'play':'pass');
  }
  seats();pile(changed);renderHand();controls();
  if(changed&&modal.open&&modal.classList.contains('history'))historyView();
}
const sizing=new ResizeObserver(()=>requestAnimationFrame(()=>{layoutHand();fitSpread()}));
sizing.observe(hand);sizing.observe($('#board'));
function clearCards(){
  if(!selected.size)return false;
  selected.clear();hintIndex=0;meaning='';controls();return true;
}
function toggleCard(id){
  if(selected.has(id))selected.delete(id);
  else selected.add(id);
  meaning='';hintIndex=0;tone('tap');controls();
}
function updateDrag(last){
  const {first,prior,add,ids}=drag;
  drag.last=last;
  selected.clear();for(const id of prior)selected.add(id);
  for(let k=Math.min(first,last);k<=Math.max(first,last);k++){
    if(add)selected.add(ids[k]);else selected.delete(ids[k]);
  }
  hintIndex=0;meaning='';controls();tone('tap');
}
hand.onpointerdown=e=>{
  const card=e.target.closest('[data-id]');
  if(!card||e.button!==0||!e.isPrimary||pending||onAuto())return;
  e.preventDefault();wakeAudio();
  const id=+card.dataset.id,ids=[...hand.children].map(c=>+c.dataset.id);
  drag={pointer:e.pointerId,ids,first:ids.indexOf(id),prior:[...selected],add:!selected.has(id)};
  hand.setPointerCapture(e.pointerId);updateDrag(drag.first);
};
hand.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const card=document.elementFromPoint(e.clientX,e.clientY)?.closest('#hand .card');
  if(!card)return;
  const idx=drag.ids.indexOf(+card.dataset.id);
  if(idx>=0&&idx!==drag.last)updateDrag(idx);
};
hand.onlostpointercapture=()=>{drag=null};
hand.onclick=e=>{
  const card=e.target.closest('[data-id]');
  if(card&&e.detail===0&&!pending&&!onAuto())toggleCard(+card.dataset.id);
};
play.addEventListener('click',e=>{
  if(e.target.closest('#board')&&!e.target.closest('button'))clearCards();
});
play.addEventListener('contextmenu',e=>{
  if(e.button!==2)return;
  e.preventDefault();
  // A touch long press can also open a context menu. Only a mouse plays cards.
  if((e.pointerType&&e.pointerType!=='mouse')||e.sourceCapabilities?.firesTouchEvents||drag)return;
  if(selected.size)issue('play');
});
function issue(op){
  if(play.hidden||!mineNow()||pending||onAuto())return;
  const passing=op==='pass';
  if($(passing?'#pass':'#go').disabled)return;
  pending=send(op,passing?{}:{cards:[...selected],key:meaning});
  controls();
}
function historyView(){
  const g=state.game;
  const counts=R.unseen(g.deckSize,[...mine().hand,...g.log.flatMap(e=>e.move?.cards||[])]);
  const counter=counts.slice(3).map((n,i)=>'<div class="'+(n?'':'zero')+'"><b>'+R.faces[3+i]+'</b><span>'+n+'</span></div>').join('');
  const list=g.log.slice().reverse().map(e=>{
    const name=person(e.seat);
    const m=e.move;
    const draw=e.draw?.length?'<p>第 '+e.trick+' 圈结束 · '+(e.draw.length===1?person(e.draw[0])+'补 1 张':e.draw.length+' 人补牌')+'</p>':'';
    return draw+'<div class="entry"><small>'+e.trick+'</small><b>'+name+'</b><div>'+(e.pass?'不出':C.mini(m))+'</div></div>';
  }).join('');
  const html='<div id="counter" aria-label="未见牌数">'+counter+'</div><p>'+packName(g.players.length)+'共 '+g.deckSize+' 张。未见牌数不含自己的手牌和已打出的牌。</p><div class="log">'+(list||'<p>还没人出牌。</p>')+'</div>';
  if(modal.open&&modal.classList.contains('history')){
    const pos=modal.scrollTop;
    $('#updates').innerHTML=html;modal.scrollTop=pos;
  }else dialog('出牌记录','<div id="updates">'+html+'</div>','history');
}
function resultView(){
  const g=state.game,win=g.winner===state.me;
  const name=g.winner<0?'平局':win?'你赢了！':person(g.winner)+' 获胜';
  const people=g.players.map((p,i)=>({...p,i})).sort((a,b)=>b.delta-a.delta);
  // The end frame is the first public frame with all hands available.
  const positions=layout[people.length];
  const hands=['self',...positions].map((pos,j)=>{
    const i=(state.me+j)%people.length,p=g.players[i],won=g.winner===i;
    const status=seatLabels[state.seatStates[i]];
    const cards=won?g.top.cards:p.hand;
    const faces=cards.map((id,k)=>C.front(id,false,won?g.top.values[k]:undefined)).join('');
    return '<div class="showdown '+pos+(won?' winner':'')+'" data-seat="'+i+'">'+
      '<b>'+C.avatar(p.face)+'<span>'+esc(p.name)+(won?' · '+R.caption(g.top):'')+
      (status?'<small class="seatStatus">'+status+'</small>':'')+'</span></b>'+
      '<div class="spread overlap" style="--n:'+cards.length+'">'+faces+'</div></div>';
  }).join('');
  const results=people.map(p=>'<div class="resultRow '+(g.winner===p.i?'winner':'')+'"><div class="resultName">'+C.avatar(p.face)+
    '<b>'+esc(p.name)+'</b>'+(p.i===state.me&&p.name!=='我'?'<small>我</small>':'')+'</div><div class="reveal">'+
    (p.hand.length?(p.shut?'未出 ×2':p.hand.length+' 张'):'出完')+'</div>'+
    '<b class="delta">'+signed(p.delta)+'</b><b>'+signed(p.total)+'</b></div>').join('');
  const again=state.host&&state.canAgain?btn('again','再来一局','gold'):'';
  const next=state.solo?btn('quit','回到首页'):state.host?btn('lobby','返回房间'):btn('quit','离开房间');
  final.innerHTML='<div class="felt"></div>'+hands+'<div class="panel report"><div class="outcome">'+icon('trophy')+'<h2>'+name+'</h2></div>'+
   '<p>第 '+state.handNo+' 局 · '+g.bombs+' 炸 · 全桌 ×'+R.bombMultiplier(g.bombs)+'</p>'+
   '<div class="resultRow headerRow"><span>玩家</span><span>剩牌</span><span>本局分</span><span>累计分</span></div>'+
   results+'<div class="row">'+btn('history','牌记')+next+again+'</div>'+(!state.host?'<p>等待房主继续</p>':'')+'</div>';
}
Object.assign(ops,{
  history:historyView,pass:()=>issue('pass'),play:()=>issue('play'),
  hint(){
    if(play.hidden||$('#hint').disabled)return;
    const choice=hints[hintIndex++%hints.length];
    selected.clear();for(const id of choice.cards)selected.add(id);
    meaning=choice.key;tone('tap');controls();
  },
  wild(button){
    if(!mineNow()||pending||onAuto())return;
    const list=R.forms([...selected],state.game.top,state.opts);
    const choice=list.find(m=>m.key===button.dataset.meaning);
    if(!choice)return;
    const keyboard=button.matches(':focus-visible');
    meaning=choice.key;
    controls();tone('tap');
    if(keyboard)$('#turn [aria-pressed="true"]').focus({preventScroll:true});
  },
  sort(){
    descending=!descending;save('order',descending?'desc':'asc');
    renderHand();controls();tone('tap');
  },
  auto(){
    clearCards();send('auto',{on:!onAuto()});
  },
  speed(){
    fast=!state.fast;save('fast',fast?'yes':'no');
    send('speed',{fast});
  }
});
boot();
