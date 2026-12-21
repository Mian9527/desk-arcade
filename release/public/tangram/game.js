'use strict';
(()=>{
  const T=Tangram, $=id=>document.getElementById(id);
  const field=$('field'),modal=$('modal'),key='tangram.book.v1';
  let book=T.fresh();
  try{book=T.restore(localStorage.getItem(key));}catch{$('storage').hidden=false;}
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(book));$('storage').hidden=true;}
    catch{$('storage').hidden=false;}
  }
  let ctx;
  function tone(notes,duration=.22){
    if(!book.sound)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended')ctx.resume();
      notes.forEach((note,i)=>{
        const start=ctx.currentTime+i*.086;
        for(const [ratio,vol] of [[1,.075],[2.01,.014],[3.96,.006]]){
          const wave=ctx.createOscillator(),amp=ctx.createGain();
          wave.frequency.value=note*ratio;
          amp.gain.setValueAtTime(.0001,start);
          amp.gain.exponentialRampToValueAtTime(vol,start+.008);
          amp.gain.exponentialRampToValueAtTime(.0001,start+duration);
          wave.connect(amp).connect(ctx.destination);wave.start(start);wave.stop(start+duration+.02);
        }
      });
    }catch{}
  }
  const colors=[['#ff8c68','#cf382d'],['#66b9de','#22628c'],['#ffe587','#ec9f28'],['#83e5c2','#239c90'],['#be9dd7','#7e589d'],['#ffb15f','#ec642a'],['#c6df71','#7ea33b']];
  const motifs=[
    '<path d="M0 34Q17 0 34 34M6 34Q17 11 28 34M12 34Q17 23 22 34"/>',
    '<path d="m0 12 17-9 17 9M0 22l17-9 17 9M0 32l17-9 17 9"/>',
    '<path d="M0 0 34 34M0 34 34 0M17 0v34M0 17h34"/><circle cx="17" cy="17" r="6"/>',
    '<path d="m17 0 17 17-17 17L0 17Z"/><circle cx="17" cy="17" r="8"/>',
    '<path d="M0 0Q34 0 34 34 0 34 0 0M0 34Q0 0 34 0 34 34 0 34"/>',
    '<circle cx="17" cy="17" r="12"/><circle cx="17" cy="17" r="8"/><circle cx="17" cy="17" r="4"/>',
    '<path d="M0 0 17 9 34 0M17 9v25M0 17l17 9 17-9M0 0v34"/>'
  ];
  $('defs').innerHTML=colors.map(([a,b],i)=>`
    <linearGradient id="paint${i}" x1=".25" x2=".85" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <pattern id="print${i}" patternUnits="userSpaceOnUse" width="34" height="34" patternTransform="rotate(${i*11})"><g fill="none" stroke="#fff3c8" stroke-width="1.4">${motifs[i]}</g></pattern>`).join('');
  const pt=v=>v.map(n=>+(n*100).toFixed(4)).join(',');
  const path=p=>'M'+p.map(pt).join('L')+'Z';
  function miniature(polys,color=false){
    const {x,y,w,h}=T.bounds(polys.flat());
    return `<svg viewBox="${pt([x-.2,y-.2])} ${pt([w+.4,h+.4])}" aria-hidden="true">${color?
      polys.map((p,i)=>`<path d="${path(p)}" fill="${colors[i][1]}" stroke="#fff5df" stroke-width="2"/>`).join(''):
      `<path d="${polys.map(path).join('')}" fill="#215150"/>`}</svg>`;
  }
  const pad=n=>String(n).padStart(2,'0');
  const clock=ms=>pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60);
  const label={quick:'快速一局',route:'连续图册',single:'自选关卡',studio:'自由创作',custom:'我的作品'};
  const title=(mode,i)=>mode==='studio'?'空白画纸':mode==='custom'?'作品 '+pad(i+1):T.catalog[i][0];
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>game);
  let screen='home',albumMode,game,selected,drag,guide,live=false,dialogType,then=0,continueMode;
  let frame,answer,limitX,limitY,selectedFromTray=false;
  function sync(){
    if(!live)return;
    const now=performance.now();
    game.ms+=now-then;then=now;
    $('timer').textContent=clock(game.ms);
  }
  function backup(){
    sync();T.saveSlot(book,game);persist();
  }
  function activate(on){
    if(live===on)return;
    sync();live=on;then=performance.now();window.ArcadeSolo?.active(on);
  }
  function closeDialog(){
    modal.close();dialogType=null;
  }
  function display(id){
    closeDialog();activate(false);screen=id;
    for(const page of ['home','album','play'])$(page).hidden=id!==page;
    $('pause').hidden=id!=='play';
    window.scrollTo(0,0);
  }
  function home(){
    display('home');
    game=null;
    $('rnote').textContent=Object.keys(book.records).filter(k=>k.startsWith('route-')).length+' / 20　已收集　→';
    $('qnote').textContent=book.slots.quick?'接着拼　→':book.records.quick?'最快 '+clock(book.records.quick.ms)+'　→':'晨光小屋 · 余三片　→';
    continueMode=book.last&&book.last!=='quick'&&book.slots[book.last]?book.last:null;
    $('recent').hidden=!continueMode;
    if(continueMode)$('recent').textContent='继续'+label[continueMode]+' · '+title(continueMode,book.slots[continueMode].index)+'　→';
  }
  function button(action,text,style=''){
    return `<button data-act="${action}" class="${style}">${text}</button>`;
  }
  function album(mode){
    display('album');game=null;albumMode=mode;
    const route=mode==='route',studio=mode==='studio';
    $('albumtitle').textContent=label[mode];
    continueMode=book.slots[mode]?mode:studio&&book.slots.custom?'custom':null;
    $('continue').hidden=!continueMode;
    if(continueMode)$('continue').textContent='继续 · '+title(continueMode,book.slots[continueMode].index);
    function card(i,info){
      const m=studio?'custom':mode,locked=route&&!T.allowed(book,i);
      const solved=book.records[T.stamp(m,i)];
      const reward=route&&i%5!==4?T.names[T.gifts[i%5]]:'';
      const earned=reward&&info.earned.slice(0,2).includes(i%5);
      const sub=earned?'带入 '+reward:locked?'等待解锁':reward&&info.earned.length<2?'可得 '+reward:
        solved?(solved.clean?'独立完成 · ':'最快 ')+clock(solved.ms):route&&i%5===4?'章末挑战':'待拼';
      const p=studio?book.gallery[i]:T.plan(i,route);
      return `<button data-level="${i}" class="${solved?'sealed':''}" ${locked?'disabled':''}>${miniature(T.polygons(p),studio||!!solved)}
        <strong>${studio?'':pad(i+1)+' '}${title(m,i)}</strong><small>${sub}</small></button>`;
    }
    let content='';
    if(studio){
      content='<p>在空白桌面上拼出相连的七片纸，收进作品集，就能把它变成新题。作品仅保存在本机。</p><div class="line">'+
        button('newstudio','新建作品','ink')+button('erase','移除末幅')+'</div><h3>作品集　'+book.gallery.length+' / 8</h3>'+
        (book.gallery.length?'<div class="cards">'+book.gallery.map((_,i)=>card(i)).join('')+'</div>':'<p>还没有作品，试着从一双耳朵开始。</p>');
    }else{
      content=route?'<p>每章先选四题中的两题。最先完成的两题各送一块底片，自动铺在章末挑战中。拼好章末就能翻页，也可以回来集齐全部剪影。</p>':
        '<p>任选一幅，独立完成可留下无提示纪录。每题都从七张散片开始。</p>';
      T.chapters.forEach((name,ch)=>{
        const info=T.routeInfo(book,ch);
        content+='<h3>'+pad(ch+1)+'　'+name+'</h3>';
        if(route)content+='<p>'+(info.open?T.rules[ch]+'　·　'+(info.done?'已过章':info.earned.length>=2?'章末已开启':'还需 '+(2-info.earned.length)+' 幅开启章末'):'完成上一章的章末挑战后开启')+'</p>';
        if(!route||info.open)content+='<div class="cards">'+Array.from({length:5},(_,j)=>card(ch*5+j,info)).join('')+'</div>';
      });
    }
    $('pages').innerHTML=content;
    const erase=document.querySelector('[data-act="erase"]');
    if(erase)erase.disabled=!book.gallery.length;
  }
  function openDialog(type,heading,body,buttons){
    dialogType=type;
    $('paper').innerHTML='<h2 id="modaltitle">'+heading+'</h2>'+body+'<div class="line">'+buttons+'</div>';
    if(!modal.open)modal.showModal();
  }
  const backButton=()=>button('close',game?'继续拼图':'知道了','ink');
  function pause(help=false){
    if(live){
      if(frame){cancelAnimationFrame(frame);frame=0;}
      drag=null;backup();activate(false);paint();
    }
    if(help)openDialog('help','怎么玩',
      '<p>把七块纸片铺满金线内的剪影。可以共边、接角，不能重叠或超出轮廓。拼法不限，计时只作记录。</p>'+
      '<p>拖片入桌，或点纸片盒再点落点。选中后每次旋转 45°，紫色平行四边形还能翻面。双击桌上的纸片可右转，取下可分离压住的纸片。</p>'+
      '<p>靠近顶点或边线时自动吸附。一步提示会描出一块参考位置，可以手动摆放或请系统放入。已有摆法与提示冲突时，先移开挡住的纸片。</p>'+
      '<p>键盘 1–7 选片，方向键移动，Shift 微调，回车吸附，Q / E 旋转，F 翻面，Z / Y 撤销或重做，H 提示，Esc 暂停。</p>',backButton());
    else if(game)openDialog('pause','歇一歇','<p>'+title(game.mode,game.index)+'　·　'+game.moves+' 步　·　'+clock(game.ms)+'</p><p>'+($('storage').hidden?'当前拼法已保存在本机。':'本页关闭后进度可能丢失。')+'</p>',backButton()+button('home','主菜单'));
    if(help)window.ArcadeSolo?.guide?.('#modaltitle');
  }
  function close(){
    if(dialogType==='win'){return leave();}
    closeDialog();
    if(game){activate(true);paint();}
  }
  function leave(){
    const mode=game?.mode, index=game?.index;
    if(live)backup();
    if(!mode||mode==='quick')home();
    else{
      album(mode==='custom'?'studio':mode);
      const next=mode==='route'&&index%5===4&&index<19&&T.allowed(book,index+1)?index+1:index;
      if(mode==='route'||mode==='single')document.querySelector('[data-level="'+next+'"]')?.scrollIntoView?.({block:'center'});
    }
  }
  function start(g){
    display('play');game=g;drag=guide=lastTap=null;selectedFromTray=false;
    selected=g.pieces.findIndex(p=>!p.on);
    if(selected<0)selected=0;
    if(g.mode==='quick'&&!g.moves)selected=2;
    const {mode,index}=g;
    answer=T.target(g);
    const {w,h}=answer?T.bounds(answer.flat()):{w:6,h:5};
    limitX=Math.max(4,w)/2+.45;limitY=Math.max(3,h)/2+.45;
    field.setAttribute('viewBox',pt([-limitX-.25,-limitY-.25])+' '+pt([limitX*2+.5,limitY*2+.5]));
    $('silhouette').innerHTML=answer?
      `<path d="${answer.map(path).join('')}" fill="#082a2e"/><path d="${T.outline(answer).map(([a,b])=>'M'+pt(a)+'L'+pt(b)).join('')}" stroke="#f1d392" stroke-width="2.6" stroke-linecap="round"/>`:
      Array.from({length:7},(_,i)=>Array.from({length:5},(_,j)=>`<circle cx="${(i-3)*100}" cy="${(j-2)*100}" r="2.4" fill="#e6d3a3" opacity=".65"/>`).join('')).join('');
    $('mode').textContent=mode==='route'?T.chapters[Math.floor(index/5)]+' · '+(index%5===4?'章末挑战':'第 '+(index+1)+' 幅'):label[mode];
    $('puzzle').textContent=title(mode,index);
    $('list').textContent=mode==='quick'?'主菜单':mode==='studio'||mode==='custom'?'作品集':'返回选题';
    $('hint').hidden=mode==='studio';$('collect').hidden=mode!=='studio';
    $('tray').innerHTML=T.names.map((name,i)=>`<button data-tile="${i}" title="${name}" aria-label="${i+1} ${name}"></button>`).join('');
    activate(true);backup();paint();tone([392,523]);
  }
  let pending;
  function request(mode,index){
    if(book.slots[mode]?.index===index)return start(T.resume(book,mode));
    if(book.slots[mode]){
      pending={mode,index};
      openDialog('replace','换一幅拼图？','<p>将替换此模式下「'+title(mode,book.slots[mode].index)+'」的未完成进度，已完成纪录保留。</p>',button('close','取消')+button('replace','换一幅','primary'));
    }else start(T.create(mode,index,book));
  }

  function drawTile(i,p,bad){
    const d=path(T.polygon(i,p)),pick=i===selected;
    const edge=bad?'#ff8c89':pick?'#fff5a5':'#ffefc9';
    const shift=pick&&drag?.moving?7:3;
    return `<g data-piece="${i}">
      <path d="${d}" fill="#071922" opacity=".6" transform="translate(1,${shift+2})" pointer-events="none"/>
      <path d="${d}" fill="url(#paint${i})" stroke="#351908" stroke-opacity=".5" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="${d}" fill="url(#print${i})" opacity=".31" pointer-events="none"/>
      <path d="${d}" fill="none" stroke="${edge}" stroke-width="${bad||pick?3.8:1.35}" stroke-linejoin="round" pointer-events="none"/>
      <path d="${d}" fill="none" transform="translate(${pt([p.x,p.y])}) scale(.86) translate(${pt([-p.x,-p.y])})" stroke="#fff8d2" stroke-width="1.3" stroke-dasharray="3 4" opacity=".65" pointer-events="none"/>
      ${pick?`<circle cx="${100*p.x}" cy="${100*p.y}" r="5" fill="#fff8cb" stroke="#533723" stroke-width="1.2" pointer-events="none"/>`:''}
    </g>`;
  }
  function paint(){
    if(!game)return;
    const pieces=game.pieces.slice();
    if(drag?.preview)pieces[selected]=drag.preview;
    const e=T.evaluate(pieces,answer),bad=[...e.overlap,...e.outside];
    const order=pieces.map((_,i)=>i).filter(i=>i!==selected).concat(selected);
    $('tiles').innerHTML=order.map(i=>pieces[i].on?drawTile(i,pieces[i],bad.includes(i)):'').join('');
    $('ghost').innerHTML=guide?`<path d="${path(T.polygon(guide.id,guide.p))}" fill="#fffbc7" fill-opacity=".24" stroke="#fffbb1" stroke-width="4" stroke-dasharray="8 5"/>`:'';
    const msg=$('message');
    msg.className=bad.length?'warn':'';
    const number=ids=>ids.map(i=>i+1).join('、')+' 号';
    const warnings=[e.overlap.length?'重叠 '+number(e.overlap):'',e.outside.length?'出界 '+number(e.outside):''].filter(Boolean);
    msg.textContent=warnings.length?warnings.join('　')+'。请移开或取下。':
      guide?'虚线是 '+(guide.id+1)+' 号的参考位置。'+(game.mode==='custom'?'':T.catalog[game.index][1]):
      !answer?(e.done?'剪影已相连，可以收进作品集。':e.count===7?'还有分离的纸片，试试让边角相接。':'用完七片，边角相接，不要重叠。'):
      game.mode==='quick'&&!game.moves?'把 3 号黄三角拖到屋顶。再用两块大三角填满屋身。':
      game.mode==='quick'&&!e.done&&!pieces[selected].on?'试着把 '+(selected+1)+' 号纸片放进空白处。点纸片盒可换片。':
      e.done?'严丝合缝！':selectedFromTray?'点桌面放下选中的纸片，也可以直接拖动。':
      '铺满金线内的剪影。靠近边角松手吸附，点纸片盒可选中底层。';
    const pct=e.done?100:Math.min(99,Math.floor(e.cover*100+1e-6));
    $('percent').textContent=answer?'覆盖 '+pct+'%':'相拼 '+e.count+' / 7';
    $('progress').style.width=(answer?pct:e.count/7*100)+'%';
    $('steps').textContent=game.moves+' 步';
    if(drag?.moving)return;
    const current=game.pieces[selected];
    $('chosen').textContent=(selected+1)+'　'+T.names[selected]+'　'+current.r*45+'°'+(selected===4?(current.f?' · 背面':' · 正面'):'');
    for(const [id,disabled] of Object.entries({flip:selected!==4,remove:!current.on,undo:!game.past.length,redo:!game.future.length})){
      document.querySelector('[data-act="'+id+'"]').disabled=disabled;
    }
    $('place').hidden=!guide;$('hint').textContent=guide?'收起提示':'一步提示';
    $('collect').disabled=!e.done;
    for(const [i,b] of [...$('tray').children].entries()){
      const p=pieces[i],poly=T.polygon(i,p),{mid}=T.bounds(poly);
      b.className=(p.on?'used ':'')+(selected===i?'picked':'');
      b.setAttribute('aria-pressed',i===selected);
      const extent=i<=1?3.08:2.56;
      b.innerHTML=`<small>${i+1}</small><svg viewBox="${pt(mid.map(v=>v-extent/2))} ${pt([extent,extent])}" aria-hidden="true"><path d="${path(poly)}" fill="${colors[i][1]}" stroke="#572509" stroke-opacity=".25" stroke-width="3"/></svg>`;
    }
  }
  function win(){
    const {mode,index,moves,ms,hints}=game,studio=mode==='studio';
    if(studio&&book.gallery.length>=8){
      pause();openDialog('full','作品集已满','<p>当前画纸已保存。请在作品集中移除末幅，再继续创作。</p>',backButton()+button('list','作品集'));return;
    }
    sync();
    if(!T.finish(book,game))return;
    activate(false);persist();paint();tone([392,494,587,784,988],.5);
    const rec=book.records[T.stamp(mode,index)];
    const info=mode==='route'?T.routeInfo(book,Math.floor(index/5)):null;
    let note=studio?'收进了作品集，试着只看轮廓再拼一遍。':
      (hints?'参考提示 '+hints+' 次':'独立完成')+'　·　本机最快 '+clock(rec.ms);
    if(info)note+='<br>'+(index===19?'四章通关！还有 '+(20-Object.keys(book.records).filter(k=>k.startsWith('route-')).length)+' 幅可收集。':
      index%5===4?'下一章已开启。':info.earned.length>=2?'本章章末已开启。':'再拼一幅，带上两张底片挑战章末。');
    const action=studio?button('challenge','挑战作品','ink'):mode==='route'?button('list','翻开图册','ink'):
      mode==='custom'?button('list','作品集','ink'):button('next','下一幅','ink');
    openDialog('win',studio?'新作入册':index===19&&info?'四章圆满':'拼好了！',
      miniature(T.polygons(game.pieces),true)+'<p>'+title(mode,index)+'　·　'+moves+' 步　·　'+clock(ms)+'</p><p>'+note+'</p>',
      action+button('again',studio?'再创作':'再拼一次')+button('home','主菜单'));
  }
  function after(ok){
    selectedFromTray=false;guide=null;
    if(ok)tone([330+selected*28],.15);
    backup();paint();
    if(answer&&T.judge(game).done)win();
  }
  function constrain(p){
    let x=Math.max(-limitX,Math.min(limitX,p.x)),y=Math.max(-limitY,Math.min(limitY,p.y));
    if(!answer){
      const box=T.bounds(T.polygon(selected,{...p,x,y}));
      x+=Math.max(0,-limitX-box.x)-Math.max(0,box.x+box.w-limitX);
      y+=Math.max(0,-limitY-box.y)-Math.max(0,box.y+box.h-limitY);
    }
    return {...p,on:true,x,y};
  }
  function magnetic(p){
    const q=constrain(p);
    return constrain(T.snap(game.pieces,selected,q,answer,answer ? .245 : .18));
  }
  function commit(p,attract=true){
    const fresh=p.on&&!game.pieces[selected].on;
    const changed=T.change(game,selected,p.on&&attract?magnetic(p):p);
    if(changed&&fresh&&game.mode==='quick'){
      const status=T.judge(game),next=game.pieces.findIndex(t=>!t.on);
      if(next>=0&&!status.overlap.length&&!status.outside.length)selected=next;
    }
    after(changed);
  }
  function select(i,tray=true){
    if(guide?.id!==i)guide=null;
    selected=i;selectedFromTray=tray;paint();
  }
  function action(id){
    if(drag)return;
    if(id==='home'){if(live)backup();home();return;}
    if(id==='help'){pause(true);return;}
    if(id==='sound'){
      book.sound=!book.sound;persist();soundLabel();tone([494,659]);return;
    }
    if(id==='close'){close();return;}
    if(id==='quick'){request('quick',0);return;}
    if(id==='route'||id==='single'||id==='studio'){album(id);return;}
    if(id==='resume'){start(T.resume(book,continueMode));return;}
    if(id==='newstudio'){
      if(book.slots.studio){
        pending={mode:'studio',index:0};
        openDialog('replace','另起一张？','<p>未收进作品集的画纸将被替换。</p>',button('close','取消')+button('replace','新建','primary'));
      }else start(T.create('studio'));
      return;
    }
    if(id==='replace'){start(T.create(pending.mode,pending.index,book));return;}
    if(id==='erase'){
      openDialog('erase','移除末幅？','<p>将删除作品 '+pad(book.gallery.length)+' 和它的挑战记录，无法撤销。</p>',button('close','取消')+button('confirm','移除','primary'));return;
    }
    if(id==='confirm'){
      book.gallery.pop();delete book.records['custom-'+book.gallery.length];
      if(book.slots.custom?.index===book.gallery.length)delete book.slots.custom;
      persist();album('studio');return;
    }
    if(!game)return;
    if(id==='list'){leave();return;}
    if(id==='challenge'){album('studio');request('custom',book.gallery.length-1);return;}
    if(id==='again'){start(T.create(game.mode,game.index,book));return;}
    if(id==='next'){
      const next=(game.index+1)%T.catalog.length;
      album('single');request('single',next);return;
    }
    if(!live)return;
    const p=game.pieces[selected];
    switch(id){
      case 'pause':pause();break;
      case 'restart':
        pause();openDialog('restart','重新开始？','<p>将清除本局摆法，保留已经完成的纪录。</p>',backButton()+button('again','重新开始','primary'));break;
      case 'left':case 'right':commit({...p,r:(p.r+(id==='left'?7:1))%8});break;
      case 'flip':if(selected===4)commit({...p,f:!p.f});break;
      case 'remove':if(p.on)commit({...p,on:false,x:0,y:0});break;
      case 'undo':case 'redo':after(T.history(game,id==='redo'));break;
      case 'hint':
        if(guide)guide=null;
        else{
          guide=T.hint(game,selected);
          if(guide){selected=guide.id;game.hints++;backup();tone([659,784]);}
        }
        paint();break;
      case 'place':if(guide){selected=guide.id;commit(guide.p,false);}break;
      case 'collect':if(!answer&&T.judge(game).done)win();break;
    }
  }
  function soundLabel(){
    $('sound').textContent=book.sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',book.sound);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.act)action(b.dataset.act);
    else if(b.dataset.level)request(albumMode==='studio'?'custom':albumMode,+b.dataset.level);
    else if(live&&b.dataset.tile&&e.detail===0)select(+b.dataset.tile);
  });
  function coords(e){
    const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(field.getScreenCTM().inverse());
    return [v.x/100,v.y/100];
  }
  function inside(elem,e){
    const r=elem.getBoundingClientRect();
    return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
  }
  $('play').addEventListener('pointerdown',e=>{
    if(!live||drag||e.button!==0||!e.isPrimary)return;
    const tile=e.target.closest('[data-tile]'),piece=e.target.closest('[data-piece]');
    if(!tile&&!field.contains(e.target))return;
    e.preventDefault();
    $('play').setPointerCapture(e.pointerId);
    const [x,y]=coords(e);
    const id=tile?+tile.dataset.tile:piece?+piece.dataset.piece:selected;
    const p=game.pieces[id];
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,tile:!!tile,blank:!tile&&!piece,
      dx:piece?p.x-x:0,dy:piece?p.y-y:0,previous:selected,fromTray:selectedFromTray};
    select(id,!!tile);
  });
  function provisional(e){
    const [x,y]=coords(e);
    return magnetic({...game.pieces[selected],x:x+drag.dx,y:y+drag.dy});
  }
  window.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId||!live)return;
    if(!drag.moving&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
    drag.moving=true;
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!live||!drag||drag.id!==e.pointerId)return;
      drag.preview=inside(field,e)?provisional(e):null;paint();
    });
  });
  let lastTap;
  window.addEventListener('pointerup',e=>{
    if(!live||drag?.id!==e.pointerId)return;
    const d=drag;
    if(frame){cancelAnimationFrame(frame);frame=0;}
    const place=inside(field,e)&&(!d.tile||d.moving);
    const p=place?provisional(e):null;
    drag=null;
    if(d.moving&&!d.tile&&inside($('tray'),e)){
      if(game.pieces[selected].on)action('remove');else paint();
      return;
    }
    if(!place){paint();return;}
    if(d.moving||d.blank){
      lastTap=null;commit(p,false);return;
    }
    const now=performance.now();
    if(lastTap?.id===selected&&now-lastTap.at<330){
      lastTap=null;action('right');return;
    }
    lastTap={id:selected,at:now};paint();
  });
  function cancel(e){
    if(drag?.id===e.pointerId){
      if(frame){cancelAnimationFrame(frame);frame=0;}
      const d=drag;drag=null;select(d.previous,d.fromTray);
    }
  }
  window.addEventListener('pointercancel',cancel);
  $('play').addEventListener('lostpointercapture',cancel);
  window.addEventListener('keydown',e=>{
    if(!live||drag||modal.open||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||e.code==='KeyB')return;
    const code=e.code;
    if(/^(Digit|Numpad)[1-7]$/.test(code)){e.preventDefault();field.focus?.({preventScroll:true});select(+code.at(-1)-1);return;}
    const map={KeyQ:'left',KeyE:'right',KeyF:'flip',KeyZ:'undo',KeyY:'redo',KeyH:'hint',Escape:'pause',Delete:'remove',Backspace:'remove'};
    if(map[code]){
      e.preventDefault();if(!e.repeat)action(map[code]);return;
    }
    const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const p=game.pieces[selected];
    if(moves[code]){
      e.preventDefault();field.focus?.({preventScroll:true});const k=e.shiftKey ? .025 : .125,[x,y]=moves[code];
      commit(constrain({...p,x:p.x+x*k,y:p.y+y*k}),false);
    }
    if(code==='Enter'&&!e.target.closest?.('button,a')){
      e.preventDefault();commit({...p,on:true});
    }
  });
  modal.addEventListener('cancel',e=>{e.preventDefault();close();});
  function interrupt(){if(live)pause();}
  window.addEventListener('arcade-pause',interrupt);
  window.addEventListener('blur',interrupt);
  window.addEventListener('pagehide',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
  setInterval(sync,500);
  soundLabel();window.ArcadeSolo?.active(false);home();
})();
