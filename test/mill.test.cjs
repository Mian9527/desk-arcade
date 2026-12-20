'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../release/public/mill');
const E=require('../release/public/mill/engine.js');
function run(g,n=250){
 for(let i=0;i<n&&E.step(g);i++);
 return g;
}
function plan(g){
 const a=E.spec(g),remove={};
 for(const k in g.layout)if(!a.blueprint[k])remove[k]=null;
 E.build(g,{...remove,...a.blueprint});
 if(a.quota)assert.equal(E.schedule(g,a.quota,a.reverse),true);
 assert.deepEqual(g.layout,a.blueprint);
}
test('mill / 第一单仅两处施工，首件和末件交货拍数稳定',()=>{
 const g=E.create();
 assert.equal(E.build(g,{36:'b0',40:'b0'}),true);
 run(g,12);assert.deepEqual(g.sent,{});
 E.step(g);assert.equal(g.sent[43],1);
 run(g);assert.equal(g.status,'win');assert.equal(g.tick,25);
 assert.equal(E.step(g),false);assert.equal(E.stars(g),3);
});
test('mill / 九张手工单包含三料合成与交叉运输，参考布局都可获三星',()=>{
 assert.equal(E.short.length,9);
 E.short.forEach((a,i)=>{
  const g=E.create('short',i);plan(g);run(g);
  assert.equal(g.status,'win',a.name);
  assert.equal(E.stars(g),3,a.name);
  for(const [k,d] of Object.entries(a.goals))assert.equal(g.sent[k],d.num);
  assert.equal(E.save(E.restore(E.save(g))),E.save(g));
 })
});
test('mill / 堵塞不会吞货或叠放，补带可恢复',()=>{
 const g=E.create();run(g,11);
 assert.equal(g.flags[33].count,3);
 assert.deepEqual(Object.keys(g.bins),['33','34','35']);
 assert.ok(g.jams[35]&&g.jams[34]);
 plan(g);run(g);assert.equal(g.status,'win');
 assert.equal(g.peak,13);
});
test('mill / 不匹配原料被阻挡，错误出货不计数',()=>{
 const g=E.create();plan(g);E.build(g,{37:'b0'});run(g);
 assert.equal(g.status,'lose');assert.deepEqual(g.sent,{});
 assert.equal(g.bins[42][0].t,'i');assert.equal(g.tick,E.spec(g).limit);
 assert.equal(E.stars(g),0);assert.equal(E.build(g,{37:'q0'}),false);
 E.reset(g);assert.equal(g.layout[37],'b0');assert.equal(g.tick,0);
 E.reset(g,true);assert.deepEqual(g.layout,E.spec(g).start);assert.deepEqual(g.bins,{});
});
test('mill / 到期当拍达标获胜，迟一拍失败',()=>{
 for(const [start,status] of [[23,'win'],[24,'lose']]){
  const g=E.create();plan(g);g.tick=start;run(g);
  assert.equal(g.tick,48);assert.equal(g.status,status);
 }
});
test('mill / 分流负载均衡，单冲压线无法按时完成双班倒',()=>{
 const g=E.create('short',4);plan(g);
 const counts=[0,0];
 while(E.step(g))for(const [i,k] of [27,59].entries())if(g.bins[k]?.[0].at===g.tick)counts[i]++;
 assert.ok(counts.every(n=>n>=12));assert.equal(g.status,'win');
 E.reset(g);E.build(g,{24:'b0'});run(g);assert.equal(g.status,'lose');assert.ok(g.sent[32]<24);
});
test('mill / 分拣和装配可暂停存档，恢复后每拍一致',()=>{
 const g=E.create('short',5);plan(g);run(g,26);
 const h=E.restore(E.save(g));assert.ok(h);assert.equal(h.history.length,0);
 while(E.step(g)){assert.ok(E.step(h));assert.equal(E.save(g),E.save(h))}
 assert.equal(g.status,'win');
});
test('mill / 跨线同拍通行，三件缓存遵守容量',()=>{
 const g=E.create('short',6);plan(g);
 const a=E.spec(g),k=4*a.W+5;
 g.bins[k-1]=[{t:'g',d:0,at:0,ready:1}];g.bins[k-a.W]=[{t:'l',d:1,at:0,ready:1}];
 E.step(g);assert.equal(g.bins[k].length,2);E.step(g);
 assert.equal(g.bins[k+1][0].t,'g');assert.equal(g.bins[k+a.W][0].t,'l');
 const h=E.create('short',4);plan(h);E.build(h,{31:null});run(h,36);
 assert.equal(h.bins[30].length,3);assert.ok(h.jams[30]);
});
test('mill / 不能改出入口和立柱，预算与批量施工原子性，撤销不回拨时间',()=>{
 const g=E.create('short',1);
 for(const k of [-1,44,32,49,77,'a',0.01])assert.equal(E.build(g,{[k]:'b0'}),false);
 for(const code of ['u0','q4','z0','b','q5','b00',42])assert.equal(E.build(g,{0:code}),false);
 assert.equal(E.build(g,{1:'q0',2:'q0',3:'q0',4:'q0',5:'q0'}),false);
 assert.deepEqual(g.layout,{});
 E.build(g,{45:'b0',46:'q0'});run(g,4);assert.ok(E.undo(g));
 assert.equal(g.tick,4);assert.deepEqual(g.layout,{});assert.equal(g.bins[46],undefined);
 assert.equal(E.undo(g),false);
});
test('mill / 两条整厂路线逐期继承和续玩，科研与入口一致',()=>{
 for(const choice of [0,1]){
  let g=E.create('long');
  assert.equal(E.next(g,choice),false);
  for(let i=0;i<8;i++){
   assert.equal(g.level,i);assert.equal(g.tech.length,i);plan(g);
   run(g,17);g=E.restore(E.save(g));assert.ok(g);run(g);
   assert.equal(g.status,'win',E.spec(g).name);assert.equal(E.stars(g),3);
   const old={...g.layout};
   assert.equal(E.next(g,2),false);assert.equal(E.next(g,choice),i<7);
   assert.deepEqual(g.layout,Object.fromEntries(Object.entries(old).filter(([k])=>!E.spec(g).fixed[k])));
   if(i<7){assert.deepEqual(g.sent,{});assert.deepEqual(g.bins,{});assert.equal(g.tick,0)}
  }
  assert.equal(g.stars.length,7);
  assert.equal(E.delay(g,'u'),choice?4:2);
  assert.equal(E.price(g,'q'),choice?3:5);
 }
});
test('mill / 混合科技路线与经济、吞吐取舍均可交货',()=>{
 for(const bits of ['0101010','1010101','1111110','0000001']){
  const g=E.create('long');
  for(let i=0;i<8;i++){
   plan(g);run(g);assert.equal(E.stars(g),3);
   if(i<7)assert.ok(E.next(g,+bits[i]));
  }
 }
});
test('mill / 旧版八期在途存档保持订单、布局与拍数，下一期才转入新合同',()=>{
 for(let i=0;i<8;i++){
  const original=E.create('long',i,Array(i).fill(1));
  E.switchProject(original,'regular');plan(original);run(original,23);
  const old=JSON.parse(E.save(original));
  old.v=1;delete old.project;delete old.quota;delete old.reverse;
  const g=E.restore(JSON.stringify(old));assert.ok(g);
  assert.equal(E.spec(g).name,E.routes[i][i?1:0].name);
  assert.equal(E.save(g),E.save(original));run(g);run(original);assert.equal(E.save(g),E.save(original));
  assert.equal(g.status,'win');
  if(i%2===0){assert.equal(E.next(g,1),true);assert.equal(g.project,'cargo')}
 }
});
test('mill / 科技等级决定专属设备、候选订单和最初签单',()=>{
 const forge=E.create('long',1,[0]),cargo=E.create('long',1,[1]);
 assert.equal(forge.project,'forge');assert.equal(cargo.project,'cargo');
 assert.equal(E.build(forge,{14:'t0'}),false);assert.equal(E.build(cargo,{14:'d0'}),false);
 assert.equal(E.build(forge,{14:'d0'}),true);assert.equal(E.build(cargo,{14:'t0'}),true);
 assert.equal(E.switchProject(forge,'hybrid'),false);assert.equal(E.switchProject(cargo,'forge'),false);
 const h=E.create('long',3,[0,0,1]);
 assert.deepEqual(E.ranks(h),[2,1]);assert.deepEqual(E.permits(h),['hybrid','forge','regular']);
 plan(h);run(h,8);assert.ok(E.switchProject(h,'forge'));assert.equal(h.tick,0);assert.deepEqual(h.sent,{});
 assert.equal(E.switchProject(h,'cargo'),false);assert.deepEqual(h.tech,[0,0,1]);
 const r=E.create('long',7,[1,1,1,1,1,0,0]);assert.equal(r.project,'cargo');
 assert.deepEqual(E.permits(r),['cargo','regular']);
});
test('mill / 有效机位只计加工，联铸可用原料，缺料不吞件，热接缩短后一道工序',()=>{
 const g=E.create('long',1,[0]);plan(g);
 assert.equal(E.measure(g).machines,1);assert.equal(E.build(g,{2:'q0'}),true);
 assert.match(E.problem(g),/机位/);assert.equal(E.step(g),false);assert.equal(g.tick,0);
 E.undo(g);run(g,7);assert.ok(g.bins[58][0].wait);assert.equal(g.bins[58][0].t,'c');
 run(g);assert.equal(g.status,'win');
 const f=E.create('long',5,[0,0,0,0,0]);plan(f);
 let linked=false;
 while(E.step(f)){
  const item=f.bins[56]?.[0];
  if(item?.hot&&!item.wait){assert.equal(item.ready-item.at,E.delay(f,'u')-1);linked=true;break}
 }
 assert.ok(linked);assert.equal(E.save(E.restore(E.save(f))),E.save(f));
 assert.equal(E.recipes(E.create('long',3,[0,0,0]),'d').ns,undefined);
 assert.equal(E.recipes(f,'d').ns,'r');
});
test('mill / 飞轨越沟、长轨越两格、边界不能穿墙绕回',()=>{
 for(const [n,code,gap] of [[1,'t0',2],[5,'y0',3]]){
  const g=E.create('long',n,Array(n).fill(1)),a=E.spec(g);
  const launch=4*a.W+5;
  plan(g);assert.equal(g.layout[launch],code);assert.equal(a.fixed[launch+1],'#');
  assert.equal(E.neighbor(a,24,0,gap),-1);assert.equal(E.neighbor(a,13,2,gap),-1);
  let flew=false;
  while(E.step(g)){
   if(g.bins[launch+gap]?.[0].flight===gap){flew=true;break}
  }
  assert.ok(flew);assert.equal(E.save(E.restore(E.save(g))),E.save(g));
  E.reset(g);assert.ok(E.build(g,{[launch]:'b0'}));run(g);
  assert.equal(g.status,'lose');assert.ok(g.jams[launch]);
 }
});
test('mill / 定量闸按实际发货独立计数，堵塞不改道，清货不重置，重试才可改排程',()=>{
 const g=E.create('long',3,[1,1,1]);plan(g);
 assert.equal(E.schedule(g,7,true),false);assert.equal(E.schedule(g,0),false);assert.equal(E.schedule(g,31),false);
 assert.equal(E.schedule(g,6.5),false);
 assert.ok(E.build(g,{68:null}));run(g,15);
 assert.ok(g.jams[55]);assert.equal(g.flags[55].served,undefined);assert.equal(g.bins[56],undefined);
 E.undo(g);run(g,6);assert.ok(g.flags[55].served>0);const served=g.flags[55].served;
 E.flush(g);assert.equal(g.flags[55].served,served);
 assert.equal(E.schedule(g,7),false);E.reset(g);assert.equal(g.flags[55],undefined);
 assert.ok(E.schedule(g,6));run(g);assert.equal(g.status,'lose');assert.equal(g.tick,41);
 assert.equal(g.sent[103],6);assert.deepEqual(E.missed(g).map(([k])=>k),['103']);
 assert.equal(E.restore(E.save(g)).status,'lose');
 E.reset(g);assert.ok(E.schedule(g,7));run(g);assert.equal(g.status,'win');
});
test('mill / 反向排程与双闸先后交货，任意中途重载保持每道闸计数',()=>{
 const g=E.create('long',7,Array(7).fill(1));plan(g);
 assert.equal(g.reverse,true);assert.ok(E.schedule(g,9,false));run(g);
 assert.equal(g.status,'lose');assert.equal(g.tick,45);
 E.reset(g);assert.ok(E.schedule(g,9,true));run(g,55);
 assert.ok(g.flags[17].served>9);assert.ok(g.flags[61].served<9);
 const h=E.restore(E.save(g));assert.equal(E.save(h),E.save(g));
 while(E.step(g)){E.step(h);assert.equal(E.save(h),E.save(g))}
 assert.equal(E.stars(h),3);
});
test('mill / 十一张特约在解锁最低级别及不同搭配下均可三星',()=>{
 const seen=new Set();
 for(const [level,group] of Object.entries(E.projects)){
  const n=+level;
  for(const [p,a] of Object.entries(group)){
   const count=p==='forge'?Math.floor(n/2):Math.ceil(n/2);
   for(const bits of ['1'.repeat(count)+'0'.repeat(n-count),'0'.repeat(n-count)+'1'.repeat(count)]){
    const g=E.create('long',n,[...bits].map(Number));E.switchProject(g,p);
    assert.equal(g.project,p);assert.equal(E.spec(g).name,a.name);
    plan(g);run(g);assert.equal(E.stars(g),3,a.name);
    assert.equal(E.restore(E.save(g)).status,'win');seen.add(a.name)
   }
  }
 }
 assert.equal(seen.size,11);
});
test('mill / 损坏进度、畸形键、过期版本安全丢弃',()=>{
 const g=E.create();run(g,5);
 for(const raw of [null,'','null','[]','{',' '.repeat(80001)])assert.equal(E.restore(raw),null);
 for(const invalid of [{mode:'bad'},{level:99},{tech:[0]},{tick:-1},{v:0},{layout:{33:'b0'}},{layout:{constructor:'x1'}},{bins:{99:[]}},{bins:{34:[{t:'bad'}]}},{sent:{43:100}},{jams:{200:true}},{flags:{34:{turn:6}}},{status:'win'}])
  assert.equal(E.restore(JSON.stringify({...JSON.parse(E.save(g)),...invalid})),null);
 assert.throws(()=>E.create('long',1,[2]));
});
test('mill / 限料工单的加工、组装、拆除与清货始终按配方守恒',()=>{
 const g=E.create('long',7,Array(7).fill(0));
 assert.ok(E.limitedTrial(g));plan(g);
 assert.deepEqual(E.spec(g).stock,{i:31,c:18,s:31});
 for(const table of [E.recipes(g,'d'),E.recipes(g,'f')]){
  for(const [input,output] of Object.entries(table)){
   const raw=[...input].map(t=>E.ingredients[t]).join('');
   assert.deepEqual([...raw].sort(),[...E.ingredients[output]].sort());
  }
 }
 run(g,29);const before={...g.issued};
 const pair=Object.entries(g.bins).find(([,bin])=>bin[0]?.mate);
 assert.ok(pair);E.build(g,{[pair[0]]:null});
 for(const t of E.ingredients[pair[1][0].t])before[t]--;
 assert.deepEqual(g.issued,before);E.undo(g);assert.deepEqual(g.issued,before);
 E.flush(g);assert.deepEqual(g.issued,E.parts(g));assert.deepEqual(g.bins,{});
 const bad=JSON.parse(E.save(g));bad.issued.i++;assert.equal(E.restore(JSON.stringify(bad)),null);
 E.reset(g);assert.deepEqual(g.issued,{i:0,c:0,s:0});
 assert.equal(E.limitedTrial(E.create('short')),false);
});
test('mill / 限料特约的扳道、到数暂停与各线金章策略',()=>{
 let tested=0;
 for(const [l,group] of Object.entries(E.projects))for(const p of Object.keys(group)){
  const n=+l,tech=Array.from({length:n},(_,i)=>p==='hybrid'?i%2:Number(p==='cargo'));
  let g=E.create('long',n,tech);
  E.switchProject(g,p);assert.ok(E.limitedTrial(g));plan(g);
  const a=E.spec(g),events=[];
  if(n===5&&p==='forge')events.push([16,'straight',15,2]);
  if(n===7&&p==='forge')events.push([16,'straight',13,2],[94,'side',13,1]);
  if(n===7&&p==='cargo'){assert.ok(E.divert(g,61,1));events.push([61,'straight',7,2])}
  if(n===7&&p==='hybrid'){assert.ok(E.divert(g,95,2));events.push([95,'side',10,1])}
  for(const [cell,track,qty] of events)assert.ok(E.watch(g,cell,track,qty));
  let stopped=0;
  while(E.step(g)){
   if(g.tick===15)g=E.restore(E.save(g));
   assert.deepEqual(E.parts(g),g.issued);
   for(const k of g.stops){
    const [,side,num,pos]=events.find(([j])=>k===j);
    assert.equal(g.flags[k][side],num);assert.equal(g.flags[k].bell,undefined);
    assert.equal(E.watch(g,k,side,num),false);
    assert.ok(E.divert(g,k,pos));stopped++
   }
  }
  assert.equal(stopped,events.length);assert.equal(E.stars(g),3,a.name);assert.deepEqual(g.issued,a.stock);
  assert.deepEqual(g.bins,{});assert.equal(E.next(g,0),false);tested++
 }
 assert.equal(tested,11)
});
test('mill / 盲目均分会卡住末件，错误配额与伪造专属设备存档不通过',()=>{
 const g=E.create('long',5,[0,0,0,0,0]);E.limitedTrial(g);plan(g);
 assert.equal(E.divert(g,16,3),false);assert.equal(E.watch(g,16,'bad',3),false);
 assert.equal(E.watch(g,16,'side',100),false);assert.ok(E.watch(g,16,'side',10));
 assert.ok(E.watch(g,16,'side',0));assert.equal(g.flags[16].bell,undefined);
 run(g);assert.equal(g.status,'lose');assert.equal(g.sent[64],16);
 assert.equal(E.build(g,{16:'b0'}),false);
 const saved=JSON.parse(E.save(g));
 for(const wrong of [{project:'cargo'},{flags:{16:{bell:{side:'bad',qty:3}}}},{reverse:true},{layout:{14:'a0'}},{limited:'yes'},{quota:101}]){
  assert.equal(E.restore(JSON.stringify({...saved,...wrong})),null)
 }
});
test('mill / 网页入口、自带资源、共享脚本顺序与按键约束',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(html,/<title>齿轮工坊<\/title>/);assert.match(html,/href="\/"/);
 assert.doesNotMatch(html,/\son\w+=|https?:\/\//i);
 assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','paint.js','mill.js']);
 for(const file of fs.readdirSync(root))assert.match(file,/^[a-z]+\.(?:svg|css|html|js)$/);
 const js=fs.readFileSync(path.join(root,'mill.js'),'utf8');
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 for(const [,id] of js.matchAll(/\$\('([a-z]+)'\)/gi))assert.ok(ids.includes(id),id);
 assert.doesNotMatch(js,/\bKeyB\b|\bfetch\s*\(|WebSocket/);
 assert.match(js,/arcade-pause/);assert.match(js,/ArcadeSolo\?\.active\(true\)/);
});

// A headless event harness only. Layout, fonts and real pointer capture need page acceptance.
function controls(data){
 const vm=require('node:vm');
 const noop=()=>{},ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
 function el(){
  return {style:{},classList:{toggle:noop},dataset:{},children:[],clientWidth:1100,clientHeight:700,
   append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args},
   getContext:()=>ctx,open:false,showModal(){this.open=true},close(){this.open=false},
   click(){this.onclick?.()},addEventListener(k,f){this[k]=f},setPointerCapture:noop,focus:noop,
   getBoundingClientRect:()=>({left:0,top:0,width:1100,height:700})
  }
 }
 const ids={},states=[];
 const doc={...el(),getElementById:k=>ids[k]??=el(),querySelectorAll:()=>[],createElement:el};
 const win={...el(),devicePixelRatio:1,ArcadeSolo:{active:v=>states.push(v)}};
 let fn,clock=0;
 const sandbox={window:win,document:doc,localStorage:{getItem:k=>data[k],setItem:(k,v)=>{data[k]=v}},performance:{now:()=>clock},
  ResizeObserver:class {observe(){}},requestAnimationFrame:f=>{fn=f;return 1},cancelAnimationFrame:()=>{fn=null}};
 vm.createContext(sandbox);
 for(const f of ['engine','paint','mill']){
  vm.runInContext(fs.readFileSync(path.join(root,f+'.js'),'utf8'),sandbox);
  if(f==='engine')win.Mill=sandbox.Mill;
 }
 function pump(n){for(let i=0;i<n&&fn;i++){clock+=100;fn(clock)}}
 return {ids,win,doc,states,pump}
}
test('mill / 离线控件模拟：开工、点击、失焦、结算、长线、禁写存档',()=>{
 const {ids,states,doc,win,pump}=controls();const noop=()=>{};
 ids.quick.click();assert.equal(ids.name.textContent,'短单 01 · 第一枚齿轮');
 for(const clientX of [350,750]){
  const e={isPrimary:true,pointerId:1,clientX,clientY:350,preventDefault:noop,button:0};
  ids.map.pointerdown(e);ids.map.pointerup(e)
 }
 ids.run.click();assert.equal(states.at(-1),true);win['arcade-pause']();assert.equal(states.at(-1),false);
 ids.run.click();win.blur();assert.equal(states.at(-1),false);
 ids.step.click();assert.match(ids.meter.textContent,/规划.*1 \/ 48/);
 ids.speed.click();ids.run.click();
 pump(120);
 assert.equal(ids.paper.open,true);assert.equal(ids.headline.textContent,'准时交货');
 assert.equal(ids.count43.textContent,'5/5');assert.equal(states.at(-1),false);
 ids.choices.children[0].click();assert.match(ids.name.textContent,/绕过立柱/);
 ids.menu.click();ids.career.click();assert.match(ids.name.textContent,/老厂复工/);
 const pointer=clientX=>({isPrimary:true,pointerId:2,clientX,clientY:117,preventDefault:noop,button:0});
 ids.map.pointerdown(pointer(125));ids.map.pointermove(pointer(973));ids.map.pointerup(pointer(973));
 assert.match(ids.meter.textContent,/11 格/);ids.undo.click();assert.match(ids.meter.textContent,/0 格/);
 ids.recipes.click();assert.equal(ids.headline.textContent,'工艺配方');ids.choices.children[0].click();
 ids.run.click();doc.hidden=true;doc.visibilitychange();assert.equal(states.at(-1),false);doc.hidden=false;
 ids.menu.click();assert.match(ids.storage.textContent,/本页暂存/);assert.match(ids.career.textContent,/继续长线/);
});
test('mill / 离线控件模拟：结算卡片预告、解锁专机和改签保护',()=>{
 const g=E.create('long');plan(g);run(g,53);
 const data={'mill.v1.long':E.save(g)}, {ids}=controls(data);
 ids.career.click();ids.step.click();assert.equal(ids.headline.textContent,'准时交货');
 const cards=ids.choices.children.slice(0,2).map(btn=>btn.children[0].children.map(s=>s.textContent).join(''));
 assert.match(cards[0],/联铸台.*一模成型/);assert.match(cards[1],/飞轨.*越沟夜灯/);
 ids.choices.children[1].click();assert.match(ids.name.textContent,/越沟夜灯/);
 assert.ok(ids.rack.children.some(el=>el.dataset.tool==='t'));
 ids.route.click();ids.choices.children[1].click();assert.match(ids.headline.textContent,/改签/);
 assert.equal(E.restore(data['mill.v1.long']).project,'cargo');
 ids.choices.children[0].click();assert.match(ids.name.textContent,/夜校灯火/);
 assert.equal(E.restore(data['mill.v1.long']).project,'regular');
});
test('mill / 离线控件模拟：返聘选单、限料模式、排程，主存档隔离',()=>{
 const main=E.save(E.create('long')),data={'mill.v1.long':main,'mill.v1.best.long':'24'};
 const {ids}=controls(data);ids.archive.click();
 const ledger=ids.detail.children.at(-1);
 ledger.children.find(el=>el.children[1].textContent==='三港联调').click();
 ids.detail.children[1].click();ids.detail.children.at(-1).click();
 assert.match(ids.name.textContent,/限料.*三港联调/);
 ids.dispatch.click();const [days,dial,reverse]=ids.detail.children;
 assert.match(days.textContent,/马达 ×7/);
 dial.children[4].click();dial.children[1].click();reverse.click();
 ids.choices.children[0].click();ids.menu.click();
 const resumed=E.restore(data['mill.v1.trial']);assert.ok(resumed.limited);assert.equal(resumed.quota,9);assert.equal(resumed.reverse,true);
 assert.equal(data['mill.v1.long'],main);
});
test('mill / 离线控件模拟：存读到数暂停，换向后拿到金章',()=>{
 const g=E.create('long',5,[0,0,0,0,0]);E.limitedTrial(g);plan(g);run(g,31);
 const data={'mill.v1.trial':E.save(g),'mill.v1.best.long':'21'};
 const {ids,states,pump}=controls(data);ids.archive.click();ids.choices.children[0].click();
 ids.control.click();ids.detail.children.at(-1).children.at(-1).click();
 ids.detail.children[2].children.at(-1).click();ids.choices.children[0].click();
 assert.equal(E.restore(data['mill.v1.trial']).flags[16].bell.qty,15);
 ids.choices.children[0].click();ids.speed.click();ids.speed.click();ids.run.click();pump(120);
 assert.equal(ids.headline.textContent,'分流调度');assert.equal(states.at(-1),false);
 assert.equal(E.restore(data['mill.v1.trial']).flags[16].straight,15);
 ids.detail.children.at(-1).children[2].children[2].click();ids.choices.children[0].click();
 ids.run.click();pump(100);assert.equal(ids.headline.textContent,'准时交货');
 assert.equal(JSON.parse(data['mill.v1.stamp.5.forge']).gold,true);assert.equal(data['mill.v1.best.long'],'21')
});
