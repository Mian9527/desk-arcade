'use strict';
const Tavli = (() => {
  const modes = ['sprint', 'classic', 'match'];
  const sign = p => p ? -1 : 1;
  const point = (p, distance) => p ? 25 - distance : distance;
  const copy = b => ({ cells: b.cells.slice(), bar: b.bar.slice(), off: b.off.slice() });
  function setup(mode,oldSprint=false) {
    const b = { cells: Array(25).fill(0), bar: [0, 0], off: [0, 0] };
    const short = mode === 'sprint';
    const layout=!short?[[24,2],[13,5],[8,3],[6,5]]:
      oldSprint?[[17,1],[10,1],[6,2],[3,1],[1,1]]:[[14,1],[9,1],[6,2],[4,2]];
    for (const p of [0, 1]) {
      for (const [i, n] of layout) {
        b.cells[point(p,i)] = n * sign(p);
      }
      if (short) b.off[p] = 9;
    }
    return b;
  }
  function create(mode = 'sprint', level = 1, useCube = true) {
    if (!modes.includes(mode) || ![0,1,2,3].includes(level)) throw Error('未知规则');
    return {
      version: 1, mode, level, enabled: mode === 'match' && !!useCube, goal: mode === 'match' ? 5 : 1,
      score: [0,0], round: 1, crawford: false, used: false, cube: 1, owner: -1,
      phase: 'start', turn: 0, ply: 0, dice: [], history: [], board: setup(mode), result: null
    };
  }
  function pip(b,p) {
    let total = b.bar[p] * 25;
    for (let i=1;i<=24;i++) total += Math.max(0,b.cells[point(p,i)]*sign(p))*i;
    return total;
  }
  function back(b,p) {
    if (b.bar[p]) return 25;
    for (let i=24;i>0;i--) if (b.cells[point(p,i)]*sign(p)>0) return i;
    return 0;
  }
  function singles(b,p,d) {
    const moves=[], far=back(b,p), s=sign(p);
    for (let i=far;i>=1;i--) {
      const from = i===25 ? 25 : point(p,i);
      if (from!==25 && b.cells[from]*s<=0) continue;
      if (i>d) {
        const to=point(p,i-d), count=b.cells[to]*s;
        if (count>=-1) moves.push({from,to,d,hit:count===-1});
      } else if (far<=6 && (i===d || far===i)) moves.push({from,to:0,d,hit:false});
      if (far===25) break;
    }
    return moves;
  }
  function apply(b,p,m) {
    const next=copy(b), s=sign(p);
    if (m.from===25) next.bar[p]--;
    else next.cells[m.from]-=s;
    if (!m.to) next.off[p]++;
    else {
      if (m.hit) {next.bar[1-p]++; next.cells[m.to]=0;}
      next.cells[m.to]+=s;
    }
    return next;
  }
  const same = (a,b) => a.from===b.from && a.to===b.to && a.d===b.d;
  // A human only needs one full continuation per legal first step. For the
  // computer, compare every distinct final position, regardless of move order.
  function turns(b,p,dice,firstOnly=false) {
    let best=0, paths=[];
    const seen=new Set();
    function visit(pos,left,moves) {
      if (!firstOnly && moves.length) {
        const key=[...left,...pos.cells,...pos.bar].join(',');
        if (seen.has(key)) return;
        seen.add(key);
      }
      let more=false;
      for (const d of new Set(left)) {
        const rest=left.slice();
        rest.splice(rest.indexOf(d),1);
        for (const m of singles(pos,p,d)) {
          more=true;
          const found=visit(apply(pos,p,m),rest,[...moves,m]);
          if (found && moves.length) return true;
        }
      }
      if (!more && moves.length>=best && moves.length) {
        if (moves.length>best) {best=moves.length; paths=[];}
        paths.push({board:pos,moves});
        return firstOnly && best===dice.length;
      }
    }
    // Both dice may bear off the very same checker. Keep the larger die
    // first for equivalent endpoints, including the mandatory one-die case.
    visit(b,dice.slice().sort((a,b)=>b-a),[]);
    if (best===1) {
      const high=Math.max(...paths.map(t=>t.moves[0].d));
      paths=paths.filter(t=>t.moves[0].d===high);
    }
    return paths;
  }
  function remaining(g) {
    const ds=g.dice.slice();
    for (const {move} of g.history) ds.splice(ds.indexOf(move.d),1);
    return ds;
  }
  function options(g) {
    if (g.phase!=='move') return [];
    const result=[];
    for (const t of turns(g.board,g.turn,remaining(g),true)) {
      const m=t.moves[0];
      if (!result.some(a=>same(a,m))) result.push(m);
    }
    return result;
  }
  // Distinguish an illegal landing from a legal single step that wastes
  // part of the roll. Used for explanations, never to override options().
  function diceRule(g,moves=options(g)) {
    const ds=remaining(g);
    if (ds.length!==2||ds[0]===ds[1]||!moves.length) return '';
    const first=moves[0];
    if (moves.some(m=>m.d!==first.d)) return '';
    const second=ds.find(d=>d!==first.d);
    if (!singles(g.board,g.turn,second).length) return '';
    return singles(apply(g.board,g.turn,first),g.turn,second).length?'both':'higher';
  }
  function roll(g,rng=Math.random) {
    if (g.phase!=='start' && g.phase!=='roll') return false;
    const die=()=>1+Math.floor(rng()*6);
    const a=die(), b=die();
    if (!integer(a,1,6)||!integer(b,1,6)) return false;
    if (g.phase==='start') {
      if (a===b) return false;
      g.turn=a>b?0:1;
    }
    g.dice=a===b?[a,a,a,a]:[a,b];
    g.phase='move';
    return true;
  }
  function move(g,m) {
    if (!m||typeof m!=='object') return false;
    const legal=options(g).find(a=>same(a,m));
    if (!legal) return false;
    g.history.push({board:g.board,move:legal});
    g.board=apply(g.board,g.turn,legal);
    return true;
  }
  function undo(g) {
    if (g.phase!=='move'||!g.history.length) return false;
    g.board=g.history.pop().board;
    return true;
  }
  function multiplier(board,loser,drop) {
    return drop||board.off[loser]?1:back(board,loser)>=19?3:2;
  }
  function finish(g,winner,drop) {
    const factor=multiplier(g.board,1-winner,drop);
    const points=factor*g.cube;
    g.score[winner]+=points;
    g.result={winner,drop,factor,points};
    g.phase='end';
    g.history=[]; g.dice=[];
    return true;
  }
  function commit(g) {
    if (g.phase!=='move'||options(g).length) return false;
    if (g.board.off[g.turn]===15) return finish(g,g.turn,false);
    g.dice=[];g.history=[];g.ply++;g.turn=1-g.turn;g.phase='roll';
    return true;
  }
  function next(g) {
    if (g.phase!=='end'||Math.max(...g.score)>=g.goal) return false;
    const score=g.score.slice(), used=g.used||g.crawford, round=g.round+1;
    Object.assign(g,create(g.mode,g.level,g.enabled),{score,used,round,
      crawford:g.enabled&&!used&&score.includes(g.goal-1)});
    return true;
  }
  function canDouble(g) {
    return g.enabled&&!g.crawford&&g.phase==='roll'&&(g.owner<0||g.owner===g.turn)
      &&g.cube<g.goal-Math.min(...g.score);
  }
  function offer(g) {
    if (!canDouble(g)) return false;
    g.phase='offer';return true;
  }
  function answer(g,take) {
    if (g.phase!=='offer'||typeof take!=='boolean') return false;
    if (!take) return finish(g,g.turn,true);
    g.cube*=2;g.owner=1-g.turn;g.phase='roll';return true;
  }

  // Small, separated home races have no opponent interference. Encode one
  // side's sorted distances as at most four base-7 digits. All transitions
  // decrease total distance, so the memoized race has no cycles.
  const rolls=[];
  for (let a=1;a<=6;a++) for(let b=1;b<=a;b++) {
    rolls.push({dice:a===b?[a,a,a,a]:[a,b],weight:a===b?1:2});
  }
  const homeSteps=new Map(), homeCache=new Map(), raceCache=new Map();
  function homeKey(b,p) {
    let key=0;
    for (let i=1;i<=6;i++) {
      for (let n=b.cells[point(p,i)]*sign(p);n>0;n--) key=key*7+i;
    }
    return key;
  }
  function singleHomeDie(key,d) {
    if (!key) return [0];
    if (!homeSteps.has(key)) {
      const b={cells:Array(25).fill(0),bar:[0,0],off:[15,15]};
      for (let k=key;k>0;k=Math.floor(k/7)) {b.cells[k%7]++;b.off[0]--;}
      homeSteps.set(key,Array.from({length:6},(_,i)=>singles(b,0,i+1).map(m=>homeKey(apply(b,0,m),0))));
    }
    return homeSteps.get(key)[d-1];
  }
  function homeRolls(key) {
    // Without contact every unused die can move a checker until the tray
    // is full. Early finishes all have the same value, independent of order.
    if (!homeCache.has(key)) homeCache.set(key,rolls.map(({dice})=>{
      function order(ds) {
        let states=[key];
        for (const d of ds) {
          const next=new Set();
          for (const state of states) for (const k of singleHomeDie(state,d)) next.add(k);
          states=next;
        }
        return states;
      }
      const ends=order(dice);
      if (dice.length===2) for (const k of order([dice[1],dice[0]])) ends.add(k);
      return [...ends];
    }));
    return homeCache.get(key);
  }
  function race(a,b) {
    if (!a) return 1;
    if (!b) return 0;
    const key=a*2401+b;
    if (raceCache.has(key)) return raceCache.get(key);
    let wins=0;
    const outcomes=homeRolls(a);
    for (let i=0;i<outcomes.length;i++) {
      let best=0;
      for (const next of outcomes[i]) {
        best=Math.max(best,1-race(b,next));
        if (best===1) break;
      }
      wins+=rolls[i].weight*best;
    }
    const probability=Math.min(1,wins/36);
    raceCache.set(key,probability);
    return probability;
  }
  function smallRace(b) {
    return b.off[0]>=11&&b.off[1]>=11&&back(b,0)<=6&&back(b,1)<=6;
  }
  function raceChance(b,onRoll) {
    if (!smallRace(b)) return null;
    return race(homeKey(b,onRoll),homeKey(b,1-onRoll));
  }

  // Estimate the chance that the opponent can hit this blot. Count a roll
  // once even when several checkers can reach it. Respect blocked intermediate
  // landings and the dice spent entering from the bar before an outside hit.
  function exposure(b,p,i) {
    const bar=b.bar[1-p], s=sign(p);
    const count=j=>j>0?b.cells[point(p,j)]*s:0;
    function ordered(a,d) {
      if (bar&&a===i) return true;
      if (bar&&count(a)>1) return false;
      if (a===d) {
        for (let k=1;k<=4-bar;k++) {
          const j=i-k*a;
          if (j<=0||count(j)>1) break;
          if (count(j)<0||bar&&j===a) return true;
        }
        return false;
      }
      if (bar) return bar===1&&(a+d===i||count(i-d)<0);
      return count(i-a)<0||count(i-d)<=1&&count(i-d-a)<0;
    }
    let ways=0;
    for (const {dice,weight} of rolls) {
      if (ordered(dice[0],dice[1])||weight===2&&ordered(dice[1],dice[0])) ways+=weight;
    }
    return ways/36;
  }
  // Balance race, home strength, anchors and prime length. Blots belonging
  // to the player about to roll are less vulnerable: they can still escape.
  function value(b,p,deep=true,onRoll=false) {
    if (b.off[p]===15) return 10000;
    const far=back(b,p), opp=back(b,1-p), contact=far+opp>25;
    let score=-pip(b,p), run=0, closed=0;
    for (let i=1;i<=24;i++) {
      const n=sign(p)*b.cells[point(p,i)];
      if (n<=0) {run=0;continue;}
      if (!contact) {
        if (far<=6) score+=0.6;
        score-=Math.max(0,n-2)*0.6;
        continue;
      }
      if (n>1) {
        run++;
        if(i<=6) closed++;
        score+=(i+opp>25?1.8:0.3)+(i<=6?1.4:0);
        if (deep) {
          if (i+opp>25) score+=Math.min(run-1,5)*1.8;
          if (i>=4&&i<=7) score+=i===5?2.4:1.3;
          if (i>=18&&i<=22) score+=i===20?4.2:2.8;
          if (run===6&&i+opp>25) score+=7;
        }
        score-=Math.max(0,n-3)*1.2;
        if (i>=22) score-=(i-21)*0.8;
      } else {
        run=0;
        if (i+opp<=25) continue;
        if (deep&&i>=8&&i<=11) score+=1.6;
        if (deep&&i>=19&&i<=23) score+=1.5;
        score-=deep?exposure(b,p,i)*(27-i)*(onRoll?0.25:0.82):1;
      }
    }
    return score+(contact?b.bar[1-p]*(3+closed*1.6)+closed*0.75:b.off[p]*(far<=6?2.2:0.55));
  }
  function plan(g,level=g.level,rng=Math.random) {
    if (g.phase!=='move') return [];
    const p=g.turn, paths=turns(g.board,p,remaining(g));
    let best=-Infinity, pick=[], win=-1;
    const exact=level===3 && smallRace(g.board);
    for (const t of paths) {
      const odds=exact?1-raceChance(t.board,1-p):0;
      const v=value(t.board,p,level===3)-value(t.board,1-p,level===3,true);
      const fit=v>=9000||level===3?v:v+rng()*(level===1?25:5);
      if (odds>win+1e-10||Math.abs(odds-win)<1e-10&&fit>best) {best=fit;pick=t.moves;win=odds;}
    }
    return pick;
  }
  function choose(g,level=g.level,rng=Math.random) {
    return plan(g,level,rng)[0]||null;
  }
  function chance(g,p) {
    const b=g.board, contact=back(b,0)+back(b,1)>25;
    const exact=raceChance(b,g.turn);
    if (exact!==null) return p===g.turn?exact:1-exact;
    const lead=value(b,p,true,p===g.turn)-value(b,1-p,true,p!==g.turn)+(p===g.turn?4:-4);
    const spread=(contact?2.6:1.45)*Math.sqrt(5+pip(b,0)+pip(b,1));
    return 1/(1+Math.exp(-lead/spread));
  }
  // Approximate future games as fair one-point games. This values match
  // points differently near the finish and never values surplus points.
  function equity(need,other) {
    if (need<=0) return 1;
    if (other<=0) return 0;
    return (equity(need-1,other)+equity(need,other-1))/2;
  }
  function cubeDecision(g,level=g.level,rng=Math.random) {
    const responding=g.phase==='offer';
    if (!responding&&!canDouble(g)) return false;
    const p=responding?1-g.turn:g.turn, cube=g.cube;
    const need=g.goal-g.score[p], other=g.goal-g.score[1-p];
    if (!responding&&need<=cube) return false;
    if (other<=cube) return true;
    const exact=smallRace(g.board);
    const error=exact||level===3?0:(rng()-0.5)*(level===1?0.24:0.08);
    const win=Math.max(0,Math.min(1,chance(g,p)+error));
    const pass=equity(need-cube,other), drop=equity(need,other-cube);
    const doubled=win*equity(need-2*cube,other)+(1-win)*equity(need,other-2*cube);
    if (responding) return doubled+1e-10>=drop;
    // Keep playing for a gammon when it is worth more than a likely pass.
    const b=g.board;
    if (!b.off[1-p]&&win>0.8&&(b.off[p]>=10||pip(b,1-p)-pip(b,p)>60)) return false;
    const current=win*pass+(1-win)*drop;
    return doubled>current+0.14*(pass-drop);
  }

  const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
  const pair=(a,max)=>Array.isArray(a)&&a.length===2&&a.every(x=>integer(x,0,max));
  function validBoard(b) {
    if (!b||!pair(b.off,15)||!pair(b.bar,15)||!Array.isArray(b.cells)||b.cells.length!==25||
      b.cells[0]!==0||!b.cells.every(n=>integer(n,-15,15))) return false;
    return [0,1].every(p=>b.cells.reduce((a,n)=>a+Math.max(n*sign(p),0),b.bar[p]+b.off[p])===15);
  }
  function restore(raw) {
    try {
      if(typeof raw!=='string'||raw.length>12000) return null;
      const g=JSON.parse(raw);
      const init=create(g.mode,g.level,g.enabled);
      if (g.version!==1||g.mode!==init.mode||g.level!==init.level||g.enabled!==init.enabled||g.goal!==init.goal||!pair(g.score,32)||
          !integer(g.turn,0,1)||!integer(g.round,1,9)||!integer(g.ply,0,1000000)||
          !['start','roll','offer','move','end'].includes(g.phase)||!validBoard(g.board)||
          !Array.isArray(g.history)||g.history.length>4||!Array.isArray(g.dice)||
          ![1,2,4,8].includes(g.cube)||!integer(g.owner,-1,1)||(g.cube===1)!==(g.owner===-1)||
          typeof g.crawford!=='boolean'||typeof g.used!=='boolean') return null;
      const prior=g.score.slice(), r=g.result;
      if (g.phase==='end') {
        if (!r||g.turn!==r.winner||typeof r.drop!=='boolean'||!integer(r.factor,1,3)||r.points!==g.cube*r.factor||
            (r.drop?(!g.enabled||g.crawford||g.board.off.includes(15)):g.board.off[g.turn]!==15)) return null;
        if (multiplier(g.board,1-g.turn,r.drop)!==r.factor||g.board.off[1-g.turn]===15) return null;
        prior[g.turn]-=r.points;
      } else if (r!==null||g.board.off[1-g.turn]===15||(g.phase!=='move'&&g.board.off[g.turn]===15)) return null;
      if (!pair(prior,g.goal-1)||g.round>1+prior[0]+prior[1]||(g.round===1)!==(Math.max(...prior)===0)||
          g.crawford!==(g.enabled&&!g.used&&prior.includes(4))||
          (g.used&&(!g.enabled||!prior.includes(4)||prior.includes(0)))||((!g.enabled||g.crawford)&&g.cube!==1)||
          (g.crawford&&prior.every(n=>n===4))||(g.cube>1&&g.cube/2>=g.goal-Math.min(...prior))) return null;
      if (!g.ply&&(g.cube!==1||!['start','move'].includes(g.phase))) return null;
      if (g.mode==='sprint'&&Math.min(...g.board.off)<9) return null;
      if ((g.phase==='offer'||r?.drop)&&!canDouble({...g,score:prior,phase:'roll'})) return null;
      const initial=b=>JSON.stringify(b)===JSON.stringify(init.board)||
        g.mode==='sprint'&&JSON.stringify(b)===JSON.stringify(setup('sprint',true));
      if (g.phase==='start'&&(g.ply||g.turn!==0||!initial(g.board))) return null;
      if (g.phase==='move') {
        const [a,b]=g.dice;
        if (g.dice.length!==(a===b?4:2)||!g.dice.every((d,i)=>integer(d,1,6)&&(i<2||d===a))) return null;
        const replay={...g,history:[],board:g.history[0]?.board||g.board};
        if (!validBoard(replay.board)||replay.board.off.includes(15)) return null;
        if (g.mode==='sprint'&&Math.min(...replay.board.off)<9) return null;
        if (!g.ply&&(a===b||g.turn!==(a>b?0:1)||!initial(replay.board))) return null;
        for (const step of g.history) {
          if (JSON.stringify(step.board)!==JSON.stringify(replay.board)||!move(replay,step.move)) return null;
        }
        if (JSON.stringify(replay.board)!==JSON.stringify(g.board)) return null;
        return replay;
      }
      if (g.dice.length||g.history.length) return null;
      return g;
    } catch {return null;}
  }
  return {create,setup,point,pip,back,options,remaining,diceRule,roll,move,undo,commit,next,canDouble,offer,answer,plan,choose,cubeDecision,raceChance,restore,validBoard};
})();
if (typeof module!=='undefined') module.exports=Tavli;
