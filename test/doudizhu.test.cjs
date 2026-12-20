'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const L=require('../release/public/doudizhu/rules.js');

function cards(...ranks){
  const ids=[];
  for(const r of ranks){
    const id=Array.from({length:108},(_,i)=>i).find(i=>L.rank(i)===r&&!ids.includes(i));
    assert.notEqual(id,undefined);ids.push(id);
  }
  return ids;
}
const find=(ranks,mode='score',wild=0,top=null)=>L.moves(cards(...ranks),{mode,wild,top},true);
const type=(ranks,...rest)=>find(ranks,...rest)[0]?.type;
const run=(s,...actions)=>actions.reduce(L.step,s);
function setup(mode='score'){
  const s=L.create(mode,1,1,100);
  run(s,'3 分','暗打');
  return s;
}
test('三人、四人发牌准确，最高分获取底牌，明牌，拒绝非法动作',()=>{
  for(const mode of ['score','double']){
    const s=L.create(mode,1,1,53),four=mode==='double';
    assert.deepEqual(s.hands.map(h=>h.length),four?[25,25,25,25]:[17,17,17]);
    assert.equal(new Set(s.hands.flat().concat(s.bottom)).size,four?108:54);
    L.step(s,'1 分');assert.throws(()=>L.step(s,'1 分'));
    run(s,'2 分','3 分','明牌 ×2');
    assert.equal(s.land,2);assert.equal(s.hands[2].length,four?33:20);
    assert.equal(L.multiplier(s),2);assert.throws(()=>L.step(s,'过'));
    const id=s.hands[2][0];
    assert.throws(()=>L.step(s,{ids:[id,id],key:'对子-'+L.rank(id)}));
    assert.throws(()=>L.step(s,L.action(L.moves(s.hands[1],s)[0])));
    assert.equal(s.actions.length,4);
  }
});
test('叫分轮转、流局重发保底与抢地主回抢',()=>{
  const s=L.create();
  run(s,'1 分','2 分','不叫','不叫');
  assert.equal(s.land,1);
  const t=L.create('grab');
  run(t,'不叫','不叫','不叫');assert.ok(t.again);
  run(t,'不叫','不叫','不叫');assert.equal(t.land,1);
  const u=L.create('grab');
  run(u,'叫地主','抢地主','抢地主','抢地主','明牌 ×2');
  assert.equal(u.land,0);assert.equal(L.multiplier(u),16);
  const v=L.create('grab');
  run(v,'不叫','叫地主','不抢');assert.equal(v.land,1);
});
test('普通牌型、长度、四带、飞机、大小王边界',()=>{
  assert.equal(type([3,3,3,6]),'三带一');
  assert.equal(type([3,3,3,6,6]),'三带对');
  assert.equal(type([10,11,12,13,14]),'顺子');
  assert.equal(type([11,12,13,14,15]),undefined);
  assert.equal(type([3,3,4,4,5,5]),'连对');
  assert.equal(type([3,3,3,4,4,4]),'飞机');
  assert.equal(type([3,3,3,4,4,4,6,6]),'飞机带单');
  assert.equal(type([3,3,3,4,4,4,16,17]),undefined);
  assert.equal(type([3,3,3,4,4,4,6,6,7,7]),'飞机带对');
  assert.equal(type([3,3,3,3,6,7]),'四带二');
  assert.equal(type([3,3,3,3,6,6]),undefined);
  assert.equal(type([3,3,3,3,6,6,7,7]),'四带两对');
  const t=find([3,4,5,6,7])[0];
  assert.equal(type([4,5,6,7,8,9],'score',0,t),undefined);
  assert.equal(type([4,5,6,7,8],'score',0,t),'顺子');
  assert.equal(type([3,3,3,3],'score',0,t),'炸弹');
});
test('过牌后仍可跟牌，连续过牌才重置',()=>{
  const s=setup();s.hands=[cards(3,7,10),cards(5,12),cards(4,9)];
  const lead=r=>L.step(s,L.action(find([r])[0]));
  lead(3);L.step(s,'过');lead(4);L.step(s,'过');
  assert.equal(s.top.high,4);lead(5);run(s,'过','过');
  assert.equal(s.top,null);assert.equal(s.turn,1);
});
test('癞子多解、纯癞、软硬等级及武汉特例',()=>{
  const w=r=>find(r,'wild',6);
  assert.deepEqual(w([7,8,9,10,6]).map(m=>m.high),[10,11]);
  assert.equal(w([6])[0].high,6);
  assert.equal(w([6,6,6,6]).length,1);
  assert.equal(w([6,16]).length,0);
  const soft=w([15,15,15,6]).find(m=>m.level);
  const hard=w([3,3,3,3])[0],pure=w([6,6,6,6])[0];
  assert.equal(soft.level,1);assert.ok(L.beats(hard,soft)&&L.beats(pure,hard)&&L.beats(w([16,17])[0],pure));
  const wh=r=>find(r,'wuhan',6);
  assert.equal(wh([6]).length,0);assert.equal(wh([6,6]).length,0);
  assert.ok(wh([3,3,6,6,6]).some(m=>m.type==='三带对'&&m.high===3));
  assert.equal(wh([3,3,3,6,7,8]).length,0);
  assert.equal(wh([3,3,3,3,7,7,8,8]).length,0);
  const s=L.create('wuhan');s.hands[0]=cards(16,17);s.bottom=cards(5,15,10);
  assert.deepEqual(L.choices(L.view(s)),['3 分']);run(s,'3 分','暗打');
  assert.equal(s.wild,3);
  s.hands[0]=cards(4,3);L.step(s,L.action(find([4])[0]));
  assert.equal(s.result.stranded,true);assert.equal(s.result.landlordWins,false);assert.equal(s.result.spring,'');
});
test('双副四到八张炸弹、同色王对子、四王火箭和禁带',()=>{
  const d=r=>find(r,'double')[0];
  assert.equal(d([3,3,3,4]),undefined);assert.equal(d([3,3,3,3,4,5]),undefined);
  assert.equal(d([16,17]),undefined);assert.equal(d([16,16]).type,'对子');
  assert.equal(d([5,5,5,17,17]).type,'三带对');
  assert.ok(L.beats(d([3,3,3,3,3]),d([15,15,15,15])));
  assert.ok(L.beats(d([16,16,17,17]),d(Array(8).fill(3))));
  for(let k=4;k<=8;k++){
    const s=setup('double'),a=Array(k).fill(8);s.hands[0]=cards(...a);
    L.step(s,L.action(d(a)));assert.equal(s.bombs,k<6?1:2);
    assert.equal(s.result.delta[0],(k<6?18:36));
  }
});
test('春天、反春、炸弹上限、明牌计分',()=>{
  const s=setup();s.open=true;s.hands[0]=cards(8,8,8,8);
  L.step(s,L.action(find([8,8,8,8])[0]));assert.equal(s.result.spring,'春天');
  assert.deepEqual(s.scores,[48,-24,-24]);
  const t=setup();t.hands[0]=cards(3,4);t.hands[1]=cards(10);
  run(t,L.action(find([3])[0]),L.action(find([10])[0]));
  assert.equal(t.result.spring,'反春');assert.deepEqual(t.scores,[-12,6,6]);
  const u=setup('wuhan');u.wild=5;u.bombs=32;u.hands[0]=cards(8,8,8,8);
  L.step(u,L.action(find([8,8,8,8])[0]));assert.equal(u.bombs,64);
});
test('隔离未公开信息，损坏记录被拒绝，新局独立',()=>{
  const s=L.create('wild',6,1,73);const v=L.view(s);
  assert.deepEqual(Object.keys(v).sort(),'bid grabs hand land leader mode phase sizes top turn wild'.split(' '));
  assert.equal(v.wild,0);assert.equal(s.land,-1);
  s.hands[1].reverse();s.bottom.reverse();assert.deepEqual(L.ai(L.view(s)),L.ai(v));
  for(const raw of ['{}','bad','[1,["bad",1,1,42],[]]','[1,["score",1,1,3],["过"]]'])assert.equal(L.restore(raw),null);
  const fresh=L.create('score',6,1,555);run(fresh,'3 分','暗打');
  assert.deepEqual(L.restore(L.save(fresh)),fresh);
  const reset=L.create('score',6,1,556);
  assert.equal(reset.phase,'bid');assert.equal(reset.actions.length,0);assert.notDeepEqual(reset.hands,fresh.hands);
});
test('五桌各跑六局电脑及随机合法对局，所有回合推进，积分守恒，可中途还原',()=>{
  let seed=1077;
  const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  for(const mode of Object.keys(L.tables)){
    for(const bot of [true,false]){
      const s=L.create(mode,6,1,random(90000));
      for(let i=0;i<2700;i++){
        if(i===25)assert.deepEqual(L.restore(L.save(s)),s);
        if(s.phase==='end'){
          assert.equal(s.scores.reduce((a,b)=>a+b),0);
          assert.ok(s.result.stranded||s.hands[s.result.i].length===0);
          if(s.round===6)break;
          L.step(s,'下一局');continue;
        }
        const v=L.view(s);
        if(bot)L.step(s,L.ai(v));
        else if(v.phase==='play'){
          const opts=L.moves(v.hand,v);
          if(!v.top)assert.ok(opts.length);
          const m=opts[random(opts.length+(v.top?1:0))];
          L.step(s,m?L.action(m):'过');
        }else{
          const opts=L.choices(v);L.step(s,opts[random(opts.length)]);
        }
      }
      assert.equal(s.history.length,6);assert.equal(s.phase,'end');
      assert.deepEqual(L.restore(L.save(s)),s);
    }
  }
});
test('提示优先保留一手可走的余牌，武汉避开纯赖残局',()=>{
  const s=setup();s.hands[0]=cards(3,3,4,4,5,5,17);
  const hint=L.hints(L.view(s))[0];
  assert.equal(hint.high,17);
  L.step(s,L.action(hint));
  assert.equal(L.moves(s.hands[0],{mode:'score'},true)[0].type,'连对');
  const t=setup('wuhan');t.wild=7;t.hands[0]=cards(5,7);
  assert.equal(L.hints(L.view(t))[0].type,'对子');
});
test('接入脚本离线事件检查，拒写仍可开局、暂停、继续、同屏交接',()=>{
  const el={},events={},active=[];
  const get=id=>el[id]??={addEventListener(){},querySelectorAll(){return []}};
  const ctx={Landlord:L,innerWidth:390,localStorage:{getItem(){throw Error()},setItem(){throw Error()}},
    setTimeout(){},clearTimeout(){},ArcadeSolo:{active(x){active.push(x)}},addEventListener(k,fn){events[k]=fn}};
  ctx.window=ctx;
  ctx.document={addEventListener:ctx.addEventListener,getElementById:get,querySelector(){return null}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../release/public/doudizhu/app.js'),'utf8'),ctx);
  const click=cmd=>events.click({target:{closest(){return this},hasAttribute(){return false},dataset:{do:cmd}}});
  assert.match(el.game.innerHTML,/单局速玩/);
  click('new-1');assert.equal(active.at(-1),true);
  assert.match(el.warning.textContent,/存储不可用/);
  events.blur();assert.equal(active.at(-1),false);assert.match(el.game.innerHTML,/继续对局/);
  click('close');click('bid-3');click('bid-0');click('hint');
  assert.match(el.controls.innerHTML,/出牌/);click('play');
  events['arcade-pause']();click('home');assert.match(el.game.innerHTML,/继续单局/);
  click('humans');click('new-6');assert.match(el.game.innerHTML,/查看我的牌/);
  assert.doesNotMatch(el.game.innerHTML,/data-id/);
  click('reveal');assert.match(el.game.innerHTML,/data-id/);
  click('bid-0');assert.match(el.game.innerHTML,/请交给 白鹭/);
});
