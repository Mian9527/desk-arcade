'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/fog/engine.js');
const {pages,tasks,records,chapters}=E.book;
const signature=r=>r.id+':'+r.path.length;
const combinations=(a,n)=>n?a.flatMap((x,i)=>combinations(a.slice(i+1),n-1).map(t=>[x,...t])):[[]];
function permutations(a){
 return a.length?a.flatMap((x,i)=>permutations(a.filter((_,k)=>k!==i)).map(t=>[x,...t])):[[]];
}
function random(seed){
 return n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
}
const size=text=>text.replace(/[^\p{Script=Han}]/gu,'').length;

test('all ten chapters have local artwork, investigations, clues and three levels of help',()=>{
 assert.equal(chapters.length,10);
 assert.deepEqual(E.book.counts,[11,6,6,6,6,6,6,6,6,6]);
 assert.equal(Object.keys(tasks).length,65);
 assert.equal(E.book.letters.length,7);
 const fs=require('node:fs'),path=require('node:path');
 for(const [id,p] of Object.entries(pages)){
   assert.ok(p.name&&p.text,id);
   assert.ok(E.book.scenes[p.art]&&fs.existsSync(path.join(__dirname,'../release/public/fog',p.art+'.webp')),id);
   for(const k of p.get)assert.ok(records[k],id);
 }
 for(const [id,q] of Object.entries(tasks)){
   assert.ok(pages[id]&&q.hints.length===3&&q.title,id);
   assert.equal(new Set(q.hints).size,3,id);
   assert.equal(new Set(q.voices).size,3,id);
   if(q.kind==='proof')for(const k of q.items)assert.ok(records[k],id);
 }
});

test('every interaction supports retry, solution, partial save and escalating help',()=>{
 for(const [id,q] of Object.entries(tasks)){
   const r={id,draft:E.initial(q),help:{}};
   assert.ok(E.check(r),id);
   if(q.kind==='matrix'||q.kind==='dial')q.answer.forEach((x,i)=>assert.ok(E.pick(r,i,x)));
   else for(const x of q.answer)assert.ok(E.pick(r,x));
   assert.equal(E.check(r),'',id);
   for(let i=1;i<=5;i++)assert.equal(E.hint(r),Math.min(3,i));
   r.draft=E.initial(q);
   assert.ok(E.check(r),id);
   if(q.kind==='mix'){
     const ok=[];
     for(let i=0;i<=q.items.length;i++)for(const combo of combinations(q.items.map((_,k)=>k),i)){
       r.draft=combo;if(!E.check(r))ok.push(combo);
     }
     assert.deepEqual(ok,[q.answer]);
   }
 }
 const order=tasks.orders;
 const ok=permutations([0,1,2,3]).filter(a=>a.indexOf(0)===a.indexOf(2)+1&&a.indexOf(3)<a.indexOf(2)&&![0,3].includes(a.indexOf(1)));
 assert.deepEqual(ok,[order.answer]);
});

