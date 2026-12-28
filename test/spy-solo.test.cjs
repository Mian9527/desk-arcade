const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Spy = require('../release/public/spy/engine.js');
const script = new vm.Script(fs.readFileSync(require.resolve('../release/public/spy/game.js'), 'utf8'));

// Exercise the actual solo screen and its submit callback, including a random non-first seat.
for (const hard of [false,true]) for (const n of [2, 3, 4]) for (let me = 0; me < n; me++) {
  test(`同步特工单人 ${hard?"高难":"普通"} ${n} 人局 · 玩家坐 ${me + 1} 号位锁定一轮并还原`, () => {
    const nodes = new Map();
    const node = id => {
      if (!nodes.has(id)) nodes.set(id, {});
      return nodes.get(id);
    };
    const start = {dataset: {count: String(n)}};
    let saved;
    const noop = () => {};
    let decisions=0;
    const method=hard?'hardBot':'bot';
    node('difficulty').value=hard?'hard':'normal';
    script.runInNewContext({
      Spy:{...Spy,[method](v){
        assert.ok(v.locked.every(x=>!x));
        decisions++;
        return Spy[method](v);
      }}, URLSearchParams, location: {search: '?solo=1'},
      Math: Object.assign(Object.create(Math), {random: () => (me + 0.5) / n}),
      document: {getElementById: node, querySelector: node,
        querySelectorAll: selector => selector === '[data-count]' ? [start] : []},
      ArcadeRoomEntry: {decorate: noop, facePicker: noop, nickname: () => ''},
      ArcadeSolo: {active: noop, track: noop}, ArcadeKit: {beep: noop},
      localStorage: {setItem: (key, value) => { if (key.startsWith('spy:record:')) saved = JSON.parse(value); }},
      setTimeout: noop, clearTimeout: noop
    });
    start.onclick();
    assert.equal(decisions,n-1);
    const click=key=>node('mission').onclick({target:{closest:()=>({dataset:{key}})}});
    click('W');
    assert.match(node('mission').innerHTML,/class="trail"/);
    click('undo');
    assert.doesNotMatch(node('mission').innerHTML,/class="trail"/);
    assert.equal(saved.me, me);
    for (const key of ['W', 'W', 'W', 'lock']) {
      node('mission').onclick({target: {closest: () => ({dataset: {key}})}});
    }
    assert.equal(saved.rounds.length, 1);
    const round = saved.rounds[0];
    assert.equal(round.plans[me], 'WWW');
    assert.deepEqual(round.order, [me, ...Array.from({length: n}, (_, i) => i).filter(i => i !== me)]);
    assert.equal(saved.steps.length, 3);
    assert.deepEqual(Spy.restore(saved), saved);
  });
}

test('联机二号位门控预演与撤销，减少动态效果时手动推进并保留逐步归属',()=>{
  const nodes={field:{},console:{},turn:{},result:{}},window={};
  script.runInNewContext({Spy,window,document:{getElementById:id=>nodes[id]},
    matchMedia:()=>({matches:true}),clearTimeout:()=>{},setTimeout:()=>assert.fail('不应自动播放')});
  const s=Spy.start(2);s.pos=[17,9];
  const render=prev=>window.ArcadeRender({g:{mission:Spy.view(s,1),round:s.round,finish:''},prev});
  const click=key=>nodes.field.onclick({target:{closest:()=>({dataset:{key}})}});
  render();click('T');
  assert.match(nodes.field.innerHTML,/1·关/);
  click('undo');assert.doesNotMatch(nodes.field.innerHTML,/1·关/);
  Spy.submit(s,0,{round:1,plan:'GWW'});
  Spy.submit(s,1,{round:1,plan:'TRW'});
  render({game:{phase:'play',round:1}});
  assert.match(nodes.field.innerHTML,/1 号持有文件/);
  click('advance');assert.match(nodes.field.innerHTML,/受阻/);
  click('advance');assert.match(nodes.field.innerHTML,/第 3 步/);
  click('advance');assert.equal(nodes.field.innerHTML.match(/文件归属 · 1 号/g).length,3);
});
