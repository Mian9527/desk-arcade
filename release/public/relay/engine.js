'use strict';
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make(require('./book.js'),require('../fog/lines.js'));
 else root.RelayGame=make(root.RelayBook,root.NovelLines);
})(globalThis,function(B,L){
 const {roles,nodes,scenes,records,chapters}=B;
 const isInt=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 const isList=(a,max,n)=>Array.isArray(a)&&a.length<=max&&a.every(x=>isInt(x,0,n));
 const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 const voice=['record','report','daughter'];
 const routeNodes=['市场口','石阶','牌楼','雨棚','货场','三号门'];
 const paths=[[0,1,1],[0,2,1],[1,3,1],[2,3,2],[2,4,1],[3,5,1],[4,5,2]];
 const cost=(a,b)=>paths.find(([u,v])=>u===a&&v===b||u===b&&v===a)?.[2];
 const minutes=path=>path.slice(1).reduce((n,b,i)=>n+cost(path[i],b),0);
 const defaults={tune:[18],plan:[],wire:[-1,-1],news:[0],film:[34],gate:[],route:[0],amend:[0],mix:[]};
 const initial=id=>defaults[id]?.slice()||[];
 function active(r){
   if(r.step==='record'&&r.focus!==0&&r.clips[r.focus-1]===-1)return voice[r.focus];
   return nodes[r.step].who===r.focus?r.step:'standby';
 }
 function begin(){
   return {step:'brief',focus:2,clips:[-1,-1],order:-1,bag:['incident','people'],events:[],journal:[],elapsed:0,
     draft:[],positions:[0,0,0],get id(){return active(this)},get role(){return this.focus},
     get beat(){return this.positions[this.focus]},set beat(n){this.positions[this.focus]=n}};
 }
 const outcome=r=>B.ending(r.clips[0],r.clips[1],r.order);
 function phase(r){return nodes[r.step].minute<3||r.step==='blocked'?0:nodes[r.step].minute<8||r.step==='amend'?1:2}
 const status=r=>({part:phase(r),percent:r.step==='end'?100:Math.min(99,Math.floor(r.events.length*100/23))});
 function view(r){
   const id=r.id,standby=id==='standby',scene=nodes[standby?r.step:id],role=roles[r.role];
   const {minute,goal,award}=scene;
   const art=standby?role.office:scene.art;
   const name=standby?role.name:id==='end'?outcome(r).title:scene.name;
   const desk=standby||!!scene.desk;
   const script=desk?[]:L.split((id==='outro'?outcome(r).text:scene.body).replaceAll('|','\n\n'));
   const speaker=id==='outro'?null:roles.find(p=>p.name===script[r.beat]?.name);
   const channel=speaker?speaker.year+' 年 · '+(speaker===role?speaker.job:'电话那头'):'';
   let options=[];
   if(!desk){
     options=B.replies[id]?B.replies[id].map(([label],k)=>['clip'+k,label]):[[scene.next,scene.button||'继续']];
   }
   return {id,mode:id,art,minute,goal,name,desk,award,lines:script,text:L.transcript(script),style:desk?'work':'',options,
     get:[],q:null,channel,chapter:chapters[phase(r)],narrator:id==='outro'?'月岭':role.name,stop:true,finish:' '};
 }
 function switchTo(r,i){
   if(!isInt(i,0,2)||i===r.focus||['brief','cast','end','outro'].includes(r.step))return false;
   r.focus=i;return true;
 }
 function handoff(r){
   if(r.id!==r.step||nodes[r.step].desk||r.step==='outro')return -1;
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
 function update(r,d){
   if(r.id!==r.step||!nodes[r.id]?.desk||!valid(r.step,d))return false;
   r.draft=d.slice();return true;
 }
 function reason(r){
   const d=r.draft;
   if(r.id!==r.step||!valid(r.id,d))return '先回到任务所在的年代。';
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
     case 'end':return '已收线。';
     default:return '';
   }
 }
 function enter(r,step){
   r.step=step;r.focus=nodes[step].who;r.positions=[0,0,0];r.draft=initial(step);
 }
 function advance(r,dest){
   const v=view(r);
   if(v.desk||r.beat!==v.lines.length-1)return false;
   const pick=v.options.find(([id])=>id===dest);
   if(!pick)return false;
   r.journal.push({id:v.id,name:v.name,text:v.text,art:v.art,choice:pick[1],get:[]});
   r.events.push([v.id,dest]);
   if(B.replies[v.id]){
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
   const text=rec?.body||(v.id==='cast'?records.people.body:v.id==='brief'?records.incident.body:'两段口信已经送到了分机。');
   r.journal.push({id:v.id,name:v.name,art:v.art,text,choice:'',get:rec?[node.award]:[]});
   r.events.push([r.id,r.draft.slice()]);
   if(rec)r.bag.push(node.award);
   if(r.id==='mix')r.order=r.draft[0];
   enter(r,node.next);return true;
 }
 // Save player input, not story strings. Replaying validates both puzzle results and timing.
 function save(r){
   return {v:2,events:r.events.map(([k,v])=>[k,Array.isArray(v)?v.slice():v]),focus:r.focus,positions:r.positions.slice(),draft:r.draft.slice(),elapsed:Math.round(r.elapsed)};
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
   if(o?.v!==2||!Array.isArray(o.events)||o.events.length>30||!isInt(o.focus,0,2)||
     !isList(o.positions,3,100)||o.positions.length!==3||!isInt(o.elapsed,0,3600000000))return null;
   const r=replay(o.events);
   if(!r||!valid(r.step,o.draft)||r.focus!==o.focus&&!switchTo(r,o.focus))return null;
   for(let i=0;i<3;i++){
     r.focus=i;
     if(o.positions[i]>Math.max(0,view(r).lines.length-1))return null;
   }
   r.focus=o.focus;r.positions=o.positions.slice();r.draft=o.draft.slice();r.elapsed=o.elapsed;
   return r;
 }
 function rewind(r,step='record'){
   if(step==='brief')return begin();
   const n=r.events.findIndex(([key])=>step==='record'?voice.includes(key):key===step);
   if(n<0)return null;
   const copy=replay(r.events.slice(0,n));if(!copy||copy.step!==step)return null;
   copy.elapsed=r.elapsed;return copy;
 }
 const direction={rain:['cover','arcade','track','market','hillside'],setting(r,v){
   let art=v.art;const speaker=v.lines[r.beat]?.name;
   const someone=roles.findIndex(p=>p.name===speaker),focus=someone<0?r.role:someone;
   if(v.id==='outro')art=r.beat<2?'exchange':r.beat<4?'under':outcome(r).kind===2?'tower':'dawn';
   if(v.id==='blocked'&&r.beat>=4)art='exchange';
   if(v.id==='relay'&&r.beat>=2)art='exchange';
   if(v.id==='memory'&&r.beat===3)art='depot';
   const people=v.desk||v.id==='outro'||speaker==='白贤洙'||speaker==='救援台'?[]:
     [{src:roles[focus].image,side:'solo',remote:focus!==r.role}];
   return {art,people,place:scenes[art]};
 }};
 return {book:{...B,tasks:{}},records,direction,slug:'relay',saveKey:'midnight-relay-rescue-v2-',saveType:'midnight-rescue',responsiveCover:true,
   weather:'雪景',sample:'天快亮了，路灯一盏接一盏地熄灭。',begin,view,save,restore,rewind,status,switchTo,available,handoff,
   outcome,reason,update,commit,initial,clear,minutes,cost,routeNodes,paths,check:()=>'',advance};
});
