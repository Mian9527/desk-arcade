'use strict';
(()=>{
const E=window.Pao, {tables,seats,names}=E;
const $=s=>document.querySelector(s);
const app=$('#app'),sheet=$('#sheet'),pause=$('#pause'),toast=$('#toast');
globalThis.window?.ArcadeSolo?.track?.('tokens',()=>game?.s);
let game=null,rule='chen',screen='menu',modal='',timer,notice,selected=-1,tip=-1,byRank=false,fast=false;
let sound=true,audio,persistent=true;
const key='paohuzi.match.v1';
const sign=n=>n>0?'+'+n:String(n);
const btn=(act,title,cls='',attr='')=>`<button data-act="${act}" class="${cls}" ${attr}>${title}</button>`;
function tell(msg){
  clearTimeout(notice);toast.textContent=msg;toast.classList.add('show');
  notice=setTimeout(()=>toast.classList.remove('show'),2600);
}
try{
  sound=localStorage.getItem('paohuzi.sound')!=='off';
  const raw=localStorage.getItem(key);
  if(raw){game=E.restore(raw);rule=game.s.rule}
}catch{tell('本地记录不可用，可重新开桌')}
function save(){
  game.data.rounds.at(-1).moves=game.s.moves;
  try{localStorage.setItem(key,JSON.stringify(game.data));persistent=true}
  catch{if(persistent)tell('浏览器无法写入，仅在本页续玩');persistent=false}
}
function chime(kind){
  if(!sound)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    const notes=kind==='胡'?[392,494,587,784]:kind==='翻牌'?[294]:kind==='打'?[180,135]:[440,659];
    notes.forEach((freq,i)=>{
      const osc=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*(kind==='打'?.035:.085);
      osc.type='sine';osc.frequency.setValueAtTime(freq,t);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.055,t+.008);
      g.gain.exponentialRampToValueAtTime(.0001,t+(kind==='胡'?.46:.14));
      osc.connect(g);g.connect(audio.destination);osc.start(t);osc.stop(t+.5);
    });
  }catch{}
}
const active=on=>window.ArcadeSolo?.active(on);
const region=()=>tables[game.s.rule];
const round=()=>game.data.rounds.length;
const end=()=>game.s.result&&round()===game.data.limit;
function menu(){
  close();clearTimeout(timer);active(false);screen='menu';pause.hidden=true;
  app.innerHTML=`<section class="home">
    <div class="poster"><div class="hero"><span>湘江夜话　·　三人字牌</span>
    <h1>跑胡子</h1><p>一副八十张，七门定输赢。</p></div></div>
    <div class="lobby">
    <div class="between"><h2>今晚玩哪桌？</h2><small>你与两位电脑牌友</small></div>
    <div class="tables">${Object.entries(tables).map(([k,t])=>btn('table',`<b>${t.min}<small>息</small></b><span><strong>${t.name}</strong><small>${t.desc}</small></span><i>${rule===k?'◆':'◇'}</i>`,rule===k?'chosen':'',`data-rule="${k}" aria-pressed="${k===rule}"`)).join('')}</div>
    <p class="details">${tables[rule].detail}</p>
    <div class="run">${btn('quick','快速一局','hot')}${btn('series','九局积分赛','gold')}</div>
    ${game?btn('resume',`${end()?'查看上次结算':'继续牌局'}　·　${region().name}　${round()}/${game.data.limit}`,'continue'):''}
    <small class="foot">地方玩法精选 · 家庭娱乐积分 · ${persistent?'自动存档':'仅本页保存'}</small>
    </div></section>`;
}
function close(){if(sheet.open)sheet.close();modal=''}
function show(title,content,type){
  clearTimeout(timer);active(false);modal=type;
  sheet.innerHTML=`<div class="between"><h2 id="heading">${title}</h2>${btn('back','关闭')}</div>${content}`;
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
}
function pauseGame(){
  if(screen!=='play')return;
  clearTimeout(timer);active(false);
  if(sheet.open)return;
  show('牌局暂停',`<p>${region().name} · 第 ${round()} 局　${persistent?'已保存进度':'仅本页保存'}</p>
  <div class="stack">${btn('resume','继续游戏','hot')}${btn('guide','玩法教学')}${btn('restart','重新开桌')}${btn('home','返回选桌')}</div>`,'pause');
}
function back(){
  if(modal==='pause'){resume();return}
  close();if(screen==='play')pauseGame();
}
function guide(){
  const t=screen==='menu'?tables[rule]:region();
  show('三分钟学字牌',`<div class="guide">
    <h3 data-manual>先试着凑七门</h3>
    <p>小字一到十、大字壹到拾，各四张。二七十和贰柒拾印红。庄家 21 张，闲家各 20 张。起手三张相同锁成坎，四张相同成提，从第二提起每提暗补一张。庄家亮末张再出牌。</p>
    <div class="samples">${[[0,1,2],[11,16,19],[5,5,15],[3,4,5]].map(a=>meld(E.group('吃',a))).join('')}</div>
    <p>同字号的连续三张、二七十，或同数大小混搭都能吃。上家出牌、翻牌或你自己翻牌时可吃。比如手有一、二、三、七、十和其他散牌，来二，可吃一二三，余下的二必须比出二七十。比不完就不能吃。</p>
    <h3>翻牌不入手</h3>
    <p>无人接牌，由下家从墩里翻一张亮给全桌。手中一对遇自己翻出同字要偎，遇别人出或翻可碰。自己的坎、偎遇自己翻第四张要提，遇别人同字要跑。碰仅遇墩上的第四张才跑。</p>
    <p>先判翻牌者的偎提及其成胡，再轮流判胡，再跑碰，最后翻牌者、下家依次吃。碰和吃可过，过或亲手打出后此字禁吃碰，仍可偎、胡。接受一门后要出一张，第二次及以后跑提免打。无散牌不准吃碰。</p>
    <h3>算一算胡息</h3>
    <table><thead><tr><th>牌型</th><th>小字</th><th>大字</th></tr></thead><tbody>
    ${[['碰',1,3],['坎、偎、臭偎',3,6],['跑',6,9],['提',9,12],['一二三、二七十',3,6],['其他顺子、绞、将',0,0]].map(a=>'<tr>'+a.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table>
    <p>凑齐七门且息数达标即胡。有提或跑时其中一门须为一对将，否则不留将。散牌按得分最高的合法组合拆分。听牌提示中的「自」只限自翻，「他」只限别人翻。提示不查看对手暗牌。</p>
    <h3>${t.name} · ${t.min} 息起胡</h3><p>${t.detail}</p>
    <p>本桌约定：能胡必胡，按顺位一人胡。庄家起手为天胡，接炮桌闲家可胡亮张或首打，记地胡。墩牌由另两家各付一份，接炮按各桌说明。毛胡不加牌型番，点炮仍独付。常德番数相加，另两桌相乘，不足一囤的余息舍去。</p>
    <p>九局累计积分，最高者获胜。首局你坐庄，胡者接庄，荒庄零分连庄。自动保存一个牌局，开新桌会替换旧进度。</p>
    <h3>操作</h3><p>点牌选中，再点或按「打出」。方向键选牌，回车确认出牌，数字 1 至 9 选择应牌，H 提示，Esc 暂停。B 随手记。</p>
    ${btn('back','知道了','hot')}</div>`,'guide');
}
function requestStart(limit){
  if(game&&!end()){
    show('重新开桌？',`<p>新桌将替换当前进度，包括累计积分。</p>${btn('confirm','确认开桌','hot',`data-limit="${limit}"`)} ${btn('back','取消')}`,'confirm');
  }else start(limit);
}
function start(limit,append=false){
  const data=append?game.data:{version:1,rule,limit,rounds:[]};
  data.rounds.push({seed:Math.floor(Math.random()*4294967296),moves:[]});
  game=E.restore(JSON.stringify(data));save();selected=tip=-1;
  chime('开');resume();
}
function resume(){
  close();rule=game.s.rule;
  screen=game.s.result?'result':'play';pause.hidden=screen!=='play';
  active(screen==='play');
  if(screen==='result')result();
  else {board();if(document.hidden)pauseGame()}
}
function card(c){
  return `<span class="tile ${E.red(c)?'red':''}"><small>${c<10?'小':'大'}</small><b>${names[c]}</b><i>◆</i></span>`;
}
function meld(m){
  return `<span class="meld"><em>${m.k}</em><b>${m.a.map(x=>`<span class="${E.red(x)?'red':''}">${names[x]}</span>`).join('')}</b><small>${m.xi}息</small></span>`;
}
const sorted=h=>byRank?h.slice().sort((a,b)=>a%10-b%10||a-b):h;
function person(i){
  const {s,totals}=game,p=s.ps[i],ms=p.ms.filter(m=>!i||m.k!=='坎');
  return `<div class="person ${s.actor===i?'on':''}"><div class="who">
  <span class="seal">${['我','竹','舟'][i]}</span><b>${seats[i]}</b>${s.dealer===i?'<em>庄</em>':''}
  <small>${i?(p.h.length+(p.ms.length-ms.length)*3)+' 张暗牌':p.h.length+' 张散牌'} · ${E.xi(ms)} 息</small>
  <strong>${sign(totals[i])} 分</strong></div>
  <div class="groups">${ms.map(meld).join('')||'<small>尚未成门</small>'}</div></div>`;
}
function human(s){return s.actor===0&&!['draw','over'].includes(s.phase)}
function action(a){
  if(a.type==='打')return '打出'+names[a.c];
  if(a.type==='胡')return '胡牌 · '+game.s.pending.w.raw+'息';
  return a.ms?a.ms.map(m=>m.k+' '+E.text(m.a)).join(' / '):'过';
}
function board(){
  clearTimeout(timer);
  const {s}=game,me=s.ps[0],acts=E.legal(s),your=human(s),discard=your&&s.phase==='discard';
  const o=s.offer,shown=o||s.lastFace||{c:s.bright,from:s.dealer};
  const wait=discard?selected>=0?E.waits({...E.view(s),h:me.h.filter((x,i)=>i!==me.h.indexOf(selected))}):[]:E.waits(E.view(s,0));
  const ready=wait.map(w=>names[w.c]+(w.own&&w.other?'':w.own?'自':'他')).join('、');
  const label=discard?'轮到你打牌':your?'请选择应牌':s.phase==='draw'?seats[s.actor]+'即将翻牌':seats[s.actor]+'正在应牌';
  app.innerHTML=`<section class="match">
    <div class="round between"><b>${region().name}　${round()}/${game.data.limit} 局</b><small>${region().min}息起胡 · ${s.rule==='chang'?'只胡墩牌':'可接炮'}${persistent?'':' · 未写盘'}</small>
    <div>${btn('speed',fast?'快进中':'常速')}${btn('record','牌谱')}</div></div>
    <div class="felt"><div class="opponents">${person(2)}${person(1)}</div>
    <div class="center">
     <div class="deck"><b>${s.deck.length}</b><small>余墩</small></div>
     <div class="face ${o||s.phase==='draw'?'turn':''}">${card(shown.c)}</div>
     <div class="info" aria-live="polite"><small>${!s.lastFace?'庄家亮张':o?seats[o.from]+(o.draw?'翻牌':'出牌'):shown.unclaimed?'上一张 · 已落桌':'上一张'}</small>
     <strong>${s.note}</strong><small>${s.logs[1]||'起手坎提已自动整理'}</small></div>
    </div>${person(0)}</div>
    <div class="rack">
    <div class="between tools"><div><strong>${label}</strong>
      <small>${tip>=0?'建议'+action(acts[tip]):ready?(discard?'打后听 ':'听 ')+ready:discard?selected<0?'点选一张，再点打出':'已选「'+names[selected]+'」':your?'只能选择下方合法动作':'翻牌亮给全桌，不收入手中'}</small></div>
      <div>${btn('sort',byRank?'同数理牌':'大小理牌')}${btn('hint','提示','',your?'':'disabled')}</div></div>
    <div class="hand">${sorted(me.h).map(c=>`<button data-act="select" data-c="${c}" aria-label="${names[c]}" class="${selected===c?'lift':''}" ${discard?'':'disabled'}>${card(c)}</button>`).join('')||'<small>散牌已用完</small>'}</div>
    <div class="commands">${discard?btn('drop',selected<0?'打出':'打出 '+names[selected],'hot',selected<0?'disabled':''):your?acts.map((a,i)=>btn('take',action(a),a.type==='过'?'':tip===i?'gold':'hot','data-index="'+i+'"')).join(''):'<div class="thinking">◆　'+label+'　◆</div>'}</div>
    </div></section>`;
  if(!your&&!sheet.open){
    const n=s.phase==='draw'?730:890;
    timer=setTimeout(()=>{if(!sheet.open&&screen==='play')step(E.advisor(E.view(s),acts))},fast?230:n);
  }
}
function step(i){
  const s=game.s,a=E.legal(s)[i];if(!a)return;
  chime(a.type);E.play(s,i);save();tip=selected=-1;
  if(s.result){game=E.restore(JSON.stringify(game.data));resume()}
  else board();
}
function record(){
  const {s}=game;
  show('本局牌谱',`<p>你的禁吃碰字　${E.text([...new Set(s.ps[0].ban)])||'无'}</p>
    ${s.ps.map((p,i)=>`<p>${seats[i]}的弃牌　${E.text(p.river)||'无'}</p>`).join('')}
    <h3>最近动作 · 新到旧</h3><ol>${s.logs.map(l=>'<li>'+l+'</li>').join('')}</ol>`,'record');
}
function result(){
  const {s,totals,history}=game,{winner,delta,w,ctx}=s.result;
  const source=w?(ctx.sky?'天胡':ctx.bright?'胡庄家亮张':ctx.shot?seats[ctx.from]+'放炮':ctx.self?'自摸':seats[ctx.from]+'翻牌'):'';
  const first=seats.filter((_,i)=>totals[i]===Math.max(...totals));
  app.innerHTML=`<section class="settled">
    <div class="between"><small>${region().name} · 第 ${round()} / ${game.data.limit} 局</small>${btn('record','牌谱')}</div>
    <h2>${winner<0?'荒庄':winner===0?'你胡了':seats[winner]+'胡了'}</h2>
    ${w?`<p>${source}「${names[ctx.c]}」 · ${w.raw} 胡息 · ${w.reds} 红字</p>
    <div class="samples">${w.ms.map(meld).join('')}</div>
    <p>基础 ${w.base} 囤　${w.extras.map(([k,n])=>k+(k==='毛胡折息'?n:' +'+n+' 囤')).join('　')}</p>
    <p>${w.fan.map(([k,n])=>k+' ×'+n).join(s.rule==='chang'?' ＋ ':'　')||'平胡'}　${w.tun} 囤 × ${w.multiple} ＝ ${w.unit} 分${ctx.shot?s.rule==='heng'?'，放炮者包两份':'，放炮者独付':' / 家'}</p>`:'<p>墩牌已用完，无人胡牌，本局各记零分。</p>'}
    <table><thead><tr><th>牌友</th><th>本局</th><th>累计</th></tr></thead>
    <tbody>${seats.map((name,i)=>`<tr><th>${name}</th><td>${sign(delta[i])}</td><td>${sign(totals[i])}</td></tr>`).join('')}</tbody></table>
    ${game.data.limit>1?`<details><summary>九局积分簿</summary><table>${history.map((d,i)=>'<tr><th>第'+(i+1)+'局</th>'+d.map(v=>'<td>'+sign(v)+'</td>').join('')+'</tr>').join('')}</table></details>`:''}
    ${end()&&game.data.limit>1?'<h3>'+first.join('、')+(first.length>1?'并列第一':'夺得头名')+'</h3>':''}
    <div class="run">${btn('home','返回选桌')}${end()?btn('again','再来一桌','hot'):btn('next','下一局','hot')}</div>
  </section>`;
}
function choose(c){
  if(game.s.phase!=='discard'||!human(game.s))return;
  if(selected===c){drop();return}
  selected=c;tip=-1;board();
}
function drop(){
  const i=E.legal(game.s).findIndex(a=>a.type==='打'&&a.c===selected);
  if(i>=0)step(i);
}
function hint(){
  const s=game.s;if(!human(s))return;
  const acts=E.legal(s);
  tip=E.advisor(E.view(s),acts);selected=acts[tip].c??-1;board();
  tell('建议'+action(acts[tip])+(acts.length>1?' · 优先保留成门和听口':' · 本手必行'));
}
document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-act]');
  if(!b||!(app.contains(b)||sheet.contains(b)||b.closest('.bar')))return;
  const d=b.dataset;
  switch(d.act){
    case 'audio':
      sound=!sound;b.textContent=sound?'音效开':'音效关';
      try{localStorage.setItem('paohuzi.sound',sound?'on':'off')}catch{}
      chime('开');break;
    case 'table':rule=d.rule;menu();break;
    case 'quick':requestStart(1);break;
    case 'series':requestStart(9);break;
    case 'confirm':start(+d.limit);break;
    case 'restart':requestStart(game.data.limit);break;
    case 'next':start(game.data.limit,true);break;
    case 'again':start(game.data.limit);break;
    case 'resume':resume();break;
    case 'home':menu();break;
    case 'guide':guide();break;
    case 'record':record();break;
    case 'back':back();break;
    case 'pause':pauseGame();break;
    case 'speed':fast=!fast;board();break;
    case 'sort':byRank=!byRank;board();break;
    case 'select':choose(+d.c);break;
    case 'take':if(human(game.s))step(+d.index);break;
    case 'drop':drop();break;
    case 'hint':hint();break;
  }
});
sheet.addEventListener('cancel',e=>{e.preventDefault();back()});
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||screen!=='play'||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||
     document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],button,a,[role="dialog"]'))return;
  const s=game.s;
  if(e.key==='Escape'){pauseGame();return}
  if(!human(s))return;
  if(e.code==='KeyH')hint();
  else if(s.phase==='discard'){
    if(e.key==='Enter')drop();
    else if(['ArrowLeft','ArrowRight'].includes(e.key)){
      const h=[...new Set(sorted(s.ps[0].h))],i=h.indexOf(selected),right=e.key==='ArrowRight';
      selected=h[i<0?(right?0:h.length-1):(i+(right?1:-1)+h.length)%h.length];tip=-1;board();
    }else return;
  }else if(/^[1-9]$/.test(e.key))step(+e.key-1);
  else return;
  e.preventDefault();
});
window.addEventListener('arcade-pause',pauseGame);
window.addEventListener('blur',pauseGame);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
$('#audio').textContent=sound?'音效开':'音效关';menu();
})();
