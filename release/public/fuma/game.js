'use strict';
(()=>{
const E=window.Fuma,{name,names,rules}=E;
const $=id=>document.getElementById(id),app=$('app'),panel=$('panel');
globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:names}));
let s,previous=[],id='fu',length=1,paused=true,timer,selected=-1,tip='',mark=-1,speed=650,mode='',sound=true,ctx;
const sign=n=>n>0?'+'+n:n;
const slot=()=> 'fuma.v1.'+length;
const memory={};
function read(key){
  if(key in memory)return memory[key];
  try{return localStorage.getItem(key)}catch{warn();return null}
}
function warn(){$('warning').textContent='存储不可用，进度仅在此页面保留。'}
function write(key,value){
  memory[key]=value;
  try{localStorage.setItem(key,value)}catch{warn()}
}
function saved(){
  const raw=read(slot());
  if(!raw)return null;
  try{return E.restore(raw)}catch{$('warning').textContent='这份牌局存档已损坏，可以重新开桌。';return null}
}
sound=read('fuma.sound')!=='off';
function audioLabel(){$('audio').textContent=sound?'音效开':'音效关'}
audioLabel();
function tone(notes=[490,325]){
  if(!sound)return;
  try{
    ctx??=new AudioContext();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    notes.forEach((freq,i)=>{
      const o=ctx.createOscillator(),g=ctx.createGain(),start=ctx.currentTime+i*(notes.length>2?.105:.034);
      o.type='triangle';o.frequency.value=freq;
      g.gain.setValueAtTime(.085,start);g.gain.exponentialRampToValueAtTime(.001,start+.105);
      o.connect(g).connect(ctx.destination);o.start(start);o.stop(start+.12);
    });
  }catch{}
}
function btn(act,label,cls='',disabled=false,accessible=''){return '<button data-act="'+act+'" class="'+cls+'" '+(accessible?'aria-label="'+accessible+'" ':'')+(disabled?'disabled':'')+'>'+label+'</button>'}
const descriptions={
 fu:'144 张 · 风箭全补花，36 张花。金不外打，双金作将成金雀，三金作刻成金龙。',
 old:'128 张 · 去发、白与四季四花。东南西北中共 20 张算花，保留金雀、金龙。',
 xia:'144 张 · 8 花。跟打孤字，持金不接炮。游金 4 / 8 / 12 倍，三游再等一巡。',
 quan:'144 张 · 8 花。四组一对，不抢金。集齐八花可和，游金 3 / 6 / 9 倍，三游即和。',
 port:'144 张 · 8 花。五组一对，可抢金、持金接炮。游金 3 / 6 / 9 倍，三游等一巡。'
};
function resetPick(){selected=-1;tip='';mark=-1}
function stop(){
  clearTimeout(timer);paused=true;window.ArcadeSolo?.active(false);
}
function menu(){
  stop();panel.close();s=null;mode='';$('pause').hidden=true;
  const old=saved()?.s;
  app.innerHTML=`<section class="lobby">
    <div class="poster"><div><span>闽 江 入 海　 /　 四 人 桌</span>
      <h1>福建麻将</h1><p>一人入座，三位牌友相陪</p></div></div>
    <section class="choose">
     <div class="heading"><h2>选一张牌桌</h2>${btn('help','新手入门 ›')}</div>
     <div class="presets">${Object.entries(rules).map(([k,r])=>`
       <button class="preset ${k===id?'chosen':''}" data-act="rule-${k}" aria-pressed="${k===id}">
       <span>${r.city}</span><b>${r.title}</b><small>${r.size} 张 · ${r.rob?'抢金':'八花'} · ${r.swim?'游金':'金雀'}</small></button>`).join('')}</div>
     <p class="summary">${descriptions[id]}</p>
     <div class="tabs">${btn('one','一局快打',length===1?'chosen':'')}${btn('eight','八局联赛',length===8?'chosen':'')}</div>
     <div class="launch">${btn('new','开始对局　›','primary')}${old?btn('continue',old.result&&old.round===length?'查看战绩':'继续对局','alt'):''}</div>
     <small>${old?'本档 · '+rules[old.id].title+'　第 '+old.round+' / '+length+' 局　'+(old.result?'已结算':'进行中'):'两种赛程各存一桌 · 自动保存 · 娱乐积分'}</small>
    </section></section>`;
}
function tile(t,extra=''){
  const c=t<9?'wan':t<18?'dot':t<27?'bamboo':'honor';
  const body=window.MJTiles.face(name(t));
  return '<span class="tile mj-stone '+c+(t===s.gold?' gold ':' ')+extra+'" title="'+name(t)+(t===s.gold?' · 金':'')+'">'+body+'</span>';
}
function row(a){return a.map(t=>tile(t)).join('')}
function sets(p){return p.melds.map(m=>'<span class="set" title="'+m.kind+'">'+row(m.tiles)+'</span>').join('')}
function seat(i){
  const p=s.players[i];
  return `<div class="seat ${s.actor===i?'turn':''}"><b>${names[i]}</b>${i===s.dealer?'<em>庄</em>':''}
    <strong>${sign(s.scores[i])}</strong><small>花${p.flowers.length} · 手牌${p.hand.length}</small>
    ${p.swim?'<em>'+['','单游','双游','三游'][p.swim]+'</em>':''}</div>`;
}
function river(i){
  const p=s.players[i];
  return `<section class="river pos${i}">${seat(i)}<div class="melds">${sets(p)}</div>
    <div class="discards">${(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')}${p.river.map((t,k)=>tile(t,s.last?.from===i&&k===p.river.length-1&&!['add'].includes(s.phase)?'recent':'')).join('')}</div></section>`;
}
function label(a){
  if(a.tiles)return a.kind+' '+a.tiles.map(name).join(' ');
  if(a.kind==='抢金'&&a.t!=null)return '抢金 · 舍'+name(a.t);
  if(a.kind==='游金')return '游金 · 舍'+name(a.t);
  return a.kind+(a.t!=null?' '+name(a.t):'');
}
function hand(){
  const h=s.players[0].hand.slice();
  const drawn=s.actor===0&&s.phase==='play'&&s.draw!==null;
  if(drawn)h.pop();
  const ordered=E.sorted(h);
  if(grouped)ordered.sort((a,b)=>Number(b===s.gold)-Number(a===s.gold));
  if(drawn)ordered.push(s.draw);
  return ordered;
}
function board(){
  const r=rules[s.id],p=s.players[0],h=hand(),mine=s.actor===0&&!s.result;
  const m=mine?E.actions(s):[],dis=m.filter(a=>a.kind==='打'),t=h[selected];
  const drawn=mine&&s.phase==='play'&&s.draw!==null;
  const canPlay=dis.some(a=>a.t===t);
  const forced=r.follow&&dis.length&&dis.length<new Set(h).size;
  let status=s.result?'本局结束':!mine?names[s.actor]+'思考中…':s.phase==='open'?'开金 · 可抢先和牌':
    s.phase==='add'||s.phase==='claim'?names[s.last.from]+(s.phase==='add'?'补杠':'打出')+name(s.last.t)+'，请回应':p.swim?'游金已过，选择和法':
    forced?'须跟打已见的单张字牌':'请出牌 · 点两次或选后确认';
  let message=tip;
  if(!message&&canPlay){
    const w=E.waits(E.view(s),E.minus(h,t));
    message=w.length?'听 '+w.map(x=>name(x.t)+'×'+x.left).join('　'):'舍 '+name(t)+' · 尚无可见听口';
  }
  const last=s.last;
  app.innerHTML=`<section class="game">
   <div class="info"><strong>${r.city} · ${r.title}</strong><span>第 ${s.round} / ${s.length} 局</span>
   ${s.streak?'<span>连庄 '+s.streak+'</span>':''}<div>${btn('speed',speed===650?'常速':'快速')}${btn('log','牌谱')}</div></div>
   <div class="felt">${[2,3,1,0].map(river).join('')}
    <div class="center">
     <div><div>本局金</div>${tile(s.gold)}</div>
     <div><div>${last?names[last.from]+(s.phase==='add'?'补杠':'出牌'):'待出'}</div>${last?tile(last.t):'<span class="tile mj-stone back"></span>'}</div>
     <strong>可摸 ${s.wall.length-16} 张</strong>
    </div>
   </div>
   <div class="dash"><strong aria-live="polite">${status}</strong><span>${message||s.log[0]}</span></div>
   <div class="hand">${h.map((x,k)=>btn('tile-'+k,tile(x),'pick '+(selected===k?'selected ':'')+(drawn&&k===h.length-1?'drawn ':'')+(forced&&dis.some(a=>a.t===x)?'must':''),!dis.some(a=>a.t===x),name(x)+(x===s.gold?' · 金':'')+(selected===k?' · 已选':''))).join('')}</div>
   <div class="controls">${btn('sort','理牌')}${btn('hint','提示', '',!mine)}
   ${m.map((a,k)=>a.kind==='打'?'':btn('move-'+k,label(a),(E.wins.includes(a.kind)?'primary ':'')+(k===mark?'marked':''))).join('')}
   ${dis.length?(canPlay?btn('clear','取消选择'):'')+btn('discard',canPlay?'打出 '+name(t):'出牌','primary',!canPlay):''}</div>
  </section>`;
}
function save(){write(slot(),E.encode(s,previous))}
function resume(){
  panel.close();mode='';paused=false;$('pause').hidden=false;window.ArcadeSolo?.active(true);refresh();
}
function refresh(){
  clearTimeout(timer);
  if(s.result){stop();$('pause').hidden=true;board();end();return}
  board();
  if(!paused&&s.actor!==0)timer=setTimeout(()=>{
    if(!paused)play(E.advice(E.view(s)).index);
  },speed);
}
function play(k){
  if(paused||s.result)return;
  const move=E.actions(s)[k];
  if(!move)return;
  E.step(s,k);resetPick();save();
  tone(s.result?s.result.winner===0?[440,554,659,880]:[392,330,262]:move.kind==='打'?[430,290]:[600,750]);
  refresh();
}
function pick(k){
  const t=hand()[k],j=E.actions(s).findIndex(a=>a.kind==='打'&&a.t===t);
  if(j<0)return;
  if(selected===k){play(j);return}
  resetPick();selected=k;tone([560]);board();
}
function show(title,body,buttons,what){
  stop();mode=what;
  panel.innerHTML='<h2 id="heading">'+title+'</h2><article>'+body+'</article><footer>'+buttons+'</footer>';
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
}
function pause(){
  if(!s||paused||s.result)return;
  show('牌局暂停','<p>'+rules[s.id].title+' · 第 '+s.round+' 局。牌局已暂停，手动继续后才会出牌。</p>',
    btn('resume','继续游戏','primary')+btn('help','玩法')+btn('restart','重新开桌')+btn('leave','回到菜单'),'pause');
}
function help(){
  const fromPause=mode==='pause';
  const r=rules[s?.id||id];
  show('福建麻将 · 玩法',`<h3>${r.city}　${r.title}</h3><p>${descriptions[s?.id||id]}</p>
  <h3>摸一张，打一张</h3>
  <p>本桌庄家起手 ${r.size+1} 张，闲家 ${r.size} 张。你先坐庄，依次是右手阿棠、对面林叔、左手小榕。自动摸牌、补花并整理，新摸牌放最右。点手牌预览听口，再点一次出牌。余张含未知的对手手牌和牌尾。</p>
  <p>和牌要 ${(r.size-1)/3} 组加一对。组可以是同门连续三张（如三四五筒），或三张相同；四张同牌开杠也算一组，牌尾补一张。只能吃上家的顺子，碰、明杠能接任一家。暗杠自集四张，碰后可补杠，别人能抢杠和。和优先于碰杠，再轮到吃，同类按顺序截和。按「过」只跳过当前机会。</p>
  <h3>开金与游金</h3>
  <p>补花后翻一张，翻花归庄并重翻。金牌在和牌时百搭，不能用于吃碰杠。开局依次问庄家天胡、三金倒或八花、可抢金桌的闲家及庄家。抢金指加上翻开的金就能和，庄家先舍一张。三金在手无须成型也可和。</p>
  <p>福州不打金。双金当将是金雀，接炮时优先；三金当刻且其余成型是金龙。厦门、泉州可打金，打金后一圈只许自摸和，不能接牌。厦门须先打出此前有人打过的单张字牌，金除外；持金只可自摸或抢杠。</p>
  <p>游金桌若舍一张普通牌后能留一金、其余全成组，可按「游金」等下次自摸，期间自己不能接牌。摸回后打出一金仍能留金成组，可升双游；双游再摸金可升三游。每升一次再过一巡，泉州十三张升三游直接和。等候时别人可能先和，留底 16 张流局。</p>
  <h3>本馆家庭积分 · 各地有别</h3>
  <p>每位其余牌友各扣（底＋花＋金＋刻杠）× 和法倍数，赢家收三份。底为闲 1、庄 2，庄家每次连庄再加 1。每花每金 1，厦门集齐四季或四君子各加 4。福州明杠 1、暗杠 2。闽南数牌明杠 2、暗杠 3、和牌拆出的原牌同刻 1；字牌各多 1，字碰 1。补杠按明杠，开杠均亮牌。</p>
  <p>接炮 1，自摸与抢杠 2，三金倒与八花 3，天胡 4。福州金雀 4、抢金 5、金龙 6。闽南抢金 4。只计所选和法，不叠乘。各桌游金见下表。</p>
  ${Object.keys(rules).map(k=>'<p><b>'+rules[k].title+' · '+rules[k].size+' 张</b>　'+descriptions[k]+'</p>').join('')}
  <p>庄赢连庄，流局福州换庄、闽南连庄。闲家赢则泉州赢家坐庄，其余下家接庄。八局打完看总分，允许并列。两种赛程分别自动存档。</p>
  <h3>键盘</h3><p>← → 选牌，回车出牌，H 提示，空格过，Esc 暂停。B 随手记。所有操作也能点按。</p>`,
  btn(fromPause?'backPause':s?'resume':'menu','知道了','primary'),'help');
  window.ArcadeSolo?.guide?.('#heading');
}

