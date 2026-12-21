'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {join,resolve}=require('node:path');
const {readFileSync}=require('node:fs');
const {WASI}=require('node:wasi');
const root=resolve(join(__dirname,'..','release'));
const {League,makeRod,standing}=require(join(root,'island','league.cjs'));
const {Profiles,validSave}=require(join(root,'island','profile.cjs'));
function roomTest(t){
  let time=1800000000000;
  const db=new Profiles(':memory:');
  const league=new League(db);clearInterval(league.ticker);league.now=()=>time;
  const say=(peer,op,extra={})=>league.message(peer,{op,...extra});
  const tick=ms=>{time+=ms;league.update();};
  function connect(name,key,force=false){
    const peer={readyState:1,bufferedAmount:0,frames:0,send(msg){
      if(Buffer.isBuffer(msg)){this.frames++;return;}
      const p=JSON.parse(msg);this[p.type]=p;
    },close(){this.readyState=3;}};
    say(peer,'bind',{name,key,force,rulesVersion:league.scoring.version,playVersion:3});return peer;
  }
  t.after(()=>{league.close();db.close();});
  return {db,league,connect,say,tick};
}
function island(){
  const core=new WebAssembly.Module(readFileSync(join(root,'public','island','game.wasm')));
  let game,save,rendered=0,meshes=0;
  const wasi=new WASI({version:'preview1'});
  const hooks={
    clock:()=>1714923000,calendar:()=>20240505,control(){},waves(){},sound(){},
    hud(){return 0;},mesh(){return meshes++;},
    render(){rendered++;},
    store:(op,ptr,n)=>{
      if(op<2)return 0;
      save=Buffer.from(game.memory.buffer,ptr,n).toString('base64');return 1;
    }
  };
  const instance=new WebAssembly.Instance(core,{wasi_snapshot_preview1:wasi.wasiImport,island:hooks});
  wasi.initialize(instance);game=instance.exports;game.init(1400,900,221,0);
  const state=game.frame(.015);
  assert.ok(meshes>=40);assert.ok(rendered>=2);assert.equal(state,0);
  game.keys(32,1);game.keys(32,0);assert.equal(game.frame(.019)&7,1);
  game.keys(32,1);game.frame(.26);game.keys(32,0);
  assert.equal((game.frame(.02)>>8)&15,2);
  game.competition(1,1);
  return {game,save};
}
test('Mass curve, actual splash zone and old-result separation',t=>{
  const {league,connect,db,say}=roomTest(t);
  const a=connect('校准玩家');
  const rules=a.account.scoring;
  assert.deepEqual(rules,{version:2,zones:[70,200,380],rarity:25,perfect:50,weights:[[1,40],[3,80],[7,120]]});
  const rod=makeRod(league.rules,5,0);
  let prev=0;
  for(let g=0;g<=76500;g++){
    const n=rod.scoringRule(4,g);
    assert.ok(n>=prev);assert.equal(n,Math.round(40*Math.log2(1+g/1000)));
    prev=n;
  }
  // A pre-weight result has no breakdown. It must stay in history unchanged.
  db.score.run('old-round',a.player.id,12345,0,90,1700,15,6740,1,1);
  assert.equal(db.history.get(a.player.id).points,1700);
  assert.equal(db.history.get(a.player.id).rules,1);
  assert.equal(db.stats.get(a.player.id).wins,1);
  assert.equal(db.stats.get(a.player.id).best,0);
  assert.equal(db.leaders.all(90,0).length,0);
  a.rulesVersion=1;say(a,'create');assert.match(a.error.message,/刷新/);
  assert.equal(league.rooms.size,0);
  const sample={score:620,grams:2620,best:1450,catches:2};
  for(const field of ['score','grams','best','catches']){
    assert.ok(standing({...sample,[field]:sample[field]+1},sample)<0);
  }
  assert.equal(standing({...sample},sample),0);
});
test('Interrupted charge returns to aim, including tab takeover and lost connections',t=>{
  const {league,connect,say,tick}=roomTest(t);
  const a=connect('晚潮'),b=connect('初晴');
  say(a,'create',{site:2,duration:180});say(b,'join',{id:a.room.id});say(a,'start');tick(4000);
  const seat=league.seat.get(b.player.id).players.get(b.player.id);
  const charge=p=>{say(p,'input',{cmd:10,value:0});tick(260);assert.equal(seat.sim.stat(7),1);};
  charge(b);say(b,'input',{cmd:17,value:0});tick(35);assert.equal(seat.sim.stat(7),0);
  charge(b);const next=connect(b.account.name,b.account.key,true);
  tick(60);assert.equal(seat.sim.stat(7),0);assert.equal(next.room.state,'racing');
  charge(next);league.logout(next);tick(2300);assert.equal(seat.sim.stat(7),0);
  const last=connect(next.account.name,next.account.key);charge(last);
  say(last,'input',{cmd:11,value:0});tick(80);assert.equal(seat.sim.stat(7),2);
  league.logout(last);tick(920);assert.equal(seat.sim.stat(7),3);
});
test('Three different landings accumulate per-fish points even when the selected marker differs',t=>{
  const {league}=roomTest(t);
  const sim=makeRod(league.rules,49388,0);
  let total=0,grams=0,weight=0,area=0;
  for(let i=0;i<3;i++){
    sim.input(13,(i+1)%3);sim.input(10,0);
    sim.step([.25,.779,1.386][i]);sim.input(11,0);
    let pulling=false;
    for(let j=0;j<2000;j++){
      sim.step(.04);
      const phase=sim.stat(7);
      if(phase===7)break;
      assert.notEqual(phase,8);
      if(phase===4){sim.input(10,0);pulling=true;}
      if(phase!==5)continue;
      const strain=sim.stat(9);
      if(pulling&&strain>550){sim.input(11,0);pulling=false;}
      if(!pulling&&strain<373){sim.input(10,0);pulling=true;}
      sim.input(14,-sim.stat(10));
      if(strain<400&&!sim.stat(10))sim.input(12,0);
    }
    assert.equal(sim.stat(7),7);assert.equal(sim.stat(16),i);
    assert.equal(sim.stat(1),i+1);
    const caught=sim.stat(5),add=Math.round(40*Math.log2(1+caught/1000));
    const zone=[70,200,380][i];
    const bonus=[0,0,0,25,25,50,50,75][sim.stat(4)%8]+50*sim.stat(6);
    assert.equal(sim.stat(3),zone+add+bonus);
    grams+=caught;weight+=add;total+=zone+add+bonus;area+=zone;
    assert.equal(sim.stat(0),total);assert.equal(sim.stat(11),grams);
    assert.equal(sim.stat(12),weight);assert.equal(sim.stat(13),area);
    sim.input(16,0);
  }
  sim.start(49388,2);
  for(const index of [0,1,2,3,11,12,13,14,15,17])assert.equal(sim.stat(index),0);
});
test('Every zone can produce each find. Points post once, and finds never inflate mass or fish count',t=>{
  const {league}=roomTest(t);
  const sim=makeRod(league.rules,3251,0,1);
  const limits=[[0,0],[48,73],[88,128],[154,220]];
  for(let z=0;z<3;z++){
    const samples=new Set(),prizes=new Set();
    for(let personal=1;personal<=512;personal++){
      sim.start(3251,0,personal);sim.input(13,z);sim.input(10,0);
      sim.step([.25,.779,1.386][z]);sim.input(11,0);
      const relic=sim.stat(20);
      if(!relic){samples.add(sim.stat(5));continue;}
      if(prizes.has(relic))continue;
      assert.equal(sim.stat(0),0);
      let pulling=false;
      for(let n=0;n<1700&&sim.stat(7)!==7;n++){
        sim.step(.04);
        if(sim.stat(7)===4){sim.input(10,0);pulling=true;}
        if(sim.stat(7)!==5)continue;
        const strain=sim.stat(9);
        if(pulling&&strain>550){sim.input(11,0);pulling=false;}
        if(!pulling&&strain<373){sim.input(10,0);pulling=true;}
        sim.input(14,-sim.stat(10));
        if(strain<400&&!sim.stat(10))sim.input(12,0);
      }
      assert.equal(sim.stat(7),7);assert.equal(sim.stat(18),1);
      for(const k of [1,2,5,11,12,14,17])assert.equal(sim.stat(k),0);
      const reward=sim.stat(21),[low,high]=limits[relic];
      assert.ok(reward>=low&&reward<=high);
      const expected=[70,200,380][z]+reward+50*sim.stat(6);
      assert.equal(sim.stat(19),reward);assert.equal(sim.stat(0),expected);
      sim.step(1);sim.input(16,0);sim.input(16,0);sim.step(1);
      assert.equal(sim.stat(0),expected);assert.equal(sim.stat(18),1);
      prizes.add(relic);
    }
    assert.ok(samples.size>200);assert.deepEqual([...prizes].sort(),[1,2,3]);
  }
  sim.start(78,2,489);
  for(const k of [0,1,2,3,18,19,20,21])assert.equal(sim.stat(k),0);
});
test('Live and final standings agree on ties, mass and withdrawals',t=>{
  const {league,connect,say,tick}=roomTest(t);
  const [a,b,c,d,e]=['浮光','帆影','大潮','海岸','檐风'].map(n=>connect(n));
  say(a,'create',{site:0,duration:90});
  for(const p of [b,c,d,e])say(p,'join',{id:a.room.id});
  say(a,'start');tick(4000);
  assert.deepEqual(a.room.players.map(p=>p.place),[1,1,1,1,1]);
  const r=league.seat.get(a.player.id);
  for(const p of r.players.values())Object.assign(p,{score:120,grams:1234,best:1234,catches:1});
  r.players.get(b.player.id).grams++;
  r.players.get(a.player.id).score++;
  say(e,'leave');tick(301);
  assert.deepEqual(a.room.players.map(p=>p.place),[1,2,3,3,0]);
  assert.equal(a.room.players[1].id,b.player.id);
  tick(90000);assert.equal(a.room.state,'over');
  assert.deepEqual(a.room.players.map(p=>p.place),[1,2,3,3,0]);
});
test('Countdown cancels on lost peer, transfers ownership and retires empty rooms',t=>{
  const {league,connect,say,tick}=roomTest(t);
  const a=connect('松竹'),b=connect('港湾'),c=connect('星夜');
  say(a,'create',{site:2,duration:180});
  const id=a.room.id;
  say(b,'join',{id});say(a,'start');tick(3900);league.logout(a);tick(100);
  assert.equal(b.room.state,'waiting');
  assert.equal(league.rooms.get(id).players.get(b.player.id).sim,null);
  say(c,'join',{id});tick(20100);
  assert.equal(b.room.host,b.player.id);assert.equal(b.room.players.length,2);
  say(b,'start');tick(4000);tick(179999);assert.equal(c.room.state,'racing');
  tick(1);assert.equal(c.room.state,'over');assert.equal(c.room.duration,180);
  assert.equal(c.stats.stats.wins,0);assert.equal(c.stats.stats.games,1);
  say(b,'leave');assert.equal(c.room.host,c.player.id);tick(180001);
  assert.equal(league.rooms.size,0);assert.equal(league.seat.size,0);
});
test('Guest save validates and cannot be replayed over a more recent revision',t=>{
  const {db,connect,say}=roomTest(t);
  const {save}=island();
  assert.equal(validSave(save),true);
  const a=connect('北屿');
  say(a,'save',{save,rev:0});assert.equal(a.saved.rev,1);
  const broken=Buffer.from(save,'base64');broken[49]^=128;
  say(a,'save',{save:broken.toString('base64'),rev:1});assert.ok(a.conflict);
  assert.equal(db.save(a.player.id,save,0,false),null);
  assert.equal(db.lookup.get('北屿').saved,save);
  assert.equal(db.lookup.get('北屿').rev,1);
});
test('Nickname ownership, normalization, session switch and device resume',t=>{
  const {connect,league}=roomTest(t);
  const first=connect('潮声 A');
  assert.ok(first.player);
  for(const name of ['潮声 ａ','潮声 a','潮声   A','<b>','-','\\n','字'.repeat(13)]){
    assert.ok(connect(name).denied);
  }
  const key=first.account.key;
  assert.ok(connect('潮声 A',key).busy);
  const second=connect('潮声 A',key,true);
  assert.ok(first.switched);assert.ok(!first.player);assert.equal(second.player.id,first.account.id);
  league.logout(first);
  assert.equal(league.users.size,1);
});
test('Eight simultaneous rods, fixed server deadlines, reconnect and rematch',t=>{
  const {db,connect,league,say,tick}=roomTest(t);
  const peers=Array.from({length:9},(_,i)=>connect('小渔'+i));
  say(peers[0],'create',{site:1,duration:90});
  const r=league.seat.get(peers[0].player.id);
  say(peers[0],'start');assert.equal(r.state,'waiting');
  for(let i=1;i<9;i++)say(peers[i],'join',{id:r.id});
  assert.equal(r.players.size,8);assert.ok(peers[8].error);
  say(peers[2],'start');assert.equal(r.state,'waiting');
  say(peers[0],'start');assert.equal(r.state,'countdown');tick(3999);
  assert.equal(r.state,'countdown');tick(1);assert.equal(r.state,'racing');
  const input=(p,cmd,value=0)=>say(p,'input',{cmd,value,score:99999});
  const {game}=island();
  for(let i=0;i<8;i++){
    const sim=r.players.get(peers[i].player.id).sim;
    const dst=game.packet(sim.bytes());assert.ok(dst);
    new Uint8Array(game.memory.buffer,dst,sim.bytes()).set(new Uint8Array(sim.memory.buffer,sim.frame(),sim.bytes()));
    game.sync();assert.ok(game.frame(.03)&8192);
    say(peers[i],'score',{points:99999});input(peers[i],13,i%3);input(peers[i],10);
  }
  let pull=Array(8).fill(false);
  for(let step=0;step<1250;step++){
    tick(40);
    for(let i=0;i<8;i++){
      const p=peers[i],rod=r.players.get(p.player.id),sim=rod.sim,phase=sim.stat(7);
      if(phase===1&&step>=[5,17,31][i%3])input(p,11);
      if(phase===4){input(p,10);pull[i]=true;}
      if(phase!==5)continue;
      const strain=sim.stat(9);
      if(pull[i]&&strain>550){input(p,11);pull[i]=false;}
      if(!pull[i]&&strain<373){input(p,10);pull[i]=true;}
      input(p,14,-sim.stat(10));
      if(strain<374&&!sim.stat(10))input(p,12);
    }
  }
  for(const p of r.players.values()){
    assert.equal(p.catches+p.finds,1);assert.equal(p.grams,p.best);
    assert.equal(p.best>0,Boolean(p.catches));
    assert.equal(p.treasure>0,Boolean(p.finds));
    assert.equal(p.weight,Math.round(40*Math.log2(1+p.grams/1000)));
    assert.equal(p.weight,p.last.weight);assert.equal(p.score,p.last.points);
    assert.equal(p.zone,[70,200,380][p.last.depth]);
    assert.equal(p.rare,[0,0,0,25,25,50,50,75][p.last.fish%8]);
    assert.equal(p.perfect,p.last.perfect?50:0);
    assert.equal(p.score,p.weight+p.rare+p.zone+p.perfect+p.treasure);
  }
  const old=peers[4],prevId=old.player.id,before=r.players.get(prevId).score;
  league.logout(old);tick(5500);
  peers[4]=connect(old.account.name,old.account.key);
  assert.equal(peers[4].room.id,r.id);assert.equal(r.players.get(prevId).score,before);
  tick(34499);assert.equal(r.state,'racing');tick(1);assert.equal(r.state,'over');
  const records=db.db.prepare('SELECT * FROM scores ORDER BY place').all();
  assert.equal(records.length,8);assert.ok(records[0].won);assert.ok(records[0].points>=records[7].points);
  assert.equal(db.db.prepare('SELECT count(*) AS n FROM score_details WHERE rules=2').get().n,8);
  for(const p of r.players.values()){
    const entry=db.history.get(p.id);assert.equal(entry.points,p.score);assert.equal(entry.grams,p.grams);
    assert.equal(entry.weight,p.weight);assert.equal(entry.rules,2);
    assert.equal(entry.finds,p.finds);assert.equal(entry.treasure,p.treasure);
    assert.equal(db.stats.get(p.id).best,p.score);
  }
  for(let i=0;i<8;i++)assert.deepEqual(peers[i].room.players,peers[0].room.players);
  say(peers[0],'again');assert.equal(r.state,'waiting');
  assert.ok([...r.players.values()].every(p=>p.catches===0&&!p.sim&&!p.weight&&!p.grams&&!p.perfect&&!p.zone&&!p.rare&&!p.finds&&!p.treasure));
  say(peers[0],'start');tick(4000);
  say(peers[1],'leave');say(peers[1],'create',{duration:180,site:2});
  const next=league.seat.get(peers[1].player.id);
  assert.notEqual(next,r);tick(90000);
  assert.equal(league.seat.get(peers[1].player.id),next);assert.equal(peers[1].room.id,next.id);
  say(peers[0],'leave');assert.equal(r.host,peers[2].player.id);
});
test('钓鱼竞赛仅限等待中的房主修改水域和时长',t=>{
  const {connect,say}=roomTest(t);
  const a=connect('春潮'),b=connect('夏夜');
  say(a,'create',{site:0,duration:90});
  say(b,'join',{id:a.room.id});
  say(b,'settings',{site:2,duration:180});
  assert.match(b.error.message,/房主/);
  assert.equal(a.room.site,0);
  say(a,'settings',{site:9,duration:1});
  assert.match(a.error.message,/无效/);
  say(a,'settings',{site:1,duration:180});
  assert.deepEqual([b.room.site,b.room.duration],[1,180]);
  say(a,'start');
  say(a,'settings',{site:2,duration:90});
  assert.deepEqual([a.room.site,b.room.duration],[1,180]);
});
