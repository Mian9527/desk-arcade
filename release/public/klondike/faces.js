'use strict';
const KlondikeFaces=(()=>{
  // The room template loads game scripts only.
  if(typeof document!=='undefined'){
    for(const href of ['/gdy/cards.css','faces.css']){
      if(document.querySelector('link[href="'+href+'"]'))continue;
      const link=document.createElement('link');
      link.rel='stylesheet';link.href=href;
      document.head.append(link);
    }
  }
  // Klondike groups A..K by suit. Gdy groups four suits by rank, starting at 3.
  const byLabel=new Map();
  const faces=Array.from({length:52},(_,c)=>{
    const index=(Klondike.rank(c)+10)%13;
    byLabel.set('♠♥♣♦'[Klondike.suit(c)]+Gdy.faces[index+3],c);
    return Cards.front(4*index+Klondike.suit(c));
  });
  const back='<span class="k-back" aria-hidden="true">'+Cards.back+'</span>';
  function front(c,strip=0){
    // The exposed part of a column needs both corner marks on the same line.
    const attrs=strip?' class="k-face k-strip" style="--index-scale:'+Math.min(1.45,strip/.30)+'"':' class="k-face"';
    return '<span'+attrs+'>'+faces[c]+'</span>';
  }
  const fromLabel=(label,strip)=>front(byLabel.get(label),strip);
  return {front,back,fromLabel};
})();
