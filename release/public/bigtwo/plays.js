'use strict';
(function(root){
  // Physical IDs are rank-major from diamond 3. Artwork is suit-major from spade A.
  const artId=c=>(3-c%4)*13+((c>>2)+2)%13;
  function actorName(game,seat,index=game.history.length){
    const from=game.takeoverAt?.[seat];
    return from!=null&&index>=from?'电脑接管'+'①②③④'[seat]:game.names[seat];
  }
  function tablePlays(history){
    const seats=Array.from({length:4},()=>({cards:[],passed:false}));
    history.forEach(({seat,cards},index)=>{seats[seat]={cards,passed:!cards.length,index}});
    return seats;
  }
  if(typeof module==='object')module.exports=Object.assign(tablePlays,{artId,actorName});
  else Object.assign(root,{tablePlays,artId,actorName});
})(globalThis);
