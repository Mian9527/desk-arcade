'use strict';
// Retain the game's own form, controls and handlers, including hidden state.
(()=>{
  const chess=window.BoardEntry;
  const panel=chess?.panel||document.querySelector('#entry, #home .gdLaunch, #home .menu');
  if(!panel)return;
  let card=panel.closest('[data-launch-title]')||panel;
  const {viewport,mount}=window.CabinetChoice;
  const online=panel.id==='entry',mahjong=panel.classList.contains('gdLaunch');
  const difficulty=panel.querySelector('#difficulty'),start=panel.querySelector('a.gold,#solo,#start');
  const soloStart=panel.querySelector('#start'),continueButton=difficulty&&panel.querySelector('#resume');
  const startLabel=soloStart?.textContent,resumeLabel=continueButton?.textContent;
  const game=document.currentScript.dataset.game;
  const board=game==='reversi'||game==='fourline';
  const cardTable=game==='zhajinhua'||game==='douniu';
  const rainbow=game==='rainbow',snake=game==='snake';
  const sports=rainbow||snake||game==='pingpong'||game==='breakout';
  const openSaves=()=>RainbowStore(window.Rainbow,()=>localStorage,()=>{});
  let slots=rainbow&&online?openSaves():null;
  const gems=game==='matchthree',classicGate=(board||gems||cardTable||sports||chess)&&online;
  const guide=chess?.guide||document.querySelector(classicGate?'#rules':'#guideBtn');
  const rummyGate=online&&!classicGate;
  const originalIcon=start.querySelector('svg'),originalHref=start.getAttribute('href');
  const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><use href="/gdy/entry-icons.svg#'+id+'"/></svg>';
  const startIcon=document.createElement('template');
  startIcon.innerHTML=icon(start.dataset.startIcon||game);
  const glyph=startIcon.content.firstElementChild;
  glyph.classList.add('gdyStartIcon');
  function directChoice(){
    const key=difficulty?document.body.dataset.game+':entry:level':'rummikub:entry:players';
    const choices=difficulty?Array.from(difficulty.options,o=>[o.value,o.text.split(' · ')[0]]):
      ['2','3','4'].map(n=>[n,n+'人']);
    let value=choices[0][0];
    function render(){
      if(viewport.matches){
        if(difficulty)difficulty.value=value;
        else if(!online)panel.querySelector('[data-n="'+value+'"]').click();
      }
      mount(start,{
        label:difficulty?'难度':'单人桌人数',choices,value,
        summary:difficulty?difficulty.selectedOptions[0].text.split(' · ').slice(1).join(' · '):(Number(value)-1)+' 名电脑',
        choose:next=>{
          value=next;
          try{localStorage.setItem(key,value)}catch{}
          render();
        }
      });
    }
    return enabled=>{
      if(enabled)try{
        const saved=localStorage.getItem(key);
        if(choices.some(([v])=>v===saved))value=saved;
      }catch{}
      render();
    };
  }
  function classicChoice(){
    if(gems){
      // Share the segmented control with Rummikub, retaining the level grid and its handlers.
      const group=document.createElement('div'),caption=document.createElement('div');
      const grid=online?document.createElement('div'):panel.querySelector('#levels');
      group.className='cabinetChoice';
      caption.className='choiceCaption';
      caption.innerHTML='<span>单人选关</span><span></span>';
      group.append(caption);
      grid.id='levels';
      grid.setAttribute('aria-label','单人选关');
      function describe(level,picked){
        caption.lastChild.textContent=(picked?'已选第 ':'推荐第 ')+level+' 关';
      }
      function mountGrid(anchor){
        anchor.before(group);
        grid.classList.add('levelGrid','choiceItems');
        group.append(grid);
      }
      if(!online){
        function refresh(){
          const {picked,next}=start.dataset;
          describe(picked||next,!!picked);
        }
        new MutationObserver(refresh).observe(start,{attributes:true,attributeFilter:['data-next','data-picked']});
        return enabled=>{
          if(enabled){refresh();mountGrid(grid)}
          else if(group.isConnected){group.before(grid);grid.classList.remove('choiceItems');group.remove()}
        };
      }
      const store=ArcadeKit.store(game);
      function pick(level){
        describe(level,true);
        start.href='./?solo=1&entry=start&level='+level;
      }
      return enabled=>{
        if(!enabled){group.remove();return}
        describe(renderGemLevels(grid,store.get('cleared',[]),store.get('best',{}),pick),false);
        mountGrid(start);
      };
    }
    const seg=panel.querySelector('.seg'),pack=game==='sokoban';
    const grid=pack&&panel.querySelector('#levels');
    const anchor=pack?document.createElement('div'):panel.querySelector('.actions');
    if(pack)anchor.className='cabinetChoice';
    function render(){
      if(!seg)return;
      const buttons=Array.from(seg.children),index=buttons.findIndex(b=>b.classList.contains('sel'));
      const key=b=>b.dataset.level||b.dataset.pack||b.dataset.i||b.dataset.n||b.dataset.suits;
      const current=buttons[index];
      if(!current)return;
      const level=game==='minesweeper'&&Minesweeper.LEVELS[key(current)];
      const {picked,next}=start.dataset;
      const summary=game==='spider'?current.textContent.split(' · ')[1]:pack?(picked===undefined?'推荐第 ':'已选第 ')+(Number(picked??next)+1)+' 关':
        level?level.rows+'×'+level.cols+' · '+level.mines+' 雷':'';
      mount(anchor,{label:seg.getAttribute('aria-label'),summary,value:key(current),
        choices:buttons.map(b=>[key(b),level||game==='spider'?b.textContent.split(' ')[0]:game==='jigsaw'?key(b)+'×'+key(b)+' '+b.textContent.split(' ').pop():b.textContent]),
        choose:v=>{buttons.find(b=>key(b)===v).click();render()}});
    }
    if(pack)new MutationObserver(render).observe(start,{attributes:true,attributeFilter:['data-next','data-picked']});
    if(game==='huarong')new MutationObserver(render).observe(seg,{childList:true});
    return enabled=>{
      if(pack){
        grid.classList.toggle('choiceItems',enabled);
        if(enabled){grid.before(anchor);anchor.append(grid)}
        else {
          start.textContent=start.dataset.label;
          if(anchor.isConnected){render();anchor.before(grid);anchor.remove()}
          return;
        }
      }
      if(game==='merge')panel.querySelector('#resume strong').textContent=enabled?'继续本局':'继续上次';
      render();
    };
  }
  // The online gate stores the same preferences as the single-player menu.
  function boardChoice(){
    const store=ArcadeKit.store(game),flip=game==='reversi';
    const separator=document.createElement('span');
    separator.hidden=true;
    const anchor=online?start:panel.querySelector('.actions');
    anchor.before(separator);
    const modes=flip?[['black','执黑先手'],['white','执白后手']]:[['first','我先手'],['second','电脑先手']];
    const levels=[['1','轻松'],['2','标准'],['3','挑战']];
    function choice(before,label,choices,key,fallback){
      const selected=online?String(store.get(key,fallback)):panel.querySelector('[data-'+key+'].sel').getAttribute('data-'+key);
      let value=choices.some(([v])=>v===selected)?selected:fallback;
      function render(){
        mount(before,{label,choices,value,choose:v=>{
          value=v;
          if(online)store.set(key,key==='level'?Number(v):v);
          else panel.querySelector('[data-'+key+'="'+v+'"]').click();
          render();
        }});
      }
      render();
    }
    return ()=>{
      choice(separator,flip?'单人执色':'落子顺序',modes,'mode',modes[0][0]);
      choice(anchor,'电脑难度',levels,'level','2');
    };
  }
  function cardChoice(){
    const bull=game==='douniu',store=ArcadeKit.store(game);
    const key=bull?'soloRounds':'soloSeats';
    const choices=bull?[[8,'8 局快赛'],[16,'16 局长赛']]:[[2,'2 人'],[3,'3 人'],[4,'4 人']];
    const saved=store.get(key);
    // Another tab may change the saved default while this menu is open.
    const query=new URLSearchParams(location.search);
    const chosen=!online&&query.get('entry')==='start'?Number(query.get(key)):null;
    let value=choices.some(([n])=>n===chosen)?chosen:choices.some(([n])=>n===saved)?saved:bull?8:4;
    function render(enabled){
      if(enabled)start.dataset.soloValue=value;
      else delete start.dataset.soloValue;
      if(enabled&&online)start.href='./?solo=1&entry=start&'+key+'='+value;
      if(bull&&online){
        if(enabled)panel.dataset.rounds=value;
        else delete panel.dataset.rounds;
      }
      mount(start,{label:bull?'积分赛':'单人桌人数',summary:bull?'4 人桌':(value-1)+' 名电脑',
        choices:choices.map(([n,text])=>[String(n),text]),value:String(value),
        choose:v=>{value=Number(v);store.set(key,value);render(true)}});
    }
    return render;
  }
  function sportsChoice(){
    const fields=rainbow?[
      ['mode','赛制',[['0','一手快局'],['100','百积分赛']]],
      ['size','单人桌人数',[['2','2人'],['3','3人'],['4','4人']]],
      ['style','首位对手',[['0','赤狐'],['1','棕熊'],['2','白鸮']]]
    ]:snake?[
      ['wrap','边界',[['0','经典撞墙'],['1','穿墙模式']]],
      ['speed','单人速度',[['0','悠闲'],['1','标准'],['2','疾速']]]
    ]:game==='pingpong'?[
      ['target','赛制',[['7','7 分快速局'],['11','11 分标准局']]],
      ['level','电脑难度',[['1','轻松'],['2','标准'],['3','挑战']]]
    ]:[['effects','画面特效',[['true','开启'],['false','关闭']]]];
    const fx=document.querySelector('#fxBtn'),anchor=online?start:panel.querySelector('.actions');
    const anchors=fields.map(()=>{
      const el=document.createElement('span');
      el.hidden=true;anchor.before(el);return el;
    });
    const values=rainbow?{mode:slots?.read('last')==='100'?'100':'0',size:'3',style:'0'}:{wrap:'0',speed:'1'};
    function restore(){
      const saved=slots.get(Number(values.mode));
      if(saved){values.size=String(saved.n);values.style=String(saved.style)}
    }
    if(slots)restore();
    const query=new URLSearchParams(location.search);
    const native=key=>rainbow?'[data-act="'+key+'"]':'[data-'+key+']';
    function select(key,v){
      if(online){
        values[key]=v;
        if(key==='mode')restore();
      }else if(fx)fx.click();
      else panel.querySelector(native(key)+'['+(rainbow?'data-val':'data-'+key)+'="'+v+'"]').click();
    }
    if(!online&&viewport.matches&&query.has('entry')&&(rainbow||snake)){
      for(const [key,,choices] of fields){
        const v=query.get(key);
        if(choices.some(([id])=>id===v))select(key,v);
      }
    }
    const localResume=panel.querySelector('#resume');
    function render(){
      const enabled=viewport.matches;
      fields.forEach(([key,label,choices],i)=>{
        const current=online?values[key]:fx?fx.ariaPressed:panel.querySelector(native(key)+'.sel').dataset[rainbow?'val':key];
        const summary=key==='style'?['抢分','连牌','封锁'][current]:'';
        mount(anchors[i],{label,summary,choices,value:current,choose:v=>{select(key,v);render()}});
      });
      if(localResume)localResume.textContent=enabled?'继续本局':'继续游戏';
      if(!online)return;
      if(!enabled){delete panel.dataset[fields[0][0]];return}
      const params=new URLSearchParams(values);
      start.href='./?solo=1&entry=start&'+params;
      panel.dataset[fields[0][0]]=values[fields[0][0]];
      if(rainbow){
        const saved=slots.get(Number(values.mode));
        resume.href='./?solo=1&entry=resume&mode='+values.mode;
        resume.hidden=!saved||!!saved.result?.final;
        start.after(resume);
      }
    }
    if(fx)new MutationObserver(render).observe(fx,{attributes:true,attributeFilter:['aria-pressed']});
    if(rainbow&&!online)panel.parentElement.addEventListener('choices',render);
    if(slots){
      const refresh=()=>{slots=openSaves();render()};
      window.addEventListener('pageshow',refresh);
      window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('rainbow.'))refresh()});
    }
    return render;
  }
  // Mahjong mounts its two home choices in its own home() renderer.
  const updateOptions=chess?.render||(sports?sportsChoice():cardTable?cardChoice():board?boardChoice():guide?classicChoice():mahjong?null:directChoice());
  const nav=chess?.nav||document.querySelector('header nav');
  let scene=card.parentElement;
  const notes=document.createElement('button');
  notes.type='button';notes.title='随手记 B';notes.setAttribute('aria-label','随手记');
  notes.innerHTML=icon('note')+'<span>随手记</span>';
  // Solo pages already own a notepad. Online entry pages use the same local note.
  let memo;
  function openNotes(){
    if(window.ArcadeSolo?.notes)return window.ArcadeSolo.notes();
    if(!memo){
      memo=document.createElement('dialog');
      memo.className='entryMemo';memo.setAttribute('aria-label','随手记');
      memo.innerHTML='<div>随手记<button type="button">返回　Esc</button></div><textarea placeholder="记录事项…" aria-label="随手记" spellcheck="false"></textarea>';
      memo.querySelector('button').onclick=()=>memo.close();
      memo.querySelector('textarea').oninput=e=>{try{localStorage.setItem('hall-notes',e.target.value)}catch{}};
      document.body.append(memo);
    }
    const field=memo.querySelector('textarea'),title=document.title;
    try{field.value=localStorage.getItem('hall-notes')||''}catch{}
    memo.onclose=()=>{if(document.title==='随手记')document.title=title};
    memo.showModal();document.title='随手记';field.focus();
  }
  notes.onclick=openNotes;
  if(online||mahjong)document.addEventListener('keydown',e=>{
    if(!notes.isConnected||e.code!=='KeyB'||e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
       document.querySelector('dialog[open]')||e.target.closest('#arcade-chat,input,textarea,select,[contenteditable=true]'))return;
    e.preventDefault();openNotes();
  });
  const gateSound=classicGate&&(rainbow?{
    get:()=>slots.read('sound')!=='0',set:(_,value)=>slots.write('sound',value?'1':'0')
  }:chess?.sound||ArcadeKit.store(game));
  if(classicGate){
    const button=document.createElement('button'),store=gateSound;
    button.type='button';button.id='sound';button.hidden=true;
    button.setAttribute('aria-pressed',String(store.get('sound',true)));
    button.onclick=()=>{
      if(game==='douniu'){
        const tableSound=document.querySelector('#bull-table #soundBtn');
        tableSound.click();
        button.ariaPressed=tableSound.ariaPressed;
        return;
      }
      const enabled=button.ariaPressed!=='true';
      store.set('sound',enabled);button.setAttribute('aria-pressed',String(enabled));
      if(enabled)ArcadeKit.beep(560);
    };
    guide.after(button);
  }
  const sound=nav.querySelector('#sound,#audio,#soundBtn');
  const help=mahjong&&nav.querySelector('[data-do=help] svg');
  let toolsActive=false;
  function soundIcon(){
    if(!toolsActive)return;
    const on=sound.getAttribute('aria-pressed')==='true';
    sound.title=on?'关闭音效':'开启音效';
    if(mahjong||guide)sound.innerHTML=icon(on?'sound':'mute');
  }
  const soundWatcher=new MutationObserver(soundIcon);
  function entryTools(){
    const active=viewport.matches&&panel.isConnected&&!scene.hidden&&!card.hidden&&!panel.hidden;
    if(toolsActive===active)return;
    toolsActive=active;
    if(classicGate)sound.hidden=!active;
    if(guide){
      guide.classList.toggle('arcadeGuideTrigger',active);
      guide.innerHTML=active?'<svg aria-hidden="true" viewBox="0 0 24 24"><use href="/guide-help.svg#help"/></svg><span>玩法</span>':'玩法';
      guide.title='玩法规则';guide.setAttribute('aria-label','玩法');
    }
    window.ArcadeChat?.entryLauncher(active);
    if(active){
      nav.append(notes);
      if(help){
        help.setAttribute('viewBox','0 0 24 24');
        help.querySelector('use').setAttribute('href','/guide-help.svg#help');
      }
      if(classicGate)sound.setAttribute('aria-pressed',String(gateSound.get('sound',true)));
      if(guide)sound.setAttribute('aria-label','音效');
      soundIcon();
      soundWatcher.observe(sound,{attributes:true,attributeFilter:['aria-pressed']});
    }else{
      notes.remove();memo?.close();soundWatcher.disconnect();sound.removeAttribute('title');
      if(guide){
        sound.removeAttribute('aria-label');
        sound.textContent=sound.ariaPressed==='true'?'音效开':'音效关';
      }
      if(help){
        help.removeAttribute('viewBox');
        help.querySelector('use').setAttribute('href','#i-help');
        sound.innerHTML='<svg aria-hidden="true"><use href="#i-'+(sound.ariaPressed==='true'?'on':'off')+'"/></svg>';
      }
    }
  }
  // Bridges loads chat.js at the end of the body, after this deferred script.
  if(!window.ArcadeChat)document.addEventListener('DOMContentLoaded',()=>{
    if(toolsActive)window.ArcadeChat?.entryLauncher(true);
  },{once:true});
  const menuWatcher=new MutationObserver(entryTools);
  for(const node of new Set([scene,card,panel]))menuWatcher.observe(node,{attributes:true,attributeFilter:['hidden']});
  if(chess&&!online)menuWatcher.observe(card,{childList:true});
  if(!online&&['hearts','cribbage','gin'].includes(game)){
    new MutationObserver(()=>{
      chess.reattach();
      if(panel.isConnected){card=panel.parentElement;scene=card.parentElement}
      entryTools();
    }).observe(document.querySelector('#app'),{childList:true});
  }
  const lesson=panel.querySelector('#learnStar,#tutorial');
  const slot=lesson&&document.createComment('tutorial');
  const label=lesson?.textContent;
  if(lesson)lesson.before(slot);
  const resume=document.createElement('a');
  resume.href='./?solo=1&entry=resume';resume.textContent='继续本局';
  function refreshResume(){
    if(!rummyGate||!viewport.matches)return;
    try{resume.hidden=!window.RummikubLog.pending(localStorage)}catch{resume.hidden=true}
  }
  if(rummyGate){
    window.addEventListener('pageshow',refreshResume);
    window.addEventListener('storage',refreshResume);
  }
  const initialTitle=document.title;
  function sync(){
    const enabled=viewport.matches;
    if(lesson){
      lesson.classList.toggle('entryLesson',enabled);
      lesson.textContent=enabled?'教学':label;
      lesson.title=enabled?label:'';
      if(enabled)document.querySelector('header nav').prepend(lesson);
      else slot.after(lesson);
    }
    if(soloStart)soloStart.textContent=enabled?'单人开局':startLabel;
    if(continueButton)continueButton.textContent=enabled?'继续本局':resumeLabel;
    start.classList.toggle('gdyStart',enabled);
    if(enabled){
      originalIcon?.remove();start.prepend(glyph);
      if(online){
        document.title=panel.querySelector('h1').textContent;
        start.href='./?solo=1&entry=start';
        if(rummyGate){refreshResume();start.after(resume)}
      }
    }else{
      glyph.remove();
      if(originalIcon)online?start.prepend(originalIcon):start.append(originalIcon);
      resume.remove();
      if(online){start.setAttribute('href',originalHref);document.title=initialTitle}
    }
    if(panel.id==='entry'){
      if(enabled){
        document.documentElement.dataset.cabinet=game;
        card.dataset.launchTitle=panel.querySelector('h1').textContent;
      }else{
        delete document.documentElement.dataset.cabinet;
        delete card.dataset.launchTitle;
      }
    }
    card.classList.toggle('gdyEntry',enabled);
    panel.classList.toggle('gdyEntryPanel',enabled);
    card.parentElement.classList.toggle('gdyScene',enabled);
    if(classicGate&&(gems||cardTable)){
      const settings=document.querySelector('#roomSettings');
      settings.classList.toggle('cabinetSettings',enabled);
      settings.querySelector('.roomHead').classList.toggle('head',enabled);
      settings.querySelector('#closeSettings').classList.toggle('icon',enabled);
    }
    updateOptions?.(enabled);
    entryTools();
  }
  viewport.addEventListener('change',sync);
  sync();
  chess?.launch();
  if(viewport.matches&&(!guide||board||gems||cardTable||snake||rainbow)&&!online&&!mahjong&&!difficulty){
    const url=new URL(location.href),action=url.searchParams.get('entry');
    if(action==='start'||((!guide||rainbow)&&action==='resume')){
      const level=gems&&action==='start'?Number(url.searchParams.get('level')):0;
      if(rainbow||snake)for(const key of rainbow?['mode','size','style']:['wrap','speed'])url.searchParams.delete(key);
      if(gems)url.searchParams.delete('level');
      if(cardTable)url.searchParams.delete(game==='douniu'?'soloRounds':'soloSeats');
      url.searchParams.delete('entry');
      history.replaceState(history.state,'',url);
      if(level)panel.querySelector('#levels [data-level="'+level+'"]')?.click();
      const button=panel.querySelector(action==='start'?'#start':'#resume');
      if(button&&!button.hidden)button.click();
    }
  }
})();
