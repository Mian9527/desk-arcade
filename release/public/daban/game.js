'use strict';
(()=>{
const E=window.Daban, $=id=>document.getElementById(id), app=$('app');
const preset=['草原桌','连珠桌'], seats=[0,1,2,3,4], names=['你','青隼','赤狐','白鹿','苍狼'];
globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
function totalsBySeat(){
 return seats.map(i=>session.games.reduce((n,item)=>n+(item.result?.points[i]??0),0));
}
globalThis.ArcadeTable?.watch(()=>{
 if(!g)return {state:g,scores:null};
 const v=E.view(g,viewer);
 return {state:g,engine:E,names:name,me:viewer,humans,scores:totalsBySeat(),scoreUnit:'分',
  info:i=>g.finish.includes(i)?'第 '+(g.finish.indexOf(i)+1)+' 名':badge(i,v)};
});
let session,g,humans=1,extra=false,screen='menu',back='menu',timer,viewer=-1,selected=[],hint=-1,sorted=false;
let speed=1,sound=true,audio,replace=0,cache={};
function warn(msg){$('warning').hidden=false;$('warning').textContent=msg}
function read(key){
 try{return localStorage.getItem('daban.'+key)}
 catch{warn('存储不可用，本页仍可对局');return null}
}
function store(key,data){
 try{localStorage.setItem('daban.'+key,data)}
 catch{warn('未写入本机，请留在本页继续')}
}
for(const limit of [1,5]){
 const raw=read('tour'+limit);
 if(raw!==null){
  const item=E.restore(raw);
  if(item?.limit===limit)cache[limit]=item;
  else warn('有一份进度损坏，已隔离，可重新开桌');
 }
}
sound=read('sound')!=='off';
function labelSound(){$('sound').textContent='音效 '+(sound?'开':'关')}
labelSound();
function chime(kind){
 if(!sound)return;
 try{
  audio??=new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  const tones={tap:[540],play:[330,494],take:[659,440,880],end:[392,494,587,784],pass:[230],call:[392,523,659]}[kind];
  tones.forEach((hz,i)=>{
   const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+i*.078;
   o.type=kind==='pass'?'sine':'triangle';o.frequency.value=hz;
   a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.055,t+.008);a.gain.exponentialRampToValueAtTime(.001,t+.21);
   o.connect(a).connect(audio.destination);o.start(t);o.stop(t+.23);
  });
 }catch{}
}
function btn(action,label,cls='',disabled=false){
 return '<button data-do="'+action+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
}
const sign=x=>x>0?'+'+x:String(x);
const seed=()=>Math.floor(Math.random()*4294967296);
const name=i=>humans===2&&i<2?'玩家'+(i+1):names[i];
const trump=s=>s<0?'待亮A':E.suits[s]+'A';
const ruleText=mode=>mode?'扩展炸弹 · 明搭档翻倍，主家与搭档按 2∶1 分':'基础炸弹 · 明搭档翻倍，主家与搭档平分';
function mode(id){
 clearTimeout(timer);screen=id;
 const active=id==='table';
 $('pause').hidden=!active;
 window.ArcadeSolo?.active(active);
 if(!active){app.className='';window.scrollTo(0,0)}
}
function menu(){
 mode('menu');viewer=-1;
 const saved=[1,5].map(n=>{
  const old=cache[n];if(!old)return '';
  const last=old.games.at(-1),done=last.result&&old.games.length===n;
  return btn('load'+n,(done?'查看':'继续')+(n===1?'单局':'五局')+' · '+preset[+last.extra]+' '+old.games.length+'/'+n,'link');
 }).join('');
 app.innerHTML=`<section class="hero">
 <div class="sky"></div><div class="intro">
 <div class="eyebrow">◆　内蒙古牌局　 /　五人双副　◆</div>
 <h1>打大<span>A</span></h1>
 <p class="tag">亮一张 A，找出藏在人群里的同伴。</p>
 <div class="picker">${preset.map((p,i)=>btn('preset'+i,p,+extra===i?'lit':'')).join('')}</div>
 <p class="summary">${ruleText(extra)}</p>
 <div class="people">${btn('solo','单人 · 对电脑',humans===1?'on':'')}${btn('duo','双人 · 同屏',humans===2?'on':'')}</div>
 <div class="launch">${btn('new1','快速一局　›','gold')}${btn('new5','五局巡游')}</div>
 <div class="saves">${saved||'单局与巡游分开自动保存'}</div>
 </div></section>`;
}
function commit(){
 cache[session.limit]=session;
 store('tour'+session.limit,E.save(session));
}
function openTour(tour){
 session=tour;g=tour.games.at(-1);humans=tour.humans;extra=g.extra;
 viewer=-1;selected=[];hint=-1;commit();advance();
}
function ask(n){
 replace=n;
 if(!cache[n]||cache[n].games.length===n&&cache[n].games.at(-1).result)return openTour(E.create(seed(),extra,humans,n));
 panel('replace','另开新桌？','<p>这会替换本机的'+(n===1?'单局':'五局巡游')+'进度。</p>',btn('confirm','重新发牌','gold')+btn('menu','取消'));
}
function panel(id,title,body,actions){
 mode(id);
 app.innerHTML=`<section class="wrap"><article class="sheet ${id}"><div class="eyebrow">◆　打 大 A　◆</div><h2>${title}</h2>${body}<div class="actions">${actions}</div></article></section>`;
}
function pause(){
 if(screen!=='table')return;
 viewer=-1;
 panel('paused','已暂停','<p>'+preset[+extra]+' · 第 '+session.games.length+' 局　 /　手牌已收好</p>',
 btn('resume','继续对局','gold')+btn('restart','重开本局')+btn('menu','回到菜单'));
}
function help(){
 const opener=document.querySelector('[data-do="help"]');
 const dialog=document.createElement('dialog');
 dialog.className='sheet help';
 dialog.setAttribute('aria-labelledby','rules-title');
 dialog.innerHTML=`<h2 id="rules-title">打大A · 玩法</h2><section class="rules" tabindex="0">
 <h3>一　亮A找同伴</h3>
 <p>两副共 108 张，随机起抓，逆时针发牌，前三席各 22 张，另两席各 21 张。本作整手发完从玩家 1 起依次询问。亮任一花色的 A 当主家，持另一张同花 A 的是搭档，其他三家是打方。同一人持两张就是独打。</p>
 <p>可只亮一张隐藏独打。无人亮则从起抓席找首位有 ♥A 的主家，被迫持双 ♥A 可交枪（−4，余家各 +1）。单亮后别家可亮同花一对 A 反主，改为明独打。明独打不能再反。定主后，另一张可亮明加倍并先出，否则主家先出。</p>
 <h3>二　怎么管牌</h3>
 <p>点牌抬起，再点取消。点「提示」可轮换合法组合，按出牌确认。领出可任意组，跟牌可过，之后还能跟。其余在场者连续全过，最大者重领；他已走完则逆时针传给首个未确定敌对的在场者。</p>
 <p>单张从小到大为 4 至 K、普通 A、2、3、小王、大王、大A。对子同点。单龙至少三连，双龙至少三连对，顺序 A 2 3 4 … Q K A，不能绕圈。普通牌同型等长比大小。大A组牌按普通 A 算，双大A除外。</p>
 <p>三张同点为蛋子，可管单龙、对子、普通单张。双龙须更大的等长双龙或四张大蛋起管。单王可用更大单张或四张大蛋起管，单大A须五张大蛋起管。</p>
 <h3>三　炸弹与取牌</h3>
 <p>草原桌从弱到强为蛋子、四至六张大蛋、双王、连珠蛋（三连三）、假八（两连四）、真七、真八、三王、四王、双大A。张数相同看点数，双王看大王张数。连组沿用龙的顺序。</p>
 <p>连珠桌从真七往上改为三王、四连蛋、假十、真八、五连蛋、假十二、四王、假十四、双大A。假十、十二、十四分别为相邻两组五张、六张、七张。</p>
 <p>用少一张的 4 取三至六张的蛋。如对 4 取三个 2，三个 2 进你的手，下家跟对 4。取到大A也不改变队伍。</p>
 <h3>四　头游和分数</h3>
 <p>任一方全走即结束。最先走的那位叫头游。全走方拿到头游才赢，否则和局。搭档局主方胜时按打方还剩几家计底分。打方胜时，主方两人未走计 3，只有主家未走计 2，只有搭档未走计 1。</p>
 <p>暗搭档局主家按底分的 2 倍、搭档 1 倍、每位打方 1 倍计输赢。明搭档局总分加倍，草原桌主方各 3 倍，连珠桌主家 4 倍、搭档 2 倍，打方各 2 倍。暗独打首出 +32，垫底 −32，其他和局，余家平摊；明独打翻倍。</p>
 <p>五局巡游累计最高者夺冠。仅本机娱乐分。两桌组合内蒙古流传的不同牌型与计分，不限定城市。快捷键 H 提示、Enter 出牌、空格 过、Esc 暂停。双人同屏请轮流看牌。</p>
 </section><button class="gold">知道了</button>`;
 clearTimeout(timer);
 document.body.append(dialog);
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.onclose=()=>{
  dialog.remove();
  if(screen==='table'&&g.turn>=humans)advance();
  opener.focus({preventScroll:true});
 };
 window.ArcadeSolo?.guide?.('.sheet.help>h2',()=>dialog.close());
 dialog.showModal();
}
function card(c,click=false){
 const r=E.rank(c),s=E.suit(c),big=E.ace(c,g.s),red=s===0||s===2||r===16;
 const label=E.labels[r],mark=E.suits[s]||'王',tag=click?'button':'span';
 return '<'+tag+' class="card '+(red?'red ':'')+(big?'big ':'')+(selected.includes(c)&&click?'picked':'')+'" '+
 (click?'data-do="card'+c+'" aria-pressed="'+selected.includes(c)+'"':'')+' aria-label="'+(big?'大A ': '')+(r>14?label+mark:mark+label)+'">'+window.SeatCard(E,c)+(big?'<em>★</em>':'')+'</'+tag+'>';
}
function handMarkup(v){
 const cards=E.ordered(v.hand,g.s,sorted);
 const size=Math.ceil(cards.length/Math.max(1,Math.ceil(cards.length/12)));
 const rows=Array.from({length:Math.ceil(cards.length/12)},(_,i)=>cards.slice(i*size,(i+1)*size));
 return rows.map(row=>'<div class="row">'+row.map(c=>card(c,true)).join('')+'</div>').join('');
}
function badge(i,v){
 let role='';
 if(g.phase==='play'){
  role=i===g.host?'主家':v.known[i]===null?'未明':v.known[i]?'搭档':'打方';
  if(i===g.host&&(g.shown||g.seen.length===2)&&g.seen.every(x=>x===i))role='独打';
 }
 return role;
}
function seat(i,v){
 const pos=g.finish.indexOf(i),last=g.log.findLast(x=>x.i===i);
 return `<div class="seat ${i===g.turn?'turn':''} ${pos>=0?'out':''}">${window.SeatPlays?.(g,i,E,false)||''}
 <span class="crest">${['✦','翎','焰','鹿','月'][i]}</span>
 <div><strong>${name(i)}</strong>　<b>${pos>=0?'第'+(pos+1):g.hands[i].length+'张'}</b>
 <small>${badge(i,v)} ${last?last.msg:'入座'}</small></div></div>`;
}
function prompt(v){
 if(g.phase==='play'){
  const a=g.top;
  if(!a)return '<div class="lead"><small>第 '+g.trick+' 轮</small><h2>'+name(g.turn)+'领出</h2><p>可出任意合法组合</p></div>';
  return '<div class="lead"><small>第 '+g.trick+' 轮　·　'+name(g.owner)+' 出了 '+a.name+'</small><div class="pile'+(a.cards.length>20?' long':'')+'">'+
   E.ordered(a.cards,g.s).map(c=>card(c)).join('')+'</div><p>'+g.passes+' 家过牌　 ·　 轮到'+name(g.turn)+'</p></div>';
 }
 const text=g.phase==='call'?['亮哪一门 A？','同花 A 是同伴，双 A 在手就独打。无人亮则定红桃。']:
 g.phase==='counter'?[name(g.host)+' 定了 '+trump(g.s),'可用同花双 A 反主，公开独打，输赢翻倍。']:
 ['明暗选择','亮明另一张大A可先出并加倍。暗藏时主家先出。'];
 return '<div class="lead"><small>开局 · '+name(g.turn)+'选择</small><h2>'+text[0]+'</h2><p>'+text[1]+'</p></div>';
}
function actionBar(v){
 if(g.turn>=humans)return '<span class="thinking">'+name(g.turn)+' 思考中…</span>';
 if(g.phase!=='play'){
  const opts=E.bids(v);
  return opts.map(o=>{
   const key=o[0];
   const label=o==='skip'?(g.phase==='call'?'不亮':g.phase==='counter'?'不反':'保持暗牌'):
    o==='show'?'亮明 ×2':o==='fold'?'交枪 −4':key==='a'?'亮 '+trump(+o[1]):
    (g.phase==='call'?'明独打 ':'反主 ')+trump(+o[1])+' ×2';
   return btn('bid'+o,label,o==='skip'||o==='fold'?'':'gold');
  }).join('');
 }
 const a=E.shape(selected,g.s,g.extra),valid=E.beats(a,g.top);
 return btn('hint','提示')+btn('clear','撤选','',!selected.length)+btn('pass','过','',!g.top)+btn('play',E.takes(a,g.top)?'取牌':'出牌','gold',!valid);
}
function explain(v){
 if(g.turn>=humans)return g.log.at(-1)?name(g.log.at(-1).i)+' · '+g.log.at(-1).msg:'等待定主';
 if(g.phase!=='play')return E.bids(v).length===1?'没有可亮的牌，点下方按钮继续':'先看手牌，再决定是否亮牌';
 if(selected.length){
  const a=E.shape(selected,g.s,g.extra);
  if(!a)return '这些牌不能组成一手，试试「提示」';
  if(!E.beats(a,g.top))return a.name+' · 管不住上家，换一手或过';
  if(E.takes(a,g.top))return '用 4 取回 '+g.top.cards.length+' 张，下家接'+a.name;
  return a.name+' · '+selected.length+' 张可出'+(hint>=0?'　再点提示可换':'');
 }
 if(!E.moves(v).length)return '没有能管的牌，点「过」继续';
 return g.top?'点牌选择，或点提示换一手':'自由领出 · 点牌选择，提示可轮换';
}
function draw(){
 const real=viewer>=0?viewer:0;
 const v=E.view(g,viewer),privateHand=viewer>=0,others=[3,2,4,1].map(x=>(real+x)%5);
 const personal=privateHand&&g.phase==='play'?(real===g.host&&g.team.length===1?'独打':badge(real,v)):'';
 app.className='game';
 app.innerHTML=`<div class="strip"><b>${preset[+extra]}　${session.games.length}/${session.limit}</b><span>${g.s<0?'五人双副':'大A　'+trump(g.s)}${g.shown?' · 明 ×2':''}</span>
 <div>${btn('pace',speed===1?'常速':'快速')}${btn('record','牌迹')}</div></div>
 <section class="felt"><div class="orbit"></div>
 <div class="rivals">${others.map(i=>seat(i,v)).join('')}</div>
 <div class="center">${prompt(v)}</div></section>
 <section class="rack">
 <div class="self">${window.SeatPlays?.(g,real,E,true)||''}<b>${name(real)}　${personal}　${v.counts[real]}张</b>${btn('sort',sorted?'按点数':'按组理牌','',!privateHand)}</div>
 <span id="tip" role="status">${explain(v)}</span>
 <div class="hand">${privateHand?handMarkup(v)||'<p>你已出完 · 第 '+(g.finish.indexOf(real)+1)+' 名</p>':'<p>换手保护 · 手牌已隐藏</p>'}</div>
 <div id="bar" class="actions">${actionBar(v)}</div></section>`;
}
function refresh(){
 const v=E.view(g,viewer);
 app.querySelectorAll('.hand button').forEach(el=>{
  const checked=selected.includes(+el.dataset.do.slice(4));
  el.classList.toggle('picked',checked);el.setAttribute('aria-pressed',checked);
 });
 $('bar').innerHTML=actionBar(v);$('tip').textContent=explain(v);
}
function act(a){
 const prev=g.phase,take=prev==='play'&&E.takes(E.shape(a,g.s,g.extra),g.top);
 if(!E.act(g,a))return;
 selected=[];hint=-1;commit();
 if(prev==='play')chime(take?'take':a.length?'play':'pass');
 else if(g.phase==='play')chime('call');
 if(humans===2)viewer=-1;
 advance();
}
function advance(){
 if(g.result)return result();
 if(g.phase!=='play'){
  // Process the private declaration checks without timing tells.
  while(g.phase!=='play'){
   const v=E.view(g);
   if(g.turn<humans&&(humans===2||g.phase==='call'||E.bids(v).length>1))break;
   E.act(g,g.turn<humans?'skip':E.bot(v));
  }
  commit();
 }
 if(humans===1)viewer=0;
 if(humans===2&&g.turn<2&&viewer!==g.turn){
  panel('gate','请交给'+name(g.turn),'<p>其他人移开视线后再看牌</p>',btn('reveal','查看手牌','gold'));
  return;
 }
 mode('table');draw();
 if(g.turn>=humans){
  const action=E.bot(E.view(g)),ms=speed===1?(action.length?740:440):150;
  timer=setTimeout(()=>{if(screen==='table')act(action)},ms);
 }
}
function result(returning=false){
 const {points,unit,fold,split}=g.result,final=session.limit===session.games.length;
 const totals=totalsBySeat();
 if(!returning)globalThis.ArcadeShowdown?.solo(g,E,name,session.limit>1?{totals}:undefined);
 const solo=g.team.length===1, order=g.finish.map(name).join(' › ');
 const title=fold?'交枪收局':unit===0?'双方和局':unit>0?'大A方胜':'打方胜';
 const reason=fold?'被迫双红桃交枪，主家 −4，其余各 +1':solo?
  (g.shown?'明独打':'暗独打')+' · '+(unit>0?'头游':unit<0?'垫底':'中游和局')+'，四家各 '+sign(-unit):
  (!unit?'头游与先走完的一方不同，和局':('底分 '+Math.abs(unit)+' · '+(g.shown?(split?'明搭档 ×2 平分':'明搭档 ×2 按 2∶1 分'):'暗搭档按 2∶1 分')));
 const rows=seats.map(i=>`<tr><td>${name(i)}</td><td>${i===g.host?solo?'独打':'主家':g.team.includes(i)?'搭档':'打方'}</td><td>${g.finish.includes(i)?'第'+(g.finish.indexOf(i)+1):'余'+g.hands[i].length}</td><td class="${points[i]>0?'plus':''}">${sign(points[i])}</td><td>${sign(totals[i])}</td></tr>`).join('');
 panel('result',title,`<p>${preset[+extra]} · 第 ${session.games.length} 局 · ${trump(g.s)}　${order}</p><p>${reason}</p>
 <table><thead><tr><th>席位</th><th>身份</th><th>名次</th><th>本局</th><th>累计</th></tr></thead><tbody>${rows}</tbody></table>
 ${final&&session.limit===5?'<h3>巡游冠军 · '+seats.filter(i=>totals[i]===Math.max(...totals)).map(name).join('、')+'</h3>':''}`,
 btn(final?'again':'next',final?'再来一轮':'下一局','gold')+btn('record','牌迹')+btn('menu','回到菜单'));
 if(!returning)chime('end');
}
function record(){
 if(screen==='table')pause();
 back=screen;
 const lines=g.log.slice().reverse().map(x=>'<li>'+name(x.i)+'　'+x.msg+'　'+(x.cards||[]).map(c=>E.labels[E.rank(c)]+(E.suits[E.suit(c)]||'王')).join(' ')+'</li>').join('');
 panel('record','牌迹','<ol>'+ (lines||'尚未出牌')+'</ol>',btn('back','返回','gold'));
}
function click(key){
 if(key==='sound'){sound=!sound;labelSound();store('sound',sound?'on':'off');chime('tap');return}
 if(key==='help')return help();
 if(key==='menu')return menu();
 if(key==='back')return back==='menu'?menu():back==='result'?result(true):back==='gate'?advance():showPause();
 if(key==='solo'||key==='duo'){humans=key==='solo'?1:2;return menu()}
 if(key.startsWith('preset')){extra=key.endsWith('1');return menu()}
 if(key.startsWith('new')){chime('call');return ask(+key.at(-1))}
 if(key.startsWith('load'))return openTour(cache[+key.at(-1)]);
 if(key==='confirm')return openTour(E.create(seed(),extra,humans,replace));
 if(key==='restart')return panel('restart','重开本局？','<p>重新洗牌，保留此前各局积分。</p>',btn('redo','重新发牌','gold')+btn('cancel','取消'));
 if(key==='cancel')return showPause();
 if(key==='redo'){session.games[session.games.length-1]=E.deal(seed(),extra);return openTour(session)}
 if(key==='next'){E.next(session,seed());return openTour(session)}
 if(key==='again')return openTour(E.create(seed(),extra,humans,session.limit));
 if(key==='resume')return advance();
 if(key==='reveal'){viewer=g.turn;return advance()}
 if(key==='pause')return pause();
 if(key==='record')return record();
 if(screen!=='table')return;
 if(key==='pace'){speed=speed===1?2:1;return advance()}
 if(key==='sort'){sorted=!sorted;return draw()}
 if(g.turn>=humans)return;
 if(key.startsWith('bid'))return act(key.slice(3));
 if(g.phase!=='play')return;
 if(key==='pass'&&g.top)return act([]);
 if(key==='play'&&selected.length)return act(selected);
 if(key==='hint'){
  const opts=E.choices(E.view(g));
  if(!opts.length){$('tip').textContent='没有能管的牌，点「过」继续';return}
  else{hint=(hint+1)%opts.length;selected=opts[hint].cards.slice()}
 }else if(key==='clear'){selected=[];hint=-1}
 else if(key.startsWith('card')){
  const c=+key.slice(4);
  selected=selected.includes(c)?selected.filter(x=>x!==c):selected.concat(c);hint=-1;
 }else return;
 chime('tap');refresh();
}
function showPause(){screen='table';pause()}
document.addEventListener('click',event=>{
 // The shared table guards the active board. These screens replace it entirely.
 if((['paused','gate','restart'].includes(screen)||screen==='record'&&back==='paused')&&
    event.target.closest?.('a[href="./"]')&&!window.confirm('本局尚未结束，离开会丢失未保存的操作。确认离开？')){
  event.preventDefault();return;
 }
 const button=event.target.closest?.('button[data-do]');
 if(button&&!button.disabled)click(button.dataset.do);
});
window.addEventListener('keydown',e=>{
 if(e.isComposing||e.repeat||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||
  e.target.closest?.('#arcade-chat,dialog,textarea,select,input,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
 if(screen!=='table')return;
 if(e.key==='Escape'){pause();return}
 if(e.target.closest?.('button,a')&&['Space','Enter'].includes(e.code))return;
 const key={KeyH:'hint',Space:'pass',Enter:'play'}[e.code];
 if(key&&g.turn<humans&&g.phase==='play'){e.preventDefault();click(key)}
});
for(const evt of ['arcade-pause','blur','pagehide'])window.addEventListener(evt,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
menu();
})();
