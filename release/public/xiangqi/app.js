'use strict';
(()=>{
  const X=window.Xiangqi, B=window.XiangqiBoard, R=window.XiangqiRecords;
  const $=id=>document.getElementById(id),board=$('board'),modal=$('modal');
  const levels=['初学','进阶','高手'],titles={solo:'人机对弈',pair:'同屏双人',puzzle:'残局七题',trail:'山河五关'};
  const difficulty=(item,version=2)=>version===2&&item.search?'进阶入门':levels[item.level];
  let storage;
  try{storage=window.localStorage}catch{}
  const {data,warning}=R.read(storage);
  const modeTitle=g=>g.mode==='trail'?X.routes[g.index].title:g.mode==='puzzle'?X.puzzles[g.index].title:titles[g.mode];
  const active=on=>window.ArcadeSolo?.active(on);
  globalThis.window?.ArcadeSolo?.track?.('board',()=>g);
  let g=null, current='home', selected=-1,cursor=-1, review=-1, danger=false;
  let worker,timer,onDismiss, audio, sound=true;
  function notice(msg){for(const el of document.querySelectorAll('.notice'))el.textContent=msg}
  notice(warning);
  function persist(){
    if(!R.write(storage,data))notice('存储不可用，本次进度只在当前页面保留。');
  }
  function store(){R.record(data,g);persist()}
  function tone(kind){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const seq=kind==='win'?[392,494,587,784]:kind==='loss'?[392,330,247]:kind==='check'?[520,695]:kind==='hit'?[202,138]:kind==='pick'?[760]:[345];
      seq.forEach((hz,i)=>{
        const t=audio.currentTime+i*(kind==='hit'?.045:.115);
        for(const [ratio,gain] of [[1,.11],[2.1,.039],[3.74,.018]]){
          const o=audio.createOscillator(),v=audio.createGain();
          o.frequency.setValueAtTime(hz*ratio,t);
          o.frequency.exponentialRampToValueAtTime(hz*ratio*.91,t+.09);
          v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(gain,t+.003);
          v.gain.exponentialRampToValueAtTime(.0001,t+(kind==='win'?.38:.14));
          o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+.4);
        }
      });
    }catch{}
  }
  function soundLabel(){
    $('sound').setAttribute('aria-pressed',String(sound));
    if(!$('sound').ariaLabel)$('sound').textContent=sound?'音效开':'音效关';
  }
  try{sound=storage.getItem('xiangqi.sound')!=='off'}catch{}
  soundLabel();
  $('sound').onclick=()=>{
    sound=!sound;soundLabel();
    try{storage.setItem('xiangqi.sound',sound?'on':'off')}catch{}
    if(sound)tone('pick');
  };
  function element(tag,label,parent=$('content'),cls=''){
    const e=document.createElement(tag);e.textContent=label;e.className=cls;parent.append(e);return e;
  }
  function button(label,fn,cls='',parent){
    const e=element('button',label,parent,cls);e.onclick=fn;return e;
  }
  function dialog(title,dismiss=null){
    onDismiss=dismiss;$('title').textContent=title;$('content').replaceChildren();
    if(!modal.open)modal.showModal();
    $('close').focus();
  }
  function dismiss(){
    const fn=onDismiss;onDismiss=null;modal.close();fn?.();
  }
  $('close').onclick=dismiss;
  modal.addEventListener('cancel',e=>{if(!e.defaultPrevented){e.preventDefault();dismiss()}});
  function help(){
    const playing=current==='playing';
    if(playing)suspend();
    dialog('棋规与操作',playing?run:null);
    $('content').append($('rules').content.cloneNode(true));
    button('知道了',dismiss,'primary');
  }
  $('help').onclick=help;
  function home(){
    uncover();stop();modal.close();active(false);current='home';g=null;review=-1;
    $('table').hidden=true;$('home').hidden=false;
    $('records').textContent=data.wins||data.solved.length||data.path.length||data.tours?
      '人机胜 '+data.wins+'　·　破题 '+data.solved.length+'/7　·　'+(data.path.length&&data.path.length<5?'过关 '+data.path.length+'/5':'通关 '+data.tours):'一局对弈，七道残局，五关山河';
    $('resume').hidden=!data.last;
    window.BoardEntry?.render();
    if(data.last)$('resume').textContent='续弈　'+modeTitle(data.slots[data.last])+'　›';
    window.scrollTo(0,0);
  }
  function resume(mode){begin(X.restore(data.slots[mode]))}
  $('resume').onclick=()=>resume(data.last);
  function confirmNew(mode,fn,cancel){
    if(!data.slots[mode])return fn();
    dialog('另开一局',cancel);
    element('p','将替换「'+modeTitle(data.slots[mode])+'」的未完棋谱。已解题目和已过关卡会保留。');
    button('确认重开',fn,'primary start');button('返回',dismiss);
  }
  function offer(mode){
    const slot=data.slots[mode];
    if(slot)button('续弈 · '+modeTitle(slot)+' · 第 '+(slot.moves.length+1)+' 手',()=>resume(mode),'primary');
  }
  function solo(){
    dialog('人机对弈');
    offer('solo');
    const config={level:1,human:1};
    const describe=['浅算一步，适合练习吃子和基本杀法。','推演多手，会估算交换后的得失。','加深搜索，留神连将与弃子。'];
    function group(label,opts,field,values,change){
      element('p',label);
      const row=element('div','',undefined,'choices');
      opts.forEach((label,i)=>{
        const btn=button(label,()=>{
          config[field]=values[i];for(const child of row.children)child.setAttribute('aria-pressed',String(child===btn));
          change?.();
        },'',row);
        btn.setAttribute('aria-pressed',String(config[field]===values[i]));
      });
    }
    group('电脑棋力',levels,'level',[0,1,2],()=>{sub.textContent=describe[config.level]});
    const sub=element('small',describe[1]);
    group('执子',['执红先行','执黑后行'],'human',[1,-1]);
    button('开始对弈',()=>confirmNew('solo',()=>begin(X.create('solo',0,config.level,config.human)),solo),'primary start');
  }
  $('solo').onclick=solo;
  $('pair').onclick=()=>{
    if(!data.slots.pair)return begin(X.create('pair'));
    dialog('同屏双人');offer('pair');
    button('另开一局',()=>confirmNew('pair',()=>begin(X.create('pair')),$('pair').onclick),'primary start');
  };
  function puzzles(){
    dialog('残局七题');
    element('p','红先，限定步数内将死或困毙黑方。每走一次红子计一步。');
    offer('puzzle');
    X.puzzles.forEach((item,i)=>{
      button((i+1)+'　'+item.title+'　·　'+item.limit+' 步杀'+(data.solved.includes(i)?'　已解':''),
        ()=>confirmNew('puzzle',()=>begin(X.create('puzzle',i)),puzzles),'choice');
    });
  }
  $('puzzle').onclick=puzzles;
  function trail(){
    const round=data.path.length;
    dialog(round===5?'山河五关 · 已通关':'山河五关 · 第 '+(round+1)+' 关');
    if(round)element('p','走过　'+data.path.map(i=>X.routes[i].title.split(' ')[0]).join(' → '));
    if(round===5){
      element('p','五战皆胜。再走一程，试试另一条路。');
      button('重走山河',()=>{data.path=[];persist();trail()},'primary');return;
    }
    element('p','每关二选一，执红取胜后前进。中途离开可续弈，已过关卡会保留。');
    offer('trail');
    for(let i=round*2;i<round*2+2;i++){
      const item=X.routes[i];
      const btn=button(item.title+'　·　'+difficulty(item),()=>confirmNew('trail',()=>begin(X.create('trail',i)),trail),'choice');
      element('small',item.tip,btn);
    }
  }
  $('trail').onclick=trail;
  function begin(game){
    stop();g=game;selected=cursor=review=-1;danger=false;
    $('danger').setAttribute('aria-pressed','false');
    $('table').hidden=false;$('home').hidden=true;
    tone('pick');store();run();window.scrollTo(0,0);
  }
  function run(){
    uncover();modal.close();review=-1;current='playing';active(true);
    draw();schedule();
  }
  function stop(){clearTimeout(timer);worker?.terminate();worker=null}
  function suspend(){stop();current='paused';active(false)}
  function pausePanel(){
    dialog('已暂停',run);
    element('p',modeTitle(g)+'　·　第 '+g.log.length+' 手');
    button('继续对弈',run,'primary');
    const rules=button('棋规与操作',()=>{help();onDismiss=()=>pausePanel().rules.focus()});
    button(sound?'关闭音效':'开启音效',()=>{$('sound').click();pausePanel()});
    const leave=button('返回菜单',()=>confirmLeave(home,()=>pausePanel().leave.focus()));
    return {rules,leave};
  }
  function pause(){
    if(current!=='playing')return;
    suspend();pausePanel();
  }
  $('pause').onclick=pause;
  function uncover(){
    $('curtain').hidden=true;$('table').inert=false;document.querySelector('.top').inert=false;
  }
  function autoPause(){
    if(current!=='playing')return;
    suspend();$('table').inert=true;document.querySelector('.top').inert=true;$('curtain').hidden=false;
  }
  $('continue').onclick=run;$('leave').onclick=()=>confirmLeave(home);
  window.addEventListener('arcade-pause',autoPause);
  window.addEventListener('blur',autoPause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause()});
  function confirmLeave(leave,cancel){
    if(!g||g.result)return leave();
    if(current==='playing'){suspend();cancel=run}
    dialog('离开对局？',cancel);
    element('p',document.querySelector('.notice').textContent
      ?'离开后可能无法恢复这盘棋。':'本局尚未结束，可从象棋菜单续弈。');
    button('取消',dismiss,'primary');
    button('确认离开',leave);
  }
  $('exit').onclick=()=>confirmLeave(home);
  const parentLink=document.querySelector('.top a');
  parentLink.onclick=e=>{
    if(!g||g.result)return;
    e.preventDefault();
    confirmLeave(()=>location.assign(parentLink.href));
  };
  function restart(){begin(X.create(g.mode,g.index,g.level,g.human))}
  $('restart').onclick=()=>{
    suspend();confirmNew(g.mode,restart,run);
  };
  const machine=()=>g.mode!=='pair'&&g.human!==g.side;
  function schedule(){
    stop();if(current!=='playing'||!machine())return;
    const t=performance.now(), snapshot=g;
    function done(m){
      if(g!==snapshot||current!=='playing')return;
      timer=setTimeout(()=>{if(current==='playing'&&g===snapshot)move(m)},Math.max(0,460-performance.now()+t));
    }
    function fallback(){
      if(current==='playing'&&g===snapshot)done(X.respond(g));
    }
    try{
      const w=new Worker('worker.js');worker=w;
      w.onmessage=e=>{if(worker===w){stop();done(e.data)}};
      w.onerror=()=>{if(worker===w){stop();fallback()}};
      w.postMessage(g);
    }catch{stop();fallback()}
  }
  function move(m){
    if(!X.play(g,m))return;
    selected=-1;store();
    const last=g.log.at(-1);
    tone(g.result?(g.result.win===g.human?'win':'loss'):last.check?'check':last.captured?'hit':'move');
    if(g.result){current='finished';active(false);stop();draw();resultPanel()}
    else{draw(true);schedule()}
  }
  function verdict(){
    if(!g.result.win)return '和棋';
    if(g.mode==='pair')return g.result.win===1?'红方胜':'黑方胜';
    if(g.result.win!==g.human)return g.mode==='puzzle'?'未解':'惜败';
    return g.mode==='puzzle'?'破局':g.mode==='trail'&&data.path.length===5?'五关皆胜':'胜局';
  }
  function resultPanel(){
    dialog(verdict(),()=>replay(g.log.length-1));
    element('p',modeTitle(g)+'　·　'+g.result.why+'　·　共 '+(g.log.length-1)+' 手');
    if(g.mode==='puzzle'&&g.result.win===1&&g.index+1<X.puzzles.length)button('下一题',()=>begin(X.create('puzzle',g.index+1)),'primary');
    if(g.mode==='trail')button(g.result.win===1?(data.path.length===5?'查看旅程':'下一关'):'重新选路',()=>{home();trail()},'primary');
    if(g.mode!=='trail'||g.result.win!==1)button('再来一局',restart,g.result.win===g.human?'':'primary');
    button('复盘',()=>replay(0));button('返回菜单',home);
  }

  function replay(n){
    stop();active(false);current='review';review=n;modal.close();selected=cursor=-1;draw();
  }
  $('review').onclick=()=>replay(0);
  $('prev').onclick=()=>replay(Math.max(0,review-1));
  $('next').onclick=()=>replay(Math.min(review+1,g.log.length-1));
  $('seek').oninput=e=>replay(Number(e.target.value));
  $('back').onclick=()=>{if(g.result){current='finished';resultPanel()}else run()};
  $('undo').onclick=()=>{
    if(current!=='playing'||!X.undo(g))return;
    stop();selected=cursor=-1;tone('pick');store();draw();schedule();
  };
  $('danger').onclick=()=>{
    danger=!danger;$('danger').setAttribute('aria-pressed',String(danger));draw();
  };
  $('clue').onclick=()=>{
    if(machine()||current!=='playing')return;
    if(g.mode==='puzzle')$('message').textContent=X.puzzles[g.index].clue;
    else{
      const hint=X.suggest(g);
      selected=X.from(hint);draw();
      $('message').textContent='试试 '+X.notation(g.board,hint)+'，再考虑对手的应招。';
    }
  };
  function ledger(n){
    const log=$('history');log.replaceChildren();
    for(let i=1;i<g.log.length;i+=2){
      const row=element('div','',log,'round');
      element('span',String((i+1)/2),row);
      for(const j of [i,i+1]){
        const v=g.log[j];element('span',v?v.label+(v.check?' +':''):'',row,j===n?'current':'');
      }
    }
    const row=log.children[Math.max(0,Math.ceil(n/2)-1)];
    if(row)log.scrollTop=(Math.ceil(n/2)-1)*row.offsetHeight-log.clientHeight/2;
  }
  const color=s=>s===1?'红':'黑';
  function draw(animate=false){
    const reviewing=current==='review',n=reviewing?review:g.log.length-1;
    const frame=g.log[n],b=frame.board,s=n%2?-1:1;
    const mayPlay=current==='playing'&&!machine();
    const targets=mayPlay&&selected!==-1?X.legal(b,s,selected).map(X.to):[];
    const threats=new Set(danger&&mayPlay?X.legal(b,-s,-1,true).map(X.to):[]);
    B.render(board,{board:b,animate,captured:frame.captured,flip:g.human===-1,selected,targets,threats,cursor,last:frame.m,check:frame.check,turn:s});
    $('match').textContent=modeTitle(g);
    $('caption').textContent=g.mode==='pair'?'同屏轮流 · 红方在下':g.mode==='puzzle'?'红先 · '+X.puzzles[g.index].limit+' 步杀　已走 '+Math.ceil(n/2)+' 步':
      (g.mode==='trail'?'第 '+(Math.floor(g.index/2)+1)+' 关 · ':'')+'执'+color(g.human)+'　对手 · '+
      (g.mode==='trail'?difficulty(X.routes[g.index],g.version):levels[g.level]);
    $('turn').classList.toggle('red',s===1);
    $('turn').textContent=reviewing?'复盘　'+n+' / '+(g.log.length-1)+' 手':g.result?verdict():
      color(s)+'方'+(machine()?'思考中…':'行棋')+(frame.check?'　被将！':'');
    const desc=frame.m?color(-s)+'方 '+frame.label+(frame.captured?'，吃'+X.name(frame.captured):'')+(frame.check?'，将军':''):'开局';
    $('message').textContent=reviewing?desc:!mayPlay?desc:
      selected>=0?targets.length?'绿点可走，红框可吃。再点原子取消。':'该子无合法落点，请改选。':
      frame.check?'必须先解将。可移将、拦截或吃掉将军的子。':
      danger?'叹号标记当前受威胁的己子，共 '+threats.size+' 枚。':
      X.trailNote(g)||(n?desc+'。请选择'+color(s)+'子。':'点选'+color(s)+'子，再点绿点走子或红框吃子。');
    $('pause').hidden=reviewing;
    document.querySelector('.tools').hidden=reviewing;
    $('replay').hidden=!reviewing;
    $('seek').max=g.log.length-1;$('seek').value=n;
    $('prev').disabled=n===0;$('next').disabled=n===g.log.length-1;
    $('review').disabled=g.log.length<2;
    $('clue').disabled=!mayPlay;
    $('undo').disabled=g.log.length<2||g.mode!=='pair'&&g.side===g.human&&g.log.length<3;
    ledger(n);
  }
  function input(i){
    if(current!=='playing'||machine()||i<0||i>=90)return;
    if(selected===i){selected=-1;draw();return}
    if(g.board[i]*g.side>0){selected=i;tone('pick');draw();return}
    if(selected<0){$('message').textContent='请先选择'+color(g.side)+'方的棋子。';return}
    const m=selected*100+i;
    if(!X.legal(g.board,g.side,selected).includes(m)){
      $('message').textContent=X.explain(g.board,selected,i);return;
    }
    move(m);
  }
  board.addEventListener('click',e=>{
    if(current!=='playing')return;
    const r=board.getBoundingClientRect();
    const x=Math.round(((e.clientX-r.left)*900/r.width-66)/96);
    const y=Math.round(((e.clientY-r.top)*1000/r.height-68)/96);
    if(x<0||y<0||x>8||y>9)return;
    cursor=-1;board.focus({preventScroll:true});
    input(g.human===1?y*9+x:89-y*9-x);
  });
  window.addEventListener('keydown',e=>{
    if(current!=='playing'||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||
       e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){
      e.preventDefault();
      if(selected>=0){selected=-1;draw()}else pause();
      return;
    }
    if(machine()||e.target.closest?.('button,a'))return;
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!d&&e.key!=='Enter'&&e.key!==' ')return;
    e.preventDefault();board.focus({preventScroll:true});
    if(cursor<0)cursor=selected>=0?selected:g.board.indexOf(g.side);
    if(!d){if(!e.repeat)input(cursor);return}
    const x=cursor%9+d[0]*g.human,y=Math.floor(cursor/9)+d[1]*g.human;
    if(x>=0&&x<=8&&y>=0&&y<=9)cursor=y*9+x;
    draw();
  });
  window.BoardSolo={
    pending:()=>['solo','puzzle','trail'].some(k=>data.slots[k]),
    resume:()=>resume(data.last!=='pair'&&data.last||['solo','puzzle','trail'].find(k=>data.slots[k])),
    start:({level,side})=>confirmNew('solo',()=>begin(X.create('solo',0,+level,+side)),home),
    puzzle:puzzles,trail
  };
  home();
})();
