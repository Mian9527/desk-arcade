'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../release/public/gdy/rules.js');
const Game=require('../release/gdy-game.cjs');
const {GdyRooms}=require('../release/gdy-room.cjs');
const {run}=require('./gdy-sim.cjs');
const packFor=n=>Array.from({length:n>=5?108:54},(_,i)=>i);
function game(n=3,opts={},dealer=0){
  return Game.create(Array.from({length:n},(_,i)=>({name:String(i),face:i})),opts,dealer,packFor(n));
}
function sample(hands,deck=[],opts={}){
  const g=game(hands.length,opts);
  g.players.forEach((p,i)=>p.hand=hands[i]);g.deck=deck;return g;
}
const play=(g,...cards)=>Game.act(g,g.turn,{op:'play',cards});
const pass=g=>Game.act(g,g.turn,{op:'pass'});
function rejected(g,fn,pattern){
  const before=JSON.stringify(g);
  assert.throws(fn,pattern);assert.equal(JSON.stringify(g),before);
}
const form=(...ids)=>R.forms(ids)[0];
test('干瞪眼 · 2 至 4 人用一副，5 至 6 人用两副，不采信客户端指定的牌数',()=>{
  for(const [n,left] of [[2,43],[3,38],[4,33],[5,82],[6,77]]){
    const size=n>=5?108:54,players=Array.from({length:n},(_,i)=>({name:String(i)}));
    const g=Game.create(players,{deckSize:n>=5?54:108},0);
    assert.equal(g.deck.length,left);
    assert.equal(Game.view(g,0).deckSize,size);
    assert.deepEqual([...g.deck,...g.players.flatMap(p=>p.hand)].sort((a,b)=>a-b),packFor(n));
    assert.deepEqual(Game.shuffle(n).sort((a,b)=>a-b),packFor(n));
    assert.throws(()=>Game.create(players,{},0,packFor(n>=5?4:5)),/牌组/);
    for(const id of [-1,0,size]){
      const invalid=packFor(n);invalid[size-1]=id;
      assert.throws(()=>Game.create(players,{},0,invalid),/牌组/);
    }
  }
});
test('干瞪眼 · 两副牌的同面牌可组成对子、连对和炸弹，单出一张后保留另一张',()=>{
  for(let i=0;i<54;i++){
    assert.equal(R.label(i),R.label(i+54));assert.equal(R.rank(i),R.rank(i+54));
  }
  assert.equal(R.label(54),'黑桃3');assert.equal(R.label(105),'方块2');
  assert.equal(form(54).kind,'single');assert.equal(form(108),undefined);
  assert.equal(form(0,54).kind,'pair');assert.equal(form(54,54),undefined);
  assert.equal(form(0,54,4,58).kind,'chain');assert.equal(form(1,55,54).kind,'bomb');
  assert.equal(form(0,54,1,55).n,4);assert.equal(form(54,58,62).kind,'run');
  assert.equal(R.wildText(form(54,58,62)),'');
  const g=sample([[0,54,13],[1,8],[19,20],[22,23],[25,26]],[56]);
  rejected(g,()=>play(g,54,54),/选择/);
  play(g,54);assert.deepEqual(g.players[0].hand,[0,13]);
  for(let i=0;i<4;i++)pass(g);
  assert.deepEqual(g.players[0].hand,[0,56,13]);
  assert.equal(g.players[0].fresh,56);
  assert.equal(R.suggest(g.players[0].hand,null,g.rules).some(m=>m.kind==='pair'),true);
});
test('干瞪眼 · 四张王分别作为百搭，任意两王是王炸，第二副普通牌不当王',()=>{
  for(const j of [52,53,106,107]){
    assert.equal(form(j),undefined);assert.equal(R.label(j),j%2?'大王':'小王');
    assert.equal(R.wildText(form(54,j)),R.label(j)+'当3');
    assert.equal(R.forms([102,j],null,{wildTwo:false}).length,0);
    for(const k of [52,53,106,107])if(j!==k)assert.equal(form(j,k).kind,'rocket');
  }
  assert.equal(form(54,66),undefined);
  assert.equal(form(106,107,52),undefined);
  assert.equal(R.follow(form(48),R.suggest([54,62],form(48),{})),'要不起');
  assert.equal(Game.choose([0,54+12],form(48),{},[5]).op,'pass');
  assert.equal(Game.choose([4,54],form(0),{},[5]).op,'play');
});
test('干瞪眼 · 双副牌记按实体牌扣减，8 张同点和 4 张王独立计数',()=>{
  const counts=R.unseen(108,[0,54,1,52,106,107,102]);
  assert.equal(counts[3],5);assert.equal(counts[4],8);assert.equal(counts[15],7);assert.equal(counts[16],1);
  assert.equal(counts.reduce((a,b)=>a+b),101);
  assert.equal(R.unseen(54,[52])[16],1);
});
test('干瞪眼 · 接牌提示只列出本人真正可用的点数、百搭牌型和炸弹',()=>{
  const tip=(top,hand,opts={})=>R.follow(top,R.suggest(hand,top,opts));
  assert.equal(tip(form(16),[20,25]),'可接 8');
  assert.equal(tip(form(16),[20,48,28,29,30]),'可接 8、2 或炸弹');
  assert.equal(tip(form(16,17),[20,52]),'可接 对 8');
  assert.equal(tip(form(16,17),[48,52],{wildTwo:false}),'要不起');
  assert.equal(tip(form(0,4,8),[4,8,12]),'可接 顺子 4–6');
  assert.equal(tip(form(0,1,4,5),[4,5,8,9]),'可接 连对 4–5');
  assert.equal(tip(form(48),[20,21,22]),'可接 炸弹');
  assert.equal(tip(form(0,1,2,3),[52,53]),'可接 王炸');
  assert.equal(tip(form(52,53),[0,1,2,3]),'要不起');
  assert.equal(R.invalid([24],form(16),{},R.suggest([20,24],form(16),{})),'可接 8');
});

