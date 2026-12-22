'use strict';
window.ArcadeShowdown=(()=>{
  const id=document.currentScript.dataset.game||location.pathname.split('/')[1];
  const node=(tag,cls,text)=>{
    const e=document.createElement(tag);
    e.className=cls;
    if(text!=null)e.textContent=text;
    return e;
  };
  const rank=n=>({11:'J',12:'Q',13:'K',14:'A'})[n]||n;
  const face=c=>'♠♥♣♦'[c.s]+rank(c.r);
  const agent=c=>'♠♥♣♦'[Math.floor(c/13)]+rank(c%13+2);
  const problem=nodes=>nodes.map(c=>c.id==null?String(c.expr):'♠♥♣♦'[Math.floor(c.id/13)]+rank(c.id%13+1===1?14:c.id%13+1));
  let active,seen;
  function close(){
    if(active){active.close();active.remove();active=null}
  }
  function piece(value,tiles){
    const text=String(value),suit=text.match(/[♠♥♣♦]/)?.[0];
    const card=node('span','sd-piece');
    card.setAttribute('aria-label',text);
    if(tiles&&window.MJTiles){
      card.innerHTML=window.MJTiles.face(text);
    }else if(id==='rainbow'&&window.RainbowCards){
      card.innerHTML=window.RainbowCards.fromLabel(text);
    }else if(suit){
      card.append(node('b','',text.replace(suit,'')),node('i','',suit));
      if(/[♥♦]/.test(suit))card.classList.add('sd-red');
    }else{
      card.textContent=text;
      if(/万|萬|中|大王/.test(text))card.classList.add('sd-red');
      if(text.length>2)card.classList.add('sd-long');
    }
    return card;
  }
  function show({rows,me=0,tiles,title,detail,actions=[],common=[]}){
    close();
    const dialog=active=node('dialog','sd-dialog');
    dialog.setAttribute('aria-label','本局结算');
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    const table=node('div','sd-table'),middle=node('div','sd-report');
    const n=rows.length,side=n>=4?Math.max(1,Math.floor((n-3)/2)):0;
    const lanes=['sd-bottom','sd-left','sd-top','sd-right'].map(cls=>node('div','sd-lane '+cls));
    const spread=(cards,meldCount=0)=>{
      const box=node('div','sd-cards'+(tiles?' sd-tiles':''));
      const cols=cards.length>(tiles?9:12)?Math.ceil(cards.length/Math.ceil(cards.length/(tiles?9:12))):cards.length;
      box.style.setProperty('--cols',Math.max(1,cols));
      cards.forEach((c,k)=>{
        const card=piece(c,tiles);
        if(k<meldCount)card.classList.add('sd-meld');
        box.append(card);
      });
      return box;
    };
    middle.append(node('h2','',title||'本局结算'));
    if(detail)middle.append(node('p','sd-detail',detail));
    if(common.length)middle.append(spread(common));
    const scores=node('div','sd-scores');
    for(let j=0;j<n;j++){
      const i=(me+j)%n,row=rows[i],name=row.name||((i+1)+' 号位');
      const lane=j===0?0:j<=side?1:j>=n-side?3:2;
      const seat=node('div','sd-seat');
      seat.dataset.seat=i;
      const label=node('strong','sd-name',name+(i===me&&name!=='我'&&name!=='你'?' · 我':''));
      const last=!row.hand.length&&row.last?.length;
      if(last)label.append(node('small','',' 最后一手'));
      seat.append(label);
      const melds=row.melds||[];
      if(melds.length||row.hand.length||last)seat.append(spread(melds.concat(last?row.last:row.hand),melds.length));
      else seat.append(node('small','','已出完'));
      lanes[lane].append(seat);
      if(row.score!=null){
        const line=node('div','sd-score');
        line.append(node('span','',name),node('b','',row.score));
        scores.append(line);
      }
    }
    middle.append(scores);
    const nav=node('div','sd-nav');
    function action(text,target){
      const b=node('button','',text);
      b.type='button';
      b.onclick=()=>{close();target?.click()};
      nav.append(b);
    }
    action('结算明细');
    for(const button of actions)if(button&&!button.hidden&&!button.disabled)action(button.textContent.trim(),button);
    middle.append(nav);
    table.append(...lanes,middle);
    if(!side)table.classList.add('sd-few');
    dialog.append(table);
    document.body.append(dialog);
    dialog.showModal();
  }
  function online(room,name){
    const g=room.game;
    if(!g||g.phase!=='end'){seen=null;close();return}
    let hands=g.showdown,common=[];
    if(g.board?.kind==='showdown')hands=g.board.hands.map(p=>p.cards.map(face));
    if(g.bull)hands=g.bull.players.map(p=>p.cards.map(face));
    if(g.board?.kind==='accord'){
      hands=g.board.shown.slice().sort((a,b)=>a.seat-b.seat).map(p=>p.cards.map(agent));
      common=g.board.common.map(agent);
    }
    if(g.board?.kind==='twentyfour'){
      show({rows:[],title:g.finish,common:problem(g.board.initial),detail:g.table,actions:['lounge','again'].map(key=>document.getElementById(key))});
      return;
    }
    if(!hands?.length||seen===room.rev)return;
    if(id==='holdem')common=g.center?.[0]?.cards||[];
    seen=room.rev;
    const rows=hands.map((hand,i)=>({hand,name:name(i),last:g.front?.[i],melds:g.openMelds?.[i],score:g.scores?.[i]}));
    const winner=g.finish.replace(/(\d+) 号位/g,(_,n)=>name(Number(n)-1));
    show({rows,me:room.me,tiles:!!g.rivers,title:winner,common,actions:['lounge','again'].map(key=>document.getElementById(key))});
  }
  // The individual game owns scoring and navigation. Read the completed
  // result after its normal renderer has populated the controls.
  let lastDeal;
  function solo(state,engine,names,options={}){
    if(!state)return;
    const deal=state.result||state.end||state.history?.at(-1)||state;
    if(deal===lastDeal&&active?.open)return;
    lastDeal=deal;
    queueMicrotask(()=>{
      const tiles=options.tiles;
      const ps=[state.players,state.ps,state.p,state.seats].find(Array.isArray)||[];
      const hands=options.hands||state.hands||ps.map(p=>[...(p.hand??p.h??p.cards),...(id==='jinma'?p.lock||[]:[])]);
      const result=state.result||state.end||state.history?.at(-1)||{};
      const team={guandan:result.after,paoyao:state.score,wsk:result.gain,gouji:result.earned,
        tractor:result.levels,chao:result.levels,whist:state.tricks}[id];
      const scores=options.scores||(team?hands.map((_,i)=>team[i%2]):null)||
        (id==='chudi'?state.bill.map(row=>row.points):null)||[result.delta,result.points,result.score,state.delta,state.scores,state.totals,state.total,state.score,state.points,result.levels,result.diff,result.total].find(a=>Array.isArray(a)&&a.length===hands.length);
      const tileName=engine.label||engine.tile||engine.name||engine.face;
      const label=options.label||(tiles?tileName:c=>window.SeatCardLabel(engine,c));
      const rows=hands.map((hand,i)=>{
        const player=ps[i],last=state.front?.[i];
        const groups=state.melds?.[i]||player?.melds||player?.sets||player?.ms||player?.meld||player?.m||[];
        const melds=tiles?meldFaces(groups,label):[];
        const score=scores?.[i]??player?.delta??player?.chips??player?.stack;
        return {name:typeof names==='function'?names(i):names?.[i]||player?.name,
          hand:hand.map(c=>label(c)),last:last?.map(label),melds,score:typeof score==='number'?score:undefined};
      });
      const root=document.querySelector('dialog[open]:not(.sd-dialog)')||document;
      const visible=b=>b.offsetWidth&&!b.disabled;
      const headings=[...root.querySelectorAll('h1,h2,h3')].filter(visible);
      const title=options.title||headings.find(h=>/胜|赢|输|胡|和牌|荒庄|流局|平局|结算|领先|结束|获|出完|负/.test(h.innerText))?.innerText||headings.at(-1)?.innerText;
      const buttons=[...root.querySelectorAll('button')].filter(visible);
      const target=re=>buttons.find(b=>re.test(b.innerText.trim()));
      const actions=[target(/^(返回首页|返回菜单|主菜单|回主菜单|回到菜单|回菜单|回到首页|返回选桌|选桌|回牌馆|回选桌)$/),target(/^(再来|再打|再赛|下一|下局|下副|继续下一|重新开局|重新开始|再开|再玩|新一局|查看排名)/)];
      show({rows,tiles,me:options.me||0,title:title?.trim().slice(0,46),actions,common:options.common});
    });
  }
  return {online,show,close,face,agent,solo,problem};
})();
