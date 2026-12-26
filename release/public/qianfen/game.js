'use strict';
(()=>{
  const E=window.Qianfen, $=id=>document.getElementById(id), app=$('app');
  const key='qianfen.match.v1';
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>game);
  globalThis.ArcadeTable?.watch(()=>({state:game,engine:E,names:name,me:human()?game.turn:0,humans:game.people,
    scores:i=>'抓'+game.captures[i]+'分 炸'+signed(game.bombs[i])+'分',
    info:i=>game.target?'累计 '+game.scores[i]+' 分':''
  }));
  let game,table='quick',people=1,screen='menu',back='menu',returnTo='menu';
  let chosen=[],cycle=0,arrange=0,timer,fast=false,sound=true,audio,notice='';
  const faces=['头游','二游','末游'];
  const digits=['一','二','三'];
  const signed=n=>n>0?'+'+n:String(n);
  const cards=a=>a.map(E.label).join(' ');
  const name=i=>i>=game.people?['','阿舟','小满'][i]:game.people===1?'你':digits[i]+'号玩家';
  const who=i=>i>=game.people?'电脑':'玩家';
  const mode=n=>['','单人对电脑','双人同屏','三人同屏'][n];
  const race=g=>g.target?'千分赛':'单局';
  const btn=(a,s,cls='',disabled=false)=>`<button data-a="${a}" class="${cls}" ${disabled?'disabled':''}>${s}</button>`;
  const option=(a,s,on)=>`<button data-a="${a}" aria-pressed="${on}">${s}</button>`;
  function warn(msg) {
    $('warning').textContent=msg;
    $('warning').hidden=!msg;
  }
  try {
    const raw=localStorage.getItem(key);
    game=E.restore(raw);
    if(raw&&!game) warn('存档损坏，已忽略。可直接开新局。');
    if(game){table=game.table;people=game.people;}
    sound=localStorage.getItem('qianfen.sound')!=='off';
  } catch {warn('本地存储不可用，本次进度仅保留在当前页面。');}
  function persist(){
    try {localStorage.setItem(key,E.save(game));warn('');}
    catch {warn('无法保存，请勿刷新。本局仍可继续。');}
  }
  function ping(type) {
    if(!sound) return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended') audio.resume();
      const notes={pick:[493],play:[330,494],pass:[233],take:[440,660,880],boom:[147,220,294,440],win:[392,494,587,784,988],end:[440,392,330]}[type];
      notes.forEach((hz,i)=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),time=audio.currentTime+i*.085;
        osc.type=type==='boom'?'triangle':'sine';
        osc.frequency.value=hz;
        gain.gain.setValueAtTime(.0001,time);
        gain.gain.exponentialRampToValueAtTime(.095,time+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,time+(type==='pick'?.09:.38));
        osc.connect(gain).connect(audio.destination);
        osc.start(time);osc.stop(time+.4);
      });
    }catch{}
  }
  const desc=t=>`${t.packs} 副去王及 ${t.remove.join('、')}，每人 ${t.size} 张${t.bottom?'，留 6 张暗底':'，无底牌'}。头游 +${t.bonus}，末游 −${t.bonus}。`;
  const bonus=t=>`${t.minimum} 张起每家给 ${t.unit}，每多一张再给 ${t.unit}，${t.onWin?'收墩才记':'出炸就记'}。`;
  const brief=t=>`${desc(t)} 炸分${bonus(t)}${t.bridge?'去牌后跳缺相连':'按原点数连牌'}，${t.special?'可打五十K':'无五十K特牌'}。`;
  function menu(){
    const t=E.tables[table], active=game&&game.phase!=='over';
    return `<div class="lobby">
      <section class="setup">
        ${active?`<div class="resume">${btn('resume','继续对局　›','jade')} <span>${E.tables[game.table].name} · ${race(game)}<br>第 ${round()} 局 · ${mode(game.people)}</span></div>`:''}
        <div class="line"><strong>选张牌桌</strong><small>家庭自定桌规 · 地名仅作主题</small></div>
        <div class="options">${Object.entries(E.tables).map(([k,v])=>option('table-'+k,v.name,k===table)).join('')}</div>
        <p class="brief">${brief(t)}</p>
        <div class="options">${[1,2,3].map(n=>option('people-'+n,mode(n),n===people)).join('')}</div>
        <div class="row start">${btn('new-0','单局开打','gold')}${btn('new-1000','千分赛','jade')}</div>
        <small>单局比本局总分　·　千分赛累计到 1000 分　·　自动存档</small>
      </section></div>`;
  }
  const round=()=>game.history.length+(game.phase==='play'?1:0);
  const summary=()=>`${E.tables[game.table].name}　·　${race(game)}　第 ${round()} 局`;
  const panel=(title,body,foot)=>`<section class="panel"><div class="kicker">千 分　 /　 湘 水 夜 局</div><h2>${title}</h2>${body}<div class="row foot">${foot}</div></section>`;
  function help(){
    const t=E.tables[back==='menu'?table:game.table];
    return panel('千分 · 玩法',`<article>
      <h3>先学一手</h3>
      <p>轮到你时，点牌面逐张加选，选满再点归零。点下方数量一次选整组。也可点「提示」轮看组合，再点「出牌」。比如上家出一对 9，点两次 10 可以跟，也可过牌保住分牌。</p>
      <h3>抢先走，还是守大分？</h3>
      <p>三家各自为战。5 值 5 分，10 和 K 各值 10 分。每墩最后无人再压的玩家拿走桌上全部牌分并领出。过牌后若别人加压，轮回来还可跟。首局一号先出，之后头游先出。</p>
      <p>先出完为头游，仍能收下最后打的这一墩，若收下由下位有牌者接风。第二人走完立刻收墩结算。末游手中分牌和暗底分归头游，末游已抓的分保留。头游加分，末游等额扣分。</p>
      <h3>牌型与大小</h3>
      <p>不分花色，当前从小到大为 <b>${cards(t.ranks)}</b>。跟同型同张数，比最大点数。单、对、三张、顺子（至少五连）、连对（至少三对）、连三（至少两组）都能领。2 不入连牌。去掉 6、7 时 5 可直连 8。</p>
      <p>四张起为炸弹，能拆。炸弹压普通牌，先比张数再比点数。洞庭桌还可各取一张 5、10、K 合成五十K，压普通牌，只怕炸弹。炸分由另外两家各给一次，与牌分分开计算。</p>
      <h3>三桌均为自定规则</h3>
      ${Object.values(E.tables).map(x=>`<p><b>${x.name}${x===t?'（当前）':''}</b>　${brief(x)}</p>`).join('')}
      <p>地方细则未能核实，地名用于区分方案。仅供家庭娱乐。单局比总得分；千分赛每局结算后有人达到 1000 即结束，累计最高者胜。同分按最后一局游次。保存最近一场。</p>
      <h3>快捷键</h3>
      <p>H 提示　Enter 出牌　P 过牌　Esc 暂停　B 随手记。也可以用 Tab、空格操作按钮。多人同屏时先交给下一位再亮牌。</p>
      </article>`,btn('back','知道了','gold'));
  }
  function moveText(m) {
    if(m.n>5&&!m.power) return m.kind+' '+E.label(m.cards[0])+' 至 '+E.label(m.high)+' · '+m.n+' 张';
    return m.kind+' '+(m.kind==='炸弹'?E.label(m.high)+' × '+m.n:cards(m.cards));
  }
  function entry(e) {
    if(e.owner!=null) return `${name(e.owner)} 收墩 +${e.pot}${e.bomb?'　炸分 +'+e.bomb*2:''}`;
    return name(e.id)+'　'+(e.pass?'过牌':moveText(e.m)+(e.bomb?'　炸分 +'+2*e.bomb:'')+(e.place?' · '+faces[e.place-1]:''));
  }
  function ledger(){
    const g=game;
    return panel('本局牌谱',`<p>${summary()}</p><article class="ledger">${g.log.slice().reverse().map(e=>`<p class="${e.top?'won':''}"><small>第 ${e.trick} 墩</small>　${entry(e)}</p>`).join('')||'尚未出牌'}</article>`,btn('back','返回','gold'));
  }
  function seat(i) {
    const g=game,place=g.order.indexOf(i),last=g.log.findLast(e=>e.id===i&&e.trick===g.trick);
    const state=place>=0?faces[place]:i===g.turn?'出牌中':last?.pass?'已过':g.owner===i?'占先':who(i);
    return `<section class="seat ${i===g.turn?'current':''}">${i===(human()?g.turn:0)?'':window.SeatPlays?.(g,i,E,false)||''}<div><b>${name(i)}</b> <small>${state}</small></div>
      <strong>${g.hands[i].length} <small>张</small></strong>
      <div>抓 ${g.captures[i]}　炸 ${signed(g.bombs[i])}</div>
      ${g.target?`<div>累计 ${g.scores[i]}</div>`:''}</section>`;
  }
  const human=()=>game.turn<game.people;
  const playing=()=>screen==='play'&&human();
  function handArea(){
    const g=game,t=E.tables[g.table],id=human()?g.turn:0;
    if(g.people>1&&!human()) return '<div class="covered">手牌已盖好 · 等候电脑出牌</div>';
    const hand=g.hands[id];
    if(!hand.length) return `<div class="covered">你已拿下头游，等待结算　${btn('fast',fast?'正常速度':'加速观战')}</div>`;
    const freq=r=>hand.filter(x=>x===r).length;
    const ranks=t.ranks.filter(r=>freq(r));
    if(arrange===1) ranks.reverse();
    if(arrange===2) ranks.sort((a,b)=>freq(b)-freq(a)||a-b);
    return `<div class="line"><b>${name(id)}的手牌 · ${hand.length}</b><small>点牌逐张选 · 点数量全选</small>${btn('sort','理牌 · '+['升序','降序','张数'][arrange])}</div>
      <div class="hand">${ranks.map(r=>{
        const n=freq(r),c=chosen.filter(x=>x===r).length,p=E.points([r]);
        return `<div class="stack ${c?'up':''} ${p?'red':''}">
        <button class="face" data-a="pick-${r}" aria-label="${E.label(r)} 共${n}张 已选${c}张" ${human()?'':'disabled'}>
        ${window.SeatCard(E,r)}<span>${p?'◆ '+p:n>=4?'炸':''}</span>
        <i>${'●'.repeat(c)}${'·'.repeat(n-c)}</i></button>
        <button class="qty" data-a="all-${r}" aria-label="整组选择${E.label(r)}" ${human()?'':'disabled'}>${c?c+' / '+n:'× '+n}</button></div>`;
      }).join('')}</div>`;
  }
  function control(){
    const g=game,t=E.tables[g.table];
    const m=E.shape(chosen,t),ok=E.beats(m,g.top);
    let text;
    if(!human()) text=name(g.turn)+' 正在看牌…';
    else if(chosen.length) {
      const bomb=2*E.bombValue(m,t);
      const preview=bomb?(t.onWin?'收墩炸分 +':'出炸即得 +')+bomb:'带分 '+E.points(chosen);
      text=ok?'可出 · '+moveText(m)+'　'+preview:m?'压不住 · '+moveText(m):'尚未成型 · 已选 '+chosen.length+' 张';
      if(notice) text+='　'+notice;
    }
    else if(notice) text=notice;
    else if(!g.top) text='你领出 · 选手牌，或点提示试试';
    else {
      const legal=E.legal(g.hands[g.turn],t,g.top);
      const options=[...new Set(legal.map(m=>m.kind))].join('、');
      text=legal.length?'可跟 '+options+' · '+legal.length+' 种组合，也可过牌':'无牌可压，请点过牌';
    }
    return `<div class="message" role="status">${text}</div>
      <div class="row controls">${btn('clear','清空','',!chosen.length)}${btn('hint','提示','jade',!human())}${btn('pass','过牌','',!human()||!g.top)}${btn('play','出牌','gold',!human()||!ok)}</div>`;
  }
  function board(){
    const g=game,m=g.top;
    const prev=g.log.at(-1), t=E.tables[g.table];
    return `<section class="board">
      <div class="line"><span>${summary()}</span><div>${btn('fast',fast?'快速 ››':'常速')}${btn('ledger','牌谱')}</div></div>
      <div class="seats">${[0,1,2].map(seat).join('')}</div>
      <section class="felt"><div class="line"><span>第 ${g.trick} 墩</span><b>桌分　${g.pot}</b><span>5 · 10 · K</span></div>
        <div class="center">${m?`<strong>${name(g.owner)} · ${m.kind}　${m.n} 张</strong>
        <div class="played ${m.power===2?'explode':''}">${[...new Set(m.cards)].map(r=>`<span class="${E.points([r])?'red':''}">${window.SeatCard(E,r)}<small>×${m.cards.filter(x=>x===r).length}</small></span>`).join('')}</div>`:`<strong>${name(g.turn)}领出</strong><p>${g.last?'上墩　'+moveText(g.last.top):'5 算 5 分　·　10 和 K 各算 10 分'}</p>`}</div>
        <div class="latest">${prev?entry(prev):'头游 +'+t.bonus+'　·　'+t.minimum+' 张起计炸分　·　'+(t.onWin?'收墩才记':'出炸就记')}</div>
      </section>
      <div class="rack">${window.SeatPlays?.(g,human()?g.turn:0,E,true)||''}${handArea()}</div>
      ${control()}
    </section>`;
  }
  function results(){
    globalThis.ArcadeShowdown?.solo(game,E,name);
    const g=game,over=g.phase==='over',last=g.history.at(-1),winner=last.standings[0];
    const title=over?(g.people===1?(winner===0?'你赢了！':name(winner)+' 获胜'):(name(winner)+' 获胜')):'本局结算';
    return panel(title,`<p>${summary()}　·　${over?'最终':'累计'}排名　${last.standings.map(name).join(' › ')}</p>
       <table><caption>得分明细（单位：分）</caption><thead><tr><th>座位</th><th>抓分</th><th>尾底</th><th>炸分</th><th>名次</th><th>本局</th><th>累计</th></tr></thead><tbody>
       ${last.order.map((i,n)=>{
         const r=last.rows[i];
         return `<tr class="${i===winner?'won':''}"><th>${name(i)}<small>${faces[n]}</small></th><td>${r.caught}</td><td>${r.extra}</td><td>${signed(r.bomb)}</td><td>${signed(r.rank)}</td><td>${signed(r.gain)}</td><td>${r.total}</td></tr>`;
       }).join('')}</tbody></table>
       <p>末游余牌　${cards(g.hands[last.order[2]])}（${last.tail} 分）${g.bottom.length?'<br>暗底　'+cards(g.bottom)+'（'+last.bottom+' 分）':''}</p>
       <p>尾底合计 ${last.tail+last.bottom} 分归头游。累计同分看本局游次。</p>
       ${g.history.length>1?`<details><summary>逐局积分 · ${[0,1,2].map(name).join(' / ')}</summary>${g.history.map((h,n)=>`<p>第 ${n+1} 局　${h.rows.map(r=>signed(r.gain)).join('　/　')}</p>`).join('')}</details>`:''}`,
       btn('menu','选桌')+btn('ledger','牌谱')+(over?btn('restart','再来一场','gold'):btn('next','下一局','gold')));
  }
  function content(){
    switch(screen){
      case 'menu':return menu();
      case 'help':return help();
      case 'ledger':return ledger();
      case 'play':return board();
      case 'result':return results();
      case 'pause':return panel('已暂停',`<p>${summary()}　·　${mode(game.people)}</p><p>已盖住手牌。点继续后才会恢复出牌。</p>`,
        btn('menu','返回选桌')+btn('restart','重新开局')+btn('resume','继续游戏','gold'));
      case 'handoff':return panel('请交给'+name(game.turn),`<p>${summary()}</p><p>确认只有自己能看到手牌后再揭开。</p>`,btn('reveal','查看手牌','gold'));
      case 'confirm':return panel('重新开局？','<p>这会替换当前存档，原有进度和累计分数将清空。</p>',btn('cancel','取消')+btn('confirm','确认重开','gold'));
    }
  }
  function draw(){
    clearTimeout(timer);
    $('sound').textContent=sound?'音效开':'音效关';
    $('help').hidden=['help','ledger','confirm'].includes(screen);
    $('pause').hidden=!['play','handoff'].includes(screen);
    window.ArcadeSolo?.active(screen==='play');
    const focus=document.activeElement,inside=app.contains(focus)&&focus.matches(':focus-visible');
    const changed=app.dataset.page!==screen;
    const serial=game?.actions.length;
    app.classList.toggle('steady',!changed&&app.dataset.serial===String(serial));
    app.dataset.serial=String(serial);
    app.dataset.page=screen;
    app.innerHTML=content();
    if(screen==='help')window.ArcadeSolo?.guide?.('#app .panel>h2');
    if(changed) window.scrollTo(0,0);
    if(inside&&!changed) [...app.querySelectorAll('button')].find(b=>b.dataset.a===focus.dataset.a)?.focus({preventScroll:true});
    if(screen==='play'&&!human()) timer=setTimeout(()=>{
      if(screen==='play'&&!human()) move(E.choose(E.view(game)));
    },fast?220:850);
  }
  function enter(){
    screen=game.phase!=='play'?'result':game.people>1&&human()?'handoff':'play';
    if(document.hidden&&screen==='play') screen='pause';
    draw();
  }
  function resetPick(){
    chosen=[];cycle=0;notice='';
  }
  function move(a){
    const g=game,prior=g.trick;
    E.act(g,a);
    resetPick();
    ping(g.phase!=='play'?(g.history.at(-1).standings[0]===0?'win':'end'):g.trick!==prior?'take':!a.length?'pass':g.top.power===2?'boom':'play');
    persist();enter();
  }
  function pause(){
    if(screen==='play'||screen==='handoff') {screen='pause';draw();}
    else if(['help','ledger'].includes(screen)&&['play','handoff'].includes(back)) back='pause';
  }
  let pending;
  function begin(){
    game=E.start(pending.table,pending.target,undefined,pending.people);
    people=game.people;table=game.table;
    resetPick();fast=false;
    ping('take');persist();enter();
  }
  // The shared table guards the live board. These screens replace it entirely.
  function askLeave(exit){
    if(document.querySelector('#arc-table-leave')) return;
    const dialog=document.createElement('dialog');
    dialog.id='arc-table-leave';
    dialog.setAttribute('aria-labelledby','qf-leave-title');
    dialog.innerHTML='<h2 id="qf-leave-title">离开牌桌？</h2><p>本局尚未结束。离开后，未保存的操作可能丢失。</p><div><button autofocus>取消</button><button>确认离开</button></div>';
    const [cancel,ok]=dialog.querySelectorAll('button');
    cancel.onclick=()=>dialog.close();
    ok.onclick=()=>{dialog.close();exit();};
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  }
  function action(code){
    const [a,v]=code.split('-'),n=Number(v);
    if(a==='sound'){
      sound=!sound;
      try{localStorage.setItem('qianfen.sound',sound?'on':'off');}catch{warn('音效偏好仅本次有效');}
      $('sound').textContent=sound?'音效开':'音效关';
      ping('pick');return;
    }
    if(a==='pause') return pause();
    if(a==='help'||a==='ledger'){
      if(['help','ledger','confirm'].includes(screen)) return;
      back=screen;screen=a;
    }
    else if(a==='back'){
      const from=screen;
      screen=back;draw();
      if(from==='help') $('help').focus?.({preventScroll:true});
      return;
    }
    else if(a==='table') table=v;
    else if(a==='people') people=n;
    else if(a==='new'||a==='restart'){
      pending=a==='new'?{target:n,table,people}:{target:game.target,table:game.table,people:game.people};
      if(!game||game.phase==='over') return begin();
      returnTo=screen;screen='confirm';
    }
    else if(a==='confirm') return begin();
    else if(a==='cancel') screen=returnTo;
    else if(a==='resume') return enter();
    else if(a==='menu'){
      if(screen==='pause') return askLeave(()=>{resetPick();screen='menu';draw();});
      resetPick();screen='menu';
    }
    else if(a==='reveal') screen='play';
    else if(a==='next'){E.next(game);resetPick();persist();ping('take');return enter();}
    else if(a==='fast') fast=!fast;
    else if(a==='sort') arrange=(arrange+1)%3;
    else if(playing()){
      const g=game,t=E.tables[g.table];
      if(a==='pick'||a==='all'){
        const max=g.hands[g.turn].filter(x=>x===n).length;
        const have=chosen.filter(x=>x===n).length;
        chosen=chosen.filter(x=>x!==n);
        const size=have===max?0:a==='all'?max:have+1;
        chosen.push(...Array(size).fill(n));chosen.sort((x,y)=>x-y);
        cycle=0;notice='';ping('pick');
      } else if(a==='hint'){
        const choices=E.ranked(E.view(g));
        if(!choices.length){resetPick();notice='没有更大的牌，点过牌';}
        else {
          const i=cycle++%choices.length;
          chosen=choices[i].cards.slice();
          notice='提示 '+(i+1)+' / '+choices.length;
        }
        ping('pick');
      } else if(a==='clear') resetPick();
      else if(a==='pass'){
        if(g.top) return move([]);
        notice='领出时不能过牌';
      }
      else if(a==='play'){
        if(E.beats(E.shape(chosen,t),g.top)) return move(chosen);
        notice='请先选合法组合';
      }
    }
    draw();
  }
  for(const el of [app,document.querySelector('header')]) el.addEventListener('click',e=>{
    if(el!==app&&['pause','handoff','ledger'].includes(screen==='confirm'?returnTo:screen)&&
       game?.phase==='play'&&!e.defaultPrevented&&e.button===0&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey){
      const link=e.target.closest('a[href="./"]');
      if(link){
        e.preventDefault();
        return askLeave(()=>location.assign(link.href));
      }
    }
    const b=e.target.closest('button[data-a]');
    if(b&&!b.disabled) action(b.dataset.a);
  });
  window.addEventListener('keydown',e=>{
    if(screen!=='play'||e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.metaKey||e.ctrlKey||
      e.target.closest?.('#arcade-chat,textarea,select,input,[contenteditable],dialog')||document.querySelector('dialog[open]')) return;
    if(e.code==='Enter'&&e.target.closest?.('button,a')) return;
    const a={Escape:'pause',KeyH:'hint',KeyP:'pass',Enter:'play'}[e.code];
    if(a&&(a==='pause'||human())){
      e.preventDefault();action(a);
    }
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  draw();
})();
