'use strict';
(() => {
  const E=Shuangkou, $=id=>document.getElementById(id);
  const names=['你','鹿鸣','阿澜','舟远'], seals=['南','东','北','西'];
  const slot=n=>'shuangkou.round.'+n;
  const sign=n=>n>0?'+'+n:String(n);
  const label=n=>n===1?'单局':'八局联赛';
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
  globalThis.ArcadeTable?.watch(()=>({state:g,engine:E,names,info:seatInfo}));
  let g=null, mode=0, playing=false, timer, fast=false, grouped=false, audio, sound=true;
  let selected=new Set(), hand=[], anchor=null, hints=[], cursor=-1, note='', modal='';
  const saves={};
  function warn(message) { $('warning').textContent=message; $('warning').hidden=false; }
  function read(key) {
    try { return localStorage.getItem(key); }
    catch { warn('存储不可用，本次仅在当前页面保留进度。'); return null; }
  }
  function write(key,value) {
    try { localStorage.setItem(key,value); }
    catch { warn('写入失败，本次进度仅在当前页面有效。'); }
  }
  function save() {
    saves[g.total]=g;
    write(slot(g.total),E.save(g));
  }
  [1,8].forEach(n=>{
    const raw=read(slot(n));
    if(raw===null) return;
    try {
      const restored=E.restore(raw);
      if(restored.total!==n) throw Error();
      saves[n]=restored;
    } catch { warn('已跳过损坏的'+label(n)+'进度，可重新开局。'); }
  });
  sound=read('shuangkou.sound')!=='off';
  function tone(kind='pick') {
    if(!sound) return;
    try {
      audio ||= new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const notes={pick:[654],pass:[247,196],play:[392,587],wind:[523,659,784],bomb:[130,196,392,784],win:[523,659,784,1047],end:[392,330,294]};
      (notes[kind]||notes.pick).forEach((hz,i)=>{
        const o=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+i*.082;
        o.type=kind==='bomb'?'triangle':'sine';
        o.frequency.setValueAtTime(hz,t); o.frequency.exponentialRampToValueAtTime(hz*.99,t+.16);
        gain.gain.setValueAtTime(.0001,t); gain.gain.exponentialRampToValueAtTime(.06,t+.009);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
        o.connect(gain); gain.connect(audio.destination); o.start(t); o.stop(t+.24);
      });
    } catch { /* Audio is optional. */ }
  }
  function soundLabel() { $('sound').textContent=sound?'音效开':'音效关'; }
  $('sound').onclick=()=>{ sound=!sound; write('shuangkou.sound',sound?'on':'off'); soundLabel(); tone(); };
  soundLabel();
  function active(on) {
    clearTimeout(timer); playing=on;
    window.ArcadeSolo?.active(on);
  }
  function button(text,run,primary=false) {
    const b=document.createElement('button');
    b.textContent=text; b.onclick=run;
    if(primary) b.className='primary';
    return b;
  }
  function show(tag,title,html,actions,kind='info') {
    active(false); modal=kind;
    $('navbar').inert=$('menu').inert=$('game').inert=true;
    $('shade').hidden=false;
    $('eyebrow').textContent=tag; $('heading').textContent=title;
    $('content').innerHTML=html;
    $('actions').replaceChildren(...actions.map(([text,fn],i)=>button(text,fn,i===0)));
    $('panel').scrollTop=0; $('panel').focus({preventScroll:true});
  }
  function close() {
    modal=''; $('shade').hidden=true;
    $('navbar').inert=$('menu').inert=$('game').inert=false;
  }
  const spec=i=>{
    const t=E.tables[i];
    return '<b>'+t.tag+'　'+t.note+'</b><p>'+t.score+'</p>';
  };
  function choose(i) {
    mode=i;
    $('custom').hidden=!i;
    [...$('tabs').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===mode)));
    $('preview').innerHTML=spec(mode);
  }
  E.tables.forEach((t,i)=>$('tabs').append(button(t.name,()=>{ choose(i); tone(); })));
  function menu() {
    active(false); close(); g=null;
    $('menu').hidden=false; $('game').hidden=true;
    $('journal').hidden=$('pause').hidden=true;
    choose(mode);
    $('saves').replaceChildren();
    for(const n of [1,8]) {
      const s=saves[n];
      if(!s) continue;
      const done=s.result&&s.round===n;
      const prefix=done?'查看战绩':'继续'+label(n);
      const txt=prefix+' · '+E.tables[s.mode].name+'　'+s.round+'/'+n+' 局　'+sign(s.scores[0])+' 分 ›';
      $('saves').append(button(txt,()=>{ g=s; mode=g.mode; $('mixed').checked=g.mixed; resetChoice(); resume(); }));
    }
  }
  function resetChoice() { selected.clear(); cursor=-1; anchor=null; note=''; hints=[]; }
  function openNew(n) {
    const begin=()=>{ g=E.start(mode,n,undefined,mode!==0&&$('mixed').checked); resetChoice(); tone('wind'); save(); resume(); };
    const old=saves[n];
    if(old&&(!old.result||old.round<n)) {
      show('进度确认','重新开始'+label(n)+'？','<p>将替换本机的'+E.tables[old.mode].name+'第 '+old.round+' 局进度，并清零该场积分。另一种赛程不受影响。</p>',
        [['确认重开',begin],['取消',g?pause:menu]]);
    } else begin();
  }
  $('quick').onclick=()=>openNew(1);
  $('series').onclick=()=>openNew(8);
  function resume() {
    close(); $('menu').hidden=true; $('game').hidden=false;
    $('journal').hidden=$('pause').hidden=false;
    if(g.result) { render(); results(); return; }
    if(document.hidden) { pause(); return; }
    active(true); render(); schedule();
  }
  function pause() {
    if(!g||g.result) return;
    show(E.tables[mode].name+'　'+g.round+' / '+g.total,'牌局暂停',
      '<p>手牌与积分已保留。点击继续对局，牌友才会开始行动。</p>',
      [['继续对局',resume],['看玩法',rules],['牌谱',journal],['重新开始',()=>openNew(g.total)],['回选桌',menu]],'pause');
  }
  $('pause').onclick=pause;
  const away=()=>{ if(playing) pause(); };
  for(const event of ['blur','arcade-pause','pagehide']) window.addEventListener(event,away);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) away(); });
  function back() { if(!g) menu(); else if(g.result) results(); else pause(); }
  function rules() {
    const i=g?g.mode:mode;
    // show() pauses the table. Remember whether this guide interrupted live play.
    const leaveRules=playing?resume:back;
    show('四人 · 两副牌 · 每人 27 张','怎样拿下双扣',
      '<h3>本桌 · '+E.tables[i].name+'</h3>'+spec(i)+
      '<h3>第一手</h3><p>你与阿澜同队。按你 → 鹿鸣 → 阿澜 → 舟远的次序出牌，跳过已出完者。第一局和双扣后随机先出，其余由上局头游先出。点牌选中，再点取消。提示会轮换可出组合。</p>'+
      '<h3>压牌与接风</h3><p>首出任选合法牌型。跟牌须同型同张数且最大点更高，或用炸弹。可点不要，有人再压后还能跟。其余人都过则最大者重新领出；他若已走完，由搭档接风。队友将走时，留一手小牌送他。</p>'+
      '<h3>认牌型</h3><p>3 到 K、A、2、小王、大王依次增大，花色平等。可出单张、对子、三张、至少五张的顺子、至少三组的连对或连三。连续牌限 3 到 A。不带副牌。</p>'+
      '<p class="example">顺子　5 6 7 8 9　　连对　33 44 55<br>连三　555 666 777　　五星炸　99999</p>'+
      '<p>百变用大王、千变用两种王补普通点数。单出王仍按本点，同色王成对。变牌桌可自定大小王合出算对小王（本桌'+(i&&$('mixed').checked?'已开':'未开')+'）。单组优先，连续牌取最高可行终点，例如 5 6 7 8 大王可补 9。纯三王和四王固定为王炸。</p>'+
      '<h3>炸弹比星</h3><p>同点至少四张，张数就是星数。连续 3 至 '+E.tables[i].limit+' 组炸弹可连炸，最大一组的张数加组数就是星数；只有千变允许各组不等宽。例如 3333 4444 5555 为七星。星多优先，同星先比张数少，再比最高点。三王为最小六星，四王为本桌最大'+E.tables[i].crown+'星。</p>'+
      '<h3>名次与家庭积分</h3><p>首位出完称头游。搭档第二是双扣，第三是单扣，第四是平扣。双扣时另外两人同负。除平扣外负方扣相同名次分。翻倍桌从五星 ×2 起，每升一星再翻倍，取一次最高值。百变平扣按头游队计。贡献逐炸另加，十二星以上按十二星计。</p>'+
      '<p>八局联赛按两名队员的累计积分之和决胜，个人分也记在牌谱里。本桌固定座次搭档，不换位、不抄底。规则采用多种公开玩法中的一套组合。</p>'+
      E.tables.map((t,j)=>j===i?'':'<h3>'+t.name+'</h3>'+spec(j)).join(''),
      [[g?'返回':'知道了',leaveRules]],'rules');
    window.ArcadeSolo?.guide?.('#heading');
  }
  $('help').onclick=rules;
  function journal() {
    const rows=g.events.slice().reverse().map(e=>'<li><small>'+e.trick+'</small> '+names[e.seat]+'　'+
      (e.move?E.describe(e.move)+'<div>'+e.move.cards.map(E.face).join(' ')+'</div>':'不要')+
      (e.place?' · 第 '+e.place+' 名':'')+(e.wind!=null?' · '+names[e.wind]+'接风':'')+'</li>').join('');
    const records=g.ledger.map((r,i)=>'<tr><td>'+(i+1)+' '+r.type+'</td>'+r.delta.map(v=>'<td>'+sign(v)+'</td>').join('')+'</tr>').join('');
    show('由近到远 · 仅显示明牌','第 '+g.round+' 局牌谱',
      (records?'<table><tr><th>局次</th>'+names.map(n=>'<th>'+n+'</th>').join('')+'</tr>'+records+'</table>':'')+
      '<p>'+names[g.starter]+'先出 · 数字为轮次</p><ol>'+rows+'</ol>',
      [['返回',back]],'journal');
  }
  $('journal').onclick=journal;
  function results() {
    globalThis.ArcadeShowdown?.solo(g,E,i=>names[i]+' · '+seatInfo(i));
    const r=g.result, done=g.round===g.total, diff=g.scores[0]+g.scores[2]-g.scores[1]-g.scores[3];
    const verdict=r.type==='平扣'?'平扣':(r.first?'对手':'我方')+r.type;
    const head=done&&g.total>1?'联赛'+(diff===0?'平局':diff>0?'获胜':'落败'):verdict;
    const rows=names.map((name,i)=>{
      const place=g.order.indexOf(i);
      return '<tr><td>'+name+'</td><td>'+(place<0?'同负':place+1)+'</td><td>'+sign(r.basic[i])+' × '+r.factor+'</td><td>'+sign(r.extra[i])+'</td><td>'+sign(r.delta[i])+'</td><td>'+sign(g.scores[i])+'</td></tr>';
    }).join('');
    const recap=g.events.at(-1);
    show(E.tables[mode].name+'　'+g.round+' / '+g.total+'　'+verdict,head,
      '<p>头游 · '+names[g.order[0]]+'　收局 · '+names[recap.seat]+' '+E.describe(recap.move)+'</p>'+
      '<div class="example">累计队分　我方 '+sign(g.scores[0]+g.scores[2])+'　对手 '+sign(g.scores[1]+g.scores[3])+'</div>'+
      '<table><tr><th>牌友</th><th>名次</th><th>底分 × 倍</th><th>贡献</th><th>本局</th><th>累计</th></tr>'+rows+'</table>'+
      '<p>本局最高炸　我方 '+r.peak[0]+'★　对手 '+r.peak[1]+'★</p><p>'+
      (g.bombs.map(b=>names[b.seat]+' '+b.stars+'★').join('　')||'本局未出炸弹')+'</p>'+spec(mode),
      [[done?(g.total===1?'再来一局':'再赛八局'):'下一局',()=>{
        if(done) openNew(g.total); else { E.next(g); resetChoice(); save(); resume(); }
      }],['牌谱',journal],['回选桌',menu]],'result');
  }
  function card(id,interactive) {
    const r=E.rank(id), joker=r>=13, red=joker?r===14:id%2;
    const el=document.createElement(interactive?'button':'span');
    el.className='card'+(red?' red':'')+(joker?' joker':'');
    el.innerHTML=window.SeatCard(E,id)+(r>=E.tables[mode].wild?'<small>变</small>':'');
    if(interactive) {
      el.dataset.id=id; el.setAttribute('aria-label',E.face(id));
      el.onclick=e=>{
        if(!playing) return;
        const add=!selected.has(id);
        if(e.shiftKey&&anchor!=null) {
          const a=hand.indexOf(anchor), b=hand.indexOf(id);
          hand.slice(Math.min(a,b),Math.max(a,b)+1).forEach(c=>add?selected.add(c):selected.delete(c));
        } else if(add) selected.add(id); else selected.delete(id);
        anchor=id; note=''; cursor=-1; tone(); updateControls();
      };
    }
    return el;
  }
  function drawHand() {
    hand=g.hands[0].slice();
    if(grouped) {
      const count=E.ranks.map(()=>0);
      hand.forEach(c=>count[E.rank(c)]++);
      hand.sort((a,b)=>count[E.rank(b)]-count[E.rank(a)]||b-a);
    }
    $('sort').textContent=grouped?'点数理牌':'按组理牌';
    const compact=matchMedia('(max-width:760px) and (orientation:portrait)').matches;
    const lines=compact&&hand.length>13?2:1;
    const per=Math.ceil(hand.length/lines);
    $('hand').replaceChildren();
    for(let i=0;i<lines;i++) {
      const row=document.createElement('div'), ids=hand.slice(i*per,(i+1)*per);
      row.className='fan'; row.style.setProperty('--gaps',Math.max(1,ids.length-1));
      row.append(...ids.map(c=>card(c,true))); $('hand').append(row);
    }
    if(!hand.length&&!g.result) $('hand').textContent='你的牌已出完 · '+(fast?'正在快进':'可切换快进观看余局');
    updateControls();
  }
  function updateControls() {
    const mine=playing&&!g.result&&g.turn===0;
    const m=E.classify([...selected],mode,g.mixed), legal=E.beats(m,g.table);
    for(const el of $('hand').querySelectorAll('button')) el.setAttribute('aria-pressed',String(selected.has(+el.dataset.id)));
    $('play').disabled=!mine||!legal;
    $('pass').disabled=!mine||!g.table;
    $('hint').disabled=!mine||!hints.length;
    $('clear').disabled=!selected.size;
    $('sort').disabled=!g.hands[0].length;
    if(g.result) {
      $('cue').textContent='头游 · '+names[g.order[0]]+'　'+g.result.type;
      $('cue').classList.toggle('bad',false);
      return;
    }
    let msg=g.turn===0?(g.table?'同型压过，或用炸弹':'你先出 · 请选择一组牌'):
      g.hands[0].length?'可提前选牌':'阿澜还剩 '+g.hands[2].length+' 张';
    if(mine&&!hints.length) msg='没有能压过的牌 · 请点不要';
    else if(mine&&g.owner===2) msg='搭档占先 · 可以让牌';
    if(selected.size) msg=selected.size+' 张　'+(!m?'不能组成牌型':E.describe(m)+(mine&&!legal?' · 压不住':''));
    $('cue').classList.toggle('bad',!!selected.size&&(!m||(mine&&!legal)));
    $('cue').textContent=note||msg;
  }
  function seatInfo(i) {
    const place=g.order.indexOf(i);
    if(place>=0) return ['头游','二游','三游','末游'][place];
    return g.result?'同负':i===2?'搭档':i===0?'我方':'对手';
  }
  function render() {
    const t=E.tables[g.mode], last=g.events.at(-1);
    $('mode').textContent=t.name+' · '+t.tag+(g.mixed?' · 混王对':'');
    $('round').textContent=g.round+'/'+g.total+' 局 · '+g.trick+' 轮';
    $('seats').innerHTML=names.map((n,i)=>{
      const pos=g.order.indexOf(i), count=g.hands[i].length;
      const recent=g.events.findLast(e=>e.seat===i&&e.trick===g.trick);
      const status=pos<0&&!g.result&&recent?(recent.move?recent.move.kind:'不要'):seatInfo(i);
      return '<div class="seat s'+i+(!g.result&&g.turn===i?' current':'')+'">' + (window.SeatPlays?.(g,i,E,i===0)||'') + '<i>'+seals[i]+'</i><div><b>'+n+' <small>'+sign(g.scores[i])+'</small></b><span>'+status+' · '+count+' 张</span></div></div>';
    }).join('');
    $('turn').textContent=(g.wind!=null?names[g.wind]+'接风 · ':'')+(g.table?names[g.owner]+'占先　':'')+
      (g.result?'已收局':g.turn===0?'轮到你'+(g.table?'跟牌':'出牌'):names[g.turn]+'思考中…');
    const pile=$('pile'); pile.replaceChildren();
    pile.className='fan';
    if(g.table) {
      pile.style.setProperty('--gaps',Math.max(1,g.table.n-1));
      pile.append(...g.table.cards.slice().sort((a,b)=>a-b).map(c=>card(c,false)));
      if(last?.move) pile.classList.add(g.table.stars?'blast':'land');
    } else pile.innerHTML='<div class="mark">'+(g.wind!=null?'接 风':'双 扣')+'</div>';
    $('combo').textContent=g.table?E.describe(g.table):g.wind!=null?'搭档出完，无人压住':'自由领出';
    $('recent').textContent=g.events.slice(-3).map(e=>names[e.seat]+(e.place?'出完':e.move?' '+e.move.kind:'过')).join('　')||names[g.starter]+'先出';
    if(!g.result&&g.turn===0) hints=E.options(E.view(g)).filter(m=>m.n);
    else hints=[];
    drawHand();
  }
  function schedule() {
    clearTimeout(timer);
    if(!playing||g.turn===0||g.result) return;
    timer=setTimeout(()=>{
      if(playing&&!document.hidden&&g.turn!==0) act(E.options(E.view(g))[0].cards);
    },fast?235:g.wind!=null?1250:830);
  }
  function act(cards) {
    if(!playing||g.result) return;
    const event=E.play(g,cards);
    if(event.seat===0) resetChoice();
    else { cursor=-1; note=''; }
    save(); render();
    if(g.result) {
      tone(g.result.first===0&&g.result.type!=='平扣'?'win':'end'); results(); return;
    }
    tone(event.wind!=null?'wind':!event.move?'pass':event.move.stars?'bomb':event.place?'wind':'play');
    schedule();
  }
  $('sort').onclick=()=>{ grouped=!grouped; anchor=null; drawHand(); };
  $('hint').onclick=()=>{
    cursor=(cursor+1)%hints.length;
    const m=hints[cursor]; selected=new Set(m.cards); anchor=null;
    note='提示 '+(cursor+1)+'/'+hints.length+'　'+E.describe(m);
    tone(); updateControls();
  };
  $('pass').onclick=()=>act([]);
  $('play').onclick=()=>act([...selected]);
  $('clear').onclick=()=>{ resetChoice(); if(!g.turn) hints=E.options(E.view(g)).filter(m=>m.n); updateControls(); };
  $('speed').onclick=()=>{ fast=!fast; $('speed').textContent=fast?'快进':'常速'; drawHand(); schedule(); };
  window.addEventListener('resize',()=>{ if(playing) drawHand(); });
  window.addEventListener('keydown',e=>{
    if(!playing||modal||e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
       document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat, input, select, textarea, [contenteditable], [role=dialog]')) return;
    if(e.code==='Escape') { e.preventDefault(); pause(); return; }
    if(e.target.closest?.('button:focus-visible,a:focus-visible')&&['Space','Enter'].includes(e.code)) return;
    const key={KeyH:'hint',Space:'pass',Enter:'play'}[e.code];
    if(key) { e.preventDefault(); $(key).click(); }
  });
  menu();
})();
