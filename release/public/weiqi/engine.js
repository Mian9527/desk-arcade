'use strict';
(function(root) {
  const sizes=[9,13,19], PASS=-1, RESUME=-2, KOMI=7.5;
  const grid=new Map();
  function neighbors(n) {
    if (!grid.has(n)) grid.set(n,Array.from({length:n*n},(_,i)=>[
      i%n ? i-1 : -1, i%n<n-1 ? i+1 : -1, i>=n ? i-n : -1, i+n<n*n ? i+n : -1
    ].filter(j=>j>=0)));
    return grid.get(n);
  }
  function group(board,point,adj) {
    const color=board[point], stones=[point], seen=new Set(stones), air=new Set();
    for (const i of stones) for (const j of adj[i]) {
      if (!board[j]) air.add(j);
      else if (board[j]===color && !seen.has(j)) {
        stones.push(j);
        seen.add(j);
      }
    }
    return {color,stones,air};
  }
  const hash = b=>b.join('');
  function create(n=9,human=1) {
    if (!sizes.includes(n) || ![0,1,2].includes(human)) throw Error('棋局参数无效');
    const board=Array(n*n).fill(0);
    return {n,human,board,turn:1,phase:'play',taken:[0,0,0],moves:[],passes:0,
      dead:new Set(),seen:new Set([hash(board)]),frames:[board],last:PASS};
  }
  function attempt(g,point) {
    if (g.phase!=='play') return {error:'当前不能落子'};
    if (point===PASS) return {board:g.board,caught:[]};
    if (!Number.isInteger(point) || point<0 || point>=g.board.length) return {error:'请落在棋盘交叉点上'};
    if (g.board[point]) return {error:'此处已有棋子'};
    const board=g.board.slice(),adj=neighbors(g.n),caught=[];
    board[point]=g.turn;
    for (const j of adj[point]) if (board[j]===3-g.turn) {
      const block=group(board,j,adj);
      if (!block.air.size) for (const s of block.stones) {
        board[s]=0;
        caught.push(s);
      }
    }
    const own=group(board,point,adj);
    if (!own.air.size) return {error:'禁自杀 · 落子后整块无气'};
    const key=hash(board);
    if (g.seen.has(key)) return {error:'全局同形禁着 · 请先到别处寻劫材'};
    return {board,caught,key,own};
  }
  function play(g,point) {
    const r=attempt(g,point);
    if (r.error) return r;
    g.board=r.board;
    if (r.key) g.seen.add(r.key);
    g.taken[g.turn]+=r.caught.length;
    g.turn=3-g.turn;
    g.last=point;
    g.passes=point===PASS ? g.passes+1 : 0;
    if (g.passes===2) g.phase='count';
    g.moves.push(point);
    g.frames.push(g.board);
    return r;
  }
  function resume(g) {
    if (g.phase!=='count') return false;
    g.dead.clear();
    g.phase='play';
    g.passes=0;
    g.moves.push(RESUME);
    g.frames.push(g.board);
    return true;
  }
  function mark(g,i) {
    if (g.phase!=='count'||!Number.isInteger(i)||!g.board[i]) return false;
    const dead=g.dead.has(i);
    for (const j of group(g.board,i,neighbors(g.n)).stones) {
      if (dead) g.dead.delete(j);
      else g.dead.add(j);
    }
    return true;
  }
  function regions(board,adj) {
    const seen=new Set(),result=[];
    for (let i=0;i<board.length;i++) {
      if (board[i]||seen.has(i)) continue;
      const area=[i];
      let mask=0;
      seen.add(i);
      for (const j of area) for (const k of adj[j]) {
        if (board[k]) mask|=board[k];
        else if (!seen.has(k)) {
          area.push(k);
          seen.add(k);
        }
      }
      result.push({area,owner:mask===3 ? 0 : mask});
    }
    return result;
  }
  function score(g) {
    const b=g.board.slice(),stones=[0,0,0],empty=[0,0,0],map=Array(b.length).fill(0);
    for (const j of g.dead) b[j]=0;
    for (const s of b) if (s) stones[s]++;
    for (const {area,owner} of regions(b,neighbors(g.n))) {
      empty[owner]+=area.length;
      for (const i of area) map[i]=owner;
    }
    const black=stones[1]+empty[1],white=stones[2]+empty[2]+KOMI;
    return {stones,empty,map,black,white,winner:black>white ? 1 : 2,margin:Math.abs(black-white)};
  }
  function finish(g,resign=false) {
    if (g.phase!==(resign ? 'play' : 'count')) return false;
    g.winner=resign ? 3-g.turn : score(g).winner;
    g.phase=resign ? 'resigned' : 'done';
    return true;
  }
  function replay(n,human,moves) {
    const g=create(n,human);
    for (const p of moves) if (p===RESUME ? !resume(g) : play(g,p).error) throw Error('棋谱无效');
    return g;
  }
  function undo(g) {
    if (!g.moves.length || g.phase!=='play') return g;
    let i=g.moves.length-1;
    if (g.moves[i]===RESUME) i-=2;
    else if (g.human && g.turn===g.human) i--;
    if (i<0) return g;
    return replay(g.n,g.human,g.moves.slice(0,i));
  }
  function serialize(g) {
    return JSON.stringify({v:1,n:g.n,human:g.human,moves:g.moves,phase:g.phase,dead:[...g.dead]});
  }
  function restore(raw,size) {
    try {
      if (typeof raw!=='string'||raw.length>100000) return null;
      const d=JSON.parse(raw);
      if (!d||d.v!==1||d.n!==size||!sizes.includes(d.n)||![0,1,2].includes(d.human)||
          !Array.isArray(d.moves)||d.moves.length>8192||!Array.isArray(d.dead)||d.dead.length>d.n*d.n) return null;
      const g=replay(d.n,d.human,d.moves);
      for (const p of d.dead) if (!g.dead.has(p)&&!mark(g,p)) return null;
      if (g.dead.size!==d.dead.length||!d.dead.every(p=>g.dead.has(p))) return null;
      if (['done','resigned'].includes(d.phase)) finish(g,d.phase==='resigned');
      return g.phase===d.phase ? g : null;
    } catch {return null;}
  }
  function coordinate(n,p) {
    return p===PASS ? '停一手' : p===RESUME ? '继续对弈' : 'ABCDEFGHJKLMNOPQRST'[p%n]+(n-Math.floor(p/n));
  }
  function eye(b,p,c,n,adj) {
    if (!adj[p].every(i=>b[i]===c)) return false;
    let hostile=0;
    for (const d of [-n,n]) for (const e of [-1,1]) {
      if (p%n+e>=0 && p%n+e<n && b[p+d+e]===3-c) hostile++;
    }
    return hostile<(adj[p].length===4 ? 2 : 1);
  }
  // Evaluate chain safety, contested boundaries and nearby influence at each legal point.
  function suggest(g,noise=0) {
    const {board:b,n,turn:c}=g,other=3-c,adj=neighbors(n);
    const chain=[],enclosed=[],pressure=new Float64Array(b.length);
    let occupied=0;
    for (const {area,owner} of regions(b,adj)) {
      if (owner&&area.length<n*n*.40) for (const j of area) enclosed[j]=owner;
    }
    for (let i=0;i<b.length;i++) if (b[i]) {
      occupied++;
      if (!chain[i]) {
        const block=group(b,i,adj);
        for (const j of block.stones) chain[j]=block;
      }
      const row=Math.floor(i/n);
      for (let y=Math.max(0,row-4);y<=Math.min(n-1,row+4);y++)
        for (let x=Math.max(0,i%n-4);x<=Math.min(n-1,i%n+4);x++) {
          const dist=Math.abs(x-i%n)+Math.abs(y-row);
          if (dist<=4) pressure[y*n+x]+=(b[i]===c ? 1 : -1)*[0,4,2,1,.45][dist];
        }
    }
    const lastBlock=chain[g.last];
    const ko=lastBlock?.stones.length===1 && lastBlock.air.size===1 &&
      attempt(g,[...lastBlock.air][0]).error?.includes('同形');
    let best={point:PASS,value:0,reason:'暂时没有值得争的点，可停一手核对地盘'};
    for (let p=0;p<b.length;p++) {
      if (b[p]||eye(b,p,c,n,adj)) continue;
      const r=attempt(g,p);
      if (r.error) continue;
      const near=new Set(adj[p].map(j=>chain[j]).filter(Boolean));
      const own=[...near].filter(s=>s.color===c),opp=[...near].filter(s=>s.color!==c);
      const lives=r.own.air.size,capture=r.caught.length;
      let save=0,threaten=0,guards=0;
      for (const s of own) {
        if (s.air.size===1&&lives>=2) save+=s.stones.length;
        else if (s.air.size===2&&lives>=3) guards++;
      }
      for (const s of opp) if (s.air.size===2) threaten+=s.stones.length;
      const freed=new Set();
      for (const j of r.caught) for (const k of adj[j]) if (b[k]===c&&!near.has(chain[k])&&chain[k].air.size===1) freed.add(chain[k]);
      for (const s of freed) save+=s.stones.length;
      const x=p%n,y=Math.floor(p/n),edge=Math.min(x,y,n-1-x,n-1-y);
      const influence=pressure[p],frontier=own.length&&opp.length;
      const star=n===19 ? 3 : 2;
      const corner=Math.min(x,n-1-x)===star&&Math.min(y,n-1-y)===star;
      const opening=occupied<n*1.5;
      let v=edge===star ? 6 : edge===2||edge===3 ? 5 : edge>3 ? 3 : edge===1 ? 1 : -2;
      v+=corner&&opening ? 6 : 0;
      v+=3-Math.abs(influence)*.82;
      v+=frontier ? 8 : 0;
      v+=own.length>=2 ? 5 : 0;
      v+=opp.length>=2 ? 4 : 0;
      if (enclosed[p]===c||(influence>10&&!opp.length)) v-=36;
      if (enclosed[p]===other||(influence< -10&&!own.length)) v-=26;
      // Seal open borders before counting. An edge point can connect two territories.
      if (!enclosed[p] && !opening && lives>=2) {
        if (frontier) v=Math.max(v,12);
        else if (own.length && [...r.own.air].some(j=>adj[j].some(k=>b[k]===other)&&adj[p].includes(j))) v=Math.max(v,7);
        else if (Math.abs(influence)<7) v=Math.max(v,3);
      }
      if (opening&&!capture&&!save&&!threaten) v-=near.size*4;
      if (lives===2&&!capture) v-=4;
      if (lives===1) v-=48+r.own.stones.length*14;
      if (guards&&!enclosed[p]) v+=8;
      if (threaten&&lives>=2) v+=10+Math.min(14,threaten*2);
      if (ko&&threaten&&lives>=2) v+=34;
      if (capture) v+=68+capture*24;
      // A single-liberty capture may leave a much larger chain open to immediate recapture.
      if (capture&&lives===1&&r.own.stones.length>1) {
        const reply=attempt({...g,turn:other,board:r.board},[...r.own.air][0]);
        if (!reply.error&&reply.caught.length>capture) v-=100+reply.caught.length*32;
      }
      if (save) v+=60+save*23;
      if (lives===1&&capture===1&&r.own.stones.length===1&&r.own.air.has(r.caught[0])) v+=30;
      if (g.passes && enclosed[p] && !capture && !save && !threaten) v-=8;
      if (v>0 && noise) v+=Math.random()*noise;
      if (v>best.value) {
        const reason=capture ? '提掉对方 '+capture+' 子' : save ? '解打吃，救回 '+save+' 子' :
          ko&&threaten&&lives>=2 ? '先在别处打吃，找劫材' : threaten&&lives>=2 ? '打吃，让对方只剩一气' : own.length>=2 ? '连接己方棋块' :
          opp.length>=2 ? '切开对方的棋形' : frontier ? '抢占双方交界的要点' : guards ? '给薄弱棋块补气' :
          corner ? '占据角部星位，向两边展开' : '拓展势力，争取围空';
        best={point:p,value:v,reason};
      }
    }
    return best;
  }
  // Original one-move positions. Coordinates run from the lower left, skipping I.
  const lessons = [
    ['最后一气','C5 D6 E5','D5','D5','D4','吃掉圈中的白子','白棋只剩下方一气。在那里落子，白棋即被提走。'],
    ['角上收网','B9 C8 B7','A9 A8 B8','A9 A8 B8','A7','吃掉左上角三颗白子','棋盘外沿不算气。连成一块的三颗子共享最后一气。'],
    ['伸出重围','C6','B6 C7 D6','C6','C5','让圈中黑棋至少有两气','向下长一手，两个黑子连成一块，共有三气。',true],
    ['一路封口','C8 D8 F9 E8','C9 D9 E9','C9 D9 E9','B9','封住上边白棋的缺口','紧贴边线的棋块也要从整块外围数气。'],
    ['一子双提','B6 C5 C7 E5 E7 F6','C6 E6','C6 E6','D6','一手同时吃掉两颗白子','两块白棋共用同一个气点。先提白再数黑气，这手合法。'],
    ['反提求生','C6 B7 C8','B6 C7 C5 D5 E6','C6','D7','反提白子，让圈中黑棋至少有两气','直接向右长依旧只有一气。提掉上面的白子，腾出第二口气。',true]
  ].map(([title, black, white, target, answer, goal, detail, rescue]) => {
    function points(list) {
      return list.split(' ').map(t=>(9-Number(t[1]))*9+'ABCDEFGHJ'.indexOf(t[0]));
    }
    return {title,black:points(black),white:points(white),target:points(target),answer:points(answer)[0],goal,detail,rescue:!!rescue};
  });
  function puzzle(index) {
    const g = create(9), lesson = lessons[index];
    for (const p of lesson.black) g.board[p]=1;
    for (const p of lesson.white) g.board[p]=2;
    g.seen = new Set([hash(g.board)]);
    return g;
  }
  function solved(index, board) {
    const l = lessons[index];
    return l.rescue ? board[l.target[0]]===1 && group(board,l.target[0],neighbors(9)).air.size>=2 :
      l.target.every(i=>!board[i]);
  }
  const api = {create, attempt, play, mark, resume, finish, replay, undo, score, serialize, restore, coordinate,
    group, neighbors, suggest, lessons, puzzle, solved, sizes, PASS, RESUME, KOMI};
  if (typeof module==='object' && module.exports) module.exports = api;
  else root.Weiqi = api;
})(globalThis);
