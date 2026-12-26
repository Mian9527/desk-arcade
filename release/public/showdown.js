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
  const signedPoints=n=>(n>0?'+':'')+n+' 分';
  const roundPoints=['pdk','qianfen','redten','fiftyone','shangyou','zhengfen','zhaojia',
    'wakeng','sandayi','gongzhu','daban','dgg','baohuang','shuangkou','doudizhu','wsk','gouji'].includes(id);
  const penalty=id==='hearts'||id==='chudi';
  // A short game often returns the same array as both the hand and match
  // result. Check the selected format, never the equality of the values.
  function pointsTotal(s,r,engine){
    switch(id){
      case 'qianfen':return s.target?s.scores:null;
      case 'redten':return s.limit>1?s.total:null;
      case 'fiftyone':return s.options?.goal?r.total:null;
      case 'shangyou':return s.long?s.totals:null;
      case 'zhengfen':return s.target?s.totals:null;
      case 'zhaojia':return s.length>1?s.scores:null;
      case 'sandayi':return s.limit>1?s.totals:null;
      case 'gongzhu':return s.long?s.total:null;
      case 'dgg':return s.config?.limit>1?r.totals:null;
      case 'baohuang':return s.config?.rounds>1?s.total:null;
      case 'shuangkou':return s.total>1?s.scores:null;
      case 'doudizhu':return s.rounds>1?s.scores:null;
      case 'hearts':return s.mode==='match'?s.total:null;
      case 'chudi':return s.limit>1?engine.totals(s):null;
    }
  }
  function teamLabels(mode,online){
    if(id==='wsk')return online?['红队','蓝队']:['我方','对方'];
    if(id==='gouji')return online?['红队','蓝队']:['海青','霞红'];
    if(id==='shangyou'&&mode==='hai')return ['舟队','潮队'];
    if(id==='gongzhu'&&mode==='team')return online?['1、3 号位','2、4 号位']:['南北队','东西队'];
  }
  function scoreText(row){
    const n=row.score;
    if(roundPoints)return '本局 '+signedPoints(n);
    if(penalty)return '罚分 '+n;
    switch(id){
      case 'douniu':return '本手 '+signedPoints(n);
      case 'cribbage':return '全场 '+n+' 分';
      case 'gin':case 'eights':return (row.running?'累计 ':'本局 ')+n+' 分';
      case 'whist':return n+' 墩'+(row.gain==null?'':' · +'+row.gain+' 分');
      case 'chao':return n>14?'升过 A':rank(n)+' 级';
      case 'tractor':return n>14?'过 A':rank(n)+' 级';
      case 'guandan':return rank(n)+' 级';
      case 'pengyou':return friendScore(n,row.scoreUnit);
      case 'paoyao':return '抓 '+n+' 分';
      case 'holdem':case 'zhajinhua':return '本手 '+(n>0?'+':'')+n;
      default:return n;
    }
  }
  function totalText(n){
    if(roundPoints||id==='douniu')return '累计 '+signedPoints(n);
    if(penalty)return '累计罚分 '+n;
    return (id==='zhajinhua'?'持有 ':'累计 ')+n;
  }
  function friendScore(score,unit){
    // 找朋友的级牌索引从 0 起，奉贤红五星则直接累计积分。
    if(unit==='级')return score>12?'过 A':rank(score+2)+' 级';
    return unit==='分'?score+' 分':score;
  }
  const face=c=>'♠♥♣♦'[c.s]+rank(c.r);
  const agent=c=>'♠♥♣♦'[Math.floor(c/13)]+rank(c%13+2);
  const problem=nodes=>nodes.map(c=>c.id==null?String(c.expr):'♠♥♣♦'[Math.floor(c.id/13)]+rank(c.id%13===0?14:c.id%13+1));
  let active,seen,lastDeal,pending;
  function dismiss(){
    pending=null;
    if(active){
      const dialog=active;
      active=null;
      if(dialog.open)dialog.close();
      dialog.remove();
    }
  }
  function close(){
    seen=lastDeal=null;
    dismiss();
  }
  function piece(value,tiles){
    const text=String(value??'背'),suit=text.match(/[♠♥♣♦]/)?.[0];
    const card=node('span','sd-piece');
    const holdemFace=id==='holdem'&&typeof HoldemCards!=='undefined'&&HoldemCards.fromLabel(text);
    card.setAttribute('aria-label',text);
    if(tiles&&window.MJTiles){
      card.classList.add('sd-tile',id==='mahjong'?'tile':'mj-stone');
      if(text==='背')card.classList.add('back');
      else card.innerHTML=window.MJTiles.face(text);
    }else if(id==='rainbow'&&window.RainbowCards){
      card.innerHTML=window.RainbowCards.fromLabel(text);
    }else if(id==='twentyfour'&&suit&&typeof TwentyFourCards!=='undefined'){
      card.innerHTML=TwentyFourCards.fromLabel(text);
    }else if(id==='shisanzhang'&&typeof Cards!=='undefined'&&suit&&Cards.index(text)>=0){
      card.innerHTML=Cards.front(Cards.index(text));
    }else if(holdemFace){
      card.innerHTML=holdemFace;
    }else if(typeof Cards!=='undefined'&&Cards.picture(text)){
      card.innerHTML=Cards.picture(text);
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
  function show({rows,me=0,tiles,title,detail,actions=[],common=[],wait,teams}){
    dismiss();
    const dialog=active=node('dialog','sd-dialog');
    dialog.setAttribute('aria-label','本局结算');
    dialog.addEventListener('close',()=>{
      if(active===dialog)active=null;
      dialog.remove();
    },{once:true});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    const table=node('div','sd-table'),middle=node('div','sd-report');
    const n=rows.length,side=n>=4?Math.max(1,Math.floor((n-3)/2)):0;
    const lanes=['sd-bottom','sd-left','sd-top','sd-right'].map(cls=>node('div','sd-lane '+cls));
    const spread=(cards,meldCount=0)=>{
      const box=node('div','sd-cards'+(tiles?' sd-tiles':''));
      const cols=max=>cards.length?Math.ceil(cards.length/Math.ceil(cards.length/max)):1;
      box.style.setProperty('--cols',cols(tiles?9:12));
      box.style.setProperty('--narrow-cols',cols(6));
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
    const scores=node('div','sd-scores'),seats=[];
    // Lanes are drawn from the viewer up the left side and across the top.
    // Mahjong counts to the right. Poker follows the playing table's own order.
    const eastFirst=n>=4&&(tiles||window.ArcadeTable?.place?.((me+1)%n,me,n)==='east');
    for(let j=0;j<n;j++){
      const i=(me+j)%n,row=rows[i],name=row.name||((i+1)+' 号位');
      const seat=node('div','sd-seat');
      seat.dataset.seat=i;
      const label=node('strong','sd-name',name+(i===me&&name!=='我'&&name!=='你'?' · 我':''));
      if(teams)label.append(node('small','',' · '+teams[i%2]));
      if(row.place)label.append(node('small','',' · '+row.place));
      const last=!row.hand.length&&row.last?.length;
      if(last)label.append(node('small','',' 最后一手'));
      seat.append(label);
      const melds=(row.melds||[]).concat(row.flowers||[]);
      if(melds.length||row.hand.length||last)seat.append(spread(melds.concat(last?row.last:row.hand),melds.length));
      else seat.append(node('small','','已出完'));
      seats[eastFirst?(n-j)%n:j]=seat;
      // These engines award a single number to each alternating team.
      // Keep every hand and label on the table but list each team once.
      if(teams&&j>=2)continue;
      if(row.score!=null||row.total!=null){
        const line=node('div','sd-score');
        line.append(node('span','',teams?teams[i%2]:name));
        if(row.score!=null)line.append(node('b','',tiles?'本局 '+signedPoints(row.score):scoreText(row)));
        if(id==='paoyao'){
          if(row.starGain!=null)line.append(node('small','','本局 +'+row.starGain+' 星'));
          if(row.stars!=null)line.append(node('small','','累计 '+row.stars+' 星'));
        }
        if(row.stack!=null)line.append(node('small','','持有 '+row.stack));
        if(row.total!=null)line.append(node('small','',tiles?'累计 '+row.total+' 分':totalText(row.total)));
        scores.append(line);
      }
    }
    seats.forEach((seat,j)=>{
      const lane=j===0?0:j<=side?1:j>=n-side?3:2;
      lanes[lane].append(seat);
    });
    middle.append(scores);
    if(wait)middle.append(node('p','sd-wait',wait));
    const nav=node('div','sd-nav');
    function action(text,target){
      const b=node('button','',text);
      b.type='button';
      b.onclick=()=>{
        dismiss();
        if(target&&!target.hidden&&!target.disabled)target.click();
      };
      nav.append(b);
    }
    action('结算明细');
    for(const button of new Set(actions))if(button&&!button.hidden&&!button.disabled)action(button.textContent.trim(),button);
    middle.append(nav);
    table.append(...lanes,middle);
    if(!side)table.classList.add('sd-few');
    dialog.append(table);
    document.body.append(dialog);
    dialog.showModal();
  }
  function online(room,name){
    const g=room.game;
    if(!g||g.phase!=='end'){close();return}
    // A room can also end by leaving or conceding. Only a completed engine
    // result has the public data needed for the dedicated reveals below.
    const key=[room.code,room.rev,room.host,room.ready].join('/');
    if(seen===key)return;
    let hands=g.showdown,common=[];
    if(g.board?.kind==='showdown')hands=g.board.hands.map(p=>p.cards.map(face));
    if(g.bull){
      if(g.bull.phase!=='over'||!g.bull.players.every(p=>p.cards.every(Boolean))){close();return}
      hands=g.bull.players.map(p=>p.cards.map(face));
    }
    if(g.board?.kind==='accord'){
      if(g.board.shown.length!==g.board.chips.length){close();return}
      hands=g.board.shown.slice().sort((a,b)=>a.seat-b.seat).map(p=>p.cards.map(agent));
      common=g.board.common.map(agent);
    }
    const title=String(g.finish||'本局结算').replace(/(\d+) 号位/g,(_,n)=>name(Number(n)-1));
    const actions=room.host===false?[]:['lounge','again'].map(key=>document.getElementById(key));
    const wait=document.getElementById('wait')?.textContent;
    if(g.board?.kind==='twentyfour'){
      if(!g.table){close();return}
      seen=key;
      show({rows:[],title,common:problem(g.board.initial),detail:g.table,actions,wait});
      return;
    }
    if(!hands?.length){close();return}
    if(id==='holdem')common=g.center?.[0]?.cards||[];
    seen=key;
    const rows=hands.map((hand,i)=>({hand,name:name(i),last:g.front?.[i],melds:g.openMelds?.[i],
      flowers:g.rivers?g.benches?.[i]?.flowers:undefined,
      place:id==='shuangkou'?g.details?.[i]?.match(/头游|二游|三游|末游|同负/)?.[0]:undefined,
      scoreUnit:id==='pengyou'||id==='chudi'?g.benches?.[i]?.scoreUnit:undefined,
      starGain:id==='paoyao'?g.benches?.[i]?.starGain:undefined,
      score:id==='zhajinhua'?g.board?.hands?.[i]?.delta:g.bull?.players[i].delta??g.scores?.[i],
      total:id==='zhajinhua'?g.scores?.[i]:g.bull?.players[i].chips}));
    show({rows,me:room.me,tiles:!!g.rivers,title,detail:g.settlement?.summary,common,actions,wait,teams:teamLabels(room.opts?.mode,true)});
  }
  // The individual game owns scoring and navigation. Read the completed
  // result after its normal renderer has populated the controls.
  function solo(state,engine,names,options={}){
    if(!state)return;
    const deal=state.result||state.end||state.history?.at(-1)||state.results?.at(-1)||state;
    if(deal===lastDeal&&(active?.open||pending))return;
    const phase=state.phase??state.stage;
    lastDeal=pending=deal;
    queueMicrotask(()=>{
      if(pending!==deal)return;
      pending=null;
      if((state.phase??state.stage)!==phase)return;
      const tiles=options.tiles;
      const ps=[state.players,state.ps,state.p,state.seats].find(Array.isArray)||[];
      const hands=options.hands||state.hands||ps.map(p=>[...(p.hand??p.h??p.cards??[]),...(id==='jinma'?p.lock||[]:[])]);
      const result=state.result||state.end||(id==='shangyou'?state.results:state.history)?.at(-1)||{};
      const team={guandan:result.after,paoyao:state.score,wsk:result.gain,gouji:result.earned,
        tractor:result.levels,chao:result.levels,whist:state.tricks}[id];
      const bySeat=a=>Array.isArray(a)&&a.length===hands.length&&a.every(Number.isFinite);
      const scores=options.scores||(team?hands.map((_,i)=>team[i%2]):null)||
        (id==='chudi'?state.bill.map(row=>row.points):null)||
        (id==='qianfen'?result.rows?.map(r=>r.gain):null)||
        [result.delta,result.points,result.score,result.earned,result.diff,state.delta,result.levels].find(bySeat);
      const regional=tiles&&id!=='mahjong'?window.RegionalTiles?.scores?.(id,state,engine):null;
      const totals=roundPoints||penalty?[options.totals,pointsTotal(state,result,engine)].find(bySeat):
        [options.totals,regional,state.scores,state.totals,state.total,state.score,state.points,result.total].find(bySeat);
      const gains=id==='whist'?engine.points(state.tricks):null;
      const teamTotals=id==='wsk'&&state.o?.long?result.total:id==='gouji'&&state.limit>1?engine.total(state):
        id==='whist'&&state.mode==='long'?state.total:null;
      const tileName=engine.label||engine.tile||engine.name||engine.face;
      const label=options.label||(tiles?tileName:c=>window.SeatCardLabel(engine,c,state));
      const rows=hands.map((hand,i)=>{
        const player=ps[i],last=state.front?.[i];
        const groups=state.melds?.[i]||player?.melds||player?.sets||player?.ms||player?.meld||player?.m||[];
        const melds=tiles?meldFaces(groups,label):[];
        if(id==='wuhan')for(const m of player?.bonus||[])melds.push(label(m.t));
        const flowers=tiles?(player?.flowers||player?.f||[]).map(t=>label(t)):[];
        // Hold'em player.total is this hand's wager. Only the local player's
        // investment includes rebuys and can be used for a table-wide net.
        const stack=id==='holdem'?player.stack:null;
        const score=id==='holdem'?stack-state.config.stacks[i]:scores?.[i]??player?.delta;
        const total=id==='holdem'?(i===0&&Number.isFinite(state.config.invested)?stack-state.config.invested:null):
          teamTotals?.[i%2]??totals?.[i]??player?.total??player?.chips??player?.stack;
        return {name:typeof names==='function'?names(i):names?.[i]||player?.name,
          hand:hand.map(c=>label(c)),last:last?.map(c=>label(c)),melds,flowers,
          score:Number.isFinite(score)?score:total,total:Number.isFinite(score)&&Number.isFinite(total)?total:undefined,
          scoreUnit:id==='pengyou'?(state.rule?.red?'分':'级'):undefined,
          running:id==='gin'&&state.mode==='match'||id==='eights'&&state.goal>0,
          starGain:id==='paoyao'&&result.award!=null?(i%2===result.winner?result.award:0):undefined,
          stars:id==='paoyao'&&state.goal===6?state.tally?.[i%2]:undefined,
          gain:gains?.[i%2],stack};
      });
      const root=document.querySelector('dialog[open]:not(.sd-dialog)')||document;
      const visible=b=>b.offsetWidth&&!b.disabled;
      const headings=[...root.querySelectorAll('h1,h2,h3')].filter(visible);
      const title=options.title||headings.find(h=>/胜|赢|输|胡|和牌|荒庄|流局|平局|结算|领先|结束|获|出完|负/.test(h.innerText))?.innerText||headings.at(-1)?.innerText;
      const buttons=[...root.querySelectorAll('button')].filter(visible);
      const target=re=>buttons.find(b=>re.test(b.innerText.trim()));
      const actions=[target(/^(返回首页|返回菜单|主菜单|回主菜单|回到菜单|回菜单|回到首页|返回选桌|选桌|回牌馆|回选桌页?|回到选桌|离桌|离开房间)$/),
        target(/^返回房间$/),target(/^(再来|再打|再赛|再战|再航|下一|下局|下副|继续下一|重新开局|重新开始|重开联赛|再开|再玩|新联赛|新一局|查看排名|重打本关|补入 .* 继续)/)];
      const wait=[...root.querySelectorAll('button:disabled')].find(b=>b.offsetWidth&&b.innerText.includes('等待房主'))?.innerText;
      show({rows,tiles,me:Math.max(0,options.me||0),title:title?.trim().slice(0,46),actions,common:options.common,wait,teams:teamLabels(state.mode,false)});
    });
  }
  return {online,show,close,face,agent,solo,problem};
})();
