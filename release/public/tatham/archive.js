'use strict';
// Repeat the saved prefix when a new presence session starts. No raw save or browser data leaves the device.
window.PuzzleArchive=(()=>{
 let log,socket,sent=0,timer;
 function summary(){
  if(!log||document.querySelector('#play').hidden)return null;
  return {level:log.level,moves:log.events.length,status:log.events.at(-1)?.result||'playing'};
 }
 function pump(){
  if(!log||timer||socket?.readyState!==WebSocket.OPEN)return;
  try{
   const frames=[];
   const project=log.game==='bridges'?bridgeFrame:PuzzleFrames.project;
   let bytes=0;
   while(sent+frames.length<=log.events.length&&frames.length<6){
    const frame=project(log,sent+frames.length);
    bytes+=JSON.stringify(frame).length+1;
    if(bytes>4000)break;
    frames.push(frame);
   }
   if(!frames.length)return;
   socket.send(JSON.stringify({op:'puzzleSteps',frames}));
   sent+=frames.length;
   if(sent<=log.events.length)timer=setTimeout(()=>{timer=null;pump()},120);
  }catch{/* Keep local play available if reporting fails. */}
 }
 return Object.freeze({summary,
  connect(ws){socket=ws;sent=0;clearTimeout(timer);timer=null;pump()},
  update(next){if(next.matchId!==log?.matchId)sent=0;log=next;pump()}
 });
})();