test('complete routes visit all three companions and all five endings, with no missing exhibit or premature reveal',()=>{
 const rand=random(791153),nodes=new Set(),edges=new Set(),found=new Set(),ends=new Set(),orders=new Set();
 const routeSizes=[],storySizes=[],lengths=[],finals=new Set();
 for(let i=0;i<2400;i++){
   const r=E.begin();
   let words=0,extra=0;
   for(;;){
     const {id,text,name,options,get,q}=E.view(r);
     assert.ok(text&&name&&!text.includes('undefined'),id);
     nodes.add(id);words+=size(text);
     for(const key of get){found.add(key);if(key!=='letter')extra+=size(records[key].body)}
     if(q){
       if(q.kind==='proof')for(const key of q.items)assert.ok(r.bag.includes(key),signature(r)+' missing '+key);
       assert.ok(!E.advance(r,options[0][0]),id);
       extra+=size(q.title+(q.lines||[]).join('')+(q.kind==='proof'?'':(q.items||[]).join('')));
       if(i<32){
         if(q.kind==='dial'||q.kind==='matrix')E.pick(r,0,q.answer[0]);
         else E.pick(r,q.answer[0]);
         E.hint(r);
         const restored=E.restore(E.save(r));
         assert.deepEqual(restored,r,id);
       }
       r.draft=q.answer.slice();
     }
     if(i<4)assert.deepEqual(E.restore(JSON.parse(JSON.stringify(E.save(r)))),r,id);
     if(id==='end'){assert.equal(options.length,0);break}
     assert.ok(options.length>0&&r.path.length<340,id);
     assert.equal(new Set(options.map(o=>o[0])).size,options.length,id);
     const [dest,label]=options[rand(options.length)];
     extra+=size(label);
     edges.add(id+'>'+dest);
     const before=E.status(r).percent;
     assert.ok(E.advance(r,dest),signature(r)+' -> '+dest);
     assert.ok(E.status(r).percent>=before,id+' regressed -> '+dest);
   }
   assert.equal(E.status(r).percent,100);
   assert.equal(r.path.filter(k=>tasks[k]).length,Object.keys(tasks).length);
   lengths.push(r.path.length);storySizes.push(words);routeSizes.push(words+extra);
   assert.ok(E.book.letters.every(id=>r.bag.includes(id)));
   assert.ok(r.path.indexOf('shore')<130);
   ends.add(r.path[r.path.indexOf('shore')-3]);
   finals.add(E.ending(r).id);
   orders.add(r.path.filter(id=>['studio','ticket','diner'].includes(id)).join('-'));
 }
 assert.deepEqual([...nodes].sort(),Object.keys(pages).sort());
 assert.deepEqual([...found].sort(),Object.keys(records).sort());
 assert.equal(ends.size,3);assert.equal(orders.size,6);assert.equal(finals.size,5);
 const stats=a=>[Math.min(...a),Math.round(a.reduce((p,c)=>p+c,0)/a.length),Math.max(...a)];
 console.log({nodes:nodes.size,edges:edges.size,steps:stats(lengths),mainCharacters:stats(storySizes),withExhibits:stats(routeSizes)});
});
test('import rejects invalid or disconnected progress without changing the live run',()=>{
 const run=E.begin(),save=E.save(run);
 for(const patch of [{path:['start','end']},{path:['start','__proto__']},{chapter:3},{help:{x:1}},{help:null},{elapsed:-1},{draft:[0]},{v:7},{path:[]}])assert.equal(E.restore({...save,...patch}),null);
 assert.equal(E.restore(null),null);
 assert.ok(!E.advance(run,'constructor'));
 assert.deepEqual(E.save(run),save);
});


test('visual novel cues cover every scene, speaker and variation without leaking direction tags',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const choices=new Set(),backgrounds=new Set(),cast=new Set(),d=E.direction;
 assert.deepEqual(Object.keys(d.byPage).sort(),Object.keys(pages).sort());
 const rand=random(143109);
 for(let i=0;i<90;i++){
   const run=E.begin();
   do{
     const v=E.view(run);
     assert.doesNotMatch(v.text,/[【】]|undefined|NaN/);
     assert.equal(!v.lines.length,!!(v.q||['letter','report','finish'].includes(v.style)),v.id);
     for(let k=0;k<Math.max(1,v.lines.length);k++){
       run.beat=k;
       const {art,people}=d.setting(run,v),line=v.lines[k];
       backgrounds.add(art);
       for(const x of people)cast.add(x.src);
       if(line){
         assert.ok(line.text&&line.text.length<90,v.id);
         const speaker=d.actors[line.name];
         if(speaker&&speaker!=='yan')assert.ok(people.some(p=>p.src===speaker&&!p.dim),v.id+' speaker');
       }
     }
     if(v.id==='end')break;
     if(v.q)run.draft=v.q.answer.slice();
     const opt=v.options[rand(v.options.length)][0];
     choices.add(opt);assert.ok(E.advance(run,opt));
   }while(run.path.length<340);
 }
 for(const art of [...backgrounds,...cast])assert.ok(fs.existsSync(path.join(__dirname,'../release/public/fog',art+'.webp')),art);
 assert.equal(cast.size,8);
 assert.equal(backgrounds.size,33);
 assert.equal(choices.size,Object.keys(pages).length-1);
});

test('old and mid-line saves restore correctly and branches reference only known states',()=>{
 const fs=require('node:fs');
 const script=fs.readFileSync(require.resolve('../release/public/fog/book.js'),'utf8');
 for(const [,test,id] of script.matchAll(/s\.(has|got)\('(\w+)'\)/g)){
   assert.ok((test==='has'?pages:records)[id],id);
 }
 const r=E.begin();r.beat=2;
 const save=E.save(r);
 assert.deepEqual(E.restore(save),r);
 const {beat,...old}=save;
 assert.equal(E.restore(old).beat,0);
 for(const n of [null,3.5,999,-1,'2'])assert.equal(E.restore({...save,beat:n}),null);
 assert.ok(E.advance(r,E.view(r).options[0][0]));assert.equal(r.beat,0);
});
