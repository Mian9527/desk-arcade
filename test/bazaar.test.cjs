'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base = path.join(__dirname, '../release/public/bazaar');
const g = require(path.join(base, 'engine.js'));
const file = name => fs.readFileSync(path.join(base,name),'utf8');

test('首手可用任意丝盘织碧牡丹，选牌与试算均不修改账本',()=>{
  const s=g.create(7);
  const before=structuredClone(s);
  for(let i=0;i<4;i++) {
    const q=g.preview(s,[i,0,0,3,-1]);
    assert.deepEqual(g.cost(3),[1,2,0]);
    assert.deepEqual(q.points,[3,0,0,2,0,2,0,0,0]);
    assert.equal(g.sum(q.silk),5);
    const hint=g.suggest(s,-1,i);
    assert.equal(hint[0],i);
    g.preview(s,hint);
  }
  assert.deepEqual(s,before);
  g.play(s,[0,0,0,3,-1]);
  for(const illegal of [[0,4,0,-1,-1],[1,0,0,3,-1],[1,4,0,9,-1],[1,3,6,0,-1],[1,1,-1,-1,-1],[1,4,0,3,0]]) {
    const snapshot=structuredClone(s);
    assert.throws(()=>g.play(s,illegal));
    assert.deepEqual(s,snapshot);
  }
  g.play(s,[1,4,0,-1,-1]);
  g.play(s,[2,4,0,-1,-1]);
  assert.equal(s.players[1].votes,1);
  assert.equal(s.players[2].total,1);
  assert.equal(g.actor(s),2);
  assert.deepEqual(s.taken,[-1,-1,-1,-1]);
  assert.equal(g.open(s,0),true);
});

test('计分示例：不跨行，排除同款，巧配只算一次',()=>{
  const board=[];
  let score=0;
  for(const id of [0,3,6,1,4,7]) {
    score+=3+g.links(board,id).length*2;
    board.push(id);score+=g.rainbow(board)?3:0;
  }
  assert.equal(score,38);
  assert.deepEqual(g.links([1,3,6],6),[]);
  assert.deepEqual(g.links([1,3,6,4],4),[1]);
  assert.equal(g.rainbow([0,4,8]),true);
  assert.equal(g.rainbow([0,0,8]),false);
});

test('同手多单可改接，官样按首次达标计分，印绶只加一次，订单不能冒领',()=>{
  const s=g.create(1);
  s.orders=[0,6,10];s.players[0].board=[0,4];s.players[1].board=[0,4];
  s.players[0].tech[4]=1;s.players[0].tech[5]=1;
  const q=g.preview(s,[0,2,0,6,1]);
  assert.deepEqual(q.choices,[0,1]);
  assert.equal(q.votes,4);
  assert.equal(q.points[6],4);assert.equal(q.points[4],6);
  assert.deepEqual(q.bonus,[0,0,0,0,4,2]);
  assert.throws(()=>g.play(s,[0,2,0,6,-1]));
  g.play(s,q.move);
  assert.equal(s.owners[1],0);
  assert.deepEqual(g.availableOrders(s,[0,4,6]),[0]);
  assert.throws(()=>g.play(s,[1,4,0,6,1]));
  s.players[1].tech[4]=2;
  const copy=g.preview(s,[1,4,0,7,-1]);
  assert.deepEqual(copy.matched,[1]);
  assert.equal(copy.points[4],4);
  assert.equal(copy.points[6],0);
  assert.equal(copy.votes,0);
  s.players[1].board=copy.board;
  assert.equal(g.preview(s,[1,4,0,7,-1]).bonus[4],0);
  assert.equal(g.orders[13][3]([0,0,0,3]),2);
});

