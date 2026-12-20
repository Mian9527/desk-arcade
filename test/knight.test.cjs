'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../release/public/knight');
const {atlas,quick,Run,byId,restore,openBook,label,search}=require(path.join(root,'engine.js'));
const all=[...quick,...atlas];

function follow(run,coords) {
  for (const coord of coords.split(' ')) {
    const cell=run.map.links.findIndex((_,i)=>label(run.map,i)===coord);
    assert.ok(run.move(cell),coord);
  }
}
function complete(run) {
  const suffix=run.map.route.slice(run.path.length);
  for (const i of suffix) assert.ok(run.move(i));
  assert.equal(run.status,'won');
}
function memory() {
  const data=new Map();
  return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value),data};
}

test('integration files, script order and local references',()=>{
  const files=fs.readdirSync(root);
  for (const file of files) assert.match(file,/^[a-z]+\.(html|css|svg|js)$/);
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<title>骑士巡游<\/title>/);
  assert.match(html,/<a href="\/"/);
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]);
  assert.deepEqual(scripts,['/chat.js','/solo.js','engine.js','game.js']);
  assert.doesNotMatch(html,/\son\w+=|(?:src|href)="https?:/);
  const js=fs.readFileSync(path.join(root,'game.js'),'utf8');
  for (const [,id] of js.matchAll(/\$\('([^']+)'\)/g)) assert.ok(html.includes('id="'+id+'"'),id);
  const svg=fs.readFileSync(path.join(root,'cover.svg'),'utf8');
  assert.match(svg,/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(svg,/<text|<image|<script|href="(?!#)/);
});

test('independent check of every route, blocked board, start and endpoint',()=>{
  assert.equal(new Set(all.map(m=>m.id)).size,28);
  assert.equal(atlas.length,20);
  assert.equal(quick.length,8);
  assert.ok(atlas.some(m=>m.w===8 && m.h===8 && !m.closed && !m.blocks.length));
  assert.ok(atlas.some(m=>m.w===8 && m.h===8 && m.closed && !m.blocks.length));
  for (const m of all) {
    const {route,w,h,blocks}=m;
    assert.equal(m,byId(m.id));
    assert.deepEqual(route.concat(blocks).sort((a,b)=>a-b),Array.from({length:w*h},(_,i)=>i));
    function legal(a,b) {
      const dx=Math.abs(a%w-b%w),dy=Math.abs(Math.floor(a/w)-Math.floor(b/w));
      return dx===1&&dy===2 || dx===2&&dy===1;
    }
    for (let i=1;i<route.length;i++) assert.ok(legal(route[i-1],route[i]),m.id);
    assert.equal(legal(route[0],route.at(-1)),m.closed,m.id);
    for (let a=0;a<w*h;a++) for (let b=0;b<w*h;b++) {
      assert.equal(m.links[a].includes(b),!blocks.includes(a)&&!blocks.includes(b)&&legal(a,b));
    }
    const run=new Run(m);
    assert.equal(run.status,'play');
    assert.equal(run.remaining,quick.includes(m)?5+quick.indexOf(m):m.total-1);
    assert.equal(run.undo(),false);
    complete(run);
    assert.equal(run.stars,3);
    assert.equal(run.hint(),null);
    assert.equal(run.move(route[0]),false);
  }
});
test('invalid destinations, wrapped edges, blocked cells and repeated visits never mutate a run',()=>{
  const run=new Run(atlas[0]);
  assert.deepEqual(run.moves,[6,9]);
  const before=run.snapshot();
  for (const bad of [-1,0,1,2,3,5,7,8,10,11,12,6.01,NaN,undefined,'6',null]) {
    assert.equal(run.move(bad),false);
    assert.deepEqual(run.snapshot(),before);
  }
  assert.ok(run.move(6));
  assert.equal(run.move(0),false);
  assert.equal(run.undo(2),false);
  assert.equal(run.undo(-1),false);
  assert.equal(run.undo(.5),false);
  assert.ok(run.undo());
  complete(run);
  assert.equal(run.stars,2);
  const blocked=new Run(atlas[1]);
  assert.ok(blocked.move(10));
  assert.equal(blocked.move(3),false);
});
test('both branching first moves of the five-jump beginner puzzle win',()=>{
  for (const coords of ['A2 C3 D1 B2 D3','D3 B2 D1 C3 A2']) {
    const run=new Run(quick[0]);
    follow(run,coords);
    assert.equal(run.status,'won');
  }
});
test('same board distinguishes open from closed; full coverage alone can fail',()=>{
  const open=new Run(atlas[1]),closed=new Run(atlas[2]);
  for (const [game,other] of [[open,closed],[closed,open]]) {
    for (const i of other.map.route.slice(1)) assert.ok(game.move(i));
    assert.equal(game.remaining,0);
    assert.equal(game.status,'wrong');
    assert.equal(game.stars,0);
    assert.ok(game.undo());
    assert.equal(game.status,'play');
    assert.equal(game.hint().back>0,true);
  }
});
test('stuck, undo, sound retreat advice and clean restart at fixed prefix',()=>{
  const run=new Run(quick[1]),start=run.snapshot();
  follow(run,'C3 D1 B2 A4');
  assert.equal(run.status,'stuck');
  assert.equal(run.hint(),null);
  assert.ok(run.undo());
  const tip=run.hint();
  assert.equal(tip.limited,false);
  assert.equal(tip.back,1);
  assert.ok(run.undo(tip.back));
  assert.equal(label(run.map,run.hint().next),'E3');
  follow(run,'E3 C4 B2 A4');
  assert.equal(run.stars,1);
  run.reset();
  assert.deepEqual(run.snapshot(),start);
  assert.equal(run.undo(),false);
});
test('hints solve every map through save/reload at each step',()=>{
  for (const m of all) {
    let run=new Run(m);
    while (run.status==='play') {
      const {next,exits}=run.hint();
      assert.ok(run.move(next));
      assert.equal(exits,run.moves.length);
      run=new Run(m,JSON.parse(JSON.stringify(run.snapshot())));
    }
    assert.equal(run.status,'won',m.name);
    assert.equal(run.stars,1);
  }
});
test('solver finds alternate routes and distinguishes search limit from impossibility',()=>{
  const run=new Run(quick[0]);
  follow(run,'D3');
  const {next}=run.hint();
  assert.equal(label(run.map,next),'B2');
  assert.deepEqual(run.hint(0),{next,exits:1});
  const other=new Run(quick[0]);
  follow(other,'D3');
  assert.deepEqual(other.hint(0),{limited:true,back:1});
  const large=atlas.at(-1);
  const result=search(large,[large.route[0]],12000);
  assert.ok(result.route);
  const alternate=new Run(large,{path:result.route,tips:0,undos:0});
  assert.equal(alternate.status,'won');
});
test('enumerate every short ending and compare search to actual reachability',()=>{
  let wins=0,wrong=0,stuck=0;
  for (const m of quick) {
    const run=new Run(m);
    function enumerate() {
      if (run.status!=='play') {
        if (run.status==='won') wins++;
        if (run.status==='wrong') wrong++;
        if (run.status==='stuck') stuck++;
        return run.status==='won';
      }
      let possible=false;
      for (const i of run.moves) {
        run.move(i);
        if (enumerate()) possible=true;
        run.undo();
      }
      const result=search(m,run.path,1000);
      assert.equal(result.limited,false);
      assert.equal(!!result.route,possible,m.id);
      return possible;
    }
    assert.ok(enumerate());
  }
  assert.ok(wins>8 && wrong>0 && stuck>0);
});
test('independent saves survive switch, best stars never decrease, won slot clears',()=>{
  const store=memory(),book=openBook(()=>store);
  const a=new Run(atlas[19]),q=new Run(quick[0]);
  assert.ok(a.move(a.hint().next));
  book.save(a);
  q.move(4);
  book.save(q);
  assert.deepEqual([...store.data.keys()],['knight.v1']);
  let saved=openBook(()=>store).state;
  assert.equal(saved.last,'q0');
  assert.deepEqual(saved.runs.a19,a.snapshot());
  assert.deepEqual(saved.runs.q0,q.snapshot());
  complete(q);
  book.save(q);
  q.reset();
  q.hint();
  complete(q);
  book.save(q);
  saved=openBook(()=>store).state;
  assert.equal(saved.stars.q0,3);
  assert.equal(saved.last,'a19');
  assert.equal(saved.quick,1);
  assert.equal(saved.runs.q0,undefined);
  assert.deepEqual(new Run(a.map,saved.runs.a19).snapshot(),a.snapshot());
});
test('malformed, altered or illegal slots rejected in isolation',()=>{
  for (const raw of ['{', 'null','[]','42','x'.repeat(65000)]) assert.equal(restore(raw).damaged,true);
  const valid=new Run(quick[1]).snapshot();
  for (const bad of [{path:[]},{path:[6]},{path:[0,7]},{path:[0,6,0]},{path:[0,'6']},{tips:-1},{undos:1.25},{path:null}]) {
    const save={...new Run(atlas[0]).snapshot(),...bad};
    const data=restore(JSON.stringify({runs:{a0:save,q1:valid},last:'a0',quick:12,stars:{a0:4,q1:2}}));
    assert.equal(data.damaged,true);
    assert.deepEqual(data.runs,{q1:valid});
    assert.deepEqual(data.stars,{q1:2});
    assert.equal(data.last,null);
    assert.equal(data.quick,0);
  }
  const altered=new Run(quick[0]).snapshot();
  altered.path[0]=9;
  assert.throws(()=>new Run(quick[0],altered));
});
test('blocked access and quota errors retain current session progress',()=>{
  const denied=()=>{throw Error('denied')};
  for (const getStorage of [denied,()=>({getItem:()=>null,setItem:denied})]) {
    const book=openBook(getStorage);
    const run=new Run(atlas[0]);
    run.move(6);
    book.save(run);
    assert.match(book.warning,/写入失败/);
    assert.deepEqual(book.state.runs.a0,run.snapshot());
    run.reset();
    book.save(run);
    assert.deepEqual(book.state.runs.a0.path,[0]);
  }
});

// A pure Node contract check. No document, renderer, network or service is launched.
test('page controller boots, reports activity, pauses without a modal and completes a round',()=>{
  const vm=require('node:vm');
  const nodes=new Map(),events={},activity=[],storage=memory();
  class Stub {
    constructor() {
      this.dataset={};
      this.children=[];
      this.classList={toggle(){},remove(){},add(){}};
      this.style={setProperty(){}};
      this.offsetWidth=400;
      this.offsetHeight=80;
      this.clientWidth=1920;
      this.lastElementChild={offsetWidth:400};
    }
    setAttribute(){}
    querySelector(selector){return selector==='small'?new Stub():null}
    append(...items){this.children.push(...items)}
    replaceChildren(...items){this.children=items}
    addEventListener(type,fn){this[type]=fn}
    showModal(){this.open=true}
    close(){this.open=false}
  }
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  for (const [,id] of html.matchAll(/ id="([^"]+)"/g)) nodes.set(id,new Stub());
  const get=id=>nodes.get(id);
  const document={
    documentElement:new Stub(),hidden:false,hasFocus:()=>true,
    getElementById:get,createElement:()=>new Stub(),createElementNS:()=>new Stub(),
    addEventListener(type,fn){events[type]=fn},
    querySelector(selector){return selector==='header'?new Stub():null}
  };
  const window={
    ArcadeSolo:{active:value=>activity.push(value)}, Knight:require(path.join(root,'engine.js')),
    localStorage:storage,innerHeight:1080,scrollTo(){},addEventListener(type,fn){events[type]=fn}
  };
  let timer;
  vm.runInNewContext(fs.readFileSync(path.join(root,'game.js'),'utf8'),{
    window,document,Image:Stub,matchMedia:()=>({matches:false}),
    setTimeout:fn=>{timer=fn},clearTimeout:()=>{timer=null}
  });
  assert.equal(activity.at(-1),false);
  get('quick').onclick();
  assert.equal(activity.at(-1),true);
  assert.equal(get('count').textContent,'7 / 12');
  for (const event of ['arcade-pause','blur','visibilitychange']) {
    document.hidden=event==='visibilitychange';
    events[event]();
    assert.equal(activity.at(-1),false);
    assert.equal(get('rest').hidden,false);
    assert.ok(!get('panel').open);
    document.hidden=false;
    events.visibilitychange();
    assert.equal(activity.at(-1),false);
    get('continue').onclick();
    assert.equal(activity.at(-1),true);
  }
  get('hint').onclick();
  assert.match(get('notice').textContent,/A2/);
  const click=i=>get('board').click({target:{closest:()=>get('board').children[i]},detail:1});
  click(4);
  get('undo').onclick();
  for (const i of [4,10,3,5,11]) click(i);
  assert.equal(activity.at(-1),false);
  timer();
  assert.equal(get('paneltitle').textContent,'巡游完成');
  assert.equal(get('panel').open,true);
  assert.equal(openBook(()=>storage).state.stars.q0,1);
  get('actions').children[0].onclick();
  assert.equal(get('name').textContent,'岔路');
  assert.equal(activity.at(-1),true);
  get('pick').onclick();
  assert.equal(activity.at(-1),false);
  get('switchbook').onclick();
  assert.equal(get('cards').children.length,20);
  get('cards').children[19].onclick();
  assert.equal(get('count').textContent,'1 / 64');
  click(10);
  get('restart').onclick();
  assert.equal(activity.at(-1),false);
  get('actions').children[1].onclick();
  assert.equal(get('count').textContent,'1 / 64');
  assert.equal(activity.at(-1),true);
});
