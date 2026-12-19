'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../release/public/relay');
const E=require('../release/public/relay/engine.js');
const B=E.book,U=require('../release/public/relay/inquiry.js');
const {walk,measure,routes}=require('../scripts/relay-duration.cjs');
const roundtrip=r=>{
 const s=JSON.parse(JSON.stringify(E.save(r)));
 const next=E.restore(s);assert.ok(next,r.step);
 assert.deepEqual(E.save(next),s);assert.deepEqual(next.answers,r.answers);
 assert.deepEqual(next.bag,r.bag);assert.equal(next.id,r.id);
 assert.deepEqual(E.view(next),E.view(r));return next;
};
test('ten chapters with six investigations and two choices each; no unknown flags or speakers',()=>{
 assert.equal(B.chapters.length,10);assert.equal(B.callers.length,8);
 const ids=new Set(['dad','name','song','order','proof','safe','relay','ending']);
 const people=new Set(B.callers.map(p=>p.name)),seen=new Set();
 for(let part=0;part<10;part++){
   const nodes=Object.values(B.nodes).filter(n=>n.part===part);
   assert.equal(nodes.length,14);assert.equal(nodes.filter(n=>n.summary).length,1);
   const scenes=nodes.filter(n=>n.paragraphs);
   assert.equal(scenes.length,7);assert.equal(nodes.filter(n=>B.tasks[n.id]).length,6);
   assert.deepEqual(scenes.filter(n=>n.choice).map(n=>n.choice.id),[part+1+'a',part+1+'b']);
   for(const n of scenes){
     assert.ok(B.scenes[n.art]&&B.roles[n.who]&&n.name&&n.goal&&B.nodes[n.next],n.id);
     for(const {text,conditions} of n.paragraphs){
       assert.doesNotMatch(text,/[\[\]@<>|]|undefined|TODO/);
       if(text.includes('【')){
         const name=text.match(/^【(.*?)】/)?.[1];
         if(name==='心声')assert.ok(text.slice(4).trim());
         else{assert.ok(people.has(name),text);seen.add(name)}
       }
       for(const [k,x]of conditions){assert.ok(ids.has(k),n.id+' '+k);assert.ok(Number.isInteger(x)&&x>=0&&x<=(k==='ending'?4:1))}
     }
     if(n.choice){assert.equal(new Set(n.choice.labels).size,2);assert.ok(!ids.has(n.choice.id));ids.add(n.choice.id)}
   }
 }
 assert.ok(seen.has('林顺玉')&&seen.has('尹海真')&&seen.has('洪在民'));
});
test('speech, narration, private thoughts and findings keep their source on every route',()=>{
 const heard=new Set(),thoughts=new Set();
 for(const answers of routes){
   let records=0;
   const run=walk(answers,{visit(r,v,n){
     if(v.desk)return;
     for(const [i,row] of v.lines.entries()){
       assert.doesNotMatch(row.text,/【|】/);
       if(row.name){
         assert.equal(row.kind,'speech');assert.equal(row.source,row.name);
         assert.ok(B.callers.some(c=>c.name===row.name));heard.add(row.name);
       }else if(n.previous&&i===0){
         assert.equal(row.kind,'record');assert.equal(row.source,B.records[n.previous].name);
         assert.equal(row.text,B.records[n.previous].body);records++;
       }else if(row.kind==='thought'){
         assert.equal(row.source,B.roles[r.role].name);thoughts.add(n.part);
       }else assert.equal(row.kind,'narration');
     }
   }});
   assert.equal(records,60);
   const call=run.journal.find(j=>j.id==='call').lines;
   assert.deepEqual(call.map(x=>x.kind),['speech','speech','speech','speech','narration']);
   assert.equal(call[4].source,'徐允书视角');
   assert.equal(run.journal.find(j=>j.id==='report').lines[0].kind,'thought');
   assert.equal(run.journal.find(j=>j.id==='outro').lines.at(-1).source,'');
   assert.deepEqual(E.restore(E.save(run)).journal,run.journal);
 }
 assert.equal(heard.size,8);
 for(let i=0;i<10;i++)assert.ok(thoughts.has(i),'missing chapter '+(i+1));
});
test('five complete routes and every rescue result; artwork remains available throughout',()=>{
 const outcomes=new Set(),art=new Set(),actors=new Set(),choices=new Set();
 for(const [i,a] of routes.entries())for(const report of [0,1])for(const daughter of [0,1]){
   let minute=0,percent=0;
   const r=walk(a,{report,daughter,recordFirst:1+(i%2),playFirst:i%2,visit(r,v,node,p){
     assert.ok(v.minute>=minute,v.id);minute=v.minute;
     const s=E.status(r);assert.ok(s.percent>=percent&&s.percent<=100);percent=s.percent;
     assert.equal(v.chapter,B.chapters[s.part]);assert.ok(v.plate?.alt,v.id);art.add(v.plate.file);
     if(p){assert.ok(U.valid(p,r.draft));assert.ok(E.reason(r));assert.ok(!E.commit(r));}
     if(!v.desk){
       assert.ok(v.lines.length&&v.options.length);assert.doesNotMatch(v.text,/undefined|NaN|\[(?:dad|proof|safe|[0-9])/);
       if(node.choice){r.beat=v.lines.length-1;assert.equal(E.handoff(r),-1);assert.ok(!E.advance(r,node.next));r.beat=0;
         choices.add(node.choice.id+'-'+(a[node.choice.id]||0));}
       if(!report&&daughter){
         for(let j=0;j<v.lines.length;j++){
           r.beat=j;const t=E.direction.setting(r,v);
           assert.ok(t.place);art.add(t.art);t.people.forEach(c=>actors.add(c.src));
           assert.ok(v.lines[j].text.trim().length);
         }
       }
     }
   }});
   assert.equal(r.id,'finish');assert.equal(r.events.length,163);assert.equal(r.journal.length,163);
   assert.equal(Object.keys(r.answers).length,20);
   assert.deepEqual(E.status(r),{part:9,percent:100});assert.equal(E.view(r).minute,340);
   assert.equal(E.view(r).name,B.captions[i]);assert.equal(B.finale(r).ending,i);
   assert.equal(B.finale(r).dad,+(report===1||daughter===0));outcomes.add(E.outcome(r).kind);
   assert.equal(new Set(r.bag).size,Object.keys(B.records).length);
   assert.ok(!E.commit(r));assert.ok(!E.switchTo(r,(r.role+1)%3));
   assert.ok(Buffer.byteLength(JSON.stringify(E.save(r)))<16000);
   const copy=roundtrip(r);assert.deepEqual(copy.journal,r.journal);
 }
 assert.equal(outcomes.size,3);
 assert.equal(choices.size,40);
 assert.deepEqual(actors,new Set(B.callers.map(p=>p.image)));
 for(const file of [...art,...actors,...Object.keys(B.illustrations).map(k=>'art/'+k)]){
   const data=fs.readFileSync(path.join(root,file+'.webp'));
   assert.ok(data.byteLength>8000,file);assert.equal(data.toString('ascii',8,12),'WEBP');
 }
 for(const id of Object.keys(B.tasks))assert.ok(art.has('art/'+id));
});
test('every checkpoint restores the current dialogue or puzzle and can rewind without future answers',()=>{
 let checked=0;
 const r=walk(routes[3],{visit(r,v,n,p){
   if(v.id==='finish')return;
   if(p){
     const draft=p.solution.slice();
     if(['order','code','select','map','cargo','cross'].includes(p.kind))draft.pop();
     else if(p.kind==='match')draft[0]=-1;
     else draft[0]=draft[0]===0?1:0;
     assert.ok(E.update(r,draft));assert.ok(E.switchTo(r,(r.focus+1)%3));const copy=roundtrip(r);
     assert.equal(copy.id,'standby');assert.ok(E.switchTo(r,n.who));
     assert.deepEqual(r.draft,draft);
   }else if(v.lines.length>1)r.beat=Math.floor(v.lines.length/2);
   roundtrip(r);checked++;
 }});
 assert.equal(checked,163);
 for(let i=0;i<10;i++){
   const rr=E.rewind(r,B.chapterStart(i));assert.equal(rr.id,B.chapterStart(i));
   assert.equal(E.status(rr).part,i);assert.equal(Object.keys(rr.answers).length,i*2);
   assert.equal(rr.bag.filter(k=>B.tasks[k]).length,i*6);
   roundtrip(rr);
 }
 const save=E.save(r);
 for(const [key,invalid]of [['c01s2','1a-5'],['c02-1',[]],['c09-5',[1,1,1]],['c10-6',[8,8,8,8]]]){
   const bad=structuredClone(save);
   const event=bad.events.find(([k])=>k===key);assert.ok(event);event[1]=invalid;
   assert.equal(E.restore(bad),null,key);
 }
 assert.equal(E.restore({...save,events:save.events.slice(1)}),null);
 assert.equal(E.restore({...save,events:[...save.events,['finish',[]]]}),null);
});
test('the album follows the active save, including the selected rescue and the current chapter',()=>{
 const fresh=E.begin();
 assert.deepEqual(E.album(fresh).map(f=>f.file),['art/brief']);
 const rescues=new Set(),unlocked=new Set();
 for(const report of [0,1])for(const daughter of [0,1]){
   const r=walk(routes[1],{report,daughter});
   const frames=E.album(r),files=new Set(frames.map(f=>f.file));
   assert.equal(r.id,E.finalId);
   assert.equal(frames.length,95);
   for(const f of files)unlocked.add(f);
   assert.equal(files.size,frames.length);
   assert.equal(frames.filter(f=>f.file.startsWith('art/chapter-')).length,10);
   assert.ok(frames.every(f=>f.name&&f.alt&&f.part>=-1&&f.part<=9));
   assert.equal(frames.filter(f=>f.part===-1).length,25);
   for(let i=0;i<10;i++)assert.equal(frames.filter(f=>f.part===i).length,7);
   const rescue=frames.filter(f=>f.file.startsWith('art/end'));
   assert.equal(rescue.length,1);rescues.add(rescue[0].file);
   assert.deepEqual(E.album(roundtrip(r)),frames);
   const part=E.rewind(r,'c05s1');
   assert.ok(E.album(part).every(f=>f.part<4||f.file==='art/c05-1'));
   part.beat=2;const again=E.rewind(part,'c05s1');
   assert.equal(again.beat,0);assert.equal(part.beat,2);
   assert.ok(E.switchTo(part,(part.focus+1)%3));assert.doesNotThrow(()=>E.album(part));
   assert.equal(E.rewind(part,'c05s1').id,'c05s1');
   assert.equal(E.rewind(part,'c06s1'),null);
 }
 assert.equal(rescues.size,4);
 assert.deepEqual(unlocked,new Set(Object.keys(B.illustrations).map(k=>'art/'+k)));
});
test('time model counts only the single route and six required boards per chapter',()=>{
 for(const a of routes){
   const m=measure(a);assert.equal(m.investigations,60);assert.equal(m.choices,22);
   assert.ok(m.characters>71000&&m.minutes>470&&m.minutes<490);
   for(const c of m.chapters)assert.ok(c.characters>6000&&c.minutes>=40&&c.minutes<65);
 }
});
test('chapter reviews preserve both decisions and six findings without duplicating the closing call',()=>{
 const r=walk(routes[3]);
 assert.equal(E.progress(E.begin()).rescue,'开场救援中');
 assert.deepEqual(E.progress(E.rewind(r,'c01-1')),{overall:'全篇 6%',rescue:'开场救援已完成',task:'第一章调查 1/6'});
 assert.match(E.progress(r).task,/6\/6/);
 assert.equal(r.journal.filter(j=>j.choice).length,22);
 assert.equal(r.journal.at(-1).choice,'');
 for(let part=0;part<9;part++){
   const rows=r.journal.filter(j=>B.nodes[j.id].part===part);
   const summary=rows.at(-1);
   assert.equal(B.nodes[summary.id].summary,true);
   assert.notEqual(summary.text,rows.at(-2).text);
   assert.equal(summary.lines,undefined);
   const {choices,findings}=E.chapterReview(r,part);
   assert.equal(choices.length,2);assert.equal(findings.length,6);
   for(const item of [...choices,...findings])assert.ok(summary.text.includes(item));
 }
 assert.deepEqual(roundtrip(r).journal,r.journal);
});
test('the final card separates all fifteen pairs and keeps the last call available',()=>{
 const scope={RelayGame:E,window:{}};
 require('node:vm').runInNewContext(fs.readFileSync(path.join(root,'devices.js'),'utf8'),scope);
 const pairs=new Set();
 for(const a of routes)for(const [report,daughter] of [[1,0],[1,1],[0,1]]){
   const r=walk(a,{report,daughter}),before=E.save(r);
   const html=scope.window.RelayDevices.content(r,{});
   const ending=B.finale(r).title,rescue=E.outcome(r).title;
   pairs.add(ending+rescue);
   assert.ok(html.includes('<h2>'+ending+'</h2>'));
   assert.ok(html.includes('<dt>开场救援</dt><dd>零点十分 · '+rescue+'</dd>'));
   assert.ok(html.includes('<dt>终章选择</dt>'));
   assert.match(html,/手记 70 份/);assert.match(html,/相册 95 幅/);
   assert.equal(r.journal.at(-1).id,'c10s7');assert.ok(r.journal.at(-1).lines.length);
   assert.deepEqual(E.save(r),before);
 }
 assert.equal(pairs.size,15);
});
test('lock guesses belong to the active puzzle, survive standby and v2 reload and clear on reset or completion',()=>{
 const board=require('../release/public/relay/boards.js'),final=walk();
 for(const [id,p] of Object.entries(B.tasks).filter(([,p])=>p.kind==='code')){
   const r=E.rewind(final,id),legacy=E.save(r),local={};
   assert.equal(legacy.v,2);assert.ok(!('lock' in legacy));assert.deepEqual(E.restore(legacy).tries,[]);
   for(let k=1;k<=5;k++){
     const guess=p.solution.map(v=>(v+k)%p.base);
     assert.ok(E.update(r,board.act(p,guess,local,'try'),local.tries));
   }
   assert.equal(r.tries.length,4);
   const original=r.focus;assert.ok(E.switchTo(r,(original+1)%3));
   const copy=roundtrip(r);assert.deepEqual(copy.tries,r.tries);
   assert.ok(E.switchTo(copy,original));
   const data=E.save(copy);
   for(const lock of [null,{id:'other',tries:copy.tries},...[
     [null],[[0]],[[0,0,0,0]],[[0,1,2,p.base]],[p.solution],Array(5).fill(copy.tries[0])
   ].map(tries=>({id,tries}))])assert.equal(E.restore({...data,lock}),null);
   assert.ok(E.update(copy,board.act(p,[],local,'reset'),local.tries));
   assert.deepEqual(roundtrip(copy).tries,[]);
   const resolved=E.restore(data);
   assert.ok(E.update(resolved,p.solution));assert.ok(E.commit(resolved));
   assert.deepEqual(resolved.tries,[]);assert.ok(!('lock' in E.save(resolved)));
 }
});
