'use strict';
(function(root){
  // Physical IDs are rank-major from diamond 3. Artwork is suit-major from spade A.
  const artId=c=>(3-c%4)*13+((c>>2)+2)%13;
  function tablePlays(history){
    const seats=Array.from({length:4},()=>({cards:[],passed:false}));
    for(const {seat,cards} of history)seats[seat]={cards,passed:!cards.length};
    return seats;
  }
  if(typeof module==='object')module.exports=Object.assign(tablePlays,{artId});
  else Object.assign(root,{tablePlays,artId});
})(globalThis);
