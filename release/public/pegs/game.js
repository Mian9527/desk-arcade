'use strict';
(()=>{
  const E=window.Pegs, $=id=>document.getElementById(id);
  const panel=$('panel'), board=$('board'), storageKey='pegs-v1';
  const coord=E.coord, names=['一','二','三','四','五','六','七','八','九'];
  let today=E.dayKey(),raw;
  const offline=()=>{$('storage').textContent='无法保存，进度仅在本页有效'};
  try{raw=localStorage.getItem(storageKey)}catch{offline()}
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>state);
  let book=E.library(today,raw), state=E.fresh(book.levels.get('classic')),guide;
  let page='home',selected=null,cue=null,cursor=24,notice='',replay=null,timer=null,context,archive=false;
  const cells=new Map();
  function write(){
    try{localStorage.setItem(storageKey,book.serialize())}catch{offline()}
  }
  function save(){
    book.update(state);write();
  }
  function refreshDay(){
    const now=E.dayKey();
    if(today===now)return;
    today=now;book=E.library(today,book.serialize());
  }
  function chime(...notes){
    if(!book.data.sound)return;
    try{
      context??=new AudioContext();
      if(context.state==='suspended')context.resume().catch(()=>{});
      notes.forEach((freq,i)=>{
        const start=context.currentTime+i*.13;
        for(const ratio of [1,2.72]){
          const osc=context.createOscillator(),gain=context.createGain();
          osc.frequency.value=freq*ratio;
          gain.gain.setValueAtTime(.0001,start);
          gain.gain.exponentialRampToValueAtTime(ratio===1?.105:.023,start+.006);
          gain.gain.exponentialRampToValueAtTime(.0001,start+(ratio===1?.4:.12));
          osc.connect(gain).connect(context.destination);osc.start(start);osc.stop(start+.45);
        }
      });
    }catch{}
  }
  function audioLabel(){
    $('sound').setAttribute('aria-pressed',String(book.data.sound));
    $('sound').textContent=book.data.sound?'音效开':'音效关';
  }
  $('sound').onclick=()=>{book.data.sound=!book.data.sound;audioLabel();write();chime(660,880)};
  function activity(){
    window.ArcadeSolo?.active(page==='play'&&!panel.open&&!replay&&!E.status(state).done);
  }
  function show(next){
    page=next;
    document.body.dataset.page=next;
    for(const id of ['home','play','rest'])$(id).hidden=next!==id;
    activity();
  }
  const btn=(label,action,id='',classes='')=>[label,action,id,classes];
  const closeButton=btn('返回','close','','wide');
  function popup(top,title,body,list){
    $('subtitle').textContent=top;$('title').textContent=title;$('copy').textContent=body;
    const buttons=$('buttons');
    buttons.replaceChildren();
    for(const [label,action,id,classes] of list){
      const b=document.createElement('button');
      b.textContent=label;b.dataset.action=action;b.dataset.id=id;b.className=classes;
      b.disabled=!action;buttons.append(b);
    }
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;activity();
  }
  function close(){if(panel.open)panel.close();activity()}
  panel.addEventListener('cancel',e=>{e.preventDefault();close()});
  function rules(){
    stopTimer();if(replay)paint();
    popup('孔 明 棋','玩法',
      '点一颗玉石，再点同一直线上隔一格的空孔。只能横跳或竖跳，跨过的那颗玉石会被取走。落下后可继续跳，也可换子。\n\n只剩一子即胜。留在金色中心 D4、全程不用提示，各多得一星。山行峰径上，跳进虚线灯孔还可多得一星。\n\n字母从左到右 A–G，数字从上到下 1–7。可用方向键和空格操作，Z 撤销，H 提示，Esc 暂停。每局自动保存在本机。',[
      btn('知道了','close','','primary wide')]);
    window.ArcadeSolo?.guide?.('#title');
  }
  $('rules').onclick=rules;
  function label(l){
    if(l.kind==='lesson')return '小局 · '+l.title;
    if(l.kind==='trail')return l.title+' · '+(l.hard?'峰径':'溪径');
    return l.title;
  }
  function summary(id){
    const r=book.record(id);
    if(!r)return '未完成';
    return r.won?(r.home?'归心':'独子')+' · '+r.stars+' 星':'余 '+r.left+' 子';
  }
  function home(){
    stopTimer();replay=null;archive=false;close();refreshDay();
    state=E.fresh(book.levels.get('classic'));clear();
    show('home');build();paint();
    const route=book.route();
    $('progress').textContent=route.open?'已过 '+route.open+' / 9 站':'九站 · 双路线';
    $('day').textContent=today.slice(5).replace('-',' 月 ')+' 日';
    const last=book.load(book.data.last);
    $('last').hidden=!last||E.status(last).done;
    if(last)$('last').textContent='继续上局 · '+label(last.level);
  }
  $('last').onclick=()=>start(book.data.last);
  function lessons(){
    const list=E.lessons.map((name,i)=>{
      const id='lesson-'+i,l=book.levels.get(id),run=book.load(id);
      const note=run&&!E.status(run).done&&run.moves.length?'续玩':book.record(id)?summary(id):(l.path.length+1)+' 子';
      return btn(names[i]+' · '+name+'\n'+note,'start',id,book.record(id)?.won?'visited':'');
    });
    popup('由 浅 入 深','入门小局','自由选局，点亮八局归心纪录。',[...list,closeButton]);
  }
  function trail(){
    const r=book.route();
    const list=E.passes.map((title,i)=>btn(names[i]+' · '+title+'\n'+(r.scores[i]?r.scores[i]+' 星':i===r.open?'选路':'未到'),
      i<=r.open?'fork':'',i,'pass '+(r.scores[i]?'visited':i===r.open?'chosen':'')));
    popup('山 行 长 卷',r.open===9?'九站登顶':'第'+names[r.open]+'站 · '+E.passes[r.open],
      '已得 '+r.total+' / 36 星　·　过关即开下一站\n每站可走两条路，只计较高星数。溪径最多三星，峰径多一盏灯。随时可回头补星。',[...list,closeButton]);
  }
  function fork(i){
    const list=[false,true].map(hard=>{
      const id='trail-'+i+'-'+Number(hard),l=book.levels.get(id),run=book.load(id);
      const note=run&&!E.status(run).done&&run.moves.length?'续玩':summary(id);
      return btn((hard?'峰径':'溪径')+' · '+l.shape.name+' · '+(l.path.length+1)+' 子\n'+
        (hard?'途经 '+coord(l.lamp)+' 点灯':'专心收子')+'　'+note,'start',id,hard?'wide':'primary wide');
    });
    popup('山 行 · 第 '+names[i]+' 站',E.passes[i],'两条路线分别保存，任选一条获胜即可前进。',
      [...list,btn('长卷全图','trail'),btn('返回','close')]);
  }
  function records(){
    const best=[...book.levels.keys()].map(id=>book.record(id)).filter(Boolean);
    const r=book.route();
    popup('本 机 留 印','最佳纪录',
      '小局归心　'+E.lessons.filter((_,i)=>book.record('lesson-'+i)?.home).length+' / 8\n经典全局　'+summary('classic')+
      '\n每日一局　'+summary('daily-'+today)+'\n山行长卷　'+r.open+' / 9 站　'+r.total+' 星\n最长连跳　'+
      Math.max(0,...best.map(b=>b.chain))+' 跳\n\n每局保留最高星终局，同星优先归心，再比余子少、连跳长。每日局按本地日期更换。',
      [...(best.length?[btn('重播最佳棋局','history','','primary wide')]:[]),btn('小局纪录','lessons'),btn('山行纪录','trail'),closeButton]);
  }
  function history(){
    const entries=[];
    for(const [id,level] of book.levels){
      if(book.record(id))entries.push(btn(label(level)+'\n'+summary(id),'watch',id));
    }
    popup('本 机 留 印','棋谱','选择终局回看，当前进度不会改变。',[btn('返回纪录','records','','wide'),...entries]);
  }
  function watch(id){
    archive=true;state=book.recall(id);clear();
    build();show('play');replayStart();
  }
  function build(){
    cells.clear();board.replaceChildren();
    for(const i of state.level.shape.holes){
      const el=document.createElement('button');
      el.style.gridColumn=String(i%7+1);el.style.gridRow=String(Math.floor(i/7)+1);
      el.append(document.createElement('span'));
      el.onclick=()=>pick(i);
      el.onfocus=()=>{cursor=i};
      board.append(el);cells.set(i,el);
    }
  }
  function clear(){selected=null;cue=null;notice=''}
  function start(id,reset=false){
    close();stopTimer();replay=null;archive=false;
    const old=!reset&&book.load(id);
    state=old&&!E.status(old).done?old:E.fresh(book.levels.get(id));
    guide=E.guide(state.level);clear();
    if(state.moves.length){
      const i=state.moves.at(-1).to;
      if(E.available(state).some(j=>j.from===i))selected=i;
    }
    cursor=selected??E.available(state)[0]?.from??24;
    show('play');build();save();paint();
  }
  function description(s){
    if(replay)return '重播 '+state.moves.length+' / '+replay.moves.length+(state.moves.length?'　'+moveText(state.moves.at(-1)):'　初始局面');
    if(s.done)return s.won?(s.home?'一子归心':'只余一子')+'　'+s.stars+' 星':'已无可跳 · 可撤销或重开';
    if(notice)return notice;
    if(cue)return '提示　'+moveText(cue)+'，取走 '+coord(cue.over);
    if(selected!==null){
      const next=E.available(state).filter(j=>j.from===selected);
      const again=state.moves.at(-1)?.to===selected;
      return (again?'可连跳或换子':'已选 '+coord(selected))+' · 点 '+next.map(j=>coord(j.to)).join(' 或 ');
    }
    if(state.level.key==='lesson-0')return '先点左边的玉石 B4，再点金色中心 D4。';
    if(state.level.key==='lesson-1'&&!state.moves.length)return '先让一颗子落到 D3，为上方玉石搭桥。';
    if(state.level.key==='lesson-2'&&!state.moves.length)return '从 B5 往上跳，再用同一颗子向右跳。';
    return '点玉石，再点亮起的空孔。横竖隔一子跳。';
  }
  function moveText(j){return coord(j.from)+' → '+coord(j.to)}
  function paint(){
    const l=state.level,s=E.status(state),can=page==='play'&&!replay&&!s.done;
    const moves=E.available(state);
    for(const [i,el] of cells){
      const filled=E.has(state.board,i),target=moves.some(j=>j.from===selected&&j.to===i);
      const first=can&&l.key==='lesson-0'&&selected===null&&i===22;
      const flags={filled,here:i===24,selected:i===selected,target,cue:first||i===cue?.from||i===cue?.to,
        recent:i===state.moves.at(-1)?.to,lamp:l.lamp===i,lit:s.light};
      el.className='cell '+Object.keys(flags).filter(k=>flags[k]).join(' ');
      if(can&&(flags.cue||target||flags.lamp||flags.selected))el.firstElementChild.dataset.label=coord(i);
      else delete el.firstElementChild.dataset.label;
      el.disabled=!can;el.tabIndex=i===cursor?0:-1;
      el.title=coord(i)+(i===24?' 中心':'')+(flags.lamp?(s.light?' 已点灯':' 灯孔'):'')+(filled?' 玉石':target?' 可落子':' 空孔');
      el.setAttribute('aria-label',el.title);el.setAttribute('aria-pressed',String(i===selected));
    }
    if(page!=='play')return;
    $('mode').textContent=({lesson:'小局 · '+names[l.index],classic:'经典 · 33 孔',daily:l.index,trail:'山行 · 第'+names[l.index]+'站 · '+(l.hard?'峰径':'溪径')})[l.kind];
    $('name').textContent=l.title;
    $('goal').textContent=l.shape.name+'盘 · 留一子，争取归心'+(l.lamp!==null?'　'+coord(l.lamp)+(s.light?' 已点灯':' 落子点灯'):'');
    $('left').textContent=s.left;$('jumps').textContent=state.moves.length;$('chain').textContent=s.chain;
    $('message').textContent=description(s);
    $('undo').disabled=!state.moves.length;$('hint').disabled=s.done;
    $('tools').hidden=$('playlinks').hidden=!!replay;
    $('transport').hidden=!replay;
    $('replay').disabled=!state.moves.length;
    $('choose').hidden=!['lesson','trail'].includes(l.kind);
    $('choose').textContent=l.kind==='lesson'?'选小局':'长卷全图';
    if(replay){
      $('transport').children[0].disabled=!state.moves.length;
      $('transport').children[2].disabled=state.moves.length===replay.moves.length;
      $('transport').children[1].textContent=timer?'停播':'自动';
    }
    activity();
  }
  $('choose').onclick=()=>state.level.kind==='lesson'?lessons():trail();
  function animate(j){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const stone=cells.get(j.to).firstElementChild;
    const x=(j.from%7-j.to%7)*120,y=(Math.floor(j.from/7)-Math.floor(j.to/7))*120;
    stone.animate?.([{transform:'translate('+x+'%,'+y+'%)'},{transform:'translate('+x/2+'%,'+y/2+'%) scale(1.24)'},{transform:'translateY(0)'}],{duration:245,easing:'ease-out'});
  }
  function pick(i){
    if(page!=='play'||replay||panel.open||E.status(state).done)return;
    cursor=i;notice='';
    if(E.has(state.board,i)){
      if(cue?.from!==i)cue=null;
      if(selected===i)selected=null;
      else if(E.available(state).some(j=>j.from===i)){selected=i;chime(523)}
      else{selected=null;notice=coord(i)+' 跳不了，换一颗相邻有子、隔格为空的玉石。'}
    }else if(selected!==null&&E.jump(state,selected,i)){
      clear();
      const s=E.status(state);
      if(E.available(state).some(j=>j.from===i))selected=i;
      save();paint();animate(state.moves.at(-1));
      if(s.done){result();return}
      if(i===state.level.lamp)chime(660,988);
      else chime([392,494,587,784,988][Math.min(4,s.streak)]);
      return;
    }else notice=selected===null?'请先选一颗玉石。':'只能横竖跳过一颗子，落在亮起的空孔。';
    paint();
  }
  function result(){
    const s=E.status(state),l=state.level;
    if(s.won)chime(523,659,784,1047);else chime(392,294);
    const buttons=[];
    if(s.won&&l.kind==='lesson'&&l.index<7)buttons.push(btn('下一小局','start','lesson-'+(l.index+1),'primary wide'));
    if(s.won&&l.kind==='trail')buttons.push(l.index===8?btn('登顶 · 查看长卷','trail','','primary wide'):btn('下一站 · 选路','fork',l.index+1,'primary wide'));
    if(!s.won||!s.home||l.lamp!==null&&!s.light)buttons.push(btn('撤销一步','undo','',s.won?'':'primary wide'));
    buttons.push(btn('再来一局','restart'),btn('重播','replay'),btn('查看棋盘','close'),btn('主菜单','home'));
    popup(label(l),s.home?'一子归心':s.won?'独子成局':'无路可跳',
      '余 '+s.left+' 子　·　最长 '+s.chain+' 连跳　·　提示 '+state.hints+' 次\n'+
      (s.won?'获得 '+s.stars+' 星　'+(s.home?'归心':'偏离中心')+(l.lamp!==null?(s.light?' · 灯已亮':' · 未点灯'):''):'还剩多颗玉石，可撤销后换一条路。')+
      '\n本局最佳　'+summary(l.key),buttons);
  }
  function back(n=1){
    close();clear();
    for(let k=0;k<n;k++)E.undo(state);
    cursor=state.moves.at(-1)?.to??E.available(state)[0]?.from??24;
    save();paint();chime(330);
  }
  function hint(){
    const h=guide(state);
    if(!h)return;
    if(h.back){
      popup('逐 步 提 示','回到有解的局面','本次搜索未找到从这里归心'+(state.level.hard?'并点灯':'')+'的路线。撤回 '+h.back+' 跳后可接上已验证的解。',[btn('撤回并提示','rewind',h.back,'primary'),btn('自己再想想','close')]);
      return;
    }
    clear();cue=h.step;cursor=cue.from;
    if(board.contains(document.activeElement))cells.get(cursor).focus();
    if(state.hints<9999)state.hints++;
    save();paint();chime(660);
  }
  function pause(){
    if(page!=='play')return;
    stopTimer();
    if(!replay&&E.status(state).done)return;
    $('restname').textContent=label(state.level)+' · '+(replay?'重播中':'已跳 '+state.moves.length+' 步');
    show('rest');paint();
  }
  function stopTimer(){clearInterval(timer);timer=null}
  function replayStart(){
    close();replay=state;state=E.fresh(replay.level);clear();paint();auto();
  }
  function advance(){
    const j=replay.moves[state.moves.length];
    if(j){E.jump(state,j.from,j.to);animate(j);chime(523)}
    if(state.moves.length===replay.moves.length)stopTimer();
    paint();
  }
  function auto(){
    if(timer)stopTimer();
    else{
      if(state.moves.length===replay.moves.length)state=E.fresh(replay.level);
      timer=setInterval(advance,920);
    }
    paint();
  }
  function endReplay(){
    if(archive){home();records();return}
    stopTimer();state=replay;replay=null;paint();
  }
  const actions={
    start,home,lessons,trail,records,history,watch,close,fork:id=>fork(Number(id)),
    daily:()=>{refreshDay();start('daily-'+today)},
    undo:()=>back(),hint,rewind:n=>{back(Number(n));hint()},
    reset:()=>popup('重 新 布 子','重开本局？','将清除本局跳步和提示次数，保留最佳纪录。',[btn('重新开始','restart','','primary'),btn('取消','close')]),
    restart:()=>start(state.level.key,true),pause,resume:()=>{show('play');paint()},
    replay:replayStart,auto,prev:()=>{stopTimer();E.undo(state);paint()},
    next:()=>{stopTimer();advance()},end:endReplay
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-action]');
    if(!b||b.disabled)return;
    actions[b.dataset.action]?.(b.dataset.id);
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||panel.open||
      e.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable]'))return;
    if(page==='rest'&&e.key==='Escape'){if(!e.repeat)actions.resume();return}
    if(page!=='play')return;
    if(e.key==='Escape'){if(!e.repeat)(replay?endReplay:pause)();return}
    if(replay)return;
    if(e.code==='KeyZ'||e.code==='KeyH'){
      e.preventDefault();if(!e.repeat)(e.code==='KeyZ'?actions.undo:hint)();return;
    }
    if(E.status(state).done)return;
    const d=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7})[e.key];
    if(d){
      e.preventDefault();
      if(board.contains(document.activeElement)){
        const n=cursor+d;
        if(cells.has(n)&&(Math.abs(d)===7||Math.floor(n/7)===Math.floor(cursor/7)))cursor=n;
      }
      cells.get(cursor)?.focus();paint();
    }else if((e.key===' '||e.key==='Enter')&&!e.target.closest?.('button,a')){
      e.preventDefault();if(!e.repeat)pick(cursor);
    }
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(page==='home'&&!panel.open)home()});
  audioLabel();home();
})();
