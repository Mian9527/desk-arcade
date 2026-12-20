'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const L=require('../release/public/lantern/engine.js');
const storage=require('../release/public/lantern/app.js');

function tick(s,n,keys=[]){
  for(let i=0;i<n;i++)L.step(s,keys);
}
function duel(count=1){
  const s=L.create('short',count);
  s.pending=[];s.enemies.length=1;
  const [p]=s.players,[e]=s.enemies;
  Object.assign(e,{x:p.x+81,y:p.y,hp:50,max:50,cd:0});
  p.safe=0;
  return {s,p,e};
}

test('entry, script order and namespace are self-contained',()=>{
  const root=path.resolve(__dirname,'../release/public/lantern');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<title>灯市巡游<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>\s*<script defer src="engine.js">/);
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|https?:\/\/|<script[^>]*>[^<]+/i);
  assert.ok(fs.readdirSync(root).every(f=>/^[a-z]+\.(js|css|svg|html)$/.test(f)));
});

test('ground movement clamps both axes, sustained attack chains and breaks shields',()=>{
  const {s,p,e}=duel();
  e.armor=1;e.stun=200;
  tick(s,1,[{attack:true}]);
  assert.equal(e.hp,49);
  tick(s,32,[{attack:true}]);
  assert.equal(p.chain,3);assert.equal(e.armor,0);assert.equal(s.combo,3);
  tick(s,80,[{x:-10,y:-4}]);assert.deepEqual([p.x,p.y],[54,333]);
  tick(s,300,[{x:1,y:1}]);assert.deepEqual([p.x,p.y],[1066,560]);
});
test('red telegraph deals damage only at impact, last-moment drum interrupts and stuns',()=>{
  const {s,p,e}=duel();
  L.step(s);assert.equal(e.wind,44);
  tick(s,43);assert.equal(p.hp,10);
  L.step(s,[{drum:true}]);assert.equal(p.hp,10);
  assert.equal(s.parries,1);assert.equal(e.hp,41);assert.ok(e.stun);
  const d=duel();
  tick(d.s,45);assert.equal(d.p.hp,8);
  assert.equal(d.s.parries,0);
});
test('beat window matters, early drum cannot immediately repeat',()=>{
  const a=duel(),b=duel();b.s.tick=18;
  for(const d of [a,b])L.step(d.s,[{drum:true}]);
  assert.ok(a.p.guard>b.p.guard);
  tick(a.s,44,[{drum:true}]);assert.equal(a.p.hp,8);assert.ok(a.p.drum>0);
});
test('leap avoids incoming attack, rams only once, then deals landing damage',()=>{
  const {s,p,e}=duel();e.armor=1;
  tick(s,20);L.step(s,[{leap:true}]);tick(s,31);
  assert.equal(p.hp,p.max);assert.equal(e.hp,48);assert.equal(e.armor,0);
  L.step(s);assert.equal(p.jump,0);assert.equal(e.hp,43);
  L.step(s,[{leap:true}]);assert.equal(p.jump,0);
});
test('a timed drum reflects paper darts all the way back to the attacker',()=>{
  const {s,p,e}=duel();
  e.kind='f';e.x=p.x+310;
  tick(s,45);assert.equal(s.shots.length,1);
  tick(s,37);L.step(s,[{drum:true}]);tick(s,12);
  assert.equal(s.shots.length,0);assert.equal(p.hp,10);
  assert.equal(s.parries,1);assert.ok(e.hp<50);
});
test('alternating lantern collectors earns a relay bonus',()=>{
  const {s,p,e}=duel(2);e.stun=80;
  for(const player of [p,s.players[1]]){
    s.drops.push({x:player.x,y:player.y,age:0});L.step(s);
  }
  assert.equal(s.score,180+360);
});
test('ball hits once per target and can be chained, missed catch eventually returns',()=>{
  const {s,p,e}=duel();e.stun=500;
  L.step(s,[{ball:true}]);tick(s,15);
  assert.equal(s.ball.owner,0);assert.equal(s.catches,1);assert.equal(e.hp,46);
  tick(s,55,[{ball:true}]);assert.equal(e.hp,40);assert.equal(s.ball.stack,1);
  const d=duel();d.e.stun=500;
  L.step(d.s,[{ball:true}]);
  while(!d.s.ball.back&&d.s.tick<30)L.step(d.s);
  d.p.x=960;
  tick(d.s,52);assert.equal(d.s.ball.owner,-1);
  tick(d.s,72);assert.equal(d.s.ball.owner,0);assert.equal(d.s.catches,0);
  assert.equal(p.hp,10);
});
test('co-op exchanges the ball, shares healing, and revives only within drum range',()=>{
  const {s,p,e}=duel(2),q=s.players[1];e.stun=500;
  L.step(s,[{ball:true}]);tick(s,30);assert.equal(s.ball.owner,1);
  p.hp=q.hp=6;s.drops.push({x:p.x,y:p.y,age:0});L.step(s);
  assert.deepEqual([p.hp,q.hp,s.lamps],[7,7,1]);
  q.hp=0;q.x=855;L.step(s,[{drum:true}]);assert.equal(q.hp,0);
  tick(s,52);q.x=p.x;q.y=p.y;L.step(s,[{drum:true}]);
  assert.equal(q.hp,4);assert.ok(q.safe>0);
});
test('all lanterns are required, transition advances only one wave and resets health',()=>{
  const {s,p,e}=duel();
  p.hp=4;e.hp=1;e.x=p.x+118;
  L.step(s,[{attack:true}]);
  assert.equal(s.enemies.length,0);assert.equal(s.phase,'play');assert.equal(s.drops.length,1);
  tick(s,29,[{x:1}]);assert.equal(s.phase,'scroll');assert.equal(s.lamps,1);
  const score=s.score;
  tick(s,s.clear);assert.equal(s.wave,1);assert.equal(s.players[0].hp,10);
  assert.equal(s.score,score);assert.equal(s.save.score,score);
});
test('timeout, team defeat and fresh restart produce stable, independent states',()=>{
  const s=L.create();s.time=1;L.step(s);assert.equal(s.phase,'lost');
  const t=s.tick;tick(s,50,[{attack:true}]);assert.equal(s.tick,t);
  const b=L.create('short',2);b.players[1].hp=0;L.step(b);assert.equal(b.phase,'play');
  b.players[0].hp=0;L.step(b);assert.equal(b.phase,'lost');
  const fresh=L.create();
  assert.deepEqual([fresh.tick,fresh.lamps,fresh.score,fresh.wave,fresh.phase],[0,0,0,0,'play']);
  tick(fresh,1800);assert.equal(fresh.phase,'lost');
});
test('checkpoint restores the wave formation without duplicating later score or boons',()=>{
  const s=L.create('long',2,37);
  assert.equal(L.choose(s,'hide'),false);
  s.phase='gift';assert.ok(L.choose(s,'hide'));assert.equal(s.players[1].max,13);
  s.phase='gift';assert.equal(L.choose(s,'hide'),false);assert.ok(L.choose(s,'glow'));
  assert.equal(s.time,55*60);
  const original=JSON.stringify(s);
  tick(s,70,[{ball:true}]);s.score+=1000;
  assert.equal(JSON.stringify(L.restore(JSON.stringify(s.save))),original);
});
test('bad checkpoints are rejected, including inherited and duplicated perk names',()=>{
  const base=L.create('long').save;
  for(const bad of [null,'{',{},false,'null',...[
    {v:3},{count:0},{score:-1},{lamps:Infinity},{seed:1.5},{wave:3},{stage:1},{stage:1,perks:['constructor']},
    {stage:2,perks:['hide','hide']},{stage:5,perks:['claw','hide','silk','spring','glow']}
  ].map(x=>({...base,...x}))])assert.equal(L.restore(bad),null);
});
test('local save round trip, separate records, corrupt data and write refusal',()=>{
  const kv=new Map();
  const open=()=>({getItem:k=>kv.get(k)??null,setItem:(k,v)=>kv.set(k,v),removeItem:k=>kv.delete(k)});
  const a=storage(open,L);
  a.save(L.create('long',2,333).save);a.sound(false);
  for(const score of [20,75,13])a.record({mode:'short',count:2,score});
  a.record({mode:'long',count:1,score:28});
  const b=storage(open,L);
  assert.equal(b.state.long.seed,333);assert.equal(b.state.sound,false);
  assert.deepEqual(b.state.records,{short2:75,long1:28});
  assert.ok([...kv.keys()].every(k=>k.startsWith('lantern.')));
  b.save(null);assert.equal(storage(open,L).state.long,null);
  kv.set('lantern.v1.street','{bad');
  const c=storage(open,L);assert.equal(c.state.long,null);assert.ok(c.state.warning);
  const blocked=storage(()=>{throw Error('no access');},L);
  blocked.save(L.create('long').save);blocked.sound(false);assert.ok(blocked.state.long);
  assert.ok(blocked.state.warning);
  const quota=storage(()=>({...open(),setItem(){throw Error('quota');}}),L);
  quota.save(L.create('long').save);assert.ok(quota.state.long);assert.match(quota.state.warning,/写入/);
});

