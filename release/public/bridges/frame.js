'use strict';
// Four digits per cell: island number, completed mark, east and south links (3 = blocked).
function bridgeFrame(log,seq){
 const frame=seq?log.events[seq-1]:log.initial,n=log.level==='hard'?10:7;
 const cells=Array(n*n*4).fill(0);
 let i=0;
 for(const c of frame.save.match(/^DESC +:\d+:(.+)$/m)[1]){
  if(c>='a'&&c<='z')i+=c.charCodeAt(0)-96;
  else cells[4*i++]=Number(c);
 }
 const pos=Number(frame.save.match(/^STATEPOS:\d+:(\d+)/m)[1]);
 let op=1;
 for(const line of frame.save.matchAll(/^(?:MOVE|SOLVE) +:\d+:(.+)$/gm)){
  if(op++>=pos)break;
  for(const move of line[1].split(';')){
   if(move==='S')continue;
   const [x,y,u,v,k]=move.slice(1).split(',').map(Number);
   if(move[0]==='M'){cells[4*(y*n+x)+1]^=1;continue}
   const slot=4*(Math.min(y,v)*n+Math.min(x,u))+(x===u?3:2);
   cells[slot]=move[0]==='N'?(cells[slot]===3?0:3):k;
  }
 }
 return {seq,grid:cells.join(''),level:log.level,status:frame.result,action:frame.action?.type||'start',elapsed:frame.elapsed};
}
if(typeof module!=='undefined')module.exports=bridgeFrame;
