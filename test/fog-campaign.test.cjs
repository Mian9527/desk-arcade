'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/fog/engine.js');
const A=require('../release/public/fog/plates.js');
const T=require('../release/public/fog/tape.js');
const visits=require('../release/public/fog/lost-sounds.js');
const {walk,measure,routes}=require('../scripts/fog-duration.cjs');
const B=E.book;
const root=path.join(__dirname,'../release/public/fog');
const recorded=run=>run.bag.filter(id=>/^tape\d+$/.test(id));
const at=id=>{
 let data;
 walk(routes[0],r=>{if(r.id===id)data=E.save(r)});
 assert.ok(data,'Missing stop '+id);
 return E.restore(data);
};

test('Fog · five endings can be reached with or without any lost sound commissions',()=>{
 const union=new Set();
 for(const [i,choices] of routes.entries()){
   for(const side of [false,true]){
     const r=walk(choices,()=>{},E.begin(),side);
     assert.equal(E.ending(r).id,'ending'+i);
     assert.equal(r.bag.filter(id=>B.letters.includes(id)).length,7);
     assert.equal(recorded(r).length,side?9:0);
     const album=A.unlocked(r);
     assert.equal(album.length,92);
     for(const c of album)union.add(c.id);
     const report=measure(choices,{side});
     assert.equal(report.ending,E.ending(r).name);
     assert.equal(report.investigations,65);
     assert.equal(report.reels,side?9:0);
     assert.ok(Number.isFinite(report.minutes)&&report.minutes>0);
     assert.deepEqual(report.chapters.map(c=>c.investigations),B.counts);
     assert.deepEqual(E.restore(E.save(r)),r);
   }
 }
 assert.equal(A.cards.length,98);
 assert.equal(A.index.size,A.cards.length);
 assert.deepEqual(union,new Set(A.index.keys()));
});

test('Fog · local album uses solved evidence only and covers each drawing and actor',()=>{
 const drawings=new Set();
 for(const c of A.cards){
   const html=A.render(c);
   assert.doesNotMatch(html,/undefined|NaN|\[object Object\]/,c.id);
   assert.ok(html.includes(c.name));
   for(const [,file] of html.matchAll(/src="([^"]+)"/g)){
     assert.match(file,/^[a-z0-9_-]+\.webp$/i);
     assert.ok(fs.existsSync(path.join(root,file)),file);
   }
   if(c.draw)drawings.add(c.draw());
 }
 assert.equal(drawings.size,65+7);
 assert.equal(A.cards.filter(c=>c.group==='人物').length,8);
 const unlocked=r=>A.unlocked(r).filter(c=>c.group==='调查').map(c=>c.id);
 walk(routes[0],(r,v)=>{
   if(!B.tasks[v.id])return;
   assert.deepEqual(new Set(unlocked(r)),new Set(r.journal.filter(j=>B.tasks[j.id]).map(j=>j.id)));
 });
});

test('Fog · rewind keeps previous choices and saved hints, then rebuilds later chapters and ending',()=>{
 const done=walk(routes[0],(r,v)=>{if(v.q)E.hint(r)});
 const current=E.save(done);
 assert.equal(E.ending(done).id,'ending0');
 const fifth=E.rewind(done,5);
 assert.equal(fifth.id,'c5_1');
 assert.equal(E.status(fifth).percent,40);
 assert.ok(fifth.seen.has('withXu')&&fifth.help.splice4&&!fifth.help.splice5);
 assert.deepEqual(recorded(fifth),['tape2','tape3','tape4']);
 assert.ok(!A.unlocked(fifth).some(c=>c.ch>5));
 assert.equal(E.rewind(fifth,6),null);
 const again=walk({},()=>{},E.rewind(done,9));
 assert.equal(E.ending(again).id,'ending4');
 assert.ok(again.seen.has('c9b0')&&!again.seen.has('c9b1'));
 assert.deepEqual(E.save(done),current);
});

test('Fog · restore an original chapter finale and resume through the new chapter report',()=>{
 const old=E.save(at('shore'));
 old.v=1;
 old.path[old.path.length-1]='end';
 delete old.tries;
 delete old.role;
 const r=E.restore(old);
 assert.equal(r.id,'shore');
 assert.ok(E.advance(r,'report1')&&E.advance(r,'c2_1'));
 assert.equal(E.status(r).percent,10);
 assert.equal(E.restore({...E.save(r),v:1}),null);
 assert.deepEqual(E.restore(E.save(r)),r);
});

