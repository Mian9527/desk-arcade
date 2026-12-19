'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const U=require('../release/public/relay/inquiry.js');
const B=require('../release/public/relay/boards.js');
const cases=require('../release/public/relay/cases.js');
const all=cases.flat();
const range=n=>Array.from({length:n},(_,i)=>i);
function nonograms(p){
  const n=p.size,prefixes=Array.from({length:n},()=>new Set());
  const bits=range(1<<n).map(k=>range(n).map(j=>k>>j&1));
  const signature=row=>U.clues(row).join(' ');
  const sameAs=row=>bits.filter(r=>signature(r)===signature(row));
  const rows=range(n).map(i=>sameAs(p.solution.slice(i*n,i*n+n)));
  for(let i=0;i<n;i++){
    for(const col of sameAs(range(n).map(j=>p.solution[j*n+i])))
      for(let k=1;k<=n;k++)prefixes[i].add(col.slice(0,k).join(''));
  }
  function extend(row,cols){
    if(row===n)return 1;
    let ways=0;
    for(const move of rows[row]){
      const next=cols.map((s,i)=>s+move[i]);
      if(next.every((s,i)=>prefixes[i].has(s)))ways+=extend(row+1,next);
    }
    return ways;
  }
  return extend(0,range(n).map(()=>''));
}
function countSolutions(p){
  switch(p.kind){
    case 'ink':return nonograms(p);
    case 'map':{
      const visit=path=>{
        if(U.solved(p,path))return 1;
        return range(p.items.length).reduce((sum,n)=>{
          const d=path.concat(n);
          return sum+(U.valid(p,d)&&U.cost(p,d)<=p.limit?visit(d):0);
        },0);
      };
      return visit([0]);
    }
    case 'layers':case 'clock':{
      const n=p.kind==='clock'?10:p.rows[0].length;
      let count=0;
      for(let x=0;x<n;x++)for(let y=0;y<n;y++)for(let z=0;z<n;z++)if(U.solved(p,[x,y,z]))count++;
      return count;
    }
    case 'cargo':return range(1<<p.items.length).filter(k=>U.solved(p,range(p.items.length).filter(i=>k>>i&1))).length;
    case 'code':{
      const guess=d=>{
        if(d.length===p.solution.length)return +p.guesses.every(g=>String(U.matches(d,g))===String(U.matches(p.solution,g)));
        return range(p.base).reduce((sum,i)=>sum+(d.includes(i)?0:guess(d.concat(i))),0);
      };
      return guess([]);
    }
  }
}
test('every investigation has a valid solution, and clue-based grids, paths and numbers are unambiguous',()=>{
  assert.equal(cases.length,10);
  assert.equal(new Set(all.map(p=>p.name)).size,60);
  assert.equal(new Set(all.map(p=>p.kind)).size,12);
  const errors=[];
  for(const p of all){
    assert.ok(p.goal&&p.record&&p.hint&&p.alt&&U.advice[p.kind]);
    assert.equal(U.solved(p,U.initial(p)),false,p.name);
    assert.ok(U.valid(p,U.initial(p)),p.name);
    assert.ok(U.solved(p,p.solution),p.name);
    assert.ok(U.solution(p)&&!/undefined|NaN/.test(U.solution(p)),p.name);
    const count=countSolutions(p);
    if(count!==undefined&&count!==1)errors.push([p.name,count]);
    for(const draft of [null,0,'',{},[null],[-2],[-1,999],Array(65).fill(0),[2.5],['2'],[false],[99]]){
      assert.equal(U.valid(p,draft),false,p.name);
      assert.equal(U.solved(p,draft),false,p.name);
    }
  }
  assert.deepEqual(errors,[]);
});
test('all sixty boards can be operated using the same actions as the on-screen controls',()=>{
  for(const p of all){
    const local={from:-1};
    let d=U.initial(p);
    function tap(action,i=0){
      const html=B.render(p,d,local);
      assert.ok(html.includes('data-action="board-'+action+'"'),p.name+' '+action);
      assert.doesNotMatch(html,/NaN|undefined/);
      d=B.act(p,d,local,action,i);
      assert.ok(U.valid(p,d),p.name+' '+action);
    }
    const x=p.solution;
    switch(p.kind){
      case 'ink':case 'light':case 'pipe':
        x.forEach((v,i)=>range(v).forEach(()=>tap('cell',i)));break;
      case 'cargo':case 'order':case 'select':case 'code':x.forEach(i=>tap('pick',i));break;
      case 'clock':case 'layers':x.forEach((v,i)=>range(v).forEach(()=>tap('more',i)));break;
      case 'match':x.forEach((v,i)=>{tap('left',i);tap('right',v)});break;
      case 'map':x.slice(1).forEach(i=>tap('road',i));break;
      case 'cross':for(const mask of x){
        p.items.forEach((_,i)=>{if(mask&(1<<i))tap('team',i)});tap('cross');
      }break;
    }
    assert.deepEqual(d,x,p.name);
    assert.equal(U.failure(p,d),'');
    tap('reset');assert.deepEqual(d,U.initial(p));
  }
});
test('board aids show the actual mismatch count and keep the draft when zooming',()=>{
  for(const p of all){
    const d=U.initial(p),l={};
    if(p.kind==='layers'){
      const count=U.wave(p,d).filter((v,i)=>v!==p.target[i]).length;
      const html=B.render(p,d,l);
      assert.ok(html.includes('还差 '+count+' 列'));
      assert.equal(html.match(/ mismatch/g)?.length,count*2);
      assert.match(B.render(p,p.solution,l),/所有列已对齐/);
    }
    if(['ink','pipe','light'].includes(p.kind)){
      B.act(p,d,l,'cell',1);
      const before=d.slice();
      assert.deepEqual(B.act(p,d,l,'zoom'),before);
      const html=B.render(p,d,l);
      assert.match(html,/适应屏幕/);assert.match(html,/class="cursor"/);
      assert.equal(html.match(/class="axis"/g).length,2*(p.size-1));
    }
  }
});
test('crossings respect direction, the lamp and the actual slower travel time',()=>{
  for(const p of all.filter(x=>x.kind==='cross')){
    assert.equal(U.cross(p,[0]),null);
    assert.equal(U.cross(p,[7]),null);
    assert.equal(U.cross(p,[1,2]),null);
    assert.equal(U.cross(p,[3,1]).total,p.times[1]+p.times[0]);
    assert.equal(U.cross(p,p.solution).total,p.limit);
    assert.equal(U.cross(p,p.solution.concat(1)),null);
    // Find the global minimum over both banks and both positions of the lamp.
    const best=new Map(),queue=[[]];
    while(queue.length){
      const d=queue.shift(),s=U.cross(p,d);
      const key=s.far+' '+s.back;
      if(best.has(key)&&best.get(key)<=s.total)continue;
      best.set(key,s.total);
      if(s.done)continue;
      for(let n=1;n<1<<p.items.length;n++){
        const next=d.concat(n);
        if(U.cross(p,next))queue.push(next);
      }
    }
    assert.equal(best.get(((1<<p.items.length)-1)+' true'),p.limit,p.name);
  }
});
