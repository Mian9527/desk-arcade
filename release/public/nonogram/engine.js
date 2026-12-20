'use strict';

// Each line is a bit set. Generate every placement of the ordered runs,
// leaving at least one zero between adjacent runs. Zero has one placement.
const Loom = (() => {
  const cache = new Map();
  function runs(bits) {
    const out = [];
    for (let n = 0; bits; bits >>>= 1) {
      if (bits & 1) {
        if (!n++) out.push(0);
        out[out.length - 1]++;
      } else n = 0;
    }
    return out.length ? out : [0];
  }
  function placements(n, clue) {
    const key = n + ':' + clue.join(',');
    if (cache.has(key)) return cache.get(key);
    const result = [];
    function visit(k, start, mask) {
      if (k === clue.length) { result.push(mask); return; }
      const len = clue[k];
      for (let x = start; x + len <= n; x++) {
        visit(k + 1, x + len + 1, mask | (((1 << len) - 1) << x));
      }
    }
    if (clue.length === 1 && clue[0] === 0) result.push(0);
    else visit(0, 0, 0);
    cache.set(key, result);
    return result;
  }
  function puzzle(name, art) {
    const rows = art.split('/'), n = rows.length;
    if (n < 2 || n > 15 || rows.some(r => r.length !== n || /[^.arempbwlg]/.test(r)))
      throw Error(name + ' 尺寸或颜色有误 ' + rows.filter(r => r.length !== n).join(' '));
    const ink = [...rows.join('')];
    const solution = ink.map(c => c === '.' ? -1 : 1);
    const lines = Array.from({length: n * 2}, (_, i) => {
      const ids = Array.from({length: n}, (_, k) => i < n ? n * i + k : n * k + i - n);
      const clue = runs(ids.reduce((v, id, j) => v | (solution[id] === 1 ? 1 << j : 0), 0));
      return {ids, clue, count: clue.reduce((a,b) => a+b, 0), options: placements(n, clue)};
    });
    return {name, art, n, lines, solution, ink, total: solution.filter(v => v === 1).length};
  }
  function deduction(line, cells) {
    let yes = 0, no = 0;
    line.ids.forEach((id, j) => {
      if (cells[id] === 1) yes |= 1 << j;
      if (cells[id] === -1) no |= 1 << j;
    });
    const legal = line.options.filter(bits => (bits & yes) === yes && !(bits & no));
    if (!legal.length) throw Error('行列冲突');
    const all = legal.reduce((a,b) => a & b), any = legal.reduce((a,b) => a | b);
    const forced = [];
    line.ids.forEach((id,j) => {
      if (cells[id]) return;
      if (all & (1 << j)) forced.push({id, value: 1});
      else if (!(any & (1 << j))) forced.push({id, value: -1});
    });
    return {forced, ways: legal.length};
  }
  // A complete propagation without guessing proves uniqueness. The solver
  // sees clues and current marks only. A stalled proof rejects the pattern.
  function prove({lines,n}) {
    const cells = Array(n*n).fill(0);
    let changed, rounds = 0;
    do {
      changed = false;
      rounds++;
      for (const line of lines) {
        for (const {id,value} of deduction(line,cells).forced) {
          cells[id] = value;
          changed = true;
        }
      }
    } while (changed && cells.includes(0));
    return {cells, rounds, unique: !cells.includes(0)};
  }
  function completed(line, cells) {
    return line.ids.reduce((v,id) => v + (cells[id] === 1),0) === line.count;
  }
  function settle(s) {
    const {p,cells} = s;
    s.done = p.lines.map(line => {
      if (!completed(line,cells)) return false;
      for (const id of line.ids) if (!cells[id]) cells[id] = -1;
      return true;
    });
    s.filled = cells.filter(v => v === 1).length;
    s.status = !s.lives ? 'lost' : s.filled === p.total ? 'won' : 'playing';
  }
  function start(p, lives = 3) {
    const s = {p,lives,history:[],hints:0,ms:0,cells:Array(p.n*p.n).fill(0)};
    settle(s);
    return s;
  }
  function path(n,a,b) {
    if (![a,b].every(i => Number.isInteger(i) && i >= 0 && i < n*n)) return [];
    const dx = b%n - a%n, dy = Math.floor(b/n) - Math.floor(a/n);
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const delta = horizontal ? dx : dy;
    const step = Math.sign(delta) * (horizontal ? 1 : n);
    return Array.from({length:Math.abs(delta)+1}, (_,k) => a + k*step);
  }
  // A stroke is atomic. Crossing already confirmed squares is always safe.
  function mark(s,a,b,value) {
    if (s.status !== 'playing' || ![1,-1].includes(value)) return null;
    const ids = path(s.p.n,a,b).filter(i => !s.cells[i]);
    if (!ids.length) return null;
    if (ids.some(i => s.p.solution[i] !== value)) {
      s.lives--;
      settle(s);
      return {ok:false, ids};
    }
    s.history.push([a,b,value]);
    for (const i of ids) s.cells[i] = value;
    settle(s);
    return {ok:true, ids};
  }
  function undo(s) {
    if (s.status !== 'playing' || !s.history.length) return false;
    s.history.pop();
    const copy = start(s.p,s.lives);
    for (const move of s.history) mark(copy,...move);
    s.cells = copy.cells;
    settle(s);
    return true;
  }
  function hint(s) {
    if (s.status !== 'playing') return null;
    let best;
    s.p.lines.forEach((line,i) => {
      if (s.done[i]) return;
      const {forced,ways} = deduction(line,s.cells);
      for (const cell of forced) {
        const score = (cell.value === 1 ? 100 : 0) + forced.length + (ways === 1 ? 20 : 0);
        if (!best || score > best.score) best = {...cell, ways, line:i, score};
      }
    });
    if (best) s.hints++;
    return best;
  }
  function stars(s) {
    return s.status !== 'won' ? 0 : s.hints ? 1 : s.lives < 3 ? 2 : 3;
  }
  function pack({p,lives,history,ms,hints}) {
    return {art:p.art,lives,history,ms:Math.floor(ms),hints};
  }
  const valid = (x,max) => Number.isSafeInteger(x) && x >= 0 && x <= max;
  function restore(p,raw) {
    if (!raw || raw.art !== p.art || !valid(raw.ms,1e12) || !valid(raw.hints,1e7) ||
        !valid(raw.lives,3) || !raw.lives || !Array.isArray(raw.history) || raw.history.length > p.n*p.n) return null;
    const s = start(p,raw.lives);
    for (const move of raw.history) {
      if (!Array.isArray(move) || move.length !== 3 || !mark(s,...move)?.ok) return null;
    }
    if (s.status !== 'playing') return null;
    s.ms = raw.ms; s.hints = raw.hints;
    return s;
  }
  function record(old,s) {
    if (s.status !== 'won') return old;
    const rank = stars(s), ms = Math.floor(s.ms);
    return !old || old.rank < rank || (old.rank === rank && ms < old.ms) ? {rank,ms} : old;
  }
  function read(storage, catalog) {
    const data = {sound:true,best:0,last:-1,records:[],saves:[],quick:0};
    let warning = '';
    try {
      const raw = storage.getItem('nonogram.v1');
      if (!raw) return {data,warning};
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.records) || !Array.isArray(d.saves)) throw Error();
      data.sound = d.sound !== false;
      if (valid(d.best,1e6)) data.best = d.best;
      if (valid(d.quick,1e8)) data.quick = d.quick;
      catalog.forEach((p,i) => {
        const r = d.records[i], slot = d.saves[i];
        if (r && valid(r.rank,3) && r.rank && valid(r.ms,1e12)) data.records[i] = {rank:r.rank,ms:r.ms};
        else if (r) warning = '已跳过损坏的纪录';
        if (slot && restore(p,slot)) data.saves[i] = slot;
        else if (slot) warning = '已跳过损坏的存档';
      });
      if (valid(d.last,catalog.length-1) && data.saves[d.last]) data.last = d.last;
    } catch { warning = '无法读取本机存档，已从空画册开始'; }
    return {data,warning};
  }
  function write(storage,data) {
    try { storage.setItem('nonogram.v1',JSON.stringify(data)); return true; }
    catch { return false; }
  }
  function sprint() {
    return {left:90000, score:0, lives:3, previous:-1};
  }
  function tick(s,elapsed,race) {
    if (s.status !== 'playing' || !Number.isFinite(elapsed) || elapsed < 0) return;
    s.ms += elapsed;
    if (!race) return;
    race.left = Math.max(0,race.left - elapsed);
    if (race.left === 0) s.status = 'lost';
  }
  function racePuzzle(catalog,race,random = Math.random) {
    // Start with two small charts. Shuffle each next chart and turn the fabric.
    const group = race.score < 2 ? 0 : race.score < 5 ? 1 : 2;
    const pool = catalog.map((p,i) => i).filter(i => i !== race.previous && catalog[i].n === [5,8,10][group]);
    const index = pool[Math.floor(random()*pool.length)];
    race.previous = index;
    const p = catalog[index];
    let rows = p.art.split('/');
    const rot = Math.floor(random()*8);
    if (rot >= 4) rows.reverse();
    for (let k=0; k<rot%4; k++) rows = rows.map((_,i) => rows.map(r => r[i]).reverse().join(''));
    return start(puzzle(p.name,rows.join('/')),race.lives);
  }
  function advance(s,race) {
    if (s.status !== 'won' || !race.left || s.counted) return 0;
    s.counted = true;
    race.score++;
    race.lives = s.lives;
    const bonus = s.p.n === 5 ? 8 : s.p.n === 8 ? 18 : 30;
    race.left += 1000 * bonus;
    return bonus;
  }
  return {sprint,tick,racePuzzle,advance,runs,placements,puzzle,deduction,prove,start,path,mark,undo,hint,stars,pack,restore,record,read,write};
})();
if (typeof module !== 'undefined') module.exports = Loom;
