'use strict';
(() => {
  const G=Nanjing, $=id=>document.getElementById(id), scene=$('scene'), modal=$('modal');
  const who=['你','栖霞','白鹭','乌衣'], labels={peng:'碰',direct:'明杠',add:'补杠',dark:'暗杠',pass:'过',hu:'胡牌',next:'下一局'};
  const events={self:'自摸',hit:'接炮',rob:'抢杠',flower:'补花自摸',kong:'杠上开花',bloom:'花杠开',snap:'快照',sweep:'十四花整铲'};
  const key='nanjing.game.v1', audioKey='nanjing.sound';
  let state=null, mode='south', bonus=false, active=false, timer, screen='menu', selected=-1, tip='', ordered=true, fast=false, audio, muted=false;
  function read(k){try{return localStorage.getItem(k)}catch{warn();return null}}
  function warn(){ $('notice').textContent='本机存储不可用，请在本页继续。刷新可能丢失进度。' }
  function write(k,v){try{localStorage.setItem(k,v)}catch{warn()}}
  const saves={};
  for(const n of [1,8]){
    const raw=read(key+'.'+n);
    if(raw===null)continue;
    const saved=G.restore(raw);
    if(saved?.length===n)saves[n]=saved;
    else $('notice').textContent='已忽略损坏的牌谱，可以重新开桌。';
  }
  function save(){saves[state.length]=state;write(key+'.'+state.length,G.save(state))}
  state=saves[1]||saves[8];
  if(state){mode=state.mode;bonus=state.bonus}
  muted=read(audioKey)==='off';
  function soundText(){$('sound').textContent=muted?'音效关':'音效开';$('sound').setAttribute('aria-pressed',String(!muted))}
  function tone(freq=580,duration=.09,delay=0){
    if(muted||!audio)return;
    try{
      const at=audio.currentTime+delay, wave=audio.createOscillator(),gain=audio.createGain();
      wave.type='triangle';wave.frequency.setValueAtTime(freq,at);wave.frequency.exponentialRampToValueAtTime(freq*.78,at+duration);
      gain.gain.setValueAtTime(.001,at);gain.gain.linearRampToValueAtTime(.12,at+.006);
      gain.gain.exponentialRampToValueAtTime(.001,at+duration);
      wave.connect(gain).connect(audio.destination);wave.start(at);wave.stop(at+duration+.01);
    }catch{}
  }
  function unlock(){
    if(muted)return;
    try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
  }
  function play(on){
    active=on;clearTimeout(timer);window.ArcadeSolo?.active(on);
  }
  const btn=(action,label,style='',disabled=false)=>`<button data-do="${action}" class="${style}" ${disabled?'disabled':''}>${label}</button>`;
  const signed=n=>n>0?'+'+n:String(n);
  const name=t=>G.names[t];
  const text=a=>labels[a]||labels[a.match(/^[a-z]+/)[0]]+' '+name(parseInt(a.match(/\d+/)[0],10));
  const positions=['','4','17','048','0268','02468','023568','0123458','02356714','012345678'];
  function picture(t){
    if(t<9)return '<b>'+'一二三四五六七八九'[t]+'</b><b class="red">萬</b>';
    if(t>=27)return '<strong>'+('東南西北'[t-27])+'</strong>';
    const n=t%9+1;
    let content='';
    if(n===1&&t===18)content='<path fill="#146952" d="M10 14Q43 3 43 43L54 56L41 52L52 82L27 60Q5 59 14 29L23 21Z"/><circle fill="#cb3933" cx="27" cy="18" r="10"/><circle cx="28" cy="17" r="3"/><path fill="#ffdfa3" d="M22 33Q40 39 33 56Q17 44 22 33"/>';
    else for(const ch of positions[n]){
      const k=+ch, x=n===2?32:k%3*20+12;
      const y=n===2?(k===1?25:65):Math.floor(k/3)*29+16;
      const color=(t<18?['#bc3131','#0a7665','#143855']:['#0a7665','#143855','#bd3535'])[k===4||n===1?0:k%3===0?1:2];
      if(t<18)content+=`<g transform="translate(${x} ${y}) scale(${n===1?2.55:n===2?1.66:1})"><circle r="10" fill="${color}"/><circle r="6.5" fill="none" stroke="#fff5cd" stroke-width="1.5"/><circle r="2.3" fill="#ffe8ad"/></g>`;
      else content+=`<path stroke="${color}" stroke-width="7" stroke-linecap="round" d="M${x} ${y-9}v18"/><path stroke="${color}" stroke-width="4" d="M${x-6} ${y}h12"/>`;
    }
    return `<svg aria-hidden="true" viewBox="0 0 64 90">${content}</svg>`;
  }
  const faces=Array.from({length:31},(_,t)=>picture(t));
  function tile(t,cls=''){
    return `<span role="img" class="tile ${cls}" title="${name(t)}" aria-label="${name(t)}">${faces[t]}</span>`;
  }
  function description(r){
    return `成牌与门清各 ${r.base} · 混一色 / 对对胡 ${r.big} · 清一色 / 全球独钓 ${r.pure} · 七对 ${r.seven}<br>${r.openKong?'碰、杠均开门':'直杠、暗杠留门清'} · 大杠开${r.double?'总分翻倍':'加 40'} · ${r.pool?'每家 300 分，两家归零收桌':'零分起，可记负分'}`;
  }
  function menu(){
    play(false);screen='menu';$('pause').hidden=$('home').hidden=true;
    scene.innerHTML=`<section class="welcome">
      <div class="art"><img src="cover.svg" alt="秦淮灯影下的花牌与筒条"></div>
      <div class="intro">
      <div class="kicker">金 陵 夜 泊　◆　四 人 花 麻 将</div>
      <h1>南京麻将</h1>
      <p>一人对战三位牌友　·　只计家庭娱乐分</p>
      <div class="tabs">${Object.entries(G.tables).map(([id,r])=>btn('mode'+id,r.name,id===mode?'chosen':'')).join('')}</div>
      <div class="desc">${description(G.tables[mode])}</div>
      <div class="choice">${btn('bonus',bonus?'✓ 比下胡已开':'○ 比下胡已关')} ${btn('help','新手学牌 ›','link')}</div>
      <div class="starts">${btn('start1','快玩一局','gold')}${btn('start8','八局长桌')}</div>
      <div class="saved">${[1,8].map(n=>{const s=saves[n];return s?btn('resume'+n,(s.end?.over?'结算':'继续')+' · '+G.tables[s.mode].name+' '+s.round+'/'+n,'continue'):''}).join('')}</div>
      <small>每步自动保存 · 单局与八局进度独立</small>
      </div></section>`;
  }
  function open(title,body,buttons){
    play(false);
    modal.innerHTML=`<h2 id="heading">${title}</h2><div class="copy">${body}</div><div class="foot">${buttons}</div>`;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  function help(){
    const r=G.tables[screen==='menu'?mode:state.mode];
    open('花局入门 · '+r.name,`
    <h3>先学这一手</h3>
    <p>你坐东位，首局做庄。摸牌与补花自动完成。点一张牌看听口，再点同一张或按「打出」。可碰、杠，不能吃。别家打来时可选「过」，胡优先，一炮可多响。</p>
    <div class="example">${[0,1,2,12,13,14,23,23,23,27,27,27,7,7].map(t=>tile(t)).join('')}</div>
    <p>通常凑四组和一对将。上例万、筒各一顺，六条和东风各一刻，八万作将。顺子须同门连号，风牌只能组相同的牌。也能攒七对，四张相同算两对。</p>
    <h3>花够不够？</h3>
    <p>共 144 张。中发白各四张和春夏秋冬梅兰竹菊共 20 张硬花，摸到亮出，从牌尾补到普通牌为止。开门小胡需至少 4 硬花，门清或大胡免门槛。没花时别急着碰！</p>
    <p>每个风刻、恰缺一门、独占（成将）、压档（夹中张）、边枝（12 等 3 或 89 等 7）各 1 软花，听法只取一种。明杠 1、暗杠 2，风杠另加 1。软硬花每朵 2 分。</p>
    <h3>本桌 · 地方玩法选编</h3>
    <p>${description(r)}。碰后补杠始终开门。七对不另计门清，每组四张再加一份七对分。混一色须带风；清混一色、对对胡、全球独钓（四组全亮）、七对、压绝均算大胡，可兼得。</p>
    <p>已碰的牌再以边或夹张胡，压绝 +40 替代听法。无硬花另加 40，不单独解除开门限制。补花胡 +20，补出同花第四张后胡总分 ×4。杠补又摸花按最后花补计。</p>
    <h3>谁来付分</h3>
    <p>接炮由放铳者付一份，自摸各付一份。碰杠取同一家三次，该家包牌，代付接炮一份或自摸三份。抢补杠、大杠开优先由补杠者、供杠者各自包三份，暗杠开按自摸。三碰来自一家或三碰后全手清一色，再碰第四嘴直接快照，按对对胡与全球独钓计，自摸式结算。</p>
    <p>明杠由原供牌者付 6，暗杠、同花四张分别各家付 3、6。连续四家打同牌，首家各付 6；一人打尽四张同牌也各付 6。荒庄保留这些分。园子按可用余额依次支付，归零后可再得分，局末两家归零结束，十四花整铲收齐余分。</p>
    <h3>本作约定</h3>
    <p>长桌限八局。庄家胡、大胡或荒庄连庄，否则顺次轮庄。可选比下胡，连庄、花杠、罚分、杠开或包牌后下一局全部翻倍，不叠加。总分最高者胜，可并列。提示的余张包括对手暗牌，仅为上限。</p>
    <p>← → 选牌，回车出牌，H 提示，空格过，Esc 暂停，B 随手记。暂停后须手动继续。每步存本机。</p>`,btn('close',screen==='play'?'继续游戏':'知道了','gold'));
    window.ArcadeSolo?.guide?.('#heading');
  }
  function pause(){
    if(!active)return;
    open('暂歇一刻',`<p>${G.tables[state.mode].name} · 第 ${state.round} 局 · 牌墙余 ${state.wall.length} 张</p><p>本桌停在当前一步，回来再出牌。</p>`,
      btn('home','回菜单')+btn('restart','重新开桌')+btn('close','继续游戏','gold'));
  }
  function reset(length){
    const seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;
    state=G.newGame(mode,length,seed,bonus);ordered=true;
    save();tone(520);tone(790,.16,.1);run();
  }
  function run(){
    modal.close();selected=-1;tip='';
    mode=state.mode;bonus=state.bonus;
    if(state.end){results();return}
    screen='play';$('pause').hidden=false;$('home').hidden=true;
    play(true);board();schedule();
  }
  function schedule(){
    clearTimeout(timer);
    if(!active||state.turn===0)return;
    timer=setTimeout(()=>{
      if(active&&state.turn!==0)step(G.suggest(G.view(state)));
    },fast?180:640);
  }
  function step(a){
    G.act(state,a);save();selected=-1;tip='';
    if(state.end){
      play(false);results();
      const won=state.end.wins.some(w=>!w.seat);
      [0,1,2].forEach(j=>tone(won?[523,659,784][j]:[492,392,329][j],.25,j*.13));
    }else{
      tone(/^d\d/.test(a)?420:720,.065);tone(280,.06,.04);board();schedule();
    }
  }
  function melds(p){
    return p.melds.map(m=>`<span class="meld" title="${m.from<0?'自有':who[m.from]+'供牌'}">${labels[m.type]}${name(m.t)}</span>`).join('');
  }
  function risks(i){
    const p=state.players[i],l=G.liability(p);
    return l>=0?'包牌 · '+who[l]:p.melds.filter(m=>m.from===0).length===2?'已收你两嘴':'';
  }
  function seat(i){
    const p=state.players[i],r=G.tables[state.mode];
    const last=state.last?.from===i,notice=risks(i);
    return `<section class="seat ${state.turn===i?'lit':''}"><div class="caption">
      <b>${who[i]}${state.dealer===i?'<em>庄</em>':''}</b>
      <span>${signed(state.points[i])} 分</span></div>
      <div class="sub">✿ ${p.flowers.length}　${G.closed(p,r)?'门清':p.flowers.length>=4?'花足':'需大胡'} · ${p.hand.length} 张</div>
      ${notice?'<strong class="warning">'+notice+'</strong>':''}
      <div class="melds">${melds(p)}</div><div class="river">${p.river.slice(-12).map((t,j,row)=>tile(t,last&&j===row.length-1?'hot':'')).join('')||'<small>未留牌</small>'}</div></section>`;
  }
  function details(){
    open('明牌簿',G.seats.map(i=>{
      const p=state.players[i];
      return `<h3>${who[i]} · 硬花 ${p.flowers.length}</h3><p>${p.flowers.map(name).join(' ')||'暂无花牌'}　${risks(i)}</p><p>${p.melds.map(m=>labels[m.type]+name(m.t)+(m.from<0?'':'（'+who[m.from]+'）')).join('　')}</p><div class="river">${p.river.map(t=>tile(t)).join('')}</div>`;
    }).join('')+'<h3>即时计分</h3>'+ledger(),btn('close','继续游戏','gold'));
  }
  function hand(){const h=state.players[0].hand;return ordered?G.sorted(h):h}
  function board(){
    const s=state, r=G.tables[s.mode], mine=!s.turn, choosing=mine&&s.phase==='play',h=hand();
    const legal=mine?G.actions(s):[], q=s.pending;
    const focus=q?{t:q.t,from:q.from}:s.last;
    const draw=mine&&s.draw;
    const act=legal.filter(a=>!/^d\d/.test(a)).map(a=>btn('move'+a,text(a),a==='hu'?'gold':a==='pass'?'':'jade')).join('');
    const choice=selected>=0?h[selected]:undefined;
    let line=mine?(choosing?(draw?'摸到 '+name(draw.t):'碰后请出牌'):who[q.from]+(q.rob?' 补杠 ':' 打出 ')+name(q.t)):who[s.turn]+' 思考中';
    let info='点牌选中，再点一次打出';
    if(choosing&&choice!==undefined){
      const w=G.waits(G.view(s),choice);
      info=w.length?'听 '+w.map(x=>name(x.t)+'余'+x.left).join(' · '):'打出后暂未听牌';
      line='选中 '+name(choice);
    }else if(!mine)info='等候出牌 · 可查看明牌簿';
    else if(!choosing){
      const p=s.players[0];
      info=s.phase==='win'?'这张能成牌，过则放弃本次胡牌':G.snap(p)?'再碰即快照成牌':p.flowers.length<4?'碰后不足四硬花，需补花或做大胡':'碰后失去门清，留意牌型';
    }else if(legal.includes('hu'))info='已经成牌，可以自摸！';
    scene.innerHTML=`<section class="game">
      <div class="bar"><b>${r.name}　${s.round} / ${s.length} 局　${s.mult===2?'比下胡 ×2':s.bonus?'比下胡开':''}</b>
        <div>${btn('fast',fast?'快速':'常速')}${btn('details','明牌簿')}</div></div>
      <div class="felt"><div class="opponents">${[3,2,1].map(seat).join('')}</div>
      <div class="center"><div class="wall"><small>余 牌</small><strong>${s.wall.length}</strong></div>
      <div class="focus">${focus?tile(focus.t)+'<b>'+who[focus.from]+(q?.rob?' 补杠':' 打出')+'<br>'+name(focus.t)+'</b>':'<b>秦 淮 初 灯</b>'}</div>
      <div class="news">${s.log.slice(0,3).map(x=>'<div>'+who[x.seat]+'　'+x.msg+'</div>').join('')}</div></div>
      ${seat(0)}</div>
      <div class="commands"><div role="status"><b>${line}</b><small>${tip?tip+' · ':''}${info}</small></div>
      <div class="buttons">${btn('sort',ordered?'摸牌靠右':'理牌')}${btn('hint','提示','',!mine)}${act}${choosing?btn('discard','打出','gold',selected<0):''}</div></div>
      <div class="rack">${h.map((t,i)=>`<button aria-label="${name(t)}${selected===i?' 已选中':''}" data-do="pick${i}" class="piece ${selected===i?'selected':''} ${draw&&t===draw.t&&i===h.lastIndexOf(t)?'fresh':''}" ${choosing?'':'disabled'}>${tile(t)}<small>${name(t)}</small></button>`).join('')}</div>
      <div class="keys">← → 选牌　回车打出　空格过　H 提示　B 随手记</div>
      </section>`;
  }
  function ledger(){
    return state.ledger.map(x=>`<div class="entry"><span>${who[x.from]} → ${who[x.to]}　${x.why}</span><b>${x.amount}${x.amount<x.want?' / 应付 '+x.want:''}</b></div>`).join('')||'<small>暂无分数往来</small>';
  }
  function results(){
    screen='end';play(false);$('pause').hidden=true;$('home').hidden=false;
    const s=state,e=s.end,top=Math.max(...s.points),winners=who.filter((_,i)=>s.points[i]===top);
    const headline=!e.wins.length?'荒庄':e.wins.map(w=>who[w.seat]+' · '+events[w.event]).join('　');
    const cards=e.wins.map(w=>{
      const p=s.players[w.seat],other=['hit','rob'].includes(w.event);
      return `<section class="bill"><h3>${who[w.seat]}　${other?'接 '+who[w.source]+' 的 ':''}${name(w.t)||''}　${w.owner>=0?who[w.owner]+' 包牌':''}</h3>
      <div class="example">${G.sorted(p.hand).map(t=>tile(t)).join('')}${other?tile(w.t,'hot'):''}</div><div class="melds">${melds(p)}</div>
      <p>${w.rows.map(([k,v])=>k+' +'+v).join('　')}${w.factor>1?'　杠开 ×'+w.factor:''}</p>
      <small>硬花 · ${p.flowers.map(name).join(' ')||'无'}　软花 · ${w.soft.join('、')||'无'}</small>
      ${w.unit?'<h3>每份 '+w.unit+(s.mult===2?' × 比下胡 2 = '+w.unit*2:'')+' 分</h3>':''}</section>`;
    }).join('');
    scene.innerHTML=`<section class="sheet"><div class="kicker">${G.tables[s.mode].name}　◆　第 ${s.round} / ${s.length} 局</div><h2>${headline}</h2>
      <p>${e.over?(e.dry?'两家归零 · ':'')+(winners.length===4?'全桌平分':winners.join('、')+(winners.length>1?' 并列第一':' 胜出')):e.again?who[s.dealer]+' 连庄':'下一庄 · '+who[(s.dealer+1)%4]}${!e.over&&e.nextMult===2?'　下局翻倍':''}</p>
      <div class="scores">${G.seats.map(i=>`<div class="${s.points[i]===top?'lead':''}">${who[i]} <b>${signed(e.diff[i])}</b><small>累计 ${s.points[i]}</small></div>`).join('')}</div>
      <div class="foot">${btn('home','回菜单')}${e.over?btn('again','再来一桌','gold'):btn('movenext','下一局','gold')}</div>
      ${cards}<h3>本局分数往来</h3>${ledger()}
      ${s.length===8?'<details><summary>逐局分差 · 你 / 栖霞 / 白鹭 / 乌衣</summary>'+s.record.map((x,i)=>'<p>第 '+(i+1)+' 局　'+x.diff.map(signed).join('　')+'</p>').join('')+'</details>':''}
      </section>`;
    window.scrollTo(0,0);
  }
  function choose(i){
    if(!active||state.turn||state.phase!=='play')return;
    if(i===selected){step('d'+hand()[i]);return}
    selected=i;tip='';tone(870,.045);board();
  }
  function respond(a){
    if(a==='sound'){muted=!muted;unlock();tone();soundText();write(audioKey,muted?'off':'on');return}
    if(a==='help'){help();return}
    if(a==='home'){modal.close();menu();return}
    if(a==='close'){modal.close();if(screen==='play'){play(true);schedule()}return}
    if(a==='pause'){pause();return}
    if(a==='restart'||a.startsWith('start')){
      const n=a==='restart'?state.length:+a.slice(5);
      if(saves[n]&&!saves[n].end?.over)open('重新开桌？','<p>会替换'+(n===1?'单局':'八局')+'进度，包括已结算的局。</p>',btn('close','取消')+btn('new'+n,'确认重开','gold'));
      else reset(n);
      return;
    }
    if(a.startsWith('new')){reset(+a.slice(3));return}
    if(a==='again'){reset(state.length);return}
    if(a.startsWith('resume')){state=saves[+a.slice(6)];run();return}
    if(a.startsWith('mode')){mode=a.slice(4);menu();return}
    if(a==='bonus'){bonus=!bonus;menu();return}
    if(a==='movenext'){G.act(state,'next');save();run();return}
    if(!active)return;
    if(a==='details'){details();return}
    if(a==='fast'){fast=!fast;board();schedule();return}
    if(a==='sort'){ordered=!ordered;selected=-1;tip='';board();return}
    if(state.turn)return;
    if(a.startsWith('pick'))choose(+a.slice(4));
    if(a==='discard'&&selected>=0)step('d'+hand()[selected]);
    if(a.startsWith('move'))step(a.slice(4));
    if(a==='hint'){
      const move=G.suggest(G.view(state));
      if(/^d\d/.test(move)){selected=hand().lastIndexOf(+move.slice(1));tip='建议打出'}
      else tip='建议'+text(move);
      tone(720);board();
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-do]');
    if(b&&!b.disabled&&(!modal.open||modal.contains(b))){unlock();respond(b.dataset.do)}
  });
  window.addEventListener('keydown',e=>{
    if(!active||e.repeat||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
      e.target.closest?.('input,textarea,select,[contenteditable],#arcade-chat,dialog')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){pause();return}
    if(state.turn)return;
    if(e.target.closest?.('button,a')&&['Enter',' '].includes(e.key))return;
    if(e.code==='KeyH')respond('hint');
    else if(e.code==='Space'&&G.actions(state).includes('pass'))step('pass');
    else if(e.key==='Enter'&&selected>=0)respond('discard');
    else if(state.phase==='play'&&['ArrowLeft','ArrowRight'].includes(e.key)){
      const n=hand().length;
      selected=selected<0?(e.key==='ArrowRight'?0:n-1):(selected+n+(e.key==='ArrowRight'?1:-1))%n;
      tip='';board();
    }else return;
    e.preventDefault();
  });
  modal.addEventListener('cancel',e=>{e.preventDefault();if(screen!=='play')modal.close()});
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  soundText();menu();
})();
