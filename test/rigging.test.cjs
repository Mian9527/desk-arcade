const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../release/public/rigging/rules.js');
test('交叉坐标、端点擦边、共线与重合',()=>{
  assert.deepEqual(R.cross([0,0],[80,80],[0,80],[80,0]),[40,40]);
  const level={hooks:[[0,0],[80,0],[40,16],[40,0],[40,80]],fixed:[0,1],edges:[[0,1],[1,2]]};
  for(const i of [0,1,2,3,-1,5,NaN,0.5]) assert.ok(R.invalid(level,[i]));
  assert.equal(R.invalid(level,[4]),'');
});
test('18关最短解逐步复演、撤销、重开及拒绝非法操作',()=>{
  assert.equal(R.levels.length,18);
  for(const l of R.levels){
    let s=R.begin(l);
    assert.equal(R.invalid(l,s.p),'');
    assert.ok(R.knots(l,s.p).length);
    for(const [i,h] of [[-1,0],[0,l.fixed[0]],[0,100],[0,s.p[0]],[9,0]])assert.equal(R.move(l,s,i,h),s);
    const path=R.solve(l,s.p);
    assert.equal(path.length,l.par);
    for(const [i,h] of path){
      const next=R.move(l,s,i,h);
      assert.notEqual(next,s);
      assert.deepEqual(R.undo(next),s);
      assert.equal(R.invalid(l,next.p),'');
      s=next;
    }
    assert.ok(s.won);
    assert.equal(s.history.length,l.par);
    assert.equal(R.move(l,s,0,l.start[0]),s);
    assert.deepEqual(R.begin(l).p,l.start);
  }
});
test('树冠相切、限长、同向共线与假通关',()=>{
  const l={fixed:[0,1],start:[2],hooks:[[0,0],[0,100],[150,0],[151,0],[300,0]],edges:[[0,2,150]],tree:[75,33,30]};
  assert.match(R.invalid(l,[2]),/树冠/);
  l.tree[1]++;
  assert.equal(R.invalid(l,[2]),'');
  assert.match(R.invalid(l,[3]),/极限/);
  l.fixed=[0,2];l.edges=[[0,1],[0,2]];
  assert.match(R.invalid(l,[4]),/擦到/);
  assert.equal(R.solve(l,[4]),null);
});
test('最短路线之外也能退回，固定钉与存档不变',()=>{
  for(const l of R.levels){
    const original=structuredClone(l),s=R.begin(l);
    for(const [i] of s.p.entries())for(const [h] of l.hooks.entries()){
      const next=R.move(l,s,i,h);
      if(next===s)continue;
      assert.deepEqual(R.undo(next),s);
      assert.equal(next.won,!R.knots(l,next.p).length);
      assert.ok(R.solve(l,next.p));
    }
    assert.deepEqual(l,original);
  }
});
test('独立方向积检查每关终局，所有钩位在场内并留出柱身',()=>{
  function side([x,y],[X,Y],[u,v]){
    return Math.sign((X-x)*(v-y)-(Y-y)*(u-x));
  }
  for(const l of R.levels){
    for(const [x,y] of l.hooks){
      assert.ok(x>=22&&x<=578&&y>=22&&y<=418);
      if(l.tree)assert.ok(Math.hypot(x-l.tree[0],y-l.tree[1])>l.tree[2]+22);
    }
    assert.equal(new Set(l.hooks.map(p=>p.join())).size,l.hooks.length);
    const end=R.solve(l,l.start).reduce((p,[i,h])=>p.with(i,h),l.start);
    const pts=l.fixed.concat(end).map(i=>l.hooks[i]);
    for(const [i,j] of l.edges)for(const [a,b] of l.edges){
      if(new Set([i,j,a,b]).size<4)continue;
      const [A,B,C,D]=[pts[i],pts[j],pts[a],pts[b]];
      assert.ok(side(A,B,C)*side(A,B,D)>0||side(C,D,A)*side(C,D,B)>0);
    }
  }
});
