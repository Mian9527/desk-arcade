'use strict';
(() => {
  const E=Guangxi, $=id=>document.getElementById(id);
  const app=$('app'), modal=$('modal');
  const names=['你','阿岚','桂叔','小禾'];
  const words={chi:'吃',pong:'碰',kong:'明杠',add:'补杠',dark:'暗杠',pass:'过',win:'胡',out:'打出'};
  const brief={
    nn:'不吃牌 · 九分起胡 · 全求人',
    lz:'上家可吃 · 庄闲分值 · 七星烂',
    gl:'上家可吃 · 追牌 · 三口包付'
  };
  const intro={
    nn:'普通牌要靠自摸。留门清争高分，或多碰几手，单吊一张冲全求人。',
    lz:'平胡就能接炮。对子多可做七对，字牌齐、数牌疏可冲七星烂。',
    gl:'首圈留意庄家的第一张牌。向同一家要牌三次，双方自摸都可能让对方包付。'
  };
  const key='guangxi.game.v1';
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>game);
  globalThis.ArcadeTable?.watch(()=>({state:game,engine:E,names:names}));
  let game=null,saved=null,city='nn',horses=2,mode='menu',timer,selected=-1,note='',sorted=true;
  let speed=1, sound=true, audio, dialogMode='', hand=[],pendingStart=1;
  function warn(t) { $('warning').hidden=!t; $('warning').textContent=t; }
  try {
    const raw=localStorage.getItem(key);
    saved=E.decode(raw);
    if(raw!==null && !saved) warn('旧存档损坏，已跳过。新局将重新保存。');
    if(saved) { city=saved.city; if(city==='nn') horses=saved.horses; }
    sound=localStorage.getItem('guangxi.sound')!=='off';
  } catch { warn('本地存储不可用，本页仍可游玩。'); }
  function save() {
    saved=game;
    try { localStorage.setItem(key,E.encode(game)); warn(''); }
    catch { warn('写入失败，进度只在当前页面保留。'); }
  }
  function tone(kind) {
    if(!sound) return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const tune=kind==='win'?[392,494,587,784]:kind==='loss'?[349,294,262]:kind==='move'?[490,320]:[710];
      tune.forEach((f,i)=>{
        const osc=audio.createOscillator(), gain=audio.createGain(), len=kind==='move'?0.064:0.21;
        const at=audio.currentTime+i*len*.65;
        osc.type='triangle'; osc.frequency.value=f;
        gain.gain.setValueAtTime(.0001,at);
        gain.gain.exponentialRampToValueAtTime(.083,at+.006);
        gain.gain.exponentialRampToValueAtTime(.0001,at+len);
        osc.connect(gain).connect(audio.destination);
        osc.start(at); osc.stop(at+len+.01);
      });
    } catch {}
  }
  const sign=n=>n>0?'+'+n:String(n);
  const points=n=>`<strong class="${n<0?'minus':'plus'}">${sign(n)}</strong>`;
  const button=(action,label,cls='',extra='')=>`<button data-do="${action}" class="${cls}" ${extra}>${label}</button>`;
  const choices=()=>Object.keys(E.regions).map(c=>button('city',E.regions[c],city===c?'chosen':'',`data-city="${c}" aria-pressed="${city===c}"`)).join('');
  function setMode(next) {
    clearTimeout(timer);
    mode=next;
    $('pause').hidden=mode!=='play';
    window.ArcadeSolo?.active(mode==='play');
  }
  const ongoing=()=>saved && (!saved.result || saved.round<saved.limit);
  function menu() {
    setMode('menu');
    game=null;
    app.innerHTML=`<section class="poster"><div class="copy">
      <small>桂风牌社　／　四人桌</small><h1>广西麻将</h1>
      <p class="subtitle">一人入座，三位电脑牌友作陪</p>
      <div class="switch">${choices()}</div>
      <h3>${brief[city]}</h3><p>${intro[city]}</p>
      <div class="opt">${city==='nn'?button('horse',horses?'翻马　两张 ↻':'翻马　关闭 ↻','',`aria-pressed="${!!horses}"`):'疏牌可胡　·　同门数牌至少差三'}</div>
      <div class="starts">${button('short','快速一局','gold')}${button('long','八局联赛')}</div>
      ${ongoing()?button('resume',`继续存档　${E.regions[saved.city]} · 第 ${saved.round} / ${saved.limit} 局　›`,'continue'):''}
      <footer>家庭娱乐积分　·　单槽自动保存　·　民间玩法选编</footer>
    </div></section>`;
  }
  function start(limit) {
    pendingStart=limit;
    if(ongoing()) return popup('confirm','另开新桌？','<p>新牌局会覆盖当前保存的进度与积分。</p>',button('back','取消')+button('fresh','确认重开','gold'));
    fresh();
  }
  function fresh() {
    game=E.start(city,pendingStart,horses);
    sorted=true; save(); enter();
  }
  function enter() {
    if(modal.open) modal.close();
    selected=-1; note='';
    if(game.result) return result();
    setMode('play'); board(); schedule();
  }
  function popup(which,title,body,actions) {
    dialogMode=which;
    modal.innerHTML=`<h2 id="heading">${title}</h2>${body}<div class="buttons">${actions}</div>`;
    if(!modal.open) modal.showModal();
    modal.scrollTop=0;
  }
  function pause() {
    if(mode!=='play') return;
    setMode('paused');
    const notes=document.querySelector('dialog[aria-label="随手记"][open]');
    if(notes) notes.addEventListener('close',()=>{if(mode==='paused') pauseMenu();},{once:true});
    else pauseMenu();
  }
  function pauseMenu() {
    popup('pause','牌局暂停',`<p>${E.regions[game.city]} · 第 ${game.round} / ${game.limit} 局，牌墙余 ${game.wall.length} 张。手动继续后才会出牌。</p>`,
      button('return','继续游戏','gold')+button('rules','玩法教学')+button('restart','重新开局')+button('menu','返回选桌'));
  }
  function back() {
    if(dialogMode==='pause') return enter();
    if(dialogMode==='playRules') {
      modal.close();
      setMode('play');
      schedule();
      return;
    }
    if(dialogMode==='rules'&&mode==='paused') {
      pauseMenu();
      modal.querySelector('[data-do="rules"]').focus();
      return;
    }
    if(mode==='paused') return pauseMenu();
    modal.close();
  }
  function rules() {
    const playing=mode==='play';
    if(playing) setMode('paused');
    const c=game?.city||city;
    const details={
      nn:`<p>不能吃。普通自摸每家给 3 分，门清（暗杠不破）每家 4 分。接炮按自摸总分的一半算，低于 9 分不能接。故普通听口仍可自摸。</p>
      <p>清一色、碰碰胡、七对各 ×2，七对中每组四同再 ×2。四副全明后单吊接炮叫全求人，再 ×2。杠上花、杠上炮、抢补杠、海底摸或炮择一 ×2，杠优先。</p>
      <p>明杠或补杠由原供牌者给 1 分，暗杠各给 1 分，流局不算暗杠。庄家首打后无人碰或明杠，三家连跟同张，庄家各给 1 分。</p>
      <p>翻马（买马）${(game?.horses??horses)?'开 · 两张':'关'}。开启时胡后从墙头最多翻两张，只计胡家中马，胡分乘以 1 加命中数。庄家起依次对应 159东中、26南发、37西白、48北。</p>`,
      lz:`<p>可吃。平胡接炮 5 分，自摸各 2 分，庄家胡或自摸时庄家付分都加 2。疏牌在本桌叫十三幺，接炮 8 分、自摸各 3 分，同样算庄闲差。</p>
      <p>七星烂、七对、碰碰胡、清一色、字一色接炮 35 分，自摸各 15 分，无庄闲差。清一色或字一色配七对或碰碰胡再翻倍。杠上花、杠上炮、抢补杠翻倍。</p>
      <p>明杠和补杠原供牌者给 3 分，暗杠各给 2 分。流局计杠。</p>`,
      gl:`<p>可吃。庄家首张后另外三家依次打同张，期间没人吃碰明杠，算追牌，庄家各给 1 分。荒庄由末摸者接庄。</p>
      <p>一方向另一家吃、碰或明杠合计三次，这两家间点炮加倍，任一自摸由另一家包三份再翻倍。补杠沿用原碰，多个关系按座次从你起取首家。</p>
      <p>本桌积分取最高项，平胡 1、碰碰胡 2、清一色或七对或乱烂 4、七星烂 8。自摸加 1，杠上花再加 1。明杠与补杠供牌者给 1，暗杠各给 2，荒庄不计杠。</p>`
    };
    popup(playing?'playRules':'rules',E.regions[c]+'桌 · 玩法教学',`<h3>先凑四组牌和一对将</h3>
      <p>四人共 136 张，无花无鬼。你先坐庄拿 14 张，闲家 13 张。摸牌自动完成，点一张手牌，再点它或按「出牌」。出牌顺序是你 → 阿岚 → 桂叔 → 小禾。</p>
      <p>一组可为同门顺子（如 3、4、5 筒）、三张相同的刻子或四张相同的杠。风牌和中发白不能成顺。凑齐可自摸或接别人的弃牌。门内七对也能胡，四同算两对。</p>
      <p>吃只取上家弃牌成顺，碰取任一家弃牌成刻。吃碰后出一张。明杠用手里三张接弃牌，暗杠用手里四张，补杠为碰后加第四张。杠从尾部补摸，补杠可抢胡。墙空只判胡。</p>
      <p>胡优先于碰杠，碰杠优先于吃。同级按出牌者下家起截胡，只结一位。胡家坐庄，南宁与柳州流局连庄。八局结束按累计分排位，允许并列。</p>
      <h3>${brief[c]}</h3>${details[c]}
      ${c==='nn'?'':'<p>疏牌须门内 14 张全不同，万筒条三门都有，每门内任意两张点数差至少三，如 1、4、8 万。字牌集齐七种为七星烂。</p>'}
      <h3>操作与读牌</h3><p>左右键选牌，回车出牌，空格过牌，H 提示，Esc 暂停。也可全程点按。暗杠对手看不到牌面。听牌余量按自己可见的信息估算，可能在他人手上。清一色只用一种数牌，碰碰胡全为刻或杠配一对。</p>
      <p>三地民间玩法各有分支。本作采用上述家庭桌计分，不设封胡、互包或额外天杠奖。所有积分仅供本桌娱乐。</p>`,button('back','知道了','gold'));
    window.ArcadeSolo?.guide?.('#heading');
  }
  function face(t) {
    if(t===null) return '<span class="tile mj-stone back"></span>';
    const art=window.MJTiles.face(E.name(t));
    return `<span class="tile mj-stone s${Math.floor(t/9)} t${t}" role="img" title="${E.name(t)}" aria-label="${E.name(t)}">${art}</span>`;
  }
  function openSets(p,reveal=false) {
    return game.melds[p].map(m=>`<span class="set" title="${words[m.type]} · ${names[m.from]}">${m.tiles.map(t=>face(!reveal&&p!==0&&m.type==='dark'?null:t)).join('')}</span>`).join('');
  }
  function seat(p) {
    const g=game, mine=p===0;
    return `<div class="seat seat${p} ${g.actor===p?'lit':''}">
      <div class="who"><span class="portrait">${'榕岚桂禾'[p]}</span>
      <span>${names[p]}${g.dealer===p?'<mark>庄</mark>':''} ${points(g.totals[p])}</span></div>
      <div class="sets">${mine?'':`<span class="backs" role="img" aria-label="暗牌 ${g.hands[p].length} 张">${face(null).repeat(g.hands[p].length)}</span>`}${openSets(p)}</div></div>`;
  }
  function river(p) {
    const arr=game.rivers[p];
    return `<div class="river r${p}" role="group" aria-label="${names[p]}的弃牌">${(game.lastOut[p]?.length?'<span class="seat-discard" data-front="'+p+'" aria-label="最近出牌">'+ game.lastOut[p].map(t=>face(t)).join('')+'</span>':'')}${arr.map((t,i)=>`<span class="${game.last?.from===p&&!game.last.rob&&i===arr.length-1?'last':''}">${face(t)}</span>`).join('')}</div>`;
  }
  function actionName(a) {
    if(a.type==='win') return game.phase==='play'?'自摸胡':game.last.rob?'抢杠胡':'胡牌';
    if(a.type==='pass') return '过';
    if(a.type==='chi') return '吃 '+[...a.tiles,a.tile].sort((a,b)=>a-b).map(t=>t%9+1).join('')+E.name(a.tile).slice(-1);
    return words[a.type]+' '+E.name(a.tile);
  }
  function ordered() {
    const arr=game.hands[0].slice();
    const hasDraw=game.phase==='play'&&game.actor===0&&game.draw!==null;
    if(hasDraw) arr.pop();
    if(sorted) arr.sort((a,b)=>a-b);
    if(hasDraw) arr.push(game.draw);
    return arr;
  }
  function status() {
    if(game.actor!==0) return names[game.actor]+' 思考中…';
    if(game.phase==='react') return names[game.last.from]+(game.last.rob?' 补杠 ':' 打出 ')+E.name(game.last.tile);
    return game.draw===null?'请打出一张牌':'摸到 '+E.name(game.draw)+' · 轮到你';
  }
  function board() {
    const g=game;
    hand=ordered();
    app.innerHTML=`<section class="table">
      <div class="ribbon"><b>${E.regions[g.city]}　${g.round} / ${g.limit} 局</b><span>${brief[g.city]}${g.horses?' · 两马':''}</span>${button('speed',speed===1?'常速 ›':'快速 »')}</div>
      <div class="felt">
       ${[2,3,1].map(p=>seat(p)).join('')}
       ${E.seats.map(river).join('')}
       <div class="compass"><small>牌墙</small><b>${g.wall.length}</b><span>${g.feed.length?names[g.feed[0].p]+' '+words[g.feed[0].type]+(g.feed[0].t===null?'':' '+E.name(g.feed[0].t)):'开局'}</span></div>
       ${seat(0)}
      </div>
      <div class="tray">
       <div class="controls"><b role="status">${status()}</b><div id="actions"></div></div>
       <div id="rack"></div><div id="tip" role="status"></div>
      </div></section>`;
    for(const river of app.querySelectorAll('.river')) river.scrollTop=river.scrollHeight;
    rack();
  }

  function rack() {
    const g=game,mine=g.actor===0,can=mine&&g.phase==='play',hasDraw=can&&g.draw!==null;
    $('rack').innerHTML=hand.map((t,i)=>button('tile',face(t),
      'piece '+(selected===i?'picked ':'')+(hasDraw&&i===hand.length-1?'drawn':''),
      `data-index="${i}" aria-label="${E.name(t)}" aria-pressed="${selected===i}" ${can?'':'disabled'}`)).join('');
    const actions=mine?E.legal(g):[];
    $('actions').innerHTML=button('sort',sorted?'理牌 ✓':'理牌')+button('hint','提示','',mine?'':'disabled')+
      actions.filter(a=>a.type!=='out').map(a=>button('act',actionName(a),a.type==='win'?'gold':a.type==='pass'?'':'take',`data-id="${a.id}"`)).join('')+
      (can?button('out','出牌','gold',selected<0?'disabled':''):'');
    let tip=note;
    if(!can||selected>=0) {
      const rest=hand.filter((_,i)=>i!==selected);
      const waits=E.waits(E.view(g,0),rest);
      if(waits.length) tip+=(tip?'　':'')+(can?'打出后听 ':'听 ')+waits.map(r=>E.name(r.t)+(r.selfOnly?'(自摸)':'')+'×'+r.n).join('、');
      else if(can&&!tip) tip='选中 '+E.name(hand[selected])+'，再点一次打出';
    }
    $('tip').textContent=tip||(can?'点牌两次打出，或选牌后按「出牌」。':mine?'选择一种行动，或按空格过牌。':'观察各家的弃牌和亮出的组合。');
  }
  function schedule() {
    clearTimeout(timer);
    if(mode==='play'&&game.actor!==0) timer=setTimeout(()=>{
      if(mode==='play'&&game.actor!==0) move(E.suggest(E.view(game)).id);
    },650/speed);
  }
  function move(id) {
    E.step(game,id);
    while(game.phase==='react' && game.actor!==0) E.step(game,E.suggest(E.view(game)).id);
    save(); note=''; selected=-1;
    if(game.result) {
      tone(game.result.winner===0?'win':'loss'); result();
    } else { tone('move'); board(); schedule(); }
  }
  function hint() {
    const a=E.suggest(E.view(game));
    if(a.type==='out') {
      selected=hand.lastIndexOf(a.tile);
      const d=E.distance(hand.filter((_,i)=>i!==selected),game.melds[0].length,game.city);
      note='建议打 '+E.name(a.tile)+(d>0?' · 距听牌约 '+d+' 步':d===0?' · 已成听形':'');
    } else note='建议'+actionName(a)+(a.type==='pass'?'，保留当前搭子。':'');
    rack();
  }
  function result() {
    globalThis.ArcadeShowdown?.solo(game,E,names,{tiles:true});
    setMode('done');
    const g=game,r=g.result,w=r.winner,draw=w===null,self=w===r.from,final=g.round===g.limit;
    const order=E.seats.slice().sort((a,b)=>g.totals[b]-g.totals[a]);
    const leaders=order.filter(i=>g.totals[i]===g.totals[order[0]]);
    const title=draw?'流局':names[w]+(self?'自摸胡牌':'胡牌')+' · '+E.name(r.tile);
    const summary=final&&g.limit>1?'联赛结束 · '+leaders.map(i=>names[i]).join('、')+(leaders.length>1?'并列第一':'夺冠'):
      draw?'牌墙已空':w===0?'本局获胜':'本局未胜';
    const handEnd=draw?[]:g.hands[w].slice().sort((a,b)=>a-b);
    if(!self && !draw) handEnd.push(r.tile);
    app.innerHTML=`<section class="sheet"><small>${E.regions[g.city]}　第 ${g.round} / ${g.limit} 局　·　${summary}</small>
      <h2>${title}</h2>
      ${draw?'<p>无人胡牌，按本桌流局规则结算。</p>':`<div class="winning">${openSets(w,true)}<span class="set">${handEnd.map(face).join('')}</span></div>
      <p>${r.labels.join(' · ')}　|　${self?'自摸底分':'点炮底分'} ${r.unit} 分${r.extra?'，庄家另加 '+r.extra:''}</p>
      ${g.horses?`<p>翻马　${r.horses.map(t=>E.name(t)+' → '+names[E.horseSeat(t,g.dealer)]).join('　')||'墙空'}　中 ${r.hits} 张 · 胡分 ×${1+r.hits}</p>`:''}`}
      <table><thead><tr><th>座位</th><th>本局（分）</th><th>累计（分）</th><th>排名</th></tr></thead>
      <tbody>${order.map(i=>`<tr class="${i===0?'you':''}"><td>${names[i]}${i===g.dealer?' · 庄':''}</td><td>${points(r.delta[i])}</td><td>${points(g.totals[i])}</td><td>${1+order.filter(j=>g.totals[j]>g.totals[i]).length}</td></tr>`).join('')}</tbody></table>
      <div class="ledger">${g.ledger.map(e=>`<span>${e.reason}　${names[e.from]} → ${names[e.to]}　${e.value} 分</span>`).join('')||'本局无积分变动'}</div>
      ${g.round>1?`<details><summary>逐局战绩</summary>${g.history.map((h,i)=>`<p>${i+1} 局 · ${h.winner===null?'流局':names[h.winner]+'胡'}　${h.delta.map((n,j)=>names[j]+sign(n)).join('　')}</p>`).join('')}</details>`:''}
      <div class="buttons">${final?button('again','再来一场','gold'):button('next','下一局 · '+names[r.next]+'坐庄','gold')}${button('menu','返回选桌')}</div>
    </section>`;
  }
  function playAction(cmd,data) {
    if(cmd==='pause') return pause();
    if(cmd==='speed') { speed=speed===1?3:1; board(); schedule(); return; }
    if(cmd==='sort') { sorted=!sorted; selected=-1; note=''; hand=ordered(); rack(); return; }
    if(game.actor!==0) return;
    if(cmd==='hint') return hint();
    if(cmd==='act') return move(data.id);
    if(game.phase!=='play') return;
    if(cmd==='tile'&&selected!==Number(data.index)) {
      selected=Number(data.index); note=''; tone(); rack(); return;
    }
    if((cmd==='tile'||cmd==='out')&&selected>=0) move('out.'+hand[selected]);
  }
  function updateSound() { $('sound').textContent=sound?'音效开':'音效关'; }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(!b||!(app.contains(b)||modal.contains(b)||b.closest('header')===document.querySelector('body > header'))) return;
    const cmd=b.dataset.do;
    switch(cmd) {
      case 'sound':
        sound=!sound; updateSound(); tone();
        try {localStorage.setItem('guangxi.sound',sound?'on':'off');} catch {warn('无法保存音效设置。');}
        break;
      case 'rules': rules(); break;
      case 'city': city=b.dataset.city; menu(); break;
      case 'horse': horses=horses?0:2; menu(); break;
      case 'short': tone(); start(1); break;
      case 'long': tone(); start(8); break;
      case 'fresh': fresh(); break;
      case 'resume': game=saved; city=game.city; if(city==='nn') horses=game.horses; enter(); break;
      case 'again': pendingStart=game.limit; fresh(); break;
      case 'return': enter(); break;
      case 'restart': start(game.limit); break;
      case 'back': back(); break;
      case 'menu':
        if(dialogMode==='pause'&&modal.open) {
          popup('leave','返回选桌？','<p>当前牌局将暂停，可从选桌页继续存档。</p>',button('back','取消')+button('menu','确认返回','gold'));
          break;
        }
        modal.close(); menu(); break;
      case 'next': E.next(game); save(); enter(); break;
      default: if(mode==='play') playAction(cmd,b.dataset);
    }
  });
  modal.addEventListener('cancel',e=>{ e.preventDefault(); back(); });
  window.addEventListener('keydown',e=>{
    if(mode!=='play'||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
       document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]')) return;
    if(e.key==='Escape') {e.preventDefault(); pause(); return;}
    if(game.actor!==0) return;
    if(e.target.closest?.('button,a') && ['Enter',' '].includes(e.key)) return;
    if(e.key==='Enter'&&game.phase==='play'&&selected<0) {
      $('tip').textContent='请先点选手牌或用左右键选牌，再按回车出牌。';
    } else if(e.code==='KeyH') hint();
    else if(e.key===' '&&game.phase==='react') move(E.legal(game).find(a=>a.type==='pass').id);
    else if(game.phase==='play' && e.key==='Enter' && selected>=0) playAction('out');
    else if(game.phase==='play'&&['ArrowLeft','ArrowRight'].includes(e.key)) {
      selected=selected<0?(e.key==='ArrowLeft'?hand.length-1:0):(selected+hand.length+(e.key==='ArrowLeft'?-1:1))%hand.length;
      note=''; rack();
    } else return;
    e.preventDefault();
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  updateSound(); menu();
})();
