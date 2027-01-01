'use strict';
((E,AI)=>{
  const $=id=>document.getElementById(id), board=$('board'), popup=$('popup');
  const kinds={quick:'三子快局',single:'完整一局',cup:'四局棋会'};
  const descriptions={
    folk:'8 × 4 · 首翻定色。炮不能空走，隔一子可打暗子。打中己方算对手取子。',
    taiwan:'8 × 4 · 首翻定色。炮能走一格空位，隔一子只吃明敌。暗子可作炮架。',
    yue:'9 × 10 · 红先。暗子小字表示首步走法，落子才揭晓。可吃暗子，将死或困毙获胜。'
  };
  const ranks='帅将 ＞ 仕士 ＞ 相象 ＞ 车 ＞ 马 ＞ 炮 ＞ 兵卒。兵卒能吃将帅，将帅不能吃兵卒。';
  const key='anqi.match.v1';
  globalThis.window?.ArcadeSolo?.track?.('board',()=>a?.game?.s);
  let mode='folk',vs='ai',a=null,live=false,sound=true,ctx,timer,selected=-1,hint=null,moves=[],escape;
  function warn(text){$('warning').hidden=false;$('warning').textContent=text;}
  try{
    sound=localStorage.getItem('anqi.sound')!=='0';
    const raw=localStorage.getItem(key);
    if(raw!==null && !(a=E.restore(raw)))warn('存档损坏，已忽略。新开局会替换旧记录。');
  }catch{warn('无法读取本机存档，本次仍可游玩。');}
  function save(){
    try{localStorage.setItem(key,E.save(a));$('warning').hidden=true;}
    catch{warn('进度仅本次有效，请勿刷新。');}
  }
  function unlock(){
    if(!sound)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{}
  }
  function playSound(...notes){
    if(!sound||!ctx)return;
    notes.forEach((freq,i)=>{
      const start=ctx.currentTime+.09*i,n=ctx.createOscillator(),v=ctx.createGain();
      n.type='triangle';
      n.frequency.setValueAtTime(freq*1.08,start);
      n.frequency.exponentialRampToValueAtTime(freq,start+.04);
      v.gain.setValueAtTime(.0001,start);
      v.gain.exponentialRampToValueAtTime(.16,start+.008);
      v.gain.exponentialRampToValueAtTime(.0001,start+.22);
      n.connect(v).connect(ctx.destination);n.start(start);n.stop(start+.23);
    });
  }
  for(const id of ['home','play','popup'])$(id).addEventListener('click',unlock,true);
  function audioLabel(){
    $('sound').textContent=sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',sound);
  }
  $('sound').onclick=()=>{
    sound=!sound;unlock();audioLabel();playSound(528);
    try{localStorage.setItem('anqi.sound',sound?'1':'0');}catch{warn('音效偏好仅本次有效。');}
  };
  const state=()=>a.game.s;
  const player=i=>a.opponent==='local'?['甲方','乙方'][i]:['你','电脑'][i];
  const cpu=()=>a.opponent==='ai'&&E.seat(state())===1;
  const scores=()=>player(0)+' '+E.total(a)[0]+' ︰ '+E.total(a)[1]+' '+player(1);
  const format=()=>kinds[a.kind]+(a.kind==='cup'?' · 第 '+(a.rounds.length+1)+' / 4 局':'');
  const more=()=>a.kind==='cup'&&a.rounds.length<3;
  function active(value){
    clearTimeout(timer);live=value;
    window.ArcadeSolo?.active(value);
  }
  function append(id,tag,line){
    const el=document.createElement(tag);el.textContent=line;$(id).append(el);
  }
  function modal(title,lines,actions,cancel,tag='月 下 棋 社'){
    active(false);
    $('heading').textContent=title;$('eyebrow').textContent=tag;
    $('content').replaceChildren();$('choices').replaceChildren();
    lines.forEach(line=>append('content','p',line));
    for(const [label,fn] of actions){
      const btn=document.createElement('button');
      btn.textContent=label;
      if(!$('choices').childElementCount)btn.className='primary';
      btn.onclick=()=>{popup.close();fn();};
      $('choices').append(btn);
    }
    escape=cancel;
    // Leave chat and the arcade's notes dialog interactive on external pause.
    const paused=title==='暂停中';
    if(!popup.open){
      if(paused)popup.setAttribute('open','');
      else popup.showModal();
    }
    popup.scrollTop=0;
    if(!paused)$('choices').firstChild.focus({preventScroll:true});
  }
  popup.addEventListener('cancel',e=>{
    e.preventDefault();
    if(escape){popup.close();escape();}
  });
  function summary(k){
    const t=E.tables[k];
    return descriptions[k]+' 胜 '+t.win+' 分，和各 '+t.draw+' 分。';
  }
  function options(){
    document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.mode===mode));
    document.querySelectorAll('[data-vs]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.vs===vs));
    $('summary').textContent=summary(mode);
  }
  function home(){
    active(false);$('home').hidden=false;$('play').hidden=$('pause').hidden=true;
    $('resume').hidden=!a||!!state().result&&!more();
    if(a){
      mode=state().mode;vs=a.opponent;
      $('resume').textContent='继续上局 · '+E.tables[mode].name+' · '+format()+' · '+state().ply+' 手';
    }
    options();
  }
  document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{mode=el.dataset.mode;options();});
  document.querySelectorAll('[data-vs]').forEach(el=>el.onclick=()=>{vs=el.dataset.vs;options();});
  function start(kind){
    a=E.series(mode,kind,vs);
    playSound(392,523,659);save();enter();
  }
  document.querySelectorAll('[data-start]').forEach(el=>el.onclick=()=>{
    const go=()=>start(el.dataset.start);
    if(!$('resume').hidden)modal('替换未完的棋局？',['本机只保留一份棋局进度。'],[['保留旧局',options],['开始新局',go]],options);
    else go();
  });
  function enter(){
    mode=state().mode;vs=a.opponent;
    $('home').hidden=true;$('pause').hidden=$('play').hidden=false;
    $('play').classList.toggle('full',mode==='yue');
    board.replaceChildren();selected=-1;hint=null;
    run();
  }
  $('resume').onclick=enter;
  function help(fromPause=false){
    const playing=$('home').hidden,k=mode,t=E.tables[k];
    const back=fromPause?()=>{
      pauseMenu();
      // The shared guide restores focus first. The pause buttons were rebuilt.
      const trigger=$('choices').children[1];
      requestAnimationFrame(()=>{if(popup.open&&trigger.isConnected)trigger.focus({preventScroll:true});});
    }:playing?(state().result?review:pauseMenu):options;
    modal(t.name,[
      summary(k),
      ...(k==='yue'?[
        '红在下。点自己的棋，再点目标。暗子按原位走第一手，不能原地翻。暗仕限九宫、暗相不过河。揭后仕斜一步、相斜两步，均可越河。本桌双方都看不到被取暗子的身份。',
        '车走直线，马走日不可蹩腿，相不可塞眼，炮直行隔一子吃。兵卒只进不退，过河可横走。将帅在九宫直走一格，不能照面或送将，被将须应。兵将按走法相攻，以将死结束。',
        '简化桌规 · 同方同局面三现，单方每手将军则该方负，否则和。不另判长捉。'
      ]:[
        '先手翻到的颜色归先手。每手只能翻一子或走一子。点己方明子，再点直邻空格或能吃的敌子。大吃小，同级互吃。炮吃子只看炮架，隔一枚明暗皆可，不可贴吃。',
        ranks,
        k==='folk'?'选炮后，红框暗子是盲打目标。只想翻开时先取消选择。被打中的棋子会公开。':'兵卒可互吃，不能吃炮。',
        '吃光敌方或使其无路可走即胜。有暗子还可翻。同一方待走的同一局面出现三次判和。'
      ]),
      '双方共 '+t.quiet+' 手不吃不翻判和。快局自定先取三子即胜，40 手比取子数，相同则和。正常胜负优先。',
      '自定积分 · 负方 0 分。四局棋会打满四局，轮换先手，看总分。重开只洗本局。每手自动存档。',
      '金圈选中，绿点可走，红框可吃，青框是提示。方向键移动焦点，回车选择。'
    ],[['知道了',back]],back,'双 人 规 则　 /　'+(k==='yue'?'全盘':'半盘'));
    window.ArcadeSolo?.guide?.('#heading');
  }
  $('help').onclick=()=>{if(!popup.open)help();};
  function leaveGame(onLeave=home){
    modal('返回菜单？',['本局尚未结束，返回菜单后可点「继续上局」恢复。新开局会替换这份进度。'],[['取消',pauseMenu],['确认返回',onLeave]],pauseMenu);
  }
  $('back').onclick=event=>{
    if(!$('home').hidden||state().result)return;
    event.preventDefault();
    if(popup.open)popup.close();
    leaveGame(()=>location.assign($('back').href));
  };
  function pauseMenu(){
    modal('暂停中',[E.tables[mode].name+' · '+format()+' · '+state().ply+' 手',scores(),'手动继续后才会行棋。'],[['继续对局',run],['玩法',()=>help(true)],['返回菜单',()=>leaveGame()]],null);
  }
  function pause(){if(live)pauseMenu();}
  $('pause').onclick=pause;
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  $('restart').onclick=()=>{
    if(!live)return;
    modal('重新洗棋？',['当前局不计分，已完成的局数和先手顺序保留。'],[['取消',pauseMenu],['重开本局',()=>{
      a.game=E.newGame(mode,state().short,state().first);save();enter();
    }]],pauseMenu);
  };
  $('giveup').onclick=()=>{
    if(!live||cpu())return;
    modal(player(E.seat(state()))+'认输？',['本局会按对方获胜计分。'],[['取消',pauseMenu],['确认认输',()=>{
      E.resign(a.game);save();run();
    }]],pauseMenu);
  };
  function captures(s,i){
    return s.firstColor?s.lost[Number(E.seat(s,1)===i)]:[];
  }
  function finished(){
    const s=state(),w=E.outcome(s),pts=E.points(mode,w);
    const lines=[s.result.reason+' · '+s.ply+' 手 · '+[0,1].map(i=>player(i)+'取 '+captures(s,i).length+' 子').join('，'),
      '本局　'+player(0)+' +'+pts[0]+'　'+player(1)+' +'+pts[1]];
    if(a.kind==='cup'){
      lines.push('累计　'+scores());
      const [x,y]=E.total(a);
      if(!more())lines.push(x===y?'四局同分，共赏明月。':'棋会优胜 · '+player(x>y?0:1));
    }
    if(s.log.length)lines.push('末手　'+s.log[0].text);
    const again=()=>{
      if(more()){E.next(a);save();enter();}
      else start(a.kind);
    };
    modal(w<0?'和棋':player(w)+'获胜',lines,[[more()?'下一局':a.kind==='cup'?'再开棋会':'再来一局',again],['查看终局',review],['返回菜单',home]],review,format());
  }
  function review(){
    $('pause').hidden=true;$('hint').disabled=false;$('hint').textContent='查看结算';
    $('cancel').disabled=$('giveup').disabled=$('restart').disabled=true;
    $('message').textContent='本局已结束 · '+state().result.reason;
    $('hint').focus();
  }
  function run(){
    const s=state();
    moves=E.legal(s);active(!s.result);draw();
    if(s.result){finished();return;}
    if(document.hidden){pause();return;}
    if(cpu())timer=setTimeout(()=>{
      if(live&&!document.hidden&&cpu())act(AI.suggest(state()));
    },750);
  }
  function act(m){
    if(!live||!E.play(a.game,m))return;
    selected=-1;hint=null;
    const s=state(),last=s.log[0];
    playSound(...(s.result?[392,523,659,784]:last.capture?[218,147]:last.reveal?[587,782]:[330]));
    save();run();
    board.children[last.to].classList.add(last.reveal?'reveal':'land');
  }
  function note(s){
    if(s.result)return s.result.reason;
    if(cpu())return '电脑思考中…';
    const turn=player(E.seat(s))+' · '+(s.firstColor?E.side(s.turn)+'方':'先手');
    if(hint){
      const {from,to}=hint;
      return from===to?'试试翻开 '+E.coord(s,to)+'，身份未知。':
        '建议 '+E.coord(s,from)+' → '+E.coord(s,to)+(s.board[to]===8?'，盲打可能误伤。':s.board[to]?'，取子。':'，调整位置。');
    }
    if(selected>=0){
      const p=s.board[selected],dest=moves.filter(m=>m.from===selected);
      return E.coord(s,selected)+' · '+(E.dark(p)?'首步按':'')+E.face(p)+' · '+dest.length+' 个落点'+
        (dest.some(m=>s.board[m.to]===8)?'，红框暗子会被炮打，可能误伤！':'，绿点可走，红框可吃。');
    }
    if(!s.firstColor)return turn+'，点任意暗子定色。';
    if(E.check(s))return turn+'被将军！请先解将。';
    if(mode==='yue')return turn+'，点己方棋，小字是暗子首步走法。';
    return turn+'，点暗子翻开，或点己方明子走棋。';
  }
  function pick(i){
    if(!live||cpu())return;
    const s=state(),p=s.board[i];
    hint=null;
    const move=moves.find(m=>m.from===selected&&m.to===i);
    if(move){act(move);return;}
    if(i===selected){selected=-1;draw();return;}
    if(p===8 && selected<0){act({from:i,to:i});return;}
    if(p!==8&&p*s.turn>0&&moves.some(m=>m.from===i)){selected=i;playSound(425);draw();return;}
    draw();
    $('message').textContent=p===8?'已选棋子，先取消选择再翻棋。':p*s.turn>0?'这枚棋暂时无合法走法。':selected<0?'请选择自己能走的棋子。':'此处不能落子，请点绿点或红框。';
  }
  $('hint').onclick=()=>{
    if(state().result){finished();return;}
    if(!live||cpu())return;
    hint=AI.suggest(state());selected=hint.from===hint.to?-1:hint.from;draw();
  };
  $('cancel').onclick=()=>{if(live){hint=null;selected=-1;draw();}};
  board.addEventListener('keydown',e=>{
    if(!live||popup.open||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    const w=E.width(state()),i=Number(e.target.dataset.i);
    const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-w,ArrowDown:w}[e.key];
    if(!d)return;
    e.preventDefault();
    if(Math.abs(d)===1 && Math.floor(i/w)!==Math.floor((i+d)/w))return;
    board.children[i+d]?.focus();
  });
  function pieceName(p){
    return !p?'空位':p===8?'暗子':E.side(p)+(E.dark(p)?'暗子，首步按':'')+E.face(p);
  }
  const flower='<svg class="rosette" viewBox="-50 -50 100 100" aria-hidden="true">'+
    Array.from({length:8},(_,i)=>'<path transform="rotate('+i*45+')" d="M0 -12 Q-17 -22 0 -47 Q17 -22 0 -12V-37"/>').join('')+
    '<circle r="7"/></svg>';
  function renderBoard(s){
    const last=s.log[0],inCheck=E.check(s);
    s.board.forEach((p,i)=>{
      let cell=board.children[i];
      if(!cell){
        cell=document.createElement('button');
        cell.dataset.i=i;cell.tabIndex=i===0?0:-1;
        cell.onclick=()=>pick(i);
        cell.onfocus=()=>{
          const old=board.querySelector('[tabindex="0"]');
          if(old)old.tabIndex=-1;
          cell.tabIndex=0;
        };
        board.append(cell);
      }
      const dest=moves.some(m=>m.from===selected&&m.to===i);
      const suggest=hint?.to===i;
      const label=E.coord(s,i)+' '+pieceName(p)+(dest?p?' 可吃':' 可走':'')+(suggest?' 提示':'');
      cell.className=['cell',p>0&&p!==8&&'red',E.dark(p)&&'covered',selected===i&&'chosen',
        suggest&&'suggest',dest&&(p?'take':'move'),inCheck&&p===s.turn&&'check',
        (last?.from===i||last?.to===i)&&'last'].filter(Boolean).join(' ');
      cell.setAttribute('aria-label',label);cell.setAttribute('aria-pressed',i===selected);cell.title=label;
      if(cell.dataset.p!==String(p)){
        cell.dataset.p=p;
        cell.innerHTML=p?'<span class="stone">'+(p===8?flower:E.face(p))+'</span>':'';
      }
    });
  }
  function draw(){
    const s=state(),t=E.tables[mode],points=E.total(a);
    $('format').textContent=format()+' · '+(s.short?'先取三子':'胜 '+t.win+' 分');
    $('table').textContent=t.name;
    $('guide').textContent=descriptions[mode]+(mode==='yue'?' 亮仕相可过河。':ranks);
    $('step').textContent='第 '+s.ply+' 手'+(s.short?' / 40':'');
    ['one','two'].forEach((id,i)=>{
      const color=s.firstColor?E.side(E.seat(s,1)===i?1:-1)+'方':'待定';
      const current=!s.result&&E.seat(s)===i;
      $(id).textContent=(current?'◆ ':'')+player(i)+' · '+color+(a.kind==='cup'?' '+points[i]+'分':'');
      $(id).className=current?'current':'';
    });
    $('message').textContent=note(s);
    $('hint').textContent='提示';$('hint').disabled=$('giveup').disabled=cpu();
    $('cancel').disabled=selected<0&&!hint;$('restart').disabled=false;
    $('quiet').textContent='静手 '+s.quiet+' / '+t.quiet;
    $('taken').replaceChildren();
    for(const i of [0,1]){
      const group=captures(s,i);
      append('taken','div',player(i)+'取 '+group.length+'　'+group.slice().sort((x,y)=>Math.abs(x)-Math.abs(y)).map(p=>E.dark(p)?'暗':E.face(p)).join(''));
    }
    $('log').replaceChildren();
    s.log.slice(0,4).forEach((entry,i)=>append('log','li',(s.ply-i)+'　'+E.side(entry.mover)+' · '+entry.text));
    if(!s.log.length)append('log','li',s.firstColor?'红方先行，点小字查看走法。':'首手定色，双方各十六子。');
    renderBoard(s);
  }
  audioLabel();home();
})(Anqi,AnqiBrain);
