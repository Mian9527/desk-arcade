'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.resolve(__dirname,'../release/public/shisanzhang');
const E=require(path.join(dir,'engine.js'));
const {coast,hk}=E.presets;
const parse=s=>s.split(' ').map(c=>'23456789TJQKA'.indexOf(c[0])+13*'shcd'.indexOf(c[1]));
const score=s=>E.evaluate(parse(s)).value;
const arrange=s=>E.arrange(s.split('/').map(parse));
function random(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const power=arrange('7s 7h 7d/8s 8h 8d 5s 5c/9s 9h 9d 9c Qc');
const weak=arrange('2s 3h 4d/5d 5h 6d 7c 8c/Ts Th Tc Js Jh');
const foul=arrange('As Ah Ac/Ks 4d 7c 8h 9c/2h 2c 3d 3s 6d');

test('ordinary ranks, head restrictions, ace ends, tie breakers',()=>{
  const examples=['2s 4h 6d 9c Ts','As Ad Kc 5h Qs','3d 3s 4s 4h 2d',
    '2s 2h 2d 4s 5s','As 2h 3c 4s 5d','2h 4h 7h 8h 9h','2s 2d 2h 3s 3d','2s 2h 2c 2d 3s','As Ks Qs Js Ts'];
  examples.forEach((s,i)=>assert.equal(E.evaluate(parse(s)).type,i));
  assert.equal(E.evaluate(parse('As 2s 3s')).type,0);
  assert.equal(E.evaluate(parse('Qs Ks As')).type,0);
  assert.ok(score('As 2s 3s 4s 5s')<score('2d 3d 4d 5d 6d'));
  assert.ok(score('2s 3c 4s 5d 6h')>score('As 2d 3d 4c 5c'));
  assert.equal(E.evaluate(parse('Qs Kd Ah 2s 3c')).type,0);
  assert.ok(score('4s 4h Qc')>score('4d 4c Js Ts 9s'));
  assert.ok(score('Ks Kh Ts')<score('Kc Kd Tc 5h 4d'));
  assert.ok(score('7s 7d 6h 6s 2d')>score('7h 7c 5c 5d As'));
  assert.ok(score('6s 6c 6h 2d 2s')>score('5s 5c 5h Kd Ks'));
  assert.equal(score('As Kd 9s'),score('Ah Kc 9h'));
  assert.throws(()=>arrange('As As As/2s 3s 4s 5s 6s/7s 8s 9s Ts Js'));
  assert.equal(arrange('3s 3d 4s/5s 6s 7s 8s 9s/5h 6h 7h 8h 9h').foul,false);
});
test('rewards replace base points, sweep and grand slam, no multiplier on ties',()=>{
  assert.deepEqual([E.pay(0,3),E.pay(1,6),E.pay(1,7),E.pay(1,8),E.pay(2,7),E.pay(2,8)],[3,2,8,10,4,5]);
  const players=[power,weak,weak,weak];
  let r=E.settle(players,coast,0);
  assert.equal(r.pairs.length,6);
  assert.deepEqual(r.pairs[0].parts,[3,2,4]);
  assert.deepEqual(r.delta,[108,-36,-36,-36]);
  assert.deepEqual(E.settle(players,{...coast,slam:false},0).delta,[54,-18,-18,-18]);
  assert.deepEqual(E.settle(players,{...coast,gun:false,slam:false},0).delta,[27,-9,-9,-9]);
  const tied=arrange('2s 4h 3c/5s 5h 5c 6c 9c/As 2c 3s 4d 5d');
  r=E.settle([tied,weak,weak,weak],coast,0);
  assert.deepEqual(r.pairs[0].parts,[0,1,-1]);
  assert.equal(r.pairs[0].mult,1);
});
test('倒水, double foul and all comparisons in reverse order',()=>{
  assert.equal(foul.foul,true);
  const r=E.settle([foul,power,weak,foul],coast,0);
  assert.deepEqual(r.pairs[0].parts,[-3,-2,-4]);
  assert.equal(r.pairs[0].net,-36);
  assert.equal(r.pairs[2].net,0);
  assert.equal(r.pairs[2].reason,'双方倒水');
  assert.equal(r.delta.reduce((a,b)=>a+b),0);
});
test('Hong Kong rotation and 食夹棍 use only the main point',()=>{
  const a=arrange('As 6c 2h/5h 5s 7c 8d Js/7s 7h 7d 8s 9c');
  const b=arrange('Ad Kc 3h/5d 5c 7h 8c Qs/7c 7s 7d Ts 9c');
  const normal=E.settle([a,b,b,b],hk,0);
  assert.deepEqual(normal.delta,[-9,3,3,3]);
  assert.deepEqual(E.settle([a,b,b,b],{...hk,edge:true},0).delta,[9,-3,-3,-3]);
  const other=E.settle([a,b,b,b],hk,2);
  assert.equal(other.pairs.length,3);
  assert.deepEqual(other.delta,[-3,0,3,0]);
  assert.ok(other.pairs.every(p=>p.a===2||p.b===2));
});
const cases=[
  'As Ks Qs Js Ts 9s 8s 7s 6s 5s 4s 3s 2s',
  'As Kd Qs Js Ts 9s 8s 7s 6s 5s 4s 3s 2s',
  'As Ah Ad Ac Ks Kh Kd Kc Qs Qh Qd Qc Js',
  'As 2s 3s 4h 5h 6h 7h 8h 5d 6d 7d 8d 9d',
  '2s 2h 2d 2c Ks Kh Kd Kc Qs Qh Qd Qc Js',
  '8c 8d 9s 9d 9c Ts Th Jh Jd Js Qc Qs As',
  '2c 2d 3s 3d 3c 4s 4h 5h 5d 5s 6c 6s 8s',
  '2c 2s 4c 4s 5s 6c 7c 8s 9c Tc Qs Ks Ac',
  '2s 2h 2d Ks Kh Kd Qs Qh Qd Js Jh Jd Ac',
  '2s 2h 2d Ks Kh Qs Qh Js Jh 5c 5d As Ah',
  '2s 2h Ks Kh Qs Qh Js Jh 5c 5d As Ah Tc',
  'As 2s 3h 4h 5s 6h 7h 8h 5d 6d 7d 8d 9d',
  'As 2s 4s 4h 5h 8h Jh Kh 5d 6d 7d 8d 9d'
].map(parse);
test('all thirteen reports, short straights and exact witness hands',()=>{
  cases.forEach((cards,i)=>{
    const report=E.special(cards,'full');
    assert.equal(report?.name,E.book.full[i][0]);
    assert.equal(report.score,E.book.full[i][1]);
    assert.deepEqual(report.rows.flat().sort(E.desc),cards.slice().sort(E.desc));
    if([3,11].includes(i)) assert.ok(report.rows.every(r=>E.evaluate(r).run));
    if([3,12].includes(i)) assert.ok(report.rows.every(r=>E.evaluate(r).flush));
    assert.equal(E.special(cards,'off'),null);
  });
  assert.throws(()=>E.announce(cases[1],'off'));
  assert.equal(E.special(cases[1],'classic').score,13);
  assert.equal(E.special(cases[10],'classic').score,3);
  const report=E.announce(cases[1],'full'), lesser=E.announce(cases[12],'full');
  const r=E.settle([report,lesser,power,foul],coast,0);
  assert.equal(r.delta[0],108);
  assert.equal(r.pairs[0].mult,1);
  assert.equal(E.settle([report,report,power,foul],coast,0).pairs[0].net,0);
  assert.equal(E.settle([report,lesser,power,foul],hk,0).pairs[0].net,-3);
});

test('random legal rounds complete, zero sum, no repeat finish, rotating dealer and constrained solver',()=>{
  const rng=random(89);
  for(const rules of [coast,hk,{...hk,edge:true,gun:true,slam:true,specials:'off'}]) {
    const g=E.start(rules,8,rng);
    for(let n=0;n<8;n++){
      assert.equal(new Set(g.cards.flat()).size,52);
      const options=E.plans(g.cards[0]);
      for(const rows of options) {
        assert.ok(!E.arrange(rows).foul);
        assert.deepEqual(rows.flat().sort(E.desc),g.cards[0]);
      }
      const chosen=options[Math.floor(rng()*3)];
      const partial=chosen.map(r=>r.filter(()=>rng()<.48));
      const constrained=E.plans(g.cards[0],partial)[0];
      assert.ok(partial.every((r,k)=>r.every(c=>constrained[k].includes(c))));
      g.rows=chosen;
      const r=E.finish(g);
      assert.equal(r.dealer,n%4);
      assert.equal(r.delta.reduce((a,b)=>a+b),0);
      assert.ok(r.seats.every((s,i)=>!s.foul && s.rows.flat().every(c=>g.cards[i].includes(c))));
      assert.throws(()=>E.finish(g));
      if(n<7) E.next(g,rng);
    }
    assert.throws(()=>E.next(g));
    assert.deepEqual(E.restore(JSON.stringify(g)),g);
    const fresh=E.start(rules,1,rng);
    assert.deepEqual(fresh.history,[]);
    assert.notDeepEqual(fresh.cards,g.cards);
    assert.throws(()=>E.next(fresh));
  }
  assert.deepEqual(E.plans(foul.rows.flat(),foul.rows),[]);
});
test('partial game, report save, corrupt data and score validation',()=>{
  const g=E.start(coast,8,random(11));
  g.rows[1]=g.cards[0].slice(2,4);
  const raw=JSON.stringify(g);
  assert.deepEqual(E.restore(raw),g);
  for(const str of ['{','null','[]','not a save']) assert.equal(E.restore(str),null);
  for(const mutate of [
    s=>s.rows[0].push(s.cards[1][0]),s=>s.cards[1].splice(0,1,s.cards[0][0]),
    s=>s.rows[2].push(s.rows[1][0]),s=>s.limit=3,s=>s.rules.specials='bogus',
    s=>s.history.push([1,0,0,0]),s=>s.phase='result'
  ]) {
    const copy=JSON.parse(raw); mutate(copy);
    assert.equal(E.restore(JSON.stringify(copy)),null);
  }
  const deck=Array.from({length:52},(_,i)=>i);
  g.cards=[0,13,26,39].map(i=>deck.slice(i,i+13)); g.rows=[[],[],[]];
  E.finish(g,true);
  assert.deepEqual(E.restore(JSON.stringify(g)),g);
  g.history[0]=[1,-1,0,0];
  assert.equal(E.restore(JSON.stringify(g)),null);
});

function harness(data=new Map(),block=false) {
  const nodes={}, events=[], activity=[], summaries=[];
  const element=id=>nodes[id] ||= {
    classList:{add(){},remove(){}},innerHTML:'',addEventListener:(type,fn)=>events.push({id,type,fn}),
    show(){this.open=true},showModal(){this.open=true},close(){this.open=false}
  };
  const on=(id,type,ev={})=>events.find(e=>e.id===id&&e.type===type).fn(ev);
  const document=Object.assign(element('document'),{body:element('body'),
    querySelector:s=>s==='dialog[open]'?nodes['#sheet']?.open?nodes['#sheet']:null:element(s)});
  const window=Object.assign(element('window'),{scrollTo(){},ArcadeSolo:{active:v=>activity.push(v)}});
  const localStorage={getItem:k=>data.get(k),setItem:(k,v)=>{if(block) throw Error('denied'); data.set(k,v)}};
  const context=vm.createContext({Thirteen:E,document,window,localStorage,
    ArcadeShowdown:{solo:()=>summaries.push(true)},setTimeout:()=>0,clearTimeout(){}});
  for(const file of ['../gdy/rules.js','../gdy/cards.js','table.js','game.js'])
    vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),context);
  function click(act){
    const id=nodes['#sheet'].open?'#sheet':nodes['#game'].innerHTML.includes('data-act="'+act+'"')?'#game':'.mast';
    if(id!=='.mast') assert.ok(nodes[id].innerHTML.includes('data-act="'+act+'"'),act);
    on(id,'click',{target:{closest:q=>q==='[data-act]'?{dataset:{act},isConnected:true}:null}});
  }
  return {click,on,nodes,activity,data,summaries};
}
test('offline event flow: pick, place, replace, undo, pause, resume saved, finish and restart',()=>{
  const h=harness(), {click,on,activity,nodes}=h;
  click('mode-hk'); click('toggle-edge'); click('table-off'); click('new-8');
  const saved=()=>JSON.parse(h.data.get('shisanzhang.table'));
  assert.equal(activity.at(-1),true);
  const [a,b]=saved().cards[0];
  click('pick-'+a); click('put-2'); click('pick-'+b); click('return-'+a);
  assert.deepEqual(saved().rows[2],[b]);
  click('undo'); assert.deepEqual(saved().rows[2],[a]);
  click('hint'); on('window','blur');
  assert.match(nodes['#sheet'].innerHTML,/已暂停/);
  assert.equal(activity.at(-1),false);
  click('close'); assert.equal(activity.at(-1),true);
  on('window','arcade-pause'); click('menu');
  const resumed=harness(h.data);
  for(const act of ['resume','hint','plan-0','show','pair-2','log','close']) resumed.click(act);
  assert.equal(resumed.summaries.length,1,'switching review pairs must not reopen the summary');
  assert.equal(resumed.activity.at(-1),false);
  assert.equal(saved().history.length,1);
  resumed.click('next'); resumed.click('pause'); resumed.click('restart'); resumed.click('again');
  assert.deepEqual(saved().history,[]);
  assert.equal(saved().rules.edge,true);
});
test('storage write failure still allows playing a single round',()=>{
  const h=harness(new Map([['shisanzhang.table','{bad']]),true);
  assert.match(h.nodes['#warning'].textContent,/损坏/);
  for(const act of ['new-1','hint','plan-0','show']) h.click(act);
  assert.match(h.nodes['#game'].innerHTML,/本局结算/);
  assert.match(h.nodes['#warning'].textContent,/未允许/);
  h.click('again'); assert.equal(h.activity.at(-1),true);
});

