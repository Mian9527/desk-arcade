'use strict';
// Adapt the classic board menus without replacing game state or live controls.
window.BoardEntry=(()=>{
  const game=document.currentScript.dataset.game;
  const gate=document.querySelector('#entry');
  const {mount,viewport}=CabinetChoice;
  const spec={
    klondike:{card:'#lobby>article',guide:'#rules',
      extras:{daily:'每日挑战',book:'精选题册',free:'随机洗牌'}},
    hearts:{card:'.menu .intro',guide:'[data-do=rules]',lesson:'试一墩',level:['悠闲','认真','老练']},
    cribbage:{card:'.home .intro',guide:'[data-do=rules]',lesson:'数牌例题',level:['学徒','熟手','领航员']},
    gin:{card:'.poster .intro',guide:'[data-do=help]',lesson:'新手教学'},
    draughts:{card:'#panel',guide:'#help',side:['执红先行','执白后行'],second:'2',
      level:window.DraughtsMatch?.levels,extras:{rush:'短局挑战',levels:'短局选关',league:'樱木联赛',problem:'残局棋谱'}},
    gomoku:{card:'#menu .welcome',guide:'#help',side:['我执黑','我执白'],second:'2',
      level:['初学','进阶','高手'],extras:{training:'残局练习',challenge:'登山问弈'}},
    morris:{card:'#panel',guide:'#guide',side:['象牙先手','铸铜后手'],second:'2',
      level:['侍从','骑士','领主'],extras:{list:'破阵挑战'}},
    oware:{card:'#home .poster',guide:'#guide',level:['新手','棋手','大师'],extras:{lessons:'残局练习',cup:'日轮杯'}},
    xiangqi:{card:'#home .intro',guide:'#help',side:['执红先行','执黑后行'],
      level:['初学','进阶','高手'],extras:{puzzle:'残局七题',trail:'山河五关'}},
    weiqi:{card:'#menu .intro',guide:'#help',side:['我执黑','我执白'],lesson:'吃子与救子'},
    chess:{card:'#menu',guide:'#rules',side:['执白先行','执黑后行'],
      level:['入门','进阶','高手'],extras:{puzzle:'战术残局'}},
    shogi:{card:'#home>article',guide:'#guide',side:['执先手','执后手'],
      level:['初习','进阶','高手'],lesson:'新手入门',extras:{short:'诘将棋练习'}}
  }[game];
  let card=gate||document.querySelector(spec.card);
  const panel=gate||document.createElement('div');
  const solo=window.BoardSolo;
  if(!gate){
    panel.className='boardChoices';
    panel.innerHTML='<button type="button" id="start" class="primary">单人开局</button>';
    card.append(panel);
  }
  const nav=document.querySelector('header nav,header .tools,header.top>div');
  const start=panel.querySelector('a.gold,#start');
  const guide=gate?document.querySelector('#rules'):nav.querySelector(spec.guide);
  const soundKey=game==='cribbage'?'cribbage.entrySound':game+(game==='shogi'?'-':'.')+'sound';
  // Dedicated menu preference overrides the legacy value until the solo client loads.
  function legacySound(){
    if(game==='cribbage')return localStorage.getItem('cribbage.sound')!=='0';
    if(game==='klondike')return localStorage.getItem('klondike.v1.audio')!=='off';
    if(game==='hearts')return JSON.parse(localStorage.getItem('hearts.table.v1'))?.sound!==false;
    if(game==='gin')return localStorage.getItem('gin.mute')!=='true';
    if(game==='draughts')return !DraughtsMatch.read(localStorage,'records',DraughtsMatch.records)?.muted;
    if(game==='gomoku')return Gomoku.load(localStorage.getItem('gomoku.records.v1')).sound;
    if(game==='morris')return localStorage.getItem('morris.v1.sound')!=='false';
    if(game==='oware')return Oware.restore(localStorage.getItem('oware.book.v1')).sound;
    return true;
  }
  const sound={
    get(){try{const v=localStorage.getItem(soundKey);return v===null?legacySound():v!=='off'}catch{return true}},
    set(_,on){try{localStorage.setItem(soundKey,on?'on':'off')}catch{}}
  };
  const fields=[];
  function add(key,label,choices,initial){
    const anchor=document.createElement('span');
    anchor.hidden=true;
    start.before(anchor);
    fields.push({key,label,choices,anchor,initial});
  }
  if(game==='klondike'){
    add('mode','牌局',[['short','短局残局'],['full','完整接龙']],'short');
    let draw='1';
    try{if(localStorage.getItem('klondike.v1.draw')==='3')draw='3'}catch{}
    add('draw','翻牌方式',[['1','翻一张'],['3','翻三张']],draw);
  }
  if(game==='hearts')add('mode','单人赛制',[['quick','快速一副'],['match','百分整场']],'quick');
  if(game==='cribbage')add('mode','目标分',[['31','短局 31 分'],['121','标准 121 分']],'31');
  if(game==='gin')add('mode','单人赛制',[['quick','单手局'],['match','百分赛']],'quick');
  if(game==='weiqi')add('n','棋盘',[['9','9 路'],['13','13 路'],['19','19 路']],'9');
  if(game==='chess')add('time','棋钟',[['0','不限时'],['60','1+1'],['180','3+2'],['600','10+5']],'0');
  if(game==='gomoku'){
    add('n','棋盘',[['15','15 路'],['9','9 路']],'15');
    add('exact','获胜规则',[['0','五连及以上'],['1','正好五连']],'0');
    add('swap','首手交换',[['0','关闭'],['1','开启']],'0');
  }
  if(spec.side)add('side',game==='shogi'?'单人顺序':'单人执子',[['1',spec.side[0]],[spec.second||(game==='weiqi'?'2':'-1'),spec.side[1]]],'1');
  if(spec.level){
    const levels={chess:['1','2','3'],shogi:['easy','normal','hard']}[game]||spec.level.map((_,i)=>String(i));
    add('level',['hearts','cribbage'].includes(game)?'电脑难度':'电脑棋力',levels.map((v,i)=>[v,spec.level[i]]),game==='oware'?'0':levels[1]);
  }
  const query=new URLSearchParams(location.search),values={};
  const choiceKey=['klondike','hearts','cribbage','gin'].includes(game)?game+'.entryChoices':null;
  let previous;
  if(choiceKey)try{previous=JSON.parse(localStorage.getItem(choiceKey))}catch{}
  for(const {key,choices,initial} of fields){
    const v=!gate&&query.has('entry')?query.get(key):previous?.[key];
    values[key]=choices.some(([id])=>id===v)?v:initial;
  }
  const mode=()=>values.time==='60'?'quick':'classic';
  function pending(){
    if(!gate)return solo.pending(values);
    try{
      if(game==='klondike'){
        const g=Klondike.decode(localStorage.getItem('klondike.v1.run.'+values.mode+values.draw));
        return g?.spec.mode===values.mode&&g.spec.draw===+values.draw;
      }
      if(game==='hearts'){
        const raw=localStorage.getItem('hearts.table.v1');
        if(!raw||raw.length>64000)return false;
        const saved=JSON.parse(raw)?.slot;
        return saved&&Hearts.restore(saved).phase!=='done';
      }
      if(game==='cribbage'){
        const g=Cribbage.restore(localStorage.getItem('cribbage.game.'+values.mode));
        return g?.goal===+values.mode&&g.phase!=='done';
      }
      if(game==='gin'){
        const g=Gin.records(()=>localStorage,()=>{}).load(values.mode);
        return g&&!Gin.over(g);
      }
      if(game==='draughts'){
        const g=DraughtsMatch.read(localStorage,'solo',v=>DraughtsMatch.restore(v,'solo'));
        return g&&!DraughtsMatch.result(g);
      }
      if(game==='gomoku')return Gomoku.load(localStorage.getItem('gomoku.records.v1')).match?.kind==='solo';
      if(game==='morris'){
        const g=Morris.restore(JSON.parse(localStorage.getItem('morris.v1.slot-1')));
        return g?.id===-1&&g.human&&!g.states.at(-1).result;
      }
      if(game==='oware')return Oware.restore(localStorage.getItem('oware.book.v1')).quick?.index<3;
      if(game==='xiangqi'){
        const {data}=XiangqiRecords.read(localStorage);
        return ['solo','puzzle','trail'].some(k=>data.slots[k]);
      }
      if(game==='weiqi'){
        const g=Weiqi.restore(localStorage.getItem('weiqi.board'+values.n),+values.n);
        return g&&g.human&&!g.winner;
      }
      if(game==='shogi'){
        const g=Shogi.Match.restore(localStorage.getItem('shogi-game'));
        return g&&g.mode!=='local'&&!g.end;
      }
      const raw=localStorage.getItem('chess.'+mode());
      const g=raw&&Match.load(raw);
      return g&&g.mode===mode()&&g.options.level&&!g.over;
    }catch{return false}
  }
  const actions={};
  function action(key,text){
    const el=document.createElement(gate?'a':'button');
    el.textContent=text;el.dataset.boardAction=key;
    if(!gate){el.type='button';el.onclick=()=>solo[key](values)}
    actions[key]=el;
    return el;
  }
  const resume=action('resume','继续本局');
  const secondary=document.createElement('div');
  secondary.className='boardActions';
  secondary.append(resume);
  start.after(secondary);
  if(!gate)start.onclick=()=>solo.start(values);
  const extras=document.createElement('div');
  extras.className='boardExtras';
  for(const [key,text] of Object.entries(spec.extras||{}))extras.append(action(key,text));
  if(extras.childElementCount)resume.after(extras);
  const lesson=spec.lesson&&action('learn','教学');
  if(lesson){lesson.title=spec.lesson;lesson.className='entryLesson'}
  function render(){
    const enabled=viewport.matches;
    if(!gate)panel.hidden=!enabled;
    panel.classList.toggle('boardEntry',enabled);
    card.classList.toggle('boardCard',enabled&&panel.isConnected);
    nav.classList.toggle('boardTools',enabled);
    if(lesson){if(enabled)nav.prepend(lesson);else lesson.remove()}
    for(const {anchor,label,key,choices} of fields){
      const summary=key==='time'&&values.time!=='0'?({60:'1 分钟 + 1 秒',180:'3 分钟 + 2 秒',600:'10 分钟 + 5 秒'})[values.time]:'';
      const exchange=game==='gomoku'&&key==='side'&&values.swap==='1';
      mount(anchor,{label:exchange?'单人顺序':label,summary,choices:exchange?[['1','先落黑'],['2','后选色']]:choices,value:values[key],choose:v=>{
        values[key]=v;
        if(choiceKey)try{localStorage.setItem(choiceKey,JSON.stringify(values))}catch{}
        render();
      }});
    }
    resume.hidden=!enabled||!pending();
    secondary.hidden=!enabled||(!extras.childElementCount&&resume.hidden);
    if(gate){
      if(game==='klondike'||game==='cribbage'){
        if(enabled){
          gate.dataset.mode=values.mode;
          if(game==='klondike')gate.dataset.draw=values.draw;
        }else{delete gate.dataset.mode;delete gate.dataset.draw}
      }
      if(enabled&&game==='weiqi')gate.dataset.boardSize=values.n;
      else if(enabled&&game==='gomoku')Object.assign(gate.dataset,{boardSize:values.n,exact:values.exact,swap:values.swap});
      else for(const key of ['boardSize','exact','swap'])delete gate.dataset[key];
      if(enabled)for(const [key,el] of Object.entries({start,...actions})){
        el.href='./?'+new URLSearchParams({solo:1,entry:key,...values});
      }
    }
  }
  // Several card games replace their entire menu after a hand.
  function reattach(){
    const next=document.querySelector(spec.card);
    if(!next||next===card)return;
    card=next;
    card.append(panel);
    card.classList.toggle('gdyEntry',viewport.matches);
    card.parentElement.classList.toggle('gdyScene',viewport.matches);
    render();
  }
  if(gate){
    window.addEventListener('pageshow',render);
    window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(game))render()});
  }else{
    card.addEventListener('boardmenu',()=>{
      if(!panel.isConnected)card.append(panel);
      render();
    });
  }
  function launch(){
    if(gate||!viewport.matches)return;
    const key=query.get('entry');
    if(!key||!(key==='start'||Object.hasOwn(actions,key)))return;
    const url=new URL(location.href);
    for(const k of ['entry',...Object.keys(values)])url.searchParams.delete(k);
    history.replaceState(history.state,'',url);
    if(key!=='resume'||!resume.hidden)solo[key](values);
  }
  if(!gate&&solo?.setSound){
    solo.setSound(sound.get());
    const button=nav.querySelector('#sound,#audio');
    new MutationObserver(()=>sound.set('sound',button.ariaPressed==='true'))
      .observe(button,{attributes:true,attributeFilter:['aria-pressed']});
  }
  return {panel,guide,nav,sound,render,launch,reattach};
})();
