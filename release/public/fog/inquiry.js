'use strict';
// Each investigation carries its instructions, a physical board and a three-step hint ladder.
// A saved game only contains the player's input. Rebuild the solution from the book.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make();
 else root.HarborInquiry=make();
})(globalThis,function(){
 const labels=(items,answer)=>answer.map(i=>items[i]).join('、');
 const hints=(a,b,c)=>[a,b,'解法　'+c+'。'];
 function dial(title,lines,code,a,b){
   return {kind:'dial',title,lines,answer:[...code].map(Number),hints:hints(a,b,'依次拨到 '+code),
     reject:d=>'还有数字对不上。先核对'+(d.length>3?'前两位，再看后两位。':'每一位代表的单位。')};
 }
 function order(title,lines,items,answer,a,b){
   return {kind:'order',title,lines,items,answer,reject:'次序还不对，再检查相邻的两件事。',
     hints:hints(a,b,labels(items,answer))};
 }
 function set(title,lines,items,answer,a,b){
   return {kind:'many',title,lines,items,answer,reject:'有一项和记录冲突。去掉缺少根据的那一项。',
     hints:hints(a,b,'选中'+labels(items,answer))};
 }
 function proof(title,lines,items,answer,a,b){
   return {...set(title,lines,items,answer,a,b),kind:'proof',solutionLabel:true};
 }
 function chart(title,lines,people,options,answer,a,b){
   const rows=people.map(name=>[name,options]);
   return {kind:'matrix',title,lines,rows,answer,reject:d=>{
     const i=d.findIndex((n,i)=>n!==answer[i]);
     return '再核一下「'+people[i]+'」这一栏。';
   },hints:hints(a,b,people.map((name,i)=>name+'选'+options[answer[i]]).join('，'))};
 }
 // A marked pier must be visited exactly once. A route may have more than one valid solution.
 function route(title,grid,a,b,path){
   const items=grid.flatMap((row,i)=>[...row].map((_,j)=>'ABCD'[i]+(j+1)));
   const answer=path.split(' ').map(x=>items.indexOf(x));
   return {kind:'order',board:'route',title,grid:grid.join(''),items,answer,
     lines:['从起点出发，沿上下左右相邻格连到终点。走遍所有亮格，每格只能走一次。','按 ① ② ③ 的顺序经过浮标。点已走过的格可以退回。'],
     reject:'线路中断了。检查是否跳格，或太早经过终点。',hints:hints(a,b,path.replaceAll(' ',' → '))};
 }
 function routeError(q,d){
   if(!d.length)return '';
   if(q.grid[d[0]]!=='S')return '先选起点。';
   let beacon=1;
   for(let i=0;i<d.length;i++){
     const k=d[i],prev=d[i-1],c=q.grid[k];
     if(c==='#')return '暗礁不能通过。';
     if(i&&Math.abs(k%4-prev%4)+Math.abs((k>>2)-(prev>>2))!==1)return '只能走到上下左右紧邻的亮格。';
     if(c==='E'&&i+1!==q.answer.length)return '还有未经过的亮格，先别靠岸。';
     if(/[123]/.test(c)&&Number(c)!==beacon++)return '请顺次经过浮标。';
   }
   return '';
 }
 // A scratch on a tape has removed a section of each wave. Set the offsets so
 // that, column by column, the three strips add up to the indicated envelope.
 function wave(title,strips,offsets,a,b){
   const waveAt=(strip,n,i)=>Number(strip[(n+i)%strip.length]);
   const goal=[...strips[0]].map((_,i)=>strips.reduce((s,w,k)=>s+waveAt(w,offsets[k],i),0));
   return {kind:'matrix',board:'wave',title,strips,goal,rows:strips.map((w,i)=>['甲乙丙'[i]+'轨',[...w].map((_,j)=>j)]),
     lines:['左右移动三条录音，使每一列的总高度与底片数字相等。绿色表示相合，首尾相连。'],
     answer:offsets,reject:'检查橙色列，当前的合成高度与底片不一致。',hints:hints(a,b,'三轨偏移依次为 '+offsets.join('、'))};
 }
 function sum(q,d){
   return q.goal.map((_,i)=>q.strips.reduce((n,w,k)=>n+Number(w[(d[k]+i)%w.length]),0));
 }
 function circuit(title,items,masks,answer,a,b){
   const initial=answer.reduce((v,i)=>v^masks[i],0);
   return {kind:'mix',title,items,masks,answer,initial,lines:['每个旋钮都会翻转下方标出的灯。让五盏灯全部熄灭。重复点按可撤销。'],
     hints:hints(a,b,'按下'+labels(items,answer)),reject:'还有灯亮着。每盏灯点两次会回到原状。'};
 }
 function runs(row){
   return (row.match(/1+/g)||[]).map(s=>s.length).join(' ')||'0';
 }
 function print(title,pattern,a,b){
   const items=[],answer=[],cols=[],rows=pattern.map(runs);
   const n=pattern.length;
   for(let i=0;i<n;i++){
     cols.push(runs(pattern.map(s=>s[i]).join('')));
     for(let j=0;j<n;j++){
       if(pattern[i][j]==='1')answer.push(items.length);
       items.push('ABCDE'[i]+(j+1));
     }
   }
   const solution=pattern.map((row,i)=>'ABCDE'[i]+' 行 '+([...row].flatMap((v,j)=>v==='1'?[j+1]:[]).join('、')||'留空')).join('，');
   return {kind:'many',board:'print',title,items,answer,cols,rows,lines:['点按涂黑或擦去。每组数字表示依次相连的黑格数，两组间至少空一格。数字 0 表示整行或整列留空。'],
     hints:hints(a,b,solution),reject:'有一行或一列和底片不符。'};
 }
 function printMatches(q,d){
   const n=q.rows.length,sign=list=>runs(list.map(i=>+d.includes(i)).join(''));
   return {rows:q.rows.map((v,i)=>v===sign(q.cols.map((_,j)=>n*i+j))),
     cols:q.cols.map((v,j)=>v===sign(q.rows.map((_,i)=>n*i+j)))};
 }
 // Each strip has a cue at either end. A join is audible if the two cues differ.
 function splice(v){
   const {clips:items,answer,start,finish,seconds,title,voices}=v;
   const solution=answer.map(i=>'甲乙丙丁戊己庚辛壬'[i]).join(' → ');
   return {kind:'order',board:'splice',items,answer,start,finish,seconds,title,voices,
     lines:['按顺序选 '+answer.length+' 段，同名尾音和起音相接。点已选片段可取下。试放时可听接头拟音，静音时看亮格。'],
     hints:hints(v.clues[0],v.clues[1],solution),missing:'录音还缺几段。'};
 }
 function seam(q,d){
   let cue=q.start,total=0;
   for(const [n,k] of d.entries()){
     const [a,b,seconds]=q.items[k];
     if(cue!==a)return '第 '+(n+1)+' 段前有跳音，接头应当是「'+cue+'」。';
     total+=seconds;cue=b;
   }
   if(cue!==q.finish)return '收尾要听见「'+q.finish+'」。';
   return total===q.seconds?'':'接头都对，时长'+(total>q.seconds?'超出了 ':'还差 ')+Math.abs(total-q.seconds)+' 秒。';
 }
 return {dial,order,set,proof,chart,route,routeError,wave,sum,circuit,print,printMatches,splice,seam};
});
