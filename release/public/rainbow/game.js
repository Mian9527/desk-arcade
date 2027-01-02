'use strict';
(() => {
  const R = window.Rainbow, $ = id => document.getElementById(id);
  const app = $('app'), sheet = $('sheet');
  const {colors, face, label, describe, back} = window.RainbowCards;
  const glyph = [
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#e4573f"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M12 3 22 20H2Z" fill="#e79a2e"/></svg>',
    '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3" fill="#2a9c8c"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M12 2 22 12 12 22 2 12Z" fill="#3a6fd6"/></svg>'
  ];
  const rivals = [
    ['赤狐', '抢分', '先甩高分行动牌，虹牌留到关键时刻。'],
    ['棕熊', '连牌', '偏爱能接上下一张的颜色，舍不得用虹牌。'],
    ['白鸮', '封锁', '盯着下家的手牌数，专挑他刚摸过牌的颜色。']
  ];
  const mode = g => g ? '百积分赛' : '一手快局';
  const short = label;
  const info = i => rivals[(s.style + i - 1) % 3];
  const name = i => i ? info(i)[0] : '你';
  const button = (act, title, cls = '', val = '') =>
    '<button data-act="' + act + '" class="' + cls + '" data-val="' + val + '">' + title + '</button>';
  const badge = '<img class="badge" src="wing.svg" alt="">';
  window.ArcadeSolo?.track?.('table', () => s);
  let s, screen, modal = '', timer, pending, focusCard, drawCard, advice, audio;
  let n = 3, style = 0, goal = 0, speed = 1;
  const saves = window.RainbowStore(R, () => localStorage, warn);
  const {read, write} = saves;
  function warn(t) {
    $('warning').hidden = false;
    $('warning').textContent = t;
  }
  if (read('last') === '100') goal = 100;
  function defaults() {
    const saved = saves.get(goal);
    if (saved) { n = saved.n; style = saved.style; }
  }
  defaults();
  let sound = read('sound') !== '0';
  function soundLabel() { $('sound').setAttribute('aria-pressed', String(sound)); if (!$('sound').ariaLabel) $('sound').textContent = sound ? '音效开' : '音效关'; }
  soundLabel();
  function unlock() {
    if (!sound) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { sound = false; soundLabel(); }
  }
  function tone(notes, length = .12) {
    if (!audio || !sound || audio.state !== 'running') return;
    notes.forEach((freq, i) => {
      const t = audio.currentTime + i * .082, voice = audio.createOscillator(), gain = audio.createGain();
      voice.type = 'triangle';
      voice.frequency.setValueAtTime(freq, t);
      voice.frequency.exponentialRampToValueAtTime(freq * .94, t + length);
      gain.gain.setValueAtTime(.001, t);
      gain.gain.linearRampToValueAtTime(.085, t + .008);
      gain.gain.exponentialRampToValueAtTime(.001, t + length);
      voice.connect(gain).connect(audio.destination);
      voice.start(t); voice.stop(t + length + .01);
    });
  }

  // 对手头像：三种原创的飞行小兽。
  function portrait(i) {
    const k = (s.style + i - 1) % 3;
    const head = [
      '<path fill="#f97938" d="M9 19l23 10 14-3 23-7-7 23 5 10-27 18L9 51l6-10Z"/><path fill="#ffedbd" d="M9 51q11-13 30 3 17-16 28-2L40 70Z"/>',
      '<g fill="#b97146"><circle cx="14" cy="26" r="11"/><circle cx="64" cy="26" r="11"/><rect x="10" y="21" width="58" height="48" rx="22"/></g><ellipse cx="39" cy="55" rx="17" ry="12" fill="#ffdb9e"/>',
      '<path fill="#d8ebdf" d="M10 16l29 14 28-14-2 34q-2 18-26 22Q9 68 11 50Z"/><g fill="#fff8db"><circle cx="26" cy="44" r="16"/><circle cx="52" cy="44" r="16"/></g>'
    ][k];
    return '<svg class="pilot" viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="38" fill="#ffcf5a"/><path d="M15 69l24-19 24 19q-24 16-48 0" fill="#e4573f"/>' + head +
      '<g fill="#2a1f45"><circle cx="26" cy="44" r="4"/><circle cx="52" cy="44" r="4"/><path d="M33 52q6-5 12 0l-6 7Z" fill="' + (k === 2 ? '#ec7738' : '#2a1f45') + '"/><path d="M16 28Q8 8 39 8t23 20z"/><path d="M16 25h46Q39 41 16 25"/></g><path fill="#ffe07a" d="M16 21h46v4H16zm15-8h16l-8 7Z"/></svg>';
  }

  let shoutStart = 0, shoutRemaining = 0, shoutMove = -1;
  function active(on) {
    if (shoutStart) {
      shoutRemaining = Math.max(0, shoutRemaining - (performance.now() - shoutStart));
      shoutStart = 0;
    }
    clearTimeout(timer);
    window.ArcadeSolo?.active(on);
    $('pause').hidden = screen !== 'live';
  }
  function hide() {
    modal = '';
    if (sheet.open) sheet.close();
  }
  function show(kind, title, body) {
    active(kind === 'wild');
    modal = kind;
    sheet.classList.toggle('manual', kind === 'help');
    sheet.innerHTML = '<h2 id="heading">' + title + '</h2>' + body;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    if (kind !== 'help') sheet.querySelector('button:not(:disabled)')?.focus({preventScroll: true});
  }
  const rooms = $('roomActions');
  const roomEntry = window.ArcadeRoomEntry;
  if (roomEntry && !$('multiplayer').hidden) {
    const nick = $('nick');
    nick.value = roomEntry.nickname();
    roomEntry.facePicker(rooms.querySelector('.faceBtn'));
    roomEntry.decorate();
    $('multiplayer').onclick = () => {
      if (!nick.value.trim()) { nick.value = ''; nick.required = true; nick.reportValidity(); return; }
      roomEntry.launch(nick.value.trim());
    };
    $('join').onclick = () => roomEntry.join({name:nick.value, submit:roomEntry.launch});
    rooms.hidden = false;
  }
  let home;
  function menu() {
    hide();
    screen = 'menu';
    active(false);
    const saved = saves.get(goal), resumed = saved && !saved.result?.final;
    const summary = saved ? (resumed ? '存档' : '上场') + ' · ' + saved.n + ' 人 · 第 ' + saved.round + ' 轮 · ' + saved.scores.join(' / ') : '';
    // Keep the launch controls and their event bindings across games.
    if (home) {
      if (!home.isConnected) app.replaceChildren(home);
      home.hidden = false;
      const values = {mode:goal, size:n, style};
      for (const b of home.querySelectorAll('.seg button')) {
        const selected = values[b.dataset.act] === Number(b.dataset.val);
        b.classList.toggle('sel', selected);
        b.ariaPressed = String(selected);
      }
      home.querySelectorAll('.line b')[1].replaceChildren(n === 2 ? '对手' : '首位对手');
      home.querySelector('.blurb').innerHTML = '<strong>' + rivals[style][1] + '</strong>　' + rivals[style][2];
      home.querySelector('#resume').hidden = !resumed;
      const record = home.querySelector('.record');
      record.hidden = !saved;
      record.textContent = summary;
      home.dispatchEvent(new Event('choices'));
      return;
    }
    const opt = (act, v, t, choice) => '<button class="' + (v === choice ? 'sel' : '') + '" data-act="' + act + '" data-val="' + v + '" aria-pressed="' + (choice === v) + '">' + t + '</button>';
    app.innerHTML = `<section id="home">
      <img class="cover" src="/art/rainbow-cover.webp" alt="虹彩接牌封面">
      <div class="menu">
        <p class="eyebrow">原创桌游 · 四色接牌</p>
        <h1>虹彩接牌</h1>
        <p class="tagline">跟颜色、跟数字或跟图案，<b>虹牌</b>能改颜色。</p>
        <div class="seg">${opt('mode', 0, '一手快局<small>出完即胜</small>', goal)}${opt('mode', 100, '百积分赛<small>多轮累计</small>', goal)}</div>
        <div class="line"><b>牌桌</b><div class="seg">${[2, 3, 4].map(x => opt('size', x, x + ' 人', n)).join('')}</div></div>
        <div class="line"><b>${n === 2 ? '对手' : '首位对手'}</b><div class="seg">${rivals.map(([who], x) => opt('style', x, who, style)).join('')}</div></div>
        <div class="blurb muted"><strong>${rivals[style][1]}</strong>　${rivals[style][2]}</div>
        <div class="actions">
          <button id="start" class="primary" data-act="new">单人游戏</button>
          <button id="resume" class="choice" data-act="load" ${resumed ? '' : 'hidden'}>继续游戏</button>
        </div>
        <div class="record" ${saved ? '' : 'hidden'}>${summary}</div>
      </div>
    </section>`;
    if (!rooms.hidden && roomEntry) app.querySelector('.menu').append(rooms);
    home = app.querySelector('#home');
  }
  function enter(state) {
    hide();
    if (home) home.hidden = true;
    if (s !== state) shoutMove = -1;
    s = state;
    goal = s.goal; n = s.n; style = s.style;
    screen = s.result ? 'result' : 'live';
    focusCard = drawCard = advice = pending = null;
    saves.save(s);
    tone([392, 523, 659]);
    render();
  }
  function fresh() { enter(R.start({n, style, goal})); }
  function pause() {
    if (screen !== 'live') return;
    if (modal && modal !== 'wild') return;
    pending = null;
    show('pause', '已暂停', `<p>${mode(goal)} · 第 ${s.round} 轮 · ${n} 人</p>
      <div class="stack">${button('resume', '继续游戏', 'primary')}${button('help', '玩法')}${button('restart', '重新开局')}${button('menu', '返回菜单')}</div>`);
  }
  const backLink = document.querySelector('header a');
  function confirmLeave(parent = false) {
    const destination = parent ? '上一级' : '菜单';
    const kind = parent ? 'leaveParent' : modal === 'pause' ? 'leavePause' : 'leaveMenu';
    show(kind, '返回' + destination + '？',
      '<p>本局尚未结束。离开后对局将暂停，可从本机存档继续。若保存失败，未保存的进度会丢失。</p>' +
      '<div class="launch">' + button('close', '取消') + button('leave', '确认返回', 'primary') + '</div>');
  }
  backLink.addEventListener('click', e => {
    if (screen === 'live' && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      confirmLeave(true);
    }
  });
  let guideFromPause = false;
  function closePanel() {
    if (modal === 'help') {
      hide();
      if (guideFromPause) {
        pause();
        sheet.querySelector('[data-act="help"]')?.focus();
      } else if (screen === 'live') render();
      return;
    }
    const last = modal;
    hide();
    pending = null;
    if (last === 'leavePause') {
      pause();
      sheet.querySelector('[data-act="menu"]').focus();
      return;
    }
    if (last === 'leaveParent' || last === 'leaveMenu') {
      render();
      (last === 'leaveParent' ? backLink : app.querySelector('[data-act="menu"]')).focus({preventScroll: true});
      return;
    }
    if (screen === 'live') {
      if (last === 'wild' || last === 'pause') render();
      else pause();
    }
  }
  function wild(c) {
    pending = c;
    const choices = colors.map((t, i) => {
      const count = s.hands[0].filter(x => !R.wild(x) && R.suit(x) === i).length;
      return button('color', glyph[i] + t + '<small>手中 ' + count + ' 张</small>', 'c' + i, i);
    }).join('');
    show('wild', '打出 ' + label(c) + ' · 选择颜色', '<p>下家必须跟这个颜色，或再出一张虹牌。</p><div class="colors">' + choices + '</div>' + button('close', '取消出牌'));
  }
  function entry(e) {
    if (e.type === 'open') return '翻开 ' + short(e.card);
    if (e.type === 'shuffle') return '牌堆已重洗';
    const who = name(e.seat);
    if (e.type === 'pass') return who + ' 跳过';
    if (e.type === 'keep') return who + ' 留下摸到的牌';
    if (e.type === 'shout') return who + ' 喊彩！';
    if (e.type === 'penalty') return who + ' 没喊彩，罚摸 ' + e.taken + ' 张';
    if (e.type === 'draw') return who + (e.seat ? ' 摸一张' : ' 摸到 ' + short(e.card)) + (e.can ? ' · 可出' : ' · 跳过');
    return who + ' 出 ' + short(e.card) + (R.wild(e.card) ? ' → ' + colors[e.color] : '') + (e.left === 1 ? ' · 剩一张！' : '');
  }
  function history() {
    const log = s.log.map(e => '<li>' + entry(e) + '</li>').reverse().join('');
    show('log', '本轮记录', button('close', '返回') + '<ol reversed>' + log + '</ol>');
  }
  function opponent(hand, j) {
    const i = j + 1, count = hand.length;
    const on = s.turn === i;
    const last = s.log.findLast(e => e.seat === i);
    const memory = !last ? '尚未出牌' : last.type === 'play' ?
      '出 ' + short(last.card) + (R.wild(last.card) ? ' → ' + colors[last.color].slice(0, 1) : '') :
      last.type === 'draw' ? colors[last.color] + '时摸牌' : last.type === 'shout' ? '已喊彩' : '跳过';
    return `<div class="seat ${on ? 'on' : ''} ${count === 1 ? 'alert' : ''}">${window.SeatPlays?.(s,i,window.RainbowCards,false)||''}
      ${portrait(i)}
      <div><b>${name(i)} <small>${info(i)[1]}</small></b><span>${count} 张 · ${s.scores[i]} 分</span><span class="memory">${memory}</span></div>
      <div class="fan" aria-hidden="true">${('<i>' + back + '</i>').repeat(Math.min(count, 8))}</div>
    </div>`;
  }

  function coach() {
    const pick = R.choose(s, 2);
    if (!pick) advice = '点牌堆摸一张，能出就继续。';
    else {
      focusCard = pick.card;
      const next = s.hands[(s.turn + s.dir + s.n) % s.n];
      advice = '建议 ' + short(pick.card) + '　' + (R.wild(pick.card) ? '指定' + colors[pick.color] :
        next.length === 1 ? '下家仅剩一张，留意他的缺门' :
        s.hands[0].some(c => c !== pick.card && R.suit(c) === pick.color) ? '下次还有同色可以接' : '先减掉 ' + R.value(pick.card) + ' 分');
    }
    table();
  }

  function table(moved = false) {
    const mine = s.turn === 0, legal = R.legal(s), need = mine && !legal.length && s.drawn === null;
    const current = R.top(s), hand = s.hands[0], latest = s.log.at(-1);
    const played = latest.type === 'shuffle' ? s.log.at(-2) : latest;
    const missed = R.lastPenalty(s);
    const penalty = missed?.type === 'penalty' ? entry(missed) + ' · ' : '';
    const attack = played?.type === 'play' && played.taken;
    const reverse = played?.type === 'play' && R.kind(played.card) === 1;
    const lastDraw = s.log.at(-2)?.type === 'shuffle' && latest.type === 'draw';
    const message = s.alert === 0 && shoutRemaining > 0 ? '只剩一张！点喊彩或按 K' : advice || (!mine ? name(s.turn) + ' 正在选牌…' :
      need ? '没有合适的牌，点牌堆摸牌' :
      s.drawn !== null ? '摸到了 ' + short(s.drawn) + '，可以打出也可以留下' :
      latest.type === 'draw' && latest.seat === 0 ? '摸到了 ' + short(latest.card) + '，点亮牌打出' :
      '轮到你 · 点亮牌直接打出');
    const cards = hand.map(c => {
      const ok = mine && legal.includes(c);
      return '<button data-act="play" data-val="' + c + '" aria-label="' + describe(c) + (ok ? ' 可出' : '') + '" ' +
        (ok ? '' : 'disabled') + ' class="tile ' + (ok ? 'lit ' : '') + (c === focusCard ? 'aim ' : '') + (drawCard === c ? 'drawn' : '') + '">' + face(c) + '</button>';
    }).join('');
    const pileAction = s.stock.length ? '摸一张' : s.pile.length > 1 ? '重洗摸牌' : '跳过';
    const dir = s.n > 2 ? (s.dir === 1 ? '顺时针 →' : '← 逆时针') : '轮流';
    app.innerHTML = `<section id="play">
      <div class="hud panel">
        <h2 class="gameTitle">虹彩接牌</h2>
        <div class="stats"><div class="stat"><small>${mode(goal)}</small><b>第 ${s.round} 轮</b></div><div class="stat"><small>出牌顺序</small><b>${dir}</b></div></div>
        <div class="row">${button('log', '牌谱')}${button('speed', speed === 1 ? '常速' : '快速')}${button('restart', '重开')}${button('menu', '返回菜单')}</div>
      </div>
      <div class="desk">
      <div id="seats">${s.hands.slice(1).map(opponent).join('')}</div>
      <div class="arena">
        <div class="center">
          <button data-act="draw" aria-label="${pileAction}" class="deck ${need ? 'ready' : ''}" ${need ? '' : 'disabled'}>
            <span class="back">${back}</span><strong>${need ? pileAction : '牌堆 ' + s.stock.length}</strong>
          </button>
          <div class="discard" role="img" aria-label="桌面牌 ${label(current)}">
            <div class="${moved && latest.type === 'play' ? (latest.seat ? 'land' : 'throw') : ''}">${face(current)}</div><strong>桌面牌</strong>
          </div>
          <div class="call"><div class="disc c${s.color}">${glyph[s.color]}</div>
          <strong>${colors[s.color]}</strong>
          <small>${R.wild(current) ? '已指定' : '跟色 / 跟牌'}</small></div>
        </div>
      </div>
      <div class="ticker ${attack ? 'attack' : reverse ? 'reverse' : ''}">${lastDraw ? '重洗 · ' : ''}${penalty}${entry(played)}${attack ? ' · ' + name(played.target) + ' 摸 ' + played.taken + ' 张并跳过' : reverse ? ' · 方向反转' : ''}</div>
      <div class="message" role="status">${message}</div>
      <div class="mine">${window.SeatPlays?.(s,0,window.RainbowCards,true)||''}
        <div><b>你　${hand.length} 张</b><span>余 ${R.total(hand)} 分</span></div>
        <div>${s.drawn !== null ? button('keep', '留下不出') : ''}${s.alert === 0 && shoutRemaining > 0 ? button('shout', '喊彩 <span id="countdown"></span>', 'shout') + button('decline', '不喊') : ''}
        <b>${goal ? '积分 ' + s.scores[0] + ' / 100' : ''}</b><button data-act="hint" ${mine ? '' : 'disabled'}>提示</button></div>
      </div>
      <div id="hand" class="${hand.length >= 10 ? 'dense' : ''}">${cards}</div>
      </div>
      <p class="muted tips">← → 选牌　　空格 出牌　　D 摸牌　　K 喊彩　　Esc 暂停</p>
    </section>`;
    drawCard = null;
  }

  function results() {
    globalThis.ArcadeShowdown?.solo(s,window.RainbowCards,name);
    const {winners, left, bonus, final, blocked} = s.result;
    const last = s.log.findLast(e => e.type === 'play');
    const attack = !blocked && last?.taken ? name(last.target) + ' 已摸 ' + last.taken + ' 张，计入余分。' : '';
    const win = winners.includes(0), tie = winners.length > 1;
    const title = tie ? '本轮平手' : final ? (win ? '你赢了！' : name(winners[0]) + ' 获胜') : name(winners[0]) + ' 拿下本轮';
    const rows = s.hands.map((h, i) => `<tr class="${winners.includes(i) ? 'won' : ''}">
      <th>${name(i)}</th><td>${h.map(short).join(' ') || '出完了'}</td>
      <td>${left[i]}</td><td>${i === winners[0] && bonus ? '+' + bonus : '0'}</td><td>${s.scores[i]}</td></tr>`).join('');
    app.innerHTML = `<section class="receipt panel">
      ${badge}<div class="eyebrow">${mode(goal)}　 /　 第 ${s.round} 轮${final ? ' · 终局' : ''}</div>
      <h2>${title}</h2>
      <p>${blocked ? '全员跳过，按余分差计。' : '最后打出 ' + short(R.top(s)) + '。'}${attack}${goal && !final ? '先得 100 分赢得整场。' : ''}</p>
      <table><thead><tr><th>玩家</th><th>剩下的牌</th><th>余分</th><th>本轮</th><th>总分</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="launch">${final ? button('again', '再来一局', 'primary') : button('next', '下一轮', 'primary')}${button('menu', '返回菜单')}</div>
      <div>${button('log', '本轮牌谱', 'link')}${button('restart', final ? '原牌重打' : '重新开局', 'link')}</div>
    </section>`;
  }

  function render(moved = false) {
    screen = s.result ? 'result' : 'live';
    active(!s.result);
    if (s.result) { results(); return; }
    if (s.alert !== 0) shoutMove = -1;
    if (s.alert === 0 && shoutMove !== s.moves.length) {
      shoutMove = s.moves.length;
      shoutRemaining = R.SHOUT_MS;
    }
    table(moved);
    if (s.alert === 0 && shoutRemaining > 0) {
      shoutStart = performance.now();
      const tick = () => {
        const left = shoutRemaining - (performance.now() - shoutStart);
        if (left <= 0) {
          shoutStart = shoutRemaining = 0;
          if (s.turn && !document.hidden && R.step(s)) afterMove();
          else render();
          return;
        }
        if ($('countdown')) $('countdown').textContent = Math.ceil(left / 1000) + ' 秒';
        timer = setTimeout(tick, Math.min(left, 100));
      };
      tick();
      return;
    }
    if (s.turn) timer = setTimeout(() => {
      if (screen === 'live' && !modal && !document.hidden && R.step(s)) afterMove();
    }, (s.log.at(-1).type === 'draw' ? 1050 : 850) / speed);
  }
  function afterMove() {
    focusCard = advice = null;
    const e = s.log.at(-1);
    if (e.type === 'draw' && e.seat === 0) drawCard = e.card;
    if (s.result) tone(s.result.winners.includes(0) ? [392, 523, 659, 784, 1046] : [392, 330, 262], .3);
    else if (e.type === 'draw') tone([240, 340], .09);
    else if (e.type === 'shout' || e.type === 'penalty') tone([660, 880], .09);
    else if (e.taken) tone([330,247,165], .16);
    else if (e.type === 'play' && R.kind(e.card) === 1) tone([392,587,392]);
    else if (e.type === 'play' && R.wild(e.card)) tone([523, 784, 880]);
    else tone([e.left === 1 ? 880 : 440], .09);
    saves.save(s);
    render(true);
  }

  function act(action, v) {
    unlock();
    if (action === 'sound') {
      sound = !sound;
      soundLabel();
      write('sound', sound ? '1' : '0');
      unlock(); tone([660, 880]);
      return;
    }
    if (action === 'help') {
      guideFromPause = modal === 'pause';
      show('help', '虹彩接牌 · 玩法', $('guide').innerHTML + button('close', '知道了', 'primary'));
      window.ArcadeSolo?.guide?.('#heading', '[data-act="close"]');
      sheet.querySelector('.arcade-guide-close')?.focus({preventScroll: true});
      sheet.scrollTop = 0;
      return;
    }
    if (action === 'close' || action === 'resume') return closePanel();
    if (action === 'pause') return pause();
    if (action === 'menu') return screen === 'live' ? confirmLeave() : menu();
    if (action === 'leave') {
      if (modal === 'leaveParent') return location.assign(backLink.href);
      if (modal === 'leavePause' || modal === 'leaveMenu') return menu();
    }
    if (action === 'log') return history();
    if (action === 'restart' || action === 'new') {
      if (action === 'new' && (!saves.has(goal) || saves.get(goal).result?.final)) return fresh();
      if (action === 'restart' && s.result?.final) return enter(R.start({n, style, goal, seed: s.seed}));
      return show('confirm', '重新开局？', '<p>本次会替换「' + mode(goal) + '」的存档，积分归零。另一种模式不受影响。</p><div class="launch">' + button('close', '取消') + button('replace', '确认开局', 'primary') + '</div>');
    }
    if (action === 'replace' || action === 'again') return fresh();
    if (screen === 'menu') {
      if (action === 'load') return enter(saves.get(goal));
      if (action === 'size') n = v;
      if (action === 'style') style = v;
      if (action === 'mode') { goal = v; defaults(); }
      tone([440], .055);
      menu();
      app.querySelector('[data-act="' + action + '"][data-val="' + v + '"]')?.focus({preventScroll:true});
      return;
    }
    if (action === 'next' && R.next(s)) return enter(s);
    if (screen !== 'live') return;
    if (action === 'speed') { speed = speed === 1 ? 3 : 1; return render(); }
    if (action === 'decline' && s.alert === 0) {
      shoutRemaining = 0;
      return render();
    }
    if (action === 'shout' && s.alert === 0 && shoutRemaining > 0 && R.shout(s)) return afterMove();
    if (s.turn) return;
    if (action === 'hint') return coach();
    if (action === 'keep' && R.keep(s)) return afterMove();
    if (action === 'draw' && R.draw(s)) return afterMove();
    if (action === 'color' && modal === 'wild' && R.play(s, pending, v)) {
      pending = null;
      hide();
      return afterMove();
    }
    if (action === 'play' && R.legal(s).includes(v)) {
      if (R.wild(v)) return wild(v);
      if (R.play(s, v)) afterMove();
    }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled || modal && !sheet.contains(b)) return;
    act(b.dataset.act, Number(b.dataset.val));
  });
  sheet.addEventListener('cancel', e => { e.preventDefault(); closePanel(); });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.repeat ||
        screen !== 'live' || modal || document.querySelector('dialog[open]') ||
        e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],a,[role="dialog"]')) return;
    if (e.key === 'Escape') { e.preventDefault(); pause(); return; }
    if (e.code === 'KeyK' && s.alert === 0) { e.preventDefault(); act('shout'); return; }
    if (s.turn) return;
    const legal = R.legal(s);
    if (e.code === 'KeyD') {
      e.preventDefault();
      if (!legal.length && s.drawn === null) act('draw');
      else if (s.alert !== 0 || shoutRemaining <= 0) app.querySelector('.message').textContent = s.drawn !== null
        ? '已摸过牌，请打出亮牌或选择留下不出。' : '有可出的牌，不能摸牌。请打出亮牌。';
    } else if (['ArrowLeft', 'ArrowRight'].includes(e.key) && legal.length) {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      let idx = legal.indexOf(focusCard);
      if (idx < 0) idx = dir === 1 ? -1 : 0;
      focusCard = legal[(idx + dir + legal.length) % legal.length];
      app.querySelectorAll('.aim').forEach(b => b.classList.remove('aim'));
      const target = app.querySelector('[data-act="play"][data-val="' + focusCard + '"]');
      target.classList.add('aim');
      target.focus();
    } else if ((e.key === 'Enter' || e.code === 'Space') && !e.target.closest?.('button')) {
      e.preventDefault();
      if (legal.length) act('play', legal.includes(focusCard) ? focusCard : legal[0]);
      else if (s.drawn === null) act('draw');
    }
  });
  function away() {
    if (screen !== 'live') return;
    // 共享的随手记弹窗在关闭前独占焦点。
    const notes = document.querySelector('dialog[open]:not(#sheet)');
    if (notes) {
      active(false);
      notes.addEventListener('close', pause, {once: true});
    } else pause();
  }
  window.addEventListener('arcade-pause', away);
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  menu();
})();
