'use strict';
(() => {
  const E=Oware, $=id=>document.getElementById(id);
  const storeKey='oware.book.v1', levels=['新手','棋手','大师','同屏双人'];
  globalThis.window?.ArcadeSolo?.track?.('board',()=>g);
  let book,level=0,g,view='home',selection=null,hover=null,timer,animating=false,last='',audio;
  const dialog=$('dialog');
  const fastDefault=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw=localStorage.getItem(storeKey);
    book=E.restore(raw);
    if(!raw) book.fast=fastDefault;
    if(book.damaged) {
      $('notice').textContent='已略过受损的存档部分';
      delete book.damaged;
    }
  } catch {book=E.fresh(); fault()}
  function fault() {$('notice').textContent='无法保存到本机，本页关闭后进度可能丢失'}
  function save() {
    try { localStorage.setItem(storeKey,JSON.stringify(book)) } catch {fault()}
  }
  function checkpoint() {
    if(!E.done(g)) book[g.mode]={index:g.index,moves:g.moves.slice()};
    else E.settle(book,g);
    save();
  }
  function setView(next) {
    view=next;
    window.ArcadeSolo?.active(view==='play');
    $('pause').hidden=view!=='play';
    $('guide').hidden=view==='review';
    $('home').hidden=view!=='home';
    $('table').hidden=view==='home';
    $('actions').hidden=view==='review';
    $('replay').hidden=view!=='review';
    document.body.classList.toggle('playing',view!=='home');
  }
  function note(freq,duration=.12,delay=0) {
    if(!book.sound) return;
    try {
      audio??=new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const t=audio.currentTime+delay;
      for(const multiple of [1,2.74]) {
        const o=audio.createOscillator(),v=audio.createGain();
        o.frequency.setValueAtTime(freq*multiple,t);
        o.frequency.exponentialRampToValueAtTime(freq*multiple*.92,t+duration);
        v.gain.setValueAtTime(.001,t);
        v.gain.exponentialRampToValueAtTime(.095/multiple,t+.005);
        v.gain.exponentialRampToValueAtTime(.0001,t+duration);
        o.connect(v).connect(audio.destination);o.start(t);o.stop(t+duration);
      }
    } catch {}
  }
  function button(text,action,kind='') {
    const el=document.createElement('button');
    el.textContent=text;el.className=kind;el.onclick=action;return el;
  }
  let dismiss;
  function popup(title,content,actions,cancel,reading=false) {
    $('heading').textContent=title;
    $('guideClose').hidden=!reading;
    $('details').innerHTML=content;
    $('choices').replaceChildren(...actions.map(([label,fn],i)=>button(label,fn,i?'':'primary')));
    dismiss=cancel;
    if(!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    if(reading) {
      $('details').scrollTop=0;
      $('details').tabIndex=0;
      $('details').focus({preventScroll:true});
    } else {
      $('details').tabIndex=-1;
      $('choices').firstChild?.focus({preventScroll:true});
    }
  }
  $('guideClose').onclick=()=>dismiss?.();
  dialog.oncancel=e=>{e.preventDefault();dismiss?.()};
  const close=()=>dialog.close();
  function stop() {
    clearTimeout(timer);
    animating=false;selection=hover=null;
  }
  function home() {
    stop();close();setView('home');g=null;
    const {phase,total}=E.standings(book.rounds);
    $('resume').hidden=!book.quick;
    if(book.quick) $('resume').textContent='续玩对局 · '+levels[book.quick.index]+' · 第 '+(book.quick.moves.length+1)+' 手';
    $('pass').textContent='已解 '+book.passed.length+' / '+E.lessons.length;
    $('tour').textContent=phase==='champion'?'冠军 · 再出发':phase==='out'?'已完赛 · 再战':book.cup?'续玩 · '+E.stops[book.rounds.length]:book.rounds.length?E.stops[book.rounds.length]+' · '+total+' 分':'四站资格赛 + 决赛';
    $('stats').textContent='快速人机　'+book.stats[0]+' 胜 '+book.stats[1]+' 和 '+book.stats[2]+' 负　 ·　捧杯 '+book.crowns+' 次';
    if(window.BoardEntry)$('home').querySelector('.poster').dispatchEvent(new Event('boardmenu'));
    else soundButton();
  }
  function soundButton(){
    $('sound').setAttribute('aria-pressed',String(book.sound));
    $('sound').textContent=book.sound?'音效 开':'音效 关';
  }
  function rules() {
    const playing=view==='play';
    if(playing) {
      if(E.done(g)) {end();return}
      freeze();
    }
    const back=playing?resume:close;
    popup('播棋入门',`<p>本作采用西非 Oware 的 <strong>Abapa 休闲规则</strong>。两人各管一排，南岸先手。标准局每坑 4 粒，先收满 25 粒胜，双方各 24 粒和棋。种籽颜色只作装饰。</p>
    <p><strong>一　播种</strong>　点己方有子的坑，取出全部种籽，沿南岸向右、北岸向左，每坑放一粒。绕圈时跳过原坑。双方交替，没有额外回合。</p>
    <p><strong>二　连收</strong>　最后一粒落在对岸，令该坑正好有 2 或 3 粒，就收下整坑。再逆着播种路线，连续收取对岸有 2 或 3 粒的坑，遇到其他数量或己岸就停。若会收空对岸，这手照播，一粒也不收。</p>
    <p><strong>三　喂子</strong>　对岸空了必须选能播过河的坑。无法喂子、相同盘面与行棋方第三次出现，或连续 100 手无人收子时，各收己岸余子，比总数。</p>
    <p><strong>看路线</strong>　左上是坑号，下方是粒数。绿标显示播入数，橙圈表示能收，金点为落点。点选后再点同坑或按播种按钮。键盘 1–6 从左到右选坑，回车确认，Esc 暂停。切出自动暂停。</p>
    <p>人机对局悔棋退回上次由你决定的那一手。结算后只可复盘。三种模式分别自动保存未完对局，存档仅在本机。</p>`,
      playing?[['返回对局',back]]:[['试试第一题',()=>request('lesson',0,close)],['知道了',close]],back,true);
  }
  function lessons() {
    popup('残局练习','<p class="center">执南岸，在限定的己方手数内赢棋。可查看提示。</p><div id="list" class="grid"></div>',
      book.lesson?[['续玩第 '+(book.lesson.index+1)+' 题',()=>loadSlot('lesson')],['返回',close]]:[['返回',close]],close);
    E.lessons.forEach(([name,,limit],i)=>{
      const el=button((i+1)+'　'+name,()=>request('lesson',i,lessons));
      el.innerHTML+='<small>'+limit+' 手内胜'+(book.passed.includes(i)?'　已解':'')+'</small>';
      $('list').append(el);
    });
  }
  function newCup() {
    book.rounds=[];
    delete book.cup;
    save();home();cup();
  }
  function cup(reselect=false) {
    const k=book.rounds.length,{total,phase}=E.standings(book.rounds);
    const finished=phase==='champion'||phase==='out';
    const route=E.stops.map((s,i)=>'<span>'+s+'<small>'+(i<k?['负','和','胜'][1+book.rounds[i][1]]:i===k&&!finished?'<b>本站</b>':'·')+'</small></span>').join('');
    const tally='<div class="route center">'+route+'</div><p class="center">资格积分　<strong>'+total+' / 5</strong>　 ·　历届冠军 '+book.crowns+' 次</p>';
    if(finished) {
      popup(phase==='champion'?'捧起日轮杯':'旅程结束',tally+'<p class="center">'+(phase==='champion'?'五站走完，金杯归你！':k===4?'积分未满 5 分，本届止步资格赛。':'决赛惜败，下一届再会。')+'</p>',
        [['新一届杯赛',newCup],['回主菜单',home]],home);
      return;
    }
    const final=k===4;
    const desc=final?'决赛胜者捧杯，和棋重赛。选一位对手争冠。':'走过四站，累计 5 分晋级决赛。每站选一条路线，开局由标准局预先播成，你执南岸先走。';
    const unreachable=total+3*(4-k)<5;
    const advice=unreachable?'本届已无法晋级。你可以打完第四站，也可以直接参加下一届。':
      k===3 && total===2?'还差 3 分，只有战胜'+E.opponents[7][0]+'才能晋级。':'';
    const content=tally+'<p>'+desc+'</p>'+(advice?'<p><strong>'+advice+'</strong></p>':'');
    const actions=[];
    if(unreachable) actions.push(['新一届杯赛',()=>popup('结束本届杯赛？',
      '<p>将清除本届积分和未完的杯赛对局，保留历届冠军次数。</p>',
      [['继续本届',()=>cup()],['确认重新参赛',newCup]],cup)]);
    actions.push(['回主菜单',home]);
    if(book.cup && !reselect) {
      if(!book.cup.moves.length) actions.unshift(['改选对手',()=>cup(true)]);
      actions.unshift(['续玩杯赛',()=>loadSlot('cup')]);
      popup('续战 · '+E.stops[k],content+'<p class="center">对阵'+E.opponents[book.cup.index][0]+'　已走 '+book.cup.moves.length+' 手</p>',
        actions,home);
      return;
    }
    popup('日轮杯 · '+E.stops[k],content+'<div class="grid" id="paths"></div><small>点选棋盘即开赛。途中可悔棋或重开本站，结果计入积分后不能撤回。</small>',actions,home);
    for(const j of [0,1]) {
      const i=k*2+j,[name,style,d]=E.opponents[i];
      const el=button(name+' · '+levels[d],()=>start(E.game('cup',i)));
      el.innerHTML+='<small>'+({guard:'守住薄坑',store:'囤子绕盘',rush:'前沿抢攻'})[style]+'</small><div class="mini"></div><strong>'+(final?'决赛':j?'胜 3 · 和 0':'胜 2 · 和 1')+'</strong>';
      $('paths').append(el);
      decorate(el.querySelector('.mini'),E.game('cup',i).state.p,true);
    }
  }
  function request(mode,index,back) {
    const go=()=>start(E.game(mode,index));
    if(!book[mode]||!book[mode].moves.length) {go();return}
    popup('另开新局？','<p>这会替换本模式未完成的对局，其他模式的进度保留。</p>',
      [['续玩原局',()=>loadSlot(mode)],['另开新局',go],['取消',back]],back);
  }
  function loadSlot(mode) {
    const {index,moves}=book[mode];
    const match=E.game(mode,index,moves.slice(0,-1));
    const previous=moves.length?describe(E.advance(match,moves.at(-1))):'';
    start(match,previous);
  }
  function start(match,previous='') {
    stop();g=match;last=previous;checkpoint();note(420);resume();
  }
  function resume() {
    close();setView('play');refresh();schedule();
  }
  function freeze() {
    stop();setView('pause');refresh();
  }
  function pause() {
    if(view!=='play') return;
    freeze();
    const show=()=>{
      if(E.done(g)) {end();return}
      popup('棋局暂停','<p class="center">已走 '+g.moves.length+' 手　 ·　进度保留</p>',[['继续对局',resume],['主菜单',()=>askLeave(home,show)]],resume);
    };
    const memo=document.querySelector('dialog[open]:not(#dialog)');
    if(memo) memo.addEventListener('close',show,{once:true});
    else show();
  }
  function askLeave(leave,cancel=resume) {
    if(view==='play') freeze();
    popup('离开当前对局？','<p class="center">对局尚未结束。离开后可从本机存档续玩，未能保存的进度会丢失。</p>',
      [['取消',cancel],['确认离开',leave]],cancel);
  }
  $('parentLink').onclick=e=>{
    if(!g||E.done(g)||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    askLeave(()=>location.assign($('parentLink').href),view==='review'?close:resume);
  };
  function askRestart() {
    if(view!=='play')return;
    if(E.done(g)) {end();return}
    freeze();
    popup('从头再来？','<p class="center">本局从原开局重新开始，之前的手顺将清除。</p>',[['继续对局',resume],['确认重开',()=>start(E.game(g.mode,g.index))]],resume);
  }


  const number=i=>i<6?i+1:12-i;
  const label=i=>(i<6?'南 ':'北 ')+number(i);
  const x=i=>150+(number(i)-1)*180,y=i=>i<6?354:146;
  function seeds(i,count) {
    let markup='';
    for(let j=0;j<count;j++) {
      const angle=count<=4?j*2*Math.PI/count+.68:2.4*j+i*.6;
      const radius=count===1?0:count<=4?26:36*Math.sqrt(j/(count-1));
      const w=count<=4?38:count<=7?32:count<=10?27:Math.min(23,86/Math.sqrt(count));
      const left=(50-w/2+Math.cos(angle)*radius).toFixed(1);
      const top=(48-w/2+Math.sin(angle)*radius).toFixed(1);
      markup+='<i class="c'+((i*3+j*2)%5)+'" style="width:'+w+'%;left:'+left+'%;top:'+top+'%;transform:rotate('+((j*47+i*27)%100-50)+'deg)"></i>';
    }
    return markup;
  }
  function place(el,i) {
    el.className='pit';
    el.style.left=x(i)/12+'%';
    el.style.top=y(i)/5.36+'%';
  }
  function decorate(root,p,mini=false) {
    p.forEach((count,i)=>{
      const slot=document.createElement('div');
      place(slot,i);
      slot.innerHTML=mini?'<b>'+count+'</b>':seeds(i,count);
      root.append(slot);
    });
  }
  const pits=Array.from({length:12},(_,i)=>{
    const el=button('',()=>pick(i));
    place(el,i);
    el.addEventListener('pointerenter',e=>{
      if(e.pointerType==='mouse' && selection===null && human() && !el.disabled) {hover=i;preview()}
    });
    el.addEventListener('pointerleave',()=>{
      if(hover===i) {hover=null;if(human())preview()}
    });
    $('board').append(el);
    return el;
  });
  const path=document.createElementNS('http://www.w3.org/2000/svg','svg');
  path.id='path';
  path.setAttribute('viewBox','0 0 1200 536');
  path.setAttribute('aria-hidden','true');
  $('board').append(path);
  function human() {
    return view==='play' && !animating && !E.done(g) && !E.machine(g);
  }
  function name(side) {
    if(!side) return g.mode==='quick'&&g.index===3?'南岸':'南岸 · 你';
    if(g.mode==='quick') return g.index===3?'北岸':'北岸 · '+levels[g.index];
    return '北岸 · '+(g.mode==='lesson'?'守局者':E.opponents[g.index][0]);
  }
  function banks(s) {
    for(const side of [0,1]) {
      const el=$(side?'north':'south'),score=s.score[side];
      el.classList.toggle('active',s.turn===side&&!s.end);
      el.innerHTML='<b>'+name(side)+'</b><span>'+(side?'← 向左':'向右 →')+'</span><i><em style="width:'+Math.min(score*4,100)+'%"></em></i><strong>'+score+'</strong><span>/ 25</span>';
    }
  }
  function render(s,index=-1) {
    const legal=human()?E.legal(s):[];
    banks(s);
    pits.forEach((el,i)=>{
      const count=s.p[i];
      el.disabled=!legal.includes(i);
      el.className=i===index?'pit last':'pit';
      el.setAttribute('aria-pressed','false');
      if(el.dataset.count!==String(count)) {
        el.dataset.count=String(count);
        el.innerHTML=seeds(i,count)+'<small>'+number(i)+'</small><b>'+count+'</b>';
      } else el.querySelector('em')?.remove();
      el.setAttribute('aria-label',label(i)+'，'+count+' 粒'+(el.disabled?'':'，可播种'));
    });
    path.replaceChildren();
  }
  function subtitle() {
    if(g.mode==='cup') return '日轮杯 · '+E.stops[g.index>>1];
    if(g.mode==='lesson') return E.lessons[g.index][0]+' · 剩 '+Math.max(0,E.lessons[g.index][2]-Math.ceil(g.moves.length/2))+' 手';
    return g.index===3?'同屏双人':'非洲播棋 · '+levels[g.index];
  }
  function refresh() {
    render(g.state);
    $('hint').disabled=false;
    $('mode').textContent=subtitle();
    $('turn').textContent=E.done(g)?'本局结束':'第 '+(g.moves.length+1)+' 手 · '+(g.state.turn?'北':'南')+'岸';
    $('hint').hidden=g.mode!=='lesson'||!human();
    $('undo').disabled=!g.moves.length||E.done(g);
    $('review').disabled=!g.moves.length;
    $('menu').textContent='主菜单';
    $('speed').textContent=book.fast?'动画 关':'动画 开';
    $('commit').disabled=true;
    $('commit').textContent='确认播种';
    if(human()) preview();
    else $('message').textContent=E.machine(g)?(last?last+'　':'')+'对方思考中…':last;
  }
  function describe(m) {
    const tail=m.route.at(-1);
    return label(m.from)+' → '+label(tail)+'　'+(m.spare?'全吃留种，本手不收':m.gain?(m.take.length>1?'连收':'收下')+' '+m.gain+' 粒':m.route.length+' 粒，未收子');
  }
  function sweepText(s) {
    return s.sweep?'余子各归己岸，南 +'+s.sweep[0]+'，北 +'+s.sweep[1]:'';
  }
  function trace(m) {
    // Bend around the count badges at both ends and arc over a skipped pit.
    let from=m.from,d='M'+x(from)+' '+y(from);
    for(const to of m.route) {
      if(x(from)===x(to)) {
        const edge=to===6?1190:10;
        d+=' C'+edge+' '+y(from)+' '+edge+' '+y(to)+' ';
      } else if(y(from)===y(to)&&Math.abs(x(from)-x(to))>180) {
        d+=' Q'+((x(from)+x(to))/2)+' '+(y(from)-190)+' ';
      } else d+=' L';
      d+=x(to)+' '+y(to);
      from=to;
    }
    path.innerHTML='<path d="'+d+'"/><circle cx="'+x(from)+'" cy="'+y(from)+'" r="13"/>';
  }
  function preview() {
    const i=selection??hover;
    const s=g.state;
    const m=i===null?null:E.play(s,i);
    const amounts=Array(12).fill(0);
    if(m) for(const t of m.route) amounts[t]++;
    pits.forEach((el,j)=>{
      el.querySelector('em')?.remove();
      el.className='pit';
      el.setAttribute('aria-pressed',String(j===selection));
      if(j===i) el.classList.add('selected');
      if(amounts[j]) {
        el.classList.add(m.take.includes(j)?'harvest':'target');
        const badge=document.createElement('em');
        badge.textContent='+'+amounts[j];
        el.append(badge);
      }
    });
    $('commit').disabled=selection===null;
    $('commit').textContent=selection===null?'确认播种':'播种 '+number(i)+' 号';
    if(m) {
      trace(m);
      $('message').textContent=describe(m)+(m.route.length>11?' · 绕圈跳过原坑':'')+
        (m.state.sweep?' · '+sweepText(m.state):'');
    } else {
      path.replaceChildren();
      const feed=!E.row(s.p,1-s.turn);
      $('message').textContent=feed?'对岸已空，必须选能播过河的坑。':last||
        (g.mode==='lesson'?'在限定手数内获胜。点选金圈坑查看路线。':'点金圈坑或按 1–6 预览，再点同坑或按回车播种。');
    }
  }
  function pick(i,previewOnly=false) {
    if(!human())return;
    if(!E.legal(g.state).includes(i)) {
      if(pits.includes(document.activeElement)) document.activeElement.blur();
      selection=hover=null;preview();
      $('message').textContent=label(i)+(g.state.p[i]?' 播不到对岸，请选能喂子的金圈坑。':' 是空坑，请选有种籽的金圈坑。');
      return;
    }
    if(selection===i && !previewOnly) {commit();return}
    selection=i;hover=null;note(340+number(i)*34);preview();
    if(previewOnly) pits[i].focus({preventScroll:true});
  }
  function commit() {
    if(human() && selection!==null) move(selection);
  }
  function schedule() {
    if(view==='play'&&E.machine(g)) timer=setTimeout(()=>move(E.reply(g)),book.fast?280:590);
  }
  function move(i) {
    stop();
    const before=g.state;
    const m=E.advance(g,i);
    checkpoint();
    last=describe(m);
    animating=true;
    $('undo').disabled=$('review').disabled=$('hint').disabled=true;
    if(E.done(g)) $('menu').textContent='查看结果';
    $('speed').textContent='动画 开';
    $('commit').disabled=false;
    $('commit').textContent='跳过动画';
    $('message').textContent=last;
    let step=0;
    const frame={...before,p:before.p.slice()};
    frame.p[i]=0;
    function tick() {
      if(step===m.route.length) {
        if(m.gain) {
          for(const t of m.take) pits[t].classList.add('harvest');
          note(640);note(855,.2,.07);
        }
        timer=setTimeout(land,m.gain?340:125);
        return;
      }
      const j=m.route[step++];
      frame.p[j]++;
      render(frame,j);
      note(255+(step%12)*28);
      timer=setTimeout(tick,Math.max(49,Math.min(142,1190/m.route.length)));
    }
    if(book.fast) {note(m.gain?715:380);land()}
    else {render(frame,i);timer=setTimeout(tick,100)}
  }
  function land() {
    stop();
    if(E.done(g)) {end();return}
    refresh();schedule();
  }
  function undo() {
    if(view!=='play'||animating||E.done(g)||!g.moves.length)return;
    stop();g=E.undo(g);last='已退回上一次选坑。';checkpoint();refresh();
  }
  function end() {
    stop();setView('end');refresh();
    const r=E.outcome(g.state),lesson=g.mode==='lesson',win=r===1&&!!g.state.end;
    const title=lesson?(win?'解题成功':'再想一手'):r===0?'平分秋色':g.mode==='quick'&&g.index===3?(win?'南岸获胜':'北岸获胜'):(win?'你赢了':'对手获胜');
    let info='<div class="medal">'+g.state.score.join('　∶　')+'</div><p class="center">南岸　 ·　北岸</p><p class="center">'+(g.state.end||'已用完限定手数')+'　 ·　共 '+g.moves.length+' 手</p>';
    if(g.state.sweep) info+='<p class="center">'+sweepText(g.state)+'</p>';
    const again=()=>start(E.game(g.mode,g.index));
    const actions=[];
    if(g.mode==='cup') {
      const {total,phase}=E.standings(book.rounds);
      info+='<p class="center"><strong>'+(g.index<8?'本场 +'+E.points(g.index,r)+' 分　 ·　累计 '+total+' 分':r===0?'决赛和棋，下场重赛':win?'你是本届日轮杯冠军！':'决赛惜败')+'</strong></p>';
      actions.push([phase==='out'||phase==='champion'?'查看赛果':'继续杯赛',()=>{home();cup()}]);
    } else if(lesson) {
      if(win&&g.index<E.lessons.length-1) actions.push(['下一题',()=>start(E.game('lesson',g.index+1))]);
      actions.push(['再试本题',again],['选题',()=>{home();lessons()}]);
    } else actions.push(['再来一局',again]);
    actions.push(['复盘',review],['主菜单',home]);
    popup(title,info,actions,home);
    note(392);note(win?523:349,.24,.12);note(win?784:294,.32,.26);
  }


  let frames;
  function review() {
    if(animating||!g.moves.length)return;
    stop();close();setView('review');
    frames=[{state:E.game(g.mode,g.index).state}];
    for(const i of g.moves) frames.push(E.play(frames.at(-1).state,i));
    $('slider').max=g.moves.length;
    showFrame(g.moves.length);
  }
  function showFrame(n) {
    const j=Math.max(0,Math.min(g.moves.length,n)),m=frames[j];
    $('slider').value=j;
    $('prev').disabled=j===0;
    $('next').disabled=j===g.moves.length;
    $('turn').textContent='复盘　'+j+' / '+g.moves.length;
    $('mode').textContent='非洲播棋';
    $('hint').hidden=true;
    render(m.state);
    if(j) {
      trace(m);
      pits[m.from].classList.add('selected');
      pits[m.route.at(-1)].classList.add('target');
      for(const i of m.take) pits[i].classList.add('harvest');
    }
    $('report').textContent=j?[describe(m),m.state.end,sweepText(m.state)].filter(Boolean).join(' · '):'开局　 ·　拖动滑块查看每一手';
  }
  function back() {
    frames=null;
    if(E.done(g)) end(); else resume();
  }
  function changeSound() {
    book.sound=!book.sound;
    soundButton();
    save();note(524);
  }
  document.querySelectorAll('[data-level]').forEach(el=>el.onclick=()=>{
    level=Number(el.dataset.level);
    document.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(el===b)));
    note(320+level*52);
  });
  $('quick').onclick=()=>request('quick',level,close);
  $('resume').onclick=()=>loadSlot('quick');
  $('cup').onclick=()=>cup();
  $('lessons').onclick=lessons;
  $('sound').onclick=changeSound;
  $('guide').onclick=rules;
  $('pause').onclick=pause;
  $('menu').onclick=()=>E.done(g)?end():askLeave(home);
  $('undo').onclick=undo;
  $('commit').onclick=()=>animating?land():commit();
  $('speed').onclick=()=>{
    book.fast=!book.fast;save();
    if(animating) land(); else refresh();
  };
  $('hint').onclick=()=>{
    if(!human()) return;
    const i=E.hint(g);
    freeze();
    if(i===null) {
      popup('解题提示','<p>从这里出发，对方可以挡住你，剩余手数不足以保证获胜。试试换一种走法。</p>',
        [['悔棋再想',()=>{resume();undo()}],['返回棋局',resume]],resume);
      return;
    }
    const m=E.play(g.state,i);
    const clue=!g.moves.length?E.lessons[g.index][1]:m.gain?
      '数到'+label(m.route.at(-1))+'，这一手可以收下 '+m.gain+' 粒。':
      '这一手先不收子。试着从'+label(i)+'出发，给下一手留出机会。';
    popup('解题提示','<p>'+clue+'</p>',[['返回棋局',resume],['预览推荐走法',()=>{resume();pick(i,true)}]],resume);
  };
  $('restart').onclick=askRestart;
  $('review').onclick=review;
  $('prev').onclick=()=>showFrame(+$('slider').value-1);
  $('next').onclick=()=>showFrame(+$('slider').value+1);
  $('slider').oninput=()=>showFrame(+$('slider').value);
  $('back').onclick=back;
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.metaKey||e.ctrlKey||e.altKey||
        e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true],dialog')||
        document.querySelector('dialog[open]'))return;
    if(view==='review' && e.key==='Escape') {e.preventDefault();back();return}
    if(view!=='play')return;
    if(e.key==='Escape') {e.preventDefault();pause()}
    else if(/^[1-6]$/.test(e.key)) {
      e.preventDefault();
      pick(g.state.turn?12-Number(e.key):Number(e.key)-1,true);
    } else if(e.key==='Enter'&&selection!==null&&
      (e.target===pits[selection] || e.target===document.body || e.target===window)) {
      e.preventDefault();commit();
    }
  });
  for(const evt of ['arcade-pause','blur']) window.addEventListener(evt,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  decorate($('display'),[4,5,3,4,3,5,4,3,5,4,4,4]);
  window.BoardSolo={
    pending:()=>book.quick?.index<3,resume:()=>loadSlot('quick'),
    start:v=>request('quick',+v.level,close),lessons,cup:()=>cup(),
    setSound:on=>{book.sound=on;soundButton()}
  };
  home();
})();
