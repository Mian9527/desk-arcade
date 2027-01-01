'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/shogi/engine.js');
const {Match,lessons}=require('../release/public/shogi/match.js');
const {choose,reply}=require('../release/public/shogi/mind.js');
const {position,initial,legal,checked,advance,solve,code}=E;
const setup=(pieces=[],h=[],hh=[],turn=1)=>position([[76,8],[4,-8],...pieces],h,hh,turn);
function find(p,from,to,up=false){return legal(p).find(m=>m.from===from&&m.to===to&&m.up===up)}
function move(p,...args){const m=find(p,...args);assert.ok(m,args.join(' '));return advance(p,m)}
test('standard position, perft, immutable move generation',()=>{
  const p=initial(),copy=structuredClone(p);
  assert.equal(p.b.filter(Boolean).length,40);
  assert.equal(legal(p).length,30);
  assert.equal(legal(p).reduce((n,m)=>n+legal(advance(p,m)).length,0),900);
  assert.deepEqual(copy,p);
  assert.equal(E.square(56),'7七');
  assert.equal(E.square(47),'7六');
  assert.equal(E.impasse(p),null);
});
test('movement and reverse attacks agree for all pieces and both orientations',()=>{
  for(const s of [1,-1])for(const t of [1,2,3,4,5,6,7,8,9,10,11,12,14,15]){
    const p=position([[40,t*s]]);
    const expected=new Set();
    for(const [dx,dy,ray] of E.directions[t]){
      for(let i=1;i<=(ray?4:1);i++)expected.add(40+i*(dx+dy*9*s));
    }
    for(let i=0;i<81;i++)assert.equal(E.attacked(p.b,i,s),expected.has(i),'piece '+t+' square '+i);
  }
});
test('promotion zone boundaries, forced promotions, knight jump, rook and bishop',()=>{
  const p=setup([[29,1],[33,2],[28,3],[19,1],[12,4],[47,6],[61,7]]);
  assert.ok(find(p,29,20,true)&&find(p,29,20));
  assert.ok(find(p,12,22,true)&&find(p,12,22));
  assert.ok(find(p,19,10,true));
  assert.ok(find(p,28,9,true)&&!find(p,28,9));
  assert.ok(find(p,33,6,true)&&!find(p,33,6));
  assert.ok(!find(p,61,52,true)&&find(p,61,25,true));
  assert.ok(find(p,47,23,true)&&!find(p,47,20,true));
  for(const s of [1,-1]){
    const from=s===1?10:70,to=s===1?1:79,q=setup([[from,s]],[],[],s);
    assert.ok(find(q,from,to,true)&&!find(q,from,to));
  }
});
test('capture demotes, changes ownership and spends a hand piece only once',()=>{
  const p=setup([[40,5],[31,-15]]);
  const q=move(p,40,31);
  assert.equal(q.h[0][7],1);assert.equal(p.h[0][7],0);
  const r=move(q,4,3);
  assert.ok(!find(r,-7,31)&&!find(r,-7,7,true));
  const next=move(r,-7,7);
  assert.equal(next.b[7],7);assert.equal(next.h[0][7],0);
});
test('nifu, promoted pawn exception, dead drops and pawn-drop mate',()=>{
  const p=setup([[54,1],[55,9]],[1,2,3]);
  assert.ok(!find(p,-1,27)&&find(p,-1,28));
  assert.ok(!find(p,-1,1)&&!find(p,-2,3)&&!find(p,-3,12)&&find(p,-3,18));
  const q=setup([[3,-2],[5,-2],[22,5]],[1,5]);
  assert.ok(!find(q,-1,13)&&find(q,-5,13));
  assert.ok(find(setup([[3,-2],[5,-2]],[1]),-1,13));
  const r=setup([[3,-2],[5,-2],[21,5],[23,5],[22,1]]);
  assert.equal(E.result([move(r,22,13)]).winner,1);
  const defend=setup([[3,-4],[5,-2],[22,5]],[1]);
  assert.ok(find(defend,-1,13));
});
test('pinned pieces, interposition, king safety and mate',()=>{
  const p=position([[76,8],[0,-8],[4,-7],[67,5]]);
  assert.ok(!find(p,67,66)&&find(p,67,58));
  p.b[67]=0;p.h[0][4]=1;
  assert.ok(checked(p)&&find(p,-4,58)&&!find(p,-4,59)&&!find(p,76,67));
  const lesson=new Match('lesson');
  assert.ok(!lesson.play(code({from:22,to:30,up:false})));
  assert.ok(lesson.play(code({from:-5,to:13,up:false})));
  assert.deepEqual(lesson.end,{winner:1,reason:'将死'});
  assert.ok(!lesson.play(0));assert.equal(lesson.save(),null);
});
test('fourfold repetition, perpetual check, hands and side in identity',()=>{
  const g=new Match('local');
  for(let i=0;i<12;i++){
    const [a,b]=[[76,67],[4,13],[67,76],[13,4]][i%4];
    assert.equal(g.end,null);assert.ok(g.play(code(find(g.p,a,b))));
  }
  assert.deepEqual(g.end,{winner:0,reason:'千日手'});
  assert.deepEqual(Match.restore(g.save(true),true).end,g.end);
  assert.equal(Match.restore(g.save(true)),null);
  assert.equal(Match.restore(g.save(true).replace('千日手','将死'),true),null);
  const h=[setup([[21,7]])];
  for(let i=0;i<12;i++){
    const m=[[21,22],[4,3],[22,21],[3,4]][i%4];
    h.push(move(h.at(-1),...m));
  }
  assert.deepEqual(E.result(h),{winner:-1,reason:'连续将军犯规'});
  h[0].h[0][1]++;
  assert.equal(E.result(h),null);
  assert.notEqual(E.key(setup()),E.key(setup([],[],[],-1)));
});
test('impasse counts major pieces even promoted, draw and loss',()=>{
  const hand=[7,6,...Array(14).fill(1)];
  const p=position([[4,8],[76,-8],[25,15]],hand.slice(1),hand);
  assert.deepEqual(E.impasse(p),{winner:0,reason:'入玉计点 24 比 24'});
  p.h[0][1]--;assert.equal(E.impasse(p).winner,-1);
});
test('all original puzzles have a unique winning first move, length and working defense',()=>{
  assert.equal(lessons.length,12);
  for(const [i,t] of lessons.entries()){
    const g=new Match('lesson',1,i);
    assert.ok(!checked(g.p)&&!checked(g.p,-1));
    const wins=legal(g.p).filter(m=>{const q=advance(g.p,m);return checked(q)&&solve(q,t.limit-1,false)});
    assert.equal(wins.length,1,t.name);
    assert.equal(solve(g.p,t.limit).length,t.limit,t.name);
    while(!g.end){
      const m=reply({mode:'lesson',p:g.p,depth:g.remain});
      assert.ok(g.play(code(m)));
    }
    assert.equal(g.moves.length,t.limit);
    assert.equal(g.end.winner,1,t.name);
  }
});
test('wrong checking line can fail, undo and restart',()=>{
  const g=new Match('lesson',1,0);
  assert.ok(g.play(code(find(g.p,-5,12))));
  assert.equal(g.end.winner,-1);
  assert.ok(g.undo());assert.equal(g.end,null);
  assert.deepEqual(g.p,new Match('lesson').p);
});
test('long-game continuation validates each move and can undo a pair or a single turn',()=>{
  const g=new Match('normal');
  assert.ok(g.play(code(find(g.p,56,47))));
  const q=Match.restore(g.save());
  assert.equal(q.computer,true);assert.deepEqual(q.p,g.p);
  assert.ok(q.play(code(find(q.p,24,33))));
  assert.ok(q.play(code(find(q.p,64,16,true))));
  const h=Match.restore(q.save());
  assert.deepEqual(h.history,q.history);assert.equal(h.p.h[0][6],1);
  assert.ok(h.undo());assert.equal(h.moves.length,2);
  assert.ok(h.undo());assert.deepEqual(h.p,initial());
  const local=new Match('local');local.play(code(legal(local.p)[0]));local.play(code(legal(local.p)[0]));
  local.undo();assert.equal(local.moves.length,1);
  const back=new Match('easy',-1);back.play(code(legal(back.p)[0]));assert.equal(back.undo(),false);
  for(const bad of [null,'','{','z'.repeat(5001),'null','{}',...[{mode:'lesson'},{player:0},{log:[1]},{log:[true]},{log:[-1]},{log:[99999]},{log:Array(512).fill(2)}].map(obj=>JSON.stringify({v:1,mode:'normal',player:1,log:[],...obj}))])assert.equal(Match.restore(bad),null);
});
test('three AI levels find a mate and make legal moves under bounded search',()=>{
  const g=new Match();
  for(const mode of ['easy','normal','hard']){
    const mate=lessons[0].start();
    assert.equal(choose(mate,mode).to,13);
    const m=choose(g.p,mode,[],()=>.5);
    assert.ok(g.play(code(m)));
    assert.ok(!checked(g.p,-g.p.turn));
  }
});
test('fast generators agree with full legal moves including checking drops, pins and discoveries',()=>{
  const ids=xs=>xs.map(code).sort((a,b)=>a-b);
  const flip=p=>({b:p.b.slice().reverse().map(x=>-x),h:p.h.slice().reverse(),turn:-p.turn});
  const positions=[
    setup([[3,-4],[5,-2],[22,5],[2,7]],[1,2,3,4,5,6,7]),
    setup([[31,7],[22,4],[27,-6]],[2,3,6,7]),
    position([[76,8],[0,-8],[4,-7],[67,1]],[1,2,3,4,5,6,7]),
    position([[76,8],[0,-8],[4,-7]],[1,2,3,4,5,6,7]),
    ...lessons.map(t=>t.start())
  ];
  for(const p of [...positions,...positions.map(flip)]){
    const before=structuredClone(p),moves=legal(p);
    const checks=moves.filter(m=>checked(advance(p,m)));
    assert.deepEqual(ids(E.checks(p)),ids(checks));
    assert.equal(E.checks(p,true).length,Math.min(1,checks.length));
    assert.deepEqual(ids(E.tacticalMoves(p)),ids(moves.filter(m=>p.b[m.to]||m.up)));
    assert.deepEqual(p,before);
  }
  // The silver could capture the dropped pawn geometrically, but moving it
  // uncovers a rook check on its king. Hand pieces cannot block a contact check.
  assert.ok(!find(positions[0],-1,13));
  assert.ok(!find(flip(positions[0]),-1,67));
  assert.ok(find(setup([[3,-4],[5,-2],[22,5]],[1]),-1,13));
});
test('silver non-promotion alone mates, both sides and both choices stay distinct',()=>{
  const p=position([[76,8],[9,-8],[0,-2],[18,-1],[10,-1],[19,-3],[20,3],[11,4]]);
  for(const q of [p,{b:p.b.slice().reverse().map(x=>-x),h:p.h,turn:-1}]){
    const from=q.turn===1?11:69,to=q.turn===1?1:79;
    const plain=find(q,from,to),promoted=find(q,from,to,true);
    assert.ok(plain&&promoted);
    assert.match(E.notation(q,plain),/银不成/);
    assert.ok(!checked(advance(q,promoted)));
    assert.deepEqual(E.mateInOne(q),plain);
    for(const mode of ['easy','normal','hard'])assert.deepEqual(choose(q,mode),plain);
  }
});
test('a failed checking sequence ends as soon as there is no check left, then undoes the pair',()=>{
  const g=new Match('lesson',1,11);
  for(const [a,b] of [[-6,12],[2,12],[30,22],[12,22]])assert.ok(g.play(code(find(g.p,a,b))));
  assert.equal(g.remain,1);
  assert.ok(legal(g.p).length>0);
  assert.equal(E.checks(g.p).length,0);
  assert.deepEqual(g.end,{winner:-1,reason:'已无法继续将军'});
  assert.ok(g.undo());assert.equal(g.moves.length,2);assert.equal(g.end,null);
});
test('normal and hard prove short mates without access to the problem table',()=>{
  for(const [mode,limit] of [['normal',3],['hard',5]]){
    for(const t of lessons.filter(t=>t.limit<=limit)){
      const p=t.start(),m=choose(p,mode,[p],()=>.5),q=advance(p,m);
      assert.ok(checked(q)&&solve(q,t.limit-1,false),mode+' '+t.name);
    }
  }
  assert.equal(solve(lessons[11].start(),5,true,{left:1}),null);
});
test('a cut-off branch cannot replace the winning bishop recapture through rounding',()=>{
  const history=[initial()];
  for(const step of [[56,47],[19,28],[61,52],[24,33],[70,68],[16,64,true]]){
    history.push(move(history.at(-1),...step));
  }
  const p=history.at(-1);
  let seed=971;
  const best=choose(p,'normal',history,()=>((seed=seed*16807%2147483647)/2147483647));
  assert.equal(best.to,64);
  assert.equal(advance(p,best).h[0][6],1);
});
test('even a wide root avoids a one-move mate after taking an undefended rook',()=>{
  const p=position([[76,8],[4,-8],[75,2],[77,2],[58,-5],[12,-7],[27,7],[37,-6]],[1,3,4,5],[5,6]);
  assert.ok(legal(p).length>300);
  assert.ok(E.mateInOne(move(p,75,12,false)));
  const best=choose(p,'easy',[p],()=>.5);
  assert.equal(E.mateInOne(advance(p,best)),null);
});
test('large hands cannot hide a three-ply mating trap behind a free rook',()=>{
  const p=position([[76,8],[0,-8],[18,-3],[29,9],[21,9],[19,5],[72,-6],[64,7]],[1],[4,5],-1);
  assert.equal(legal(p).length,150);
  for(const up of [true,false]){
    const trap=move(p,72,64,up);
    assert.equal(E.mateInOne(trap),null);
    assert.equal(solve(trap,3).length,3);
  }
  for(const mode of ['normal','hard']){
    const best=choose(p,mode,[p],()=>.5);
    assert.equal(solve(advance(p,best),3),null);
  }
});
test('the computer recognizes perpetual-check loss, declared entry and the casual move limit',()=>{
  const h=[setup([[22,7]],[],[],-1)];
  for(let i=0;i<11;i++)h.push(move(h.at(-1),...[[4,3],[22,21],[3,4],[21,22]][i%4]));
  const p=h.at(-1),end=E.result([...h,move(p,21,22)]);
  assert.equal(end.winner,-1);
  const best=choose(p,'normal',h,()=>.5);
  assert.equal(E.result([...h,advance(p,best)]),null);
  const q=position([[4,8],[76,-8]],[7,7,6,6,5,5,4,4,3,3,2,2,1,1,1,1],[5,5,4,4,3,3,2,2,...Array(14).fill(1)]);
  assert.deepEqual(reply({p:q,mode:'normal',history:[q]}),{claim:true});
  const last=[...Array(E.maxMoves).fill(p),initial()];
  assert.equal(E.result(last).reason,'休闲手数上限');
  assert.equal(choose(last.at(-1),'normal',last),null);
});
test('entry point, dependency boundaries and assets',()=>{
  const dir=path.join(__dirname,'../release/public/shogi');
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>将棋<\/title>/);
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:/);
  for(const file of fs.readdirSync(dir))assert.match(file,/^[a-z]+\.(html|js|css|svg)$/);
  for(const [,src] of html.matchAll(/(?:src|href)="([^"]+)"/g))if(!src.startsWith('/'))assert.ok(fs.existsSync(path.join(dir,src)));
  const cover=fs.readFileSync(path.join(dir,'cover.svg'),'utf8');
  assert.match(cover,/viewBox="0 0 1200 900"/);assert.doesNotMatch(cover,/<text|<image|<script/);
});


