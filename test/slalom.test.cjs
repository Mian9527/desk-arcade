'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const E=require('../release/public/slalom/engine.js');

function ski(track,style='cut',s=E.start(track)){
  // Steering decisions are limited to ten per second. Aim just ahead of inertia.
  let steer=0;
  while(!s.done&&s.tick<track.length*9){
    const g=track.gates[s.results.length];
    if(s.tick%6===0){
      const aim=g?g.x+(style==='cut'?g.side*g.w*.55:0):0;
      const error=aim-s.x-s.v*.15;
      steer=g&&style!=='straight'&&Math.abs(error)>.77?Math.sign(error):0;
    }
    E.step(s,steer,style==='cut'&&!steer?1:0);
  }
  assert.ok(s.done);
  return s;
}
test('横穿两侧门杆、金区与普通通过的边界',()=>{
  for(const side of [-1,1]){
    const g={x:1,w:3,side};
    assert.equal(E.judge(g,1).kind,'通过');
    assert.equal(E.judge(g,1+side*2).kind,'切弯');
    assert.equal(E.judge(g,1-side*2).kind,'通过');
    for(const d of [-1,1]){
      assert.equal(E.judge(g,1+d*2.77).cost,0);
      assert.equal(E.judge(g,1+d*2.79).cost,1);
      assert.equal(E.judge(g,1+d*3.21).cost,1);
      assert.equal(E.judge(g,1+d*3.23).cost,3);
    }
  }
});
test('按过线瞬间插值判门，只处罚一次，切弯连击可被打断',()=>{
  const s=E.start(E.course(0));
  const g=s.track.gates[0];
  Object.assign(s,{d:g.d-.01,x:g.x+g.w-.23,v:10,lean:1});
  assert.equal(E.step(s,1).kind,'切弯');
  assert.ok(s.boost>0);
  assert.equal(E.judge(g,s.x).kind,'碰杆');
  const next=s.track.gates[1];
  Object.assign(s,{d:next.d-.01,x:next.x+next.w,v:0,lean:0});
  assert.equal(E.step(s).kind,'碰杆');
  assert.equal(s.penalty,1);assert.equal(s.combo,0);assert.equal(s.boost,0);
  E.step(s);assert.equal(s.penalty,1);assert.equal(s.results.length,2);
});
test('压刃有惯性，反压可换向，边界不穿越',()=>{
  const s=E.start(E.course(0));
  for(let i=0;i<15;i++)E.step(s,1);
  const x=s.x;
  E.step(s,-1);
  assert.ok(s.x>x);
  for(let i=0;i<150;i++)E.step(s,-1);
  assert.equal(s.x,-12);
  for(let i=0;i<250;i++)E.step(s,1);
  assert.equal(s.x,12);
});
test('冰面侧滑、粉雪阻力、陡坡、收身与制动',()=>{
  function probe(type,slope=14,stance=0){
    const track=E.course(0);
    track.sections[0]={type,slope,d:0};
    const s=E.start(track);
    for(let i=0;i<24;i++)E.step(s,1,stance);
    return s;
  }
  const ice=probe(1),snow=probe(0),powder=probe(2);
  assert.ok(ice.x<snow.x&&powder.x>snow.x);
  assert.ok(ice.speed>snow.speed&&powder.speed<snow.speed);
  assert.ok(probe(0,22).speed>snow.speed);
  assert.ok(probe(0,14,1).speed>snow.speed);
  assert.ok(probe(0,14,-1).speed<snow.speed);
  assert.ok(probe(0,14,-1).x>probe(0,14,1).x);
});
test('三座山九条线路可无罚时夺金，普通滑法可达标，直滑失败',()=>{
  for(let h=0;h<3;h++)for(let r=0;r<3;r++){
    const t=E.course(h,r);
    assert.equal(t.gates.length,[12,30,32][r]);
    assert.equal(new Set(t.sections.map(p=>p.type)).size,3);
    assert.ok(t.gates.every(g=>Math.abs(g.x)+g.w<12));
    const win=ski(t),normal=ski(t,'center'),loss=ski(t,'straight');
    assert.equal(win.penalty,0);
    assert.equal(E.score([win]).medal,0);
    assert.ok(E.score([normal]).won);
    assert.ok(E.total(win)<E.total(normal));
    assert.ok(!E.score([loss]).won);
    assert.equal(win.results.length,t.gates.length);
    assert.equal(win.path.length,1+Math.ceil(t.length/2));
    assert.equal(win.d,t.length);
    assert.equal(win.inputs.length,win.tick);
    const final=win.inputs;E.step(win,1);assert.equal(win.inputs,final);
  }
});
test('奖牌按百分秒判定，杯赛可在第二轮挽回首轮失误',()=>{
  const a=E.start(E.course(1,1)),b=E.start(E.course(1,2));
  a.raw=a.track.limits[2]+1;b.raw=b.track.limits[2]-1;
  assert.equal(E.score([a]).won,false);
  assert.equal(E.score([a,b]).medal,2);
  b.raw+=.01;assert.equal(E.score([a,b]).won,false);
  a.raw=a.track.limits[0]+.004;assert.equal(E.score([a]).medal,0);
  a.penalty=1;assert.equal(E.score([a]).medal,1);
});
test('同一赛道逐帧复现轨迹，重开不带入上局状态，只保存最佳',()=>{
  const track=E.course(2),fast=ski(track),slow=ski(track,'straight'),save=E.empty();
  assert.ok(E.record(save,slow));assert.ok(E.record(save,fast));assert.ok(!E.record(save,slow));
  assert.deepEqual(E.replay(track,save.best[E.key(track)]),fast);
  const fresh=E.start(track);
  assert.deepEqual([fresh.tick,fresh.penalty,fresh.x,fresh.inputs,fresh.results.length],[0,0,0,'',0]);
  assert.equal(E.record(save,fresh),false);
  assert.equal(E.replay(track,fast.inputs+'0'),null);
});
test('两轮进度可续滑，单独重滑第二轮不改首轮，正确结算杯赛纪录',()=>{
  const save=E.empty(),one=E.course(0,1),two=E.course(0,2);
  const first=ski(one),second=ski(two);
  save.tour={hill:0,round:1,current:first.inputs.slice(0,240),first:null};
  assert.deepEqual(E.recover(JSON.stringify(save)).save.tour,save.tour);
  save.tour={hill:0,round:2,first:first.inputs,current:second.inputs.slice(0,480)};
  const r=E.recover(JSON.stringify(save));
  assert.equal(r.bad,false);
  const a=E.replay(one,r.save.tour.first),b=E.replay(two,r.save.tour.current);
  assert.deepEqual(ski(two,'cut',b),second);
  assert.equal(E.start(two).tick,0);assert.deepEqual(a,first);
  assert.equal(E.finishCup(save,b,a),false);
  assert.equal(E.finishCup(save,a,b),true);
  assert.equal(save.tour,null);
  assert.equal(E.finishCup(save,a,ski(two,'straight')),false);
  assert.deepEqual(E.cupRuns(E.recover(JSON.stringify(save)).save,0),[first,second]);
});
test('坏档、伪完成、超长和非法输入被隔离，保留可恢复纪录',()=>{
  for(const str of ['{','null','{"version":2}','x'.repeat(500001)]){
    const res=E.recover(str);assert.equal(res.bad,true);assert.deepEqual(res.save,E.empty());
  }
  const track=E.course(0),run=ski(track);
  const save=E.empty();
  E.record(save,run);
  save.tour={hill:1,round:2,current:'',first:'4'};
  save.best['10']='4x4';save.cups[1]=['44','33'];
  const r=E.recover(JSON.stringify(save));
  assert.ok(r.bad);assert.equal(r.save.tour,null);
  assert.deepEqual(r.save.best,{'00':run.inputs});assert.deepEqual(r.save.cups,{});
  for(const invalid of ['1'.repeat(50000),['1'],'a','9','01\n'])assert.equal(E.replay(track,invalid),null);
});
test('本地存储拒读时不覆盖旧档，拒写可内存续赛，恢复写入后能回读',()=>{
  let writes=0,reject=true;
  const disk={getItem(){throw Error('denied')},setItem(){writes++}};
  const blocked=E.openSave(()=>disk);
  assert.equal(blocked.write(),false);assert.equal(writes,0);
  assert.equal(E.openSave(()=>{throw Error('denied')}).readable,false);
  const storage=new Map();
  const provider=()=>({
    getItem:k=>storage.get(k),
    setItem(k,v){if(reject)throw Error('quota');storage.set(k,v)}
  });
  const active=E.openSave(provider);
  active.save.tour={hill:2,round:1,current:'334444',first:null};
  assert.equal(active.write(),false);
  assert.equal(E.replay(E.course(2,1),active.save.tour.current).tick,6);
  reject=false;assert.equal(active.write(),true);
  assert.deepEqual([...storage.keys()],['slalom.snow.v1']);
  assert.deepEqual(E.openSave(provider).save,active.save);
});
test('页面入口、共享脚本顺序、静态文件和控件引用符合接入约定',()=>{
  const read=name=>fs.readFileSync(require.resolve('../release/public/slalom/'+name),'utf8');
  const html=read('index.html'),js=read('game.js');
  assert.match(html,/<title>雪山回转<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>\s*<script defer src="engine.js">/);
  assert.match(html,/<a href="\/">/);
  assert.doesNotMatch(html,/\son\w+=|<script>|https?:/i);
  assert.doesNotMatch(js,/KeyB\b/);
  const ids=new Set([...html.matchAll(/ id="(\w+)"/g)].map(m=>m[1]));
  for(const [,id] of js.matchAll(/(?:\$|set|show)\('([a-z]+)'/g))assert.ok(ids.has(id),id);
  for(const [,name] of html.matchAll(/(?:src|href)="([a-z]+\.[a-z]+)"/g))assert.ok(read(name));
  assert.doesNotMatch(read('cover.svg'),/<text\b|<image\b/);
});
