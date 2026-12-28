'use strict';
const letters=['A','B','C'];
function clock(g){
  const el=$('#clock');if(!el)return;
  const time=g.until?Math.max(0,Math.ceil((g.until-Date.now()-offset)/1000)):0;
  el.textContent=time+'s';el.classList.toggle('hurry',time<=5);
}
function topbar(g){
  return '<header class="bar tablebar"><div class="round-info">'+ib('leave','退出本局','door')+
    '<div><b>第 '+g.round+' / '+g.rounds+' 仓</b><div class="progress">'+
    Array.from({length:g.rounds},(_,i)=>'<i class="'+(i<g.round?'on':'')+'"></i>').join('')+'</div></div>'+
    (g.until?'<strong id="clock"></strong>':'')+'</div>'+
    '<div class="warehouse"><h2>'+g.title+'</h2><b>'+icon('rise')+g.market+'</b></div>'+tools(true)+'</header>';
}
function players(r){
  const g=r.game;
  return '<div class="bidders">'+g.players.map(p=>{
    const me=p.i===g.you,won=g.winner===p.i;
    let status='';
    if(p.quit)status='已离场';
    else if(!p.bot&&!r.members[p.i]?.online)status='离线';
    else if(g.phase==='bid')status=p.done?'已封标':'估价中';
    else if(g.phase==='duel')status=p.bid?'首标 '+number(p.bid):'弃拍';
    else if(g.phase==='settle')status=p.delta!==0?delta(p.delta):p.raise?'出价 '+number(p.raise):'未拍下';
    else status=p.raise?'出价 '+number(p.raise):'弃拍';
    return '<div class="bidder '+(me?'me ':'')+(won?'won ':'')+(g.phase==='duel'&&g.leaders.includes(p.i)?'finalist':'')+'">'+face(p.face,p.portrait)+
      '<div class="person"><b>'+(me?'你':esc(p.name))+'</b>'+coin(p.cash)+'</div><div class="status">'+
      (won?icon('crown'):'')+'<span>'+status+'</span></div></div>';
  }).join('')+'</div>';
}
function crates(g,me,previous,changed){
  const inspect=g.phase==='bid'&&me.bid===null;
  const guess=g.phase==='duel'&&!g.leaders.includes(g.you)&&me.guess===null;
  const unpack=['sale','settle'].includes(g.phase);
  const extra=g.look.length===1&&g.lenses>0;
  const hasLens=!g.look.length||extra;
  return '<div class="stock">'+g.crates.map(({item,...c},i)=>{
    const action=guess?'guess':inspect&&!item&&hasLens?'inspect':'';
    const newest=item&&(!previous?.crates?.[i]?.item||previous.round!==g.round);
    const best=unpack&&item.price===Math.max(...g.crates.map(c=>c.item.price));
    const title=item?item.name:c.grade+' · '+c.type;
    const tag=item?item.condition:c.low+' – '+number(c.high);
    const control=guess?'选 '+letters[i]:action==='inspect'?extra?'用复验券':'免费验货':'';
    const marked=me.guess===i;
    const o=g.order,order=o.box===i&&!unpack&&!(g.phase==='duel'&&!g.leaders.includes(g.you));
    const orderLabel=order?'<span class="order '+(o.hit===null?'':o.hit?'fulfilled':'missed')+'">'+
      icon(o.hit?'check':'tag')+(o.hit===true?'私单 +'+o.bonus:o.hit===false?'私单未中':o.name+' +'+o.bonus)+'</span>':'';
    const theme=item?(item.price>=1000?'gold':item.price>=500?'blue':'green'):'';
    const value=item?coin(item.price):'<span class="range">'+tag+'</span>';
    const html='<div class="label"><span class="letter">'+letters[i]+'</span><span>'+title+'</span></div>'+
      '<div class="goods '+theme+'"><div class="halo"></div><span class="plinth"></span>'+sprite(item?'loot':'boxes',item?item.id:c.box)+orderLabel+
      (best?'<span class="best">'+icon('crown')+'最贵</span>':'')+'</div>'+
      '<div class="ticket">'+(item?'<span class="condition">'+tag+'</span>':'')+value+'</div>'+
      (control?'<span class="scan">'+icon(guess?'star':'glass')+control+'</span>':marked?'<span class="scan marked">'+icon('check')+'你的选择</span>':'<span class="scan placeholder"></span>');
    const cls='crate '+(action?'live ':'')+(newest?'reveal ':'')+(changed&&g.phase==='bid'?'arrive ':'')+(marked?'marked':'');
    return button(action||'none',html,cls,(action?'':'disabled ')+'style="--delay:'+(i*(unpack?135:60))+'ms" data-v="'+i+'" aria-label="'+letters[i]+' 箱 '+title+' '+(item?item.price:tag)+(order?' 私单 '+o.name+' 加 '+o.bonus:'')+' '+control+'"');
  }).join('')+'</div>';
}
const limit=(v,min,max)=>Math.min(max,Math.max(min,Math.round(v/10)*10));
function setPrice(v){
  const range=$('#range');if(!range)return;
  draft=limit(v,+range.min,+range.max);
  range.value=draft;
  range.style.setProperty('--fill',(range.max===range.min?100:(draft-range.min)*100/(range.max-range.min))+'%');
  $('#amount').textContent=number(draft);
  const gain=room.game.estimate-draft;
  $('#margin').innerHTML='预计盈亏 '+delta(gain);
  document.querySelectorAll('.preset button').forEach(b=>b.classList.toggle('selected',draft===+b.dataset.v));
}
function controls(g,me){
  const duel=g.phase==='duel';
  const lead=g.players[g.leaders[0]];
  const min=duel?lead.bid+10:g.reserve,max=me.cash;
  const info='<div class="valuation"><div>整仓估价</div>'+coin(g.estimate)+'<small>'+(duel?'首标最高 '+number(lead.bid):'起拍 '+number(g.reserve))+'</small></div>';
  if(max<min)return info+'<b>余额不足，可参与猜宝</b>'+button('skip','弃拍','btn sea');
  const price=v=>limit(v,min,max);
  if(draft===null)draft=price(duel?min:g.estimate*.8);
  const presets=duel?[[min,'+10'],[min+40,'+50'],[min+140,'+150']]:
    [[g.estimate*.7,'七折'],[g.estimate*.8,'八折'],[g.estimate*.9,'九折']];
  return info+'<div class="input-wrap"><div class="price-box">'+ib('step','减少 10','minus','step').replace('data-do=','data-v="-10" data-do=')+
    '<div><b id="amount"></b><small id="margin"></small></div>'+
    ib('step','增加 10','plus','step').replace('data-do=','data-v="10" data-do=')+'</div>'+
    '<input id="range" aria-label="整仓出价" type="range" step="10" min="'+min+'" max="'+max+'" value="'+draft+'"></div>'+
    '<div class="preset">'+presets.map(([v,label])=>button('price',label,'','data-v="'+price(v)+'"')).join('')+'</div>'+
    '<div class="confirm-bid">'+button('skip',duel?(lead.i===g.you?'守价':'不跟'):'弃拍','btn quiet')+
    button(duel?'raise':'bid',icon('gavel')+(duel?'暗加价':'投暗标'),'btn primary')+'</div>';
}
function message(g,me){
  const mine=g.winner===g.you,w=g.players[g.winner],lead=g.players[g.leaders[0]];
  if(g.phase==='bid'){
    if(me.done)return ['暗标已封存','等待其他玩家投标'];
    if(!g.look.length)return ['点一箱免费验货','三箱一起拍，开出私单商品有额外收入'];
    if(g.look.length===1&&g.lenses)return [g.order.hit?'私单奖励已计入估价':'整仓估价已更新','再验一箱会用掉复验券，剩 '+g.lenses+' 张'];
    return [g.order.hit?'私单奖励已计入估价':'验货完成','整仓投标，出价前两名进入决胜轮'];
  }
  if(g.phase==='duel'){
    if(!g.leaders.includes(g.you))return me.done?['已选 '+letters[me.guess]+' 箱','等待揭晓']:['哪一箱最贵？','点箱子猜宝，猜中赚 '+g.bonus+' 金币'];
    if(me.done)return ['出价已锁定','等待开仓'];
    return [lead.i===g.you?'你暂时领先':'你进入了决胜轮',lead.i===g.you?'守价或再加一次，对方看不到你的选择':'仅一次暗加机会，同价时首标领先者胜'];
  }
  if(g.phase==='sale')return [mine?'你拍下了整仓':esc(w.name)+' 正在出货','成交 '+number(w.raise)+' · 货值 '+number(g.total)+(g.extra?' · 私单 +'+g.extra:'')];
  if(g.phase==='settle'){
    const r=g.result,got=me.guess!==null&&me.delta>0;
    return [w?(mine?'你':esc(w.name))+(r.risk?r.hit?' 寄卖大赚':' 寄卖遇冷':' 直接出货'):'本仓流拍',
      (got?'猜宝 +100':me.guess!==null?'猜宝未中':mine?'藏品已收录':me.raise?'你的出价 '+number(me.raise):'未投标')+(r.bonus?' · '+r.order+' 私单 +'+r.bonus:'')];
  }
}
function dock(g,me){
  const [head,sub]=message(g,me);
  let content='',cls='';
  const wait='<span class="ellipsis">等待其他玩家</span>';
  if(g.phase==='bid'||g.phase==='duel'){
    if(me.done){
      content='<b>'+icon('check')+' '+(g.phase==='bid'?(me.bid?'已投 '+number(me.bid):'已弃拍'):me.guess!==null?'已猜宝':'已出价 '+number(me.raise))+'</b>'+wait;
    }else if(g.phase==='duel'&&!g.leaders.includes(g.you)){
      content='<div class="guess-keys">'+letters.map((letter,i)=>button('guess',letter+' 箱','btn sea','data-v="'+i+'"')).join('')+'</div>';
    }else{content=controls(g,me);cls='offering';}
  }else if(g.phase==='sale'){
    if(g.winner===g.you){
      cls='selling';
      content=button('sell','<span>直接出货</span><b>'+delta(g.safe-me.raise)+'</b>','btn sea sale','data-v="safe"')+
      button('sell','<span>夜市寄卖</span><div><b>'+g.odds+'% '+delta(g.high-me.raise)+'</b><b>'+(100-g.odds)+'% '+delta(g.low-me.raise)+'</b></div>','btn primary sale','data-v="risk"');
    }else content='<span>直接出货盈亏 '+delta(g.safe-g.players[g.winner].raise)+'</span>'+wait;
  }else{
    cls='receipt';
    const w=g.players[g.winner],r=g.result;
    content='<div class="amounts">'+(w?'<div>成交<b>'+number(r.bid)+'</b></div><div>出货<b>'+number(r.sold)+'</b></div>':'<div>总货值<b>'+number(r.total)+'</b></div>')+
      '<div>本仓盈亏'+delta(me.delta)+'</div></div>'+
      button('next',me.done?'等待其他玩家':(g.round===g.rounds?'看排名':'下一仓')+icon('arrow'),'btn primary',me.done?'disabled':'');
  }
  return '<div class="dock '+cls+'"><div class="guide"><h3>'+head+'</h3><span>'+sub+'</span></div><div class="operation">'+content+'</div></div>';
}
function play(r,changed,previous){
  const g=r.game,me=g.players[g.you];
  if(previous?.look.length!==g.look.length)draft=null;
  main.className='game';
  main.innerHTML=topbar(g)+players(r)+crates(g,me,previous,changed)+dock(g,me);
  if($('#range')){
    $('#range').oninput=e=>setPrice(+e.target.value);
    setPrice(draft);
  }
  clock(g);
}
function results(r){
  const g=r.game,me=g.players[g.you],mine=g.ranked.find(p=>p.i===g.you).place;
  const winner=g.players[g.ranked[0].i];
  main.className='waiting';
  main.innerHTML='<section class="finish"><div class="winner">'+icon('crown')+'<h2>'+(mine===1?'你是捡漏王':esc(winner.name)+' 夺冠')+'</h2></div>'+
    '<h3>你排第 '+mine+' 名　净收益 '+delta(me.cash-g.start)+'</h3>'+
    '<div class="podium">'+g.ranked.map(({i,place})=>{
      const p=g.players[i];
      return '<div class="place '+(i===g.you?'my-place':'')+'"><b>'+place+'</b>'+face(p.face,p.portrait)+'<strong>'+(i===g.you?'你':esc(p.name))+'</strong><span>拍下 '+p.won+' 仓</span>'+coin(p.cash)+'</div>';
    }).join('')+'</div><div class="result-links">'+button('ledger',icon('book')+'五仓明细','link')+button('board',icon('trophy')+'排行榜','link')+'</div>'+
    '<div class="pair">'+button('leave','回大厅','btn quiet')+
    button('again',r.members[g.you].again?'等待好友':'再来一局','btn primary',r.members[g.you].again?'disabled':'')+'</div></section>';
}
function ledger(g){
  pop('五仓明细','<div class="records">'+g.history.map((x,i)=>'<article><div><b>'+(i+1)+'　'+x.title+'</b>'+delta(x.delta[g.you])+'</div><div><span>'+
    (x.who===null?'流拍':(x.who===g.you?'你':esc(g.players[x.who].name))+'　'+number(x.bid)+' → '+number(x.sold))+'</span><div>'+x.goods.map(id=>sprite('loot',id)).join('')+'</div></div></article>').join('')+'</div>');
}
