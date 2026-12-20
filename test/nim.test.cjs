'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../release/public/nim/engine.js');
const seed = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

function custom(heaps, misere = false, first = 0, level = 3) {
  return E.start({mode: 'quick', index: 0, initial: heaps, level, misere, first});
}
function simulate(g, rng, human = 2, opponent = 2) {
  const limit = E.total(g.initial);
  while (g.winner === null) {
    assert.ok(g.moves.length < limit);
    const choice = E.advise(g, g.turn ? opponent : human, rng);
    const next = E.play(g, choice.row, choice.take);
    assert.equal(E.total(g.heaps) - E.total(next.heaps), choice.take);
    g = next;
  }
  assert.equal(E.total(g.heaps), 0);
  return g;
}

// Independent game-tree oracle. Equal heaps are interchangeable.
function oracle(misere) {
  const memo = new Map([['', misere]]);
  function win(heaps) {
    const a = heaps.filter(Boolean).sort((x, y) => x - y);
    const key = a.join(',');
    if (!memo.has(key)) {
      let found = false;
      outer: for (let i = 0; i < a.length; i++) {
        if (i && a[i] === a[i - 1]) continue;
        for (let n = 0; n < a[i]; n++) {
          if (!win(a.with(i, n))) {
            found = true;
            break outer;
          }
        }
      }
      memo.set(key, found);
    }
    return memo.get(key);
  }
  return win;
}

test('每次一堆，至少一颗；拒绝越界、非整数、空堆与结束后继续取', () => {
  const g = custom([2, 3]);
  assert.equal(E.choices(g.heaps, false).length, 5);
  for (const bad of [[0, 0], [1, -1], [1, 1.5], [0, '1'], [1, 4], [-1, 1], [2, 1], [NaN, 1]]) {
    assert.throws(() => E.play(g, ...bad));
  }
  for (const a of [[], [1, 0], [10], [2.5], [1, 2, 3, 4, 5, 6, 7]]) assert.throws(() => custom(a));
  const h = E.play(g, 0, 2);
  assert.deepEqual(g.heaps, [2, 3]);
  assert.deepEqual(h.heaps, [0, 3]);
  assert.throws(() => E.play(h, 0, 1));
  const end = E.play(h, 1, 3);
  assert.equal(end.winner, 1);
  assert.throws(() => E.play(end, 1, 1));
  assert.equal(E.advise(end), null);
});

test('普通和取尽者负，双方先手及单颗奇偶残局', () => {
  for (const first of [0, 1]) {
    for (const rule of [true, false]) {
      const g = custom([1], rule, first);
      assert.equal(E.play(g, 0, 1).winner, rule ? 1 - first : first);
      assert.equal(E.play(custom([3, 1], rule, first), 0, 3).winner, null);
      const two = E.play(custom([1, 1], rule, first), 0, 1);
      assert.equal(E.play(two, 1, 1).winner, rule ? first : 1 - first);
    }
  }
  assert.equal(E.advise(custom([5], true)).take, 4);
  assert.equal(E.advise(custom([1, 5], true)).take, 5);
  assert.equal(E.advise(custom([1, 1, 5], true)).take, 4);
});

test('独立递归穷举三堆各 0 至 9 颗的两种规则，校验全部候选步和宗师', () => {
  for (const misere of [false, true]) {
    const solve = oracle(misere);
    for (let i = 0; i < 1000; i++) {
      const heaps = [Math.floor(i / 100), Math.floor(i / 10) % 10, i % 10];
      assert.equal(E.winning(heaps, misere), solve(heaps));
      const info = E.analysis(heaps, misere);
      if (info.columns) assert.equal(info.columns.some(c => c.count % 2 === 1), solve(heaps));
      else assert.ok(misere && heaps.filter(n => n > 1).length <= 1);
      for (const {row, take, best} of E.choices(heaps, misere)) {
        assert.equal(best, !solve(heaps.with(row, heaps[row] - take)));
      }
      if (i) assert.equal(E.advise({heaps, misere}).best, solve(heaps));
    }
  }
});

test('复盘拆分数字及取尽者负的单大堆策略', () => {
  assert.deepEqual(E.analysis([3, 5, 7], false).columns.map(c => c.count), [0, 2, 2, 3]);
  assert.deepEqual(E.analysis([2, 5, 7], false).columns.map(c => c.count), [0, 2, 2, 2]);
  assert.match(E.analysis([1, 2, 0], true).text, /取空/);
  assert.match(E.analysis([1, 1, 7], true).text, /剩一颗/);
  assert.match(E.analysis([1, 1, 0], true).text, /奇数堆/);
});

test('所有残局与远航开局独立可解，连续模拟三星通关再读档', () => {
  const solvers = [oracle(false), oracle(true)];
  let book = E.fresh();
  const rng = seed(66);
  assert.equal(E.maps.puzzle.length, 10);
  assert.equal(E.maps.voyage.length, 24);
  assert.equal(E.unlocked(book, 'voyage', 1), false);
  assert.equal(E.unlocked(book, 'puzzle', 9), true);
  for (const mode of ['puzzle', 'voyage']) {
    for (const i of E.maps[mode].keys()) {
      const game = E.stage(mode, i);
      assert.ok(solvers[+game.misere](game.initial), mode + i);
      assert.equal(E.unlocked(book, mode, i), true);
      const end = simulate(game, rng);
      assert.equal(end.winner, 0);
      assert.deepEqual(E.missed(end), [0, 0]);
      assert.equal(simulate(game, rng, 2, game.level).winner, 0);
      E.record(book, end);
      book = E.restore(JSON.stringify(book));
      assert.equal(book.marks[mode][i], 3);
      assert.equal(book[mode], null);
      assert.deepEqual(book.last, end);
      assert.ok(!book.damaged);
    }
  }
});

