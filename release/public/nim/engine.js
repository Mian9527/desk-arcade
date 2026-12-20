'use strict';

const Nim = (() => {
  const levels = ['学徒', '棋手', '宗师', '同屏双人'];
  const regions = ['月牙湾', '落星礁', '丹霞海', '龙门潮'];
  const modes = ['quick', 'puzzle', 'voyage'];
  const total = heaps => heaps.reduce((a, b) => a + b, 0);
  const xor = heaps => heaps.reduce((a, b) => a ^ b, 0);
  const rand = (list, rng) => list[Math.floor(rng() * list.length)];
  const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  function check(ok) {
    if (!ok) throw new Error('棋局数据有误');
  }

  // The empty misère board is a win for the player who would move next.
  function winning(heaps, misere) {
    if (misere && heaps.every(n => n <= 1)) return total(heaps) % 2 === 0;
    return xor(heaps) !== 0;
  }
  function analysis(heaps, misere) {
    const large = heaps.filter(n => n > 1).length;
    if (misere && large <= 1) {
      const singles = heaps.filter(n => n === 1).length;
      if (!large) return {text: '只剩 ' + singles + ' 堆单颗石，接手奇数堆会输。'};
      return {text: '已有 ' + singles + ' 堆单颗石。把仅剩的大堆' +
        (singles % 2 ? '取空' : '取到剩一颗') + '，给对方留奇数堆。'};
    }
    const columns = [8, 4, 2, 1].map(bit => ({
      bit, count: heaps.filter(n => n & bit).length
    }));
    const odds = columns.filter(c => c.count % 2).length;
    return {columns, text: odds ? '有 ' + odds + ' 列为奇数，接手方有必胜走法。' :
      '每列都是偶数，接手方没有必胜走法。'};
  }

  function choices(heaps, misere) {
    const list = [];
    heaps.forEach((n, row) => {
      const next = heaps.slice();
      for (let take = 1; take <= n; take++) {
        next[row]--;
        list.push({row, take, best: !winning(next, misere)});
      }
    });
    return list;
  }

  function advise(game, level = 2, rng = Math.random) {
    const list = choices(game.heaps, game.misere);
    if (!list.length) return null;
    const wins = list.filter(m => m.best);
    if (level === 2 && wins.length) {
      const biggest = Math.max(...wins.map(m => m.take));
      return rand(wins.filter(m => m.take === biggest), rng);
    }
    if (wins.length && rng() < [0.16, 0.69][level]) return rand(wins, rng);
    // Leave a difficult choice on the board when there is no forced win.
    const small = list.filter(m => m.take <= 2);
    return rand(level === 2 || rng() < 0.4 ? small : list, rng);
  }

  function stages(entries) {
    return entries.map(([name, shape, rule, level = 2]) => ({
      name, initial: [...shape].map(Number), misere: !!rule, level
    }));
  }
  const puzzle = stages([
    ['双生', '12', 0], ['独留', '4', 1],
    ['照影', '23', 0], ['孤帆', '13', 1],
    ['两岸', '122', 0], ['三盏灯', '112', 1],
    ['暗礁', '124', 0], ['断桥', '1113', 1],
    ['回旋', '1134', 0], ['潮眼', '11223', 1]
  ]);
  const voyage = stages([
    ['初渡', '24', 0, 0], ['碎浪', '135', 0, 0], ['沉沙', '134', 1, 0],
    ['晚照', '235', 0, 0], ['月钩', '114', 1, 1], ['双桅', '345', 0, 1],
    ['天秤', '1135', 0, 1], ['飞沫', '234', 1, 1], ['赤尾', '256', 0, 1],
    ['风铃', '3345', 1, 1], ['穿云', '2457', 0, 1], ['沉星', '1358', 1, 2],
    ['浮屿', '23456', 0, 1], ['珠链', '12233', 1, 1], ['霞光', '23457', 0, 2],
    ['远雷', '14568', 1, 1], ['夜航', '23578', 0, 2], ['鲸歌', '223588', 1, 2],
    ['逆流', '134679', 1], ['天梯', '246789', 0], ['破雾', '345789', 1],
    ['海市', '123789', 0], ['金鳞', '467899', 0], ['跃龙门', '357889', 1]
  ]);
  const maps = {puzzle, voyage};
  function quick(level = 0, misere = false, first = 0, count = 0, rng = Math.random) {
    check(count === 0 || valid(count, 6) && count >= 3);
    const initial = count ? Array.from({length: count}, () => 1 + Math.floor(rng() * 9)) : [3, 5, 7];
    if (!winning(initial, misere)) initial[0] = initial[0] === 9 ? 8 : initial[0] + 1;
    return start({mode: 'quick', index: 0, initial, level, misere, first});
  }
  function stage(mode, index) {
    check(['puzzle', 'voyage'].includes(mode) && valid(index, maps[mode].length - 1));
    return start({...maps[mode][index], mode, index, first: 0});
  }
  function start({mode, index, initial, level, misere, first}) {
    check(modes.includes(mode) && valid(level, 3) && valid(first, 1) && typeof misere === 'boolean');
    check(Array.isArray(initial) && initial.length >= 1 && initial.length <= 6 &&
      [...initial].every(n => valid(n, 9) && n > 0));
    if (mode === 'quick') check(index === 0);
    else {
      check(valid(index, maps[mode].length - 1));
      const target = maps[mode][index];
      check(level === target.level && first === 0 && misere === target.misere &&
        initial.join() === target.initial.join());
    }
    return {mode, index, initial: initial.slice(), level, misere, first,
      heaps: initial.slice(), turn: first, winner: null, moves: [], assisted: false};
  }
  function play(g, row, take) {
    check(g.winner === null && valid(row, g.heaps.length - 1) &&
      valid(take, g.heaps[row]) && take > 0);
    const heaps = g.heaps.slice();
    heaps[row] -= take;
    const turn = 1 - g.turn;
    const winner = total(heaps) ? null : g.misere ? turn : g.turn;
    return {...g, heaps, turn, winner, moves: [...g.moves, [row, take]]};
  }
  function frame(g, n) {
    check(valid(n, g.moves.length) && n <= 54);
    let state = start(g);
    for (let i = 0; i < n; i++) {
      const pair = g.moves[i];
      check(Array.isArray(pair) && pair.length === 2);
      state = play(state, ...pair);
    }
    return {...state, assisted: g.assisted};
  }
  function undo(g) {
    const back = g.level === 3 || g.turn === 1 ? 1 : 2;
    if (g.moves.length < back || g.winner !== null) return g;
    return {...frame(g, g.moves.length - back), assisted: true};
  }
  function missed(g) {
    let prev = start(g);
    const errors = [0, 0];
    for (const move of g.moves) {
      const next = play(prev, ...move);
      if (winning(prev.heaps, g.misere) && winning(next.heaps, g.misere)) errors[prev.turn]++;
      prev = next;
    }
    return errors;
  }
  function fresh() {
    return {version: 1, sound: true, quick: null, puzzle: null, voyage: null,
      last: null, marks: {puzzle: puzzle.map(() => 0), voyage: voyage.map(() => 0)},
      games: [0, 0, 0, 0], wins: [0, 0, 0, 0]};
  }
  function unlocked(book, mode, index) {
    return mode === 'puzzle' || index === 0 || book.marks.voyage[index - 1] > 0;
  }
  function record(book, g) {
    book[g.mode] = g.winner === null ? g : null;
    if (g.winner === null) return;
    book.last = g;
    if (g.mode === 'quick') {
      book.games[g.level]++;
      if (g.winner === 0) book.wins[g.level]++;
    } else if (g.winner === 0) {
      const marks = book.marks[g.mode];
      const rating = g.assisted ? 1 : missed(g)[0] ? 2 : 3;
      marks[g.index] = Math.max(rating, marks[g.index]);
    }
  }
  // Replay the transcript instead of trusting saved turn, heap or outcome fields.
  function restore(raw) {
    const book = fresh();
    if (raw == null) return book;
    try {
      check(typeof raw === 'string' && raw.length <= 40000);
      const data = JSON.parse(raw);
      check(data.version === 1 && typeof data.sound === 'boolean');
      book.sound = data.sound;
      for (const mode of ['puzzle', 'voyage']) {
        for (const i of maps[mode].keys()) {
          const v = data.marks?.[mode]?.[i];
          if (valid(v, 3) && (!v || unlocked(book, mode, i))) book.marks[mode][i] = v;
          else book.damaged = true;
        }
      }
      for (const i of levels.keys()) {
        const n = data.games?.[i], w = data.wins?.[i];
        if (valid(n, Number.MAX_SAFE_INTEGER) && valid(w, n)) {
          book.games[i] = n;
          book.wins[i] = w;
        } else book.damaged = true;
      }
      for (const key of [...modes, 'last']) {
        const g = data[key];
        if (g === null) continue;
        try {
          check(Array.isArray(g.moves) && typeof g.assisted === 'boolean');
          const state = frame(g, g.moves.length);
          check(key === 'last' ? state.winner !== null : state.mode === key && state.winner === null);
          check(state.mode === 'quick' || unlocked(book, state.mode, state.index));
          book[key] = state;
        } catch { book.damaged = true; }
      }
    } catch { book.damaged = true; }
    return book;
  }
  function save(storage, book) {
    try {
      storage.setItem('nim.tide.v1', JSON.stringify(book));
      return true;
    } catch { return false; }
  }
  return {levels, regions, maps, total, xor, winning, analysis, choices, advise, quick, stage, start,
    play, frame, undo, missed, fresh, unlocked, record, restore, save};
})();
if (typeof module !== 'undefined') module.exports = Nim;
