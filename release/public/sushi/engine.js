'use strict';
(function (root) {
  const foods = ['醋饭', '三文鱼', '玉子', '海苔', '鱼籽'];
  const menu = [
    ['鲑鱼握', [0, 1], 0], ['玉子握', [0, 2], 0],
    ['海苔饭团', [0, 3], 3], ['金带玉子', [0, 2, 3], 6],
    ['鱼籽军舰', [0, 3, 4], 10], ['双层鲑鱼', [0, 1, 1], 15],
    ['落日亲子', [0, 1, 4], 22], ['黄金军舰', [0, 3, 2, 4], 32],
    ['彩虹太卷', [3, 0, 2, 1], 45], ['招牌猫掌', [0, 2, 1, 4], 60]
  ].map(([name, items, unlock], id) => ({ name, items, unlock, id }));
  const upgrades = [
    ['招财铃', '每盘多收 1 枚小鱼币'],
    ['暖茶壶', '每位客人多等 2 秒'],
    ['太鼓', '踩拍窗口两侧各加宽 20 毫秒']
  ];
  // A visiting stall changes the orders and the music for this day only.
  const markets = [
    { name: '灯火町', event: '太鼓夜', label: '双拍', cat: 6, tempo: -8, plates: -1,
      perk: '双倍时间延长 1 秒', dish: '灯笼卷', items: [3, 0, 4] },
    { name: '花见桥', event: '合盘席', label: '合盘', cat: 5, tempo: -4, plates: -1,
      perk: '合盘时限延长 0.5 秒', dish: '花见握', items: [0, 1, 2, 1] },
    { name: '海风港', event: '码头快送', label: '快送', cat: 4, tempo: 8, plates: 1,
      perk: '快送时限延长 0.5 秒', dish: '海风卷', items: [3, 0, 1] },
    { name: '枫叶亭', event: '常客宴', label: '金客', cat: 3, tempo: 0, plates: 0,
      perk: '金牌客人多等 2 秒', dish: '红叶军舰', items: [0, 3, 1, 4] }
  ].map((m, id) => ({ ...m, id, special: { id: menu.length + id, name: m.dish, items: m.items } }));
  const expansion = [{ seals: 1, coins: 120 }, { seals: 3, coins: 260 }, { seals: 6, coins: 500 }];
  const rotations = [[0, 2], [1, 3], [0, 1], [2, 3], [0, 3], [1, 2]];
  function invitations(day) {
    return day < 3 ? [] : rotations[(day - 3) % rotations.length].slice();
  }
  const cost = level => [35, 90, 180][level] ?? Infinity;
  const integer = (x, min = 0, max = 999999999) => Number.isSafeInteger(x) ? Math.max(min, Math.min(x, max)) : min;
  function profile(data = {}) {
    return {
      coins: integer(data?.coins), plates: integer(data?.plates), day: integer(data?.day, 1),
      lunch: integer(data?.lunch), shop: integer(data?.shop), combo: integer(data?.combo),
      levels: upgrades.map((_, i) => integer(data?.levels?.[i], 0, 3)),
      stalls: markets.map((_, i) => integer(data?.stalls?.[i], 0, expansion.length)),
      seals: markets.map((_, i) => integer(data?.seals?.[i])),
      records: markets.map((_, i) => integer(data?.records?.[i])),
      goldWins: markets.map((_, i) => integer(data?.goldWins?.[i])),
      chain: integer(data?.chain), lead: Number.isSafeInteger(data?.lead) ? integer(data.lead, -100, 200) : 0,
      manual: data?.manual === true || (data?.manual == null && Number.isSafeInteger(data?.lead) && data.lead !== 0)
    };
  }
  function crowns(p) { return Math.min(...p.goldWins); }
  function buy(p, i) {
    if (!Number.isInteger(i) || !upgrades[i]) return false;
    const price = cost(p.levels[i]);
    if (p.coins < price) return false;
    p.coins -= price;
    p.levels[i]++;
    return true;
  }
  function expand(p, i) {
    if (!Number.isInteger(i) || !markets[i]) return false;
    const price = expansion[p.stalls[i]];
    if (!price || p.coins < price.coins || p.seals[i] < price.seals) return false;
    p.coins -= price.coins;
    p.stalls[i]++;
    return true;
  }

  // The invitation is optional. Only the ordinary quota and hearts decide the day.
  const strategies = [
    { name: '自主经营', fee: 0, plates: 0, bonus: 0 },
    { name: '雇帮厨', fee: 35, plates: -3, bonus: 0 },
    { name: '做宣传', fee: 45, plates: 3, bonus: 100 }
  ];
  function plan(mode, p, market = -1, master = false, choice = 0) {
    const day = mode === 'shop' ? p.day : 1;
    const difficulty = Math.min(10, day - 1);
    const strategy = day >= 7 && Number.isInteger(choice) && p.coins >= strategies[choice]?.fee ? choice : 0;
    const goal = mode === 'shop' ? 7 + difficulty + strategies[strategy].plates : 10;
    const bpm = 84 + 4 * difficulty;
    if (!invitations(day).includes(market)) return { day, goal, bpm, market: -1, strategy };
    const district = markets[market];
    const level = p.stalls[market];
    const hard = !!master && p.seals[market] >= 2;
    const tier = Math.floor(difficulty / 4);
    const target = [3 + tier, 2 + tier, 5 + 2 * tier, 2 + tier][market] + (hard ? [2, 2, 3, 0][market] : 0);
    const limit = (market === 1 ? (hard ? 2 : 3) : (hard ? 5.5 : 7)) + .5 * level;
    const brief = [
      (hard ? '两次合拍且至少一次正中' : '成形和上菜都合拍') + '，完成 ' + target + ' 盘',
      '两桌先成形，再在 ' + limit + ' 秒内连上两盘，共 ' + target + ' 组',
      '客人入座 ' + limit + ' 秒内上菜，共 ' + target + ' 盘',
      '招待 ' + target + ' 位金牌客人，每盘' + (hard ? '两次都要合拍' : '至少合拍一次')
    ][market];
    return { day, market, level, target, limit, brief, strategy, master: hard, label: district.label,
      reward: hard ? 80 : 35, stamps: hard ? 2 : 1, goal: goal + district.plates, bpm: bpm + district.tempo };
  }

  const centerWindow = .052;
  function judge(time, period, window, lastHit) {
    const index = Math.round(time / period);
    const delta = time - index * period;
    const inZone = Math.abs(delta) <= window + 1e-8;
    const hit = inZone && index !== lastHit;
    const center = hit && Math.abs(delta) <= centerWindow + 1e-8;
    const grade = center ? 'center' : hit ? 'hit' : inZone ? 'repeat' : delta < 0 ? 'early' : 'late';
    return { index, ms: Math.round(delta * 1000), hit, center, grade, time };
  }
  function position(time, period) {
    return 1 - Math.abs((time / period + .5) % 2 - 1);
  }
  function readTiming(tap) {
    if (tap.grade === 'repeat') return '同一拍不重复计分';
    const grade = tap.center ? '正中' : tap.hit ? '合拍' : tap.ms < 0 ? '偏早' : '偏晚';
    const sign = tap.ms > 0 ? '+' : '';
    return grade + ' ' + sign + tap.ms + ' ms';
  }
  function recommendLead(samples, current) {
    // Use six distinct beats. Ignore both extremes and reject inconsistent tapping.
    if (samples.length < 6) return null;
    const offsets = samples.slice(-6).map(t => t.ms).sort((a,b) => a - b);
    if (offsets[4] - offsets[1] > 80) return null;
    const median = (offsets[2] + offsets[3]) / 2;
    const correction = Math.abs(median) < 15 ? 0 : Math.round(median / 10) * 10;
    return integer(current + correction, -100, 200);
  }

  class Round {
    constructor(mode, data, random = Math.random, market = -1, master = false, strategy = 0) {
      this.profile = profile(data);
      this.mode = mode;
      this.random = random;
      this.plan = plan(mode, this.profile, market, master, strategy);
      this.strategy = strategies[this.plan.strategy];
      this.day = this.plan.day;
      this.market = this.plan.market;
      this.progress = 0;
      this.pair = null;
      this.special = this.plan.level ? markets[this.market].special : null;
      this.length = mode === 'shop' ? 60 : 75;
      this.goal = this.plan.goal;
      this.period = 60 / this.plan.bpm;
      this.window = 0.12 + this.profile.levels[2] * 0.02;
      this.time = this.score = this.served = this.combo = this.best = this.perfect = 0;
      this.coins = this.charge = this.feverEnd = this.serial = 0;
      this.chain = this.longest = this.centers = this.hits = this.feverCount = 0;
      this.lives = 3;
      this.end = null;
      this.guests = [null, null, null];
      this.orders = Array(menu.length + markets.length).fill(0);
      this.due = this.market === 1 ? [0, 0, 4] : [0, this.day > 1 ? 3 : 7, this.day > 1 ? 9 : 21];
      this.selected = -1;
      this.resetBoard();
      this.arrive();
    }
    get remaining() { return Math.max(0, this.length - this.time); }
    get guest() { return this.guests[this.selected]; }
    get recipe() { return this.guest?.recipe; }
    get count() { return this.profile.plates + this.served; }
    get fever() { return this.time < this.feverEnd; }
    get completed() { return this.market >= 0 && this.progress >= this.plan.target; }
    get award() { return this.completed && this.end === 'win' ? this.plan.reward : 0; }
    get earnings() {
      return this.coins + this.award + (this.end === 'win' ? 15 + this.strategy.bonus : 0) - this.strategy.fee;
    }
    get beat() { return this.time / this.period; }
    get onBeat() {
      return judge(this.time, this.period, this.window, this.lastHit).hit;
    }
    get correct() { return this.items.every((item, i) => this.recipe?.items[i] === item); }
    resetBoard() {
      this.items = [];
      this.shapeTap = null;
    }
    get shaped() { return !!this.shapeTap; }
    get gold() { return !!this.shapeTap?.hit; }
    get hasPair() { return !!this.pair && this.time <= this.pair.until && this.guests.some(g => g && this.pair.ids.includes(g.id)); }
    get prepared() { return this.guests.filter(g => g && (g === this.guest ? this.shaped : g.board?.shapeTap)); }
    restoreBoard() {
      const board = this.guest?.board;
      this.items = board?.items ?? [];
      this.shapeTap = board?.shapeTap ?? null;
      if (board) delete this.guest.board;
    }
    fastTime(g) {
      return g && this.market === 2 ? g.arrived + this.plan.limit - this.time : 0;
    }
    get rushGuard() {
      // Allow two plates at the player's current pace and a second to recover a mistake.
      if (!this.served) return 6;
      return Math.min(10, Math.max(6, 2 * this.time / this.served + 1));
    }
    nextSeat() {
      const pair = this.hasPair;
      const queue = this.guests.map((g, slot) => ({g, slot}))
        .filter(({g}) => g && (!pair || this.pair.ids.includes(g.id)))
        .sort((a, b) => a.g.until - b.g.until);
      if (!queue.length) return -1;
      const oldest = queue[0];
      // Protect a guest who cannot wait another two turns. Otherwise prefer a
      // feasible express ticket, rather than sending a fresh order to the back.
      if (this.market === 2 && !this.completed && oldest.g.until - this.time > this.rushGuard) {
        const candidate = queue.filter(({g}) => {
          const left = g.recipe.items.length - (g.board?.items.length ?? 0);
          const prep = g.board?.shapeTap ? this.period : .6 + .45 * left + this.period;
          return this.fastTime(g) >= prep;
        }).sort((a, b) => a.g.arrived - b.g.arrived)[0];
        if (candidate) return candidate.slot;
      }
      return oldest.slot;
    }
    arrive() {
      for (let slot = 0; slot < 3; slot++) {
        if (this.guests[slot] || this.time < this.due[slot]) continue;
        const available = menu.filter(d => d.unlock <= this.count && !this.guests.some(g => g?.recipe === d));
        const varied = available.filter(d => d !== this.previous);
        // Rotate through every unlocked recipe before repeating the same few.
        const choices = varied.length ? varied : available.length ? available : menu.slice(0, 2);
        const least = Math.min(...choices.map(d => this.orders[d.id]));
        const pool = choices.filter(d => this.orders[d.id] === least);
        const featured = this.special && this.serial % 5 === 0 && !this.guests.some(g => g?.recipe === this.special);
        const recipe = featured ? this.special : this.serial === 0 && !this.count ? menu[0] :
          pool.find(d => this.count && d.unlock === this.count && d.id > 1) || pool[Math.floor(this.random() * pool.length)];
        this.orders[recipe.id]++;
        const vip = this.market === 3 && this.serial % 4 === 0;
        const patience = Math.max(12, 22 - this.day) + (recipe.items.length - 2) * 2 +
          this.profile.levels[1] * 2 + (vip ? this.plan.level * 2 : 0);
        this.guests[slot] = { id: this.serial++, recipe, patience, arrived: this.time, vip,
          until: this.time + patience, cat: vip ? markets[3].cat : Math.floor(this.random() * 7) };
      }
      if (!this.guest) {
        this.selected = this.nextSeat();
        this.restoreBoard();
      }
    }
    select(slot) {
      if (this.end || !this.guests[slot] || this.selected === slot) return false;
      if (this.guest && this.items.length) this.guest.board = { items: this.items, shapeTap: this.shapeTap };
      this.selected = slot;
      this.restoreBoard();
      return true;
    }
    add(item) {
      if (this.end || !this.recipe || this.shaped || !Number.isInteger(item) || !foods[item]) return false;
      // A new tap can repair the last mistaken ingredient without a separate undo.
      if (!this.correct) this.items.pop();
      if (this.items.length >= this.recipe.items.length) return false;
      this.items.push(item);
      return true;
    }
    undo() {
      if (this.end || !this.items.length || this.shaped) return false;
      this.items.pop();
      return true;
    }
    leave(slot, served) {
      if (slot === this.selected) {
        this.resetBoard();
        this.selected = -1;
      }
      this.guests[slot] = null;
      this.due[slot] = this.time + (served ? 1.75 : 3);
    }
    advance(seconds) {
      if (this.end || !Number.isFinite(seconds) || seconds <= 0) return;
      // Resolve expirations and arrivals in time order even on a long frame.
      const to = Math.min(this.length, this.time + seconds);
      while (this.time < to && !this.end) {
        this.time = Math.min(to, ...this.guests.map((g, i) => g ? g.until : this.due[i]));
        if (this.time >= this.length) {
          this.end = this.served >= this.goal ? 'win' : 'quota';
          break;
        }
        for (let i = 0; i < 3; i++) {
          if (!this.guests[i] || this.guests[i].until > this.time) continue;
          this.leave(i, false);
          this.combo = this.chain = this.charge = 0;
          if (--this.lives === 0) {
            this.end = 'empty';
            break;
          }
        }
        if (!this.end) this.arrive();
      }
    }
    objective(hits, centers) {
      switch (this.market) {
        case 0: return hits === 2 && (!this.plan.master || centers > 0);
        case 1: {
          if (this.hasPair && this.pair.ids.includes(this.guest.id)) {
            this.pair = null;
            return true;
          }
          // Only dishes already shaped before the first delivery can finish this pair.
          if (!this.hasPair) {
            const ids = this.prepared.filter(g => g !== this.guest).map(g => g.id);
            this.pair = ids.length ? { ids, until: this.time + this.plan.limit } : null;
          }
          return false;
        }
        case 2: return this.fastTime(this.guest) >= -1e-8;
        case 3: return this.guest.vip && hits >= (this.plan.master ? 2 : 1);
        default: return false;
      }
    }
    action(pressed = this.time) {
      if (this.end || !this.guest) return null;
      if (!this.correct) return { type: 'wrong' };
      if (this.items.length < this.recipe.items.length) return { type: 'more' };
      // Input timestamps may precede the current frame. Never rewind a clock or reuse a beat.
      const at = Number.isFinite(pressed) ? Math.min(this.time, Math.max(pressed, this.time - .12, this.lastPress || 0, this.guest.arrived)) : this.time;
      this.lastPress = at;
      const tap = judge(at, this.period, this.window, this.lastHit);
      if (tap.hit) this.lastHit = tap.index;
      if (!this.shaped) {
        this.shapeTap = tap;
        return { type: 'shape', gold: tap.hit, tap };
      }
      const gold = tap.hit;
      const hits = Number(this.gold) + Number(gold);
      const centers = Number(this.shapeTap.center) + Number(tap.center);
      this.hits += hits;
      this.centers += centers;
      const recipe = this.recipe;
      this.previous = recipe;
      this.served++;
      if (hits === 2) this.perfect++;
      this.chain = hits === 2 ? this.chain + 1 : 0;
      this.longest = Math.max(this.longest, this.chain);
      this.best = Math.max(this.best, ++this.combo);
      const advanced = this.objective(hits, centers);
      if (advanced) this.progress++;
      const entered = !this.fever && (this.charge += hits) >= 6;
      if (entered) {
        this.feverEnd = this.time + 10 + (this.market === 0 ? this.plan.level : 0);
        this.charge -= 6;
        this.feverCount++;
      }
      const rhythm = 25 * hits + 15 * centers + 20 * Math.min(5, this.chain);
      const points = (40 * this.items.length + rhythm + 5 * Math.min(20, this.combo - 1) + (advanced ? 40 : 0)) * (this.fever ? 2 : 1);
      const coins = 2 + hits + this.profile.levels[0] + (recipe === this.special ? this.plan.level * 2 : 0);
      const slot = this.selected;
      this.score += points;
      this.coins += coins;
      this.leave(slot, true);
      // Fast players should never have to stop cooking to get a second table for a pair.
      const minimum = this.market === 1 && !this.hasPair ? 2 : 1;
      const empty = this.guests.map((_, i) => i).filter(i => !this.guests[i])
        .sort((a, b) => this.due[a] - this.due[b]);
      for (let n = this.guests.length - empty.length; n < minimum; n++) this.due[empty.shift()] = this.time;
      this.arrive();
      return { type: 'serve', recipe, slot, gold, hits, points, coins, tap, entered, advanced, unlock: menu.find(d => d.unlock === this.count) };
    }
    settle() {
      if (!this.end || this.paid) return null;
      this.paid = true;
      const p = profile(this.profile);
      p[this.mode] = Math.max(p[this.mode], this.score);
      p.combo = Math.max(p.combo, this.best);
      p.chain = Math.max(p.chain, this.longest);
      p.plates += this.served;
      p.coins += this.earnings;
      if (this.end === 'win') {
        if (this.market >= 0) {
          p.records[this.market] = Math.max(p.records[this.market], this.progress);
          if (this.completed) {
            p.seals[this.market] += this.plan.stamps;
            if (this.plan.master) p.goldWins[this.market]++;
          }
        }
        if (this.mode === 'shop') p.day++;
      }
      return profile(p);
    }
  }
  const api = { Round, foods, menu, profile, upgrades, buy, cost, markets, invitations, plan, strategies, crowns,
    expand, expansion, judge, position, readTiming, centerWindow, recommendLead };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sushi = api;
})(globalThis);
