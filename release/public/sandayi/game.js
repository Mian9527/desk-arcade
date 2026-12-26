'use strict';
(()=>{
const E=window.Sandayi, $=id=>document.getElementById(id);
const app=$('app'),sheet=$('sheet');
const seats=[0,1,2,3], wind=['南','东','北','西'], bots=['','小松','白桦','阿岭'];
const slot=n=>'sandayi.run.'+n;
globalThis.window?.ArcadeSolo?.track?.('cards',()=>m);
globalThis.ArcadeTable?.watch(()=>({state:{...m,dealer:m.bank},engine:E,names:who,info:seatInfo,me:mine(),humans:m.players}));
let m=null,id='anshan',players=1,sort=0,selected=[],info='',timer=null,review=false;
let shown=-1,modal='',paused=false,sound=true,audio,fast=false,pending=null;
const saves={};
function warn(msg){$('notice').hidden=false;$('notice').textContent=msg}
function write(key,value){
  try{localStorage.setItem(key,value)}
  catch{warn('本机无法写入，进度仅在当前页面保留')}
}
try{
  sound=localStorage.getItem('sandayi.sound')!=='off';
  for(const n of [1,8]){
    const raw=localStorage.getItem(slot(n));
    if(raw===null)continue;
    const run=E.decode(raw);
    if(run&&run.limit===n)saves[n]=raw;
    else warn('损坏的存档已跳过，可以重新开桌');
  }
}catch{warn('无法读取本机存档，本页仍可游玩')}
function save(){
  saves[m.limit]=E.encode(m);
  write(slot(m.limit),saves[m.limit]);
}
function note(kind){
  if(!sound)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    const tunes={tap:[520],play:[294,392],win:[392,494,587,784],loss:[392,330,247],start:[330,494,659]};
    tunes[kind].forEach((hz,i)=>{
      const t=audio.currentTime+i*.085,osc=audio.createOscillator(),gain=audio.createGain();
      osc.type='triangle';osc.frequency.value=hz;
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.09,t+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.18);
      osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.2);
    });
  }catch{}
}
function btn(go,label,cls='',disabled=false){
  return '<button data-go="'+go+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
}
const fmt=n=>n>0?'+'+n:n;
const who=i=>m.players===1&&i===0?'你':i<m.players?wind[i]+'家':bots[i];
const mine=()=>m.players===1?0:shown;
const active=()=>m&&m.phase!=='over'&&!review&&m.turn<m.players&&mine()===m.turn;
const running=()=>m&&m.phase!=='over';
const remaining=x=>x.phase!=='over'||x.log.length<x.limit;
function report(){
  window.ArcadeSolo?.active(!!running()&&!paused&&!modal&&(m.players===1||m.turn>=m.players||shown>=0||review));
  $('pause').hidden=!running()||paused;
  $('sound').textContent='音效'+(sound?'开':'关');
}
function menu(){
  const rows=[1,8].map(n=>{
    const run=E.decode(saves[n]),resume=run&&remaining(run);
    return '<div class="start">'+btn('new'+n,n===1?'快速开局':'八副长赛',n===1?'gold':'dark')+
      (resume?btn('load'+n,'续玩 · 第 '+run.log.length+' 副<small>'+E.tables[run.id].name+' / '+run.players+' 人</small>','resume'):'<small>'+(n===1?'打一副，争末墩':'轮流首叫，累计排名')+'</small>')+'</div>';
  }).join('');
  const t=E.tables[id];
  const intro='一副牌 · 四方坐 · 三家合力破独庄';
  app.innerHTML=`<section class="lobby">
    <div class="poster"><div><span class="seal">关东</span><h1>三打一</h1>
    <p>${intro}</p></div></div>
    <div class="ticket">
      <div class="eyebrow">雪 夜 牌 桌　 /　 选 桌</div>
      <p class="cabinet-intro">${intro}</p>
      <div class="tabs">${Object.entries(E.tables).map(([key,x])=>btn('table'+key,x.name,id===key?'chosen':'')).join('')}</div>
      <p class="details"><b>60 至 ${t.max} 分</b>　${t.note}</p>
      <div class="people"><span>同屏人数</span>${[1,2,3,4].map(n=>btn('seat'+n,n,n===players?'chosen':'')).join('')}<small>${players===4?'四位真人':'另有 '+(4-players)+' 位电脑'}</small></div>
      ${rows}
      <footer>${btn('rules','玩法与桌规 ↗')}<small>家庭积分 · 本机保存</small></footer>
    </div></section>`;
}
function tile(c,t,cls='',action=false,disabled=false){
  const suit=E.suit(c),face=E.face(c),val=E.value(c);
  const tag=action?'button':'span',tr=E.group(c,t)===4;
  return `<${tag} class="card ${cls} ${suit===1||suit===3||c===53?'red':''} ${tr?'tr':''} ${c>=52?'joker':''}" ${action?'data-go="card'+c+'" aria-pressed="'+selected.includes(c)+'"':''} aria-label="${E.name(c)}${tr?' 主':''}${val?' '+val+'分':''}" ${disabled?'disabled':''}>
    ${window.SeatCard(E,c)}${val?'<small>'+val+'</small>':''}
    </${tag}>`;
}
function mini(list){
  return '<div class="mini">'+list.map(c=>tile(c,m.trump)).join('')+'</div>';
}
function scoreboard(){
  return '<div class="scores">'+seats.map(i=>`<div class="${m.totals[i]===Math.max(...m.totals)?'ahead':''}">${who(i)}${m.bank===i?' · 庄':''}<strong>${fmt(m.totals[i])}</strong>${m.result?'<small>本副 '+fmt(m.result.delta[i])+'</small>':''}</div>`).join('')+'</div>';
}
function end(){
  globalThis.ArcadeShowdown?.solo(m,E,who);
  const r=m.result,done=m.limit===m.log.length,best=Math.max(...m.totals);
  const winners=seats.filter(i=>m.totals[i]===best).map(who).join('、');
  const champ=done&&m.limit>1;
  const headline=champ?winners+'夺冠':m.players===1?(r.delta[0]>0?'你赢了':'惜败'):!m.bid?who(r.seat)+'比输':r.lost?'闲家胜':'庄家胜';
  app.innerHTML=`<section class="result">
    <div class="eyebrow">${E.tables[id].name}　 /　 第 ${m.log.length} 副 · ${r.label}</div>
    <h2>${headline}</h2>
    ${m.bid?`<p>${who(m.bank)}叫 ${m.bid} · ${E.flowers[m.trump]}主　${r.lost?'闲家胜':'庄家胜'} · 末墩归${who(m.history.at(-1).winner)}</p>
    <p>庄抓 ${m.solo}　闲抓 ${m.farm}　底分 ${r.base}${id==='home'?'（归末墩方）':'（不加给闲家）'}<br>闲方计 ${r.n}　破牌线 ${r.breakAt}${r.flipAt?'　翻牌线 '+r.flipAt:''}</p>
    ${mini(m.buried)}
    <p>叫分份数 ${r.unit} × ${r.label}倍率 ${r.factor} ＝ 每位闲家 ${fmt(r.delta[(m.bank+1)%4])}，庄家 ${fmt(r.delta[m.bank])}</p>`:
    `<p>四家都过，${who(r.seat)}比输，扣 3 分。其余各加 1 分。</p>${seats.map(i=>who(i)+' '+m.hands[i].filter(c=>r.byAce?E.rank(c)===14:E.fixed(c)).map(E.name).join(' ')+'（'+r.counts[i]+' 常主）').join('<br>')}`}
    <h3>${champ?'八副总榜':m.limit===1?'本副积分':'累计积分'}</h3>${scoreboard()}
    <div class="controls">${btn('menu','选桌')}${btn('log','牌谱')}${btn(done?'again':'next',done?'再来一场':'下一副','gold')}</div></section>`;
}
function seatInfo(i){
  const bid=m.bids.find(b=>b.seat===i);
  return m.phase==='bid'?(bid?(bid.bid||'过'):''):m.bank===i?'叫 '+m.bid:'';
}
function seatLabel(i){
  const text=m.phase==='bid'?seatInfo(i)||'待叫':m.bank===i?'庄 '+m.bid:'闲';
  return `<div class="player ${m.turn===i&&!review?'turn':''}"><b>${wind[i]}</b><span>${who(i)} · ${text}<small>${m.hands[i].length} 张　${fmt(m.totals[i])} 分</small></span></div>`;
}
function hud(){
  const t=E.tables[id],contract=m.phase!=='bid';
  const line=contract?E.lines(id,m.bid):null;
  return `<div class="hud"><div><b>${t.name}</b>　${m.log.length}/${m.limit} 副</div>
    <strong>${contract?(m.trump<0?'待定主':E.suits[m.trump]+E.flowers[m.trump]+'主')+' · 闲 '+m.farm+' / '+line.breakAt+' 破'+(line.flipAt?' · '+line.flipAt+' 翻':''):'最高叫 '+t.max+' · '+(m.bid?'已叫 '+m.bid:'等开叫')}</strong>
    <div>${btn('speed',fast?'快放':'常速')}${btn('log','牌谱')}</div></div>`;
}
function center(){
  const h=m.history.at(-1), pile=review?h.cards:m.pile;
  if(m.phase!=='play'){
    const original=mine()>=0?E.view(m,mine()).kitty:m.phase!=='bid'&&m.bid<=65?m.kitty:[];
    return `<div class="kitty"><div class="mini">${original.length?original.map(c=>tile(c,m.trump)).join(''):'<span class="card back"></span>'.repeat(6)}</div>
    <p>${m.phase==='bid'?'六张底牌 · 叫 70 起不亮底':original.length?(m.bid<=65?'原底 · 全桌可见':'原底 · 仅庄家可见'):'暗底 · 仅庄家可见'}</p></div>`;
  }
  const lead=pile.length?pile[0].seat:m.turn, winner=pile.length?E.top(pile,m.trump,id).seat:-1;
  if(globalThis.ArcadeTable){
    const summary=review?who(h.winner)+'收下 '+h.points+' 分':
      '第 '+(m.history.length+1)+' 墩'+(m.history.length===11?' · 末墩':'')+' · '+who(lead)+'领牌'+
      (pile.length?'<br>'+who(winner)+'暂大 · 桌面 '+E.sum(pile.map(x=>x.card))+' 分':'');
    return `<div class="tricks"><p>${summary}</p></div>`;
  }
  return `<div class="tricks"><p>${review?who(h.winner)+'收下 '+h.points+' 分':'第 '+(m.history.length+1)+' 墩 · '+(pile.length?'桌面 '+E.sum(pile.map(x=>x.card))+' 分':who(lead)+'领牌')}${!review&&m.history.length===11?'　末墩':''}</p>
    <div class="row">${seats.map(k=>{
      const i=(lead+k)%4, x=pile[k];
      return '<div data-place="'+((i-Math.max(0,mine())+4)%4)+'" class="'+(winner===i?'taking':'')+'">'+(x?tile(x.card,m.trump,k===pile.length-1?'fly':''):!review&&m.front?.[i]?tile(m.front[i][0],m.trump,'previous-play'):'<span class="card blank">'+wind[i]+'</span>')+'<small>'+who(i)+(winner===i?' ◆':'')+'</small></div>';
    }).join('')}</div></div>`;
}

