'use strict';
(() => {
 const E=Hebei, $=s=>document.querySelector(s), main=$('main');
 const panel=document.createElement('dialog');
 panel.setAttribute('aria-label','牌局详情');
 document.body.append(panel);
 const button=(a,s,cls='',off=false)=>`<button data-do="${a}" class="${cls}" ${off?'disabled':''}>${s}</button>`;
 const names=E.names, rules={
  shi:'万、筒、条中至少缺一门，可吃碰杠。点炮仅放炮者付，自摸三家付，均翻倍。赢家接庄，流局轮庄。',
  tang:'翻牌的下一张为混，九接一，风和三元各自循环。门清时混可代牌，开口后作本牌。中发白可组成一组。点炮包付三家，每位输家每开一组，其份额再翻倍。',
  bao:'任意一门至少八张，字牌合计一门。可碰杠，不吃。放弃碰杠或单独过胡后同牌受限，摸牌重置。杠后多留两张，点炮一家付。'
 };
 const slot=n=>'hebei.match.'+n;
 function read(key){try{return localStorage.getItem(key)}catch{return null}}
 function write(key,value){
  try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}
  catch{$('#warning').textContent='当前浏览器无法保存，离开页面会丢失本次进度。'}
 }
 const saved={1:E.restore(read(slot(1))),8:E.restore(read(slot(8)))};
 let stats=[0,0,0];
 try{const a=JSON.parse(read('hebei.scores'));if(Array.isArray(a)&&a.length===3&&a.every(Number.isSafeInteger))stats=a}catch{}
 globalThis.window?.ArcadeSolo?.track?.('tiles',()=>game);
 globalThis.ArcadeTable?.watch(()=>({state:game?.round,engine:E,names,scores:game?.scores}));
 let game=null, city='shi', option=false, speed=false, muted=read('hebei.mute')==='1';
 let timer,ctx,selected=-1,hint='',paused=false,hand=[],review=0;
 const sorted=a=>a.slice().sort((a,b)=>a-b);
 const points=n=>n>0?'+'+n:String(n);
 const title=g=>E.tables[g.id].name+' · '+(g.limit===1?'单局':'八局赛');
 const sound=()=>$('#sound').textContent=muted?'音效关':'音效开';
 function tone(hz=485){
  if(muted||!window.AudioContext)return;
  try{
   ctx??=new AudioContext();
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   const o=ctx.createOscillator(),amp=ctx.createGain();
   o.frequency.value=hz; amp.gain.value=.04;
   amp.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.12);
   o.connect(amp).connect(ctx.destination);o.start();o.stop(ctx.currentTime+.13);
  }catch{}
 }
 function tile(t,wild=-1){
  if(t<0)return '<span class="tile mj-stone back" aria-hidden="true"></span>';
  const name=E.label(t),face=window.MJTiles.face(name);
  return `<span role="img" aria-label="${name}" title="${name}" class="tile mj-stone c${E.suit(t)} ${t===wild?'wild':''}">${face}</span>`;
 }
 const tiles=(a,w)=>a.map(t=>tile(t,w)).join('');
 function home(){
  const table=E.tables[city];
  const resume=[1,8].map(n=>saved[n]?button('resume:'+n,'继续'+title(saved[n])+' · 第 '+saved[n].records.length+' 局 ›'):'').join('');
  main.innerHTML=`<section class="opening">
   <div class="lobby">
    <div class="row"><h2>选座开局</h2><small>仅本机积分</small></div>
    <div class="towns">${Object.entries(E.tables).map(([id,r])=>`<button data-do="city:${id}" aria-pressed="${id===city}">${r.name}<small>${r.tag}</small></button>`).join('')}</div>
    <p>${rules[city]}</p>
    <button data-do="option" aria-pressed="${option}">${option?'✓':'○'}　${table.extra}</button>
    <div class="modes">${button('start:1','单局快打','gold')+button('start:8','八局联赛')}</div>
    ${resume}
    <div class="row"><small>已打 ${stats[0]} 局　胡牌 ${stats[1]} 次</small><small>累计 ${points(stats[2])} 分</small></div>
   </div></section>`;
 }
 function player(s,i,all){
  const p=s.players[i],current=i===s.turn&&!s.result;
  const shown=i===0||all;
  return `<section class="seat ${current?'active':''}">
   <div class="row"><b>${names[i]} ${s.dealer===i?'· 庄':''}</b><strong>${points(game.scores[i])} 分</strong></div>
   <div class="mini">${p.ms.map(m=>tiles(!shown&&m.kind==='暗杠'?[-1,-1,-1,-1]:m.tiles)).join('')}${i===0?'':tiles(shown?sorted(p.h):p.h.map(()=>-1),s.wild)}</div>
   <div class="river">${(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')}${tiles(p.river,s.wild)}</div>
  </section>`;
 }
 function board(s,all=false){
  return `<div class="board">
   ${player(s,2,all)+player(s,3,all)}
   <div class="hub"><small>余牌 ${E.left(s)} 张</small>
   ${s.last?`<div class="discard">${tile(s.last.t)}</div><strong>${names[s.last.by]}出 ${E.label(s.last.t)}</strong>`:'<strong>庄家先行</strong>'}
   ${s.marker>=0?`<small>翻${E.label(s.marker)} · 混${E.label(s.wild)}</small>`:''}</div>
   ${player(s,1,all)+player(s,0,all)}
  </div>`;
 }
 function table(s){
  const p=s.players[0], mine=s.turn===0, play=s.phase==='play';
  hand=sorted(p.h);
  const source=mine&&play&&s.drawn>=0?hand.indexOf(s.drawn):-1;
  const drawn=source<0?-1:hand.push(hand.splice(source,1)[0])-1;
  const actions=mine?E.choices(s).filter(a=>a.kind!=='打'):[];
  const prompt=mine?(play?'选牌后再点一次打出':'响应'+names[s.last.by]+'打出的'+E.label(s.last.t)):(names[s.turn]+'思考中…');
  main.innerHTML=`<article>
   <div class="row caption"><b>${title(game)}　${game.records.length}/${game.limit}</b><small>${game.opt?E.tables[game.id].extra:E.tables[game.id].tag}</small>
    ${button('history','牌谱')+button('speed',speed?'快速':'常速')}</div>
   ${board(s)}
   <div class="notice" role="status">${hint||prompt}</div>
   <div class="rack">${hand.map((t,k)=>`<button data-do="pick:${k}" ${k===drawn?'class="drawn"':''} aria-label="第${k+1}张 ${E.label(t)}${k===drawn?' · 新摸':''}" aria-pressed="${k===selected}" ${!mine||!play?'disabled':''}>${tile(t,s.wild)}</button>`).join('')}</div>
   <div class="actions">${button('hint','提示','',!mine)}
   ${actions.map(a=>button('move:'+a.key,a.kind+(a.kind==='吃'?a.need.map(E.label).join(''):a.kind.endsWith('杠')?E.label(a.t):''),a.kind.includes('胡')||a.kind==='自摸'?'gold':'')).join('')}
   ${mine&&play?(selected<0?'':button('deselect','取消选择'))+button('discard','打出','gold',selected<0):''}</div>
  </article>`;
 }

 function finish(s){
   globalThis.ArcadeShowdown?.solo(s,E,names,{tiles:true});
  const r=s.result,last=game.records.length===game.limit;
  main.innerHTML=`<section class="finish"><small>${title(game)} · 第 ${game.records.length} 局</small>
   <h1>${r.win<0?'流局':names[r.win]+(r.win===r.from?'自摸':'胡牌')}</h1>
   <div class="mini">${tiles(sorted(r.hand),s.wild)}</div>
   <p>${r.bonus.map(([name,x])=>name+' ×'+x).join('　')||'本局无加倍'}</p>
   ${E.seats.slice().sort((a,b)=>game.scores[b]-game.scores[a]).map(i=>`<div class="row score"><b>${names[i]}</b><span>本局 ${points(r.delta[i])} 分</span><strong>累计 ${points(game.scores[i])} 分</strong></div>`).join('')}
   <div class="actions">${button('history','复盘明细')+button('home','主菜单')+button(last?'again':'next',last?'再来一场':'下一局','gold')}</div>
   </section>`;
 }
 function display(){
  clearTimeout(timer);
  if(panel.open)return;
  const s=game?.round;
  $('#pause').hidden=!game||!!s.result||paused;
  window.ArcadeSolo?.active(!!game&&!s.result&&!paused);
  if(!game)return home();
  if(s.result)return finish(s);
  if(paused){
   main.innerHTML=`<section class="finish"><h2>对局暂停</h2><p>${title(game)} · 第 ${game.records.length} 局</p><div class="actions">${button('continue','继续对局','gold')+button('askHome','返回菜单')}</div></section>`;
   return;
  }
  table(s);
  if(s.turn!==0)timer=setTimeout(()=>{
   if(s!==game?.round||paused||panel.open)return;
   act(E.recommend(E.view(s),E.choices(s)).key);
  },speed?135:660);
 }
 function persist(){
  const n=game.limit,done=game.round.result&&game.records.length===n;
  saved[n]=done?null:game;write(slot(n),done?null:E.save(game));
 }
 function reset(){selected=-1;hint='';paused=false;persist();display()}
 function act(k){
  E.move(game,k);
  const r=game.round.result;
  if(r){
   stats[0]++;stats[1]+=Number(r.win===0);stats[2]+=r.delta[0];
   write('hebei.scores',JSON.stringify(stats));
  }
  tone(r?890:390);reset();
 }
 function show(content,footer=button('close','关闭','gold')){
  clearTimeout(timer);window.ArcadeSolo?.active(false);
  panel.innerHTML=content+footer;
  if(!panel.open)panel.showModal();
 }
 function recap(){
  const s=game.round;
  if(!s.result){
   show('<h2>本局牌谱</h2><ol>'+s.log.slice().reverse().map(l=>'<li>'+l+'</li>').join('')+'</ol>');
   return;
  }
  const record=game.records.at(-1);
  const obj=JSON.parse(E.save(game));
  obj.records.at(-1).moves.length=review;
  const r=E.restore(JSON.stringify(obj)).round;
  show(`<h2>本局复盘　${review}/${record.moves.length}</h2>
   ${board(r,true)}
   <div class="mini">${tiles(sorted(r.players[0].h))}</div>
   <p>${r.result?'本局结束':r.log[0]||'起手 · 庄家摸牌'}</p>
   <div class="actions">${button('step:0','开局')+button('step:'+(review-1),'上步','',!review)+button('step:'+(review+1),'下步','',review===record.moves.length)+button('step:'+record.moves.length,'末手')}</div>
   <p>${s.result.lines.join('<br>')||'无分数转移'}</p>`);
 }
 function confirmExit(toParent){
  const target=toParent?'上一级':'单人菜单';
  show('<h2>离开牌桌？</h2><p>本局尚未结束。返回'+target+'会离开牌桌，未保存的操作可能丢失。</p>',
   '<div class="actions">'+button('close','取消','gold')+button(toParent?'leave':'home','确认离开')+'</div>');
 }
 // Only the pause screen replaces the shared table and its exit guard.
 $('header a').addEventListener('click',event=>{
  if(!paused||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  confirmExit(true);
 });
 function pause(){
  if(game&&!game.round.result&&!paused){
   paused=true;clearTimeout(timer);if(!panel.open)display();
  }
 }
 function choose(k){
  const s=game.round;
  if(k===selected)return act('打.'+hand[k]+'.'+hand[k]);
  selected=k;
  const t=hand[k],v=E.view(s);
  const waits=E.waits({...v,played:v.played.concat(t)},E.without(hand,[t]));
  hint='打'+E.label(t)+(waits.length?' · 听 '+waits.map(w=>E.label(w.t)+'×'+w.n).join(' '):' · 再点确认');
  display();
 }
 function command(cmd){
  const [a,b]=cmd.split(':'),n=Number(b);
  switch(a){
   case 'city':city=b;option=false;break;
   case 'option':option=!option;break;
   case 'sound':muted=!muted;write('hebei.mute',muted?'1':'0');sound();tone();return;
   case 'guide':show(`<h2>燕赵家庭桌</h2>
    <p>四人轮流自动摸牌，打出一张，四组顺子、刻子或杠加一对将可胡，也可做七对。胡优先于碰杠，再轮到下家吃。多人可胡时按顺序取首家。</p>
    ${Object.entries(rules).map(([id,d])=>'<h3>'+E.tables[id].name+'</h3><p>'+d+' 可选「'+E.tables[id].extra+'」。</p>').join('')}
    <p>底分 1 分。自摸、杠上开花各翻倍，清一色、七对、一条龙等加倍见结算。唐山、保定可跟庄，流局也可结算跟庄。这里采用简化积分桌规。</p>
    <p>点手牌选中，再点同一张或「打出」确认，也可取消选择。方向键选牌，回车打出。应答时选可用动作或「过」。H 提示，Esc 暂停。单局和八局分别保存。结算后打开复盘明细可逐手看各家手牌。</p>`);
     window.ArcadeSolo?.guide?.('dialog[open]>h2');return;
   case 'close':panel.close();return;
   case 'history':review=game.records.at(-1).moves.length;return recap();
   case 'step':review=n;return recap();
   case 'start':
    if(saved[n])return show('<h2>替换已有进度？</h2><p>'+title(saved[n])+'的进度将被替换。</p>'+button('replace:'+n,'替换并开始'));
    game=E.start(city,option,n);return reset();
   case 'replace':panel.close();game=E.start(city,option,n);return reset();
   case 'resume':game=saved[n];city=game.id;option=game.opt;return reset();
   case 'again':game=E.start(game.id,game.opt,game.limit);return reset();
   case 'next':E.next(game);return reset();
   case 'pause':return pause();
   case 'continue':paused=false;break;
   case 'askHome':return confirmExit(false);
   case 'leave':return location.assign($('header a').href);
   case 'home':game=null;paused=false;if(panel.open)return panel.close();break;
   case 'speed':speed=!speed;break;
   case 'pick':return choose(n);
   case 'deselect':selected=-1;hint='';break;
   case 'discard':if(selected>=0)return choose(selected);hint='请先选择要打出的牌';break;
   case 'move':return act(b);
   case 'hint':{
    const s=game.round,m=E.recommend(E.view(s),E.choices(s));
    if(m.kind==='打'){selected=-1;choose(hand.indexOf(m.t));hint='建议'+hint}
    else hint='建议'+m.kind+' '+m.need.map(E.label).join(' ');
    break;
   }
  }
  display();
 }
 panel.addEventListener('close',()=>{
  // Keep the pause controls focused and avoid reopening showdown after replay.
  if(game?.round.result||paused&&main.querySelector('[data-do="continue"]'))return;
  display();
 });
 for(const id of ['pause','sound','guide'])$('#'+id).dataset.do=id;
 for(const root of [main,panel,$('header')])root.addEventListener('click',event=>{
  const btn=event.target.closest('button[data-do]');
  if(btn&&!btn.disabled){tone();command(btn.dataset.do)}
 });
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||!game||panel.open||game.round.result||
     e.target.closest?.('#arcade-chat,input,textarea,[contenteditable],dialog'))return;
  if(e.key==='Escape'){e.preventDefault();return paused?command('continue'):pause()}
  if(paused||game.round.turn!==0)return;
  if(e.code==='KeyH')return command('hint');
  if(game.round.phase!=='play')return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();const d=e.key==='ArrowLeft'?-1:1;
   choose(selected<0?(d<0?hand.length-1:0):(selected+hand.length+d)%hand.length);
  }else if(e.key==='Enter'&&!e.target.closest('button')){e.preventDefault();command('discard')}
 });
 window.addEventListener('blur',pause);
 window.addEventListener('arcade-pause',pause);
 sound();display();
})();
