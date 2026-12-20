'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../release/public/nonogram');
const L = require('../release/public/nonogram/engine.js');
const {catalog,colors,chapters} = require('../release/public/nonogram/charts.js');
const heart = catalog[0];

function solveByLines(s) {
  const n = s.p.n;
  for (let r=0; r<n; r++) {
    const raw = s.p.solution.slice(r*n,r*n+n);
    for (const m of raw.map(x=>x===1?'#':'.').join('').matchAll(/#+/g)) {
      const a = r*n + m.index;
      assert.ok(L.mark(s,a,a+m[0].length-1,1)?.ok);
    }
  }
  assert.equal(s.status,'won');
  assert.deepEqual(s.cells,s.p.solution);
}

test('line placements equal independent enumeration for each clue used in print',()=>{
  const groups = new Map();
  for (const {n} of catalog) {
    if (groups.has(n)) continue;
    const lookup = new Map();
    for (let bits=0;bits<(1<<n);bits++) {
      const runs = (bits.toString(2).split('').reverse().join('').match(/1+/g)||[]).map(m=>m.length);
      if (!runs.length) runs.push(0);
      const key = runs.join(',');
      if (!lookup.has(key)) lookup.set(key,[]);
      lookup.get(key).push(bits);
    }
    groups.set(n,lookup);
  }
  for (const {lines,n} of catalog) for (const l of lines) {
    assert.deepEqual([...l.options].sort((a,b)=>a-b),groups.get(n).get(l.clue.join(',')));
  }
  assert.deepEqual(L.placements(5,[3,3]),[]);
  assert.deepEqual(L.placements(5,[0]),[0]);
});

test('five volumes of eight unique charts prove from clues alone without guesses',()=>{
  assert.equal(chapters.length,5);
  assert.equal(catalog.length,40);
  const identities = new Set();
  catalog.forEach((p,i)=>{
    assert.equal(p.n,[5,8,10,12,15][Math.floor(i/8)]);
    assert.ok(p.ink.every(c=>c==='.' || colors[c]));
    assert.ok(p.total>0 && p.total<p.n*p.n);
    assert.ok(!identities.has(p.solution.join('')),p.name);
    identities.add(p.solution.join(''));
    const proof = L.prove({n:p.n,lines:p.lines});
    assert.ok(proof.unique,p.name);
    assert.deepEqual(proof.cells,p.solution,p.name);
  });
  assert.equal(L.prove(L.puzzle('ambiguous','r./.r')).unique,false);
  assert.throws(()=>L.puzzle('bad','r./r'));
  assert.throws(()=>L.puzzle('bad','r./.y'));
});

test('hint deduction includes separating blanks and overlapping ink, flags contradictions',()=>{
  const l = {ids:[0,1,2,3,4],options:L.placements(5,[3])};
  assert.deepEqual(L.deduction(l,[0,0,0,0,0]),{ways:3,forced:[{id:2,value:1}]});
  assert.deepEqual(L.deduction(l,[1,0,0,0,0]),{ways:1,forced:[
    {id:1,value:1},{id:2,value:1},{id:3,value:-1},{id:4,value:-1}
  ]});
  assert.throws(()=>L.deduction(l,[-1,0,-1,0,0]));
});

test('follow individual hints through all charts, without consulting any hidden tile',()=>{
  for (const p of catalog) {
    const s = L.start(p);
    while (s.status==='playing') {
      const h = L.hint(s);
      assert.ok(h,p.name);
      assert.ok(s.hints<=p.n*p.n);
      const l = p.lines[h.line], j = l.ids.indexOf(h.id);
      assert.equal(s.cells[h.id],0);
      const options = l.options.filter(bits=>l.ids.every((id,k)=>!s.cells[id] ||
        (bits&(1<<k)?1:-1)===s.cells[id]));
      assert.ok(options.length>0);
      assert.equal(h.ways,options.length);
      assert.ok(options.every(bits=>(bits&(1<<j)?1:-1)===h.value));
      assert.ok(L.mark(s,h.id,h.id,h.value).ok);
    }
    assert.equal(s.status,'won',p.name);
    assert.equal(L.stars(s),1);
    assert.equal(L.hint(s),null);
    assert.deepEqual(s.cells,p.solution);
  }
});

test('whole horizontal/vertical strokes, nearest axis, outside coordinates and already marked cells',()=>{
  assert.deepEqual(L.path(5,9,5),[9,8,7,6,5]);
  assert.deepEqual(L.path(5,22,3),[22,17,12,7,2]);
  assert.deepEqual(L.path(5,5,14),[5,6,7,8,9]);
  assert.deepEqual(L.path(5,7,7),[7]);
  for (const b of [25,-1,1.5,NaN,Infinity,'4',null]) assert.deepEqual(L.path(5,0,b),[]);
  const s = L.start(heart);
  assert.equal(L.mark(s,1,1,2),null);
  assert.ok(L.mark(s,0,0,-1).ok);
  assert.ok(L.mark(s,4,4,-1).ok);
  assert.ok(L.mark(s,5,9,1).ok);
  assert.deepEqual(L.mark(s,0,10,1).ids,[10]);
  assert.equal(L.mark(s,0,10,-1),null);
  assert.equal(s.lives,3);
});

test('wrong lines are atomic, one heart per stroke, no activity after defeat, restart is clean',()=>{
  const s = L.start(heart);
  for (let i=2;i>=0;i--) {
    assert.equal(L.mark(s,0,4,1).ok,false);
    assert.equal(s.lives,i);
    assert.ok(s.cells.every(v=>!v));
    assert.equal(s.history.length,0);
    assert.equal(L.undo(s),false);
  }
  assert.equal(s.status,'lost');
  assert.equal(L.hint(s),null);
  assert.equal(L.mark(s,5,9,1),null);
  assert.equal(L.stars(s),0);
  const reset = L.start(s.p);
  assert.equal(reset.status,'playing');
  assert.equal(reset.lives,3);
  assert.equal(reset.ms,0);
  solveByLines(reset);
  assert.equal(L.stars(reset),3);
  assert.equal(L.undo(reset),false);
  assert.equal(L.mark(reset,0,0,1),null);
});

test('undo rewinds only the last accepted stroke including its inferred blanks',()=>{
  const s = L.start(heart);
  L.mark(s,5,9,1);
  const previous = s.cells.slice();
  L.mark(s,10,14,1);
  assert.equal(s.cells[0],-1);
  assert.equal(s.cells[24],-1);
  L.mark(s,1,1,-1);
  L.hint(s);
  L.tick(s,1200);
  assert.equal(L.undo(s),true);
  assert.deepEqual(s.cells,previous);
  assert.equal(s.lives,2);
  assert.equal(s.hints,1);
  assert.equal(s.ms,1200);
  assert.ok(L.undo(s));
  assert.deepEqual(s.cells,L.start(heart).cells);
  assert.equal(L.undo(s),false);
  const crown = L.start(catalog[2]);
  assert.deepEqual(crown.cells.slice(-5),Array(5).fill(-1));
});

test('records favor unaided wins, then shortest time, and survive defeat',()=>{
  const s = L.start(heart);
  L.mark(s,5,5,-1);
  L.tick(s,5050.55);
  solveByLines(s);
  assert.equal(L.stars(s),2);
  const silver = L.record(null,s);
  assert.deepEqual(silver,{rank:2,ms:5050});
  const slower = L.start(heart);
  L.tick(slower,6500);
  solveByLines(slower);
  const gold = L.record(silver,slower);
  assert.deepEqual(gold,{rank:3,ms:6500});
  assert.equal(L.record(gold,s),gold);
  assert.equal(L.record(gold,L.start(heart)),gold);
  const fast = L.start(heart);
  L.tick(fast,3100);
  solveByLines(fast);
  assert.deepEqual(L.record(gold,fast),{rank:3,ms:3100});
});

test('independent slots round-trip, replay restores undo and every chart can finish by strokes',()=>{
  const storage = {
    setItem(k,v){assert.equal(k,'nonogram.v1');this.raw=v;},
    getItem(k){assert.equal(k,'nonogram.v1');return this.raw;}
  };
  const {data} = L.read(storage,catalog);
  data.sound=false; data.last=39; data.best=9; data.quick=5;
  const states = catalog.map((p,i)=>{
    const s = L.start(p);
    const h = L.hint(s);
    L.mark(s,h.id,h.id,-h.value);
    L.mark(s,h.id,h.id,h.value);
    L.tick(s,i*1500);
    data.saves[i]=L.pack(s);
    return s;
  });
  assert.ok(L.write(storage,data));
  const out = L.read(storage,catalog);
  assert.equal(out.warning,'');
  assert.deepEqual(out.data,data);
  states.forEach((s,i)=>{
    const copy = L.restore(s.p,out.data.saves[i]);
    assert.deepEqual(copy,s);
    assert.ok(L.undo(copy));
    solveByLines(copy);
    assert.equal(L.restore(s.p,L.pack(copy)),null);
  });
});

test('reject corrupt histories and records, protect good slots and tolerate denied storage',()=>{
  const broken = {getItem(){throw Error();},setItem(){throw Error();}};
  for (const raw of ['{', 'null', '3', '{"saves":{}}']) {
    const {data,warning} = L.read({getItem:()=>raw},catalog);
    assert.ok(warning);
    assert.equal(data.last,-1);
  }
  assert.ok(L.read(broken,catalog).warning);
  assert.ok(L.read(undefined,catalog).warning);
  assert.equal(L.write(broken,{}),false);
  assert.equal(L.write(undefined,{}),false);
  const s=L.start(heart);
  L.mark(s,5,9,1);
  const slot=L.pack(s);
  for (const prop of [{art:''},{ms:-3},{lives:0},{hints:3.1},{history:[null]},
    {history:[[5,9,1],[5,9,1]]},{history:[[1,25,1]]},{history:[[0,4,1]]}]) {
    assert.equal(L.restore(heart,{...slot,...prop}),null);
  }
  const raw = JSON.stringify({records:[{rank:5,ms:1},{rank:2,ms:12}],saves:[slot,slot],last:1});
  const {data,warning} = L.read({getItem:()=>raw},catalog);
  assert.ok(warning);
  assert.deepEqual(data.saves[0],slot);
  assert.equal(data.saves[1],undefined);
  assert.equal(data.records[0],undefined);
  assert.equal(data.records[1].ms,12);
  assert.equal(data.last,-1);
});

test('sprint tiers, rewards paid once, carried mistakes, timeout and new challenge',()=>{
  const race = L.sprint();
  for (let k=0;k<7;k++) {
    const prev=race.previous;
    const s = L.racePuzzle(catalog,race,()=>.2);
    assert.notEqual(race.previous,prev);
    assert.equal(s.p.n,k<2?5:k<5?8:10);
    if (!k) {
      const pos=s.cells.indexOf(0);
      L.mark(s,pos,pos,-s.p.solution[pos]);
    }
    assert.equal(s.lives,2);
    const time = race.left;
    L.tick(s,3000,race);
    assert.equal(L.advance(s,race),0);
    solveByLines(s);
    const bonus=L.advance(s,race);
    assert.equal(bonus,k<2?8:k<5?18:30);
    assert.equal(L.advance(s,race),0);
    assert.equal(race.score,k+1);
    assert.equal(race.left,time-3000+1000*bonus);
  }
  const s=L.racePuzzle(catalog,race);
  L.tick(s,-500,race);
  assert.equal(s.ms,0);
  L.tick(s,race.left,race);
  assert.equal(s.status,'lost');
  assert.equal(race.left,0);
  assert.equal(L.advance(s,race),0);
  assert.deepEqual(L.sprint(),{left:90000,score:0,previous:-1,lives:3});
});

test('all rotations and reflections drawn by sprint are solvable',()=>{
  for (const score of [0,2,5]) for (let i=0;i<8;i++) for (let turn=0;turn<8;turn++) {
    const race={...L.sprint(),score};
    const inputs=[i/8,turn/8];
    const {p}=L.racePuzzle(catalog,race,()=>inputs.shift());
    assert.deepEqual(L.prove(p).cells,p.solution);
  }
});

test('static solo integration, assets and page identifiers',()=>{
  const read = file=>fs.readFileSync(path.join(root,file),'utf8');
  const html = read('index.html'), js = read('game.js');
  assert.match(html,/<title>方格织画<\/title>/);
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|<script>|https?:\/\//);
  for (const [,id] of js.matchAll(/\$\('([A-Za-z]+)'\)/g)) assert.ok(html.includes('id="'+id+'"'),id);
  for (const file of fs.readdirSync(root)) assert.match(file,/^[a-z]+\.(html|css|js|svg)$/);
  const svg = read('cover.svg');
  assert.match(svg,/viewBox="0 0 800 600"/);
  assert.doesNotMatch(svg,/<(?:text|script|image|foreignObject)\b/);
});