// Only public movement and action inputs. No changes to combat state or wave timers.
function run(mode,count){
  let s=L.create(mode,count,4),keys=[];
  const bosses=new Set(),formations=new Set();
  for(let t=1;t<=30000;t++){
    if(t%10===1){
      keys=s.players.map(p=>{
        const e=[...s.enemies].sort((a,b)=>L.dist(p,a)-L.dist(p,b))[0]||s.drops[0]||p;
        const x=e.x-p.x,y=e.y-p.y;
        return {x:Math.abs(x)>70?Math.sign(x):0,y:Math.abs(y)>20?Math.sign(y):0,
          attack:true,ball:true,leap:Math.abs(x)>170&&Math.abs(x)<320,
          drum:s.enemies.some(a=>a.wind>0&&a.wind<=14)};
      });
    }
    L.step(s,keys);
    formations.add(s.stage+'-'+s.wave);
    if(s.enemies.some(e=>e.boss))bosses.add(L.streets[s.stage].boss);
    if(s.phase==='gift'){
      assert.ok(L.choose(s,['claw','silk','hide','spring'][s.stage]));
      s=L.restore(JSON.stringify(s.save));
    }
    if(['won','lost'].includes(s.phase))break;
  }
  assert.equal(s.phase,'won','street '+s.stage+' wave '+s.wave);
  assert.equal(bosses.size,mode==='short'?1:5);
  assert.equal(formations.size,bosses.size*3);
  assert.ok(s.lamps>10&&s.catches>0&&s.parries>0&&s.score>0);
  const score=s.score;tick(s,100,keys);assert.equal(s.score,score);
}
for(const mode of ['short','long'])for(const count of [1,2])
  test('playable to victory via normal inputs: '+mode+' / '+count+'P',()=>run(mode,count));
