'use strict';
(()=>{
const E=window.Jinma,$=id=>document.getElementById(id),root=$('main'),sheet=$('sheet');
const key='jinma.session.v1',pref='jinma.sound';
globalThis.window?.ArcadeSolo?.track?.('tiles',()=>game);
globalThis.ArcadeTable?.watch(()=>({state:game,engine:E,names:E.names}));
let game=null,mode='push',wind=false,sound=true,ctx,fast=false,screen='menu',overlay='',timer;
let selected=-1,reverse=false,tip='',suggested=-1;
function warn(message){$('warning').textContent=message}
try{
  const raw=localStorage.getItem(key);
  sound=localStorage.getItem(pref)!=='off';
  if(raw){
    game=E.unpack(raw);
    if(game){mode=game.mode;wind=game.size===34&&mode==='push'}
    else warn('旧存档损坏，已忽略。开新桌后将覆盖。');
  }
}catch{warn('本机存储不可用，仅本页可续玩。')}
function save(){
  try{localStorage.setItem(key,E.pack(game));warn('')}
  catch{warn('无法写入存档，请保持此页打开。')}
}
function ping(kind){
  if(!sound)return;
  try{
    ctx??=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state==='suspended')ctx.resume();
    const tune=kind==='win'?[392,494,587,784]:kind==='ready'?[494,659,880]:kind==='pass'?[270]:kind==='drop'?[620,385]:[440,587];
    tune.forEach((hz,i)=>{
      const o=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime+i*(kind==='drop'?.034:.09);
      o.type=kind==='drop'?'triangle':'sine';o.frequency.setValueAtTime(hz,t);
      v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.085,t+.005);
      v.gain.exponentialRampToValueAtTime(.0001,t+(kind==='drop'?.075:.34));
      o.connect(v).connect(ctx.destination);o.start(t);o.stop(t+.36);
    });
  }catch{}
}
const num=n=>n>0?'+'+n:String(n);
const btn=(op,text,cls='',extra='')=>`<button data-do="${op}" class="${cls}" ${extra}>${text}</button>`;
const title=g=>E.modes[g.mode].name+' · '+g.size*4+' 张';
const soundLabel=()=>$('sound').textContent=sound?'音效开':'音效关';
function active(on){clearTimeout(timer);window.ArcadeSolo?.active(on);$('pause').hidden=screen!=='play'}
function reset(){selected=-1;tip='';suggested=-1}
function close(){overlay='';sheet.hidden=true;sheet.innerHTML='';root.inert=document.querySelector('header').inert=false}
function modal(id,body){
  active(false);overlay=id;
  root.inert=document.querySelector('header').inert=true;
  sheet.innerHTML='<article role="dialog" aria-modal="true" aria-labelledby="panelTitle">'+body+'</article>';sheet.hidden=false;
  sheet.querySelector('h2').id='panelTitle';
  sheet.querySelector('button')?.focus({preventScroll:true});
}
function menu(){
  screen='menu';close();active(false);soundLabel();
  root.innerHTML=`<div class="home"><div class="scene"><div><small>平遥古城　/　暮色</small><h1>山西麻将</h1><p>一人入座　·　三位电脑牌友</p></div></div>
    <div class="lobby"><small>四人一桌　/　家庭积分</small><h2>选张牌桌</h2>
    <div class="tables">${Object.entries(E.modes).map(([id,x],i)=>btn('mode',`<i>${['推','立','晋'][i]}</i><span>${x.name}<em>${x.tag}</em></span><strong>${id===mode?'◆':'◇'}</strong>`,id===mode?'chosen':'',`data-id="${id}" aria-pressed="${id===mode}"`)).join('')}</div>
    <p class="intro">${E.modes[mode].desc}</p>
    <div class="options">${mode==='push'?btn('wind',wind?'带风 · 136 张 ⇄':'无字 · 108 张 ⇄'):'带风 · 136 张'}${btn('help','学打这桌 ›')}</div>
    <div class="row">${btn('quick','快速一局','primary')}${btn('long','八局赛')}</div>
    ${game&&(!game.result||game.round<game.limit)?btn('resume','继续存档　'+E.modes[game.mode].name+' '+game.round+'/'+game.limit,'resume'):''}
    </div></div>`;
}
function start(limit){
  game=E.start(mode,limit,wind);save();ping('ready');play();
}
function play(){screen='play';reset();close();render()}
function ask(limit){
  if(game&&(!game.result||game.round<game.limit)){
    modal('replace','<h2>另开一桌？</h2><p>新桌会覆盖当前进度和积分。</p><div class="row">'+btn('back','保留进度')+btn('start','确认新开','primary','data-id="'+limit+'"')+'</div>');
  }else start(limit);
}
function help(){
  const id=screen==='menu'?mode:game.mode;
  const rules={
    push:`<p>无须报听，可接炮、一炮多响。开桌前可切换带风。过胡后，到下次摸牌前不能再接同张。手里三张却选碰，之后不得补杠。</p>
    <p>每位未胡者向每位赢家付分。接炮 / 自摸分别为平胡 1 / 2，清一色、一条龙、七对 3 / 9，清龙、清七对、豪华七对 6 / 18，清豪七对、十三幺 9 / 27。取最高档。七对含四张相同为豪华，十三幺需带风，集齐所有一九和字牌再配一个重复。</p>
    <p>杠独立结算，荒庄也算。明杠出牌者付 3，补杠各付 1，暗杠各付 2。摸尽为止，首位胡家接庄，荒庄连庄。</p>`,
    four:`<p>手牌左侧标「立」的是首抓的四张立牌，平时不能打。碰杠能用，至少留一张。能听时选带「听」的立牌，按「扣牌报听」，其余立牌照常参与组牌。只认基本胡型，放过接炮本局再不能胡。</p>
    <p>每家付底 1，赢家是庄家 +1，万筒条恰好两门 +1，嵌张或边张 +1，青龙 +20。自摸翻倍。未听点炮者再单独多付 1。</p>`,
    jin:`<p>万、筒、条须缺至少一门（含副露，字牌不限），再扣一张报听，俗称上架。能胡别人补杠的牌。过胡须等自己再摸才解禁。未听点炮 +1 且一人包三家，否则各付一份。</p>
    <p>底 2。门清接炮、断幺、庄家各 +1，单钓、嵌张、边张只取一项 +1。碰碰胡 +5，七对 +7，清一色、一条龙各 +10，清龙合计 +20，字一色 +20。可叠加，自摸翻倍。</p>`
  };
  modal('help',`<h2>山西麻将 · 玩法</h2>
    <h3 data-manual>先学这一手</h3><p>你先坐庄。摸牌后选一张，再点一次或按「打出」。保留同花相邻牌和对子，先舍孤张。点「提示」看建议，理牌可切换升降序。</p>
    <div class="sample">${[0,1,2,12,12,12,19,20,21,5,6,7,25,25].map(t=>tile(t)).join('')}</div>
    <p>凑四组和一对将。每组是同门连续三张、三张相同或杠。上例为三顺一刻加一对。别人出牌可碰、明杠或胡，不能吃。碰完直接打牌。自摸四张可暗杠，碰后再摸同张可补杠，杠后从尾部补摸。过碰须等再摸才能碰同张。</p>
    <h3>${E.modes[id].name}怎么算</h3>${rules[id]}
    ${id==='push'?'':'<p>必须先报听。扣牌不供碰胡，之后不换牌、不碰杠，自动打出无用摸牌，自摸必胡。多人可胡时按出牌者下家起顺序截胡。仅赢家的明杠、补杠各 +1，暗杠各 +2，翻倍后另计。尾留七墩，第二杠起每杠再留一墩，单张另留。庄胡或无杠荒庄连庄，其余下家接庄。</p>'}
    <h3>牌型小抄</h3><p>一条龙（青龙）是同门 123、456、789 三顺。清一色只用一门数牌。七对允许四张拆两对。单钓等将，嵌张如 24 等 3，边张如 12 等 3，只计独听。断幺不要一九和字牌，门清允许暗杠。剩余张数按自己和明牌推算，可能在他人手里。</p>
    <p>每局结算，八局以累计积分排位。第一局你坐庄。地方玩法各有差异，本作选用上述家庭桌口径。方向键选牌，回车确认，H 提示，P 暂停，B 随手记。暂停后手动继续。</p>${btn('back','知道了','wide primary')}`);
  window.ArcadeSolo.guide('#panelTitle','button[data-do="back"]');
}
function pause(){
  if(screen!=='play'||overlay)return;
  modal('pause','<small>'+title(game)+' · 第 '+game.round+' 局</small><h2>茶歇片刻</h2><p>牌局已暂停，返回后从当前行动继续。</p><div class="row">'+btn('back','继续游戏','primary')+btn('restart','重新开桌')+'</div>'+btn('leave','回到选桌','wide'));
}
function tile(t,cls='',idx=-1,badge=''){
  const name=t<0?'暗牌':E.label(t),tag=idx<0?'span':'button';
  if(t<0)cls+=' back';
  const face=t<0?'':window.MJTiles.face(name);
  return `<${tag} class="tile mj-stone ${cls}" title="${name}" aria-label="${name+badge}" ${idx<0?'role="img"':'data-do="tile" data-id="'+idx+'"'}>${face}${badge?'<em>'+badge+'</em>':''}</${tag}>`;
}
function melds(i){
  return game.ps[i].meld.map(x=>'<span class="set">'+Array.from({length:x.k==='pong'?3:4},(_,j)=>tile(x.k==='dark'&&((i!==0&&!game.result)||j===0||j===3)?-1:x.t)).join('')+'</span>').join('');
}
function seat(i){
  const g=game,p=g.ps[i],lit=g.turn===i;
  return `<div class="seat s${i} ${lit?'lit':''}"><div class="name"><b>${'东南西北'[(4+i-g.dealer)%4]}</b> ${E.names[i]} ${i===g.dealer?'<em>庄</em>':''} ${p.ready?'<em>听</em>':''} <strong>${num(g.totals[i])}</strong></div>
   <div class="sets">${melds(i)}${i?'<span role="img" class="backs" aria-label="手牌 '+E.all(p).length+' 张">'+tile(-1).repeat(E.all(p).length)+'</span>':''}</div>
   <div class="river">${(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')}${p.river.map((t,j)=>tile(j===p.cover?-1:t,g.last?.from===i&&j===p.river.length-1&&!g.added?'fresh':'')).join('')}</div></div>`;
}
let rack=[],options=[];
function racks(){
  const p=game.ps[0],arr=p.hand.slice(),order=(a,b)=>reverse?b-a:a-b;
  const drawn=!game.turn&&game.phase==='play'&&game.drawn!==null;
  if(drawn)arr.pop();
  rack=p.lock.slice().sort(order).map(t=>({t,locked:!p.ready})).concat(arr.sort(order).map(t=>({t})));
  if(drawn)rack.push({t:game.drawn,drawn:true});
  return rack.map(({t,locked,drawn},i)=>{
    const ready=options.some(a=>a.k==='ready'&&a.t===t)&&(game.mode!=='four'||locked);
    return tile(t,(selected===i?'pick ':'')+(locked?'lock ':'')+(drawn?'drawn ':'')+(ready?'can':''),i,ready?'听':locked?'立':drawn?'摸':'');
  }).join('');
}
function actName(a){
  const {k,t,n}=a;
  if(k==='pass')return '过';
  if(k==='win')return (game.phase==='play'?'自摸胡':game.added?'抢杠胡':'胡牌')+' '+E.label(t);
  return E.verbs[k]+' '+E.label(t)+(n?' · 用立'+n:'');
}
function isFor(a,item){
  return item&&item.t===a.t&&(a.k==='ready'?(game.mode!=='four'||item.locked):a.k==='drop'&&!item.locked);
}
function waitText(w){
  const seen=E.view(game).seen;
  return '可胡 '+w.map(t=>E.label(t)+'×'+Math.max(0,4-seen[t])).join('、');
}
function panel(){
  const g=game,p=g.ps[0],item=rack[selected];
  let caption='',buttons='';
  if(g.turn!==0)caption=E.names[g.turn]+' 思考中…';
  else{
    caption=g.phase==='play'?'选一张，再点一次打出':'回应 '+E.names[g.last.from]+' 的'+E.label(g.last.t);
    if(g.phase==='ron'&&g.mode==='four')caption+=' · 过则本局禁胡';
    if(g.phase==='play'&&g.mode==='four')caption='立牌只可扣听 · 选普通牌打出';
    if(item&&g.phase==='play'){
      const a=options.find(x=>x.k==='ready'&&isFor(x,item));
      caption=item.locked?'立牌只能在报听时扣下':'已选 '+E.label(item.t);
      if(a)caption=waitText(a.w);
      else if(g.mode==='push'){
        const b=E.all(p);b.splice(b.indexOf(item.t),1);
        const w=E.waits(b,p.meld,g.mode,g.size);
        if(w.length)caption=waitText(w);
      }
    }else if(options.some(x=>x.k==='ready'))caption='可以报听 · 选带「听」的牌';
    if(p.ready&&g.phase==='play'&&options[0].k==='drop')caption='已听 · 自动打出';
    options.forEach((a,i)=>{
      if(['drop','ready'].includes(a.k)&&!isFor(a,item))return;
      buttons+=btn('move',actName(a),(a.k==='pass'?'':a.k==='win'||a.k==='ready'?'red':'primary')+(suggested===i?' suggest':''),'data-id="'+i+'"');
    });
    if(!buttons&&g.phase==='play')buttons=btn('noop','出牌','','disabled');
    if(options[0].k==='win')caption=(g.phase==='ron'?'可胡 '+E.names[g.last.from]+' 的'+E.label(g.last.t):'牌成了！')+(g.phase==='ron'&&g.mode==='four'?' 过则本局禁胡':'');
  }
  let waiting='';
  if(p.ready){
    const b=E.all(p);if(!g.turn&&g.drawn!==null)b.pop();
    waiting=p.out?'已过胡，本局禁胡':'听 '+E.waits(b,p.meld,g.mode).map(E.label).join(' ');
  }
  return `<div class="prompt"><div role="status">${tip||caption}<small>${waiting}</small></div><div class="moves">${buttons}</div></div>`;
}
function render(){
  if(overlay)return;
  const g=game;
  if(g.result){result();return}
  active(true);
  options=g.turn===0?E.actions(g):[];
  const hand=racks(),last=g.last;
  const auto=g.turn!==0||(g.ps[0].ready&&options.length===1&&options[0].k==='drop');
  root.innerHTML=`<div class="match"><div class="info"><span>${title(g)}　${g.round} / ${g.limit} 局</span>
    <div>${btn('log','牌谱')}${btn('speed',fast?'快打':'常速')}</div></div>
    <div class="felt">${E.seats.map(seat).join('')}
      <div class="center"><small>可摸　<b>${E.left(g)}</b></small>
      ${last?tile(last.hidden?-1:last.t):'<div class="seal">晋</div>'}
      <div>${g.log[0]||'东家开牌'}</div></div>
    </div>
    <div class="dock">${panel()}<div class="rack">${hand}</div>
    <div class="tools">${btn('sort',reverse?'理牌 ↓':'理牌 ↑')}<span>${E.modes[g.mode].tag}</span>${btn('hint','提示','',g.turn?'disabled':'')}</div></div></div>`;
  if(auto)timer=setTimeout(()=>move(E.choose(E.view(g))),fast?165:610);
}
function move(i){
  const a=E.actions(game)[i];
  if(!a)return;
  E.act(game,i);reset();save();ping(a.k);render();
}
function hint(){
  if(game.turn)return;
  suggested=E.choose(E.view(game));
  const a=options[suggested];
  selected=rack.findIndex(item=>isFor(a,item));
  tip='建议'+actName(a)+(a.w?' · '+waitText(a.w):a.k==='drop'?' · 兼顾组牌与已见张数':'');
  render();
}
function select(i,commit){
  if(game.turn||game.phase!=='play'||game.ps[0].ready){
    const status=root.querySelector('.prompt [role="status"]');
    if(!status)return;
    let message;
    if(game.turn)message='请等待'+E.names[game.turn]+'行动';
    else if(game.phase!=='play')message='请先回应'+E.names[game.last.from]+'的'+E.label(game.last.t)+(game.phase==='ron'&&game.mode==='four'?' · 过则本局禁胡':'');
    else message=options[0].k==='win'?'已报听，请自摸胡牌':'已报听，自动打出摸牌';
    status.firstChild.textContent=message;
    return;
  }
  if(commit&&selected===i){
    const a=options.findIndex(x=>x.k==='drop'&&isFor(x,rack[i]));
    if(a>=0){move(a);return}
    tip=options.some(x=>x.k==='ready'&&isFor(x,rack[i]))?'请按「扣牌报听」，立牌不能直接打出':'此立牌不能打出，请选普通牌';
    render();return;
  }
  reset();selected=i;render();
}
function scores(){
  return '<div class="ledger"><div><b>局 / 分</b>'+E.names.map(n=>'<b>'+n+'</b>').join('')+'</div>'+
    game.history.map((h,j)=>'<div><span>'+(j+1)+'</span>'+h.delta.map((v,i)=>'<span class="'+(h.wins.includes(i)?'gold':'')+'">'+num(v)+'</span>').join('')+'</div>').join('')+
    '<div><b>累计分</b>'+game.totals.map(x=>'<b>'+num(x)+'</b>').join('')+'</div></div>';
}
function result(){
  globalThis.ArcadeShowdown?.solo(game,E,E.names,{tiles:true});
  const g=game,r=g.result,end=g.round===g.limit;
  screen='end';active(false);
  const rank=1+g.totals.filter(v=>v>g.totals[0]).length;
  const outcome=g.wins.includes(0)?'你胡了':!g.wins.length?'荒庄':g.wins.map(i=>E.names[i]).join('、')+'胡牌';
  root.innerHTML=`<article class="report"><small>${title(g)}　·　第 ${g.round} 局</small>
    <h2>${outcome}　<span>本局 ${num(r.delta[0])} 分</span></h2>
    ${r.hands.map(h=>`<h3>${E.names[h.i]} · ${h.kind} ${E.label(h.t)} ${h.kind==='自摸'?'':' · '+E.names[g.last.from]+' 点炮'}</h3><div class="sample">${melds(h.i)}${h.a.slice().sort((a,b)=>a-b).map(t=>tile(t)).join('')}${tile(h.t,'fresh')}</div>`).join('')}
    ${r.lines.map(s=>'<p>'+s+'</p>').join('')||'<p>可摸牌已尽，本局不计分。</p>'}
    ${scores()}
    <h3>${end?'终局 · '+(rank===1?(g.totals.filter(x=>x===g.totals[0]).length>1?'并列第一':'你夺得第一'):'你排第 '+rank+' 名'):'下局 '+E.names[r.next]+' 坐庄'}</h3>
    <div class="row">${btn('menu','回到选桌')}${end?btn('again','再来一场','primary'):btn('next','下一局','primary')}</div></article>`;
  window.scrollTo(0,0);
}
function back(){
  close();if(screen==='play')render();
}
function click(ev){
  const el=ev.target.closest('button[data-do]');
  if(!el||el.disabled||overlay&&!sheet.contains(el))return;
  const id=el.dataset.id;
  switch(el.dataset.do){
    case 'sound':
      sound=!sound;soundLabel();ping('sound');
      try{localStorage.setItem(pref,sound?'on':'off')}catch{warn('音效偏好未能保存。')}break;
    case 'help':help();break;
    case 'mode':mode=id;menu();break;
    case 'wind':wind=!wind;menu();break;
    case 'quick':ask(1);break;
    case 'long':ask(8);break;
    case 'start':start(+id);break;
    case 'resume':mode=game.mode;wind=game.mode==='push'&&game.size===34;play();break;
    case 'restart':ask(game.limit);break;
    case 'again':start(game.limit);break;
    case 'next':E.next(game);save();play();break;
    case 'leave':
      modal('leave','<h2>离开当前牌桌？</h2><p>回到选桌后可继续存档，另开新桌会覆盖当前进度。</p><div class="row">'+btn('cancelLeave','取消')+btn('menu','回到选桌','primary')+'</div>');break;
    case 'cancelLeave':close();pause();break;
    case 'menu':menu();break;
    case 'pause':pause();break;
    case 'back':back();break;
    case 'log':modal('log','<h2>桌上牌谱</h2>'+scores()+'<p>最近行动 · 从新到旧</p><div class="log">'+game.log.join('<br>')+'</div>'+btn('back','继续游戏','wide'));break;
    case 'move':move(+id);break;
    case 'tile':select(+id,true);break;
    case 'sort':reverse=!reverse;reset();render();break;
    case 'hint':hint();break;
    case 'speed':fast=!fast;render();break;
  }
}
for(const el of [document.querySelector('header'),root,sheet])el.addEventListener('click',click);
window.addEventListener('keydown',ev=>{
  if(overlay==='leave'&&ev.key==='Escape'){close();pause();return}
  if(screen!=='play'||overlay||ev.repeat||ev.isComposing||ev.ctrlKey||ev.altKey||ev.metaKey||ev.defaultPrevented||
     ev.target.closest?.('input,textarea,select,button,a,[contenteditable],dialog,#arcade-chat')||document.querySelector('dialog[open]'))return;
  if(ev.code==='KeyP')pause();
  else if(ev.code==='KeyH')hint();
  else if(!game.turn&&['ArrowRight','ArrowLeft'].includes(ev.key)){
    ev.preventDefault();select(selected<0?0:(selected+rack.length+(ev.key==='ArrowRight'?1:-1))%rack.length,false);
  }else if(!game.turn&&ev.key==='Enter'&&selected>=0)select(selected,true);
});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
menu();
})();
