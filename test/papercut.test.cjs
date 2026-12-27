'use strict';
const {test}=require('node:test'), A=require('node:assert/strict');
const R=require('../release/public/papercut/rules.js');
test('竖折后一剪穿过左右两层，展开验花',()=>{
  const s=R.start(0);
  A.equal(s.phase,'play');
  A.ok(R.act(s,'x'));
  A.ok(R.act(s,'p33'));
  A.deepEqual(Object.keys(s.holes),['33','38']);
  A.equal(s.phase,'play');
  A.ok(R.act(s,'show'));
  A.equal(s.phase,'won');
});
test('折法、孔位、剪数与失败锁定',()=>{
  const s=R.start(0);
  for(const a of ['y','d','b','p48','m0','p01','show','x1',null]) A.equal(R.act(s,a),false);
  R.act(s,'x');
  for(const a of ['x','p38'])A.equal(R.act(s,a),false);
  R.act(s,'p32');
  A.equal(R.act(s,'p33'),false);
  R.act(s,'show');
  A.equal(s.phase,'lost');
  A.equal(R.act(s,'x'),false);
  A.deepEqual(R.start(0).holes,{});
});
test('每道花样按预算完成，逐层折回不改变原孔，目标不重复',()=>{
  A.ok(R.levels.length>=16);
  const seen=new Set();
  R.levels.forEach(({recipe,target,limit},i)=>{
    const s=R.start(i);
    for(const a of recipe){
      A.ok(R.act(s,a),i+' '+a);
      A.equal(Object.keys(s.holes).length,new Set(Object.keys(s.holes)).size);
    }
    A.equal(s.cuts,limit);
    A.deepEqual(s.holes,target);
    seen.add(JSON.stringify(target));
    R.act(s,'show');
    A.equal(s.phase,'won');
  });
  A.equal(seen.size,R.levels.length);
});
test('八叠对角与混合纸层',()=>{
  A.deepEqual(R.stack('xyd',0).sort((a,b)=>a-b),[0,3,4,7,8,11,12,15]);
  const s=R.start(-1);
  for(const a of ['p0','x','y','d'])A.ok(R.act(s,a));
  A.equal(R.act(s,'m0'),false);
  A.ok(R.act(s,'m1'));
  A.equal(Object.keys(s.holes).length,9);
  R.act(s,'show');
  A.equal(s.phase,'art');
});
test('撤销退折、失败回改与本地通关记录',()=>{
  const s=R.start(0);
  A.equal(R.undo(s),false);
  for(const a of ['x','p32','b','show'])R.act(s,a);
  A.deepEqual(R.record({},s),{});
  A.ok(R.undo(s));
  A.ok(R.undo(s));
  A.equal(s.folds,'x');
  A.ok(R.undo(s));
  A.deepEqual(s.holes,{});
  for(const a of ['p33','show'])R.act(s,a);
  A.deepEqual(R.record(null,s),{0:1});
  A.deepEqual(R.record({1:2},s),{0:1,1:2});
  A.equal(R.undo(s),false);
});
test('用平面坐标独立核对所有合法折法的镜像、分组和层数',()=>{
  for(const f of ['','x','y','xy','yx','xyd','yxd']){
    const groups=new Map();
    for(const id of R.sites){
      const angle=(id%16+.5)*Math.PI/8;
      let x=Math.cos(angle),y=Math.sin(angle);
      for(const a of f){
        if(a==='x')x=Math.abs(x);
        if(a==='y')y=Math.abs(y);
        if(a==='d'&&y>x)[x,y]=[y,x];
      }
      const dest=Math.floor(id/16)*16+(Math.floor(Math.atan2(y,x)*8/Math.PI)+16)%16;
      if(!groups.has(dest))groups.set(dest,[]);
      groups.get(dest).push(id);
    }
    A.deepEqual(R.sites.filter(n=>R.visible(f,n)),[...groups.keys()].sort((a,b)=>a-b));
    for(const [id,g] of groups){
      A.equal(g.length,2**f.length);
      A.deepEqual(R.stack(f,id).sort((a,b)=>a-b),g);
    }
  }
});
test('位置相同但剪口不同不能通关，调换折叠顺序不影响对称解',()=>{
  const s=R.start(4);
  for(const a of ['y','x','p17','p32','show'])A.ok(R.act(s,a));
  A.equal(s.phase,'lost');
  const alt=R.start(4);
  for(const a of ['y','x','p32','k17','show'])A.ok(R.act(alt,a));
  A.equal(alt.phase,'won');
});
