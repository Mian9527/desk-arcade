'use strict';
(()=>{
const G=Guima, $=id=>document.getElementById(id), stage=$('stage'), sheet=$('sheet');
const {tile,names,labels}=G, score=n=>n>0?'+'+n:String(n);
const region=r=>r.zy?'遵义捉鸡':'贵阳捉鸡';
const button=(cmd,label,cls='')=>`<button class="${cls}" data-cmd="${cmd}">${label}</button>`;
const flag=(cmd,label,on)=>`<button data-cmd="${cmd}" aria-pressed="${on}">${label}</button>`;
const title=text=>`<h2 id="heading">${text}</h2>`;
let s=null, r=G.rules(), limit=1, mode='menu', overlay='', timer, chosen=-1, tip='', sorted=false;
let sound=true, quick=false, ctx;
function storage(key,val){
  try{
    if(val===undefined) return window.localStorage.getItem('guima-'+key);
    window.localStorage.setItem('guima-'+key,val);
  }catch{$('warn').textContent='无法读写本地存档，本页仍可游玩。'}
}
function load(n){
  const data=storage('table'+n), state=G.restore(data);
  if(data && state?.limit!==n){$('warn').textContent='该牌桌的记录已损坏，可重新开局。';return null}
  return state;
}
function store(){storage('table'+s.limit,G.save(s))}
function tone(key){
  if(!sound)return;
  try{
    ctx??=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    const notes={pick:[750],d:[310,182],meld:[525,700],hu:[440,554,660,880],end:[392,330,294],start:[294,440,587]};
    notes[key].forEach((hz,i)=>{
      const t=ctx.currentTime+i*(key==='d'?.035:.105);
      const osc=ctx.createOscillator(),vol=ctx.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(hz,t);
      vol.gain.setValueAtTime(.0001,t);vol.gain.exponentialRampToValueAtTime(.07,t+.008);
      vol.gain.exponentialRampToValueAtTime(.0001,t+(key==='d'?.07:.29));
      osc.connect(vol);vol.connect(ctx.destination);osc.start(t);osc.stop(t+.3);
    });
  }catch{}
}
function active(){
  const playing=mode==='play' && !overlay;
  window.ArcadeSolo?.active(playing);
  $('pause').hidden=mode!=='play';
  if(!playing) clearTimeout(timer);
}
function modal(kind,html){
  overlay=kind;
  sheet.innerHTML=`<article>${html}</article>`;
  sheet.hidden=false;stage.inert=true;
  sheet.querySelector('button')?.focus({preventScroll:true});
  active();
}
function close(){
  sheet.hidden=true;sheet.innerHTML='';stage.inert=false;overlay='';
}
function pause(){
  if(mode!=='play'||overlay)return;
  modal('pause',title('牌局暂停')+`<p>${region(r)} · 第 ${s.history.length+1} / ${limit} 局<br>手动继续后才会轮转。</p>
  <div class="buttons">${button('resume','继续游戏','gold')}${button('help','玩法教学')}${button('restart','重新开局')}${button('home','回到菜单')}</div>`);
}
function help(){
  modal('help',title('捉鸡小册')+`
  <p>四人单机，你对三位电脑。条、筒、万各 36 张，首局你坐庄拿 14 张，闲家各 13 张。轮转顺序为你 → 阿岚 → 小禾 → 石桥。一家胡牌即收局，赢家接庄。八局赛以总分排位。</p>
  <h3>先凑四组和一对</h3>
  <div class="sample">${[1,2,3,11,11,11,22,22].map(t=>face(t)).join('')}</div>
  <p>同门连号三张是顺子，同牌三张是刻子，两张相同是将。还差一张能胡就是听牌。七对也能胡，四张相同可拆两对。遵义桌胡牌时手牌与碰杠合计至多两门，不能亮出第三门。</p>
  <p>摸牌自动进行。点手牌查看听口，再点同一张或点「出牌」。也可按 ← → 选牌、回车打出，H 提示，Esc 暂停。提示按自己手牌和公开牌估算，未见张数包含对手暗牌。</p>
  <h3>胡优先，不能吃</h3>
  <p>对方打出的牌能与两张相同手牌碰成刻子，碰完出一张。三张可接成点豆，自己有四张可开闷豆，碰后补第四张为转弯豆，成豆从牌尾补摸。牌墙空只能胡。多人可胡按出牌者下家起截胡，过胡后直到自己摸牌前不能再接胡。</p>
  <p>通行证开启时，未开豆且牌型不足 5 分只能自摸。首轮未碰杠可选报听，锁手后摸啥打啥，不能碰杠。报听、胡报听者的牌或自摸向报听者收分，至少 10 分。抢补杠、杠后炮、报听和杀报都可免证。</p>
  <h3>翻牌与鸡</h3>
  <p>胡后翻牌墙第一张，同门加一是翻鸡，九回到一。无余牌只算常鸡。手牌、碰杠和自己未被取走的弃牌都算，胡进的牌归赢家。只有胡牌或听牌者收鸡、豆。每只普通翻鸡或幺鸡（一条）向其余三家各收 1 分，乌骨鸡（八筒）收 2 分。翻中常鸡升级金鸡，只算一次。</p>
  <p>全桌每种常鸡首次打出算冲锋，幺鸡 2 分、乌骨鸡 3 分，未听反赔各听胡家。被碰或杠则改归接牌者按普通鸡或金鸡计，若其听胡，出牌者另付 1 分责任鸡。被胡走不冲。</p>
  <h3>本桌 · ${region(r)}</h3>
  <p>${summary(r)}。大对子 5，龙七对与清一色 10，清龙七对 20。${r.zy?'清七对与清大对都按 10。庄家开手、无碰杠时胡庄家首张或闲家首次摸胡，至少 10，庄家首张可免证。':'清大对 15，清七对 17。'}牌型取高。${r.wide?'边卡吊按仅听一种牌计 4，大宽张按仅听同门 147、258、369 中的一组计 5。':''}</p>
  <p>点炮者付一家，自摸三家各付牌型加 1。杠开${r.zy?'自摸总值至少 10':'再加 1'}。抢杠由补杠者独付（牌型 + 1）× 3，杠后炮由出牌者加付 2，二者全桌不算鸡豆。点豆仅出牌者付，其他豆三家各付。</p>
  <p>流局不算鸡豆，未听向各听家付最高听口牌型分。三听由未听者坐庄，否则原庄听牌或无人听则连庄，其余按顺序首位听家坐庄。各地有差异，采用家庭积分桌约定，不计连庄加分。</p>
  ${button('back',mode==='play'?'返回暂停页':'知道了','gold')}`);
  window.ArcadeSolo?.guide?.('#heading');
}
function summary(a){
  return (a.zy?'须缺一门 · 平胡 3 / 七对 5 · 点闷转各 3 · 金幺 3':'不限花色 · 平胡 1 / 七对 7 · 点闷转 1 / 2 / 3 · 金幺 2')
    +'（冲金 4） · '+(a.permit?'小胡接炮需豆':'平胡可接炮')+(a.black?' · 八筒 2 / 金 4 / 冲金 5':'')+(a.wide?' · 边卡吊及大宽张':'');
}
function menu(){
  close();mode='menu';active();
  const old=load(limit);
  stage.innerHTML=`<div class="hero">
    <div class="art"><img src="cover.svg" alt=""></div>
    <div class="intro">
      <small>黔山暮色　 ◆　 四人桌</small>
      <h1>贵州麻将</h1>
      <p class="subtitle">摸一手山风，捉一只金鸡。</p>
      <div class="tabs">${flag('gy','贵阳捉鸡',!r.zy)}${flag('zy','遵义捉鸡',r.zy)}</div>
      <p class="desc">${summary(r)}</p>
      <div class="opts"><span>自定桌规</span>${flag('permit','豆通行证',r.permit)}${flag('black','乌骨鸡',r.black)}${r.zy?flag('wide','听口加分',r.wide):''}</div>
      <div class="tabs">${flag('short','单局快玩',limit===1)}${flag('long','八局联赛',limit===8)}</div>
      <div class="buttons">${button('new','开始对局　›','gold')}${old?button('load',(old.result?'查看结算':'继续对局')+' · '+region(old.r)+' '+(old.history.length+1)+'/'+limit):''}</div>
      <p class="foot">你与三位电脑对局 · 仅娱乐积分 · 两种赛程分开保存</p>
    </div></div>`;
}
function start(game){
  s=game;r={...s.r};limit=s.limit;
  close();mode=s.result?'end':'play';chosen=-1;tip='';sorted=false;
  store();render();active();schedule();
}
function schedule(){
  clearTimeout(timer);
  if(mode==='play' && !overlay && G.turn(s)!==0){
    timer=setTimeout(()=>{
      if(document.hidden){pause();return}
      if(!overlay && mode==='play') act(G.advise(G.view(s)));
    },quick?245:680);
  }
}
function act(m){
  G.play(s,m);
  chosen=-1;tip='';sorted=false;
  if(s.result) mode='end';
  tone(s.result?s.result.w?.i===0?'hu':'end':m.startsWith('d:')?'d':m==='pass'?'pick':'meld');
  store();render();active();schedule();
}
const pips=[
  [],[[50,50]],[[50,27],[50,73]],[[28,22],[50,50],[72,78]],
  [[28,26],[72,26],[28,74],[72,74]],
  [[28,18],[72,18],[50,50],[28,82],[72,82]],
  [[28,18],[72,18],[28,50],[72,50],[28,82],[72,82]],
  [[22,17],[50,26],[78,35],[30,56],[70,56],[30,84],[70,84]],
  [[30,13],[70,13],[30,38],[70,38],[30,63],[70,63],[30,88],[70,88]],
  [17,50,83].flatMap(y=>[19,50,81].map(x=>[x,y]))
];
function art(t){
  const n=t%9+1;
  if(t>=18) return `<b>${tile(t)[0]}<em>万</em></b>`;
  const body=t===0?`<path fill="#c63822" d="M32 34L22 17L43 23L58 8L59 25L76 17L72 39L85 49L63 54L70 83L38 70L10 84L23 56L10 36Z"/><path fill="#007965" d="M23 56L61 53L74 86L38 70L9 94Z"/><circle fill="#ffedb9" cx="46" cy="37" r="6"/>`:
    pips[n].map(([x,y],j)=>{
      const color=j===0 && n%2?'#d23f2d':(j%3===1?'#154d78':'#00775d');
      return t<9?`<path stroke="${color}" stroke-width="13" stroke-linecap="round" d="M${x} ${y-9}v6m0 6v6"/>`:
        `<circle cx="${x}" cy="${y}" r="${n===1?32:11}" fill="none" stroke="${color}" stroke-width="6"/><circle cx="${x}" cy="${y}" r="${n===1?17:4}" fill="${color}"/>`;
    }).join('');
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
}
function face(t,mini=false){
  return `<span class="tile s${G.suit(t)} ${mini?'mini':''}" title="${tile(t)}"><i>${t%9+1}${tile(t)[1]}</i>${mini?'':art(t)}</span>`;
}
function sets(p,hidden){
  return p.sets.map(m=>`<span class="set">${labels[m.k]}${hidden && m.k==='dark'?' ▧':face(m.t,true)}</span>`).join('');
}
function player(i){
  const p=s.players[i], last=s.log.at(-1), current=G.turn(s)===i;
  return `<section class="seat ${current?'lit':''}"><div class="person"><b>${names[i]}</b>
    ${i===s.dealer?'<strong>庄</strong>':''}${p.ready?'<strong>报听</strong>':''}
    <small>${score(G.totals(s)[i])}</small></div>
      ${i?`<div class="backs" role="img" aria-label="手牌 ${p.hand.length} 张">${'<u></u>'.repeat(p.hand.length)}</div>`:''}
    <div class="sets">${sets(p,i!==0)}</div>
    <div class="river">${p.river.map((t,j)=>`<span class="${j===p.river.length-1 && last?.startsWith(names[i]+' ') && / 打 | 报听 /.test(last)?'fresh':''}">${face(t,true)}</span>`).join('')}</div>
    </section>`;
}
function hand(){
  const h=s.players[0].hand.slice();
  const last=s.actor===0 && !s.offer && s.draw!==null && !sorted?h.pop():null;
  h.sort((a,b)=>a-b);
  if(last!==null) h.push(last);
  return h;
}
function preview(t){
  const p=s.players[0], h=p.hand.slice(), c=G.view(s,0).known;
  if(t!==undefined) h.splice(h.lastIndexOf(t),1);
  const ws=G.waits({...p,hand:h},r);
  if(ws.length) return '听 '+ws.map(a=>tile(a.t)+'×'+(4-c[a.t])+(r.permit && a.points<5 && !p.ready && !G.bean(p)?'（自摸）':'')).join('、')+' · 未见张数';
  const d=G.distance(h,p.sets,r);
  return (d>0?'距听牌约 '+d+' 步':'继续组牌')+(r.zy?' · 须缺一门':'')+(t!==undefined && G.chicken(r,t) && !s.first[t]?' · 打出可冲锋':'');
}

function moveName(m){
  const [k,t]=m.split(':');
  return labels[k]+(t!==undefined?' '+tile(+t):'');
}
function render(){
  if(mode==='end')return results();
  const self=G.turn(s)===0, p=s.players[0], h=hand(), t=h[chosen];
  const moves=self?G.legal(s):[], mine=self && !s.offer;
  const specials=moves.filter(m=>!m.includes(':') || m.startsWith('dark:') || m.startsWith('add:') || m==='ready:'+t);
  const msg=!self?names[G.turn(s)]+' 正在思考…':s.offer?
    names[s.offer.from]+(s.offer.rob?' 补杠 ':' 打出 ')+tile(s.offer.t)+'，请选择':
    moves.includes('hu')?'可以自摸胡牌！':p.ready?'已报听，只能打出摸到的牌':moves.some(m=>m.startsWith('ready:'))?'可以报听，选牌后查看':s.draw===null?'碰牌后请出一张':(s.extra?'补摸 ':'摸到 ')+tile(s.draw)+' · 请选择手牌';
  const status=tip || (mine && t!==undefined?preview(t):!mine?preview():r.zy?'胡牌时须缺一门，建议先舍较少的一门。':'点牌查看听口，再点一次打出。');
  const rush=[0,...(r.black?[16]:[])].map(n=>{
    const f=s.first[n];
    return tile(n)+' '+(!f?'待冲':f.to!=null?names[f.from]+' 责 → '+names[f.to]:names[f.from]+' 冲');
  }).join('　');
  stage.innerHTML=`<div class="game">
    <div class="meta"><b>${region(r)} · ${s.history.length+1} / ${limit} 局</b>
      <span>${r.zy?'缺一门':'不限门'} · ${r.permit?(G.bean(p)||p.ready?'已通行':'小胡需豆'):'可接平胡'}${r.wide?' · 听口加分':''}</span>
      ${button('speed',quick?'快速 ▸▸':'常速 ▸')}${button('record','牌谱')}</div>
    <div class="felt">
      <div class="opponents">${[3,2,1].map(player).join('')}</div>
      <div class="middle"><div class="wall"><small>余牌</small><b>${s.wall.length}</b></div>
        <div class="current"><b>${s.offer?.rob?names[s.offer.from]+' 补杠 '+tile(s.offer.t):s.log.at(-1)??'开桌 · '+names[s.dealer]+'坐庄'}</b><small>${rush}</small></div>
        <div class="last">${s.log.slice(-4,-1).reverse().join('<br>')}</div></div>
      <div class="mine">${player(0)}</div>
    </div>
    <section class="controls">
      <div class="commands"><b role="status">${msg}</b>
        <div class="buttons">${button('sort','理牌')}${self?button('hint','提示'):''}
          ${specials.map(m=>button('move/'+m,moveName(m),m==='pass'?'':m==='hu'?'red':'gold')).join('')}
          ${mine?`<button class="gold" data-cmd="out" ${t===undefined?'disabled':''}>出牌${t===undefined?'':' · '+tile(t)}</button>`:''}</div></div>
      <div class="feedback">${status}</div>
      <div class="hand">${h.map((n,j)=>`<button class="card ${chosen===j?'selected':''} ${mine && !sorted && s.draw!==null && j===h.length-1?'drawn':''}" data-cmd="pick/${j}" aria-label="${tile(n)}" aria-pressed="${chosen===j}" ${moves.includes('d:'+n)?'':'disabled'}>${face(n)}</button>`).join('')}</div>
    </section></div>`;
}
function results(){
  const a=s.result, w=a.w, total=G.totals(s), done=s.history.length+1===limit;
  const rank=1+total.filter(n=>n>total[0]).length;
  const order=G.seats.slice().sort((i,j)=>total[j]-total[i]);
  stage.innerHTML=`<div class="results">
    <small>${region(r)}　·　第 ${s.history.length+1} / ${limit} 局</small>
    <h2>${w?names[w.i]+' '+w.how+' · '+w.name:'流局 · 查叫'}</h2>
    <p>${w?'胡 '+tile(w.t)+(w.from!==null?'　来自'+names[w.from]:'')+'　':''}本局你 ${score(a.delta[0])} 分　${done?'最终第 '+rank+' 名':'下局 '+names[a.next]+' 坐庄'}</p>
    <div class="buttons">${done?button('new','再来一场','gold'):button('next','下一局','gold')}${button('home','回到菜单')}${button('record','牌谱')}</div>
    <div class="flip">${a.flip===null?(w?.burn?'杠后炮或抢杠 · 全桌鸡豆不计':w?'牌墙已空 · 无翻鸡':'流局 · 鸡豆不计'):`翻牌 ${face(a.flip)} → ${face(a.bird)} ${G.chicken(r,a.bird)?'金鸡':'翻鸡'} · ${tile(a.bird)}`}</div>
    <div class="ledger"><section><h3>逐笔积分</h3>
    ${a.rows.map(x=>`<div class="row"><span>${x.label}</span><span>${x.from.length===3?'其余三家':names[x.from[0]]} → ${names[x.to]}</span><b>${x.from.length===3?'各':''}${x.n}</b></div>`).join('')||'无人收分'}</section>
    <section><h3>本局 / 累计</h3>
    ${order.map(i=>`<div class="row"><b>${names[i]} · ${w?.i===i?'胡牌':a.live[i]?'听牌':'未听'}</b><span>${score(a.delta[i])}</span><b>${score(total[i])}</b></div>`).join('')}
    ${s.history.map((h,i)=>`<p>第 ${i+1} 局 · ${names[h.winner]??'流局'}　你 ${score(h.delta[0])}</p>`).join('')}</section></div>
    <details><summary>摊牌与听口</summary>${s.players.map((p,i)=>`<p>${names[i]}　${sets(p,false)}　${a.listen[i].map(x=>tile(x.t)).join(' / ')}</p><div class="showhand">${p.hand.slice().sort((x,y)=>x-y).map(t=>face(t,true)).join('')}</div><p>弃牌　${p.river.map(tile).join(' ')}</p>`).join('')}</details>
    </div>`;
}
function choose(j,send){
  if(mode!=='play' || G.turn(s)!==0 || s.offer)return;
  const t=hand()[j];
  if(!G.legal(s).includes('d:'+t))return;
  if(send && j===chosen)return act('d:'+t);
  chosen=j;tip='';tone('pick');render();
}
function hint(){
  const m=G.advise(G.view(s)), [k,n]=m.split(':');
  if(k==='d'||k==='ready') chosen=hand().lastIndexOf(+n);
  tip='建议'+moveName(m)+' · '+(k==='d'||k==='ready'?preview(+n):k==='hu'?'本次符合胡牌条件':k==='pass'?'保留原有搭子':'可组成一组，留意听口变化');
  render();
}
function dispatch(cmd){
  const [k,n]=cmd.split('/');
  if(k==='sound'){
    sound=!sound;storage('sound',sound?'1':'0');tone('pick');
    $('sound').textContent=sound?'音效开':'音效关';return;
  }
  if(k==='help')return help();
  if(k==='back'){
    close();if(mode==='play')pause();
    return;
  }
  if(k==='home'){menu();return}
  if(k==='restart')return modal('reset',title('重新开局？')+'<p>当前赛程的局面和累计积分将被替换。</p>'+button('back','取消')+button('confirm','确认重开','red'));
  if(k==='confirm'){tone('start');start(G.start(r,limit));return}
  if(k==='resume'){
    if(document.hidden)return;
    close();render();active();schedule();return;
  }
  if(overlay)return;
  if(k==='new'){
    const old=mode==='menu'?load(limit):null;
    if(old && (!old.result || old.history.length+1<limit))return dispatch('restart');
    return dispatch('confirm');
  }
  if(mode==='menu'){
    if(k==='load'){const old=load(limit);if(old)return start(old)}
    if(k==='gy'||k==='zy') r=G.rules(k==='zy');
    if(k==='long'||k==='short')limit=k==='long'?8:1;
    if(['black','permit','wide'].includes(k))r[k]=!r[k];
    tone('pick');menu();return;
  }
  if(k==='record')return modal('record',title('牌桌记录')+`<p>${summary(r)}</p><ol reversed>${s.log.slice().reverse().map(x=>'<li>'+x+'</li>').join('')}</ol>`+button('back',mode==='play'?'返回暂停页':'关闭'));
  if(mode==='end'){
    if(k==='next'){tone('start');start(G.nextRound(s))}
    return;
  }
  if(k==='pause')return pause();
  if(k==='speed'){quick=!quick;render();schedule();return}
  if(k==='sort'){sorted=true;chosen=-1;tip='已按条、筒、万排序。';render();return}
  if(G.turn(s)!==0)return;
  if(k==='move' && G.legal(s).includes(n))return act(n);
  if(k==='pick')return choose(+n,true);
  if(k==='hint')return hint();
  if(k==='out')return choose(chosen,true);
}
document.addEventListener('click',e=>{
  const b=e.target.closest?.('button[data-cmd]');
  if(b && !b.disabled)dispatch(b.dataset.cmd);
});
window.addEventListener('keydown',e=>{
  if(e.repeat || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.isComposing ||
    overlay || mode!=='play' || document.querySelector('dialog[open]') ||
    e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable], [role=dialog]'))return;
  if(e.key==='Escape')return pause();
  if(G.turn(s)!==0)return;
  if(e.code==='KeyH'){e.preventDefault();hint();return}
  if(s.offer)return;
  if(e.key==='Enter' && !e.target.closest?.('button,a') && chosen>=0){
    e.preventDefault();choose(chosen,true);
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    const len=hand().length, step=e.key==='ArrowLeft'?-1:1;
    choose(s.players[0].ready?len-1:chosen<0?(step<0?len-1:0):(chosen+step+len)%len,false);
  }
});
for(const type of ['blur','arcade-pause','pagehide'])window.addEventListener(type,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
sound=storage('sound')!=='0';
$('sound').textContent=sound?'音效开':'音效关';
menu();
})();
