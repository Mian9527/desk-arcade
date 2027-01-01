'use strict';
((E,AI)=>{
  const $=id=>document.getElementById(id);
  const add=(root,tag,label='',cls='')=>{
    const el=document.createElement(tag);
    el.textContent=label;el.className=cls;root.append(el);return el;
  };
  function button(root,label,action,cls=''){
    const b=add(root,'button',label,cls);
    b.addEventListener('click',action);
    return b;
  }
  const set=(id,txt)=>{$(id).textContent=txt};
  const side=p=>p>0?'红方':'蓝方', name=p=>E.names[Math.abs(p)];
  const modes={cpu:'人机对战',pair:'同屏轮流'}, levels={1:'初探',2:'猎手',3:'兽王'};
  const tables=Object.fromEntries(Object.entries(E.presets).map(([k,v])=>[k,v.title]));
  const details={
    quick:'先吃三兽或攻穴即胜。60 手到限比猎分，同分和棋。',
    classic:'攻穴或吃光对方即胜。200 手到限和棋。',
    league:'打满五局，红蓝轮流先行。每局用完整规则，按总积分排名，同分比总猎分。'
  };
  const pref={format:'quick',mode:'cpu',level:2,table:'taipei',flags:[]};
  const slots={}, sheet=$('sheet');
  globalThis.window?.ArcadeSolo?.track?.('board',()=>g);
  let t,g,playing=false,timer,selected=-1,suggest=-1,sound=true,audio,focusCell=48;
  const cpu=()=>t.config.mode==='cpu' && g.side===-1;
  const describe=r=>[
    r.dog?'狗强于狼':'狼强于狗',r.mutual?'鼠象互吃':'鼠吃象，象怕鼠',
    r.swim?'鼠狗游水':'仅鼠游水',r.limit?'狮纵跳、虎双向跳':'狮虎纵横跳',
    r.leap?'豹可横跳':'',r.equal?'狮虎同级':'',r.wild?'双方都怕陷阱':'只怕敌阱',r.lock?'无路判负':'无路和棋'
  ].filter(Boolean).join(' · ');
  const label=c=>tables[c.table]+' · '+(c.mode==='cpu'?'电脑 '+levels[c.level]:modes.pair);
  function warn(msg){$('warning').hidden=false;set('warning',msg)}
  function read(key){
    try{return localStorage.getItem('douqi.'+key)}catch{warn('本地存储不可读，进度仅在本页保留。')}
  }
  function write(key,data){
    try{localStorage.setItem('douqi.'+key,data)}catch{warn('存档写入失败，请保留当前页面。')}
  }
  function persist(){slots[g.format]=t;write(g.format,E.save(t))}
  function beep(notes){
    if(!sound) return;
    try {
      audio??=new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((freq,i)=>{
        const tone=audio.createOscillator(),amp=audio.createGain(),time=audio.currentTime+.084*i;
        tone.type='triangle';tone.frequency.value=freq;
        amp.gain.setValueAtTime(.001,time);amp.gain.exponentialRampToValueAtTime(.12,time+.009);
        amp.gain.exponentialRampToValueAtTime(.001,time+.23);
        tone.connect(amp).connect(audio.destination);tone.start(time);tone.stop(time+.24);
      });
    }catch{}
  }
  sound=read('sound')!=='off';
  function showSound(){set('sound',sound?'音效开':'音效关')}
  showSound();
  $('sound').onclick=()=>{sound=!sound;showSound();write('sound',sound?'on':'off');beep([440,660])};
  for(const format of Object.keys(E.formats)){
    const data=read(format);
    if(data!=null) try{
      const saved=E.load(data);
      if(saved.config.format!==format) throw Error();
      slots[format]=saved;
    }catch{warn(E.formats[format]+'存档损坏，已跳过。可重新开局。')}
  }
  const tabs={mode:modes,level:levels,table:tables,format:E.formats};
  for(const [id,choices] of Object.entries(tabs)){
    for(const [value,title] of Object.entries(choices)){
      const b=button($(id),title,()=>{
        pref[id]=id==='level'?Number(value):value;
        settings();beep([392]);
      });
      b.value=value;
    }
  }
  for(const [k,title] of Object.entries(E.options)){
    const line=add($('extras'),'label'),box=add(line,'input');
    box.type='checkbox';box.value=k;line.append(title);
    box.onchange=()=>{
      pref.flags=Array.from($('extras').querySelectorAll(':checked'),e=>e.value);
      settings();
    };
  }
  function settings(){
    for(const id of Object.keys(tabs)) for(const b of $(id).children) b.setAttribute('aria-pressed',String(pref[id])===b.value);
    $('level').hidden=pref.mode==='pair';
    $('extras').hidden=pref.table!=='mix';
    set('rules',describe(E.rules(pref.table,pref.flags)));
    set('detail',details[pref.format]);
  }
  function activity(on){
    clearTimeout(timer);playing=on;
    window.ArcadeSolo?.active(on);
  }
  function home(){
    activity(false);t=g=null;
    $('home').hidden=false;$('arena').hidden=true;$('veil').hidden=true;
    $('saves').replaceChildren();
    for(const saved of Object.values(slots)){
      const last=E.current(saved),row=add($('saves'),'div','','save');
      const text=add(row,'div',E.formats[last.format]+' · 第 '+saved.games.length+' 局 · '+last.log.length+' 手');
      add(text,'small',label(saved.config));
      button(row,last.result?'查看结算':'继续对局',()=>enter(saved));
    }
    settings();window.scrollTo(0,0);
  }
  function modal(title,lines,actions){
    set('title',title);$('body').replaceChildren();$('actions').replaceChildren();
    for(const [head,txt] of lines){
      const p=add($('body'),'p');add(p,'strong',head+'　');p.append(txt);
    }
    for(const [i,[txt,fn]] of actions.entries()) button($('actions'),txt,()=>{
      sheet.close();fn?.();
    },i===0?'gold':'');
    sheet.showModal();sheet.scrollTop=0;
  }
  function enter(match){
    t=match;g=E.current(t);
    for(const el of $('arena').children) el.inert=false;
    $('home').hidden=true;$('arena').hidden=false;
    selected=suggest=-1;persist();window.scrollTo(0,0);
    if(g.result){activity(false);$('veil').hidden=true;render();settle()}
    else resume();
  }
  $('start').onclick=()=>{
    const launch=()=>{beep([330,440,660]);enter(E.series(pref))};
    if(slots[pref.format]) modal('另开一桌？',[['原进度','将替换「'+E.formats[pref.format]+'」的本地记录。其他赛制不受影响。']],[['确认开局',launch],['取消']]);
    else launch();
  };
  function pause(){
    if(!playing) return;
    activity(false);$('veil').hidden=false;
    set('paused',side(g.side)+'待行 · 已走 '+g.log.length+' 手');
    for(const el of $('arena').children) if(el!==$('veil')) el.inert=true;
  }
  function resume(){
    for(const el of $('arena').children) el.inert=false;
    $('veil').hidden=true;activity(true);render();schedule();
    if(document.hidden) pause();
  }
  function restart(){
    pause();
    modal('本局重开？',[['重新布阵','本局棋谱将清空，已结算的前几局保留。']],[['重开',()=>{E.rewind(t);enter(t)}],['取消']]);
  }
  function confirmLeave(exit){
    if(!g||g.result)return exit();
    pause();
    modal('离开当前对局？',[['尚未结束','将离开棋盘。若本地存档写入失败，关闭页面会丢失进度。']],
      [['取消'],['确认离开',exit]]);
  }
  $('back').onclick=$('leave').onclick=()=>confirmLeave(home);
  $('parentLink').onclick=e=>{
    if(!g||g.result)return;
    e.preventDefault();
    confirmLeave(()=>location.assign($('parentLink').href));
  };
  $('restart').onclick=$('again').onclick=restart;
  $('resume').onclick=resume;
  $('pause').onclick=()=>g.result?settle():pause();
  for(const evt of ['blur','arcade-pause','pagehide']) window.addEventListener(evt,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  $('help').onclick=()=>{
    pause();
    const r=g?.r||E.rules(pref.table,pref.flags),f=g?.format||pref.format;
    const ranks=[8,7,6,5,4,3,2,1].sort((a,b)=>E.rank(b,r)-E.rank(a,r));
    modal('双河谷行棋册',[
      ['目标','两方各八兽，红在下，首局红先。人机固定执红。每手点己兽，再点绿点走一步或红圈吃子。进对方的「穴」立即胜，不能进自家穴。'],
      [tables[t?.config.table||pref.table],describe(r)],
      ['强弱',ranks.map(a=>name(a)+E.rank(a,r)).join(' · ')+'。横竖一步，大吃小、同级互吃，陆上鼠克象。'],
      ['渡河','跳河须沿直线跃至对岸第一格，途中有任一方水兽就被挡。落点照常吃子。水陆不能互吃，水中可互吃。'],
      ['陷阱','受困时等级为零，任何敌兽都能吃它。可空走脱困或进穴，不能吃出。'],
      [E.formats[f],details[f]+(f==='league'?details.classic:'')+' 同一方待行的相同局面出现三次即和。'],
      ['家庭计分','胜 3 分、和各 1 分、负 0 分。猎分为所吃动物原等级之和，按所选棋桌计算。联赛双分相同则并列。'],
      ['键鼠','方向键移动焦点，回车或空格落子，H 提示，Esc 暂停。人机悔棋退回自己上一次出手前。'],
      ['桌规说明','台北教学、莱顿选例取材自公开教学与研究资料。水乡、自由桌规为自定组合。陷阱出击限制、水陆边界、限手和计分按本厅约定。']
    ],[['知道了']]);
    window.ArcadeSolo?.guide?.('#title');
  };

  for(const id of ['files','ranks']){
    const chars=$(id).textContent;set(id,'');
    for(const ch of chars) add($(id),'span',ch);
  }
  const cells=Array.from({length:63},(_,i)=>{
    const b=button($('board'),'',()=>tap(i),'cell');
    b.onfocus=()=>{cells[focusCell].tabIndex=-1;focusCell=i;b.tabIndex=0};
    return b;
  });
  function draw(){
    const moves=E.legal(g),last=g.log.at(-1);
    cells.forEach((b,i)=>{
      const p=g.board[i],water=E.river(i),trap=E.trap(i),den=i===3||i===59;
      const snared=E.caught(p,i,g.r),rank=snared?0:E.rank(p,g.r);
      const dest=moves.find(m=>m.from===selected&&m.to===i);
      const c=['cell'];
      if(water)c.push('river');
      if(trap)c.push('trap');
      if(den)c.push('den',i===3?'north':'south');
      if(i===selected)c.push('selected');
      if(i===suggest)c.push('suggest');
      if(last?.from===i&&!dest)c.push('origin');
      if(last?.to===i)c.push('recent');
      if(dest)c.push('dest',p?'hit':'free');
      if(!cpu() && moves.some(m=>m.from===i))c.push('can');
      b.className=c.join(' ');b.tabIndex=i===focusCell?0:-1;
      const info=E.coord(i)+(water?' 河流':trap?' '+side(trap)+'陷阱':den?' '+side(i-30)+'兽穴':'')+
        (p?' '+side(p)+name(p)+' '+rank+'级':'')+(dest?' 可'+(dest.jump?'跳河':'')+(p?'吃':'走'):'');
      b.setAttribute('aria-label',info);b.title=info;b.replaceChildren();
      if(p){
        const piece=add(b,'span','','piece '+(p<0?'north':'south')+(snared?' snared':''));
        add(piece,'b',name(p));add(piece,'i',rank);
      }
    });
  }
  const moveText=m=>name(m.p)+' '+E.coord(m.from)+(m.jump?' ⇢ ':' → ')+E.coord(m.to)+(m.q?' 吃'+name(m.q):'');
  function render(){
    draw();
    const c=t.config,total=E.totals(t);
    set('type',label(c));set('contest',E.formats[g.format]+(g.format==='league'?' '+t.games.length+'/5':''));
    set('brief',describe(g.r));set('score','');
    for(const s of [1,-1]){
      const a=E.tally(g.board,s,g.r),points=s===1?total.red:total.blue;
      const row=add($('score'),'div','','scoreline '+(s===1?'red':'blue'));
      const box=add(row,'div');
      add(box,'b',side(s)+(c.mode==='cpu'?(s===1?' · 你':' · 电脑'):''));
      const taken=g.log.filter(m=>m.p*s>0&&m.q).map(m=>name(m.q)).join('');
      add(box,'div','已吃 '+(taken||'—')+' · '+a.points+' 猎分','captures');
      add(row,'strong',points.score+' 分');
    }
    set('turn','');
    add($('turn'),'span',g.result?'终局':side(g.side)+(cpu()?'思考中…':'走棋'),g.side>0?'redtext':'bluetext');
    const count=s=>E.tally(g.board,s,g.r).count;
    add($('turn'),'small',g.format==='quick'?'三猎 · 红 '+count(1)+'  蓝 '+count(-1):'攻穴或全歼'+(g.format==='league'?' · 第 '+t.games.length+' 局':''));
    add($('turn'),'small',g.log.length+' / '+E.cap(g.format)+' 手');
    set('cue',g.result?g.result.reason:cpu()?'等待蓝方落子…':'选一只'+side(g.side)+'动物，攻入对面兽穴');
    const last=g.log.at(-1);
    set('last',last?side(last.p)+' · '+moveText(last):'红在下，蓝在上。'+side(g.side)+'先行。');
    set('remaining','余 '+(E.cap(g.format)-g.log.length)+' 手');
    set('log','');
    g.log.forEach((m,i)=>{
      const row=add($('log'),'li','','logline');
      add(row,'span',(i+1)+' '+side(m.p),m.p>0?'redtext':'bluetext');
      add(row,'span',moveText(m));
    });
    $('log').scrollTop=$('log').scrollHeight;
    $('undo').disabled=!!g.result||!g.log.some(m=>c.mode==='pair'||m.p>0);
    $('hint').disabled=!!g.result||cpu();$('restart').disabled=!!g.result;
    set('pause',g.result?'结算':'暂停');
  }
  function tap(i){
    if(!playing||cpu()||sheet.open)return;
    const moves=E.legal(g);
    const move=moves.find(m=>m.from===selected && m.to===i);
    if(move){act(move);return}
    if(g.board[i]*g.side>0){
      selected=selected===i?-1:i;suggest=-1;
      const list=moves.filter(m=>m.from===selected);
      const tip=list.map(m=>E.coord(m.to)+(m.jump?'跳':'')+(m.q?'吃'+name(m.q):'')).join('　');
      set('cue',selected<0?'已取消选择':name(g.board[i])+' · '+(tip||'暂无合法落点，换一只试试'));
      draw();beep([520]);return;
    }
    set('cue',selected<0?'请先选择'+side(g.side)+'动物':i===E.den(g.side)?'不能进入自己的兽穴':
      E.river(i)!==E.river(selected)&&g.board[i]?'水陆之间不能互吃':
      E.caught(g.board[selected],selected,g.r)&&g.board[i]?'落陷时不能吃子，可空走脱困':
      '这步走不了，请选绿点或红圈。跳河途中不能有兽。');
    beep([146]);
  }
  function act(m){
    if(!playing||!E.play(g,m.from,m.to))return;
    selected=suggest=-1;persist();render();
    const target=cells[m.to].firstElementChild;
    if(target?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const box=cells[m.from].getBoundingClientRect(),to=cells[m.to].getBoundingClientRect();
      target.style.zIndex=6;
      target.animate([{transform:'translate('+(box.left-to.left)+'px,'+(box.top-to.top)+'px)'},
        {transform:'translate('+((box.left-to.left)/2)+'px,'+((box.top-to.top)/2-(m.jump?35:5))+'px) scale('+(m.jump?1.35:1.08)+')'},
        {transform:'translateY(-.028em)'}],{duration:m.jump?360:195,easing:'ease-out'});
    }
    beep(g.result?[392,494,587,784]:m.q?[247,165]:m.jump?[330,494,660]:[294]);
    if(g.result){activity(false);settle()}else schedule();
  }
  function schedule(){
    clearTimeout(timer);
    if(playing && cpu()) timer=setTimeout(()=>{
      if(playing&&!document.hidden&&cpu()) act(AI.choose(g,t.config.level));
    },550);
  }
  function hint(){
    if(!playing||cpu())return;
    const m=AI.choose(g,3);
    selected=m.from;suggest=m.to;draw();
    set('cue','建议 '+moveText(m)+(m.to===E.den(-g.side)?' · 攻穴！':m.jump?' · 跳河':''));
    beep([494,587]);
  }
  $('hint').onclick=hint;
  $('undo').onclick=()=>{
    if(!playing)return;
    const index=g.log.findLastIndex(m=>t.config.mode==='pair'||m.p>0);
    if(index<0)return;
    clearTimeout(timer);g=E.rewind(t,index);selected=suggest=-1;persist();render();beep([330,262]);
  };
  function settle(){
    const res=g.result,total=E.totals(t),league=g.format==='league',next=league&&t.games.length<5;
    const win=w=>w?side(w)+'胜':'和棋';
    const lines=[['第 '+t.games.length+' 局',res.reason+' · '+g.log.length+' 手']];
    for(const [s,a] of [[1,res.red],[-1,res.blue]]) lines.push([side(s),'吃 '+a.count+' 兽 · '+a.points+' 猎分 · 本局 +'+a.score+' 分']);
    if(league){
      lines.push(['联赛','红蓝积分 '+total.red.score+' 比 '+total.blue.score+'，猎分 '+total.red.points+' 比 '+total.blue.points]);
      lines.push(['战绩',t.games.map(x=>win(x.result.who)).join(' / ')]);
      if(!next) lines.push(['五局总评',total.who?side(total.who)+'夺冠':'并列冠军']);
    }
    lines.push(['计分','胜 3、和 1、负 0。猎分按吃掉的原等级累计。'+(league?'积分相同再比猎分。':'')]);
    modal(win(res.who),lines,[[next?'下一局':league?'再赛五局':'再来一局',()=>{
      if(next){E.advance(t);enter(t)}else enter(E.series(t.config));
    }],['查看棋盘'],['返回菜单',home]]);
  }
  window.addEventListener('keydown',e=>{
    if(!playing||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]')||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
    if(e.key==='Escape'){pause();return}
    if(e.code==='KeyH'&&!e.repeat){hint();return}
    const step={ArrowUp:-7,ArrowDown:7,ArrowLeft:-1,ArrowRight:1}[e.key];
    if(!step||e.target!==document.body&&!e.target.closest?.('#board'))return;
    e.preventDefault();
    const j=focusCell+step;
    if(cells[j]&&Math.abs(j%7-focusCell%7)<=1) cells[j].focus();
  });
  home();
})(Douqi,DouqiMind);
