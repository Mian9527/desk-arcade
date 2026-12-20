'use strict';
(()=>{
const G=window.Northwest,$=id=>document.getElementById(id),app=$('app'),layer=$('layer');
const modes=G.modes, people=['你','飞絮','松石','晓山'], symbols='东南西北';
const btn=(op,label,cls='',off=false)=>'<button data-do="'+op+'" class="'+cls+'"'+(off?' disabled':'')+'>'+label+'</button>';
const signed=n=>n>0?'+'+n:String(n);
const seat=i=>s.humans>1&&i<s.humans?'玩家'+(i+1):people[i];
const city=key=>modes[key].city+' · '+modes[key].title;
const readyWord=key=>modes[key].lz?'报章':'报听';
const storage=G.storage(()=>localStorage,msg=>$('notice').textContent=msg);
const slots={1:storage.read(1),8:storage.read(8)};
let s=null,mode='two',humans=1,viewer=0,selected=null,sorted=true,fast=false,timer,overlay='',note='',pending=0,audio,muted=false;
try{muted=localStorage.getItem('northwest.mute')==='1'}catch{}
function sound(...notes){
  if(muted)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    notes.forEach((freq,j)=>{
      const at=audio.currentTime+j*.087,o=audio.createOscillator(),a=audio.createGain();
      o.type='triangle';o.frequency.setValueAtTime(freq,at);o.frequency.exponentialRampToValueAtTime(freq*.8,at+.13);
      a.gain.setValueAtTime(.0001,at);a.gain.exponentialRampToValueAtTime(.085,at+.006);
      a.gain.exponentialRampToValueAtTime(.0001,at+.16);o.connect(a);a.connect(audio.destination);o.start(at);o.stop(at+.17);
    });
  }catch{}
}
const grid=[[],[[0,0]],[[-1,-2],[1,2]],[[-1,-2],[0,0],[1,2]],[[-1,-2],[1,-2],[-1,2],[1,2]],
  [[-1,-2],[1,-2],[0,0],[-1,2],[1,2]],[[-1,-2],[1,-2],[-1,0],[1,0],[-1,2],[1,2]],
  [[-1,-2],[0,-1.5],[1,-1],[-1,.6],[1,.6],[-1,2],[1,2]],
  [-2.3,-.76,.76,2.3].flatMap(y=>[[-1,y],[1,y]]),[-2,0,2].flatMap(y=>[[-1,y],[0,y],[1,y]])];
function ink(t){
  const n=t%9+1;
  if(t<9)return '<b>'+'一二三四五六七八九'[t]+'</b><em>萬</em>';
  if(t>=27)return '<strong class="honor h'+t+'">'+'东南西北中發白'[t-27]+'</strong>';
  const stamp=grid[n].map(([x,y],j)=>{
    const color=n===1||n===5&&j===2||n===3&&j===1||n===7&&j<3?'#ae3824':t>=18||j>=4?'#056654':'#1e496b';
    const radius=n===1?17:n<5?7:n===9?5.5:6;
    const px=24+x*(n>=7?14:12),py=35+y*11;
    return '<g fill="'+color+'" transform="translate('+px+' '+py+')">'+(t<18?
      '<circle r="'+radius+'"/><circle r="'+radius*.6+'" fill="none" stroke="#fff4cc" stroke-width="1.7"/>'+
      (n===1?'<circle r="7" fill="#174464"/><circle r="3" fill="#fff3c9"/>':''):
      n===1?'<path d="M-17 18Q-2 6-10-4Q-17-17 0-24L16-17 5-14Q21 4 6 15L-5 23 0 12Z"/><circle cx="-2" cy="-17" r="2" fill="white"/>':
      '<path d="M-5-7H5V-4H3V4H5V7H-5V4H-3V-4H-5Z"/>')+'</g>';
  }).join('');
  return '<svg aria-hidden="true" viewBox="0 0 48 70">'+stamp+'</svg>';
}
const faces=Array.from({length:34},(_,t)=>ink(t));
function tile(t,cls=''){
  return t<0?'<span class="tile back"></span>':'<span role="img" class="tile '+cls+'" title="'+G.tile(t)+'" aria-label="'+G.tile(t)+'">'+faces[t]+'</span>';
}
const row=a=>a.map(t=>tile(t)).join('');
function rules(key){
  const r=modes[key];
  if(r.lz)return '软甩可选用手内任意三张一、九或东南西北成组，也能用手内中发白各一张成组。两种特殊组都不能用接来的那张牌。留 14 张。接炮 1 分，自摸每家 2 分，每组中发白再翻倍。';
  if(key==='water')return '划水家庭桌，留 14 张。接炮 3 分，自摸每家 2 分。清一色、杠后花各翻倍，碰碰胡／一条龙／七对三选一翻倍，含四张同牌的豪华七对再翻倍。十三幺独算，接炮 32，自摸每家 16。';
  if(key==='wind')return '零至三杠分别留 20、14、16、0 张，更多杠也摸到底。前四局东风圈，后四局南风圈。圈风刻或杠另翻倍。';
  if(key==='flower')return '杠取桌心明牌，再亮下一张数牌。无数牌时暗补，最后一张也可正常摸。报听自摸每家 1 分，杠后花 3 分，清一色各为 3、4 分。七对 2、无字七对 3、豪华七对 4，取最高档后每杠加 1。';
  return '自定血战借用缺门玩法，不含字牌，不换三张、不定缺。手牌连同副露最多两门才能胡。胡后停止收付，三家胡或牌尽结束。';
}
function guide(key){
  const r=modes[key];
  return '<div class="guide"><h3>'+city(key)+'</h3><p>'+r.rule+rules(key)+'</p>'+
    (['wind','battle'].includes(key)?'<p>接炮 1 分，自摸每家 2 分。清一色、杠后花各翻倍，碰碰胡或七对翻倍。</p>':'')+
    (['water','battle'].includes(key)?'<p>点杠由出牌者付 3 分，暗杠其余在场者各付 2 分，补杠各付 1 分，荒庄保留。</p>':'')+
    '<h3>先凑四组，再留一对</h3><div class="example">'+row([0,1,2])+' ＋ '+row([12,12,12])+' ＋ … ＋ '+row([31,31])+'</div>'+
    '<p>四人轮流摸一打一。每组三张同门连续，或三张相同。四张相同可开杠，再补一张。字牌不能顺吃。门前七对也可胡，四张相同算两对。清一色只用万、筒、条中的一门。</p>'+
    '<p>点牌抬起，再点同一张或按「出牌」。提示会代选建议牌，仍需确认。← → 选牌，回车打出，空格过，Esc 暂停。看牌河估算剩张，未见数量也包括别人的暗牌。</p>'+
    (r.ready?'<p>弃牌后仅差一张时，选「'+readyWord(key)+'」随牌声明。之后只能打刚摸到的牌。听后仅可开不改变听口的杠'+(r.lz?'，不可点杠':'')+'。普通出牌不会自动报听。</p>':'')+
    '<h3>本桌约定</h3><p>点炮只由出牌者付分，自摸由其余在场者各付。胡优先于杠碰，最后才是吃上家。多家可胡时顺次截胡。'+
    (key==='flower'?'本桌没有接炮或抢杠。':'可抢补杠。过胡后同张须等摸、吃、碰或杠后才能再接。')+
    '牌墙到留牌线后只接胡。暗杠扣放。首局玩家一坐庄，此后依次轮庄。八局看总分，同分并列。各地有不同打法，这里采用家庭简化规则与娱乐积分。</p></div>';
}
function menu(){
  const keys=Object.keys(modes),r=modes[mode];
  const cities=[...new Set(keys.map(k=>modes[k].city))];
  const tabs=cities.map((c,j)=>btn('mode-'+keys.find(k=>modes[k].city===c),'<small>0'+(j+1)+'</small>'+c,c===r.city?'chosen':'')).join('');
  const opts=keys.filter(k=>modes[k].city===r.city);
  const resume=[1,8].map(n=>{
    const q=slots[n];
    if(!q||q.phase==='end'&&q.history.length+1===n)return '';
    return btn('load-'+n,'续玩'+(n===1?'短局':'八局')+' · '+city(q.mode)+'　'+(q.history.length+1)+' / '+n+' ›','resume');
  }).join('');
  app.innerHTML='<section class="lobby"><div class="poster"><div><small>丝 路 夜 局　 /　 四 城 七 桌</small><h1>西北麻将</h1><p>四人围桌　·　家庭积分</p></div></div>'+
    '<div class="setup"><div class="eyebrow">选 一 座 城</div><div class="cities">'+tabs+'</div>'+
    '<div class="options">'+opts.map(k=>btn('mode-'+k,modes[k].title,k===mode?'chosen':'')).join('')+'</div>'+
    '<div class="intro"><b>'+r.rule+'</b><p>'+({two:'软甩幺九风，手内中发白可翻倍。',three:'可吃顺子加速，软甩与中发白都能成组。',quiet:'新手推荐。摸打自由，软甩也能成组。',water:'家庭计分 · 七对、清一色、一条龙可翻倍。',wind:'东风圈起步。本桌圈风刻另翻倍。',flower:'看准明牌留刻子，每杠再加一分。',battle:'缺门自由选。三家胡或牌尽结算。'})[mode]+'</p></div>'+
    '<div class="players">'+[1,2,3,4].map(n=>btn('human-'+n,n===1?'单人对电脑':n+'人同屏',n===humans?'chosen':'')).join('')+'</div>'+
    '<div class="starts">'+btn('new-1','快速开局 <small>1 局</small>','gold')+btn('new-8','八局巡游')+'</div>'+resume+
    '<p class="foot">'+(humans===1?'一人对三家电脑':'轮流交接看牌 · 其余座位由电脑补齐')+'　·　分档自动保存</p></div></section>';
}

function word(x){
  const k=x.k,t=x.t;
  if(k==='chi')return '吃 '+(t%9+1)+(t%9+2)+(t%9+3)+'万筒条'[Math.floor(t/9)];
  if(k==='win')return '胡牌';
  const w={pass:'过',dark:'暗杠',open:'明杠',add:'补杠',pong:'碰',drop:'打',ready:readyWord(s.mode)}[k];
  return w+(t>=0?' '+G.tile(t):'');
}
function exposed(p,i,end=false){
  return p.m.map(m=>'<span class="set">'+(m.kind==='dark'&&!end&&i!==viewer?row([-1,-1,-1,-1]):row(m.tiles))+'</span>').join('');
}
function station(i,pos){
  const p=s.players[i],wind=symbols[(i-s.dealer+4)%4];
  return '<section class="seat pos'+pos+(i===s.turn?' live':'')+'"><div class="identity"><i>'+wind+'</i><b>'+seat(i)+'</b>'+
    (s.dealer===i?'<small>庄</small>':'')+(p.out?'<small>已胡</small>':p.ready?'<small>听</small>':'')+
    '<strong>'+signed(G.totals(s)[i])+'</strong></div>'+
    '<div class="rack">'+(i!==viewer&&!p.out?'<span class="backs" role="img" aria-label="暗牌 '+p.h.length+' 张">'+row(p.h.map(()=>-1))+'</span>':'')+
    exposed(p,i)+(p.out?row(p.h):'')+'</div><div class="river">'+p.river.map((t,j)=>tile(t,s.last?.i===i&&j===p.river.length-1&&!s.last.rob?'lit':'')).join('')+'</div></section>';
}
function hand(){
  const h=s.players[viewer].h.map((t,j)=>({t,j}));
  if(sorted)h.sort((a,b)=>a.t-b.t);
  if(s.turn===viewer&&s.phase==='play'&&s.drawn!==null)h.push(...h.splice(h.findIndex(x=>x.j===h.length-1),1));
  return h;
}
function waiting(p,remove){
  const h=p.h.slice();
  if(remove!==null)h.splice(remove,1);
  const waits=G.waits(s.mode,h,p.m);
  if(!waits.length)return '';
  let visible=p.h.slice();
  s.players.forEach((q,i)=>{
    visible=visible.concat(q.river,q.m.flatMap(m=>m.kind==='dark'&&viewer!==i?[]:m.tiles),q.out?q.h:[]);
  });
  if(s.face!==null)visible.push(s.face);
  const total=waits.reduce((n,t)=>n+4-visible.filter(y=>y===t).length,0);
  return '可听 '+waits.map(G.tile).join('、')+' · 未见 '+total+' 张'+(modes[s.mode].lz?'（含仅自摸）':'');
}
function consolePanel(){
  if(viewer<0)return '<div class="tips">电脑行牌中 · 暗牌已遮挡</div>';
  const p=s.players[viewer],acting=viewer===s.turn&&s.turn<s.humans;
  const choosing=acting&&s.phase==='play',a=acting?G.legal(s):[],h=hand();
  const selectedTile=p.h[selected],move=k=>a.findIndex(x=>x.k===k&&x.t===selectedTile);
  const playable=t=>choosing&&a.some(x=>x.k==='drop'&&x.t===t);
  const tiles=p.out?'':h.map(({t,j},index)=>{
    const drawn=choosing&&s.drawn!==null&&index===h.length-1;
    return btn('tile-'+j,tile(t),'pick'+(j===selected?' raised':'')+(drawn?' drawn':''),!playable(t))
      .replace('<button ','<button aria-label="第'+(index+1)+'张 '+G.tile(t)+'" aria-pressed="'+(j===selected)+'" ');
  }).join('');
  let msg=acting?(choosing?(p.ready?'已听，只能打摸牌':'点牌选中，再点打出'):seat(s.last.i)+(s.last.rob?' 补杠 ':' 打出 ')+G.tile(s.last.t)):(p.out?'已胡 · 观战中':seat(s.turn)+' 正在思考');
  if(choosing&&selected!==null)msg='选中 '+G.tile(selectedTile);
  const waits=p.out?'':choosing?selected===null?'':waiting(p,selected):waiting(p,null);
  if(choosing&&a.some(x=>x.k==='ready')&&move('ready')<0)msg+=' · 可'+readyWord(s.mode)+'，点提示选牌';
  const actions=a.map((x,j)=>['drop','ready'].includes(x.k)?'':btn('go-'+j,word(x),x.k==='win'?'gold':'')).join('')+
    (choosing?(move('ready')>=0?btn('go-'+move('ready'),readyWord(s.mode)+'并打出','gold'):'')+
      btn('go-'+move('drop'),'出牌',move('ready')<0?'gold':'',move('drop')<0):'');
  return '<div class="control"><div class="tips" role="status"><b>'+(note||msg)+'</b> '+waits+'</div><div class="actions">'+
    btn('sort',sorted?'理牌 ✓':'理牌')+btn('hint','提示','',!acting)+actions+'</div></div><div class="hand">'+tiles+'</div>';
}
function board(){
  const r=modes[s.mode],last=s.last,ev=s.events[0];
  const center=s.mode==='flower'?'<small>杠后明牌</small>'+(s.face===null?'无':tile(s.face)):
    last?'<small>'+seat(last.i)+(last.rob?' 补杠':' 打出')+'</small>'+tile(last.t):'<span class="peak">◇</span>';
  const info=s.mode==='wind'?symbols[Math.floor(s.history.length/4)]+'风圈':r.ready?'须'+readyWord(s.mode):s.mode==='battle'?'缺一门':'自由胡';
  app.innerHTML='<section class="game"><div class="line"><strong>'+city(s.mode)+'</strong><span>第 '+(s.history.length+1)+' / '+s.limit+' 局</span><span>'+info+'</span>'+btn('log','牌谱')+'</div>'+
    '<div class="felt">'+[0,1,2,3].map(pos=>station(((viewer<0?0:viewer)+pos)%4,pos)).join('')+
    '<div class="hub"><div class="medal">'+center+'<b>余 '+s.wall.length+' · 留 '+G.reserve(s)+'</b></div>'+
    '<div class="event">'+(ev?seat(ev.i)+' '+word(ev):'庄家先出')+'</div></div></div>'+
    '<div class="tray" id="tray">'+consolePanel()+'</div></section>';
}

function ledger(){
  return s.ledger.map(l=>'<p>'+seat(l.i)+'　'+l.reason+'<br><b>'+l.payers.map(seat).join('、')+' 各付 '+l.n+' 分</b></p>').join('')||'<p>暂时没有积分变动</p>';
}
function settle(){
  const end=s.history.length+1===s.limit,tot=G.totals(s),high=Math.max(...tot);
  const result=s.wins.map(w=>seat(w.i)+' '+w.how+' '+G.tile(w.t)).join('　')||'荒庄';
  const title=end?(tot.every(t=>t===high)?'平局':tot.map((n,i)=>n===high?seat(i):'').filter(Boolean).join('、')+' 获胜'):'第 '+(s.history.length+1)+' 局结束';
  app.innerHTML='<section class="results"><div class="eyebrow">'+city(s.mode)+'　'+(s.history.length+1)+' / '+s.limit+'</div><h2>'+title+'</h2><h3>'+result+'</h3>'+
    '<div class="scores">'+tot.map((v,i)=>'<div class="'+(v===high?'best':'')+'">'+seat(i)+'<b>'+signed(v)+'</b>本局 '+signed(s.delta[i])+'</div>').join('')+'</div>'+
    '<div class="starts">'+btn(end?'restart':'next',end?'再来一场':'下一局','gold')+btn('menu','返回菜单')+'</div>'+
    '<h3>积分明细</h3>'+ledger()+'<h3>终局手牌</h3>'+
    s.players.map((p,i)=>'<div class="finalrow">'+seat(i)+'<div>'+exposed(p,i,true)+row(p.h.slice().sort((a,b)=>a-b))+'</div></div>').join('')+
    (s.history.length?'<details><summary>逐局得分</summary>'+s.history.concat([s.delta]).map((h,j)=>'<p>第 '+(j+1)+' 局　'+h.map((v,i)=>seat(i)+' '+signed(v)).join('　')+'</p>').join('')+'</details>':'')+'</section>';
}
function popup(){
  let content='';
  if(overlay==='help')content='<h2>玩法手册</h2>'+guide(s?.mode||mode)+btn('close','知道了','gold');
  if(overlay==='log')content='<h2>最近六步</h2>'+s.events.map(x=>'<p>'+seat(x.i)+'　'+word(x)+'</p>').join('')+'<h3>本局积分</h3>'+ledger()+btn('close','返回牌桌','gold');
  if(overlay==='pause')content='<h2>牌局暂停</h2><p>'+city(s.mode)+'　·　第 '+(s.history.length+1)+' 局</p>'+btn('close','继续游戏','gold')+btn('reset','整场重开')+btn('menu','返回菜单');
  if(overlay==='handoff')content='<h2>请交给'+seat(s.turn)+'</h2><p>请其他玩家暂时移开视线</p>'+btn('reveal','查看我的牌','gold')+btn('menu','返回菜单');
  if(overlay==='confirm')content='<h2>重新开局？</h2><p>将替换'+(pending===1?'短局':'八局')+'存档，另一档不受影响。</p>'+btn('confirm','确认重开','gold')+btn('cancel','取消');
  layer.hidden=!overlay;
  layer.innerHTML=overlay?'<section class="popup" role="dialog" aria-labelledby="popupTitle" aria-modal="true" aria-labelledby="panel-title">'+content.replace('<h2>','<h2 id="popupTitle">')+'</section>':'';
  app.inert=!!overlay;
  document.querySelector('header').inert=!!overlay;
  if(overlay){layer.querySelector('button').focus({preventScroll:true});layer.firstChild.scrollTop=0}
  if(overlay==='help')window.ArcadeSolo?.guide?.('#popupTitle');
}
function paint(){
  clearTimeout(timer);
  const playing=!!s&&s.phase!=='end';
  if(playing&&!overlay&&s.turn<s.humans&&viewer!==s.turn)overlay='handoff';
  window.ArcadeSolo?.active(playing&&!overlay);
  $('pause').hidden=$('speed').hidden=!playing;
  $('sound').textContent=muted?'音效关':'音效开';
  $('speed').textContent=fast?'快速':'常速';
  if(!s)menu();
  else if(!playing)settle();
  else if(overlay&&s.humans>1)app.innerHTML='';
  else board();
  popup();
  if(playing&&!overlay&&s.turn>=s.humans){
    timer=setTimeout(()=>{
      if(!overlay&&!document.hidden)play(G.advise(G.view(s)));
    },fast?115:590);
  }
}
function save(){slots[s.limit]=s;storage.write(s)}
function begin(q){
  s=q;viewer=q.humans>1?-1:0;overlay='';selected=null;note='';
  save();paint();sound(330,440,660);
}
function play(x){
  if(!x)return;
  const human=s.turn<s.humans;
  G.step(s,x);save();selected=null;note='';
  if(s.phase==='end')sound(...(s.delta[0]>0?[440,554,660,880]:[494,392,330]));
  else if(x.k!=='pass')sound(...(x.k==='drop'?[245]:[470,705]));
  if(human&&s.humans>1&&s.phase!=='end'&&s.turn>=s.humans)viewer=-1;
  paint();
}
function pause(){
  if(s&&s.phase!=='end'&&!overlay){overlay='pause';paint()}
}
function pick(j){
  if(selected===j)return play({k:'drop',t:s.players[viewer].h[j]});
  selected=j;note='';sound(550);$('tray').innerHTML=consolePanel();
}
function hint(){
  const a=G.advise(G.view(s));
  if(['drop','ready'].includes(a.k))selected=hand().findLast(x=>x.t===a.t).j;
  note='建议'+word(a)+(a.k==='pass'?'，保留当前搭子':a.k==='drop'?'，优先保留成组机会':'');
  $('tray').innerHTML=consolePanel();
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(!b||b.disabled||(!app.contains(b)&&!layer.contains(b)&&!b.closest('header')))return;
  const [op,param]=b.dataset.do.split('-'),n=Number(param);
  if(overlay&&!layer.contains(b))return;
  if(op==='sound'){
    muted=!muted;
    try{localStorage.setItem('northwest.mute',muted?'1':'0')}catch{}
    sound(660);
  }else if(op==='help'||op==='log')overlay=op;
  else if(op==='close')overlay='';
  else if(op==='pause')return pause();
  else if(op==='speed')fast=!fast;
  else if(op==='menu'){mode=s.mode;humans=s.humans;s=null;overlay=''}
  else if(op==='mode')mode=param;
  else if(op==='human')humans=n;
  else if(op==='load')return begin(slots[n]);
  else if(op==='new'){
    const old=slots[n];
    if(!old||old.phase==='end'&&old.history.length+1===n)return begin(G.start(mode,n,humans));
    pending=n;overlay='confirm';
  }else if(op==='reset'){pending=s.limit;overlay='confirm'}
  else if(op==='confirm')return begin(G.start(s?.mode||mode,pending,s?.humans||humans));
  else if(op==='cancel')overlay=s?'pause':'';
  else if(op==='restart')return begin(G.start(s.mode,s.limit,s.humans));
  else if(op==='next')return begin(G.next(s));
  else if(op==='reveal'){viewer=s.turn;overlay=''}
  else if(op==='tile')return pick(n);
  else if(op==='sort')sorted=!sorted;
  else if(op==='hint')return hint();
  else if(op==='go')return play(G.legal(s)[n]);
  else return;
  paint();
});
window.addEventListener('keydown',e=>{
  if(!s||overlay||s.phase==='end'||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||
    e.target.closest?.('#arcade-chat,input,select,textarea,dialog,[contenteditable],button,a')||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape')return pause();
  if(s.turn!==viewer||s.turn>=s.humans)return;
  if(e.key==='h'||e.key==='H'){e.preventDefault();return hint()}
  const a=G.legal(s);
  if(e.key===' '&&s.phase==='claim'){e.preventDefault();return play(a.find(x=>x.k==='pass'))}
  if(s.phase!=='play')return;
  if(e.key==='Enter'&&selected!==null){e.preventDefault();return pick(selected)}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    const h=hand().filter(y=>a.some(x=>x.k==='drop'&&x.t===y.t));
    const j=h.findIndex(x=>x.j===selected);
    const next=h[(j<0?e.key==='ArrowLeft'?h.length-1:0:(j+(e.key==='ArrowLeft'?-1:1)+h.length)%h.length)].j;
    if(next!==selected)pick(next);
  }
});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
paint();
})();