function fixedTable(hand) {
  const g=E.start(coast,1,random(89));
  const rest=g.cards.flat().filter(c=>!hand.includes(c));
  g.cards=[hand,rest.slice(0,13),rest.slice(13,26),rest.slice(26)];
  const h=harness(new Map([['shisanzhang.table',JSON.stringify(g)]]));
  h.click('resume');
  return h;
}
test('all 52 faces match the original suit and rank in hand, on the table and in review',()=>{
  const suits=['黑桃','红桃','梅花','方块'];
  for(let i=0;i<4;i++){
    const hand=Array.from({length:13},(_,j)=>i*13+j);
    const {nodes,click}=fixedTable(hand);
    const html=()=>nodes['#game'].innerHTML;
    for(const c of hand){
      const label=suits[i]+E.face(c);
      const face=`<span class="card ${i%2?'red':'black'}" aria-label="${label}"><svg`;
      assert.ok(html().split(`data-act="pick-${c}"`)[1].split('</button>')[0].includes(face),label);
      click('pick-'+c); click('put-0');
      assert.ok(html().split(`data-act="return-${c}"`)[1].split('</button>')[0].includes(face),label);
      click('return-'+c);
    }
    click('hint'); click('plan-0'); click('show');
    assert.equal(html().match(/<svg /g).length,26);
    assert.equal(html().match(/class="court"/g).length,html().match(/[JQK]"><svg/g).length);
  }
});
test('keyboard placements, focus guards, visibility pause and explicit foul confirmation',()=>{
  const {on,nodes,click,data,activity}=fixedTable(foul.rows.flat());
  const press=(key,chat=false)=>on('window','keydown',{key,target:{closest:()=>chat},preventDefault(){}});
  press('h',true); press('b');
  assert.ok(!nodes['#sheet'].open);
  nodes.document.hidden=true; on('document','visibilitychange');
  nodes.document.hidden=false; on('document','visibilitychange');
  assert.equal(activity.at(-1),false);
  press('h'); assert.match(nodes['#sheet'].innerHTML,/已暂停/);
  click('close');
  foul.rows.forEach((row,i)=>{
    row.forEach(c=>click('pick-'+c));
    press(String(i+1));
  });
  click('show');
  assert.match(nodes['#sheet'].innerHTML,/确认倒水/);
  click('close');
  assert.equal(JSON.parse(data.get('shisanzhang.table')).history.length,0);
  click('show'); click('foul');
  assert.ok(JSON.parse(data.get('shisanzhang.table')).history[0][0]<0);
});
test('special reporting can be declined, then confirmed and reviewed without re-scoring',()=>{
  const h=fixedTable(cases[0]);
  for(const act of ['report','close','report','announce']) h.click(act);
  const record=h.data.get('shisanzhang.table');
  assert.equal(JSON.parse(record).history[0][0],324);
  const again=harness(h.data);
  again.click('resume');
  assert.match(again.nodes['#game'].innerHTML,/青龙/);
  assert.equal(h.data.get('shisanzhang.table'),record);
});


for(const mode of ['coast','hk'])test('online '+mode+': own rows on resume, private until fourth submission, review and redeal',t=>{
  const spec=require('../release/online-tricks.cjs').shisanzhang;
  const {OnlineRooms}=require('../release/online-room.cjs');
  const svc=new OnlineRooms('shisanzhang',spec);
  t.after(()=>svc.close());
  const socket=()=>({readyState:1,send(s){this.state=JSON.parse(s)}});
  const users=Array.from({length:4},socket);
  const op=(i,op,data={})=>svc.message(users[i],{op,...data});
  op(0,'create',{name:'甲',opts:{mode}});
  const room=users[0].cabinet;
  for(let i=1;i<4;i++)op(i,'join',{name:'玩家'+i,code:room.code});
  op(0,'start');
  const hands=users.map(u=>u.state.game.hand);
  assert.equal(new Set(hands.flat()).size,52);
  assert.throws(()=>op(1,'select',{rev:room.rev,cards:Array.from({length:13},(_,i)=>i)}),/还没轮到/);
  assert.throws(()=>op(0,'select',{rev:room.rev,cards:Array(13).fill(0)}),/重新选择/);
  for(let i=0;i<4;i++){
    users.forEach(({state:{game:g}},j)=>{
      assert.equal(g.acting,i===j);
      assert.equal(g.board,undefined);
      assert.equal(g.showdown,undefined);
      assert.deepEqual(g.hand,hands[j]);
      if(j<i){
        assert.deepEqual(g.myRows.map(row=>row.length),[3,5,5]);
        assert.deepEqual(g.myRows.flat().sort(),hands[j].slice().sort());
      }else assert.equal(g.myRows,undefined);
      if(i!==j){assert.equal(g.turn,null);assert.deepEqual(g.actions,[])}
    });
    const {actions,hint}=users[i].state.game;
    if(hint==null)op(i,'act',{rev:room.rev,index:0});
    else op(i,'select',{rev:room.rev,cards:actions[hint].cards});
    if(i===0){
      const {ticket,game}=users[0].state;
      svc.logout(users[0]); users[0]=socket();
      op(0,'resume',{ticket});
      assert.deepEqual(users[0].state.game.myRows,game.myRows);
    }
  }
  const result=users[0].state.game;
  assert.equal(result.phase,'end');
  assert.equal(result.board.pairs.length,mode==='coast'?6:3);
  assert.deepEqual(result.showdown,hands);
  const scores=[0,0,0,0];
  for(const {a,b,net} of result.board.pairs){scores[a]+=net;scores[b]-=net}
  assert.deepEqual(scores,result.scores);
  users.forEach(({state:{game:g}},i)=>{
    assert.deepEqual(g.board,result.board);
    assert.deepEqual(g.board.seats[i].rows,g.myRows);
    assert.deepEqual(g.scores,scores);
  });
  op(0,'again');
  for(const {state:{game:g}} of users){
    assert.equal(g.phase,'play');assert.equal(g.myRows,undefined);
    assert.equal(g.showdown,undefined);assert.equal(g.board,undefined);
  }
});
