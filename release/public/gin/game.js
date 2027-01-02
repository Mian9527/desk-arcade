'use strict';
(() => {
  const G=window.Gin, $=id=>document.getElementById(id);
  const app=$('app'), panel=$('panel');
  const titles={quick:'单手局',match:'百分赛'};
  const kinds={gin:'全配',cut:'反敲',knock:'敲牌',draw:'流局'};
  const players=['你','白鹭'], marks=['♠','♥','♣','♦'], names=['黑桃','红桃','梅花','方块'];
  const rank=c=>['','A',2,3,4,5,6,7,8,9,10,'J','Q','K'][G.rank(c)];
  const name=c=>names[G.suit(c)]+rank(c);
  const mini=c=>'<span class="mini '+(G.suit(c)%2?'warm':'')+'">'+marks[G.suit(c)]+rank(c)+'</span>';
  const btn=(act,text,cls='',disabled=false)=>'<button data-do="'+act+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
  const slots={quick:null,match:null};
  globalThis.window?.ArcadeSolo?.track?.('table',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:G,names:players}));
  let s=null,selected=null,choice=0,order=0,timer,toastTimer,audio,muted=false,warning=false;
  let popup='',pending=null,step=0,lesson='',visible=[];
  const warn=text=>{ $('warning').textContent=text; };
  const {load,save}=G.records(()=>localStorage,(reason,key)=>{
    if(reason==='corrupt') return warn(titles[key]+'记录损坏，已跳过。新开此模式会覆盖旧记录');
    warning=true;
    warn(reason==='read'?'无法读取本机记录，当前进度仅在本页保留':'本机无法保存新进度，离开页面后可能丢失');
  });
  for(const mode of Object.keys(slots)) slots[mode]=load(mode);
  muted=!!load('mute');
  function soundLabel() { $('sound').setAttribute('aria-pressed',String(!muted)); $('sound').textContent=muted?'音效关':'音效开'; }
  function initSound() {
    try {
      if(muted) return;
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
    } catch {}
  }
  function playSound(key) {
    if(!audio||muted) return;
    const notes={take:[410,625],stock:[300,490],pass:[270],drop:[370,180],knock:[330,494,659],
      win:[523,659,784,1047],lose:[415,349,277],deal:[262,392,523],tap:[660]};
    (notes[key]||notes.tap).forEach((f,i)=>{
      const t=audio.currentTime+i*(key==='win'||key==='lose'?0.13:0.055);
      const osc=audio.createOscillator(), gain=audio.createGain();
      osc.type=key==='drop'?'triangle':'sine';
      osc.frequency.setValueAtTime(f,t);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.082,t+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.24);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);osc.stop(t+.26);
    });
  }
  function toast(text='') {
    clearTimeout(toastTimer); $('message').textContent=text;
    if(text) toastTimer=setTimeout(()=>toast(),2400);
  }
  const active=on=>window.ArcadeSolo?.active(on);
  const live=()=>s && !s.result && !popup;
  const mine=()=>live() && s.turn===0;
  function close() {
    popup='';
    if(panel.open) panel.close();
    panel.innerHTML='';
  }
  function dialog(key,title,body) {
    clearTimeout(timer);active(false);toast();
    popup=key;panel.innerHTML='<h2 id="heading">'+title+'</h2>'+body;
    if(!panel.open) panel.showModal();
    panel.scrollTop=0;
  }
  function pause() {
    if(!live()) return;
    // A modal here would cover solo.js's notes or steal chat input focus.
    clearTimeout(timer);active(false);toast();popup='paused';
    $('pause').hidden=true;
    app.innerHTML='<section class="receipt"><div class="eyebrow">◆　海湾夜航　◆</div><h2>牌桌已暂停</h2><p>'+
      titles[s.mode]+' · 第 '+(s.history.length+1)+' 手　'+(warning?'本页保留进度':'已自动保存')+'</p><div class="buttons">'+
      btn('resume','继续游戏','gold')+btn('help','玩法')+btn('restart','重新开始')+btn('menu','回到菜单')+'</div></section>';
  }
  function help() {
    dialog(live()?'tableHelp':'help','金拉米 · 玩法',$('guide').innerHTML+'<div class="sticky">'+btn('back','知道了','gold')+'</div>');
    window.ArcadeSolo?.guide?.('#heading');
  }
  function back() {
    if(popup==='paused') return;
    const resume=popup==='tableHelp';
    close();
    if(resume) show();
    else if(s&&!s.result) {
      if($('pause').hidden) popup='paused';
      else pause();
    }
  }
  function request(mode,practice=false) {
    pending={mode,practice};
    if(slots[mode] && !G.over(slots[mode])) {
      dialog('confirm',practice?'同牌再练？':'重新开始？','<p>这会覆盖'+titles[mode]+'尚未结束的进度。'+
        (mode==='match'?'总分将归零。':'百分赛不受影响。')+'</p><div class="buttons">'+btn('back','取消')+btn('confirmed','确认开局','gold')+'</div>');
    } else start();
  }
  function start() {
    const {mode,practice}=pending;
    s=slots[mode]=practice?G.start('quick',s.deck,[],s.first):G.start(mode);
    begin();
  }
  function persist(){save(s.mode,G.pack(s));}
  function begin() {
    selected=null; choice=0;lesson='';order=0;
    close();persist();playSound('deal');show('deal');
  }
  function menu() {
    close();clearTimeout(timer);active(false);toast();s=null;
    $('pause').hidden=true;
    const tile=(mode,title,caption)=>{
      const x=slots[mode], playing=x&&!G.over(x);
      const line=playing?'第 '+(x.history.length+1)+' 手 · '+(x.result?'待发牌':x.turn?'白鹭行动':'你的回合')+
        (mode==='match'?'　'+x.scores.join(' ∶ '):''):caption;
      return '<div class="mode"><button class="launch '+(mode==='quick'?'gold':'')+'" data-do="'+(playing?'load':'new')+mode+'"><b>'+
        (playing?'继续'+titles[mode]:title)+'</b><small>'+line+'</small><i>›</i></button>'+
        (x?btn((playing?'new':'load')+mode,playing?'新开':'回看','secondary'):'')+'</div>';
    };
    app.innerHTML='<section class="poster"><div class="shine">✦</div><div class="intro"><div class="eyebrow">◆　海湾夜航　◆</div>'+
      '<h1>金拉米</h1><p class="tag">两人对决　／　你与电脑白鹭</p>'+
      tile('quick','单手局','打一手定胜负 · 快速开局')+tile('match','百分赛','先到 100 分 · 自动续存')+
      '<div class="tutorial">'+btn('help','新手教学　↗')+'<span>配成顺子或同点组<br>死牌 ≤ 10 即可敲牌</span></div></div></section>';
  }
  function face(c,cls='',interactive=false) {
    const tag=interactive?'button':'span';
    return '<'+tag+' class="card '+(G.suit(c)%2?'red ':'')+cls+'" aria-label="'+name(c)+(cls.includes('lock')?'，本轮不可弃':'')+'" '+
      (interactive?'data-do="select" data-card="'+c+'" aria-pressed="'+(c===selected)+'"':'role="img"')+'>'+
      window.SeatCard(G,c)+'</'+tag+'>';
  }
  function group(g) {return G.rank(g[0])===G.rank(g[1])?'set':'run';}
  function marked(c,x) {
    const g=x.melds.find(m=>m.includes(c));
    return g?group(g):'';
  }
  function describe(m,open=false) {
    if(!m) return '首张明牌已翻开';
    const who=players[m.who];
    if(m.action==='pass') return who+'让过首张明牌';
    if(m.action==='stock') return who+'摸暗牌'+(!m.who||open?' '+mini(m.c):'');
    return who+({take:'拿明牌 ',drop:'弃 ',knock:'敲牌，弃 '})[m.action]+mini(m.c);
  }
  function prompt() {
    if(s.turn) return '白鹭正在'+(s.phase==='discard'?'选牌':'看牌')+'…';
    switch(s.phase) {
      case 'offer':case 'reply':return '要首张明牌吗？拿牌或让过';
      case 'forced':return '双方都让过，请摸暗牌';
      case 'draw':return '摸一张暗牌，或拿走明牌';
      case 'discard':return selected===null?'点选一张手牌，预览弃后点数':'准备弃 '+mini(selected)+'　'+
        (preview().cost===0?'全配加 25！':preview().cost<=10?'可敲牌，小心反敲':'确认后轮到白鹭');
    }
  }
  function preview() {
    return G.layouts(s.hands[0].filter(c=>c!==selected))[choice];
  }
  function table() {
    const hand=s.hands[0], top=s.pile.at(-1), you=!s.turn, discard=you&&s.phase==='discard';
    const can=a=>you&&G.allowed(s).includes(a);
    const layouts=G.layouts(hand.filter(c=>c!==selected)), x=layouts[choice], picked=selected!==null;
    const canEnd=discard&&picked&&x.cost<=10;
    const cur=G.best(hand);
    visible=order===0?[...cur.melds.flat(),...cur.dead]:hand.slice().sort(order===1?(a,b)=>a-b:(a,b)=>G.rank(a)-G.rank(b)||a-b);
    const cards=visible.map(c=>face(c,marked(c,x)+(c===selected?' selected':'')+(discard&&c===s.drawn?' fresh':'')+
      (discard&&c===s.blocked?' lock':''),true)).join('');
    const last=s.moves.at(-1);
    const entry='<div class="score"><img src="crest.svg" alt="">' + (window.SeatPlays?.(s,1,G,false)||'') + '<div>电脑 · 白鹭<b>'+s.scores[1]+' 分</b></div></div>';
    const note=lesson || (last?.action==='drop'&&s.moves.at(-2)?.action==='take'?describe(s.moves.at(-2))+'，':'')+describe(last);
    const deck=(action,body,label)=>'<button data-do="'+action+'" class="stack" '+(can(action)?'':'disabled')+'>'+body+'<strong>'+label+'</strong></button>';
    return '<section class="table"><div class="rail">'+entry+'<div class="hiddenhand">'+
      '<span class="card back"></span>'.repeat(s.hands[1].length)+'</div><div class="round">'+titles[s.mode]+' · 第 '+(s.history.length+1)+' 手'+
      '<small>'+(s.mode==='match'?'目标 100 分':'一手定胜负')+'</small></div></div>'+
      '<div class="center">'+deck('stock','<span class="card back"></span>','摸暗牌 · '+s.stock.length)+
      '<div class="medal"><strong>♠</strong><small>第 '+(s.turns+1)+' 轮</small></div>'+
      deck('take',top===undefined?'<span class="card empty"></span>':face(top),'拿明牌')+'</div>'+
      '<div class="readout" aria-live="polite"><b>'+prompt()+'</b><div>'+note+'</div></div>'+
      '<div class="rack"><div class="metrics">' + (window.SeatPlays?.(s,0,G,true)||'') + '<strong>你　'+s.scores[0]+' 分</strong><span class="key"><i>顺子</i><i>同点组</i></span>'+
      '<span class="cost">'+(picked?'弃后':'当前')+'死牌 <b class="'+(x.cost<=10?'low':'')+'">'+x.cost+'</b></span>'+
      btn('sort',['自动分组','按花色','按点数'][order]+' ⇄')+'</div>'+
      '<div class="hand">'+cards+'</div></div>'+
      '<div class="actions">'+btn('log','牌谱')+btn('hint','提示','',!you)+
      (can('pass')?btn('pass','让过','gold'):discard?
        (canEnd&&layouts.length>1?btn('switch','分组 '+(choice+1)+'/'+layouts.length):'')+
        btn('drop','弃牌','gold',!picked)+btn('knock',picked&&!x.cost?'全配':'敲牌','coral',!canEnd):
        '<span>'+(you?'点牌堆摸牌':'等待对手')+'</span>')+'</div></section>';
  }

  function summary(x,who) {
    const whoTxt=players[who]+'　死牌 '+x.cost;
    return '<div class="spread"><b>'+whoTxt+'</b><div class="groups">'+
      x.melds.map((g,i)=>'<span class="cluster '+group(g)+'"><small>'+(group(g)==='set'?'同点':'顺子')+(i+1)+'</small>'+g.map(mini).join(' ')+'</span>').join('')+
      (x.dead.length?'<span class="cluster"><small>死牌</small>'+x.dead.map(mini).join(' ')+'</span>':'')+
      (x.off?.length?'<span class="cluster off"><small>贴牌</small>'+x.off.map(a=>mini(a.c)+' → 组'+(a.to+1)).join('　')+'</span>':'')+'</div></div>';
  }
  function ledger(){
    if(!s.history.length) return '';
    return '<details><summary>此前 '+s.history.length+' 手计分</summary>'+
      s.history.map((r,i)=>'<p>第 '+(i+1)+' 手　'+kinds[r.kind]+'　'+(r.winner===-1?'—':players[r.winner]+' +'+r.score)+'</p>').join('')+'</details>';
  }
  function result() {
    globalThis.ArcadeShowdown?.solo(s,G,players);
    const r=s.result, done=G.over(s), draw=r.winner===-1;
    const title=draw?'本手流局':(r.winner===0?'你':'白鹭')+(done&&s.mode==='match'?'赢得百分赛':'赢下本手');
    const knock=r.who, other=1-knock;
    const formula=draw?(s.stock.length<=2?'暗牌仅余两张':'已弃牌 100 次')+'，本手双方不得分':
      players[knock]+'弃 '+mini(s.pile.at(-1))+(r.kind==='gin'?' 全配，禁止贴牌':' 敲牌')+
      '　'+players[r.winner]+'得 '+r.score+' 分（差值 '+Math.abs(r.sides[0].cost-r.sides[1].cost)+
      (r.kind==='knock'?'':' + 奖励 25')+'）';
    return '<section class="receipt"><div class="eyebrow">'+titles[s.mode]+'　／　第 '+(1+s.history.length)+' 手</div>'+
      '<h2>'+title+'</h2><div class="tally">你　'+s.scores[0]+' <span>◆ '+kinds[r.kind]+' ◆</span> '+s.scores[1]+'　白鹭</div>'+
      '<p>'+formula+'</p>'+summary(r.sides[knock??0],knock??0)+summary(r.sides[draw?1:other],draw?1:other)+
      '<div class="buttons">'+btn(done?'restart':'next',done?'再来一局':'下一手','gold')+btn('review','逐步复盘')+
      btn('practice','同牌再练')+btn('menu','回到菜单')+'</div>'+ledger()+'</section>';
  }
  function review() {
    const copy=G.start(s.mode,s.deck,s.history,s.first);
    for(const m of s.moves.slice(0,step)) G.play(copy,m.action,m.c,m.choice);
    const m=copy.moves.at(-1);
    let detail='';
    if(copy.phase==='discard') {
      const actual=s.moves[step];
      const picks=G.options(G.view(copy)).sort((a,b)=>a.layout.cost-b.layout.cost);
      const chosen=picks.find(p=>p.c===actual.c);
      detail='<p>实弃 '+mini(actual.c)+' 后 '+chosen.layout.cost+' 点　最低可弃 '+mini(picks[0].c)+' 留 '+picks[0].layout.cost+' 点</p>';
    }
    dialog('review','逐步复盘　'+step+' / '+s.moves.length,
      '<p>'+describe(m,true)+'　暗牌剩 '+copy.stock.length+'</p>'+
      copy.hands.map((h,i)=>summary(copy.result?copy.result.sides[i]:G.best(h),i)).join('')+
      detail+'<div class="buttons">'+btn('prev','上一步','',step===0)+btn('forward','下一步','gold',step===s.moves.length)+
      btn('jump',step===s.moves.length?'回到开局':'跳到末尾')+btn('back','返回结算')+'</div>');
  }
  function history() {
    dialog('log','本手牌谱','<div class="log"><p>首张明牌 '+mini(s.deck[20])+'</p>'+
      s.moves.map((m,i)=>'<p>'+(i+1)+'　'+describe(m)+'</p>').join('')+'</div>'+ledger()+
      '<div class="sticky">'+btn('resume','继续游戏','gold')+'</div>');
    const log=panel.querySelector('.log');
    log.scrollTop=log.scrollHeight;
  }
  function animate(el,keyframes,ms) {
    if(!el?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate(keyframes,{duration:ms,easing:'cubic-bezier(.16,.76,.23,1)'});
  }
  function show(effect='') {
    clearTimeout(timer);
    $('pause').hidden=!!s.result;
    const old=new Map(Array.from(app.querySelectorAll('[data-card]'),el=>[el.dataset.card,el.getBoundingClientRect()]));
    const source=app.querySelector('[data-do="'+effect+'"]')?.getBoundingClientRect();
    app.innerHTML=s.result?result():table();
    active(!s.result);
    if(s.result) return;
    app.querySelectorAll('[data-card]').forEach((el,i)=>{
      const box=el.getBoundingClientRect(), prev=old.get(el.dataset.card);
      if(effect==='deal') animate(el,[{translate:'0 -110px',opacity:0,rotate:'-10deg'},{translate:'0 0',opacity:1,rotate:'0deg'}],300+36*i);
      else if(prev||source) {
        const origin=prev||source;
        animate(el,[{translate:(origin.left-box.left)+'px '+(origin.top-box.top)+'px'},{translate:'0 0'}],prev?175:350);
      }
    });
    if(effect==='drop') {
      const card=app.querySelector('[data-do="take"] .card'), rect=card.getBoundingClientRect();
      const origin=old.get(String(s.pile.at(-1))) || app.querySelector('.hiddenhand').getBoundingClientRect();
      animate(card,[{translate:(origin.left-rect.left)+'px '+(origin.top-rect.top)+'px',rotate:'16deg'},{translate:'0 0',rotate:'0deg'}],320);
    }
    if(s.turn) timer=setTimeout(()=>{
      if(live()&&s.turn) move(...G.decide(G.view(s)));
    },s.phase==='discard'?960:760);
  }
  function move(action,c=null,n=0) {
    if(!live()||!G.allowed(s).includes(action)) return;
    if(action==='drop'||action==='knock') {
      if(c===null||c===s.blocked||!s.hands[s.turn].includes(c)) return;
      if(action==='knock'&&G.best(s.hands[s.turn].filter(x=>x!==c)).cost>10) return toast('弃后死牌需在 10 点以内');
    }
    G.play(s,action,c,n);
    choice=0;selected=null;lesson='';
    playSound(s.result?(s.result.winner===1?'lose':s.result.winner===0?'win':'pass'):action);
    persist();show(action);
  }
  function select(c,toggle=true) {
    if(!mine()||s.phase!=='discard') return toast(s.turn?'请等白鹭行动':'请先摸牌或让过');
    if(s.blocked===c) return toast('刚拿的明牌不能马上弃掉');
    selected=toggle&&c===selected?null:c;choice=0;lesson='';
    playSound('tap');show();
  }
  function hint() {
    const [a,c]=G.decide(G.view(s));
    if(a==='knock'||a==='drop') {
      selected=c;choice=0;
      lesson=a==='knock'?(preview().cost===0?'全配阻止对手贴牌':'趁早敲牌，减少对手成组的机会'):
        '建议弃 '+mini(c)+'，兼顾死牌点数和成组机会';
    } else lesson={stock:'摸暗牌，保留更多选择',take:'拿明牌，能帮助成组或降低死牌',pass:'让过，等更合适的牌'}[a];
    show();
  }
  function handle(action,el) {
    initSound();
    switch(action) {
      case 'sound': muted=!muted;save('mute',muted);soundLabel();initSound();playSound('tap');break;
      case 'help':help();break;
      case 'pause':pause();break;
      case 'resume':close();show();break;
      case 'back':back();break;
      case 'menu':
        if(popup==='paused') {
          dialog('leave','回到菜单？','<p>'+(warning?'进度仅在本页保留，关闭页面可能丢失。':'本局已保存，可从菜单继续。')+
            '</p><div class="buttons">'+btn('back','取消')+btn('leave','回到菜单','gold')+'</div>');
        } else menu();
        break;
      case 'exit':
        el.disabled=true;
        location.assign(parentLink.href);
        break;
      case 'leave':menu();break;
      case 'newquick':case 'newmatch':request(action.slice(3));break;
      case 'loadquick':case 'loadmatch':
        s=slots[action.slice(4)];selected=null;choice=0;lesson='';order=0;show('deal');break;
      case 'confirmed':start();break;
      case 'restart':request(s.mode);break;
      case 'practice':request('quick',true);break;
      case 'next':s=slots.match=G.next(s);begin();break;
      case 'review':step=0;review();break;
      case 'prev':step--;review();break;
      case 'forward':step++;review();break;
      case 'jump':step=step===s.moves.length?0:s.moves.length;review();break;
      case 'log':history();break;
      case 'sort':order=(order+1)%3;show();break;
      case 'switch':choice=(choice+1)%G.layouts(s.hands[0].filter(x=>x!==selected)).length;show();break;
      case 'select':select(Number(el.dataset.card));break;
      case 'hint':if(mine()) hint();break;
      default:if(mine()) move(action,selected,choice);
    }
  }
  // Pause replaces the table, so the shared guard only covers live play.
  const parentLink=document.querySelector('.bar a');
  parentLink.addEventListener('click',event=>{
    if(popup!=='paused'||!s||s.result||event.defaultPrevented||event.button!==0||
      event.altKey||event.ctrlKey||event.metaKey||event.shiftKey) return;
    event.preventDefault();
    dialog('exit','离开牌桌？','<p>本局尚未结束。返回上一级会离开当前牌桌，'+
      (warning?'本页未保存的进度可能丢失。':'可从单人菜单继续，未确认的选牌不会保留。')+
      '</p><div class="buttons">'+btn('back','取消')+btn('exit','确认离开','gold')+'</div>');
  });
  document.addEventListener('click',event=>{
    const el=event.target.closest?.('button[data-do]');
    if(el && !el.disabled && (!popup||popup==='paused'||panel.contains(el))) handle(el.dataset.do,el);
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||popup||
      document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],a')||!live()) return;
    if(e.key==='Escape') { e.preventDefault();pause();return; }
    if(!mine()) return;
    if(e.key==='Enter' && e.target.closest?.('button')) return;
    if(s.phase==='discard'&&['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();initSound();
      const list=visible.filter(c=>c!==s.blocked);
      const dir=e.key==='ArrowLeft'?-1:1;
      select(list[selected===null?(dir===1?0:list.length-1):(list.indexOf(selected)+dir+list.length)%list.length],false);
      return;
    }
    const a={KeyD:'stock',KeyF:'take',KeyP:'pass',Enter:'drop',KeyK:'knock',KeyH:'hint'}[e.code];
    if(a&&(a==='hint'||G.allowed(s).includes(a))) {
      e.preventDefault();
      if((a==='knock'||a==='drop')&&selected===null) return toast('请先选择要弃的牌');
      handle(a);
    }
  });
  panel.addEventListener('cancel',e=>{e.preventDefault();back();});
  for(const type of ['arcade-pause','blur','pagehide']) window.addEventListener(type,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  window.BoardSolo={
    pending:v=>slots[v.mode]&&!G.over(slots[v.mode]),
    resume:v=>handle('load'+v.mode),start:v=>request(v.mode),
    learn:()=>{
      const examples=[...$('guide').content.querySelectorAll('.example')];
      dialog('help','试着组牌','<article class="guide">'+examples.map(el=>el.outerHTML).join('')+
        examples.at(-1).nextElementSibling.outerHTML+'</article>'+btn('back','知道了','gold'));
      window.ArcadeSolo?.guide?.('#heading');
    },
    setSound:on=>{muted=!on;soundLabel()}
  };
  soundLabel();menu();
})();
