'use strict';
(() => {
  const E = Nim, $ = id => document.getElementById(id);
  const click = (id, fn) => $(id).addEventListener('click', fn);
  const names = {quick: '快速对局', puzzle: '残局拾贝', voyage: '潮汐远航'};
  const sizes = [0, 3, 4, 5, 6];
  const labels = ['经典 3 · 5 · 7', '随机三堆', '随机四堆', '随机五堆', '随机六堆'];
  const rules = ['取尽者胜', '取尽者负'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>g);
  let view, g, route, timer, row, count, reviewAt, returnTo, hint, audio, storage, book;
  let level = 0, rule = 0, first = 0, shape = 0;
  const modal = $('modal');
  function notice(text) {
    $('notice').textContent = text;
    $('notice').hidden = false;
  }
  try {
    storage = window.localStorage;
    book = E.restore(storage.getItem('nim.tide.v1'));
    if (book.damaged) {
      notice('已跳过损坏的记录，其余进度仍可使用。');
      delete book.damaged;
    }
  } catch { book = E.fresh(); storage = null; }
  const warn = () => notice('无法保存到本机，进度仅在本页有效。');
  if (!storage) warn();
  function save() {
    if (!E.save(storage, book)) warn();
  }
  function checkpoint() {
    E.record(book, g);
    save();
  }

  function unlockAudio() {
    if (!book.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch {}
  }
  document.addEventListener('pointerdown', unlockAudio, {passive: true, once: true});
  function tone(notes, spacing = .074) {
    if (!book.sound) return;
    unlockAudio();
    if (!audio) return;
    notes.forEach((hz, i) => {
      const t = audio.currentTime + i * spacing;
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * .985, t + .16);
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(.075, t + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, t + .27);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + .29);
    });
  }
  function soundLabel() {
    $('sound').setAttribute('aria-pressed', String(book.sound));
    $('sound').textContent = book.sound ? '音效开' : '音效关';
  }
  click('sound', () => {
    book.sound = !book.sound;
    soundLabel();
    save();
    tone([660, 880]);
  });
  function screen(id) {
    clearTimeout(timer);
    view = id;
    window.ArcadeSolo?.active(view === 'play');
    $('pause').hidden = view !== 'play';
    for (const item of document.querySelectorAll('main > section')) {
      item.hidden = item.id !== (view === 'review' ? 'play' : view);
    }
    window.scrollTo(0, 0);
  }
  function popup(title, lines, action, ok = '确定') {
    $('title').textContent = title;
    $('body').replaceChildren(...lines.map(line => {
      const el = document.createElement('p');
      el.textContent = line;
      return el;
    }));
    $('cancel').hidden = !action;
    $('ok').textContent = action ? ok : '知道了';
    $('ok').onclick = () => {
      if (document.querySelector('dialog[open]:not(#modal)')) return;
      modal.close();
      if (action) action();
    };
    modal.showModal();
  }
  click('cancel', () => modal.close());
  click('guide', () => {
    pause();
    popup('取石入门', [
      '每行是一堆。两人轮流行动，每次只能从一堆取走至少一颗，可以整堆拿走。',
      '点一行从左数第几颗，就取几颗。金色是待取的石头，按「确认取石」落子。也可用加减调整。',
      '普通局拿走全场最后一颗就赢。取尽者负则相反，例如只剩一堆四颗时应取三颗。',
      '普通局只剩两堆时，先把两堆调成一样多，再照着对手取。取尽者负时，若只剩一堆大于一，要给对手留下奇数个单颗堆。',
      '学徒偶尔走妙手，棋手常能算准，宗师会抓住所有胜机。随机堆形保证先手有赢法。提示和悔棋会影响本关星级。',
      '数字键选堆，方向键换堆或调数量，空格取石。P 或 Esc 暂停。三种模式各自动保存一盘，离开后手动续玩。'
    ]);
    window.ArcadeSolo?.guide?.('#title','#ok');
  });

  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const who = (side, game = g) => game.level === 3 ? '玩家' + (side + 1) : side ? '电脑' : '你';
  const name = game => game.mode === 'quick' ? names.quick :
    '第 ' + (game.index + 1) + ' 关 · ' + E.maps[game.mode][game.index].name;
  const summary = game => name(game) + ' · ' + rules[+game.misere] + ' · ' + E.levels[game.level];
  const moveName = move => '第 ' + (move[0] + 1) + ' 堆取 ' + move[1] + ' 颗';
  const cpu = () => g.turn === 1 && g.level !== 3;
  function choose(id, value) {
    [...$(id).children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === value)));
  }
  function menu() {
    choose('rule', rule);
    choose('opponent', level);
    $('first').textContent = (level === 3 ? '玩家' + (first + 1) : first ? '电脑' : '我方') + '先手';
    $('shape').textContent = labels[shape];
    $('continue').hidden = !book.quick;
    if (book.quick) $('continue').textContent = '续玩对局 · ' + E.levels[book.quick.level] + ' · 余 ' + E.total(book.quick.heaps) + ' 颗';
    $('last').hidden = !book.last;
    for (const mode of ['puzzle', 'voyage']) {
      const marks = book.marks[mode];
      const progress = marks.filter(Boolean).length + ' / ' + marks.length + ' 关';
      $(mode === 'puzzle' ? 'short' : 'long').textContent = progress + (book[mode] ? ' · 可续玩' : mode === 'puzzle' ? ' · 宗师' : ' · 四海域');
    }
    $('record').textContent = (level === 3 ? '玩家1' : '对阵' + E.levels[level]) +
      '　' + book.wins[level] + ' 胜 / ' + book.games[level] + ' 局';
  }
  function home() {
    screen('home');
    menu();
  }
  document.querySelectorAll('.home').forEach(b => b.addEventListener('click', home));
  [...$('opponent').children].forEach((button, i) => button.addEventListener('click', () => {
    level = i;
    menu();
  }));
  [...$('rule').children].forEach((button, i) => button.addEventListener('click', () => {
    rule = i;
    menu();
  }));
  click('shape', () => { shape = (shape + 1) % sizes.length; menu(); });
  click('first', () => { first = 1 - first; menu(); });
  click('start', () => launch(E.quick(level, !!rule, first, sizes[shape])));
  click('continue', () => enter(book.quick));
  click('puzzle', () => atlas('puzzle'));
  click('voyage', () => atlas('voyage'));
  click('sail', () => enter(book[route]));
  click('last', () => review(book.last, 'home'));

  function atlas(mode) {
    route = mode;
    screen('atlas');
    const short = mode === 'puzzle', marks = book.marks[mode];
    $('route').textContent = names[mode] + '　' + E.total(marks) + ' ★';
    $('intro').textContent = short ? '十道短局，自由挑选。你执先手，挑战宗师。' : '逐关闯过四片海域。你执先手，注意每关的取尽规则。';
    $('sail').hidden = !book[mode];
    if (book[mode]) $('sail').textContent = '继续挑战 · ' + name(book[mode]);
    const list = $('stages');
    list.replaceChildren();
    let group;
    E.maps[mode].forEach((stage, i) => {
      if (!i || (!short && i % 6 === 0)) {
        if (!short) {
          const title = document.createElement('h3');
          title.textContent = E.regions[i / 6];
          list.append(title);
        }
        group = document.createElement('div');
        group.className = short ? 'isles short' : 'isles';
        list.append(group);
      }
      const b = document.createElement('button');
      b.disabled = !E.unlocked(book, mode, i);
      if (i === marks.indexOf(0)) b.className = 'target';
      b.textContent = (i + 1) + ' · ' + stage.name;
      const desc = document.createElement('small'), mark = document.createElement('span');
      desc.textContent = stage.initial.join(' · ') + ' / ' + (stage.misere ? '负' : '胜');
      mark.textContent = b.disabled ? '未解锁' : stars(marks[i]);
      b.append(desc, mark);
      b.addEventListener('click', () => {
        if (book[mode]?.index === i) enter(book[mode]);
        else launch(E.stage(mode, i));
      });
      group.append(b);
    });
  }
  function launch(game) {
    const existing = book[game.mode];
    if (!existing) return enter(game);
    popup('另开一局？', ['将替换「' + summary(existing) + '」的未完对局。已赢得的星级与战绩会保留。'],
      () => enter(game), '另开一局');
  }
  function enter(game) {
    if (!game || game.winner !== null) return;
    g = game;
    checkpoint();
    tone([392, 587, 784]);
    screen('play');
    beginTurn();
  }
  function pause() {
    if (view !== 'play') return;
    screen('break');
    $('summary').textContent = summary(g) + ' · 余 ' + E.total(g.heaps) + ' 颗';
  }
  click('pause', pause);
  window.addEventListener('arcade-pause', pause);
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  click('resume', () => {
    screen('play');
    draw();
    schedule();
  });
  function restart() {
    pause();
    popup('重新开局？', ['从相同堆形和先手重新开始，当前棋步会清空。'], () => enter(E.start(g)), '重开');
  }
  click('restart', restart);
  click('retry', restart);

  function beginTurn() {
    hint = '';
    row = g.heaps.findIndex(n => n > 0);
    count = 1;
    draw();
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (cpu()) timer = setTimeout(() => {
      if (view !== 'play' || !cpu()) return;
      if (document.hidden || modal.open) return pause();
      const choice = E.advise(g, g.level);
      commit(choice.row, choice.take);
    }, 910);
  }
  function board(state, removed) {
    const live = view === 'play' && !cpu();
    $('board').replaceChildren(...state.heaps.map((n, i) => {
      const line = document.createElement('div'), badge = document.createElement('b');
      const rack = document.createElement('div'), amount = document.createElement('em');
      const gone = removed && removed[0] === i ? removed[1] : 0;
      line.className = 'heap' + (!n && !gone ? ' empty' : '');
      badge.textContent = i + 1;
      rack.className = 'stones';
      amount.textContent = gone ? (n + gone) + '→' + n : n;
      for (let j = 1; j <= n + gone; j++) {
        const gem = document.createElement(live ? 'button' : 'span');
        gem.className = 'stone' + (j <= gone ? ' gone' : '');
        gem.append(document.createElement('i'));
        if (live) {
          gem.setAttribute('aria-label', '第' + (i + 1) + '堆取' + j + '颗');
          gem.addEventListener('click', () => pick(i, j));
        }
        rack.append(gem);
      }
      line.append(badge, rack, amount);
      return line;
    }));
  }
  function heading() {
    const review = view === 'review';
    $('mode').textContent = (review ? '逐步复盘' : g.mode === 'quick' ? '取石奇局' : names[g.mode]) + '　/　' + E.levels[g.level];
    $('match').textContent = name(g);
    $('rulebadge').textContent = rules[+g.misere];
    $('rulebadge').classList.toggle('reverse', g.misere);
    for (const id of ['takebar', 'tools']) $(id).hidden = review;
    for (const id of ['scrub', 'reviewtools']) $(id).hidden = !review;
    document.querySelector('.keys').hidden = review;
  }
  function draw() {
    heading();
    $('bits').hidden = true;
    board(g);
    $('turn').textContent = cpu() ? '电脑思考中…' : '轮到' + who(g.turn);
    $('turn').classList.toggle('rival', !!g.turn);
    $('left').textContent = '第 ' + (g.moves.length + 1) + ' 手　余 ' + E.total(g.heaps) + ' 颗';
    $('undo').disabled = E.undo(g) === g;
    $('hint').disabled = cpu();
    $('log').textContent = g.moves.slice(-3).map((move, i, arr) => {
      const k = g.moves.length - arr.length + i;
      return (k + 1) + '　' + who((g.first + k) % 2) + ' · ' + moveName(move);
    }).join('\n');
    selection();
  }
  function selection() {
    const busy = cpu(), max = g.heaps[row];
    [...$('board').children].forEach((line, i) => {
      const on = !busy && row === i;
      line.classList.toggle('selected', on);
      line.lastChild.textContent = on ? max + '→' + (max - count) : g.heaps[i];
      [...line.children[1].children].forEach((gem, j) => {
        gem.classList.toggle('mark', on && j < count);
        if (!busy) gem.setAttribute('aria-pressed', String(on && j + 1 === count));
      });
    });
    $('less').disabled = busy || count === 1;
    $('more').disabled = $('all').disabled = busy || count === max;
    $('take').disabled = busy;
    $('amount').textContent = busy ? '等待' : '取 ' + count + ' 颗';
    $('topic').textContent = busy ? '对方回合' : '第 ' + (row + 1) + ' 堆 · 取 ' + count + ' 颗';
    const last = count === E.total(g.heaps);
    $('message').textContent = busy ? '电脑正在选择石堆。' : hint ||
      (last ? (g.misere ? '取完最后一颗会输！' : '取完最后一颗即可获胜。') :
        g.moves.length === 0 ? '点从左数第几颗就取几颗，金色表示待取。' :
        '取后这堆剩 ' + (max - count) + ' 颗，全场剩 ' + (E.total(g.heaps) - count) + ' 颗。');
  }
  function pick(i, n, advice = '') {
    if (view !== 'play' || cpu() || !g.heaps[i]) return;
    row = i;
    count = Math.min(g.heaps[row], Math.max(1, n));
    hint = advice;
    tone([370 + count * 43]);
    selection();
  }
  click('less', () => pick(row, count - 1));
  click('more', () => pick(row, count + 1));
  click('all', () => pick(row, g.heaps[row]));
  click('take', () => { if (!cpu()) commit(row, count); });
  // A mouse selection followed by Space confirms it. Keep Tab navigation native.
  $('play').addEventListener('click', e => {
    const control = e.target.closest('button');
    if (e.detail && control?.matches('.stone,#less,#more,#all,#hint,#undo')) control.blur();
  });
  click('undo', () => {
    const prior = E.undo(g);
    if (view !== 'play' || prior === g) return;
    clearTimeout(timer);
    g = prior;
    checkpoint();
    tone([494, 330]);
    beginTurn();
  });
  click('explain', () => popup('把一堆拆成几份', [
    '把每堆的数量拆成 8、4、2、1 的和，每个数最多用一次。例如 7 拆成 4＋2＋1。',
    '每列显示有几堆用到了这一份。比如三堆 3、5、7 都用到 1，4 和 2 则各有两堆用到。',
    '把 3 减到 2，四列就都成了偶数。普通局把这种局面留给对手，之后总能恢复全偶。',
    '取尽者负时，只剩一堆大于一就换策略，给对手留奇数堆单颗石。'
  ]));
  click('hint', () => {
    if (cpu()) return;
    const m = E.advise(g);
    g = {...g, assisted: true};
    checkpoint();
    const after = E.play(g, m.row, m.take);
    pick(m.row, m.take, !m.best ? '已无必胜走法。试试这步，等待对方失误。' :
      after.winner !== null ? '取尽即可获胜。' : '建议取金色石。走后' + E.analysis(after.heaps, g.misere).text);
  });
  function animateTake(i, n) {
    if (reduced.matches) return;
    const stones = $('board').children[i].querySelectorAll('.stone i');
    for (const piece of [...stones].slice(0, n)) {
      const box = piece.getBoundingClientRect(), ghost = document.createElement('i');
      ghost.className = 'ghost';
      Object.assign(ghost.style, {width: box.width + 'px', left: box.left + 'px', top: box.top + 'px'});
      document.body.append(ghost);
      setTimeout(() => ghost.remove(), 620);
    }
  }
  function commit(i, n) {
    if (view !== 'play') return;
    clearTimeout(timer);
    animateTake(i, n);
    g = E.play(g, i, n);
    checkpoint();
    if (g.winner !== null) {
      tone(g.winner === 0 || g.level === 3 ? [392, 494, 587, 784, 988] : [392, 330, 247, 196], .105);
      result();
    } else {
      tone([523, 659, 784, 880, 1047].slice(0, n), .047);
      beginTurn();
    }
  }

  function result() {
    screen('result');
    const quick = g.mode === 'quick', win = g.winner === 0;
    const errors = E.missed(g);
    $('tag').textContent = summary(g);
    $('outcome').textContent = g.level === 3 ? who(g.winner) + '获胜' :
      !win ? '电脑获胜' : quick ? '你赢了' : g.mode === 'voyage' && g.index === E.maps.voyage.length - 1 ? '远航通关' : '闯关成功';
    $('reason').textContent = who(1 - g.turn) + '取走最后一颗，' + rules[+g.misere] + '。';
    $('stars').textContent = quick || !win ? '' : stars(g.assisted ? 1 : errors[0] ? 2 : 3);
    $('score').textContent = '共 ' + g.moves.length + ' 手　' + who(0) + '失误 ' + errors[0] +
      ' 次　' + who(1) + '失误 ' + errors[1] + (g.assisted ? ' · 已用辅助' : '');
    $('again').textContent = quick ? '再来一局' : !win ? '再试本关' :
      g.index + 1 < E.maps[g.mode].length ? '下一关' : '查看关卡';
    $('repeat').hidden = !quick && !win;
    $('repeat').textContent = quick ? '原局重开' : '重玩本关';
    $('chart').hidden = quick;
  }
  click('again', () => {
    if (g.mode === 'quick') {
      const classic = g.initial.length < 3 || g.initial.join() === '3,5,7';
      return enter(E.quick(g.level, g.misere, g.first, classic ? 0 : g.initial.length));
    }
    if (g.winner !== 0) return enter(E.start(g));
    if (g.index + 1 < E.maps[g.mode].length) return enter(E.stage(g.mode, g.index + 1));
    atlas(g.mode);
  });
  click('repeat', () => enter(E.start(g)));
  click('chart', () => atlas(g.mode));
  click('replay', () => review(g, 'result'));
  function review(game, origin) {
    g = game;
    returnTo = origin;
    screen('review');
    heading();
    $('return').textContent = origin === 'result' ? '返回结算' : '主菜单';
    $('slider').max = g.moves.length;
    $('mistake').disabled = E.total(E.missed(g)) === 0;
    seek(0);
  }
  function seek(index) {
    reviewAt = Math.max(0, Math.min(index, g.moves.length));
    const state = E.frame(g, reviewAt), move = g.moves[reviewAt - 1];
    board(state, move);
    $('slider').value = reviewAt;
    $('prev').disabled = !reviewAt;
    $('next').disabled = reviewAt === g.moves.length;
    $('turn').textContent = reviewAt ? '第 ' + reviewAt + ' / ' + g.moves.length + ' 手' : '初始局面';
    $('turn').classList.remove('rival');
    $('left').textContent = '余 ' + E.total(state.heaps) + ' 颗';
    $('topic').textContent = move ? who(1 - state.turn) + ' · ' + moveName(move) : who(g.first) + '先手';
    let text = '划线表示本手取走的石头。失误指把必胜局面交还给对方。';
    if (move) {
      const before = E.frame(g, reviewAt - 1), best = E.advise(before);
      if (!best.best) text = '此前处于劣势，没有必胜走法。';
      else if (E.winning(state.heaps, g.misere)) text = '这步失误。可以改从' + moveName([best.row, best.take]) + '。';
      else text = '好棋！没有给对方留下必胜走法。';
    }
    $('message').textContent = text;
    const detail = E.analysis(state.heaps, g.misere);
    $('log').textContent = state.winner !== null ? who(state.winner) + '获胜 · ' + rules[+g.misere] :
      who(state.turn) + '接手。' + detail.text;
    $('bits').hidden = !detail.columns || state.winner !== null;
    if (!$('bits').hidden) {
      $('columns').replaceChildren(...detail.columns.map(({bit, count}) => {
        const cell = document.createElement('span');
        cell.textContent = bit + ' 位';
        const value = document.createElement('b');
        value.textContent = count + ' 堆';
        if (count % 2) cell.className = 'odd';
        cell.append(value);
        return cell;
      }));
    }
  }
  click('prev', () => seek(reviewAt - 1));
  click('next', () => seek(reviewAt + 1));
  $('slider').addEventListener('input', e => seek(Number(e.target.value)));
  click('mistake', () => {
    for (let i = 0; i < g.moves.length; i++) {
      const k = (reviewAt + i) % g.moves.length;
      if (E.winning(E.frame(g, k).heaps, g.misere) && E.winning(E.frame(g, k + 1).heaps, g.misere)) {
        seek(k + 1);
        break;
      }
    }
  });
  click('return', () => returnTo === 'result' ? result() : home());

  window.addEventListener('keydown', e => {
    if (view !== 'play' || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
        document.querySelector('dialog[open]') || e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')) return;
    if (e.code === 'KeyP' || e.key === 'Escape') {
      if (!e.repeat) pause();
      return;
    }
    if (cpu()) return;
    if (/^[1-6]$/.test(e.key)) pick(Number(e.key) - 1, 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const dir = e.key === 'ArrowUp' ? -1 : 1, size = g.heaps.length;
      let i = row;
      do { i = (i + dir + size) % size; } while (!g.heaps[i]);
      pick(i, 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') pick(row, count + (e.key === 'ArrowLeft' ? -1 : 1));
    else if (e.code === 'Space' || e.key === 'Enter') {
      if (e.repeat && e.target === $('take')) e.preventDefault();
      if (e.target.closest?.('button,a')) return;
      if (!e.repeat) commit(row, count);
    } else return;
    e.preventDefault();
    if (e.key.startsWith('Arrow') || /^[1-6]$/.test(e.key)) document.activeElement?.blur();
  });
  soundLabel();
  home();
})();
