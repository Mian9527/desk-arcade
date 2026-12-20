'use strict';

const Prism = (function () {
  // OR the three primary channels. A flower absorbs every incident ray.
  const names = ['无光','红','绿','黄','蓝','紫','青','白'];
  const colors = ['#6c859a','#ff6177','#53f6aa','#ffda55','#609fff','#e489ff','#4cf6ff','#fffbea'];
  const dx = [1,0,-1,0], dy = [0,1,0,-1];
  const directions = '>v<^';
  const elements = '/\\ADrgb';
  const filters='RGBJKL', vanes='ESWN';
  function parse(rows, sources, {links=[], ice=[], night=null}={}) {
    const w=rows[0].length, h=rows.length, tiles=[], lights=[], flowers=[], pieces=[], gates=[], buds=[];
    const next=new Int16Array(w*h*4);
    for (const row of rows) {
      if (row.length!==w) throw Error('Uneven grid '+row);
      for (const char of row) {
        const i=tiles.length;
        let tile={i,kind:char};
        if (directions.includes(char)) {
          const color=Number(sources[lights.length]);
          tile={i,kind:'light',d:directions.indexOf(char),color};
          lights.push(tile);
        } else if (elements.includes(char)) {
          const e=elements.indexOf(char);
          tile={i,kind:e<2?'mirror':e<4?'split':'dye',k:pieces.length,n:e<4?2:3,initial:e<4?e%2:e-4};
          pieces.push(tile);
        } else if (filters.includes(char)) {
          const e=filters.indexOf(char);
          tile={i,kind:'filter',k:pieces.length,n:3,initial:e%3,back:e>=3};
          pieces.push(tile);
        } else if (vanes.includes(char)) {
          tile={i,kind:'vane',k:pieces.length,n:4,initial:vanes.indexOf(char)};
          pieces.push(tile);
        } else if (char==='!') {
          tile={i,kind:'bud'};
          buds.push(tile);
        } else if (char==='U' || char==='V') {
          tile={i,kind:'gate',pair:char};
          gates.push(tile);
        } else if (/^[1-7]$/.test(char)) {
          tile={i,kind:'flower',color:Number(char)};
          flowers.push(tile);
        } else if (char!=='.' && char!=='#') throw Error('Bad tile '+char);
        tiles.push(tile);
        for (let d=0; d<4; d++) {
          const x=i%w+dx[d], y=Math.floor(i/w)+dy[d];
          next[i*4+d]=(x<0 || x>=w || y<0 || y>=h) ? -1 : y*w+x;
        }
      }
    }
    if (night) {
      if (night[0]?.length!==lights.length || night[1]?.length!==flowers.length ||
          !/^[0-7]+$/.test(night[0]) || !/^[1-7]+$/.test(night[1])) throw Error('Invalid night');
      lights.forEach((l,i)=>{l.night=Number(night[0][i]);});
      flowers.forEach((f,i)=>{f.night=Number(night[1][i]);});
    }
    for (const gate of gates) {
      const matches=gates.filter(g=>g!==gate && g.pair===gate.pair);
      if (matches.length!==1) throw Error('Unpaired gate '+gate.pair);
      gate.exit=matches[0].i;
    }
    // Linked mirrors share one independent dial, preserving any initial offset.
    const axes=[];
    let combinations=1;
    for (const [index,keys] of links.entries()) {
      if (keys.length<2) throw Error('Incomplete link');
      for (const k of keys) {
        if (!pieces[k] || pieces[k].n!==2 || pieces[k].link) throw Error('Invalid link');
        pieces[k].link=index+1;
      }
    }
    for (const k of ice) {
      if (![2,4].includes(pieces[k]?.n)) throw Error('Invalid ice');
      pieces[k].ice=true;
    }
    for (const p of pieces) {
      if (p.axis!=null) continue;
      const members=p.link ? pieces.filter(t=>t.link===p.link) : [p];
      const axis={k:p.k,n:p.n,stride:combinations,members,frozen:members.some(t=>t.ice)};
      for (const t of members) {
        t.axis=axes.length;
        t.ice=axis.frozen;
        t.offset=(t.initial-p.initial+t.n)%t.n;
      }
      axes.push(axis);
      combinations*=p.n;
    }
    if (!lights.length || lights.length!==sources.length || lights.some(l=>!(l.color>=0 && l.color<=7 && (l.color||l.night))) || combinations>65536) throw Error('Invalid puzzle');
    return {tiles,w,h,lights,flowers,pieces,gates,buds,dual:!!night,axes,next,initial:pieces.map(p=>p.initial),combinations};
  }

  // Reuse the optical work buffers while compiling the puzzle's move graph.
  function buffers(board,draw) {
    return {seen:new Uint8Array(board.tiles.length*4),received:new Uint8Array(board.tiles.length),
      rays:[],draw,beams:[],jumps:[],parents:[],first:draw?new Int32Array(board.tiles.length*32):null,loops:false};
  }
  function propagate(board,state,work,night=false) {
    const {tiles,lights,flowers,next}=board;
    const {seen,received,rays,draw,beams,jumps,parents}=work;
    seen.fill(0);
    received.fill(0);
    rays.length=0;
    work.burn=-1;
    for (const l of lights) {
      const c=night?l.night:l.color;
      if (c) rays.push((l.i*4+l.d)*8+c);
    }
    for (let index=0; index<rays.length; index++) {
      const ray=rays[index];
      let i=ray>>5, d=(ray>>3)&3, c=ray&7, parent=parents[index]??-1;
      for (;;) {
        const edge=i*4+d;
        if (seen[edge] & (1<<c)) {
          // Shared outgoing rays need only be propagated once. Preserve the
          // other inputs for the player's reverse trace, even around loops.
          if (draw && parent>=0) {
            const prior=beams[work.first[edge*8+c]];
            (prior.joins??=[]).push(parent);
          }
          work.loops=true;
          break;
        }
        seen[edge]|=1<<c;
        const dest=next[edge];
        if (draw) {
          work.first[edge*8+c]=beams.length;
          beams.push({i,d,c,outside:dest<0,parent});
          parent=beams.length-1;
        }
        if (dest<0) break;
        i=dest;
        const tile=tiles[i];
        received[i]|=c;
        if (tile.kind==='.') continue;
        if (tile.kind==='gate') {
          if (draw) jumps.push({i,exit:tile.exit,c,d,parent});
          i=tile.exit;
          received[i]|=c;
          continue;
        }
        if (tile.kind==='dye') { c=1<<state[tile.k]; continue; }
        if (tile.kind==='vane') { d=state[tile.k]; continue; }
        if (tile.kind==='bud') { work.burn=i; break; }
        if (tile.kind==='filter') {
          // Only the selected channel bends. The complement continues
          // straight, never creating a new color that wasn't present.
          const selected=c & (1<<state[tile.k]);
          if (!selected) continue;
          if (selected!==c) {
            if (draw) parents[rays.length]=parent;
            rays.push((i*4+d)*8+(c^selected));
          }
          c=selected;
          d^=tile.back?1:3;
          continue;
        }
        if (tile.kind==='split') {
          if (draw) parents[rays.length]=parent;
          rays.push((i*4+d)*8+c);
        }
        if (tile.kind!=='split' && tile.kind!=='mirror') break;
        d^=state[tile.k]?1:3;
      }
    }
    let lit=0;
    for (const f of flowers) if (received[f.i]===(night?f.night:f.color)) lit++;
    return lit;
  }
  function trace(board,state,draw=true,phase=0) {
    const dark=board.dual && phase===1;
    const work=buffers(board,draw);
    const lit=propagate(board,state,work,dark);
    const {received,beams,jumps,loops}=work;
    const counts=[lit];
    let power=received, burn=work.burn, burnedPhase=Number(dark);
    if (board.dual) {
      const other=buffers(board,false);
      const alt=propagate(board,state,other,!dark);
      if (dark) counts.unshift(alt);
      else counts.push(alt);
      power=received.map((c,i)=>c|other.received[i]);
      if (burn<0 && other.burn>=0) { burn=other.burn; burnedPhase=1-burnedPhase; }
    }
    const won=burn<0 && !!board.flowers.length && counts.every(n=>n===board.flowers.length);
    return {received,power,beams,jumps,lit,counts,won,loops,burn,burnedPhase};
  }
  function unlocked(axis,received) {
    return !axis.frozen || axis.members.some(p=>received[p.i]&1);
  }
  function setAxis(state,axis,value) {
    for (const p of axis.members) state[p.k]=(value+p.offset)%axis.n;
  }
  function stateAt(board,id,state=[]) {
    for (const a of board.axes) setAxis(state,a,Math.floor(id/a.stride)%a.n);
    return state;
  }
  function stateId(board,state) {
    let id=0;
    for (const a of board.axes) id+=a.stride*state[a.k];
    return id;
  }
  function shift(id,a,delta) {
    const value=Math.floor(id/a.stride)%a.n;
    return id+((value+a.n+delta)%a.n-value)*a.stride;
  }

  // Start a reverse BFS at every win. Check the *predecessor* for red illumination.
  // Distances include detours to thaw a mirror and one-way red/green/blue cycles.
  const graphs=new WeakMap();
  function graph(board) {
    if (graphs.has(board)) return graphs.get(board);
    const {combinations,axes,flowers}=board, state=[], work=buffers(board,false);
    const dusk=board.dual?buffers(board,false):null;
    const dist=new Int32Array(combinations).fill(-1), queue=new Uint16Array(combinations);
    const available=new Uint16Array(combinations), goal=new Uint16Array(combinations);
    const forbidden=board.buds.length?new Uint8Array(combinations):null;
    let tail=0;
    for (let id=0;id<combinations;id++) {
      stateAt(board,id,state);
      const daylight=propagate(board,state,work);
      if (work.burn>=0) { forbidden[id]=1; continue; }
      let moonlight=daylight;
      if (dusk) {
        moonlight=propagate(board,state,dusk,true);
        if (dusk.burn>=0) { forbidden[id]=1; continue; }
        for (const p of board.pieces) if (p.ice) work.received[p.i]|=dusk.received[p.i];
      }
      if (daylight===flowers.length && moonlight===flowers.length && flowers.length) {
        dist[id]=0;
        goal[id]=queue[tail++]=id;
      }
      for (let a=0;a<axes.length;a++) if (unlocked(axes[a],work.received)) available[id]|=1<<a;
    }
    for (let head=0;head<tail;head++) {
      const id=queue[head];
      for (let a=0;a<axes.length;a++) {
        const prev=shift(id,axes[a],-1);
        if (dist[prev]>=0 || !(available[prev] & (1<<a))) continue;
        dist[prev]=dist[id]+1;
        goal[prev]=goal[id];
        queue[tail++]=prev;
      }
    }
    // Clockwise vanes next to dark buds can create one-way traps. Refuse
    // random boards with an unguarded edge out of the solvable component.
    let safe=true;
    if (forbidden) for (let k=0;k<tail && safe;k++) {
      const id=queue[k];
      if (!dist[id]) continue;
      for (let a=0;a<axes.length;a++) {
        if (!(available[id] & (1<<a))) continue;
        const to=shift(id,axes[a],1);
        if (dist[to]<0 && !forbidden[to]) { safe=false; break; }
      }
    }
    const result={dist,goal,safe};
    graphs.set(board,result);
    return result;
  }
  function solve(board,state) {
    const {dist,goal}=graph(board), id=stateId(board,state), distance=dist[id];
    if (distance<0) return null;
    const {power}=trace(board,state,false);
    let hint, target=id;
    if (distance) for (const a of board.axes) {
      const next=shift(id,a,1);
      if (dist[next]!==distance-1 || !unlocked(a,power)) continue;
      const lit=a.members.find(p=>power[p.i] && (!a.frozen || (power[p.i]&1)));
      if (!hint || lit) {
        hint=lit||a.members[0];
        target=goal[next];
      }
      if (lit) break;
    }
    return {distance,target:stateAt(board,target),hint};
  }

  function random(seed) {
    let s = seed>>>0;
    return n=>{
      s = (Math.imul(1664525,s)+1013904223)>>>0;
      return Math.floor(s/4294967296*n);
    };
  }
  function shuffle(board,rand,goal) {
    const {dist}=graph(board);
    let best = 0, start;
    for (let attempt=0; attempt<50; attempt++) {
      const state=[];
      for (const a of board.axes) setAxis(state,a,rand(a.n));
      const distance=dist[stateId(board,state)];
      if (distance>best) { start=state; best=distance; }
      if (best>=goal) break;
    }
    return start ? {board,start,par:best} : null;
  }
  function deal(board,rand,desired) {
    const {dist,safe}=graph(board);
    if (!safe) return null;
    let peak=0;
    for (const d of dist) peak=Math.max(d,peak);
    if (peak<3) return null;
    const floor=Math.min(desired,peak), choices=[];
    for (let i=0;i<dist.length;i++) if (dist[i]>=floor && dist[i]<=floor+2) choices.push(i);
    const id=choices[rand(choices.length)];
    return {board,start:stateAt(board,id),par:dist[id]};
  }

  // Rows are a winning layout. | = backslash, A/D = split, U/V = paired gates.
  // RGB/JKL = slash/backslash channel selectors, ESWN = wind, ! = dark bud.
  // start, links and ice index the movable tiles in top-to-bottom reading order.
  // night = alternate sources and targets in reading order, zero = dormant lamp.
  const stages = [
    ['初见晨露','1',1,[
      '.......',
      '....1..',
      '.......',
      '>.../..',
      '.......']],
    ['溪流转弯','4',2,[
      '.......',
      './...|.',
      '...#...',
      '.....4.',
      '>/.....']],
    ['拾阶而上','2',4,[
      '...../2',
      '..#....',
      './.../.',
      '....#..',
      '>/.....']],
    ['交错星轨','41',4,[
      '...v...',
      './...|.',
      '...||..',
      '.....1.',
      '>/..4..']],
    ['一光双生','1',1,[
      '...1...',
      '.......',
      '>..A..1',
      '.......',
      '...#...']],
    ['对叶','4',4,[
      '.......',
      './.|...',
      '.4.....',
      '>..A.|.',
      '.....|4']],
    ['三瓣风铃','2',5,[
      '2..|...',
      '.#.../2',
      '>..A.A|',
      '......2',
      '..../..']],
    ['两岸花火','41',5,[
      '..v../4',
      '..D../.',
      './..|..',
      '>D..1..',
      '.|....1',
      '..4....']],
    ['换一抹蓝','1',3,[
      '.......',
      '.....4.',
      '...#...',
      '>.b../.',
      '.......']],
    ['双色藤','2',4,[
      '.../..1',
      '...r...',
      '>..A.b4',
      '.#.....',
      '.......']],
    ['琉璃雨','4',6,[
      '1..|...',
      '...r...',
      '>..A.D4',
      '.....g.',
      '.2.../.']],
    ['花冠渐变','1',7,[
      './..|..',
      '.g..A.1',
      '.2..r..',
      '>.Db/..',
      '..1....']],
    ['日光调色','21',2,[
      '.v.....',
      '.......',
      '.|..3..',
      '.......',
      '>.../..']],
    ['紫藤合奏','14',4,[
      '.......',
      './.5.|.',
      '...#...',
      '>/...|<',
      '.......']],
    ['碧波双月','42',5,[
      '..v..../',
      '..D...|.',
      '......4.',
      '..6..g.<',
      '.....#..',
      '........']],
    ['虹的尽头','1',7,[
      './.b..|.',
      '........',
      '>A..D.7.',
      '....g...',
      '....|./.',
      '........']],
    ['倒影之池','42',7,[
      './....|.',
      '.b....4.',
      '>A..6..|',
      '....g...',
      '....|.A<',
      '......2.']],
    ['分枝生长','1',8,[
      './.g..|.',
      '.2....A4',
      '......b.',
      '....1.D.',
      '>.D.r./.',
      '..|.g.2.']],
    ['星河汇流','124',8,[
      '...v....',
      './.A./|.',
      '.1...2..',
      '...7..D<',
      '...b..g.',
      '>../..|.']],
    ['盛放之夜','41',9,[
      './.r..D1',
      '.b......',
      '>A.gD.7.',
      '....g.b.',
      '....2.|<',
      '........']],
    // 星门水榭
    ['光门初启','1',3,[
      '.....1..',
      '.....A.|',
      '..U.....',
      '...#...1',
      '>./..U..',
      '........'],
      {start:'101'}],
    ['水镜回廊','14',5,[
      '..4......',
      '..A..5.|.',
      './U......',
      '....#....',
      '......UA1',
      '>/...#...',
      '......|.<'],
      {start:'101100'}],
    ['星月换轨','21',8,[
      '.......U.',
      '.V.bD.4r.',
      '...#.....',
      '>gD.7..A.',
      '.....#...',
      '..U....1.',
      '>.V......'],
      {start:'001211'}],
    ['镜湖双虹','142',9,[
      '>..D.V.|.',
      '.4.......',
      '.|.U.2./.',
      '....#....',
      './.V|U.A<',
      '....|..5.',
      '>A3../...'],
      {start:'0001101010'}],
    // 双生藤廊
    ['连枝比翼','1',3,[
      '.........',
      './..|....',
      '.1.......',
      '>...A..|.',
      '.....#...',
      '....1../.'],
      {start:'10001', links:[[1,4]]}],
    ['双星相映','124',7,[
      '.........',
      './g.D..|.',
      '.......2.',
      '>.D.7b|..',
      '...#.....',
      '>/....|.<',
      '..|..1...'],
      {start:'0100000100', links:[[2,8],[3,7]]}],
    ['牵丝花雨','14',8,[
      'U..4.....',
      '../..Dg|.',
      '.........',
      '>.A.b5...',
      '.../U....',
      '...b...6.',
      '>..A.../.'],
      {start:'1000001010', links:[[1,8],[3,6]]}],
    ['缠枝星盘','14',10,[
      '>D.U1....',
      '.....VbA<',
      '.D../....',
      '.../7.|..',
      '.|g./....',
      '....U./|4',
      '.4.D....V'],
      {start:'0010110020000', links:[[0,4],[3,6],[5,11]]}],
    // 霜雪温室
    ['融雪时分','2',5,[
      '........',
      '..../.2.',
      '..#.....',
      '>.g./...',
      '........',
      '........'],
      {start:'111', ice:[2]}],
    ['霜枝戏火','4',8,[
      '........',
      './.|....',
      '.4......',
      '>b.A..D4',
      '..#.....',
      '...4../.'],
      {start:'001101', ice:[1,3,4,5]}],
    ['冰河支流','4',9,[
      '.........',
      '../.D..|.',
      '.......4.',
      '.....#...',
      '>bAg6....',
      '.........'],
      {start:'100110', ice:[0,1,2,4]}],
    ['远山暖雪','41',8,[
      '.........',
      '..../..|.',
      '.........',
      '>...A.|..',
      '.......4.',
      './|./....',
      '.1^...4..'],
      {start:'1010111', ice:[0,1,2,3]}],
    // 冰火回廊
    ['冰桥渡月','4',11,[
      '....../4.',
      '.........',
      '.../..D..',
      '...4.....',
      '..U./gD..',
      '>bA.6....',
      '......U..'],
      {start:'11111010', ice:[0,1,3,5,7]}],
    ['雾凇钟摆','214',12,[
      '..2......',
      '>.Ag|....',
      '.........',
      './D.A..4.',
      '>|....2..',
      '....6b.D<',
      '.|.r.1...'],
      {start:'11010110001', links:[[2,4]], ice:[4,5]}],
    ['三原回声','214',13,[
      '..2..U.|.',
      '>gA.D.|..',
      '.......1.',
      '>.D.7....',
      '.4.......',
      '..|U..2..',
      '.|..D.b.<'],
      {start:'0110010001', ice:[2,3,4,7,8]}],
    ['冰火竞渡','124',12,[
      '...4.4...',
      './r|.D.|.',
      '.........',
      '>/.3.4.DU',
      '...g...b.',
      'U/.D.....',
      '.2.^...|<'],
      {start:'120000021100', links:[[3,10],[0,11]], ice:[3,4,6]}],
    // 极光圣殿
    ['镜中繁花','24',14,[
      '..........',
      '../.D.UAr<',
      '..........',
      '>bAg6..5..',
      '......1...',
      '.VU.Db./..',
      '......|..V'],
      {start:'10121100110', links:[[1,7],[0,10]], ice:[0,1,2,5,9]}],
    ['南北极光','114',15,[
      '.....v.4..',
      '.../gA....',
      '>D.7U.UD..',
      '.....g....',
      '.DV.V.7Db<',
      '.....|/...',
      '.|..1.....'],
      {start:'110001102010', links:[[3,7]], ice:[0,4,7,9,10]}],
    ['霜塔星阵','2214',15,[
      '......v.v.',
      './.U..VgD2',
      '..........',
      '>/4|>bA.6.',
      '.r........',
      '.|.V..U.D1',
      '.2g/....1.'],
      {start:'110001100001', links:[[4,11]], ice:[2,4,6]}],
    ['永昼花园','214',18,[
      '..2.../D.4',
      '..A.U.V.|.',
      '.../|.....',
      '>gA.7..7D<',
      '..........',
      '...|VUgA.2',
      '>b..A.b./.'],
      {start:'1010100010111111', links:[[1,4],[2,9],[7,8],[3,5]], ice:[0,2,7,11,13,15]}],
    // 虹彩工坊
    ['拆开白昼','7',6,[
      '.........',
      '../..1...',
      '.........',
      '>.R..K..4',
      '.........',
      '..2../...',
      '.........'],
      {start:'1121'}],
    ['三束再会','7',10,[
      '...1.2...',
      './.R.G.|.',
      '.........',
      '>A.J.G.6.',
      '.........',
      '...|...1.',
      '.........'],
      {start:'11201120'}],
    ['逆流星沙','77',8,[
      '.........',
      './..U.G.<',
      '.........',
      '.../3./..',
      '>A.....K5',
      '...|.B.U7',
      '.....4...'],
      {start:'12011200', ice:[3]}],
    ['借色融霜','7',12,[
      '.........',
      '../.D..|.',
      '....1....',
      '>.R..Kb5.',
      '...2.....',
      '...|./...',
      '.........'],
      {start:'00001001', ice:[0,6,7]}],
    // 四季风塔
    ['风起四方','2',7,[
      '.........',
      '.E...S...',
      '.........',
      '.....D..2',
      '>N.......',
      '..2..W...',
      '.........'],
      {start:'23111'}],
    ['交风入海','47',12,[
      '../.U6...',
      '.....N.A<',
      '..R....S.',
      '.........',
      '...U.G.5.',
      '>.N......',
      '.........'],
      {start:'1000010', ice:[1,4]}],
    ['向阳逆风','41',13,[
      './....|..',
      '.........',
      '>NU...D.4',
      '.........',
      '1.W.4.A..',
      '.U.......',
      '..^...4..'],
      {start:'100001', ice:[0,1,2,3,5]}],
    ['季风枢纽','74',20,[
      '....1U....',
      '.E..A..S..',
      '.......U..',
      '>R.Kb7..4.',
      '..........',
      '...D.N..|<',
      '...2......'],
      {start:'112010000', ice:[0,2,6,7]}],
    // 夜兰禁苑
    ['不惊夜兰','1',6,[
      '......!..',
      '..E...S..',
      '.........',
      '>./......',
      '......D.1',
      '.........',
      '......1..'],
      {start:'0200'}],
    ['护蕊折光','7',22,[
      '.....!...',
      '..E..S.4.',
      '.........',
      '>.R.K..N.',
      '.2...1...',
      '.N..W....',
      '.........'],
      {start:'0201003', ice:[5,6]}],
    ['无声分岔','47',16,[
      '....!.....',
      './.gSU.S..',
      '..........',
      '>A.U6..5..',
      '..........',
      '....NG.J.<',
      '.....2....'],
      {start:'00220020', ice:[5]}],
    ['风语迷城','71',17,[
      '......1.!.',
      './..D.R.S!',
      '..........',
      '....g.....',
      '>N..6...7.',
      '..........',
      '....N.b.D<'],
      {start:'001203010', ice:[6]}],
    // 晨昏花廊
    ['日月同庭','10',10,[
      '.........',
      '.E..S..W.',
      '....1....',
      '>A.....D<',
      '.........',
      '.E..1..W.',
      '.........'],
      {start:'1230010', night:['04','44']}],
    ['朝露晚霞','70',15,[
      '../..S....',
      '..........',
      '>.R.61.W..',
      '..........',
      '....N..L.<',
      '..........',
      '..........'],
      {start:'021301', ice:[3], night:['05','14']}],
    ['光门两岸','140',20,[
      '.v..v.....',
      '.......E.S',
      '.g........',
      '.EU....UD2',
      '..........',
      '>bA.6...W.',
      '..........'],
      {start:'12110103', ice:[0,3,7], night:['012','45']}],
    ['暮色守卫','40',15,[
      '....!....',
      './..S.|..',
      '....4....',
      '>A....Dg<',
      '.........',
      '.E..4.W..',
      '....!....'],
      {start:'02110110', ice:[6,7], night:['02','22']}],
    // 星冠秘境
    ['半影棱塔','70',24,[
      './..2.....',
      '..S.DW....',
      '..7.bK.R.<',
      '>/........',
      '.....1....',
      '..N..D.W..',
      '..!.......'],
      {start:'12030101002', links:[[0,7]], ice:[1,3], night:['34','631']}],
    ['南极星轨','10',21,[
      '../...|...',
      '....E.S...',
      '>bA.U.4...',
      '..........',
      '.....U.D.4',
      '>g.D.A...N',
      '...4...W..'],
      {start:'101011010103', links:[[0,1],[5,9]], ice:[2,3,10,11], night:['02','222']}],
    ['星海折返','7',20,[
      '.....!....',
      '..E..S/.S!',
      '..........',
      '>.R.K.B.4.',
      '.......2..',
      '.....1....',
      '....E..N..'],
      {start:'021001210', ice:[0,2,7,8]}],
    ['晨昏交响','70',26,[
      '....!.....',
      '.E..S...W.',
      '..........',
      '>R.K5.2.L<',
      '..........',
      '...E..N...',
      '..........'],
      {start:'02211110', ice:[0,2,6,7], night:['07','43']}],
  ];

  function reference(index) {
    const [title,src,,rows,options] = stages[index];
    const board=parse(rows.map(r=>r.replaceAll('|','\\')),src,options);
    board.title=title;
    return board;
  }
  function campaign(index) {
    const board = reference(index);
    const entry=stages[index][4];
    if (entry?.start) return {board,start:Array.from(entry.start,Number),par:stages[index][2]};
    return shuffle(board,random(371+index*331),stages[index][2]);
  }

  // A local calendar day selects one of twelve gardens. Reflect the whole
  // layout, remap links/locks and optionally swap green and blue. Red stays
  // the thawing channel. Re-solve after swapping because dyes turn one way.
  function daily(day) {
    const pool=[22,23,26,27,32,33,34,35,36,37,38,39];
    const index=pool[((day%pool.length)+pool.length)%pool.length];
    return remix(index,day);
  }
  function remix(index,seed) {
    const orig=reference(index);
    const {w,h}=orig;
    const rand=random(Math.imul(seed,2654435761));
    const flipX=rand(2), flipY=rand(2), swap=rand(2);
    const tint=c=>swap ? (c&1)|((c&2)<<1)|((c&4)>>1) : c;
    const at=i=>(flipY ? h-1-Math.floor(i/w) : Math.floor(i/w))*w+
      (flipX ? w-1-i%w : i%w);
    const cells=orig.tiles.slice().sort((a,b)=>at(a.i)-at(b.i));
    let src='', count=0;
    const map=[], rows=Array(h).fill('');
    for (const t of cells) {
      let char=t.kind;
      if (t.kind==='light') {
        src+=tint(t.color);
        char=directions[t.d^((t.d%2 ? flipY : flipX)*2)];
      } else if (t.kind==='flower') char=String(tint(t.color));
      else if (t.kind==='gate') char=t.pair;
      else if (t.k!=null) {
        map[t.k]=count++;
        char=t.kind==='dye' ? 'rgb'[Math.log2(tint(1<<t.initial))] :
          elements[(t.kind==='split'?2:0)+(t.initial^flipX^flipY)];
      }
      rows[Math.floor(at(t.i)/w)]+=char;
    }
    const links=orig.axes.filter(a=>a.members.length>1).map(a=>a.members.map(p=>map[p.k]));
    const ice=orig.pieces.filter(p=>p.ice).map(p=>map[p.k]);
    const board=parse(rows,src,{links,ice});
    board.title=orig.title;
    const {dist}=graph(board);
    let peak=0;
    for (const d of dist) peak=Math.max(peak,d);
    const choices=[];
    for (let i=0;i<dist.length;i++) if (dist[i]>=peak-2 && dist[i]>0) choices.push(i);
    const id=choices[rand(choices.length)];
    return {board,start:stateAt(board,id),par:dist[id],index};
  }
  function streak(seed,round) {
    if (round%3!==2) return challenge(seed,round);
    const tiers=[[21,22],[25,26,27],[29,30,31],[32,33,34,35],[36,37,38,39]];
    const choices=tiers[Math.min(tiers.length-1,Math.floor(round/3))];
    return remix(choices[random(seed)(choices.length)],seed);
  }
  // Scatter optics, follow the rays and plant flowers along their paths.
  // Reject any layout in which placing a flower blocks another's supply.
  function challenge(seed, round=0) {
    const rand = random(seed);
    const goal = Math.min(8,4+Math.floor(round/2));
    const primaries = [1,2,4];
    const optics = ['/', '\\','A','D','r','g','b'];
    for (let attempt=0; attempt<60; attempt++) {
      const rows = Array.from({length:6},()=>Array(8).fill('.'));
      rows[1+rand(4)][0]='>';
      const fromTop = rand(2);
      rows[fromTop ? 0 : 5][2+rand(4)] = fromTop ? 'v' : '^';
      const src = String(primaries[rand(3)])+primaries[rand(3)];
      const slots = [];
      for (let y=0; y<6; y++) for (let x=1;x<7;x++) if (rows[y][x]==='.') slots.push([x,y]);
      for (let k=0; k<12; k++) {
        const [x,y]=slots.splice(rand(slots.length),1)[0];
        rows[y][x]=k<4 ? optics[rand(2)] : k<8 ? optics[2+rand(2)] : k<10 ? optics[4+rand(3)] : '#';
      }
      const make = ()=>parse(rows.map(r=>r.join('')),src);
      let board = make();
      const {received,beams} = trace(board,board.initial);
      if (board.pieces.filter(p=>received[p.i]).length<4) continue;
      for (const {i} of beams.reverse()) {
        if (board.tiles[i].kind!=='.') continue;
        const y=Math.floor(i/8), x=i%8;
        rows[y][x]=String(received[i]);
        const candidate=make();
        if (trace(candidate,candidate.initial,false).won) board=candidate;
        else rows[y][x]='.';
        if (board.flowers.length>=3) break;
      }
      const hits=trace(board,board.initial,false).received;
      if (board.flowers.length<2 || board.pieces.filter(p=>hits[p.i]).length<4) continue;
      const puzzle=shuffle(board,rand,goal);
      if (puzzle && puzzle.par>=Math.min(goal,5)) return puzzle;
    }
    return shuffle(reference(16+rand(4)),rand,goal);
  }

  function create(puzzle, limited=false) {
    const {board,start,par}=puzzle;
    return {board,start,par,state:start.slice(),history:[],hints:0,limit:limited ? par+3 : Infinity,status:'playing',blocked:null};
  }
  function turn(game,k) {
    const p=game.board.pieces[k];
    if (game.status!=='playing' || !Number.isInteger(k) || !p) return false;
    const axis=game.board.axes[p.axis];
    game.blocked=null;
    if (axis.frozen && !unlocked(axis,trace(game.board,game.state,false).power)) return false;
    const old=game.state[axis.k];
    setAxis(game.state,axis,old+1);
    const result=trace(game.board,game.state,false);
    if (result.burn>=0) {
      game.blocked={i:result.burn,phase:result.burnedPhase,state:game.state.slice()};
      setAxis(game.state,axis,old);
      return false;
    }
    game.history.push(k);
    if (result.won) game.status='won';
    else if (game.history.length>=game.limit) game.status='lost';
    return true;
  }
  function undo(game) {
    if (game.status!=='playing' || !game.history.length) return false;
    game.blocked=null;
    const k=game.history.pop(), n=game.board.pieces[k].n;
    const axis=game.board.axes[game.board.pieces[k].axis];
    setAxis(game.state,axis,game.state[axis.k]+n-1);
    return true;
  }
  function restart(game) {
    Object.assign(game,create(game,Number.isFinite(game.limit)));
  }
  function grade(game) {
    return game.status==='won' ? 1+Number(!game.hints)+Number(game.history.length===game.par) : 0;
  }
  return {names,colors,dx,dy,parse,trace,solve,unlocked,deal,stages,reference,campaign,daily,streak,challenge,create,turn,undo,restart,grade};
})();
if (typeof module !== 'undefined') module.exports = Prism;
