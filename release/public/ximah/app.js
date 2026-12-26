'use strict';
(() => {
const E=Ximah, $=id=>document.getElementById(id), sheet=$('sheet');
const KEY='ximah.match', seats=[0,1,2,3], signed=n=>n>0?'+'+n:String(n);
const who=i=>E.names[i], lbl=E.label;
globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:who}));
let s=null,table=0,extras={},sound=true,fast=false,tid,screen='home',choice=-1,tip='',ctx;
let slot=null,sort=0;
const titles=['原序','花色','成组'];
const checkboxes={seven:'可胡七对 ×2',eyes:'平胡限定二五八将',only:'只炸不胡（只许自摸）',two:'点杠改为 2 分',rotate:'自定 · 流局下家接庄'};
const button=(id,str,hot=false)=>`<button data-act="${id}" class="${hot?'hot':''}">${str}</button>`;
function storage(key,value){
  try{
    if(value===undefined)return localStorage.getItem(key);
    if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
  }catch{$('notice').textContent='浏览器存储不可用，进度仅在本页有效。'}
}
function save(){
  slot=s.phase==='end'&&s.round===s.rounds?null:s;
  storage(KEY,slot?E.pack(s):null);
}
function tone(kind){
  if(!sound)return;
  try{
    ctx??=new AudioContext();
    if(ctx.state==='suspended')ctx.resume();
    const notes={win:[440,554,659,880],end:[440,330,220],deal:[392,587],call:[659,494],drop:[240],pick:[520]};
    (notes[kind]||notes.pick).forEach((f,i)=>{
      const a=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.095;
      a.type='sine';a.frequency.setValueAtTime(f,t);a.frequency.exponentialRampToValueAtTime(f*(kind==='drop'?.5:1.01),t+.06);
      g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.1,t+.008);
      g.gain.exponentialRampToValueAtTime(.001,t+(kind==='drop'?.075:.21));
      a.connect(g).connect(ctx.destination);a.start(t);a.stop(t+.23);
    });
  }catch{}
}
function active(on){window.ArcadeSolo?.active(on)}
function modal(mode,title,html){
  clearTimeout(tid);active(false);screen=mode;
  sheet.innerHTML=`<h2>${title}</h2>${html}`;
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
}
function home(){
  clearTimeout(tid);active(false);screen='home';sheet.close();s=null;
  $('pause').hidden=$('game').hidden=true;$('home').hidden=false;
  $('tables').innerHTML=E.profiles.map((p,i)=>`<button data-table="${i}" aria-pressed="${i===table}"><b>${p.name}</b><span>${p.desc}</span></button>`).join('');
  $('brief').textContent=description(E.rules(table,extras));
  $('custom').textContent=(Object.values(extras).some(Boolean)?'已调整 · ':'')+'桌规与选项　›';
  $('resume').hidden=!slot;
  if(slot)$('resume').textContent=`续玩 · ${slot.r.name}　${slot.round} / ${slot.rounds} 局　›`;
}
function description(r){
  return (r.rotate?'流局换庄': '流局连庄')+' · '+(r.winner?'谁胡谁坐庄':'闲家胡则庄家下家接庄')+' · '+(r.seven?'可七对':'四组一将')+(r.eyes?' · 二五八将':'')+(r.only?' · 只自摸':'')+(r.direct===2?' · 点杠2分':'');
}
function rulebook(r){
  const score=r.multi?'平胡 1 分，七对（四张算两对）、龙七对、大对、金钩钓或清一色 2 分，兼有取高。自摸三家各付原分，抢补杠由补杠家付牌型分的 3 倍。暗杠、补杠各家付 1 分，点杠者单付 1 分。':
    r.id===3?'平胡 1 分，自摸每家也付 1 分。仅胡家计杠，每位付分者加付明杠（含补杠）1 分、暗杠 2 分。双方炮子之和另加一次。':
    `平胡 1 分${r.seven?'，七对 2 分（四张算两对）':''}。自摸每家付双份。付款或收分一方是庄家，胡分再翻倍。另加双方炮子之和，自摸炮子也翻倍，庄家不翻炮子。暗杠每家付 2 分，补杠每家付 1 分，点杠者单付 ${r.direct} 分。`;
  return `<h3>${r.name}　·　${r.desc}</h3>
  <p>${description(r)}。${r.multi?'一炮多响由点炮者坐庄。':'多人接同一张时，按出牌方向最近的一家胡。'}${r.reserve?'余十张':'摸完'}且最后打出的牌无人胡即流局。${r.id===3?'流局不计分。':'杠分随杠记入，流局保留。'}</p>
  <p>${score} ${r.only?'本桌不能接炮或抢杠。':'点炮一家付，抢补杠也算点炮。'}${r.eyes?'平胡的对子只能是数牌二、五、八，七对不受限。':''}</p>
  <p>${r.multi?'过碰、过胡锁住该张到自己摸、碰或杠。放过补杠，本局不能再补那一张。':'放过胡牌后，同一张暂不能再接胡，直到自己摸、吃、碰或杠。'} 暗杠不亮牌面，不可抢。</p>
  <small>依据多种民间打法整理。未统一的计分组合、留底和过牌细节按本桌约定。</small>`;
}
function guide(){
  const r=s?.r||E.rules(table,extras);
  modal('help','西安麻将 · 玩法',`<p>${r.pao?'先看手牌选 0～4 个炮子，选 0 也能开局。炮子越多，胡牌时两方分差越大。':''}庄家先出，按你 → 阿槐 → 小雁 → 秦叔的方向轮转。电脑自动行动，你的摸牌也自动完成。</p>
  <h3>凑齐四组和一对</h3><p>一组可以是同门连数（如二三四万）、三张一样的刻子，或四张一样的杠。将是两张一样的牌。${r.chi?'风箭牌只能凑相同，不能连。可吃上家的弃牌凑顺子。':'本桌不能吃。'} 两张相同可碰第三张，三张可杠第四张。胡优先于碰杠，最后才轮到吃。</p>
  <p>吃碰后打出一张。摸牌后可暗杠四张，或为碰过的牌补杠。杠后从牌尾补摸。最后一张仅能胡或过。</p>
  <h3>操作</h3><p>点手牌预选，再点同一张或按「打出」，按「取消选牌」撤销预选。方向键选牌，回车出牌，H 提示，Esc 暂停。提示里的余量只扣除自己已知和桌上可见的牌。八局赛按累计积分排名，连庄也算一局，逐步自动保存。</p>
  ${rulebook(r)}<footer>${button('back','知道了',true)}</footer>`);
  window.ArcadeSolo?.guide?.('#sheet>h2');
}
function setup(){
  modal('setup','桌规与选项',`<div id="checks">${Object.entries(checkboxes).filter(([k])=>table<2||k==='rotate').map(([k,v])=>`<label><input type="checkbox" name="${k}" ${extras[k]?'checked':''}> ${v}</label>`).join('')}</div><section id="review">${rulebook(E.rules(table,extras))}</section><footer>${button('back','取消')}${button('confirm','采用桌规',true)}</footer>`);
}
function readChecks(){return Object.fromEntries(Array.from(sheet.querySelectorAll('input'),el=>[el.name,el.checked]))}
sheet.onchange=()=>{$('review').innerHTML=rulebook(E.rules(table,readChecks()))};
function newGame(n,confirmed=false){
  if(slot&&!confirmed)return modal('replace','另开一桌？',`<p>新牌局将替换本机正在保存的${slot.r.name}第 ${slot.round} 局。</p><footer>${button('back','取消')}${button('new'+n,'确认开局',true)}</footer>`);
  s=E.start(table,n,extras);save();tone('deal');enter();
}
function enter(){
  $('game').hidden=false;$('home').hidden=true;
  sheet.close();choice=-1;tip='';sort=1;
  run();
}
function run(){
  sheet.close();screen='play';active(true);render();
}
function pause(){
  if(screen==='play')showPause();
}
function showPause(){
  modal('paused','牌局暂停',`<p>${s.r.name} · 第 ${s.round} 局　牌山余 ${E.left(s)} 张</p><footer>${button('leave','回主菜单')}${button('restart','重开')}${button('back','继续对局',true)}</footer>`);
}
function tile(t,klass=''){
  return `<span class="tile mj-stone ${klass}" title="${lbl(t)}" aria-label="${lbl(t)}">${window.MJTiles.face(lbl(t))}</span>`;
}
function melds(p,i){
  return p.m.map(b=>`<span class="meld">${b.tiles.map(t=>b.k==='dark'&&i!==0?'<span class="tile mj-stone back"></span>':tile(t)).join('')}</span>`).join('');
}
function seat(i){
  const p=s.p[i],last=s.phase==='react'&&s.turn===i;
  return `<section class="seat seat${i} ${i===s.turn?'turn':''}">
  <div class="player"><b>${who(i)}${i===s.dealer?'<em>庄</em>':''}</b><span>${signed(s.total[i]+(s.phase==='end'?0:s.delta[i]))} 分</span>
  ${s.r.pao?`<span>炮 ${s.phase==='pao'?'–':p.pao}</span>`:''}<small>${p.h.length} 张</small></div>
  <div class="sets">${melds(p,i)}</div>
  <div class="river">${(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')}${p.d.map((t,j)=>tile(t,last&&j===p.d.length-1?'fresh':'')).join('')}</div></section>`;
}
function center(){
  const taking=['rob','react'].includes(s.phase);
  return `<div id="center"><small>牌山余 <b>${E.left(s)}</b> 张</small>${taking?tile(s.last.t,'big'):'<div class="seal">長<br>安</div>'}<strong>${s.phase==='pao'?'请下炮子':s.note}</strong></div>`;
}

