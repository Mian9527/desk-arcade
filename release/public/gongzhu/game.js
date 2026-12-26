'use strict';
(()=>{
  const E=window.Gongzhu, $=s=>document.querySelector(s);
  const app=$('#app'),panel=$('#panel'),pause=$('#pause'),sound=$('#audio');
  const signs='♠♥♣♦',seats=['南','东','北','西'],bots=['','青竹','阿杏','白川'];
  const {tables,keys,face,suit}=E;
  const names=['猪','羊','变','红'];
  const title=c=>names[keys.indexOf(c)]||'';
  const fmt=n=>n>0?'+'+n:String(n);
  const points=n=>'<b class="'+(n<0?'minus':'plus')+'">'+fmt(n)+'</b>';
  const btn=(op,label,cls='',disabled=false)=>'<button data-do="'+op+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
  const who=i=>seats[i]+' · '+(E.human(g,i)?g.humans===1?'你':'玩家'+(g.humans===2?i/2+1:i+1):bots[i]);
  const modes=Object.keys(tables);
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
  let g=null,mode='home',humans=1,chosen=null,offers=[],message='',sort=0,quick=false;
  let shield=false,collect=false,timer,modal='',paused=false,pending=null,context;
  const memory={},prefix='gongzhu.v1.';
  function warning(msg){
    $('#storage').hidden=false;$('#storage').textContent=msg;
  }
  function read(k){
    if(Object.hasOwn(memory,k))return memory[k];
    try{return localStorage.getItem(prefix+k)}
    catch{warning('本机存储不可用，只在此页面保留进度。');return null}
  }
  function write(k,v){
    memory[k]=v;
    try{localStorage.setItem(prefix+k,v)}
    catch{warning('写入失败，最新进度仅在此页面有效。')}
  }
  const key=long=>long?'league':'short',slots={};
  for(const long of [false,true]){
    const raw=read(key(long)),game=E.load(raw);
    if(raw!==null&&(!game||game.long!==long))warning('有一桌存档损坏，已忽略。可重新开桌。');
    else if(game&&game.phase!=='end')slots[key(long)]=game;
  }
  function save(){
    const k=key(g.long);
    slots[k]=g.phase==='end'?null:g;
    write(k,E.save(g));
  }
  let audio=read('audio')!=='0';
  function audioText(){sound.textContent=audio?'音效开':'音效关'}
  audioText();
  function chime(...notes){
    if(!audio)return;
    try{
      context??=new (window.AudioContext||window.webkitAudioContext)();
      if(context.state==='suspended')context.resume().catch(()=>{});
      notes.forEach((freq,index)=>{
        const t=context.currentTime+.085*index,o=context.createOscillator(),a=context.createGain();
        o.frequency.setValueAtTime(freq,t);o.type='sine';
        a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.075,t+.009);
        a.gain.exponentialRampToValueAtTime(.001,t+.19);o.connect(a);a.connect(context.destination);
        o.start(t);o.stop(t+.2);
      });
    }catch{}
  }
  function report(on){window.ArcadeSolo?.active(on)}
  const selling=()=>g.phase==='sell'||g.phase==='first';
  const active=()=>g&&(collect||selling()||g.phase==='play');
  function clearPick(){chosen=null;offers=[];message=''}
  function close(){
    if(panel.open)panel.close();
    modal='';paused=false;
  }
  function open(type,name,content,buttons){
    clearTimeout(timer);report(false);modal=type;
    panel.innerHTML='<h2 id="heading">'+name+'</h2><section>'+content+'</section><footer>'+buttons+'</footer>';
    if(!panel.open)panel.showModal();
    panel.querySelector('section').scrollTop=0;
  }
  function pauseNow(){
    if(!active())return;
    clearTimeout(timer);report(false);
    if(panel.open)close();
    paused=true;
    pause.hidden=true;
    if(g.humans>1){shield=true;clearPick()}
    app.innerHTML='<section class="rest"><h2>暂歇一会</h2><p>'+tables[g.mode].name+' · 第 '+g.decks.length+' 副 · 已收 '+g.tricks.length+' 墩</p><div class="actions">'+
      btn('resume','继续牌局','gold')+btn('restart','整场重开')+btn('menu','保存回主菜单')+'</div></section>';
  }
  function back(){
    if(paused){panel.close();modal='';return}
    close();render();
  }
  function showHelp(){
    const table=tables[g?.mode||mode];
    open('help','拱猪怎么玩','<div class="intro"><strong>'+table.name+'</strong>　'+table.rule+'</div>'+$('#guide').innerHTML,btn('back','知道了','gold'));
    window.ArcadeSolo?.guide?.('#heading');
  }
  function menu(){
    const resumes=Object.values(slots).filter(Boolean).map(a=>btn('load-'+key(a.long),
      '继续'+(a.long?'千分场':'一副')+' · '+tables[a.mode].name+' · 第 '+(a.history.length+(a.phase==='between'?0:1))+' 副 ›','load')).join('');
    app.innerHTML='<section class="menu">'+
      '<div class="setup"><h2>挑一桌 <small>四席 · 每人十三张</small></h2><div class="modes">'+
      modes.map(m=>btn('set-'+m,tables[m].name,m===mode?'picked':'')).join('')+
      '</div><div class="rule">'+tables[mode].rule+'</div><h3>同屏人数 <small>空位由电脑入座</small></h3>'+
      '<div class="people">'+['单人','双人','三人','四人'].map((s,i)=>btn('num-'+(i+1),s,humans===i+1?'picked':'')).join('')+'</div>'+
      '<p class="tip">'+['','你坐南家，与三位电脑一起打。','两人分别坐南北，双明桌可合作。','玩家坐南、东、北，西家是电脑。','四人传屏，轮到自己再揭牌。'][humans]+'</p>'+
      '<div class="launch">'+btn('short','开一副','gold')+btn('league','千分场','jade')+'</div>'+
      '<p class="tip">一副 13 墩 · 千分场累加至'+(mode==='team'?'任一队到 ±1000':'有人到 −1000')+' · 自动保存</p>'+resumes+
      '</div></section>';
  }
  function begin(a){
    close();g=a;mode=g.mode;humans=g.humans;collect=false;
    shield=humans>1&&E.human(g,g.turn);
    clearPick();save();chime(392,523,659);render();
  }
  function ask(long,restart=false){
    pending={long,mode,humans};
    if(!slots[key(long)]&&!restart)return begin(E.start(mode,long,humans));
    open('confirm',restart?'整场重开？':'另开一桌？','<p>将替换'+(long?'千分场':'一副')+'的现有进度，从第一副重新发牌。</p>',
      btn('back','取消')+btn('new','重新发牌','gold'));
  }
  const viewer=()=>g.humans===1?0:!shield&&E.human(g,g.turn)&&!collect?g.turn:-1;
  globalThis.ArcadeTable?.watch(()=>{
    if(!g)return {};
    const me=viewer(),v=E.view(g,me);
    return {state:g,engine:E,names:who,me,human:i=>E.human(g,i),
      scores:E.score(g.mode,v.sales,g.piles).map(d=>'收牌 '+fmt(d.points)+' 分'),
      info:i=>g.long?'累计 '+fmt(g.total[i])+' 分':''};
  });
  const myTurn=()=>active()&&!paused&&!collect&&!shield&&E.human(g,g.turn);
  function scheduled(fn,ms){
    timer=setTimeout(()=>{if(!panel.open&&!document.hidden&&g)fn()},ms);
  }
  function render(){
    clearTimeout(timer);
    pause.hidden=!active();
    report(!!active()&&!panel.open&&!document.hidden);
    if(!g)return menu();
    if(!active())return result();
    board();
    if(panel.open)return;
    if(collect){
      scheduled(()=>{collect=false;render()},quick?410:1240);
    }else if(!E.human(g,g.turn)){
      scheduled(()=>play(E.hint(E.view(g,g.turn))),quick?100:g.phase==='sell'?280:505);
    }
  }
  function play(a){
    const n=g.tricks.length,was=g.phase;
    E.act(g,a);collect=g.tricks.length>n;
    clearPick();shield=g.humans>1&&E.human(g,g.turn);
    save();
    if(collect)chime(440,554);
    else if(was==='play'||a.length)chime(was==='sell'?660:320);
    render();
  }
  function sorted(v){
    return v.hand.slice().sort((a,b)=>sort===0?a-b:sort===1?E.rank(b)-E.rank(a)||a-b:
      Number(v.options.includes(b))-Number(v.options.includes(a))||a-b);
  }
  function badge(c,v){
    const sale=v.sales.find(s=>s.c===c),sel=offers.find(p=>p[0]===c);
    const x=sel?.[1]||sale?.x;
    return x?(g.mode==='boulder'&&x===2?'暗':'明')+'×'+x:title(c);
  }
  function card(c,v,held,extra=''){
    const legal=myTurn()&&v.options.includes(c),up=selling()?offers.some(p=>p[0]===c):chosen===c;
    const mark=badge(c,v);
    const cls='card '+(suit(c)%2?'red ':'')+(held?'held ':'')+(held&&!legal?'dim ':'')+
      (held&&up?'up ':'')+(held&&chosen===c?'aim ':'')+extra;
    return (held?'<button data-do="c-'+c+'" aria-label="'+face(c)+' '+mark+'" aria-pressed="'+up+'"'+
      (legal?'':' disabled'):'<div')+' class="'+cls+'">'+window.SeatCard(E,c)+
      (mark?'<small>'+mark+'</small>':'')+(held?'</button>':'</div>');
  }
  function salesLine(v){
    const values=E.values(g.mode,v.sales);
    return '<div class="sales">'+keys.map((c,k)=>{
      const sold=v.sales.find(s=>s.c===c);
      const value=[fmt(values.pig),fmt(values.sheep),'×'+values.times,'×'+values.red][k];
      return '<span class="'+(sold?'lit':'')+'">'+face(c)+title(c)+' '+value+
        (sold?' <strong>'+seats[sold.i]+(sold.auto?'补亮':sold.dark?'暗':'卖')+'</strong>':'')+'</span>';
    }).join('')+'</div>';
  }
  function seat(i,v,score){
    const p=g.piles[i],amt=p.filter(E.red).length;
    const marks=keys.slice(0,3).filter(c=>p.includes(c)).map(title).join(' ');
    const current=collect?g.tricks.at(-1).win===i:i===g.turn;
    return '<div class="seat s'+i+(current?' turn':'')+'"><div><strong>'+who(i)+'</strong> '+points(score.points)+'</div>'+
      '<small>♥ '+amt+'　'+marks+(v.hidden[i]?' 暗卖'+v.hidden[i]:'')+(g.long?'　累计 '+fmt(g.total[i]):'')+'</small></div>';
  }
  function info(v){
    if(collect){
      const t=g.tricks.at(-1),take=t.cards.filter(p=>E.point(p.c)).map(p=>face(p.c));
      return who(t.win)+' 收墩 · '+(take.join(' ')||'没有分牌');
    }
    if(!myTurn())return who(g.turn)+(selling()?' 正在考虑卖牌…':' 正在出牌…');
    if(message)return message;
    if(g.phase==='first')return v.options.length?'只看头张 · 现在亮 ×4，等齐牌再卖 ×2':'头张不能亮，点「等发牌」继续。';
    if(g.phase==='sell')return !v.options.length?'没有可以卖的牌，点「不卖」开始。':
      g.mode==='boulder'?'点牌切换 暗卖 ×2 → 明卖 ×4 → 不卖':'点亮牌可多选，卖出翻倍，也可不卖。';
    if(!g.history.length&&!g.tricks.length&&!g.trick.length&&g.mode==='home')return '第一副由你领出 ♣2。';
    if(!g.trick.length)return '你来领牌 · 卖过的牌同花首轮须留，单张例外';
    const led=suit(g.trick[0].c),win=E.winner(g.trick);
    return (suit(v.options[0])===led?'跟 '+signs[led]+' 同花色':'缺 '+signs[led]+'，可以任意垫牌')+' · '+seats[win.i]+'家 '+face(win.c)+' 暂大';
  }
  function board(){
    const id=viewer(),v=E.view(g,id),sell=selling(),early=g.phase==='first',cards=collect?g.tricks.at(-1).cards:g.trick;
    const scores=E.score(g.mode,v.sales,g.piles);
    const pass=shield&&!collect&&E.human(g,g.turn);
    const stage=sell?'<div class="call"><b>'+(early?'头张亮':'卖牌')+'</b><small>'+(early?'先定头张，再看余牌':'先看手牌，再定分值')+'</small></div>':
      E.seats.filter(i=>g.front?.[i]&&!cards.some(p=>p.i===i))
        .map(i=>card(g.front[i][0],v,false,'p'+i+' previous-play')).join('')+
      cards.map((p,k)=>card(p.c,v,false,'p'+p.i+(k===cards.length-1?' fresh':'')+(E.winner(cards).i===p.i?' high':''))).join('')+
      '<div class="seal">'+(cards.length?signs[suit(cards[0].c)]:'引')+'</div>';
    const hand=sorted(v);
    const tray=pass?'<div class="handoff"><b>请交给'+who(g.turn)+'</b>'+btn('reveal','查看手牌','gold')+'</div>':
      '<div class="notice" role="status">'+info(v)+'</div><div class="hand">'+hand.map(c=>card(c,v,true)).join('')+'</div>'+
      '<div class="controls">'+btn('sort','整理 · '+['花色','点数','可打'][sort],'',!hand.length)+
      btn('hint','提示','',!myTurn())+
      btn('send',early?(offers.length?'立即亮牌':'等发牌'):sell?(offers.length?'卖出 '+offers.length+' 张':'不卖'):chosen===null?'出牌':'出 '+face(chosen),'gold',!myTurn()||(!sell&&chosen===null))+'</div>';
    app.innerHTML='<section class="match"><div class="strip"><strong>'+tables[g.mode].name+' · '+(g.long?'千分场':'一副')+
      '</strong><span>第 '+g.decks.length+' 副　'+(sell?'卖牌':(g.tricks.length+(collect?0:1))+' / 13 墩')+'</span>'+
      btn('record','牌谱')+btn('speed',quick?'快速':'常速')+'</div>'+
      salesLine(v)+'<div class="felt">'+E.seats.map(i=>seat(i,v,scores[i])).join('')+
      '<div class="center">'+stage+'</div></div><div class="tray">'+tray+'</div></section>';
  }
  function ledger(){
    return '<h3>本场各副记分</h3><table><thead><tr><th>副</th>'+seats.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+
      g.history.map((h,i)=>'<tr><td>'+(i+1)+'</td>'+h.delta.map(n=>'<td>'+points(n)+'</td>').join('')+'</tr>').join('')+
      '<tr><th>累计</th>'+g.total.map(n=>'<th>'+points(n)+'</th>').join('')+'</tr></tbody></table>';
  }
  function record(){
    const v=E.view(g,active()?viewer():-1);
    const sold=v.sales.map(s=>seats[s.i]+' '+face(s.c)+(s.dark?' 暗':' 明')+'×'+s.x).join('　');
    const rounds=g.tricks.map((t,k)=>'<p><b>'+(k+1)+'</b>　'+t.cards.map(p=>seats[p.i]+face(p.c)).join('　')+' → '+seats[t.win]+'</p>');
    open('record','牌谱 · 第 '+g.decks.length+' 副','<p>'+tables[g.mode].rule+'</p><p>已知卖牌　'+(sold||'暂无')+'</p>'+
      E.seats.map(i=>'<p>'+who(i)+'　'+(g.piles[i].map(face).join(' ')||'尚无分牌')+'</p>').join('')+
      '<h3>已收的墩 · 最新在前</h3><div class="log">'+(rounds.reverse().join('')||'暂无')+'</div>'+
      (g.history.length?ledger():''),btn('back','返回','gold'));
  }
  function result(){
    globalThis.ArcadeShowdown?.solo(g,E,who);
    const best=Math.max(...g.total),winners=E.seats.filter(i=>g.total[i]===best);
    const scores=E.score(g.mode,g.sales,g.piles),over=g.phase==='end';
    const winText=winners.length===4?'四席平局':g.mode==='team'?(winners.includes(0)?'南北队':'东西队')+'胜出':
      g.humans===1&&winners.length===1?(winners[0]===0?'你赢了！':who(winners[0])+' 胜出'):
      winners.map(who).join('、')+(winners.length>1?' 并列第一':' 胜出');
    const last=g.history.at(-1);
    app.innerHTML='<section class="result"><small>'+tables[g.mode].name+'　·　第 '+g.history.length+' 副收官</small>'+
      '<h1>'+(over?winText:'本副结算')+'</h1><p>'+(over?'全场最高 '+fmt(best)+' 分':
        '暂居第一　'+winners.map(who).join('、')+'　'+fmt(best)+' 分')+'</p>'+
      salesLine(E.view(g,-1))+'<div class="scores">'+E.seats.map(i=>{
        const d=scores[i];
        const text=d.fixed?'满圈定分 +1000':d.bonus?'单收变压器 +'+d.bonus:
          '（红 '+fmt(d.h)+'　猪 '+fmt(d.q)+'　羊 '+fmt(d.j)+'）× '+d.x;
        const flip=g.mode==='swap'&&g.long&&g.total[i]===1000&&(g.history.at(-2)?.total[i]||0)+last.delta[i]===-1000;
        return '<article class="'+(winners.includes(i)?'lead':'')+'"><div><strong>'+who(i)+'</strong> '+
          (d.full?'猪羊满圈':d.all?'全红':'')+'　收牌 '+points(last.raw[i])+' 分</div><p>'+text+'</p><small>'+
          (g.piles[i].map(face).join(' ')||'没有分牌')+'</small><div>'+
          (g.mode==='team'?'本副合队 ':'本副 ')+points(last.delta[i])+' 分　'+(flip?'整千翻正　':'')+'累计 '+points(g.total[i])+' 分</div></article>';
      }).join('')+'</div><div class="actions">'+btn(over?'again':'next',over?'再来一场':'下一副','gold')+
      btn('record','牌谱')+btn('menu','回主菜单')+'</div></section>';
  }
  function cycle(c){
    const old=offers.find(p=>p[0]===c);
    offers=offers.filter(p=>p[0]!==c);
    if(!old)offers.push([c,g.phase==='first'?4:2]);
    else if(old[1]===2&&g.mode==='boulder')offers.push([c,4]);
    const val=E.values(g.mode,offers.map(([c,x])=>({c,x})));
    const labels=[fmt(val.pig),fmt(val.sheep),'×'+val.times,'全红桃 ×'+val.red];
    message=offers.length?'卖后 '+offers.map(p=>face(p[0])+' '+labels[keys.indexOf(p[0])]).join('　'):'本次不卖';
    chosen=offers.some(p=>p[0]===c)?c:null;
  }
  function select(c){
    if(!myTurn()||!E.legal(g).includes(c))return;
    if(selling())cycle(c);
    else if(chosen===c)return send();
    else {chosen=c;message='已选 '+face(c)+' · 再点一次或按回车出牌'}
    chime(523);board();
  }
  function send(){
    if(!myTurn())return;
    if(selling())play(offers);
    else if(chosen!==null)play(chosen);
    else if(E.legal(g).length===1)play(E.legal(g)[0]);
    else {message='请先选择一张可出的牌。';board()}
  }
  function suggest(){
    if(!myTurn())return;
    const v=E.view(g,g.turn),c=E.hint(v);
    if(selling()){
      offers=c;chosen=null;message=c.length?'建议卖 '+c.map(a=>face(a[0])).join(' ')+'，已选中，可再调整':
        g.phase==='first'?'建议等发牌，看齐再决定。':'建议不卖，保留首轮选择。';
    }else{
      chosen=c;
      const takes=E.winner(g.trick.concat({c,i:g.turn})).i===g.turn;
      message='建议 '+face(c)+' · '+(v.options.length===1?'只有这张能打':!g.trick.length?
        (suit(c)===0&&E.rank(c)<12?'试探黑桃，逼出猪':'从这门领出，留意缺门'):
        takes?'暂时最大，留意后家垫牌':'当前不会收墩，趁机走牌');
    }
    chime(659);board();
  }
  function dispatch(op){
    const [name,arg]=op.split('-');
    switch(name){
      case 'audio':audio=!audio;audioText();write('audio',audio?'1':'0');chime(523,784);break;
      case 'help':showHelp();break;
      case 'back':back();break;
      case 'leavePage':location.assign('./');break;
      case 'resume':close();render();break;
      case 'pause':pauseNow();break;
      case 'menu':
        if(paused){askLeave('leaveMenu');break}
        // Fall through after a completed game.
      case 'leaveMenu':close();g=null;collect=false;clearPick();render();break;
      case 'restart':ask(g.long,true);break;
      case 'set':mode=arg;menu();break;
      case 'num':humans=+arg;menu();break;
      case 'load':begin(slots[arg]);break;
      case 'short':case 'league':ask(name==='league');break;
      case 'new':begin(E.start(pending.mode,pending.long,pending.humans));break;
      case 'again':begin(E.start(g.mode,g.long,g.humans));break;
      case 'next':begin(E.next(g));break;
      case 'reveal':shield=false;board();break;
      case 'speed':quick=!quick;render();break;
      case 'sort':sort=(sort+1)%3;board();break;
      case 'record':record();break;
      case 'c':select(+arg);break;
      case 'hint':suggest();break;
      case 'send':send();break;
    }
  }
  function askLeave(action){
    open('leave','离开牌桌？','<p>'+(action==='leavePage'&&!$('#storage').hidden?'本机存储曾出现异常，离开后可能无法恢复进度。':'可从单人设置继续未完成的牌局。')+'</p>',
      btn('back','取消')+btn(action,'确认离开','gold'));
  }
  function click(e){
    // The shared table guard is detached while the pause screen replaces the board.
    if(paused&&!e.defaultPrevented&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&
       e.target.closest('a[href="./"]')){
      e.preventDefault();
      askLeave('leavePage');
      return;
    }
    const b=e.target.closest('button[data-do]');
    if(b&&!b.disabled)dispatch(b.dataset.do);
  }
  app.addEventListener('pointerdown',e=>{
    if(!myTurn()||!e.target.closest('.held:disabled'))return;
    const notice=$('.notice');
    if(notice)notice.textContent=selling()?'这张牌不能卖，请选亮起的牌或跳过。':'这张牌当前不能出，请选亮起的牌。';
  });
  [app,panel,$('header')].forEach(el=>el.addEventListener('click',click));
  panel.addEventListener('cancel',e=>{
    e.preventDefault();
    back();
  });
  window.addEventListener('keydown',e=>{
    if(!active()||panel.open||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
       e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||
       document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){e.preventDefault();if(paused)dispatch('resume');else pauseNow();return}
    if(!myTurn()||e.target.closest?.('button,a'))return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      const v=E.view(g,g.turn),a=sorted(v).filter(c=>v.options.includes(c));
      if(!a.length)return;
      const dir=e.key==='ArrowRight'?1:-1;
      chosen=a[chosen===null?(dir===1?0:a.length-1):(a.indexOf(chosen)+dir+a.length)%a.length];
      message=face(chosen)+(selling()?' · 空格切换卖牌，回车确认':' · 回车出牌');
      board();
    }else if(e.key==='Enter'){e.preventDefault();send()}
    else if(e.code==='Space'&&chosen!==null){e.preventDefault();select(chosen)}
  });
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pauseNow);
  document.addEventListener('focusin',e=>{if(e.target.id==='arcade-chat')pauseNow()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseNow()});
  render();
})();
