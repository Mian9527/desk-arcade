'use strict';
(()=>{
  const E=window.Shogi,$=id=>document.getElementById(id);
  const labels={easy:'初习',normal:'进阶',hard:'高手',local:'同屏',lesson:'诘将棋'};
  const walks=['','向前一步','向前直走任意格','向前两格再向左或右一格，可跳子','前方三格或后方两斜格','前方三格、左右或正后一步','沿斜线走任意格','沿横线或竖线走任意格','周围八格任选一步'];
  for(let i=9;i<=12;i++)walks[i]='已升变，走法同金将';
  walks[14]='斜行任意格，或横竖一步';walks[15]='横竖任意格，或斜行一步';
  function el(tag,text='',cls=''){
    const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;
  }
  function button(text,action,cls=''){
    const n=el('button',text,cls);n.addEventListener('click',action);return n;
  }
  function warn(msg='存储不可用，本页关闭后新进度会丢失'){
    $('warning').hidden=false;$('warning').textContent=msg;
  }
  function read(k){try{return localStorage.getItem('shogi-'+k)}catch{warn();return null}}
  function write(k,v){try{if(v===null)localStorage.removeItem('shogi-'+k);else localStorage.setItem('shogi-'+k,v)}catch{warn()}}
  const raw=read('game');
  let saved=E.Match.restore(raw);
  let archived=E.Match.restore(read('archive'),true),inArchive=false;
  if(raw&&!saved)warn('本机棋谱损坏，已跳过。可开始新对局。');
  let audio,sound=read('sound')!=='off',marks=read('marks')!=='off';
  const stats={wins:0,games:0,solved:[]};
  try{
    const o=JSON.parse(read('stats'));
    if(o&&Number.isSafeInteger(o.games)&&o.games>=0&&Number.isSafeInteger(o.wins)&&o.wins>=0&&o.wins<=o.games){
      stats.games=o.games;stats.wins=o.wins;
    }
    if(Array.isArray(o?.solved))stats.solved=E.lessons.map((_,i)=>i).filter(i=>o.solved.includes(i));
  }catch{}
  globalThis.window?.ArcadeSolo?.track?.('board',()=>game);
  let game=null,phase='menu',selected=null,suggest=null,step=-1,cursor=58,options=[],cancelAction;
  let thinker=null,timer=0,token=0;
  const active=on=>window.ArcadeSolo?.active(on);
  function stop(){
    token++;clearTimeout(timer);thinker?.terminate();thinker=null;
  }
  function phaseTo(name){phase=name;stop();active(name==='play')}
  function tone(type){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const sequence=type==='win'?[392,523,587,784]:type==='loss'?[392,294,262]:type==='check'?[730,1060]:type==='tap'?[610]:[460,967];
      sequence.forEach((pitch,i)=>{
        const short=type==='tap'||type==='move';
        const t=audio.currentTime+(short ? .012:.115)*i,d=short ? .092:.36;
        const wave=audio.createOscillator(),gain=audio.createGain();
        wave.type=short?'triangle':'sine';
        wave.frequency.setValueAtTime(pitch,t);wave.frequency.exponentialRampToValueAtTime(pitch*(short ? .5:.998),t+d);
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.097,t+.002);
        gain.gain.exponentialRampToValueAtTime(.0001,t+d);
        wave.connect(gain);gain.connect(audio.destination);wave.start(t);wave.stop(t+d+.01);
      });
    }catch{}
  }
  function prefs(){
    $('sound').setAttribute('aria-pressed',String(sound));
    if(!$('sound').ariaLabel)$('sound').textContent=sound?'音效开':'音效关';
    $('marks').textContent=marks?'方向开':'方向关';
  }
  $('sound').onclick=()=>{sound=!sound;write('sound',sound?'on':'off');prefs();tone('tap')};
  $('marks').onclick=()=>{marks=!marks;write('marks',marks?'on':'off');prefs();draw()};
  const sheet=$('sheet');
  function close(){
    if(sheet.open){
      if(sheet.matches(':modal'))sheet.close();
      else sheet.removeAttribute('open');
    }
    $('table').inert=false;
    cancelAction=null;
  }
  function modal(title,body,actions,cancel,soft=false){
    close();
    $('heading').textContent=title;
    $('content').replaceChildren(...body.map(t=>typeof t==='string'?el('p',t):t));
    $('actions').replaceChildren(...actions.map(([text,fn,cls])=>button(text,()=>{close();fn()},cls)));
    cancelAction=cancel;
    if(soft){
      $('table').inert=true;sheet.setAttribute('open','');
    }else sheet.showModal();
    sheet.scrollTop=0;
  }
  sheet.addEventListener('cancel',e=>{e.preventDefault();if(cancelAction){const fn=cancelAction;close();fn()}});
  function menu(){
    close();phaseTo('menu');game=null;inArchive=false;
    document.body.classList.remove('play');
    $('home').hidden=false;$('table').hidden=true;
    $('pause').hidden=true;document.querySelector('.brand').hidden=true;
    $('resume').hidden=!saved;
    window.BoardEntry?.render();
    $('archive').hidden=!archived;
    if(saved)$('resume').querySelector('small').textContent=labels[saved.mode]+' · '+saved.moves.length+' 手';
    $('short').classList.toggle('primary',!saved);
    $('short').querySelector('small').textContent='短局 · '+stats.solved.length+' / '+E.lessons.length;
    $('record').textContent=stats.games?'电脑对局　'+stats.games+' 局　'+stats.wins+' 胜':'首次来访，推荐从「银护金」开始';
  }
  function help(lesson=false){
    const was=phase;
    if(was==='play')phaseTo('hold');
    const back=()=>was==='play'?play():was==='menu'?menu():was==='review'?review(step):pauseView();
    const intro=['让对方王将受到攻击且无路可逃，便是将死。先手先行，驹尖指向前方。点己方棋驹，再点目标格。绿点可走，红框可取子。','在「银护金」中，点下方持驹架的金，再点 5 二（上方 5 列、右边二行）。银会保护金，封住王的所有退路。'];
    const more=()=>{
      const list=el('div','','lessontext');
      for(let i=1;i<=8;i++)list.append(el('p',E.titles[i]+'　'+walks[i]));
      list.append(el('p','除桂马外不能越子。棋驹下方小箭头标示可走方向，长线可远行。点方向开关可隐藏。'));
      modal('棋驹走法',[list],[['返回',first],['进阶规则',rules,'primary']],back);
      window.ArcadeSolo?.guide?.('#heading',()=>{close();back()});
    };
    const rules=()=>{
      const details=el('div','','lessontext');
      for(const t of [
        '打入　吃下的驹褪去升变，成为你的持驹。可用一手把它放入空格，当手不升变。步、香不能打在底线，桂不能打在最后两排。',
        '二步与打步诘　同列已有己方未成步，不能再打步。不能靠打步立即将死，但可打步将军，也可移动盘上的步将死。',
        '升变　起点或终点进入敌阵三排即可选择成。步、香到末排及桂到末两排必须成。步香桂银升为と、杏、圭、全，走法同金。马是角加横竖一步，龙是飞加斜行一步。王、金不成。',
        '诘将棋　仅用题面所列棋驹。双方各走一次共两手，先手每步必须将军，无法继续将军即告失败。电脑会尽量拖长或脱逃。',
        '休闲裁决　无合法棋可走即负。盘面、持驹和行棋方相同四次为千日手和棋，单方连续将军造成重复则该方负。满 512 手和棋。',
        '入玉　双王到达各自敌阵且均未受将时，行棋方可申请计点。盘上与手中飞角各 5 点，王不计，其余各 1 点，升变不加点。低于 24 点者负，双方达标则和。电脑达到胜利条件时会主动申请。',
        '快捷操作　方向键移格，回车或空格选定，Esc 取消选择或暂停。复盘时左右键切换。B 打开随手记。'
      ])details.append(el('p',t));
      modal('进阶规则',[details],[['走法',more],['知道了',back,'primary']],back);
      window.ArcadeSolo?.guide?.('#heading',()=>{close();back()});
    };
    const first=()=>{
      modal('新手入门',intro,[['棋驹走法',more],['进阶规则',rules],was==='menu'?['试试第一题',()=>start(new E.Match('lesson',1,0)),'primary']:['返回',back,'primary']],back);
      window.ArcadeSolo?.guide?.('#heading',()=>{close();back()});
    };
    if(lesson===true)first();else if(window.BoardEntry&&window.CabinetChoice.viewport.matches)rules();else first();
  }
  function levelSelect(){
    menu();
    const body=['先手每步都要将军，在限定手数内将死后手。短局不会覆盖完整对局。'];
    for(const limit of [1,3,5]){
      const group=el('div','','levels');body.push(el('h3',limit+' 手诘'),group);
      E.lessons.forEach((t,i)=>{
        if(t.limit!==limit)return;
        const b=button(t.name,()=>start(new E.Match('lesson',1,i)));
        b.setAttribute('aria-label',t.name);
        b.append(el('small',stats.solved.includes(i)?'已解':'第 '+(i+1)+' 题'));group.append(b);
      });
    }
    modal('诘将棋练习',body,[['返回',menu]],menu);
  }
  function setup(){
    let mode='normal',side=1;
    const row=el('div','','options'),seat=el('div','','options'),desc=el('p','','example');
    function update(){
      [...row.children].forEach((b,i)=>b.setAttribute('aria-pressed',E.modes[i]===mode));
      [...seat.children].forEach((b,i)=>{b.disabled=mode==='local';b.setAttribute('aria-pressed',i===0?side===1:side===-1)});
      desc.textContent={easy:'电脑偏爱取子，适合熟悉规则。',normal:'电脑兼顾攻守，留意它的反击。',hard:'电脑会多算几手，尤其擅长连续取子。',local:'两人共用一块棋盘，先手始终在下方。'}[mode];
    }
    E.modes.forEach(m=>row.append(button(labels[m],()=>{mode=m;if(m==='local')side=1;update()})));
    seat.append(button('执先手',()=>{side=1;update()}),button('执后手',()=>{side=-1;update()}));update();
    const body=[el('h3','选择对手'),row,desc,el('h3','你的方位'),seat,'没有计时限制。每手自动保存，可暂停后离开。'];
    const begin=()=>start(new E.Match(mode,side));
    if(saved)body.push(el('p','新开完整对局会替换已有的 '+saved.moves.length+' 手棋谱。','example'));
    modal('完整对局',body,[['返回',menu],[saved?'替换并开局':'开始对局',begin,'primary begin']],menu);
  }
  $('learn').onclick=$('guide').onclick=help;
  $('short').onclick=levelSelect;$('long').onclick=setup;$('resume').onclick=()=>start(saved);
  $('archive').onclick=()=>{inArchive=true;start(archived)};
  function save(){
    if(!game.lesson){saved=game.end?null:game;write('game',game.save())}
  }
  function start(g){
    close();game=g;cursor=g.player===1?58:22;
    $('home').hidden=true;$('table').hidden=false;
    document.body.classList.add('play');
    document.querySelector('.brand').hidden=false;
    $('pause').hidden=false;
    if(inArchive){review(g.moves.length);return}
    save();tone('tap');play();
  }
  function play(){
    close();phaseTo('play');step=-1;selected=suggest=null;
    options=E.legal(game.p);
    draw();
    if(game.computer)compute(false);
  }
  function askLeave(leave){
    const cancel=phase==='pause'?pauseView:phase==='review'?()=>review(step):play;
    const impact=game.lesson?'离开后本题需从头开始。':
      leave===menu?'返回菜单后可继续本局。':'离开当前页面后只能从本机已保存的棋谱继续。';
    phaseTo('hold');
    modal('离开棋局？',[impact],[['取消',cancel],['确认离开',leave]],cancel);
  }
  const parentLink=document.querySelector('header a');
  parentLink.addEventListener('click',e=>{
    if(!game||game.end||inArchive||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    askLeave(()=>location.assign(parentLink.href));
  });
  function pauseView(){
    phaseTo('pause');
    modal('棋局暂停',[game.lesson?game.lesson.name+' · 离开后本题从头开始。':'已走 '+game.moves.length+' 手，返回菜单后可继续。'],
      [['主菜单',()=>askLeave(menu)],['继续对局',play,'primary']],play,true);
  }
  function pause(){
    if(phase==='play'||phase==='promote')pauseView();
  }
  $('pause').onclick=()=>phase==='review'?leaveReview():pause();
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function compute(hint){
    stop();const id=token;
    const task={
      p:game.p,mode:game.lesson?'lesson':hint?'hard':game.mode,
      depth:game.lesson?game.remain:0,history:game.lesson?[]:game.history
    };
    const startAt=performance.now();
    if(hint)$('help').textContent='正在推演，请稍候…';
    const finish=m=>{
      if(id!==token)return;
      thinker?.terminate();thinker=null;
      timer=setTimeout(()=>{
        if(id!==token)return;
        if(!m){$('help').textContent='此路无法在限手内将死，试试悔棋。';return}
        if(m.claim){
          const end=E.impasse(game.p);
          if(!end||end.winner!==game.p.turn)return;
          if(hint)draw('可点「入玉计点」获胜。'+end.reason+'。');
          else{game.end=end;settle()}
          return;
        }
        if(hint){
          selected=m.from;suggest=m;
          draw((game.lesson?'解题提示':'参考着法')+'　'+(m.from>=0?E.square(m.from)+' → ':'')+E.notation(game.p,m));
        }else commit(m);
      },hint?0:Math.max(0,520-(performance.now()-startAt)));
    };
    const fallback=()=>{if(id===token){thinker?.terminate();thinker=null;timer=setTimeout(()=>finish(E.reply(task)),0)}};
    try{
      thinker=new Worker('mind.js');thinker.onmessage=e=>finish(e.data);
      thinker.onerror=e=>{e.preventDefault();fallback()};thinker.postMessage(task);
    }catch{fallback()}
  }
  const sideName=s=>s===1?'先手':'后手';
  const square=i=>game.player===1?i:80-i;
  function visible(){
    return phase==='review'?game.history[step]:game.p;
  }
  function stone(t,enemy=false){
    const n=el('span',E.names[t],'stone'+(enemy?' enemy':'')+(t>8?' promoted':''));
    if(marks){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','-12 -12 24 24');svg.setAttribute('aria-hidden','true');
      for(const [dx,dy,ray] of E.directions[t]){
        const line=document.createElementNS(svg.namespaceURI,'path');
        const n=Math.hypot(dx,dy),x=dx/n,y=dy/n,d=ray||dy===-2?10:7;
        line.setAttribute('d','M0 0L'+x*d+' '+y*d+'m'+(-x*3+y*2)+' '+(-y*3-x*2)+'L'+x*d+' '+y*d+'l'+(-x*3-y*2)+' '+(-y*3+x*2));
        svg.append(line);
      }
      n.append(svg);
    }
    return n;
  }
  function rack(p,s,id){
    const n=$(id),turn=p.turn===s;
    n.classList.toggle('current',turn);
    const who=game.mode==='local'?sideName(s):(game.player===s?'你':'电脑')+' · '+sideName(s);
    const top=el('b',who),hand=el('div','','hand');
    top.append(el('small','持驹'));
    n.replaceChildren(top,hand);
    for(const t of [7,6,5,4,3,2,1]){
      const count=p.h[E.side(s)][t];
      if(!count)continue;
      const b=button('',()=>select(-t),turn&&selected===-t?'selected':'');
      b.disabled=!turn||game.computer||phase!=='play';
      b.setAttribute('aria-label',E.titles[t]+'持驹 '+count+' 枚');
      b.title='打入'+E.titles[t];b.append(stone(t,s!==game.player),el('strong',count));hand.append(b);
    }
    if(!hand.children.length)hand.append(el('em','暂无持驹'));
  }
  function guidance(p){
    if(phase==='review')return (inArchive?game.end.reason+'。':'')+'点棋谱跳转，或用左右键逐手查看。';
    if(game.computer)return '电脑正在思考…';
    if(selected!==null){
      const t=selected<0?-selected:Math.abs(p.b[selected]);
      return E.titles[t]+' · '+walks[t]+'。'+(game.lesson?'只标出能将军的落点。':selected<0?'点空格打入。':'');
    }
    if(E.checked(p))return '王将受攻！请移王、挡住攻线或拿下攻击者。';
    if(game.lesson)return game.lesson.hint;
    if(game.moves.length===0)return '选中己方棋驹，再点绿点移动或点红框取子。';
    return p.h[E.side(p.turn)].some(Boolean)?'轮到你，可走盘上棋驹，也可从持驹架打入。':'驹尖指向前方。攻入敌阵三排，可选择升变。';
  }
  function draw(message){
    const p=visible(),replay=phase==='review',n=replay?step:game.moves.length;
    const last=game.moves[n-1],checked=E.checked(p);
    const dest=new Set(options.filter(m=>m.from===selected&&(!game.lesson||E.checked(E.advance(p,m)))).map(m=>m.to));
    const wasBoard=$('board').contains(document.activeElement);
    const cells=[];
    for(let j=0;j<81;j++){
      const i=square(j),v=p.b[i],t=Math.abs(v);
      const b=button('',()=>clickCell(i));
      b.tabIndex=i===cursor?0:-1;
      if(last&&(last.from===i||last.to===i))b.classList.add('last');
      if(v===p.turn*8&&checked)b.classList.add('danger');
      if(selected===i)b.classList.add('selected');
      if(dest.has(i))b.classList.add('target',v?'take':'empty');
      if(i===suggest?.to)b.classList.add('suggest');
      const info=E.square(i)+' '+(t?sideName(Math.sign(v))+E.titles[t]:'空格');
      b.setAttribute('aria-label',info);b.title=info+(t?' · '+walks[t]:'');
      if(v)b.append(stone(t,Math.sign(v)!==game.player));
      cells.push(b);
    }
    $('board').replaceChildren(...cells);
    if(wasBoard)cells[square(cursor)].focus({preventScroll:true});
    for(const [id,chars] of [['files','987654321'],['ranks','一二三四五六七八九']]){
      const a=chars.split('');if(game.player===-1)a.reverse();
      $(id).replaceChildren(...a.map(v=>el('span',v)));
    }
    rack(p,-game.player,'toprack');rack(p,game.player,'bottomrack');
    $('turn').textContent=(replay?'复盘 · ':game.mode==='local'?'':game.computer?'电脑 · ':'你 · ')+sideName(p.turn)+(checked?' 受将':'行棋');
    $('turn').classList.toggle('check',checked);
    $('mode').textContent=game.lesson?game.lesson.name+' · '+game.lesson.limit+' 手诘':labels[game.mode]+(game.mode==='local'?'对局':'电脑');
    $('help').textContent=message||guidance(p);
    $('count').textContent='第 '+n+' 手'+(game.lesson?' / '+game.lesson.limit:'');
    $('hint').disabled=replay||game.computer;
    $('undo').disabled=replay||game.moves.length<=(game.player===-1?1:0);
    $('review').disabled=replay||!game.moves.length;
    $('finish').hidden=Boolean(game.lesson);$('finish').disabled=Boolean(game.computer);
    $('playactions').hidden=replay;$('replay').hidden=!replay;
    $('claim').hidden=Boolean(game.lesson||game.computer||!E.impasse(p));
    $('pause').textContent=replay?'退出复盘':'暂停';
    $('prev').disabled=n===0;$('next').disabled=n===game.moves.length;
    const entries=[button('开局',()=>review(0))];
    game.moves.forEach((m,i)=>{
      const q=game.history[i];
      const entry=button((i+1)+' '+(q.turn===1?'▲':'△')+' '+E.notation(q,m),()=>review(i+1));
      entry.title=m.from>=0?'从 '+E.square(m.from)+' 出发':'持驹打入';
      entries.push(entry);
    });
    entries[n].className='chosen';
    const log=$('log');log.replaceChildren(...entries);
    log.scrollTop=entries[n].offsetTop-log.offsetTop-log.clientHeight/2;
  }
  function select(i){
    if(phase!=='play'||game.computer)return;
    stop();suggest=null;
    selected=selected===i?null:i;
    tone('tap');
    const available=options.some(m=>m.from===i&&(!game.lesson||E.checked(E.advance(game.p,m))));
    draw(selected!==null&&!available?(game.lesson?'此驹不能将军，请另选一枚。':'此驹现在无合法走法，请另选一枚。'):null);
  }
  function dropError(i){
    const p=game.p,t=-selected;
    if(p.b[i])return '打入必须选择空格。';
    if(E.dead(t,E.row(i,p.turn)))return '此处打入后将无路可走。';
    if(t===1){
      if(p.b.some((v,k)=>v===p.turn&&i%9===k%9))return '二步 · 此列已有己方未成步。';
      if(p.b[i-9*p.turn]===-8*p.turn&&!E.checked(E.advance(p,{from:-1,to:i,up:false}),p.turn)){
        return '禁打步诘 · 不可打步直接将死。';
      }
    }
    return '不能在这里打入，请检查王将安全。';
  }
  function clickCell(i){
    if(phase!=='play'||game.computer)return;
    stop();cursor=i;
    if(game.p.b[i]*game.p.turn>0){select(i);return}
    if(selected===null){$('help').textContent='请先选择己方棋驹或持驹。';return}
    const possible=options.filter(m=>m.from===selected&&m.to===i);
    if(!possible.length){$('help').textContent=selected<0?dropError(i):'这一步不合法，请查看走法及王将是否受攻。';return}
    const moves=game.lesson?possible.filter(m=>E.checked(E.advance(game.p,m))):possible;
    if(!moves.length){$('help').textContent='诘将棋每手都要将军。试着直接攻击对方王将。';return}
    if(moves.length===1){commit(moves[0]);return}
    phaseTo('promote');
    const t=Math.abs(game.p.b[selected]),cancel=()=>play();
    modal('是否升变？',[E.titles[t]+'　'+walks[t],E.titles[t+8]+'　'+walks[t+8]],
      [['取消',cancel],['不成',()=>commit(moves.find(m=>!m.up))],['升变',()=>commit(moves.find(m=>m.up)),'primary']],cancel);
  }
  function commit(m){
    if(!game.play(E.code(m))){
      phaseTo('play');draw('诘将棋每手都要将军。试着直接攻击对方王将。');return;
    }
    save();
    if(game.end){settle();return}
    tone(E.checked(game.p)?'check':'move');play();
  }
  function settle(){
    phaseTo('end');save();
    const won=game.end.winner===game.player;
    if(game.lesson){
      if(won&&!stats.solved.includes(game.index))stats.solved.push(game.index);
    }else{
      archived=game;write('archive',game.save(true));
      if(game.mode!=='local'){stats.games++;if(won)stats.wins++}
    }
    write('stats',JSON.stringify(stats));tone(won?'win':'loss');
    resultView();
  }
  function resultView(){
    phaseTo('end');selected=suggest=null;draw();
    const {winner,reason}=game.end,won=winner===game.player;
    const title=game.lesson?(won?'解题成功':'再想一手'):!winner?'和棋':game.mode==='local'?sideName(winner)+'胜':won?'你赢了':'电脑胜';
    const body=[reason+' · 共 '+game.moves.length+' 手'];
    if(game.lesson&&!won){
      const move=E.legal(game.p,true)[0];
      if(move&&game.p.turn===-1)body.push('例如，对方还能走 '+E.notation(game.p,move)+'。');
      body.push(game.lesson.hint);
    }
    const actions=[['主菜单',menu]];
    if(game.moves.length)actions.push(['复盘',()=>review(game.moves.length)]);
    if(game.lesson){
      actions.push(['选题',levelSelect]);
      if(!won&&game.moves.length>1)actions.push(['退回上手',()=>{game.undo();play()}]);
      if(won&&game.index<E.lessons.length-1)actions.push(['下一题',()=>start(new E.Match('lesson',1,game.index+1)),'primary']);
      else actions.push(['再试一次',restart,'primary']);
    }else actions.push(['再来一局',restart,'primary']);
    modal(title,body,actions,()=>review(game.moves.length));
  }
  function review(n){
    close();phaseTo('review');step=Math.max(0,Math.min(n,game.moves.length));
    selected=suggest=null;draw();
  }
  function leaveReview(){if(inArchive)menu();else if(game.end)resultView();else play()}
  function restart(){start(new E.Match(game.mode,game.player,game.index))}
  function confirmAction(title,description,fn){
    phaseTo('hold');modal(title,[description],[['返回',play],['确认',fn,'primary']],play);
  }
  $('undo').onclick=()=>{if(game.undo())play()};
  $('review').onclick=()=>review(game.moves.length);
  $('back').onclick=leaveReview;
  $('prev').onclick=()=>review(step-1);$('next').onclick=()=>review(step+1);
  $('hint').onclick=()=>compute(true);
  $('reset').onclick=()=>confirmAction('重新开始？','本局棋谱将被清空。',restart);
  $('finish').onclick=()=>confirmAction('确认认输？','本局将在此结束。',()=>{game.end={winner:-game.p.turn,reason:sideName(game.p.turn)+'认输'};settle()});
  $('claim').onclick=()=>{
    const end=E.impasse(game.p);
    if(end)confirmAction('入玉计点？',end.reason+'，确认后立即结算。',()=>{game.end=end;settle()});
  };
  window.addEventListener('keydown',e=>{
    if(phase==='pause'&&e.key==='Escape'&&!e.target.closest?.('#arcade-chat,dialog')&&!document.querySelector('dialog:modal')){play();return}
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true],dialog')||document.querySelector('dialog[open]'))return;
    if(phase==='review'){
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();review(step+(e.key==='ArrowLeft'?-1:1))}
      else if(e.key==='Escape')leaveReview();
      return;
    }
    if(phase!=='play')return;
    if(e.key==='Escape'){if(selected!==null)select(selected);else pause();return}
    if(game.computer)return;
    const moves={ArrowLeft:-1,ArrowRight:1,ArrowUp:-9,ArrowDown:9};
    if(!Object.hasOwn(moves,e.key))return;
    e.preventDefault();
    const i=square(cursor),d=moves[e.key],j=i+d;
    if(j>=0&&j<81&&Math.abs(j%9-i%9)<=1)cursor=square(j);
    const cells=$('board').children;
    cells[i].tabIndex=-1;cells[square(cursor)].tabIndex=0;cells[square(cursor)].focus();
  });
  window.BoardSolo={
    pending:()=>saved&&saved.mode!=='local'&&!saved.end,
    resume:()=>start(saved),short:levelSelect,learn:()=>help(true),
    start:({level,side})=>{
      const begin=()=>start(new E.Match(level,+side));
      if(!saved)return begin();
      modal('另开新局？',['将替换已有的 '+saved.moves.length+' 手棋谱。'],[['取消',menu],['确认开局',begin,'primary']],menu);
    }
  };
  prefs();menu();
})();
