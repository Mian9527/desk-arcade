'use strict';
// Use one complete route at a time. Exclude help, archive, replays, repeated
// attempts, unchosen replies and optional viewpoints from the estimate.
const E=require('../release/public/fog/engine.js');
const {pages,chapters,records}=E.book;
const routes=[
 {decide:'withXu',after9_5:'c9b1'},
 {decide:'withLu',after2_5:'c2b1',after5_2:'c5a1',after10_5:'c10b1'},
 {decide:'alone',start:'wait',dock:'soft',after3_2:'c3a1',after4_5:'c4b1',after10_2:'c10a1'},
 {decide:'withXu',playback:'tin',after6_2:'c6a1',after7_5:'c7b1',after10_2:'c10a1',after10_5:'c10b1'},
 {decide:'alone',after2_2:'c2a1',after5_5:'c5b1',after8_2:'c8a1'}
];
function walk(choices=routes[0],visit=()=>{},r=E.begin(),side=true){
 for(let step=0;step<Object.keys(pages).length;step++){
   const v=E.view(r);
   visit(r,v);
   if(r.id==='end')return r;
   const q=v.q;
   if(q)r.draft=q.answer.slice();
   const choice=choices[r.id]||v.options[!side&&v.options[0][0].startsWith('tape')?1:0][0];
   if(!E.advance(r,choice))throw Error('无法从 '+r.id+' 进入 '+choice);
 }
 throw Error('没有抵达结局');
}
// Assumptions for a first encounter, excluding reading. Each use of an
// instrument is counted once. A player using full solutions can be much faster.
const puzzleMinutes={order:1.75,many:1.25,one:1,proof:2.5,matrix:1.75,dial:2,mix:3.5,ticket:2,map:2.5,route:2.5,wave:3.5,print:3,splice:3};
const length=s=>[...s.replace(/\s/g,'')].length;
function measure(choices,{cpm=240,scale=1,side=true}={}){
 const rows=chapters.map((title,i)=>({chapter:i+1,title,characters:0,lines:0,choices:0,investigations:0,reels:0,thinking:0}));
 const run=walk(choices,(r,v)=>{
   if(v.id==='end')return;
   const row=rows[E.chapter(r)-1];
   row.lines+=v.lines.length;
   row.characters+=v.lines.length?v.lines.reduce((sum,l)=>sum+length(l.text),0):length(v.text);
   if(v.options.length>1){
     row.choices++;
     row.characters+=length(v.options.map(o=>o[1]).join(''));
   }
   const q=v.q;
   if(q){
     const options=q.board==='splice'?q.items.flat():q.kind==='proof'?q.items.map(k=>records[k].name):q.kind==='matrix'&&!q.board?
       [...q.rows.map(x=>x[0]),...new Set(q.rows.flatMap(x=>x[1]))]:!q.board?q.items||[]:[];
     row.characters+=length([q.title,q.caption,...(q.lines||[]),...options].join(''));
     if(q.board==='splice')row.reels++;else row.investigations++;
     row.thinking+=puzzleMinutes[q.board||q.kind];
   }
 },E.begin(),side);
 for(const c of rows)c.minutes=c.characters/cpm+c.thinking*scale+c.choices*.5;
 const sum=k=>rows.reduce((n,c)=>n+c[k],0);
 return {ending:E.ending(run).name,chapters:rows,characters:sum('characters'),lines:sum('lines'),
   investigations:sum('investigations'),reels:sum('reels'),choices:sum('choices'),thinking:sum('thinking'),minutes:sum('minutes')};
}
if(require.main===module){
 const results=routes.map(r=>measure(r));
 const round=x=>Number(x.toFixed(1));
 console.table(results[0].chapters.map(c=>({...c,minutes:round(c.minutes)})));
 console.table(results.map(({chapters,minutes,...row})=>({...row,minutes:round(minutes),hours:round(minutes/60)})));
 console.log('跳过声音失物处，预计 '+round(measure(routes[0],{side:false}).minutes/60)+' 小时');
 for(const [cpm,scale] of [[320,.6],[240,1],[200,1.25]])console.log(cpm+' 字符/分钟，解题耗时系数 '+scale+'，预计 '+round(measure(routes[0],{cpm,scale}).minutes/60)+' 小时');
}
module.exports={routes,walk,measure};