test('轮换覆盖六种出手排列，每家每季每一顺位两次，可提前预判连走',()=>{
  const s=g.create(127,true);
  for(let season=0;season<3;season++) {
    const turns=Array.from({length:6},(_,i)=>g.turnOrder(s,i));
    assert.equal(new Set(turns.map(t=>t.join(''))).size,6);
    for(const i of [0,1,2]) {
      for(const place of [0,1,2]) assert.equal(turns.filter(t=>t[place]===i).length,2);
      assert.ok(turns.some((t,j)=>t[2]===i && turns[j+1]?.[0]===i));
    }
    assert.equal(turns[0][0],season);
    g.chooseVow(s,2);
    for(const t of turns) for(const i of t) {
      assert.equal(g.actor(s),i);
      g.play(s,[s.taken.indexOf(-1),4,0,-1,-1]);
    }
  }
  assert.equal(s.phase,'over');
});

test('新订单按独立的颜色、纹样或同款对数计数，不能重复使用第三格',()=>{
  assert.equal(g.orders[14][3]([0,1,2,3]),3);
  assert.equal(g.orders[14][3]([0,1,3,6,7]),4);
  assert.equal(g.orders[15][3]([0,3,4,5]),3);
  assert.equal(g.orders[15][3]([0,3,4,7]),4);
  assert.equal(g.orders[16][3]([3,3,3]),1);
  assert.equal(g.orders[16][3]([3,3,3,3]),2);
  assert.equal(g.orders[16][3]([0,2,2,0]),2);
});

test('纯色、混色、双巧配与街摊各有收益，留丝不能叠印绶刷分',()=>{
  const s=g.create(13);
  const p=s.players[0];
  p.silk=[6,6,6];
  s.lots=[[0,0],[1,2],[2,2],[0,1]];
  s.owners=[1,1,1];
  p.tech=[0,0,1,1,0,0];
  assert.equal(g.preview(s,[0,4,0,0,-1]).bonus[2],2);
  assert.equal(g.preview(s,[0,4,0,1,-1]).bonus[2],2);
  p.board=[1]; // 织金减分仅在同款重织时触发，同底不同纹仍是新款。
  assert.equal(g.preview(s,[0,4,0,1,-1]).bonus[2],1);
  assert.equal(g.preview(s,[0,4,0,0,-1]).bonus[2],2);
  assert.equal(g.preview(s,[0,4,0,3,-1]).bonus[2],0);
  assert.deepEqual(g.preview(s,[1,4,0,2,-1]).bonus,[0,0,0,1,0,0]);
  assert.equal(g.preview(s,[1,4,0,-1,-1]).bonus[3],0);
  p.board=[0,4];p.tech=[0,2,0,0,0,0];
  const both=g.preview(s,[2,4,0,8,-1]);
  assert.equal(both.bonus[1],12);
  assert.equal(both.points[2],3);
  assert.equal(g.preview(s,[2,4,0,6,-1]).bonus[1],6);
  p.tech=[0,0,0,0,0,2];
  assert.equal(g.preview(s,[0,4,0,7,-1]).bonus[5],2);
  assert.equal(g.preview(s,[0,2,0,7,-1]).bonus[5],4);
  assert.equal(g.preview(s,[0,2,0,-1,-1]).bonus[5],0);
  assert.equal(g.preview(s,[0,4,0,-1,-1]).bonus[5],0);
});

test('市令与科技即时生效，限阶、缺料、停工不可绕过',()=>{
  const s=g.create(3);
  s.events[0]=7;s.players[0].board=[0,3];s.players[0].tech[0]=1;
  const q=g.project(s,0,3,0,6);
  assert.deepEqual(q.points.slice(0,6),[3,2,3,0,2,1]);
  s.players[0].tech[0]=2;
  assert.equal(g.open(s,3),false);
  assert.throws(()=>g.play(s,q.move));
  s.players[0].silk=[0,0,0];
  assert.throws(()=>g.play(s,[0,4,0,1,-1]));
  s.players[0].tech[0]=0;
  s.lots[0]=[1,1];
  assert.equal(g.acquire(s,0,3,3).silk[1],3);
  assert.equal(g.project(s,0,3,2,4).points[4],2);
  assert.equal(g.project(s,0,3,2,0).points[4],0);
  const fair=g.create(2,true);
  fair.events[0]=8;
  g.chooseVow(fair,2);
  for(let l=0;l<3;l++) g.play(fair,[l,4,0,-1,-1]);
  assert.equal(g.open(fair,0),false);
  assert.equal(g.preview(fair,[0,4,0,-1,-1]).score,2);
});

