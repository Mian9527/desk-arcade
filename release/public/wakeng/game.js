'use strict';
(()=>{
const W=Wakeng,$=s=>document.querySelector(s);
const menu=$('#menu'),board=$('#board'),shade=$('#shade');
const key='wakeng.v1.', slots={},seats=[0,1,2];
globalThis.window?.ArcadeSolo?.track?.('cards',()=>match?.games.at(-1));
globalThis.ArcadeTable?.watch(()=>({state:game(),engine:W,names:names(),me:viewer(),humans:match.shared?3:1,scores:W.totals(match),info:role}));
let mode='xian', shared=false, match, layer='', pending, timer, audio, sound=true;
let selected=[],sort=0,hint=-1,message='',cursor=0,info=null,confirmBack='';
const game=()=>match.games.at(-1);
const complete=m=>m.games.length===m.rounds&&m.games.at(-1).phase==='end';
const viewer=()=>match.shared?game().turn:0;
const manual=()=>match.shared||game().turn===0;
const names=()=>match.shared?['一号','二号','三号']:['你','阿梨','石头'];
const points=n=>n>0?'+'+n:String(n);
const rank=c=>W.faces[W.rank(c)];
const rule=()=>W.tables[match.mode];
const button=(cmd,name,cls='',off=false)=>'<button data-do="'+cmd+'" class="'+cls+'" '+(off?'disabled':'')+'>'+name+'</button>';
const role=i=>game().phase==='bid'||game().phase==='blind'?'待定':game().owner===i?'坑主':'联手';
function read(k){
  try{return localStorage.getItem(key+k)}catch{warn('无法读取存档，本次进度仅在此页保留。');return null}
}
function write(k,v){
  try{localStorage.setItem(key+k,v)}catch{warn('存档写入失败，刷新可能丢失进度。')}
}
function warn(t){$('#warning').textContent=t}
for(const n of [1,6]){
  const raw=read(n);
  if(raw!==null){
    const m=W.restore(raw);
    if(m?.rounds===n)slots[n]=m;
    else warn('已忽略损坏的存档，可以重新开局。');
  }
}
sound=read('sound')!=='off';
function save(){slots[match.rounds]=match;write(match.rounds,W.encode(match))}
function unlock(){
  if(!sound)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function tone(...notes){
  if(!sound||!audio||audio.state!=='running')return;
  notes.forEach((f,i)=>{
    const t=audio.currentTime+i*.095,o=audio.createOscillator(),g=audio.createGain();
    o.type='triangle';o.frequency.value=f;
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.105,t+.012);
    g.gain.exponentialRampToValueAtTime(.001,t+.23);
    o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.25);
  });
}
function soundLabel(){$('[data-do=sound]').textContent=sound?'音效开':'音效关'}
function active(on){window.ArcadeSolo?.active(on)}
function layout(){
  menu.hidden=!!match;board.hidden=!match;
  $('[data-do=log]').hidden=$('[data-do=pause]').hidden=!match;
  $('#brand').textContent=match?rule().title+' · '+(match.rounds===1?'单局':match.games.length+'/6 局'):'长安夜局';
  $('header a').textContent=match?'‹ 菜单':'‹ 返回上一级';
  soundLabel();
}
$('header a').addEventListener('click',e=>{
  if(match){e.preventDefault();pause()}
});
function home(){
  clearTimeout(timer);active(false);match=null;layer='';shade.hidden=true;board.innerHTML='';layout();
  $('#tables').innerHTML=Object.entries(W.tables).map(([k,v])=>button('table'+k,v.title,k===mode?'chosen':'')).join('');
  $('#details').textContent=W.tables[mode].desc;
  $('[data-do=solo]').classList.toggle('chosen',!shared);
  $('[data-do=share]').classList.toggle('chosen',shared);
  $('#saves').innerHTML=[1,6].map(n=>{
    const m=slots[n];
    if(!m||complete(m))return '';
    return button('resume'+n,'继续'+(n===1?'单局':'六局赛')+'　'+W.tables[m.mode].title+' · '+(m.shared?'同屏':'单人')+(n===6?' · 第 '+m.games.length+' 局':'')+'　›');
  }).join('');
}
function open(id,title,body,actions){
  clearTimeout(timer);active(false);layer=id;
  if(match)board.innerHTML='';
  $('#caption').textContent=title;$('#sheet').innerHTML=body;
  $('footer').innerHTML=actions;shade.hidden=false;
  $('article').scrollTop=0;$('article').focus({preventScroll:true});
  menu.inert=true;$('header').inert=true;
}
function close(){
  layer='';shade.hidden=true;menu.inert=false;$('header').inert=false;
}
function ask(n,restart=false){
  pending={n,mode:restart?match.mode:mode,shared:restart?match.shared:shared};
  if(!restart&&(!slots[n]||complete(slots[n])))return launch();
  confirmBack=layer;
  open('confirm',restart?'重新开始？':'覆盖进度？','<p>开始新牌局会替换当前'+(n===1?'单局':'六局赛全部')+'进度。</p>',
    button('cancel','取消')+button('launch','重新发牌','primary'));
}
function launch(){
  match=W.match(pending.mode,pending.n,pending.shared);
  save();tone(330,494,659);step();
}
function reset(){
  selected=[];hint=-1;message='';cursor=0;info=null;
}
function step(){
  reset();close();layout();
  const s=game();
  if(s.phase==='end')return settlement();
  if(match.shared)return handoff();
  run();
}
function handoff(){
  open('handoff','轮到'+names()[game().turn]+'玩家','<p>请把设备交给该玩家，其他两位暂时移开视线。'+
    (game().phase==='blind'?'还未发牌，先决定是否黑挖。':'手牌已遮住。')+'</p>',button('menu','回菜单')+button('reveal','我已接手','primary'));
}
function run(){
  close();clearTimeout(timer);
  if(document.hidden)return pause();
  active(true);draw();
  if(!manual())timer=setTimeout(()=>{
    if(!layer&&match&&!manual())apply(W.robot(W.view(game())));
  },game().phase==='play'?1000:1150);
}
function apply(a){
  const s=game();
  W.act(s,a);save();
  if(s.phase==='end')tone(...(s.delta[0]>0||match.shared?[392,494,587,784]:[392,330,262]));
  else if(Array.isArray(a))tone(...(!a.length?[220]:s.pile.bomb?[147,220,440]:[440,587]));
  else tone(...(a?[392,523]:[247]));
  step();
}
function pause(){
  if(!match||layer||game().phase==='end')return;
  open('pause','已暂停','<p>'+rule().title+'桌 · 第 '+match.games.length+' 局　'+(match.shared?'三人同屏':'单人对电脑')+'</p><p>已遮住手牌。回到菜单后可继续。</p>',
    button('menu','回菜单')+button('restart','重开')+button('back','继续游戏','primary'));
}
function card(c){
  return '<span class="tile '+(c%2===0?'red':'')+'">'+window.SeatCard(W,c)+'</span>';
}
function fan(a){
  return '<div class="fan '+(a.length>10?'many':'')+'">'+a.slice().sort((a,b)=>a-b).map(card).join('')+'</div>';
}
function cardsText(a){return a.slice().sort((x,y)=>x-y).map(W.label).join(' ')}
function actionText(e,detail=false){
  if(!e)return '等候';
  if(e.phase==='blind')return e.a?'黑挖 4 分':'不黑挖';
  if(e.phase==='bid')return e.a?'叫 '+e.a+' 分':'不叫';
  if(!e.a.length)return '过';
  const p=W.shape(e.a,rule());
  return p.name+' '+(detail?cardsText(e.a):W.faces[p.hi]+(p.span>1?' 顶':''));
}
function seat(i){
  const s=game(),e=s.events.findLast(x=>x.seat===i),turn=s.turn===i;
  return '<div class="seat seat'+i+(turn?' lit':'')+'">' + (window.SeatPlays?.(s,i,W,false)||'') + '<span class="seal">'+['鹿','梨','石'][i]+'</span><div><b>'+
    names()[i]+'　'+role(i)+'</b><small>'+(s.phase==='blind'?'未发牌':s.hands[i].length+' 张')+' · '+points(W.totals(match)[i])+' 分</small></div><em>'+
    (turn?'思考中…':actionText(e))+'</em></div>';
}
function ordered(){
  const a=game().hands[viewer()].slice();
  const counts=Array(13).fill(0);
  a.forEach(c=>counts[W.rank(c)]++);
  return a.sort((x,y)=>sort===2?counts[W.rank(y)]-counts[W.rank(x)]||x-y:sort===1?y-x:x-y);
}
function draw(){
  const s=game(),v=viewer(),p=s.pile,playing=s.phase==='play',blind=s.phase==='blind';
  const event=s.events.at(-1),notice=event?names()[event.seat]+' · '+actionText(event):'三人就座';
  const phase=playing?(p?names()[p.seat]+' · '+p.name+'　'+p.cards.length+' 张':names()[s.turn]+' 自由出牌'):
    blind?'发牌前 · 黑挖':'轮流叫分 · '+(s.bid?names()[s.owner]+' 叫 '+s.bid+' 分':'尚未叫分');
  const pit=blind?'':playing?fan(s.pit):'<div class="backs">'+('<span class="tile">'+Cards.back+'</span>').repeat(4)+'</div>';
  const head=playing?'坑主 '+names()[s.owner]+' · '+W.unit(s)+' 分':blind?'先定 4 分':'四张坑牌';
  const note=blind?'看牌前直接独战两家':!playing?W.label(s.heart)+' 在'+names()[s.first]+'手中，最高叫 3 分':
    !p?(s.events.some(e=>e.phase==='play')?'两家都过，重新领出':'本桌由'+(rule().host?'坑主':W.label(s.heart)+' 持有人')+'先出'):
    (p.bomb?'只能用更大的炸弹':p.span>1?'同组数 · 顶张高于 '+W.faces[p.hi]:'同牌型 · 高于 '+W.faces[p.hi])+(rule().bomb&&!p.bomb?' 或炸弹':'');
  board.innerHTML='<div class="arena"><div class="opponents">'+seat((v+2)%3)+
    seat((v+1)%3)+'</div>'+
    '<div class="center"><div class="pit">'+pit+'<small>'+head+'</small></div>'+
    '<small class="notice">'+notice+'</small><h2>'+phase+'</h2><p>'+note+'</p></div></div>'+
    '<div class="desk"><div class="strip">' + (window.SeatPlays?.(s,v,W,true)||'') + '<b>'+names()[v]+' · '+role(v)+(blind?'':'　'+s.hands[v].length+' 张')+'　'+points(W.totals(match)[v])+' 分</b>'+
    '<small>4 最小　K ‹ A ‹ 2 ‹ 3</small>'+(!blind?button('sort','理牌 · '+['升序','降序','同点'][sort]):'')+
    '</div><div id="hand"></div><div id="feedback" aria-live="polite"></div><div id="moves"></div></div>';
  controls();
}
function controls(){
  const s=game(),can=manual(),playing=s.phase==='play',hand=ordered();
  const p=W.shape(selected,rule()),ok=W.beats(p,s.pile);
  const html=c=>'<button data-do="card" data-card="'+c+'" aria-label="'+W.label(c)+'" aria-pressed="'+selected.includes(c)+
    '" class="poker '+(selected.includes(c)?'up ':'')+'" '+(!can||!playing?'disabled':'')+'>'+card(c)+'</button>';
  $('#hand').innerHTML=hand.length?'<div class="line">'+hand.slice(0,10).map(html).join('')+'</div><div class="line">'+hand.slice(10).map(html).join('')+'</div>':
    '<div class="envelope">未发牌　·　黑挖成功直接成为坑主</div>';
  let text=message,buttons='';
  if(!can)text='等待'+names()[s.turn]+'行动…';
  else if(!playing){
    const blind=s.phase==='blind';
    text||=blind?'跳过后，若无人黑挖则正常叫分。':'每人仅叫一次，叫分最高者收坑单打。';
    buttons=button('hint','建议')+button('bid0',blind?'不黑挖':'不叫')+(blind?button('bid4','黑挖 4 分','primary'):
      [1,2,3].map(n=>button('bid'+n,n+' 分',n>s.bid?'primary':'',n<=s.bid)).join(''));
  }else{
    info??=W.advice(W.view(s));
    text||=selected.length?(!p?'不成牌型 · 连牌须从 4 到 K 中至少连三组':ok?p.name+' · '+selected.length+' 张，可以出牌':'须同型、等长且更大'):
      !info.moves.length?'没有能压过的牌，请点「过」。':s.pile?'点牌跟出，或选择过。':'点选手牌，可用提示挑选组合。';
    buttons=button('hint','提示','',!info.moves.length)+button('clear','重选','',!selected.length)+
      button('pass','过','',!s.pile)+button('play','出牌','primary',!ok);
  }
  $('#feedback').textContent=text;$('#moves').innerHTML=buttons;
}
function help(){
  open('help','挖坑 · 玩法',`
    <h3>一人挖坑，两家联手</h3><p>一副牌去掉双王，三人各 16 张，余 4 张扣作坑牌。按一号 → 二号 → 三号循环。最小红桃（从 ♥4 起，落坑则顺延）先叫。可不叫，或比当前更高地叫 1、2、3 分。每人一次，3 分立定。全不叫由首叫者 1 分烂挖。</p>
    <p>坑主亮坑并收下，拿 20 张单打。联手任一人先走完，两人同赢。坑主先走完则独赢。首出不强制带红桃。</p>
    <h3>牌力从小到大</h3><p class="gold">4　5　6　7　8　9　10　J　Q　K　A　2　3</p>
    <p>花色同大。单张、对子、三张、四条都能打，不带副牌。只在 4 到 K 之间，连续至少三组同样张数可出顺子、连对、连三、连四。如 456、556677、三张 7 加三张 8 加三张 9。QKA 不连。</p>
    <p>跟牌须同型同长度，比较最高点。例，567 能压 456，6789 不能。能压也可过。连续两家过，最后出牌者自由领出。队友快走完时，可留大牌挡住坑主。</p>
    <h3>四种约定</h3>`+Object.values(W.tables).map(t=>'<p><b>'+t.title+'</b>　'+t.desc+'</p>').join('')+`
    <p>黑挖首局从一号开始，以后由上局首出者先选，首出仍看最小红桃。炸弹桌单组四条才是炸弹，炸弹间比点。各桌均保留连四。仅为本牌社选用的玩法组合。</p>
    <h3>怎样计分</h3><p>以叫分加花分或乘炸弹倍数得本局分值。坑主赢取或扣除两份，联手各反向一份。六局累计，个人最高分夺魁，同分并列。仅供娱乐。</p>
    <h3>操作</h3><p>再次点牌可撤选，连续点提示可换组合。理牌循环升序、降序和同点优先。键盘用左右选牌、空格切换、Enter 出牌、H 提示、P 过、Esc 暂停。叫分可按数字，0 跳过。B 随手记。同屏请轮流接手设备。</p>`,
    button('back','知道了','primary'));
  window.ArcadeSolo?.guide?.('#caption');
}
function log(){
  const s=game();
  const contract=s.phase==='play'?'<p class="gold">坑牌　'+cardsText(s.pit)+'<br>坑主 '+names()[s.owner]+
    '　'+s.bid+' 分'+(rule().flower?' ＋ '+s.flowers+' 花':rule().bomb?' × '+2**s.bombs:'')+
    '　每份 '+W.unit(s)+' 分<br>首出　'+names()[s.lead]+'</p>':'<p>尚未开坑</p>';
  const moves=s.events.slice().reverse().map(e=>'<p>'+names()[e.seat]+'　'+actionText(e,true)+'</p>').join('');
  open('log','本局牌谱','<p>'+rule().desc+'</p>'+contract+(moves||'<p>尚未行动</p>'),button('back','继续游戏','primary'));
}
function settlement(){
  const s=game(),total=W.totals(match),done=complete(match),soloWin=s.winner===s.owner;
  const series=match.rounds>1;
  globalThis.ArcadeShowdown?.solo(s,W,names(),series?{totals:total}:{});
  const title=match.shared?(soloWin?'坑主独胜':'联手获胜'):s.delta[0]>0?'你赢了！':'惜败一局';
  const leaders=names().filter((_,i)=>total[i]===Math.max(...total)).join('、');
  const formula=s.bid+' 分'+(rule().flower?' + '+s.flowers+' 花':rule().bomb?' × '+2**s.bombs+'（'+s.bombs+' 炸）':'');
  open('end',title,'<p>'+names()[s.winner]+' 首先出完 · '+actionText(s.events.at(-1),true)+'</p>'+
    '<p>坑牌　'+cardsText(s.pit)+'<br>'+formula+' = 每份 '+W.unit(s)+' 分</p>'+
    '<table><thead><tr><th>座位</th><th>余牌</th><th>本局</th>'+(series?'<th>累计</th>':'')+'</tr></thead><tbody>'+
    seats.map(i=>'<tr><td>'+names()[i]+' · '+role(i)+'</td><td>'+s.hands[i].length+'</td><td class="gold">'+points(s.delta[i])+'</td>'+(series?'<td>'+points(total[i])+'</td>':'')+'</tr>').join('')+
    '</tbody></table><p>坑主计两份，联手各一份。</p>'+
    (match.rounds===6?'<h3>'+(done?'六局夺魁　'+leaders:'第 '+match.games.length+' / 6 局　领先 · '+leaders)+'</h3>':'')+
    '<details><summary>查看余牌与本局牌谱</summary>'+s.hands.map((h,i)=>'<p>'+names()[i]+'　'+(cardsText(h)||'已出完')+'</p>').join('')+
    s.events.map(e=>'<p>'+names()[e.seat]+'　'+actionText(e,true)+'</p>').join('')+'</details>',
    button('menu','回菜单')+button('next',done?(match.rounds===1?'再来一局':'再赛六局'):'下一局','primary'));
}
function back(){
  if(!match){close();return home()}
  if(match.shared&&layer!=='handoff')return handoff();
  run();
}
function command(cmd,c){
  unlock();
  if(cmd==='sound'){sound=!sound;write('sound',sound?'on':'off');unlock();tone(523);return soundLabel()}
  if(cmd==='help')return help();
  if(cmd==='menu'){close();return home()}
  if(cmd==='launch')return launch();
  if(cmd==='cancel'){close();return confirmBack==='pause'?pause():home()}
  if(cmd==='back'&&layer==='help'){back();if(!layer)$('[data-do=help]').focus();return}
  if(cmd==='back'||cmd==='reveal')return back();
  if(cmd==='restart')return ask(match.rounds,true);
  if(cmd==='next'){
    if(complete(match))match=W.match(match.mode,match.rounds,match.shared);
    else W.advance(match);
    save();tone(330,494,659);return step();
  }
  if(layer)return;
  if(!match){
    if(cmd.startsWith('table'))mode=cmd.slice(5);
    if(cmd==='solo'||cmd==='share')shared=cmd==='share';
    if(cmd==='quick'||cmd==='series')return ask(cmd==='quick'?1:6);
    if(cmd.startsWith('resume')){match=slots[cmd.slice(6)];mode=match.mode;shared=match.shared;return step()}
    return home();
  }
  if(cmd==='log')return log();
  if(cmd==='pause')return pause();
  if(cmd==='sort'){sort=(sort+1)%3;cursor=0;return controls()}
  if(!manual())return;
  const s=game();
  if(cmd==='hint'){
    info??=W.advice(W.view(s));
    message=info.reason;
    if(info.moves?.length){
      hint=(hint+1)%info.moves.length;
      const m=info.moves[hint];selected=m.cards.slice();
      message=(hint||!info.action.length?m.name+' · '+(hint?'再点可切换':info.reason):message)+'　'+(hint+1)+'/'+info.moves.length;
    }
    tone(523);return controls();
  }
  if(cmd.startsWith('bid'))return apply(Number(cmd.slice(3)));
  if(s.phase!=='play')return;
  if(cmd==='pass'&&s.pile)return apply([]);
  if(cmd==='play'&&W.beats(W.shape(selected,rule()),s.pile))return apply(selected);
  if(cmd==='clear'||cmd==='card'){
    message='';hint=-1;
    if(cmd==='clear')selected=[];
    else{
      cursor=ordered().indexOf(c);
      selected=selected.includes(c)?selected.filter(x=>x!==c):selected.concat(c);
      tone(selected.includes(c)?620:390);
    }
    controls();
  }
}
$('#app').addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(b&&!b.disabled)command(b.dataset.do,Number(b.dataset.card));
});
window.addEventListener('keydown',e=>{
  if(layer==='help'&&e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();return command('back')}
  if(!match||layer||e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
    e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog,[role=dialog]')||
    document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){e.preventDefault();return pause()}
  if(!manual())return;
  if(e.target.closest?.('button,a')&&!e.target.closest('.poker')&&['Enter',' '].includes(e.key))return;
  const k=e.key.toLowerCase();
  if(k==='h'){e.preventDefault();return command('hint')}
  if(game().phase!=='play'){
    const b=$('#moves [data-do="bid'+(/^[0-4]$/.test(k)?k:'x')+'"]');
    if(b&&!b.disabled){e.preventDefault();command(b.dataset.do)}
    return;
  }
  const a=ordered();
  if(['arrowleft','arrowright',' '].includes(k)){
    e.preventDefault();
    if(k===' ')command('card',a[cursor]);
    else cursor=(cursor+(k==='arrowright'?1:-1)+a.length)%a.length;
    document.querySelectorAll('.poker')[cursor]?.focus({preventScroll:true});
  }else if(k==='p'||k==='enter'){e.preventDefault();command(k==='p'?'pass':'play')}
});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
home();
})();
