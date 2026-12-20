'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../release/public/tennis/engine.js');
const fs=require('node:fs');
const path=require('node:path');

function until(m,condition,inputs=[],max=700){
  for(let i=0;i<max;i++){
    if(condition(m))return;
    T.step(m,inputs);
  }
  assert.fail('未到达预期状态 '+m.phase+' '+m.points);
}
function settle(m){
  if(m.phase==='break')until(m,s=>s.phase==='serve');
}
function award(m,...winners){
  for(const i of winners){T.point(m,i,'测试');settle(m)}
}
test('按单打边界判定压线，发球必须落入斜角方格',()=>{
  for(const i of [0,1]){
    const s=i?1:-1;
    for(const sign of [1,-1]){
      assert.ok(T.inBox(sign,i,-sign*T.W,s*T.BOX));
      assert.ok(T.inBox(sign,i,0,s*T.BOX));
      assert.ok(!T.inBox(sign,i,sign*.01,s*T.BOX));
      assert.ok(!T.inBox(sign,i,-sign*3,s*(T.BOX+.01)));
      assert.ok(!T.inBox(sign,i,-sign*3,-s));
      assert.ok(T.inCourt(i,sign*T.W,s*T.D));
      assert.ok(!T.inCourt(i,sign*(T.W+.01),s*T.D));
      assert.ok(!T.inCourt(i,sign*T.W,s*(T.D+.01)));
    }
  }
});
test('一发出界仍为同侧，二发再错判双误，稳发覆盖整个摆动范围',()=>{
  const m=T.create('duo');
  for(let j=0;j<2;j++){
    until(m,s=>!T.serveAim(s).ok);
    T.step(m,[{hit:'drive'}]);
    until(m,s=>s.phase==='break');
    if(!j){
      assert.equal(m.faults,1);assert.deepEqual(m.points,[0,0]);
      settle(m);assert.equal(m.server,0);assert.equal(m.sign,1);
    }
  }
  assert.equal(m.events.at(-1).reason,'双误');
  assert.deepEqual(m.points,[0,1]);settle(m);
  assert.equal(m.faults,0);assert.equal(m.server,1);
  for(let j=0;j<350;j++){assert.ok(T.serveAim(m,true).ok);T.step(m)}
  T.step(m,[{},{hit:'drop'}]);
  until(m,s=>s.phase==='break');
  assert.deepEqual(m.points,[0,2]);
});
test('必须等发球弹地，连续挥拍可回击，短球、挑高、平击与截击有不同轨迹',()=>{
  const balls={};
  for(const kind of ['drop','lob','drive']){
    const m=T.create('duo',0,0,22);
    T.step(m,[{hit:'drive'}]);
    const inputs=[{y:-1,hit:'drive'},{x:1,hit:kind}];
    until(m,s=>s.ball.bounces===1,inputs);
    assert.equal(m.rally,1);
    until(m,s=>s.rally===2,inputs);
    balls[kind]={...m.ball};
    assert.ok(m.ball.tx>2);
    assert.equal(m.ball.kind,kind);
    if(kind==='drive'){
      until(m,s=>s.rally===3,inputs);
      assert.equal(m.ball.kind,'volley');
    }
  }
  assert.ok(balls.drop.ty<3&&balls.drive.ty>9);
  assert.ok(balls.lob.vz>balls.drive.vz);
});
test('同一拍发球在草地低弹快滑，红土高弹慢滑，硬地介于二者之间',()=>{
  const [grass,clay,hard]=T.courts.map((_,i)=>{
    const m=T.create('duo',i);
    T.step(m,[{hit:'drive'}]);until(m,s=>s.ball.bounces);
    return {v:Math.abs(m.ball.vy),h:m.ball.vz};
  });
  assert.ok(grass.h<hard.h&&hard.h<clay.h);
  assert.ok(grass.v>hard.v&&hard.v>clay.v);
});
test('触网和底线外判给接球者，接不到的好球二跳得分且不重复计分',()=>{
  for(const scenario of ['下网','出界','二跳']){
    const m=T.create('duo');
    T.step(m,[{hit:'drive'}]);
    m.ball.kind='drive';
    if(scenario==='下网')Object.assign(m.ball,{y:.01,z:.4,vy:-12});
    if(scenario==='出界')m.ball.ty=-T.D-.1;
    until(m,s=>s.phase==='break');
    assert.equal(m.events.at(-1).reason,scenario);
    const expected=scenario==='二跳'?[1,0]:[0,1];
    T.point(m,0,'重复');
    assert.deepEqual(m.points,expected);
  }
});
test('抢七首分后每两分换发，6 平后需净胜两分',()=>{
  const m=T.create('duo');
  const servers=[];
  for(let j=0;j<12;j++){
    servers.push(m.server);
    assert.equal(m.sign,(m.server? -1:1)*(j%2?-1:1));
    award(m,j%2);
  }
  assert.deepEqual(servers,[0,1,1,0,0,1,1,0,0,1,1,0]);
  assert.equal(T.situation(m),'平分');
  award(m,1);assert.equal(m.winner,null);assert.equal(T.situation(m),'赛点');
  award(m,0,0,0);assert.equal(m.winner,0);assert.equal(m.phase,'end');
  assert.deepEqual(m.points,[9,7]);award(m,1);assert.deepEqual(m.points,[9,7]);
});
test('短盘 40 平、占先、回平与破发，2 比 2 进入抢七决胜局',()=>{
  const m=T.create('set');
  award(m,0,1,0,1,0,1);
  assert.deepEqual(T.label(m),['40','40']);assert.equal(T.situation(m),'平分');
  award(m,1);assert.deepEqual(T.label(m),['—','占先']);assert.equal(T.situation(m),'破发点');
  award(m,0);assert.equal(T.situation(m),'平分');
  award(m,0,0);assert.deepEqual(m.games,[1,0]);assert.equal(m.server,1);
  for(const i of [1,0,1])award(m,i,i,i,i);
  assert.deepEqual(m.games,[2,2]);assert.ok(m.tie);assert.equal(m.server,0);
  award(m,1,1,1,1,1,1,1);
  assert.equal(m.winner,1);assert.deepEqual(m.games,[2,3]);
});
test('杯赛逐分恢复，保留二发、占先和抢七，重开清零，拒绝损坏和终局快照',()=>{
  const m=T.create('cup',2,0,99);
  award(m,0,1,1,0,1,0,0);
  until(m,s=>!T.serveAim(s).ok);T.step(m,[{hit:'drive'}]);until(m,s=>s.phase==='break');
  const saved=T.save(m),copy=T.restore(saved);
  assert.equal(copy.faults,1);assert.equal(copy.level,2);assert.equal(copy.server,0);
  assert.deepEqual(T.label(copy),['占先','—']);assert.equal(copy.phase,'serve');
  award(copy,0);
  for(const i of [1,0,1])award(copy,i,i,i,i);
  award(copy,0,1,0);
  const next=T.restore(T.save(copy));
  assert.equal(next.server,0);assert.ok(next.tie);assert.deepEqual(next.points,[2,1]);
  const fresh=T.create('cup',next.court);
  assert.equal(fresh.best,0);assert.deepEqual(fresh.games,[0,0]);assert.equal(fresh.faults,0);
  assert.deepEqual(fresh.points,[0,0]);assert.equal(fresh.court,2);assert.ok(!fresh.tie);
  for(const data of [null,undefined,'{','{}','[]','null'])assert.equal(T.restore(data),null);
  for(const patch of [{court:3},{games:[3,0]},{points:[4,0]},{won:[0,0]},{seed:-1},{faults:2},{v:2},{best:1.1}]){
    assert.equal(T.restore(JSON.stringify({...JSON.parse(saved),...patch})),null);
  }
  assert.equal(T.save(T.create('duo')),null);
});
test('实际步进三站，按住平击上网并打空当能夺杯，不接球会输掉快赛',()=>{
  for(const stage of [0,1,2,3]){
    const idle=stage===3;
    const m=T.create(idle?'quick':'cup',idle?0:stage,0,3);
    let shots=0;
    for(let frame=0;frame<72000&&m.winner===null;frame++){
      T.step(m,[idle?(m.phase==='serve'?{hit:'drop'}:{}):{hit:'drive',y:-1,x:-Math.sign(m.players[1].x)}]);
      for(const e of m.events.splice(0))if(e.type==='hit')shots++;
      if(m.ball)assert.ok([m.ball.x,m.ball.y,m.ball.z].every(Number.isFinite));
    }
    assert.equal(m.winner,idle?1:0);
    assert.ok(shots>6);
    if(!idle){assert.equal(m.games[0],3);assert.ok(m.best>=3)}
    assert.equal(T.save(m),null);
  }
});
test('独立入口遵循街机厅脚本和资源约定',()=>{
  const dir=path.join(__dirname,'../release/public/tennis');
  for(const name of fs.readdirSync(dir))assert.match(name,/^[a-z]+\.(?:html|js|css|svg)$/);
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.ok(html.includes('<title>草地网球</title>'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.ok(html.includes('href="/"'));
  assert.doesNotMatch(html,/https?:|\son\w+=|<script>/);
  const cover=fs.readFileSync(path.join(dir,'cover.svg'),'utf8');
  assert.match(cover,/viewBox="0 0 800 600"/);assert.doesNotMatch(cover,/<text|<image|<script/);
});

// Exercise the adapter entirely in Node with an in-memory clock and stub sinks.
function adapter(){
  const vm=require('node:vm'),nodes={},listeners={},states=[];
  let now=0,frame,match,inputs;
  const listen=(kind,fn)=>{listeners[kind]=fn};
  const stub=()=>({
    hidden:true,children:[],firstElementChild:{style:{}},classList:{toggle(){}},
    set innerHTML(s){this.label=s;this.children=[]},
    querySelector(){return this.children[0]},focus(){},append(b){this.children.push(b)},
    showModal(){this.open=true},close(){this.open=false},addEventListener:listen
  });
  const get=id=>(nodes[id]??=stub());
  const doc={addEventListener:listen,createElement:stub,querySelectorAll:()=>[],querySelector:()=>null,getElementById:get};
  const win={addEventListener:listen,scrollTo(){},ArcadeSolo:{active:on=>states.push(on)}};
  const fail=()=>{throw Error('存储不可用')};
  const context={Tennis:T,window:win,document:doc,localStorage:{getItem:fail,setItem:fail,removeItem:fail},
    performance:{now:()=>now},requestAnimationFrame:fn=>{frame=fn},
    stadium:()=>({draw(m,t,e,a){match=m;inputs=a},world:()=>({x:-3.55,y:-8})})};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../release/public/tennis/game.js'),'utf8'),context);
  return {nodes,states,listeners,doc,tick(){frame(now+=20)},match:()=>match,inputs:()=>inputs,
    choose(label){const button=nodes.content.children.find(b=>b.label===label);assert.ok(button,label);button.onclick()}};
}
test('拒读拒写仍可当页续玩，暂停、切后台与手动恢复正确上报',()=>{
  const a=adapter();
  assert.equal(a.nodes.warning.hidden,false);assert.equal(a.states.at(-1),false);
  a.nodes.cup.onclick();a.choose('开始第一站');a.tick();
  assert.ok(a.states.at(-1));
  T.point(a.match(),0,'测试');a.tick();
  for(const action of ['arcade-pause','blur','visibilitychange']){
    a.doc.hidden=true;a.listeners[action]();assert.equal(a.states.at(-1),false);
    const t=a.match().time;
    a.doc.hidden=false;a.listeners.visibilitychange();a.tick();
    assert.equal(a.match().time,t);
    a.choose('继续比赛');a.tick();assert.ok(a.states.at(-1));
  }
  a.listeners.blur();a.choose('返回菜单');assert.equal(a.nodes.resume.hidden,false);
  a.nodes.resume.onclick();a.tick();assert.equal(a.match().points[0],1);
  a.listeners.blur();a.choose('重新开始');a.tick();assert.equal(a.match().points[0],0);
});
test('短按保留瞄准，随手记与聊天按键不被拦截',()=>{
  const a=adapter();a.nodes.quick.onclick();a.tick();
  let count=0;
  const press=(code,chat=false)=>a.listeners.keydown({code,target:{closest:()=>chat},preventDefault(){count++}});
  press('KeyB');press('KeyJ',true);a.tick();
  assert.equal(count,0);assert.equal(a.match().phase,'serve');
  press('KeyD');press('KeyJ');
  a.listeners.keyup({code:'KeyD'});a.listeners.keyup({code:'KeyJ'});a.tick();
  assert.equal(a.inputs()[0].aim,1);assert.equal(a.match().phase,'play');
  a.nodes.court.setPointerCapture=()=>{};
  a.nodes.court.onpointerdown({pointerId:1,button:2,preventDefault(){}});
  a.nodes.court.onlostpointercapture({pointerId:1});a.tick();
  assert.equal(a.inputs()[0].aim,-1);assert.equal(a.inputs()[0].hit,'drop');
});
