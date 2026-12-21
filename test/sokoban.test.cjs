'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../release/public/sokoban/engine.js');

const routes = [
  'R', 'ULD', 'UUULDURRD', 'ULURRRR', 'LLURURDDRU', 'URRLLDDRR', 'ULUULDURRDURRD',
  'ULDDULURRRDDLDLRRUURU', 'UULDDDRDRRRUU', 'LUDDURRUDD', 'UURRURRDD',
  'LLURRRRRRLLLLLLURRRRRRLLLLLLURRRRRR', 'ULUURDURD',
  'LLLURRRRDRUUDLLLUUULDDLDRRRR', 'UDDULRR', 'ULDDULURRRRDRUDLDLDRLLL', 'LULUR',
  'LUURRLLUURR', 'URRRRDRUUDLLLUUULLDDLDRRRRRURD', 'LLLUULLDDLDRRRUURRDRULLLUUULLDDLDRRRRRRULUR' ,
  'UURRRDDLLRURUULLDRURDLLLUULURRRRLDDDLLD',
  'RRDRRRLLLURLLLUURDLDRRDRRULLLRRURDRUDD',
  'LLDDRULLLUURURDDDUULDRDLULDUURURRRDDLLDLURULLDDRR',
  'RDRDDLDRRRUULULLDLDRURDLDRRLUUULUURDLDDRRULDLURUL',
  'LLULLDDRURRDLULLUUURRDDULLDDRRDRRULLUULLDDDRLUUURRDDLDLURRRDLULUURULDDDLD',
  'LULLDDDRDRRULDLULUUURRDDULLDDRUDDRRULULLULULDDURRDRUDRDDLUURUULLLDLDLDDR',
  'RRURDDDUULLLLDDRULURRRURRDDLDLDDLLUUUDDDRRUURURUULLDLLDDDDRRRUDLLLUUUURRURRDDLULLLDDDDRRURUDDLLLUUUUULDRDDDDRRUURURUU',
  'LLLLRRRUDRRULDLLLDLLURRRRRUUULLDRDRDLUUURDLDDRRULDLUULULLRRDRRULDDDRR',
  'DDLLLRRDDLLLLUUURLDDDRRRRUULLLRRRDDLLLLUURRDULLDDRRUULUULDDRRRRDDRULULULDLLUURDRDDDLLUURURRDRDRUUDLLULL',
  'LLDLLUURDDRDLLUUURURDDRRULLDLDDRRULLLRRRURULDLLUUDDRRULUULLRD',
  'RRRLLLLUURDRRDRUURUULDLLDLDRDRRUUDDLLULLDRURRDRULLLDRRULUURRLLDDRRURULDDLL',
  'LDDLLUURLDDRRUURRRDDLURULLLDRRURDULLUURDDLDRRLLLDLLUURRDRRUULDLDRRUUULLDRDDLDLLUURRDRUUDDLDL',
  'ULUURRRRRDRDDLUURULLLDDRLULLDRRUURRDRDDLURUULLLDLLUURDRRRRDDLURULLLDDRLUURRDRDDLULLLLURDRRRRUULLLLDDLLURUDLUDDRRRRRR',
  'UULUURDRDLURRRDLULLDDDRRUULDLURULULLDDRRURDRRULLDLLUDRRULULLDDRURULDDRRRR',
  'RLUURDDDDLDRRRLLUURRUULRDDLLULUURDDDDLDRUUUURDRDRRUULLDLLDRRUULDLLUURDDLDRRUURRRDD',
  'LLLDURRDLDLRURRDDDLLUDRRUUUULLLDRRRDDDLLUUDDRRUUUULLLDRRURDDULLLLLDDRULURRRDLURRLLLLDDRULURRRLLLURRD',
  'RRRLURDLLLURDDDDRRULDLUUURRUULDRDLULDDDRDRRRULDLLULLDRRRRULDLLUUUURURRRDDLRULLULDLLDRDDDRRULDRR',
  'LLULLRRDRRUDLLULLDLURRRDRRULUURDDLDLLULLDRURRDRULLLDRULLUURDLDDRRURRDLULLDLURRRDLURRRUULDRDLDLLULLUDRRDRRULLLULDRRRR',
  'LLUULLDDRRRLURLULLUURRDRDLLRUULLDDRRURRURRDLLLDLLLUURRDRDLDDRUDLLLUUUDDDRRUULRDRULURRURRDDLUR',
  'DDDLDDRRRLLLUURUURRRURDDDUULLLLDDLDRUUURRRRDDLLUDRRUULLLULDDDLDDRRRUUUDDDLLLUURDRDRULLLDRURRUDLLUUURRRLLLDDDRRUUDDLLL'
];

