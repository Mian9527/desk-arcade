'use strict';
(()=>{
const J=Junqi,M=JunqiMatch,$=id=>document.getElementById(id),C=J.colors;
const btn=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b};
globalThis.window?.ArcadeSolo?.track?.('board',()=>s);
let m=M.load(),s,mode='dark',timer,sel=-1,hint=null,note='',audio,on=true,live=false,drawn=null;
if(m===false)$('warning').textContent='存档损坏或无法读取，可以开始新局。';
try{on=localStorage.getItem('junqi.audio')!=='off'}catch{}
function sound(){ $('sound').textContent=on?'音效开':'音效关' }
function ping(f=510){
 if(!on)return;
 try{
  audio??=new AudioContext();audio.resume();
  const osc=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime;
  osc.type='triangle';osc.frequency.value=f;osc.frequency.exponentialRampToValueAtTime(f*.55,t+.15);
  vol.gain.setValueAtTime(.18,t);vol.gain.exponentialRampToValueAtTime(.001,t+.22);
  osc.connect(vol).connect(audio.destination);osc.start();osc.stop(t+.23);
 }catch{}
}
sound();$('sound').onclick=()=>{on=!on;sound();ping();try{localStorage.setItem('junqi.audio',on?'on':'off')}catch{}};
function active(x){
 clearTimeout(timer);live=x;window.ArcadeSolo?.active(x);
}
function save(){
 $('warning').textContent=M.save(m)?'':'本机拒绝保存。当前进度仅在本页有效。';
}
function modal(title,body,choices){
 active(false);$('caption').textContent=title;
 $('details').replaceChildren(body);
 $('buttons').replaceChildren(...choices.map(([label,fn])=>btn(label,fn)));
 $('buttons').firstChild.className='primary';
 for(const el of [$('play'),$('home'),document.querySelector('header')])el.inert=true;
 $('overlay').hidden=false;$('overlay').querySelector('article').scrollTop=0;
 if(!document.activeElement?.closest?.('#arcade-chat,dialog'))$('buttons').firstChild.focus({preventScroll:true});
}
function close(){
 $('overlay').hidden=true;
 for(const el of [$('play'),$('home'),document.querySelector('header')])el.inert=false;
}
const bonus=t=>['classic','same'].includes(t)?3:4;
const tableInfo=t=>J.tables[t][1]+' 最后夺旗胜得 '+bonus(t)+' 分。';
function summary(){
 const fast=$('series').value==='short';
 $('summary').textContent=(mode==='four'?'四人对家结盟，单人配三台电脑。':mode==='dark'?'两人，仅见己军。':mode==='open'?'两人，出征后全明。':'两人，翻子或走棋。')+tableInfo($('table').value);
 $('duration').textContent=(fast?'短局 '+J.limit({mode,fast})+' 手比存军，旗 10 点，其他每子 1 点。':($('series').value==='five'?'五局轮换先手，累计积分。':'完整一局。')+'连续 70 手无交战判和。')+' 每手自动存档。';
}
function select(k){
 mode=k;
 $('modes').replaceChildren(...Object.entries(J.modes).map(([id,name])=>{
  const b=btn(name,()=>select(id));b.setAttribute('aria-pressed',id===mode);return b;
 }));
 $('table').replaceChildren(...J.presets(mode).map(t=>new Option(J.tables[t][0],t)));
 const solo=['dark','four'].includes(k);
 $('players').options[2].disabled=solo;
 if(solo&&$('players').value==='2')$('players').value='1';
 summary();
}
function home(){
 active(false);close();$('play').hidden=true;$('home').hidden=false;
 $('resume').hidden=!m;
 if(m)$('resume').textContent='继续存档 · '+J.modes[m.games[0].mode]+' '+m.games.length+'/'+m.rounds+(m.games.at(-1).result?' · 结算':'');
}
select(mode);home();
$('series').onchange=$('table').onchange=summary;
function start(){
 const options={mode,table:$('table').value,fast:$('series').value==='short',local:$('players').value==='2'};
 m=M.start(options,$('series').value==='five'?5:1,Number($('players').value==='1'));
 enter();
}
$('start').onclick=()=>m&&(!m.games.at(-1).result||m.games.length<m.rounds)?
 modal('另开一桌？','新桌会覆盖最近存档。',[['继续原桌',enter],['覆盖并开始',start],['返回',close]]):start();
$('resume').onclick=enter;
function reset(){sel=-1;note='';hint=null}
function enter(){
 s=m.games.at(-1);reset();drawn=null;save();$('home').hidden=true;$('play').hidden=false;
 $('play').classList.toggle('four',s.mode==='four');$('scroll').classList.remove('large');$('zoom').textContent='放大棋盘';
 build();resume();
}
function resume(){
 close();active(!s.result);render();
 if(s.result)result();
 else if(document.hidden)pause();
}
function restart(){
 const {mode,fast,table,local,start}=s;
 m.games[m.games.length-1]=J.create({mode,fast,table,local,start});enter();
}
function confirmLeave(label,action){
 const impact=action===restart?'将重置本局，保留已完成的联赛成绩。':
  $('warning').textContent?'当前进度未保存，离开页面后会丢失。':'本局尚未结束，之后可从「继续存档」恢复。';
 modal(label+'？',impact,[['取消',resume],['确认'+label,action]]);
}
function pause(){
 if(live)modal('行军暂停',$('warning').textContent||'本局已存。',[['继续对局',resume],
  ['重新开局',()=>confirmLeave('重新开局',restart)],['返回选桌',()=>confirmLeave('返回选桌',home)]]);
}
document.querySelector('header a').addEventListener('click',e=>{
 if(!live)return;
 e.preventDefault();
 const url=e.currentTarget.href;
 confirmLeave('离开对局',()=>location.assign(url));
});
$('pause').onclick=pause;
$('help').onclick=()=>{
 const running=live;
 modal('行军手册',$('manual').content.cloneNode(true),[['知道了',running?resume:close]]);
 window.ArcadeSolo?.guide?.('#caption');
};
for(const ev of ['arcade-pause','blur','pagehide'])window.addEventListener(ev,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('keydown',e=>{
 if(!live||e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.metaKey||e.ctrlKey||
 document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog'))return;
 if(e.key==='Escape')pause();
});
$('zoom').onclick=()=>{
 const large=$('scroll').classList.toggle('large');$('zoom').textContent=large?'缩小棋盘':'放大棋盘';
 if(large)$('scroll').scrollTo(($('board').offsetWidth-$('scroll').clientWidth)/2,$('board').offsetHeight);
};
function build(){
 const {nodes,w,h,edges}=J.map(s),box=$('board'),four=w===17;
 const W=four?1700:640,H=four?1700:1000,dx=W/(w+.16),dy=H/(h+.16);
 const x=p=>(p.x+.58)*dx,y=p=>(p.y+.58)*dy;
 const route=(track)=>edges.filter(e=>e.track===track).map(e=>{
  const a=nodes[e.a],b=nodes[e.b];
  return 'M'+x(a)+' '+y(a)+(e.arc?' Q'+(a.side%2?x(b):x(a))+' '+(a.side%2?y(a):y(b))+' ':' L')+x(b)+' '+y(b);
 }).join(' ');
 const rail=route(true);
 const river=four?'':'<path d="M8 480 Q160 500 320 480 T632 480 V524 Q460 508 320 524 T8 524Z" fill="#103b42"/><path d="M160 516l28-38 29 38M420 516l25-38 28 38" fill="#8caa91"/>';
 box.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'+river+'<g fill="none" stroke="#d2bd87"><path stroke-width="3" d="'+route(false)+'"/><path stroke-width="16" stroke="#153131" d="'+rail+'"/><path stroke-width="10" d="'+rail+'"/><path stroke-width="5" stroke="#153131" d="'+rail+'"/></g></svg>';
 for(const p of nodes){
  const b=btn('',()=>click(p.id));b.dataset.id=p.id;
  Object.assign(b.style,{left:x(p)*100/W+'%',top:y(p)*100/H+'%',width:dx*100/W+'%',height:dy*100/H+'%'});
  b.onkeydown=e=>{
   const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
   if(!d||!live||e.ctrlKey||e.altKey||e.metaKey)return;
   e.preventDefault();
   for(let i=1;i<=h;i++){
    const q=nodes.find(q=>q.x===p.x+d[0]*i&&q.y===p.y+d[1]*i);
    if(q){box.children[q.id+1].focus();break}
   }
  };
  box.append(b);
 }
}
const abbrev='旗兵排连营团旅师军令炸雷';
function tile(p,short){
 if(!p)return '';
 if(p.down)return '◆';
 if(p.rank===-1)return '★';
 return short?abbrev[p.rank]:J.ranks[p.rank];
}
function board(v){
 const {nodes}=J.map(v),opts=sel<0?[]:s.setup?nodes.filter(n=>J.canSwap(v,sel,n.id)).map(n=>n.id):J.targets(v,sel);
 for(const n of nodes){
  const i=n.id,b=$('board').children[i+1],p=v.board[i];
  const last=v.last?.to===i;
  b.className=[sel===i?'selected':'',opts.includes(i)?(p?'attack':'can'):'',hint?.[1]===i?'suggest':'',
   last?'last':'',v.last?.from===i?'was':'',last&&drawn!==v.ply?'arrive'+(v.last.contact?' strike':''):''].join(' ');
  b.innerHTML=p?'<span class="tile c'+p.side+(p.rank<0?' unknown':'')+(p.down?' down':'')+'">'+tile(p,s.mode==='four')+'</span>':
    n.camp?'<span class="camp">◎</span>':n.hq?'<span class="hq">◇</span>':'·';
  if(n.hq&&p)b.classList.add('base');
  b.title=n.label+' '+(n.camp?'行营 ':n.hq?'大本营 ':'')+(p?(p.down?'未翻':C[p.side]+(J.ranks[p.rank]||'暗子')):'空站');
  b.setAttribute('aria-label',b.title+(opts.includes(i)?' 可选':''));
 }
 drawn=v.ply;
}
const human=()=>s.setup||s.local||s.turn===0;
const person=i=>s.local?['甲','乙'][i]:i===0?'你':'电脑';
function render(){
 clearTimeout(timer);
 const v=J.view(s,0),side=s.seats[s.turn],mine=s.seats[0],auto=!human();
 const four=s.mode==='four',flip=s.mode==='flip';
 const me=four?'你执赤，金为盟军':mine<0?'待定色':person(0)+'执'+C[mine];
 $('round').textContent=J.modes[s.mode]+' · 第 '+m.games.length+'/'+m.rounds+' 局';
 $('turn').textContent=s.result?'对局结束':s.setup?'整军布阵':person(s.turn)+(side<0?'翻棋':' · '+C[side]+'军行动');
 $('army').replaceChildren();
 s.active.forEach((a,i)=>{
  const t=document.createElement('span');t.className='c'+i;
  t.textContent=C[i]+(a?' '+v.board.filter(p=>p?.side===i).length+(flip?'明 雷'+s.mines[i]:' 子'):' 已退');$('army').append(t);
 });
 $('message').textContent=note||(s.setup?'点两枚赤子交换位置，也可直接出征。军旗放本营，雷在后两排，炸弹避开前排。':
  me+'。'+(auto?(four&&!s.active[0]?'你已退场，观战盟军。':'电脑思考中…'):
  side<0?'点 ◆ 翻棋。上次甲 '+(C[s.prev[0]]||'—')+'，乙 '+(C[s.prev[1]]||'—'):
  (flip?'可翻 ◆，或':'')+'点己子，选亮点移动或橙框交战。'));
 $('ruleset').textContent=J.tables[s.table][0]+' / '+(s.fast?'短局':m.rounds===5?'联赛':'完整局');
 $('ruletext').textContent=tableInfo(s.table)+(four?' 赤金联手，对抗青紫。':'')+(s.fast?' 到限比存军。':'');
 $('count').textContent=s.ply+'/'+J.limit(s)+' 手';
 $('record').textContent=person(0)+' '+M.score(m).join(' ∶ ')+' '+person(1)+'　静默 '+s.quiet+'/70';
 $('history').replaceChildren(...s.log.map(msg=>{const d=document.createElement('div');d.textContent=msg;return d}));
 $('ready').hidden=$('shuffle').hidden=!s.setup;$('hint').hidden=s.setup||auto;
 board(v);
 if(live&&auto)timer=setTimeout(()=>{
  if(live)act(Quartermaster.choose(J.view(s),Math.random,m.level));
 },four&&!s.active[0]?230:640);
}
function act(move){
 if(!J.play(s,move))return;
 reset();save();ping(s.last.contact?180:s.last.from<0?820:460);
 if(s.result)active(false);
 render();if(s.result)result();
}
function click(i){
 if(!live||!human())return;
 const v=J.view(s,0),p=v.board[i],side=s.setup?0:s.seats[s.turn];
 note='';hint=null;
 if(i===sel){reset();render();return}
 if(s.setup&&J.canSwap(v,sel,i)){
  [s.board[i],s.board[sel]]=[s.board[sel],s.board[i]];reset();save();ping();render();return;
 }
 if(p?.down){act([-1,i]);return}
 if(!s.setup&&sel>=0&&J.targets(v,sel).includes(i)){act([sel,i]);return}
 if(p&&p.side===side){
  if(s.setup&&sel>=0){note='无法交换，请检查军旗、地雷和炸弹的位置。再次点击已选棋子可取消。'}
  else{
   sel=i;
   const dest=J.targets(v,i);
   note=J.ranks[p.rank]+' · '+(s.setup?'点橙框内的另一枚赤子交换。':J.locked(s,J.map(s).nodes[i])?'已进大本营，不可离开。':
    [0,11].includes(p.rank)?'不可移动。':dest.length?'有 '+dest.length+' 个落点。':'暂无出路。');
  }
 }else note=p?(J.map(v).nodes[i].camp?'行营内免战。':s.mode==='flip'&&p.rank===0?'清光敌雷并满足本桌翻棋要求后才能夺旗。':
   C[p.side]+(J.ranks[p.rank]||'暗子')+' · '+(p.moved?'已移动':'未移动')+'，胜 '+p.wins+' 次。'):'请选择亮起的落点。';
 render();
}
$('ready').onclick=()=>{J.ready(s);reset();ping();save();render()};
$('shuffle').onclick=()=>{J.deploy(s,J.layout(J.create({mode:s.mode})));reset();ping();save();render()};
$('hint').onclick=()=>{
 if(!live||!human()||s.setup)return;
 hint=Quartermaster.choose(J.view(s));sel=hint[0];const {nodes}=J.map(s);
 note=sel<0?'试翻 '+nodes[hint[1]].label+'，盖子内容未知。':J.ranks[s.board[sel].rank]+' '+nodes[sel].label+' → '+nodes[hint[1]].label+'，点虚线框执行。';
 render();
};
function result(){
 const r=s.result,[a,b]=M.score(m),more=m.games.length<m.rounds;
 const label=r.winner<0?'和局':s.local?person(r.winner)+'方获胜':r.winner===0?'我方胜利':'我方落败';
 const choices=more?[['下一局',()=>{M.next(m);enter()}]]:[['再来一桌',()=>{
  const {mode,table,local,fast}=s;m=M.start({mode,table,local,fast},m.rounds,m.level);enter();
 }]];
 choices.push(['返回选桌',home]);
 const lines=[r.reason+' · '+s.ply+' 手',person(0)+' 对 '+person(1)+'　存军 '+r.strength.join(' ∶ ')+'（旗 10，其余 1）',
 '本局 '+r.score.join(' ∶ ')+'　'+(r.winner<0?'和各 1 分':'胜 2 分，夺旗加 '+(Math.max(...r.score)-2)+' 分'),
 s.log[0]];
 if(m.rounds>1)lines.push('联赛 '+m.games.map(g=>g.result.score.join('比')).join(' / '),'总分 '+a+' ∶ '+b+'　'+(more?'下一局轮换先手':a===b?'并列':person(a>b?0:1)+'夺冠'));
 const panel=document.createElement('div');
 for(const line of lines){const p=document.createElement('p');p.textContent=line;panel.append(p)}
 modal(label,panel,choices);
}
})();
