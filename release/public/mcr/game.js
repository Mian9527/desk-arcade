'use strict';
(()=>{
const E=window.Mcr,S=window.McrScore;
const $=id=>document.getElementById(id),main=$('game'),veil=$('veil'),sheet=$('sheet');
const key='mcr.table.v1',soundKey='mcr.sound';
let sound=true,ac,mode='menu',modal='',rule='mil',length=1,g=null,sel=-1,timer,info='',fast=false;
let frames=[],tidy=false,priorFocus;
function hidePanel(){
 modal='';veil.hidden=true;main.inert=false;document.querySelector('header').inert=false;
 if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});
 priorFocus=null;frames=[];
}
function note(str){$('notice').textContent=str}
try{
 sound=localStorage.getItem(soundKey)!=='off';
 const str=localStorage.getItem(key);
 if(str){g=E.load(str);if(!g)note('存档校验失败，已忽略损坏的记录。')}
}catch{note('本机存储不可用，本次只能在页面内续玩。')}
function store(){
 try{localStorage.setItem(key,E.save(g));note('')}
 catch{note('未能写入存档，请勿刷新页面。')}
}
function tone(win=false){
 if(!sound)return;
 try{
  ac??=new AudioContext();if(ac.state==='suspended')ac.resume();
  (win?[523,659,784,1046]:[635,435]).forEach((hz,i)=>{
   const t=ac.currentTime+i*(win?.105:.025),o=ac.createOscillator(),v=ac.createGain();
   o.type=win?'sine':'triangle';o.frequency.value=hz;
   v.gain.setValueAtTime(.065,t);v.gain.exponentialRampToValueAtTime(.0001,t+(win?.5:.078));
   o.connect(v).connect(ac.destination);o.start(t);o.stop(t+.52);
  });
 }catch{}
}
const button=(a,label,cls='',extra='')=>'<button type="button" data-a="'+a+'" class="'+cls+'" '+extra+'>'+label+'</button>';
const signed=n=>n>0?'+'+n:n;
const tableNames={1:'一盘速战',4:'东风一圈',16:'四圈全赛'};
const active=()=>mode==='play'&&!modal;
function report(){
 window.ArcadeSolo?.active(active());
 $('pause').hidden=mode!=='play';$('audio').textContent='音效 '+(sound?'开':'关');
 $('audio').setAttribute('aria-pressed',String(sound));
}
const points=[[],[[25,33]],[[25,18],[25,48]],[[12,14],[25,33],[38,52]],[[13,17],[37,17],[13,49],[37,49]],
 [[12,13],[38,13],[25,33],[12,53],[38,53]],[[14,13],[36,13],[14,33],[36,33],[14,53],[36,53]],
 [[10,10],[25,16],[40,22],[14,36],[36,36],[14,54],[36,54]],[[14,9],[36,9],[14,25],[36,25],[14,41],[36,41],[14,57],[36,57]],
 [10,25,40].flatMap(x=>[13,33,53].map(y=>[x,y]))];
