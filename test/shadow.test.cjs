'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../release/public/shadow');
const E=require(path.join(dir,'engine.js'));
const G=require(path.join(dir,'guide.js'));
const source=f=>fs.readFileSync(path.join(dir,f),'utf8');
const runPath=(r,steps)=>{
  for(const a of steps)assert.equal(E.play(r,a==='c'?91:Number(a)),true,'move '+a+' at '+r.s.turn+' in '+E.maps[r.s.id].name);
  return r;
};
// Reach a night room via valid choices, including the preceding kit budget.
function room(id,silent=false){
  for(let stage=1;stage<4;stage++){
    const book=E.books.findIndex(b=>b.stages[stage].includes(id));
    if(book===-1)continue;
    const r=E.commission(book);
    for(let k=1;k<=stage;k++){
      runPath(r,G.reference(r.s));
      const dest=k===stage?id:E.itinerary(r.s)[k][0],kit=k===stage?(silent?2:0):[1,3][k-1];
      assert(E.advance(r,dest,kit));
    }
    return r;
  }
  assert.fail('unreachable gallery '+id);
}
function contractRun(r){
  const ref=G.reference(r.s);
  for(const a of ref){
    assert.deepEqual(G.hint(r),{a:Number(a),exact:true});
    runPath(r,a);
    const actors=[r.s.p,...r.s.guards.map(g=>g.p)];
    assert.equal(new Set(actors).size,actors.length);
    for(const p of actors)assert(E.valid(p)&&!E.wall(r.s,p));
  }
  assert.equal(r.s.status,'win');
  assert(r.s.seal&&r.s.loot&&E.contract(r.s));
  assert.equal(r.s.spent,0);
  assert.equal(E.play(r,4),false);
  assert.deepEqual(E.restore(E.serialize(r)),r);
}
for(const [i,m] of E.maps.entries()){
  test(m.name+' · topology and tool-free full-contract solution',()=>{
    assert.equal(m.grid.length,81);
    for(const sym of 'SET*')assert.equal(m.grid.split(sym).length,2);
    for(const {path:route} of m.routes){
      route.forEach((p,j)=>assert(E.near(p,route[(j+1)%route.length])));
    }
    assert.equal(new Set(m.routes.map(g=>g.path[g.initial])).size,m.routes.length);
    const letter=E.letter({book:0,id:i});
    assert.equal(m.grid[letter],'.');
    assert(!m.routes.some(g=>g.path.includes(letter)));
    if(i<E.shortCount)contractRun(E.create('short',i));
    else assert(!E.create('short',i));
    for(const silent of [false,true]){
      const r=room(i,silent);
      contractRun(r);
      E.restart(r);
      for(const step of G.reference(r.s,true)){
        const a=step==='c'?91:+step;
        assert.deepEqual(G.hint(r,true),{a,exact:true});
        const prev=r.s;
        runPath(r,[a]);
        if(a===91){
          assert.equal(prev.p,letter);
          assert.equal(E.radius({...r.s,dark:0,turn:0}),E.radius({...r.s,dark:0,turn:0,mail:false})+1);
          assert(!E.play(r,91));
        }
      }
      assert(r.s.mail&&r.s.status==='win'&&!r.s.spent);
      assert.deepEqual(E.restore(E.serialize(r)).s,r.s);
    }
  });
}
test('tour routes, silent alternate solutions, carry, unique kit and final score',()=>{
  for(let branch=0;branch<2;branch++)for(let glove=1;glove<=3;glove++){
    let r=E.create('tour');
    contractRun(r);
    for(let i=1;i<=3;i++){
      assert(!E.advance(r,0,0));
      const kit=i===glove?2:i===3?3:i-1;
      const prev=r.s,id=E.stages[i][branch];
      for(const used of prev.used)assert(!E.advance(r,id,used));
      assert(E.advance(r,id,kit));
      assert.equal(r.s.max,kit===3?6:4);
      assert.equal(r.s.total,prev.total+E.score(prev));
      assert.equal(r.s.heat,0);
      assert(!E.undo(r));
      const base=E.serialize(r);
      runPath(r,'4');E.restart(r);assert.equal(E.serialize(r),base);
      contractRun(r);
      r=E.restore(E.serialize(r));
    }
    assert(!E.advance(r,0,0));assert(r.s.total>2500);
  }
});
test('alternate opening with paper crane changes facing and carries inventory',()=>{
  const r=E.create('tour'),route=G.reference(r.s);
  const prev=r.s;
  runPath(r,[64]);
  assert.equal(prev.lures,2);assert.equal(r.s.lures,1);
  assert.equal(r.s.noise.r,6);
  assert.equal(r.s.guards[0].p,prev.guards[0].p);
  assert.equal(r.s.guards[0].hold,1);
  assert.notEqual(r.s.guards[0].d,prev.guards[0].d);
  assert.equal(G.hint(r).exact,false);
  runPath(r,route);
  assert.equal(r.s.status,'win');
  assert(E.advance(r,1,1));assert.equal(r.s.lures,1);assert.equal(r.s.inks,2);
  assert.deepEqual(E.restore(E.serialize(r)),r);
});
test('doors take an extra beat, walls block light; hiding cools down',()=>{
  const r=runPath(E.create(),'0011');
  assert(E.hidden(r.s));assert(r.s.seal);
  assert.equal(E.act({...r.s,heat:2},4).heat,1);
  runPath(r,'000002');assert.equal(r.s.p,20);
  const guard={p:20,d:1};
  assert(!E.field(r.s,guard).includes(22));
  assert(E.wall(r.s,21));runPath(r,'1');
  assert.equal(r.s.p,20);assert.equal(r.s.noise.r,2);
  assert(!E.wall(r.s,21));assert(E.field(r.s,guard).includes(22));
  runPath(r,'1');assert.equal(r.s.p,21);
  assert(E.undo(r));assert(E.undo(r));assert(E.wall(r.s,21));
});
test('blackout lasts three beats including activation; eclipse is cyclic',()=>{
  const r=runPath(E.create(),'5');
  assert.equal(r.s.dark,2);assert.equal(r.s.inks,0);assert.equal(E.radius(r.s),1);
  assert(!E.play(r,5));runPath(r,'4');assert.equal(E.radius(r.s),1);
  runPath(r,'4');assert.equal(E.radius(r.s),3);
  const eclipse=runPath(E.create('short',2),'4444');
  assert(E.eclipse(eclipse.s));runPath(eclipse,'44');assert(!E.eclipse(eclipse.s));
});
test('alarm can be survived; contact, time and undo from loss',()=>{
  const escape=E.create('short',2);
  contractRun(escape);assert(escape.trail.some(s=>s.heat>=2&&s.heat<s.max));
  const r=runPath(E.create(),'00110000111');
  assert.equal(r.s.hit,2);assert.equal(r.s.status,'caught');assert.equal(E.score(r.s),0);
  const resumed=E.restore(E.serialize(r));
  assert(E.undo(resumed));assert.equal(resumed.s.heat,2);assert.equal(E.radius(resumed.s),4);
  E.restart(resumed);assert.deepEqual(resumed,E.create());
  runPath(resumed,'4'.repeat(32));assert.equal(resumed.s.status,'late');
  const last=runPath(E.create(),G.reference(E.start()).slice(0,-1));
  assert.equal(E.act({...last.s,turn:31},2).status,'win');
  assert.equal(E.act({...last.s,loot:false},2).status,'play');
});
test('reject illegal input, boundary wrap and hostile or broken save data',()=>{
  const r=E.create(),base=E.serialize(r);
  for(const a of [2,3,-1,null,{},'0',1.2,NaN,9,10,82,91,Infinity,99999])assert(!E.play(r,a));
  assert.equal(E.step(8,1),-1);assert.equal(E.step(9,3),-1);
  assert.equal(base,E.serialize(r));
  const data=legs=>JSON.stringify({v:1,mode:'tour',legs});
  for(const bad of [null,'','{','null','[]','X'.repeat(5000),data([]),
    data([{id:1,actions:[],kit:-1}]),data([{id:0,actions:['1'],kit:-1}]),
    data([{id:0,actions:Array(33).fill(4),kit:-1}]),
    data([{id:0,kit:-1,actions:[]},{id:2,kit:0,actions:[]}])])assert.equal(E.restore(bad),null);
  assert.equal(E.create('tour',1),null);
  assert.equal(E.create('unknown'),null);
});
test('local assets, CSP-compatible scripts and integration tags',()=>{
  const page=source('index.html');
  assert.match(page,/<title>月影潜行<\/title>/);
  assert.match(page,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.match(page,/href="\/"/);
  assert.doesNotMatch(page,/\son\w+=|<script(?! defer src=)|<style|https?:/i);
  for(const file of fs.readdirSync(dir)){
    assert.match(file,/^[a-z]+\.(?:svg|js|css|html)$/);
    if(file.endsWith('.js')){
      new vm.Script(source(file));
      assert.doesNotMatch(source(file),/fetch\(|WebSocket|XMLHttpRequest|https?:\/\//i);
    }
  }
  assert.match(source('cover.svg'),/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(source('cover.svg'),/<text|<script|<image/);
});

// Pure Node stubs. No server, browser, storage, network, or actual screen.
function sandbox(deny=false,keys=new Map()){
  const stub=()=>{},events={},listeners={},states=[];
  const verify=(...values)=>{if(values.some(v=>typeof v==='number'&&!Number.isFinite(v)))throw Error('non-finite canvas coordinate')};
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop:stub})},{get:(obj,k)=>obj[k]??verify});
  const canvas={clientWidth:1080,width:1080,height:706,getContext:()=>ctx,
    getBoundingClientRect:()=>({width:1080,height:706,left:0,top:0}),
    addEventListener:(k,f)=>events[k]=f};
  const element=()=>({
    dataset:{},children:[],classList:{toggle:stub},attributes:{},setAttribute(k,v){this.attributes[k]=String(v)},addEventListener:stub,
    get innerHTML(){return this.html??this.textContent??''},
    set innerHTML(value){
      this.html=value;
      for(const [,id] of value.matchAll(/id="(\w+)"/g))els['#'+id]=element();
    },
    append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},
    showModal(){this.open=true},close(){this.open=false}
  });
  const els={canvas};
  for(const [,id] of source('index.html').matchAll(/id="(\w+)"/g))els['#'+id]=element();
  const controls=Array.from({length:6},(_,id)=>({...element(),dataset:{a:String(id)}}));
  const query=k=>{
    if(k.startsWith('dialog['))return null;
    assert(els[k],'missing '+k);
    return els[k];
  };
  const document={querySelector:query,querySelectorAll:k=>k==='[data-a]'?controls:query(k.split(' ')[0]).children,
    createElement:element,addEventListener:(k,f)=>listeners[k]=f};
  const window={ArcadeSolo:{active:v=>states.push(v)},addEventListener:(k,f)=>listeners[k]=f};
  const localStorage={
    getItem(k){if(deny)throw Error('disabled');return keys.get(k)??null},
    setItem(k,v){if(deny)throw Error('disabled');assert.match(k,/^shadow\./);keys.set(k,v)}
  };
  const scope=vm.createContext({window,document,localStorage,matchMedia:()=>({matches:true}),cancelAnimationFrame:stub});
  for(const f of ['engine.js','guide.js','art.js','game.js'])vm.runInContext(source(f),scope,{filename:f});
  const press=(code,excluded=false)=>listeners.keydown({code,target:{closest:()=>excluded},preventDefault:stub});
  return {query,press,states,keys,events,listeners,canvas,scope,controls,document};
}
test('logical board hit mapping on all tiles, draw all fourteen rooms',()=>{
  const {canvas,scope}=sandbox(),art=vm.runInContext('ShadowArt',scope)(canvas,E);
  for(let i=0;i<81;i++)assert.equal(art.hit({clientX:540+56*(E.x(i)-E.y(i)),clientY:127+31*(E.x(i)+E.y(i))}),i);
  assert.equal(art.hit({clientX:0,clientY:0}),-1);
  for(const i of E.maps.keys()){
    const s=room(i).s;
    assert.match(art.plan(E.maps[i],E.letter(s)),/<svg.*polyline/);
    art.draw(E.act(s,5),{from:s,forecast:true,hover:12,aim:true,progress:.4});
    art.draw(s,{hover:E.step(s.p,0),aim:true});
    art.draw(E.act(s,4),{trail:[s]});
    art.draw({...s,mail:true,smoke:1,rank:1,relic:0,charges:1},{jump:true,hover:E.stepTarget(s,6)});
  }
});
test('Node event wiring: menu, turn input, chat exclusion, pause, resume and results',()=>{
  const {query,press,states,keys,listeners,events}=sandbox();
  assert.equal(states.at(-1),false);
  query('#quick').onclick();assert.equal(states.at(-1),true);
  const current=()=>E.restore(keys.get('shadow.short')).s;
  press('KeyB');press('KeyW',true);assert.equal(current().turn,0);
  press('KeyW');assert.equal(current().p,63);
  events.click({clientX:204,clientY:313});assert.equal(current().p,54);
  press('KeyD');press('KeyD');assert(E.hidden(current()));
  press('KeyH');assert.match(query('#inspect').textContent,/金印契约/);
  for(const key of ['blur','arcade-pause']){
    listeners[key]();assert.equal(states.at(-1),false);
    press('KeyD');assert.equal(current().turn,4);
    query('#buttons').children[0].onclick();assert.equal(states.at(-1),true);
  }
  for(const a of G.reference(current()).slice(4))press(['KeyW','KeyD','KeyS','KeyA','Space'][a]);
  assert.equal(states.at(-1),false);assert.equal(current().status,'win');
  assert.equal(query('#heading').textContent,'携宝撤离');
  query('#buttons').children.at(-1).onclick();query('#long').onclick();
  press('KeyQ');events.click({clientX:204,clientY:313});
  assert.equal(E.restore(keys.get('shadow.tour')).s.lures,1);
  assert.equal(current().status,'win');
  press('Escape');query('#buttons').children.at(-1).onclick();
  query('#continues').children[0].onclick();
  assert.equal(states.at(-1),true);
  press('KeyZ');assert.equal(E.restore(keys.get('shadow.tour')).s.turn,0);
});
test('denied storage still allows playing and undo',()=>{
  const {press,query}=sandbox(true);
  query('#long').onclick();
  press('KeyW');assert.match(query('#turn').textContent,/31/);
  press('KeyZ');assert.match(query('#turn').textContent,/32/);
  assert.match(query('#storage').textContent,/不可用/);
});
test('detour from alarm actually reaches the exit and leaves the original intact',()=>{
  const r=runPath(E.create(),'0011000011'),before=E.serialize(r);
  assert.equal(r.s.heat,2);
  const advice=G.hint(r);
  assert.equal(E.serialize(r),before);
  assert(advice.plan?.length);
  assert.equal(advice.a,advice.plan[0]);
  runPath(r,advice.plan);
  assert.equal(r.s.status,'win');
});
test('chat pause keeps focus out of the modal and disables input until resume',()=>{
  const {query,document,press,listeners,states,keys}=sandbox();
  query('#quick').onclick();document.activeElement={id:'arcade-chat'};
  listeners['arcade-pause']();assert.equal(states.at(-1),false);
  assert(!query('#panel').open);assert(query('#play').inert);
  press('KeyW');assert.equal(E.restore(keys.get('shadow.short')).s.turn,0);
  document.activeElement=null;query('#pause').onclick();
  assert.equal(states.at(-1),true);assert(!query('#play').inert);
});

