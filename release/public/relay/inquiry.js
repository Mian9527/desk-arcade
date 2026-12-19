'use strict';
// All investigations are deterministic. A save contains only the player's moves.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make();
 else root.RelayInquiry=make();
})(globalThis,function(){
 const same=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
 const eq=(a,b)=>a.length===b.length&&a.every(n=>b.includes(n));
 const between=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h;
 const range=n=>Array.from({length:n},(_,i)=>i);
 const zeros=n=>Array(n).fill(0);
 const cycle=(n,size)=>(n%size+size)%size;
 function valid(p,d){
   if(!Array.isArray(d)||d.length>64||d.some(n=>!Number.isInteger(n)))return false;
   switch(p.kind){
     case 'order':case 'select':case 'cargo':return d.length<=p.items.length&&new Set(d).size===d.length&&d.every(i=>between(i,0,p.items.length-1));
     case 'match':return d.length===p.left.length&&d.every(i=>between(i,-1,p.right.length-1))&&new Set(d.filter(i=>i>=0)).size===d.filter(i=>i>=0).length;
     case 'ink':return d.length===p.size**2&&d.every(i=>between(i,0,2));
     case 'light':return d.length===p.size**2&&d.every(i=>i===0||i===1);
     case 'pipe':return d.length===p.size**2&&d.every(i=>between(i,0,3));
     case 'clock':return d.length===3&&d.every(n=>between(n,0,9));
     case 'code':return d.length<=p.solution.length&&new Set(d).size===d.length&&d.every(n=>between(n,0,p.base-1));
     case 'layers':return d.length===3&&d.every(i=>between(i,0,p.rows[0].length-1));
     case 'map':return d[0]===0&&new Set(d).size===d.length&&d.slice(1).every((k,i)=>edge(p,d[i],k)&&d[i]!==p.items.length-1);
     case 'cross':return !!cross(p,d);
     default:return false;
   }
 }
 function initial(p){
   switch(p.kind){
     case 'match':return p.left.map(()=>-1);
     case 'ink':case 'pipe':case 'light':return zeros(p.size**2);
     case 'layers':case 'clock':return [0,0,0];
     case 'map':return [0];
     default:return [];
   }
 }
 const edge=(p,u,v)=>p.edges.find(([a,b])=>a===u&&b===v||a===v&&b===u)?.[2]||0;
 const cost=(p,d)=>d.slice(1).reduce((sum,b,i)=>sum+edge(p,d[i],b),0);
 const totals=(p,d)=>p.target.map((_,i)=>d.reduce((sum,x)=>sum+p.values[x][i],0));
 function cross(p,d){
   // A move is a bit set of one or two travellers. Both directions cost time.
   let far=0,total=0,back=false;
   const all=(1<<p.items.length)-1;
   for(const move of d){
     if(!between(move,1,all)||far===all||(back?(move&far)!==move:(move&far)!==0))return null;
     const team=p.times.filter((_,i)=>move&(1<<i));
     if(team.length>2)return null;
     total+=Math.max(...team);far^=move;back=!back;
   }
   return {total,far,back,done:far===all};
 }
 function matches(solution,guess){
   const exact=guess.filter((v,i)=>v===solution[i]).length;
   return [exact,guess.filter(n=>solution.includes(n)).length-exact];
 }
 function wave(p,d){
   return p.rows[0].split('').map((_,i)=>p.rows.reduce((v,row,k)=>v^Number(row[cycle(i-d[k],row.length)]),0));
 }
 const clock=(p,d)=>[(p.start[0]+d[0]+2*d[2])%10,(p.start[1]+d[0]+d[1])%10,(p.start[2]+d[1]+d[2])%10];
 function flip(s,n,i){
   const b=s.slice();
   for(const k of [i,i-n,i+n,...(i%n?[i-1]:[]),...(i%n<n-1?[i+1]:[])])if(k>=0&&k<b.length)b[k]^=1;
   return b;
 }
 const lit=(p,d)=>d.reduce((b,v,i)=>v?flip(b,p.size,i):b,p.start);
 function lightsLeft(p,d){
   const n=p.size;
   let best;
   for(let mask=0;mask<2**n;mask++){
     let b=lit(p,d);const path=[];
     for(let i=0;i<b.length;i++){
       if(i<n?mask&(1<<i):b[i-n]){path.push(i);b=flip(b,n,i)}
     }
     if(!b.includes(1)&&(!best||best.length>path.length))best=path;
   }
   return best;
 }
 const delta=n=>[-n,1,n,-1];
 const rotate=(mask,q)=>((mask<<q)|(mask>>(4-q)))&15;
 function tubes(p,d){
   const n=p.size,parts=p.tiles.map((t,i)=>rotate(t,d[i]));
   const visited=new Set();
   let at=0,entry=3;
   while(at>=0&&at<n*n&&!visited.has(at)&&(parts[at]&(1<<entry))){
     visited.add(at);
     const exit=Math.log2(parts[at]^(1<<entry));
     if(at===n*n-1&&exit===1)return {parts,visited,done:visited.size===parts.length};
     if((exit===1&&at%n===n-1)||(exit===3&&at%n===0))break;
     at+=delta(n)[exit];entry=(exit+2)%4;
   }
   return {parts,visited,done:false};
 }
 function clues(s){return s.join('').match(/1+/g)?.map(x=>x.length)||[0]}
 function solved(p,d){
   if(!valid(p,d))return false;
   switch(p.kind){
     case 'order':case 'match':case 'code':return same(d,p.solution);
     case 'ink':return d.every((x,i)=>(x===1)===(p.solution[i]===1));
     case 'select':return eq(d,p.solution);
     case 'cargo':return same(totals(p,d),p.target);
     case 'layers':return same(wave(p,d),p.target);
     case 'clock':return same(clock(p,d),p.target);
     case 'light':return !lit(p,d).includes(1);
     case 'pipe':return tubes(p,d).done;
     case 'map':return d.at(-1)===p.items.length-1&&p.must.every(k=>d.includes(k))&&cost(p,d)<=p.limit;
     case 'cross':{const {done,total}=cross(p,d);return done&&total<=p.limit}
     default:return false;
   }
 }
 const advice={
  order:'按线索点选先后顺序。再点已选的纸条可将它取回。',select:'只留下符合全部条件的证词。',match:'先选左栏，再为它配一个右栏项目。不能重复使用。',
  ink:'数字是连续黑格的长度。各段之间至少留一格。点击可在填黑、划去、留空间切换。',light:'按下一个灯，会同时反转它和上下左右相邻的灯。熄灭全部灯。',
  pipe:'点一下转四分之一圈。从左上接入，经过每格，从右下往右接出。',clock:'把三盘调到目标读数。减小时联动方向相反，刻度过九回到零。',
  code:'每个数字只用一次。● 数字和位置都对，△ 数字对、位置错。',cargo:'点选物件，所有合计值必须同时与目标相等。',
  layers:'左右移动三层。每一列叠加后，奇数个实点会亮，偶数个会灭。让合成行与原样重合。',
  map:'点相邻的站点前进，点已走的站点可折返修改。每站只经过一次。',cross:'一趟最多两人，耗时按较慢的一人算。灯在谁手里，谁才能出发。灯也必须有人送回。'
 };
 function failure(p,d){
   if(solved(p,d))return '';
   switch(p.kind){
     case 'map':return cost(p,d)>p.limit?'超时了。退回分岔点换一条路。':'核对途经地点和目的地。';
     case 'cross':return cross(p,d).total>p.limit?'超时了。谁带灯回来最合算？':'还有人留在出发侧。';
     case 'pipe':return '沿亮起来的管道找断点，拐角也要接通。';
     case 'match':return d.includes(-1)?'还有空着的配对。':'有配对和记录冲突，再对照一次。';
     case 'ink':return '对比行列的数字，检查每组连续黑格。';
     case 'order':return d.length<p.items.length?'还有纸条没有排入。':'顺序和事实有出入。可以查看提示。';
     case 'select':return '选中的内容与现场记录不完全吻合。';
     case 'code':return '再核对每条记录里两个符号的数量。';
     default:return advice[p.kind];
   }
 }
 function solution(p){
   const x=p.solution;
   switch(p.kind){
     case 'match':return p.left.map((t,i)=>t+' → '+p.right[x[i]]).join('，');
     case 'layers':case 'clock':return '复位后，三排从上到下分别按右键 '+x.join('、')+' 次。';
     case 'code':return x.join('　');
     case 'pipe':case 'ink':case 'light':return (p.kind==='pipe'?'复位后每格旋转次数':p.kind==='light'?'复位后按亮标记位置各一次':'照图填黑')+'（从上到下）<br>'+range(p.size).map((_,i)=>x.slice(i*p.size,(i+1)*p.size).map(n=>p.kind==='pipe'?n:n?'■':'□').join('　')).join('<br>');
     case 'cross':return x.map((bits,i)=>(i%2?'回 ':'送 ')+p.items.filter((_,j)=>bits&(1<<j)).join('、')).join('，');
     default:return x.map(i=>p.items[i]).join(p.kind==='select'||p.kind==='cargo'?'、':' → ');
   }
 }
 return {valid,initial,solved,failure,edge,cost,totals,cross,matches,clock,wave,lit,flip,lightsLeft,tubes,clues,rotate,advice,solution};
});
