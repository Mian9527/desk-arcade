'use strict';
window.MJTable=(()=>{
  const R=window.Mahjong,{face,suit}=R;
  const {esc,tile,back,avatar}=window.MJTiles;
  const $=s=>document.querySelector(s);
  const score=n=>n>0?'+'+n:String(n);
  const button=(op,title,style='',props='')=>'<button data-do="'+op+'" class="'+style+'" '+props+'>'+title+'</button>';
  const previous=new Map();
  const set=(id,html)=>{
    if(previous.get(id)!==html){$(id).innerHTML=html;previous.set(id,html)}
  };
  const positions=['south','east','north','west'];
  function melds(p){
    return p.melds.map(m=>{
      const tiles=m.kind==='hidden'?back+(m.t===undefined?back.repeat(2):tile(m.t).repeat(2))+back:
        tile(m.t).repeat(m.kind==='peng'?3:4);
      return '<span class="set">'+tiles+'</span>';
    }).join('');
  }
  function bench(p){
    return '<div class="rack">'+back.repeat(p.count)+melds(p)+'</div>';
  }
  function seats(state){
    const {me,users,game:g}=state;
    return g.players.map((p,i)=>{
      const rel=(i-me+4)%4,u=users.find(v=>v.seat===i),active=g.phase==='play'&&i===g.turn;
      const status=!u?'电脑':!u.online?'重连中':u.auto?'托管':'';
      const out=p.hu&&g.mode==='battle';
      const badge=p.hu?(out?'已胡':'胡 × '+p.hu):p.ready?(g.phase==='exchange'?'已选好':'已定缺'):status;
      return '<div class="seat '+positions[rel]+(active?' current':'')+(out?' out':'')+'">'+
        '<div class="player"><div class="portrait">'+avatar(p.face)+(g.dealer===i?'<em>庄</em>':'')+
        (p.lack===null?'':'<b class="missing s'+p.lack+'">缺'+R.suits[p.lack]+'</b>')+'</div>'+
        '<div class="name"><strong title="'+esc(p.name)+'">'+esc(p.name)+'</strong>'+
        '<b class="points '+(p.total<0?'negative':'')+'">'+score(p.total)+' 分</b></div>'+
        (badge?'<small class="'+(p.hu?'won':'')+'">'+badge+'</small>':'')+
        '</div></div>'+(rel===0?'':'<div class="tiles '+positions[rel]+'">'+bench(p)+'</div>');
    }).join('');
  }
  function rivers({me,game:g}){
    return g.players.map((p,i)=>{
      const pos=positions[(i-me+4)%4];
      const list=p.river.map(id=>tile(face(id),g.last?.id===id?'latest':'')).join('');
      return '<div class="river '+pos+'" aria-label="'+esc(p.name)+'的牌河">'+list+'</div>';
    }).join('');
  }
  function compass({game:g,me}){
    const arr=positions.map((pos,j)=>{
      const side=(j+me)%4,wind='东南西北'[(side-g.dealer+4)%4];
      return '<i class="'+pos+(g.turn===side&&g.phase!=='end'?' active':'')+'">'+wind+'</i>';
    }).join('');
    return '<div class="plate">'+arr+'<strong>'+g.left+'</strong><small>余牌</small></div>';
  }
  function stage(state,sel,auto){
    const {me,game:g}=state,p=g.players[me],phase=g.phase;
    if(phase!=='exchange'&&phase!=='lack')return '';
    const ready=g.players.filter(v=>v.ready).length;
    const pending='<span class="readyCount">'+ready+' / 4</span>';
    const picked=p.give||sel;
    if(phase==='exchange'){
      const fill=Array.from({length:3},(_,i)=>picked[i]===undefined?'<i></i>':tile(face(picked[i]))).join('');
      return '<div class="choose"><h2>换三张</h2><div class="switchTiles">'+fill+'</div><p>'+
        (p.ready?'等待其他人选牌 '+pending:'选三张同花色的牌')+'</p></div>';
    }
    const suitIds=R.bySuit(p.hand),recommend=R.suggestLack(p.hand);
    const options=R.suits.map((s,i)=>button('lack','<b>'+s+'</b><small>'+suitIds[i].length+' 张</small>'+
      (recommend===i?'<em>推荐</em>':''),'suit s'+i,'aria-label="缺'+s+'" data-suit="'+i+'"')).join('');
    const dir=R.directions[g.direction];
    return '<div class="choose"><div class="received"><span>'+dir+'换入</span>'+p.received.map(id=>tile(face(id))).join('')+
      '</div><h2>'+(p.ready?'已定缺'+R.suits[p.lack]:'选择定缺')+'</h2>'+
      (p.ready||auto?'<p>等待其他人定缺 '+pending+'</p>':'<div class="suits">'+options+'</div>')+'</div>';
  }
  function hand(state,sel,auto){
    const {me,game:g}=state,p=g.players[me],a=g.actions;
    const swap=g.phase==='exchange',lack=g.phase==='lack',draw=p.drawn;
    const chosen=swap&&p.give?p.give:sel;
    const order=id=>id===draw?3:id>=108?0:suit(face(id))===p.lack?2:1;
    const ids=p.hand.slice().sort((a,b)=>order(a)-order(b)||a-b);
    const target=swap&&chosen.length?suit(face(chosen[0])):null;
    return (p.melds.length?'<span class="myMelds">'+melds(p)+'</span>':'')+ids.map(id=>{
      const t=face(id),picked=chosen.includes(id),received=lack&&p.received.includes(id),missing=p.lack===suit(t);
      const deny=swap?(t===27||target!==null&&suit(t)!==target):a?.legal&&!a.legal.includes(id);
      const can=!auto&&a&&!deny&&(swap||a.legal);
      const cls=(id===draw?' drawn':'')+(picked?' picked':'')+(deny?' dim':'')+(received?' incoming':'')+(missing?' forced':'');
      const mark=received?'换入':swap&&t===27?'癞':missing?'缺':t===27?'癞':'';
      return '<button class="piece'+cls+'" data-id="'+id+'" aria-label="'+R.name(t)+'" aria-pressed="'+picked+'" '+
        (can?'':'disabled')+'>'+tile(t)+(mark?'<em>'+mark+'</em>':'')+'</button>';
    }).join('');
  }
  function visibleWaits(g,p,selected){
    if(!['play','react'].includes(g.phase))return '';
    const hand=selected.length?p.hand.filter(id=>id!==selected[0]):p.hand;
    const list=R.waits(hand,p.melds,p.lack,g.red);
    if(!list.length)return '';
    const publicFaces=g.players.flatMap(q=>q.river.concat(q.won,q.melds.flatMap(m=>m.t===undefined?[]:Array(m.kind==='peng'?3:4).fill(m.t*4))));
    const seen=R.count(p.hand.concat(publicFaces));
    const live=list.filter(w=>seen[w.t]<4);
    if(!live.length)return '<div class="listens">听牌已出完</div>';
    const html=live.length>9?'<b>'+live.length+' 种</b>':live.map(w=>tile(w.t)+'<small>×'+(4-seen[w.t])+'</small>').join('');
    return '<div class="listens"><span>听</span>'+html+'</div>';
  }
  function actions(state,sel,auto){
    const {me,game:g,host}=state,a=g.actions,p=g.players[me];
    if(g.phase==='end')return button('result','查看结算','gold');
    if(auto)return '<div id="prompt">托管中</div>';
    if(g.phase==='exchange')return a?button('suggest','推荐')+button('exchange','确认换牌 '+sel.length+'/3','gold',sel.length===3?'':'disabled'):'';
    if(g.phase==='lack')return '';
    let msg='',buttons='';
    if(g.phase==='react'&&a){
      const o=g.offer;
      msg=esc(g.players[o.from].name)+(o.rob?' 补杠':' 打出')+tile(o.t);
      buttons+=button('pass','过');
      if(a.peng)buttons+=button('peng','碰','jade');
      if(a.kong)buttons+=button('kong','杠','gold');
      if(a.hu)buttons+=button('hu','胡 ×'+a.hu.points,'hu');
    }else if(g.phase==='play'&&a){
      msg=p.hu?'胡后打新牌':R.missing(p.hand,p.lack)?'先打缺门 · '+R.suits[p.lack]:'轮到你出牌';
      if(!p.hu)buttons+=button('suggest','提示');
      for(const k of a.kongs)buttons+=button('kong',(k.kind==='hidden'?'暗杠':'补杠')+tile(k.t),'jade','data-t="'+k.t+'"');
      buttons+=button('discard','出牌','gold',sel.length?'':'disabled');
      if(a.hu)buttons+=button('hu','自摸 ×'+a.hu.points,'hu');
    }else if(p.hu&&g.mode==='battle'){
      msg='已胡牌 · 观战中';
      if(state.solo&&host&&!state.fast)buttons+=button('speed','加速');
    }else if(g.phase==='react')msg='等待其他玩家回应';
    else msg=esc(g.players[g.turn].name)+' 出牌中';
    return '<div class="decision'+(a?' myTurn':'')+'"><div id="prompt" role="status">'+msg+'</div>'+buttons+'</div>';
  }
  function last(state){
    const {game:g}=state,last=g.last;
    if(!last||g.phase==='end'||g.phase==='react'&&g.actions)return '';
    const kind={peng:'碰',hidden:'暗杠',added:'补杠',open:'直杠',self:'自摸',hu:'胡',rob:'抢杠胡',discard:'打出'}[last.kind];
    const t=last.id===undefined?last.t:face(last.id);
    const who=last.winners||[last.seat];
    return '<div class="lastMove" data-event="'+(last.id??g.step)+'"><strong>'+who.map(i=>esc(g.players[i].name)).join('、')+'</strong>'+kind+
      (t===undefined?'':tile(t))+'</div>';
  }
  // Preserve the physical buttons while sorting, selecting or toggling a hint.
  // A picked tile can then lift and settle without rebuilding the whole rack.
  function syncHand(html){
    if(previous.get('#hand')===html)return;
    const holder=$('#hand'),template=document.createElement('template');
    template.innerHTML=html;
    const old=new Map([...holder.querySelectorAll('.piece')].map(b=>[b.dataset.id,b]));
    const list=[...template.content.children].map(b=>{
      const item=old.get(b.dataset.id);
      if(!item)return b;
      item.className=b.className;
      item.disabled=b.disabled;
      item.setAttribute('aria-pressed',b.getAttribute('aria-pressed'));
      const mark=item.querySelector('em'),next=b.querySelector('em');
      if(mark?.textContent!==next?.textContent){mark?.remove();if(next)item.append(next)}
      return item;
    });
    const keep=new Set(list);
    for(const b of [...holder.children])if(!keep.has(b))b.remove();
    list.forEach((b,i)=>{if(holder.children[i]!==b)holder.insertBefore(b,holder.children[i]||null)});
    previous.set('#hand',html);
  }
  function controls(state,sel,auto){
    const {me,game:g}=state,p=g.players[me];
    set('#stage',stage(state,sel,auto));
    syncHand(hand(state,sel,auto));
    set('#actions',actions(state,sel,auto));
    set('#mySets',visibleWaits(g,p,sel));
  }
  function render(state,sel,auto,prev){
    const before=window.MJMotion.capture(prev,state);
    const g=state.game;
    $('#felt').dataset.phase=g.phase;
    set('#seats',seats(state));
    set('#rivers',rivers(state));
    set('#compass',compass(state));
    set('#event',last(state));
    controls(state,sel,auto);
    window.MJMotion.play(before,state);
  }
  return {render,controls,button,score,melds};
})();
