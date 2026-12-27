'use strict';
(() => {
  const T=Tavli, $=s=>document.querySelector(s), table=tavliTable($('canvas'));
  const labels={sprint:'短局冲刺',classic:'标准完整赛',match:'五分计分赛'};
  const levels=['同屏双人','入门电脑','进阶电脑','高手电脑'], names=['琥珀','墨玉'];
  const prefix='tavli.1.', reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const popup=$('#popup'), canvas=$('canvas');
  const hide=(id,b=true)=>{$(id).hidden=b};
  const text=(id,t)=>{$(id).textContent=t};
  const active=b=>window.ArcadeSolo?.active(b);
  globalThis.window?.ArcadeSolo?.track?.('board',()=>g);
  let g=null, level=1, enabled=true, sounds=true, paused=false, modal='', busy=false;
  let selected=null, focus=null, hint=null, moves=[], message='', last='', timer, frame, context, drag=null;
  let cpuPlan=[], diceRule='', dragFrame=null;
  function warn(t='浏览器未允许保存，本次进度仅在当前页面保留。') {
    text('#warning',t);hide('#warning',false);
  }
  const cache=Object.create(null);
  function read(key) {
    if (!(key in cache)) {
      try {cache[key]=localStorage.getItem(prefix+key);}catch{warn();}
    }
    return cache[key];
  }
  function write(key,v) {
    cache[key]=v;
    try {
      if(v===null)localStorage.removeItem(prefix+key);
      else localStorage.setItem(prefix+key,v);
    } catch {warn();}
  }
  const saved=Object.create(null);
  for(const k in labels) {
    const raw=read(k), state=T.restore(raw);
    if(raw&&(!state||state.mode!==k))warn('有一份存档无法读取，该赛制可重新开始。');
    else if(state&&!complete(state))saved[k]=state;
  }
  function complete(s) {return s.phase==='end'&&Math.max(...s.score)>=s.goal;}
  function store() {
    if (complete(g)) {
      delete saved[g.mode];write(g.mode,null);
    } else {
      saved[g.mode]=g;
      write(g.mode,JSON.stringify(g));write('last',g.mode);
    }
  }
  function count(k) {
    const n=Number(read(k));
    return Number.isSafeInteger(n)&&n>=0?n:0;
  }
  function preferences() {
    document.querySelectorAll('[data-level]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.level===level));
    text('#partner',['两人共用棋盘，按提示轮流操作','你执琥珀 · 入门电脑偶尔会留孤子','你执琥珀 · 进阶电脑擅长筑墙','你执琥珀 · 高手电脑会权衡被击风险'][level]);
    $('#toggle').setAttribute('aria-pressed',enabled);
    text('#sound',sounds?'音效开':'音效关');$('#sound').setAttribute('aria-pressed',sounds);
    text('#records','对电脑获胜 '+count('wins')+' / '+count('plays')+' 场　·　计分赛胜 '+count('cups')+' 场');
  }
  sounds=read('sound')!=='off';
  enabled=read('cube')!=='off';
  let fast=read('fast')==='on';
  if(/^[0-3]$/.test(read('level')))level=Number(read('level'));
  function tone(f,len,type='sine',gain=.06,delay=0,end=f) {
    if(!sounds)return;
    try {
      context??=new AudioContext();
      if(context.state==='suspended')context.resume().catch(()=>{});
      const t=context.currentTime+delay,o=context.createOscillator(),a=context.createGain();
      o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+len);
      a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+.006);
      a.gain.exponentialRampToValueAtTime(.0001,t+len);
      o.connect(a);a.connect(context.destination);o.start(t);o.stop(t+len);
    } catch {}
  }
  function chime(win) {
    (win?[392,494,587,784]:[392,349,294]).forEach((f,i)=>tone(f,.43,'sine',.07,.1*i));
  }
  function endDrag() {
    cancelAnimationFrame(dragFrame);dragFrame=null;drag=null;
    canvas.classList.remove('dragging');
  }
  function clearPick() {selected=focus=hint=null;message='';endDrag();}
  function stop() {
    clearTimeout(timer);cancelAnimationFrame(frame);busy=false;cpuPlan=[];endDrag();
  }
  function actor() {return g.phase==='offer'?1-g.turn:g.turn;}
  function cpu() {return g&&g.level!==0&&actor()===1&&!['start','end'].includes(g.phase);}
  const place=i=>i===25?'中栏':i===0?'移出':String(i);
  const step=m=>place(m.from)+' → '+place(m.to)+(m.hit?' 击中':'');
  function menu() {
    stop();g=null;paused=false;clearPick();active(false);
    hide('#menu',false);hide('#game');hide('#pause');hide('#chatpause');
    const s=saved[read('last')]||Object.values(saved)[0];
    hide('#resume',!s);
    if(s) {
      text('#resume','继续 · '+labels[s.mode]+' '+(s.mode==='match'?s.score.join('∶'):'第 '+(s.ply+1)+' 回合'));
      $('#resume').onclick=()=>start(s);
    }
    preferences();
    text('#route','琥珀从 24 走向 1');text('#opposite','墨玉从 1 走向 24');
    canvas.classList.remove('live');canvas.tabIndex=-1;
    table.draw(T.create('classic'),{demo:true});
  }
  function start(state) {
    stop();g=state;paused=false;last='';clearPick();tone(391,.18);
    hide('#menu');hide('#chatpause');hide('#game',false);hide('#pause',false);
    canvas.tabIndex=0;store();update();
  }
  function ask(kind,title,info,choices) {
    modal=kind;
    hide('#rules',kind!=='rules');hide('#notice',kind==='rules');
    text('#notice h2',title);text('#notice p',info);
    const responses=$('#responses');
    responses.replaceChildren();
    for (const [i,[label,fn]] of choices.entries()) {
      const el=document.createElement('button');
      if(!i)el.className='primary';
      el.textContent=label;
      el.onclick=()=>{popup.close();modal='';fn();};
      responses.append(el);
    }
    if(!popup.open)popup.showModal();
    popup.scrollTop=0;
  }
  function freeze() {
    if(!g||g.phase==='end'||paused)return;
    paused=true;stop();active(false);store();draw();
  }
  function resume() {paused=false;hide('#chatpause');hide('#game',false);update();}
  function pause() {
    if(!g||g.phase==='end'||popup.open)return;
    freeze();
    const notes=document.querySelector('dialog[open]');
    if(notes) {notes.addEventListener('close',pause,{once:true});return;}
    if(document.activeElement?.id==='arcade-chat') {
      // A modal here would steal focus from the shared chat's text field.
      hide('#game');hide('#chatpause',false);return;
    }
    ask('pause','对局暂停',labels[g.mode]+' · '+levels[g.level]+' · 第 '+g.round+' 局',[
      ['继续对局',resume],['保存并返回菜单',menu],['重新开始',()=>restart(g.mode,g.level,g.enabled)]
    ]);
  }
  function restart(k,l,e) {
    ask('reset','重新开始？','将替换「'+labels[k]+'」的本机进度。其他赛制不受影响。',[
      ['保留进度',()=>g?pause():menu()],['确认重开',()=>start(T.create(k,l,e))]
    ]);
  }
  function openMode(k) {
    const s=saved[k];
    if(!s)return start(T.create(k,level,enabled));
    const progress=s.mode==='match'?'第 '+s.round+' 局 · '+s.score.join('∶'):'第 '+(s.ply+1)+' 回合';
    ask('load','已有'+labels[k]+'进度',levels[s.level]+' · '+progress+'，继续会沿用原设置。',[
      ['继续对局',()=>start(s)],['重新开始',()=>restart(k,level,enabled)],['取消',menu]
    ]);
  }
  popup.addEventListener('cancel',e=>{
    e.preventDefault();const kind=modal;
    popup.close();modal='';
    if(g&&paused)kind==='reset'?pause():resume();
  });
  $('#help').onclick=()=>{
    freeze();
    ask('rules','','',[['知道了',()=>{if(g&&paused)resume();}]]);
    window.ArcadeSolo?.guide?.('#rules h2',()=>$('#responses button').click());
  };
  const parentLink=$('#parent');
  parentLink.onclick=e=>{
    if(!g||complete(g))return;
    e.preventDefault();
    freeze();
    const detail=$('#warning').hidden?'将离开当前棋局，稍后可从本机进度继续。':'本机进度可能未保存，离开将丢失未保存的走法。';
    ask('leave','返回上一级？',detail,[
      ['取消',resume],['确认离开',()=>location.assign(parentLink.href)]
    ]);
  };
  $('#pause').onclick=pause;
  $('#back').onclick=resume;
  $('#sound').onclick=()=>{sounds=!sounds;write('sound',sounds?'on':'off');preferences();tone(523,.15);};
  $('#speed').onclick=()=>{
    if(!g||!g.level||paused)return;
    fast=!fast;write('fast',fast?'on':'off');
    if(!busy&&cpu())update();
    else panel();
  };
  $('#toggle').onclick=()=>{enabled=!enabled;write('cube',enabled?'on':'off');preferences();tone(440,.08);};
  document.querySelectorAll('[data-level]').forEach(el=>el.onclick=()=>{
    level=+el.dataset.level;write('level',String(level));preferences();tone(390,.08);
  });
  document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>openMode(el.dataset.mode));
  function draw(anim) {
    if(g)table.draw(g,{moves:cpu()||busy?[]:moves,selected,focus,hint,anim,drag:drag?.moving?drag:null});
  }
  function choices() {
    const row=$('#choices');
    row.replaceChildren();
    const options=cpu()||busy||selected==null?[]:moves.filter(m=>m.from===selected);
    hide('#choices',!options.length);hide('#primary',!!options.length);
    for(const m of options) {
      const el=document.createElement('button');
      el.textContent=m.d+' 点 · '+place(m.from)+' → '+place(m.to);
      if(m===hint||m.to===focus)el.className='primary';
      el.onclick=()=>{if(ready()&&moves.includes(m))play(m);};
      row.append(el);
    }
  }
  function panel() {
    const {board:b,turn:p,phase,mode,score}=g, end=phase==='end', walking=phase==='move', ai=cpu();
    const who=actor(), match=mode==='match', r=g.result;
    text('#round',labels[mode]+' · '+(match?'第 '+g.round+' 局 · ':'')+'第 '+(g.ply+1)+' 回合');
    hide('#pause',end);
    text('#route','琥珀 24 → 1 · 家在右下');text('#opposite','墨玉 1 → 24 · 家在右上');
    document.querySelectorAll('#players div').forEach((el,i)=>{
      el.classList.toggle('current',phase!=='start'&&i===who);
      el.querySelector('b').textContent=names[i]+(g.level?(i?' · 电脑':' · 你'):'');
      el.querySelector('strong').textContent=match?score[i]+' / 5 分':b.off[i]+' / 15 子';
      el.querySelector('small').textContent=(match?'已出 '+b.off[i]+' · ':'')+'余距 '+T.pip(b,i)+(b.bar[i]?' · 中栏 '+b.bar[i]:'');
    });
    text('#cube',!g.enabled?levels[g.level]+' · '+(match?'方块关闭':'先移出全部棋子'):g.crawford?'一分之遥 · 本局禁用方块':
      '方块 ×'+g.cube+' · '+(g.owner<0?'双方可提议':names[g.owner]+'持有')+(g.cube>=g.goal-Math.min(...g.score)?' · 已封顶':''));
    hide('#speed',!g.level||end);
    text('#speed',fast?'电脑快走':'电脑常速');
    $('#speed').setAttribute('aria-pressed',fast);
    $('#speed').title=fast?'点击恢复常速':'点击加快电脑走棋';
    let title='',info='',button='';
    if(end) {
      title=names[r.winner]+(complete(g)&&match?'夺冠':'获胜');
      info=(r.drop?'拒绝翻倍':(['','普通胜','双胜','三胜'][r.factor]))+' · '+r.factor+' 分 × '+g.cube+'，'+names[r.winner]+'本局得 '+r.points+' 分。'+(match?' 总分 '+score.join('∶')+'。':'');
      button=complete(g)?'再来一场':'进入下一局';
    } else if(phase==='start') {
      title='掷骰争先';button='掷骰争先';
      info=(mode==='sprint'?'双方各剩六子。':'')+'双方各掷一枚，大点方先用这两枚骰走棋。同点重掷。';
    } else if(phase==='offer') {
      title=names[who]+'决定';button='接受 ×'+g.cube*2;
      info=names[p]+'提议翻倍。接受将取得方块，拒绝则输掉本局 '+g.cube+' 分。';
    } else if(phase==='roll') {
      title=names[p]+'掷骰';button='掷骰';info=T.canDouble(g)?'可以先提议翻倍。掷骰后，本回合不能再提。':'掷出两枚骰子，双数可走四步。';
    } else if(busy) {
      title=names[p]+(busy==='roll'?'掷骰':'走棋');
      button=busy==='roll'?'掷骰中…':'落子中…';
      info=busy==='roll'?'等待骰子落定。':step(g.history.at(-1).move);
    } else {
      title=names[p]+(moves.length?'走棋':b.off[p]===15?'已出齐':g.history.length?'待确认':'无路可走');
      button=moves.length?'请先走棋':b.off[p]===15?'确认胜利':g.history.length?'结束回合':'跳过回合';
      info=!moves.length?(T.remaining(g).length&&b.off[p]!==15?'剩余骰点均无合法走法。':'本回合走完了。确认前还可撤销。'):
        b.bar[p]?'先从中栏入场，点亮起的目标。':selected!=null?'已选 '+place(selected)+'，点标有骰点的目标或下方走法。':
        T.back(b,p)<=6?'已全员回家。选子后点最右侧窄槽移出，或在家中移动。':'点亮起的棋尖选子，再点标有骰点的目标。';
      if(ai&&moves.length)info='电脑正在规划路线。';
      else if(moves.length&&diceRule)info=diceRule==='higher'?'这回合只能用一枚骰，须用较大的 '+moves[0].d+' 点。':
        '先用 '+moves[0].d+' 点才能走完两枚骰，已标出可选走法。';
      else if(moves.length&&selected!=null&&moves.some(m=>m.from===selected&&!m.to))
        info='可点'+(p?'右上':'右下')+'窄槽移出，也可直接点下方走法。';
    }
    text('#title',title);
    $('#dice').replaceChildren();
    const used=g.history.map(h=>h.move.d);
    for(const d of busy==='roll'?[]:g.dice) {
      const el=document.createElement('b');
      el.textContent=d;
      if(used.includes(d)){el.className='used';used.splice(used.indexOf(d),1);}
      $('#dice').append(el);
    }
    if(g.dice.length===4&&busy!=='roll')$('#dice').append('双数');
    text('#message',message||info);
    text('#trail',g.history.length?g.history.map(h=>step(h.move)).join('　'):last||'可在「规则」中查看第一手示例');
    text('#primary',ai?'电脑行动中…':button);
    $('#primary').disabled=!!(busy||ai||moves.length);
    choices();
    hide('#double',ai||!(T.canDouble(g)||phase==='offer'));
    text('#double',phase==='offer'?'拒绝 · 输 '+g.cube+' 分':'提议翻倍至 ×'+g.cube*2);
    hide('#undo',!walking||ai);hide('#hint',!walking||ai);
    $('#undo').disabled=!g.history.length||busy;
    $('#hint').disabled=!moves.length||busy;
    hide('#home',!end);
    canvas.classList.toggle('live',!!(!ai&&!busy&&moves.length));
  }
  function update() {
    clearTimeout(timer);
    if(!g||paused)return;
    active(g.phase!=='end');
    moves=T.options(g);
    if(hint)hint=moves.find(m=>m.from===hint.from&&m.d===hint.d)||null;
    diceRule=!cpu()&&moves.length?T.diceRule(g,moves):'';
    if(!cpu()&&moves.length&&moves.every(m=>m.from===moves[0].from))selected=moves[0].from;
    panel();draw();
    if(cpu())timer=setTimeout(computer,g.phase==='move'&&moves.length?(fast?140:530):(fast?300:850));
  }
  function animate(data,ms) {
    busy=data.kind;panel();
    if(fast&&cpu())ms*=0.5;
    const start=performance.now();
    function tick(now) {
      const t=Math.min(1,Math.max(0,(now-start)/ms));
      if(t<1&&!reduced.matches) {
        draw({...data,t});frame=requestAnimationFrame(tick);
      } else {busy=false;update();}
    }
    frame=requestAnimationFrame(tick);
  }
  function roll() {
    clearPick();cpuPlan=[];const opening=g.phase==='start';
    for(let i=0;i<4;i++)tone(480+i*130,.065,'triangle',.095,.07*i,140);
    if(!T.roll(g)) {
      message='双方同点，请再掷一次。';update();return;
    }
    if(opening)last='争先 · 琥珀 '+g.dice[0]+'　墨玉 '+g.dice[1]+'　'+names[g.turn]+'先走';
    else if(last.includes('争先'))last='';
    store();animate({kind:'roll'},370);
  }
  function play(m) {
    const old=g.board;
    if(!T.move(g,m))return;
    clearPick();moves=[];store();
    tone(370,.09,'triangle',.13,0,97);
    if(m.hit)tone(236,.18,'triangle',.13,.09,70);
    if(!m.to)tone(640,.24,'sine',.055,.08);
    animate({kind:'step',m,old},245);
  }
  function advance(fn) {
    if(!fn())return;
    clearPick();
    if(g.phase==='end') {
      chime(!g.level||g.turn===0);
      if(g.level&&complete(g)){
        write('plays',String(count('plays')+1));
        if(g.turn===0){
          write('wins',String(count('wins')+1));
          if(g.mode==='match')write('cups',String(count('cups')+1));
        }
      }
    } else tone(330,.12);
    store();update();
  }
  function commit() {
    last=names[g.turn]+'掷 '+g.dice.slice(0,2).join('、')+' · '+(g.history.map(h=>step(h.move)).join('　')||'无路可走，跳过');
    advance(()=>T.commit(g));
  }
  function respond(take) {
    last=names[actor()]+(take?'接受了翻倍':'拒绝了翻倍');
    advance(()=>T.answer(g,take));
  }
  function computer() {
    if(!cpu()||paused||busy)return;
    if(g.phase==='offer')respond(T.cubeDecision(g));
    else if(g.phase==='roll') {
      if(T.cubeDecision(g))advance(()=>T.offer(g));
      else roll();
    } else if(moves.length) {
      if(!cpuPlan.length)cpuPlan=T.plan(g);
      play(cpuPlan.shift());
    }
    else commit();
  }
  function ready(){return g&&!paused&&!busy&&!cpu()&&!popup.open;}
  $('#primary').onclick=()=>{
    if(!ready())return;
    if(g.phase==='end') {
      if(complete(g))start(T.create(g.mode,g.level,g.enabled));
      else {last='';advance(()=>T.next(g));}
    } else if(g.phase==='offer')respond(true);
    else if(g.phase==='move')commit();
    else roll();
  };
  $('#double').onclick=()=>{
    if(!ready())return;
    if(g.phase==='offer') {
      freeze();
      ask('decline','确认拒绝翻倍？',names[g.turn]+'将按原倍数赢得 '+g.cube+' 分，本局立即结束。',[
        ['再想想',resume],['拒绝并结算',()=>{paused=false;respond(false);}]
      ]);
    } else advance(()=>T.offer(g));
  };
  $('#home').onclick=menu;
  $('#undo').onclick=()=>{if(ready())advance(()=>T.undo(g));};
  $('#hint').onclick=()=>{
    if(!ready()||!moves.length)return;
    const recommendation=T.choose(g,3);
    hint=moves.find(m=>m.from===recommendation.from&&m.d===recommendation.d);
    selected=hint.from;focus=null;
    const reason=hint.hit?'让对手先从中栏入场。':!hint.to?'点最右侧窄槽移出。':
      hint.from===25?'中栏棋子必须优先入场。':Math.abs(g.board.cells[hint.to])===1?'两子成墙，对手无法落在这里。':
      T.point(g.turn,hint.from)>6&&T.point(g.turn,hint.to)<=6?'把这枚棋子送回家。':'点击目标执行，也可另选。';
    message='建议用 '+hint.d+' 点，'+step(hint)+'。'+reason;
    canvas.focus({preventScroll:true});draw();panel();
  };
  function invalid(from,to) {
    const p=g.turn,b=g.board;
    if(b.bar[p])return '须先让中栏棋子入场，请选标出的入口。';
    if(to===0&&T.back(b,p)>6)return '仍有棋子在家外，先把它们全部带回家。';
    if(to>0&&to<=24&&b.cells[to]*(p?-1:1)<=-2)return '对方在这里有两枚或更多棋子，不能落在这里。';
    if(diceRule==='both')return '必须尽量用完两枚骰，请先用 '+moves[0].d+' 点。';
    if(diceRule==='higher')return '两枚骰只能择一，必须用较大的 '+moves[0].d+' 点。';
    if(to===0)return '点数须刚好够移出。超出时只能移出最远的一子。';
    return from==null?'请先选择亮起的己方棋子。':'这里走不到。一次用一枚骰，请选标有点数的目标。';
  }
  function pick(i,dropped=false) {
    if(!ready()||!moves.length)return;
    const m=hint&&hint.from===selected&&hint.to===i?hint:moves.find(m=>m.from===selected&&m.to===i);
    if(m)return play(m);
    focus=hint=null;message='';
    if(i===-1)selected=null;
    else if(i===selected) {
      if(!dropped&&moves.some(m=>m.from!==i))selected=null;
    } else if(!dropped&&moves.some(m=>m.from===i)){selected=i;tone(530,.065);}
    else message=invalid(selected,i);
    if(g.board.bar[g.turn])selected=25;
    panel();draw();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!ready()||!moves.length||!e.isPrimary||e.button!==0)return;
    const {i}=table.position(e,g.turn);
    if(i<0){pick(-1);return;}
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,from:i,startX:e.clientX,startY:e.clientY,moving:false};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!ready())return;
    if(!drag.moving) {
      if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<6||
         !moves.some(m=>m.from===drag.from))return;
      drag.moving=true;selected=drag.from;hint=focus=null;message='';
      canvas.classList.toggle('dragging',true);panel();
    }
    const {i,x,y}=table.position(e,g.turn);
    drag.x=x;drag.y=y;
    focus=moves.some(m=>m.from===selected&&m.to===i)?i:null;
    if(dragFrame==null)dragFrame=requestAnimationFrame(()=>{
      dragFrame=null;if(drag?.moving)draw();
    });
  });
  canvas.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId||!e.isPrimary)return;
    const {i}=table.position(e,g.turn), {from,moving}=drag;
    endDrag();
    if(i<0){focus=null;draw();return;}
    if(moving||i!==from) {
      if(!moves.some(m=>m.from===from))return;
      selected=from;pick(i,true);
    } else pick(i);
  });
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(drag&&drag.id===e.pointerId){endDrag();focus=null;draw();}
  });
  window.addEventListener('keydown',e=>{
    if(e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||!g||paused||popup.open||
       e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable=true],dialog'))return;
    if(e.key==='Escape'){
      if(selected!=null&&!g.board.bar[g.turn]){clearPick();panel();draw();}
      else pause();
      return;
    }
    if(!ready()||drag)return;
    if(e.code==='Space'&&(!e.target.closest('button,a')||e.target===$('#primary'))) {
      e.preventDefault();$('#primary').click();
    } else if(selected!=null&&/^[1-6]$/.test(e.key)) {
      const m=moves.find(m=>m.from===selected&&m.d===Number(e.key));
      if(m){e.preventDefault();play(m);}
    } else if(e.code==='KeyU'&&!$('#undo').hidden)$('#undo').click();
    else if(e.code==='KeyH'&&!$('#hint').hidden)$('#hint').click();
    else if(moves.length&&e.key.startsWith('Arrow')) {
      e.preventDefault();canvas.focus({preventScroll:true});
      const list=[...new Set(selected==null?moves.map(m=>m.from):moves.filter(m=>m.from===selected).map(m=>m.to))];
      const shift=['ArrowRight','ArrowDown'].includes(e.key)?1:-1;
      focus=list[focus==null?(shift===1?0:list.length-1):(list.indexOf(focus)+shift+list.length)%list.length];
      hint=null;
      message=(selected==null?'选择棋尖 ':'选择目标 ')+place(focus)+'，回车确认。';panel();draw();
    } else if(e.key==='Enter'&&e.target===canvas&&(focus!=null||hint)){
      e.preventDefault();pick(focus??hint.to);
    }
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  menu();
})();
