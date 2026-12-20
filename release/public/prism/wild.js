'use strict';

// Save a plan, rather than a generated board. No clock or global randomness is
// consulted once a plan exists, including after a failed run or a page reload.
const PrismWild = ((P)=>{
  const families=[
    ['万花枝','利用分光和调色，让每条支路都有花可照。',[-1]],
    ['星门折返','点击光门看配对。光从另一端沿原方向射出。',[21,22,23,26,27,32,35,36,37,38,39,42,45,46,47,50,54,57]],
    ['牵藤引光','编号相同的镜子一起转动。先看两端各自的任务。',[24,25,26,27,33,35,36,37,38,39,56,57]],
    ['雪线借火','雪花标记的元件只有照到红光时才能转动。',[29,30,31,32,34,36,37,38,39,43,46,47,49,54,56,59]],
    ['虹晶分色','选色棱镜只让选中的原色转弯，余下的颜色直行。',[40,41,42,43,45,47,49,50,53,56,58,59]],
    ['风轮迷阵','风轮把所有来光送向箭头方向，每次顺时针转一格。',[44,45,46,47,51,53,54,55,56,57,58,59]],
    ['夜兰守护','每一步都要避开夜兰。先把来光挪走，再调整下游。',[48,49,50,51,55,56,58,59]],
    ['昼夜双庭','两景共用镜面。切换昼夜不扣步，两边的花都开才算赢。',[52,53,54,55,56,57,59]]
  ];
  function dice(seed) {
    let s=seed>>>0;
    return n=>{
      s=(s+0x6d2b79f5)>>>0;
      let x=Math.imul(s^(s>>>15),s|1);
      x^=x+Math.imul(x^(x>>>7),x|61);
      return Math.floor(((x^(x>>>14))>>>0)/4294967296*n);
    };
  }
  function valid(plan) {
    return plan && Number.isInteger(plan.family) && families[plan.family]?.[2].includes(plan.source) &&
      Number.isInteger(plan.seed) && plan.seed>=0 && plan.seed<=0xffffffff;
  }
  // Sample without replacement for eight draws. Keep the last two families
  // out of the start of the next bag and avoid recently used level skeletons.
  function plan(seed,round,trail=[],avoid=-1) {
    const rng=dice(seed), size=families.length;
    const blocked=trail.slice(-Math.max(2,trail.length%size)).map(p=>p.family);
    let picks=families.map((_,i)=>i).filter(i=>!blocked.includes(i));
    if (!picks.length) picks=[0];
    if (picks.length>1) picks=picks.filter(i=>i!==avoid);
    if (!trail.length && round<2) picks=picks.filter(i=>i<6);
    const family=picks[rng(picks.length)];
    const pool=families[family][2];
    const recent=trail.slice(-8).map(p=>p.source);
    const floor=Math.min(15,4+Math.floor(round*.7));
    const range=pool.filter(i=>i<0 || (P.stages[i][2]>=floor && P.stages[i][2]<=floor+9));
    let eligible=range.filter(i=>!recent.includes(i));
    if (!eligible.length) eligible=pool.filter(i=>!recent.includes(i) && P.stages[i]?.[2]>=floor);
    if (!eligible.length) eligible=range;
    if (!eligible.length) eligible=pool;
    return {family,source:eligible[rng(eligible.length)],seed:seed>>>0};
  }

  function scatter(coords,minimum,maximum,flip,rng) {
    const ordered=[...new Set(coords)].sort((a,b)=>a-b);
    const min=Math.max(ordered.length,minimum), length=min+rng(maximum-min+1);
    const positions=Array.from({length},(_,i)=>i);
    while (positions.length>ordered.length) positions.splice(rng(positions.length),1);
    const locations=new Map(ordered.map((n,i)=>[n,flip?length-1-positions[i]:positions[i]]));
    return {length,at:n=>locations.get(n)};
  }

  function arrange(orig,rng) {
    const tiles=orig.tiles.filter(t=>t.kind!=='.');
    const flipX=rng(2), flipY=orig.buds.length?flipX:rng(2);
    const x=scatter(tiles.map(t=>t.i%orig.w),7,10,flipX,rng);
    const y=scatter(tiles.map(t=>Math.floor(t.i/orig.w)),5,7,flipY,rng);
    const w=x.length, h=y.length;
    const cells=Array(w*h).fill(null);
    const swap=orig.dual && rng(2);
    // A cyclic permutation preserves the forward-only dye cycle. Locked
    // boards keep red, and guarded boards keep the original cycle direction.
    const frozen=orig.pieces.some(t=>t.ice);
    const offset=frozen?0:rng(3), invert=!orig.buds.length && rng(2);
    const permute=n=>(offset+(invert?3-n:n))%3;
    const color=c=>[0,1,2].reduce((v,i)=>v|((c&(1<<i))?1<<permute(i):0),0);
    const direction=d=>d^((d%2?flipY:flipX)*2);
    for (const t of tiles) {
      const i=y.at(Math.floor(t.i/orig.w))*w+x.at(t.i%orig.w);
      const cell={ice:t.ice,link:t.link};
      if (t.kind==='flower'||t.kind==='light') {
        cell.day=color(swap?t.night:t.color);
        cell.dark=color(swap?t.color:t.night);
        cell.ch=t.kind==='flower'?String(cell.day):'>v<^'[direction(t.d)];
      } else if (t.kind==='gate') cell.ch=t.pair;
      else if (t.kind==='dye') cell.ch='rgb'[permute(t.initial)];
      else if (t.kind==='filter') cell.ch='RGBJKL'[3*(Number(t.back)^flipX^flipY)+permute(t.initial)];
      else if (t.kind==='vane') cell.ch='ESWN'[direction(t.initial)];
      else if (t.k!=null) cell.ch=(t.kind==='split'?'AD':'/|')[t.initial^flipX^flipY];
      else cell.ch=t.kind==='bud'?'!':'#';
      cells[i]=cell;
    }
    return {cells,w,h,dual:orig.dual};
  }
  function compile(layout) {
    const {cells,w,h,dual}=layout;
    const rows=Array(h).fill(''), ice=[], links=new Map();
    let day='',night='',targets='',k=0;
    for (const [i,t] of cells.entries()) {
      const ch=t?.ch??'.';
      rows[Math.floor(i/w)]+=ch==='|'?'\\':ch;
      if (!t) continue;
      if ('>v<^'.includes(ch)) {
        day+=t.day;
        night+=t.dark;
      } else if ('1234567'.includes(ch)) targets+=t.dark;
      else if (!'.#!UV'.includes(ch)) {
        if (t.link) {
          if (!links.has(t.link)) links.set(t.link,[]);
          links.get(t.link).push(k);
        }
        if (t.ice) ice.push(k);
        k++;
      }
    }
    return P.parse(rows,day,{ice,links:[...links.values()],night:dual?[night,targets]:null});
  }

  // Grow a new branch on a solved route, or move a terminal along its ray.
  // Both phases must still work before the new geometry is accepted.
  function graft(layout,board,rng) {
    const {cells,w,h}=layout;
    const incoming=new Map(board.flowers.map(f=>[f.i,new Set()]));
    for(let phase=0;phase<=Number(board.dual);phase++) {
      for(const b of P.trace(board,board.initial,true,phase).beams) {
        incoming.get(board.next[b.i*4+b.d])?.add(b.d);
      }
    }
    const choices=[];
    for (const [i,dirs] of incoming) {
      if (dirs.size!==1) continue;
      const [d]=dirs;
      for (const out of [d,(d+1)%4,(d+3)%4,d^2]) {
        for (let step=1;step<5;step++) {
          const x=i%w+P.dx[out]*step, y=Math.floor(i/w)+P.dy[out]*step, dest=y*w+x;
          if (x<0||x>=w||y<0||y>=h||cells[dest]) break;
          const corner=d%2!==out%2;
          if (corner && board.combinations>32768) continue;
          const bend=(d^out)===1?'|':'/';
          const vane=corner && board.combinations<=16384 && rng(3)===0;
          if (corner && board.flowers.length<5 && rng(2)) {
            const forward=board.next[i*4+d];
            if (forward>=0 && !cells[forward]) choices.push({i,dest,ch:bend==='/'?'A':'D',forward});
          }
          choices.push({i,dest,ch:corner?(vane?'ESWN'[out]:bend):null});
        }
      }
    }
    for (let pass=0;pass<10 && choices.length;pass++) {
      const {i,dest,ch,forward}=choices.splice(rng(choices.length),1)[0];
      const next=cells.slice();
      next[dest]=cells[i];
      if (forward!=null) next[forward]=cells[i];
      next[i]=ch?{ch}:null;
      const trial=compile({...layout,cells:next});
      if (!P.trace(trial,trial.initial,false).won) continue;
      layout.cells=next;
      return trial;
    }
    return board;
  }
  function generate(pick,round) {
    if (!valid(pick)) throw Error('Invalid garden plan');
    const {source,seed,family}=pick, rng=dice(seed^0x351ad390);
    const orig=source<0?P.challenge(seed,round).board:P.reference(source);
    const layout=arrange(orig,rng);
    let board=compile(layout);
    const forks=1+rng(3)+(round>=6?1:0);
    for (let i=0;i<forks;i++) board=graft(layout,board,rng);
    const target=Math.min(17,4+Math.floor(round*.75))+(round%3===2?3:0);
    const puzzle=P.deal(board,rng,target)||P.deal(orig,rng,target);
    if (!puzzle) throw Error('No valid start');
    puzzle.board.title=families[family][0];
    puzzle.board.lesson=families[family][1];
    return puzzle;
  }
  return {plan,valid,generate,families};
})(typeof module!=='undefined'?require('./engine.js'):Prism);
if (typeof module!=='undefined') module.exports=PrismWild;
