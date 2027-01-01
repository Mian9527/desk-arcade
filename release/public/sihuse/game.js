'use strict';
(()=>{
  const E=window.Sihuse, $=id=>document.getElementById(id);
  const table=$('table'), shade=$('shade');
  const button=(act,label,cls='',disabled=false)=>'<button data-act="'+act+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
  const signed=x=>x>0?'+'+x:String(x);
  const key=limit=>'sihuse.game.'+limit;
  let prefs={sound:true,fast:false,sort:0}, mode='tw', n=4;
  const slots={};
  globalThis.window?.ArcadeSolo?.track?.('tokens',()=>state);
  let state=null,timer=0,modal='',selected=-1,tip='',audio,focusBefore;
  function warn(msg){$('warning').textContent=msg}
  function savePrefs(){
    try {localStorage.setItem('sihuse.prefs',JSON.stringify(prefs))}
    catch {warn('本机无法保存设置')}
  }
  function save(){
    slots[state.limit]=state;
    try {localStorage.setItem(key(state.limit),E.encode(state))}
    catch {warn('存档写入失败 · 当前进度仅留在本页')}
  }
  for (const limit of [1,8]) {
    try {
      const raw=localStorage.getItem(key(limit));
      if (raw!==null) {
        const slot=E.restore(raw);
        if (slot?.limit===limit) slots[limit]=slot;
        else warn('已忽略损坏的牌局存档');
      }
    } catch {warn('本机存储不可用 · 请保留此页')}
  }
  try {
    const p=JSON.parse(localStorage.getItem('sihuse.prefs'));
    if (p&&typeof p.sound==='boolean'&&typeof p.fast==='boolean'&&[0,1,2].includes(p.sort)) prefs=p;
  } catch {}
  function sound(kind) {
    if (!prefs.sound) return;
    try {
      audio ||= new (window.AudioContext||window.webkitAudioContext)();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
      const notes=kind==='win'?[392,523,659,784]:kind==='end'?[392,330,262]:
        kind==='meld'?[523,659]:kind==='start'?[330,392,523]:[kind==='card'?205:440];
      notes.forEach((freq,i)=>{
        const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+i*.095;
        o.type='triangle'; o.frequency.value=freq;
        g.gain.setValueAtTime(.0001,at); g.gain.exponentialRampToValueAtTime(.095,at+.009);
        g.gain.exponentialRampToValueAtTime(.0001,at+(notes.length>1?.38:.11));
        o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+.42);
      });
    } catch {}
  }
  function active(on) {
    window.ArcadeSolo?.active(on);
    $('pause').hidden=!state||!!state.result;
    $('sound').textContent=prefs.sound?'音效开':'音效关';
  }
  function card(c,size='') {
    return '<span class="tile s'+E.suit(c)+' '+size+'" title="'+E.name(c)+'"><i>'+E.color(c)+'</i><b>'+E.face(c)+'</b><em>◆</em></span>';
  }
  const tiles=(cards,size='tiny')=>cards.map(c=>card(c,size)).join('');
  const melds=p=>p.melds.map(g=>'<span class="meld" title="'+g.label+' '+g.hu+'胡">'+tiles(g.cards)+'</span>').join('');
  const badge=(s,i)=>s.dealer===i?'<small>庄</small>':'';
  const sub=mode=>mode==='tw'?'满 10 胡 · 宫组 2 · 三色兵 3 / 四色兵 5':'奇数胡 · 宫组 1 · 三色兵 1 / 四色兵 2';
  function menu(){
    clearTimeout(timer);state=null;active(false);
    const resume=[8,1].map(limit=>{
      const s=slots[limit];
      return !s||s.history.length===limit?'':button('resume'+limit,'继续'+(limit===8?'八局赛':'单局')+'　'+E.rules[s.mode].name+' · 第 '+(s.records.length)+' 局','resume');
    }).join('');
    table.innerHTML=`<section class="welcome"><div class="intro">
      <div class="overline">海 风 茶 楼　/　象 棋 纸 牌</div>
      <h1>四色牌</h1><p>留将帅，凑兵阵。把最后一张杂牌打出去。</p>
      <div class="choices">${['tw','km'].map(m=>button(m,E.rules[m].name,m===mode?'chosen':'')).join('')}</div>
      <div class="desc">${sub(mode)}<br>${mode==='tw'?'明杠必接，够十胡才可吃对。':'可过杠，可直接吃对，胡数加三计分。'}</div>
      <div class="numbers"><span>牌桌人数</span>${[2,3,4].map(v=>button('n'+v,v+'人',v===n?'chosen':'',mode==='km'&&v<4)).join('')}</div>
      <div class="begin">${button('new1','快速开局','gold')}${button('new8','八局茶会')}</div>
      <div class="note">单人对 ${n-1} 位电脑 · 两种赛程各自自动存档</div>
      ${resume}
      <div class="lesson"><b>入桌三步</b><span>壹　单击选牌，再按打出</span><span>贰　有牌可接时选吃、碰或过</span><span>叁　全成组且胡数达标就胡牌</span></div></div></section>`;
  }
  function summary(){
    const a=E.analyze(state.players[0].hand,state.mode,state.players[0].melds);
    return a;
  }
  function arranged(a) {
    const cards=state.players[0].hand.slice();
    if (prefs.sort===0) return [...a.groups.flatMap(g=>g.cards),...a.loose];
    return cards.sort(prefs.sort===1?(a,b)=>a-b:(a,b)=>E.rank(a)-E.rank(b)||a-b);
  }
  function actionLabel(m) {
    if (m.kind==='win') return '胡牌 · '+m.win.hu+' 胡';
    if (m.kind==='discard') return '打出'+E.name(m.card);
    if (m.kind==='pass') return '过';
    return E.verbs[m.kind]+' '+m.group.cards.map(E.name).join('')+' ＋'+m.group.hu;
  }
  function render() {
    const s=state;
    if (!s) return menu();
    if (s.result) return settlement();
    const t=E.turn(s), self=t.seat===0, disc=self&&s.phase==='discard'&&t.moves[0].kind==='discard';
    const a=summary(), hand=arranged(a), scores=E.scores(s), p=s.players[0],o=s.offer;
    const picked=hand[selected];
    const claim=self&&!disc;
    const waits=s.phase==='discard'&&s.seat===0?[]:E.waits(E.view(s,0));
    const status=disc?'轮到你出牌':claim?t.moves[0].kind==='win'?'可以胡牌':'轮到你接牌':
      t.seat>0?E.labels[t.seat]+'正在选牌':s.phase==='draw'?E.labels[s.seat]+'翻牌':'无人接牌';
    const guide=disc?'点选手牌，再按打出。将帅要留在手里。':claim?
      (t.moves.at(-1).kind==='pass'?'选择要亮出的牌组，或过这一手。':'本桌必须接，选择下方动作。'):
      waits.length?'听牌　'+waits.map(E.name).join('、'):'自动推进中，有机会时会停下。';
    const cost=claim?new Set(t.moves.flatMap(m=>m.cost||[])):new Set();
    const starts=new Set();
    let pos=0;
    for (const g of a.groups) {starts.add(pos);pos+=g.cards.length}
    const playerHand=hand.map((c,i)=>{
      const cls=['piece',i===selected?'picked':'',!prefs.sort&&i>=pos?'stray':'',
        !prefs.sort&&starts.has(i)?'start':'',cost.has(c)?'lit':''].join(' ');
      return '<button data-act="pick'+i+'" aria-label="'+E.name(c)+(E.general(c)?'不可打出':'')+'" aria-pressed="'+(i===selected)+'" class="'+cls+'"'+(!disc?' disabled':'')+'>'+card(c)+'</button>';
    }).join('');
    const others=s.players.map((q,i)=>!i?'':`<article class="rival ${t.seat===i?'acting':''}">
      <div class="who"><b>${E.labels[i]}</b>${badge(s,i)}<span>${q.hand.length} 张 · 明 ${E.total(q.melds)} 胡</span><strong>${signed(scores[i])}</strong></div>
      <div class="tray">${melds(q)||'<div class="backs"></div>'}</div></article>`).join('');
    table.innerHTML=`<section class="board">
      <div class="line"><b>${E.rules[s.mode].name}　${s.records.length} / ${s.limit} 局</b><span>${sub(s.mode)}</span>
      <div>${button('ledger','牌河与记录')}${button('speed',prefs.fast?'快放':'常速')}</div></div>
      <div class="rivals">${others}</div>
      <div class="center">
        <div class="events"><div class="overline">桌上动静</div>${s.log.slice(0,4).map(l=>'<p>'+l+'</p>').join('')||'<p>洗牌完毕 · 庄家先打</p>'}</div>
        <div class="stage"><div class="stock"><div class="back"></div>余 ${s.stock.length} 张</div>
        <div class="focus">${o?card(o.card,'large'):'<div class="empty">✥</div>'}
          <strong>${o?E.labels[o.from]+(o.draw?'翻出':'打出')+E.name(o.card):status}</strong></div></div>
        <aside><div class="overline">当前配组</div><strong>${a.hu} <small>胡</small></strong><span>杂牌 ${a.loose.length} 张</span>
        ${button('analysis','查看拆解 ›')}</aside>
      </div>
      <div class="mine"><div class="who"><b>你</b>${badge(s,0)}<span>${p.hand.length} 张 · 明 ${E.total(p.melds)} 胡</span><strong>${signed(scores[0])}</strong>
      <div class="tray">${melds(p)}</div></div>
      <div class="hand">${playerHand}</div>
      <div class="guide" role="status"><b>${status}</b><span>${tip||guide}</span></div>
      <div class="controls"><div>${button('sort','理牌 · '+['成组','按色','按字'][prefs.sort])}${button('hint','提示','',!self)}</div>
      <div class="actions">${disc?button('send',picked===undefined?'打出':'打出 '+E.name(picked),'gold',picked===undefined):
        claim?t.moves.map((m,i)=>button('do'+i,actionLabel(m),m.kind==='pass'?'':'gold')).join(''):button('skip','快进到我')}</div></div>
      </div></section>`;
  }

  function groups(list) {
    return list.map(g=>`<div class="row"><span>${g.open?'明':'手'} · ${g.label}</span><div>${tiles(g.cards)}</div><b>${g.hu} 胡</b></div>`).join('');
  }
  function settlement() {
    const s=state,r=s.result, done=s.limit===s.records.length;
    const scores=E.scores(s), max=Math.max(...scores);
    const leaders=E.labels.slice(0,scores.length).filter((_,i)=>scores[i]===max);
    const title=r.winner<0?'牌尽流局':E.labels[r.winner]+' · '+r.method+' '+r.hu+' 胡';
    const after=done?button('again',s.limit===1?'再来一局':'再赛八局','gold'):button('next','下一局','gold');
    table.innerHTML=`<section class="receipt">
      <div class="overline">${E.rules[s.mode].name}　/　第 ${s.records.length} 局</div>
      <h2>${title}</h2>
      <p>${r.winner<0?'无人胡牌，本局积分不变。':'每家计 '+r.unit+' 分（'+r.hu+(s.mode==='km'?' 胡 ＋ 3':' 胡 − 10 ＋ 1')+'），胡家收取其余各家积分。'}</p>
      <div class="scores">${scores.map((v,i)=>`<div class="${r.winner===i?'won':''}">${E.labels[i]}<b>${signed(r.delta[i])}</b>累计 ${signed(v)}</div>`).join('')}</div>
      ${done&&s.limit>1?'<h3>茶会榜首　'+leaders.join('、')+' · '+max+' 分</h3>':''}
      <div class="begin">${after}${button('review','逐局记录')}${button('menu','回到茶楼')}</div>
      <h3>${r.winner<0?'你的配组':E.labels[r.winner]+'的胡牌拆解'}${s.offer?'　·　'+E.labels[s.offer.from]+(s.offer.draw?'翻出':'打出')+E.name(s.offer.card):''}</h3>
      ${r.winner<0?analysis():groups(r.groups)}</section>`;
  }
  function analysis() {
    const a=summary(),s=state;
    return groups([...s.players[0].melds,...a.groups])+
      '<p>合计 '+a.hu+' 胡　杂牌 '+(a.loose.map(E.name).join('、')||'无')+'</p>'+
      '<p>先尽量把牌归组，再取最高胡数。接牌胡时，最后接成的一组按明组重算。</p>';
  }
  function help() {
    return `<h3>先玩一手</h3><p>一副 112 张，红黄绿白各七种字，每种四张。红黄用帅仕相、炮兵，绿白用将士象、包卒。庄家 21 张，别人各 20 张。你先坐庄，八局赛逐局轮庄，累计积分最高者胜。</p>
      <p>成组理牌时，带橙点的是暂时落单的牌。先试着打出缺搭子的杂牌。将帅不能打，自己就值 1 胡，也可以配同色士象。点击「提示」查看建议，再自行确认。</p>
      <h3>怎么接牌</h3><p>打出后依次问胡、杠、碰、吃，同级按座次。碰要手里有两张一样的，杠要三张。只有下家能吃，吃进后整组摊开，不能再拆。比如上家打红马，你有红车、红炮，就能吃。每次接完还要再打一张，没牌能打就不能接。</p>
      <p>没人接时下家公开翻一张，翻牌人也能接且同级优先，翻牌人和下家能吃。翻到将帅，先问各家胡，再由翻牌人收下，若收后无牌可打则入河。牌堆用完且无人再接就流局。能胡必胡，起手庄家成牌也能胡。</p>
      <h3>两地记分</h3>
      <div class="row"><b>组型</b><b>台湾</b><b>金门</b></div>
      ${[['将帅单张',1,1],['同色将士象',2,1],['同色车马炮',1,1],['异色三兵',3,1],['异色四兵',5,2],['同色同字一对',0,0],['明碰 / 暗刻','1 / 3','1 / 3'],['明杠 / 暗杠','6 / 8','6 / 8'],['将帅碰 / 暗刻','3 / 3','1 / 3'],['将帅明杠 / 暗杠','8 / 6','6 / 8']].map(r=>'<div class="row">'+r.map(x=>'<span>'+x+'</span>').join('')+'</div>').join('')}
      <p>台湾十胡（2–4 人）全成组且至少 10 胡，能明杠必接。吃对要求其余牌已满 10 胡。每家按超出 10 胡的部分加 1 分。</p>
      <p>金门单胡（4 人）全成组且胡数为奇数，无十胡门槛。可以过杠，吃对不限胡数。每家按胡数加 3 分。</p>
      <h3>本桌约定</h3><p>参考台湾十胡与金门家传记述，细节从简。将帅碰杠按表，不另加单张。允许兵卒配对，手中可拆组。放过碰仍能参与吃。无点花、额外翻倍和相公罚分。所有胜法同分，只记家庭娱乐积分。</p>
      <p>左右键选牌，回车打出，数字键按从左到右接牌，H 提示，P 暂停。也能用 Tab 逐个选择按钮。牌河与记录可查所有已公开的牌。</p>`;
  }
  function show(which) {
    clearTimeout(timer);active(false);
    if (!modal) focusBefore=document.activeElement;
    modal=which;
    const s=state;
    let title='', body='', close=button('close','知道了','gold');
    if (which==='help') {title='茶楼牌谱'; body=help()}
    if (which==='analysis') {title='我的牌组'; body=analysis()}
    if (which==='ledger') {
      title='明牌与牌河';
      body=s.players.map((p,i)=>'<h3>'+E.labels[i]+' · 明 '+E.total(p.melds)+' 胡</h3><div class="tray">'+(melds(p)||'尚未亮牌')+'</div><p>入河　'+(p.river.map(E.name).join('、')||'无')+'</p>').join('')+
        '<h3>最近动作</h3>'+s.log.map(l=>'<p>'+l+'</p>').join('');
    }
    if (which==='review') {
      title='逐局记录';
      body=s.history.map((r,i)=>'<h3>第 '+(i+1)+' 局 · '+(r.winner<0?'流局':E.labels[r.winner]+r.method+' '+r.hu+' 胡')+'</h3><p>'+r.delta.map((v,j)=>E.labels[j]+' '+signed(v)).join('　')+'</p>').join('');
    }
    if (which==='pause') {
      title='歇一会儿';
      body='<p>已暂停 · '+E.rules[s.mode].name+' · 第 '+s.records.length+' 局</p>';
      close=button('close','继续游戏','gold')+button('restart','重新开赛')+button('menu','回到茶楼');
    }
    if (which==='leave') {
      title='回到茶楼？';
      const resume=s.limit===8?'继续八局赛':'继续单局';
      body='<p>本局将暂停，进度保留在本页。回到茶楼后可点「'+resume+'」接着打。</p>';
      close=button('close','取消')+button('leave','确认离桌','gold');
    }
    if (which==='restart'||which.startsWith('replace')) {
      title='重新开赛？';
      body='<p>将替换当前赛程的进度，另一种赛程的存档会保留。</p>';
      close=button('close','取消')+button('confirm','确认重开','gold');
    }
    table.inert=true;
    shade.hidden=false;
    shade.innerHTML='<div class="panel"><h2 id="heading">'+title+'</h2><div class="scroll">'+body+'</div><div class="begin">'+close+'</div></div>';
    shade.querySelector('button').focus({preventScroll:true});
    if(which==='help')window.ArcadeSolo?.guide?.('#heading');
  }
  function clearPanel(){
    table.inert=false;shade.hidden=true;shade.innerHTML='';modal='';
  }
  function close(){
    if (modal==='leave') return show('pause');
    const old=modal;
    clearPanel();
    if (old==='restart'||(state&&!state.result&&document.hidden)) return show('pause');
    focusBefore?.focus({preventScroll:true});
    schedule();
  }
  function pause(){if (state&&!state.result&&modal!=='pause') show('pause')}
  function resetChoice(){selected=-1;tip=''}
  function enter(s) {
    clearPanel();state=s;mode=s.mode;n=s.players.length;
    resetChoice();sound('start');save();render();schedule();
  }
  function commit(m,quick=false) {
    E.play(state,m.id);resetChoice();
    if (!quick) sound(state.result?state.result.winner===0?'win':'end':m.group?'meld':'card');
  }
  function auto(t) {
    return t.seat<0?t.moves[0]:E.recommend(E.view(state,t.seat),t.moves);
  }
  function schedule() {
    clearTimeout(timer);
    active(!!state&&!state.result&&!modal);
    if (!state||state.result||modal) return;
    if (document.hidden) return pause();
    const t=E.turn(state);
    if (t.seat===0) return;
    const delay=t.moves[0].kind==='draw'?110:t.seat===-1?410:670;
    timer=setTimeout(()=>{
      if (modal||!state||state.result) return;
      if (document.hidden) return pause();
      commit(t.seat===-1?t.moves[0]:auto(t));
      save();render();schedule();
    },prefs.fast?delay*.32:delay);
  }
  function advise(t) {
    const m=E.recommend(E.view(state,0),t.moves);
    if (m.kind==='discard') {
      selected=arranged(summary()).indexOf(m.card);
      const hand=state.players[0].hand.slice();hand.splice(hand.indexOf(m.card),1);
      const a=E.analyze(hand,state.mode,state.players[0].melds);
      const waits=E.waits({...E.view(state,0),hand});
      tip='建议'+actionLabel(m)+'，'+(waits.length?'可听 '+waits.map(E.name).join('、'):'保留 '+a.hu+' 胡，剩 '+a.loose.length+' 张杂牌。');
    } else tip='建议'+actionLabel(m)+(m.kind==='pass'?'，保留手里的搭子。':m.group?'，锁定这组的胡数。':'，已满足胡牌条件。');
  }

  function run(act) {
    if (act==='sound') {
      prefs.sound=!prefs.sound;savePrefs();sound('tap');$('sound').textContent=prefs.sound?'音效开':'音效关';return;
    }
    if (act==='close') return close();
    if (act==='menu'&&state&&!state.result) return show('leave');
    if (act==='menu'||(act==='leave'&&modal==='leave')) {clearPanel();menu();return}
    if (act==='confirm') {
      const limit=modal==='restart'?state.limit:Number(modal.at(-1));
      return enter(E.start(mode,n,limit));
    }
    if (['help','pause','analysis','restart','ledger','review'].includes(act)) return show(act);
    if (modal) return;
    if (act==='tw'||act==='km') {mode=act;if (mode==='km') n=4;return menu()}
    if (/^n[234]$/.test(act)) {n=Number(act[1]);return menu()}
    if (act.startsWith('resume')) return enter(slots[act.at(-1)]);
    if (act.startsWith('new')) {
      const limit=Number(act.at(-1));
      if (slots[limit]&&slots[limit].history.length<limit) return show('replace'+limit);
      return enter(E.start(mode,n,limit));
    }
    if (act==='next') return enter(E.advance(state));
    if (act==='again') return enter(E.start(mode,n,state.limit));
    if (!state||state.result) return;
    let t=E.turn(state);
    if (act==='skip') {
      clearTimeout(timer);
      while (t&&t.seat!==0) {
        commit(auto(t),true); t=E.turn(state);
      }
      sound(state.result?state.result.winner===0?'win':'end':'tap');save();
    } else if (act==='sort') {
      prefs.sort=(prefs.sort+1)%3;savePrefs();resetChoice();
    } else if (act==='speed') {
      prefs.fast=!prefs.fast;savePrefs();
    } else if (t.seat===0) {
      if (act==='hint') advise(t);
      else if (act.startsWith('pick')) {
        const i=Number(act.slice(4)), c=arranged(summary())[i];
        if (E.general(c)) {tip='将帅自成一组，不能打出。';selected=-1}
        else {selected=i;tip='已选 '+E.name(c)+' · 点击打出或按回车';sound('tap')}
      } else {
        const m=act==='send'?t.moves.find(m=>m.kind==='discard'&&m.card===arranged(summary())[selected]):
          act.startsWith('do')?t.moves[Number(act.slice(2))]:null;
        if (!m) return;
        commit(m);save();
      }
    } else return;
    render();schedule();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-act]');
    if (b&&!b.disabled&&b.closest('header,#table,#shade')&&(!modal||shade.contains(b))) run(b.dataset.act);
  });
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable=true],dialog')||
      document.querySelector('dialog[open]')) return;
    if (modal==='leave'&&e.key==='Escape') {e.preventDefault();return close()}
    if (modal||!state||state.result) return;
    const t=E.turn(state),k=e.key;
    if (k==='p'||k==='P'||k==='Escape') {e.preventDefault();return pause()}
    if (t.seat!==0) return;
    let act;
    if (k==='h'||k==='H') act='hint';
    if (t.moves[0].kind==='discard') {
      if (k==='Enter'&&!e.target.closest?.('button,a')&&selected>=0) act='send';
      if (k==='ArrowLeft'||k==='ArrowRight') {
        const step=k==='ArrowLeft'?-1:1, hand=arranged(summary());
        let i=selected<0?(step===1?-1:0):selected;
        do {i=(i+step+hand.length)%hand.length} while (E.general(hand[i]));
        act='pick'+i;
      }
    } else if (/^[1-9]$/.test(k)&&t.moves[+k-1]) act='do'+(+k-1);
    if (act) {e.preventDefault();run(act)}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  menu();
})();
