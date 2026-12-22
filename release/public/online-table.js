'use strict';
// All card references in an action are indexes in this seat's hand. The
// server maps them back to physical cards or tiles after checking the revision.
window.ArcadeRender=({$,node,button,g,room,can,act,submit,name,notice})=>{
  const field=$('field'),rack=$('rack'),moves=$('moves'),prompt=$('prompt');
  const tiles=!!g.rivers,hand=g.hand||[],selected=[],buttons=[];
  const options=can?g.actions.map((a,i)=>({...a,i})):[];
  const plays=options.filter(a=>a.cards?.length);
  const special=options.filter(a=>!a.cards?.length);
  const multi=!!g.select||plays.some(a=>a.cards.length>1);
  const max=g.select?.max||Math.max(1,...plays.map(a=>a.cards.length));
  function face(label,interactive=false){
    const el=node(interactive?'button':'span',undefined,tiles?'tile':'playing-card');
    el.setAttribute('aria-label',label);el.title=label;
    if(window.RainbowCards){
      el.className='rainbow-card';
      el.innerHTML=window.RainbowCards.fromLabel(label);
      el.title=el.firstElementChild?.getAttribute('aria-label')||label;
      el.setAttribute('aria-label',el.title);
    }else if(tiles){
      if(label==='背')el.classList.add('back');
      else el.innerHTML=window.MJTiles.face(label);
      if(g.wilds?.includes(label))el.classList.add('wild');
    }else{
      const suit=String(label).match(/[♠♣♦♥]/)?.[0];
      const rank=String(label).replace(/[♠♣♦♥]/g,'');
      el.append(node('b',rank),node('i',suit||''));
      if(/[♥♦]|大王|红/.test(label))el.classList.add('red');
      if(rank.length>2)el.classList.add('long');
    }
    return el;
  }
  field.className='felt';field.replaceChildren();
  if(tiles){
    for(const i of [2,3,1,0].map(n=>(room.me+n)%4)){
      const group=node('div',undefined,'river'+(g.turn===i?' highlighted':''));
      const heading=node('div',undefined,'river-heading');
      heading.append(node('b',(i+1)+' · '+name(i)+(i===room.me?'（我）':'')),node('small',g.sets[i].join('　')));
      const stream=node('div',undefined,'stream');
      if(g.discards?.[i]?.length){
        const recent=node('span',undefined,'seat-discard');
        recent.dataset.front=(i-room.me+4)%4;
        recent.setAttribute('aria-label','最近出牌');
        recent.append(...g.discards[i].map(t=>face(t)));
        stream.append(recent);
      }
      stream.append(...g.rivers[i].map(t=>face(t)));
      group.append(heading,stream);field.append(group);
    }
  }else{
    if(g.front?.some(Boolean)){
      const seats=node('div',undefined,'seat-plays');
      const areas=[[],[],['north','south'],['west','east','south'],
        ['west','north','east','south'],['west','nw','ne','east','south'],
        ['west','nw','north','ne','east','south']][room.count];
      seats.dataset.count=room.count;
      for(let offset=1;offset<=room.count;offset++){
        const i=(room.me+offset)%room.count,play=g.front[i];
        const group=node('section',undefined,'pile'+(g.turn===i?' current':''));
        group.dataset.playSeat=i;
        group.style.gridArea=areas?.[offset-1]||'auto';
        group.append(node('b',(i+1)+' · '+name(i)+(i===room.me?'（我）':'')));
        const cards=node('div',undefined,'spread');
        if(play?.length)cards.append(...play.map(c=>face(c)));
        else if(play)cards.append(node('strong','不出'));
        group.append(cards);seats.append(group);
      }
      field.append(seats);
    }
    for(const row of g.center||[]){
      const group=node('div',undefined,'pile');
      if(row.label)group.append(node('b',row.label));
      if(row.cards?.length){
        const cards=node('div',undefined,'spread');
        cards.append(...row.cards.map(c=>face(c)));group.append(cards);
      }
      field.append(group);
    }
    if(!field.children.length)field.append(node('div',g.phase==='end'?'本局结束':'等待首轮出牌','empty-pile'));
  }
  if(g.quickPlay && g.effect)field.append(node('strong',g.effect,'rainbow-effect'));
  field.hidden=false;
  rack.replaceChildren();rack.hidden=!hand.length;
  rack.append(node('div',`我的手牌 · ${hand.length} 张`+(g.caption?'　'+g.caption:''),'rack-label'));
  const cards=node('div',undefined,tiles?'tiles':'spread hand');
  hand.forEach((label,i)=>{
    const el=face(label,true);
    buttons.push(el);
    el.disabled=!can||!g.select&&!plays.some(a=>a.cards.includes(i)||tiles&&hand[a.cards[0]]===label);
    el.onclick=()=>{
      if(g.quickPlay){
        const choices=plays.filter(a=>a.cards.includes(i));
        if(choices.length===1)return act(choices[0].i);
      }
      const at=selected.indexOf(i);
      if(at>=0){
        const list=matches();
        if(!multi&&list.length===1)return act(list[0].i);
        selected.splice(at,1);
      }else{
        if(!multi)selected.length=0;
        if(selected.length>=max)return notice('最多选择 '+max+' 张');
        selected.push(i);
      }
      refresh();
    };
    cards.append(el);
  });
  rack.append(cards);
  function matches(){
    return plays.filter(a=>a.cards.length===selected.length&&a.cards.every(i=>
      selected.includes(i)||tiles&&selected.some(j=>hand[i]===hand[j])));
  }
  const option=a=>button(a.label,()=>act(a.i),a.kind==='primary'?'primary':'');
  function refresh(){
    buttons.forEach((el,i)=>{
      el.setAttribute('aria-pressed',selected.includes(i));
      if(g.select?.ordered)el.dataset.order=selected.includes(i)?selected.indexOf(i)+1:'';
    });
    moves.replaceChildren();
    $('clear').hidden=!selected.length;
    if(!can)return;
    const match=matches();
    if(g.select){
      const play=button(g.select.label||'出牌',()=>submit('select',{cards:selected.slice()}),'primary');
      play.disabled=selected.length<(g.select.min??1)||selected.length>max;moves.append(play);
    }
    if(!g.select||g.select.variants)for(const a of match){
      const b=option(a);b.classList.add('primary');moves.append(b);
    }
    for(const a of special)moves.append(option(a));
    if(!moves.children.length&&!g.quickPlay){
      const pick=button(tiles?'打出':'出牌');pick.disabled=true;moves.append(pick);
    }
    if(g.quickPlay && plays.length){
      prompt.textContent=match.length>1?'选择下一种颜色':match.length?'点击亮牌直接打出':'点亮牌直接出，虹牌需选色。';
      return;
    }
    prompt.textContent=g.prompt||(selected.length?
      match.length?match[0].label:g.select?'已选 '+selected.length+' 张':'请调整所选手牌。':
      tiles?plays.length?'点选手牌，再点打出。':'请选择应牌操作。':
      plays.length||g.select?'点选手牌，确认后出牌。':'请选择操作。');
  }
  $('clear').onclick=()=>{selected.length=0;refresh()};
  let cursor=0;
  const tips=options.filter(a=>a.cards?.length||g.hint===a.i);
  const best=tips.findIndex(a=>a.i===g.hint);
  if(best>0)tips.unshift(...tips.splice(best,1));
  $('hint').hidden=!can||!tips.length;
  $('hint').onclick=()=>{
    const tip=tips[cursor++%tips.length];
    selected.splice(0,selected.length,...(tip.cards||[]));
    refresh();prompt.textContent='建议：'+tip.label;
    for(const b of moves.children)if(b.textContent===tip.label)b.classList.add('best');
  };
  refresh();
  if(can && g.quickPlay && g.shoutMs!==undefined){
    const call=moves.firstElementChild, end=performance.now()+g.shoutMs;
    if(call){
      call.classList.add('rainbow-shout');
      const tick=()=>{
        if(!call.isConnected)return;
        const ms=Math.max(0,end-performance.now());
        call.textContent='喊彩 · '+Math.ceil(ms/1000)+' 秒';
        if(ms>0)setTimeout(tick,100);
      };
      tick();
    }
  }
};
