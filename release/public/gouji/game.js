'use strict';
(()=>{
  const E=window.Gouji,$=id=>document.getElementById(id),app=$('app'),panel=$('panel');
  const key='gouji.match.v1',n=E.names,rules=E.tables;
  const detail={
    quick:'每人 12 张 · 自定短局。练同点跟牌和对头够级，不烧牌、不憋 3、无贡。串三户 8 分。',
    coast:'四副牌 · 每人 36 张起。纯够级开点，开点后能烧，憋 3，连局进贡。串三户 12 分。',
    cup:'四副牌 · 每人 36 张。可直接烧牌，无开点、憋 3 和进贡。串三户 8 分，推荐三局。'
  };
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  let s=null,mode='quick',limit=1,playing=false,timer,muted=false,audio,fast=false,sort=0;
  let selection=[],hints=[],cursor=0,modal='',stamp='';
  let fromPause=false;
  globalThis.ArcadeTable?.watch(()=>{
    const totals=s&&E.total(s);
    return {state:s,engine:E,names:n,scores:totals?n.map((_,i)=>totals[i%2]):null,
      scoreUnit:'联邦分',info:p=>[relation[p],seatStatus(p)].filter(Boolean).join(' · ')};
  });
  const btn=(a,t,c='',extra='')=>'<button type="button" data-a="'+a+'" class="'+c+'" '+extra+'>'+t+'</button>';
  const attr=v=>'data-v="'+v+'"';
  const flag=(v,on)=>attr(v)+' aria-pressed="'+on+'"';
  const signed=v=>v>0?'+'+v:String(v);
  const red=r=>r===17||r<16&&r%2===0;
  const relation=['海青','对方','同伴','对头','同伴','对方'];
  const times=(h,r)=>h.filter(x=>x===r).length;
  const tag=r=>window.SeatCard(E,r);
  const scoreline=t=>'<span class="ours">海青 '+t[0]+'</span>　∶　<span class="theirs">'+t[1]+' 霞红</span>';
  function notice(text){$('notice').textContent=text}
  function save(){
    try{localStorage.setItem(key,E.save(s));notice('')}
    catch{notice('本机无法写入存档，本次进度仅在当前页面保留。')}
  }
  try{
    const raw=localStorage.getItem(key);
    muted=localStorage.getItem('gouji.mute')==='1';
    if(raw!==null){s=E.restore(raw);mode=s.mode;limit=s.limit}
  }catch{notice('存档损坏或本机存储不可用，可以重新开桌。')}
  function sound(on){
    $('sound').textContent=muted?'音效关':'音效开';
    if(on)try{localStorage.setItem('gouji.mute',muted?'1':'0')}catch{notice('音效偏好仅本次有效。')}
  }
  function tone(notes){
    if(muted||!audio)return;
    try{
      notes.forEach((f,j)=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),time=audio.currentTime+j*.083;
        osc.type='sine';osc.frequency.value=f;
        gain.gain.setValueAtTime(.001,time);gain.gain.exponentialRampToValueAtTime(.065,time+.009);
        gain.gain.exponentialRampToValueAtTime(.001,time+.18);
        osc.connect(gain);gain.connect(audio.destination);osc.start(time);osc.stop(time+.2);
      });
    }catch{}
  }
  function activity(on){
    playing=on;
    clearTimeout(timer);
    window.ArcadeSolo?.active(on);
    $('pause').hidden=!on;
  }
  function hide(){if(panel.open)panel.close();modal=''}
  function popup(id,title,body,buttons){
    if(playing)activity(false);
    modal=id;
    panel.innerHTML='<h2 id="heading">'+title+'</h2>'+body+'<div class="row">'+buttons+'</div>';
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
  }
  function menu(){
    activity(false);hide();
    $('parentLink')?.classList.add('hallReturn');
    app.className='menu';
    const resume=s?btn('resume',(s.result?'查看结算':'继续对局')+'　'+rules[s.mode].name+' · '+(s.orders.length+1)+' / '+s.limit,'resume'):'';
    app.innerHTML='<section class="poster"><img src="cover.webp" alt=""><div><small>青 岛　/　六 人 联 邦</small><h1>够级</h1><p>隔座是同伴，对面是对头。</p></div></section>'+
      '<section class="ticket"><div class="line"><h2>选一桌</h2><small>单人 ＋ 5 位电脑</small></div>'+
      Object.entries(rules).map(([id,t],i)=>btn('mode','<em>0'+(i+1)+'</em><span><b>'+t.name+'</b><small>'+detail[id]+'</small></span>','choice',flag(id,mode===id))).join('')+
      '<div class="length">'+[1,3,6].map(i=>btn('length',i===1?'单局':i===3?'三局赛':'六局赛','',flag(i,limit===i))).join('')+'</div>'+
      btn('start','开始牌局　→','gold wide')+resume+
      '<small class="fine">'+(mode==='coast'&&limit===1?'单局只列贡单，连局才实际进贡。':'仅记联邦积分 · 每手自动保存到本机')+'</small></section>';
  }
  function help(){
    const active=app.className==='match'?s.mode:mode;
    fromPause=modal==='pause';
    popup('help','够级 · 玩法','<p class="call">'+rules[active].name+'　'+detail[active]+'</p>'+
      '<h3>先试一手</h3><p>你先发牌。点牌面逐张加，点底部整组选择，再点「出牌」。例如对方出两张 8，可压两张 9 或 9 贴 2。不能出顺子。点「提示」轮看可出组合，没有合法牌会自动过。发牌时也可把大组拆开引对手。</p>'+
      '<h3>六人，两支联邦</h3><p>逆时针出牌。松子、小满和你同属海青，海生是你的对头。先走未必赢，别轻易压同伴。无人跟就重新领出，走科的末手无人跟则下家接风。过牌本轮不再接，遇对头够级仍可应。对头出普通牌时可让后家先试，有人出就算过，否则轮回自己。</p>'+
      '<h3>贴 2 与挂王</h3><p>3 最小，依次到 A、2、小王、大王。只出同点牌，可添任意张 2 和王。贴的 2 当主体，单出 2 比 A 大。跟牌总张数相等、主体更大，遇小王还要逐张用大王压。含大王不能再压。图案仅装饰。</p>'+
      '<h3>够级与烧牌</h3><p>达到 5 张 10、4 张 J、3 张 Q、2 张 K 或 A、单 2、任意带王就是够级牌。一般只有对头能接。对头已走的叫无头，可与各家互压。两人定名次后四户乱缠，取消够级限制、让和新烧，过后有人出牌仍可再跟。</p>'+
      '<p>完整桌有机会在对头前烧别人的够级牌。同联邦优先，不烧末手、对头、无头，过牌不能烧。首手压住后要一路出完，中间每手至少挂一王，最后一手例外。王不够不能烧。被接即解烧，可反烧。民间桌要先开点。</p>'+
      '<h3>民间桌 · 留好 4 和 3</h3><p>对头在场、尚未乱缠时，不含王和 2 的够级牌无人压，下手立即单独打完所有 4 就开点。4 必须一起出，提前出则放弃。所有 3 必须最后单独出，直接走科。只剩 3 时上手被压就被闷，从大落往前记名次。</p>'+
      '<p>连局按闷、烧、点、落依次自动进贡。被闷或被烧成功给对方一张，未开点给对头一张，大落给头科两张，二落给二科一张。只交原手最大的王或 2，没有就免。仅落贡尽量还双方共同持有的最低 5 至 A。</p>'+
      '<h3>看联邦总分</h3><p>从头科到大落依次 +4、+2、0、0、−2、−4。同队相加，只给正分方积分，包揽前三叫串三户，改计本桌奖励。连局累计，平分和局。</p>'+
      '<details><summary>桌规取舍与键盘</summary><p>参考青岛日报规则、2015 青岛赛事报道和山东民间玩法，均为家庭改编。自定首局你先、次局大落先、民间预留每人至少一张 3 和 4，统一无宣点、无革命、自动接风，串三户仍照常进贡。快桌为 72 张缩编。可用 Tab 和空格选牌，H 提示，Enter 出牌，P 过，Esc 暂停。B 随手记。</p></details>',
      btn('back','知道了','gold wide'));
    window.ArcadeSolo?.guide?.('#heading');
  }
  function pause(){
    if(!playing)return;
    activity(false);
    pauseMenu();
  }
  function pauseMenu(){
    popup('pause','已暂停','<p>'+rules[s.mode].name+' · 第 '+(s.orders.length+1)+' 局　'+scoreline(E.total(s))+'</p><p>离开页面后需手动继续。可从选桌页找回本场。</p>',
      btn('resume','继续游戏','gold')+btn('help','玩法教学')+btn('restart','重新开局')+btn('menu','返回选桌'));
  }
  function confirmStart(restart){
    popup(restart?'restart':'confirm','重新开桌？','<p>开始新的'+rules[mode].name+'会替换原来的对局和本场累计积分。</p>',btn('cancel','取消')+btn('new','确认开桌','gold'));
  }
  function payments(){
    return s.payments.length?'<h3>本局进贡</h3>'+s.payments.map(x=>'<p>'+n[x.from]+' → '+n[x.to]+'　'+x.type+'贡 · '+(x.card?E.label(x.card):'免贡')+(x.back?'　还 '+E.label(x.back):'')+'</p>').join(''):'';
  }
  function history(){
    popup('history','出牌记录',payments()+'<h3>最近在上</h3>'+s.log.map(m=>'<p>'+m+'</p>').join(''),btn('back','返回牌桌','gold'));
  }
  function end(){
    globalThis.ArcadeShowdown?.solo(s,E,E.names);
    $('parentLink')?.classList.remove('hallReturn');
    activity(false);hide();app.className='result';
    const r=s.result,t=E.total(s),last=s.orders.length+1===s.limit;
    const winner=arr=>arr[0]===arr[1]?'平局':arr[0]>arr[1]?'海青胜':'霞红胜';
    app.innerHTML='<section class="sheet"><small>'+rules[s.mode].name+'　/　第 '+(s.orders.length+1)+' 局</small>'+
      '<div class="line"><h2>'+(last?'全场'+winner(t):'本局'+winner(r.earned))+'</h2><b>'+scoreline(t)+'</b></div>'+
      '<p>本局'+winner(r.earned)+' · '+(r.sweep?'串三户！':'海青净分 '+signed(r.net))+'　积分 +'+r.earned[0]+' ∶ +'+r.earned[1]+'</p>'+
      '<div class="ranking">'+r.order.map((p,j)=>'<div><span>'+E.places[j]+'</span><b class="'+(p%2?'theirs':'ours')+'">'+n[p]+'</b><small>'+(s.mode==='coast'?(s.open[p]?'已开点':'未开点'):'')+(s.bottom.includes(p)?' · 被闷':'')+'</small><strong>'+signed(E.values[j])+'</strong></div>').join('')+'</div>'+
      (r.debts.length?'<details><summary>'+(last?'本局贡单 · 赛程已完，不执行':'下一局贡单')+'</summary><p>'+r.debts.map(d=>d.type+' · '+n[d.from]+' → '+n[d.to]).join('　/　')+'</p></details>':'')+
      (s.orders.length?'<details><summary>逐局积分</summary>'+s.orders.concat([r.order]).map((o,i)=>'<p>第 '+(i+1)+' 局　'+scoreline(E.score(o,s.mode).earned)+'</p>').join('')+'</details>':'')+
      '<div class="row">'+btn(last?'again':'next',last?'再来一场':'下一局','gold')+btn('history','牌谱')+btn('menu','返回选桌')+'</div></section>';
  }
  function seatStatus(p){
    const place=s.out.indexOf(p),bottom=s.bottom.indexOf(p);
    return place>=0?E.places[place]:bottom>=0?'闷 · '+E.places[5-bottom]:
      s.burning?.seat===p?'烧牌中':s.passed.includes(p)&&s.turn!==p?'已过':s.open[p]?'开点':s.lost[p]?'弃点':'';
  }
  function seat(p){
    const status=seatStatus(p);
    return '<div class="seat p'+p+(p%2?' enemy':'')+(s.turn===p?' current':'')+(!E.live(s,p)?' done':'')+'">' + (window.SeatPlays?.(s,p,E,p===0)||'') + ''+
      '<span class="token">'+['⚓','◆','✦','♠','✿','☀'][p]+'</span><div><b>'+n[p]+'</b> <small>'+relation[p]+'</small><br><span>'+(E.live(s,p)?s.hands[p].length+' 张 ':'')+status+'</span></div></div>';
  }
  function center(){
    if(!s.top)return '<div class="lead"><b>'+(s.chance===s.turn?'开点机会':s.burning?'继续烧牌':n[s.turn]+'领出')+'</b><small>'+(s.chance===s.turn?'立即单出全部 4':s.turn===0?'点选同点牌，再按出牌':'等待发牌')+'</small></div>';
    const {seat:p,cards}=s.top,a=E.shape(cards);
    return '<small>'+n[p]+' · '+a.n+' 张'+(E.duel(s)?' · 够级牌':'')+'</small><div class="show">'+
      [...new Set(cards)].map(r=>'<span class="face '+(red(r)?'red':'')+'">'+tag(r)+'<small>×'+times(cards,r)+'</small></span>').join('')+'</div>';
  }
  function board(){
    if(app.className!=='match'){
      stamp='';
      $('parentLink')?.classList.remove('hallReturn');
      app.className='match';
      app.innerHTML='<div id="score"></div><div class="arena"><section id="table"><div id="players"></div><div id="center"></div></section><aside><h3>潮汐牌谱</h3><div id="logs"></div></aside></div><section id="dock"><div id="cue" role="status"></div><div id="hand"></div><div id="controls"></div></section>';
    }
    $('score').innerHTML='<b>'+scoreline(E.total(s))+'</b><small>'+rules[s.mode].name+' · '+(s.orders.length+1)+' / '+s.limit+'　'+(E.melee(s)?'四户乱缠':'联邦对阵')+'</small><div>'+btn('history','牌谱')+btn('speed',fast?'快放':'常速')+'</div>';
    $('players').innerHTML=[0,1,2,3,4,5].map(seat).join('');
    const html=center();
    if(html!==stamp){$('center').innerHTML=html;stamp=html}
    $('logs').innerHTML=s.log.slice(0,12).map(m=>'<p>'+m+'</p>').join('');
    hand();
  }
  function hand(){
    const mine=s.turn===0, h=s.hands[0],disabled=mine&&hints.length?'':'disabled';
    const ranks=[...new Set(h)];
    if(sort===1)ranks.reverse();
    if(sort===2)ranks.sort((a,b)=>times(h,b)-times(h,a)||b-a);
    $('hand').innerHTML=E.live(s,0)?ranks.map(r=>{
      const max=times(h,r),q=times(selection,r);
      return '<div class="stack '+(q?'picked':'')+(max>1?' many':'')+'">'+
       btn('pick',tag(r)+'<small>'+(q?q+' / '+max:'×'+max)+'</small>','face '+(red(r)?'red':''),attr(r)+' '+disabled+' aria-label="'+E.label(r)+'，共'+max+'张，已选'+q+'张"')+
       btn('group',q===max?'撤下':'全选','all',attr(r)+' '+disabled+' aria-label="整组'+E.label(r)+'"')+'</div>';
    }).join(''):'<p>你已定名次，可以快放看队友收尾。</p>';
    const reason=mine?E.problem(s,selection):'';
    let cue=mine?(selection.length?E.describe(selection)+'　'+(reason||'可出 '+selection.length+' 张'):!hints.length?'无牌可接，自动过牌':
      E.fireTurn(s)?'可烧牌抢先，之后中途每手要挂王':s.chance===0?'马上单出全部 4 即可开点':s.burning?.seat===0?'烧牌中 · 中途每手至少挂一王':
      s.top?'请跟 '+s.top.cards.length+' 张，主体高于 '+E.label(E.shape(s.top.cards).base):'点牌面逐张选，点全选拿整组'):n[s.turn]+'思考中　·　'+s.log[0];
    $('cue').innerHTML='<span class="'+(mine?'turn':'')+'">'+cue+'</span>'+btn('sort',['小到大','大到小','按张数'][sort]);
    $('controls').innerHTML=btn('clear','清空','',selection.length?'':'disabled')+btn('hint','提示','',disabled)+
      (mine&&E.canWait(s)?btn('wait','让牌'):'')+btn('pass','过牌','',mine&&s.top?'':'disabled')+
      btn('play',mine&&E.fireTurn(s)?'烧牌':'出牌','gold',mine&&!reason?'':'disabled');
  }

  function run(){
    hide();mode=s.mode;limit=s.limit;
    if(s.result){end();return}
    activity(true);step();
  }
  function step(){
    clearTimeout(timer);
    if(!playing)return;
    const v=E.view(s),list=E.moves(v);
    hints=s.turn===0?E.ranked(v,list):[];
    board();
    if(s.turn===0&&hints.length)return;
    const action=s.turn===0?'pass':E.choose(v,list);
    const delay=s.turn===0?510:action==='pass'?155:655;
    timer=setTimeout(()=>{if(playing)move(action)},fast?Math.round(delay*.23):delay);
  }
  function clearPick(){selection=[];cursor=0}
  function move(a){
    if(!playing)return;
    E.act(s,a);clearPick();save();
    if(s.result){tone(s.result.net>0?[392,494,587,784]:[440,330,294]);end();return}
    if(Array.isArray(a))tone(E.shape(a).enough?[392,587]:[330]);
    if(s.turn===0)tone([660]);
    step();
  }
  function focusBack(a,v){
    const el=app.querySelector('[data-a="'+a+'"]'+(v?'[data-v="'+v+'"]':''));
    if(el&&!el.disabled)el.focus({preventScroll:true});
  }
  function execute(a,v){
    if(a==='sound'){muted=!muted;sound(true);tone([440,660]);return}
    if(a==='help'){help();return}
    if(a==='pause'){pause();return}
    if(a==='history'){history();return}
    if(a==='menu'){menu();return}
    if(a==='back'){
      const paused=modal==='help'&&fromPause,action=modal;
      hide();
      if(paused){
        pauseMenu();
        panel.querySelector('[data-a="help"]')?.focus();
      }else if(app.className==='match'){
        run();
        if(action==='history')focusBack('history');
      }
      return;
    }
    if(a==='cancel'){
      if(modal==='restart')pauseMenu();else hide();
      return;
    }
    if(a==='resume'){run();return}
    if(a==='mode'||a==='length'){
      if(a==='mode'){mode=v;limit=mode==='quick'?1:3}else limit=Number(v);
      menu();focusBack(a,v);return;
    }
    if(a==='restart'){confirmStart(true);return}
    if(a==='start'&&s&&(!s.result||s.orders.length+1<s.limit)){confirmStart(false);return}
    if(['start','new','again','next'].includes(a)){
      s=a==='next'?E.next(s):E.start(mode,undefined,limit);
      clearPick();save();tone([330,494,660]);
      if(s.payments.length){
        hide();activity(false);
        hints=[];board();
        popup('tribute','第 '+(s.orders.length+1)+' 局 · 交接',payments()+'<p>'+n[s.turn]+'先行</p>',btn('resume','入座','gold'));
      }else run();
      return;
    }
    if(!playing)return;
    if(a==='speed'){fast=!fast;step();focusBack(a);return}
    if(a==='sort'){sort=(sort+1)%3;hand();focusBack(a);return}
    if(s.turn!==0)return;
    if(a==='play'&&!E.problem(s,selection)){move(selection);return}
    if(a==='pass'&&s.top||a==='wait'&&E.canWait(s)){move(a);return}
    if(a==='hint'&&hints.length){
      selection=hints[cursor++%hints.length].slice();
    }else if(a==='clear')clearPick();
    else if(a==='pick'||a==='group'){
      const r=Number(v),max=times(s.hands[0],r);
      if(r<15)selection=selection.filter(x=>x>=15||x===r);
      const current=times(selection,r);
      selection=selection.filter(x=>x!==r);
      if(current<max)selection.push(...Array(a==='group'?max:current+1).fill(r));
      selection.sort((x,y)=>x-y);tone([285+r*16]);
    }else return;
    hand();
    if(a!=='hint'||v!=='key')focusBack(a,v);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-a]');
    if(!b||b.disabled||panel.open&&!panel.contains(b))return;
    try{
      if(!muted||b.dataset.a==='sound'){
        audio??=new AudioContext();
        if(audio.state==='suspended')audio.resume().catch(()=>{});
      }
    }catch{}
    execute(b.dataset.a,b.dataset.v);
  });
  panel.addEventListener('cancel',e=>{
    e.preventDefault();
    if(['confirm','restart'].includes(modal))execute('cancel');
    else if(['help','history'].includes(modal))execute('back');
  });
  document.addEventListener('keydown',e=>{
    if(!playing||e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
      document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
    const a={KeyH:'hint',KeyP:'pass',Escape:'pause',Enter:'play'}[e.code];
    if(!a||a==='play'&&e.target.closest?.('button,a'))return;
    e.preventDefault();execute(a,'key');
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  sound(false);menu();
})();
