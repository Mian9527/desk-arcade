'use strict';

(function (root) {
  const axes = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const levels = ['初学', '进阶', '高手'];
  const coord = (p, n) => String.fromCharCode(65 + p % n) + (1 + Math.floor(p / n));
  const point = (s, n) => s.charCodeAt(0) - 65 + n * (Number(s.slice(1)) - 1);
  function stones(black, white, n = 9) {
    const b = black.split(' '), w = white.split(' ');
    return b.flatMap((s, i) => [point(s, n), point(w[i], n)]);
  }
  // The reference branches are for tests and teaching. Any win within the budget counts.
  const puzzles = [
    ['补缝', 'C5 D5 F5 G5', 'B5 D4 E4 G3', 1, '看横线。两段黑子之间只差一个交点。', 'E5'],
    ['回锋', 'B7 C6 D5 E4', 'A8 F5 F6 E6', 1, '沿左下到右上的斜线找另一端。', 'F3'],
    ['留两头', 'C5 E5 F5', 'C3 D4 F6', 2, '先补断点，让两端都能成五。', 'D5'],
    ['借力', 'E3 E4 E6 A8', 'A5 B5 C5 D5', 2, '白棋在边线已有四子。堵住它，自己也能成活四。', 'E5'],
    ['两扇门', 'B5 C5 D5 E2 E3 E4', 'A5 E1 G7 G8 F6 H4', 2, '让横、竖各有一个不同的成五点。', 'E5'],
    ['交剪', 'B2 C3 D4 B8 C7 D6', 'A1 A9 G3 H5 B4 G7', 2, '两条斜线的交点，能同时威胁两边。', 'E5'],
    ['引开', 'B4 C4 D4 E3 E6', 'A4 C6 D7 H6 H4', 3, '先在第 4 行冲四，逼白去挡。再补竖线。', 'E4'],
    ['过犹不及', 'A6 B6 D6 E6 F6 G2 G3 G4 G5', 'D1 F1 H2 C3 E3 D4 G1 B8 H8', 1, '精确五连。第 6 行补空会连成六子，看看纵线。', 'G6', true],
    ['折桂', 'B4 C4 D4 E2 E3 D5 F5', 'A4 E1 G3 B7 H7 D8 H2', 4, '先横冲四，再在正中拦住白斜线，同时竖冲四。', 'E4', true]
  ].map(([name, b, w, limit, clue, answer, exact = false]) =>
    ({name, moves: stones(b, w), limit, clue, answer: point(answer, 9), exact}));

  const layouts = [
    ['空枰', '', ''],
    ['分星', 'E5 D4', 'E4 D5'],
    ['并肩', 'D5 F5', 'E4 E6'],
    ['飞雁', 'D4 F5', 'E5 F6'],
    ['夹岸', 'E4 E6', 'D4 F6'],
    ['双月', 'D4 F6', 'F4 D6'],
    ['听松', 'D4 F5', 'E4 G5'],
    ['归舟', 'D6 F4', 'E6 E5'],
    ['石桥', 'C4 F5', 'D4 E5'],
    ['叠岫', 'E5 E6', 'D5 D6'],
    ['回澜', 'F4 D5', 'E4 F5']
  ];
  function routes(wins) {
    return [0, 1].map(i => {
      const n = (wins + i) % 2 ? 15 : 9;
      const layout = layouts[(wins * 3 + i * 2) % layouts.length];
      const offset = (n - 9) / 2;
      const seed = layout[1] ? stones(layout[1], layout[2]).map(p =>
        (Math.floor(p / 9) + offset) * n + p % 9 + offset) : [];
      return {kind: 'run', n, exact: (wins + i) % 3 === 2, swap: false,
        human: i ? 2 : 1, level: Math.min(2, Math.floor(wins / 2) + i),
        layout: layout[0], reward: i + 1, seed, route: i, stage: wins};
    });
  }

  function create(settings = {}) {
    const {kind = 'solo', n = 15, level = 1, human = 1, exact = false, swap = false,
      puzzle = 0, route = 0, stage = 0} = settings;
    if (!['solo','pair','run','puzzle'].includes(kind) || ![9,15].includes(n) ||
        ![0,1,2].includes(level) || ![1,2].includes(human) ||
        typeof exact !== 'boolean' || typeof swap !== 'boolean') throw Error('对局参数错误');
    let rules = {kind,n,level,human,exact,swap,seed: []};
    if (kind === 'puzzle') {
      if (!Number.isInteger(puzzle) || !puzzles[puzzle]) throw Error('棋题不存在');
      const q = puzzles[puzzle];
      rules = {kind,puzzle,n:9,level:2,human:1,exact:q.exact,swap:false,seed:q.moves};
    } else if (kind === 'run') {
      if (![0,1].includes(route) || !Number.isSafeInteger(stage) || stage < 0 ||
          stage > 1000000) throw Error('挑战记录错误');
      rules = routes(stage)[route];
    }
    const game = {...rules, board:Array(rules.n ** 2).fill(0), moves:[], decision:null, result:null};
    for (const p of rules.seed) {
      if (!play(game,p)) throw Error('开局有误');
    }
    return game;
  }
  const turn = g => g.moves.length % 2 + 1;
  const pending = g => g.swap && g.moves.length === 1 && g.decision === null;
  const player = g => g.decision === true ? 3 - g.human : g.human;
  const computer = g => !g.result && g.kind !== 'pair' && player(g) !== turn(g);
  function decide(g, exchange) {
    if (!pending(g) || typeof exchange !== 'boolean') return false;
    g.decision = exchange;
    return true;
  }
  function winning(g, p) {
    const {board,n} = g, c = board[p];
    if (!c) return null;
    for (const [dx,dy] of axes) {
      const line = [p];
      for (const k of [-1,1]) {
        let x = p % n, y = Math.floor(p/n);
        while (true) {
          x += dx*k; y += dy*k;
          if (x<0 || x>=n || y<0 || y>=n || board[y*n+x] !== c) break;
          if (k<0) line.unshift(y*n+x);
          else line.push(y*n+x);
        }
      }
      if (g.exact ? line.length === 5 : line.length >= 5) return line;
    }
    return null;
  }
  function legal(g,p) {
    return !g.result && !pending(g) && Number.isInteger(p) && g.board[p] === 0;
  }
  function play(g,p) {
    if (!legal(g,p)) return false;
    const c = turn(g);
    g.board[p] = c;
    g.moves.push(p);
    const line = winning(g,p);
    if (line) g.result = {winner:c,line};
    else if (g.moves.length === g.board.length) g.result = {winner:0,line:[]};
    else if (g.kind === 'puzzle' && g.moves.length - g.seed.length >= puzzles[g.puzzle].limit*2 - 1)
      g.result = {winner:2,line:[],limit:true};
    return true;
  }
  // Back up to the previous human decision, including a colour choice if applicable.
  function previous(g) {
    if (g.result) return null;
    const copy = {...g, board:g.board.slice(), moves:g.moves.slice()};
    while (copy.moves.length > g.seed.length) {
      if (copy.moves.length === 1 && copy.decision !== null) copy.decision = null;
      else copy.board[copy.moves.pop()] = 0;
      if (!computer(copy)) return copy;
    }
    return null;
  }
  function pack(g) {
    const {kind,n,level,human,exact,swap,puzzle,stage,route,decision,moves} = g;
    return {kind,n,level,human,exact,swap,puzzle,stage,route,decision,moves:moves.slice(),resign:!!g.result?.resign};
  }
  function restore(s) {
    try {
      if (!s || !Array.isArray(s.moves) || s.moves.length > 225 ||
          !['kind','n','level','human','exact','swap','decision'].every(k => Object.hasOwn(s,k))) return null;
      if ((s.kind==='puzzle' && !Number.isInteger(s.puzzle)) ||
          (s.kind==='run' && (!Number.isInteger(s.stage) || !Number.isInteger(s.route)))) return null;
      const g = create(s);
      if (g.n !== s.n || g.level !== s.level || g.human !== s.human || g.swap !== s.swap ||
          g.exact !== s.exact || g.seed.some((p,i) => s.moves[i] !== p)) return null;
      for (const p of s.moves.slice(g.seed.length)) {
        if (!play(g,p)) return null;
        if (pending(g) && s.decision !== null && !decide(g,s.decision)) return null;
      }
      if (s.resign===true) {
        if (g.kind!=='run' || g.result) return null;
        g.result={winner:3-player(g),resign:true,line:[]};
      }
      return g.decision === s.decision ? g : null;
    } catch { return null; }
  }


  // Evaluate every five-cell window crossing p. Off-board points are walls.
  // Count winning points, not windows (a shared gap can be blocked in one move).
  function analyze(g,p,c) {
    const {n,board,exact} = g;
    if (!Number.isInteger(p) || board[p] !== 0 || ![1,2].includes(c)) return null;
    const x = p%n, y = Math.floor(p/n), row = Array(11);
    let win = false, threes = 0, shape = 0;
    const ends = [];
    for (const [dx,dy] of axes) {
      for (let i=0;i<11;i++) {
        const a=x+(i-5)*dx, b=y+(i-5)*dy;
        row[i] = i===5 ? c : a<0||b<0||a>=n||b>=n ? -1 : board[b*n+a];
      }
      let three = false;
      const before = ends.length;
      for (let j=1;j<=5;j++) {
        if (exact && (row[j-1]===c || row[j+5]===c)) continue;
        let count=0, gap=0;
        for (let t=j;t<j+5;t++) {
          if (row[t]===c) count++;
          else if (!row[t]) gap=t;
          else {count=-1;break;}
        }
        if (count===5) win = true;
        else if (count===4) {
          const q = p+(gap-5)*(dx+n*dy);
          if (!ends.includes(q)) ends.push(q);
        } else if (count===3 || count===2) {
          shape += count===3 ? 22 : 4;
          if (count===3 && j<=4 && !row[j] && !row[j+5] &&
              (!exact || row[j+6]!==c)) three = true;
        }
      }
      if (three && before===ends.length) threes++;
    }
    const fours = ends.length;
    const strength = win ? 10000000 : fours>=2 ? 800000 : fours && threes ? 82000 :
      threes>=2 ? 39000 : fours ? 11000 : threes ? 4300 : 0;
    return {win,ends,fours,threes,shape,score:strength+shape};
  }
  function label(a) {
    if (a.win) return '成五';
    if (a.fours >= 2) return '双胜点';
    if (a.fours && a.threes) return '四三';
    if (a.threes >= 2) return '双活三';
    if (a.fours) return '冲四';
    if (a.threes) return '活三';
    return a.shape >= 22 ? '接应' : '布子';
  }
  function rank(g,c = turn(g)) {
    const {board,n} = g;
    const mid = (n-1)/2, near = new Set(), choices = [];
    for (let p=0;p<board.length;p++) {
      if (!board[p]) continue;
      const x=p%n, y=Math.floor(p/n);
      for (let b=Math.max(y-2,0);b<=Math.min(y+2,n-1);b++) {
        for (let a=Math.max(x-2,0);a<=Math.min(x+2,n-1);a++) {
          if (!board[b*n+a]) near.add(b*n+a);
        }
      }
    }
    if (!near.size && !board[mid*n+mid]) near.add(mid*n+mid);
    for (const p of near) {
      const atk = analyze(g,p,c), def = analyze(g,p,3-c);
      const center = n - Math.abs(mid-p%n) - Math.abs(mid-Math.floor(p/n));
      choices.push({p, atk, def, score:atk.score+def.score*0.88+center*1.4});
    }
    return choices.sort((a,b)=>b.score-a.score || a.p-b.p);
  }
  // An immediate threat forces a unique block. Look for a second strike behind it.
  function forcing(g,choices,c) {
    for (const a of choices) {
      if (a.atk.fours !== 1) continue;
      const q = a.atk.ends[0];
      g.board[a.p] = c;
      g.board[q] = 3-c;
      const next = rank(g,c);
      g.board[q] = g.board[a.p] = 0;
      if (next.some(b=>b.atk.win) ||
          (!next.some(b=>b.def.win) && next.some(b=>b.atk.fours>=2))) return a;
    }
    return null;
  }
  function choose(g,level = g.level,random = Math.random) {
    if (g.result || pending(g)) return null;
    const c=turn(g), choices=rank(g,c);
    if (!choices.length) return null;
    for (const test of [a=>a.atk.win,a=>a.def.win,a=>a.atk.fours>=2]) {
      const must = choices.find(test);
      if (must) return must.p;
    }
    if (level===0) {
      const cut = choices[0].score * 0.36;
      const pool = choices.slice(0,5).filter(a=>a.score>=cut);
      return pool[Math.floor(random()*pool.length)]?.p ?? choices[0].p;
    }
    if (level===1) return choices[0].p;
    const strike = forcing(g,choices,c);
    if (strike) return strike.p;
    let best = -Infinity, pick = choices[0];
    for (const a of choices.slice(0,8)) {
      g.board[a.p] = c;
      const replies = rank(g,3-c);
      const reply = replies.find(b=>b.atk.win) || replies.find(b=>b.def.win) || replies[0];
      let score = a.score;
      if (reply) {
        // A forcing move can buy tempo, but the opponent's block may itself be a fork.
        score -= reply.atk.score*1.15;
        g.board[reply.p]=3-c;
        const next = rank(g,c);
        g.board[reply.p]=0;
        const response = next.find(b=>b.atk.win) || next.find(b=>b.def.win) || next[0];
        if (response) score += Math.min(85000,response.atk.score)*0.48;
      }
      g.board[a.p]=0;
      if (score>best) {best=score;pick=a;}
    }
    return pick.p;
  }
  function takeBlack(g) {
    const p=g.moves[0], m=(g.n-1)/2;
    return Math.max(Math.abs(p%g.n-m),Math.abs(Math.floor(p/g.n)-m))<=1;
  }

  function blank() {
    return {version:1, sound:true, wins:0, best:0, solved:[], match:null, lesson:null, run:null, last:null};
  }
  function load(raw) {
    const out = blank();
    try {
      const data = JSON.parse(raw);
      if (data?.version!==1) return out;
      const valid = x => Number.isSafeInteger(x) && x>=0 && x<=1000000;
      out.sound = data.sound!==false;
      for (const key of ['wins','best']) if (valid(data[key])) out[key]=data[key];
      if (Array.isArray(data.solved)) out.solved=[...new Set(data.solved.filter(i=>valid(i)&&i<puzzles.length))];
      for (const key of ['match','lesson','last']) {
        const g=restore(data[key]);
        if (g && (key==='last' ? g.result : !g.result && (key==='lesson' ?
            g.kind==='puzzle' : ['solo','pair'].includes(g.kind)))) out[key]=pack(g);
      }
      const r=data.run;
      if (r && valid(r.wins) && valid(r.ink) && r.ink<=5) {
        const g=restore(r.match);
        if (r.match===null || (g && !g.result && g.kind==='run' && g.stage===r.wins)) {
          out.run={wins:r.wins,ink:r.ink,match:g?pack(g):null};
          if (g && !computer(g) && legal(g,r.hint)) out.run.hint=r.hint;
        }
      }
    } catch { /* A damaged record must never prevent a fresh game. */ }
    return out;
  }
  function finish(data,g) {
    if (!g.result) return false;
    data.last = pack(g);
    const won = g.result.winner === player(g);
    if (g.kind === 'run') {
      const r = data.run;
      if (!r || r.wins!==g.stage || !r.match) return false;
      r.match=null;
      delete r.hint;
      if (won) {
        r.wins++;
        r.ink=Math.min(5,r.ink+g.reward);
        data.best=Math.max(data.best,r.wins);
      } else if (g.result.winner) data.run=null;
    } else if (g.kind==='puzzle') {
      data.lesson=null;
      if (won && !data.solved.includes(g.puzzle)) data.solved.push(g.puzzle);
    } else {
      data.match=null;
      if (g.kind==='solo' && won) data.wins++;
    }
    return true;
  }
  const api = {levels,coord,point,puzzles,routes,create,turn,pending,player,computer,decide,
    winning,legal,play,previous,pack,restore,analyze,label,rank,choose,takeBlack,blank,load,finish};
  if (typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.Gomoku=api;
})(globalThis);