function promptText(){
  if(review)return who(m.history.at(-1).winner)+'赢墩 · 下墩先出';
  if(!active())return who(m.turn)+({bid:'正在叫分',bury:'正在扣底',trump:'正在定主',play:'正在出牌'}[m.phase]);
  if(info)return info;
  if(m.phase==='bid')return '叫分越高越难守 · 不想坐庄可过';
  if(m.phase==='bury')return '点选六张暗扣'+(m.trump<0?'，稍后定主':'，再确认');
  if(m.phase==='trump')return '选主花色 · 双王和四张 2 永远为主';
  const lead=m.pile[0],g=lead?E.group(lead.card,m.trump):-1;
  const goal=id==='home'?'末墩收底':m.bank===mine()?'守住末墩':'抢末墩可直接赢';
  if(!lead)return '你领牌 · '+goal;
  return m.hands[m.turn].some(c=>E.group(c,m.trump)===g)?'须跟'+(g===4?'主牌':E.flowers[g]+'副牌')+' · '+goal:'缺门，可用主牌毙或垫副牌';
}
function controls(){
  if(!active())return '<span class="waiting">◆　◆　◆</span>';
  let actions='';
  if(m.phase==='bid')actions=E.choices(m).map(x=>btn('bid'+x,x||'过',x?'gold':'')).join('');
  if(m.phase==='trump')actions=seats.map(i=>btn('trump'+i,E.suits[i]+' '+E.flowers[i],'gold')).join('');
  if(m.phase==='play'||m.phase==='bury'){
    const bury=m.phase==='bury';
    actions=btn('clear','撤选','',!selected.length)+btn('send',bury?'确认扣底 '+selected.length+'/6':'出牌','gold',selected.length!==(bury?6:1));
  }
  return btn('hint','提示')+actions;
}
function hand(i){
  if(i<0)return '<div class="hand"></div>';
  const h=m.hands[i],play=active()&&m.phase==='play',pick=play||active()&&m.phase==='bury';
  const ok=play?E.legal(h,m.pile,m.trump):h;
  const cards=E.sorted(h,m.trump,id,sort);
  const cut=h.length>9?Math.ceil(h.length/2):h.length;
  const line=cs=>'<div class="line">'+cs.map(c=>tile(c,m.trump,selected.includes(c)?'picked':'',pick,!ok.includes(c))).join('')+'</div>';
  return '<div class="hand '+(h.length>12?'many':'')+'">'+line(cards.slice(0,cut))+(cut<h.length?line(cards.slice(cut)):'')+'</div>';
}
function table(){
  const i=mine(),self=Math.max(0,i);
  if(m.players>1&&m.turn<m.players&&shown<0&&!review){
    app.innerHTML=`<section class="pass"><div class="eyebrow">同 屏 交 接　 /　 第 ${m.log.length} 副</div>
      <h2>请交给${who(m.turn)}</h2><p>其他人请回避，接手后再看牌。</p>
      ${btn('show','我是'+who(m.turn)+' · 看牌','gold')}</section>`;
    return;
  }
  app.innerHTML=`<section class="board">${hud()}
    <div class="felt">
      <div class="north">${seatLabel((self+2)%4)}</div>
      <div class="west">${seatLabel((self+3)%4)}</div>
      ${center()}
      <div class="east">${seatLabel((self+1)%4)}</div>
    </div>
    <div class="rack">
      <div class="self">${seatLabel(self)}<span role="status">${promptText()}</span>${i>=0?btn('sort','理牌 · '+['花色','分值','点数'][sort]):'<span></span>'}</div>
      ${hand(i)}
      <div class="controls">${controls()}</div>
    </div></section>`;
}
function paint(){
  if(!m)menu();
  else if(paused)app.innerHTML=`<section class="pass"><h2>围炉歇一会</h2>
    <p>已暂停。返回选桌后，可从原模式续玩。</p>
    <div class="controls">${btn('menu','选桌')}${btn('restart','重开本场')}${btn('resume','继续游戏','gold')}</div></section>`;
  else if(m.phase==='over')end();
  else table();
  report();
}
function run(redraw=true){
  clearTimeout(timer);if(redraw)paint();else report();
  if(!running()||modal||paused)return;
  if(review){
    timer=setTimeout(()=>{review=false;run()},fast?520:1320);
  }else if(m.turn>=m.players){
    timer=setTimeout(()=>commit(E.advice(E.view(m)).a),fast?225:620);
  }
}
function commit(a){
  const before=m.history.length,prev=m.turn;
  E.move(m,a);
  selected=[];info='';
  if(m.phase==='over'||m.turn!==prev)shown=-1;
  review=running()&&m.history.length>before;
  save();
  note(running()?'play':m.players===1&&m.result.delta[0]<0?'loss':'win');
  run();
}
function reset(){
  shown=-1;review=false;paused=false;info='';selected=[];sort=0;fast=false;
  if(m){id=m.id;players=m.players;save();note('start')}
  run();
}
function launch(n){m=E.create(id,n,players);reset()}
function record(){
  const v=mine()>=0?E.view(m,mine()):null;
  const kitty=m.phase==='over'||m.phase!=='bid'&&m.bid<=65?m.kitty:v?.kitty;
  return scoreboard()+'<p>叫分　'+(m.bids.map(b=>who(b.seat)+' '+(b.bid||'过')).join(' → ')||'尚未叫分')+'</p>'+
    (kitty?.length&&m.bid?'<h3>原底</h3>'+mini(kitty):'')+
    (v?.buried.length?'<h3>扣底</h3>'+mini(v.buried):'')+
    '<h3>已收 '+m.history.length+' 墩 · 庄 '+m.solo+' / 闲 '+m.farm+'</h3>'+
    m.history.map((h,i)=>'<p class="entry">'+(i+1)+'　'+h.cards.map(p=>wind[p.seat]+E.name(p.card)).join('　')+'<br><b>'+who(h.winner)+' 收 '+h.points+' 分</b></p>').reverse().join('');
}
function dialog(type){
  clearTimeout(timer);modal=type;report();
  let title='',body='',actions=btn('close',running()&&!paused?'继续游戏':'返回','gold');
  if(type==='rules'){
    actions=btn('close','知道了','gold');
    title='三打一 · 玩法';body=$('guide').innerHTML.replace('<div id="variants"></div>',
      Object.values(E.tables).map(t=>'<h3>'+t.name+' · 最高 '+t.max+'</h3><p>'+t.note+t.detail+'</p>').join(''));
  }else if(type==='leave'){
    title='离开牌桌？';body='<p>本局尚未结束，返回后可从选桌页续玩。未确认的选牌不会保留。</p>';
    actions=btn('close','取消')+btn('leave','确认离开','gold');
  }else if(type==='replace'){
    title='重开本场？';body='<p>将覆盖原有的'+(pending===8?'八副长赛':'快速局')+'进度，重新洗牌并清零本场积分。</p>';
    actions=btn('close','取消')+btn('confirm','确定重开','gold');
  }else{
    title='本副牌谱';body=record();
  }
  sheet.innerHTML='<h2 id="heading">'+title+'</h2><div class="copy">'+body+'</div><div class="controls">'+actions+'</div>';
  if(!sheet.open)sheet.showModal();
  sheet.querySelector('.copy').scrollTop=0;
  if(type==='rules')window.ArcadeSolo?.guide?.('#heading');
}
function closeSheet(){
  modal='';sheet.close();
}
function pause(){
  if(running()&&!paused){
    // Leave the shared notes dialog and chat input on top of the paused table.
    if(modal)closeSheet();
    paused=true;
    if(m.players>1)shown=-1;
    run();
  }
}
function dispatch(go){
  if(go==='sound'){
    sound=!sound;write('sandayi.sound',sound?'on':'off');report();note('tap');return;
  }
  if(go==='pause'){pause();return}
  if(go==='resume'){paused=false;run();return}
  if(go==='log'||go==='rules'){dialog(go);return}
  if(go==='close'){closeSheet();run(false);return}
  if(go==='menu'){closeSheet();m=null;reset();return}
  if(go==='restart'){pending=m.limit;dialog('replace');return}
  if(go==='confirm'){closeSheet();launch(pending);return}
  if(go==='leave'&&modal==='leave'){location.assign('./');return}
  if(modal)return;
  note('tap');
  if(!m){
    if(go.startsWith('table'))id=go.slice(5);
    if(go.startsWith('seat'))players=Number(go.slice(4));
    if(go.startsWith('load')){m=E.decode(saves[go.slice(4)]);reset();return}
    if(go.startsWith('new')){
      pending=Number(go.slice(3));
      const old=E.decode(saves[pending]);
      if(old&&remaining(old))dialog('replace');
      else launch(pending);
      return;
    }
    paint();return;
  }
  if(go==='next'){E.deal(m);reset();return}
  if(go==='again'){launch(m.limit);return}
  if(go==='show'){shown=m.turn;run();return}
  if(go==='sort'){sort=(sort+1)%3;paint();return}
  if(go==='speed'){fast=!fast;run();return}
  if(!active())return;
  info='';
  if(go==='hint'){
    const {a,why}=E.advice(E.view(m));
    info=why;
    if(m.phase==='play')selected=[a];
    if(m.phase==='bury')selected=a;
  }else if(go.startsWith('card')){
    const c=Number(go.slice(4));
    if(selected.includes(c))selected=selected.filter(x=>x!==c);
    else if(m.phase==='play')selected=[c];
    else if(selected.length<6)selected.push(c);
    else info='已选满六张，先点选中的牌撤回';
  }else if(go==='clear')selected=[];
  else if(go==='send'){
    if(m.phase==='play'&&selected.length===1)commit(selected[0]);
    else if(m.phase==='bury'&&selected.length===6)commit(selected);
    else {info=m.phase==='bury'?'请选满六张再扣底':'请先选一张可出的牌';paint()}
    return;
  }else if(go.startsWith('bid')){commit(Number(go.slice(3)));return}
  else if(go.startsWith('trump')){commit(Number(go.slice(5)));return}
  paint();
}
document.addEventListener('click',e=>{
  // The shared exit guard only runs while the board is mounted.
  if(running()&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&
    app.querySelector('.pass')&&e.target.closest?.('header a[href="./"]')){
    e.preventDefault();dialog('leave');return;
  }
  const b=e.target.closest?.('button[data-go]');
  if(b&&!b.disabled)dispatch(b.dataset.go);
});
sheet.addEventListener('cancel',e=>{e.preventDefault();dispatch('close')});
window.addEventListener('keydown',e=>{
  if(!running()||paused||modal||e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
    e.target.closest?.('#arcade-chat,input,textarea,select,dialog,[contenteditable]')||document.querySelector('dialog[open]'))return;
  const go={KeyH:'hint',KeyR:'sort',KeyP:'pause',Enter:'send'}[e.code];
  if(!go||go==='send'&&e.target.closest?.('button,a'))return;
  e.preventDefault();dispatch(go);
});
window.addEventListener('blur',pause);
window.addEventListener('arcade-pause',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
paint();
})();
