'use strict';
(() => {
  const E=Dongma,{rules,names,verbs,label,open,exposed,waits,remove}=E;
  const $=id=>document.getElementById(id),page=$('page'),sheet=$('sheet');
  const key='dongma.table.v1';
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:names}));
  let saved=null,s=null,id='ice',timer,held=false,selected=-1,tip='',hintMove='',fast=false,sound=true,ctx,mode='',returnMode='';
  let order=[],audioKey='dongma.sound';
  try{
    const raw=localStorage.getItem(key);
    sound=localStorage.getItem(audioKey)!=='0';
    saved=E.restore(raw);
    if(raw&&!saved)$('save').textContent='存档损坏，已忽略';
    if(saved)id=saved.id;
  }catch{$('save').textContent='存储不可用'}
  function save(){
    saved=s;
    try{localStorage.setItem(key,E.pack(s));$('save').textContent='已存盘'}
    catch{$('save').textContent='仅本页可续玩'}
  }
  function tone(kind){
    if(!sound)return;
    try{
      ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume();
      const tones=kind==='hu'?[392,494,587,784]:kind==='ready'?[523,784]:kind==='tile'?[470,325]:[620];
      tones.forEach((hz,i)=>{
        const o=ctx.createOscillator(),g=ctx.createGain(),time=ctx.currentTime+i*(kind==='tile'?.033:.094);
        o.type=kind==='tile'?'triangle':'sine';o.frequency.setValueAtTime(hz,time);
        o.frequency.exponentialRampToValueAtTime(hz*(kind==='tile'?.48:1),time+.065);
        g.gain.setValueAtTime(.064,time);g.gain.exponentialRampToValueAtTime(.0001,time+(kind==='tile'?.085:.32));
        o.connect(g);g.connect(ctx.destination);o.start(time);o.stop(time+.36);
      });
    }catch{}
  }
  const btn=(k,title,cls='')=>'<button data-do="'+k+'" class="'+cls+'">'+title+'</button>';
  const signed=x=>x>0?'+'+x:x;
  const face=t=>t<0?'':window.MJTiles.face(label(t));
  const tile=(t,c='')=>'<span class="tile mj-stone '+(t<0?'back':c)+'" title="'+(t<0?'暗杠':label(t))+'">'+face(t)+'</span>';
  function melds(p,hide){
    return p.m.map(g=>'<span class="group" title="'+verbs[g.k]+'"><small>'+verbs[g.k]+'</small>'+g.a.map(t=>tile(hide&&g.k==='dark'?-1:t)).join('')+'</span>').join('');
  }
  const desc={
    ice:'112 张 · 吃碰开门，可缺一门。报听看宝，三张同牌亮出就换宝。',
    snow:'112 张 · 每多一家听，多亮一宝。自摸自己翻的大宝加番，不换宝。',
    pine:'136 张 · 三门齐，可立胡。首巡能下蛋，报听正好等宝可直接胡。',
    red:'136 张 · 三门齐，吃碰开门，不必报听。边、夹、单独听加番，末四张分张。',
    drum:'136 张 · 先碰或明杠才能吃牌。其余沿用沈阳边夹单桌。',
    gap:'自定挑战 · 只认顺子中张，边、单、对倒都不胡。较易流局。'
  };
  function menu(){
    clearTimeout(timer);held=false;mode='';s=null;window.ArcadeSolo?.active(false);
    $('stop').hidden=true;
    page.innerHTML='<section class="home"><div class="art"><div class="mast"><small>松花江畔　 /　 冬夜茶社</small><h1>东北麻将</h1><p>一人对三家电脑　·　家庭积分</p></div></div>'+
      '<div class="book"><div class="eyebrow">挑一张桌　 /　 地方玩法选编</div><div class="options">'+
      Object.entries(rules).map(([k,r])=>btn('pick-'+k,'<b>'+r.city+'</b><span>'+r.title+'</span>',id===k?'chosen':'')).join('')+
      '</div><p class="description">'+desc[id]+'</p><div class="buttons">'+btn('new-1','开一局','primary')+btn('new-8','八局联赛')+'</div>'+
      (saved?btn('resume','续玩 · '+rules[saved.id].city+' '+rules[saved.id].title+'　'+saved.round+' / '+saved.limit+(saved.result?' 结算':''),'resume'):'')+
      '<div class="foot">'+btn('help','新手教学与计分 ›')+'<span>本机自动存盘</span></div></div></section>';
  }
  function resetHand(){
    selected=-1;hintMove='';tip='';order=s.ps[0].h.slice();
  }
  function start(game){
    mode='';s=game;id=s.id;held=false;resetHand();save();$('stop').hidden=false;run();
  }
  function moveLabel(a){
    const [k,t]=a.split(':');
    if(k==='chi')return '吃 '+[0,1,2].map(j=>(+t+j)%9+1).join('')+label(+t)[1];
    if(k==='hu')return s.phase==='play'?'自摸胡':'胡 '+label(s.last);
    return verbs[k]+(t!==undefined?' '+label(+t):'');
  }
  function seat(i){
    const p=s.ps[i],turn=i===s.turn,who=['本家','下家','对家','上家'][i];
    return '<section class="seat seat'+i+(turn?' turn':'')+'"><div class="caption"><strong>'+names[i]+'</strong><span>'+who+' '+signed(s.result?.total[i]??s.score[i])+' 分</span>'+
      (s.dealer===i?'<b>庄</b>':'')+(p.ready?'<b>听</b>':'')+
      (i?'<small>手牌 '+p.h.length+'</small>':'')+'</div><div class="meld">'+melds(p,!!i)+'</div><div class="river">'+(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')+''+
      p.river.map((t,j)=>tile(t,turn&&s.phase==='claim'&&j===p.river.length-1?'fresh':'')).join('')+'</div></section>';
  }
  function compass(){
    const r=rules[id],show=E.shown(s,0),p=s.ps[0];
    const big=s.phase==='play'?(s.turn===0?s.draw:null):s.last;
    let a=s.phase==='play'?(s.turn?names[s.turn]+' 思考中':s.draw===null?'请出牌':'你摸到'):names[s.turn]+(s.phase==='rob'?' 补杠':' 打出');
    if(s.result)a='本局结束';
    return '<div class="compass"><div class="counter">余 <b>'+s.wall.length+'</b> 张</div>'+
      '<div class="focus">'+(big!==null?tile(big,'featured'):'<i class="flake">❄</i>')+'<div>'+a+'<strong>'+(big!==null?label(big):s.log[0])+'</strong></div></div>'+
      '<div class="reserve">'+(r.bao?(p.ready?'宝 '+show.map(t=>tile(t)).join(''):'报听后见宝'):'无宝 · 末四张分张')+'</div></div>';
  }
  function handButtons(a){
    const t=order[selected],our=a.some(x=>x.startsWith('out:')),p=s.ps[0];
    let ops=a.filter(z=>!z.startsWith('out:')&&!z.startsWith('ready:'));
    if(our&&p.ready)ops.push('out:'+s.draw);
    else if(our&&t!==undefined){
      if(a.includes('ready:'+t))ops.push('ready:'+t);
      ops.push('out:'+t);
    }
    const my=order.map((b,j)=>{
      const enabled=a.includes('out:'+b)&&!p.ready, ready=a.includes('ready:'+b);
      return '<button class="tile mj-stone handtile'+(j===selected?' up':'')+(ready?' canlisten':'')+
        (s.turn===0&&s.phase==='play'&&s.draw===b&&order.lastIndexOf(b)===j?' drawn':'')+'" data-do="select-'+j+'" aria-label="'+label(b)+(ready?' 可报听':'')+'" title="'+label(b)+'"'+(enabled?'':' disabled')+'>'+face(b)+'</button>';
    }).join('');
    const plain=our&&!p.ready?'点牌选中，再点打出'+(a.some(z=>z.startsWith('ready:'))?' · 金点可报听':''):
      p.ready&&our?'已报听 · 只能摸切或胡':a.length&&s.phase!=='play'?names[s.turn]+(s.phase==='rob'?' 补杠 ':' 打出 ')+label(s.last)+' · 请选择行动':a.length?'请选择行动':'等待行牌';
    const r=rules[id],all=p.h.concat(exposed(p.m));
    let h=p.h;
    if(our&&(t!==undefined||p.ready))h=remove(h,p.ready?s.draw:t);
    const w=waits(r,h,p.m), line=w.length?'等 '+w.map(label).join('、'):'';
    const badges=[open(p.m)?'已开门':r.open?'待开门':'可立胡',all.some(E.terminal)?'有幺九':'缺幺九',E.colors(all)+' / '+r.suits+' 门'];
    return '<section class="rack"><div class="prompt"><span aria-live="polite">'+(tip||plain)+'</span><strong>'+line+'</strong></div>'+
      '<div class="hand">'+my+'</div><div class="controls"><div class="facts">'+badges.join(' · ')+'</div><div class="acts">'+
      ops.map(z=>btn('move-'+z,moveLabel(z),z==='hu'||z.startsWith('ready:')||z.startsWith('out:')?'primary':hintMove===z?'lit':'')).join('')+
      (our&&!p.ready&&t!==undefined?btn('clear','取消选牌'):'')+'</div><div class="tools">'+btn('sort','理牌')+btn('hint','提示')+'</div></div></section>';
  }
  function board(a){
    const r=rules[id];
    page.innerHTML='<div class="game"><div class="strip"><strong>'+r.city+' · '+r.title+'</strong><span>第 '+s.round+' / '+s.limit+' 局</span>'+
      '<span class="recent">'+s.log.slice(0,2).join('　/　')+'</span>'+btn('speed',fast?'快速':'常速')+'</div>'+
      '<div class="felt">'+[2,3,1,0].map(seat).join('')+compass()+'</div>'+handButtons(a)+'</div>';
  }
  function run(){
    clearTimeout(timer);
    const a=E.legal(s,0);
    board(a);
    window.ArcadeSolo?.active(!s.result&&!held);
    if(s.result){$('stop').hidden=true;return summary()}
    if(held)return;
    if(a.length&&!(a.length===1&&['skip','sea'].includes(a[0])))return;
    timer=setTimeout(()=>act(undefined),fast?90:s.phase==='play'?430:330);
  }
  function act(a){
    if(held||!s||s.result)return;
    if(a!==undefined&&!E.legal(s,0).includes(a)){tip='当前不能这样出牌，请按提示操作';board(E.legal(s,0));return}
    E.advance(s,a);resetHand();save();
    tone(s.result?'hu':s.phase==='claim'?'tile':'tap');run();
  }
  function hint(){
    const v=E.view(s,0),z=E.advise(v);
    if(!z){tip='请等待其他玩家行动';board(v.moves);return}
    hintMove=z;
    if(z.startsWith('ready:')||z.startsWith('out:'))selected=order.indexOf(+z.split(':')[1]);
    tip='建议'+moveLabel(z)+' · '+(z==='hu'?'本桌胡牌条件已齐':z.startsWith('ready:')?'锁牌后可见宝':z.startsWith('out:')?'兼顾搭子、花色和幺九':z==='skip'?'暂留手里搭子':'优先做成一组');
    board(v.moves);
  }
  function modal(k,title,body){
    held=true;clearTimeout(timer);mode=k;window.ArcadeSolo?.active(false);
    sheet.innerHTML='<h2 id="headline">'+title+'</h2>'+body;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  function close(){
    sheet.close();mode='';held=false;
    if(s&&!s.result)run();
  }
  function pause(){
    if(!s||s.result||held)return;
    modal('pause','歇会儿再打','<p>'+rules[id].city+' · 第 '+s.round+' 局。牌局已停，手动继续。</p><div class="buttons">'+btn('continue','继续游戏','primary')+btn('help','玩法')+btn('restart','重新开始')+btn('menu','回选桌页')+'</div>');
  }
  function help(){
    returnMode=mode;
    const r=rules[id];
    modal('help','从第一手开始','<p>四人逆时针轮流，庄家先打。系统代摸，每次打掉一张。凑出四组和一对将，杠也只算一组。顺子是同门连号，刻子是三张一样。</p>'+
      '<div class="example">'+[3,5].map(t=>tile(t)).join('')+' 等 '+tile(4)+'　四万、六万夹五万</div>'+
      '<p>只能吃上家，三家都能碰、杠、胡。胡优先，再碰杠，最后吃。同胡按出牌者下家起截胡。过胡到下次自摸牌前不能接炮。碰后有第四张可补杠，别家能抢胡。暗杠不开门。</p>'+
      '<h3>'+r.city+' · '+r.title+'</h3><p>'+desc[id]+'</p><p>各桌都要幺九（风字也算）和刻或杠，中发白作将可代刻。'+
      (r.ready?'红中是唯一字牌。至少两门数牌，报听前须带幺九，成胡要有顺。不能只留一张手牌。必须报听，听后摸宝可顶所等牌，别家打出的宝按原牌算。'+(id==='ice'?'末张为宝，河与亮组出现另三张就取尾牌换宝。':'尾四张按报听次序亮给听家。自己亮的为大宝，其余为小宝。'):
      '万筒条都要有，只有飘胡（全刻杠）可只留一张。'+(r.bao?'立胡指不开门也能胡。报听可看尾宝，所等牌是宝则直接对宝，之后自摸宝可代等牌。不报听也可正常胡。':'开门后可胡。末四张只摸不打，不能杠。'))+'</p>'+
      '<p>'+(r.bao?'报听后锁牌，只能打刚摸的牌或胡。金点表示打出该牌可报听，先选中再点“报听”。':'')+
      (!r.ready?'首次摸打时可亮四风作旋风杠，或亮中发白作喜杠。'+(r.bao?'三门的幺或九也可下蛋。':'')+'这类组合算一组，不开门，四张才补牌。':'')+'</p>'+
      '<h3>家庭记分</h3><p>每份从 1 分起，每番翻倍，最多 8 番。自摸、庄家参与、点炮方、杠上花、抢杠各加一番。'+
      (r.ready?'单等夹张加一，摸宝加一（大宝加二），夹张正是自摸宝再加一。':
      '独等边、夹或单吊加一。'+(r.bao?'立胡加一，飘胡、摸宝或对宝加二。':'单胡幺九、海底、输家闭门、箭刻各加一。飘胡加三，手把一改加四。明杠加一，暗杠加二，箭杠再加一，旋风和喜杠各加二。'))+
      (r.bao?'三家各计，明杠和特殊杠每家另给 1 分，暗杠 2 分，流局也计。':'自摸三家给，接炮只计点炮家。')+
      '庄胡或流局连庄，闲家胡轮庄。八局总分最高者胜。地方玩法选编，尾牌和番表按本桌简化。</p>'+
      '<p>点牌选中，再点同一张或点“出”打出，点“取消选牌”撤回选择。键盘 ← → 选牌，回车出牌，H 提示，空格过，Esc 暂停。离开页面后需手动继续。</p>'+btn('back','知道了','primary'));
    window.ArcadeSolo?.guide?.('#headline');
  }
  function summary(){
    globalThis.ArcadeShowdown?.solo(s,E,names,{tiles:true});
    const {winner:w,from,detail:d,fan,bills,delta,total}=s.result,done=s.round===s.limit;
    const win=w>=0,p=s.ps[w],top=Math.max(...total);
    const title=win?(w===0?'你胡了':names[w]+'胡牌'):'流局';
    let body='';
    if(win){
      const hand=from<0&&!d.hit?remove(p.h,d.t):p.h;
      body='<p>'+(d.hit?'对宝':from<0?'自摸':names[from]+'点炮')+' · '+label(d.t)+(d.t!==d.as?' 当 '+label(d.as):'')+'</p>'+
        '<div class="example">'+melds(p,false)+E.sorted(hand).map(t=>tile(t)).join('')+tile(d.t,'fresh')+'</div>'+
        '<p>'+(fan.map(([k,n])=>k+' +'+n).join('　')||'平胡')+'　共 '+fan.reduce((n,f)=>n+f[1],0)+' 番（另算各家加番）</p>';
    }
    if(done&&s.limit>1)body+='<h3>八局冠军 · '+names.filter((_,i)=>total[i]===top).join('、')+'</h3>';
    body+='<table><tr><th>座次</th><th>本局（分）</th><th>累计（分）</th></tr>'+E.seats.map(i=>'<tr><td>'+names[i]+(i===s.dealer?' · 庄':'')+'</td><td>'+signed(delta[i])+'</td><td>'+signed(total[i])+'</td></tr>').join('')+'</table>'+
      '<p class="bill">'+bills.map(b=>names[b.i]+' → '+names[b.j]+'　'+b.why+'　'+b.n+' 分').join('<br>')+'</p>'+
      '<div class="buttons">'+btn(done?'again':'next',done?'再来一场':'下一局','primary')+btn('menu','回选桌页')+'</div>';
    modal('end',title+'　'+signed(delta[0])+' 分',body);
  }
  function requestNew(n){
    if(saved&&!(saved.result&&saved.round===saved.limit)){
      modal('confirm','重新开桌？','<p>将覆盖当前存档，本场累计积分清零。</p><div class="buttons">'+btn('yes-'+n,'确认开局','primary')+btn('cancel','取消')+'</div>');
    }else start(E.deal(id,n));
  }
  function select(j){
    if(j===selected)return act('out:'+order[j]);
    selected=j;tip='';hintMove='';tone('tap');board(E.legal(s,0));
  }
  function dispatch(action){
    const [k,v]=action.split('-');
    switch(k){
      case 'pick':id=v;menu();break;
      case 'new':requestNew(+v);break;
      case 'restart':requestNew(s.limit);break;
      case 'yes':sheet.close();start(E.deal(id,+v));break;
      case 'resume':start(saved);break;
      case 'next':sheet.close();start(E.next(s));break;
      case 'again':sheet.close();start(E.deal(id,s.limit));break;
      case 'pause':pause();break;
      case 'continue':close();break;
      case 'menu':
        if(s&&!s.result){
          modal('leave','离开牌桌？','<p>本局将暂停，可从选桌页续玩。重新开桌会覆盖存档。</p><div class="buttons">'+btn('cancel','取消')+btn('leave','离开牌桌')+'</div>');
          break;
        }
        sheet.close();menu();break;
      case 'leave':sheet.close();menu();break;
      case 'help':help();break;
      case 'back':
        if(returnMode!=='pause'){close();break}
        held=false;pause();sheet.querySelector('[data-do="help"]')?.focus();break;
      case 'cancel':if(s){held=false;pause()}else close();break;
      case 'audio':
        sound=!sound;$('audio').textContent=sound?'音效开':'音效关';
        try{localStorage.setItem(audioKey,sound?'1':'0')}catch{}
        tone('tap');break;
      case 'select':select(+v);break;
      case 'hint':hint();break;
      case 'speed':fast=!fast;run();break;
      case 'sort':order=E.sorted(order);selected=-1;hintMove='';tip='已按万、筒、条、字整理';board(E.legal(s,0));break;
      case 'clear':selected=-1;tip='';hintMove='';board(E.legal(s,0));break;
      case 'move':act(v);break;
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(!b||b.disabled||!(page.contains(b)||sheet.contains(b)||b.closest('header')))return;
    if(sound&&!ctx)tone('tap');
    dispatch(b.dataset.do);
  });
  sheet.addEventListener('cancel',e=>{
    e.preventDefault();
    if(mode==='help')dispatch('back');
    else if(mode==='confirm'||mode==='leave')dispatch('cancel');
    else if(mode==='pause')close();
  });
  window.addEventListener('keydown',e=>{
    if(!s||s.result||held||document.querySelector('dialog[open]')||e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||
      e.target.closest?.('#arcade-chat,textarea,input,select,[contenteditable],dialog'))return;
    const a=E.legal(s,0);
    if(e.code==='Escape')pause();
    else if(e.code==='KeyH')hint();
    else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      if(!a.some(x=>x.startsWith('out:'))||s.ps[0].ready)return;
      select(selected<0?0:(selected+(e.code==='ArrowRight'?1:-1)+order.length)%order.length);
    }else if(e.target.closest?.('button,a'))return;
    else if(e.code==='Enter'&&selected>=0)act('out:'+order[selected]);
    else if(e.code==='Space'&&a.includes('skip'))act('skip');
    else return;
    e.preventDefault();
  });
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('audio').textContent=sound?'音效开':'音效关';
  menu();
})();
