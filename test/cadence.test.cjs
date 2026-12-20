'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../release/public/cadence');
const C=require(path.join(dir,'engine.js'));
const base={song:0,level:0,mix:0,shield:false,side:-1};
function auto(c,{mark,delay=0,limit=Infinity,skip=0}={}){
  const game=new C.Round(c,mark);
  const actions=[];
  c.notes.forEach((n,i)=>{
    if(n.bar<c.start+(mark?.bar||0)||skip&&i%skip===0)return;
    actions.push([n.time+delay,'hit',n.lane]);
    actions.push([n.time+delay+(n.length||38),'release',n.lane]);
  });
  for(const [time,fn,lane] of actions.sort((a,b)=>a[0]-b[0])) if(time<limit)game[fn](lane,time);
  game.advance(Math.min(limit,c.duration+500));
  return game;
}
test('16 bars, six original sync maps, all difficulties and remixes can be played perfectly',()=>{
  const unique=new Set();
  for(let song=0;song<6;song++)for(let level=0;level<3;level++)for(let mix=0;mix<5;mix++){
    const c=C.chart({song,level,mix}),label=[song,level,mix].join('/');
    assert.ok(c.duration>=26000&&c.duration<=41000);
    assert.ok(c.music.every(n=>Number.isFinite(n.freq)&&n.duration>0&&n.time>=0&&n.time<c.duration));
    assert.equal(c.music.filter(n=>n.kind==='cue').length,new Set(c.notes.map(n=>n.time)).size);
    if(!level&&!mix)unique.add(c.notes.map(n=>n.time).join(','));
    const ends=[-999,-999,-999,-999],hands=[-999,-999];
    let end=-999,previous;
    for(const n of c.notes){
      assert.ok(n.time-ends[n.lane]>=134,label);
      if(!level){
        assert.ok(n.time-end>=90,label);
        if(previous&&n.time-end<180)assert.ok(Math.abs(previous.lane-n.lane)<=1,label);
      }
      if(level===1){
        assert.ok(n.time-hands[n.lane>>1]>=94.99,label+' needs a free thumb');
        hands[n.lane>>1]=n.time+n.length;
      }
      ends[n.lane]=end=n.time+n.length;
      previous=n;
      assert.ok(ends.filter(e=>e>=n.time).length<=level+1,label);
    }
    const r=auto(c).result();
    assert.equal(r.score,1000000,label);
    assert.equal(r.best,c.notes.length);
    assert.equal(r.holds,c.notes.filter(n=>n.length).length);
    assert.equal(r.pairs,c.notes.filter(n=>n.chord).length/2);
  }
  assert.equal(unique.size,6);
});
test('first bar and timing feedback, empty taps, early release, automatic finish',()=>{
  const c=C.chart(),g=new C.Round(c);
  assert.deepEqual(c.notes.slice(0,4).map(n=>[n.time,n.lane]),[[0,0],[625,1],[1250,2],[1875,3]]);
  assert.equal(g.hit(-1,0),false);
  g.hit(0,-100);g.hit(1,625+180);g.hit(0,1000);
  assert.deepEqual([g.stats.early,g.stats.late,g.stats.stray,g.stats.combo],[1,1,1,0]);
  const h=c.notes.find(n=>n.length);
  g.hit(h.lane,h.time);g.release(h.lane,h.time+10);
  assert.equal(h.length>100,true);
  assert.equal(g.notes[c.notes.indexOf(h)].status,'miss');
  g.advance(c.duration+500);
  assert.equal(g.result().done,true);
  assert.equal(g.result().grade,'D');
  assert.equal(g.result().miss,c.notes.length-2);
  assert.equal(new C.Round(c).result().score,0);
});
test('practice sections align with full chart, speed changes do not drop events',()=>{
  for(let song=0;song<6;song++)for(let level=0;level<3;level++){
    const full=C.chart({song,level});
    for(const start of [0,4,8,12]){
      const c=C.chart({song,level,start,count:4,speed:.65});
      const lanes=notes=>notes.map(n=>n.lane);
      assert.deepEqual(lanes(c.notes),lanes(full.notes.filter(n=>n.bar>=start&&n.bar<start+4)));
      assert.equal(auto(c).result().acc,100);
    }
  }
});
test('checkpoint reload preserves results after late hits, missed notes and holds',()=>{
  for(let song=0;song<6;song++)for(let level=0;level<3;level++){
    const a={...base,song,level},c=C.chart(a),d=C.defaults();
    d.open=6;
    for(const delay of [-49,85]){
      const play={delay,skip:9};
      d.save={...a,mark:auto(c,{...play,limit:c.barMs*9}).mark};
      const restored=C.read(JSON.stringify(d));
      assert.equal(restored.save?.mark.bar,8);
      assert.deepEqual(auto(c,{...play,mark:restored.save.mark}).result(),auto(c,play).result());
    }
  }
});
test('short song victory unlock, defeat and replay',()=>{
  const a={...base,song:2},c=C.chart(a),d=C.defaults(),g=new C.Round(c);
  assert.equal(C.settle(d,a,g.result()),null);
  g.advance(50000);
  assert.equal(C.settle(d,a,g.result()).win,false);
  assert.equal(d.open,3);
  assert.equal(C.settle(d,a,auto(c,{skip:6,delay:50}).result()).win,true);
  assert.equal(d.open,4);
  assert.ok(C.settle(d,a,auto(c).result()).prior>700000);
  assert.equal(d.bests['2-0-0'],1e6);
});
test('two routes, five tours, backup strategy and unlocks',()=>{
  for(const side of [0,1]){
    let d=C.defaults();
    for(let i=0;i<30;i++){
      const stage=i%6,o=C.options(stage,d.cycle,d.path)[side];
      const a=C.entry(d,side,0,d.bank>=2);
      const c=C.chart(a),g=new C.Round(c);
      d.save={...a,mark:g.mark};d=C.read(JSON.stringify(d));assert.ok(d.save);
      g.advance(c.duration+500);
      assert.equal(C.settle(d,a,g.result()).win,false);
      assert.equal(d.path.length,stage);
      const outcome=C.settle(d,a,auto(c,{skip:o.goal==='combo'?25:10,delay:38}).result());
      assert.ok(outcome.win,JSON.stringify([i,o]));
      assert.equal(outcome.final,stage===5);
    }
    assert.equal(d.cycle,5);assert.equal(d.open,6);
  }
});
test('damaged or malicious saves and invalid charts',()=>{
  for(const x of ['{','null','[]','"abc"'])assert.deepEqual(C.read(x),C.defaults());
  const save={...base,mark:{bar:4,stats:{points:500000}}};
  const d=C.read(JSON.stringify({version:1,save,open:99,offset:'0',path:[9],bests:{oops:78}}));
  assert.deepEqual(d,C.defaults());
  for(const p of [{start:12},{speed:0},{song:9},{mix:-1},{level:'2'}])assert.throws(()=>C.chart(p),RangeError);
});



