'use strict';
// Saves record decisions, not rendered story text. Branch state is always rebuilt from the book.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./book.js'),require('./lines.js'),require('./direction.js'));
 else root.FogGame=factory(root.FogBook,root.NovelLines,root.FogDirection);
})(globalThis,function(book,L,direction){
 const {pages,records,start,P}=book;
 const tasks={...book.tasks,...book.reels};
 Object.assign(direction.byPage,book.mounts);
 const chapter=r=>pages[r.id].chapter;
 const has=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
 const resolve=(value,s)=>typeof value==='function'?value(s):value;
 function initial(q){
   if(q?.board==='wave')return q.rows.map(()=>0);
   if(q?.kind==='dial')return q.answer.map(()=>0);
   if(q?.kind==='matrix')return q.rows.map(()=>-1);
   return [];
 }
 function enter(run,id){
   run.id=id;run.beat=0;
   run.path.push(id);
   run.seen.add(id);
   for(const key of pages[id].get)if(!run.bag.includes(key))run.bag.push(key);
   run.draft=initial(tasks[id]);run.role=0;run.tries=[];
 }
 function begin(){
   const run={path:[],seen:new Set(),bag:[],journal:[],help:{},elapsed:0};
   enter(run,start);
   return run;
 }
 function view(run){
   const page=pages[run.id],q=tasks[run.id];
   const state={has:id=>run.seen.has(id),got:key=>run.bag.includes(key),path:run.path};
   const source=resolve(page.text,state);
   const paper=!!q||['letter','report','finish'].includes(page.style);
   const lines=paper?[]:L.split(source).map(({name,text})=>{
     if(name==='心声')return {kind:'thought',name:'',text,source:'沈砚'};
     if(name==='记录'||name==='船上广播')return {kind:'record',name:'',text,source:name==='记录'?'现场记录':name};
     if(name)return {kind:'speech',name,text,source:name};
     return {kind:'narration',name:'',text,source:'沈砚视角'};
   });
   const text=paper?source:L.transcript(lines);
   const links=resolve(page.links,state);
   const options=typeof links==='string'?[[links,'继续']]:links;
   return {id:run.id,art:page.art,place:page.place,name:page.name,text,lines,get:page.get,q,options,style:page.style,
     chapter:book.chapterName(page.chapter),narrator:'',stop:page.style==='report'};
 }
 function valid(q,values){
   if(!Array.isArray(values)||!values.every(Number.isInteger))return false;
   if(!q)return !values.length;
   if(q.kind==='dial')return values.length===q.answer.length&&values.every(x=>x>=0&&x<10);
   if(q.kind==='matrix')return values.length===q.rows.length&&values.every((x,i)=>x>=(q.board==='wave'?0:-1)&&x<q.rows[i][1].length);
   if(q.board==='route'&&P.routeError(q,values))return false;
   return (q.kind==='mix'||values.length<=q.answer.length)&&new Set(values).size===values.length&&
      values.every(x=>x>=0&&x<q.items.length);
 }
 function pick(run,n,value){
   const q=tasks[run.id];
   if(!q||!Number.isInteger(n)||n<0||n>=(q.kind==='matrix'?q.rows.length:q.kind==='dial'?q.answer.length:q.items.length))return false;
   let d=run.draft.slice();
   if(q.kind==='dial'||q.kind==='matrix')d[n]=value;
   else if(q.board==='route'&&d.includes(n))d=d.slice(0,d.indexOf(n)+Number(d.at(-1)!==n));
   else if(d.includes(n))d=d.filter(x=>x!==n);
   else if(q.answer.length===1)d=[n];
   else if(q.kind!=='mix'&&d.length>=q.answer.length)return false;
   else d.push(n);
   if(!valid(q,d))return false;
   run.draft=d;
   return true;
 }
 function check(run){
   const q=tasks[run.id];
   if(!q)return '';
   const d=run.draft.slice();
   if(q.kind==='mix')return valid(q,d)&&d.reduce((n,i)=>n^q.masks[i],q.initial??31)===0?'':q.reject;
   if(!valid(q,d)||d.length!==q.answer.length||d.includes(-1))return q.missing||'还没选全，再看看。';
   if(q.board==='route')return P.routeError(q,d);
   if(q.board==='splice')return P.seam(q,d);
   if(q.board==='wave')return P.sum(q,d).every((v,i)=>v===q.goal[i])?'':q.reject;
   if(q.board==='print'){
     const match=P.printMatches(q,d);
     return match.rows.every(Boolean)&&match.cols.every(Boolean)?'':q.reject;
   }
   if(q.kind==='many'||q.kind==='proof')d.sort((a,b)=>a-b);
   if(d.every((v,i)=>v===q.answer[i]))return '';
   return resolve(q.reject,d)||'还有地方对不上。';
 }
 function advance(run,dest){
   const {id,art,name,options,text,get,lines}=view(run);
   const opt=options.find(([to])=>to===dest);
   if(!opt||!has(pages,dest)||check(run))return false;
   run.journal.push({id,art,name,text,lines:lines.length?lines:null,choice:options.length>1?opt[1]:'',get});
   enter(run,dest);
   return true;
 }
 function hint(run){
   const q=tasks[run.id],n=run.help[run.id]||0;
   if(q&&n<q.hints.length)run.help[run.id]=n+1;
   return run.help[run.id]||0;
 }
 function save(run){
   return {v:2,chapter:chapter(run),beat:run.beat,path:run.path.slice(),draft:run.draft.slice(),help:{...run.help},elapsed:Math.round(run.elapsed),
     role:run.role,tries:run.tries.map(d=>d.slice())};
 }
 function restore(o){
   if(!o||![1,2].includes(o.v)||(o.v===1&&o.chapter!==1)||!Array.isArray(o.path)||o.path[0]!==start||o.path.length>600||
     !Number.isSafeInteger(o.elapsed)||o.elapsed<0||o.elapsed>3600000000||
     !o.help||typeof o.help!=='object'||Array.isArray(o.help))return null;
   const run=begin();
   for(let i=1;i<o.path.length;i++){
     const next=o.v===1&&o.path[i]==='end'?'shore':o.path[i],q=tasks[run.id];
     if(typeof next!=='string'||!has(pages,next))return null;
     // A completed challenge has a canonical solution. Its earlier failed attempts are private.
     if(q)run.draft=q.answer.slice();
     if(!advance(run,next))return null;
   }
   const task=tasks[run.id];
   if(chapter(run)!==o.chapter||!valid(task,o.draft))return null;
   if(o.v===2){
     if(!Number.isInteger(o.role)||o.role<0||o.role>(task?.voices?2:0))return null;
     if(!Array.isArray(o.tries)||o.tries.length>4||o.tries.some(d=>!task||task.kind!=='dial'||!valid(task,d)))return null;
     run.role=o.role;run.tries=o.tries.map(d=>d.slice());
   }
   for(const [id,n] of Object.entries(o.help)){
     if(!run.seen.has(id)||!has(tasks,id)||!Number.isInteger(n)||n<1||n>tasks[id].hints.length)return null;
     run.help[id]=n;
   }
   if(o.beat!==undefined){
     const max=view(run).lines.length;
     if(!Number.isSafeInteger(o.beat)||o.beat<0||o.beat>Math.max(0,max-Number(!(o.v===1&&run.id==='shore'))))return null;
     run.beat=Math.min(o.beat,Math.max(0,max-1));
   }
   run.elapsed=o.elapsed;run.draft=o.draft.slice();
   return run;
 }
 function opening(run){
   const count=['ticketDone','studioDone','dinerDone'].filter(id=>run.seen.has(id)).length;
   if(run.id==='report1')return {part:6,percent:100};
   if(run.seen.has('crossing'))return {part:5,percent:Math.min(99,90+run.path.length-run.path.indexOf('crossing')-1)};
   if(run.seen.has('confront'))return {part:4,percent:Math.min(89,78+run.path.length-run.path.indexOf('confront')-1)};
   if(run.seen.has('desk'))return {part:3,percent:Math.min(77,68+run.path.length-run.path.indexOf('desk')-1)};
   if(run.seen.has('map'))return {part:2,percent:Math.min(67,20+16*count+(run.id.endsWith('Done')?0:Math.min(15,run.path.length-run.path.lastIndexOf('map')-1)))};
   if(run.seen.has('home'))return {part:1,percent:Math.min(19,9+run.path.length-run.path.indexOf('home')-1)};
   return {part:0,percent:Math.min(8,run.path.length-1)};
 }
 function status(run){
   const ch=chapter(run),part=ch-1,first=run.path.indexOf(book.starts[part]);
   const complete=run.id==='end'||run.id==='report'+ch;
   const steps=run.path.slice(first+1).filter(id=>!pages[id].extra).length;
   const progress=ch===1?opening(run).percent:complete?100:Math.min(99,Math.floor(steps*100/(ch===10?23:22)));
   const count=run.journal.filter(j=>book.tasks[j.id]&&pages[j.id].chapter===ch).length;
   return {part,chapter:ch,progress,count,percent:Math.floor((part*100+progress)/book.chapters.length)};
 }
 function rewind(run,ch){
   const i=run.path.indexOf(book.starts[ch-1]);
   if(i<0)return null;
   const s=save(run);
   s.path=s.path.slice(0,i+1);
   s.help=Object.fromEntries(Object.entries(s.help).filter(([key])=>s.path.includes(key)));
   return restore({...s,chapter:ch,beat:0,draft:[],role:0,tries:[]});
 }
 function ending(run){return book.endings.find(e=>run.seen.has(e.id))}
 function selectRole(run,n){
   if(!tasks[run.id]?.voices||!Number.isInteger(n)||n<0||n>2)return false;
   run.role=n;
   return true;
 }
 function rememberAttempt(run){
   const q=tasks[run.id];
   if(q?.kind!=='dial'||!check(run)||run.tries.at(-1)?.join()===run.draft.join())return false;
   run.tries.push(run.draft.slice());
   if(run.tries.length>4)run.tries.shift();
   return true;
 }
 return {book,records,direction,begin,view,pick,check,advance,hint,save,restore,status,initial,rewind,chapter,ending,selectRole,rememberAttempt};
});
