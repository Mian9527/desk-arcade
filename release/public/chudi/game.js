'use strict';
(()=>{
  const E=window.Chudi, $=id=>document.getElementById(id);
  const app=$('app'), shade=$('shade'), panel=$('panel');
  const titles={gd:'广东',hk:'港澳',tw:'台湾',custom:'自定'};
  const intro={gd:'锄大地 · 参考内地通行桌',hk:'锄大 D · 参考香港变体',tw:'大老二 · 跨型压制桌',custom:'茶友桌 · 自选家庭规则'};
  const cats=['sun','rain','ginger','milk'], names=['阿柑','小雨','橘仔','奶盖'];
  const settings={
    club:['花色从小到大','♦ ♣ ♥ ♠','♣ ♦ ♥ ♠'],each:['谁先出','后续赢家领','每局最小牌'],
    straight:['特殊顺子','A小、2次小','A大、2次大','2大、A最小','2大、A次大'],
    flush:['普通同花','比最大张','逐张比点','先比花色','不成立'],
    cut:['如何跟牌','五张可跨型','同型＋强切'],triples:['三条单出','不可','可以'],
    guard:['下家报单','自由','顶大单'],dragon:['发到十三种点数','照常','直接赢'],
    scoring:['罚分','广东桌','港澳桌','台湾桌','每张一分']
  };
  const scores={gd:'8–9 张 ×2，10–12 张 ×3，13 张 ×4。余 8 张起留有 ♠2 再翻倍。',
    hk:'10–12 张 ×2，13 张 ×3。采用通用分档。',tw:'余 8 张起或留有 2，罚分 ×2，只翻一次。',plain:'只计算余牌张数。'};
  const runs={low:'A2345 最小，23456 次小，10JQKA 最大',ace:'A2345 最大，23456 次大，34567 最小',
    two:'23456 最大，A2345 最小',both:'23456 最大，A2345 次大，34567 最小'};
  const flushes={off:'无普通同花',high:'同花比最大单张',all:'同花逐张比点，再比花色',suit:'同花先比花色再比最大点'};
  const prefix='chudi.', slots={}, custom={...E.presets.gd};
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>game);
  globalThis.ArcadeTable?.watch(()=>({state:game,engine:E,names:name,me:viewer,humans,scores:game?E.totals(game):null,scoreUnit:'罚分'}));
  let id='gd', humans=1, game=null, mode='menu', viewer=0, bySuit=false, selection=[], options=[],
      cursor=-1, hintType='',timer, audio, speed=false, sound=true, popup='';
  const name=i=>i<game.humans ? game.humans===1?'我':('玩家'+(i+1)) : names[i];
  const portrait=i=>`<img class="cat" src="${cats[i]}.svg" alt="">`;
  const active=on=>window.ArcadeSolo?.active(on);
  const current=()=>game?.r||E.rules(id,custom);
  const btn=(action,text,cls='',value='',disabled=false)=>
    `<button data-action="${action}" data-value="${value}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`;
  function warn(msg){$('warning').hidden=false;$('warning').textContent=msg;}
  function write(key,data){
    try{localStorage.setItem(prefix+key,data);}
    catch{warn('无法写入本机存档，当前进度只在本页保留。');}
  }
  for(const n of [1,8]){
    try{
      const s=localStorage.getItem(prefix+n);
      if(s!==null){
        const g=E.load(s);
        if(g.limit!==n) throw Error();
        slots[n]=g;
      }
    }catch{warn('本机存档损坏或无法访问，可重新开桌。');}
  }
  try{sound=localStorage.getItem(prefix+'sound')!=='off';}catch{}
  function tone(notes,ms=.09){
    if(!sound)return;
    try{
      audio ||= new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((freq,i)=>{
        const at=audio.currentTime+i*ms,osc=audio.createOscillator(),gain=audio.createGain();
        osc.type='triangle';osc.frequency.value=freq;
        gain.gain.setValueAtTime(.0001,at);
        gain.gain.exponentialRampToValueAtTime(.085,at+.008);
        gain.gain.exponentialRampToValueAtTime(.0001,at+ms*2);
        osc.connect(gain).connect(audio.destination);osc.start(at);osc.stop(at+ms*2+.02);
      });
    }catch{}
  }
  function summary(r){
    return `<div class="summary"><b>${E.label(+r.club)} 起手</b> · ${r.each?'每局必带':'次局起赢家先出'}　${r.club?'♣＜♦＜♥＜♠':'♦＜♣＜♥＜♠'}
      <p>${runs[r.straight]}。${flushes[r.flush]}。${r.cut?'同型跟，铁支、同花顺可强切':'五张可跨型压制'}。${r.triples?'可出三条':'三条不能单出'}。${r.guard?'下家报单须顶大单。':''}${r.dragon?'一条龙即胜。':''}</p>
      <p>按余牌罚分，越少越好。${scores[r.scoring]}</p></div>`;
  }
  function hide(){
    shade.hidden=true;
    // Remove the guide marker so manual.js releases its modal wrapper.
    if(popup==='help')panel.innerHTML='';
    app.inert=false;document.querySelector('header').inert=false;popup='';
  }
  function dialog(type,title,html){
    popup=type;app.inert=true;document.querySelector('header').inert=true;
    panel.innerHTML=`<div class="eyebrow">◆　夜港茶楼　◆</div><h2 id="heading">${title}</h2>${html}`;
    shade.hidden=false;panel.scrollTop=0;panel.focus({preventScroll:true});
  }
  function menu(){
    clearTimeout(timer);active(false);hide();mode='menu';game=null;
    $('pause').hidden=true;
    app.innerHTML=`<section class="lobby">
      <div class="poster"><div><span>夜 港 茶 楼</span><h1>锄大地</h1><p>四人一桌　·　十三张　·　先出完即胜</p></div></div>
      <div class="booking">
      <div class="eyebrow">今晚开哪桌？</div>
      <div class="tabs">${Object.keys(titles).map(k=>btn('table',titles[k],k===id?'on':'',k)).join('')}</div>
      <h2>${intro[id]}</h2>${summary(current())}
      ${id==='custom'?btn('custom','调整自定桌规','wide'):''}
      <div class="people"><span>本机玩家</span><div class="tabs">${[1,2,3,4].map(n=>btn('human',n+'人',humans===n?'on':'',n)).join('')}</div></div>
      <small>${humans===1?'单人迎战三位电脑牌友':('同屏传递 · '+humans+' 位玩家'+(humans<4?'，电脑补足四人':''))}　/　仅娱乐积分</small>
      <div class="actions">${btn('new','快速开局','gold',1)}${btn('new','八局联赛','mint',8)}</div>
      ${[1,8].map(n=>{
        const g=slots[n];if(!g)return '';
        const ended=E.results(g).length===n;
        return btn('resume',(ended?'查看战绩':'继续'+(n===1?'短局':'联赛'))+'　'+titles[g.id]+' · '+g.humans+'人 · 第'+(g.past.length+1)+'/'+n+'局　›','wide resume',n);
      }).join('')}</div></section>`;
  }
  function edit(){
    dialog('custom','自定桌规',`<p>这些组合仅作家庭选项。点选各行切换。</p>
      ${Object.entries(settings).map(([key,[title,...values]])=>
        btn('cycle',`<span>${title}</span><b>${values[E.choices[key].indexOf(custom[key])]}　›</b>`,'setting',key)).join('')}
      ${btn('back','完成','gold wide')}`);
  }

  function help(){
    if(mode==='play'){
      clearTimeout(timer);
      active(false);
    }
    const r=current();
    dialog('help','三步上桌',`<div class="lesson">
      <h3>一　先把手里的牌打完</h3>
      <p>去掉大小王，每家 13 张，依座号递增轮转。首手必须带最小牌，可以夹在组合里。赢家领出的桌规从第二局起不限首牌。</p>
      <h3>二　点牌，再点出牌</h3>
      <p>3 最小，依次到 K、A、2。单张、对子${r.triples?'、三条':''}比最大单牌。比如一对 8 可以压一对 7。五张牌可以这样组：</p>
      <div class="examples">顺子　3 4 5 6 7<br>${r.flush==='off'?'':'同花　♥3 ♥6 ♥8 ♥J ♥K<br>'}葫芦　9 9 9 5 5<br>铁支　Q Q Q Q 4<br>同花顺　♣4 ♣5 ♣6 ♣7 ♣8</div>
      <p>${r.cut?'普通牌只能跟同型。铁支能切任何普通牌，同花顺还能切铁支。':'跟牌必须张数相同。五张按上表从弱到强，可以跨型。'}葫芦比三张，铁支比四张。JQKA2 不成顺。同顺比末张花色${r.straight==='low'?'':'，高位 23456 比 2'}${['ace','both'].includes(r.straight)?'，高位 A2345 比 A':''}。</p>
      <h3>三　决定要不要跟</h3>
      <p>不想跟就过，这轮再轮到你还能出。连续三家过牌，最后出牌者自由领出。领出不能过。有人出完就结算，联赛打满八局，累计罚分最少者夺冠，可并列。</p>
      <h3>本桌 · ${intro[game?.id||id]}</h3>${summary(r)}
      <p>${r.guard?'下家剩一张，领出单牌须出最大，跟单能压必须用最大。仍可领组合。':''}${r.dragon?'发到十三种点数即胜，多人同时集齐从首家顺位判定。':''}各地有不同习惯，这里是家庭组合，港澳桌依香港资料，未单列澳门规则。</p>
      <p>反复点提示可换方案，也能点牌型挑组合。方向键移到手牌，空格选牌，回车出牌，P 过牌，H 提示，Esc 暂停。按钮也可用 Tab 和回车。两种赛制分开自动保存。</p>
      </div>${btn('back',mode==='paused'?'返回暂停页':'知道了','gold wide')}`);
    window.ArcadeSolo?.guide?.('#heading');
  }
  function persist(){
    slots[game.limit]=game;
    write(game.limit,E.save(game));
  }
  function begin(g){
    hide();game=g;id=g.id;humans=g.humans;
    if(id==='custom')Object.assign(custom,g.r);
    viewer=0;selection=[];options=[];bySuit=false;
    tone([392,523,659]);
    persist();
    if(game.winner!==null) return settle();
    enterTurn();
  }
  function enterTurn(revealed=false){
    clearTimeout(timer);
    selection=[];cursor=-1;hintType='';
    const human=game.turn<game.humans;
    if(game.humans>1 && human && !revealed){
      viewer=game.turn;mode='handoff';active(false);app.innerHTML='';$('pause').hidden=true;
      dialog('handoff','请交给'+name(viewer),`${portrait(viewer)}<p>其他人请移开视线。确认后显示手牌。</p>${btn('take','查看手牌','gold wide')}${btn('leave','返回选桌','wide')}`);
      return;
    }
    if(human)viewer=game.turn;
    mode='play';active(true);$('pause').hidden=false;
    options=human?E.advice(E.view(game)):[];
    board();
    scheduleComputer();
  }
  function scheduleComputer(){
    if(!myTurn()) timer=setTimeout(()=>{
      if(mode==='play') act(E.choose(E.view(game)));
    },speed?300:930);
  }
  function act(cards){
    if(mode!=='play')return;
    E.play(game,cards);
    persist();
    if(game.winner!==null)return settle();
    tone(cards.length===5?[523,659,784]:cards.length?[330,440]:[196],.055);
    enterTurn();
  }
  function stop(){
    if(mode!=='play')return;
    clearTimeout(timer);mode='paused';active(false);
    app.innerHTML='';$('pause').hidden=true;
    pauseMenu();
  }
  function pauseMenu(){
    dialog('pause','茶歇片刻',`<p>${titles[id]}桌 · 第 ${game.past.length+1} / ${game.limit} 局　${name(game.turn)}行动</p>
      ${btn('continue','继续游戏','gold wide')}${btn('help','玩法教学','wide')}${btn('log','牌局记录','wide')}
      ${btn('restart','重新开桌','wide')}${btn('leave','返回选桌','wide')}`);
  }
  function record(){
    if(mode==='play')stop();
    const rows=game.history.map((a,i)=>`<p>${i+1}　${name(a.seat)}　${a.name}　<b>${a.cards.map(E.label).join(' ')}</b></p>`).reverse();
    dialog('log','牌局记录',`<div class="log">${rows.join('')||'尚无人出牌'}</div>${btn('back',mode==='paused'?'返回暂停页':'返回结算','gold wide')}`);
  }
  function back(){
    if(popup==='help'){
      if(mode==='paused'){
        pauseMenu();
        panel.querySelector('[data-action="help"]').focus();
      }else{
        hide();
        queueMicrotask(()=>document.querySelector('header [data-action="help"]').focus());
        if(mode==='play'){active(true);scheduleComputer();}
      }
      return;
    }
    if(mode==='paused')pauseMenu();
    else if(mode==='handoff')enterTurn();
    else if(mode==='menu')menu();
    else hide();
  }
  function confirmNew(n){
    const old=slots[n];
    if(old && E.results(old).length<n){
      dialog('confirm','重新开桌？',`<p>将替换${n===1?'短局':'八局联赛'}进度，另一种赛制的存档不变。</p><div class="actions">${btn('back','取消')}${btn('fresh','确认开桌','gold',n)}</div>`);
    }else fresh(n);
  }
  function fresh(limit){begin(E.start({id,custom,limit,humans}));}

  const myTurn=()=>mode==='play' && game.turn<humans;
  function face(c){
    const suit=E.suits[E.suit(c)], red='♦♥'.includes(suit);
    const html=window.SeatCard(E,c);
    const cls='card'+(red?' red':'');
    return `<button class="${cls}${game.must===c?' must':''}" data-value="${c}" data-action="card" aria-label="${E.label(c)}" aria-pressed="false" ${myTurn()?'':'disabled'}>${html}</button>`;
  }
  function seat(i,pos){
    const n=game.hands[i].length, last=game.history.findLast(h=>h.seat===i);
    return `<div class="seat s${pos}${game.turn===i?' turn':''}">${window.SeatPlays?.(game,i,E,false)||''}${portrait(i)}
      <div><b>${i+1} · ${name(i)}</b><div class="${n<=2?'urgent':''}">${n===1?'报单':n+' 张'} · 罚 ${E.totals(game)[i]}</div></div>
      <small>${game.turn===i?'思考中…':last?.name||'等候'}</small></div>`;
  }
  function board(){
    const g=game,human=myTurn(),top=g.top;
    const visible=human||humans===1;
    const last=g.history.at(-1);
    const turnText=g.must!==null?'第一手带 '+E.label(g.must):top?
      `${name(g.owner)} · ${top.name}　${g.passes?'连过 '+g.passes+' 家':'待跟'}`:
      (last?'三家过牌 · ':'')+name(g.turn)+'自由领出';
    app.innerHTML=`<section class="room">
      <div class="meta"><b>${titles[id]}桌　${g.past.length+1} / ${g.limit} 局</b>
        <small>${g.r.club?'♣ ♦ ♥ ♠':'♦ ♣ ♥ ♠'}　${g.r.cut?'同型＋强切':'同张数压制'}</small>
        ${btn('speed',speed?'快速':'常速')}${btn('log','记录')}</div>
      <div class="felt">
        ${[1,2,3].map(p=>seat((viewer+p)%4,p)).join('')}
        <div class="middle"><b>${turnText}</b>
        ${last&&!last.cards.length?`<span class="ticker">${name(last.seat)} · ${last.name}</span>`:''}</div>
      </div>
      <div class="rack">${window.SeatPlays?.(game,viewer,E,true)||''}
        <div class="info"><b>${viewer+1} · ${name(viewer)}　${g.hands[viewer].length} 张　罚 ${E.totals(g)[viewer]}</b>
        ${visible?btn('sort',bySuit?'按点数理牌':'按花色理牌'):''}</div>
        <div class="hand">${visible?E.sort(g.hands[viewer],g.r,bySuit).map(face).join(''):'<b>同屏保护 · 手牌已遮挡</b>'}</div>
        <div class="types">${human?[...new Set(options.map(a=>a.name))].map(s=>btn('hint',s,'',s)).join(''):''}</div>
        <div role="status" id="tip"></div>
        <div class="controls">${btn('clear','清空','', '',true)}${btn('hint','提示','mint','',!options.length)}
        ${btn('pass','过牌','','',!human||!!E.check(E.view(g),[]))}${btn('play','出牌','gold','',true)}</div>
      </div></section>`;
    refresh();
  }
  function refresh(){
    const tip=$('tip');
    if(!myTurn()){tip.textContent=name(game.turn)+'正在考虑出牌…';return;}
    const v=E.view(game),pick=selection.length;
    const reason=E.check(v,selection),passError=E.check(v,[]);
    const combo=E.classify(selection,game.r);
    const match=options.find(a=>a.cards.length===pick&&a.cards.every(c=>selection.includes(c)));
    for(const el of app.querySelectorAll('.hand button')){
      el.setAttribute('aria-pressed',String(selection.includes(+el.dataset.value)));
    }
    const control=a=>app.querySelector('.controls [data-action="'+a+'"]');
    control('play').disabled=!pick||!!reason;
    control('clear').disabled=!pick;
    tip.className=pick&&reason?'bad':'';
    tip.textContent=pick?(reason||`${combo.name} · ${match.left?'余牌最快 '+match.left+' 手出完':'出完即胜'}${cursor>=0?' · 再点可换':''}`):
      !options.length?'没有可压的牌，点「过牌」':game.must!==null?'轮到你 · 选含 '+E.label(game.must)+' 的牌，或点提示':
      game.top?(passError||'轮到你 · 选更大的牌或过牌'):'轮到你 · 自由领出，点牌型可选组合';
  }
  function selectCard(c){
    const i=selection.indexOf(c);
    if(i!==-1)selection.splice(i,1);
    else if(selection.length===5){$('tip').textContent='最多选五张，点已选牌取消';return;}
    else selection.push(c);
    cursor=-1;tone([i===-1?550:370],.035);refresh();
  }
  function hint(type){
    const list=type?options.filter(a=>a.name===type):options;
    if(!list.length)return;
    cursor=type===hintType?(cursor+1)%list.length:0;
    hintType=type;selection=[...list[cursor].cards];
    refresh();tone([440,554],.045);
  }
  function settle(){
    globalThis.ArcadeShowdown?.solo(game,E,name);
    mode='result';active(false);$('pause').hidden=true;
    const g=game,total=E.totals(g), done=g.past.length+1===g.limit;
    const leaders=total.flatMap((x,i)=>x===Math.min(...total)?[name(i)]:[]);
    tone(g.winner<humans?[523,659,784,1046]:[440,370,330],.12);
    app.innerHTML=`<section class="result">${portrait(g.winner)}
      <div class="eyebrow">${titles[id]}桌 · 第 ${g.past.length+1} / ${g.limit} 局</div>
      <h2>${g.dragon?'一条龙！':''}${name(g.winner)}${g.winner===0&&humans===1?'赢了！':'率先收工'}</h2>
      <p>${g.dragon?'集齐十三种点数':g.top.name+'　'+g.top.cards.map(E.label).join(' ')}</p>
      ${g.limit>1?`<h3>${done?'联赛冠军':'暂时领先'}　${leaders.join('、')}</h3>`:''}
      <table><thead><tr><th>牌友</th><th>余张 × 倍率</th><th>本局罚分</th><th>累计</th></tr></thead>
      <tbody>${g.bill.map((b,i)=>`<tr class="${i===g.winner?'won':''}"><td>${name(i)}</td>
        <td>${b.n} × ${b.factor}${b.extra>1?' × '+b.extra:''} ${b.note}</td><td>${b.points}</td><td>${total[i]}</td></tr>`).join('')}</tbody></table>
      <p>罚分越低越好。${scores[g.r.scoring]}</p>
      ${g.limit>1?`<details><summary>联赛逐局罚分</summary>${E.results(g).map((x,i)=>`<p>第 ${i+1} 局　${x.points.join('　/　')}　${name(x.winner)}胜</p>`).join('')}</details>`:''}
      <div class="actions">${btn('menu','返回选桌')}${btn('log','牌局记录')}${btn(done?'again':'next',done?'再来一场':'下一局','gold')}</div>
      </section>`;
  }

  function soundLabel(){$('sound').textContent=sound?'音效开':'音效关';}
  const actions={
    sound(){sound=!sound;write('sound',sound?'on':'off');soundLabel();tone([523,784]);},
    help, pause:stop, menu,back,custom:edit,log:record,
    leave(){
      dialog('leave','返回选桌？',`<p>可从选桌页继续本场。</p><div class="actions">${btn('back','取消')}${btn('menu','返回选桌','gold')}</div>`);
    },
    table(k){id=k;menu();},human(n){humans=+n;menu();},
    cycle(k){
      const values=E.choices[k],y=panel.scrollTop;
      custom[k]=values[(values.indexOf(custom[k])+1)%values.length];
      edit();panel.scrollTop=y;
      panel.querySelector('[data-value="'+k+'"]').focus({preventScroll:true});
    },
    new(n){confirmNew(+n);},fresh(n){fresh(+n);},restart(){confirmNew(game.limit);},
    resume(n){begin(slots[n]);},again(){fresh(game.limit);},next(){begin(E.next(game));},
    continue(){hide();enterTurn();},take(){hide();enterTurn(true);},
    speed(){speed=!speed;app.querySelector('[data-action="speed"]').textContent=speed?'快速':'常速';},
    sort(){bySuit=!bySuit;board();},card(c){selectCard(+c);},
    clear(){selection=[];cursor=-1;refresh();},hint,pass(){act([]);},play(){act(selection);}
  };
  document.addEventListener('click',ev=>{
    const b=ev.target.closest?.('button[data-action]');
    if(!b || b.disabled || !b.closest('header,#app,#panel') || b.closest('[inert]'))return;
    const key=b.dataset.action;
    if(Object.hasOwn(actions,key))actions[key](b.dataset.value);
  });
  document.addEventListener('keydown',ev=>{
    if(ev.defaultPrevented||ev.repeat||ev.ctrlKey||ev.metaKey||ev.altKey||ev.isComposing||
      ev.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog,[role="dialog"]')||
      document.querySelector('dialog[open]')||popup||mode!=='play')return;
    if(ev.key==='Escape'){stop();return;}
    if(!myTurn())return;
    const item=ev.target.closest?.('.hand button');
    if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){
      const list=[...app.querySelectorAll('.hand button')];
      const i=item?(list.indexOf(item)+(ev.key==='ArrowRight'?1:-1)+list.length)%list.length:0;
      list[i].focus();ev.preventDefault();
    }else if(ev.code==='KeyH'){
      hint('');
      if(selection.length)app.querySelector('.controls [data-action="play"]').focus();
    }
    else if(ev.code==='KeyP'){
      const error=E.check(E.view(game),[]);
      if(error)$('tip').textContent=error;
      else act([]);
    }
    else if(ev.key==='Enter' && (item||!ev.target.closest?.('a,button'))){
      ev.preventDefault();
      if(!selection.length)$('tip').textContent='请先选牌，或点提示';
      else if(!E.check(E.view(game),selection))act(selection);
      else refresh();
    }
  });
  window.addEventListener('blur',stop);
  window.addEventListener('arcade-pause',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  soundLabel();menu();

})();
