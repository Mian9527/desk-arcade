'use strict';
(()=>{
 const G=Hangma,$=id=>document.getElementById(id),root=$('root'),layer=$('layer'),card=$('card');
 const names=['你','柳岸','听潮','桂雨'],position=['本家','下家','对家','上家'];
 const fmt=n=>n>0?'+'+n:String(n);
 const btn=(op,text,cls='',extra='')=>'<button class="'+cls+'" data-do="'+op+'" '+extra+'>'+text+'</button>';
 function warn(msg){$('notice').hidden=false;$('notice').textContent=msg}
 function read(k){try{return localStorage.getItem('hangma.'+k)}catch{warn('本机禁止存档，本次进度仅在当前页面保留。');return null}}
 function write(k,v){try{localStorage.setItem('hangma.'+k,v)}catch{warn('未能写入本机，关页将丢失本次进度。')}}
 const slots={};
 for(const n of [1,8]){
  const raw=read(n);
  if(raw){
   const loaded=G.restore(raw);
   if(loaded?.limit===n)slots[n]=loaded;
   else warn('有一份本机存档损坏，已跳过，可重新开桌。');
  }
 }
 globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
 globalThis.ArcadeTable?.watch(()=>({state:s,engine:G,names:names}));
 let s=null,mode=slots[8]?.mode??0,screen='menu',popup='',timer,selected=-1,hint='',autoSort=true;
 let sound=read('sound')!=='off',fast=read('speed')==='fast',ctx;
 function tone(freq=440,dur=.09,delay=0){
  if(!sound)return;
  try{
   ctx??=new (window.AudioContext||window.webkitAudioContext)();
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+delay;
   osc.type='sine';osc.frequency.setValueAtTime(freq,t);
   osc.frequency.exponentialRampToValueAtTime(freq*.75,t+dur);
   gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.09,t+.007);
   gain.gain.exponentialRampToValueAtTime(.0001,t+dur);
   osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+dur);
  }catch{}
 }
 function status(){
  $('sound').textContent=sound?'音效开':'音效关';
  $('speed').textContent=fast?'快进中':'常速';
  $('speed').hidden=$('pause').hidden=screen!=='table'||!!s?.result;
  window.ArcadeSolo?.active(screen==='table'&&!s.result&&!popup&&!document.hidden);
 }
 function persist(){slots[s.limit]=s;write(s.limit,G.save(s))}
 function menu(){
  clearTimeout(timer);popup='';layer.hidden=true;screen='menu';s=null;status();
  const rule=G.tables[mode];
  root.innerHTML='<div class="lobby"><div class="intro"><small>西 湖 茶 局　／　四 人 桌</small><h1>杭州麻将</h1>'+
   '<p>一人入座，三位茶客作陪。只计家庭娱乐分。</p>'+
   '<div class="tabs">'+G.tables.map((r,k)=>btn('mode-'+k,r.name,k===mode?'on':'','aria-pressed="'+(mode===k)+'"')).join('')+'</div>'+
   '<div class="summary">'+rule.desc+'<br>'+(rule.flip?'翻一张定财，白板代替原牌面。':'四张白板都能摸到。')+(rule.xs?'单家 128 分封顶。':'留底 20 张。')+'</div>'+
   '<div class="start">'+btn('new-1','快速开局','gold')+btn('new-8','八局茶会')+'</div>'+
   '<div class="saves">'+[8,1].filter(n=>slots[n]&&(!slots[n].result||slots[n].round<n||n===8)).map(n=>{
    const x=slots[n];return btn('load-'+n,(x.result&&x.round===n?'查看战绩':n===8?'继续茶会':'继续短局')+'　'+G.tables[x.mode].name+' · '+x.round+'/'+n+' 局　'+fmt(x.scores[0])+' 分 ›','link');
   }).join('')+'</div><footer>自动存档 · 两种局长分别保存 · B 随手记</footer></div></div>';
 }
 function enter(state){
  s=state;mode=s.mode;screen='table';selected=-1;hint='';popup='';layer.hidden=true;persist();render();
  if(s.result)results();
  else if(document.hidden)pause();
 }
 function overlay(type,title,body,actions){
  clearTimeout(timer);popup=type;status();
  card.innerHTML='<div class="rubric">西 湖 茶 局</div><h2 id="heading">'+title+'</h2>'+body+'<div class="actions">'+actions+'</div>';
  layer.hidden=false;card.scrollTop=0;card.focus({preventScroll:true});
 }
 function resume(){
  popup='';layer.hidden=true;
  if(screen==='table')render();else menu();
 }
 function pause(){
  if(screen!=='table'||s.result||popup)return;
  overlay('pause','稍歇一盏茶','<p>'+G.tables[s.mode].name+' · 第 '+s.round+' 局 · 当前 '+fmt(s.scores[0])+' 分</p>',
   btn('resume','继续对局','gold')+btn('help','查看规则')+btn('restart','重新开桌')+btn('menu','回到选桌'));
 }
 function help(){
  const prev=popup;
  overlay('help','搓一桌杭麻',`<div class="rules">
  <h3>先看手牌</h3>
  <p>四人用 136 张无花牌，庄家先打。凑齐四组加一对，或不吃碰杠，凑七对。每组可以是同门相连的三张、三张相同的刻子或四张相同的杠。</p>
  <div class="sample">${[0,1,2,12,12,12,18,19,20,31,31,31,33,29].map(t=>tile(t,33)).join('')}</div>
  <p>图中四组已齐，留一财，刚摸的西风和它作将，就是爆头。刚摸进唯一的财不算爆头。翻财桌若翻出五万，则五万能百搭，白板只算五万，可以吃碰杠。</p>
  <h3>轮到你</h3>
  <p>点牌看听口，再点同张或按“出牌”。理牌可切到原序。方向键选牌、回车打出、H 提示、空格过、Esc 暂停。抓牌自动进行，提示只参考自己和明牌。</p>
  <p>只吃上家，碰、明杠可接任一家。优先顺序为胡、碰杠、吃，同级取近家。过碰或过胡到自己再摸牌或取得出牌权前，同张不能再碰或胡。摸齐四张可暗杠，碰后摸到第四张可补杠。杠后从牌尾补一张。</p>
  <h3>选桌差异</h3>
  ${G.tables.map(r=>'<p><b>'+r.name+'</b>　'+r.desc+'</p>').join('')}
  <p>财不参与吃碰杠。打财后到本人再摸前全桌禁接牌，其他人只能打刚摸的牌或自摸，杭州桌可暗杠。打财仍能单财等将，且至少还能走一圈，会显示“财飘”。下次爆头时每飘一次翻倍，最多三飘。等的这一圈，别人也能先胡。</p>
  <h3>怎么计分</h3>
  <p>底分 1。平胡 ×1，爆头 ×2，每次连续杠开再 ×2，杠后直接飘保留杠倍。七对 ×2，没财叫清七对再 ×2，每组天然四张再 ×2。牌型取高，倍率相乘。</p>
  <p>庄胡或荒庄连庄，闲胡换庄。庄一、二、三对应 ×2、×4、×8，庄三封顶。只乘庄闲之间的分，闲闲按原分。杭州桌留底 20 张。放冲仅限放冲桌庄三起，胡家无财、庄闲之间，放冲者独付一份庄闲分。</p>
  <p>承包桌计吃、碰、明杠，补杠不重复计。庄闲之间取同一家三摊后，取牌者自摸，由供牌者包三家。反过来供牌者自摸，取牌者包三家再翻倍。闲闲最多两摊。</p>
  <h3>萧山桌</h3>
  <p>摸到底。七对 ×4，豪华一至三组分别 ×8、16、64，没财再翻倍。大对子、大吊车各 ×2，清一色 ×8，暗杠开 ×4。乱风（全字）×64，正风（全字大对子）、天胡、地胡 ×128。未有吃碰杠时庄起手、闲首摸成牌算天地胡。无副露从首张连打十张字或财可选十风 ×2，延后每多连打一张翻倍。字一色、天地胡和十风独算。胡家每杠每家再加 1 分，单家封顶 128。</p>
  <h3>本作选用的桌规</h3>
  <p>以上为民间玩法组合。简化翻牌为随机揭一张，末张只判胡，财后再打财由后者接续限制。无抢杠、一炮多响或杠即结算。多重承包先算直接承包，反包取座次在前者。八局茶会按总分排名，同分并列。</p>
  </div>`,btn(prev==='pause'?'paused':s?.result?'result':'resume','知道了','gold'));
  window.ArcadeSolo?.guide?.('#heading');
 }
 function tile(t,j,extra=''){
  if(t===null)return '<span class="tile mj-stone back"></span>';
  const name=G.label(t),tag=t===j?'财':t===33?G.label(j):'';
  const face=window.MJTiles.face(name);
  const label=name+(tag?' · '+tag:'');
  return '<span role="img" aria-label="'+label+'" title="'+label+'" class="tile mj-stone '+(t===j?' wild':'')+' '+extra+'">'+face+(tag?'<u>'+tag+'</u>':'')+'</span>';
 }
 function row(a){return a.map(t=>tile(t,s.j)).join('')}
 function groups(i,show=false){
  return s.players[i].sets.map(m=>'<span class="set" title="'+m.kind+(m.from!==null?' · '+names[m.from]:'')+'">'+
   row(m.kind==='暗杠'&&!show&&i!==0?[null,null,null,null]:m.tiles)+'</span>').join('');
 }
 function player(i){
  const p=s.players[i],me=i===0;
  const backs='<div class="backs">'+'<i></i>'.repeat(p.h.length)+'</div>';
  const feeds=G.seats.filter(k=>G.feeds(p,k)>=2).map(k=>names[k]+G.feeds(p,k)+'摊').join(' ');
  return '<section class="seat '+(s.turn===i?'current ':'')+(me?'me':'')+'"><div class="name"><strong>'+names[i]+'</strong>'+
   (s.dealer===i?'<b>庄</b>':'')+'<span>'+position[i]+'</span><em>'+fmt(s.scores[i])+'</em><small>'+feeds+(p.fly?' 飘'+p.fly:'')+'</small></div>'+
   '<div class="melds">'+(me?'':backs)+groups(i)+'</div><div class="river">'+(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t,s.j)).join('')+'</span>':'')+''+p.river.map((t,k)=>tile(t,s.j,s.last?.i===i&&k===p.river.length-1?'fresh':'')).join('')+'</div></section>';
 }
 function myHand(){
  const h=s.players[0].h.slice(),draw=s.turn===0&&s.phase==='play'&&s.draw!==null?h.pop():null;
  const hand=autoSort?G.sorted(h,s.j):h;
  if(draw!==null)hand.push(draw);
  return {hand,draw};
 }
 function moveName(m){
  if(m.kind==='吃')return '吃 '+G.sorted([...m.tiles,m.t],s.j).map(t=>G.label(G.face(t,s.j))[0]).join('');
  if(m.hand)return (m.kind==='胡'?'自摸胡':m.kind)+(m.kind==='十风'?' '+G.label(m.t):'')+' ×'+m.hand.factor;
  if(m.kind==='飘')return '财飘';
  return m.kind+(m.kind.endsWith('杠')?' '+G.label(m.t):'');
 }
 function controls(){
  const options=G.moves(s,0),{hand,draw}=myHand(),play=s.phase==='play'&&s.turn===0;
  const index=options.findIndex(m=>m.t===hand[selected]&&['打','飘'].includes(m.kind));
  const note=options.length?(play?(s.lock!==null?'抓打中 · 只能打摸入牌或按亮起的动作':'点一张牌看听口，再点打出'):'可接 '+names[s.turn]+' 的 '+G.label(s.last.t)):names[s.turn]+(s.phase==='reply'?' 已出牌':' 在理牌');
  const optionsHtml=options.map((m,k)=>m.kind==='打'?'':btn('act-'+k,moveName(m),m.hand?'red':m.kind==='过'?'':'gold')).join('');
  return '<div class="prompt" role="status">'+(hint||note)+'</div><div class="hand">'+hand.map((t,k)=>{
   const ok=play&&options.some(m=>['打','飘'].includes(m.kind)&&m.t===t);
   const label=G.label(t)+(t===s.j?' 财神':t===33?' 代替'+G.label(s.j):'');
   return btn('tile-'+k,tile(t,s.j),(k===selected?'selected ':'')+(draw!==null&&k===hand.length-1?'drawn':''),'aria-label="'+label+'" aria-pressed="'+(k===selected)+'" '+(ok?'':'disabled'));
  }).join('')+'</div><div class="actions">'+btn('sort',autoSort?'原序':'理牌')+
   btn('hint','提示','',''+(options.length?'':'disabled'))+optionsHtml+
   (play&&options[index]?.kind!=='飘'?btn('act-'+index,'出牌','gold',index<0?'disabled':''):'')+'</div>';
 }
 function render(){
  clearTimeout(timer);status();
  const left=s.wall.length-s.reserve;
  root.innerHTML='<div class="desk"><div class="line"><b>'+G.tables[s.mode].name+'</b><span>第 '+s.round+' / '+s.limit+' 局</span><span>庄'+['','一','二','三'][s.level]+' ×'+2**s.level+'</span><span>可摸 <b>'+left+'</b></span></div>'+
   '<div class="opponents">'+[3,2,1].map(player).join('')+'</div>'+
   '<div class="center"><div class="fortune">'+tile(s.j,s.j)+'<div><small>财神</small><strong>'+G.label(s.j)+'</strong></div></div>'+
   '<div class="news">'+(s.last?tile(s.last.t,s.j)+'<div><small>'+names[s.last.i]+' 打出</small><strong>'+G.label(s.last.t)+'</strong></div>':'<strong>'+(s.log[0]?.[1]||'开 局')+'</strong>')+'</div>'+
   '<div class="journal">'+s.log.slice(0,3).map(([i,t])=>'<div>'+names[i]+'　'+t+'</div>').join('')+'</div></div>'+
   player(0)+'<div id="controls">'+controls()+'</div></div>';
  for(const river of root.querySelectorAll('.river'))river.scrollTop=river.scrollHeight;
  if(!popup&&!s.result&&!G.moves(s,0).length)timer=setTimeout(()=>go(),fast?90:s.phase==='reply'?250:420);
 }
 function go(index){
  if(popup||!s||s.result||document.hidden)return;
  if(index===undefined&&G.moves(s,0).length)return;
  const before=s.phase;
  G.advance(s,index);persist();selected=-1;hint='';
  if(before==='play')tone(380,.065);
  else if(!s.result&&s.turn===0)tone(740,.12);
  render();
  if(s.result){
   [440,554,660].forEach((f,i)=>tone(s.result.winner===0?f:660-i*90,.24,i*.13));
   results();
  }
 }
 function results(){
   globalThis.ArcadeShowdown?.solo(s,G,names,{tiles:true});
  const r=s.result,w=r.winner,done=s.round===s.limit,rank=1+s.scores.filter(n=>n>s.scores[0]).length;
  const title=w===null?'荒庄':w===0?'你胡了':names[w]+'胡了';
  const cards=w===null?'':'<div class="reveal">'+groups(w,true)+row(G.sorted(s.players[w].h,s.j))+(r.from!==null?tile(s.last.t,s.j):'')+'</div>';
  overlay('result',title+'　'+fmt(r.delta[0])+' 分',cards+
   '<p>'+(r.hand?r.hand.parts.join(' · ')+' ＝ '+r.hand.factor+' 倍<br>':'')+r.detail+' · 庄闲 ×'+2**s.level+'</p>'+
   '<div class="score"><div>茶客<span>本局</span><span>累计</span></div>'+G.seats.map(i=>'<div>'+names[i]+(i===s.dealer?' · 庄':'')+'<span>'+fmt(r.delta[i])+'</span><span>'+fmt(s.scores[i])+'</span></div>').join('')+'</div>'+
   '<p>'+(done?(s.limit===8?'八局茶会 · 总榜第 '+rank+' 名':'短局结束'):'第 '+s.round+' / 8 局 · '+(w===null||w===s.dealer?names[s.dealer]+'连庄':names[w]+'接庄'))+'</p>',
   btn(done?'again':'next',done?'再来一桌':'下一局','gold')+btn('menu','回到选桌'));
 }
 function select(k){
  const {hand}=myHand(),t=hand[k];
  const ix=G.moves(s,0).findIndex(m=>m.t===t&&['打','飘'].includes(m.kind));
  if(ix<0)return;
  if(selected===k){go(ix);return}
  selected=k;tone(610,.07);
  const waits=G.waits(s,0,t);
  hint='打 '+G.label(t)+' · '+(waits.length?
   (waits.length>9?'可胡 '+waits.length+' 种': '听 '+waits.map(([x])=>G.label(x)).join('、'))+' · 未见 '+waits.reduce((sum,v)=>sum+v[1],0)+' 张':'暂无直接听口');
  $('controls').innerHTML=controls();
 }
 function advise(){
  const options=G.moves(s,0);
  if(!options.length)return;
  const choice=options[G.choose(G.view(s,0),options)];
  if(choice.kind==='打'){
   selected=-1;select(myHand().hand.indexOf(choice.t));hint='建议'+hint;
  }else hint='建议'+moveName(choice)+(choice.kind==='过'?'，保留手里的组合。':'');
  $('controls').innerHTML=controls();
 }
 function confirmStart(n,forced=false){
  const old=slots[n];
  if(forced||old&&(!old.result||old.round<n)){
   overlay('confirm','重新开桌？','<p>将覆盖现有'+(n===8?'八局茶会':'短局')+'的牌局与积分。</p>',
    btn('start-'+n,'确认重开','red')+btn(screen==='table'?'paused':'menu','保留原局'));
  }else enter(G.deal(mode,n));
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('button[data-do]');
  if(!b||b.disabled||popup&&!card.contains(b))return;
  const [op,value]=b.dataset.do.split('-'),k=Number(value);
  if(op!=='tile'&&op!=='act'&&op!=='sound')tone(550,.075);
  switch(op){
   case 'mode':mode=k;menu();break;
   case 'load':enter(slots[k]);break;
   case 'new':confirmStart(k);break;
   case 'restart':confirmStart(s.limit,true);break;
   case 'start':enter(G.deal(mode,k));break;
   case 'help':help();break;
   case 'pause':pause();break;
   case 'resume':resume();break;
   case 'paused':popup='';pause();break;
   case 'result':results();break;
   case 'menu':
    if(popup==='pause'){
     overlay('leave','回到选桌？','<p>对局尚未结束。返回后可从选桌页继续，重新开同一局长的桌会覆盖原局。</p>',
      btn('paused','取消','gold')+btn('menu','保留进度并返回'));
    }else menu();
    break;
   case 'again':enter(G.deal(mode,s.limit));break;
   case 'next':enter(G.next(s));break;
   case 'sound':sound=!sound;write('sound',sound?'on':'off');status();tone();break;
   case 'speed':fast=!fast;write('speed',fast?'fast':'normal');render();break;
   case 'sort':autoSort=!autoSort;selected=-1;hint='';$('controls').innerHTML=controls();break;
   case 'hint':advise();break;
   case 'tile':select(k);break;
   case 'act':go(k);break;
  }
 });
 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.repeat||popup||!s||s.result||
     e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){pause();return}
  if(e.target.closest?.('button,a')&&['Space','Enter'].includes(e.code))return;
  const opts=G.moves(s,0);
  if(!opts.length)return;
  if(e.code==='KeyH')advise();
  else if(e.code==='Space'){
   const k=opts.findIndex(x=>x.kind==='过');
   if(k<0){
    e.preventDefault();
    $('controls').querySelector('.prompt').textContent='现在不能过牌，请选择手牌打出';
    return;
   }
   go(k);
  }else if(e.code==='Enter'){
   if(selected>=0)select(selected);
   else{hint=s.phase==='play'?'请先选择一张手牌再出牌':'请选择应答动作或按空格过牌';$('controls').innerHTML=controls()}
  }
  else if(['ArrowLeft','ArrowRight'].includes(e.code)&&s.phase==='play'){
   const n=myHand().hand.length;
   select(s.lock!==null?n-1:(selected<0?(e.code==='ArrowLeft'?n-1:0):(selected+n+(e.code==='ArrowLeft'?-1:1))%n));
  }else return;
  e.preventDefault();
 });
 for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 menu();
})();
