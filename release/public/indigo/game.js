'use strict';

(() => {
  const E = Indigo;
  const {tiers, levels} = IndigoLevels;
  const progress = IndigoLevels.progress(() => localStorage);
  const $ = id => document.getElementById(id);
  const all = q => [...document.querySelectorAll(q)];
  const orders = all('.order'), vats = all('.vat');
  const panels = [$('first'), $('second')];
  const pattern = ['vertical', 'diamond', 'waves', 'cross', 'horizontal', 'weave', 'diagonal', 'chevron', 'dots'];
  const hex = ['#1e4f9a', '#d23286', '#1296a8', '#6a3aa0', '#c43333', '#8a3e28', '#1c8a45', '#e07818', '#e0b000'];
  const cloth = c => `<i class="cloth ${pattern[c]}" style="--dye:${hex[c]}" aria-hidden="true"></i>`;
  const vatName = c => E.vats[c] + '缸', baseName = c => E.vats[c] + '底';
  const recipe = c => E.vats[E.from(c)] + ' → ' + E.vats[E.to(c)];
  const focus = el => el?.focus({preventScroll:true});
  const opened = () => !!document.querySelector('dialog[open]');
  const isFinal = () => s && E.winner(s) !== null;
  const alone = () => mode !== 'hotseat';
  const isBot = () => s && !isFinal() && alone() && s.moves % 2 !== left;
  const depth = () => mode === 'apprentice' ? 1 : 3;
  let mode, level, seed, s, side, seats, left, choice, records = [];
  let retryAt = -1, lesson = false, returnToPicker = false, timer = 0, lockedUntil = 0, sound = true, audio;

  // 交换先手时人物保持原位。左侧始终是本机玩家或甲方。
  const display = pair => left ? [pair[1], pair[0]] : pair;
  const points = pair => display(pair).join(' ∶ ');
  const updateActivity = () => window.ArcadeSolo?.active(!!s && !isFinal());

  function effect(m) {
    if (!sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const t = audio.currentTime, tone = audio.createOscillator(), volume = audio.createGain();
      const count = m?.hits.length || 0;
      tone.type = 'sine';
      tone.frequency.setValueAtTime(count ? 320 : 400, t);
      tone.frequency.exponentialRampToValueAtTime([130, 720, 1040][count], t + .17);
      volume.gain.setValueAtTime(.001, t);
      volume.gain.linearRampToValueAtTime(.06, t + .01);
      volume.gain.exponentialRampToValueAtTime(.0001, t + .23);
      tone.connect(volume).connect(audio.destination);
      tone.start(t);
      tone.stop(t + .24);
    } catch {
      sound = false;
      paintSound();
    }
  }

  function paintSound() {
    $('sound').textContent = sound ? '音效开' : '音效关';
    $('sound').setAttribute('aria-pressed', String(sound));
  }

  function paintHome() {
    const lv = progress.current();
    $('progress').textContent = `已过 ${progress.cleared.size} / ${levels.length}`;
    $('start').textContent = `${tiers[lv.tier].name} · 第 ${lv.id} 关`;
  }

  function paintPicker(index) {
    const tier = tiers[index];
    for (const btn of $('tiers').children) {
      const n = Number(btn.dataset.tier);
      const done = levels.filter(lv => lv.tier === n && progress.cleared.has(lv.id)).length;
      btn.innerHTML = `${tiers[n].name}<small>${done} / 20</small>`;
      btn.setAttribute('aria-pressed', String(n === index));
    }
    const current = progress.current().id;
    $('tierInfo').textContent = `你选 ${tier.turns} 次，水獭选 ${tier.turns - 1} 次。你先手，打平就过关。`;
    $('levels').replaceChildren(...levels.filter(lv => lv.tier === index).map(lv => {
      const btn = document.createElement('button'), done = progress.cleared.has(lv.id);
      btn.dataset.level = lv.id;
      if (lv.id === current && !done) btn.setAttribute('aria-current', 'step');
      btn.classList.toggle('passed', done);
      btn.innerHTML = `<b>${String(lv.id).padStart(2, '0')}</b><span>${lv.name}</span>`;
      btn.setAttribute('aria-label', `第 ${lv.id} 关，${lv.name}${done ? '，已过关' : ''}`);
      btn.onclick = () => launch('challenge', lv);
      return btn;
    }));
    $('saved').textContent = progress.local
      ? `已过 ${progress.cleared.size} / ${levels.length} 关　·　可任选关卡，进度保存在本机`
      : '本机存储不可用，进度仅在当前页面保留。';
  }

  function openPicker(index) {
    paintPicker(index);
    $('picker').showModal();
    $('picker').scrollTop = 0;
    focus($('tiers').children[index]);
  }

  function describe(m, full = false) {
    const text = m.hits.length ? m.hits.map(o => E.names[o.code]).join('＋') + ' +' + m.earned : '备' + baseName(m.c);
    return side[m.i] + ' ' + (full ? vatName(m.c) + ' · ' : '') + text +
      (m.cost ? '，' + side[1-m.i] + ' +1' : '') + (full && m.drop >= 0 ? '，换下' + baseName(m.drop) : '');
  }

  function paintSeats() {
    for (let i = 0; i < 2; i++) {
      const rack = s.racks[i], panel = seats[i].querySelector('.scoreboard');
      seats[i].classList.toggle('current', s.moves % 2 === i && !isFinal());
      const bases = [0, 1].map(n => rack[n] === undefined
        ? '<span class="base empty" aria-label="空位"></span>'
        : `<span class="base">${cloth(rack[n] * 4)}${baseName(rack[n])}</span>`).join('');
      panel.innerHTML = `<div><b>${side[i]}</b><strong>${s.scores[i]}<small> 分</small></strong></div>
        <p><em>底布</em>${bases}</p>`;
      panel.title = rack.length ? '从先到后 · ' + rack.map(baseName).join('、') : '还没有底布';
    }
  }

  function paintMarket() {
    const step = c => ['indigo', 'madder', 'weld'][c];
    s.market.forEach(({code, price}, i) => {
      const el = orders[i], x = E.from(code), y = E.to(code);
      const ready = [0, 1].filter(n => s.racks[n].includes(x));
      const tag = ready.length === 2 ? '都能交' : ready.length ? side[ready[0]] + '可交' : '';
      const badge = ready.length === 2 ? 'both' : ready[0] === s.moves % 2 ? 'yours' : '';
      el.disabled = isFinal() || isBot();
      el.classList.toggle('active', choice === code);
      el.setAttribute('aria-pressed', String(choice === code));
      el.setAttribute('aria-label', `${E.names[code]}，${price} 分，${baseName(x)}配${vatName(y)}${tag ? '，' + tag : ''}，查看提示`);
      el.innerHTML = cloth(code) + `<span class="ticket">
        <span class="ink">${E.names[code]}<b>${price}分</b></span>
        <span class="steps"><span class="step ${step(x)}">${baseName(x)}</span><i>→</i>
        <span class="step ${step(y)}">${vatName(y)}</span></span></span>` +
        (tag ? `<span class="flag ${badge}">${tag}</span>` : '');
    });
    $('next').innerHTML = s.next.slice(0, 2).map(c => `<span class="waiting">
      ${cloth(c)}<b>${E.names[c]}</b><small>${recipe(c)}</small></span>`).join('');
  }

  function showQueue() {
    cancel();
    $('queueRule').textContent = level
      ? '空位从左到右补单，每张 2 分。交完的单按原来的左右顺序排到队尾。'
      : '空位从左到右补单，每张 2 分。这两张之后的客单随机抽取。';
    $('future').innerHTML = s.next.map((c, i) => `<li><small>${i + 1}</small>${cloth(c)}<b>${E.names[c]}</b>
      <span>${baseName(E.from(c))} → ${vatName(E.to(c))}</span></li>`).join('');
    $('lineup').showModal();
    $('lineup').scrollTop = 0;
  }

  function paintVats() {
    vats.forEach((el, c) => {
      const m = E.move(s, c);
      let text;
      if (isFinal()) text = '已结束';
      else if (isBot()) text = '…';
      else if (!m) text = '已备' + baseName(c);
      else if (m.hits.length === 2) text = '双单 +' + m.earned;
      else if (m.hits.length) text = E.names[m.hits[0].code] + ' +' + m.earned;
      else text = m.drop < 0 ? '备' + baseName(c) : E.vats[m.drop] + '换' + baseName(c);
      const cost = m?.cost && !isBot() ? side[1-m.i] + ' +1' : '';
      const dest = choice === null ? -1 : s.racks[s.moves % 2].includes(E.from(choice)) ? E.to(choice) : E.from(choice);
      el.disabled = isBot() || !m;
      el.classList.toggle('pair', m?.hits.length === 2 && !isBot());
      el.classList.toggle('next', !!m && dest === c);
      el.setAttribute('aria-label', vatName(c) + '，' + text + (cost ? '，借缸，' + cost : ''));
      el.title = m ? describe(m, true) + ' · 留下' + m.keep.map(baseName).join('、')
        : isFinal() ? '已结束' : '已备这种底布，能交单时才可再用';
      el.querySelector('.mark').innerHTML = (cost ? `<b class="borrow">借缸 · ${cost}</b>` : '') +
        `<b class="vatName">${vatName(c)}</b><span class="verb">${text}</span>`;
    });
  }

  function prompt(i, last) {
    if (isFinal()) return points(s.scores);
    if (isBot()) return last ? describe(last.m) : '对方先选一缸。';
    if (choice !== null) {
      const x = E.from(choice), y = E.to(choice);
      const verb = s.racks[i].includes(x) ? '有' + baseName(x) + '，点' : '先备' + baseName(x) + '，再点';
      return verb + vatName(y) + '交「' + E.names[choice] + '」。';
    }
    if (level && !last) {
      if (level.id === 1) return '落后 3 分，抢单还是留底布？';
      if (level.id === 2) return '水獭换了底布，还走上次那手吗？';
      return `落后 ${level.gap} 分，打平就能过关。`;
    }
    if (!s.racks[i].length) return '看客单左边的底色，选缸备布。';
    return last ? describe(last.m) : '选缸染布，匹配的订单会自动交付。';
  }

  function paint() {
    const i = s.moves % 2;
    paintSeats();
    paintMarket();
    paintVats();
    $('undo').disabled = isFinal() || !records.some(r => !alone() || r.m.i === left);
    $('history').disabled = !records.length;
    $('round').textContent = level ? `第 ${level.id} 关 · ${level.name}` : `第 ${Math.min(10, Math.floor(s.moves / 2) + 1)} / 10 轮`;
    $('left').textContent = isFinal() ? '已收工' : level ? `还可选 ${Math.ceil((s.limit - s.moves) / 2)} 次` : side[0] + '先手';
    $('whose').textContent = isFinal() ? side[E.winner(s)] + '胜' : '轮到' + side[i];
    $('reopen').hidden = !isFinal();
    $('hint').textContent = prompt(i, records.at(-1));
    $('recent').textContent = records.length ? records.slice(-2).map(r => describe(r.m, true)).join('　/　') :
      level ? `${tiers[level.tier].name} · 点布样看提示，点候单看顺序` : '两色底布可以同缸交单。每人 10 手，平分先手胜。';
  }

  function animate(m, before) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bump = (el, scale) => el.animate([{scale:1}, {scale}, {scale:1}], {duration:385, easing:'ease-in-out'});
    bump(vats[m.c], .94);
    bump(seats[m.i].querySelector(m.earned ? 'strong' : '.base'), 1.18);
    if (m.cost) bump(seats[1-m.i].querySelector('strong'), 1.25);
    for (const o of m.hits) {
      const el = orders[before.market.indexOf(o)];
      el.animate([{opacity:.18, translate:'0 -14px'}, {}], {duration:440});
      const r = el.getBoundingClientRect(), label = document.createElement('span');
      label.className = 'float';
      label.setAttribute('aria-hidden', 'true');
      label.textContent = E.names[o.code] + ' +' + o.price;
      label.style.left = (r.x + r.width / 2) + 'px';
      label.style.top = (r.y + r.height / 2) + 'px';
      $('play').append(label);
      const fly = label.animate([{translate:'0 6px', opacity:0}, {opacity:1, offset:.12},
        {opacity:1, offset:.72}, {translate:'0 -2.7em', opacity:0}], {duration:850});
      fly.onfinish = fly.oncancel = () => label.remove();
    }
  }

  function cancel() {
    clearTimeout(timer);
    timer = 0;
  }

  function queue() {
    if (timer || !isBot() || document.hidden || opened()) return;
    timer = setTimeout(() => {
      timer = 0;
      if (isBot() && !document.hidden && !opened()) take(E.choose(s, depth()));
    }, 960);
  }

  function take(c) {
    const m = E.move(s, c);
    if (!m) return;
    const before = s;
    s = E.play(s, c);
    records.push({before, m, score:s.scores});
    choice = null;
    lockedUntil = alone() ? 0 : performance.now() + 260;
    paint();
    effect(m);
    animate(m, before);
    if (isFinal()) end();
    else queue();
  }

  function tryVat(c) {
    if (!s || isBot() || opened() || document.hidden || performance.now() < lockedUntil || isFinal()) return;
    take(c);
  }

  function cleanFx() {
    all('.float').forEach(e => e.remove());
    lockedUntil = 0;
  }

  function rewind(index) {
    cancel();
    cleanFx();
    s = records[index].before;
    records.length = index;
    choice = null;
    paint();
    updateActivity();
    queue();
  }

  function undo() {
    if (!s || opened() || isFinal() || $('undo').disabled) return;
    const index = records.findLastIndex(r => !alone() || r.m.i === left);
    if (index >= 0) rewind(index);
  }

  function book() {
    cancel();
    $('entries').innerHTML = records.map(({m, score}, i) =>
      `<li><span>${i + 1}　${describe(m, true)}</span><b>${points(score)}</b></li>`).reverse().join('');
    $('book').showModal();
    $('book').scrollTop = $('entries').scrollTop = 0;
  }

  function recap(won) {
    if (level && won) {
      if (level.id === 1) return '先留黄底。水獭交紫棠，另外两单涨到 4 分和 3 分。<b>一口茜缸交两单，拿 7 分。</b>';
      if (level.id === 2) return '水獭手里也有靛底，先抢品红。等它用靛缸，再借缸交紫棠。<b>送它 1 分，自己拿 4 分。</b>';
      const route = records.filter(r => r.m.i === left).map(r => vatName(r.m.c)).join(' → ');
      return `<b>${level.name}</b><br>${route}<br>已过 ${progress.cleared.size} / ${levels.length} 关`;
    }
    if (retryAt >= 0) {
      const {m, before} = records[retryAt];
      if (level) {
        const step = retryAt / 2 + 1;
        if (level.id === 1) return m.c === 1 ? '急着交品红，水獭就能交涨价的紫棠。试试先留另一种底布。' : '两匹底布都能用茜缸收尾，看看双单的分数。';
        if (level.id === 2) return retryAt === 0 ? '水獭也有靛底。等你备好黄底，它已经抢走品红。' : '借缸会送出 1 分，交掉紫棠能拿几分？';
        const other = E.move(before, E.choose(before));
        let lessonText;
        if (other.hits.length === 2) lessonText = '找找能同时交两单的缸。';
        else if (other.cost) lessonText = '借缸送出 1 分，算上交单能赚多少？';
        else if (!other.earned) lessonText = '先看下一张客单需要哪种底布。';
        else if (other.earned < m.earned) lessonText = '眼前分高的单，未必值得先交。';
        else lessonText = '看看水獭的底布，它下一手能抢哪一单？';
        return `第 ${step} 次你选了${vatName(m.c)}。<br><b>${lessonText}</b>`;
      }
      return `第 ${retryAt + 1} 手，你点了${vatName(m.c)}。<br>沿用本局的候单顺序和对手，<b>换一口缸还有机会反胜。</b>`;
    }
    const combos = records.filter(r => r.m.hits.length === 2).length;
    const fees = records.filter(r => r.m.cost).length;
    const best = records.reduce((r, n) => n.m.earned > r.m.earned ? n : r);
    return `双单 ${combos} 次　·　借缸 ${fees} 次<br>` +
      (best.m.earned ? '最高单手　' + describe(best.m) : '本局没有交付订单。');
  }

  function end() {
    const w = E.winner(s), won = w === left, tie = s.scores[0] === s.scores[1];
    const newClear = level && won && !progress.cleared.has(level.id);
    if (level && won) progress.save(level.id, true);
    const complete = newClear && progress.cleared.size === levels.length;
    $('medal').replaceChildren(seats[w].querySelector('img').cloneNode());
    $('winner').textContent = level ? complete ? '全 80 关通关' : won ? `第 ${level.id} 关通过` : '再推演一次？' : side[w] + '获胜';
    $('finalScore').textContent = side[left] + ' ' + points(s.scores) + ' ' + side[1-left];
    retryAt = alone() && !won ? E.replayPoint(records, left, depth()) : -1;
    $('analysis').innerHTML = (tie ? '<b>平分，先手胜。</b><br>' : '') +
      (lesson && won ? '<b>改招成功！</b><br>' : '') + recap(won);
    $('replayPoint').hidden = retryAt <= 0;
    if (retryAt > 0) $('replayPoint').textContent = level
      ? `回到第 ${retryAt / 2 + 1} 次选缸` : `从第 ${retryAt + 1} 手重试　→`;
    $('retry').textContent = level ? '重玩本关' : '同局重试';
    returnToPicker = !!level && won && (level.id === levels.length || complete);
    $('nextRound').textContent = !level ? '换先再来' : !won ? '再试一次' :
      returnToPicker ? '返回选关' : `下一关 · ${level.id + 1}`;
    $('retry').hidden = !!level && !won;
    $('pickAgain').hidden = !level || returnToPicker;
    $('result').showModal();
    focus(retryAt > 0 ? $('replayPoint') : $('nextRound'));
    $('result').scrollTop = 0;
    updateActivity();
  }

  function showBoard(on) {
    $('home').hidden = $('return').hidden = on;
    for (const el of [$('play'), $('back'), $('history'), $('undo'), document.querySelector('.brand')]) el.hidden = !on;
    document.body.classList.toggle('inGame', on);
  }

  function launch(kind, lv = null, dealSeed = null, swap = 0) {
    cancel();
    cleanFx();
    for (const id of ['picker', 'result', 'leave']) $(id).close();
    mode = kind;
    level = lv;
    if (level) progress.save(level.id);
    left = swap;
    const foe = mode === 'apprentice' ? '学徒' : mode === 'master' ? '师傅' : '水獭';
    side = display(alone() ? ['你', foe] : ['甲方', '乙方']);
    seats = display(panels);
    seed = dealSeed ?? (Math.random() * 4294967296 >>> 0);
    s = E.start(seed, level);
    choice = null;
    records = [];
    lesson = false;
    retryAt = -1;
    $('back').textContent = level ? '‹ 选关' : '‹ 菜单';
    showBoard(true);
    paint();
    updateActivity();
    focus(vats.find(b => !b.disabled) || $('rules'));
    queue();
    effect();
  }

  function menu(pick = false) {
    cancel();
    cleanFx();
    $('result').close();
    $('leave').close();
    s = null;
    records = [];
    showBoard(false);
    updateActivity();
    progress.read();
    paintHome();
    if (pick) {
      focus($('selectLevel'));
      openPicker(level.tier);
    } else focus(level ? $('start') : document.querySelector('[data-mode="' + mode + '"]'));
  }

  const retry = () => launch(mode, level, seed, left);
  $('retry').onclick = retry;
  $('nextRound').onclick = () => {
    if (!level) launch(mode, null, null, 1 - left);
    else if (E.winner(s) !== left) retryAt === 0 ? replay() : retry();
    else if (returnToPicker) menu(true);
    else launch('challenge', levels[level.id]);
  };
  function replay() {
    if (retryAt < 0 || !s || !isFinal()) return;
    const last = records[retryAt].m;
    $('result').close();
    rewind(retryAt);
    lesson = true;
    $('hint').textContent = level ? `上次选了${vatName(last.c)}，试试另一口缸。` :
      `第 ${retryAt + 1} 手，上次选了${vatName(last.c)}。`;
    focus(vats.find(b => !b.disabled));
  }
  $('replayPoint').onclick = replay;
  $('reopen').onclick = () => $('result').showModal();
  $('back').onclick = () => {
    if (!records.length || isFinal()) return menu(!!level);
    cancel();
    $('leaveTitle').textContent = level ? '返回选关？' : '返回菜单？';
    $('leaveText').textContent = level ? '离开后本关会重新开始，已过关记录保留。' : '本局进度会清空。';
    $('yesLeave').textContent = level ? '返回选关' : '回菜单';
    $('leave').showModal();
  };
  $('yesLeave').onclick = () => menu(!!level);
  $('menu').onclick = () => menu();
  $('pickAgain').onclick = () => menu(true);

  for (const btn of all('[data-mode]')) btn.onclick = () => launch(btn.dataset.mode);
  for (const btn of all('[data-close]')) btn.onclick = () => $(btn.dataset.close).close();
  tiers.forEach((tier, i) => {
    const btn = document.createElement('button');
    btn.dataset.tier = i;
    btn.onclick = () => paintPicker(i);
    $('tiers').append(btn);
  });
  $('selectLevel').onclick = () => openPicker(progress.current().tier);
  $('start').onclick = () => launch('challenge', progress.current());
  $('queue').onclick = showQueue;
  $('history').onclick = $('review').onclick = book;
  $('rules').onclick = () => {
    cancel();
    $('guide').showModal();
    window.ArcadeSolo?.guide('#guideTitle', '#guideClose');
  };
  $('undo').onclick = undo;
  $('sound').onclick = () => {
    sound = !sound;
    paintSound();
    if (sound) effect();
  };
  orders.forEach((el, k) => el.onclick = () => {
    if (!s || isBot() || isFinal() || opened()) return;
    choice = choice === s.market[k].code ? null : s.market[k].code;
    paint();
  });
  vats.forEach((el, c) => el.onclick = () => tryVat(c));
  window.addEventListener('keydown', e => {
    if (!s || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing || opened() ||
        e.target.closest?.('#arcade-chat, input, textarea, select, [contenteditable=true]')) return;
    if (/^Digit[123]$/.test(e.code)) tryVat(Number(e.code.slice(-1)) - 1);
    if (e.code === 'KeyU') undo();
  });
  window.addEventListener('arcade-pause', cancel);
  document.addEventListener('visibilitychange', () => document.hidden ? cancel() : queue());
  document.addEventListener('close', queue, true);
  window.addEventListener('pageshow', queue);
  window.addEventListener('storage', () => {
    if (s) return;
    progress.read();
    paintHome();
    if ($('picker').open) paintPicker(Number($('tiers').querySelector('[aria-pressed=true]').dataset.tier));
  });
  window.ArcadeSolo?.track('board', () => {
    if (!s) return null;
    const m = records.at(-1)?.m;
    return {
      mode, level:s.level, turn:s.moves % 2, moves:s.moves, winner:E.winner(s), over:isFinal(), scores:s.scores,
      board:[left, s.last, ...s.racks.flatMap(r => [r[0] ?? -1, r[1] ?? -1]),
        ...s.market.flatMap(o => [o.code, o.price]), ...s.next],
      last:m && {seat:m.i, action:'vat', piece:m.c, captures:m.hits.length}
    };
  });
  paintHome();
})();
