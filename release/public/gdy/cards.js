'use strict';
const Cards=(()=>{
  const R=Gdy;
  const paths=[
   'M0-49C-11-31-43-12-43 9C-43 36-14 35-5 19C-6 30-12 39-20 45H20C12 39 6 30 5 19C14 35 43 36 43 9C43-12 11-31 0-49Z',
   'M0 45C-6 32-45 3-45-17C-45-47-11-50 0-26C11-50 45-47 45-17C45 3 6 32 0 45Z',
   'M0-46A22 22 0 0 0-12-6C-47-22-58 31-23 32Q-9 32-5 19Q-6 34-20 45H20Q6 34 5 19Q9 32 23 32C58 31 47-22 12-6A22 22 0 0 0 0-46Z',
   'M0-48L38 0 0 48-38 0Z'
  ];
  const icons=['♠','♥','♣','♦'];
  const portrait=(i,tag)=>'<'+tag+' aria-hidden="true" class="avatar" style="background-position:'+(i%3*50)+'% '+(Math.floor(i/3)*50)+'%"></'+tag+'>';
  const avatar=i=>globalThis.ArcadePortraits?.html(i)??portrait(i,'span');
  const ink=(id)=>id%2?'red':'black';
  function suit(id,x,y,scale,down=false){
    return '<path transform="translate('+x+' '+y+') scale('+scale+' '+(down?-scale:scale)+')" d="'+paths[id%4]+'"/>';
  }
  function print(txt,x,y,size){
    return '<text text-anchor="middle" x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="900" font-family="Arial, Microsoft YaHei UI, sans-serif">'+txt+'</text>';
  }
  function pips(id,n){
    if(n===14)return suit(id,50,70,.61);
    if(n===2||n===3)return suit(id,50,34,.24)+suit(id,50,106,.24,true)+(n===3?suit(id,50,70,.24):'');
    const row=n>=9?[27,56,84,113]:n>=6?[32,70,108]:[32,108];
    const extras=({5:[70],7:[51],8:[51,89],9:[70],10:[41,99]})[n]||[];
    const s=n>=9?.17:.192;
    return row.map(y=>suit(id,35,y,s,y>70)+suit(id,65,y,s,y>70)).join('')+
      extras.map(y=>suit(id,50,y,s,y>70)).join('');
  }
  function face(id){
    const r=R.rank(id),joker=r===16,court=r>=11&&r<=13;
    const index=joker?print(id===52?'小':'大',13,22,18)+print('王',13,43,18):
      print(R.faces[r],13,23,r===10?20:25)+suit(id,13,37,.205);
    const opp='<g transform="translate(100 140) rotate(180)">'+index+'</g>';
    let center='';
    if(court||joker){
      const pic=([6,2,5,3,1,8,0,4,7,4,0,5])[(r-11)*4+id%4];
      const crest=joker?print('JOKER',50,109,11):suit(id,50,109,.2);
      const crown='<path d="M34 28 43 34 50 23 57 34 66 28 62 42H38Z" fill="#ecad31" stroke="#ab601b" stroke-width="1.7"/>';
      center=crown+'<circle cx="50" cy="69" r="29.2" fill="#f6c467" stroke="#ad7334" stroke-width="2"/>'+crest;
      center+='<circle cx="50" cy="69" r="27.2" fill="#fff1c9"/>';
      // Legacy tables use spans for rotated corner marks, hiding them in a fan.
      // Keep the existing classes for tables using Cards.front directly.
      return '<svg viewBox="0 0 100 140" aria-hidden="true">'+index+opp+center+'</svg>'+
        '<gdy-court class="court">'+portrait(joker?(id===52?4:0):pic,'gdy-portrait')+'</gdy-court>';
    }
    return '<svg viewBox="0 0 100 140" aria-hidden="true">'+index+opp+pips(id,r===15?2:r)+'</svg>';
  }
  const faces=Array.from({length:R.PACK_SIZE},(_,id)=>face(id));
  function front(id,button=false,as){
    const face=R.faceId(id);
    const sub=R.isJoker(id)&&as&&as!==16?'<strong class="as">'+R.faces[as]+'</strong>':'';
    const attrs=button?' data-id="'+id+'" aria-pressed="false"':'';
    const tag=button?'button':'span';
    const label=R.label(id)+(sub?'当'+R.faces[as]:'');
    return '<'+tag+attrs+' class="card '+ink(face)+'" aria-label="'+label+'">'+faces[face]+sub+'</'+tag+'>';
  }
  function small(id,as){
    const face=R.faceId(id);
    const c=!R.isJoker(id)?icons[face%4]+R.faces[R.rank(id)]:
      (as&&as!==16?'王→'+R.faces[as]:R.label(id));
    return '<span class="mini '+ink(face)+'">'+c+'</span>';
  }
  const mini=m=>m.cards.map((id,i)=>small(id,m.values[i])).join('');
  // Engines have different physical ids and suit orders. Only resolve an
  // explicit, public label here. In particular, do not infer a suit from rank.
  const indices=new Map();
  for(let id=0;id<54;id++){
    indices.set(R.label(id),id);
    if(id>=52)continue;
    const rank=R.faces[R.rank(id)],symbol=icons[id%4];
    indices.set(symbol+rank,id);
    indices.set(rank+symbol,id);
    if(symbol==='♥')indices.set('红心'+rank,id);
  }
  const index=label=>indices.get(label)??-1;
  const back='<gdy-back role="img" aria-label="牌背"></gdy-back>';
  const pictures=faces.map((svg,id)=>'<gdy-face role="img" aria-label="'+R.label(id)+'" class="'+ink(id)+'">'+svg+'</gdy-face>');
  // Grouped hands can contain a rank without any physical suit. Use all
  // four pips on that face. A real, known card always uses its original suit.
  const groups=new Map();
  const symbols=[0,1,3,2].map((s,i)=>'<g fill="'+(s%2?'#d42736':'#15243c')+'">'+
    suit(s,i%2?67:33,i<2?53:88,.29)+'</g>').join('');
  for(const rank of R.faces.slice(3,16)){
    const corner=print(rank,13,23,rank==='10'?20:25);
    groups.set(rank,'<gdy-face role="img" aria-label="'+rank+'，不分花色" class="black group">'+
      '<svg viewBox="0 0 100 140" aria-hidden="true">'+corner+
      '<g transform="translate(100 140) rotate(180)">'+corner+'</g>'+symbols+'</svg></gdy-face>');
  }
  function picture(label){
    if(label==='背'||label==='牌背'||label==='暗牌')return back;
    return pictures[index(label)]||groups.get(label)||'';
  }
  // Legacy A..K decks use 52 for a hidden card. Gdy uses 52 for a small joker.
  function legacy(id){
    if(id===52)return back;
    if(!Number.isInteger(id)||id<0||id>51)return '';
    return pictures[(id%13+11)%13*4+Math.floor(id/13)];
  }
  return {front,small,mini,avatar,index,picture,legacy,back,suit};
})();