test('并列均分、零票无席、三类志向与并列夺冠',()=>{
  const s=g.create(0);
  assert.equal(g.seat(s,1),0);
  s.players[0].votes=s.players[1].votes=1;
  assert.equal(g.seat(s,1),4);
  s.players[2].votes=2;
  assert.equal(g.seat(s,1),1);
  assert.equal(g.seat(s,2),6);
  assert.equal(g.seat(s,0,1),4);
  assert.equal(g.seat(s,0,2),6);
  assert.equal(s.players[0].votes,1);
  assert.deepEqual(g.winners(s),[0,1,2]);
  const p={board:[0,3,6,0],votes:5};
  assert.deepEqual([0,1,2].map(vow=>g.vowScore({...p,vow})),[3,6,7]);
});

test('旧存档保留原轮换、原配方分值和电脑走法，新开局使用新规',()=>{
  let s=g.decode(JSON.stringify({version:1,seed:1,long:false,bots:[0,1],moves:[]}));
  const path=[[1,3,2,0,-1],[3,0,0,3,-1],[2,1,0,6,-1],[2,3,2,3,-1],[1,0,0,4,-1],[0,4,0,5,-1]];
  for(const m of path) {g.play(s,m);s=g.decode(g.encode(s));g.advance(s);}
  assert.deepEqual(s.players.map(p=>p.total),[66,53,64]);
  assert.equal(s.version,1);
  assert.match(g.techBook(s)[4][1],/每单/);
  assert.equal(g.create(1).version,2);
});

test('固定开局以织金转官样击败两家电脑，封榜后不能继续落子，重开无残留',()=>{
  const s=g.create(5);
  const first=structuredClone(s);
  const path=[[0,3,2,6,-1],[1,0,0,0,-1],[1,0,0,1,-1],[1,3,4,7,0],[2,0,0,1,-1],[2,1,1,4,-1]];
  const bonuses=[];
  for(const m of path) {bonuses.push(g.play(s,m).bonus);g.advance(s);}
  assert.deepEqual(bonuses.map(b=>b[2]),[2,2,2,0,0,2]);
  assert.deepEqual(bonuses.map(b=>b[4]),[0,0,0,4,0,0]);
  assert.equal(s.phase,'over');assert.equal(s.log.length,18);
  assert.deepEqual(s.players.map(p=>p.total),[69,65,68]);
  assert.deepEqual(g.winners(s),[0]);
  assert.throws(()=>g.play(s,path[0]));
  assert.deepEqual(g.decode(g.encode(s)),s);
  assert.deepEqual(g.create(5),first);
  const lose=g.create(1,false,[2,3]);
  while(lose.phase==='play') {
    g.play(lose,[lose.taken.indexOf(-1),4,0,-1,-1]);g.advance(lose);
  }
  assert.ok(!g.winners(lose).includes(0));
});

function season(s) {
  assert.equal(s.phase,'vow');
  g.chooseVow(s,0);
  g.advance(s);
  while(s.phase==='play') {
    assert.equal(g.actor(s),0);
    g.play(s,g.suggest(s));g.advance(s);
  }
}

test('三季赛 54 手，按种子可重建，换季传承技艺与总分，能胜能负',()=>{
  for(const seed of [1,2]) {
    const s=g.create(seed,true);
    assert.throws(()=>g.play(s,[0,0,0,3,-1]));
    const events=s.events.slice();
    season(s);
    assert.notDeepEqual(s.events,events);
    assert.equal(s.players[0].total,g.sum(s.awards[0][0].points));
    assert.ok(g.levels(s.players[0])>0);
    assert.deepEqual(s.players[0].silk,[2,2,2]);
    assert.deepEqual(s.players[0].board,[]);
    assert.equal(s.players[0].votes,0);
    const t=g.decode(g.encode(s));
    assert.deepEqual(t,s);
    season(t);season(t);
    assert.equal(t.phase,'over');
    assert.equal(t.log.length,54);
    assert.equal(t.history.length,57);
    assert.equal(t.awards.length,3);
    for(const p of t.players) {
      assert.equal(p.total,g.sum(p.scores));
      assert.ok(p.tech.every(x=>x<=2)&&g.levels(p)<=6);
    }
    assert.equal(g.winners(t).includes(0),seed===1);
    assert.deepEqual(g.decode(g.encode(t)),t);
  }
});

