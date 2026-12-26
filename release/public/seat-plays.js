'use strict';
// Render only public moves. An empty array is a pass, an absent row hasn't acted.
window.SeatPlays=(()=>{
  const id=document.currentScript.dataset.game;
  document.documentElement.dataset.cardTable=id;
  const suits='♠♥♣♦',ranks=['','A','2','3','4','5','6','7','8','9','10','J','Q','K','A'];
  function label(e,c,state){
    if(c==null)return '背';
    switch(id){
      // Only the publicly called suit can identify the special guard card.
      case 'baohuang':return c===18&&Number.isInteger(state?.called)&&state.called>=0?e.face(state.called):e.label(c);
      case 'doudizhu':return (e.rank(c)<16?suits[c%4]:'')+e.labels[e.rank(c)];
      case 'guandan':case 'tractor':return e.name(c);
      case 'zhengfen':return (c>=52?'':suits[e.suit(c)])+e.ranks[e.rank(c)];
      case 'shuangkou':case 'pdk':case 'gongzhu':return e.face(c);
      case 'paoyao':return e.ranks[e.rank(c)]+(e.rank(c)>12?'王':suits[e.suit(c)]);
      case 'wsk':return e.ranks[e.rank(c)]+(e.rank(c)>12?'王':e.suits[e.suit(c)]);
      case 'redten':return (c>=64?'':'♥♦♣♠'[c%4])+({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王'}[e.rank(c)]||e.rank(c));
      case 'daban':return e.labels[e.rank(c)]+(e.suits[e.suit(c)]||'王');
      case 'zhaojia':return c[0]==='J'?c[1]==='B'?'大王':'小王':({S:'♠',H:'♥',D:'♦',C:'♣'})[c[0]]+(c[1]==='T'?'10':c[1]);
      case 'sandayi':return (e.suits[e.suit(c)]||'')+e.face(c);
      case 'hearts':case 'whist':case 'eights':case 'gin':case 'cribbage':
        return (id==='hearts'?'♣♦♠♥':suits)[e.suit(c)]+ranks[e.rank(c)];
      default:return e.label(c);
    }
  }
  window.SeatCardLabel=label;
  window.SeatCard=(engine,c,state)=>Cards.picture(String(label(engine,c,state)));
  return (state,i,e,own=false)=>{
    const play=state?.front?.[i];
    if(!play)return '';
    const labels=play.map(c=>String(label(e,c,state)));
    const cards=labels.map(text=>{
      const face=typeof Cards!=='undefined'&&Cards.picture(text);
      if(face)return '<span class="front-card">'+face+'</span>';
      const suit=text.match(/[♠♥♣♦]/)?.[0]||'';
      const rank=text.replace(/[♠♥♣♦]/,'').replaceAll('&','&amp;').replaceAll('<','&lt;');
      return '<span class="front-card'+(/[♥♦]|大王|红/.test(text)?' red-suit':'')+'">'+rank+(suit?'<span>'+suit+'</span>':'')+'</span>';
    }).join('');
    return '<span class="seat-play'+(own?' own-play':'')+'" data-play-seat="'+i+'">'+(cards||'不出')+'</span>';
  };
})();
