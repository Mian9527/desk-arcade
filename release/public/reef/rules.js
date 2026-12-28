'use strict';
const Reef = (() => {
  const cost = { C: 3, G: 2, S: 1 };
  // Positive east/south offsets, negative west/north. H heat, L low water.
  const levels = [
    ['月牙湾', '...../.G.../.C.../...S.', [7,12,13], [1,1,-5,1], '..H.', 6, 4, '在海草左侧投珊瑚，顺流长出新礁。'],
    ['翡翠滩', '..#../.C.../...G./.S...', [1,7,8,12,16], [5,1,5,-1,-5], '.L.H.', 6, 5, '退潮会伤到沙地上的珊瑚。'],
    ['藻之森', 'A...#/..A.C/.GC../#....', [1,6,8,13,14,18], [1,1,5,-1,1], '...HL', 6, 5, '虾能清除邻藻，也能直接投到藻上。'],
    ['蓝洞', '..G../.##.A/.C#../..S..', [3,5,8,13,15,16], [-1,5,-1,-5,1,1], '.H.L.H', 7, 4, '海草能庇护四邻，也能供养下游。'],
    ['碎银峡', '.A.#./.#..C/.G.#C/..A..', [2,7,8,10,12,14,17], [-5,-1,5,5,-1,-5], '.LL.H.', 7, 5, '用清洁虾保护狭道，避免藻毯抢占。'],
    ['双日环礁', '.C.../..#A./A.#../...G.', [1,3,6,8,11,13,16,18], [5,1,5,-1,-5,1,1], '.HH..LH', 8, 5, '连续热浪前，先给礁群补上荫蔽。'],
    ['逆风岬', '...A./#..#./.S..#/..C..', [1,2,6,7,12,13,16], [-5,-5,-1,5,1,-5,-1], 'L.H.L.H', 8, 4, '先看潮序，再选母礁上游。'],
    ['晨星群岛', 'A.#.C/.C.A./.A.G./.C#.A', [0,1,5,6,8,9,11,13,16,18], [1,5,-1,-5,1,1,5,-1], '.H.LH.LH', 9, 5, '两侧富养区容易被藻封住，留意传播方向。']
  ].map(([name,map,rich,flow,weather,budget,target,hint]) =>
    ({name,map:map.replaceAll('/',''),rich,flow,weather,budget,target,hint}));

  function create(level) {
    if (!Number.isInteger(level) || !levels[level]) throw new RangeError('未知海域');
    const l = levels[level];
    return {level, cells:[...l.map], turn:0, budget:l.budget, history:[], done:false};
  }
  function error(s, action) {
    if (s.done) return '本轮调查已结束';
    if (action == null) return '';
    const {piece,to} = action;
    if (typeof piece !== 'string' || !Object.hasOwn(cost,piece)) return '请选择生物';
    if (!Number.isInteger(to) || to<0 || to>=20) return '礁盘之外';
    if (cost[piece]>s.budget) return '经费不足，可以观望';
    const cell = s.cells[to];
    if (cell==='#') return '深沟无法投放';
    if (cell==='A') return piece==='S' ? '' : '藻毯上只能投清洁虾';
    return cell==='.' ? '' : '此处已有生物，请选空地';
  }
  function count(cells) {
    const n = x=>cells.filter(c=>c===x).length;
    return {coral:n('C'),grass:n('G'),shrimp:n('S'),young:n('c'),weak:n('w')};
  }
  function offset(i,d) {
    const j=i+d;
    return j>=0 && j<20 && Math.abs(i%5-j%5)<=1 ? j : -1;
  }
  // Read one immutable generation. A newborn cannot seed again this tide.
  function step(s, action=null) {
    const problem=error(s,action);
    if (problem) throw new Error(problem);
    const level=levels[s.level], flow=level.flow[s.turn], event=level.weather[s.turn];
    const before=s.cells.slice(), reasons=[];
    if (action) before[action.to]=action.piece==='C'?'c':action.piece;
    const cells=before.map((cell,i)=>{
      const around=[1,-1,5,-5].map(d=>before[offset(i,d)]);
      const upstream=before[offset(i,-flow)], rich=level.rich.includes(i);
      const sheltered=around.includes('G'), clean=around.includes('S');
      const adults=around.filter(x=>x==='C').length;
      function change(next,why) { reasons[i]=why; return next; }
      if (cell==='A' && clean) return change('.','清洁虾除藻');
      if (cell==='.') {
        if (rich && !clean && around.includes('A')) return change('A','藻毯抢占养分');
        if (upstream==='C') return change('c','顺流落苗');
      }
      if (!'Ccw'.includes(cell)) return cell;
      const stress=event==='H' && !sheltered ? '热浪无荫' :
        event==='L' && !rich && !sheltered ? '退潮露出' :
        adults>=3 && !clean ? '邻礁争食' : '';
      if (stress) return change(cell==='w'?'.':'w',stress);
      if (cell==='w') return change('c','白化缓解');
      if (cell==='c') return rich || sheltered || adults ? change('C','养分充足') : change('c','缺养分');
      return cell;
    });
    const turn=s.turn+1, budget=s.budget-(action?cost[action.piece]:0);
    const done=turn===level.flow.length;
    const {coral,grass,shrimp,young}=count(cells);
    const won=done && coral>=level.target && grass>0 && shrimp>0;
    const score=coral*100+young*20+budget*10+(won?300:0);
    return {level:s.level,cells,budget,turn,done,won,score,reasons,
      history:[...s.history,action?{...action}:{pass:true}]};
  }
  // Only accept scores that can be reproduced from the saved decisions.
  function record(id,history) {
    if (!Array.isArray(history) || history.length!==levels[id]?.flow.length) return 0;
    try {
      const s=history.reduce((prev,a)=>step(prev,a.pass===true?null:a),create(id));
      return s.won?s.score:0;
    } catch { return 0; }
  }
  return {levels,cost,create,error,count,step,record};
})();
if (typeof module !== 'undefined') module.exports = Reef;