test('Fog · stored hints, dial history and viewpoint are bounded and belong to the current task',()=>{
 const r=at('q2_1');
 const {q}=E.view(r);
 assert.ok(E.selectRole(r,2));
 assert.equal(E.selectRole(r,3),false);
 const tries=[];
 for(let n=0;n<6;n++){
   E.pick(r,0,n);
   if(!E.check(r))continue;
   tries.push(r.draft.slice());
   assert.ok(E.rememberAttempt(r));
   assert.ok(!E.rememberAttempt(r));
 }
 assert.deepEqual(r.tries,tries.slice(-4));
 E.hint(r);
 const good=E.save(r);
 assert.deepEqual(E.restore(good),r);
 for(const patch of [{role:-1},{role:3},{tries:[[]]},{tries},{tries:[[null]]},{help:{q2_1:4}},{help:{q2_2:1}},{help:{c2_1:1}}]){
   assert.equal(E.restore({...good,...patch}),null);
 }
 r.draft=q.answer.slice();
 assert.equal(E.rememberAttempt(r),false);
 assert.ok(E.advance(r,'after2_1'));
 assert.deepEqual(r.tries,[]);
 assert.equal(r.role,0);
 assert.equal(E.restore({...E.save(r),tries:good.tries}),null);
 assert.equal(E.restore({...E.save(r),role:2}),null);
});

// Search by the cues visible to the player, independently of the built-in answer.
test('Fog · nine tapes have one playable cut per brief, support undo and restore in progress',()=>{
 assert.equal(Object.keys(B.reels).length,9);
 for(const [id,q] of Object.entries(B.reels)){
   const wins=[];
   function search(cue,seconds,selected){
     if(selected.length===q.answer.length){
       if(cue===q.finish&&seconds===q.seconds)wins.push(selected);
       return;
     }
     q.items.forEach(([a,b,t],i)=>{
       if(cue===a&&!selected.includes(i))search(b,seconds+t,[...selected,i]);
     });
   }
   search(q.start,0,[]);
   assert.deepEqual(wins,[q.answer],id);
   assert.equal(new Set(q.hints).size,3);
   assert.equal(new Set(q.voices).size,3);
   const r=at(id),ch=E.chapter(r);
   assert.ok(E.pick(r,q.answer[0]));
   assert.ok(E.pick(r,q.answer[0]));
   assert.deepEqual(r.draft,[]);
   assert.ok(!E.advance(r,'owner'+ch));
   assert.ok(!r.bag.includes('tape'+ch));
   E.hint(r);
   E.selectRole(r,1);
   for(const i of q.answer.slice(0,-1))assert.ok(E.pick(r,i));
   const saved=E.save(r),copy=E.restore(saved);
   assert.deepEqual(copy,r);
   assert.equal(E.restore({...saved,draft:[q.answer[0],q.answer[0]]}),null);
   assert.ok(E.pick(copy,q.answer.at(-1))&&E.advance(copy,'owner'+ch));
   assert.ok(copy.bag.includes('tape'+ch));
   assert.deepEqual(E.view(copy).options.map(x=>x[0]),['give'+ch+'_0','give'+ch+'_1']);
   assert.ok(B.P.seam(q,q.answer.slice().reverse()));
 }
});

test('Fog · alternative paths through the lost sounds do not change the main route or reveal skipped work',()=>{
 const choices={...routes[0]};
 for(let ch=2;ch<=10;ch++)choices['owner'+ch]='give'+ch+'_1';
 const alternate=walk(choices),usual=walk(routes[0]);
 const mainIds=r=>r.path.filter(id=>!B.pages[id].extra);
 assert.deepEqual(mainIds(alternate),mainIds(usual));
 assert.deepEqual(recorded(alternate),recorded(usual));
 const skipped=walk(routes[0],()=>{},E.begin(),false);
 assert.deepEqual(mainIds(alternate),skipped.path);
 assert.ok(!skipped.path.some(id=>B.pages[id].extra));
 // The callback is inside the last commission. Skipping it leaves the main ending intact.
 const coda=r=>r.journal.find(j=>j.id==='owner10')?.text;
 assert.equal(coda(skipped),undefined);
 assert.match(coda(alternate),/九件活/);
 assert.notEqual(coda(alternate),coda(usual));
 const onlyLast=walk({...routes[0],['after10_'+visits[10].at]:'tape10'},()=>{},E.begin(),false);
 assert.deepEqual(recorded(onlyLast),['tape10']);
 assert.doesNotMatch(coda(onlyLast),/九件活/);
 assert.deepEqual(alternate.journal.filter(j=>!B.pages[j.id].extra),usual.journal.filter(j=>!B.pages[j.id].extra));
});

