'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Round, profile, cost, buy, menu, foods, markets, plan, invitations, expansion,
  expand, judge, readTiming, centerWindow, position, recommendLead, crowns } = require('../release/public/sushi/engine.js');
const art = require('../release/public/sushi/art.js');
const Kit = require('../release/public/sushi/audio.js');

const fresh = (data = {}, mode = 'lunch') => new Round(mode, data, () => 0);
function fill(r) {
  for (const item of r.recipe.items) assert.ok(r.add(item));
}
function serve(r) {
  fill(r);
  assert.equal(r.action().type, 'shape');
  const out = r.action();
  assert.equal(out.type, 'serve');
  return out;
}
function runUntilClose(r, interval) {
  while (!r.end) {
    r.advance(interval);
    if (r.guest && !r.end) serve(r);
  }
}
test('sushi · 新手固定第一单，顺序错误可撤回，成形锁定食材', () => {
  const r = fresh();
  assert.equal(r.recipe.name, '鲑鱼握');
  assert.equal(r.action().type, 'more');
  assert.equal(r.add(42), false);
  r.add(1);
  assert.equal(r.action().type, 'wrong');
  assert.ok(r.undo());
  assert.equal(r.undo(), false);
  fill(r);
  assert.equal(r.add(3), false);
  assert.equal(r.action().type, 'shape');
  assert.equal(r.undo(), false);
  assert.equal(r.action().recipe.id, 0);
  assert.deepEqual(r.items, []);
  assert.equal(r.recipe.id, 1);
  assert.equal(r.combo, 1);
});
test('sushi · 换单后独立备餐，自动接单时恢复原来的成品', () => {
  const r = fresh();
  r.advance(8);
  fill(r);
  r.action();
  assert.equal(r.select(2), false);
  assert.equal(r.select(1), true);
  assert.deepEqual(r.items, []);
  assert.equal(r.shaped, false);
  serve(r);
  assert.equal(r.selected, 0);
  assert.ok(r.shaped);
  assert.equal(r.action().type, 'serve');
  assert.ok(!r.select(0));
});
test('sushi · 同一拍奖励一次，半拍不加分，双拍加成和双倍时限准确', () => {
  const r = fresh();
  assert.equal(serve(r).hits, 1);
  r.advance(r.period / 2);
  assert.equal(serve(r).hits, 0);
  const p = fresh();
  for (let i = 0; i < 3; i++) {
    fill(p);
    assert.ok(p.action().gold);
    p.advance(p.period);
    const out = p.action();
    assert.equal(out.hits, 2);
    // Rice + fish, two hits, two center bonuses, rising rhythm chain and ordinary combo.
    assert.equal(out.points, (80 + 50 + 30 + 20*(i+1) + 5*i) * (i === 2 ? 2 : 1));
    assert.equal(out.coins, 4);
    p.advance(p.period);
  }
  assert.equal(p.perfect, 3);
  assert.equal(p.centers, 6);
  assert.equal(p.longest, 3);
  assert.ok(p.fever);
  p.advance(10);
  assert.equal(p.fever, false);
});
test('sushi · 金心、绿区、抢拍、拖拍与同拍重复判定，节拍条同步', () => {
  for (const bpm of [84, 104, 124, 132]) {
    const period = 60 / bpm;
    for (let beat = 1; beat <= 8; beat++) {
      for (const offset of [-.2, -.12, -centerWindow, 0, centerWindow, .12, .2]) {
        const time = beat * period + offset;
        const tap = judge(time, period, .12);
        assert.ok(Math.abs(Math.abs(position(time, period) - .5) * period - Math.abs(offset)) < 1e-7);
        assert.equal(tap.hit, Math.abs(offset) <= .12);
        assert.equal(tap.center, Math.abs(offset) <= centerWindow);
        assert.equal(tap.ms, Math.round(offset * 1000));
        if (!tap.hit) assert.equal(tap.grade, offset < 0 ? 'early' : 'late');
      }
      assert.match(readTiming(judge(beat * period, period, .12, beat)), /同一拍/);
    }
  }
});
test('sushi · 误选直接改正，事件延迟可校正，不接受跨拍回退', () => {
  const r = fresh();
  r.add(0);
  r.add(3);
  assert.equal(r.correct, false);
  assert.ok(r.add(1));
  assert.deepEqual(r.items, [0, 1]);
  r.advance(.15);
  assert.equal(r.action(.05).tap.grade, 'center');
  r.advance(.22);
  assert.equal(r.action(0).tap.hit, false);
  assert.equal(r.chain, 0);
});
test('sushi · 试拍以六次偏差的中位数建议修正，忽略离群值，拒绝不稳定采样', () => {
  const samples = (...values) => values.map((ms, index) => ({ ms, index }));
  assert.equal(recommendLead(samples(40, 60), 0), null);
  assert.equal(recommendLead(samples(-130, -85, -40, 17, 53, 63), 0), null);
  assert.equal(recommendLead(samples(83, 78, -160, 84, 85, 250), 30), 110);
  assert.equal(recommendLead(samples(-71, -74, -76, -75, -78, -80), -60), -100);
  assert.equal(recommendLead(samples(54, 55, 62, 66, 73, 68), 180), 200);
  assert.equal(recommendLead(samples(0, 15, 12, -3, 10, 1), 20), 20);
});
test('sushi · 早期沿用普通经营，第 3 天起六天轮遍所有街区组合，拒绝越级', () => {
  assert.deepEqual(invitations(2), []);
  const pairs = Array.from({ length: 6 }, (_, i) => invitations(i+3).sort().join(''));
  assert.equal(new Set(pairs).size, 6);
  assert.deepEqual(invitations(9), invitations(3));
  const p = profile({ day: 3 });
  assert.equal(plan('lunch', p, 0).market, -1);
  assert.equal(plan('shop', p, 3).market, -1);
  assert.equal(plan('shop', p, 0, true).master, false);
});
const visit = (id, extras = {}, master = false) => new Round('shop',
  { day: id % 2 === 0 ? 3 : 4, plates: 100, ...extras }, () => 0, id, master);