test('干瞪眼 · 牌局中每个座位都能看到全桌累计分，其他人的手牌仍保密',()=>{
  const totals=[-13,61,0,8,-32,-24];
  const g=Game.create(totals.map((total,i)=>({name:String(i),face:i,total})),{},4,packFor(6));
  for(let seat=0;seat<totals.length;seat++){
    const {players}=Game.view(g,seat);
    assert.deepEqual(players.map(p=>p.total),totals);
    assert.deepEqual(players.map(p=>!!p.hand),totals.map((_,i)=>i===seat));
    assert.ok(players.every(p=>Number.isInteger(p.count)&&!('delta' in p)));
  }
});
test('干瞪眼 · 开局按庄家轮发，牌堆、手牌和汇总信息正确',()=>{
  for(let n=2;n<=6;n++)for(let d=0;d<n;d++){
    const g=game(n,{},d),order=packFor(n);
    assert.equal(g.turn,d);assert.equal(g.deck.length,order.length-1-5*n);
    assert.equal(g.players[d].hand.length,6);
    assert.equal(g.players[(d+1)%n].hand.length,5);
    assert.deepEqual(g.players[d].hand,Array.from({length:6},(_,i)=>order.length-1-i*n).reverse());
    assert.deepEqual([...g.deck,...g.players.flatMap(p=>p.hand)].sort((a,b)=>a-b),order);
  }
  assert.deepEqual(Game.shuffle().sort((a,b)=>a-b),packFor(4));
});
test('干瞪眼 · 2 至 6 人从任意庄位逆时针发牌、出牌、过牌与默认全桌补牌',()=>{
  for(let n=2;n<=6;n++)for(let d=0;d<n;d++){
    const g=game(n,{},d),last=packFor(n).length-1;
    const order=Array.from({length:n},(_,i)=>(d-i+n)%n);
    for(const [i,seat] of order.entries())assert.ok(g.players[seat].hand.includes(last-i));
    const card=g.players[d].hand.find(id=>id%54<52);
    play(g,card);
    for(const s of order.slice(1)){assert.equal(g.turn,s);pass(g)}
    assert.equal(g.turn,d);assert.equal(g.trick,2);
    assert.deepEqual(g.log.map(e=>e.seat),order);
    assert.deepEqual(g.log.at(-1).draw,order);
    assert.deepEqual(order.map(s=>g.players[s].fresh),order.map((_,i)=>last-1-5*n-i));
  }
});
test('干瞪眼 · 单张、对子必须顺接，2 和对 2 分别封顶',()=>{
  for(let i=0;i<13;i++)for(let j=0;j<13;j++){
    const expected=j===i+1||(j===12&&i<12);
    assert.equal(R.beats(form(j*4),form(i*4)),expected);
    assert.equal(R.beats(form(j*4,j*4+1),form(i*4,i*4+1)),expected);
    assert.equal(R.beats(form(j*4,j*4+1),form(i*4)),false);
  }
  assert.equal(R.follow(form(16)),'接 8、2 或炸弹');
  assert.equal(R.follow(form(48)),'只能接炸弹');
});
test('干瞪眼 · 顺子和连对必须等长前移一位，2 不参与，支持短顺玩法',()=>{
  const run=form(0,4,8),chain=form(0,1,4,5);
  assert.equal(run.kind,'run');assert.equal(chain.kind,'chain');
  assert.ok(R.beats(form(4,8,12),run));assert.ok(!R.beats(form(8,12,16),run));
  assert.ok(!R.beats(form(4,8,12,16),run));
  assert.ok(R.beats(form(4,5,8,9),chain));assert.ok(!R.beats(form(8,9,12,13),chain));
  assert.equal(form(36,40,44).kind,'run');
  assert.equal(form(40,44,48),undefined);assert.equal(form(44,45,48,49),undefined);
  for(const ids of [[0,4,8,12],[0,1,4,5,8,9]]){
    assert.equal(R.forms(ids,null,{short:true}).length,0);assert.ok(form(...ids));
  }
});
test('干瞪眼 · 王不能单出，百搭牌可切换解释，跟牌时只保留合法解释',()=>{
  assert.equal(form(52),undefined);assert.equal(form(53),undefined);
  assert.deepEqual(R.forms([52,53]).map(m=>m.kind),['rocket']);
  assert.equal(form(52,20).kind,'pair');assert.equal(form(52,20,21).kind,'bomb');
  assert.equal(form(48,52).low,15);assert.equal(R.forms([48,52],null,{wildTwo:false}).length,0);
  const both=R.forms([4,8,52]);
  assert.deepEqual(both.map(m=>m.values),[[4,5,6],[3,4,5]]);
  assert.deepEqual(both[0].cards,[4,8,52]);assert.deepEqual(both[1].cards,[52,4,8]);
  assert.equal(R.forms([4,8,52],form(0,4,8)).length,1);
  assert.ok(R.forms([52,53,8]).some(m=>m.kind==='bomb'));
  assert.equal(form(0,1,9,52),undefined);
  const g=sample([[4,8,52,40],[10,25]]);
  Game.act(g,0,{op:'play',cards:[4,8,52],key:both[1].key});
  assert.deepEqual(g.top.values,[3,4,5]);assert.equal(R.wildText(g.top),'小王当3');
});
test('干瞪眼 · 同组牌用王补顺子，手选、提示与托管都先取最大的合法顺子',()=>{
  for(const [hand,expected] of [
    [[52,4,8],[4,5,6]],[[24,53,28,44],[9,10,11]],[[24,28,52,53],[9,10,11,12]],
    [[106,90,94],[12,13,14]],[[40,44,53],[12,13,14]],[[52,24,32],[9,10,11]]
  ]){
    const best=R.suggest(hand,null,{})[0];
    assert.deepEqual(best.values,expected);
    assert.deepEqual(R.forms(best.cards)[0].values,expected);
    assert.equal(Game.choose(hand,null,{},[4]).key,best.key);
    const g=sample([hand,[0,1]]);
    play(g,...best.cards);
    assert.deepEqual(g.top.values,expected);
  }
  const lower=R.suggest([20,24,52],form(12,16,20),{short:true});
  assert.deepEqual(lower.map(m=>m.values),[[7,8,9]]);
  assert.deepEqual(R.suggest([8,4,52],null,{short:true}).filter(m=>m.kind==='run').map(m=>m.low),[4,3]);
});
test('干瞪眼 · 玩家可点选同一组牌的每个大小，服务器按选中的顺子结算',()=>{
  const hand=[24,28,52,53];
  const all=R.forms(hand).filter(m=>m.kind==='run');
  assert.deepEqual(all.map(m=>m.low),[9,8,7]);
  for(const move of all){
    const g=sample([[...hand,45],[3,4]]);
    Game.act(g,0,{op:'play',cards:hand.slice().reverse(),key:move.key});
    assert.deepEqual(g.top.values,move.values);
    assert.equal(g.log.at(-1).move.key,move.key);
    assert.deepEqual(g.players[0].hand,[45]);
  }
  const g=sample([[16,20,24,44],[25,28,52,45]]);
  play(g,16,20,24);
  rejected(g,()=>Game.act(g,1,{op:'play',cards:[25,28,52],key:'run-9-3'}),/确认大小王/);
  play(g,25,28,52);
  assert.deepEqual(g.top.values,[8,9,10]);
});
test('干瞪眼 · 三炸四炸同长度可跳，王炸最大，打出的炸弹各翻一倍',()=>{
  const triple=form(48,49,50),four=form(0,1,2,3),rocket=form(52,53);
  assert.ok(R.beats(triple,form(48)));assert.ok(R.beats(triple,form(4,5,6)));
  assert.ok(R.beats(four,triple));assert.ok(!R.beats(triple,four));
  assert.ok(R.beats(rocket,four));assert.ok(!R.beats(rocket,rocket));
  const g=sample([[48,49,50,21],[52,53],[0,1,2,3,22,23]]);
  play(g,48,49,50);play(g,0,1,2,3);play(g,52,53);
  assert.equal(g.phase,'end');assert.equal(g.winner,1);
  assert.deepEqual(g.players.map(p=>p.delta),[-8,24,-16]);
  assert.equal(g.players[1].wins,1);
});
test('干瞪眼 · 第四炸仍可压牌，炸弹封顶八倍，关牌单独结算',()=>{
  const g=sample([[0,1,2,20],[21],[52,53],[8,9,10,22],[4,5,6,23]]);
  play(g,0,1,2);play(g,4,5,6);play(g,8,9,10);play(g,52,53);
  assert.equal(g.bombs,4);
  assert.deepEqual(g.players.map(p=>p.delta),[-8,-16,40,-8,-8]);
  assert.deepEqual([0,1,2,3,4,12].map(R.bombMultiplier),[1,2,4,8,8,8]);
});
test('干瞪眼 · 连续过牌才收圈，接牌后此前放弃者可再次接牌',()=>{
  const g=sample([[0,28],[4,36],[8,16]],[53,52],{all:false});
  play(g,0);pass(g);play(g,4);pass(g);
  assert.equal(g.turn,2);play(g,8);pass(g);const event=pass(g);
  assert.equal(g.turn,2);assert.equal(g.trick,2);assert.equal(g.top,null);
  assert.deepEqual(event.draw,[2]);assert.equal(g.players[2].fresh,52);
  assert.equal(g.deck.length,1);
  play(g,16,52);assert.equal(g.winner,2);assert.equal(g.deck.length,1);
});
test('干瞪眼 · 全桌补牌从赢家开始，牌堆不够时在中途停止，不重复发',()=>{
  const g=sample([[0,1],[8,9],[4,5]],[23,24],{all:true});
  play(g,0);play(g,4);play(g,8);pass(g);const ev=pass(g);
  assert.deepEqual(ev.draw,[1,0]);assert.equal(g.turn,1);
  assert.deepEqual(g.players.map(p=>p.fresh),[23,24,null]);assert.equal(g.deck.length,0);
  play(g,9);pass(g);pass(g);assert.equal(g.players[1].hand.length,1);assert.equal(g.trick,3);
  play(g,24);assert.equal(g.phase,'end');
});