function end(){
  globalThis.ArcadeShowdown?.solo(s,E,names,{tiles:true});
  const a=s.result,p=s.players[a.winner],over=s.round===s.length;
  const leaders=E.seats.filter(i=>s.scores[i]===Math.max(...s.scores));
  show(a.winner<0?'流局':names[a.winner]+' · '+a.kind+'　'+(a.winner===0?'胜':'负'),
    `<p>第 ${s.round} / ${s.length} 局　${rules[s.id].title}　金牌 ${name(s.gold)} ${a.source||''}</p>
    ${p?'<div class="reveal">'+sets(p)+(a.groups||[a.tiles]).map(group=>'<span class="set">'+row(group)+'</span>').join('')+'</div>':''}
    ${a.lines.map(l=>'<p>'+l+'</p>').join('')}
    <table><thead><tr><th>牌友</th><th>本局（分）</th><th>累计（分）</th></tr></thead><tbody>
    ${E.seats.map(i=>'<tr><td>'+names[i]+(i===s.dealer?' · 庄':'')+'</td><td>'+sign(a.delta[i])+'</td><td>'+sign(s.scores[i])+'</td></tr>').join('')}</tbody></table>
    <h3>${over?(leaders.length>1?'并列第一':'本桌第一')+' · '+leaders.map(i=>names[i]).join('、'):'下一局由'+names[s.nextDealer]+'坐庄'}</h3>`,
    btn(over?'again':'next',over?'再来一桌':'下一局','primary')+btn('log','牌谱')+btn('menu','回到菜单'),'end');
}
function logbook(){
  show('公开牌谱',s.players.map((p,i)=>'<h3>'+names[i]+' · '+p.flowers.length+' 花</h3><div class="reveal">'+sets(p)+'</div><p>'+p.flowers.map(name).join(' ')+'</p>').join('')+
    '<h3>近 36 步 · 新到旧</h3>'+s.log.map(x=>'<div>'+x+'</div>').join(''),
    btn(s.result?'end':'resume',s.result?'返回结算':'继续游戏','primary'),'log');
}
function begin(){
  previous=[];s=E.start(id,length);resetPick();save();tone([330,440,660]);resume();
}
function confirmNew(){
  show('重新开桌？','<p>将替换'+(length===1?'一局快打':'八局联赛')+'的进度，积分从零开始。另一个赛程保留。</p>',
    btn('again','确认开桌','primary')+btn(s?'resume':'menu','取消'),'confirm');
}
function hint(){
  const v=E.view(s),a=E.advice(v),move=v.moves[a.index];
  resetPick();
  if(move.kind==='打')selected=hand().indexOf(move.t);
  mark=a.index;tip=label(move)+' · '+a.why+(a.list.length?' '+a.list.map(x=>name(x.t)+'×'+x.left).join(' '):'');
  board();
}
function handle(act){
  const [key,k]=act.split('-');
  switch(key){
    case 'audio':sound=!sound;write('fuma.sound',sound?'on':'off');audioLabel();tone();break;
    case 'rule':id=k;menu();break;
    case 'one':length=1;menu();break;
    case 'eight':length=8;menu();break;
    case 'continue':{
      const data=saved();if(!data){menu();break}
      s=data.s;id=s.id;previous=data.previous;resetPick();tone();
      if(s.result)refresh();else resume();
      break;
    }
    case 'new':{
      const old=saved()?.s;
      if(old&&(!old.result||old.round<old.length))confirmNew();else begin();
      break;
    }
    case 'again':begin();break;
    case 'restart':confirmNew();break;
    case 'next':previous.push([s.seed,s.history]);s=E.next(s);resetPick();save();resume();break;
    case 'help':help();break;
    case 'backPause':
      const target=mode==='leave'?'leave':'help';paused=false;pause();panel.querySelector('[data-act="'+target+'"]').focus();break;
    case 'clear':resetPick();board();break;
    case 'resume':resume();break;
    case 'pause':pause();break;
    case 'leave':
      show('离开牌局？','<p>返回选桌后可从当前赛程继续，本页保留当前进度。</p>',
        btn('menu','确认离开','primary')+btn('backPause','取消'),'leave');break;
    case 'menu':menu();break;
    case 'log':logbook();break;
    case 'end':end();break;
    case 'speed':speed=speed===650?180:650;board();break;
    case 'sort':resetPick();grouped=!grouped;tip=grouped?'金牌已置于左侧，摸牌仍在最右。':'已按万、筒、条、字排列。';board();break;
    default:
      if(!s||paused||s.actor!==0)return;
      if(key==='hint')hint();
      if(key==='tile')pick(Number(k));
      if(key==='move')play(Number(k));
      if(key==='discard'&&selected>=0)pick(selected);
  }
}
let grouped=false;
app.addEventListener('pointerdown',e=>{
  if(!s||paused||s.actor!==0||!e.target.closest('.pick:disabled'))return;
  const reason=s.phase!=='play'||s.players[0].swim?'请先选择手牌上方的应答操作':
    rules[s.id].follow?'本轮须跟打已见的单张字牌':'福州桌不能打金，请选择其他牌';
  app.querySelector('.dash strong').textContent=reason;
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');
  if(b&&!b.disabled&&(app.contains(b)||panel.contains(b)||b.closest('body > header')))handle(b.dataset.act);
});
window.addEventListener('keydown',e=>{
  if(!s||paused||panel.open||e.repeat||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
     e.target.closest?.('#arcade-chat,textarea,input,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){pause();return}
  if(s.actor!==0)return;
  if(e.code==='KeyH'){hint();return}
  const m=E.actions(s);
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    const h=hand(),d=e.key==='ArrowLeft'?-1:1;
    let j=selected<0?(d===1?-1:0):selected;
    for(let u=0;u<h.length;u++){
      j=(j+h.length+d)%h.length;
      if(m.some(a=>a.kind==='打'&&a.t===h[j])){resetPick();selected=j;board();break}
    }
  }else if(!e.target.closest?.('button,a')){
    if(e.code==='Enter'&&selected>=0){e.preventDefault();pick(selected)}
    if(e.code==='Space'){const j=m.findIndex(a=>a.kind==='过');if(j>=0){e.preventDefault();play(j)}}
  }
});
panel.addEventListener('cancel',e=>{
  if(e.defaultPrevented)return;
  if(mode==='help'){e.preventDefault();panel.querySelector('footer button').click();return}
  e.preventDefault();
  if(s?.result){if(mode!=='end')end();return}
  if(!s)menu();else if(mode!=='pause'){paused=false;pause()}
});
for(const event of ['blur','arcade-pause','pagehide'])window.addEventListener(event,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
menu();
})();