test('sushi · 花见桥要求先成形两份，不能靠快速连点冒领合盘', () => {
  const r = visit(1);
  fill(r);
  r.action();
  r.select(1);
  serve(r);
  assert.ok(r.hasPair);
  assert.equal(r.action().advanced, true);
  assert.equal(r.progress, 1);
  assert.ok(!r.hasPair);
  serve(r);
  serve(r);
  assert.equal(r.progress, 1);
  const slow = visit(1);
  fill(slow); slow.action();
  slow.select(1);
  serve(slow);
  slow.advance(3.1);
  assert.equal(slow.action().advanced, false);
});
test('sushi · 海风港按入座时刻算快送，换单不会刷新倒计时', () => {
  const r = visit(2);
  r.advance(7.1);
  r.select(1); r.select(0);
  assert.equal(serve(r).advanced, false);
  assert.equal(serve(r).advanced, true);
  assert.equal(r.progress, 1);
});
test('sushi · 快送优先考虑还能赶上的桌，低耐心时先救急，不打断玩家手上的订单', () => {
  const r = visit(2, { day: 12, seals: [0,0,2,0], stalls: [0,0,1,0] }, true);
  assert.equal(r.plan.limit, 6);
  // The opening special has three ingredients, hence fourteen seconds of patience.
  r.advance(5.8);
  assert.ok(r.fastTime(r.guests[0]) < .21);
  assert.equal(r.nextSeat(), 1);
  assert.equal(r.selected, 0);
  r.advance(2.2);
  assert.equal(r.guest.until - r.time, 6);
  assert.equal(r.nextSeat(), 0);
  assert.equal(r.select(1), true);
  r.add(0);
  r.advance(.5);
  assert.equal(r.selected, 1);
  assert.deepEqual(r.items, [0]);
});
test('sushi · 连续快速合盘自动选中已成形的搭档，下一对不必等待补位', () => {
  const r = visit(1, { day: 11 });
  for (let i = 0; i < 8; i++) {
    assert.ok(r.guests.filter(Boolean).length >= 2);
    const first = r.guest.id;
    fill(r); r.advance(.5); r.action();
    assert.ok(r.select(r.guests.findIndex(g => g && g.id !== first)));
    r.advance(.5);
    serve(r);
    assert.equal(r.guest.id, first);
    assert.equal(r.shaped, true);
    r.advance(.5);
    assert.equal(r.action().advanced, true);
  }
  assert.equal(r.progress, 8);
});
test('sushi · 快送救急根据真实出餐速度预留两盘时间，范围限制在 6 到 10 秒', () => {
  const r = visit(2, { day: 12, levels: [2,2,2], stalls: [1,1,1,1] });
  assert.equal(r.rushGuard, 6);
  r.advance(4);
  serve(r);
  assert.equal(r.rushGuard, 9);
  r.advance(5);
  assert.equal(r.rushGuard, 10);
  serve(r);
  serve(r);
  serve(r);
  assert.equal(r.rushGuard, 6);
});
test('sushi · 巡回按不同街区的金章胜场集冠，多余胜场可跨轮保留', () => {
  const r = visit(0, { goldWins: [1, 3, 2, 4], seals: [2] }, true);
  assert.equal(crowns(r.profile), 1);
  while (!r.end) {
    fill(r);
    r.action();
    r.advance(r.period);
    r.action();
    r.advance(2 * r.period);
  }
  const p = r.settle();
  assert.deepEqual(p.goldWins, [2, 3, 2, 4]);
  assert.equal(crowns(profile(JSON.parse(JSON.stringify(p)))), 2);
  const ordinary = visit(0, p);
  runUntilClose(ordinary, 2);
  assert.deepEqual(ordinary.settle().goldWins, p.goldWins);
});
test('sushi · 枫叶亭每四单一位金牌客，金章难度要双拍', () => {
  const r = visit(3);
  for (let i = 0; i < 9; i++) {
    assert.equal(r.guest.vip, i % 4 === 0);
    assert.equal(serve(r).advanced, i % 4 === 0);
    r.advance(r.period);
  }
  const hard = visit(3, { seals: [0, 0, 0, 2] }, true);
  assert.equal(hard.plan.master, true);
  assert.equal(serve(hard).advanced, false);
});
test('sushi · 灯火町金章、扩建、招牌菜和收益各只结算一次', () => {
  const r = visit(0, { stalls: [1], seals: [2] }, true);
  assert.equal(r.recipe, markets[0].special);
  while (!r.end) {
    if (r.guest) {
      fill(r); r.action();
      r.advance(r.period);
      if (r.end) break;
      const out = r.action();
      if (out.entered) assert.equal(r.feverEnd, r.time + 11);
    }
    r.advance(r.period);
  }
  assert.equal(r.end, 'win');
  assert.ok(r.completed);
  const p = r.settle();
  assert.equal(p.coins, r.coins + 15 + 80);
  assert.equal(p.seals[0], 4);
  assert.equal(p.records[0], r.progress);
  assert.equal(p.chain, r.longest);
  assert.equal(r.settle(), null);
  p.coins = 5000;
  assert.ok(expand(p, 0));
  assert.equal(p.coins, 5000 - expansion[1].coins);
  assert.equal(p.seals[0], 4);
  assert.equal(expand(p, 0), false);
  assert.equal(expand(p, -1), false);
});
test('sushi · 达成委托仍须保住口碑，未完成支线可正常过关', () => {
  const r = visit(2);
  for (let i = 0; i < 8; i++) serve(r);
  r.advance(60);
  assert.equal(r.end, 'empty');
  assert.ok(r.completed);
  const p = r.settle();
  assert.equal(p.coins, r.coins);
  assert.equal(p.seals[2], 0);
  const casual = visit(0);
  runUntilClose(casual, 3);
  assert.equal(casual.end, 'win');
  assert.equal(casual.progress, 0);
  assert.equal(casual.settle().day, 4);
});
test('sushi · 金章太鼓场要求至少一次正中，绿区边缘和同拍连点不能推进', () => {
  const r = visit(0, { seals: [2, 0, 0, 0] }, true);
  r.advance(.1);
  fill(r);
  r.action();
  r.advance(r.period);
  assert.equal(r.action().advanced, false);
  assert.equal(r.perfect, 1);
  r.advance(r.period);
  fill(r);
  r.action();
  r.advance(r.period - .1);
  assert.ok(r.action().advanced);
  assert.equal(serve(r).advanced, false);
});
test('sushi · 帮厨与宣传在第七天开放，胜负扣费，主动放弃不扣费，余额不足自动恢复常规目标', () => {
  const original = { day: 7, coins: 45, plates: 100 };
  const day = (strategy, data = {}) => new Round('shop', { ...original, ...data }, () => 0, -1, false, strategy);
  const helper = day(1), promo = day(2);
  assert.equal(helper.goal, 10);
  assert.equal(promo.goal, 16);
  assert.equal(day(2, { coins: 44 }).goal, 13);
  assert.equal(day(1, { day: 6 }).plan.strategy, 0);
  assert.equal(plan('lunch', profile(original), -1, false, 1).strategy, 0);
  assert.equal(helper.settle(), null);
  assert.equal(helper.profile.coins, 45);
  runUntilClose(helper, 5);
  assert.equal(helper.settle().coins, 45 + helper.coins + 15 - 35);
  runUntilClose(promo, 3);
  assert.equal(promo.settle().coins, promo.coins + 115);
  const loss = day(2);
  loss.advance(60);
  assert.equal(loss.settle().coins, 0);
  assert.equal(loss.settle(), null);
});
test('sushi · 旧存档保留基础进度，新字段限幅，四款招牌菜只在对应摊位出现', () => {
  const old = { day: 18, plates: 334, coins: 984, levels: [3,2,1], shop: 13000 };
  const p = profile(old);
  for (const k of Object.keys(old)) assert.deepEqual(p[k], old[k]);
  assert.deepEqual(p.seals, [0,0,0,0]);
  assert.deepEqual(p.stalls, [0,0,0,0]);
  assert.equal(p.lead, 0);
  assert.equal(profile({ lead: 301 }).lead, 200);
  assert.equal(profile({ lead: -101 }).lead, -100);
  for (const [i, m] of markets.entries()) {
    assert.notEqual(visit(i).recipe, m.special);
    const r = visit(i, { stalls: [3,3,3,3] });
    assert.equal(r.special, m.special);
    assert.ok(r.guests.some(g => g?.recipe === m.special));
    assert.match(art.dish(m.special.id), /<path/);
    assert.ok(m.items.every(n => foods[n]));
    assert.equal(new Round('lunch', r.profile).special, null);
    assert.equal(new Round('shop', r.profile).special, null);
  }
});
test('sushi · 鼓点按音频时钟预排，补帧不连响，静音和暂停可撤销尚未播放的声音', () => {
  const kit = new Kit();
  const voices = [];
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  kit.context = {
    state: 'running', currentTime: 3,
    createOscillator() {
      return { frequency: param, connect: x => x,
        start(t) { this.time = t; voices.push(this); },
        stop(t) { this.stopped = t ?? true; }, disconnect() { this.gone = true; } };
    },
    createGain: () => ({ gain: param, connect() {}, disconnect() {} })
  };
  kit.schedule(.3, .5, 100, false);
  assert.equal(voices.length, 2);
  assert.equal(voices[0].time, 3.1);
  kit.schedule(.31, .5, 100, false);
  assert.equal(voices.length, 2);
  kit.schedule(3.38, .5, 100, true, 0);
  assert.equal(voices.length, 5);
  kit.clear();
  assert.ok(voices.every(v => v.gone && v.stopped === true));
  assert.equal(kit.voices.size, 0);
  kit.enabled = false;
  kit.schedule(0, .5, 0, false);
  kit.feedback({ tap: judge(0, .5, .12) });
  assert.equal(voices.length, 5);
  kit.enabled = true;
  kit.schedule(0, .5, -100, false);
  assert.equal(voices[5].time, 3.1);
});
test('sushi · 自动补偿设备输出延迟，兼容手动调过时差的旧存档', () => {
  const kit = new Kit();
  assert.equal(kit.outputDelay, 0);
  kit.context = { outputLatency: .032, baseLatency: .01 };
  assert.equal(kit.outputDelay, 32);
  kit.context.outputLatency = .499;
  assert.equal(kit.outputDelay, 200);
  kit.context.outputLatency = NaN;
  assert.equal(kit.outputDelay, 0);
  assert.equal(profile({ lead: 0 }).manual, false);
  assert.equal(profile({ lead: 50 }).manual, true);
  assert.equal(profile({ lead: -60 }).manual, true);
  assert.equal(profile({ manual: true, lead: 0 }).manual, true);
  assert.equal(profile({ manual: false, lead: 10 }).manual, false);
});
test('sushi · 耐心耗尽扣心、断连、移除案板，三次提前打烊', () => {
  const r = fresh();
  serve(r);
  r.add(0);
  r.advance(21);
  assert.equal(r.lives, 2);
  assert.deepEqual(r.items, []);
  assert.equal(r.combo, 0);
  assert.equal(r.charge, 0);
  r.advance(65);
  assert.equal(r.end, 'empty');
  assert.equal(r.lives, 0);
  assert.ok(r.time < 75);
  assert.equal(r.add(0), false);
  assert.equal(r.action(), null);
  const p = r.settle();
  assert.equal(p.combo, 1);
  assert.equal(p.coins, r.coins);
  assert.equal(r.settle(), null);
});
test('sushi · 时间到但未达标，保留收入和菜谱，不会进入下一天', () => {
  const r = fresh({}, 'shop');
  runUntilClose(r, 9);
  assert.equal(r.end, 'quota');
  assert.equal(r.remaining, 0);
  assert.equal(r.served, 6);
  const p = r.settle();
  assert.equal(p.day, 1);
  assert.equal(p.plates, 6);
  assert.equal(p.coins, r.coins);
});
test('sushi · 75 秒午市胜利和两种独立纪录', () => {
  const r = fresh({ day: 9, shop: 520 });
  assert.equal(r.goal, 10);
  runUntilClose(r, 4);
  assert.equal(r.time, 75);
  assert.equal(r.end, 'win');
  const p = r.settle();
  assert.equal(p.day, 9);
  assert.equal(p.lunch, r.score);
  assert.equal(p.shop, 520);
  assert.equal(p.coins, r.coins + 15);
});
test('sushi · 小店逐日推进，难度有上限，解锁全部菜单', () => {
  let p = profile();
  const seen = new Set();
  for (let day = 1; day <= 14; day++) {
    const r = fresh(p, 'shop');
    assert.equal(r.goal, Math.min(17, 6 + day));
    assert.equal(r.day, day);
    while (!r.end) {
      r.advance(2.5);
      if (!r.end && r.guest) {
        assert.ok(r.recipe.unlock <= r.count);
        seen.add(r.recipe.id);
        serve(r);
      }
    }
    assert.equal(r.end, 'win');
    p = r.settle();
  }
  assert.equal(p.day, 15);
  assert.equal(seen.size, menu.length);
});
test('sushi · 放弃和重开不会重复计入收益或残留旧局', () => {
  const p = profile({ coins: 18, day: 4 });
  const r = fresh(p, 'shop');
  serve(r);
  r.advance(5);
  fill(r);
  assert.equal(r.settle(), null);
  const again = fresh(p, 'shop');
  assert.equal(again.score, 0);
  assert.equal(again.time, 0);
  assert.equal(again.lives, 3);
  assert.deepEqual(again.items, []);
  assert.equal(again.profile.coins, 18);
  assert.equal(again.day, 4);
});
test('sushi · 存档边界、消费校验和三种升级效果', () => {
  assert.deepEqual(profile(null), profile());
  assert.deepEqual(profile({ coins: -50, day: NaN, levels: [10,-1,'9'] }), profile({ levels:[3,0,0] }));
  const p = profile({ coins: cost(0) });
  assert.ok(buy(p, 0));
  assert.equal(p.coins, 0);
  assert.equal(buy(p, 1), false);
  p.coins = 5000;
  for (let i = 0; i < 3; i++) {
    while (p.levels[i] < 3) assert.ok(buy(p, i));
    assert.equal(buy(p, i), false);
  }
  const better = fresh(p), initial = fresh();
  assert.equal(better.guest.patience, initial.guest.patience + 6);
  better.advance(.15);
  initial.advance(.15);
  assert.ok(better.onBeat && !initial.onBeat);
  assert.equal(serve(better).coins, serve(initial).coins + 4);
});
test('sushi · 大步计时与逐帧计时的到客和离店结果一致', () => {
  for (const mode of ['shop', 'lunch']) {
    const slow = fresh({}, mode), fast = fresh({}, mode);
    slow.advance(70);
    for (let i = 0; i < 700; i++) fast.advance(.1);
    assert.deepEqual([slow.end,slow.lives,slow.time,slow.serial], [fast.end,fast.lives,fast.time,fast.serial]);
  }
});
test('sushi · 入口脚本顺序、独立资源与配方插图完整', () => {
  const dir = path.resolve(__dirname, '../release/public/sushi');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.match(html, /<title>猫掌寿司<\/title>/);
  const scripts = [...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts.slice(0,2), ['/chat.js','/solo.js']);
  for (const file of scripts.slice(2)) assert.ok(fs.existsSync(path.join(dir,file)));
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'cover.svg'),'utf8'), /<text|<image|<script/);
  for (const entry of menu) {
    assert.match(art.dish(entry.id), /<path/);
    for (const id of entry.items) assert.ok(foods[id] && /<(path|circle)\b/.test(art.food(id)));
  }
  for (let id = 0; id < 7; id++) assert.match(art.cat(id), /<path/);
});
