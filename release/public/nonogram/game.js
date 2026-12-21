'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const {catalog,chapters,colors} = Sampler;
  const make = (tag,text,cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const dim = p => p.n + '×' + p.n;
  const stamp = n => String(n).padStart(2,'0');
  const time = ms => stamp(Math.floor(ms/60000)) + ':' + stamp(Math.floor(ms/1000)%60);
  const stars = n => '★'.repeat(n) + '☆'.repeat(3-n);
  const board = $('board');
  let storage;
  try { storage = window.localStorage; } catch {}
  const {data,warning} = Loom.read(storage,catalog);
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>state);
  let scene, state, index, race, page = 0, modal, running = false, lastTime, audio;
  let cursor = -1, tool = 1, clues, tiles, drag, tip, errorTimer, lastSave;
  function alertSave(text) {
    $('warning').hidden = false;
    $('warning').textContent = text;
  }
  if (warning) alertSave(warning);
  function write() {
    if (!Loom.write(storage,data)) alertSave('本机无法写入，当前进度只在本页保留。');
  }
  function saveGame() {
    if (race || !state) return;
    if (state.status === 'playing') {
      data.saves[index] = Loom.pack(state);
      data.last = index;
    } else {
      data.saves[index] = null;
      data.last = data.saves.findIndex(Boolean);
    }
    lastSave = performance.now();
    write();
  }
  function soundLabel() {
    $('sound').textContent = data.sound ? '音效开' : '音效关';
    $('sound').setAttribute('aria-pressed',String(data.sound));
  }
  function tune(notes,step=.075) {
    if (!data.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(()=>{});
      notes.forEach((freq,k) => {
        const wave = audio.createOscillator(), vol = audio.createGain();
        const t = audio.currentTime + k*step;
        wave.type = freq < 220 ? 'triangle' : 'sine';
        wave.frequency.setValueAtTime(freq,t);
        wave.frequency.exponentialRampToValueAtTime(freq*.985,t+.15);
        vol.gain.setValueAtTime(.001,t);
        vol.gain.exponentialRampToValueAtTime(.075,t+.009);
        vol.gain.exponentialRampToValueAtTime(.0001,t+.23);
        wave.connect(vol).connect(audio.destination);
        wave.start(t);
        wave.stop(t+.25);
      });
    } catch {}
  }
  function setRunning(on) {
    running = on;
    $('pause').hidden = !on;
    window.ArcadeSolo?.active(on);
    if (on) {
      lastTime = performance.now();
      board.focus({preventScroll:true});
    } else cancelDrag();
  }
  function closeSheet() {
    modal = '';
    $('shade').hidden = true;
    document.querySelector('main').inert = false;
    document.querySelector('header').inert = false;
  }
  function sceneTo(name) {
    setRunning(false);
    closeSheet();
    scene = name;
    for (const id of ['home','album','desk']) $(id).hidden = id !== scene;
    window.scrollTo(0,0);
  }
  function actionButton(act,text,cls) {
    const btn = make('button',text,cls);
    btn.dataset.act = act;
    return btn;
  }
  function sheet(kind,ribbon,heading,details,actions) {
    setRunning(false);
    modal = kind;
    $('ribbon').textContent = ribbon;
    $('heading').textContent = heading;
    $('details').textContent = details;
    $('souvenir').replaceChildren();
    $('lesson').hidden = kind !== 'help';
    $('options').replaceChildren(...actions.map(([act,label],i)=>actionButton(act,label,!i?'gold':'')));
    document.querySelector('main').inert = true;
    document.querySelector('header').inert = true;
    $('shade').hidden = false;
    const box = $('shade').firstElementChild;
    box.scrollTop = 0;
    box.focus({preventScroll:true});
  }
  function art(p,animated=false) {
    const el = make('div',undefined,'art');
    el.style.gridTemplateColumns = 'repeat('+p.n+',1fr)';
    for (const [i,c] of p.ink.entries()) {
      const tile = make('i');
      if (c === '.') tile.style.visibility = 'hidden';
      else {
        tile.style.background = colors[c];
        if (animated) tile.style.animationDelay = (i%p.n+Math.floor(i/p.n))*.026+'s';
      }
      el.append(tile);
    }
    return el;
  }
  const total = () => data.records.filter(Boolean).length;
  const nextIndex = () => {
    for (let i=0;i<catalog.length;i++) if (!data.records[i]) return i;
    return catalog.findIndex((p,i)=>data.records[i].rank<3);
  };
  function home() {
    sceneTo('home');
    race = state = null;
    $('quickNote').textContent = '5×5　·　即点即玩　→';
    $('albumNote').textContent = total()+' / '+catalog.length+' 幅　·　五卷';
    $('best').textContent = '90 秒起　·　最高 '+data.best+' 幅';
    const p = catalog[data.last];
    $('resume').hidden = !p;
    if (p) $('resume').replaceChildren(make('strong','继续织画'),make('small',dim(p)+'　'+p.name+'　→'));
  }
  function album() {
    sceneTo('album');
    race = state = null;
    $('collection').textContent = '★ '+data.records.reduce((sum,r)=>sum+(r?.rank||0),0)+' / '+catalog.length*3;
    $('next').textContent = nextIndex()<0 ? '随机重织' : total()===catalog.length ? '补齐三星' : '接着织';
    $('tabs').replaceChildren();
    chapters.forEach((chapter,k) => {
      const tab = actionButton('tab',chapter);
      tab.dataset.index = k;
      tab.append(make('small',dim(catalog[k*8])+' · '+data.records.slice(k*8,k*8+8).filter(Boolean).length+'/8'));
      tab.setAttribute('aria-pressed',String(k===page));
      $('tabs').append(tab);
    });
    $('cards').replaceChildren();
    for (let k=0;k<8;k++) {
      const i = page*8+k, p = catalog[i], r = data.records[i], saved = data.saves[i];
      const btn = actionButton('play',undefined,'card');
      btn.dataset.index = i;
      btn.append(r ? art(p) : make('span',saved?'✦':'?', 'seal'),make('span',stamp(i+1)+'　'+p.name));
      if (saved) btn.append(make('small','续玩 · '+time(saved.ms),'pending'));
      else if (r) btn.append(make('small',stars(r.rank)+'　'+time(r.ms),'stars'));
      else btn.append(make('small',dim(p)+'　未织'));
      $('cards').append(btn);
    }
  }

  function begin(i,fresh=false) {
    race = null;
    index = i;
    page = Math.floor(i/8);
    const p = catalog[i];
    state = (!fresh && Loom.restore(p,data.saves[i])) || Loom.start(p);
    launch();
  }
  function startRace() {
    race = Loom.sprint();
    state = Loom.racePuzzle(catalog,race);
    launch();
  }
  function launch(note) {
    sceneTo('desk');
    const p = state.p;
    cursor = -1;
    tip = null;
    clearTimeout(errorTimer);
    $('fabric').classList.remove('shake');
    $('name').textContent = race ? '连织 '+race.score+' 幅 · '+dim(p) : stamp(index+1)+'　'+p.name;
    $('chapter').textContent = race ? '✦ 飞梭挑战' : chapters[page]+'　'+dim(p);
    $('hint').disabled = !!race;
    $('leave').textContent = race ? '结束挑战' : '保存回菜单';
    buildBoard(p);
    selectTool(1);
    paint();
    clock();
    say(note || (race ? '按住划线，通关补时。三颗心全程共用。' :
      index===0 && !state.history.length ? '找左边写着 5 的第 2 行，按住从第一格划到最右。数字表示连续涂色的长度。' :
      '每个数字是一段连续色块，段间至少空一格。按住划线，右键或选「标空」画叉。'));
    setRunning(true);
    saveGame();
    tune([523,784]);
  }
  function buildBoard(p) {
    const n = p.n;
    // Allow for double digits as well as the spaces between runs.
    const width = Math.max(...p.lines.map(l => l.clue.join('').length*.56 + (l.clue.length-1)*.32 + .8));
    const depth = Math.max(...p.lines.map(l => l.clue.length*1.13+.38));
    const units = Math.max(width,depth);
    const gutter = Math.max(1.15,units*.58);
    const cell = 100/(n+gutter);
    const fabric = $('fabric');
    fabric.style.setProperty('--n',n);
    fabric.style.setProperty('--gutter','max('+gutter*cell+'%, '+Math.ceil(units*11)+'px)');
    fabric.style.setProperty('--digit',cell*.555+'cqi');
    document.querySelector('.cloth').style.setProperty('--max',Math.min(1030,560+n*34)+'px');
    $('corner').textContent = '✦';
    $('rows').replaceChildren();
    $('columns').replaceChildren();
    clues = p.lines.map((line,i) => {
      const div = make('div',undefined,'clue');
      if ((i%n+1)%5===0 && i%n!==n-1) div.classList.add(i<n?'h':'v');
      for (const val of line.clue) div.append(make('span',val));
      $(i<n?'rows':'columns').append(div);
      return div;
    });
    board.replaceChildren();
    tiles = state.cells.map((_,i) => {
      const tile = make('div',undefined,'cell');
      const x = i%n, y = Math.floor(i/n);
      if ((x+1)%5===0 && x<n-1) tile.classList.add('v');
      if ((y+1)%5===0 && y<n-1) tile.classList.add('h');
      if ((Math.floor(x/5)+Math.floor(y/5))%2) tile.classList.add('tint');
      board.append(tile);
      return tile;
    });
  }
  function selectTool(val) {
    tool = val;
    $('fill').setAttribute('aria-pressed',String(val===1));
    $('cross').setAttribute('aria-pressed',String(val===-1));
  }
  function say(text,error=false) {
    $('message').textContent = text;
    $('message').classList.toggle('error',error);
  }
  function paint() {
    const {cells,p,lives,filled,history,done} = state;
    $('lives').textContent = '♥'.repeat(lives)+'♡'.repeat(3-lives);
    $('lives').setAttribute('aria-label','剩余 '+lives+' 颗心');
    $('meter').style.width = 100*filled/p.total+'%';
    $('count').textContent = filled+' / '+p.total;
    $('undo').disabled = !history.length;
    tiles.forEach((el,i)=>{
      el.classList.toggle('filled',cells[i]===1);
      el.classList.toggle('marked',cells[i]===-1);
      el.classList.toggle('tip',tip?.id===i);
    });
    clues.forEach((el,i)=>{
      el.classList.toggle('done',done[i]);
      el.classList.toggle('tip',tip?.line===i);
    });
    point(cursor);
  }
  function point(id) {
    const {n} = state.p;
    cursor = id;
    const row = Math.floor(id/n), col = id%n;
    const preview = drag ? new Set(Loom.path(n,drag.a,drag.b)) : null;
    const corner = $('corner');
    corner.classList.toggle('length',!!preview);
    corner.textContent = preview ? preview.size+'格' : '✦';
    clues.forEach((el,i)=>el.classList.toggle('on',id>=0 && (i===row || i===n+col)));
    tiles.forEach((el,i)=>{
      el.classList.toggle('on',id>=0 && (i%n===col || Math.floor(i/n)===row));
      el.classList.toggle('cursor',id===i);
      const brush = preview?.has(i) && !state.cells[i];
      el.classList.toggle('brush',!!brush && drag.value===1);
      el.classList.toggle('chalk',!!brush && drag.value===-1);
    });
  }
  function clock() {
    const text = race ? time(Math.ceil(race.left/1000)*1000) : time(state.ms);
    if (text !== $('clock').textContent) $('clock').textContent = text;
    $('clock').classList.toggle('low',!!race && race.left<=10000);
  }
  function tick() {
    if (!running) return false;
    const now = performance.now();
    Loom.tick(state,now-lastTime,race);
    lastTime = now;
    clock();
    if (state.status==='lost') { finish(); return false; }
    if (!race && now-lastSave>8000) saveGame();
    return true;
  }
  function finish() {
    const won = state.status==='won';
    setRunning(false);
    if (race && won) {
      const name = state.p.name, bonus = Loom.advance(state,race);
      data.best = Math.max(data.best,race.score);
      write();
      state = Loom.racePuzzle(catalog,race);
      launch('「'+name+'」完成，补时 '+bonus+' 秒！已连织 '+race.score+' 幅。');
      return;
    }
    if (won) data.records[index] = Loom.record(data.records[index],state);
    saveGame();
    if (race) {
      sheet('result','飞梭挑战　·　'+(race.left?'丝线用尽':'时间到'),'连织 '+race.score+' 幅',
        '本机最高 '+data.best+' 幅\n本轮最后一图「'+state.p.name+'」还差 '+(state.p.total-state.filled)+' 格。',[['startRace','再挑战'],['home','主菜单']]);
    } else if (won) {
      const r = data.records[index];
      sheet('result',chapters[page]+'　 /　'+dim(state.p),'织成了 · '+state.p.name,
        time(state.ms)+'　失误 '+(3-state.lives)+'　提示 '+state.hints+'\n最佳 '+stars(r.rank)+'　'+time(r.ms)+'　·　已收藏 '+total()+' 幅',
        [['following',index===catalog.length-1?'回到第一幅':'下一幅'],['restart','再织一次'],['album','星线画册'],['home','主菜单']]);
      $('souvenir').append(art(state.p,true),make('strong',stars(Loom.stars(state))));
    } else {
      sheet('result','丝线用尽　 /　'+state.p.name,'这次没织完',
        '已涂 '+state.filled+' / '+state.p.total+' 格。\n先找最长的一段，拿不准时试试逻辑提示。',[['restart','再试一次'],['album','星线画册'],['home','主菜单']]);
    }
    tune(won?[523,659,784,1047,1319]:[294,220,147],.105);
  }

  function commit(a,b,value) {
    if (!tick()) return;
    const before = state.done.filter(Boolean).length;
    const result = Loom.mark(state,a,b,value);
    if (!result) {
      say('格子已确定，想改上一笔可以撤销。');
      point(cursor);
      return;
    }
    tip = null;
    clearTimeout(errorTimer);
    tiles.forEach(tile=>tile.classList.remove('bad'));
    $('fabric').classList.remove('shake');
    paint();
    if (!result.ok) {
      const badTiles = result.ids.map(i=>tiles[i]);
      badTiles.forEach(tile=>tile.classList.add('bad'));
      $('fabric').classList.add('shake');
      errorTimer = setTimeout(()=>{
        $('fabric').classList.remove('shake');
        badTiles.forEach(tile=>tile.classList.remove('bad'));
      },450);
      tune([185,123]);
      say('这笔有错，整笔已退回。失去一颗心，试着交叉核对行和列。',true);
    } else {
      const lines = state.done.filter(Boolean).length-before;
      tune(lines?[587,740,880]:[value===1?523:392]);
      if (lines) say('织完 '+lines+' 条线，余格自动标空。'+(!race && index===0?'「1 1」表示两段各一格，中间至少空一格。':''));
      else say((value===1?'涂色':'标空')+' '+result.ids.length+' 格。'+(race?'继续，留意时间！':'同一行或列的两段之间至少留一个空格。'));
    }
    if (state.status!=='playing') finish();
    else saveGame();
  }
  function undo() {
    if (!tick() || !Loom.undo(state)) return;
    tip = null;
    paint();
    say('已撤回上一笔，以及随它自动标出的空格。');
    saveGame();
    tune([392,330]);
  }
  function helpMove() {
    if (!tick() || race) return;
    tip = Loom.hint(state);
    if (!tip) return;
    const {line,id,ways,value} = tip, n = state.p.n;
    cursor = id;
    const horiz = line<n;
    const where = '第 '+(line%n+1)+(horiz?' 行':' 列');
    const spot = '第 '+(horiz?id%n+1:Math.floor(id/n)+1)+' 格';
    say(where+'「'+state.p.lines[line].clue.join(' ')+'」'+
      (ways===1?'只剩一种排法，':'的 '+ways+' 种合法排法都一致，')+
      spot+'必'+(value===1?'涂色':'标空')+'。本幅可得一星。');
    paint();
    saveGame();
    tune([659,988]);
  }
  function pause() {
    if (!tick()) return;
    saveGame();
    sheet('pause',race?'飞梭挑战':'星线画册','已暂停',
      race ? '已连织 '+race.score+' 幅，剩余 '+$('clock').textContent+'。' : state.p.name+'　·　'+time(state.ms)+'\n已保留这一幅的落笔进度。',
      [['go','继续游戏'],['retry','重新开始'],['leave',race?'结束挑战':'保存回菜单']]);
  }
  function confirm(kind) {
    if (running && !tick()) return;
    saveGame();
    const leave = kind==='leave';
    sheet('confirm',race?'飞梭挑战':state.p.name,leave?'结束本次挑战？':'重新开始？',
      leave?'只保留最高连织幅数。':race?'这次连织将结束，重新计时。':'会清空这一局的笔画，已获得的星级保留。',
      [[leave?'home':'restart',leave?'确认结束':'确认重开'],['go','继续游戏']]);
  }
  function act(action,i) {
    switch (action) {
      case 'sound':
        data.sound = !data.sound; soundLabel(); write(); tune([523,784]); break;
      case 'home': home(); break;
      case 'close': closeSheet(); break;
      case 'help':
        if (running && !tick()) return;
        if (running) saveGame();
        sheet('help','单人　 /　数织','怎样织画','',scene==='desk'?[['go','继续游戏']]:[['close','知道了']]);
        window.ArcadeSolo?.guide?.('#heading');
        break;
      case 'album': album(); break;
      case 'tab': page = i; album(); break;
      case 'play': begin(i); break;
      case 'next': begin(nextIndex()<0?Math.floor(Math.random()*catalog.length):nextIndex()); break;
      case 'quick': begin(data.quick++%8); break;
      case 'following': begin((index+1)%catalog.length); break;
      case 'resume': begin(data.last); break;
      case 'race':
        sheet('race','单人　 /　限时连织','飞梭挑战',
          '90 秒起步，全程共用三颗心，无提示。\n前两幅 5×5，每幅补 8 秒。\n随后三幅 8×8，每幅补 18 秒。\n之后 10×10，每幅补 30 秒。\n图案随机转向，自动接下一幅。\n本机最高 '+data.best+' 幅',[['startRace','开始挑战'],['close','返回']]);
        break;
      case 'startRace': startRace(); break;
      case 'pause': pause(); break;
      case 'go': closeSheet(); setRunning(true); break;
      case 'retry': confirm('retry'); break;
      case 'restart': if (race) startRace(); else begin(index,true); break;
      case 'leave':
        if (race) confirm('leave');
        else { if (running) tick(); saveGame(); home(); }
        break;
      case 'undo': undo(); break;
      case 'hint': helpMove(); break;
      case 'fill': selectTool(1); break;
      case 'cross': selectTool(-1); break;
    }
  }
  document.addEventListener('click',e=>{
    const btn = e.target.closest?.('button[data-act]');
    if (!btn || btn.disabled || (!!modal !== $('shade').contains(btn))) return;
    if (drag) cancelDrag();
    act(btn.dataset.act,Number(btn.dataset.index));
    if (running && e.detail>0) board.focus({preventScroll:true});
  });
  function cellAt(e,clamp) {
    const box = board.getBoundingClientRect(), n = state.p.n;
    let x = Math.floor((e.clientX-box.left)*n/box.width);
    let y = Math.floor((e.clientY-box.top)*n/box.height);
    if (!clamp && (x<0 || x>=n || y<0 || y>=n)) return -1;
    const bound = k=>Math.max(0,Math.min(n-1,k));
    return bound(y)*n+bound(x);
  }
  function cancelDrag() {
    if (!drag) return;
    const pointer = drag.pointer;
    drag = null;
    if (board.hasPointerCapture(pointer)) board.releasePointerCapture(pointer);
    point(-1);
  }
  board.addEventListener('contextmenu',e=>e.preventDefault());
  board.addEventListener('pointerdown',e=>{
    if (!running || drag || !e.isPrimary || ![0,2].includes(e.button)) return;
    const a = cellAt(e,false);
    if (a<0) return;
    e.preventDefault();
    board.focus({preventScroll:true});
    board.setPointerCapture(e.pointerId);
    drag = {a,b:a,value:e.button===2 || e.ctrlKey?-1:tool,pointer:e.pointerId};
    point(a);
  });
  board.addEventListener('pointermove',e=>{
    if (!running || !e.isPrimary || (drag && e.pointerId!==drag.pointer)) return;
    const id = cellAt(e,!!drag);
    if (drag) {
      if (drag.b===id) return;
      drag.b = id;
      point(Loom.path(state.p.n,drag.a,id).at(-1));
    } else if (id!==cursor) point(id);
  });
  board.addEventListener('pointerleave',()=>{ if (running && !drag) point(-1); });
  board.addEventListener('pointerup',e=>{
    if (!running || drag?.pointer!==e.pointerId) return;
    const {a,value} = drag;
    const b = cellAt(e,true);
    drag = null;
    cursor = Loom.path(state.p.n,a,b).at(-1);
    commit(a,b,value);
  });
  for (const name of ['pointercancel','lostpointercapture']) {
    board.addEventListener(name,e=>{ if (drag?.pointer===e.pointerId) cancelDrag(); });
  }
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || !running || modal ||
        document.querySelector('dialog[open]') ||
        e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog,[role="dialog"]')) return;
    const key = e.code;
    if (key==='KeyB') return;
    if (key==='Escape') {
      e.preventDefault();
      if (drag) cancelDrag(); else pause();
      return;
    }
    if (drag || e.target.closest?.('button,a')) return;
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyX','KeyZ','KeyH'].includes(key)) return;
    e.preventDefault();
    if (e.repeat && !key.startsWith('Arrow')) return;
    if (key==='KeyZ') { undo(); return; }
    if (key==='KeyH') { helpMove(); return; }
    if (cursor<0) { point(0); if (key.startsWith('Arrow')) return; }
    if (key==='Space' || key==='KeyX') { commit(cursor,cursor,key==='Space'?1:-1); return; }
    const n = state.p.n;
    let x = cursor%n, y = Math.floor(cursor/n);
    if (key==='ArrowLeft' && x>0) x--;
    if (key==='ArrowRight' && x<n-1) x++;
    if (key==='ArrowUp' && y>0) y--;
    if (key==='ArrowDown' && y<n-1) y++;
    point(y*n+x);
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
  setInterval(tick,150);
  soundLabel();
  home();
})();