test('40 个关卡都能按路线通关，且箱子和目标数量一致', () => {
  assert.equal(S.LEVELS.length, 40);
  assert.equal(routes.length, 40);
  const dir = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  for (let i = 0; i < S.LEVELS.length; i++) {
    const s = S.load(i);
    assert.equal(s.boxes.size, s.goals.size, '第 ' + (i + 1) + ' 关');
    assert.equal(S.won(s), false);
    for (const ch of routes[i]) {
      assert.equal(S.move(s, ...dir[ch]), true, '第 ' + (i + 1) + ' 关 ' + ch);
    }
    assert.equal(S.won(s), true, '第 ' + (i + 1) + ' 关未通关');
    assert.equal(s.moves, routes[i].length);
    assert.ok(s.pushes <= s.moves);
    if (i >= 20) {
      assert.ok(s.boxes.size >= 3);
      assert.equal(s.pushes, S.LEVELS[i].par);
    }
  }
});

test('墙和箱子阻挡移动，推箱记入步数并可逐步撤销', () => {
  const s = S.load(0);
  assert.equal(S.move(s, -1, 0), false);
  assert.equal(S.move(s, 0, -1), false);
  assert.equal(S.move(s, 0, 1), true);
  assert.equal(s.pushes, 1);
  assert.equal(s.moves, 1);
  assert.equal(S.won(s), true);
  assert.equal(S.move(s, 0, 1), false);
  assert.equal(S.undo(s), true);
  assert.equal(S.won(s), false);
  assert.equal(s.moves, 0);
  assert.equal(s.pushes, 0);
  assert.equal(S.undo(s), false);
  const s2 = S.load(2);
  assert.equal(S.move(s2, 0, -1), true);
  assert.equal(S.move(s2, 0, -1), true);
  const before = [...s2.boxes].sort().join(',');
  const p = s2.player;
  assert.equal(S.move(s2, 0, -1), false);
  assert.equal(s2.player, p);
  assert.equal([...s2.boxes].sort().join(','), before);
  // 箱子被墙挡住：把箱子推到第 2 行后继续往左，玩家和箱子都不动。
  const s3 = S.load(2);
  assert.equal(S.move(s3, 0, -1), true);
  assert.equal(S.move(s3, 0, -1), true);
  assert.equal(S.move(s3, 0, -1), false);
  assert.equal(s3.moves, 2);
  S.reset(s2);
  assert.equal(s2.moves, 0);
  assert.equal(s2.player, S.load(2).player);
});

test('关卡数据自检会拒绝坏地图', () => {
  assert.throws(() => S.load(99));
  assert.throws(() => S.load(-1));
});

test('挑战关按推动次数评星，未完成时没有星，撤销恢复预算',()=>{
  const s=S.load(20);
  assert.equal(S.stars(s),0);
  const dir={U:[-1,0],D:[1,0],L:[0,-1],R:[0,1]};
  for(const key of routes[20])S.move(s,...dir[key]);
  assert.equal(S.stars(s),3);
  assert.equal(S.stars({...s,pushes:s.pushes+3}),2);
  assert.equal(S.stars({...s,pushes:s.pushes+4}),1);
  const before=s.pushes;
  while(s.pushes===before&&s.history.length)S.undo(s);
  assert.equal(s.pushes,before-1);
  assert.equal(S.stars(s),0);
});
