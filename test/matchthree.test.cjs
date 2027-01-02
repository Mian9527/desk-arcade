'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../release/public/matchthree/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('初始棋盘无现成三连且至少存在一步可消，10 个关卡都可生成', () => {
  for (let level = 1; level <= 10; level++) {
    for (let seed = 1; seed <= 4; seed++) {
      const s = M.create(level, seeded(level * 31 + seed));
      assert.equal(s.cells.length, 64);
      assert.ok([...s.cells].every(v => v >= 1 && v <= M.COLORS));
      assert.equal(M.findMatches(s.cells).size, 0);
      assert.equal(M.hasMove(s.cells), true);
      assert.ok(M.hint(s.cells));
      assert.equal(s.moves, M.LEVELS[level - 1].moves);
      assert.equal(s.target, M.LEVELS[level - 1].target);
    }
  }
});

test('横竖三连与四连、五连识别', () => {
  const cells = new Int8Array(64);
  // 横三：第 6 行 1,2,3 列
  cells[6 * 8 + 1] = 1; cells[6 * 8 + 2] = 1; cells[6 * 8 + 3] = 1;
  // 竖四：第 5 列 0,1,2,3 行
  for (let r = 0; r < 4; r++) cells[r * 8 + 5] = 2;
  // 竖五：第 7 列 3,4,5,6,7 行
  for (let r = 3; r < 8; r++) cells[r * 8 + 7] = 3;
  const m = M.findMatches(cells);
  assert.equal(m.size, 12);
  assert.equal(m.has(6 * 8 + 1) && m.has(6 * 8 + 2) && m.has(6 * 8 + 3), true);
  for (let r = 0; r < 4; r++) assert.equal(m.has(r * 8 + 5), true);
  for (let r = 3; r < 8; r++) assert.equal(m.has(r * 8 + 7), true);
  assert.equal(m.has(0 * 8 + 1), false);
  const none = new Int8Array(64);
  for (let i = 0; i < 64; i++) none[i] = (Math.floor(i / 8) + i % 8) % 2;
  assert.equal(M.findMatches(none).size, 0);
});

test('无效交换不消耗步数也不改棋盘；合法交换计分、补满并消耗一步', () => {
  const rng = seeded(77);
  const s = M.create(1, rng);
  const before = s.cells.slice();
  const pair = (() => {
    for (let i = 0; i < 63; i++) {
      const a = i, b = (i % 8 === 7) ? i + 8 : i + 1;
      if (b >= 64 || !M.adjacent(a, b)) continue;
      M.swap(s.cells, a, b);
      const bad = M.findMatches(s.cells).size === 0;
      M.swap(s.cells, a, b);
      if (bad) return [a, b];
    }
    return null;
  })();
  assert.ok(pair);
  const movesBefore = s.moves;
  const bad = M.move(s, pair[0], pair[1], rng);
  assert.equal(bad.ok, false);
  assert.equal(s.moves, movesBefore);
  assert.equal(s.score, 0);
  assert.deepEqual(s.cells, before);
  assert.equal(M.move(s, 0, 10, rng).ok, false, '不相邻不能换');
  const h = M.hint(s.cells);
  assert.ok(h);
  const res = M.move(s, h[0], h[1], rng);
  assert.equal(res.ok, true);
  assert.ok(res.gained > 0);
  assert.equal(s.score, res.gained);
  assert.equal(s.moves, movesBefore - 1);
  assert.equal([...s.cells].every(v => v > 0 && v <= M.COLORS), true, '消除后应补满');
});

test('连锁消除、结算胜负与关卡推进', () => {
  const rng = seeded(9);
  const s = M.create(1, rng);
  s.score = s.target - 1;
  const h = M.hint(s.cells);
  const res = M.move(s, h[0], h[1], rng);
  assert.equal(res.ok, true);
  assert.equal(s.over, true);
  assert.equal(s.won, true);
  const lose = M.create(1, rng);
  lose.moves = 1;
  lose.score = 0;
  const h2 = M.hint(lose.cells);
  M.move(lose, h2[0], h2[1], rng);
  assert.equal(lose.over, true);
  assert.equal(lose.won, false);
  assert.equal(M.move(lose, 0, 1, rng).ok, false);
  // 手工连锁：中间列全为 1 时消除后上方下落再成新连。
  const cells = new Int8Array(64).fill(0);
  cells[7 * 8 + 0] = 1; cells[7 * 8 + 1] = 1; cells[7 * 8 + 2] = 2;
  cells[6 * 8 + 2] = 1;
  // 第 7 行 [1,1,2] 与第 6 行第 2 列 1 交换会变成 [1,1,1]。
  M.swap(cells, 7 * 8 + 2, 6 * 8 + 2);
  const r = M.resolve(cells, seeded(3));
  assert.ok(r.gained >= 30);
  assert.ok(r.cascades >= 1);
});

test('九个无解种子在死局时自动重排，保留进度且无额外扣步',()=>{
  for(const seed of [3381,3936,4081,4614,5141,5292,5864,5912,7403]){
    const rng=seeded(seed),s=M.create(seed%10+1,rng);
    let fixed=false;
    while(!s.over){
      const h=M.hint(s.cells),before=s.moves,score=s.score;
      assert.ok(h);
      const res=M.move(s,...h,rng);
      assert.ok(res.ok);
      assert.equal(s.moves,before-1);
      assert.equal(s.score,score+res.gained);
      if(res.reshuffled){
        fixed=true;
        assert.equal(M.findMatches(s.cells).size,0);
        assert.ok(M.hasMove(s.cells));
      }
    }
    assert.ok(fixed);
  }
});

test('三消入口显示全部关卡，按首个未过关推荐，通关后回到首关', () => {
  const window = {};
  const element = () => ({
    dataset: {}, children: [],
    append(...items) { this.children.push(...items); }
  });
  require('node:vm').runInNewContext(require('node:fs').readFileSync(
    require.resolve('../release/public/matchthree/levels.js'), 'utf8'
  ), { window, MatchThree: M, document: { createElement: element } });
  const grid = element();
  assert.equal(window.renderGemLevels(grid, [1, 3], { 1: 560 }), 2);
  assert.equal(grid.children.length, 10);
  assert.equal(grid.children[0].children[1].textContent, '✓ 560');
  assert.equal(grid.children[1].className, 'sel');
  assert.equal(grid.children[9].children[1].textContent, '目标 ' + M.LEVELS[9].target);
  const choices = [];
  const picker = element();
  window.renderGemLevels(picker, [1], {}, n => choices.push(n));
  assert.equal(picker.children[1].ariaPressed, 'true');
  picker.children[9].onclick();
  picker.children[3].onclick();
  assert.deepEqual(choices, [10, 4]);
  assert.equal(picker.children[3].ariaPressed, 'true');
  assert.equal(picker.children.filter(b => b.className.includes('sel')).length, 1);
  assert.equal(picker.children[9].ariaPressed, 'false');
  assert.equal(window.renderGemLevels(element(), M.LEVELS.map((_, i) => i + 1), {}), 1);
});
