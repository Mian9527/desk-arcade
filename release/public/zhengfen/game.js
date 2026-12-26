'use strict';
(() => {
  const E=window.Zhengfen, $=id=>document.getElementById(id);
  const app=$('app'), sheet=$('sheet');
  const key='zhengfen.match.v1', settings='zhengfen.audio';
  const seats=['你','青枫','小棠','云生','阿竹','南乔'];
  const name=i=>humans===2 && i<2 ? ['玩家一','玩家二'][i] : seats[i];
  const btn=(act,text,cls='',arg='',disabled=false)=>`<button class="${cls}" data-act="${act}" data-arg="${arg}" ${disabled?'disabled':''}>${text}</button>`;
  const row=(act,opts,current)=>`<div class="pick">${opts.map(([v,t])=>btn(act,t,v===current?'on':'',v)).join('')}</div>`;
  const mode=t=>t?t+' 分赛':'单局';
  const title=s=>E.tables[s.table][0]+'　·　'+s.count+' 人　·　'+mode(s.target);
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:name,me:s.turn<humans?s.turn:0,humans,
    scores:s.taken.map(E.sum),scoreUnit:'分',
    info:i=>s.target?'累计 '+s.totals[i]+' 分':''
  }));
  let s=null, humans=1, count=3, target=0, table='classic', local=1;
  let screen='menu',timer,selected=[],hints=[],hint=-1,sort=0,focus=0,privateSeat=-1;
  let audio,sound=true,fast=false;
  function storageError(){ $('storage').textContent='本机存储不可用，进度仅在本页保留'; }
  try {
    sound=localStorage.getItem(settings)!=='off';
    const raw=localStorage.getItem(key);
    if(raw) {
      const data=JSON.parse(raw);
      if(![1,2].includes(data.humans) || !(s=E.restore(data.match))) throw Error();
      humans=data.humans;
      ({count,target,table}=s);
      local=humans;
    }
  } catch(e) {
    if(e.name==='SecurityError') storageError();
    else $('storage').textContent='存档损坏，已忽略，可重新开局';
  }
  function persist(){
    try {
      localStorage.setItem(key,JSON.stringify({humans,match:E.save(s)}));
      $('storage').textContent='';
    } catch { storageError(); }
  }
  function ping(notes=[400],duration=.09){
    if(!sound) return;
    try {
      audio ||= new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((n,i)=>{
        const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+i*.075;
        o.type='sine'; o.frequency.value=n;
        g.gain.setValueAtTime(.001,at);
        g.gain.exponentialRampToValueAtTime(.09,at+.009);
        g.gain.exponentialRampToValueAtTime(.001,at+duration);
        o.connect(g).connect(audio.destination); o.start(at); o.stop(at+duration);
      });
    } catch {}
  }
  function setScreen(next) {
    clearTimeout(timer);
    screen=next;
    $('pause').hidden=screen!=='play';
    if(screen==='play') window.ArcadeSolo?.active(true);
    else window.ArcadeSolo?.active(false);
    document.body.dataset.screen=screen;
  }
  function menu(){
    setScreen('menu');
    const saved=s && s.phase!=='over';
    const intro='先走一步，尽收尾家分。';
    app.innerHTML=`<section class="lobby">
      <div class="poster"><div><small>山 海 快 车　·　零 九 二</small><h1>争分</h1><p>${intro}</p></div></div>
      <div class="ticket">
        <small class="intro">${intro}</small>
        <div class="line"><h2>选张牌桌</h2><small>家庭积分</small></div>
        ${row('table',[['classic','传统争分'],['draw','补牌桌'],['keep','留分桌']],table)}
        <p class="description">${table!=='classic'?'<b>自定桌规</b>　':''}${E.tables[table][1]}</p>
        <div class="line"><b>总人数</b><small>${local} 位玩家 ＋ ${count-local} 位电脑</small></div>
        ${row('count',[3,4,5,6].map(n=>[n,n+' 人']),count)}
        ${row('local',[[1,'单人对电脑'],[2,'双人同屏']],local)}
        <div class="line"><b>赛程</b><small>每步自动保存</small></div>
        ${row('target',[[0,'单局'],[500,'500 分赛'],[1000,'1000 分赛']],target)}
        ${saved?btn('resume','继续对局 · 第 '+s.round+' 局','primary wide')+'<small class="resume">'+title(s)+' · '+humans+' 位玩家</small>':''}
        ${btn('start',saved?'另开新局':'开始争分',(saved?'':'primary ')+'wide')}
        ${s?.phase==='over'?btn('resume','回看上局结算','link wide'):''}
      </div></section>`;
  }
  function popup(kind,heading,body,footer) {
    sheet.dataset.panel=kind;
    sheet.innerHTML=`<h2 id="caption">${heading}</h2><div class="inside">${body}</div><footer>${footer}</footer>`;
    sheet.showModal();
    sheet.querySelector('.inside').scrollTop=0;
  }
  function close(){ if(sheet.open) sheet.close(); }
  function help() {
    pause();
    popup('help','上车指南',`
      <h3>收分比先走更重要</h3>
      <p>每副共 100 分。每张 <b>5 值 5 分</b>，<b>10 和 K 各值 10 分</b>。领出任一合法组合，其他人轮流压过或跳过。所有对手连续跳过，最后出牌者收走整墩分，再领新墩。有人出更大的牌后，跳过的人可再接。</p>
      <h3>怎么压过上家？</h3>
      <p>普通牌要同型且更大，花色不分高低。3 最小，依次到 K、A、2、小王、大王。单张、对子、三张、四张各算一型。普通四张不能跨型。</p>
      <p><b>连对、连三、连四</b> 各至少连续三组。<b>同花顺</b> 至少五张同花。都可以到 2，不能绕回 3。先比最高点，相同才比长短。比如 44556677 能压 556677，667788 也能压前两者。</p>
      <p><b>三带二</b> 只比三张。可带一对、同花相邻两张、一张 3 加任意牌，或两张分牌。例如 888＋5K。双王单出分大小，组普通牌可补缺，本身不计分。双王成对按对 2。多解自动优先同花顺，再按最高点，跟牌先满足同型。</p>
      <p><b>特牌</b> 可压任何普通型。杂花 5＋10＋K ＜ 同花 5＋10＋K ＜ 四张真 2。必须用真牌，相同等级不能互压。</p>
      <h3>开局与收尾</h3>
      <p>3 至 6 人各自计分，按座号递增循环。首局红桃 3 的持有者先领，不必出它，若在牌库则首摸者领。下局由头家先摸先领。走完跳过，若收墩者走完由下一位领。只剩一家时仍可反压一次，仍算末家。结算按分数定胜负，同分并列，分赛有人达标后比总分。</p>
      ${Object.values(E.tables).map(([a,b])=>'<p><b>'+a+'</b>　'+b+'</p>').join('')}
      <p>补牌桌每墩从赢家开始按座次各摸一张，摸完即止。临时空手也补，补后仍空手才按出完顺序排位。</p>
      <h3>试一手</h3><p>点牌抬起，再点取消。提示可轮换推荐组合，不会代出。比如桌面是对 6，选两张 7 再出牌。手里若有五十K，也能直接争这墩。没分的墩可以先留王。</p>
      <p>方向键左右移牌，↑ 或空格选牌，↓ 清空，H 提示，回车出牌，P 跳过，Esc 暂停。B 打开随手记。暂停和切到后台都需手动返回。</p>
      <small>传统桌参考 Pagat《Zheng Fen》。另两桌为自定玩法，不代表地方标准。</small>`,
      btn('close','知道了','primary'));
    window.ArcadeSolo?.guide?.('#caption');
  }
  function start(){
    close(); humans=local;
    s=E.newGame({count,target,table}); persist();
    privateSeat=-1; sort=0; ping([392,523,659],.18); advance();
  }
  function pause() {
    if(screen!=='play') return;
    setScreen('paused');
    privateSeat=-1;
    app.innerHTML=`<section class="stop"><small>${title(s)}</small><h2>中途停靠</h2>
    <p>第 ${s.round} 局 · 第 ${s.trick} 墩</p>
    ${btn('resume','继续游戏','primary wide')}${btn('restart','重新开局','wide')}${btn('menu','返回选桌','wide')}</section>`;
  }
  function confirmStart(reset) {
    if(reset) {
      pause();
      ({count,target,table}=s); local=humans;
    }
    popup('reset','重新开局？','<p>新牌局将替换原存档，当前累计分也会清零。</p>',btn('close','取消')+btn('confirm','确认开局','primary'));
  }
  const signs=['♠','♥','♣','♦'];
  const mark=c=>c>=52?'✦':signs[E.suit(c)];
  const short=c=>c>=52?E.ranks[E.rank(c)]:mark(c)+E.ranks[E.rank(c)];
  function card(c,hand=false) {
    const red=c%2;
    const cls='card'+(red?' red':'')+(E.value(c)?' point':'');
    const inside=window.SeatCard(E,c)+(E.value(c)?'<small>+'+E.value(c)+'</small>':'');
    return hand ? `<button class="${cls}" data-act="card" data-arg="${c}" aria-label="${short(c)}" aria-pressed="false">${inside}</button>` :
      `<span class="${cls}" aria-label="${short(c)}">${inside}</span>`;
  }
  function person(i) {
    const n=s.hands[i].length, order=s.order.indexOf(i);
    const state=!n ? (s.stock.length?'待补':order===0?'头家':'第 '+(order+1)+' 位') :
      s.turn===i?'出牌中':s.passed.includes(i)?'已过':s.owner===i?'压桌':n+' 张';
    return `<div class="seat ${s.turn===i?'turn':''}">${i===(s.turn<humans?s.turn:0)?'':window.SeatPlays?.(s,i,E,false)||''}<span class="seal">${i+1}</span>
      <div><b>${name(i)}</b><small>${state}${n && state!==n+' 张'?' · '+n+'张':''}</small></div>
      <strong>${E.sum(s.taken[i])}<small>${s.target?'总 '+s.totals[i]:'分'}</small></strong></div>`;
  }
  function describe(e) {
    if(e.draw) return name(e.who)+' 收墩 ＋'+e.points+(e.draw.length?' · 补 '+e.draw.length+' 张':'');
    return name(e.who)+(e.move?' 出 '+E.label(e.move):' 跳过');
  }
  function review(){
    pause();
    popup('log','第 '+s.round+' 局 · 牌谱',s.log.slice().reverse().map(e=>`<p><small>第 ${e.trick} 墩</small>　<b>${describe(e)}</b><br>${e.cards.map(short).join(' ')}
    ${e.draw?.length?'<br>补牌顺序　'+e.draw.map(name).join(' → '):''}</p>`).join('') || '<p>本局尚未出牌。</p>',
      btn('close','关闭','primary'));
  }

  function drawBoard(){
    const user=s.turn<humans, seat=user?s.turn:0;
    const h=humans===2&&!user ? [] : s.hands[seat].slice();
    const byRank=(a,b)=>a-b;
    const bySuit=(a,b)=> (a>=52||b>=52)?a-b:E.suit(a)-E.suit(b)||a-b;
    const byGroup=(a,b)=> h.filter(c=>E.rank(c)===E.rank(b)).length-h.filter(c=>E.rank(c)===E.rank(a)).length||a-b;
    h.sort([byRank,bySuit,byGroup][sort]);
    const top=s.top, last=s.log.at(-1);
    const info=s.stock.length?'余牌 '+s.stock.length+' 张':s.order.length?'头家 '+name(s.order[0]):'共 100 分';
    const newly=s.last?.trick===s.trick-1 && s.last.draw.includes(seat) && h.includes(s.hands[seat].at(-1)) &&
      !s.log.slice(s.log.indexOf(s.last)+1).some(e=>e.who===seat);
    app.innerHTML=`<section class="board">
      <div class="rail"><span>${E.tables[s.table][0]} · ${mode(s.target)} <b>第 ${s.round} 局</b></span>
        <div>${btn('speed',fast?'快放中':'常速','mini')}${btn('review','牌谱','mini')}</div></div>
      <div class="seats n${s.count}">${s.hands.map((_,i)=>person(i)).join('')}</div>
      <div class="felt">
        <div class="meter">第 ${s.trick} 墩 · <b>本墩 ${E.sum(s.pot)} 分</b> · ${info}</div>
        <p>${top?name(s.owner)+' · '+E.label(top):name(s.turn)+'领出'}</p>
        <div class="ribbon" role="status">${last?.draw?describe(last)+' · ':''}${user?'请出牌':name(s.turn)+' 思考中'}${!s.stock.length && s.order.length===s.count-1?' · 最后反压':''}</div>
      </div>
      <div class="dock">
        <div class="line">${window.SeatPlays?.(s,seat,E,true)||''}<b>${humans===2&&!user?'同屏隐牌':name(seat)+'的手牌 · '+h.length}${newly?'　新摸 '+short(s.hands[seat].at(-1)):''}</b>
        <span class="tip">5 ＋5　10 / K ＋10</span>
        ${btn('sort','理牌 · '+['点数','花色','组数'][sort],'mini','',!h.length)}</div>
        <div class="hand ${h.length>12?'many':''} ${h.length>18?'huge':''}">
          ${h.map(c=>card(c,true)).join('') || '<span>'+(humans===2?'手牌已遮挡':s.stock.length?'等待补牌':'已走完，等待结算')+'</span>'}
        </div>
        <div class="feedback" id="feedback" aria-live="polite"></div>
        <div class="actions">${btn('hint','提示','','',!user||!hints.length)}${btn('clear','清空','','',!user)}${btn('pass','跳过','','',!user||!top)}${btn('play','出牌','primary','',true)}</div>
      </div></section>`;
    updateHand();
  }
  function updateHand() {
    const user=s.turn<humans;
    const buttons=app.querySelectorAll('.hand button');
    focus=Math.max(0,Math.min(focus,buttons.length-1));
    buttons.forEach((b,i)=>{
      b.disabled=!user;
      b.setAttribute('aria-pressed',String(selected.includes(+b.dataset.arg)));
      b.classList.toggle('cursor',user && i===focus);
    });
    const move=user && E.resolve(s.hands[s.turn],selected,s.top);
    app.querySelector('[data-act="play"]').disabled=!move;
    app.querySelector('[data-act="clear"]').disabled=!selected.length;
    $('feedback').textContent=!user?'等待电脑出牌…':move?
      (hint>=0?'提示 '+(hint+1)+'/'+hints.length+'　':'')+E.label(move)+'　·　含 '+E.sum(selected)+' 分':
      selected.length?(E.resolve(s.hands[s.turn],selected,null)?'须同型更大，或用更强的特牌':'还没组成牌型，可再选牌或点提示'):
      !s.top?'点选手牌自由领出，或按 H 看提示':!hints.length?'没有可压的牌，请跳过':
      '跟更大的'+s.top.kind+'或特牌，也可跳过';
  }
  function toggle(c){
    const i=selected.indexOf(c);
    if(i<0) selected.push(c); else selected.splice(i,1);
    hint=-1; ping([i<0?540:330]); updateHand();
  }
  function take(cards) {
    if(screen!=='play') return;
    const trick=s.trick;
    if(!E.play(s,cards)) return;
    persist();
    if(s.phase!=='play') ping([392,494,587,784],.25);
    else if(s.trick!==trick) ping(s.last.points?[523,659,880]:[392,523],.16);
    else ping(cards.length?[330,440]:[200]);
    advance();
  }
  function advance(){
    selected=[]; hint=-1; focus=0;
    if(s.phase!=='play') return result();
    const user=s.turn<humans;
    if(humans===2 && user && s.turn!==privateSeat) {
      setScreen('handoff');
      app.innerHTML=`<section class="stop"><small>双人同屏 · 第 ${s.round} 局</small><h2>请交给${name(s.turn)}</h2>
        <p>其他玩家移开视线后，再展示手牌。</p>${btn('show','查看手牌','wide primary')}${btn('menu','返回选桌','wide')}</section>`;
      return;
    }
    setScreen('play');
    hints=user?E.choices(E.view(s)):[];
    drawBoard();
    if(!user) timer=setTimeout(()=>take(E.decide(E.view(s))),fast?225:humans===1 && !s.hands[0].length && !s.stock.length?320:790);
  }
  function result(){
    globalThis.ArcadeShowdown?.solo(s,E,name);
    setScreen('result');
    const {raw,score,winners,transfer,left}=s.result;
    const first=s.order[0], last=s.order.at(-1), done=s.phase==='over';
    const heading=done?winners.map(name).join('、')+(winners.length>1?'并列获胜':winners[0]===0 && humans===1?'赢了！':'获胜'):'第 '+s.round+' 局结算';
    app.innerHTML=`<section class="summary">
      <small>${title(s)} · 第 ${s.round} 局</small><h2>${heading}</h2>
      <p>按走牌顺序排列　·　本局共 100 分</p>
      <table><thead><tr><th>座位</th><th>墩分</th><th>收尾</th><th>本局</th><th>累计</th></tr></thead>
      <tbody>${s.order.map(i=>`<tr class="${winners.includes(i)?'winning':''}"><th>${name(i)}${i===first?' · 头':i===last?' · 末':''}</th>
      <td>${raw[i]}</td><td>${i===first?'+'+(transfer+left):i===last&&transfer?'−'+transfer:'—'}</td><td>${score[i]}</td><td>${s.totals[i]}</td></tr>`).join('')}</tbody></table>
      <p>末家${name(last)}向头家${name(first)}交出余牌 ${left} 分${s.table==='keep'?'，保留已收墩分。':'和已收墩分 '+transfer+' 分。'}</p>
      <small>末家余牌　${s.hands[last].map(short).join(' ')||'无'}　·　末墩${name(s.last.who)}收 ${s.last.points} 分</small>
      <details><summary>查看各家收进的分牌</summary>${s.order.map(i=>'<p>'+name(i)+'　'+(s.taken[i].filter(E.value).map(short).join(' ')||'无')+'</p>').join('')}</details>
      <div class="actions">${btn('review','牌谱')}${btn('menu','返回选桌')}${btn(done?'again':'next',done?'再来一局':'下一局','primary')}</div>
    </section>`;
  }
  $('sound').textContent=sound?'音效开':'音效关';
  function act(a,arg){
    if(a==='sound'){
      sound=!sound; $('sound').textContent=sound?'音效开':'音效关';
      try{localStorage.setItem(settings,sound?'on':'off');}catch{storageError();}
      ping([659]); return;
    }
    if(a==='help') return help();
    if(a==='close') return close();
    if(a==='leave' && sheet.open && sheet.dataset.panel==='leave')
      return location.assign(document.querySelector('header > a[href="./"]').href);
    if(a==='confirm') return start();
    if(a==='review') return review();
    if(a==='menu') return menu();
    if(a==='pause') return pause();
    if(a==='restart') return confirmStart(true);
    if(a==='resume'){ privateSeat=-1; ping(); return advance(); }
    if(a==='show'){ privateSeat=s.turn; return advance(); }
    if(a==='next' && E.nextRound(s)){ persist(); privateSeat=-1; return advance(); }
    if(a==='again'){ ({count,target,table}=s); local=humans; return start(); }
    if(screen==='menu'){
      if(a==='start') return s && s.phase!=='over'?confirmStart(false):start();
      if(a==='target') target=+arg;
      if(a==='local') local=+arg;
      if(a==='count') count=+arg;
      if(a==='table') table=arg;
      ping(); return menu();
    }
    if(screen!=='play') return;
    if(a==='speed'){ fast=!fast; app.querySelector('[data-act="speed"]').textContent=fast?'快放中':'常速'; return; }
    if(a==='sort'){ sort=(sort+1)%3; return drawBoard(); }
    if(s.turn>=humans) return;
    if(a==='card') toggle(+arg);
    if(a==='clear'){ selected=[]; hint=-1; updateHand(); }
    if(a==='hint' && hints.length) {
      hint=(hint+1)%hints.length;
      selected=hints[hint].cards.slice(); ping([523,659]); updateHand();
    }
    if(a==='pass' && s.top) take([]);
    if(a==='play' && selected.length) take(selected);
  }
  document.addEventListener('click',e=>{
    // The shared exit guard only runs while the table itself is mounted.
    if((screen==='handoff'||screen==='paused') && !e.defaultPrevented && e.button===0 &&
      !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.target.closest('header > a[href="./"]')){
      e.preventDefault();
      if(!sheet.open) popup('leave','离开牌桌？','<p>本局尚未结束。返回上一级会离开牌桌，之后可从已保存的进度继续。</p>',
        btn('close','取消')+btn('leave','确认离开','primary'));
      return;
    }
    const b=e.target.closest('button[data-act]');
    if(!b || b.disabled || (sheet.open && !sheet.contains(b))) return;
    if(b.dataset.act==='card') focus=[...app.querySelectorAll('.hand button')].indexOf(b);
    if(e.detail) b.blur();
    act(b.dataset.act,b.dataset.arg);
  });
  window.addEventListener('keydown',e=>{
    if(screen!=='play' || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
      e.repeat || document.querySelector('dialog[open]') ||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],a,button,[role="dialog"]')) return;
    const a={Escape:'pause',KeyH:'hint',KeyP:'pass',Enter:'play',ArrowDown:'clear'}[e.code];
    if(a){ e.preventDefault(); act(a); return; }
    if(s.turn>=humans || !['ArrowLeft','ArrowRight','ArrowUp','Space'].includes(e.code)) return;
    e.preventDefault();
    const cards=app.querySelectorAll('.hand button');
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      focus=(focus+cards.length+(e.code==='ArrowLeft'?-1:1))%cards.length; updateHand();
    } else toggle(+cards[focus].dataset.arg);
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
  menu();
})();