test('entry point, CSP and local file references',()=>{
  const files=fs.readdirSync(dir);
  assert.ok(files.every(s=>/^[a-z]+\.(html|css|svg|js)$/.test(s)));
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>雨巷鼓点<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:/i);
  for(const [,file] of html.matchAll(/(?:href|src)="([^/"][^"]*)"/g))assert.ok(files.includes(file));
  for(const file of files.filter(n=>n.endsWith('.js'))){
    assert.doesNotMatch(fs.readFileSync(path.join(dir,file),'utf8'),/https?:|\bfetch\(|new WebSocket|\.on\w+\s*=/);
  }
  const art=fs.readFileSync(path.join(dir,'cover.svg'),'utf8');
  assert.match(art,/viewBox="0 0 1200 900"/);assert.doesNotMatch(art,/<text|<script|<image/);
  for(const [,name] of art.matchAll(/(?:href="|url\()#([a-z]+)/g))assert.ok(art.includes('id="'+name+'"'));
});
test('route decisions affect the next set, timing goals cannot be bypassed with stray hits',()=>{
  const options=C.options(1,0,[0]);
  assert.notDeepEqual(options,C.options(1,0,[1]));
  const c=C.chart(),g=new C.Round(c);
  for(const n of c.notes){
    g.hit(n.lane,n.time);
    for(const lane of [0,1,2,3])if(lane!==n.lane)g.hit(lane,n.time);
    g.release(n.lane,n.time+n.length);
  }
  g.advance(c.duration+500);
  assert.ok(g.result().acc<60);
  assert.equal(C.passed(g.result(),options[0]),false);
  const good=auto(c,{delay:108}).result();
  assert.equal(good.acc,76);
  assert.ok(C.passed(good,{target:75,goal:'accent',ratio:90}));
  assert.equal(C.passed(good,{target:75,goal:'perfect',ratio:1}),false);
});
test('audio queue follows score time, and muting does not emit tones',()=>{
  let now=100,created=0;
  const starts=[];
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}};
  const node=()=>({connect(){},disconnect(){},start(at){assert.ok(Number.isFinite(at));created++;starts.push(at)},stop(){},gain:param,frequency:param});
  class Audio{
    state='running';sampleRate=44100;currentTime=2;
    createOscillator=node;createBufferSource=node;createBiquadFilter=node;createGain=node;
    createBuffer(){return {getChannelData:()=>new Float32Array(500)}}
    createDynamicsCompressor(){return {...node(),threshold:{},ratio:{}}}
  }
  const ctx={window:{},AudioContext:Audio,performance:{now:()=>now}};
  require('node:vm').runInNewContext(fs.readFileSync(path.join(dir,'sound.js'),'utf8'),ctx);
  const band=new ctx.window.RainBand(),c=C.chart();
  band.start(c,0,2500);
  assert.equal(band.now(),-2500);
  now+=410;band.ctx.currentTime+=.412;band.schedule(band.now());
  assert.equal(starts.at(-1),2.625);
  now+=590;band.ctx.currentTime+=.587;band.schedule(band.now());
  assert.equal(starts.at(-1),3.25);
  now-=1000;
  now+=2500;band.schedule(band.now());
  assert.ok(created>6);
  const prior=created;
  band.quiet(true);band.schedule(625);band.strike(2,true);
  assert.equal(created,prior);
  band.quiet(false);band.strike(3,true);assert.ok(created>prior);
  band.stop();assert.equal(band.queue.length,0);
});
function controller(initial=null){
  const vm=require('node:vm');
  let now=0,frame,active=false,raw=initial;
  class Element{
    constructor(){this.events={};this.classList={add(){},remove(){},toggle(){}}}
    querySelector(){return new Element()}
    addEventListener(k,fn){this.events[k]=fn}
    emit(k,v={}){this.events[k]({target:this,preventDefault(){},...v})}
    closest(){return null}
    setAttribute(k){this[k]=true}
    showModal(){this.open=true}
    close(){this.open=false}
    getBoundingClientRect(){return {left:0,width:400}}
    setPointerCapture(){}
    clientWidth=400;clientHeight=540;
    getContext(){
      const rect=(...args)=>assert.ok(args.every(Number.isFinite),'non-finite canvas coordinate');
      return new Proxy({createLinearGradient:()=>({addColorStop(){}}),roundRect:rect,fillRect:rect,
        fillText:(text,x,y)=>{assert.ok(text!==undefined);rect(x,y)},
        ellipse:(x,y,rx,ry)=>{rect(x,y);assert.ok(rx>=0&&ry>=0)}},
        {get:(o,k)=>o[k]||(()=>{})});
    }
  }
  const elements={};
  const $=k=>k==='dialog[open]'?null:elements[k]??=new Element();
  const doc=Object.assign(new Element(),{body:new Element(),querySelector:$});
  const context=Object.assign(new Element(),{document:doc,Cadence:C,performance:{now:()=>now},devicePixelRatio:1,
    matchMedia:()=>({matches:false}),ResizeObserver:class{observe(){}},requestAnimationFrame:fn=>{frame=fn},
    localStorage:{getItem:()=>raw,setItem:(k,v)=>{assert.match(k,/^cadence\./);raw=v}},
    ArcadeSolo:{active:v=>{active=v}}
  });
  context.window=context;
  vm.createContext(context);
  for(const file of ['sound','stage','app'])vm.runInContext(fs.readFileSync(path.join(dir,file+'.js'),'utf8'),context);
  const click=(id,el='#menu')=>{
    assert.ok($(el).innerHTML.includes('data-do="'+id+'"'),id);
    $(el).emit('click',{target:{closest:()=>({dataset:{do:id}})}});
  };
  const tick=t=>{now=t;frame(t)};
  tick(0);
  return {context,doc,$,tick,click,get active(){return active},get raw(){return raw},get now(){return now}};
}
test('controller transitions with stub DOM and silent clock, including touch, note pause, practice and tour',()=>{
  const ui=controller(),{context,doc,$,tick,click}=ui;
  click('book');click('select00','#popup');
  click('single');assert.ok(ui.active);tick(1000);
  tick(2500);
  context.emit('keydown',{code:'KeyD'});context.emit('keyup',{code:'KeyD'});
  tick(3125);
  $('#board').emit('pointerdown',{button:0,pointerId:7,clientX:150});
  $('#board').emit('pointerup',{pointerId:7});tick(3140);
  assert.match($('#chain').textContent,/2 连击/);
  context.emit('arcade-pause');assert.equal(ui.active,false);
  click('continue','#popup');assert.equal(ui.active,true);
  tick(16000);context.emit('blur');click('exit','#popup');
  assert.equal(C.read(ui.raw).save.mark.bar,4);
  click('practice');click('part2');click('speed1');click('study');
  tick(33000);assert.equal(ui.active,false);assert.equal(C.read(ui.raw).save.mark.bar,4);
  click('home');click('resumeSave');tick(67000);assert.equal(ui.active,false);assert.equal(C.read(ui.raw).save,null);
  assert.match($('#menu').innerHTML,/未达目标/);
  click('home');click('tour');click('route0');assert.equal(ui.active,true);
  const c=C.chart();
  for(const n of c.notes){
    tick(69500+n.time);
    const code='Key'+'DFJK'[n.lane];
    context.emit('keydown',{code});tick(ui.now+n.length);context.emit('keyup',{code});
  }
  tick(110000);
  assert.match($('#menu').innerHTML,/过站成功/);
  assert.equal(C.read(ui.raw).path.length,1);
  click('tour');click('shield');click('route1');doc.hidden=true;doc.emit('visibilitychange');
  assert.equal(ui.active,false);
  click('exit','#popup');doc.hidden=false;
  $('#adjust').emit('click');click('tap','#popup');
  for(let i=1;i<=8;i++){tick(110000+600*i+40);context.emit('keydown',{code:'Space'})}
  assert.equal(C.read(ui.raw).offset,40);
  click('close','#popup');
  context.localStorage.setItem=()=>{throw Error('disabled')};
  $('#sound').emit('click');assert.match($('#warning').textContent,/存储不可用/);
});


test('all 90 charts keep both judgment edges reachable even during fast same-lane runs',()=>{
  for(let song=0;song<6;song++){
    const beats=new Set();
    for(let mix=0;mix<5;mix++)for(let level=0;level<3;level++){
      const c=C.chart({song,mix,level}),w=C.windows[level][2];
      const last=[-1000,-1000,-1000,-1000];
      if(!level)beats.add(c.notes.map(v=>v.time).join('|'));
      for(const n of c.notes){
        assert.ok(n.time-last[n.lane]>2*w);
        last[n.lane]=n.time;
      }
      for(const delay of [-w,w]){
        const r=auto(c,{delay}).result();
        assert.equal(r.near,r.total,[song,mix,level,delay].join('/'));
        assert.equal(r.score,380000);
        assert.equal(r.holds,r.long);
        assert.equal(r.stray,0);
      }
      const skipped=auto(c,{skip:5}).result();
      assert.ok(skipped.best<=4,'a miss must break the combo in chart order');
    }
    assert.equal(beats.size,5,'easy remixes have distinct rhythms');
  }
});
test('inclusive windows, early tails and single just-outside taps',()=>{
  for(let level=0;level<3;level++){
    const c=C.chart({level}),head=c.notes[0];
    for(const [i,bound] of C.windows[level].entries())for(const sign of [-1,1]){
      const g=new C.Round(c);
      g.hit(head.lane,sign*bound);
      assert.equal(g.notes[0].status,['perfect','good','near'][i]);
    }
    const w=C.windows[level][2];
    for(const delay of [-w-1,w+1]){
      const g=new C.Round(c);
      assert.equal(g.hit(head.lane,delay),false);
      g.advance(w+2);
      assert.equal(g.stats.miss,1);
      assert.equal(g.stats.stray,0);
      g.hit(head.lane,w+10);assert.equal(g.stats.stray,1);
    }
  }
  const fast=C.chart({song:5,mix:4});
  const h=fast.notes.filter(n=>n.length).sort((a,b)=>a.length-b.length)[0];
  const g=new C.Round(fast);
  g.hit(h.lane,h.time+215);g.release(h.lane,h.time+216);
  assert.equal(g.stats.holds,0);
  assert.equal(g.log.at(-1).cut,true);
});
test('chord and hold resolution is independent of hand order and renderer cadence',()=>{
  const c=C.chart({level:2,mix:3});
  const play=(reverse,step)=>{
    const g=new C.Round(c);
    const inputs=[];
    c.notes.forEach((n,i)=>{
      if(i%7===4)return;
      inputs.push([n.time,'hit',n.lane],[n.time+(n.length||50),'release',n.lane]);
    });
    for(const [t,k,l] of inputs.sort((a,b)=>a[0]-b[0]||(a[2]-b[2])*(reverse?-1:1))){
      if(step&&Number.isFinite(g.time))for(let ms=g.time+step;ms<t;ms+=step)g.advance(ms);
      g[k](l,t);
    }
    g.advance(c.duration+500);
    return g.result();
  };
  assert.deepEqual(play(true,17),play(false,0));
  assert.ok(play(false,35).best<=6);
  for(const delay of [104,105]){
    const g=new C.Round(c);
    g.hit(c.notes[1].lane,0);g.hit(c.notes[0].lane,delay);
    assert.equal(g.stats.pairs,delay===104?1:0);
  }
});


test('medley programming, persistent route stars, seasonal replay and separate records',()=>{
  for(let code=0;code<64;code++){
    const path=Array.from({length:6},(_,i)=>(code>>i)&1);
    const series=path.slice(0,4).map((side,i)=>C.options(i,2,path.slice(0,i))[side].mix);
    if(path[4])series.reverse();
    const [normal,remix]=C.options(5,2,path.slice(0,5),1);
    assert.deepEqual(normal.parts,series);
    assert.equal(new Set(series).size,4);
    assert.equal(new Set(remix.parts).size,4);
    assert.ok(!series.includes(remix.parts.at(-1)));
    assert.equal(remix.goal,'duet');
  }
  let d=C.defaults();
  for(let stage=0;stage<6;stage++){
    const a=C.entry(d,stage%2,1),c=C.chart(a);
    const keys=Object.keys(d.bests);
    const r=auto(c).result(),o=C.settle(d,a,r);
    assert.equal(o.win,true);
    assert.equal(o.stars,3);
    assert.equal(o.totalStars,3*(stage+1));
    if(stage===5){
      assert.deepEqual(Object.keys(d.bests),keys);
      assert.equal(o.prior,null);assert.equal(o.final,true);
    }
    d=C.read(JSON.stringify(d));
  }
  assert.deepEqual(d.path,[]);assert.deepEqual(d.runStars,[]);
  assert.equal(d.bestTour,18);assert.equal(d.badges.reduce((a,b)=>a+b),18);
  assert.equal(d.cycle,1);
  const entry=C.entry(d,0,0);
  const old=JSON.stringify(d);
  assert.equal(C.settle(d,{...entry,song:5},auto(C.chart(entry)).result()),null);
  assert.equal(JSON.stringify(d),old);
});
test('a lit night route has a real cost only on victory, and stars reward clean play',()=>{
  const d=C.defaults();
  assert.throws(()=>C.entry(d,1,0,true),RangeError);
  d.bank=2;
  const a=C.entry(d,1,0,true),c=C.chart(a),g=new C.Round(c);
  g.advance(c.duration+500);
  assert.equal(C.settle(d,a,g.result()).win,false);
  assert.equal(d.bank,2);
  const result=C.settle(d,a,auto(c).result());
  assert.equal(result.stars,2);
  assert.equal(d.bank,1);
  assert.equal(d.badges[1],2);
  const hold={goal:'hold',target:65,ratio:60};
  const duet={goal:'duet',target:65,ratio:60};
  const record={done:true,acc:85,long:11,duets:11,holds:6,pairs:7};
  assert.equal(C.passed(record,hold),false);
  assert.equal(C.passed(record,duet),true);
  assert.equal(C.passed(record,C.mission(hold,true)),true);
});
test('medley checkpoints replay the same four phrases at practice speed or after reload',()=>{
  const d={...C.defaults(),open:6,path:[0,1,1,0,1],bank:4,runStars:[2,1,2,3,2]};
  for(const side of [0,1])for(const level of [0,1,2]){
    const a=C.entry(d,side,level),c=C.chart(a);
    for(const start of [0,4,8,12]){
      const phrase=C.chart({song:a.song,mix:a.parts[start/4],level,start,count:4,speed:.8});
      const pattern=list=>list.map(n=>[n.lane,n.heavy,n.chord,!!n.length]);
      assert.deepEqual(pattern(phrase.notes),pattern(c.notes.filter(n=>n.bar>=start&&n.bar<start+4)));
    }
    const p={delay:-38,skip:7};
    d.save={...a,mark:auto(c,{...p,limit:c.barMs*13}).mark};
    const loaded=C.read(JSON.stringify(d)).save;
    assert.deepEqual(loaded.parts,a.parts);assert.equal(loaded.mark.bar,12);
    assert.deepEqual(auto(C.chart(loaded),{...p,mark:loaded.mark}).result(),auto(c,p).result());
  }
});
test('unfinished prior version performances keep their original arrangement and grade',()=>{
  const old={version:1,path:[0,1,0],cycle:1,open:6,bank:4,bests:{'2-0-1':850000}};
  for(const spec of [base,C.entry(old,0,1,true,true)]){
    const c=C.chart({...spec,legacy:true});
    old.save={...spec,mark:auto(c,{limit:c.barMs*9}).mark};
    delete old.save.legacy;
    const restored=C.read(JSON.stringify(old)),a=restored.save;
    assert.ok(a?.legacy);assert.equal(a.mark.bar,8);
    const r=auto(C.chart(a),{mark:a.mark}).result();
    assert.equal(r.score,1e6);
    assert.equal(C.settle(restored,a,r).win,true);
    assert.equal(restored.bests['2-0-1'],850000);
  }
});
test('calibration and play grade the initial press timestamp including delayed touch dispatch',()=>{
  const ui=controller(),{context,$,tick,click}=ui;
  $('#adjust').emit('click');click('tap','#popup');
  const pad=$('#tap');
  pad.closest=()=>pad;pad.dataset={do:'tap'};
  for(let i=1;i<=8;i++){
    tick(i*600+75);
    $('#popup').emit('pointerdown',{button:0,timeStamp:i*600+42,target:pad});
    $('#popup').emit('click',{detail:1,target:pad});
  }
  assert.equal(C.read(ui.raw).offset,42);
  click('close','#popup');
  $('#adjust').emit('click');click('scroll2','#popup');click('tap','#popup');
  const basis=ui.now;
  for(let i=1;i<=8;i++){
    tick(basis+i*600+(i%2===0?100:-100));
    context.emit('keydown',{code:'Space'});
  }
  assert.equal(C.read(ui.raw).offset,42,'unreliable taps should keep the previous offset');
  assert.equal(C.read(ui.raw).scroll,1.2);
  click('close','#popup');
  const start=ui.now+2500+42;
  click('single');
  tick(start+115);
  context.emit('keydown',{code:'KeyD',timeStamp:start+75});context.emit('keyup',{code:'KeyD'});
  tick(start+625+114);
  $('#board').emit('pointerdown',{button:0,pointerId:9,clientX:115,timeStamp:start+625+74});
  $('#board').emit('pointerup',{pointerId:9});tick(ui.now+1);
  assert.match($('#chain').textContent,/2 连击 · 100%/);
  $('#board').emit('pointerdown',{button:0,pointerId:12,clientX:210});
  $('#board').emit('pointercancel',{pointerId:12});
  assert.equal(ui.active,false);
  assert.match($('#popup').innerHTML,/继续演奏/);
});
test('a failed medley can rehearse its weakest phrase and immediately rejoin that route',()=>{
  const d={...C.defaults(),open:6,path:[0,0,0,0,1],bank:3,runStars:[2,3,1,2,3]};
  const ui=controller(JSON.stringify(d)),{context,tick,click,$}=ui;
  click('tour');click('rules','#menu');click('close','#popup');
  click('level1');click('route1');
  const exam=C.entry(d,1,1);
  tick(3000);
  assert.match($('#track').textContent,/串烧 1\/4/);
  assert.match($('#goal').textContent,/合奏 0\//);
  tick(35000);
  assert.match($('#menu').innerHTML,/未达目标/);
  click('weak');assert.match($('#menu').innerHTML,/串烧/);
  click('part3');assert.ok($('#menu').innerHTML.includes(C.mixes[exam.parts[3]]));
  click('study');tick(51000);assert.equal(ui.active,false);
  click('rejoin');assert.equal(ui.active,true);
  assert.deepEqual(C.read(ui.raw).save.parts,exam.parts);
  context.emit('arcade-pause');click('exit','#popup');
  click('resumeSave');tick(57000);assert.equal(ui.active,true);
  assert.deepEqual(C.read(ui.raw).path,d.path);
});


test('pickup, one-thumb rhythm and note clocks agree with each meter',()=>{
  for(const s of C.songs){
    const c=C.chart({song:s.id});
    const grid=c.countIn.map(ms=>Math.round(ms*s.bpm/5000));
    assert.deepEqual(grid,({36:[72,54,36,18],42:[54,42,30,18],60:[60,48,36,24,12]})[s.size]||[48,36,24,12]);
    const times=new Set(c.music.filter(e=>e.kind==='cue').map(e=>e.time));
    for(const [i,n] of c.notes.entries()){
      assert.ok(times.has(n.time)&&Number.isFinite(n.tone));
      if(i)assert.ok(n.time-c.notes[i-1].time>275);
    }
  }
});
test('weak phrase choice responds to missed holds and ignores earlier resumed phrases',()=>{
  const c=C.chart({mix:4}),g=new C.Round(c);
  for(const n of c.notes){
    g.hit(n.lane,n.time);
    g.release(n.lane,n.time+(n.bar>=8&&n.bar<12?1:n.length));
  }
  g.advance(c.duration+500);
  assert.equal(C.weakPart(g,'hold').part,2);
  const h=new C.Round(c,g.mark);
  h.advance(c.duration+500);
  assert.equal(C.weakPart(h,'hold').part,3);
});
test('rapid extra taps, mobile hold feedback, key repeats and pointer cancellation remain recoverable',()=>{
  const ui=controller(),{tick,context,click,$}=ui;
  $('#board').clientWidth=316;$('#board').clientHeight=260;
  for(let i=0;i<4;i++)click('mix');
  click('single');
  const start=C.chart({mix:4}).countIn[0];
  tick(start);context.emit('keydown',{code:'KeyD'});
  context.emit('keydown',{code:'KeyD',repeat:true});
  for(let i=0;i<35;i++){
    context.emit('keydown',{code:'KeyF'});context.emit('keyup',{code:'KeyF'});
  }
  tick(start+500);
  assert.equal(ui.active,true);
  context.emit('blur');click('scroll0','#popup');click('retry','#popup');
  tick(ui.now+start);
  context.emit('keydown',{code:'KeyD'});tick(ui.now+1200);
  context.emit('keyup',{code:'KeyD'});tick(ui.now+1);
  assert.match($('#chain').textContent,/1 连击 · 100%/);
});
