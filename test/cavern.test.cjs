'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/cavern/engine.js');

function hold(s,n,c={}) {
  for(let i=0;i<n;i++)E.step(s,c);
  return s;
}
function airborne(props={},l=E.level(),kit=0) {
  return Object.assign(E.create(l,kit),{phase:'flying',x:420,y:216},props);
}

test('入口、独立资源、公共聊天与单人接口',()=>{
  const dir=path.join(__dirname,'../release/public/cavern');
  for(const f of fs.readdirSync(dir))assert.match(f,/^[a-z]+\.(html|js|css|svg)$/);
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>地心引航<\/title>/);
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.match(html,/<a href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:\/\//);
  for(const [,file] of html.matchAll(/(?:href|src)="([a-z]+\.\w+)"/g))assert.ok(fs.existsSync(path.join(dir,file)));
  const cover=fs.readFileSync(path.join(dir,'cover.svg'),'utf8');
  assert.match(cover,/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(cover,/<(?:text|image|script)\b/);
});

test('待机不计时，双喷口可起飞，左右喷口镜像且保留惯性',()=>{
  const s=E.create();
  hold(s,240,{left:true});
  assert.deepEqual(s,E.create());
  hold(s,80,{left:true,right:true});
  assert.ok(s.y<360&&s.vy<0&&s.vx===0&&s.fuel<40);
  const a=hold(airborne({x:540}),55,{left:true});
  const b=hold(airborne({x:540}),55,{right:true});
  assert.ok(a.angle<0&&b.angle>0&&a.vx===-b.vx&&a.vx<0);
  const v=b.vx;
  hold(b,18);
  assert.ok(b.vx>0&&b.vx<v);
});

test('快速救援用三个连续动作即可双人无损通关，结算锁定，重开清空',()=>{
  const s=E.create(E.level(0,false,true));
  hold(s,96,{up:true});
  hold(s,1194,{right:true});
  hold(s,600);
  assert.equal(s.phase,'won');
  assert.equal(s.hp,3);
  assert.equal(E.count(s),2);
  assert.equal(s.events.filter(e=>e==='rescue').length,2);
  const copy=E.snapshot(s);
  hold(s,99,{up:true});
  assert.deepEqual(E.snapshot(s),copy);
  assert.deepEqual(E.create(s.l,s.kit),E.create(E.level(0,false,true)));
});

test('接人高度与速度边界，吊索和机体载重，收索刹车与慢移',()=>{
  const fast=airborne({x:365,y:300,vx:145});
  E.step(fast);
  assert.equal(fast.mask,0);
  const s=airborne({x:360,y:222});
  E.step(s);
  assert.equal(s.mask,0);
  s.y=277;
  E.step(s);
  assert.equal(s.mask,1);
  assert.ok(E.tip(s).y>s.y+70);
  const a=airborne(),b=airborne({mask:3,len:76});
  hold(a,50,{up:true});hold(b,50,{up:true});
  assert.ok(a.vy<b.vy&&a.fuel>b.fuel);
  hold(b,80,{right:true});
  assert.ok(Math.abs(b.swing)>.05);
  hold(b,220,{brake:true});
  assert.ok(Math.abs(b.swing)<.04&&b.len===29&&Math.abs(b.vx)<1);
  hold(b,120,{brake:true,right:true});
  assert.ok(b.vx>43&&b.vx<47&&b.len===29);
});

test('降落要求人数、垂速、横速、机身角度和吊舱摆角达标',()=>{
  const landing=(p,l)=>hold(airborne({x:981,y:390.99,vy:55,mask:1,...p},l),1);
  assert.equal(landing({}).phase,'won');
  assert.equal(landing({mask:0}).phase,'flying');
  assert.equal(landing({},E.level(0,true)).phase,'flying');
  assert.equal(landing({mask:3},E.level(0,true)).phase,'won');
  for(const props of [{vy:150},{vx:95},{angle:.55},{swing:.7}]){
    const s=landing(props);
    assert.equal(s.phase,'flying');
    assert.equal(s.hp,2);
  }
});

test('撞击保护、岩壁反弹、吊舱损伤、机体耗尽和燃料耗尽',()=>{
  const s=airborne({x:27,y:182,vx:-160});
  E.step(s);
  assert.ok(s.x===26&&s.vx>0&&s.hp===2);
  s.vx=-144;E.step(s);
  assert.equal(s.hp,2);
  const pod=airborne({x:365,y:349,mask:1,len:70});
  E.step(pod);
  assert.deepEqual(pod.events,['吊舱触地']);
  const crash=hold(E.create(),1200,{up:true});
  assert.equal(crash.phase,'lost');
  assert.equal(crash.hp,0);
  const empty=hold(airborne({fuel:.003}),2,{brake:true});
  assert.equal(empty.phase,'lost');
  assert.equal(empty.reason,'燃料耗尽');
  assert.equal(empty.fuel,0);
});

test('补给有上限且仅能使用一次，装备效果与气流、升降闸',()=>{
  const l=E.level(3);
  const s=airborne({...l.fuel,fuel:37},l);
  E.step(s);
  assert.equal(s.fuel,40);
  assert.equal(s.can,true);
  s.fuel=20;E.step(s);assert.ok(s.fuel<20);
  assert.equal(E.create(l,1).capacity,56);
  assert.equal(E.create(l,2).hp,5);
  assert.ok(E.wind(l,l.winds[0],1)>0);
  const g=l.gates[0];
  assert.notEqual(E.gateBottom(l,g,0),E.gateBottom(l,g,2));
  const hit=airborne({x:g.x-42.1,y:130,vx:50},l);
  E.step(hit);assert.equal(hit.hp,2);assert.ok(hit.vx<0);
});

test('远征存档原位恢复，后续轨迹一致，短局与失败不推进远征',()=>{
  const s=hold(E.create(E.level(0)),96,{up:true});
  hold(s,718,{right:true});
  const data=E.read({getItem:()=>null});
  data.run={...E.journey(),flight:E.snapshot(s)};
  let value;
  const store={setItem(k,v){assert.equal(k,'cavern.v1');value=v},getItem(){return value}};
  assert.ok(E.write(store,data));
  const j=E.read(store).run;
  assert.deepEqual(j,data.run);
  const b=E.restore(E.level(j.i,j.deep),j.kit,j.flight);
  for(const v of [s,b]){hold(v,476,{right:true});hold(v,590)}
  assert.deepEqual(E.snapshot(b),E.snapshot(s));
  assert.equal(b.phase,'won');
  assert.equal(E.advance(j,b).i,1);
  assert.equal(E.advance(j,{...b,l:E.level(0,false,true)}),j);
  assert.equal(E.advance(j,{...b,phase:'lost'}),j);
});

test('归档损坏与写入受限时可安全开始，坏快照仅丢弃当前飞行',()=>{
  const denied={getItem(){throw Error()},setItem(){throw Error()}};
  assert.equal(E.write(denied,{}),false);
  assert.equal(E.read(denied).run,null);
  assert.equal(E.read({getItem:()=>'{'}).run,null);
  const get=run=>E.read({getItem:()=>JSON.stringify({run})}).run;
  assert.equal(get({...E.journey(),i:10}),null);
  const j={...E.journey(),i:2,saved:3,total:3175,flight:{x:Infinity}};
  assert.deepEqual(get(j),{...j,flight:null});
  assert.equal(E.restore(E.level(),0,{...E.snapshot(airborne()),rate:Infinity}),null);
});

// Fly with the four actual controls. No position, health or time overrides.
function pilot(i,deep,kit=0) {
 const l=E.level(i,deep), s=E.create(l,kit);
 let flying=false, landing=false;
 for(let tick=0;tick<4200;tick++){
  const x=s.x,y=s.y;
  let input={};
  if(!flying) {
    input.up=true;
    if(y+s.vy*.52<260) flying=true;
  }else if(x>=946 || landing) {
    landing=true;
    input.brake=Math.abs(s.vx)>25;
  }else{
    // Start climbing ahead of rock crests. Lower to pass under gates.
    const ahead=x+24;
    const throat=[235,535,835].find(u=>x>=u-114&&x<u+55);
    let target=266;
    if(throat) {
      const h=E.line(l.roof,throat), f=E.line(l.floor,throat);
      target=l.gates.some(g=>g.x===throat)?Math.min(f-81,h>=254?320:315):Math.max(h+44,Math.min(283,f-84));
    } else {
      for(const p of l.people)if(Math.abs(p.x-ahead)<85)target=p.y-135;
    }
    const delta=y+s.vy*.22-target;
    input.up=delta>4;
    input.right=delta<22 || !throat;
    if(delta< -8) {input.right=false;}else input.brake=true;
    for (const g of l.gates) {
      if(x<g.x-42&&x>g.x-62&&Math.max(E.gateBottom(l,g,s.time+.32),E.gateBottom(l,g,s.time+1.65))+21>y)input={brake:true,up:input.up};
    }
  }
  E.step(s,input);
  if(['won','lost'].includes(s.phase))break;
 }
 return s;
}
test('九段主航道和九条重载支线均可全员无损通过，累计计分并抵达终点',()=>{
  for(const deep of [false,true]){
    let j=E.journey(),total=0;
    for(let i=0;i<9;i++){
      const s=pilot(i,deep);
      const tag=s.l.name+(deep?'支线':'主航道');
      assert.equal(s.phase,'won',tag);
      assert.equal(s.hp,3,tag);
      assert.equal(E.count(s),2,tag);
      assert.ok(s.fuel>0&&s.time<35,tag);
      total+=E.score(s);
      j=E.advance({...j,deep},s);
      assert.equal(j.total,total);
      assert.equal(j.saved,(i+1)*2);
      assert.equal(j.i,i+1);
      assert.equal(j.flight,null);
    }
  }
});