test('Fog · every join has a silent caption and an original, bounded audio cue',()=>{
 const cues=new Set();
 for(const q of Object.values(B.reels)){
   const beats=T.timeline(q,q.answer);
   assert.deepEqual(T.timeline(q,[]),[]);
   assert.equal(beats.length,q.answer.length+1);
   assert.equal(beats.at(-1).at,q.seconds*200);
   assert.equal(beats.at(-1).cue,q.finish);
   assert.equal(beats[0].cue,q.start);
   assert.ok(beats.every((b,i)=>!b.broken&&(!i||b.at>beats[i-1].at)));
   const wrong=q.items.findIndex(([a])=>a!==q.start);
   const jump=T.timeline(q,[wrong]);
   assert.ok(jump[0].expected&&jump[1].broken);
   assert.equal(jump[0].cue,q.start);
   assert.equal(jump[1].cue,q.items[wrong][0]);
   for(const [a,b] of q.items){cues.add(a);cues.add(b)}
 }
 for(const name of cues){
   const samples=T.synth(name);
   assert.ok(samples.length<T.rate);
   assert.ok(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<=.15),name);
   assert.ok(samples.some(x=>Math.abs(x)>.05),name);
   assert.equal(Math.abs(samples[0])+Math.abs(samples.at(-1)),0);
 }
});

function product(groups,visit,d=[]){
 if(d.length===groups.length)return visit(d);
 for(const x of groups[d.length])product(groups,visit,[...d,x]);
}
test('Fog · wave offsets and five-by-five print clues determine unique solutions',()=>{
 let waves=0,prints=0;
 for(const [id,q] of Object.entries(B.tasks)){
   const wins=[];
   if(q.board==='wave'){
     waves++;
     product(q.rows.map(row=>row[1]),draft=>{
       if(!E.check({id,draft}))wins.push(draft);
     });
   }else if(q.board==='print'){
     prints++;
     const pieces=bits=>bits.split(/0+/).filter(Boolean).map(s=>s.length).join(' ')||'0';
     const rows=Array.from({length:32},(_,i)=>i.toString(2).padStart(5,'0'));
     product(q.rows.map(key=>rows.filter(s=>pieces(s)===key)),image=>{
       if(q.cols.every((key,col)=>pieces(image.map(row=>row[col]).join(''))===key)){
         wins.push([...image.join('')].flatMap((v,i)=>v==='1'?[i]:[]));
       }
     });
   }else continue;
   assert.deepEqual(wins,[q.answer],id);
 }
 assert.equal(waves,6);
 assert.equal(prints,4);
});

test('Fog · routes reject illegal moves and allow backtracking without losing the prefix',()=>{
 for(const [id,q] of Object.entries(B.tasks)){
   if(q.board!=='route')continue;
   const r={id,draft:[]};
   assert.equal(q.answer.length,[...q.grid].filter(c=>c!=='#').length);
   assert.ok(!E.pick(r,q.answer[2]));
   assert.ok(E.pick(r,q.answer[0]));
   assert.ok(!E.pick(r,q.answer[2]));
   assert.deepEqual(r.draft,q.answer.slice(0,1));
   for(const x of q.answer.slice(1,5))assert.ok(E.pick(r,x));
   E.pick(r,q.answer[2]);
   assert.deepEqual(r.draft,q.answer.slice(0,3));
   E.pick(r,q.answer[2]);
   assert.deepEqual(r.draft,q.answer.slice(0,2));
   for(const x of q.answer.slice(2))assert.ok(E.pick(r,x));
   assert.equal(E.check(r),'');
 }
});

test('Fog · narrative callbacks refer to known decisions and items',()=>{
 const files=fs.readdirSync(root).filter(file=>/^(voyage-\d\d|lost-sounds|campaign|book)\.js$/.test(file));
 assert.equal(files.length,12);
 for(const file of files){
   const text=fs.readFileSync(path.join(root,file),'utf8');
   for(const [,method,key] of text.matchAll(/s\.(has|got)\('([\w-]+)'\)/g))
     assert.ok(Object.hasOwn(method==='has'?B.pages:B.records,key),file+' '+method+' '+key);
 }
});
