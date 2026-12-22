'use strict';
(()=>{
  const H=Holdem,$=s=>document.querySelector(s),app=$('#app'),modal=$('#modal');
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
  let g=null,home=true,paused=false,timer,fast=false,sound=true,audio,amount=0;
  let recent=[],saved=[],view,index,kind,origin;
  const key='holdem.table.v1';
  const sign=n=>(n>0?'+':'')+n;
  const btn=(id,label,cls='',disabled=false)=>'<button data-do="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const names=ids=>ids.map(id=>H.names[id]).join('、');
  const configText=c=>c.n+' 人 · '+c.bb/2+' / '+c.bb+' · 抽 '+c.rate+'% 封顶 '+c.bb*5+' · '+(c.free?'未翻免抽':'翻前也抽')+' · 四条'+(c.kicker?'比踢脚':'不比踢脚');
  function load(){
    let data;
    try{data=JSON.parse(localStorage.getItem(key))}catch{
      $('#warning').textContent='无法读取本机存档，已进入临时新桌。';
      return;
    }
    if(!data) return;
    try{
      if(data.table) g=H.restore(data.table);
      sound=data.sound!==false;fast=data.fast===true;
      const validate=(list,cap)=>list.slice(0,cap).map(item=>{
        const h=H.restore(item);
        if(!h.result) throw Error();
        return H.record(h);
      });
      saved=validate(data.saved,20);
      recent=validate(data.recent,12);
    }catch{$('#warning').textContent='部分牌谱或牌桌损坏，已跳过无法恢复的记录。'}
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify({table:g&&H.record(g),sound,fast,saved,recent}))}
    catch{$('#warning').textContent='存储空间不足或不可写，本次进度仅在当前页面保留。'}
  }
  function tone(hz=540,duration=.08,end=hz*.65,delay=0){
    if(!sound) return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const osc=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime+delay;
      osc.type='sine';osc.frequency.setValueAtTime(hz,start);
      osc.frequency.exponentialRampToValueAtTime(end,start+duration);
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(.11,start+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);osc.stop(start+duration);
    }catch{}
  }
  function open(type,title,body,foot){
    kind=type;
    modal.innerHTML='<h2 id="title">'+title+'</h2>'+body+'<footer>'+foot+'</footer>';
    // The shared notes dialog must remain above our pause panel.
    if(type==='paused'){
      if(modal.open) modal.close();
      app.inert=true;
      modal.show();
    }else{
      if(modal.open&&!modal.matches(':modal')) modal.close();
      if(!modal.open) modal.showModal();
    }
    modal.scrollTop=0;
  }
  function close(){modal.close();app.inert=false;kind=null}
  function leave(){
    if(kind==='review'&&origin==='archive') return archive();
    if(kind==='confirm') return cancelBet();
    if(kind==='restart'&&!home&&!g.result) return pausePanel();
    if(kind==='paused') return resume();
    close();
    if(paused) pausePanel();
  }
  function select(id,title,values,current,format=x=>x){
    return '<label>'+title+'<select id="'+id+'">'+values.map(x=>'<option value="'+x+'" '+(current===x?'selected':'')+'>'+format(x)+'</option>').join('')+'</select></label>';
  }
  function menu(){
    clearTimeout(timer);
    home=true;paused=false;close();window.ArcadeSolo?.active(false);
    $('#pause').hidden=true;
    const c=g?.config??{n:6,depth:100,rate:4,bb:10};
    app.innerHTML=`<section class="lobby">
      <div class="art"><img src="cover.webp" alt=""><div class="brand">
      <small>◆　澳门常规桌　 /　无限注　◆</small>
      <h1>德州扑克</h1>
      <p>两张底牌，五张公牌。读懂每一次加注。</p></div></div>
      <div class="setup">
        ${g?`<button class="resume" data-do="resume">继续牌桌　›<span>第 ${c.hand} 手 · ${c.n} 人 · 持有 ${g.players[0].stack}</span></button>`:''}
        <h2>入座 <small id="count"></small></h2>
        <div class="fields">
          ${select('people','总人数',[2,3,4,5,6,7,8,9,10],c.n,x=>x+' 人')}
          ${select('blind','小盲 / 大盲',[2,10,50],c.bb,x=>x/2+' / '+x)}
          ${select('depth','入桌筹码',[40,100,200],c.depth,x=>x+' 大盲')}
          ${select('rate','模拟抽取',[3,4,5],c.rate,x=>x+'%')}
          ${select('quad','四条比较',[0,1],Number(!!c.kicker),x=>x?'比较踢脚':'规章 · 忽略踢脚')}
          ${select('free','未见翻牌',[1,0],Number(c.free!==false),x=>x?'免抽':'照常抽取')}
        </div>
        <p id="terms"></p>
        ${btn('new',g?'另开新桌':'快速开局','primary start')}
        <p class="fine">仅本机虚拟筹码，无实际价值，不可交易或充提<br>按澳门第 11/2008 号批示模拟 · 细节见玩法</p>
      </div></section>`;
    terms();
  }
  const val=id=>Number($('#'+id).value);
  function terms(){
    $('#count').textContent='你 + '+(val('people')-1)+' 名电脑';
    $('#terms').textContent='每人 '+val('depth')*val('blind')+' 枚 · 抽取 '+val('rate')+'% · 每手上限 '+val('blind')*5+' 枚';
  }
  app.addEventListener('change',()=>{if(home) terms()});
  function card(c,cls='',delay=0){
    if(c==null) return '<i class="card empty"></i>';
    if(c===-1) return '<i role="img" aria-label="暗牌" class="card back '+cls+'" style="--d:'+delay+'ms"></i>';
    const text=H.label(c);
    return `<i class="card ${[1,3].includes(Math.floor(c/13))?'red':''} ${cls}" style="--d:${delay}ms"><b>${text.slice(0,-1)}</b>${text.slice(-1)}</i>`;
  }
  const cards=cs=>cs.map(c=>card(c)).join('');
  // Each pair is mirrored across the long axis. Seat zero stays near the player.
  const left=[
    [],[],[],[[20,24]],[[10,50]],[[10,61],[25,12]],[[11,68],[15,21]],
    [[15,82],[10,41],[31,10]],[[15,83],[10,50],[18,13]],
    [[18,88],[10,61],[10,32],[30,9]],[[18,89],[10,63],[10,34],[19,10]]
  ];
  function positions(n){
    const side=left[n];
    return [[50,89],...side,...(n%2?[]:[[50,9]]),...side.slice().reverse().map(([x,y])=>[100-x,y])];
  }
  function seat(p,xy,deal,moved){
    const {button,n}=g.config,id=p.id,hero=id===0,turn=g.actor===id;
    const win=g.result?.pots.some(t=>t.shares.some(s=>s.id===id));
    const back=!hero&&!p.value;
    const hole=p.cards.map((c,j)=>card(back?-1:c,deal?'fly':'',((id-button-1+n)%n+j*n)*35)).join('');
    const role=(id===button?'<b class="disc">D</b>':'')+(id===g.small?'<b class="disc sb">小</b>':id===g.big?'<b class="disc bb">大</b>':'');
    const paid=p.bet&&!g.result?`<span class="paid ${moved===id?'toss':''}"><i class="chip"></i>${p.bet}</span>`:'';
    return `<section class="seat ${xy[1]>76?'near':''} ${hero?'hero':''} ${turn?'turn':''} ${p.fold?'folded':''} ${win?'winner':''}" style="left:${xy[0]}%;top:${xy[1]}%;--dx:${(50-xy[0])*.45}cqw;--dy:${(50-xy[1])*.32}cqh">
      <div class="hand">${hole}</div>
      <div class="plate"><div class="player">${role}${H.names[id]} <small>${H.styles[id]}</small></div>
        <strong>${p.stack}</strong>
        <div class="last">${turn?(hero?'请行动':'思考中…'):win?'获胜':p.last||'等待'}</div></div>
      ${paid}</section>`;
  }
  function board(g,anim=false){
    const start=g.street===1?0:g.board.length-1;
    return '<div class="board">'+Array.from({length:5},(_,i)=>card(g.board[i],anim&&i>=start?'flip':'',(i-start)*95)).join('')+'</div>';
  }
  function logs(g){
    return '<ol>'+g.log.map(x=>'<li>'+x+'</li>').join('')+'</ol>';
  }
  function bill(h){
    return `<div class="bill"><p>${configText(h.config)}</p><p>总池 ${h.result.gross}　抽取 ${h.result.fee}　你的净额 ${sign(h.result.delta)}</p>
      ${h.result.pots.map(t=>`<section><b>${t.title}　${t.amount} − ${t.cut} = ${t.amount-t.cut}</b>
      <div>可争夺 · ${names(t.eligible)}</div>
      <strong>${t.shares.map(s=>H.names[s.id]+' +'+s.chips+(s.extra?'（含余筹 1）':'')).join('、')}</strong>
      <div>${t.why}</div></section>`).join('')}
      ${h.players.filter(p=>p.value).map(p=>`<p>${H.names[p.id]}　${p.cards.map(H.label).join(' ')}　·　${H.describe(p.value)}<br>最佳五张　${p.best.map(H.label).join(' ')}</p>`).join('')}
      <p>固定荷官左首 · ${H.names[(h.dealer+1)%h.config.n]}　/　按钮 · ${H.names[h.config.button]}</p></div>`;
  }
  function controls(){
    const r=g.result,p=g.players[0],c=g.config;
    if(r){
      const title=r.delta>0?'赢得筹码':r.delta<0?'本手失利':'本手持平';
      return `<div class="settle"><div><h2>${title}　${sign(r.delta)}</h2>
        <p>${r.pots.map(t=>t.title+' · '+names(t.shares.map(s=>s.id))).join('　')}　抽取 ${r.fee}</p>
        <p>${r.pots[0].why}　｜　本桌累计 ${sign(p.stack-c.invested)}</p></div>
        <div class="actions">${btn('bill','每池账单')}${btn('review','复盘')}${btn('keep',isSaved(H.record(g))?'已收藏':'收藏牌谱')}${btn('menu','离桌')}${btn('restart','重开')}${btn('next',p.stack?'下一手':'补入 '+c.depth*c.bb+' 继续','primary')}</div></div>`;
    }
    const holding=g.board.length?H.describe(H.score(p.cards.concat(g.board),c.kicker)):p.cards.map(H.label).join(' ');
    if(g.actor!==0) return `<div class="waiting"><b>${g.actor<0?'荷官发牌中…':H.names[g.actor]+' 正在考虑…'}</b>
      <span>${p.fold?'你已弃牌 · 旁观本手':'你的牌 · '+holding}</span>${btn('pace',fast?'快进中 · 恢复常速':'加快节奏')}</div>`;
    const l=H.legal(g),verb=g.high?'加到':'下注',min=Math.min(l.max,l.min);
    const note=l.raise?(l.max<l.min?'仅可不足额全下':'最小'+verb+' '+l.min):l.max<=g.high?'余筹只够跟注':l.reopened?'无人能再跟注':'不足额加注，未重开';
    return `<div class="hint"><b>轮到你　·　${holding}</b><span>需跟 ${l.call}　 /　${note}</span></div>
      <div class="bet">
      <div class="quick">${['最小','½ 池','¾ 池','满池'].map((v,i)=>btn('size'+i,v,'',!l.raise)).join('')}</div>
      <input id="slider" aria-label="调整下注总额" type="range" min="${min}" max="${l.max}" value="${amount}" ${l.raise?'':'disabled'}>
      <label>${verb} <input id="amount" type="number" inputmode="numeric" min="${min}" max="${l.max}" value="${amount}" ${l.raise?'':'disabled'}></label></div>
      <div class="moves">
        ${btn('fold','弃牌 <kbd>F</kbd>','danger')}
        ${btn('call',(l.call?'跟注 '+l.call:'过牌')+' <kbd>C</kbd>','safe')}
        ${btn('raise',verb+' <span id="target">'+amount+'</span> <kbd>R</kbd>','primary',!l.raise)}
        ${btn('all','全下 <kbd>A</kbd>','hot',!l.raise&&l.call<p.stack)}
      </div>`;
  }
  function render(deal=false,moved=-1,anim=false){
    clearTimeout(timer);
    home=false;paused=false;
    const c=g.config,r=g.result,xy=positions(c.n);
    if(r)globalThis.ArcadeShowdown?.solo(g,H,H.names,{hands:g.players.map(p=>p.cards),label:H.label,common:g.board.map(H.label),title:r.delta>0?'你赢了':'本手结算'});
    $('#pause').hidden=!!r;
    window.ArcadeSolo?.active(!r);
    if(g.actor===0) amount=Math.min(H.legal(g).max,H.legal(g).min);
    const stage=r?'结算':H.streets[g.street];
    app.innerHTML=`<div class="room">
      <div class="strip"><b>第 ${c.hand} 手　·　${stage}</b><span>${configText(c)}</span>
        ${btn('log','行动记录')}${btn('pace',fast?'快速':'常速')}</div>
      <div class="felt">
      <div class="rail"></div>
      <div class="middle">
        <div class="dealer">荷官　◈　左首 ${H.names[g.dealer+1]}</div>
        <div class="pot"><i class="chip"></i> 底池 <b>${H.pot(g)}</b></div>
        ${board(g,anim)}
        <div class="round">${stage}　·　${r?'抽取 '+r.fee:'本轮 '+g.high}　·　烧 ${g.burn.length}</div>
      </div>
      ${g.players.map((p,i)=>seat(p,xy[i],deal,moved)).join('')}
      </div>
      <aside><h3>行动记录</h3>${logs(g)}
        <div>固定盲注　${c.bb/2} / ${c.bb}<br>已投入　${g.players[0].total}　·　持有　${g.players[0].stack}<br>本机虚拟筹码 · 无实际价值</div></aside>
      <div class="console">${controls()}</div>
      <div class="ticker" role="status">${g.log.at(-1)}</div>
      </div>`;
    const list=$('aside ol');list.scrollTop=list.scrollHeight;
    if(!r&&g.actor!==0){
      const delay=fast?145:g.actor<0?760:[0,760,1080,480,890,630,555,950,690,830][g.actor]+Math.random()*370;
      timer=setTimeout(auto,delay+(deal?c.n*70:0));
    }
    if(g.actor===0) tone(700,.13,890,.09);
  }
  function act(type,to){
    const moved=g.actor;
    if(moved===-1) H.advance(g);
    else H.play(g,type,to);
    if(g.result){
      recent.unshift(H.record(g));recent.length=Math.min(recent.length,12);
      if(g.result.delta>0) [523,659,784,1046].forEach((x,i)=>tone(x,.25,x,i*.09));
      else tone(340,.32,157);
    }else if(moved<0) tone(380,.17,110);
    else if(type==='fold') tone(210,.074,90);
    else {tone(1300,.06);tone(930,.05,660,.05)}
    save();render(false,moved,moved===-1);
  }
  function auto(){
    if(home||paused||g.result||g.actor===0||modal.open) return;
    if(document.hidden) return pause();
    if(g.actor<0) act();
    else act(...H.decide(g));
  }
  function input(x){
    const l=H.legal(g);
    amount=Math.min(l.max,Math.max(l.min,Math.round(x||0)));
    $('#amount').value=$('#slider').value=amount;
    $('#target').textContent=amount;
    $('[data-do="raise"]').disabled=!l.raise;
  }
  app.addEventListener('input',e=>{
    if(e.target.id==='slider') input(Number(e.target.value));
    if(e.target.id==='amount'){
      const valid=e.target.value!==''&&e.target.validity.valid;
      $('[data-do="raise"]').disabled=!valid;
      $('#target').textContent=valid?e.target.value:'—';
      if(valid) amount=$('#slider').valueAsNumber=Number(e.target.value);
    }
  });
  function size(i){
    const l=H.legal(g);
    if(l.raise) input(g.high+(H.pot(g)+l.call)*[0,.5,.75,1][i]);
  }
  function move(id){
    if(home||paused||g.actor!==0||modal.open) return;
    const l=H.legal(g),left=g.players[0].stack;
    if(id==='fold') return act('fold');
    if(id==='raise'&&(!l.raise||$('[data-do="raise"]').disabled)) return;
    if(id==='all'&&!l.raise&&l.call<left) return;
    if(id==='all'||(id==='call'?l.call===left:amount===l.max)){
      window.ArcadeSolo?.active(false);
      return open('confirm','全下确认','<p>投入剩余 '+left+' 枚，本轮合计 '+l.max+'。本手之后将自动跟随发牌，可能失去全部筹码。</p>',btn('close','取消')+btn('commit','确认全下','hot'));
    }
    act(id,amount);
  }
  function cancelBet(){
    close();
    window.ArcadeSolo?.active(true);
  }
  function pausePanel(){
    open('paused','牌桌已暂停','<p>第 '+g.config.hand+' 手 · '+H.streets[g.street]+' · 底池 '+H.pot(g)+'</p>',btn('resume','继续游戏','primary')+btn('restart','重开')+btn('menu','返回菜单'));
  }
  function freeze(){
    clearTimeout(timer);paused=true;window.ArcadeSolo?.active(false);
  }
  function pause(){
    if(home||paused||g.result) return;
    freeze();pausePanel();
  }
  function resume(){
    if(document.hidden) return;
    close();render();
  }
  function start(h){
    close();g=h;save();render(true);tone();
  }
  function restart(){
    open('restart','重新开桌？','<p>将替换当前牌桌进度，已结束的牌谱仍会保留。</p>',btn('close','取消')+btn('fresh','确认开桌','primary'));
  }
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const isSaved=item=>saved.some(x=>same(x,item));
  function keep(item){
    if(isSaved(item)) saved=saved.filter(x=>!same(x,item));
    else {saved.unshift(item);saved.length=Math.min(saved.length,20)}
    save();
  }
  function archive(){
    const entries=(list,group)=>list.map((x,i)=>{
      const h=H.restore(x);
      return btn(group+i,'第 '+h.config.hand+' 手 · '+h.config.n+' 人　'+h.players[0].cards.map(H.label).join(' ')+'　'+sign(h.result.delta)+'　›','entry');
    }).join('');
    open('archive','本机牌谱','<h3>收藏 · '+saved.length+' / 20</h3>'+entries(saved,'saved')+'<h3>最近 12 手</h3>'+(entries(recent,'recent')||'<p>完成一手后自动记录。</p>'),btn('close','返回'));
  }
  function review(item,pos=0,source='archive'){
    view=item;index=pos;origin=source;
    const h=H.restore(item,pos),last=item.moves.length;
    open('review','逐步复盘　'+pos+' / '+last,`
      <div class="playback"><p>第 ${h.config.hand} 手 · ${H.streets[h.street]} · 底池 ${H.pot(h)}</p>
      ${board(h)}<p>你　${h.players[0].cards.map(H.label).join(' ')}　·　剩余 ${h.players[0].stack}</p>
      <strong>${h.log.at(-1)}</strong></div>
      <div class="steps">${btn('first','开局','',!pos)}${btn('prev','上一步','',!pos)}${btn('step','下一步','primary',pos===last)}${btn('last','结算','',pos===last)}</div>
      ${h.result?bill(h):''}${logs(h)}`,btn('star',isSaved(item)?'取消收藏':'收藏牌谱')+btn('close','返回'));
  }
  function command(id){
    if(['log','help','archive'].includes(id)&&!home&&!g.result) freeze();
    if(id.startsWith('size')) return size(Number(id.slice(-1)));
    if(id.startsWith('recent')) return review(recent[Number(id.slice(6))]);
    if(id.startsWith('saved')) return review(saved[Number(id.slice(5))]);
    switch(id){
      case 'sound':
        sound=!sound;$('#sound').textContent=sound?'音效开':'音效关';tone();save();break;
      case 'help':open('help','怎么玩',$('#guide').innerHTML,btn('close','知道了','primary'));window.ArcadeSolo?.guide?.('#title');break;
      case 'new':return g?restart():command('fresh');
      case 'restart':return restart();
      case 'fresh':{
        const c=g?.config;
        start(H.create(home?{n:val('people'),bb:val('blind'),depth:val('depth'),rate:val('rate'),kicker:!!val('quad'),free:!!val('free')}:
          {n:c.n,bb:c.bb,depth:c.depth,rate:c.rate,kicker:c.kicker,free:c.free}));
        break;
      }
      case 'next':start(H.next(g,true));break;
      case 'pause':pause();break;
      case 'resume':tone();resume();break;
      case 'menu':menu();break;
      case 'pace':fast=!fast;save();render();break;
      case 'call':case 'raise':case 'all':case 'fold':move(id);break;
      case 'commit':close();act(H.legal(g).raise?'raise':'call',H.legal(g).max);break;
      case 'close':leave();break;
      case 'log':open('log','本手行动记录',logs(g),btn('close','返回'));break;
      case 'bill':open('bill','本手账单',bill(g),btn('close','返回'));break;
      case 'keep':keep(H.record(g));render();break;
      case 'archive':archive();break;
      case 'review':review(H.record(g),0,'table');break;
      case 'star':keep(view);review(view,index,origin);break;
      case 'first':case 'prev':case 'step':case 'last':
        review(view,({first:0,prev:index-1,step:index+1,last:view.moves.length})[id],origin);break;
    }
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest?.('button[data-do]');
    if(el&&!el.disabled) command(el.dataset.do);
  });
  modal.addEventListener('cancel',e=>{e.preventDefault();leave()});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||home||paused||modal.open||document.querySelector('dialog[open]')||
        e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true]')) return;
    if(e.code==='Escape') return pause();
    if(g.actor!==0) return;
    const action=({KeyF:'fold',KeyC:'call',KeyA:'all',KeyR:'raise',Digit1:'size0',Digit2:'size1',Digit3:'size2',Digit4:'size3'})[e.code];
    if(action){e.preventDefault();command(action)}
  });
  for(const event of ['arcade-pause','blur','pagehide']) window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  load();$('#sound').textContent=sound?'音效开':'音效关';menu();
})();
