'use strict';
// The admin player supplies authenticated frames. This view has no network or storage access.
(()=>{
 const c=document.querySelector('canvas').getContext('2d');
 const labels={easy:'入门',normal:'标准',hard:'挑战',start:'开局',pointer:'操作',key:'键盘操作',undo:'撤销',redo:'重做',solve:'查看答案',abandon:'结束本局',won:'独立完成',assisted:'已查看答案',abandoned:'中途结束',playing:'进行中'};
 function draw({grid,level,action,status,seq}){
  const n=level==='hard'?10:7,d=720/n,cell=(i,k=0)=>Number(grid[i*4+k]);
  c.fillStyle='#062e35';c.fillRect(0,0,1440,810);c.lineCap='round';
  c.textAlign='center';c.textBaseline='middle';
  function text(s,x,y,size,color){c.fillStyle=color;c.font='bold '+size+'px system-ui';c.fillText(s,x,y)}
  function line(x,y,u,v,color,w){
   c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  text('连桥 · '+labels[level],1130,245,46,'#ffdc89');
  text('第 '+seq+' 步',1130,354,38,'#fff');
  text(labels[action],1130,426,30,'#9ed7d2');
  text(labels[status],1130,542,34,'#ffdc89');
  for(let i=0;i<n*n;i++){
   if(!cell(i))continue;
   const x=80+(i%n+.5)*d,y=45+(Math.floor(i/n)+.5)*d;
   for(const k of [2,3]){
    const value=cell(i,k);if(!value)continue;
    const h=k===2,delta=h?1:n;
    let j=i+delta;
    while(j<n*n&&!cell(j))j+=delta;
    if(j>=n*n||h&&Math.floor(i/n)!==Math.floor(j/n))continue;
    const u=x+(h?(j-i)*d:0),v=y+(h?0:(j-i)/n*d);
    if(value===3){text('×',(x+u)/2,(y+v)/2,36,'#ff9274');continue}
    for(const offset of value===2?[-6,6]:[0]){
     const a=h?0:offset,b=h?offset:0;
     line(x+a,y+b,u+a,v+b,'#ffe6ac',5);
    }
   }
   c.beginPath();c.arc(x,y,.33*d,0,2*Math.PI);c.fillStyle=cell(i,1)?'#41c9a5':'#e7f6f3';c.fill();
   text(cell(i),x,y,.4*d,'#0b3542');
  }
 }
 window.seatScreen={ready:()=>true,init(){},at(){},receive(ms,m){draw(m)}};
})();