test('三档电脑有区分，随机局可完整走完，首手选择有效', () => {
  const sample = custom([2, 3]);
  const hits = [0, 1, 2].map(level => {
    const rng = seed(17);
    return Array.from({length: 100}, () => E.advise(sample, level, rng)).filter(m => m.best).length;
  });
  assert.ok(hits[0] < hits[1] && hits[1] < hits[2]);
  assert.equal(hits[2], 100);
  const rng = seed(1219);
  for (const misere of [true, false]) for (const size of [0, 3, 4, 5, 6]) {
    for (const level of [0, 1, 2, 3]) for (const first of [0, 1]) {
      const g = E.quick(level, misere, first, size, rng);
      if (size) assert.equal(g.heaps.length, size);
      else assert.deepEqual(g.heaps, [3, 5, 7]);
      assert.equal(g.turn, first);
      assert.equal(E.winning(g.heaps, misere), true);
      const done = simulate(g, rng, 1, level % 3);
      assert.ok([0, 1].includes(done.winner));
      assert.equal(simulate(g, rng).winner, first);
    }
  }
  assert.equal(E.winning(E.quick(1, true, 0, 3, () => 0).heaps, true), true);
});

test('电脑行动前后悔棋、同屏悔棋、原形重开和逐帧复盘', () => {
  const g = E.quick(1, true, 1);
  const first = E.play(g, 1, 2);
  assert.equal(E.undo(first), first);
  const second = E.play(first, 2, 3);
  const third = E.play(second, 1, 1);
  assert.deepEqual(E.undo(second), {...first, assisted: true});
  assert.deepEqual(E.undo(third), E.undo(second));
  assert.deepEqual(E.start(E.undo(third)), g);
  assert.deepEqual(E.frame(third, 0), g);
  assert.deepEqual(E.frame(third, 2), second);
  assert.throws(() => E.frame(third, 4));
  const hot = E.quick(3);
  assert.deepEqual(E.undo(E.play(hot, 2, 7)), {...hot, assisted: true});
  const end = E.play(custom([1], true), 0, 1);
  assert.equal(E.undo(end), end);
});

test('复盘找失误，辅助只得一星，再次游玩保留最高星和快局战绩', () => {
  const book = E.fresh();
  let g = E.stage('voyage', 0);
  for (const pair of [[1, 1], [1, 3], [0, 2]]) g = E.play(g, ...pair);
  assert.deepEqual(E.missed(g), [1, 1]);
  E.record(book, {...g, assisted: true});
  assert.equal(book.marks.voyage[0], 1);
  E.record(book, g);
  assert.equal(book.marks.voyage[0], 2);
  E.record(book, {...g, assisted: true});
  assert.equal(book.marks.voyage[0], 2);
  E.record(book, E.play(custom([1], false, 0, 2), 0, 1));
  E.record(book, E.play(custom([1], true, 0, 2), 0, 1));
  assert.deepEqual(book.games, [0, 0, 2, 0]);
  assert.deepEqual(book.wins, [0, 0, 1, 0]);
});

test('三槽并存，按棋谱校正派生值，局部坏档不损及其余记录', () => {
  const book = E.fresh();
  book.sound = false;
  E.record(book, E.play(E.quick(), 0, 1));
  E.record(book, E.play(E.stage('puzzle', 2), 1, 1));
  E.record(book, E.play(E.stage('voyage', 0), 1, 2));
  const good = E.restore(JSON.stringify(book));
  assert.deepEqual(good, book);
  book.quick.heaps = [999];
  book.quick.turn = 0;
  book.quick.winner = 1;
  assert.deepEqual(E.restore(JSON.stringify(book)), good);
  book.puzzle.moves = [[1, 4]];
  book.voyage.initial = [4, 4];
  book.marks.voyage[8] = 3;
  const repaired = E.restore(JSON.stringify(book));
  assert.equal(repaired.damaged, true);
  assert.equal(repaired.puzzle, null);
  assert.equal(repaired.voyage, null);
  assert.equal(repaired.marks.voyage[8], 0);
  assert.deepEqual(repaired.quick, good.quick);
  assert.equal(repaired.sound, false);
  for (const raw of ['null', '{}', '{', 'x'.repeat(40001)]) assert.equal(E.restore(raw).damaged, true);
  assert.deepEqual(E.restore(null), E.fresh());
});

test('拒写和缺失存储不影响内存中续玩，记录键名隔离', () => {
  const book = E.fresh();
  E.record(book, E.quick());
  assert.equal(E.save(null, book), false);
  assert.equal(E.save({setItem() { throw Error('full'); }}, book), false);
  assert.deepEqual(book.quick, E.quick());
  const storage = new Map();
  assert.equal(E.save({setItem: (k, v) => storage.set(k, v)}, book), true);
  assert.deepEqual(E.restore(storage.get('nim.tide.v1')), book);
});

test('入口路径、脚本次序、控件引用和资源约束', () => {
  const dir = path.join(__dirname, '../release/public/nim');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const code = fs.readFileSync(path.join(dir, 'game.js'), 'utf8');
  assert.match(html, /<title>取石奇局<\/title>/);
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.ok(html.indexOf('/solo.js') < html.indexOf('src="game.js"'));
  assert.match(html, /href="\/"/);
  assert.doesNotMatch(html, /\son\w+=|<script(?! defer src=)|https?:/);
  const ids = [...html.matchAll(/\bid="(\w+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, id] of code.matchAll(/(?:\$|click)\('(\w+)'/g)) assert.ok(ids.includes(id), id);
  for (const file of fs.readdirSync(dir)) assert.match(file, /^[a-z]+\.(html|js|css|svg)$/);
});
