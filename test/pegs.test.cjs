'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const dir=path.join(__dirname,'../release/public/pegs');
const E=require(path.join(dir,'engine.js'));
const date='2026-12-19';
const play=(s,j)=>assert.ok(E.jump(s,j.from,j.to),s.level.key+' '+E.coord(j.from)+' → '+E.coord(j.to));
function verify(level,withHint=false){
  const s=E.fresh(level),hint=E.guide(level);
  assert.equal(level.shape.holes.filter(i=>E.has(level.start,i)).length,level.path.length+1);
  for(const witness of level.path){
    const before=E.status(s);
    assert.equal(before.done,false);
    if(withHint){
      const h=hint(s);
      assert.equal(h.back,0);
      play(s,h.step);
    }else play(s,witness);
    assert.equal(E.status(s).left,before.left-1);
  }
  const end=E.status(s);
  assert.ok(end.won&&end.home&&end.done);
  assert.equal(end.light,level.lamp!==null);
  assert.equal(end.stars,level.lamp!==null?4:3);
  assert.equal(E.available(s).length,0);
  assert.equal(hint(s),null);
  return s;
}
test('交叉盘为 33 孔、76 条有向跳，经典开局四选一，每种开局都能提示归心',()=>{
  const p=E.puzzle('classic');
  assert.equal(p.shape.holes.length,33);
  assert.equal(p.shape.jumps.length,76);
  const start=E.fresh(p);
  assert.equal(E.status(start).left,32);
  assert.equal(E.has(start.board,24),false);
  assert.equal(E.available(start).length,4);
  for(const first of E.available(start)){
    const s=E.fresh(p),hint=E.guide(p);
    play(s,first);
    for(let i=1;i<31;i++){
      const h=hint(s);
      assert.equal(h.back,0);play(s,h.step);
    }
    assert.ok(E.status(s).home);
  }
});
test('横竖走两格，不绕行，不斜跳，不叠子，不越空孔，撤销逐跳恢复',()=>{
  for(const shape of E.shapes){
    assert.equal(shape.holes.length,new Set(shape.holes).size);
    for(const j of shape.jumps){
      const dx=Math.abs(j.from%7-j.to%7),dy=Math.abs(Math.floor(j.from/7)-Math.floor(j.to/7));
      assert.ok(dx+dy===2&&dx*dy===0);
      assert.ok(shape.holes.includes(j.over));assert.equal(j.from+j.to,2*j.over);
    }
  }
  const level=E.puzzle('lesson',0),s=E.fresh(level);
  for(const pair of [[21,23],[22,23],[22,8],[22,38],[22,20],[22,25],[22,16],[24,22],['22',24],[22,Infinity]]){
    assert.equal(E.jump(s,...pair),false);
    assert.equal(s.board,level.start);assert.equal(s.moves.length,0);
  }
  assert.equal(E.undo(s),false);
  assert.equal(E.coord(22),'B4');assert.equal(E.coord(24),'D4');
  assert.ok(E.jump(s,22,24));assert.ok(!E.has(s.board,23)&&!E.has(s.board,22)&&E.has(s.board,24));
  assert.ok(E.status(s).home);
  assert.ok(E.undo(s));assert.equal(s.board,level.start);
  assert.ok(E.jump(s,23,21));assert.ok(E.status(s).won&&!E.status(s).home);
  assert.equal(E.status(s).stars,2);
  const chain=verify(E.puzzle('lesson',2));
  assert.equal(E.status(chain).chain,2);
  E.undo(chain);E.undo(chain);
  assert.equal(E.status(chain).chain,1);
});
test('八局教学、九站双路、经典全局与当日谜题全部有解，逐步提示也能点灯',()=>{
  const book=E.library(date);
  assert.equal(book.levels.size,28);
  let prior=0;
  for(const l of book.levels.values()){
    verify(l);verify(l,true);
    if(l.kind==='lesson'){
      assert.ok(l.path.length>prior);prior=l.path.length;
    }
    if(l.kind==='trail'){
      assert.equal(l.hard,l.lamp!==null);
      if(l.hard){
        assert.ok(l.path.length>book.levels.get('trail-'+l.index+'-0').path.length);
        assert.notEqual(l.lamp,24);
      }
    }
  }
});
test('每日局按本地日历生成，抽查跨月跨年与闰日，日期相同时布局和路径稳定',()=>{
  const layouts=new Set();
  for(let d=1;d<=92;d++){
    const key=E.dayKey(new Date(2027,11,d,23,59,59));
    const l=E.puzzle('daily',key),again=E.puzzle('daily',key);
    assert.equal(l.start,again.start);assert.deepEqual(l.path,again.path);
    layouts.add(l.start);verify(l);
  }
  assert.ok(layouts.size>87);
  assert.equal(E.dayKey(new Date(2028,1,29)),'2028-02-29');
  assert.throws(()=>E.puzzle('daily','../x'));
});
test('偏离参考解后，提示只返回正解或明确撤回步数，不修改当前棋盘',()=>{
  let blocked=false,rewind=false;
  for(const id of ['lesson-3','lesson-4','lesson-5','lesson-6']){
    const l=E.library(date).levels.get(id);
    for(const j of E.available(E.fresh(l))){
      const s=E.fresh(l),hint=E.guide(l);play(s,j);
      if(E.status(s).done){blocked=true;assert.ok(!E.status(s).won);continue}
      const before=E.save(s),h=hint(s);
      assert.deepEqual(E.save(s),before);
      assert.ok(h.back>=0&&h.back<=1);
      if(h.back){rewind=true;E.undo(s)}
      play(s,h.step);
      while(!E.status(s).done){
        const next=hint(s);assert.equal(next.back,0);play(s,next.step);
      }
      assert.ok(E.status(s).home);
    }
  }
  assert.ok(rewind);
  for(const level of E.library(date).levels.values()){
    const s=E.fresh(level);
    while(!E.status(s).done)play(s,E.available(s)[0]);
    if(!E.status(s).won){
      blocked=true;assert.equal(E.status(s).stars,0);E.undo(s);assert.equal(E.status(s).done,false);
    }
  }
  assert.ok(blocked);
});
test('长卷逐站解锁，选路与补星独立保存，重开不抹去高分，续玩跨日保留',()=>{
  let book=E.library(date);
  for(let i=0;i<9;i++){
    assert.equal(book.route().open,i);
    const s=verify(E.puzzle('trail',i));
    s.hints=2;book.update(s);
    assert.equal(book.route().total,i*2+2);
  }
  const trial=verify(E.puzzle('trail',0,true));
  book.update(trial);
  assert.equal(book.route().total,20);assert.equal(book.route().open,9);
  book.update(E.fresh(trial.level));assert.equal(book.record(trial.level.key).stars,4);
  assert.equal(book.load(trial.level.key).moves.length,0);
  book.update(verify(E.puzzle('daily',date)));
  const classic=E.fresh(E.puzzle('classic'));
  for(const j of classic.level.path.slice(0,10))play(classic,j);
  classic.hints=1;book.data.sound=false;book.update(classic);
  const raw=book.serialize();
  book=E.library('2026-12-20',raw);
  assert.equal(book.data.sound,false);
  assert.equal(book.data.last,'classic');
  assert.equal(book.route().total,20);
  assert.deepEqual(E.save(book.load('classic')),E.save(classic));
  assert.equal(book.load('daily-'+date),null);
  const reloaded=book.load('classic');
  for(const j of reloaded.level.path.slice(10))play(reloaded,j);
  assert.equal(E.status(reloaded).stars,2);
  E.undo(reloaded);assert.equal(book.load('classic').moves.length,10);
});
test('坏存档、伪造非法跳步、异常输入和额外字段不能污染其他局',()=>{
  const p=E.puzzle('lesson',0),sample=E.save(verify(p));
  for(const invalid of [null,{},'not data',{moves:[[22,10]]},{moves:[['22',24]]},{moves:[null]},{moves:[[22,24],[23,21]]},{hints:1.5},{hints:-1},{hints:1e12},{key:'classic'}]){
    assert.equal(E.restore(p,invalid===null||!Object.keys(invalid).length||typeof invalid!=='object'?invalid:{...sample,...invalid}),null);
  }
  for(const raw of ['','{bad','null','x'.repeat(99999),'[]','{"version":1,"best":"__proto__"}']){
    assert.equal(E.library(date,raw).route().open,0);
  }
  const book=E.library(date,JSON.stringify({version:1,last:'constructor',runs:{'lesson-0':sample,classic:sample},best:{classic:{key:'classic',moves:[],hints:0,stars:4}}}));
  assert.ok(book.load(p.key));assert.equal(book.load('classic'),null);
  assert.equal(book.data.last,null);assert.equal(book.record('classic'),null);
  assert.throws(()=>E.puzzle('trail',9));assert.throws(()=>E.puzzle('lesson',-1));
});
test('页面只引入共享脚本和本地资源，封面独立，脚本顺序与入口符合约定',()=>{
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>孔明棋<\/title>/);
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/\son\w+\s*=|https?:\/\//i);
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)];
  assert.deepEqual(scripts.map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  assert.ok(scripts[0][0].includes('data-chat="public" data-collapse="all"'));
  for(const file of fs.readdirSync(dir)){
    assert.match(file,/^[a-z]+\.(svg|js|css|html)$/);
    const source=fs.readFileSync(path.join(dir,file),'utf8');
    if(file.endsWith('.svg')){
      assert.doesNotMatch(source,/<(?:text|image|script)\b|href="(?!#)/);
      const ids=new Set([...source.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
      for(const match of source.matchAll(/(?:href="#|url\(#)([\w-]+)/g))assert.ok(ids.has(match[1]),file+' '+match[1]);
    }
    if(file.endsWith('.css'))for(const m of source.matchAll(/url\(([^)]+)\)/g))assert.ok(fs.existsSync(path.join(dir,m[1])));
  }
});


test('无浏览器控制器自检，走完教学、回放、暂停、长卷开局、重开、断写与键盘续玩',()=>{
  const vm=require('node:vm');
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const active=[],saved=new Map(),timers=new Set();
  function boot(deny=false){
    const elements=new Map(),handlers={};
    function element(){
      return {style:{},dataset:{},children:[],textContent:'',hidden:false,open:false,
        setAttribute(key,value){this[key]=value},
        get firstElementChild(){return this.children[0]},
        replaceChildren(){this.children=[]},
        append(c){this.children.push(c)},
        focus(){document.activeElement=this;this.onfocus?.()},
        contains(c){return this.children.includes(c)},
        showModal(){this.open=true},close(){this.open=false},
        addEventListener(key,fn){this[key]=fn},
        closest(sel){return sel==='button[data-action]'&&this.dataset.action?this:null}};
    }
    for(const m of html.matchAll(/\bid="([^"]+)"/g))elements.set(m[1],element());
    const get=id=>elements.get(id);
    get('transport').children=Array.from({length:4},element);
    const listen=(key,fn)=>{handlers[key]=fn};
    const document={body:element(),activeElement:null,createElement:element,getElementById:get,addEventListener:listen};
    vm.runInNewContext(fs.readFileSync(path.join(dir,'game.js'),'utf8'),{
      window:{Pegs:E,ArcadeSolo:{active:v=>active.push(v)},addEventListener:listen},
      document,matchMedia:()=>({matches:true}),
      localStorage:{getItem:key=>saved.get(key),setItem(key,value){if(deny)throw Error('readonly');saved.set(key,value)}},
      setInterval:fn=>{timers.add(fn);return fn},clearInterval:id=>timers.delete(id)
    });
    function action(action,id=''){
      const target=element();target.dataset={action,id};
      handlers.click({target});
    }
    function cell(coord){
      const b=get('board').children.find(x=>x.title.startsWith(coord));
      assert.ok(b&&!b.disabled,coord);b.onclick();
    }
    function key(key,code='',target=document.body){handlers.keydown({key,code,target,preventDefault(){}})}
    return {get,action,cell,handlers,key,document};
  }
  const {get,action,cell,handlers,key,document}=boot();
  assert.equal(active.at(-1),false);
  action('start','lesson-0');
  assert.equal(active.at(-1),true);
  cell('B4');cell('D4');
  assert.equal(get('title').textContent,'一子归心');assert.equal(active.at(-1),false);
  action('replay');assert.equal(timers.size,1);
  for(const tick of [...timers])tick();
  assert.equal(timers.size,0);assert.equal(get('left').textContent,1);
  action('prev');assert.equal(get('left').textContent,2);action('next');action('end');
  action('home');action('records');action('history');action('watch','lesson-0');
  assert.equal(timers.size,1);action('end');assert.equal(timers.size,0);
  action('trail');action('fork','0');action('start','trail-0-1');
  assert.match(get('goal').textContent,/落子点灯/);
  action('hint');assert.match(get('message').textContent,/提示/);
  handlers['arcade-pause']();assert.equal(document.body.dataset.page,'rest');
  assert.equal(active.at(-1),false);
  action('resume');assert.equal(active.at(-1),true);
  handlers.blur();assert.equal(active.at(-1),false);
  action('resume');document.hidden=true;handlers.visibilitychange();assert.equal(active.at(-1),false);
  document.hidden=false;action('resume');action('home');
  action('start','classic');cell('D2');cell('D4');assert.equal(get('jumps').textContent,1);
  key('z','KeyZ',{closest:()=>true});assert.equal(get('jumps').textContent,1);
  key('b','KeyB');assert.equal(get('jumps').textContent,1);
  const next=boot(true);
  next.get('last').onclick();
  assert.equal(next.get('jumps').textContent,1);assert.match(next.get('storage').textContent,/无法保存/);
  next.key('z','KeyZ');assert.equal(next.get('jumps').textContent,0);
  next.action('reset');next.action('restart');assert.equal(next.get('left').textContent,32);
  next.action('home');next.action('daily');assert.equal(next.get('name').textContent,'每日一局');
  next.action('home');next.action('start','lesson-0');
  next.key('ArrowRight');next.key(' ');next.key('ArrowRight');next.key('ArrowRight');next.key(' ');
  assert.equal(next.get('title').textContent,'一子归心');
});
