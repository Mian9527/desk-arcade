'use strict';
(()=>{
const E=window.Dazi, $=q=>document.querySelector(q),main=$('main'),sheet=$('#sheet');
const {glyph,names,presets}=E, key='dazi.match.v1';
globalThis.window?.ArcadeSolo?.track?.('tokens',()=>m?.s);
let m,mode='lu',screen='menu',timer,selected=-1,tip='',arrange=0,sound=true,audio,fast=false,dialog='',pending,notice='';
function read(){
  try{
    const raw=localStorage.getItem(key);
    sound=localStorage.getItem('dazi.audio')!=='0';
    if(raw){m=E.load(raw);if(m)mode=m.mode;else notice='旧存档有损坏，已跳过。'}
  }catch{notice='本机存储不可用，本页内仍可续玩。'}
}
function persist(){
  try{localStorage.setItem(key,E.save(m));notice=''}
  catch{notice='存档写入失败，请留在本页续玩。'}
  $('#notice').textContent=notice;
}
function chime(action){
  if(!sound)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume();
    const notes=action==='胡'?[330,440,554,660]:action==='过'?[196]:action==='打'?[312,222]:action==='落'?[265]:[523,659];
    notes.forEach((hz,j)=>{
      const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+j*(action==='胡'?.12:.052);
      osc.type='sine';osc.frequency.setValueAtTime(hz,t);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.08,t+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.2);
      osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.21);
    });
  }catch{}
}
const b=(op,label,cls='',val='')=>`<button data-do="${op}" data-v="${val}" class="${cls}">${label}</button>`;
const signed=n=>n>0?'+'+n:String(n);
const ink=x=>`<i class="${E.red(x)?'red':''}">${glyph[x]}</i>`;
const line=a=>a.map(ink).join('');
const tile=x=>`<span class="tile ${x>=10?'big':''}">${ink(x)}<small>${x%10+1}</small></span>`;
const kind=g=>g.kind==='垅'?'垅·提':g.kind==='招'?'招·跑':g.kind;
const showGroups=gs=>gs.map(g=>`<span class="group"><em>${kind(g)}</em><span>${line(g.a)}</span><small>${g.hu}胡</small></span>`).join('');
const round=()=>`第 ${m.history.length+1} / ${m.limit} 局`;
const active=()=>screen==='play'&&!sheet.open&&!document.hidden;
function state(){
  clearTimeout(timer);
  $('#pause').hidden=screen!=='play';
  $('#sound').textContent=sound?'音效开':'音效关';
  $('#notice').textContent=notice;
  window.ArcadeSolo?.active(active());
}
function menu(){
  screen='menu';state();
  main.innerHTML=`<section class="menu"><div class="invite">
    <div class="eyebrow">川南字牌　／　三人一桌</div>
    <h1>四川大贰</h1>
    <p class="intro">同体顺子，大小绞牌。凑齐七列，看看谁先喊胡。</p>
    <div class="modes">${Object.entries(presets).map(([id,r])=>b('mode',r.name,id===mode?'current':'',id)).join('')}</div>
    <p class="desc">${presets[mode].desc}</p>
    <div class="row">${b('new','快速开局','primary',1)}${b('new','八局联赛','secondary',8)}</div>
    ${m?b('resume',(m.s.result?'查看结算':'继续对局')+'　'+presets[m.mode].name+' · '+round(),'resume'):''}
    <footer>你与两位电脑对局　·　家庭积分　·　${b('help','新手看这里 ↗','link')}</footer>
  </div></section>`;
}
function seat(i){
  const {ps,turn,dealer}=m.s,p=ps[i],open=p.gs.filter(g=>g.kind!=='坎');
  const n=E.cards(p.c).length+(p.gs.length-open.length)*3;
  return `<section class="seat ${turn===i?'lit':''}">
    <div class="name"><strong class="avatar">${i===1?'竹':'棠'}</strong><b>${names[i]}</b>${dealer===i?'<em>庄</em>':''}<span class="back"></span>${n} 张 <small>明 ${E.total(open)} 胡</small><strong>${signed(m.points[i])} 分</strong></div>
    <div class="sets">${showGroups(open)||'<small>尚未亮牌</small>'}</div></section>`;
}
function hand(p,can){
  const a=E.cards(p.c);
  if(arrange===1)a.sort((x,y)=>x%10-y%10||x-y);
  if(arrange===2)a.sort((x,y)=>p.c[y]-p.c[x]||x-y);
  return a.map((x,j)=>`<button class="card ${selected===x?'picked':''}" data-do="pick" data-v="${x}" aria-label="${glyph[x]}，第${j+1}张" aria-pressed="${selected===x}" ${can?'':'disabled'}>${tile(x)}</button>`).join('');
}
function label(a){
  if(a.type==='胡')return '胡牌 · '+a.value.hu+'胡';
  if(a.g)return a.type+' '+E.str(a.g.a)+' · '+a.g.hu+'胡';
  return ({过:'过',垅:'垅（提）',招:'招（跑）'})[a.type];
}
function controls(s){
  if(s.turn!==0)return '<span class="wait">正在行牌 <span>•••</span></span>';
  if(s.phase==='discard')return b('hint','提示 H')+(selected<0?'<button disabled>请先选牌</button>':b('play','打出 '+glyph[selected],'primary',s.options.findIndex(a=>a.x===selected)));
  return (s.options.length>1?b('hint','提示 H'):'')+s.options.map((a,k)=>b('play',label(a),a.type==='过'?'':'primary',k)).join('');
}
function prompt(s){
  if(tip)return tip;
  if(s.turn!==0)return s.turn===-1?'无人接牌，下一家明摸':'等待'+names[s.turn]+'行动';
  if(s.phase==='discard')return selected<0?'轮到你出牌 · 点选一张散牌，再点「打出」':'再次点这张牌或按回车打出';
  if(s.options.length===1)return '本桌必须'+s.options[0].type+'，点下方按钮收牌';
  if(s.options[0].type==='胡')return '可以胡牌！过胡后须进牌才能再胡同字。';
  return '选一列收入，或过张。过后本局不可再吃这个字。';
}
function table(){
  const {s}=m,f=s.face,p=s.ps[0],can=s.turn===0&&s.phase==='discard';
  const live=s.turn===0&&!can&&s.phase==='face'?E.waits(E.view(s),p.c):[];
  main.innerHTML=`<article class="board">
    <div class="bar"><b>${presets[m.mode].name}</b><span>${round()}</span>${b('speed',fast?'快放 ×2':'常速')}${b('log','牌谱')}</div>
    <div class="opponents">${seat(2)}${seat(1)}</div>
    <section class="felt">
      <div class="stock"><span class="pack">${s.deck.length}</span>余牌</div>
      <div class="focus">${f?`<div class="up">${tile(f.x)}</div><b>${names[f.by]}${f.draw?'明摸':'打出'}</b>`:`<div class="stamp">${s.phase==='start'?'胡':'出'}</div><b>${names[s.turn]}的回合</b>`}</div>
      <div class="events">${s.log.slice(-3).map(t=>'<div>'+t+'</div>').join('')}</div>
    </section>
    <div class="river">牌河　${s.river.map(r=>ink(r.x)).join('')||'暂无落牌'}</div>
    <section class="self">
      <div class="name"><b>你</b>${s.dealer===0?'<em>庄</em>':''}<strong>${signed(m.points[0])} 分</strong><span>已定 ${E.total(p.gs)} 胡</span>
      ${b('sort','理牌 · '+['大小','同点','成对'][arrange])}</div>
      <div class="sets">${showGroups(p.gs)||'<small>坎自动锁定，吃碰后在此亮牌</small>'}</div>
      <div class="hand">${hand(p,can)}</div>
    </section>
    <div class="command"><div role="status">${prompt(s)}${live.length?'　听 '+E.str(live.map(w=>w.x)):''}</div><div class="actions">${controls(s)}</div></div>
  </article>`;
}
function totals(){
  const r=m.s.result,points=m.points.map((n,i)=>n+r.delta[i]),end=m.history.length+1===m.limit;
  const winners=names.filter((_,i)=>points[i]===Math.max(...points));
  main.innerHTML=`<section class="result">
    <div class="eyebrow">${presets[m.mode].name}　／　${round()}</div>
    <h2>${r.who<0?'黄庄 · 牌墩摸尽':names[r.who]+'胡牌 · '+r.way}</h2>
    ${r.who<0?'<p>无人胡牌，本局不增减积分。</p>':`
    <div class="sets">${showGroups(r.gs)}</div>
    <p>${r.special?'特殊起手只计坎垅。':''}合计 ${r.hu} 胡 · ${r.reds} 红　${r.bonus.map(b=>b.name+' ×'+b.n).join('　')||'无附加番'}</p>
    <p>底分 ${r.base} × ${r.factor} 倍（上限 32 倍）＝ 每份 ${r.unit} 分${m.s.face&&!m.s.face.draw?(m.mode==='cn'?'，点炮者付双份':m.mode==='yu'?'，点炮者包两份':'，两家各付一份'):'，两家各付一份'}</p>`}
    <div class="scores">${points.map((n,i)=>`<div>${names[i]}<strong>${signed(r.delta[i])}</strong>累计 ${signed(n)}</div>`).join('')}</div>
    ${end&&m.limit>1?'<h3>联赛收官 · '+winners.join('、')+(winners.length>1?' 并列第一':' 夺冠')+'</h3>':''}
    <div class="actions">${end?b('again','再来一桌','primary'):b('next','下一局','primary')}${b('log','牌谱')}${b('menu','回到菜单')}</div>
  </section>`;
}
function render(){
  screen=m.s.result?'end':'play';state();
  if(screen==='end'){totals();return}
  table();
  const s=m.s;
  if(active()&&s.turn!==0){
    const ms=s.turn<0?540:s.phase==='discard'?870:730;
    timer=setTimeout(()=>{if(active()&&m.s===s)play(s.turn<0?0:E.choose(E.view(s)))},fast?ms/2:ms);
  }
}
function play(k){
  const s=m.s,action=s.options[k].type;
  E.move(s,k);selected=-1;tip='';persist();chime(action);render();
}
function pick(x,hint=false,navigating=false){
  const s=m.s;
  if(s.turn!==0||s.phase!=='discard')return;
  if(selected===x&&!hint&&!navigating){play(s.options.findIndex(a=>a.x===x));return}
  selected=x;
  const c=s.ps[0].c.slice();c[x]--;
  const live=E.waits(E.view(s),c);
  tip=(hint?'建议':'已选')+'打「'+glyph[x]+'」'+(live.length?' · 听 '+live.map(w=>glyph[w.x]+'≤'+w.left).join('、')+' 张（按明牌估算）':hint?' · 优先保留对子、顺搭和二七十':' · 再点同字或回车确认');
  table();
}
function hint(){
  if(m.s.turn!==0)return;
  const v=E.view(m.s),a=v.options[E.choose(v)];
  if(a.type==='打')pick(a.x,true);
  else{tip='建议'+label(a)+(a.type==='过'?'，保留手里的搭子':'');table()}
}
function help(){
  return `
  <h3 data-manual>先看牌，再凑列</h3>
  <p>你先坐庄，青竹是下家，阿棠是上家。80 张牌，每个字四张。庄家 21 张先出，闲家各 20 张，余 19 张。起手三张相同叫坎，暗藏不可拆；四张为垅（提），亮出。起手多垅从第二垅起各补一张。</p>
  <div class="sample">${[1,6,9,3,13,13].map(tile).join('')}</div>
  <p>左边是二七十，右边是大小绞。顺子须同为大写或同为小写，如三四五。也可拿大小同点拼两大一小或两小一大。二、七、十及其大写是红字。</p>
  <h3>点一张牌，再点打出</h3>
  <p>庄家首打后，下家从牌墩明摸，摸牌放桌中央。谁也没接就落入牌河，下家接着明摸。轮到你才需操作。只有自己明摸或上家亮出的字能吃。例：你有二、七，上家打十，没被胡、招或碰，就能点「吃 二七十」。</p>
  <p>胡优先，其次垅或招、碰、吃。明摸者优先，再依次看下家。遇到坎的第四张，自己摸为垅，接别人为招（跑），自动列为必选。对子遇同字就碰。吃碰招垅后打出一张，第二组及以后的四张组免打，叫八块。</p>
  <p>过吃、过碰或打出后不能再吃该字，自定桌也不能再碰。过胡须吃碰招垅后才能胡同字。起手胡放过后照常。不能拆坎、拆亮牌或吃碰到无牌可打。</p>
  <h3>算一算，有几胡</h3>
  <p>凑齐七列且达到门槛即可胡。只要有垅或招，就要有一列对子作将。无四张组则全是三张列。能沿用坎胡，也能将坎升级胡，择高分。无人成胡且墩尽则黄庄。</p>
  <table><thead><tr><th>胡息</th><th>小黑</th><th>小红</th><th>大黑</th><th>大红</th></tr></thead>
  <tbody><tr><th>碰</th><td>1</td><td>6</td><td>3</td><td>9</td></tr><tr><th>坎</th><td>6</td><td>9</td><td>9</td><td>12</td></tr></tbody></table>
  <p>招比坎多 3 胡，垅多 6 胡。一二三、壹贰叁分别 3、6 胡，二七十、贰柒拾分别 6、9 胡。其余顺子、绞和将为零。</p>
  <h3>流派与家庭计分</h3>
  ${Object.values(presets).map(r=>'<p><b>'+r.name+'</b>　'+r.desc+'</p>').join('')}
  <p>泸州与长宁取公开玩法的三人简版。内江、重庆两桌供自行选玩，地方细则未证实。全桌用家庭积分。胡息除以十向上取整计等，底分至少 2，乘名堂倍数，倍数积封顶 32。红胡须至少十红，黑胡不含红。一般两家各减一份，赢家加两份。</p>
  <p>长宁另计三垅或五坎。两桌特殊起手只数坎垅、不翻番。长宁以下每项翻倍：红胡、每种集齐四张的归、除将外列列有胡的昆胡、零胡、自摸、庄家起手天胡、闲家接首打地胡、未明摸空中飞、仅摸一张水上漂、末摸海底捞或末摸后点炮海底炮。点炮者另付一份。</p>
  <p>八局联赛赢家坐庄，黄庄连庄，累计最高者夺冠。自动保留最近一桌。左右键选字，回车打出，H 提示，Esc 暂停。B 打开随手记。</p>`;
}
function modal(type){
  dialog=type;
  let html='';
  if(type==='pause')html=`<h2>茶歇片刻</h2><p>${presets[m.mode].name} · ${round()}</p><div class="actions">${b('close','继续游戏','primary')}${b('restart','重新开桌')}${b('menu','回到菜单')}</div>`;
  if(type==='leave'||type==='back'){
    if(sheet.open)sheet.close();
    const impact=notice?'存档写入失败，离开本页可能丢失当前进度。':'当前牌局将暂停，可从单人菜单继续对局。';
    html='<h2>离开未结束的牌局？</h2><p>'+impact+'</p><div class="actions">'+
      b('close','取消','primary')+b(type==='back'?'exit':'leave',type==='back'?'确认离开':'确认回到菜单','danger')+'</div>';
  }
  if(type==='help')html=help();
  if(type==='log')html='<ol>'+m.s.log.map(t=>'<li>'+t+'</li>').join('')+'</ol>';
  if(type==='confirm')html='<h2>重新开桌？</h2><p>新牌局会替换当前存档，包括联赛累计积分。</p><div class="actions">'+b('confirm','确认开桌','primary')+b('close','取消')+'</div>';
  const title=type==='help'?'一盏茶，学会大贰':type==='log'?'本局牌谱':'';
  sheet.innerHTML=(title?'<div class="sheetHeading"><h2>'+title+'</h2>'+
    b('close',screen==='play'?'返回暂停页':'关闭','dismiss')+'</div>':'')+html;
  // A pause triggered by the shared notebook must stay below its native modal.
  if(!sheet.open){
    if(type==='pause')sheet.show();
    else sheet.showModal();
  }
  sheet.scrollTop=0;state();
}
function close(){
  if(screen==='play'&&dialog!=='pause'){
    if(dialog==='leave'||dialog==='back')sheet.close();
    modal('pause');return;
  }
  sheet.close();dialog='';if(screen==='play')render();else state();
}
function pause(){
  if(screen==='play'&&!sheet.open)modal('pause');
}
function fresh(id,n){
  m=E.start(id,n);mode=id;selected=-1;tip='';sheet.close();persist();render();
}
function request(id,n){
  pending=[id,n];
  if(m&&(!m.s.result||m.history.length+1<m.limit))modal('confirm');
  else fresh(id,n);
}
function action(e){
  if(screen==='play'&&e.target.closest('header a')){
    e.preventDefault();
    if(!sheet.open||dialog==='pause')modal('back');
    return;
  }
  const button=e.target.closest('button[data-do]');
  if(!button||button.disabled||sheet.open&&!sheet.contains(button))return;
  const {do:op,v}=button.dataset;
  if(op!=='sound'&&op!=='play')chime('过');
  switch(op){
    case 'sound':
      sound=!sound;$('#sound').textContent=sound?'音效开':'音效关';chime('吃');
      try{localStorage.setItem('dazi.audio',sound?'1':'0')}catch{}
      break;
    case 'new':request(mode,+v);break;
    case 'again':case 'restart':request(m.mode,m.limit);break;
    case 'confirm':fresh(...pending);break;
    case 'mode':mode=v;menu();break;
    case 'resume':mode=m.mode;selected=-1;tip='';render();break;
    case 'menu':if(screen==='play')modal('leave');else menu();break;
    case 'leave':sheet.close();menu();break;
    case 'exit':location.assign($('header a').href);break;
    case 'next':if(E.advance(m)){persist();render()}break;
    case 'log':case 'help':case 'pause':modal(op);break;
    case 'close':close();break;
    case 'pick':pick(+v);break;
    case 'hint':hint();break;
    case 'play':if(active()&&m.s.turn===0)play(+v);break;
    case 'sort':arrange=(arrange+1)%3;table();break;
    case 'speed':fast=!fast;render();break;
  }
}
for(const el of [main,sheet,$('header')])el.addEventListener('click',action);
sheet.addEventListener('cancel',e=>{e.preventDefault();close()});
window.addEventListener('keydown',e=>{
  if(!active()||e.repeat||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
    document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],a'))return;
  if(e.key==='Escape'){pause();return}
  const s=m.s;if(s.turn!==0)return;
  if(e.code==='KeyH'){hint();return}
  if(s.phase!=='discard')return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    const a=[...new Set([...main.querySelectorAll('.card')].map(el=>+el.dataset.v))];
    const d=e.key==='ArrowLeft'?-1:1;
    pick(a[selected===-1?(d===1?0:a.length-1):(a.indexOf(selected)+d+a.length)%a.length],false,true);
  }else if(e.key==='Enter'&&selected>=0&&!e.target.closest?.('button')){
    e.preventDefault();pick(selected);
  }
});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
read();menu();
})();
