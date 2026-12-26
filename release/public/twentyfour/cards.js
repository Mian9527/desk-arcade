'use strict';
const TwentyFourCards=(()=>{
  const E=TwentyFour;
  // The room template loads the game's scripts, but has no game-specific stylesheet.
  if(typeof document!=='undefined' && document.currentScript){
    const style=document.createElement('link');
    style.rel='stylesheet';
    style.href=new URL('cards.css',document.currentScript.src).href;
    document.head.append(style);
  }
  // TwentyFour groups by suit starting at A. Gdy groups by rank starting at 3.
  const face=id=>Cards.front(((E.rank(id)+10)%13)*4+E.suit(id));
  const faces=new Map(Array.from({length:52},(_,id)=>['♠♥♣♦'[E.suit(id)]+E.face(id),face(id)]));
  const fromLabel=label=>faces.get(label);
  function content(x){
    const value=E.fmt(x);
    if(x.id===undefined)return '<strong class="answer '+(value.length>4?'tiny':value.length>2?'small':'')+'">'+value+'</strong>';
    const badge=x.n<0 || E.rank(x.id)>10 ? '<span class="worth">'+value+'</span>' : '';
    return face(x.id)+badge;
  }
  function label(x){
    if(x.id===undefined)return '计算结果 '+E.fmt(x);
    return Gdy.suits[E.suit(x.id)]+E.face(x.id)+'，算作 '+E.fmt(x);
  }
  return {face,fromLabel,content,label};
})();