test('numbered commissions have 64 distinct itineraries and every addendum can be satisfied',()=>{
  const paths=new Set();
  for(const [id,book] of E.books.entries()){
    assert.equal(book.stages.length,4);
    const choices=book.stages.flat();
    assert.equal(new Set(choices).size,7);
    let eligible=false;
    for(let mask=0;mask<8;mask++){
      const route=book.stages.map((pair,i)=>pair[i?(mask>>(i-1))&1:0]);
      paths.add(route.join('-'));
      // Only two complete playthroughs per book are needed to cover every edge choice.
      if(mask!==0&&mask!==7)continue;
      const r=E.commission(id);
      for(const [level,venue] of route.entries()){
        if(level)assert(E.advance(r,venue,[0,1,3][level-1]));
        const actions=[...G.reference(r.s,id===7)];
        if(id===3&&[10,12,3].includes(venue))actions.unshift(venue===10?41:venue===12?70:65);
        if(id===3&&venue===9)actions.splice(29,0,14);
        runPath(r,actions);
        assert.equal(r.s.status,'win');
      }
      const p=E.progress(r.s);
      assert.equal(p.rows.length,4);
      assert.equal(p.bonus,70*E.seals(r.s)+(p.done?600:0));
      assert.equal(!!(p.stamps&2),p.done);
      assert.equal(!!(p.stamps&8),id===7);
      assert.deepEqual(E.restore(E.serialize(r)).s,r.s);
      if(p.done)eligible=true;
    }
    assert(eligible,book.name);
  }
  assert.equal(paths.size,64);
});
test('gold seals buy one bound relic, recharge across halls, and can instead be kept',()=>{
  const r=E.commission(1);
  runPath(r,G.reference(r.s));
  const saved=E.serialize(r);
  for(const item of [0,1,2]){
    const v=E.restore(saved);
    assert(!E.advance(v,0,2,item));
    assert(E.advance(v,2,1,item));
    assert.equal(v.s.rank,1);assert.equal(v.s.charges,1);
    assert.equal(v.s.bank,0);assert.equal(v.s.relic,item);
    assert(E.play(v,item===0?6:92));
    assert.equal(v.s.charges,0);
    assert(!E.play(v,item===0?6:92));
    assert.deepEqual(E.restore(E.serialize(v)).s,v.s);
    E.restart(v);assert.equal(v.s.charges,1);
    runPath(v,G.reference(v.s));
    assert(!E.advance(v,10,3,(item+1)%3));
    assert(E.advance(v,10,3,item));assert.equal(v.s.charges,2);
    runPath(v,G.reference(v.s));assert(!E.canForge(v.s,item));
    assert(E.advance(v,12,0));assert.equal(v.s.charges,2);
    runPath(v,G.reference(v.s));
    assert.equal(E.progress(v.s).points,2);
    assert.equal(E.progress(v.s).bonus,140);
  }
  for(const [id,kit] of [[2,1],[10,3],[12,0]]){
    assert(E.advance(r,id,kit));runPath(r,G.reference(r.s));
  }
  assert.equal(E.progress(r.s).points,4);
  assert.equal(E.progress(r.s).bonus,880);
  assert.equal(E.progress(r.s).stamps,7);
});
test('smoke is temporary, leap skips a guard but never a wall, reverse changes the patrol',()=>{
  const s=room(0).s,boots={...s,relic:0,rank:1,charges:1};
  assert.equal(E.act(boots,6).p,54);
  assert.equal(E.act({...boots,p:63},7),null);
  assert.equal(E.act({...boots,p:19},7),null);
  const skip=E.act({...boots,p:37},7);
  assert.equal(skip.p,39);
  const smoke=E.act({...boots,relic:1,heat:2},92);
  assert.equal(smoke.heat,1);assert(E.hidden(smoke));assert.equal(smoke.smoke,2);
  assert(!E.hidden(E.act(E.act(smoke,4),4)));
  const back=E.act({...boots,relic:2},92);
  assert(back.reverse);assert.equal(back.guards[0].p,s.guards[0].p);
  assert.equal(E.act(back,4).guards[0].p,37);
  assert.equal(E.act(s,4).guards[0].p,39);
  const contact=E.act({...boots,p:39,relic:1},92);
  assert.equal(contact.hit,2);
});
test('night room clock, mirrors, flowers, waltz, showers and tide follow visible beat rules',()=>{
  const bell=room(7).s;
  assert.deepEqual(E.act({...bell,turn:3},4).guards,bell.guards);
  const glass=room(8).s;
  const across=E.act({...glass,p:74},1);
  assert.equal(across.p,6);assert(across.cross);
  const garden=room(9).s;
  const first=E.act({...garden,p:18,heat:1},1);
  assert.equal(first.dark,1);assert.equal(first.heat,0);
  assert(!E.freshBloom(first,19));
  const waltz=room(10);
  runPath(waltz,G.reference(waltz.s));
  assert(waltz.s.reverse);assert(!waltz.trail[waltz.s.lootTurn-1].reverse);
  const rain=room(11).s;
  assert.equal(E.act({...rain,p:38,turn:2},1).noise,null);
  assert.equal(E.act({...rain,p:38,turn:1},1).noise.r,2);
  assert.equal(E.act({...rain,turn:2},11).noise.r,6);
  const surf=room(13).s;
  assert.equal(E.act({...surf,loot:true,turn:2},4).noise.r,3);
  assert.equal(E.act({...surf,loot:false,turn:2},4).noise,null);
});
test('v1 stays replayable while v2 rejects forged actions, unavailable spending and swapped routes',()=>{
  const classic=E.create('tour');
  runPath(classic,'0011');assert.equal(classic.log.v,1);
  assert.deepEqual(E.restore(E.serialize(classic)),classic);
  assert(!E.play(classic,91));assert(!E.play(classic,92));assert(!E.play(classic,6));
  for(const val of [null,-1,'0',8,2.5,NaN])assert.equal(E.commission(val),null);
  const r=E.commission(0);runPath(r,G.reference(r.s));
  assert(E.advance(r,1,0,1));assert(E.play(r,92));
  for(const corrupt of [x=>x.mode='short',x=>x.book=7,x=>x.legs[0].forge=0,
    x=>delete x.legs[1].forge,x=>x.legs[1].kit='1',x=>x.legs[1].forge=3,
    x=>x.legs[1].id=4,x=>x.legs[1].actions=[92,92],x=>x.legs[1].actions=[91]]){
    const log=JSON.parse(E.serialize(r));corrupt(log);
    assert.equal(E.restore(JSON.stringify(log)),null);
  }
  const missing=E.commission(1);runPath(missing,G.reference(missing.s,true));
  assert(!missing.s.seal);assert(!E.advance(missing,2,1,0));
});
test('Node controls: dossier index, sealed letter, branch preview, forge selection and v2 resume',()=>{
  const {query,press,keys,states}=sandbox();
  query('#archive').onclick();assert.equal(query('#index').children.length,8);
  query('#index').children[3].onclick();assert.equal(query('#heading').textContent,E.books[3].name);
  query('#index').children[0].onclick();query('#buttons').children[0].onclick();
  assert.equal(states.at(-1),true);
  const current=()=>E.restore(keys.get('shadow.tour')).s;
  press('KeyC');assert.match(query('#inspect').textContent,/密函路线/);
  for(const a of G.reference(current(),true))press(a==='c'?'KeyC':['KeyW','KeyD','KeyS','KeyA','Space'][a]);
  assert(current().mail);assert.equal(current().status,'win');
  query('#buttons').children[0].onclick();
  assert.equal(query('#maps').children.length,2);
  query('#maps').children[1].onclick();query('#kits').children[2].onclick();
  query('#forge').children[2].onclick();
  assert.match(query('#trade').textContent,/烟晶盒/);
  query('#buttons').children[0].onclick();
  assert.equal(current().id,8);assert.equal(current().relic,1);assert.equal(current().kit,2);
  press('KeyR');assert.equal(current().smoke,2);
  const reload=sandbox(false,keys);
  reload.query('#continues').children[0].onclick();
  assert.equal(reload.query('#turn').textContent,query('#turn').textContent);
  reload.press('KeyZ');assert.equal(current().charges,1);
  reload.query('#brief').onclick();assert(!reload.states.at(-1));
  reload.query('#buttons').children[0].onclick();assert(reload.states.at(-1));
});
