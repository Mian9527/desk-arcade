'use strict';
// Only the current seat receives legal paths. A second tap disambiguates
// promotion and capture paths with the same start and destination.
window.ArcadeRender=({$,node,button,g,can,act})=>{
  const b=g.board,{style,w,h,cells,links,last,reserve}=b,targets=new Map();
  const field=$('field'),moves=$('moves'),prompt=$('prompt');
  field.hidden=false;field.className='grid '+style;field.replaceChildren();
  field.style.setProperty('--cols',w);field.style.setProperty('--rows',h);
  field.style.setProperty('--ratio',w/h);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox',`-.5 -.5 ${w} ${h}`);
  function path(d,kind=''){
    const el=document.createElementNS(svg.namespaceURI,'path');
    el.setAttribute('d',d);el.setAttribute('class',kind);svg.append(el);
  }
  if(links){
    const xy=new Map(cells.map(([id,x,y])=>[id,[x,y]]));
    for(const [a,z,track] of links)path('M'+xy.get(a)+'L'+xy.get(z),track?'rail':'');
  }
  if(['go','xiangqi'].includes(style)){
    for(let y=0;y<h;y++)path(`M0 ${y}H${w-1}`);
    for(let x=0;x<w;x++)path(style==='xiangqi'&&x&&x<w-1?`M${x} 0V4M${x} 5V9`:`M${x} 0V${h-1}`);
    if(style==='xiangqi')path('M3 0L5 2M5 0L3 2M3 7L5 9M5 7L3 9');
    else for(const x of [w<13?2:3,(w-1)/2,w<13?w-3:w-4])
      for(const y of [x,(w-1)/2,w-1-x])path(`M${x-.07} ${y}h.14`,'star');
  }
  field.append(svg);
  let from=null;
  const actions=can?g.actions.map((a,i)=>({...a,i})):[];
  const walk=actions.filter(a=>a.to!=null),special=actions.filter(a=>a.to==null);
  const at=i=>walk.filter(a=>a.from===from&&a.to===i);
  function tap(i){
    const list=at(i);
    if(list.length===1)return act(list[0].i);
    if(list.length>1)return mark(list);
    from=from===i?null:i;
    mark();
  }
  const shades=['#c44431','#20559b','#00865a','#be7105','#923f9d','#078594'];
  for(const [i,x,y,text,team,terrain='',point] of cells){
    const cell=button('',()=>tap(i),'square '+terrain);
    cell.style.left=(x+.5)*100/w+'%';cell.style.top=(y+.5)*100/h+'%';
    cell.setAttribute('aria-label',`${text||'空位'} ${String.fromCharCode(65+Math.round(x))}${Math.round(y)+1}`);
    cell.dataset.cell=i;cell.dataset.team=team;
    if(team>=0)cell.style.setProperty('--piece',shades[team]);
    if(terrain.startsWith('camp')&&terrain!=='camp')cell.style.setProperty('--camp',shades[+terrain.slice(-1)]);
    if(last?.includes(i))cell.classList.add('last');
    if(point)cell.append(node('small',point));
    const piece=node('span',text);
    if(text==='×')cell.classList.add('marked');
    if(text==='♛')piece.classList.add('crown');
    if(text?.length>1)piece.className='long';
    cell.append(piece);field.append(cell);targets.set(i,cell);
  }
  function option(a){
    const b=button(a.label,()=>act(a.i),a.kind==='primary'?'primary':'');
    b.dataset.index=a.i;
    b.onpointerenter=b.onfocus=()=>targets.get(a.to)?.classList.add('suggested');
    b.onpointerleave=b.onblur=()=>targets.get(a.to)?.classList.remove('suggested');
    return b;
  }
  function mark(variants){
    const origins=new Set(walk.filter(a=>a.from!=null).map(a=>a.from));
    const destinations=new Set(walk.filter(a=>a.from===from).map(a=>a.to));
    for(const [i,cell] of targets){
      const dest=destinations.has(i);
      cell.disabled=!origins.has(i)&&!dest;
      cell.classList.toggle('selected',from===i);
      cell.classList.toggle('destination',dest&&from!=null);
      cell.classList.toggle('available',dest||origins.has(i));
      cell.classList.remove('suggested');
      const direct=dest&&at(i)[0];
      cell.title=direct?.label||'';
    }
    moves.replaceChildren(...special.map(option));
    if(!can)return;
    if(reserve?.length)for(const [i,label] of reserve)if(origins.has(i))
      moves.append(button('打入 '+label,()=>tap(i),from===i?'primary':''));
    if(variants)moves.append(...variants.map(option));
    else if(style==='tavli')moves.append(...walk.map(option));
    if(from!=null)moves.append(button('取消选择',()=>{from=null;mark()}));
    prompt.textContent=variants?'请选择走法。':from!=null?'点亮起的落点，或重新选子。':
      origins.size?'先选己方棋子，再选落点。':walk.length?({nim:'点第几枚，即从该堆取几枚。',dots:'点一条虚线，围满一格可继续。',oware:'点己方一坑播种。',junqi:'点暗子翻开。',anqi:'点暗子翻开。'})[style]||'点棋盘上的可用位置。':'请选择操作。';
  }
  mark();
  $('hint').onclick=()=>{
    const a=actions[g.hint];
    if(!a)return;
    from=a.from;mark();targets.get(a.to)?.classList.add('suggested');prompt.textContent='建议：'+a.label;
  };
};
