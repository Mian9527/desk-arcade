'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const folder=path.resolve(__dirname,'../release/public/tangram');
const T=require(path.join(folder,'engine.js'));

function complete(g){
  for(let i=0;i<7&&!T.judge(g).done;i++){
    const h=T.hint(g,i);
    assert.ok(h);
    g.hints++;
    assert.ok(T.change(g,h.id,h.p));
  }
  assert.ok(T.judge(g).done);
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
test('seven traditional pieces preserve area at 45 degree intervals and flip only the skew piece',()=>{
  const g=T.create('single');
  for(let i=0;i<7;i++)for(let r=0;r<8;r++){
    const p={...g.pieces[i],r,on:true,f:false};
    near(T.signed(T.polygon(i,p)),T.area[i]);
    const f={...p,f:true};
    assert.equal(T.change(g,i,f),i===4);
    if(i===4){
      near(T.signed(T.polygon(i,f)),1);
      assert.ok(T.signed(T.intersect(T.polygon(i,f),T.polygon(i,p)))<.9);
    }
  }
});
test('every template and transformed route is connected and tileable by snapping from a near miss',()=>{
  assert.equal(T.catalog.length,20);
  for(let i=0;i<20;i++)for(const route of [false,true]){
    const solution=T.plan(i,route),target=T.polygons(solution);
    const g=T.create('single',i);
    assert.ok(T.connected(target));
    const outline=T.outline(target);
    near(outline.reduce((n,[[x,y],[u,v]])=>n+(x*v-y*u)/2,0),8);
    solution.forEach((p,id)=>{
      const dropped=T.snap(g.pieces,id,{...p,x:p.x+.11,y:p.y+.10},target);
      near(dropped.x,p.x);near(dropped.y,p.y);T.change(g,id,dropped);
    });
    assert.ok(T.evaluate(g.pieces,target).done);
  }
});
test('non-reference dissection of the diamond is accepted without fitting the hint',()=>{
  const g=T.create('single',14);
  g.pieces=g.answer.map(p=>({...p,x:-p.y,y:p.x,r:(p.r+2)%8}));
  assert.ok(T.hint(g,3));
  const j=T.judge(g);
  assert.equal(j.done,true);near(j.cover,1);
  g.pieces[3].x+=.006;
  assert.equal(T.judge(g).done,false);
});
test('coverage counts coincident fragments just once and never accepts off-board paper',()=>{
  const g=T.create('single',18);
  for(const id of [0,1,5])g.pieces[id]={...g.answer[0],x:-2+T.shapes[id][1][0]/3,y:-1+T.shapes[id][1][0]/3};
  let e=T.judge(g);
  near(e.cover,.25);assert.deepEqual(e.overlap,[0,1,5]);assert.equal(e.done,false);
  g.pieces[2]={...g.answer[2],x:5};
  e=T.judge(g);assert.deepEqual(e.outside,[2]);assert.equal(T.finish(T.fresh(),g),false);
  assert.equal(T.change(g,3,{...g.answer[3],x:Infinity}),false);
});
test('quick round, free removal, undo redo, independent records and restart',()=>{
  const b=T.fresh(),g=T.create('quick');
  assert.equal(T.judge(g).count,4);
  assert.ok(T.change(g,5,{...g.pieces[5],on:false}));
  assert.ok(T.history(g));assert.ok(T.history(g,true));assert.ok(T.history(g));
  for(const i of [2,1,0])T.change(g,i,g.answer[i]);
  assert.ok(!T.history(g,true));assert.equal(T.judge(g).done,true);
  g.ms=12000;assert.ok(T.finish(b,g));assert.equal(b.records.quick.clean,true);
  const restart=T.create('quick');
  assert.equal(restart.moves,0);assert.equal(T.judge(restart).count,4);
  complete(restart);restart.ms=20000;T.finish(b,restart);
  assert.equal(b.records.quick.ms,12000);assert.equal(b.records.quick.moves,3);
  assert.equal(b.records.quick.clean,true);
});
test('album follows chosen order and preserves earned pieces across a save',()=>{
  let b=T.fresh();
  for(let ch=0;ch<4;ch++){
    const start=5*ch;
    assert.throws(()=>T.create('route',start+4,b));
    assert.throws(()=>T.create('route',start+5,b));
    for(const j of [3,1,0]){
      const g=T.create('route',start+j,b);
      assert.equal(T.judge(g).count,ch===0?1:0);
      complete(g);assert.ok(T.finish(b,g));
      b=T.restore(JSON.stringify(b));
    }
    const finale=T.create('route',start+4,b);
    assert.deepEqual(finale.pieces.map((p,i)=>p.on?i:null).filter(Number.isInteger),[4,5]);
    complete(finale);T.finish(b,finale);
    assert.ok(T.routeInfo(b,ch).done);
  }
  assert.ok(b.records['route-19']);
});
test('resume preserves physical transformations, hint counter and undo stack',()=>{
  const b=T.fresh(),g=T.create('single',8);
  T.change(g,4,{x:1.75,y:2.5,r:7,f:true,on:true});g.ms=42500;g.hints=2;
  T.saveSlot(b,g);
  const h=T.resume(T.restore(JSON.stringify(b)),'single');
  assert.deepEqual(h,g);assert.ok(T.history(h));assert.equal(h.pieces[4].on,false);
  complete(h);assert.ok(T.finish(b,h));assert.ok(!T.resume(b,'single'));
});
test('studio rejects disconnected works, new custom challenge can be replayed',()=>{
  const b=T.fresh(),g=T.create('studio');
  g.pieces=T.plan(4);g.pieces[3].x+=8;
  assert.ok(!T.finish(b,g));g.pieces=T.plan(4);
  assert.ok(T.judge(g).joined);assert.ok(T.finish(b,g));
  const copy=T.restore(JSON.stringify(b));
  const play=T.create('custom',0,copy);assert.equal(T.judge(play).count,0);
  complete(play);assert.ok(T.finish(copy,play));
  assert.deepEqual(b.gallery,copy.gallery);
});
test('bad storage and impossible values are discarded safely',()=>{
  for(const text of ['{','null','',JSON.stringify({gallery:[1],slots:{studio:{pieces:[null]}}})])assert.deepEqual(T.restore(text),T.fresh());
  const b=T.fresh();
  T.saveSlot(b,T.create('quick'));T.saveSlot(b,T.create('single'));
  b.slots.quick.pieces[0].x='0';b.slots.single.index=-1;
  b.records['route-99']={moves:2,ms:123,clean:true};
  assert.deepEqual(T.restore(JSON.stringify(b)),T.fresh());
  assert.throws(()=>T.create('single',20));
});
test('integration paths, shared hooks and local assets',()=>{
  const html=fs.readFileSync(path.join(folder,'index.html'),'utf8');
  assert.ok(html.includes('<title>七巧板</title>'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:\/\/(?!www\.w3\.org)/i);
  for(const [,file] of html.matchAll(/(?:src|href)="([^/"]+)"/g))assert.ok(fs.existsSync(path.join(folder,file)));
  const script=fs.readFileSync(path.join(folder,'game.js'),'utf8');
  for(const event of ['arcade-pause','visibilitychange','blur'])assert.ok(script.includes(event));
  for(const [,id] of script.matchAll(/\$\('([a-z]+)'\)/g))assert.ok(html.includes('id="'+id+'"'),id);
  assert.doesNotMatch(script,/fetch\(|new WebSocket|XMLHttpRequest/);
});

// In-memory event fixture only. Rendering, layout and hit testing belong to integration acceptance.
function controller(blocked=false){
  const html=fs.readFileSync(path.join(folder,'index.html'),'utf8');
  const vm=require('node:vm');
  const events=()=>({
    handlers:{},
    addEventListener(name,fn){this.handlers[name]=fn;},
    send(name,e={}){this.handlers[name](e);}
  });
  const node=()=>({...events(),dataset:{},style:{},children:[],setAttribute(){},setPointerCapture(){},
    getBoundingClientRect(){return {left:-350,right:350,top:-250,bottom:250};},
    showModal(){this.open=true;},close(){this.open=false;}});
  const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,node()]));
  nodes.tray.children=Array.from({length:7},node);
  nodes.field.contains=t=>t===nodes.field;
  nodes.field.getScreenCTM=()=>({inverse:()=>null});
  nodes.field.closest=()=>null;
  const buttons=Object.fromEntries([...html.matchAll(/data-act="([^"]+)"/g)].map(([,id])=>[id,node()]));
  const doc={...events(),getElementById:id=>nodes[id],querySelector:s=>buttons[s.split('"')[1]]||null};
  const active=[];
  const win={...events(),scrollTo(){},ArcadeSolo:{active:on=>active.push(on)}};
  const localStorage={
    getItem(){if(blocked)throw Error('restricted');return null;},
    setItem(k,v){if(blocked)throw Error('restricted');this.value=v;}
  };
  const context={window:win,document:doc,localStorage,performance,setInterval(){},Tangram:T,
    DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}};
  vm.runInNewContext(fs.readFileSync(path.join(folder,'game.js'),'utf8'),context);
  const click=(act,level)=>doc.send('click',{target:{closest:()=>({dataset:{act,level}})}});
  function drag(id,p){
    const pointer={pointerId:1,isPrimary:true,button:0,preventDefault(){},clientX:0,clientY:400,
      target:{closest:s=>s==='[data-tile]'?{dataset:{tile:String(id)}}:null}};
    nodes.play.send('pointerdown',pointer);
    const dest={...pointer,clientX:p.x*100,clientY:p.y*100};
    win.send('pointermove',dest);win.send('pointerup',dest);
  }
  context.requestAnimationFrame=fn=>{fn();return 1;};
  context.cancelAnimationFrame=()=>{};
  return {click,nodes,active,win,doc,localStorage,drag};
}
test('controller: drag from tray, pause on memo, resume and win via real event handlers',()=>{
  const {click,nodes,active,win,localStorage,drag}=controller();
  click('quick');
  assert.equal(active.at(-1),true);
  const solution=T.plan(0);
  drag(2,solution[2]);
  assert.equal(nodes.percent.textContent,'覆盖 50%');
  win.send('arcade-pause');assert.equal(active.at(-1),false);
  assert.ok(nodes.modal.open);click('close');
  assert.ok(active.at(-1));drag(0,solution[0]);drag(1,solution[1]);
  assert.match(nodes.paper.innerHTML,/拼好了/);
  assert.equal(active.at(-1),false);
  assert.ok(T.restore(localStorage.value).records.quick.clean);
  click('again');assert.equal(nodes.steps.textContent,'0 步');
  click('home');assert.ok(!active.at(-1));
});
test('controller: blocked storage, keyboard, album hints, interruption and studio',()=>{
  const {click,nodes,win,doc,active}=controller(true);
  click('route');assert.match(nodes.pages.innerHTML,/晨光小屋/);click(null,'0');
  assert.equal(nodes.storage.hidden,false);
  const press=code=>win.send('keydown',{target:{closest:()=>null},preventDefault(){},code});
  press('Digit5');press('KeyF');assert.match(nodes.chosen.textContent,/背面/);
  press('KeyZ');assert.match(nodes.chosen.textContent,/正面/);
  win.send('blur');assert.equal(active.at(-1),false);click('close');
  doc.hidden=true;doc.send('visibilitychange');assert.equal(active.at(-1),false);
  doc.hidden=false;click('close');
  for(let i=0;i<6;i++){click('hint');click('place');}
  assert.match(nodes.paper.innerHTML,/拼好了/);
  click('home');click('studio');click('newstudio');assert.equal(nodes.puzzle.textContent,'空白画纸');
});
