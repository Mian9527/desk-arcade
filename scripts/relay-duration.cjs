'use strict';
// Simulate a single legal playthrough. Unread branches, help text, the archive,
// repeated failures, pauses and replaying earlier chapters do not count.
const E=require('../release/public/relay/engine.js');
const B=E.book;
const solve={tune:[73,0,0,1],plan:[1],wire:[1,2],news:[100],film:[100,2],gate:[0],route:[0,1,3,5],amend:[100]};
const checkpoints=[['1a','1b'],['2a','2b'],['3a','3b'],['4a','4b'],['5a','5b'],['6a','6b'],['7a','7b'],['8a','8b'],['9a','9b'],['10a','10b']];
const routes=[
 {'3b':1,'5b':1,'6b':1,'8a':1,'8b':1,'10b':1},
 {'1a':1,'2a':1,'3a':1,'4b':1,'5a':1,'7a':1,'7b':1,'9a':1,'9b':1,'10b':1},
 {'1b':1,'2b':1,'6b':1,'7a':1,'8b':1,'9a':1},
 Object.fromEntries(checkpoints.flat().map(k=>[k,1])),
 {'1b':1,'2b':1,'4a':1,'6a':1,'10a':1}
];
function walk(answers=routes[0],{report=1,daughter=0,playFirst=0,recordFirst=1,visit=()=>{}}={}){
 const r=E.begin();
 for(let safety=0;safety<200;safety++){
   if(r.id==='record'&&!E.switchTo(r,r.clips[recordFirst-1]===-1?recordFirst:3-recordFirst))throw Error('未能接线');
   const v=E.view(r),node=B.nodes[v.id],p=B.tasks[v.id];
   visit(r,v,node,p);
   if(r.id==='finish')return r;
   if(v.desk){
     const d=p?p.solution:v.id==='mix'?[playFirst,1-playFirst]:solve[v.id]||[];
     if(!E.update(r,d)||!E.commit(r))throw Error(v.id+' '+E.reason(r));
   }else{
     r.beat=v.lines.length-1;
     const pick=node.choice?answers[node.choice.id]||0:v.id==='report'?report:v.id==='daughter'?daughter:0;
     if(!E.advance(r,v.options[pick][0]))throw Error('无效选择 '+v.id);
   }
 }
 throw Error('未到达终点');
}
// These are design assumptions for first attempts, in minutes, excluding
// reading the objective. This is a planning model, not measured player time.
const puzzleMinutes={order:1.75,select:1.25,match:1.75,light:3.5,ink:3,pipe:3,code:4,cargo:2.5,map:2.5,clock:2.5,cross:3,layers:3.5};
const length=s=>[...s.replace(/\s/g,'')].length;
function measure(answers,settings={}){
 const chapters=B.titles.map((title,i)=>({chapter:i+1,title,characters:0,lines:0,choices:0,investigations:0,thinking:0}));
 const r=walk(answers,{...settings,visit(r,v,node,p){
    const row=chapters[E.status(r).part];
    row.characters+=v.lines.reduce((n,l)=>n+length(l.text),0);row.lines+=v.lines.length;
    if(v.id==='brief')row.characters+=length(B.intro.join('')+B.mission);
    if(v.id==='cast')row.characters+=length(B.rule+B.roles.map(r=>r.motive).join(''));
    if(v.desk&&!node.summary&&!['brief','cast','end'].includes(v.id))row.characters+=length(v.goal);
    if(v.options.length>1){row.choices++;row.characters+=v.options.reduce((n,x)=>n+length(x[1]),0)}
    if(p){row.investigations++;row.thinking+=puzzleMinutes[p.kind]}
    if(solve[v.id]||v.id==='mix')row.thinking+=.8;
 }});
 const cpm=settings.cpm??240,scale=settings.scale??1;
 for(const c of chapters)c.minutes=c.characters/cpm+c.thinking*scale+c.choices*.5;
 const sum=k=>chapters.reduce((n,c)=>n+c[k],0);
 return {ending:B.finale(r).title,chapters,characters:sum('characters'),lines:sum('lines'),investigations:sum('investigations'),
   choices:sum('choices'),thinking:sum('thinking'),minutes:sum('minutes')};
}
if(require.main===module){
 const every=routes.map((route,i)=>measure(route,{report:i%2,daughter:+(i===4)}));
 const rounded=x=>Math.round(x*10)/10;
 console.table(every[0].chapters.map(c=>({...c,thinking:rounded(c.thinking),minutes:rounded(c.minutes)})));
 console.table(every.map(({chapters,thinking,minutes,...rest})=>({...rest,thinking:rounded(thinking),minutes:rounded(minutes),hours:rounded(minutes/60)})));
 for(const [cpm,scale] of [[320,.6],[240,1],[200,1.25]])console.log(cpm+' 字符/分钟，解题耗时系数 '+scale+'，预计 '+rounded(measure(routes[0],{cpm,scale}).minutes/60)+' 小时');
}
module.exports={walk,measure,routes,puzzleMinutes};
