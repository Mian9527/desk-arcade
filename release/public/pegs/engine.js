'use strict';
// A cell is row * 7 + column. Every legal jump flips exactly three bits.
(function (root) {
  const center = 24;
  const bits = Array.from({length:49}, (_,i)=>1n << BigInt(i));
  const has = (board,i)=> (board & bits[i]) !== 0n;
  const mask = ids=>ids.reduce((b,i)=>b | bits[i],0n);
  const coord = i=>'ABCDEFG'[i%7] + (1+Math.floor(i/7));
  const shapes = [
    ['十字', (x,y)=>Math.min(x,y)<=1],
    ['菱花', (x,y)=>x+y<=3],
    ['方庭', (x,y)=>Math.max(x,y)<=2],
    ['八角', (x,y)=>x+y<=4],
    ['飞燕', (x,y)=>y<=1 || x===0],
    ['风车', (x,y,a,b)=>Math.max(x,y)<=2 || (x===3 ? a*b>=0&&y===1 : y===3&&a*b<=0&&x===1)]
  ].map(([name,inside])=>{
    const holes=[], jumps=[];
    for (let i=0;i<49;i++){
      const a=i%7-3,b=Math.floor(i/7)-3;
      if(inside(Math.abs(a),Math.abs(b),a,b)) holes.push(i);
    }
    for (const from of holes) for (const d of [7,1,-7,-1]){
      const over=from+d,to=over+d;
      if (!holes.includes(over)||!holes.includes(to)||Math.abs(to%7-from%7)>2) continue;
      jumps.push({from,over,to,take:mask([from,over]),all:mask([from,over,to])});
    }
    return {name,holes,jumps};
  });
  const legal = (board,j)=>(board & j.all)===j.take;
  const lookup = (shape,a,b)=>shape.jumps.find(j=>j.from===a&&j.to===b);
  const classic = [[10,24],[15,17],[2,16],[23,9],[21,23],[24,10],[3,17],[30,16],[9,23],[28,30],[30,16],[44,30],[17,15],[14,16],[19,17],[4,18],[25,11],[16,18],[11,25],[31,29],[45,31],[32,30],[29,31],[46,32],[25,39],[34,32],[20,34],[31,33],[34,32],[39,25],[26,24]];
  const lessons=['初跃','转角','连珠','飞燕','小满','照水','流云','归雁'];
  const passes=['竹林','浅滩','石桥','长亭','松风','听泉','孤峰','星河','云顶'];
  function random(seed){
    let s=Math.imul(seed ^ (seed>>>16),2654435761)>>>0;
    return n=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return Math.floor(s*n/4294967296)};
  }
  // A reverse jump replaces a single stone with two. Keep the entire witness.
  function generate(shape,count,seed){
    const pick=random(seed);
    for(let attempt=0;attempt<160;attempt++){
      let board=bits[center];
      const path=[];
      while(path.length<count-1){
        const choices=shape.jumps.filter(j=>(board & j.all)===bits[j.to]);
        if(!choices.length) break;
        const j=choices[pick(choices.length)];
        board^=j.all;path.unshift(j);
      }
      if(path.length===count-1)return path;
    }
    // Constructive fallback for any future daily seed, using the full cross.
    return null;
  }
  function fromPairs(shape,pairs){
    return pairs.map(([a,b])=>lookup(shape,a,b));
  }
  function dayKey(now=new Date()){
    return now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  }
  function puzzle(kind,index=0,hard=false){
    let shape=shapes[0],title,key=kind,path,lamp=null;
    if(kind==='classic'){
      title='经典全局';path=fromPairs(shape,classic);
    }else if(kind==='lesson'&&Number.isInteger(index)&&lessons[index]){
      title=lessons[index];key+='-'+index;
      shape=shapes[[0,2,0,4,1,2,5,3][index]];
      path=index<3?fromPairs(shape,[[[22,24]],[[15,17],[10,24]],[[29,15],[15,17],[10,24]]][index])
        :generate(shape,[0,0,0,6,8,10,12,15][index],73+index*610);
    }else if(kind==='daily'&&typeof index==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(index)){
      const seed=Number(index.replaceAll('-',''));
      const pick=random(Math.imul(seed,31337));
      title='每日一局';key+='-'+index;
      shape=shapes[pick(shapes.length)];
      path=generate(shape,10+pick(8),seed);
    }else if(kind==='trail'&&Number.isInteger(index)&&passes[index]&&typeof hard==='boolean'){
      title=passes[index];key+='-'+index+'-'+Number(hard);
      shape=shapes[(hard?[2,4,1,5,3,0,5,0,3]:[1,2,4,0,5,2,3,1,0])[index]];
      path=generate(shape,(hard?12:7)+index+(hard?Math.floor(index/2):0),6111+index*33+Number(hard));
    }else throw Error('Unknown puzzle');
    if(!path){
      shape=shapes[0];path=fromPairs(shape,classic.slice(-15));
    }
    if(kind==='trail'&&hard){
      const options=path.slice(1,-1).filter(j=>j.to!==center);
      lamp=options[Math.floor(options.length/2)].to;
    }
    const start=path.reduce((b,j)=>b ^ j.all,bits[center]);
    return {kind,index,hard,key,shape,title,path,start,lamp};
  }
  function fresh(level){return {level,board:level.start,moves:[],hints:0}}
  const available = state=>state.level.shape.jumps.filter(j=>legal(state.board,j));
  const lit = state=>state.moves.some(j=>j.to===state.level.lamp);
  function status(state){
    const left=state.level.path.length+1-state.moves.length;
    const home=state.board===bits[center],won=left===1;
    const done=won||available(state).length===0;
    let streak=0,chain=0,prev=null;
    for(const j of state.moves){
      streak=j.from===prev?streak+1:1;
      chain=Math.max(chain,streak);prev=j.to;
    }
    const light=lit(state);
    const stars=won?1+Number(home)+Number(!state.hints)+Number(light):0;
    return {left,home,won,done,chain,streak,light,stars};
  }
  function jump(state,from,to){
    const j=lookup(state.level.shape,from,to);
    if(!j||!legal(state.board,j))return false;
    state.board^=j.all;state.moves.push(j);
    return true;
  }
  function undo(state){
    if(!state.moves.length)return false;
    state.board^=state.moves.pop().all;
    return true;
  }
  function save(state){
    return {key:state.level.key,hints:state.hints,moves:state.moves.map(j=>[j.from,j.to])};
  }
  function restore(level,data){
    if(!data||data.key!==level.key||!Array.isArray(data.moves)||data.moves.length>level.path.length||
       !Number.isSafeInteger(data.hints)||data.hints<0||data.hints>9999)return null;
    const state=fresh(level);
    state.hints=data.hints;
    for(const pair of data.moves){
      if(!Array.isArray(pair)||pair.length!==2||!jump(state,pair[0],pair[1]))return null;
    }
    return state;
  }
  // Index certified suffixes, including rotations and reflections on the cross.
  // Off the known path, bound search and offer an explicit rewind instead of guessing.
  function guide(level){
    const known=[new Map(),new Map()], {shape,path,start,lamp}=level;
    function remember(board,steps,need){
      for(const j of steps){
        known[Number(need)].set(board,j);
        if(j.to===lamp)need=false;
        board^=j.all;
      }
    }
    if(level.kind==='classic'){
      for(let k=7;k>=1;k--){
        function turn(i){
          let x=i%7,y=Math.floor(i/7);
          if(k>=4)x=6-x;
          for(let n=0;n<k%4;n++)[x,y]=[6-y,x];
          return x+7*y;
        }
        remember(start,path.map(j=>lookup(shape,turn(j.from),turn(j.to))),false);
      }
    }
    remember(start,path,lamp!==null);
    return state=>{
      if(status(state).done)return null;
      let budget=15000;
      const dead=[new Set(),new Set()];
      function solve(board,need){
        const tag=Number(need);
        if(board===bits[center])return !need;
        if(known[tag].has(board))return true;
        if(dead[tag].has(board)||--budget<0)return false;
        for(const j of shape.jumps){
          if(legal(board,j)&&solve(board^j.all,need&&j.to!==lamp)){
            known[tag].set(board,j);
            return true;
          }
          if(budget<0)return false;
        }
        dead[tag].add(board);
        return false;
      }
      const need=lamp!==null&&!lit(state);
      if(solve(state.board,need))return {step:known[Number(need)].get(state.board),back:0};
      const copy={...state,moves:state.moves.slice()};
      while(undo(copy)){
        const step=known[Number(lamp!==null&&!lit(copy))].get(copy.board);
        if(step)return {step,back:state.moves.length-copy.moves.length};
      }
      return null;
    };
  }
  function library(today=dayKey(),raw){
    const levels=new Map(),runs=new Map(),best=new Map();
    function add(level){levels.set(level.key,level)}
    add(puzzle('classic'));
    lessons.forEach((_,i)=>add(puzzle('lesson',i)));
    passes.forEach((_,i)=>[false,true].forEach(hard=>add(puzzle('trail',i,hard))));
    add(puzzle('daily',today));
    const data={sound:true,last:null};
    function unpack(values,target){
      if(!values||typeof values!=='object')return;
      for(const [id,level] of levels){
        const s=restore(level,values[id]);
        if(!s)continue;
        if(target===best&&!status(s).done)continue;
        target.set(id,save(s));
      }
    }
    try{
      const old=typeof raw==='string'&&raw.length<80000&&JSON.parse(raw);
      if(old&&old.version===1){
        unpack(old.best,best);
        unpack(old.runs,runs);
        if(runs.has(old.last))data.last=old.last;
        data.sound=old.sound!==false;
      }
    }catch{}
    const load=(key,source=runs)=>source.has(key)?restore(levels.get(key),source.get(key)):null;
    const record=key=>best.has(key)?status(load(key,best)):null;
    function update(state){
      const id=state.level.key,score=status(state);
      runs.set(id,save(state));
      data.last=id;
      if(!score.done)return;
      const rank=r=>r.stars*100000+Number(r.home)*10000+(32-r.left)*100+r.chain;
      const old=record(id);
      if(!old||rank(score)>rank(old))best.set(id,save(state));
    }
    function route(){
      const scores=passes.map((_,i)=>Math.max(...[0,1].map(b=>record('trail-'+i+'-'+b)?.stars||0)));
      const next=scores.indexOf(0);
      return {scores,open:next===-1?passes.length:next,total:scores.reduce((a,b)=>a+b,0)};
    }
    function serialize(){
      return JSON.stringify({version:1,...data,runs:Object.fromEntries(runs),best:Object.fromEntries(best)});
    }
    return {levels,data,record,load,recall:key=>load(key,best),update,serialize,route};
  }
  const api={library,center,shapes,lessons,passes,coord,dayKey,puzzle,has,fresh,available,jump,undo,save,restore,status,guide};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.Pegs=Object.freeze(api);
})(globalThis);
