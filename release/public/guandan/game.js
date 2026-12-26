'use strict';
(()=>{
const G=window.Guandan,$=id=>document.getElementById(id),app=$('app'),overlay=$('overlay');
const key='guandan.table.v1',settings='guandan.options.v1';
const labels={classic:'淮安经典',sport:'竞技桌'},places=['头游','二游','三游','末游'];
const teams=['我方','对手'],seats=['南','东','北','西'];
globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
globalThis.ArcadeTable?.watch(()=>({state:s,engine:G,names:who,me:seat,human,
 scores:i=>G.pip(s.levels[i%2])+' 级',scoreUnit:'级'}));
let s=null,duo=false,page='menu',panel='',prior='',timer,audio,request;
let table='classic',reset=true,pair=false,sound=true,fast=false,sort=0;
let selected=[],variant=0,hints=[],cursor=0,ready=false,seat=0;
function warn(msg){$('notice').hidden=false;$('notice').textContent=msg}
function noStore(){warn('本机存储不可用，最新进度仅在本页保留')}
try{
 const raw=localStorage.getItem(key);
 if(raw){
  const data=JSON.parse(raw);
  s=G.load(data?.state);
  if(s&&typeof data.duo==='boolean')duo=data.duo;
  else{s=null;warn('旧存档不完整，请另开一桌')}
 }
}catch(e){if(e instanceof SyntaxError)warn('旧存档无法读取，请另开一桌');else noStore()}
try{
 const prefs=JSON.parse(localStorage.getItem(settings));
 sound=prefs?.sound!==false;fast=prefs?.fast===true;
}catch{}
function store(){
 try{localStorage.setItem(key,JSON.stringify({duo,state:G.save(s)}));$('notice').hidden=true}catch{noStore()}
}
function preferences(){
 try{localStorage.setItem(settings,JSON.stringify({sound,fast}))}catch{noStore()}
}
function tune(notes,span=.085){
 if(!sound)return;
 try{
  audio??=new AudioContext();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  notes.forEach((n,i)=>{
   const t=audio.currentTime+i*span*.75,o=audio.createOscillator(),g=audio.createGain();
   o.type='triangle';o.frequency.value=n;g.gain.setValueAtTime(.001,t);
   g.gain.exponentialRampToValueAtTime(.09,t+.008);
   g.gain.exponentialRampToValueAtTime(.001,t+span*1.7);
   o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+span*2);
  });
 }catch{}
}
const btn=(id,label,cls='',disabled=false)=>`<button data-do="${id}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`;
const who=p=>duo?['南席','东家','北席','西家'][p]:['你','东家','搭档','西家'][p];
const human=p=>p===0||duo&&p===2;
const mine=()=>human(s.turn);
const round=()=>s.history.length+Number(s.phase!=='end');
const mode=()=>s.short?'一副速战':s.table==='classic'?'过 A 长局':'八副赛';
function sync(){
 clearTimeout(timer);
 const live=page==='game'&&!panel;
 if(live)window.ArcadeSolo?.active(true);
 else window.ArcadeSolo?.active(false);
 app.inert=Boolean(panel);
 $('pause').hidden=page!=='game';
 $('sound').textContent='音效'+(sound?'开':'关');
 if(live&&!mine())timer=setTimeout(computer,fast?130:!s.hands[0].length&&!duo?260:670);
}
function menu(){
 page='menu';panel='';overlay.hidden=true;overlay.replaceChildren();sync();
 const classic=table==='classic',intro='两副牌，争头游。红桃配百搭，对家来接风。';
 app.innerHTML=`<section class="lobby">
  <div class="art"><div><small>淮水月夜　·　四人对家</small><h1>掼蛋</h1><p>${intro}</p></div></div>
  <div class="setup">
   <div class="eyebrow">开 桌 <i></i> 2 × 27 张 / 队</div>
   <small class="summary">${intro}</small>
   <div class="tabs">${btn('classic','淮安经典',classic?'on':'')}${btn('sport','竞技桌',classic?'':'on')}</div>
   <p class="intro">${classic?'还贡可任选一张。长局从 2 一路打到过 A，不限副数。':'还贡限 10 及以下，无则还最小。长局打满八副比较级数，过 A 提前赢。'}</p>
   <div class="setting">${btn('reset','自定 · 三次不过 A <b>'+(reset?'退回 2':'保留 A')+' ⇄</b>')}${btn('pair','入座 <b>'+(pair?'双人同屏 · 南北搭档':'单人 · 对战电脑')+' ⇄</b>')}</div>
   ${btn('quick','一副速战　›','primary wide')}
   ${btn('long',classic?'过 A 长局':'八副竞技赛','wide')}
   ${s?btn('resume',(s.phase==='end'&&s.result.winner!==null?'查看结算':'继续牌局')+' · '+labels[s.table]+' 第 '+round()+' 副','wide resume'):''}
   <small>速战按头游定胜负 · 进还贡从长局第二副开始</small>
  </div></section>`;
}
function popup(type,title,body,foot){
 panel=type;sync();
 overlay.hidden=false;
 overlay.innerHTML=`<section class="paper" role="dialog" aria-label="${title}"><h2>${title}</h2><div class="scroll">${body}</div><footer>${foot}</footer></section>`;
 overlay.querySelector('footer button')?.focus({preventScroll:true});
}
function hide(){
 panel='';overlay.hidden=true;overlay.replaceChildren();sync();
}
function pause(){
 if(page!=='game')return;
 if(duo){ready=false;selected=[];variant=cursor=0;paintTable()}
 popup('pause','牌局已暂停',`<p>${labels[s.table]} · ${mode()} · 第 ${round()} 副</p><p>我方 ${G.pip(s.levels[0])} 级　对手 ${G.pip(s.levels[1])} 级</p>`,
 btn('continue','继续游戏','primary')+btn('rules','玩法')+btn('restart','重新开局')+btn('menu','回主菜单'));
}
function rules(){
 prior=panel;
 popup('rules','掼蛋 · 玩法',$('manual').innerHTML,btn('close','知道了','primary'));
 window.ArcadeSolo?.guide?.('#overlay .paper>h2');
}
function openGame(){
 page=s.phase==='end'?'end':'game';ready=false;seat=0;
 hide();refresh();
}
function begin(short,again=false){
 request=again?[s.table,s.short,s.reset,duo]:[table,short,reset,pair];
 if(s&&s.result?.winner==null){
  prior=panel;
  popup('confirm','另开一桌？','<p>这一桌尚未打完。重新发牌会覆盖当前进度。</p>',btn('close','取消')+btn('confirm','重新发牌','primary'));
 }else start();
}
function start(){
 const [t,q,r,d]=request;duo=d;s=G.fresh(t,q,r);store();tune([330,494,659]);openGame();
}
function eventText(e){
 switch(e.type){
  case 'turn':return who(e.p)+'　'+G.title(e.m)+(e.m?'　'+e.m.cards.map(G.name).join(' '):'');
  case 'swap':return who(e.from)+' 贡 '+G.name(e.gift)+' → '+who(e.to)+' 还 '+G.name(e.back);
  case 'resist':return e.donors.map(who).join('、')+' 两张大王抗贡';
  case 'wind':return who(e.p)+' 接风';
  default:return who(e.p)+' 重新领出';
 }
}
function history(){
 const lines=s.log.slice().reverse().map(e=>`<li class="${e.type}">${eventText(e)}</li>`).join('');
 const rounds=s.history.map((r,i)=>`<li>第 ${i+1} 副 · ${teams[r.team]}头游　${r.order.map(who).join(' / ')}　${r.after.map(G.pip).join(' ∶ ')}</li>`).join('');
 prior='';popup('history','牌谱 · 第 '+round()+' 副',`<ol>${lines||'<li>刚刚发牌</li>'}</ol>${rounds?'<h3>整场回顾</h3><ol>'+rounds+'</ol>':''}`,btn('close',page==='end'?'返回结算':'回到牌桌','primary'));
}
function scorebar(){
 const side=i=>`<span class="team t${i}">${teams[i]} <b>${G.pip(s.levels[i])}</b>${s.fails[i]?'<small>失 A ×'+s.fails[i]+'</small>':''}</span>`;
 return `<div class="bar"><span>${labels[s.table]} · <em>${mode()} · </em>第 ${round()} 副</span>
  <div class="scores">${side(0)}<strong>打 ${G.pip(s.level)}</strong>${side(1)}</div>
  <div>${btn('history','牌谱')}${page==='game'?btn('fast',fast?'极速中':'加速',fast?'on':''):''}</div></div>`;
}
function end(){
  globalThis.ArcadeShowdown?.solo(s,G,who);
 page='end';sync();
 const r=s.result,w=r.winner;
 const detail=r.order.map((p,i)=>`<div class="rank t${p%2}">${places[i]}<b>${who(p)}</b>${teams[p%2]}</div>`).join('');
 const top=w===null?teams[r.team]+'拿下本副':w===-1?'平分秋色':teams[w]+(w===0?'胜利':'获胜');
 app.innerHTML=`<section class="result">
 <div class="eyebrow">${labels[s.table]} · ${mode()} · 第 ${round()} 副</div>
 <h1>${top}</h1>
 <div class="places">${detail}</div>
 <p>${teams[r.team]}头游 · ${['','搭档垫底','搭档第三','双上，对面双下'][r.step]} · 应升 ${r.step} 级</p>
 <p>${r.attempt?teams[r.bank]+(r.cleared?'成功过 A':r.reset?'三次冲 A 未过，退回 2':'未过 A，保留 A'):s.short?'速战按头游判胜':w===null?'升到 A 后还要再过 A':''}${w!==null&&!s.short&&!r.cleared?'　八副已满，按最终级数判胜':''}</p>
 <div class="totals">${teams.map((t,i)=>t+'　'+G.pip(r.before[i])+' → '+(r.cleared&&r.team===i?'过 A':G.pip(r.after[i]))).join('　　 ')}</div>
 <footer>${w===null?btn('next','下一副','primary'):btn('restart','再来一场','primary')}${btn('history','牌谱')}${btn('menu','回主菜单')}</footer></section>`;
}
function card(c){
 const r=G.rank(c),color=G.suit(c),red=color===1||color===3||r===16,free=G.wild(c,s.level);
 const chosen=selected.includes(c),joker=r>14,mark=free?'配':r===s.level?'级':'';
 const cls='card'+(red?' red':'')+(free?' wild':mark?' level':'')+(joker?' joker':'');
 const face=window.SeatCard(G,c);
 const valid=s.phase==='play'||G.exchangeChoices(s).includes(c);
 return `<button class="${cls}${chosen?' up':''}" data-card="${c}" aria-label="${G.name(c)}${free?'逢人配':mark?'级牌':''}" aria-pressed="${chosen}" ${!mine()||!valid?'disabled':''}>${face}${mark?'<small>'+mark+'</small>':''}</button>`;
}
function player(p){
 const pos=s.order.indexOf(p),n=s.hands[p].length;
 const last=s.log.findLast(e=>e.p===p&&e.type==='turn'&&s.target);
 let status=pos>=0?places[pos]:s.turn===p?'行动中':s.owner===p?'领跑':last?G.title(last.m):'等待';
 return `<div class="player p${p} t${p%2}${p===s.turn?' turn':''}">${window.SeatPlays?.(s,p,G,false)||''}
 <b>${seats[p]}</b><div><strong>${who(p)} ${n?'<em class="'+(n<=5?'low':'')+'">'+n+' 张</em>':''}</strong><small>${status}</small></div></div>`;
}
function center(){
 if(s.phase!=='play'){
  const gifts=s.phase==='back'?s.trades.map(t=>who(t.from)+' 贡 '+G.name(t.gift)+' → '+who(t.to)).join('　'):'最大牌进贡 · 逢人配除外';
  return `<div class="center"><strong>${s.trades.length===2?'双贡':'单贡'} · ${who(s.turn)}${s.phase==='give'?'进贡':'还贡'}</strong><p>${gifts}</p></div>`;
 }
 if(!s.target)return `<div class="center"><small>♥ ${G.pip(s.level)} 逢人配</small><strong>${who(s.turn)}${s.wind?'接风':'领出'}</strong><p>任意合法牌型</p></div>`;
 const m=s.target;
 const wild=m.as.filter((r,i)=>r!==G.rank(m.cards[i])).map(G.pip);
 return `<div class="center"><strong>${who(s.owner)} · ${G.title(m)}</strong>${wild.length?'<span>配作 '+wild.join('、')+'</span>':''}</div>`;
}
function paintTable(){
 const ticker=s.log.slice(-3).map(e=>'<span>'+eventText(e)+'</span>').join('');
 app.innerHTML=`<section class="game">${scorebar()}<div class="felt">
 ${[1,2,3].map(player).join('')}${center()}
 <div class="ticker">${ticker||'南北搭档　·　逆时针出牌'}</div></div><div id="rack"></div></section>`;
 paintRack();
}
function ordered(){
 const hand=s.hands[seat].slice(),freq=Array(17).fill(0);
 for(const c of hand)freq[G.rank(c)]++;
 const value=c=>G.power(G.rank(c),s.level);
 return hand.sort((a,b)=>(sort===1?freq[G.rank(b)]-freq[G.rank(a)]:sort===2?G.suit(a)-G.suit(b):0)||value(b)-value(a)||G.suit(a)-G.suit(b));
}
function paintRack(){
 const rack=$('rack');
 if(duo&&!ready){
  rack.innerHTML=`<div class="handoff">${mine()?'<p>请把设备交给'+who(s.turn)+'，另一位请移开视线。</p>'+btn('show',who(s.turn)+'看牌','primary'):'手牌已遮盖 · 等待'+who(s.turn)+'行动'}</div>`;return;
 }
 const hand=ordered(),cut=hand.length>14?Math.ceil(hand.length/2):hand.length;
 const row=a=>'<div class="row">'+a.map(c=>card(c)).join('')+'</div>';
 rack.innerHTML=`<div class="racktop">${window.SeatPlays?.(s,0,G,true)||''}${who(seat)} · ${hand.length} 张　<span>♥${G.pip(s.level)} 逢人配</span>${btn('sort','理牌 · '+['点数','张数','花色'][sort])}</div>
 <div class="hand">${hand.length?row(hand.slice(0,cut))+(cut<hand.length?row(hand.slice(cut)):''):'已走完 · '+places[s.order.indexOf(seat)]}</div><div id="controls"></div>`;
 controls();
}
function controls(){
 const box=$('controls');
 if(!box)return;
 if(!mine()){
  box.innerHTML=`<div class="wait">${who(s.turn)}正在${s.phase==='play'?'思考…':'换牌…'} ${!s.hands[0].length&&!duo?btn('finish','看完本副'):''}</div>`;return;
 }
 const exchanging=s.phase!=='play',list=G.choices(s,selected),m=list[variant];
 const valid=exchanging?selected.length===1:!!m;
 const verb=exchanging?s.phase==='give'?'进贡':'还贡':'出牌';
 let info=exchanging?s.phase==='give'?'选一张亮牌进贡':s.table==='classic'?'任选一张还贡':'限 10 及以下，若没有就还最小':
  !s.target?'你先出，点牌组合或按提示':hints.length?'压过'+G.title(s.target)+'，或不出':'没有更大牌，请点不出';
 if(selected.length)info=exchanging?verb+' '+G.name(selected[0]):m?G.title(m):'这组牌'+(s.target?'无法跟出':'不成牌型');
 box.innerHTML=`<div class="info" role="status">${info} ${list.length>1?btn('variant','换配法 '+(variant+1)+'/'+list.length):''}</div>
 <div class="actions">${btn('clear','撤选','',!selected.length)}${btn('hint','提示','',!hints.length)}
 ${exchanging?'':btn('pass','不出','',!s.target)}${btn('play',verb,'primary',!valid)}</div>`;
}
function refresh(){
 if(s.phase==='end'){end();return}
 selected=[];cursor=0;variant=0;
 if(!duo)ready=true;
 if(mine()){seat=s.turn;hints=G.suggestions(G.view(s))}
 paintTable();sync();
}
function after(){
 const e=s.log.at(-1);
 store();
 if(s.phase==='end')tune(s.result.winner===0||s.result.winner===null&&s.result.team===0?[392,494,587,784]:[392,330,262],.15);
 else if(e?.m?.tier)tune([165,330,659],.1);
 else if(!fast||human(e?.p))tune(e?.m?[440,554]:[262],.06);
 ready=false;refresh();
}
function computer(){if(page==='game'&&!panel&&!mine()){G.bot(s);after()}}
function choose(c){
 if(!mine()||!ready)return;
 cursor=0;variant=0;
 if(selected.includes(c))selected=selected.filter(x=>x!==c);
 else if(s.phase==='play')selected.push(c);
 else selected=[c];
 tune([selected.includes(c)?620:420],.045);paintRack();
 $('rack').querySelector('[data-card="'+c+'"]')?.focus({preventScroll:true});
}
function move(id){
 if(id==='sort'){sort=(sort+1)%3;paintRack();return}
 if(id==='show'){ready=true;paintRack();return}
 if(id==='finish'&&!duo&&!s.hands[0].length){
  while(s.phase!=='end')G.bot(s);
  after();return;
 }
 if(!mine()||!ready)return;
 const list=G.choices(s,selected);
 if(id==='pass'&&s.target){G.act(s);after();return}
 if(id==='play'){
  const m=list[variant];
  if(m||s.phase!=='play'&&selected.length){G.act(s,selected,m?.kind,m?.main);after()}
  return;
 }
 if(id==='clear'){selected=[];cursor=variant=0}
 if(id==='variant'&&list.length)variant=(variant+1)%list.length;
 if(id==='hint'&&hints.length){
  const m=hints[cursor++%hints.length];selected=m.cards.slice();
  variant=Math.max(0,G.choices(s,selected).findIndex(a=>a.kind===m.kind&&a.main===m.main));
 }
 paintRack();
}
function action(id){
 if(panel&&!['close','continue','rules','restart','menu','confirm','sound'].includes(id))return;
 switch(id){
  case 'sound':sound=!sound;preferences();$('sound').textContent='音效'+(sound?'开':'关');tune([523,659]);break;
  case 'classic':case 'sport':table=id;reset=id==='classic';menu();break;
  case 'pair':pair=!pair;menu();break;
  case 'reset':reset=!reset;menu();break;
  case 'quick':case 'long':begin(id==='quick');break;
  case 'resume':openGame();break;
  case 'confirm':start();break;
  case 'restart':begin(false,true);break;
  case 'next':G.next(s);store();openGame();break;
  case 'fast':fast=!fast;preferences();paintTable();sync();break;
  case 'menu':menu();break;
  case 'pause':pause();break;
  case 'rules':rules();break;
  case 'history':history();break;
  case 'close':{
   const restore=panel==='rules';
   if(prior==='pause')pause();else hide();
   // The shared guide restores focus after closing, but pause rebuilds its buttons.
   if(restore&&panel==='pause')queueMicrotask(()=>overlay.querySelector('[data-do="rules"]')?.focus({preventScroll:true}));
   break;
  }
  case 'continue':hide();break;
  default:if(page==='game')move(id);
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b||b.disabled||panel&&!overlay.contains(b))return;
 if(b.dataset.do)action(b.dataset.do);
 if(b.dataset.card)choose(Number(b.dataset.card));
});
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
  e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
 if(panel&&e.key==='Escape'){e.preventDefault();action(panel==='pause'?'continue':'close');return}
 if(panel||page!=='game')return;
 if(e.key==='Escape'){pause();return}
 if(!mine()||!ready)return;
 const key=e.key,card=e.target.closest?.('[data-card]');
 if(['ArrowLeft','ArrowRight'].includes(key)){
  const a=Array.from(app.querySelectorAll('[data-card]:enabled'));
  const i=a.indexOf(card);e.preventDefault();
  a[i<0?0:(i+(key==='ArrowLeft'?-1:1)+a.length)%a.length]?.focus();
 }else if(key==='Enter'&&(card||!e.target.closest?.('button,a'))){e.preventDefault();move('play')}
 else if(e.code==='KeyH'||e.code==='KeyP'){e.preventDefault();move(e.code==='KeyH'?'hint':'pass')}
});
for(const event of ['blur','arcade-pause'])window.addEventListener(event,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
menu();
})();
