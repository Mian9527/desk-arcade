'use strict';
(()=>{
  const E=TwentyFour;
  const $=id=>document.getElementById(id);
  const names=['你','青团','小满','阿橘'];
  const speeds=['慢','中','快'];
  const button=(act,label,cls='',disabled=false)=>
    `<button data-act="${act}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`;
  const row=(...items)=>'<div class="row">'+items.join('')+'</div>';
  const big=(act,label)=>button(act,label,'primary wide');
  const back=button('home','返回菜单','link wide');
  const seconds=ms=>(ms/1000).toFixed(1)+' 秒';
  const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
  const tag=r=>E.rules[r].name;
  const goal=r=>r==='color'?'±24':'24';
  const title=c=>E.modes[c.mode]+(c.mode==='tour'?' · 第 '+(c.stage+1)+' 关':'');
  let db,storage;
  const warn=msg=>{ $('notice').textContent=msg; $('notice').hidden=false; };
  try { storage=window.localStorage; db=E.profile(storage.getItem('twentyfour.v1')); }
  catch { db=E.profile(); warn('无法读取存档，本次进度仅在当前页面保留。'); }
  if (db.broken) warn('旧存档损坏，已恢复初始设置。');
  function save() {
    if (!E.store(storage,db)) warn('本机无法保存，关闭页面会丢失本次进度。');
  }
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>session?.turn);
  let screen,session,chosen,op,ordered=false,message='',last,checkpoint=0,context;
  let pending,review=0,frame=0,animation,helpReturn;
  function sound(notes) {
    if (!db.sound) return;
    try {
      context??=new AudioContext();
      if (context.state==='suspended') context.resume().catch(()=>{});
      notes.forEach((note,i)=>{
        const osc=context.createOscillator(), env=context.createGain(), time=context.currentTime+.09*i;
        osc.type='sine';
        osc.frequency.value=note;
        env.gain.setValueAtTime(.001,time);
        env.gain.exponentialRampToValueAtTime(.105,time+.012);
        env.gain.exponentialRampToValueAtTime(.001,time+.36);
        osc.connect(env).connect(context.destination);
        osc.start(time); osc.stop(time+.38);
      });
    } catch { $('sound').textContent='音效不可用'; }
  }
  function change(view) {
    clearInterval(animation);
    screen=view;
    $('home').hidden=view!=='home';
    $('desk').hidden=view!=='play';
    $('page').hidden=view==='home' || view==='play';
    $('pause').hidden=view!=='play';
    window.ArcadeSolo?.active(view==='play');
    window.scrollTo(0,0);
  }
  function page(view,heading,html) {
    change(view);
    $('page').innerHTML='<div class="overline">锦 鲤 算 坊</div><h2>'+heading+'</h2>'+html;
  }
  function home() {
    change('home');
    const r=E.rules[db.rule];
    $('rules').innerHTML=Object.entries(E.rules).map(([id,t])=>
      button('rule-'+id,t.name,db.rule===id?'picked':'')).join('');
    $('detail').textContent=r.detail+' · 每题 '+r.base+' 分';
    $('pace').innerHTML=speeds.map((x,i)=>button('pace-'+i,x,db.pace===i?'picked':'')).join('');
    $('length').textContent='你与三台电脑 · '+r.max+' 轮　›';
    $('progress').textContent='逐关换桌 · '+db.stars.filter(Boolean).length+' / 24 关　›';
    $('stats').textContent='对战独胜 '+db.wins+' / '+db.games+' 局　·　闯关 '+db.stars.reduce((a,b)=>a+b,0)+' / 72 星';
    $('resume').hidden=!db.save;
    if (db.save) $('resume').textContent='继续游戏 · '+title(db.save.config)+' · '+tag(db.save.config.rule)+' ›';
  }
  function map() {
    page('map','锦鲤闯关','<p>各关自带桌规。过关得一星，不用提示再得一星，此时 45 秒内完成可满星。</p>'+
      E.chapters.map((name,i)=>`<div class="chapter">${name}<small>${tag(E.stageRule(i*6))}</small></div>
        <div class="levels">${db.stars.slice(i*6,i*6+6).map((n,j)=>{
          const k=i*6+j;
          return button('level-'+k,(k+1)+'<small>'+stars(n)+'</small>',n?'earned':'',k>0&&!db.stars[k-1]);
        }).join('')}</div>`).join('')+back);
  }
  function custom() {
    const r=E.rules[db.rule];
    page('custom','自选牌面','<p>'+tag(db.rule)+' · '+r.detail+'</p><p>输入 4 个 1～'+r.max+' 的点数，用空格或逗号隔开。花色依次为 ♠ ♥ ♣ ♦。人头牌用数字输入。</p>'+
      '<input id="ranks" aria-label="四张牌的点数" value="3 3 8 8" maxlength="26" autocomplete="off">'+
      '<p id="problem" role="status">也可以试试 1 2 3 4 或 1 1 1 1</p>'+big('deal','按此发牌')+back);
  }
  function help() {
    if (screen==='play') pause();
    helpReturn=screen;
    page('help','三步算到二十四',`
      <div class="lesson">1 ＋ 2 → 3　　3 ＋ 3 → 6　　6 × 4 → 24</div>
      <article>
      <p>拿到 A、2、3、4 时，依次点第一张牌、加号、第二张牌。得到的 3 还能用。照上面再合两次，四张各用一次才算赢。重复点选可取消，减除看先后，括号由合并顺序决定。</p>
      <p><b>牌桌</b>　A 为 1，人头通常算 11、12、13，「人头作一」都算 1。红负黑正桌的红桃、方块取负，目标也可为 −24。仅正整数桌禁止负数、零和分数。零永远不能作除数。</p>
      <p><b>报无解</b>　按原始四张判，报错本题即负。随手一局和竞速答对得桌面标分，提示后减半。随手一局不限时，可自选牌。闯关另计星。</p>
      <p><b>竞速</b>　五题比总分。与电脑同时看牌，倒计时结束由电脑抢答。无解题及时报对才得分，超时无人得分。每题重新洗牌。</p>
      <p><b>四人轮抽</b>　一副牌均分，四人每轮各随机亮一张。先算出得 1 分，提示后答对为 0 分。无解全员 0 分。整副用完比总分。</p>
      <p>对战中报错或放弃，有解时由最快电脑得分。对手由本机模拟，竞速、星级和提示扣分为本作设计。游戏自动保存一局。按 P 暂停，B 随手记。</p></article>
      `+big('return','知道了'));
    window.ArcadeSolo?.guide?.('#page>h2');
  }
  function request(config) {
    pending=config;
    if (db.save) {
      page('replace','开启新局？','<p>将替换「'+title(db.save.config)+'」的进度。已得星星与对战纪录会保留。</p>'+
        big('confirm','开始新局')+button('resume','继续原局','wide')+back);
    } else launch(config);
  }
  function launch(config) {
    session=E.start(config);
    db.save=session;
    save();
    ready();
  }
  function ready() {
    chosen=0; op=''; message=''; ordered=false;
    change('play');
    const s=session,c=s.config, r=E.rules[c.rule],multi=s.seats>1;
    $('mode').textContent=title(c)+(multi?'　'+(s.log.length+1)+' / '+s.hands.length:'');
    $('score').innerHTML=multi ? s.scores.map((n,i)=>'<span>'+names[i]+' <b>'+n+'</b></span>').join('') :
      '<span>'+(c.mode==='tour'?E.chapters[Math.floor(c.stage/6)]+' · 不提示且 45 秒内满星':'目标 '+goal(c.rule)+' · 每题 '+r.base+' 分')+'</span>';
    $('rule').textContent=tag(c.rule)+'　'+r.detail+(multi?'　·　'+(c.mode==='table'?'每轮 1 分，提示后 0 分':'每题 '+r.base+' 分，提示减半'):'');
    $('meter').hidden=!multi;
    last=performance.now(); checkpoint=last;
    updateTime(); render(); sound([392,523]);
  }
  function updateTime() {
    const s=session, t=s.turn.ms, limit=s.bot.clock;
    $('time').textContent=limit?'抢答 '+seconds(Math.max(0,limit-t)):'用时 '+seconds(t);
    $('time').classList.toggle('urgent',!!limit && limit-t<6000);
    if (limit) $('meter').value=(limit-t)/limit;
  }
  function clock() {
    if (screen!=='play') return false;
    const now=performance.now(), delta=Math.max(0,Math.floor(now-last));
    last+=delta;
    if (E.tick(session,delta)) { ended(); return false; }
    updateTime();
    if (now-checkpoint>5000) { save(); checkpoint=now; }
    return true;
  }
  function pause() {
    if (!clock()) return;
    save(); paused();
  }
  function paused() {
    page('paused','已暂停','<p>'+title(session.config)+' · '+tag(session.config.rule)+' · 本题 '+seconds(session.turn.ms)+'</p>'+
      big('resume','继续游戏')+button('retry','重开本局','wide')+button('home','保存回菜单','link wide'));
  }
  function list() {
    const a=session.nodes.slice();
    return ordered?a.sort((a,b)=>a.n*b.d-b.n*a.d):a;
  }
  function tile(x,i,interactive) {
    const a=interactive && op && session.nodes.find(n=>n.mask===chosen);
    const blocked=a && a!==x && !E.calc(a,op,x,session.config.rule);
    const attr=interactive?'button data-act="pick-'+x.mask+'" aria-pressed="'+(chosen===x.mask)+'"'+
      (blocked?' disabled title="'+(!x.n && op==='÷'?'除数不能为零':'结果必须为正整数')+'"':''):'div';
    return '<'+attr+' class="puzzleCard" aria-label="'+TwentyFourCards.label(x)+'">'+TwentyFourCards.content(x)+
      (interactive?'<small aria-hidden="true">'+(i+1)+'</small>':'')+'</'+(interactive?'button':'div')+'>';
  }
  function render() {
    const s=session, r=s.config.rule, a=list(), first=a.find(x=>x.mask===chosen);
    $('cards').innerHTML=a.map((x,i)=>tile(x,i,true)).join('');
    $('ops').innerHTML=E.ops.map((x,i)=>button('op-'+i,x,op===x?'on':'',!first || !a.some(b=>b!==first && E.calc(first,x,b,r)))).join('');
    for (const b of $('ops').children) b.setAttribute('aria-pressed',String(b.textContent===op));
    $('task').textContent=message || (a.length===1 ? '得到 '+E.fmt(a[0])+'，还差一点！撤销或重摆再试。' :
      first ? '已选 '+E.fmt(first)+(op?' '+op+' ？　请选择亮起的第二张牌':'　请选择运算符') :
      '选一张牌 → 选符号 → 再选一张牌　目标 '+goal(r));
    const frames=E.replay(s.initial,s.turn.moves,r);
    $('work').innerHTML=(frames.slice(1).map((frame,i)=>'<span>'+(i+1)+'　'+frame.at(-1).line+'</span>').join('')||
      '<span>每张只用一次 · '+(s.config.mode==='free'?'提示后得分减半':'无解按原始牌判定')+'</span>')+
      (s.turn.hint?'<span>已提示</span>':'');
    for (const b of $('actions').children) {
      b.disabled=['undo','reset'].includes(b.dataset.act)&&!s.turn.moves.length;
      if (b.dataset.act==='sort') b.textContent=ordered?'原序':'理牌';
      if (b.dataset.act==='hint') b.textContent=s.turn.hint?'再提示':'提示';
    }
  }
  function interact(act,arg) {
    const s=session;
    message='';
    switch(act) {
      case 'pick': {
        const x=s.nodes.find(t=>t.mask===arg);
        if (!x) return;
        if (chosen===arg) { chosen=0; op=''; }
        else if (!op) { chosen=arg; sound([440]); }
        else {
          const n=s.log.length;
          if (!E.play(s,[chosen,op,arg])) {
            message=!x.n && op==='÷'?'不能除以零，请改选。':'此桌每一步都要得到正整数。';
            sound([175,131]);
          } else {
            if (s.log.length!==n) { ended(); return; }
            chosen=0; op=''; sound([523,659]);
          }
        }
        break;
      }
      case 'op':
        if (!chosen || $('ops').children[arg]?.disabled) return;
        op=op===E.ops[arg]?'':E.ops[arg]; sound([587]); break;
      case 'sort': ordered=!ordered; break;
      case 'undo': case 'reset': E.undo(s,act==='reset'); chosen=0; op=''; sound([330]); break;
      case 'hint': message=E.hint(s); chosen=0; op=''; sound([784]); break;
      case 'none': E.settle(s,'none'); ended(); return;
      case 'give':
        save();
        page('give','结束本题？','<p>可在结算查看解法。有解时，对战分给最快的电脑。</p>'+
          big('resume','继续游戏')+button('pass','放弃并看解法','wide'));
        return;
      default:return;
    }
    save(); render();
  }
  function ended() {
    const s=session,c=s.config,t=s.log.at(-1);
    if (E.finished(s)) {
      if (s.seats>1) {
        db.games++;
        if (E.verdict(s)==='夺得第一') db.wins++;
      }
      if (c.mode==='tour') db.stars[c.stage]=Math.max(db.stars[c.stage],t.stars);
      db.save=null;
    }
    save();
    sound(t.right?[523,659,784,1047]:[392,294,196]);
    review=s.log.length-1;
    result(true);
  }
  function result(showSummary=false) {
    const s=session, c=s.config, t=s.log[review], done=E.finished(s), r=c.rule;
    const initial=E.board(s.hands[review],r);
    const path=t.why==='solve'?t.moves:E.solve(initial,r);
    const why={solve:'算对了',pass:'放弃本题',time:path?'电脑抢先':'无解题超时',none:t.right?'无解判断正确':'误报无解'}[t.why];
    const detail=t.winner<0?'无人得分':names[t.winner]+' +'+t.points+' 分';
    const score=s.seats>1?'<div class="totals">'+s.scores.map((n,i)=>names[i]+' '+n).join('　')+'</div>':'';
    const tab=s.log.length>1?'<div class="rounds">'+s.log.map((x,i)=>button('review-'+i,i+1,review===i?'picked':x.right?'earned':'')).join('')+'</div>':'';
    let next=big('next','下一题');
    if (done) {
      if (c.mode==='tour') next=(t.right && c.stage<23?big('advance','下一关'):big('again','重试本关'))+
        button('tour',db.stars.every(Boolean)?'全关通过 · 选关摘星':'返回选关','wide');
      else next=big('again',c.custom?'再练一次':'再来一局')+(c.custom?button('custom','换一组牌','wide'):'');
    }
    page('result',done?E.verdict(s):why,
      (c.mode==='tour'?'<div class="stars">'+stars(t.stars)+'</div>':'')+score+tab+
      '<p class="summary">'+(s.seats>1?'第 '+(review+1)+' 题 · ':'')+why+' · '+seconds(t.ms)+' · '+detail+
      (t.hint?' · 已提示':'')+'</p><p class="sub">'+tag(r)+' · '+(c.mode==='table'?'每题 1 分，提示后 0 分':'每题 '+E.rules[r].base+' 分，提示减半')+'</p>'+
      '<div class="replay"><div id="showcards"></div><div id="equation"></div></div>'+
      (path?row(button('prev','上一步'),button('auto','解法回放'),button('forward','下一步')):'')+
      next+(done?back:button('home','保存回菜单','link wide')));
    function show(k) {
      frame=k;
      const a=frames[k];
      $('showcards').innerHTML=a.map((x,i)=>tile(x,i,false)).join('');
      $('equation').textContent=!path?'已检查所有合并顺序，本桌无解。':k===3?
        '3 / 3　'+a[0].line+'　·　'+a[0].expr.slice(1,-1)+' = '+E.fmt(a[0]):k?k+' / 3　'+a.at(-1).line:'原始牌 · 目标 '+goal(r);
      if (path) {
        $('page').querySelector('[data-act="prev"]').disabled=k===0;
        $('page').querySelector('[data-act="forward"]').disabled=k===3;
      }
    }
    const frames=E.replay(initial,path||[],r);
    show(0);
    if (showSummary && globalThis.ArcadeShowdown) {
      // The replay also has a “下一步” button. Only offer round actions here.
      const final=frames.at(-1)[0];
      const equation=t.why==='solve' ? final.expr.slice(1,-1)+' = '+E.fmt(final)+'　·　' : '';
      ArcadeShowdown.show({
        rows:[],common:ArcadeShowdown.problem(initial),
        title:done?E.verdict(s):t.winner<0?'无人得分':names[t.winner]+' 得分',
        detail:equation+$('page').querySelector('.summary').textContent,
        actions:[$('page').querySelector('[data-act="home"]'),$('page').querySelector('.primary')]
      });
    }
    if (path) {
      const controls=$('page').querySelector('.row');
      const stop=()=>{clearInterval(animation);animation=null;controls.children[1].textContent='解法回放';};
      stop();
      controls.addEventListener('click',e=>{
        const key=e.target.dataset.act;
        if (key==='auto') {
          if (animation) {stop();return;}
          show(0);
          controls.children[1].textContent='停止回放';
          animation=setInterval(()=>{show(frame+1);if(frame===3) stop();},1100);
        } else if (key==='forward' || key==='prev') {
          stop(); show(Math.max(0,Math.min(3,frame+(key==='forward'?1:-1))));
        }
      });
    }
  }
  function action(key) {
    const [act,v]=key.split('-'),arg=Number(v);
    if (act==='sound') {
      db.sound=!db.sound; $('sound').textContent=db.sound?'音效开':'音效关'; sound([523,784]); save(); return;
    }
    if (act==='help') { if (screen!=='help') help(); return; }
    if (act==='pause') { pause(); return; }
    if (screen==='play') {
      if (clock()) interact(act,arg);
      return;
    }
    switch (act) {
      case 'home': home(); break;
      case 'return':
        if (helpReturn==='result') result();
        else if (helpReturn==='map') map();
        else if (helpReturn==='custom') custom();
        else if (helpReturn==='paused'||helpReturn==='give') paused();
        else home();
        break;
      case 'rule': db.rule=v; save(); home(); break;
      case 'pace': db.pace=arg; save(); home(); break;
      case 'free': case 'race': case 'table': request({mode:act,rule:db.rule,pace:db.pace}); break;
      case 'tour': map(); break;
      case 'level': request({mode:'tour',stage:arg}); break;
      case 'custom': custom(); break;
      case 'deal': {
        const a=$('ranks').value.trim().split(/[\s，,、]+/);
        if (a.length!==4 || !a.every(n=>/^\d{1,2}$/.test(n)&&+n>=1&&+n<=E.rules[db.rule].max)) {
          $('problem').textContent='请按当前桌规填写四个有效点数。'; return;
        }
        request({mode:'free',rule:db.rule,custom:a.map(Number)}); break;
      }
      case 'resume': session=db.save; ready(); break;
      case 'retry': request(session.config); break;
      case 'confirm': launch(pending); break;
      case 'pass': E.settle(session,'pass'); ended(); break;
      case 'review': review=arg; result(); break;
      case 'next': ready(); break;
      case 'advance': launch({mode:'tour',stage:session.config.stage+1}); break;
      case 'again': launch({...session.config,seed:Date.now()>>>0}); break;
    }
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest?.('button[data-act]');
    if (el && !el.disabled && el.closest('main,header')) action(el.dataset.act);
  });
  window.addEventListener('keydown',e=>{
    if (screen!=='play'||e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')||document.querySelector('dialog[open]')) return;
    let k=e.key.toLowerCase();
    if (/^[1-4]$/.test(k)) {
      const x=list()[Number(k)-1]; if (x) k='pick-'+x.mask; else return;
    } else k=({'+':'op-0','-':'op-1','*':'op-2','/':'op-3',z:'undo',p:'pause',escape:'pause'})[k];
    if (k) { e.preventDefault(); action(k); }
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
  $('sound').textContent=db.sound?'音效开':'音效关';
  setInterval(clock,100);
  home();
})();