test('存档只接受可回放的操作，拒绝越界值、超长与损坏记录',()=>{
  const good=JSON.parse(g.encode(g.create(3)));
  for(const bad of ['','null','{','x'.repeat(5001),...[{version:0},{seed:-1},{bots:[1,1]},{bots:[0,4]},{long:1},
    {moves:[[2]]},{moves:[[1,2,4,5,6]]},{moves:Array(58).fill([0])},{moves:[[0,0,0,3,-1],[0,1,0,3,-1]]}].map(x=>JSON.stringify({...good,...x}))]) {
    assert.throws(()=>g.decode(bad));
  }
  assert.equal(g.decode(JSON.stringify({...good,total:9999,players:[]})).players[0].total,0);
});

test('静态入口、资源、共享脚本顺序和封面约束',()=>{
  const page=file('index.html');
  assert.match(page,/<title>锦市行会<\/title>/);
  assert.match(page,/<a href="\/"/);
  assert.doesNotMatch(page,/\son\w+=|<script(?! defer src=)/);
  assert.ok(page.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script>'));
  assert.deepEqual([...page.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  for(const name of fs.readdirSync(base)) assert.match(name,/^[a-z]+\.(?:css|js|svg|html)$/);
  assert.match(file('cover.svg'),/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(file('cover.svg'),/<(?:text|image|script|foreignObject)\b/);
  assert.doesNotMatch(file('game.js'),/fetch\(|WebSocket|XMLHttpRequest|https?:\/\//);
  assert.ok(file('screen.css').includes('url(/art/bazaar-cover.webp)'));
  for(const source of [page,file('cover.svg')]) {
    const ids=[...source.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size,ids.length);
    for(const match of source.matchAll(/(?:href="#|url\(#)([\w-]+)/g)) assert.ok(ids.includes(match[1]));
  }
});


// Isolated event stubs only. No browser, service, or live storage is involved.
function controller(blocked=false) {
  const store=new Map(), win={}, doc={}, nodes={}, activity=[];
  let time=0, notes=null;
  const element=()=>({
    innerHTML:'', open:false, disabled:false,
    showModal(){this.open=true;},close(){this.open=false;},
    addEventListener(key,callback){this[key]=callback;},
    setAttribute(){},contains(){return true;},querySelectorAll(){return [];}
  });
  const find=key=>key.startsWith('dialog[')?notes:(nodes[key]??=element());
  const window={Bazaar:g,scrollTo(){},ArcadeSolo:{active(v){activity.push(v);}},addEventListener(k,f){win[k]=f;}};
  const document={querySelector:find,addEventListener(k,f){doc[k]=f;}};
  const localStorage={
    getItem(k){if(blocked)throw Error();return store.get(k)??null;},
    setItem(k,v){if(blocked)throw Error();store.set(k,v);},
    removeItem(k){if(blocked)throw Error();store.delete(k);}
  };
  vm.runInNewContext(file('game.js'),{window,document,localStorage,performance:{now:()=>time+=700},setTimeout(){},clearTimeout(){}});
  const root=find('#root'),sheet=find('#sheet');
  const click=(...actions)=>{
    for(const a of actions) {
      const html=sheet.open?sheet.innerHTML:root.innerHTML+file('index.html').split('<header')[1].split('</header>')[0];
      const attr=Array.from(html.matchAll(/<button\b[^>]*>/g),x=>x[0]).find(tag=>tag.includes('data-act="'+a+'"')&&!tag.includes('disabled'));
      assert.ok(attr,'可用按钮 '+a);
      const btn={dataset:{act:a},parentElement:{children:[]}};
      doc.click({target:{closest(){return btn;}},detail:1});
    }
  };
  return {click,root,sheet,activity,store,doc,win,document,notes(on){
    if(on) notes=element();
    else {const tmp=notes;notes=null;tmp.close();}
  }};
}

test('页面控制：选对手、调配、复盘、随手记、暂停、续玩、短局封榜和再开',()=>{
  const t=controller(), {click,activity,store,sheet,root}=t;
  assert.equal(activity.at(-1),false);
  assert.match(root.innerHTML,/一季小局/);
  assert.match(root.innerHTML,/三季锦标赛/);
  click('rules','close','opponent:0','bot:2','new:0');
  assert.equal(activity.at(-1),true);
  click('tech','close','player:1','close','lot:0','shop:3','sub:4','shop:1','sub:2','shop:0','pattern:3');
  assert.match(root.innerHTML,/碧·牡丹 <strong>\+7 分/);
  click('hold','hold','pattern:3','play','review','seek:0');
  assert.match(sheet.innerHTML,/碧·牡丹/);
  click('close');
  assert.deepEqual(g.decode(store.get('bazaar.quick')).bots,[2,1]);
  t.notes(true);t.win['arcade-pause']();
  assert.equal(sheet.open,false);assert.equal(activity.at(-1),false);
  t.notes(false);assert.equal(sheet.open,true);
  click('menu','new:0','continue:0');
  assert.match(root.innerHTML,/第 2 \/ 6 轮/);
  t.document.activeElement={id:'arcade-chat'};
  t.win['arcade-pause']();
  assert.equal(sheet.className,'chatpause');
  assert.equal(t.root.inert,true);
  assert.equal(activity.at(-1),false);
  t.document.activeElement=null;
  click('close');assert.equal(t.root.inert,false);
  t.win.blur();assert.equal(activity.at(-1),false);
  click('close');assert.equal(activity.at(-1),true);
  t.document.hidden=true;t.doc.visibilitychange();assert.equal(activity.at(-1),false);
  t.document.hidden=false;click('close');
  for(let i=1;i<6;i++)click('hint','play');
  assert.equal(activity.at(-1),false);
  assert.match(root.innerHTML,/封榜/);
  assert.equal(store.has('bazaar.quick'),false);
  assert.equal(JSON.parse(store.get('bazaar.quick.record'))[2],1);
  click('again');assert.equal(activity.at(-1),true);
  assert.equal(g.decode(store.get('bazaar.quick')).log.length,0);
});

test('页面控制：独立存档、三季选志和阶段结算、禁写仍可玩',()=>{
  const {click,store,root}=controller();
  store.set('bazaar.seasons','<img src=bad>');
  click('new:0','pause','menu');
  assert.doesNotMatch(root.innerHTML,/<img/);
  const quick=store.get('bazaar.quick');
  click('new:1','vow:2','play','pause','menu','continue:1');
  for(let i=1;i<18;i++) {
    if(i%6===0) {assert.match(root.innerHTML,/上季结算/);click('vow:1');}
    click('hint','play');
  }
  assert.match(root.innerHTML,/第 3 季 · 计分明细/);
  assert.equal(store.get('bazaar.quick'),quick);
  assert.equal(store.has('bazaar.seasons'),false);
  const t=controller(true);
  t.click('new:0','play');
  assert.match(t.root.innerHTML,/写入失败/);
  assert.match(t.root.innerHTML,/第 2 \/ 6 轮/);
});

// Opt in for a small, single-process paired strategy study. No live game or
// browser is involved. The normal test suite never runs this tournament.
if(process.env.BAZAAR_BALANCE==='1') {
  const pairs=[];
  for(let a=0;a<4;a++) for(let b=0;b<4;b++) if(a!==b) pairs.push([a,b]);
  function games() {
    let seed=0x4f63b5e7;
    return Array.from({length:48},(_,i)=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return [seed,pairs[i%pairs.length]];
    });
  }
  const plans=[
    ['连续落梭','click'],['默认盘支招','hint'],['同色盘支招','same'],['混色盘支招','mixed'],
    ['只留丝','skip'],['抢会馆','vote',[],2],['只追牡丹','flower',[],1],
    ['固定横排','grid',[0,0,1,1,3,3],1,[0,3,6,1,4,7]],
    ['固定对角','grid',[1,1,3,3,0,0],0,[0,4,8,3,7,2]],
    ['连梭','rush',[0,0,1,1,2,2]],['花楼','rush',[1,1,0,0,2,2]],
    ['织金','rush',[2,2,0,0,1,1]],['提综','rush',[3,3,0,0,1,1]],
    ['官样','rush',[4,4,0,0,1,1]],['印绶','rush',[5,5,0,0,1,1],2],
    ['全盘择优','adaptive']
  ];
  function pick(s,[,plan,priority=[],vow=0,pattern=[]]) {
    const p=s.players[0], first=s.taken.indexOf(-1);
    if(plan==='skip') return [first,4,0,-1,-1];
    if(plan==='adaptive') return g.suggest(s);
    if(plan==='hint') return g.suggest(s,-1,first);
    if(plan==='same'||plan==='mixed') {
      const l=s.lots.findIndex(([a,b],i)=>s.taken[i]===-1&&((a===b)===(plan==='same')));
      return g.suggest(s,-1,l===-1?first:l);
    }
    const skill=priority[g.levels(p)];
    const learn=g.options(s,3).includes(skill);
    const defaultStation=g.open(s,0)?0:4;
    let best=-Infinity,move;
    for(let l=0;l<4;l++) {
      if(s.taken[l]!==-1||(plan==='click'&&l!==first)) continue;
      for(let k=0;k<5;k++) {
        if(plan==='click'&&k!==defaultStation) continue;
        if(plan==='vote'&&g.open(s,2)&&k!==2) continue;
        if(learn!==(k===3)) continue;
        for(const u of g.options(s,k)) {
          if(k===3&&u!==skill) continue;
          const a=g.acquire(s,l,k,u);
          for(let idx=0;idx<=9;idx++) {
            const id=idx===9?-1:idx;
            if(id!==-1&&!g.fits(a.silk,id))continue;
            if(id===-1&&plan==='click'&&move)continue;
            const q=g.project(s,l,k,u,id,-1,a);
            let v=q.score;
            if(plan==='flower'&&id%3===0) v+=40;
            if(id===pattern[p.board.length]) v+=40;
            if(plan==='rush'||plan==='grid') {
              // Use one shared tie-breaking policy across all specialties.
              const behind=s.players.slice(1).some(o=>o.votes>=p.votes);
              v+=q.votes*(behind ? .65 : .08);
              v+=q.silk.reduce((n,x)=>n+Math.min(2,x),0)*.15;
              if(behind&&k===2)v+=.7;
              if(s.long&&vow===2)v+=Math.min(Math.max(0,5-p.votes),q.votes)*1.25;
              if(s.round===5)v+=g.vowScore({...p,board:q.board,votes:p.votes+q.votes});
              else if(q.move[4]<0) s.orders.forEach((x,i)=>{
                if(s.owners[i]===-1)v+=Math.min(1,g.orders[x][3](q.board)/g.orders[x][1])*1.3;
              });
            }
            if(v>best){best=v;move=q.move;}
          }
        }
      }
    }
    return move;
  }
  test('平衡复测：相同开局和对手逐项比较旧版与新版，单独统计并列',()=>{
    const openings=games();
    for(const long of [false,true]) for(const plan of plans) {
      const stats=[];
      for(const version of [1,2]) {
        let win=0,tie=0,points=0;
        for(const [seed,bots] of openings) {
          const s=g.create(seed,long,bots,version);
          while(s.phase!=='over') {
            if(s.phase==='vow') g.chooseVow(s,plan[3]??0);
            g.advance(s);
            if(s.phase==='play') g.play(s,pick(s,plan));
          }
          assert.equal(s.log.length,long?54:18);
          const [player,a,b]=s.players.map(p=>p.total);
          win+=Number(player>Math.max(a,b));tie+=Number(player===Math.max(a,b));
          points+=player;
        }
        stats.push([win,tie,openings.length-win-tie,(points/openings.length).toFixed(1)]);
        if(version===2) assert.ok(win+tie<openings.length,plan[0]+' 全胜或并列，请复查');
      }
      console.log(long?'长':'短',plan[0],...stats.map(a=>a.join('/')));
    }
  });
}
