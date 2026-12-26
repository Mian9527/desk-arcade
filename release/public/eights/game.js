'use strict';
(() => {
  const E = window.Eights, $ = id => document.getElementById(id);
  const app = $('app'), sheet = $('sheet');
  const symbols = ['♠','♥','♣','♦'], colors = ['黑桃','红桃','梅花','方块'];
  const ranks = ['','A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const rivals = [
    ['赤狐','抢分','先甩大牌，对手快赢时急于甩掉 8。'],
    ['棕熊','连牌','偏爱能接上下一张的花色，舍不得用 8。'],
    ['白鸮','封锁','观察下家摸过的花色，专挑弱点出牌。']
  ];
  const mode = g => g ? '百积分赛' : '一手快局';
  const label = c => colors[E.suit(c)] + ranks[E.rank(c)];
  const short = c => symbols[E.suit(c)] + ranks[E.rank(c)];
  const info = i => rivals[(s.style+i-1)%3];
  const name = i => i ? info(i)[0] : '你';
  const button = (act, title, cls='', val='') =>
    '<button data-act="'+act+'" class="'+cls+'" data-val="'+val+'">'+title+'</button>';
  const badge = '<img class="badge" src="wing.svg" alt="">';
  globalThis.window?.ArcadeSolo?.track?.('table',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:name}));
  let s, screen, modal='', timer, pending, focusCard, drawCard, advice, audio;
  let fromPause;
  let n=3, style=0, goal=0, speed=1;
  const saves = window.EightsStore(E,()=>localStorage,warn);
  const {read,write}=saves;
  function warn(t) {
    $('warning').hidden=false;
    $('warning').textContent=t;
  }
  if (read('last')==='100') goal=100;
  function defaults() {
    const saved=saves.get(goal);
    if (saved) { n=saved.n; style=saved.style; }
  }
  defaults();
  let sound=read('sound')!=='0';
  function soundLabel() { $('sound').textContent=sound?'音效开':'音效关'; }
  soundLabel();
  function unlock() {
    if (!sound) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
    } catch { sound=false; soundLabel(); }
  }
  function tone(notes, length=.12) {
    if (!audio || !sound || audio.state!=='running') return;
    notes.forEach((freq,i)=>{
      const t=audio.currentTime+i*.082, voice=audio.createOscillator(), gain=audio.createGain();
      voice.type='triangle';
      voice.frequency.setValueAtTime(freq,t);
      voice.frequency.exponentialRampToValueAtTime(freq*.94,t+length);
      gain.gain.setValueAtTime(.001,t);
      gain.gain.linearRampToValueAtTime(.085,t+.008);
      gain.gain.exponentialRampToValueAtTime(.001,t+length);
      voice.connect(gain).connect(audio.destination);
      voice.start(t); voice.stop(t+length+.01);
    });
  }

  // Flight crew portraits, drawn at the same scale as the hand counter.
  function portrait(i) {
    const k=(s.style+i-1)%3;
    const head=[
      '<path fill="#f97938" d="M9 19l23 10 14-3 23-7-7 23 5 10-27 18L9 51l6-10Z"/><path fill="#ffedbd" d="M9 51q11-13 30 3 17-16 28-2L40 70Z"/>',
      '<g fill="#b97146"><circle cx="14" cy="26" r="11"/><circle cx="64" cy="26" r="11"/><rect x="10" y="21" width="58" height="48" rx="22"/></g><ellipse cx="39" cy="55" rx="17" ry="12" fill="#ffdb9e"/>',
      '<path fill="#d8ebdf" d="M10 16l29 14 28-14-2 34q-2 18-26 22Q9 68 11 50Z"/><g fill="#fff8db"><circle cx="26" cy="44" r="16"/><circle cx="52" cy="44" r="16"/></g>'
    ][k];
    return '<svg class="pilot" viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="38" fill="#ffcc67"/><path d="M15 69l24-19 24 19q-24 16-48 0" fill="#e44a37"/>'+head+
      '<g fill="#11344a"><circle cx="26" cy="44" r="4"/><circle cx="52" cy="44" r="4"/><path d="M33 52q6-5 12 0l-6 7Z" fill="'+(k===2?'#ec7738':'#11344a')+'"/><path d="M16 28Q8 8 39 8t23 20z"/><path d="M16 25h46Q39 41 16 25"/></g><path fill="#ffde73" d="M16 21h46v4H16zm15-8h16l-8 7Z"/></svg>';
  }

  function face(c) {
    return '<span class="face '+(E.suit(c)%2?'red ':'')+(E.rank(c)===8?'wild':'')+'">'+window.SeatCard(E,c)+'</span>';
  }

  function active(on) {
    clearTimeout(timer);
    window.ArcadeSolo?.active(on);
    $('pause').hidden=screen!=='live';
  }
  function hide() {
    modal='';
    if (sheet.open) sheet.close();
  }
  function show(kind,title,body) {
    fromPause=modal==='pause';
    active(kind==='wild');
    modal=kind;
    sheet.innerHTML='<h2 id="heading">'+title+'</h2>'+body;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop=0;
    sheet.querySelector('button')?.focus({preventScroll:true});
  }
  function menu() {
    hide();
    screen='menu';
    active(false);
    const saved=saves.get(goal), resumed=saved&&!saved.result?.final;
    const opt=(act,v,t,choice)=>'<button data-act="'+act+'" data-val="'+v+'" aria-pressed="'+(choice===v)+'">'+t+'</button>';
    app.innerHTML=`<section class="poster">
      <div class="view"><img src="/art/eights-cover.webp" alt=""></div>
      <div class="ticket">
        <div class="route">✦　落日湾　 /　 飞行俱乐部　✦</div>
        <h1>疯狂八点</h1>
        <p class="slogan">同花色或同点数就能出，<b>8</b> 能改变花色。</p>
        <div class="choose modes">${opt('mode',0,'一手快局<small>出完即胜</small>',goal)}${opt('mode',100,'百积分赛<small>多轮累计</small>',goal)}</div>
        <div class="line"><b>牌桌</b><div class="choose">${[2,3,4].map(x=>opt('size',x,x+' 人',n)).join('')}</div></div>
        <div class="line"><b>${n===2?'对手':'首位对手'}</b><div class="choose">${rivals.map(([who],x)=>opt('style',x,who,style)).join('')}</div></div>
        <div class="blurb"><strong>${rivals[style][1]}</strong>　${rivals[style][2]}</div>
        <p class="roster">你　对阵　${Array.from({length:n-1},(_,i)=>rivals[(style+i)%3][0]).join('、')}</p>
        <div class="launch">${button('new','开始游戏','primary')}${resumed?button('load','继续游戏','dark'):''}</div>
        <div class="record">${saved ? (resumed?'存档':'上场')+' · '+saved.n+' 人 · 第 '+saved.round+' 轮 · '+saved.scores.join(' / '):'单人对电脑　 ·　 每步自动保存'}</div>
      </div>
    </section>`;
  }
  function enter(state) {
    hide();
    s=state;
    goal=s.goal; n=s.n; style=s.style;
    screen=s.result?'result':'live';
    focusCard=drawCard=advice=pending=null;
    saves.save(s);
    tone([392,523,659]);
    render();
  }
  function fresh() { enter(E.start({n,style,goal})); }
  function pause() {
    if (screen!=='live') return;
    if (modal && modal!=='wild') return;
    pending=null;
    show('pause','已暂停',`<p>${mode(goal)} · 第 ${s.round} 轮 · ${n} 人</p>
      <div class="stack">${button('resume','继续游戏','primary')}${button('help','玩法教学')}${button('restart','重新开局')}${button('menu','返回菜单')}</div>`);
  }
  function closePanel() {
    const last=modal;
    hide();
    pending=null;
    if (screen==='live') {
      if (fromPause) {
        pause();
        sheet.querySelector('[data-act="'+(last==='help'?'help':'restart')+'"]').focus();
        return;
      }
      render();
      if (last==='help' || last==='log') document.querySelector('[data-act="'+last+'"]').focus();
    }
  }
  function wild(c) {
    pending=c;
    const choices=colors.map((t,i)=>{
      const count=s.hands[0].filter(x=>!E.wild(x)&&E.suit(x)===i).length;
      return button('color','<b>'+symbols[i]+'</b>'+t+'<small>手中 '+count+' 张</small>',i%2?'red':'',i);
    }).join('');
    show('wild','打出 '+short(c)+' · 选择花色','<p>下家必须跟这个花色，或再出一张 8。</p><div class="colors">'+choices+'</div>'+button('close','取消出牌'));
  }
  function entry(e) {
    if (e.type==='open') return '翻开 '+short(e.card);
    if (e.type==='shuffle') return '牌堆已重洗';
    const who=name(e.seat);
    if (e.type==='pass') return who+' 跳过';
    if (e.type==='draw') return who+(e.seat?' 摸一张':' 摸到 '+short(e.card))+(e.can?' · 可出':' · 跳过');
    return who+' 出 '+short(e.card)+(E.wild(e.card)?' → '+colors[e.color]:'')+(e.left===1?' · 剩一张！':'');
  }
  function history() {
    const log=s.log.map(e=>'<li>'+entry(e)+'</li>').reverse().join('');
    show('log','本轮记录',button('close','返回')+'<ol reversed>'+log+'</ol>');
  }
  function opponent(hand,j) {
    const i=j+1, count=hand.length;
    const on=s.turn===i;
    const last=s.log.findLast(e=>e.seat===i);
    const memory=!last?'尚未出牌':last.type==='play'?
      '出 '+short(last.card)+(E.wild(last.card)?' → '+symbols[last.color]:''):
      last.type==='draw'?colors[last.color]+'时摸牌':'跳过';
    return `<div class="seat ${on?'on':''} ${count===1?'alert':''}">${window.SeatPlays?.(s,i,E,false)||''}
      ${portrait(i)}
      <div><b>${name(i)} <small>${info(i)[1]}</small></b><span>${count} 张 · ${s.scores[i]} 分</span><span class="memory">${memory}</span></div>
      <div class="fan" aria-hidden="true">${'<i></i>'.repeat(Math.min(count,8))}</div>
    </div>`;
  }

  function coach() {
    const pick=E.choose(s,2);
    if (!pick) advice='点牌堆摸一张，能出就继续。';
    else {
      focusCard=pick.card;
      advice='建议 '+short(pick.card)+'　'+(E.wild(pick.card)?'指定'+colors[pick.color]:
        s.hands[s.turn+1].length===1?'下家仅剩一张，留意他的缺门':
        s.hands[0].some(c=>c!==pick.card&&E.suit(c)===pick.color)?'下次还有同花色可以接':'先减掉 '+E.value(pick.card)+' 分');
    }
    table();
  }

  function table(moved=false) {
    const mine=s.turn===0, legal=E.legal(s), need=mine&&!legal.length;
    const current=E.top(s), hand=s.hands[0], latest=s.log.at(-1);
    const lastDraw=s.log.at(-2)?.type==='shuffle' && latest.type==='draw';
    const message=advice || (!mine ? name(s.turn)+' 正在选牌…' :
      need ? '没有合适的牌，点牌堆摸牌' :
      latest.type==='draw'&&latest.seat===0?'摸到了 '+short(latest.card)+'，点亮牌打出':
      '轮到你 · 点亮牌直接打出');
    const cards=hand.map(c=>{
      const ok=legal.includes(c);
      return '<button data-act="play" data-val="'+c+'" aria-label="'+label(c)+(ok?' 可出':'')+'" '+
        (ok?'':'disabled')+' class="tile '+(ok?'lit ':'')+(c===focusCard?'aim ':'')+(drawCard===c?'drawn':'')+'">'+face(c)+'</button>';
    }).join('');
    const pileAction=s.stock.length?'摸一张':s.pile.length>1?'重洗摸牌':'跳过';
    app.innerHTML=`<section class="desk">
      <div class="meta"><b>${mode(goal)}　·　第 ${s.round} 轮</b>
      <div>${button('log','牌谱')}${button('speed',speed===1?'常速':'快速')}</div></div>
      <div id="seats">${s.hands.slice(1).map(opponent).join('')}</div>
      <div class="arena">
        <div class="radar"></div>
        <div class="center">
          <button data-act="draw" aria-label="${pileAction}" class="deck ${need?'ready':''}" ${need?'':'disabled'}>
            <span class="back"></span><strong>${need?pileAction:'牌堆 '+s.stock.length}</strong>
          </button>
          <div class="discard" role="img" aria-label="桌面牌 ${label(current)}">
            <div class="${moved&&latest.type==='play'?(latest.seat?'land':'throw'):''}">${face(current)}</div><strong>桌面牌</strong>
          </div>
          <div class="call"><div class="disc ${s.color%2?'red':''}">${symbols[s.color]}</div>
          <strong>${colors[s.color]}</strong>
          <small>${E.wild(current)?'已指定':'或 '+ranks[E.rank(current)]} / 万能 8</small></div>
        </div>
      </div>
      <div class="ticker">${lastDraw?'重洗 · ':''}${entry(latest)}</div>
      <div class="message" role="status">${message}</div>
      <div class="mine">${window.SeatPlays?.(s,0,E,true)||''}
        <div><b>你　${hand.length} 张</b><span>余 ${E.total(hand)} 分</span></div>
        <div><b>${goal?'积分 '+s.scores[0]+' / 100':''}</b><button data-act="hint" ${mine?'':'disabled'}>提示</button></div>
      </div>
      <div id="hand" class="${hand.length>=10?'dense':''}">${cards}</div>
      <div class="keys">← → 选牌　　空格 出牌　　D 摸牌　　Esc 暂停</div>
    </section>`;
    drawCard=null;
  }

  function results() {
    globalThis.ArcadeShowdown?.solo(s,E,name);
    const {winners,left,bonus,final,blocked}=s.result;
    const win=winners.includes(0), tie=winners.length>1;
    const title=tie?'本轮平手':final?(win?'你赢了！':name(winners[0])+' 获胜'):name(winners[0])+' 拿下本轮';
    const rows=s.hands.map((h,i)=>`<tr class="${winners.includes(i)?'won':''}">
      <th>${name(i)}</th><td>${h.map(short).join(' ')||'出完了'}</td>
      <td>${left[i]}</td><td>${s.scores[i]}${i===winners[0]&&bonus?'<small>+'+bonus+'</small>':''}</td></tr>`).join('');
    app.innerHTML=`<section class="receipt">
      ${badge}<div class="route">${mode(goal)}　 /　 第 ${s.round} 轮${final?' · 终局':''}</div>
      <h2>${title}</h2>
      <p>${blocked?'全员跳过，按余分差计。':'最后打出 '+short(E.top(s))+'。'}${goal&&!final?'先得 100 分赢得整场。':''}</p>
      <table><thead><tr><th>玩家</th><th>剩下的牌</th><th>余分</th><th>总分</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="launch">${final?button('again','再来一局','primary'):button('next','下一轮','primary')}${button('menu','返回菜单')}</div>
      <div>${button('log','本轮牌谱','link')}${button('restart',final?'原牌重打':'重新开局','link')}</div>
    </section>`;
  }

  function render(moved=false) {
    screen=s.result?'result':'live';
    active(!s.result);
    if (s.result) { results(); return; }
    table(moved);
    if (s.turn) timer=setTimeout(()=>{
      if (screen==='live'&&!modal&&!document.hidden&&E.step(s)) afterMove();
    }, (s.log.at(-1).type==='draw'?1050:850)/speed);
  }
  function afterMove() {
    focusCard=advice=null;
    const e=s.log.at(-1);
    if (e.type==='draw'&&e.seat===0) drawCard=e.card;
    if (s.result) tone(s.result.winners.includes(0)?[392,523,659,784,1046]:[392,330,262],.3);
    else if (e.type==='draw') tone([240,340],.09);
    else if (e.type==='play'&&E.wild(e.card)) tone([523,784,880]);
    else tone([e.left===1?880:440],.09);
    saves.save(s);
    render(true);
  }

  function act(action,v) {
    unlock();
    if (action==='sound') {
      sound=!sound;
      soundLabel();
      write('sound',sound?'1':'0');
      unlock(); tone([660,880]);
      return;
    }
    if (action==='help') {show('help','玩法教学',button('close','返回')+$('guide').innerHTML);window.ArcadeSolo?.guide?.('#heading');return}
    if (action==='close'||action==='resume') return closePanel();
    if (action==='pause') return pause();
    if (action==='menu') return menu();
    if (action==='log') return history();
    if (action==='restart' || action==='new') {
      if (action==='new' && (!saves.has(goal)||saves.get(goal).result?.final)) return fresh();
      if (action==='restart' && s.result?.final) return enter(E.start({n,style,goal,seed:s.seed}));
      return show('confirm','重新开局？','<p>本次会替换「'+mode(goal)+'」的存档，积分归零。另一种模式不受影响。</p><div class="launch">'+button('close','取消')+button('replace','确认开局','primary')+'</div>');
    }
    if (action==='replace'||action==='again') return fresh();
    if (screen==='menu') {
      if (action==='load') return enter(saves.get(goal));
      if (action==='size') n=v;
      if (action==='style') style=v;
      if (action==='mode') { goal=v; defaults(); }
      tone([440],.055);
      return menu();
    }
    if (action==='next' && E.next(s)) return enter(s);
    if (screen!=='live') return;
    if (action==='speed') { speed=speed===1?3:1; return render(); }
    if (s.turn) return;
    if (action==='hint') return coach();
    if (action==='draw' && E.draw(s)) return afterMove();
    if (action==='color' && modal==='wild' && E.play(s,pending,v)) {
      pending=null;
      hide();
      return afterMove();
    }
    if (action==='play' && E.legal(s).includes(v)) {
      if (E.wild(v)) return wild(v);
      if (E.play(s,v)) afterMove();
    }
  }

  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]');
    if (!b||b.disabled||modal&&!sheet.contains(b)) return;
    act(b.dataset.act,Number(b.dataset.val));
  });
  sheet.addEventListener('cancel',e=>{ e.preventDefault(); closePanel(); });
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.repeat||
        screen!=='live'||modal||document.querySelector('dialog[open]')||
        e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],a,[role="dialog"]')) return;
    if (e.key==='Escape') { e.preventDefault(); pause(); return; }
    if (s.turn) return;
    const legal=E.legal(s);
    if (e.code==='KeyD') {
      e.preventDefault();
      if (!legal.length) act('draw');
      else app.querySelector('.message').textContent='有可出的牌，请先打出亮牌';
    } else if (['ArrowLeft','ArrowRight'].includes(e.key) && legal.length) {
      e.preventDefault();
      const dir=e.key==='ArrowRight'?1:-1;
      let idx=legal.indexOf(focusCard);
      if (idx<0) idx=dir===1?-1:0;
      focusCard=legal[(idx+dir+legal.length)%legal.length];
      app.querySelectorAll('.aim').forEach(b=>b.classList.remove('aim'));
      const target=app.querySelector('[data-act="play"][data-val="'+focusCard+'"]');
      target.classList.add('aim');
      target.focus();
    } else if ((e.key==='Enter'||e.code==='Space') && !e.target.closest?.('button')) {
      e.preventDefault();
      if (legal.length) act('play',legal.includes(focusCard)?focusCard:legal[0]);
      else act('draw');
    }
  });
  function away() {
    if (screen!=='live') return;
    // The shared notes dialog owns focus until it closes.
    const notes=document.querySelector('dialog[open]:not(#sheet)');
    if (notes) {
      active(false);
      notes.addEventListener('close',pause,{once:true});
    } else pause();
  }
  window.addEventListener('arcade-pause',away);
  window.addEventListener('blur',away);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) away(); });
  menu();
})();