function hand(){
  const h=s.p[0].h, c=E.count(h);
  const order=h.map((t,j)=>({t,j,draw:j===h.length-1&&s.turn===0&&s.drawn&&['pao','play'].includes(s.phase)}));
  if(sort)order.sort((a,b)=>a.draw-b.draw||(sort===2?c[b.t]-c[a.t]:0)||a.t-b.t);
  return order;
}
function actionName(a){
  const t=Number(a.match(/\d+/)?.[0]);
  if(a.startsWith('chi'))return '吃 '+(t%9+1)+(t%9+2)+(t%9+3)+lbl(t)[1];
  if(a.startsWith('dark'))return '暗杠 '+lbl(t);
  if(a.startsWith('add'))return '补杠 '+lbl(t);
  if(a.startsWith('d'))return '打出 '+lbl(t);
  return {pass:'过',pong:'碰',open:'明杠',win:s.phase==='play'?'自摸':s.phase==='rob'?'抢杠胡':'胡'}[a]||a[1]+' 炮';
}
function controls(){
  const opts=E.legal(s), me=s.p[0],myTurn=s.phase==='play'&&s.turn===0;
  $('sort').textContent='理牌 · '+titles[sort];$('hint').disabled=!opts.length;
  $('say').textContent=s.phase==='pao'?'下炮子 · 双方相加计分':myTurn?'轮到你 · 选牌再点出牌':opts.length?s.note+'，请应牌':who(s.turn)+'行动中';
  $('hand').innerHTML=hand().map(({t,j,draw})=>`<button aria-label="${lbl(t)}${draw?' 新摸':''}" data-index="${j}" ${myTurn?'':'disabled'} class="${j===choice?'chosen ':''}${draw?'drawn':''}">${tile(t)}</button>`).join('');
  let msg=s.phase==='pao'?'选 0 也能开局。炮子越多，胡牌输赢分差越大。':myTurn?'点两次同一张打出，或用 ← → 和回车。':opts.length?'可选择操作，或过牌等待下一次机会。':s.events.slice(-2).join('　·　');
  if(choice>=0||me.h.length%3===1){
    const w=E.waits(E.view(s,0),me.h[choice]);
    if(w.length)msg=(choice>=0?'打'+lbl(me.h[choice])+'，':'')+'听 '+w.map(a=>lbl(a.t)+'×'+a.n).join('、')+'（最多）';
    else if(choice>=0)msg='已选 '+lbl(me.h[choice])+'　·　再点一次打出';
  }
  $('info').textContent=tip?tip+'　'+msg:msg;
  $('actions').innerHTML=opts.filter(a=>!/^d\d/.test(a)).map(a=>button(a,actionName(a),a==='win'||a==='p0'||a==='pong')).join('')+
    (myTurn?choice>=0?button('cancel','取消选牌')+button('d'+me.h[choice],actionName('d'+me.h[choice]),true):'<button disabled>请选择手牌</button>':opts.length?'':'<span class="waiting">◆　◆　◆</span>');
}
function render(){
  clearTimeout(tid);
  $('pause').hidden=s.phase==='end';
  $('round').textContent=`第 ${s.round} / ${s.rounds} 局`;
  $('rule').textContent=s.r.name+(s.r.only?' · 只自摸':'')+(s.r.eyes?' · 258将':'');
  $('felt').innerHTML=seat(2)+seat(3)+center()+seat(1)+seat(0);
  if(s.phase==='end')return result();
  controls();
  if(!E.legal(s).length)tid=setTimeout(()=>{if(screen==='play')advance('auto')},fast?180:s.phase==='play'?490:650);
}
function advance(a){
  E.step(s,a);save();choice=-1;tip='';
  tone(s.phase==='end'?s.result.details.some(w=>!w.i)?'win':'end':s.phase==='react'?'drop':s.drawn?'pick':'call');
  render();
}
function ledger(){
  return '<h3>积分明细</h3>'+ (s.ledger.map(l=>`<div class="line"><b>${who(l.from)} → ${who(l.to)}</b><span>${l.why}</span><b>${l.value} 分</b></div>`).join('')||'<p>本局暂无积分转移。</p>');
}
function result(){
  globalThis.ArcadeShowdown?.solo(s,E,who,{tiles:true});
  const {mode,details,tile:t,from}=s.result;
  const over=s.round===s.rounds;
  const rank=seats.slice().sort((i,j)=>s.total[j]-s.total[i]);
  const leaders=rank.filter(i=>s.total[i]===s.total[rank[0]]).map(who).join('、');
  const title=details.length?details.map(w=>who(w.i)).join('、')+' · '+mode:'流局';
  modal('result',title,`<p>第 ${s.round} 局　${details.length?(mode==='自摸'?'':who(from)+'供牌 · ')+lbl(t):'可摸牌已尽'}　${over?'已结束':'下局'+who(s.next)+'坐庄'}</p>
  ${details.map(w=>{
    const p=s.p[w.i],h=p.h.slice();if(mode==='自摸')h.pop();
    return `<h3>${who(w.i)} · ${w.type}　${w.base} 底分</h3><div class="reveal">${melds(p,0)}${h.sort((a,b)=>a-b).map(x=>tile(x)).join('')}${tile(t,'fresh')}</div>`;
  }).join('')}
  <h3>${over?'本场第一 · '+leaders:'本场积分'}</h3>
  ${rank.map(i=>`<div class="line"><b>${who(i)} ${i===s.dealer?'庄':''}</b><span>${s.r.pao?s.p[i].pao+' 炮 · ':''}本局 ${signed(s.delta[i])} 分</span><b>累计 ${signed(s.total[i])} 分</b></div>`).join('')}
  ${ledger()}
  ${s.round>1?'<h3>你的历局</h3>'+s.records.map((x,j)=>`第 ${j+1} 局 ${x.mode} ${signed(x.delta[0])}　`).join(''):''}
  <footer>${button('menu','回主菜单')}${over?button('again','再来一场',true):button('next','下一局',true)}</footer>`);
}
function hint(){
  if(screen!=='play'||!E.legal(s).length)return;
  const a=E.choose(E.view(s,0));
  if(/^d\d/.test(a))choice=s.p[0].h.indexOf(Number(a.slice(1)));
  tip='建议'+actionName(a)+'。';controls();
}
function select(j){
  if(screen!=='play'||s.phase!=='play'||s.turn!==0)return;
  if(choice===j)return advance('d'+s.p[0].h[j]);
  choice=j;tip='';controls();tone('pick');
}
function back(){
  if(screen==='leave')return showPause();
  const help=screen==='help';
  if(s)run();else home();
  if(help)$('guide').focus({preventScroll:true});
}
sheet.oncancel=e=>{e.preventDefault();if(screen==='result')home();else back()};
sheet.onclick=e=>{
  const a=e.target.closest('button')?.dataset.act;
  if(a==='menu')home();
  else if(a==='back')back();
  else if(a==='confirm'){extras=readChecks();home()}
  else if(a==='leave')modal('leave','离开牌桌？',`<p>对局将暂停，回主菜单后可以续玩。当前预选的牌不会保留。</p><footer>${button('back','取消')}${button('menu','确认离开',true)}</footer>`);
  else if(a==='restart')modal('reset','重开整场？',`<p>当前对局和累计积分将清零，沿用当前桌规。</p><footer>${button('back','继续对局')}${button('again','确认重开',true)}</footer>`);
  else if(a==='again')newGame(s.rounds,true);
  else if(a==='next'){E.step(s,'next');save();tone('deal');enter()}
  else if(a?.startsWith('new'))newGame(Number(a.slice(3)),true);
};
$('actions').onclick=e=>{
  const a=e.target.closest('button')?.dataset.act;
  if(screen!=='play'||!a)return;
  if(a==='cancel'){choice=-1;tip='';controls();return}
  if(E.legal(s).includes(a))advance(a);
  else $('info').textContent='当前不能这样操作，请按牌桌提示选择。';
};
$('hand').onclick=e=>{const j=e.target.closest('button')?.dataset.index;if(j!=null)select(+j)};
$('tables').onclick=e=>{const i=e.target.closest('button')?.dataset.table;if(i!=null&&table!==+i){table=+i;extras={};home();tone('pick')}};
$('resume').onclick=()=>{
  s=slot;table=s.r.id;extras={seven:s.r.id<2&&s.r.seven,eyes:s.r.eyes,two:s.r.direct===2,only:s.r.only,rotate:s.r.rotate};enter();
};
$('quick').onclick=()=>newGame(1);
$('tour').onclick=()=>newGame(8);
$('guide').onclick=guide;$('custom').onclick=setup;
$('book').onclick=()=>modal('log','本局牌谱',ledger()+`<h3>最近在前</h3><p>${s.events.slice().reverse().join('<br>')}</p><footer>${button('back','继续对局',true)}</footer>`);
$('pause').onclick=pause;$('hint').onclick=hint;
$('sort').onclick=()=>{sort=(sort+1)%3;controls()};
$('speed').onclick=()=>{fast=!fast;$('speed').textContent=fast?'快速':'常速';render()};
const updateSound=()=>{$('audio').textContent=sound?'音效开':'音效关'};
$('audio').onclick=()=>{sound=!sound;storage('ximah.sound',sound?'1':'0');updateSound();tone('pick')};
for(const type of ['blur','arcade-pause','pagehide'])window.addEventListener(type,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('keydown',e=>{
  if(screen!=='play'||e.isComposing||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable]'))return;
  if(e.code==='Escape'){pause();return}
  if(e.code==='KeyH'){hint();return}
  if(s.turn!==0||s.phase!=='play')return;
  if(['ArrowLeft','ArrowRight'].includes(e.code)){
    e.preventDefault();const h=hand(),i=h.findIndex(a=>a.j===choice);
    choice=h[i<0?(e.code==='ArrowRight'?0:h.length-1):(i+(e.code==='ArrowLeft'?-1:1)+h.length)%h.length].j;
    tip='';controls();$('hand').querySelector('.chosen').focus({preventScroll:true});
  }else if(e.code==='Enter'&&!e.repeat&&choice>=0&&!e.target.closest?.('button,a')){
    e.preventDefault();select(choice);
  }
});
sound=storage('ximah.sound')!=='0';updateSound();
const raw=storage(KEY);
slot=E.unpack(raw);
if(raw!=null&&!slot)$('notice').textContent='旧存档损坏或版本不兼容，可重新开局。';
home();
})();
