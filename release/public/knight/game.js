'use strict';
(()=>{
  const {atlas,quick,Run,openBook,byId,label}=window.Knight;
  const $=id=>document.getElementById(id);
  const board=$('board'), modal=$('panel');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>run);
  let view='home',run,book=atlas,focusAt=0,tip=null,lines=false,screen='',audio;
  let cells=[],finishTimer;
  const logbook=openBook(()=>window.localStorage);
  const {state}=logbook;
  function storage() {
    $('storage').textContent=logbook.warning || '各关进度自动保存在本机';
    $('storage').classList.toggle('warn',!!logbook.warning);
  }
  function save(runToSave) {
    logbook.save(runToSave);
    storage();
  }
  function active(on) {
    if (on) window.ArcadeSolo?.active(true);
    else window.ArcadeSolo?.active(false);
  }
  function sound(notes, length=.095) {
    if (!state.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((frequency,i)=>{
        const at=audio.currentTime+i*length*.78;
        const osc=audio.createOscillator(), volume=audio.createGain();
        osc.type=frequency<200?'square':'triangle';
        osc.frequency.setValueAtTime(frequency,at);
        osc.frequency.exponentialRampToValueAtTime(frequency*.986,at+length);
        volume.gain.setValueAtTime(.0001,at);
        volume.gain.exponentialRampToValueAtTime(frequency<200 ? .026 : .14,at+.009);
        volume.gain.exponentialRampToValueAtTime(.0001,at+length*1.9);
        osc.connect(volume).connect(audio.destination);
        osc.start(at);
        osc.stop(at+length*2);
      });
    } catch { /* Silent play on devices without Web Audio. */ }
  }
  function soundButton() {
    $('sound').textContent=state.sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',String(state.sound));
  }
  $('sound').onclick=()=>{
    state.sound=!state.sound;
    soundButton();save();sound([523,784]);
  };
  const group=m=>m.id.startsWith('q')?quick:atlas;
  const mode=m=>m.closed?'闭合':'开放';
  const marks=n=>'★'.repeat(n)+'☆'.repeat(3-n);
  const completed=list=>list.filter(m=>state.stars[m.id]).length;
  const digits=n=>String(n).padStart(2,'0');
  function show(id) {
    clearTimeout(finishTimer);
    active(false);
    view=id;
    for (const section of ['home','library','play','rest']) $(section).hidden=id!==section;
    window.scrollTo(0,0);
  }
  function home() {
    show('home');
    const last=byId(state.last);
    $('resume').hidden=!last;
    if (last) $('resume').querySelector('small').textContent=last.name+' · 余 '+(last.total-state.runs[last.id].path.length)+' 格';
    $('quick').classList.toggle('hot',!last);
    $('quick').querySelector('small').textContent=quick[state.quick].name+' · '+(state.quick+5)+' 步';
    $('atlas').querySelector('small').textContent='已通关 '+completed(atlas)+' / '+atlas.length;
  }
  function library(list) {
    show('library');book=list;
    const short=list===quick;
    $('collection').textContent=short?'残局 · 五至十二步':'全盘 · 逐格远征';
    $('book').textContent=short?'选择残局':'巡游图册';
    $('switchbook').textContent=short?'巡游图册':'选择残局';
    const earned=list.reduce((n,m)=>n+(state.stars[m.id]||0),0);
    $('score').textContent='已通关 '+completed(list)+' / '+list.length+'　✦　获得 '+earned+' / '+(3*list.length)+' 星';
    $('cards').replaceChildren();
    list.forEach((m,i)=>{
      const card=document.createElement('button');
      const save=state.runs[m.id];
      const name=document.createElement('b'),detail=document.createElement('small');
      const row=document.createElement('span'),flag=document.createElement('em');
      name.textContent=digits(i+1)+'　'+m.name;
      detail.textContent=(short?(m.total-m.fixed)+' 步':m.w+' × '+m.h)+' · '+mode(m)+(m.blocks.length?' · 阻格':'');
      row.textContent=marks(state.stars[m.id]||0);
      if (save) {
        card.className='saved';
        flag.textContent='续 · '+save.path.length+'/'+m.total;
      }
      row.append(flag);
      card.append(name,detail,row);
      card.onclick=()=>start(m);
      $('cards').append(card);
    });
  }
  $('resume').onclick=()=>start(byId(state.last));
  $('quick').onclick=()=>start(quick[state.quick]);
  $('atlas').onclick=()=>library(atlas);
  $('choose').onclick=()=>library(quick);
  $('switchbook').onclick=()=>library(book===quick?atlas:quick);
  $('homebtn').onclick=home;
  $('pick').onclick=()=>library(group(run.map));

  function dialog(type,kicker,title,message,buttons,cancel) {
    active(false);
    screen=type;
    $('kicker').textContent=kicker;
    $('paneltitle').textContent=title;
    if (typeof message==='string') $('body').textContent=message;
    else $('body').replaceChildren(message);
    $('actions').replaceChildren();
    function close(action) {
      screen='';
      modal.close();
      action();
    }
    buttons.forEach(([text,action],i)=>{
      const button=document.createElement('button');
      button.textContent=text;
      if (i===0) button.className='hot';
      button.onclick=()=>close(action);
      $('actions').append(button);
    });
    modal.oncancel=e=>{e.preventDefault();close(cancel)};
    modal.showModal();
    modal.scrollTop=0;
  }
  function playing() {return view==='play' && run.status==='play' && !screen}
  function resume() {
    if (!playing()) return;
    if (document.hidden || !document.hasFocus()) {pause();return}
    active(true);
  }
  function pause() {
    if (!playing()) return;
    $('restname').textContent=run.map.name+' · 还剩 '+run.remaining+' 格';
    show('rest');
  }
  $('continue').onclick=()=>{
    show('play');
    resize();
    resume();
  };
  $('resthome').onclick=home;
  $('help').onclick=()=>{
    if (screen) return;
    const next=playing()?pause:()=>{};
    dialog('help','单人 · 不限时','巡游法则',$('guide').content.cloneNode(true),[['知道了',next]],next);
    window.ArcadeSolo?.guide?.('#paneltitle');
  };
  $('pause').onclick=()=>playing()?pause():finish();
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});

  function resize() {
    if (view!=='play') return;
    const {w,h}=run.map;
    const landscape=matchMedia('(max-height:600px) and (orientation:landscape) and (min-width:610px)').matches;
    const stacked=!landscape && matchMedia('(max-width:820px),(max-aspect-ratio:10/11)').matches;
    const width=document.documentElement.clientWidth;
    const height=window.innerHeight;
    const space=stacked ? Math.min(554,width*.92)-40 :
      landscape ? width*.43-42 : width*.92-$('play').lastElementChild.offsetWidth-Math.max(104,width*.09+20);
    const vertical=stacked ? Math.max(260,height-432) : landscape ? height-116 :
      height-$('storage').offsetHeight-document.querySelector('header').offsetHeight-Math.max(94,width*.06);
    const tile=Math.floor(Math.min(space/w,Math.max(214,vertical)/h,stacked?100:Math.min(174,width*.091),stacked?124:Math.max(80,height*.145)));
    board.style.setProperty('--tile',tile+'px');
  }
  window.addEventListener('resize',resize);
  function makeBoard() {
    const {w,h}=run.map;
    board.replaceChildren();
    cells=[];
    board.style.setProperty('--cols',w);
    function axis(text,x,y) {
      const tag=document.createElement('span');
      tag.className='coord';tag.textContent=text;
      tag.style.left=x;tag.style.top=y;
      tag.setAttribute('aria-hidden','true');
      board.append(tag);
    }
    for (let i=0;i<w*h;i++) {
      const cell=document.createElement('button');
      cell.dataset.pos=i;
      cells.push(cell);
      board.append(cell);
    }
    for (let x=0;x<w;x++) axis(String.fromCharCode(65+x),(x+.5)*100/w+'%','min(-9px, -0.8vw)');
    for (let y=0;y<h;y++) axis(y+1,'min(-9px, -0.8vw)',(y+.5)*100/h+'%');
    resize();
  }
  function track() {
    board.querySelector('svg')?.remove();
    const {w,h}=run.map;
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 '+w*100+' '+h*100);
    svg.setAttribute('aria-hidden','true');
    const x=i=>i%w*100+50, y=i=>Math.floor(i/w)*100+50;
    const route=document.createElementNS(ns,'polyline');
    route.setAttribute('points',(lines?run.path:run.path.slice(-2)).map(i=>x(i)+','+y(i)).join(' '));
    svg.append(route);
    if (tip?.next!==undefined || (run.status==='won' && run.map.closed)) {
      const end=tip?.next ?? run.path[0];
      const line=document.createElementNS(ns,'line');
      for (const [attr,value] of Object.entries({x1:x(run.current),y1:y(run.current),x2:x(end),y2:y(end)})) line.setAttribute(attr,value);
      svg.append(line);
    }
    board.append(svg);
  }
  function message(text,alert=false) {
    $('notice').textContent=text;
    $('notice').classList.toggle('alert',alert);
  }
  function placeFocus(i,focus=false) {
    if (cells[focusAt]) cells[focusAt].tabIndex=-1;
    focusAt=i;
    cells[i].tabIndex=0;
    if (focus) cells[i].focus({preventScroll:true});
  }
  function draw(from) {
    const {map:m,path,current,moves,status}=run;
    const playingNow=status==='play';
    const ports=m.links[path[0]];
    for (let i=0;i<cells.length;i++) {
      const cell=cells[i],step=path.indexOf(i);
      const styles=['cell'];
      if ((i%m.w+Math.floor(i/m.w))%2===0) styles.push('light');
      let desc=label(m,i);
      cell.tabIndex=-1;
      cell.replaceChildren();
      if (step>=0) {
        styles.push('used');
        if (step<m.fixed) styles.push('fixed');
        if (!step) {styles.push('start');desc+=' 起点'}
        if (i===current) {
          styles.push('current');desc+=' 骑士';
          const horse=new Image();
          horse.src='horse.svg';horse.alt='';
          cell.append(horse);
          if (from!=null && !reduced.matches && horse.animate) {
            const side=board.clientWidth/m.w;
            const dx=(from%m.w-i%m.w)*side,dy=(Math.floor(from/m.w)-Math.floor(i/m.w))*side;
            horse.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate('+dx/2+'px,'+(dy/2-side*.36)+'px) scale(1.18)'},{transform:'none'}],{duration:230,easing:'ease-out'});
          }
        } else {
          const n=document.createElement('span');
          n.textContent=step+1;cell.append(n);
        }
        desc+=' 第 '+(step+1)+' 格';
      } else if (m.blocks.includes(i)) {
        styles.push('block');cell.textContent='×';desc+=' 封锁';
      } else {
        if (ports.includes(i)) {styles.push('port');desc+=' 接起点'}
        if (moves.includes(i)) {
          styles.push('legal');
          const exits=m.links[i].filter(j=>!path.includes(j)).length;
          cell.dataset.exits=exits;
          if (!exits && run.remaining>1) styles.push('trap');
          desc+=' 可落子，后续 '+exits+' 条出路';
        }
        if (tip?.next===i) {styles.push('hinted');desc+=' 建议落点'}
      }
      cell.className=styles.join(' ');
      cell.title=desc;cell.setAttribute('aria-label',desc);
    }
    placeFocus(current);
    track();
    $('count').textContent=path.length+' / '+m.total;
    $('remaining').textContent='余 '+run.remaining+' 格';
    $('stars').textContent=marks(run.tips?1:run.undos?2:3);
    $('stars').title='本局可获星数 · 提示 '+run.tips+' 次 · 回退 '+run.undos+' 次';
    $('fill').style.width=path.length*100/m.total+'%';
    $('undo').disabled=!run.canUndo || status==='won';
    $('hint').disabled=!playingNow;
    $('pause').textContent=playingNow?'暂停':'结算';
    $('rewind').hidden=!tip?.back;
    if (playingNow) {
      const left=ports.filter(i=>!path.includes(i)).length;
      if (m.closed && !left) message('与起点相连的格子已用完，无法闭合。回退或点提示找岔路。',true);
      else if (run.remaining===1) message('最后一跳！'+(m.closed?'落在菱形格上闭合。':'终点要避开菱形格。'));
      else if (!run.canUndo) message('点亮圈跳马，横二竖一或竖二横一。'+(m.fixed>1?'深色格已走过。':'不许重访。'));
      else if (m.closed && left===1) message('只剩一格能接回起点，把它留到最后。');
      else message('当前 '+label(m,current)+'，可跳 '+moves.length+' 处。'+(moves.length===1?'这一步只有一个选择。':'先比较各落点还剩几条出路。'));
    } else message(resultText(),status!=='won');
  }
  function update(from) {
    clearTimeout(finishTimer);
    tip=null;
    draw(from);
    save(run);
    if (run.status==='play') resume();
    else {
      active(false);
      if (run.status==='won') sound([392,494,587,784,988,1175],.14);
      else sound([330,247,165],.16);
      finishTimer=setTimeout(()=>{
        if (!document.hidden && !document.querySelector('dialog[open]') && document.activeElement?.id!=='arcade-chat') finish();
      },from==null?0:480);
    }
  }
  function start(m) {
    run=new Run(m,state.runs[m.id]);
    const list=group(m);
    show('play');
    $('number').textContent=(list===quick?'残局':'图册')+' '+digits(list.indexOf(m)+1);
    $('name').textContent=m.name;
    $('goal').textContent=mode(m)+'巡游 · '+(m.closed?'踏遍后能一跳回到起点':'踏遍后不能一跳回到起点');
    $('blocked').hidden=!m.blocks.length;
    makeBoard();
    sound([392,587]);
    update();
  }
  function restart() {
    run.reset();sound([392,587]);update();
  }
  function undo(n=1) {
    const from=run.current;
    if (run.undo(n)) {
      sound([494,392]);update(from);
      message('已回退 '+n+' 步。当前位置 '+label(run.map,run.current)+'。');
    }
  }
  function resultText() {
    if (run.status==='won') return run.map.closed?'首尾恰好相隔一个马步，巡游闭合！':'起点和终点各在一方，开放巡游完成！';
    if (run.status==='wrong') return run.map.closed?'走遍全盘，但终点跳不回起点。改在菱形格收尾。':'走遍全盘，却形成了闭环。开放巡游要在非菱形格收尾。';
    return '还差 '+run.remaining+' 格，已无可走的马步。试试从前一个岔路改道。';
  }
  function finish() {
    clearTimeout(finishTimer);
    if (screen || view!=='play' || run.status==='play') return;
    const m=run.map, list=group(m), won=run.status==='won';
    const next=list[list.indexOf(m)+1];
    const buttons=[];
    if (won && next) buttons.push([list===quick?'下一残局':'下一关',()=>start(next)]);
    if (!won) buttons.push(['回退一步',()=>undo()]);
    buttons.push([won?'再走一次':'重开',restart],['看轨迹',()=>{
      lines=true;
      $('trail').setAttribute('aria-pressed','true');
      track();
    }],['选关',()=>library(list)],['主菜单',home]);
    const caption=won?marks(run.stars)+'　'+m.name:'巡游受阻 · '+m.name;
    const title=won?'巡游完成':run.status==='wrong'?'终点不合要求':'无路可走';
    const tally='提示 '+run.tips+' 次　回退 '+run.undos+' 次';
    dialog('finish',caption,title,resultText()+'\n'+tally+(won?'\n本关最佳 '+marks(state.stars[m.id])+'　已通关 '+completed(list)+' / '+list.length:''),buttons,()=>{});
  }
  function jump(i,keyboard=false) {
    if (!playing()) return;
    const m=run.map,from=run.current;
    if (!run.move(i)) {
      const why=m.blocks.includes(i)?'封锁格不能停留。':run.path.includes(i)?'这里已走过，不可重访。':'马走日，横二竖一或竖二横一。';
      message(why+'请点有亮圈的格子。',true);
      cells[i].classList.remove('bad');
      void cells[i].offsetWidth;
      cells[i].classList.add('bad');
      sound([139],.07);
      return;
    }
    if (run.status==='play') sound([262,330,392,440,523,659,784,880].slice((run.path.length-1)%7,(run.path.length-1)%7+2),.07);
    update(from);
    if (keyboard) placeFocus(i,true);
  }
  function hint() {
    if (!playing()) return;
    tip=run.hint();
    draw();save(run);
    sound([659,988]);
    if (tip.back) {
      message((tip.limited?'暂未搜到解。':'这条路无法达标。')+'回退 '+tip.back+' 步，可接上已验证的路线。',true);
      $('rewind').textContent='回退 '+tip.back+' 步到岔路';
      return;
    }
    const {map:m,current,remaining}=run;
    const {next,exits}=tip;
    const dx=next%m.w-current%m.w,dy=Math.floor(next/m.w)-Math.floor(current/m.w);
    const direction=(dx>0?'右':'左')+Math.abs(dx)+(dy>0?'下':'上')+Math.abs(dy);
    const counts=run.moves.map(i=>m.links[i].filter(j=>!run.path.includes(j)).length);
    let why='此处有 '+exits+' 条出路，已验证能走完全程。';
    if (remaining===1) why=m.closed?'恰好能接回起点。':'避开起点的马步范围。';
    else if (run.moves.length===1) why='这是唯一可走的落点。';
    else if (exits===Math.min(...counts) && exits<Math.max(...counts)) why='这里只有 '+exits+' 条出路，先处理选择少的格子。';
    else if (counts.includes(0)) why='避开没有后续落点的死路。';
    message('走 '+label(m,next)+'（'+direction+'）。'+why);
  }
  board.addEventListener('click',e=>{
    const target=e.target.closest('.cell');
    if (target) jump(Number(target.dataset.pos),e.detail===0);
  });
  $('hint').onclick=hint;
  $('undo').onclick=()=>undo();
  $('rewind').onclick=()=>{if(tip?.back){undo(tip.back);hint()}};
  $('trail').onclick=()=>{
    lines=!lines;
    $('trail').setAttribute('aria-pressed',String(lines));
    track();
  };
  $('restart').onclick=()=>{
    if (!playing() || !run.canUndo) {restart();return}
    dialog('restart','本关进度将重置','重新出发？','其他关卡和最佳星数会保留。',
      [['继续巡游',resume],['确认重开',restart]],resume);
  };
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || screen ||
        e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog,[role=dialog]') ||
        document.querySelector('dialog[open]') || !playing()) return;
    const {w,h}=run.map;
    const x=focusAt%w,y=Math.floor(focusAt/w);
    const arrows={ArrowUp:y>0?-w:0,ArrowDown:y<h-1?w:0,ArrowLeft:x>0?-1:0,ArrowRight:x<w-1?1:0};
    if (Object.hasOwn(arrows,e.key)) {
      e.preventDefault();
      placeFocus(focusAt+arrows[e.key],true);
    } else if (!e.repeat) {
      const action={Escape:pause,KeyH:hint,KeyZ:()=>undo()}[e.code];
      if (action) {e.preventDefault();action()}
    }
  });
  board.addEventListener('focusin',e=>{
    if (e.target.matches('.cell')) placeFocus(Number(e.target.dataset.pos));
  });
  storage();
  soundButton();
  home();
})();
