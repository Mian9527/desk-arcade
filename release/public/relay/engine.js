'use strict';
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make(require('./book.js'),require('../fog/lines.js'),require('./inquiry.js'));
 else root.RelayGame=make(root.RelayBook,root.NovelLines,root.RelayInquiry);
})(globalThis,function(B,L,U){
 const {roles,callers,nodes,scenes,records,chapters}=B;
 const isInt=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 const isList=(a,max,n)=>Array.isArray(a)&&a.length<=max&&a.every(x=>isInt(x,0,n));
 const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 const voice=['record','report','daughter'];
 const routeNodes=['市场口','石阶','牌楼','雨棚','货场','三号门'];
 const paths=[[0,1,1],[0,2,1],[1,3,1],[2,3,2],[2,4,1],[3,5,1],[4,5,2]];
 const cost=(a,b)=>paths.find(([u,v])=>u===a&&v===b||u===b&&v===a)?.[2];
 const minutes=path=>path.slice(1).reduce((n,b,i)=>n+cost(path[i],b),0);
 const defaults={tune:[18],plan:[],wire:[-1,-1],news:[0],film:[34],gate:[],route:[0],amend:[0],mix:[]};
 const initial=id=>B.tasks[id]?U.initial(B.tasks[id]):defaults[id]?.slice()||[];
 function active(r){
   if(r.step==='record'&&r.focus!==0&&r.clips[r.focus-1]===-1)return voice[r.focus];
   return nodes[r.step].who===r.focus?r.step:'standby';
 }
 function begin(){
   return {step:'brief',focus:2,clips:[-1,-1],order:-1,bag:['incident','people'],events:[],journal:[],elapsed:0,
     answers:{},draft:[],tries:[],positions:[0,0,0],get id(){return active(this)},get role(){return this.focus},
     get beat(){return this.positions[this.focus]},set beat(n){this.positions[this.focus]=n}};
 }
 const outcome=r=>B.ending(r.clips[0],r.clips[1],r.order);
 function illustration(r,id=r.id){
   id=nodes[id]?.plate||id;
   if(id==='end'){
     const kind=outcome(r).kind;
     id=kind===0?'end':kind===2?'end-phone':r.clips[0]===1?'end-apple':'end-credit';
   }
   if(!Object.hasOwn(B.illustrations,id))return null;
   return {file:'art/'+id,alt:B.illustrations[id]};
 }
 const phase=r=>nodes[r.step].part||0;
 function album(r){
   const frames=new Map();
   function add(id,label){
     const picture=illustration(r,id);
     if(!picture||frames.has(picture.file))return;
     const node=nodes[id];
     const name=picture.file.startsWith('art/chapter-')?B.stills[node.part][0]:B.tasks[node.plate]?.name||label;
     frames.set(picture.file,{...picture,name,part:node.part??-1});
   }
   const current=r.id==='standby'?{id:r.step,name:nodes[r.step].name}:view(r);
   for(const entry of [...r.journal,current]){
     // Recording has no separate event. Its two speakers each save a reply.
     if(voice.includes(entry.id))add('record',nodes.record.name);
     add(entry.id,entry.name);
   }
   return [...frames.values()];
 }
 // The rescue and the following six inquiries together form chapter one.
 // Each of the other chapters has six conversations, six puzzles and a closing call.
 const lastEvent=24+14*chapters.length-1;
 function status(r){
   const part=phase(r),count=r.events.length;
   const fraction=part?(count-24-14*part)/14:count/38;
   return {part,percent:r.step==='finish'?100:Math.min(99,Math.floor((part+fraction)*100/chapters.length))};
 }
 function progress(r){
   const {part,percent}=status(r),node=nodes[r.step];
   const rescue=node.part==null&&r.step!=='end'?'开场救援中':'开场救援已完成';
   const count=r.bag.filter(k=>B.tasks[k]&&nodes[k].part===part).length;
   const chapter=chapters[part].split(' · ')[0];
   const task=B.tasks[r.step]?chapter+'调查 '+(node.index+1)+'/6':chapter+'已完成 '+count+'/6 项调查';
   return {overall:'全篇 '+percent+'%',rescue,task:node.part==null?'':task};
 }
 function chapterReview(r,part){
   const entries=r.journal.filter(j=>nodes[j.id].part===part);
   const choices=entries.filter(j=>nodes[j.id].choice).map(j=>j.choice);
   const findings=entries.filter(j=>B.tasks[j.id]).map(j=>j.name);
   return {choices,findings};
 }
 // Only tagged speakers speak aloud. Keep the original beats for v2 saves,
 // including quoted words in narration and the result of the last investigation.
 function readLines(body,scene,role){
   return L.split(body.replaceAll('|','\n\n')).map(({name,text},i)=>{
     if(name==='心声')return {name:'',text,kind:'thought',source:role.name};
     if(name)return {name,text,kind:'speech',source:name};
     if(!i&&scene.previous)return {name,text,kind:'record',source:records[scene.previous].name};
     const source=scene.id==='outro'&&i>0?'':role.name+'视角';
     return {name,text,kind:'narration',source};
   });
 }
 function view(r){
   const id=r.id,standby=id==='standby',scene=nodes[standby?r.step:id],role=roles[r.role];
   const {minute,goal,award}=scene;
   const art=standby?role.office:scene.art;
   const name=standby?role.name:id==='end'?outcome(r).title:id==='finish'?B.finale(r).title:scene.name;
   const desk=standby||!!scene.desk;
   const body=desk?'':scene.paragraphs?B.reading(scene,r):id==='outro'?outcome(r).text:scene.body;
   const script=desk?[]:readLines(body,scene,role),line=script[r.beat];
   const speaker=callers.find(p=>p.name===line?.name);
   const channel=speaker&&id!=='outro'?speaker.year+' 年 · '+(speaker===role||!roles.includes(speaker)?speaker.job:'电话那头'):
     line?.kind==='narration'||line?.kind==='record'?line.source:'';
   let options=[];
   if(!desk){
     options=scene.choice?scene.choice.labels.map((label,k)=>[scene.choice.id+'-'+k,label]):
       B.replies[id]?B.replies[id].map(([label],k)=>['clip'+k,label]):[[scene.next,scene.button||'继续']];
   }
   return {id,mode:id,art,plate:illustration(r),minute,goal,name,desk,award,lines:script,text:L.transcript(script),style:desk?'work':'',options,
     get:[],q:null,channel,chapter:chapters[phase(r)],narrator:line?.kind==='thought'?line.source:'',stop:true,finish:' '};
 }
 function switchTo(r,i){
   if(!isInt(i,0,2)||i===r.focus||nodes[r.step].summary||['brief','cast','end','outro'].includes(r.step))return false;
   r.focus=i;return true;
 }
 function handoff(r){
   if(r.id!==r.step||nodes[r.step].desk||nodes[r.step].choice||r.step==='outro')return -1;
   const next=nodes[nodes[r.step].next];
   if(!next||next.who===r.focus)return -1;
   return r.beat===view(r).lines.length-1?next.who:-1;
 }
 function available(r,i){
   if(r.step==='record')return i!==0&&r.clips[i-1]===-1;
   return nodes[r.step].who===i||handoff(r)===i;
 }
 function valid(id,d){
   if(!Array.isArray(d))return false;
   if(B.tasks[id])return U.valid(B.tasks[id],d);
   switch(id){
     case 'tune':return d.length>=1&&isInt(d[0],0,100)&&isList(d.slice(1),3,1);
     case 'plan':case 'gate':return isList(d,1,2);
     case 'wire':return d.length===2&&d.every(n=>isInt(n,-1,2))&&(d[0]===-1||d[0]!==d[1]);
     case 'film':return d.length>=1&&d.length<=2&&isInt(d[0],0,100)&&(d.length===1||isInt(d[1],0,2));
     case 'news':case 'amend':return d.length===1&&isInt(d[0],0,100);
     case 'route':return isList(d,6,5)&&d[0]===0&&new Set(d).size===d.length&&Number.isFinite(minutes(d))&&!d.slice(0,-1).includes(5);
     case 'mix':return isList(d,2,1)&&new Set(d).size===d.length;
     default:return !d.length;
   }
 }
 const clear=value=>Math.abs(value-73)<=4;
 function validTries(id,tries){
   const p=B.tasks[id];
   return p?.kind==='code'&&Array.isArray(tries)&&tries.length<=4&&
     tries.every(row=>U.valid(p,row)&&row.length===p.solution.length&&!U.solved(p,row));
 }
 function update(r,d,tries){
   if(r.id!==r.step||!nodes[r.id]?.desk||!valid(r.step,d))return false;
   if(tries!==undefined){
     if(!validTries(r.step,tries))return false;
     r.tries=tries.map(row=>row.slice());
   }
   r.draft=d.slice();return true;
 }
 function reason(r){
   const d=r.draft;
   if(r.id!==r.step||!valid(r.id,d))return '先回到任务所在的年代。';
   if(B.tasks[r.id])return U.failure(B.tasks[r.id],d);
   switch(r.id){
     case 'tune':
       if(!clear(d[0]))return '沿着信号变强的方向慢慢调，等杂音消失。';
       if(d.length<4)return '录下三声铃。长条是长音，窄条是短音。';
       return same(d.slice(1),[0,0,1])?'':'第三响和前两响的宽度不同。可以重听，或者看波形。';
     case 'plan':return d[0]===1?'':d.length?'这段的铃声和记录对不上，再对照三个记号的顺序。':'点图上的站点，和手里的铃声对照。';
     case 'wire':
       if(d[0]!==1)return '把排水廊那一路接给救援台。';
       if(d[1]!==2)return '别忘了接上监听口，留下这次通话的录音。';
       return '';
     case 'news':case 'amend':return d[0]>=95?'':'把滑块拖到最右端，读完改写后的记录。';
     case 'film':
       if(d[0]<95)return '把遮板拉到最右端，看看被裁掉的部分。';
       return d[1]===2?'':d.length===1?'在照片上点选有紧急出口标志的门。':'找绿底上那个奔跑的小人。它和店招是两件东西。';
     case 'gate':return d[0]===0?'':d.length?'这家店原先门口的图案和记者描述的对不上。':'点选和灯箱图案吻合的旧店。';
     case 'route':
       if(minutes(d)>3)return '这条路来不及。点已走过的地方退回去，找更短的路。';
       return d.at(-1)===5?'':'点亮相邻的地点，一路走到三号门。';
     case 'record':return '分别接通 2011 年和 2023 年，录下他们的话。';
     case 'mix':return d.length===2?'':'点选两段口信，排好播放顺序。';
     case 'finish':return '已收线。';
     default:return '';
   }
 }
 function enter(r,step){
   r.step=step;r.focus=nodes[step].who;r.positions=[0,0,0];r.draft=initial(step);r.tries=[];
 }
 function advance(r,dest){
   const v=view(r);
   if(v.desk||r.beat!==v.lines.length-1)return false;
   const pick=v.options.find(([id])=>id===dest);
   if(!pick)return false;
   r.journal.push({id:v.id,name:v.name,text:v.text,lines:v.lines,art:v.art,choice:v.options.length>1?pick[1]:'',get:[]});
   r.events.push([v.id,dest]);
   const node=nodes[v.id];
   if(node.choice){
     r.answers[node.choice.id]=v.options.indexOf(pick);
     enter(r,node.next);
   }else if(B.replies[v.id]){
     r.clips[r.focus-1]=v.options.indexOf(pick);
     r.beat=0;r.focus=0;
     if(!r.clips.includes(-1))enter(r,'mix');
   }else enter(r,dest);
   return true;
 }
 function commit(r){
   const v=view(r);
   if(!v.desk||reason(r))return false;
   const node=nodes[v.id],rec=records[node.award];
   let text=rec?.body||(v.id==='cast'?records.people.body:v.id==='brief'?records.incident.body:
     v.id==='end'?outcome(r).title:'两段口信已经送到了分机。');
   if(node.summary){
     const {choices,findings}=chapterReview(r,node.part);
     text='本章选择\n'+choices.join('\n')+'\n\n调查完成 · '+findings.length+' 项\n'+findings.join('、');
   }
   r.journal.push({id:v.id,name:v.name,art:v.art,text,choice:'',get:rec?[node.award]:[]});
   r.events.push([r.id,r.draft.slice()]);
   if(rec)r.bag.push(node.award);
   if(r.id==='mix')r.order=r.draft[0];
   enter(r,node.next);return true;
 }
 // Save player input, not story strings. Replaying validates both puzzle results and timing.
 function save(r){
   const data={v:2,events:r.events.map(([k,v])=>[k,Array.isArray(v)?v.slice():v]),focus:r.focus,positions:r.positions.slice(),draft:r.draft.slice(),elapsed:Math.round(r.elapsed)};
   if(r.tries.length)data.lock={id:r.step,tries:r.tries.map(row=>row.slice())};
   return data;
 }
 function replay(events){
   const r=begin();
   for(const event of events){
     if(!Array.isArray(event)||event.length!==2)return null;
     const [id,data]=event;
     if(r.step==='record'&&voice.includes(id))r.focus=voice.indexOf(id);
     if(id!==r.id||id==='standby')return null;
     if(nodes[id].desk){if(!update(r,data)||!commit(r))return null}
     else{r.beat=view(r).lines.length-1;if(!advance(r,data))return null}
   }
   return r;
 }
 function restore(o){
   if(o?.v!==2||!Array.isArray(o.events)||o.events.length>lastEvent||!isInt(o.focus,0,2)||
     !isList(o.positions,3,512)||o.positions.length!==3||!isInt(o.elapsed,0,3600000000))return null;
   const r=replay(o.events);
   if(!r||!valid(r.step,o.draft)||r.focus!==o.focus&&!switchTo(r,o.focus))return null;
   if(o.lock!==undefined){
     if(o.lock?.id!==r.step||!validTries(r.step,o.lock.tries))return null;
     r.tries=o.lock.tries.map(row=>row.slice());
   }
   for(let i=0;i<3;i++){
     r.focus=i;
     if(o.positions[i]>Math.max(0,view(r).lines.length-1))return null;
   }
   r.focus=o.focus;r.positions=o.positions.slice();r.draft=o.draft.slice();r.elapsed=o.elapsed;
   return r;
 }
 function rewind(r,step='record'){
   if(step==='brief')return begin();
   const n=r.step===step?r.events.length:r.events.findIndex(([key])=>step==='record'?voice.includes(key):key===step);
   if(n<0)return null;
   const copy=replay(r.events.slice(0,n));if(!copy||copy.step!==step)return null;
   copy.elapsed=r.elapsed;return copy;
 }
 const direction={rain:['cover','arcade','track','market','hillside'],setting(r,v){
   let art=v.art;const speaker=v.lines[r.beat]?.name;
   const person=callers.find(p=>p.name===speaker)||(v.id==='outro'?null:roles[r.role]);
   if(v.id==='outro')art=r.beat<2?'exchange':r.beat<4?'under':outcome(r).kind===2?'tower':'dawn';
   if(v.id==='blocked'&&r.beat>=4)art='exchange';
   if(v.id==='relay'&&r.beat>=2)art='exchange';
   if(v.id==='memory'&&r.beat===3)art='depot';
   const previous=nodes[v.id]?.previous;
   const evidence=previous&&r.beat===0;
   const still=nodes[v.id]?.index===6&&r.beat>0&&r.beat<=3&&!v.desk;
   const people=v.desk||!person||evidence||still?[]:
     [{src:person.image,side:'solo',remote:person!==roles[r.role]}];
   const place=scenes[art];
   if(!v.desk){
     if(evidence)art=illustration(r,previous).file;
     else if(still||r.beat===Number(!!previous))art=v.plate.file;
   }
   return {art,people,place};
 }};
 return {book:B,records,direction,slug:'relay',finalId:'finish',saveKey:'midnight-relay-rescue-v2-',saveType:'midnight-rescue',responsiveCover:true,
   weather:'雪景',sample:'天快亮了，路灯一盏接一盏地熄灭。',begin,view,save,restore,rewind,status,switchTo,available,handoff,
   outcome,illustration,album,progress,chapterReview,reason,update,commit,initial,clear,minutes,cost,routeNodes,paths,check:()=>'',advance};
});
