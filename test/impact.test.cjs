'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const {Match}=require('../release/game.cjs');
const {Tables}=require('../release/table.cjs');
const pilots=Array.from({length:4},(_,i)=>({face:i,name:'机甲'+i}));
const shot={x:.44,y:-.32},next={x:-.43,y:.27};
test('5 seconds per pull, re-aim cannot extend, concealed vector, exactly one submission',()=>{
 const g=new Match(pilots),t=Date.now();
 assert.equal(g.view(0).pullMs,5000);
 g.pull(0,shot,t);g.pull(0,next,t+4200);
 assert.equal(g.pulls[0].until,t+5000);
 assert.equal(g.view(1).own,null);assert.ok(!JSON.stringify(g.view(1)).includes(JSON.stringify(next)));
 assert.equal(g.expire(t+4999),false);assert.equal(g.view(0).own,null);
 assert.ok(g.expire(t+5000));assert.deepEqual(g.view(0).own,next);assert.equal(g.phase,'aim');
 assert.ok(!g.expire(t+5001));assert.throws(()=>g.act(0,'shoot',shot));
 for(const i of [1,2,3])g.act(i,'brace');
 assert.equal(g.phase,'fly');assert.deepEqual(g.replay.aims[0],next);
});
test('earlier round cutoff takes pending vectors and defends idle players',()=>{
 const g=new Match(pilots),t=Date.now();g.until=t+2350;
 g.pull(3,shot,t);g.pull(1,next,t+2300);
 assert.equal(g.pulls[1].until,g.until);
 assert.equal(g.expire(g.until-1),false);
 assert.ok(g.expire(g.until));assert.equal(g.phase,'fly');
 assert.deepEqual(g.replay.aims,[{x:0,y:0},next,{x:0,y:0},shot]);
 g.advance();assert.ok(g.pulls.every(v=>!v));
});
test('cancellation clears deadlines, releasing or quitting cannot duplicate an action',()=>{
 const g=new Match(pilots),t=Date.now();
 g.pull(0,shot,t);g.pull(0,null,t+100);
 assert.ok(!g.expire(t+5030));assert.equal(g.aims[0],null);
 g.pull(0,next,t+6000);g.act(0,'shoot',shot);
 g.pull(1,shot,t+6700);g.quit(1);
 assert.ok(!g.expire(t+11900));assert.deepEqual(g.aims[0],shot);
 assert.equal(g.pulls[1],null);assert.throws(()=>g.pull(1,next,t+12000));
 assert.throws(()=>g.pull(2,{x:3,y:4},t+12000));assert.equal(g.pulls[2],null);
});
test('solo can wait indefinitely before starting a pull and auto-fires when held',()=>{
 const g=new Match(pilots.slice(0,1),true),t=Date.now();
 assert.equal(g.expire(t+60000),false);assert.equal(g.phase,'aim');
 g.pull(0,shot,t+60000);assert.ok(g.expire(t+65000));
 assert.equal(g.phase,'fly');assert.deepEqual(g.replay.aims[0],shot);
});
test('disconnect or session switch clears an uncommitted pull',t=>{
 const tables=new Tables(':memory:');t.after(()=>tables.close());
 const peer=()=>({readyState:1,send(){},close(){}});
 const a=peer(),b=peer();tables.hello(a);tables.open(a.user,true);
 const u=a.user,g=u.room.game;
 g.pull(0,next,Date.now());tables.hello(b,u.key);assert.equal(g.pulls[0],null);
 g.pull(0,shot,Date.now());tables.logout(b);assert.equal(g.pulls[0],null);
});
test('both effects modes share the same immutable replay, rapid repeated contacts are deduplicated',()=>{
 const sandbox={Image:class{},window:{addEventListener(){}},document:{addEventListener(){}},store:{read:()=> 'auto',set(){}},
  matchMedia:()=>({matches:true}),colors:['blue','pink','gold','green'],iconPaths:{}};
 vm.createContext(sandbox);
 for(const script of ['gear','effects','field'])vm.runInContext(readFileSync(join(__dirname,'../release/public/arena/'+script+'.js'),'utf8'),sandbox);
 const fx=vm.runInContext('impactFX',sandbox);
 assert.equal(fx.still(),true);fx.select('full');assert.equal(fx.still(),false);
 const game={you:0,players:pilots,map:{posts:[{x:11,y:25}]},replay:{dt:25,
  frames:[[0,0,1,680,0,1,0,680,1,0,0,1],[0,0,1,680,0,1,0,680,1,0,0,1]],
  aims:[shot,next,next,{x:0,y:0}],events:[
   {k:'hit',i:0,other:1,t:90,energy:1},
   {k:'hit',i:0,other:1,t:110,energy:.3},
   {k:'hit',i:2,other:0,t:147,energy:.67},
   {k:'hit',i:3,other:0,t:890,energy:.9},
   {k:'heavy',i:0,t:902},{k:'hit',i:0,other:1,t:1470,energy:.75},
   {k:'bounce',x:23,y:37,i:2,t:1480}]}};
 const saved=JSON.stringify(game),fxs=fx.timeline(game);
 assert.equal(fxs[0].label,'重撞');assert.ok(fxs[1].repeat);assert.equal(fxs[2].chain,2);
 assert.equal(fxs[3].label,'格挡');assert.equal(fxs[5].label,'重甲撞击');assert.equal(fxs[6].x,11);
 assert.equal(JSON.stringify(game),saved);
 fx.select('soft');assert.equal(fx.still(),true);assert.equal(fx.timeline(game),fxs);
});
