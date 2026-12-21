'use strict';
(() => {
  const F=Fifteen, $=id=>document.getElementById(id);
  const {modes,stops}=F;
  const names=Object.keys(modes);
  const board=$('board'), sheet=$('sheet');
  const preview=F.create('race',4,42);
  preview.board=[1,2,3,4,5,6,7,8,9,10,11,12,13,0,14,15];
  const memory=new Map();
  function read(key) {
    if(memory.has(key)) return memory.get(key);
    try {return JSON.parse(localStorage.getItem('fifteen.'+key));}
    catch {return null;}
  }
  function write(key,value) {
    memory.set(key,value);
    try {localStorage.setItem('fifteen.'+key,JSON.stringify(value));}
    catch {$('notice').hidden=false;}
  }
  function clock(t) {
    const sec=Math.floor(t/1000);
    return [Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,'0')).join(':')+'.'+Math.floor(t%1000/100);
  }
  const size=n=>n+'×'+n;
  const random=()=>Math.floor(Math.random()*999999999)+1;
  const caption=g=>g.mode==='tour'?'第 '+(g.level+1)+' 站 · '+g.title:g.title+' · '+size(g.n);
  const gameKey=g=>g.mode+(g.mode==='tour'?g.level:g.n);
  const assisted=g=>g.hints+g.undos>0;
  const bestKey=g=>gameKey(g)+(assisted(g)?'助力':'独立');
  const clean=x=>Number.isSafeInteger(x)&&x>=0;
  function getRecord(key) {
    const info=read('best.'+key);
    return clean(info?.steps)&&clean(info?.time)&&info.steps>0?info:null;
  }
  function saved(mode) {
    const g=F.decode(read('save.'+mode));
    return g && g.mode===mode && g.status==='play'?g:null;
  }
  function lastGame() {
    for(const k of [read('latest'),...names]) if(names.includes(k)) {
      const g=saved(k);
      if(g) return g;
    }
  }
  function save() {
    if(!game || game.status!=='play' || replay) return;
    write('save.'+game.mode,F.encode(game));write('latest',game.mode);
  }

  let sound=read('audio')!==false, audio;
  function ring(notes,wood=false) {
    if(!sound) return;
    try {
      audio??=new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((freq,i)=>{
        const start=audio.currentTime+i*.085;
        for(const ratio of [1,wood?2.73:2]) {
          const osc=audio.createOscillator(), volume=audio.createGain();
          osc.type=wood?'triangle':'sine';
          osc.frequency.setValueAtTime(freq*ratio,start);
          if(wood) osc.frequency.exponentialRampToValueAtTime(freq*.65*ratio,start+.06);
          volume.gain.setValueAtTime(.0001,start);
          volume.gain.linearRampToValueAtTime(.12/ratio,start+.004);
          volume.gain.exponentialRampToValueAtTime(.0001,start+(wood?.095:.42));
          osc.connect(volume).connect(audio.destination);
          osc.start(start);osc.stop(start+.46);
        }
      });
    } catch {}
  }
  function audioLabel() {$('audio').textContent='音效'+(sound?'开':'关');}
  $('audio').onclick=()=>{sound=!sound;write('audio',sound);audioLabel();ring([523,784]);};
  audioLabel();

  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>game);
  let game=null, view='', replay=null, timer=null, stamp=0;
  let picture=true, reference=false, tiles=[], gesture=null, advice=[], marked=-1;
  let unlocked=read('stations');
  if(!clean(unlocked)||unlocked>stops.length) unlocked=0;
  function tick() {
    if(view!=='play'||!game) return;
    const now=performance.now();
    game.elapsed+=Math.max(0,now-stamp);stamp=now;
    $('time').textContent=clock(game.elapsed);
  }
  setInterval(tick,100);
  setInterval(()=>{if(view==='play')save();},5000);
  function setView(v) {
    if(view==='play') tick();
    if(v!=='replay') stopAuto();
    view=v;stamp=performance.now();gesture=null;
    const playing=v==='play', desk=playing||v==='replay';
    window.ArcadeSolo?.active(playing);
    document.body.classList.toggle('play',desk);
    $('home').hidden=v!=='home';$('desk').hidden=!desk;sheet.hidden=desk||v==='home';
    $('actions').hidden=!playing;$('playback').hidden=v!=='replay';
    $('guide').hidden=!['play','paused','home','guide'].includes(v);
    $('guide').textContent=v==='guide'?'收起说明':'玩法说明';
    $('screen').hidden=!(game&&game.status==='play'&&!desk);
    $('switches').hidden=!desk&&v!=='home';
    if(!desk) reference=false;
    sheet.replaceChildren();
    sheet.scrollTop=0;
    window.scrollTo(0,0);
  }
  function el(tag,text,cls='') {
    const element=document.createElement(tag);
    element.textContent=text;element.className=cls;return element;
  }
  function add(tag,text,cls='') {
    const item=el(tag,text,cls);sheet.append(item);return item;
  }
  function action(text,fn,cls='',parent=sheet) {
    const button=el('button',text,cls);
    button.onclick=fn;parent.append(button);return button;
  }
  function head(v,tag,title) {
    setView(v);add('div',tag,'rail');add('h2',title);
  }
  function controls() {
    $('digits').setAttribute('aria-pressed',String(!picture));
    $('art').setAttribute('aria-pressed',String(picture));
    $('reference').setAttribute('aria-pressed',String(reference));
    $('reference').textContent=reference?'返回拼图':picture?'查看原图':'查看顺序';
  }
  function offset(tile,i,n) {
    tile.style.setProperty('--x',i%n*100+'%');
    tile.style.setProperty('--y',Math.floor(i/n)*100+'%');
  }
  function build(g) {
    board.replaceChildren();tiles=[];
    board.style.setProperty('--n',g.n);
    for(let t=1;t<g.n*g.n;t++) {
      const socket=el('span',t,'socket');
      socket.setAttribute('aria-hidden','true');offset(socket,t-1,g.n);
      board.append(socket);
      const tile=el('button','','tile'), face=el('span','','face');
      tile.dataset.tile=t;tile.setAttribute('aria-label','木块 '+t);
      tile.style.setProperty('--u',100*((t-1)%g.n+g.n/6)/(4*g.n/3-1)+'%');
      tile.style.setProperty('--v',100*Math.floor((t-1)/g.n)/(g.n-1)+'%');
      face.append(el('b',t));tile.append(face);
      tiles[t]=tile;
    }
    board.append(...tiles.slice(1));
    paint(g);
  }
  function paint(g,previous) {
    controls();
    board.classList.toggle('picture',picture);
    board.classList.toggle('original',reference&&picture);
    const b=reference?F.solved(g.n):g.board;
    const z=b.indexOf(0);
    b.forEach((t,i)=>{
      if(!t) return;
      const tile=tiles[t], correct=t===i+1;
      const can=view==='play'&&!reference && F.legal(g.n,z,i);
      offset(tile,i,g.n);
      tile.disabled=view!=='play'||reference;
      tile.classList.toggle('correct',correct);
      tile.classList.toggle('target',g.goal!=='all'&&g.targets.includes(t));
      tile.classList.toggle('can',can);
      tile.classList.toggle('advice',!reference&&i===marked);
      tile.classList.toggle('arrive',!!previous&&correct&&previous[i]!==t);
    });
  }
  function changeFace(on) {
    picture=on;reference=false;write('picture',picture);
    paint(game||preview);if(view==='play') stats();
  }
  $('digits').onclick=()=>changeFace(false);$('art').onclick=()=>changeFace(true);
  $('reference').onclick=()=>{
    reference=!reference;paint(game||preview);
    if(view==='play') stats(reference?'正在查看目标，计时继续。点「返回拼图」接着滑。':'');
    if(replay&&reference) stopAuto();
  };

  function goal(g) {
    if(g.goal==='all') return '从左到右、从上到下按数字排列，右下留空。';
    return '拼好'+F.titles[g.goal]+' · '+g.targets.join('、')+'。菱形标出目标木块。';
  }
  function stats(msg) {
    const g=game, correct=g.targets.filter(t=>g.board[t-1]===t).length;
    $('tag').textContent=replay?'棋谱回放 · '+replay.i+' / '+replay.data.events.length:
      (g.mode==='tour'?'环湖之旅 · '+(g.level+1)+' / '+stops.length:'十五拼图')+'　'+size(g.n);
    $('title').textContent=g.title;
    $('objective').textContent=goal(g);
    $('steps').textContent=g.moves.length;
    $('time').textContent=clock(g.elapsed);
    $('countLabel').textContent=g.limit?'剩余步数':'归位';
    $('count').textContent=g.limit?g.limit-g.moves.length:correct+' / '+g.targets.length;
    $('progress').firstElementChild.style.width=100*correct/g.targets.length+'%';
    $('undo').disabled=!g.moves.length||reference;
    $('hint').disabled=reference;
    if(!msg && g.mode==='quick') {
      const p=F.plan(g)[0];
      msg='点 '+g.board[p]+' 滑向空格。'+(g.moves.length===0?'先把 5 移到中央，再排好 2 和 3。':'只要顶行排成 1、2、3 即可。');
    }
    if(!msg) msg=(g.mode==='tour'?'':('种子 '+g.seed+' · '))+
      (g.limit?'整排滑动也只算一步。用尽步数即结束。':'点击同行或同列木块，或用方向键移动空格。');
    $('message').textContent=msg;
  }

  function menu() {
    game=null;replay=null;marked=-1;advice=[];
    setView('home');picture=read('picture')!==false;
    $('stops').textContent=unlocked?('已到站 '+unlocked+' / 12'):'12 站 · 逐站闯关';
    const last=lastGame(), btn=$('continue');
    btn.hidden=!last;
    if(last) {
      btn.replaceChildren(el('strong','继续拼图'),el('small',caption(last)));
      btn.onclick=()=>start(last);
    }
    build(preview);
  }
  function start(g) {
    game=g;advice=[];marked=-1;reference=false;
    picture=read('picture')===true;
    setView('play');build(g);stats();save();ring([392,523]);
  }
  function fresh(g) {
    return F.create(g.mode,g.n,g.seed,g.level);
  }
  function launch(g,back) {
    const old=saved(g.mode);
    if(!old||(!old.events&&!old.hints)) return start(g);
    head('replace','保留行程','已有进行中的拼图');
    add('p',caption(old)+' · '+old.moves.length+' 步。开始新局会替换同模式的进度。');
    action('继续原局',()=>start(old),'teal');
    action('替换并开始',()=>start(g),'red');
    action('返回',back,'link');
  }
  function tour() {
    game=null;reference=false;build(preview);
    head('tour','环湖铁路　·　'+unlocked+' / 12','环湖之旅');
    const old=saved('tour');
    if(old) action('续玩 · '+caption(old),()=>start(old),'teal');
    add('p','从湖畔到雪峰，依次解锁。每四站扩大一次棋盘，带步数的站点须在限额内到达。');
    const grid=add('div','','grid');
    stops.forEach(([name,n,type,d,limit],i)=>{
      const btn=action((i<unlocked?'✓ ':'')+(i+1)+' '+name,()=>launch(F.create('tour',n,1,i),tour),'',grid);
      btn.append(el('b',limit?limit+' 步':F.titles[type]));
      if(i>unlocked) btn.disabled=true;
      if(i===unlocked) btn.className='gold';
      btn.title=size(n)+' · '+F.titles[type];
    });
    action('返回菜单',menu,'link');
  }
  function setup(mode,n=4,seed=random()) {
    game=null;build(preview);
    head('setup','自由车票',modes[mode]);
    const old=saved(mode);
    if(old) action('续玩 · '+size(old.n)+' · '+old.moves.length+' 步',()=>start(old),'teal');
    add('p',mode==='race'?'整盘复原，挑战最少步数或最快用时。':'整排一推算一步。每个种子都有能在限额内完成的路线。');
    const row=add('div','','row');
    const label=add('label','局面种子（1～999999999）');
    const inputs=add('div','','row'),input=el('input','');
    input.type='text';input.inputMode='numeric';input.maxLength=9;input.value=seed;input.id='seed';label.htmlFor='seed';
    inputs.append(input);input.style.flex='2';
    action('随机',()=>{input.value=random();},'',inputs);
    const info=add('p','');
    function select(s) {
      n=s;
      for(const btn of row.children) btn.classList.toggle('gold',btn.textContent===size(n));
      info.textContent=(mode==='limit'?'限 '+F.create(mode,n).limit+' 步。':'不限步数。')+'相同尺寸与种子可重现本模式的开局。';
    }
    for(const s of [3,4,5]) action(size(s),()=>select(s),'',row);
    select(n);
    action('开始拼图',()=>{
      if(!/^[1-9][0-9]{0,8}$/.test(input.value)) {info.textContent='种子须为 1 到 999999999 的整数。';input.focus();return;}
      const s=Number(input.value);
      launch(F.create(mode,n,s),()=>setup(mode,n,s));
    },'red');
    action('返回菜单',menu,'link');
  }
  $('classic').onclick=()=>launch(F.create('race',4,random()),menu);
  $('quick').onclick=()=>start(saved('quick')||F.create('quick'));
  $('tour').onclick=tour;
  $('race').onclick=()=>setup('race');
  $('limit').onclick=()=>setup('limit');

  function resume() {
    if(game?.status!=='play') return;
    setView('play');paint(game);stats();
  }
  function pause() {
    if(view==='replay') {stopAuto();return;}
    if(view!=='play') return;
    head('paused','中途停靠','旅程暂停');
    save();add('p',caption(game)+'　'+game.moves.length+' 步 · '+clock(game.elapsed));
    action('继续拼图',resume,'teal');action('重开本局',restart);
    action('保存回菜单',menu,'link');
  }
  function restart() {
    head('retry','重新出发','重开本局？');save();
    add('p','保留相同起局，步数和用时从零开始。');
    action('确认重开',()=>start(fresh(game)),'red');
    action('继续拼图',resume);
  }
  function guide() {
    if(!['play','paused','home','guide','replay'].includes(view)) return;
    if(view==='guide') return game?resume():menu();
    if(replay) {stopAuto();return;}
    head('guide','乘车须知','玩法说明');save();
    add('p','点击空格同行或同列的木块，或把它拖向空格。中间的木块一起移动，整排只记一步。方向键每次移动空格一格。');
    add('p','全盘按行从 1 排到末尾，右下留空。短局只拼带菱形的木块。绿色代表已归位，木块仍可移动。插画可随时切回数字。');
    add('p','经典 4×4 是全盘竞速的快捷入口，共用存档和纪录。想复现一局，在全盘竞速选相同尺寸并输入种子。');
    add('p','先排顶行，再排左列。每行最后两块可先竖着靠在一起，再绕动空格把它们一起转入。');
    add('p','撤销退回一步，时间继续。提示给出可行路线的下一步，不保证最短。限步用尽即结算。使用提示或撤销后单列助力纪录。');
    add('p','Z 撤销　H 提示　Esc 暂停或继续　B 随手记。各模式自动保留一局，计时从进入棋盘开始。');
    action(game?'继续拼图':'返回菜单',game?resume:menu,'teal');
    window.ArcadeSolo?.guide?.('#sheet h2');
  }
  $('guide').onclick=guide;$('pause').onclick=pause;$('retry').onclick=restart;
  $('leave').onclick=()=>{tick();save();menu();};
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);

  function hint() {
    if(view!=='play'||reference) return;
    if(!advice.length) advice=F.plan(game);
    const left=game.limit-game.moves.length;
    if(game.limit&&advice.length>left) {
      marked=-1;
      stats('现有路线超出余步。试着撤销到上一个转弯，或重开本局。');
    } else {
      marked=advice[0];
      stats('试着移动 '+game.board[marked]+' 号木块。参考路线还需 '+advice.length+' 步。');
    }
    game.hints++;paint(game);save();
  }
  function undo() {
    if(view!=='play'||reference||!F.undo(game)) return;
    advice=[];marked=-1;paint(game);stats();save();ring([255],true);
  }
  $('hint').onclick=hint;$('undo').onclick=undo;
  function slide(p) {
    if(view!=='play'||reference) return;
    const old=game.board.slice();
    if(!F.move(game,p)) {
      stats('只能滑动与空格同行或同列的木块。');return;
    }
    if(p===advice[0]) advice.shift();else advice=[];
    marked=-1;tick();paint(game,old);stats();ring([305],true);
    if(game.status!=='play') {finish();return;}
    if(game.board.some((v,i)=>v===i+1&&old[i]!==v)) ring([660]);
    save();
  }
  board.addEventListener('pointerdown',e=>{
    if(view!=='play'||reference||gesture||e.button!==0) return;
    const t=e.target.closest('.tile');
    if(!t) return;
    const p=game.board.indexOf(+t.dataset.tile);
    gesture={x:e.clientX,y:e.clientY,p,id:e.pointerId,t};
    t.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointercancel',()=>{gesture=null;});
  board.addEventListener('pointerup',e=>{
    if(!gesture||e.pointerId!==gesture.id) return;
    const {x,y,p,t}=gesture;gesture=null;
    if(view!=='play'||reference||game.board[p]!==+t.dataset.tile) return;
    const dx=e.clientX-x,dy=e.clientY-y,z=game.board.indexOf(0);
    if(Math.hypot(dx,dy)>10&&F.legal(game.n,z,p)) {
      const vertical=z%game.n===p%game.n;
      if((vertical?dy:dx)*Math.sign(z-p)<Math.abs(vertical?dx:dy)) {
        stats('往空格方向拖动，或直接点一下木块。');return;
      }
    }
    slide(p);
  });
  board.addEventListener('click',e=>{
    const t=e.target.closest('.tile');
    if(e.detail===0 && t&&game) slide(game.board.indexOf(+t.dataset.tile));
  });
  window.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey||
       e.target.closest?.('input,select,textarea,dialog,#arcade-chat,[contenteditable=true]')||
       document.querySelector('dialog[open]')) return;
    if(e.key==='Escape'&&!e.repeat) {
      if(reference&&!$('switches').hidden) $('reference').click();
      else if(view==='play') pause();
      else if(['paused','guide','retry'].includes(view)&&game) resume();
      else if(replay) exitReplay();
      else if(view!=='home') menu();
      return;
    }
    if(view!=='play'||reference||gesture) return;
    if(e.code==='KeyZ'&&!e.repeat) undo();
    if(e.code==='KeyH'&&!e.repeat) hint();
    const n=game.n,z=game.board.indexOf(0);
    const delta={ArrowUp:-n,ArrowDown:n,ArrowLeft:-1,ArrowRight:1}[e.key];
    if(!Number.isInteger(delta)) return;
    e.preventDefault();
    if(F.legal(n,z,z+delta)) slide(z+delta);
  });

  function finish() {
    setView('result');
    const g=game,won=g.status==='won';
    write('save.'+g.mode,null);
    write('replay',F.encode(g));
    if(won && g.mode==='tour') {
      unlocked=Math.max(unlocked,g.level+1);write('stations',unlocked);
    }
    let msg='';
    if(won) {
      const key=bestKey(g),old=getRecord(key),steps=g.moves.length,time=Math.floor(g.elapsed);
      const record={steps:Math.min(steps,old?.steps??steps),time:Math.min(time,old?.time??time)};
      write('best.'+key,record);
      msg=(assisted(g)?'助力':'独立')+'纪录 · 最少 '+record.steps+' 步，最快 '+clock(record.time)+'。';
      ring([392,523,659,784,1047]);
    } else ring([392,330,262]);
    result(g,msg);
  }
  function result(g,msg) {
    game=g;replay=null;marked=-1;
    const won=g.status==='won',touring=g.mode==='tour',last=touring&&g.level===stops.length-1;
    head('result',caption(g),won?(last?'全线通车':g.goal==='all'?'拼图完成':'顺利到站'):'步数已用尽');
    reference=won&&picture&&g.goal==='all';
    build(g);
    add('p',g.moves.length+' 步　'+clock(g.elapsed)+'　提示 '+g.hints+' 次　撤销 '+g.undos+' 次');
    if(msg) add('p',msg);
    if(!won) add('p','把同行或同列的木块一起滑动能省下步数。可回放这一局，找找折返的地方。');
    if(won&&touring&&!last) action('下一站 · '+stops[g.level+1][0],()=>start(F.create('tour',4,1,g.level+1)),'teal');
    if(won&&g.mode==='quick') action('开始环湖之旅',tour,'teal');
    if(!touring&&g.mode!=='quick') {
      add('p','种子 '+g.seed);
      action('换个种子',()=>start(F.create(g.mode,g.n,random())),'teal');
    }
    const row=add('div','','row');
    action('再来一局',()=>start(fresh(g)),won?'':'red',row);
    action('棋谱回放',()=>openReplay(g,()=>result(g,msg)),'',row);
    if(won&&g.goal==='all') {
      const art=action(reference?'查看终局':'欣赏原画',()=>{
        reference=!reference;
        picture=reference||read('picture')===true;
        paint(g);
        art.textContent=reference?'查看终局':'欣赏原画';
      });
    }
    if(touring) action('选站',()=>{game=null;tour();});
    action('返回菜单',menu,'link');
  }
  function book() {
    game=null;replay=null;
    head('book','随身手册','本机纪录');build(preview);
    const latest=F.decode(read('replay'));
    if(latest&&latest.status!=='play') action('回放最近一局 · '+caption(latest),()=>openReplay(latest,book),'teal');
    add('p','按模式与尺寸统计，旅程按站统计。最少步数和最快用时分别保留。');
    let count=0;
    const list=[F.create('quick'),...stops.map((_,i)=>F.create('tour',4,1,i))];
    for(const mode of ['race','limit']) for(const n of [3,4,5]) list.push(F.create(mode,n));
    for(const g of list) {
      const lines=[];
      for(const type of ['独立','助力']) {
        const info=getRecord(gameKey(g)+type);
        if(info) lines.push(type+' '+info.steps+' 步 · '+clock(info.time));
      }
      if(lines.length) {
        const row=add('div',caption(g),'record');
        for(const line of lines) row.append(el('p',line)); count++;
      }
    }
    if(!count) add('p','尚未到站。完成第一幅拼图，就能在这里看到纪录。');
    action('返回菜单',menu,'link');
  }
  $('book').onclick=book;

  function openReplay(g,back) {
    reference=false;picture=read('picture')===true;
    replay={i:0,data:F.encode(g),back};game=fresh(g);
    setView('replay');build(game);review();
  }
  function review() {
    const {i,data}=replay;
    $('prev').disabled=i===0;$('next').disabled=i===data.events.length;
    $('auto').textContent=timer?'暂停':i===data.events.length?'从头播放':'播放';
    stats('本局共用时 '+clock(data.elapsed)+'。'+(!i?'点击播放，或逐步查看。':data.events[i-1]==='-'?'撤销一步。':i===data.events.length?'回放结束。':'正在回放第 '+i+' 次操作。'));
    $('time').textContent=clock(data.elapsed);
    paint(game);
  }
  function stopAuto() {
    if(timer) clearInterval(timer);
    timer=null;
    if(replay) $('auto').textContent='播放';
  }
  function seek(i) {
    if(!replay||i<0||i>replay.data.events.length) return;
    const {data}=replay;
    if(i<replay.i) {game=fresh(game);replay.i=0;}
    while(replay.i<i) {
      const c=data.events[replay.i++];
      if(c==='-') F.undo(game);else F.move(game,parseInt(c,36));
    }
    reference=false;
    if(i===data.events.length) stopAuto();
    review();
  }
  function exitReplay() {stopAuto();replay.back();}
  $('prev').onclick=()=>{stopAuto();seek(replay.i-1);};
  $('next').onclick=()=>{stopAuto();seek(replay.i+1);};
  $('auto').onclick=()=>{
    if(timer) {stopAuto();review();return;}
    if(replay.i===replay.data.events.length) seek(0);
    timer=setInterval(()=>seek(replay.i+1),530);review();
  };
  $('endReplay').onclick=exitReplay;
  menu();
})();