function face(t){
 const n=S.rank(t);
 if(t<9)return '<b>'+'一二三四五六七八九'[n-1]+'</b><em>萬</em>';
 if(t>=27)return t===33?'<i class="white"></i>':'<b class="hon h'+t+'">'+E.name(t)+'</b>';
 const art=points[n].map(([x,y],j)=>{
  const c=t<18?(n===1||n===5&&j===2||n===9&&j%3===1?'#b93324':j%2?'#135f58':'#194472'):(n===1||n===5&&j===2?'#ba3326':'#087550');
  const r=n===1?19:n<5?10:n<7?8.7:7;
  return t<18?'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/><circle cx="'+x+'" cy="'+y+'" r="'+r*.55+'" fill="none" stroke="#fff3c8" stroke-width="2"/>':
  '<g transform="translate('+x+' '+y+') scale('+r/9+')"><path fill="'+c+'" d="M-5 -8H5L4 -2L7 0L4 2L5 8H-5L-4 2L-7 0L-4 -2Z"/><path stroke="#feebb4" d="M-2 -6V6"/></g>';
 }).join('');
 return '<svg viewBox="0 0 50 66" aria-hidden="true">'+art+'</svg>';
}
const faces=Array.from({length:42},(_,t)=>face(t));
function tile(t,cls=''){
 return t<0?'<span class="tile back" role="img" aria-label="暗杠" title="暗杠"></span>':'<span role="img" class="tile '+cls+'" title="'+E.name(t)+'" aria-label="'+E.name(t)+'">'+faces[t]+'</span>';
}
const rack=a=>a.map(t=>tile(t)).join('');
const fans=s=>Object.entries(s.fan).sort(([a],[b])=>S.price[b]-S.price[a]).map(([n,k])=>'<span>'+n+(k>1?' ×'+k:'')+' <b>'+S.price[n]*k+'</b></span>').join('');
const player=i=>E.names[g.players[i].id];
const round=()=>E.winds[g.round]+'风圈 · 第'+(g.index%4+1)+'盘';
function menu(){
 clearTimeout(timer);mode='menu';hidePanel();report();
 const live=g&&(!g.end||g.index+1<g.length);
 main.innerHTML='<section class="intro"><div class="hero"><img src="cover.svg" alt=""><div><small>松  风　·　四 人 竞 技</small><h1>国标麻将</h1><p>八番起和　／　花开添彩</p></div></div><div class="choose">'+
 '<small>一人对三家电脑</small><h2>选一张牌桌</h2>'+
 Object.entries(E.rules).map(([id,[n,d]])=>button('rule-'+id,'<b>'+n+'</b><span>'+d+'</span>','rule '+(id===rule?'pick':''),'aria-pressed="'+(id===rule)+'"')).join('')+
 '<div class="line">'+[1,4,16].map(n=>button('length-'+n,tableNames[n]+'<small>'+n+' 盘</small>',length===n?'pick':'','aria-pressed="'+(length===n)+'"')).join('')+'</div>'+
 button('new','开局','primary wide')+(g?button('resume',(live?'继续牌局':'上局复盘')+' · '+E.rules[g.rule][0]+' '+(g.index+1)+' / '+g.length,'wide'):'')+
 '<p>首点选牌，再点打出。自动保存最近一桌。</p></div></section>';
}
function show(kind,title,body,foot=''){
 if(!modal)priorFocus=document.activeElement;
 clearTimeout(timer);modal=kind;report();
 sheet.innerHTML='<div class="cap"><h2 id="panel-heading">'+title+'</h2>'+button('close',mode==='play'?'继续牌局':'关闭')+'</div>'+body+foot;
 main.inert=true;document.querySelector('header').inert=true;
 veil.hidden=false;sheet.scrollTop=0;
 sheet.querySelector('button').focus({preventScroll:true});
}
function replay(index=0){
 if(!frames.length)frames=E.review(g);
 const f=frames[index],last=frames.length-1;
 const step=(to,label)=>button('frame-'+to,label,'',to===index?'disabled':'');
 show('review','复盘 · '+(index+1)+' / '+frames.length,'<div class="line">'+
  step(0,'开局')+step(Math.max(0,index-1),'上步')+step(Math.min(last,index+1),'下步')+step(last,'终局')+
  '</div><p role="status">'+f.label+'　余 '+f.left+' 张</p>'+f.players.map((p,i)=>
  '<div class="review"><small>'+E.winds[E.seat(g,i)]+' · '+E.names[p.id]+'　花 '+p.flowers+'</small><div class="example">'+melds(p,true)+rack(p.hand)+'</div></div>').join('')+
  '<small>按摸牌与副露分步，过牌合并。方向键可逐步查看。</small>');
 sheet.dataset.index=index;
}
function help(){
 show('help','入席指南','<h3>一摸一打，先凑四组一对</h3><div class="example">'+
 [[0,1,2],[12,13,14],[24,25,26],[31,31,31],[28,28]].map(a=>'<span>'+rack(a)+'</span>').join('')+
 '</div><p>同门三张连续为顺子，三张相同为刻子，四张相同开杠也算一组。最后留一对将。上例三种花色分别出 123、456、789，组成花龙，单这一项就够 8 番。七对等特殊牌型也能和。</p>'+
 '<h3>能吃，也可以等</h3><p>只能吃上家打出的牌。碰、明杠能接任一家。和优先，碰杠其次，吃最后。多人可和时按出牌者下家起依次截和。吃碰后先打牌，摸牌才可暗杠、加杠。加杠可被抢和。开杠或摸花从尾部补牌，杠后先补花不算杠上开花。末张不能杠，末张花无牌可补则荒牌。</p>'+
 '<h3>看清番数再开口</h3><p>留门清便于做不求人。两种花色加字可有缺一门，单门加字是混一色 6 番，再配箭刻 2 番就够。门风和圈风相同，刻子可兼得 4 番。花不凑起和。多种拆法取高，不重复算必然包含的小番。只有能合法和时才显示和牌按钮。</p>'+
 '<p>三桌都按八番起和，采用补充细则处理组合龙、必然门清自摸等。赛事补充桌明暗杠 5 番，81 番种桌分算 3 番，无花自定桌去掉 8 张花、明暗杠 5 番。均为家庭积分玩法。</p>'+
 '<h3>各付八分，另算番数</h3><p>自摸时其余三家各付 8 ＋ 总番。点和时三家各付 8，点出者另付总番。荒牌不计分。每盘换庄，每四盘换位换圈风，按累计积分排名。</p>'+
 '<h3>家庭赛程</h3><p>收录 81 番种。复合番按本桌拆分与排除规则计分，不模拟比赛计时、错和罚分或裁判争议。电脑与提示以普通型、七对和十三幺估算向听，组合龙和不靠仍可正常和牌。</p>'+
 '<p>选牌后会显示听张与未见张数（包括别家暗牌）。← → 选牌，回车打出，空格过，Esc 暂停。点「提示」只选牌，不代打。离开窗口须手动继续。</p>'+button('book','查看 81 番种','primary'));
}
function book(){
 show('book','番种速查','<p>番值从高到低排列。赛事补充与无花自定桌另设明暗杠 5 番。杠也按刻子参与牌型。</p><div class="catalog">'+S.book.map(([n,d,v])=>'<div><b>'+v+'　'+n+'</b>'+d+'</div>').join('')+'</div>'+button('help','回看玩法'));
}
function pause(){
 if(!active())return;
 show('pause','已暂停','<p>'+round()+'　'+E.rules[g.rule][0]+'　余 '+g.wall.length+' 张</p><p>当前牌局已保留，继续后才会轮到电脑行动。</p><div class="line">'+button('restart','重新开局')+button('home','回到菜单')+'</div>');
}
function melds(p,reveal){
 return p.melds.map(m=>'<span class="group" title="'+E.labels[m.k]+'">'+rack(m.k==='an'&&!reveal?[-1,-1,-1,-1]:S.tiles(m))+'</span>').join('');
}
function seatPanel(i,where){
 const p=g.players[i],now=g.phase==='turn'?g.actor:g.from;
 return '<section class="seat '+where+(now===i?' current':'')+'"><div class="tag"><b>'+E.winds[E.seat(g,i)]+'</b>'+player(i)+' <strong>'+signed(E.totals(g)[p.id])+'</strong><small title="'+p.flowers.map(E.name).join(' ')+'">✿ '+p.flowers.length+'　手 '+p.hand.length+'</small></div>'+
 '<div class="sets">'+melds(p,!p.id)+'</div><div class="river">'+p.river.map((t,j)=>tile(t,g.phase==='claim'&&g.from===i&&j===p.river.length-1?'fresh':'')).join('')+'</div></section>';
}
function status(moves,me){
 const v=E.view(g,me),self=g.phase==='turn';
 const m=moves.find(m=>m.k==='win');
 if(m)return '<b>可和 '+m.s.total+' 番</b>　'+Object.keys(m.s.fan).join(' · ');
 if(!self){
  const low=S.score([...v.hand,v.tile],v.melds,{...v,fourth:v.seen[v.tile]===4});
  return player(g.from)+(g.phase==='rob'?'加杠':'打出')+E.name(v.tile)+(low&&!low.ok?' · 仅 '+low.base+' 番，不足八番':' · 请选择行动');
 }
 if(sel===-1){
  const low=v.tile!==null&&S.score(v.hand,v.melds,{...v,self:true,fourth:v.seen[v.tile]===3});
  return low&&!low.ok?'自摸牌型仅 '+low.base+' 番，花不计起和':'轮到你了 · 选一张牌，再点一次打出';
 }
 const t=v.hand[sel];v.hand.splice(sel,1);v.seen[t]++;
 const w=E.waits(v);
 return (info||'打'+E.name(t))+'　'+(w.length?'听 '+w.map(x=>E.name(x.t)+'余'+x.left+'（'+(x.ron.ok?'点'+x.ron.total:'点不足')+' / '+(x.draw.ok?'摸'+x.draw.total:'摸不足')+'）').join('　'):'尚未听牌');
}
function ordered(hand){
 const indices=hand.map((_,i)=>i);
 return tidy?indices.sort((a,b)=>hand[a]-hand[b]):indices;
}
function render(){
 const me=E.human(g),p=g.players[me],mine=me===g.actor,self=g.phase==='turn',turn=mine&&self;
 const moves=mine?E.legal(g):[],last=!self?g.tile:null;
 const actions=moves.map((m,j)=>{
  if(m.k==='out')return '';
  const text=m.k==='chi'?rack(S.tiles(m)):['an','jia'].includes(m.k)?E.name(m.t):'';
  return button('move-'+j,E.labels[m.k]+text,m.k==='win'?'win':m.k==='pass'?'':'call');
 }).join('');
 main.innerHTML='<div class="board"><div class="meta"><span>'+E.rules[g.rule][0]+'　'+(g.index+1)+' / '+g.length+' 盘</span><span>'+g.log[0]+'</span>'+button('log','牌谱')+button('fast',fast?'快节奏':'常速')+'</div>'+
 '<div class="felt">'+seatPanel((me+2)%4,'north')+seatPanel((me+3)%4,'west')+
 '<div class="compass"><small>'+round()+'</small><div>'+(last!==null?tile(last,'fresh'):'<b>'+g.wall.length+'</b>')+'</div><span>'+(last!==null?player(g.from)+(g.phase==='rob'?'加杠':'打牌')+' · 余 '+g.wall.length:'牌墙剩余')+'</span></div>'+
 seatPanel((me+1)%4,'east')+seatPanel(me,'south')+'</div>'+
 '<div class="controls"><div class="status" role="status">'+(mine?status(moves,me):player(g.actor)+' 正在选牌…')+'</div><div class="actions">'+actions+
 (turn?button('hint','提示')+button('sort','理牌')+button('confirm','打出'+(sel>=0?' '+E.name(p.hand[sel]):''),'primary',sel<0?'disabled':''):'')+'</div></div>'+
 '<div class="hand">'+ordered(p.hand).map(j=>button('tile-'+j,tile(p.hand[j]),'piece '+(sel===j?'selected ':'')+(!tidy&&turn&&g.tile!==null&&j===p.hand.length-1?'drawn':''),'aria-label="'+E.name(p.hand[j])+'" aria-pressed="'+(sel===j)+'" '+(turn?'':'disabled'))).join('')+'</div></div>';
}
function end(){
 mode='end';report();
 const {i,s,self,from,delta,t}=g.end,p=g.players[i],final=g.index+1===g.length,sum=E.totals(g);
 const order=[0,1,2,3].sort((a,b)=>sum[b]-sum[a]),rank=sum.filter(x=>x>sum[0]).length+1;
 const headline=i<0?'荒牌':player(i)+(self?'自摸':'和牌')+' · '+s.total+' 番';
 main.innerHTML='<section class="result"><small>'+round()+'　'+(g.index+1)+' / '+g.length+' 盘</small><h2>'+headline+'</h2>'+
 (p?'<p>'+(self?'自摸，三家各付 '+(8+s.total):player(from)+'点出，三家各付 8，点出者另付 '+s.total)+'　和张 '+E.name(t)+'</p><div class="example">'+melds(p,true)+rack(p.hand)+(self?'':tile(t,'fresh'))+'</div><div class="fans">'+fans(s)+'</div>':'<p>牌墙用尽，本盘不增减积分。</p>')+
 '<h3>'+(final?rank===1?(sum.filter(x=>x===sum[0]).length>1?'并列第一':'你赢了'):'全赛结束 · 第 '+rank+' 名':'累计排名')+'</h3><table><thead><tr><th>选手</th><th>本盘</th><th>累计</th></tr></thead><tbody>'+
 order.map(id=>'<tr class="'+(!id?'you':'')+'"><td>'+E.names[id]+'</td><td>'+signed(delta[id])+'</td><td>'+signed(sum[id])+'</td></tr>').join('')+
 '</tbody></table><div class="line">'+button('home','回到菜单')+button('log','复盘')+button(final?'again':'next',final?'再来一局':'下一盘','primary')+'</div></section>';
}
function advance(){
 clearTimeout(timer);if(!active())return;
 while(!g.end&&g.phase!=='turn'){
  const moves=E.legal(g);
  if(!g.players[g.actor].id&&moves.length>1)break;
  E.play(g,E.policy(E.view(g,g.actor),moves));
 }
 store();
 if(g.end){tone(true);end();return}
 render();
 if(g.players[g.actor].id)timer=setTimeout(()=>{
  if(!active())return;
  E.play(g,E.policy(E.view(g,g.actor),E.legal(g)));tone();advance();
 },fast?155:560);
}
function begin(state){
 g=state;hidePanel();mode='play';tidy=false;sel=-1;info='';report();advance();
}
function act(move){
 E.play(g,move);tidy=false;sel=-1;info='';advance();
}
function select(j){
 if(!active()||g.phase!=='turn'||g.actor!==E.human(g))return;
 const a=g.players[g.actor].hand;
 if(j<0||j>=a.length)return;
 if(sel===j)act({k:'out',t:a[j]});
 else{sel=j;info='';render()}
}
function close(){hidePanel();report();if(active())advance()}
function dispatch(a){
 const [op,arg]=a.split('-');
 if(op==='audio'){
  sound=!sound;try{localStorage.setItem(soundKey,sound?'on':'off')}catch{note('音效偏好仅在当前页面生效。')}
  report();if(sound)tone();return;
 }
 tone();
 switch(op){
  case 'new':
   if(g&&(!g.end||g.index+1<g.length))show('replace','开启新牌局？','<p>将覆盖当前赛程与积分。</p>'+button('replace','确认开局','primary'));
   else begin(E.start(length,rule));break;
  case 'replace':begin(E.start(length,rule));break;
  case 'restart':show('replace','重新开局？','<p>重新洗牌，整个赛程从第一盘开始。</p>'+button('again','确认重开','primary'));break;
  case 'again':begin(E.start(g.length,g.rule));break;
  case 'next':begin(E.next(g));break;
  case 'rule':rule=arg;menu();break;
  case 'length':length=Number(arg);menu();break;
  case 'resume':begin(g);if(g.end&&g.index+1===g.length)replay();break;
  case 'home':menu();break;
  case 'close':close();break;
  case 'help':help();break;
  case 'book':book();break;
  case 'pause':pause();break;
  case 'frame':replay(Number(arg));break;
  case 'log':if(g.end)replay();else show('log','牌谱 · 近三十步',g.players.map((p,i)=>'<p>'+player(i)+' · 花 '+(p.flowers.map(E.name).join(' ')||'无')+'</p>').join('')+'<ol>'+g.log.map(l=>'<li>'+l+'</li>').join('')+'</ol>');break;
  case 'fast':fast=!fast;advance();break;
  case 'move':act(E.legal(g)[Number(arg)]);break;
  case 'tile':select(Number(arg));break;
  case 'confirm':select(sel);break;
  case 'hint':{
   const v=E.view(g,g.actor),m=E.suggest(v);
   sel=v.hand.indexOf(m.t);info='建议打'+E.name(m.t)+(m.d>0?' · 约 '+m.d+' 向听':'');render();break;
  }
  case 'sort':tidy=true;render();break;
 }
}
document.addEventListener('click',ev=>{
 const target=ev.target.closest?.('[data-a]');
 if(!target||(!target.closest('header,#game,#sheet'))||(modal&&!sheet.contains(target)))return;
 dispatch(target.dataset.a);
});
window.addEventListener('keydown',ev=>{
 if(modal&&!ev.isComposing){
  if(ev.key==='Escape'){ev.preventDefault();close()}
  else if(modal==='review'&&['ArrowLeft','ArrowRight'].includes(ev.key)){
   ev.preventDefault();replay(Math.min(frames.length-1,Math.max(0,Number(sheet.dataset.index)+(ev.key==='ArrowRight'?1:-1))));
  }
  return;
 }
 if(!active()||ev.isComposing||ev.repeat||ev.ctrlKey||ev.metaKey||ev.altKey||ev.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
 if(ev.key==='Escape'){pause();return}
 if(g.actor!==E.human(g)||ev.target.closest?.('button,a'))return;
 const n=g.players[g.actor].hand.length;
 if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){
  const indices=ordered(g.players[g.actor].hand);
  ev.preventDefault();select(indices[sel<0?0:(indices.indexOf(sel)+(ev.key==='ArrowRight'?1:-1)+n)%n]);
 }else if(ev.key==='Enter'&&sel>=0){ev.preventDefault();select(sel)}
 else if(ev.code==='Space'&&g.phase!=='turn'){ev.preventDefault();act({k:'pass'})}
});
for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
menu();
})();