// Execute the page's real handlers against a small in-memory DOM double.
// Layout, audio output and browser integration are deliberately outside this test.
test('page flow: first puzzle, local promotion, pause, recovery, review and storage denial',()=>{
  const vm=require('node:vm');
  const load=name=>fs.readFileSync(path.join(__dirname,'../release/public/shogi',name),'utf8');
  const html=load('index.html'),store=new Map();
  function page(denied=false){
    class Element{
      constructor(tag='div'){
        this.tag=tag;this.children=[];this.classList={toggle(){},add(){},remove(){}};
        this.textContent='';this.listeners={};this.attributes={};
      }
      append(...nodes){this.children.push(...nodes)}
      replaceChildren(...nodes){this.children=nodes}
      setAttribute(k,v){this.attributes[k]=v;if(k==='open')this.open=true}
      removeAttribute(k){delete this.attributes[k];if(k==='open')this.open=false}
      addEventListener(k,v){this.listeners[k]=v}
      click(){assert.ok(!this.disabled);(this.onclick||this.listeners.click)()}
      contains(){return false}
      showModal(){this.open=this.modal=true}
      matches(){return this.modal}
      close(){this.open=this.modal=false}
      querySelector(){return new Element()}
      focus(){}
    }
    const els=Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(m=>[m[1],new Element()]));
    const document=new Element(),ctx=new Element();
    Object.assign(document,{getElementById:id=>els[id],body:new Element(),createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)});
    const localStorage={
      getItem:k=>{if(denied)throw Error();return store.get(k)??null},
      setItem:(k,v)=>{if(denied)throw Error();store.set(k,v)},
      removeItem:k=>store.delete(k)
    };
    class Worker{
      constructor(file){
        this.worker={importScripts:name=>vm.runInContext(load(name),this.worker),postMessage:data=>this.result=data};
        vm.createContext(this.worker);
        vm.runInContext(load(file),this.worker);
        ctx.lastWorker=this;
      }
      postMessage(data){this.worker.onmessage({data:structuredClone(data)})}
      terminate(){this.stopped=true}
      deliver(){this.onmessage({data:this.result})}
    }
    Object.assign(ctx,{document,window:ctx,Worker,localStorage,clearTimeout,setTimeout,performance,ArcadeSolo:{active(v){ctx.playing=v}}});
    vm.createContext(ctx);
    for(const file of ['engine','match','mind','game'])vm.runInContext(load(file+'.js'),ctx,{filename:file});
    return {ctx,els,cell:i=>els.board.children[i].click(),action:t=>els.actions.children.find(b=>b.textContent===t).click()};
  }
  const {ctx,els,cell,action}=page();
  els.short.click();els.content.children[2].children[0].click();
  assert.equal(ctx.playing,true);assert.equal(els.board.children.length,81);
  els.bottomrack.children[1].children[0].click();cell(13);
  assert.equal(ctx.playing,false);assert.equal(els.heading.textContent,'解题成功');
  action('主菜单');els.long.click();els.content.children[1].children[3].click();action('开始对局');
  cell(56);cell(47);cell(24);cell(33);
  cell(64);cell(16);assert.equal(els.heading.textContent,'是否升变？');
  action('升变');assert.equal(els.board.children[16].children[0].textContent,'马');
  ctx.listeners['arcade-pause']();assert.equal(ctx.playing,false);action('继续对局');
  els.review.click();els.prev.click();assert.match(els.count.textContent,/2 手/);
  els.back.click();assert.equal(ctx.playing,true);
  const other=page();other.els.resume.click();assert.match(other.els.count.textContent,/3 手/);
  other.els.undo.click();assert.match(other.els.count.textContent,/2 手/);
  other.ctx.listeners.blur();other.action('主菜单');
  assert.equal(other.els.heading.textContent,'离开棋局？');
  other.action('取消');assert.equal(other.els.heading.textContent,'棋局暂停');
  other.action('继续对局');assert.match(other.els.count.textContent,/2 手/);
  other.els.pause.click();other.action('主菜单');other.action('确认离开');
  assert.equal(other.els.resume.hidden,false);
  other.els.resume.click();other.els.finish.click();other.action('确认');other.action('主菜单');
  assert.equal(other.els.resume.hidden,true);
  const archive=page();
  assert.equal(archive.els.archive.hidden,false);archive.els.archive.click();
  assert.match(archive.els.help.textContent,/先手认输/);
  assert.equal(archive.ctx.playing,false);
  archive.els.prev.click();assert.match(archive.els.count.textContent,/1 手/);
  archive.els.back.click();assert.equal(archive.els.home.hidden,false);
  const locked=page(true);locked.els.long.click();locked.action('开始对局');
  assert.equal(locked.els.warning.hidden,false);
  assert.equal(locked.ctx.playing,true);
  locked.cell(56);locked.cell(47);
  const worker=locked.ctx.lastWorker;
  assert.ok(worker.result);
  locked.ctx.listeners['arcade-pause']();
  assert.ok(worker.stopped);
  worker.deliver();
  assert.match(locked.els.count.textContent,/1 手/);
  locked.action('继续对局');
  const second=locked.ctx.lastWorker;
  assert.notEqual(second,worker);
  locked.ctx.setTimeout=callback=>callback();
  second.deliver();
  assert.match(locked.els.count.textContent,/2 手/);
});
