'use strict';

(function (root) {
  const SQ3 = Math.sqrt(3);
  const RES = 5;
  // 0 晶石 1 云木 2 星麦 3 浮鱼 4 熔砂
  const COST = {
    road: [0, 1, 0, 0, 1],
    camp: [0, 1, 1, 1, 1],
    port: [3, 0, 2, 0, 0],
    card: [1, 0, 1, 1, 0]
  };
  const PIPS = {2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1};
  // 发展卡：0 巡卫 1 急行 2 丰饶 3 独占 4 星辉
  const DEV = {knight: 0, road: 1, plenty: 2, monopoly: 3, vp: 4};
  const BUILD = {road: 0, camp: 1, port: 2, card: 3};
  const integer = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const handTotal = (s, p) => s.hands[p].reduce((a, b) => a + b, 0);
  const canAfford = (s, p, cost) => cost.every((need, i) => s.hands[p][i] >= need);
  function pay(s, p, cost) {
    if (!canAfford(s, p, cost)) return false;
    for (let i = 0; i < RES; i++) s.hands[p][i] -= cost[i];
    return true;
  }

  function rnd(s, n) {
    let x = s.rng = (s.rng + 0x6d2b79f5) >>> 0;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return Math.floor(((x ^ (x >>> 14)) >>> 0) / 4294967296 * n);
  }
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(s, i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 版图：半径 2 的六边形群岛，19 块地块、54 个顶点、72 条边。
  function buildBoard(s) {
    const hexes = [];
    for (let q = -2; q <= 2; q++)
      for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) hexes.push({q, r, res: -1, num: 0});
    const res = shuffle(s, [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, -1]);
    const nums = shuffle(s, [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]);
    let barren = 0;
    hexes.forEach((h, i) => {
      h.res = res[i];
      if (res[i] < 0) barren = i;
      else h.num = nums.pop();
    });
    const vmap = new Map(), emap = new Map(), verts = [], edges = [];
    hexes.forEach((h, hi) => {
      const cx = SQ3 * (h.q + h.r / 2), cy = 1.5 * h.r;
      const ids = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 180 * (60 * i - 30);
        const x = cx + Math.cos(a), y = cy + Math.sin(a);
        const key = Math.round(x * 1000) + ',' + Math.round(y * 1000);
        let id = vmap.get(key);
        if (id === undefined) {
          id = verts.length;
          vmap.set(key, id);
          verts.push({x, y, hexes: [], adj: []});
        }
        verts[id].hexes.push(hi);
        ids.push(id);
      }
      for (let i = 0; i < 6; i++) {
        const a = ids[i], b = ids[(i + 1) % 6];
        const key = a < b ? a + '-' + b : b + '-' + a;
        let id = emap.get(key);
        if (id === undefined) {
          id = edges.length;
          emap.set(key, id);
          edges.push({a: Math.min(a, b), b: Math.max(a, b)});
          verts[a].adj.push({v: b, e: id});
          verts[b].adj.push({v: a, e: id});
        }
      }
    });
    s.hexes = hexes;
    s.verts = verts;
    s.edges = edges;
    s.robber = barren;
    return s;
  }

  function start({n = 3, style = 0, target = 10, seed = Math.floor(Math.random() * 4294967296)} = {}) {
    if (![2, 3, 4].includes(n) || !integer(style, 2) || ![8, 10, 12].includes(target) ||
        !integer(seed, 0xffffffff)) throw new RangeError('开局参数无效');
    const s = {n, style, target, seed, rng: seed, round: 0, moves: [], log: []};
    buildBoard(s);
    s.builds = s.verts.map(() => ({owner: -1, level: 0}));
    s.roads = s.edges.map(() => -1);
    s.hands = Array.from({length: n}, () => [0, 0, 0, 0, 0]);
    s.dev = Array.from({length: n}, () => ({hand: [0, 0, 0, 0, 0], knights: 0}));
    s.deck = shuffle(s, Array.from({length: 25}, (_, i) =>
      i < 14 ? DEV.knight : i < 16 ? DEV.road : i < 18 ? DEV.plenty : i < 20 ? DEV.monopoly : DEV.vp));
    s.longest = -1;
    s.largest = -1;
    s.dice = null;
    s.played = false;
    s.bought = [0, 0, 0, 0, 0];
    s.freeRoads = 0;
    s.discard = 0;
    s.lastCamp = -1;
    s.result = null;
    // 开局按蛇形顺序各放两处营地与两条栈道。
    s.order = [...Array.from({length: n}, (_, i) => i), ...Array.from({length: n}, (_, i) => n - 1 - i)];
    s.setup = {i: 0, need: 'camp'};
    s.phase = 'setup';
    s.turn = s.order[0];
    return s;
  }

  const freeVertex = (s, v) => Number.isInteger(v) && v >= 0 && v < s.verts.length &&
    s.builds[v].owner === -1 && s.verts[v].adj.every(x => s.builds[x.v].owner === -1);

  function touches(s, seat, v) {
    const b = s.builds[v];
    if (b.owner === seat) return true;
    if (b.owner !== -1) return false;
    return s.verts[v].adj.some(x => s.roads[x.e] === seat);
  }
  const canRoad = (s, seat, e) => Number.isInteger(e) && e >= 0 && e < s.edges.length &&
    s.roads[e] === -1 && (touches(s, seat, s.edges[e].a) || touches(s, seat, s.edges[e].b));
  const canCamp = (s, seat, v) => freeVertex(s, v) && s.verts[v].adj.some(x => s.roads[x.e] === seat);
  const canPort = (s, seat, v) => Number.isInteger(v) && v >= 0 && v < s.verts.length &&
    s.builds[v].owner === seat && s.builds[v].level === 1;

  function place(s, v) {
    if (s.phase !== 'setup' || s.setup.need !== 'camp' || !freeVertex(s, v)) return false;
    const seat = s.turn;
    s.builds[v] = {owner: seat, level: 1};
    s.moves.push([0, v]);
    if (s.setup.i >= s.n)
      for (const h of s.verts[v].hexes) if (s.hexes[h].res >= 0) s.hands[seat][s.hexes[h].res]++;
    s.lastCamp = v;
    s.setup.need = 'road';
    s.log.push({type: 'camp', seat, vertex: v, setup: true});
    return true;
  }
  function link(s, e) {
    if (s.phase !== 'setup' || s.setup.need !== 'road') return false;
    if (!Number.isInteger(e) || e < 0 || e >= s.edges.length || s.roads[e] !== -1) return false;
    if (s.edges[e].a !== s.lastCamp && s.edges[e].b !== s.lastCamp) return false;
    const seat = s.turn;
    s.roads[e] = seat;
    s.moves.push([1, e]);
    s.log.push({type: 'road', seat, edge: e, setup: true});
    s.setup.i++;
    if (s.setup.i >= s.order.length) {
      s.phase = 'roll';
      s.turn = 0;
      s.round = 1;
      s.setup = null;
    } else {
      s.turn = s.order[s.setup.i];
      s.setup.need = 'camp';
    }
    return true;
  }

  function produce(s, dice) {
    const gains = Array.from({length: s.n}, () => [0, 0, 0, 0, 0]);
    s.hexes.forEach((h, hi) => {
      if (h.num !== dice || hi === s.robber) return;
      s.verts.forEach((v, vi) => {
        if (!v.hexes.includes(hi)) return;
        const b = s.builds[vi];
        if (b.owner >= 0) gains[b.owner][h.res] += b.level;
      });
    });
    for (let p = 0; p < s.n; p++) for (let i = 0; i < RES; i++) s.hands[p][i] += gains[p][i];
    s.log.push({type: 'produce', dice, gains});
  }

  function autoDiscard(s, p, need) {
    const picks = [];
    for (let i = 0; i < need; i++) {
      const owned = [];
      for (let r = 0; r < RES; r++) for (let k = 0; k < s.hands[p][r]; k++) owned.push(r);
      const r = owned[rnd(s, owned.length)];
      s.hands[p][r]--;
      picks.push(r);
    }
    s.log.push({type: 'discard', seat: p, picks});
  }

  function roll(s) {
    if (s.phase !== 'roll' || s.result) return false;
    const seat = s.turn;
    s.diceFaces = [1 + rnd(s, 6), 1 + rnd(s, 6)];
    const dice = s.diceFaces[0] + s.diceFaces[1];
    s.moves.push([2]);
    s.dice = dice;
    s.log.push({type: 'roll', seat, dice});
    if (dice !== 7) {
      produce(s, dice);
      s.phase = 'main';
      return true;
    }
    for (let p = 0; p < s.n; p++) {
      const total = handTotal(s, p);
      const need = total > 7 ? Math.floor(total / 2) : 0;
      if (!need) continue;
      if (s.humans && p < s.humans) {
        (s.queue ??= []).push({seat:p, need});
        s.discard = s.queue[0].need;
      } else if (!s.humans && p === 0) s.discard = need;
      else autoDiscard(s, p, need);
    }
    s.phase = s.discard ? 'discard' : 'robber';
    return true;
  }

  function discard(s, picks) {
    if (s.phase !== 'discard' || !Array.isArray(picks) || picks.length !== s.discard) return false;
    const count = [0, 0, 0, 0, 0];
    for (const r of picks) {
      if (!integer(r, RES - 1)) return false;
      count[r]++;
    }
    const seat = s.queue?.[0]?.seat ?? 0;
    if (count.some((c, i) => c > s.hands[seat][i])) return false;
    for (let i = 0; i < RES; i++) s.hands[seat][i] -= count[i];
    s.moves.push([3, ...picks]);
    s.log.push({type: 'discard', seat, picks: picks.slice()});
    s.queue?.shift();
    s.discard = s.queue?.[0]?.need || 0;
    s.phase = s.discard ? 'discard' : 'robber';
    return true;
  }

  function victimsAt(s, hex, seat) {
    const set = new Set();
    s.verts.forEach((v, vi) => {
      if (!v.hexes.includes(hex)) return;
      const owner = s.builds[vi].owner;
      if (owner >= 0 && owner !== seat && handTotal(s, owner) > 0) set.add(owner);
    });
    return [...set];
  }
  function stealOne(s, seat, victim) {
    const owned = [];
    for (let r = 0; r < RES; r++) for (let k = 0; k < s.hands[victim][r]; k++) owned.push(r);
    if (!owned.length) return -1;
    const r = owned[rnd(s, owned.length)];
    s.hands[victim][r]--;
    s.hands[seat][r]++;
    return r;
  }

  function rob(s, hex, victim = -1) {
    if (s.phase !== 'robber' || s.result) return false;
    if (!Number.isInteger(hex) || hex < 0 || hex >= s.hexes.length || hex === s.robber) return false;
    const seat = s.turn;
    const targets = victimsAt(s, hex, seat);
    if (targets.length ? !targets.includes(victim) : victim !== -1) return false;
    s.robber = hex;
    s.moves.push([4, hex, victim]);
    const got = victim >= 0 ? stealOne(s, seat, victim) : -1;
    s.log.push({type: 'rob', seat, hex, victim, res: got});
    s.phase = 'main';
    return true;
  }

  function roadLen(s, seat, stopAt = Infinity) {
    let best = 0;
    const used = new Set();
    const walk = (v, len) => {
      if (len > best) best = len;
      if (best >= stopAt) return;
      const b = s.builds[v];
      if (b.owner !== -1 && b.owner !== seat) return;
      for (const {v: nv, e} of s.verts[v].adj) {
        if (best >= stopAt) return;
        if (s.roads[e] !== seat || used.has(e)) continue;
        used.add(e);
        walk(nv, len + 1);
        used.delete(e);
      }
    };
    s.roads.forEach((owner, e) => {
      if (owner !== seat || best >= stopAt) return;
      used.add(e);
      walk(s.edges[e].a, 1);
      walk(s.edges[e].b, 1);
      used.delete(e);
    });
    return best;
  }
  function updateLongest(s) {
    // Once a route exceeds every rival's entire road supply, its exact length
    // cannot change the award. Only the largest network can be cut short.
    const counts = Array(s.n).fill(0);
    for (const owner of s.roads) if (owner >= 0) counts[owner]++;
    const len = counts.map((count, p) => {
      const bound = Math.max(4, ...counts.filter((_, i) => i !== p));
      return count < 5 && s.longest < 0 ? 0 : roadLen(s, p, bound + 1);
    });
    let best = s.longest >= 0 ? len[s.longest] : 4, holder = s.longest;
    for (let p = 0; p < s.n; p++) if (len[p] > best) { best = len[p]; holder = p; }
    s.longest = holder;
  }
  function updateLargest(s) {
    let best = s.largest >= 0 ? s.dev[s.largest].knights : 2, holder = s.largest;
    for (let p = 0; p < s.n; p++) if (s.dev[p].knights > best) { best = s.dev[p].knights; holder = p; }
    s.largest = holder;
  }
  function vp(s, p) {
    let score = s.dev[p].hand[DEV.vp];
    for (const b of s.builds) if (b.owner === p) score += b.level === 2 ? 2 : 1;
    if (s.longest === p) score += 2;
    if (s.largest === p) score += 2;
    return score;
  }
  function checkWin(s) {
    for (let p = 0; p < s.n; p++) {
      if (vp(s, p) < s.target) continue;
      s.result = {winner: p, points: Array.from({length: s.n}, (_, x) => vp(s, x))};
      s.phase = 'over';
      return;
    }
  }

  function build(s, kind, id = 0) {
    if (s.phase !== 'main' || s.result) return false;
    const seat = s.turn;
    if (kind === BUILD.road) {
      if (!canRoad(s, seat, id)) return false;
      if (s.freeRoads > 0) s.freeRoads--;
      else if (!pay(s, seat, COST.road)) return false;
      s.roads[id] = seat;
      s.moves.push([5, BUILD.road, id]);
      s.log.push({type: 'road', seat, edge: id});
      updateLongest(s);
    } else if (kind === BUILD.camp) {
      if (!canCamp(s, seat, id) || !pay(s, seat, COST.camp)) return false;
      s.builds[id] = {owner: seat, level: 1};
      s.moves.push([5, BUILD.camp, id]);
      s.log.push({type: 'camp', seat, vertex: id});
    } else if (kind === BUILD.port) {
      if (!canPort(s, seat, id) || !pay(s, seat, COST.port)) return false;
      s.builds[id].level = 2;
      s.moves.push([5, BUILD.port, id]);
      s.log.push({type: 'port', seat, vertex: id});
    } else if (kind === BUILD.card) {
      if (!s.deck.length || !pay(s, seat, COST.card)) return false;
      const card = s.deck.pop();
      s.dev[seat].hand[card]++;
      s.bought[card]++;
      s.moves.push([5, BUILD.card, 0]);
      s.log.push({type: 'card', seat, card: seat === 0 ? card : -1});
    } else return false;
    checkWin(s);
    return true;
  }

  // 银行 4:1 兑换。
  function trade(s, give, get) {
    if (s.phase !== 'main' || s.result) return false;
    if (!integer(give, RES - 1) || !integer(get, RES - 1) || give === get) return false;
    const seat = s.turn;
    if (s.hands[seat][give] < 4) return false;
    s.hands[seat][give] -= 4;
    s.hands[seat][get]++;
    s.moves.push([6, give, get]);
    s.log.push({type: 'trade', seat, give, get});
    return true;
  }

  function play(s, kind, a = -1, b = -1) {
    if (s.result || (s.phase !== 'main' && s.phase !== 'roll')) return false;
    const seat = s.turn;
    const dev = s.dev[seat];
    if (!integer(kind, 3) || dev.hand[kind] <= s.bought[kind] || s.played) return false;
    if (kind === DEV.knight) {
      if (!Number.isInteger(a) || a < 0 || a >= s.hexes.length || a === s.robber) return false;
      const targets = victimsAt(s, a, seat);
      if (targets.length ? !targets.includes(b) : b !== -1) return false;
      s.robber = a;
      if (b >= 0) stealOne(s, seat, b);
      dev.knights++;
      updateLargest(s);
      s.log.push({type: 'knight', seat, hex: a, victim: b});
    } else if (kind === DEV.road) {
      s.freeRoads += 2;
      s.log.push({type: 'roadcard', seat});
    } else if (kind === DEV.plenty) {
      if (!integer(a, RES - 1) || !integer(b, RES - 1)) return false;
      s.hands[seat][a]++;
      s.hands[seat][b]++;
      s.log.push({type: 'plenty', seat, a, b});
    } else {
      if (!integer(a, RES - 1)) return false;
      let got = 0;
      for (let p = 0; p < s.n; p++) if (p !== seat) { got += s.hands[p][a]; s.hands[p][a] = 0; }
      s.hands[seat][a] += got;
      s.log.push({type: 'monopoly', seat, res: a, got});
    }
    dev.hand[kind]--;
    s.played = true;
    s.moves.push([7, kind, a, b]);
    checkWin(s);
    return true;
  }

  function end(s) {
    if (s.phase !== 'main' || s.result) return false;
    s.moves.push([8]);
    s.log.push({type: 'end', seat: s.turn});
    s.played = false;
    s.bought = [0, 0, 0, 0, 0];
    s.freeRoads = 0;
    s.turn = (s.turn + 1) % s.n;
    s.round++;
    s.phase = 'roll';
    return true;
  }

  // ── 电脑对手：只看自己的手牌与公开版图 ─────────────────────────
  const spotScore = (s, v, style) => {
    let score = 0;
    const kinds = new Set();
    for (const h of s.verts[v].hexes) {
      const hex = s.hexes[h];
      if (hex.res < 0) continue;
      score += PIPS[hex.num] * (style === 0 ? 1.4 : 1);
      kinds.add(hex.res);
    }
    return score + kinds.size * (style === 1 ? 3 : 1.5);
  };
  function aiVertex(s, seat, style) {
    let best = -1, top = -1;
    s.verts.forEach((_, v) => {
      if (!freeVertex(s, v)) return;
      const score = spotScore(s, v, style);
      if (score > top) { top = score; best = v; }
    });
    return best;
  }
  function aiSetupRoad(s, seat, style) {
    let best = -1, top = -1;
    s.verts[s.lastCamp].adj.forEach(({v, e}) => {
      if (s.roads[e] !== -1) return;
      const score = freeVertex(s, v) ? spotScore(s, v, style) : 0;
      if (score > top) { top = score; best = e; }
    });
    return best;
  }
  function aiRoad(s, seat, style) {
    let best = -1, top = -1;
    s.edges.forEach(({a, b}, e) => {
      if (!canRoad(s, seat, e)) return;
      const score = Math.max(freeVertex(s, a) ? spotScore(s, a, style) : 0,
        freeVertex(s, b) ? spotScore(s, b, style) : 0) + .1;
      if (score > top) { top = score; best = e; }
    });
    return best;
  }
  function aiCamp(s, seat, style) {
    let best = -1, top = -1;
    s.verts.forEach((_, v) => {
      if (!canCamp(s, seat, v)) return;
      const score = spotScore(s, v, style);
      if (score > top) { top = score; best = v; }
    });
    return best;
  }
  function aiPort(s, seat) {
    let best = -1, top = -1;
    s.verts.forEach((_, v) => {
      if (!canPort(s, seat, v)) return;
      const score = spotScore(s, v, 0);
      if (score > top) { top = score; best = v; }
    });
    return best;
  }
  function aiRob(s, seat) {
    let best = -1, top = -Infinity;
    s.hexes.forEach((h, hi) => {
      if (hi === s.robber) return;
      let score = 0;
      s.verts.forEach((v, vi) => {
        if (!v.hexes.includes(hi)) return;
        const b = s.builds[vi];
        if (b.owner < 0) return;
        const weight = (h.res < 0 ? 1 : PIPS[h.num]) * b.level;
        score += b.owner === seat ? -weight * 3 : weight;
      });
      if (score > top) { top = score; best = hi; }
    });
    const targets = victimsAt(s, best, seat);
    let victim = -1, most = -1;
    for (const p of targets) if (handTotal(s, p) > most) { most = handTotal(s, p); victim = p; }
    return [best, victim];
  }
  function missingFor(s, seat, cost) {
    const lack = cost.map((need, i) => Math.max(0, need - s.hands[seat][i]));
    return lack;
  }
  function aiTrade(s, seat) {
    for (const goal of [COST.port, COST.camp, COST.road, COST.card]) {
      const lack = missingFor(s, seat, goal);
      if (lack.filter(x => x > 0).length !== 1) continue;
      const need = lack.indexOf(Math.max(...lack));
      for (let r = 0; r < RES; r++) {
        if (r === need || s.hands[seat][r] - goal[r] < 4) continue;
        return [r, need];
      }
    }
    return null;
  }
  function aiMain(s, seat) {
    const style = (s.style + seat - 1 + 3) % 3;
    const dev = s.dev[seat];
    if (s.freeRoads > 0) {
      const e = aiRoad(s, seat, style);
      if (e >= 0 && build(s, BUILD.road, e)) return true;
    }
    if (!s.played) {
      if (dev.hand[DEV.knight] > s.bought[DEV.knight] &&
          s.hexes.some((h, hi) => hi === s.robber && s.verts.some((v, vi) =>
            v.hexes.includes(hi) && s.builds[vi].owner === seat))) {
        const [hex, victim] = aiRob(s, seat);
        if (play(s, DEV.knight, hex, victim)) return true;
      }
      if (dev.hand[DEV.road] > s.bought[DEV.road] && aiRoad(s, seat, style) >= 0 &&
          play(s, DEV.road)) return true;
      if (dev.hand[DEV.plenty] > s.bought[DEV.plenty]) {
        const lack = missingFor(s, seat, COST.camp);
        const picks = lack.flatMap((x, r) => Array.from({length: x}, () => r));
        if (picks.length && play(s, DEV.plenty, picks[0], picks[1] ?? picks[0])) return true;
      }
      if (dev.hand[DEV.monopoly] > s.bought[DEV.monopoly]) {
        let res = -1, most = 2;
        for (let r = 0; r < RES; r++) {
          let sum = 0;
          for (let p = 0; p < s.n; p++) if (p !== seat) sum += s.hands[p][r];
          if (sum > most) { most = sum; res = r; }
        }
        if (res >= 0 && play(s, DEV.monopoly, res)) return true;
      }
    }
    if (canAfford(s, seat, COST.port)) {
      const v = aiPort(s, seat);
      if (v >= 0 && build(s, BUILD.port, v)) return true;
    }
    if (canAfford(s, seat, COST.camp)) {
      const v = aiCamp(s, seat, style);
      if (v >= 0 && build(s, BUILD.camp, v)) return true;
    }
    if (canAfford(s, seat, COST.road)) {
      const e = aiRoad(s, seat, style);
      if (e >= 0 && build(s, BUILD.road, e)) return true;
    }
    if (canAfford(s, seat, COST.card) && s.deck.length && build(s, BUILD.card)) return true;
    const deal = aiTrade(s, seat);
    if (deal && trade(s, deal[0], deal[1])) return true;
    if (!s.played && dev.hand[DEV.knight] > s.bought[DEV.knight] &&
        s.dev.some((d, p) => p !== seat && d.knights >= 2)) {
      const [hex, victim] = aiRob(s, seat);
      if (play(s, DEV.knight, hex, victim)) return true;
    }
    return end(s);
  }

  function step(s) {
    if (s.humans && s.phase === 'discard') {
      const hand = s.hands[s.queue[0].seat];
      const picks = hand.flatMap((count, r) => Array(count).fill(r));
      return discard(s, picks.slice(0, s.discard));
    }
    if (s.result || (!s.humans && s.turn === 0) || s.phase === 'discard') return false;
    const seat = s.turn;
    const style = (s.style + seat - 1 + 3) % 3;
    if (s.phase === 'setup') {
      if (s.setup.need === 'camp') return place(s, aiVertex(s, seat, style));
      const e = aiSetupRoad(s, seat, style);
      return e >= 0 && link(s, e);
    }
    if (s.phase === 'roll') return roll(s);
    if (s.phase === 'robber') {
      const [hex, victim] = aiRob(s, seat);
      return rob(s, hex, victim);
    }
    return aiMain(s, seat);
  }

  // 存档只记录行动序列，读取时重放，不信任快照。
  function encode(s) {
    return JSON.stringify([1, s.n, s.style, s.target, s.seed, s.moves]);
  }
  function restore(raw) {
    try {
      if (typeof raw !== 'string' || raw.length > 400000) return null;
      const record = JSON.parse(raw);
      if (!Array.isArray(record) || record.length !== 6 || record[0] !== 1) return null;
      const [, n, style, target, seed, moves] = record;
      const s = start({n, style, target, seed});
      if (!Array.isArray(moves)) return null;
      for (const m of moves) {
        let ok = false;
        if (Array.isArray(m) && m.length) {
          if (m[0] === 0) ok = place(s, m[1]);
          else if (m[0] === 1) ok = link(s, m[1]);
          else if (m[0] === 2) ok = roll(s);
          else if (m[0] === 3) ok = discard(s, m.slice(1));
          else if (m[0] === 4) ok = rob(s, m[1], m[2] ?? -1);
          else if (m[0] === 5) ok = build(s, m[1], m[2] ?? 0);
          else if (m[0] === 6) ok = trade(s, m[1], m[2]);
          else if (m[0] === 7) ok = play(s, m[1], m[2] ?? -1, m[3] ?? -1);
          else if (m[0] === 8) ok = end(s);
        }
        if (!ok) return null;
      }
      return s;
    } catch { return null; }
  }

  // 固定地图和骰序。对手仍走正常的电脑回合，教学不额外发资源。
  function tutorial() {
    const state = start({n:2, target:8, seed:240});
    const route = [
      ['vertex',0,place], ['edge',0,link], ['vertex',31,place], ['edge',39,link],
      ['roll',null,roll], ['road'], ['edge',1,(s,i)=>build(s,BUILD.road,i)],
      ['end',null,end], ['roll',null,roll], ['camp'], ['vertex',2,(s,i)=>build(s,BUILD.camp,i)]
    ];
    let index = 0;
    return {
      state, get index(){ return index; }, total:route.length,
      get next(){
        if (index < route.length) {
          const [action,value] = route[index];
          return {action,value};
        }
      },
      choose(action,value) {
        if (index >= route.length) return false;
        const [expected,id,run] = route[index];
        if (expected !== action || (id != null && id !== value)) return false;
        if (run && !run(state,id)) return false;
        while (state.turn !== 0 && step(state)) {}
        index++;
        return true;
      }
    };
  }

  const api = {
    tutorial,
    RES, DEV, BUILD, COST, PIPS, start, place, link, roll, discard, rob, build, trade, play, end, step,
    freeVertex, canRoad, canCamp, canPort, roadLen, vp, victimsAt, handTotal, encode, restore
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Hexland = Object.freeze(api);
})(globalThis);