test('干瞪眼 · 有牌必接与自愿放弃互不影响，非法出牌不改变局面',()=>{
  const g=sample([[4,5,7,3],[16,17],[9,12]],[],{forced:true});
  rejected(g,()=>pass(g),/先出/);
  rejected(g,()=>Game.act(g,1,{op:'play',cards:[9]}),/轮/);
  for(const bad of [undefined,null,[],[9],[4,4],[-1],['4'],[63],[{}],[4,3]]){
    rejected(g,()=>Game.act(g,0,{op:'play',cards:bad}),/选择|牌型/);
  }
  rejected(g,()=>Game.act(g,0,{op:'play',cards:[4],key:'rocket-16-2'}),/用法/);
  play(g,4);rejected(g,()=>pass(g),/必接/);
  rejected(g,()=>play(g,12),/接/);
  g.rules.forced=false;pass(g);
  g.rules.forced=true;pass(g);assert.equal(g.top,null);
});
test('干瞪眼 · 仅剩王不能单出，摸空手动让先，全部卡王时平局',()=>{
  const g=sample([[0,52],[22,38]]);
  play(g,0);pass(g);
  assert.equal(g.turn,0);assert.equal(g.top,null);assert.equal(g.trick,2);
  const ev=pass(g);
  assert.equal(ev.pass,true);assert.equal(g.turn,1);assert.equal(g.top,null);assert.equal(g.trick,2);
  play(g,22);pass(g);play(g,38);
  assert.equal(g.winner,1);assert.equal(g.players[0].delta,-1);
  const draw=sample([[0,52],[4,53]]);
  play(draw,0);play(draw,4);pass(draw);assert.equal(draw.winner,-1);
  assert.deepEqual(draw.players.map(p=>p.delta),[0,0]);
  const refill=sample([[0,52],[8,9]],[39]);play(refill,0);pass(refill);
  assert.equal(refill.turn,0);play(refill,39,52);assert.equal(refill.winner,0);
});
test('干瞪眼 · 开局一手出完直接结算，关牌个人翻倍，未发底牌隐藏',()=>{
  const g=sample([[0,4,8,12,16,20],[23,24,25,26,27],[30,36,37,38,39]],[51]);
  play(g,0,4,8,12,16,20);
  assert.equal(g.phase,'end');assert.equal(g.winner,0);
  assert.deepEqual(g.players.map(p=>p.delta),[20,-10,-10]);
  const view=Game.view(g,2);
  assert.ok(view.players.every(p=>p.hand));assert.equal(view.deck,undefined);assert.equal(view.left,1);
  rejected(g,()=>play(g,24),/结束/);
});
test('干瞪眼 · 补牌仅向本人发牌面，历史只含公开出的牌，不泄露对手或底牌',()=>{
  const g=sample([[0,8],[24,25],[40,41]],[53,52],{all:true});
  play(g,0);pass(g);pass(g);
  const view=Game.view(g,0);
  assert.deepEqual(view.players[0].hand,[8,52]);assert.equal(view.players[0].fresh,52);
  assert.equal(view.players[2].count,3);assert.equal(view.players[2].hand,undefined);
  assert.equal(view.players[2].fresh,undefined);
  assert.equal(view.deck,undefined);
  assert.ok(!JSON.stringify(view).includes('53'));
  assert.deepEqual(view.log[2].draw,[0,2]);
});
test('干瞪眼 · 可选牌型与逐一枚举子集相符，提示不伪造手牌',()=>{
  for(const hand of [[1,3,5,8,9,52,53],[0,54,4,58,52,106,107],[54,55,56,57,52,53,106,107],[37,38,40,44,48,49,52],[8,9,10,11,51,52,53]]){
    for(const top of [null,form(0),form(0,1),form(0,4,8),form(0,1,2),form(0,1,4,5)]){
      for(const opts of [{},{short:true,wildTwo:false}]){
        const moves=R.suggest(hand,top,opts),all=new Set();
        for(let mask=1;mask<1<<hand.length;mask++){
          const ids=hand.filter((id,i)=>mask&(1<<i));
          for(const m of R.forms(ids,top,opts))all.add(m.key);
        }
        for(const m of moves){
          assert.ok(m.cards.every(id=>hand.includes(id)));
          assert.ok(R.forms(m.cards,top,opts).some(v=>v.key===m.key));
        }
        assert.deepEqual(new Set(moves.map(m=>m.key)),all);
        assert.equal(R.hasMove(hand,top,opts),!!moves.length);
      }
    }
  }
});
test('干瞪眼 · 5 种人数与 16 组规则都能正常结束，守恒 54 或 108 张牌与零和积分',()=>{
  for(let n=2;n<=6;n++)for(let i=0;i<16;i++)run(n,7300+i);
});
function mockRoom(t,opts={}){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:30000});
  const rooms=new GdyRooms();
  const peer=()=>({readyState:1,log:[],send(text){this.log.push(JSON.parse(text))}});
  const a=peer(),b=peer(),msg=(ws,op,data={})=>rooms.message(ws,{op,...data});
  msg(a,'create',{name:'甲',seconds:15,...opts});
  const r=a.gdy;msg(b,'join',{name:'乙',code:r.code,autoFace:true});
  t.after(()=>rooms.close());
  return {rooms,r,a,b,peer,msg,tick:ms=>t.mock.timers.tick(ms)};
}
test('干瞪眼 · 房间隔离，聊天不会改变回合，离线可恢复，重复登录失去旧座位',t=>{
  const {rooms,r,a,b,peer,msg,tick}=mockRoom(t);
  const c=peer();msg(c,'create',{name:'甲'});const foreign=c.log.length;
  assert.notEqual(a.log.at(-1).users[0].face,a.log.at(-1).users[1].face);
  assert.throws(()=>msg(b,'start'),/房主/);
  msg(a,'start');const ticket=a.log.at(-1).ticket;
  const rev=r.rev;
  assert.throws(()=>msg(b,'chat',{text:'字'.repeat(121)}),/120/);
  for(let i=0;i<5;i++)msg(b,'chat',{text:'来一局'});
  assert.throws(()=>msg(b,'chat',{text:'限流'}),/太快/);
  assert.equal(c.log.length,foreign);assert.equal(a.log.at(-1).text,'来一局');
  assert.equal(r.rev,rev);
  tick(1000);rooms.logout(a);assert.equal(b.log.at(-1).host,true);
  const fresh=peer();msg(fresh,'resume',{ticket});
  assert.equal(fresh.log.at(-1).me,0);assert.equal(fresh.log.at(-1).rev,rev);
  const second=peer();msg(second,'resume',{ticket});assert.equal(fresh.log.at(-1).type,'gone');
  assert.equal(fresh.gdy,null);assert.equal(second.gdy,r);
  tick(60000);assert.equal(r.rev,rev);
});
test('干瞪眼 · 保留离线座位 30 秒，过期后由电脑接手，空房回收',t=>{
  const {rooms,r,a,b,peer,msg,tick}=mockRoom(t,{seconds:0});
  msg(a,'start');
  const player=[a,b][r.game.turn],other=player===a?b:a;
  const rev=r.rev,ticket=player.log.at(-1).ticket;
  rooms.logout(player);tick(2800);assert.equal(r.rev,rev);
  assert.equal(r.users.length,2);tick(27200);assert.equal(r.users.length,1);
  assert.equal(other.log.at(-1).seatStates[player===a?0:1],'expired');
  tick(1300);assert.ok(r.rev>rev);
  const late=peer();msg(late,'resume',{ticket});assert.equal(late.log.at(-1).type,'gone');
  msg(other,'leave');assert.equal(rooms.rooms.size,0);
});
test('干瞪眼 · 接不上也要玩家亲自点不出，旧版时限和有牌必接均不会自动过牌',t=>{
  const {rooms,r,a,b,msg,tick}=mockRoom(t,{seconds:15,forced:true});
  msg(a,'start');
  r.game=sample([[0,12,20],[36,41]],[24,32],{forced:true});
  rooms.advance(r);
  const initial=r.rev;
  tick(120000);assert.equal(r.rev,initial);assert.ok(!r.users[0].auto);
  msg(a,'play',{rev:r.rev,cards:[0]});
  const before=structuredClone(r.game);
  assert.equal(r.game.turn,1);assert.equal(R.hasMove(r.game.players[1].hand,r.game.top,r.opts),false);
  tick(120000);
  assert.deepEqual(r.game,before);assert.equal(r.rev,initial+1);
  assert.equal(r.users[1].auto,false);
  msg(b,'pass',{rev:r.rev});
  assert.equal(r.rev,initial+2);assert.equal(r.game.trick,2);
  assert.equal(r.game.turn,0);assert.equal(r.game.players[0].fresh,32);
  assert.equal(r.game.log[1].pass,true);
});
test('干瞪眼 · 单人快速模式也停在没牌可接的回合，点托管才交给电脑',t=>{
  const {rooms,peer,msg,tick}=mockRoom(t);
  const u=peer();msg(u,'solo',{size:2,fast:true});
  const r=u.gdy;
  r.game=sample([[36,41],[0,12,20]],[24,32]);r.game.turn=1;
  play(r.game,0);rooms.advance(r);
  const before=r.rev;
  tick(60000);
  assert.equal(r.rev,before);assert.equal(r.game.turn,0);
  msg(u,'auto',{on:true});msg(u,'auto',{on:false});
  tick(5000);assert.equal(r.rev,before);
  msg(u,'auto',{on:true});tick(1);
  assert.equal(r.game.log[1].pass,true);assert.equal(r.rev,before+1);
  msg(u,'auto',{on:false});tick(1500);
  assert.equal(r.game.turn,0);
  const again=r.rev;tick(60000);assert.equal(r.rev,again);
});
test('干瞪眼 · 短暂断线不替人过牌，重连后原座位操作',t=>{
  const {rooms,r,a,b,peer,msg,tick}=mockRoom(t);
  msg(a,'start');
  r.game=sample([[0,8],[29,31]],[20]);play(r.game,0);rooms.advance(r);
  const {ticket,rev}=b.log.at(-1);
  rooms.logout(b);tick(29000);assert.equal(r.rev,rev);
  const back=peer();msg(back,'resume',{ticket});tick(60000);
  assert.equal(r.rev,rev);assert.equal(back.log.at(-1).me,1);
  msg(back,'pass',{rev});assert.equal(r.rev,rev+1);assert.equal(r.game.turn,0);
});
test('干瞪眼 · 公开座位区分托管、断线、回座、离开接手与原生电脑，不带入后续开桌',t=>{
  const {rooms,r,a,b,peer,msg,tick}=mockRoom(t,{fill:3});
  const frame=()=>a.log.at(-1);
  msg(a,'start');
  assert.deepEqual(frame().seatStates,['player','player','bot']);
  msg(b,'auto',{on:true});assert.equal(frame().seatStates[1],'auto');
  msg(b,'auto',{on:false});
  const ticket=b.log.at(-1).ticket;
  rooms.logout(b);tick(29999);
  assert.equal(frame().seatStates[1],'offline');
  const fresh=peer();msg(fresh,'resume',{ticket});tick(2);
  assert.equal(frame().seatStates[1],'player');
  r.game.players[1].total=-4;
  const {name,face}=frame().game.players[1];
  msg(fresh,'leave');
  assert.deepEqual(frame().seatStates,['player','takenOver','bot']);
  const p=frame().game.players[1];
  assert.deepEqual([p.name,p.face,p.total],[name,face,-4]);
  assert.ok(!('hand' in p)&&!('fresh' in p));
  assert.ok(!JSON.stringify(frame()).includes(ticket));
  const late=peer();msg(late,'resume',{ticket});assert.equal(late.log.at(-1).type,'gone');
  msg(a,'auto',{on:true});
  for(let i=0;i<500&&r.game.phase==='play';i++)tick(1400);
  assert.equal(r.game.phase,'end');assert.equal(frame().seatStates[1],'takenOver');
  assert.equal(frame().canAgain,false);
  msg(a,'lobby');assert.equal(frame().seatStates,undefined);
  msg(peer(),'join',{name:'丙',code:r.code});msg(a,'start');
  assert.deepEqual(frame().seatStates,['player','player','bot']);
  assert.equal(frame().game.players[1].name,'丙');assert.equal(frame().game.players[1].total,0);
});
test('干瞪眼 · 正常结算后离席不标记电脑接手，保留结算',t=>{
  const {r,a,b,msg,rooms}=mockRoom(t);
  msg(a,'start');
  r.game=sample([[0],[4]]);play(r.game,0);rooms.advance(r);
  const before=a.log.at(-1).game;
  msg(b,'leave');
  assert.deepEqual(a.log.at(-1).seatStates,['player','left']);
  assert.deepEqual(a.log.at(-1).game,before);
});
