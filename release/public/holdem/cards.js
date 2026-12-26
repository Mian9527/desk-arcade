'use strict';
const HoldemCards=(()=>{
  // Solo, online and showdown all use Holdem.label (rank followed by suit).
  // Index the standard Gdy deck by that label, excluding both jokers.
  const faces=new Map();
  for(let id=0;id<52;id++){
    const label=Gdy.faces[Gdy.rank(id)]+'♠♥♣♦'[id%4];
    faces.set(label,Cards.front(id));
  }
  if(typeof document!=='undefined'){
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href=new URL('cards.css',document.currentScript.src).href;
    document.head.append(link);
  }
  return {fromLabel:label=>faces.get(label)};
})();
