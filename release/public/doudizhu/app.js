'use strict';
(() => {
  const L=Landlord, $=id=>document.getElementById(id), root=$('game');
  const memory={}, prefix='doudizhu.v1.';
  function read(k){
    if(k in memory) return memory[k];
    try{return localStorage.getItem(prefix+k)}
    catch{warn();return null}
  }
  function write(k,v){
    memory[k]=v;
    try{localStorage.setItem(prefix+k,v)}
    catch{warn()}
  }
  function warn(){ $('warning').textContent='存储不可用，本页可玩，关闭后进度可能丢失' }
  const slots={};
  for(const length of [1,6]){
    const raw=read(length);
    slots[length]=L.restore(raw);
    if(raw&&slots[length]?.rounds!==length){
      slots[length]=null;
      $('warning').textContent='有一份存档损坏，已跳过';
    }
  }
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:L,names:seat,me:s.humans===1?0:visible,info:role}));
  let s=null,mode='score',humans=1,sound=read('sound')!=='0',audio,timer,
    panel='',pending=0,visible=-1,sort=0,selected=[],variants=[],variant=0,
    tips=[],hintIndex=-1,guide='',fast=false;
  const faces=L.labels, titles=['单局速玩','六局夜赛'];
  const signed=n=>n>0?'+'+n:String(n);
  const seat=i=>L.name(s,i);
  const role=i=>s.land<0?'待定':i===s.land?'地主':'农民';
  const human=()=>s.turn<s.humans;
  const btn=(doWhat,label,cls='',disabled=false)=>'<button data-do="'+doWhat+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const live=()=>s&&s.phase!=='end'&&!panel;
  const canPick=()=>live()&&s.phase==='play'&&human();
  const tableName=m=>L.tables[m][0];
  function tone(notes){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      notes.forEach((hz,i)=>{
        const t=audio.currentTime+i*.083, osc=audio.createOscillator(),gain=audio.createGain();
        osc.type='triangle';osc.frequency.value=hz;
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.07,t+.01);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
        osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.23);
      });
    }catch{}
  }
  function menu(){
    return '<section class="home"><div class="art"></div><article><div class="eyebrow">江 城 夜 渡　 /　 家 庭 积 分</div>'+
      '<h1>斗地主<small>牌<br>局</small></h1><div class="tables">'+
      Object.keys(L.tables).map(m=>btn('table-'+m,tableName(m),m===mode?'chosen':'')).join('')+'</div>'+
      '<p class="summary">'+L.tables[mode][1]+'</p>'+
      '<div class="row options">'+btn('humans',humans===1?'单人对电脑　↻':humans+' 人同屏　↻')+
      '<span>'+(mode==='double'?4:3)+' 人桌 · '+((mode==='double'?4:3)-humans)+' 位电脑</span></div>'+
      '<div class="row launch">'+btn('new-1',titles[0],'gold')+btn('new-6',titles[1])+'</div>'+
      [1,6].map(n=>{
        const a=slots[n];
        if(!a||a.phase==='end'&&a.round===n)return '';
        return btn('load-'+n,'继续'+(n===1?'单局':'夜赛')+'　'+tableName(a.mode)+' · '+a.round+'/'+n+' 局　›','resume');
      }).join('')+'<p class="foot">两种进度分别自动保存 · 先出完的一方获胜</p></article></section>';
  }
  function card(id,as,pick=false){
    const r=L.rank(id), wild=r===s.wild, red=r===17||(r<=15&&id%4%2===1);
    const suit=r>15?'✦':['♠','♥','♣','♦'][id%4], face=faces[r];
    const on=selected.includes(id),tag=pick?'button':'span';
    return '<'+tag+' class="card '+(red?'red ':'')+(wild?'wild ':'')+(on&&pick?'up':'')+'" '+
      (pick?'data-id="'+id+'" aria-label="'+face+suit+'" aria-pressed="'+on+'"'+(canPick()?'':' disabled'):'')+'>'+
      window.SeatCard(L,id)+
      (wild?'<small>'+(as&&as!==r?faces[as]:'赖')+'</small>':'')+'</'+tag+'>';
  }
  function strip(ids,as=[],cls=''){
    return '<div class="strip '+cls+'">'+ids.map((id,i)=>card(id,as[i])).join('')+'</div>';
  }
  function describe(m){
    const a=m.as.slice().sort((x,y)=>x-y);
    return m.type+' · '+faces[m.high]+(s.wild&&m.ids.some(id=>L.rank(id)===s.wild)?' 〔'+a.map(r=>faces[r]).join(' ')+'〕':'');
  }
  function hand(i){
    const ids=s.hands[i].slice(),g=L.groups(ids);
    ids.sort((a,b)=>{
      const x=L.rank(a),y=L.rank(b);
      if(sort===1)return x-y||a-b;
      return (sort===2?g[y].length-g[x].length:0)||y-x||a-b;
    });
    const rows=Math.ceil(ids.length/(innerWidth<360?9:innerWidth<701?12:innerWidth<1000?18:22));
    const columns=Math.ceil(ids.length/rows);
    let html='';
    for(let k=0;k<ids.length;k+=columns){
      const row=ids.slice(k,k+columns);
      html+='<div class="rack" style="--n:'+row.length+'">'+row.map(id=>card(id,null,true)).join('')+'</div>';
    }
    return '<div class="hand">'+html+'</div>';
  }
  function portrait(i){
    const recent=s.marks[i]||'';
    return '<div class="seat s'+i+(i===s.turn?' current':'')+'">' + (window.SeatPlays?.(s,i,L,false)||'') + '<div class="crest">'+['竹','鹭','桂','狐'][i]+'</div><div>'+
      '<b>'+seat(i)+' <small>'+role(i)+'</small></b><span class="'+(s.hands[i].length<=2?'alarm':'')+'">'+s.hands[i].length+
      ' 张　'+signed(s.scores[i])+' 分</span></div><div class="mark">'+(i===s.turn?'思考中…':recent.split(' ')[0])+'</div></div>';
  }
  function board(){
    const me=s.humans===1?0:visible;
    const others=s.hands.map((_,i)=>i).filter(i=>i!==me);
    const v=L.view(s),turn=human(), top=s.top;
    const cue=turn?(s.phase==='play'?top?'同型压过，或不出':'自由领出，不可过牌':
      s.phase==='show'?'地主可公开余牌，整局翻倍':
      s.phase==='grab'?'抢下地主再翻倍':L.choices(v).length===1?'双王在手，必须叫满':'先看手牌，再决定是否做地主'):
      seat(s.turn)+' 正在'+({play:'出牌',bid:'叫牌',show:'选择明暗',grab:'抢地主'})[s.phase]+'…';
    const last=s.record.slice(-2).map(a=>'<span>'+a+'</span>').join('');
    return '<section class="board"><div class="bar"><b>'+tableName(s.mode)+'　'+s.round+'/'+s.rounds+' 局</b>'+
      (s.land<0?'<span>底牌待揭</span>':strip(s.bottom,[],'bottom'))+
      '<span>'+(s.wild?'赖 '+faces[s.wild]+'　':'')+(s.bid||'–')+' 分 × '+L.multiplier(s)+'</span></div>'+
      '<div class="seats">'+others.map(portrait).join('')+'</div>'+
      (s.open?'<div class="shown"><b>'+seat(s.land)+' 明牌</b> '+s.hands[s.land].map(L.rank).sort((a,b)=>b-a).map(r=>faces[r]).join(' ')+'</div>':'')+
      '<div class="pond">'+(top?'<div class="lead">'+seat(s.leader)+' · '+describe(top)+'</div>'+
        strip(top.ids,top.as,'trick'+(top.ids.length>12?' many':'')):
        '<h2>'+(s.phase==='play'?seat(s.turn)+' 领出':s.phase==='show'?'地主定局':s.phase==='grab'?'抢地主':s.mode==='grab'?'叫地主':'叫分')+'</h2>')+
        '<div class="last">'+last+'</div></div>'+
      '<div class="dock"><div id="cue" aria-live="polite">'+cue+'</div><div class="controls" id="controls">'+
      (!turn?btn('fast',fast?'恢复常速':'加快节奏'):s.phase!=='play'?L.choices(v).map((a,i)=>btn('bid-'+i,a,i?'gold':'')).join(''):'')+
      '</div><div class="myline">' + (window.SeatPlays?.(s,me,L,true)||'') + ''+(me>=0?'<b>'+seat(me)+' · '+role(me)+'　'+s.hands[me].length+' 张　'+signed(s.scores[me])+' 分</b>'+
      btn('sort','理牌 · '+['降序','升序','分组'][sort]):'<b>电脑回合 · 手牌保密</b>')+'</div>'+
      (me>=0?hand(me):'')+'</div></section>';
  }
  function score(){
    globalThis.ArcadeShowdown?.solo(s,L,seat);
    const r=s.result,final=s.round===s.rounds, winners=s.scores.map((x,i)=>x===Math.max(...s.scores)?seat(i):'').filter(Boolean);
    const won=s.humans===1&&((s.land===0)===r.landlordWins);
    return '<div class="eyebrow">'+tableName(s.mode)+'　'+s.round+' / '+s.rounds+' 局</div><h2>'+
      (s.humans===1?(won?'你赢了':'惜败'):(r.landlordWins?'地主胜':'农民胜'))+
      (r.spring?' · '+r.spring:'')+'</h2><p>'+seat(r.i)+(r.stranded?' 只剩赖子，所在一方判负':' 率先出完')+'，'+(r.landlordWins?'地主':'农民')+'获胜。</p>'+
      '<div class="calc">底分 '+s.bid+' × 抢牌 '+2**s.grabs+' × 明牌 '+(s.open?2:1)+' × 炸弹 '+s.bombs+' × 春天 '+(r.spring?2:1)+' = 每位农民 '+r.unit+
      ' 分<br>'+(s.factors.map(([type,f])=>type+' ×'+f).join('　')||'本局无炸弹')+(s.mode==='wuhan'?'（炸弹最高 64 倍）':'')+'</div>'+
      '<table><thead><tr><th>座位</th><th>余牌</th><th>本局</th><th>累计</th></tr></thead><tbody>'+
      s.scores.map((x,i)=>'<tr><td>'+seat(i)+' · '+role(i)+'</td><td>'+s.hands[i].length+'</td><td>'+signed(r.delta[i])+'</td><td>'+signed(x)+'</td></tr>').join('')+
      '</tbody></table>'+(s.rounds===6?'<p>'+(final?'夜赛冠军':'暂时领先')+' · '+winners.join('、')+'</p>':'')+
      '<div class="row">'+btn('home','回牌馆')+btn('log','复盘')+btn(final?'again':'next',final?'再来一场':'下一局','gold')+'</div>';
  }
  function help(){
    return `
    <p>轮流行动。地主拿底牌先出，其余人联手，有一人先走完就全队赢。点牌抬起，点「出牌」确认。可横划多选，点「提示」轮换推荐组合，癞子有多解时可换型。</p>
    <h3 data-manual>开局与抢牌</h3>
    <p>起叫座位按局轮换。叫分必须加高，叫满 3 分或其他人连续放弃即定庄。抢地主桌以 1 分起，叫过“不叫”的人退出，首叫后余家各抢一次，有人抢才可回抢。全员不叫重发一次，再流局由新起叫者以 1 分接庄。地主出牌前可选明牌，公开手牌并翻倍。</p>
    <h3>认牌与跟牌</h3>
    <p>3 最小，依次到 A、2、小王、大王。花色不分大小。跟牌要同类型、同长度，主牌点数更高。其余人连续不出，最后出牌者自由领出。曾经过牌也能再跟。</p>
    <p>单张、对子、三张、三带一或一对。顺子至少五张，连对至少三对，飞机至少两组连续三张。连续牌到 A 为止。飞机可以每组带一单或一对，例如 33344477 或 3334447799。单翅同点最多两张，不能同时带大小王。对子翅膀不能同点，翅膀不能与主牌同点。</p>
    <p>四张可带两个不同点单张或两种对子，不算炸弹，不可同时带双王。裸四张炸普通牌，火箭（大小王）最大。同级炸弹先比张数再比点数。</p>
    <h3>各桌差异</h3>`+Object.values(L.tables).map(([t,d])=>'<p><b>'+t+'</b>　'+d+'</p>').join('')+`
    <p>单癞子和武汉桌均不替王。单癞子混搭时可替 3 至 2，火箭 ＞ 纯癞炸 ＞ 硬炸 ＞ 软炸。武汉参考当地一种玩法，底牌第二张为 2 或王时用 3 作赖。主牌不能全赖，软四不能带牌，四张只能带两单。炸弹合计最高 64 倍。自定收尾规则为任一人打完只余赖子，本方立即判负，不算春天。</p>
    <p>双副不带单，三张与飞机仍可带对，同色王可作对子。四至八张同点可炸，火箭要集齐四王。</p>
    <h3>家庭积分</h3>
    <p>底分乘所有倍率是每位农民的得失，地主反向合计。地主赢且农民全没出过为春天，农民赢且地主仅出过一次为反春，均翻倍。六局夜赛按累计分排位，可并列。</p>
    <p>各桌为民间玩法选编。轮庄、重发保底、明牌时机、双副春天与赛制为本馆约定。电脑只按自己的牌和公开情况判断。多人同屏请轮流接手。</p>
    <p>键盘 H 提示、Enter 出牌、空格过牌、Esc 暂停，B 随手记。切走窗口会暂停，回来后请手动继续。</p>`;
  }

  function layer(){
    const heading=title=>'<div class="sheetHeading"><h2>'+title+'</h2>'+btn('close','返回','back')+'</div>';
    if(panel==='help')return heading('一局上手')+help()+btn('close','知道了','gold');
    if(panel==='log')return heading('本局牌谱')+
      (s.record.length?'':'<p>第一手还没叫。这里将按时间倒序记录本局行动。</p>')+
      s.record.slice().reverse().map((m,i)=>'<div class="entry">'+(s.record.length-i)+'　'+m+'</div>').join('')+
      (s.phase==='end'?'<h3>各家余牌</h3>'+s.hands.map((h,i)=>'<p>'+seat(i)+'　'+(h.map(id=>faces[L.rank(id)]).join(' ')||'出完')+'</p>').join(''):'');
    if(panel==='pass') return '<h2>请交给 '+seat(s.turn)+'</h2><p>其他人请移开视线，确认后显示手牌。</p><div class="row">'+btn('pause','暂停')+btn('reveal','查看我的牌','gold')+'</div>';
    if(panel==='overwrite')return '<h2>换一场新牌？</h2><p>将替换未完成的'+(pending===1?'单局':'六局夜赛')+'存档，另一种进度保留。</p><div class="row">'+btn('close','取消')+btn('start','确认开局','gold')+'</div>';
    if(panel==='restart')return '<h2>放弃这一场？</h2><p>本场累计分和当前手牌都会重置。</p><div class="row">'+btn('pause','返回')+btn('again','重新开局','gold')+'</div>';
    if(panel==='pause')return '<h2>暂歇一刻</h2><p>'+tableName(s.mode)+' · 第 '+s.round+' 局</p><div class="row">'+btn('home','回牌馆')+btn('restart','重开')+btn('close','继续对局','gold')+'</div>';
    return score();
  }
  function refresh(){
    if(!canPick())return;
    const m=variants[variant];
    $('controls').innerHTML=btn('clear','清空','',!selected.length)+btn('hint','提示')+
      btn('skip','不出','',!s.top)+(variants.length>1?btn('variant','换型'):'')+btn('play','出牌','gold',!m);
    const stuck=m&&s.mode==='wuhan'&&s.hands[s.turn].length>selected.length&&s.hands[s.turn].every(id=>selected.includes(id)||L.rank(id)===s.wild);
    $('cue').textContent=stuck?'注意 · 只剩赖子会判负！':guide|| (m?describe(m)+(variants.length>1?'　'+(variant+1)+'/'+variants.length:''):
      selected.length?'无法这样出牌，请调整牌型或点提示':s.top?'同型压过，或不出':'自由领出，不可过牌');
    for(const b of root.querySelectorAll('[data-id]')){
      const on=selected.includes(+b.dataset.id);
      b.classList.toggle('up',on);b.setAttribute('aria-pressed',on);
    }
  }
  function choose(ids,prefer){
    selected=ids;guide='';variants=L.moves(ids,s,true);
    variant=Math.max(0,variants.findIndex(m=>L.key(m)===prefer));
    refresh();
  }
  function draw(){
    clearTimeout(timer);
    window.ArcadeSolo?.active(!!live());
    $('brand').textContent=s?'斗地主':'江城夜渡';
    $('sound').textContent='音效'+(sound?'开':'关');
    $('book').hidden=!s||!!panel;
    $('pause').hidden=!live();
    root.innerHTML=panel||s?.phase==='end'?'<section class="veil"><article class="sheet" role="region">'+layer()+'</article></section>':s?board():menu();
    refresh();
    if(live()&&!human()){
      timer=setTimeout(()=>{if(live()&&!human()) advance(L.ai(L.view(s)))},fast?300:920);
    }
  }
  function safeView(){
    visible=s.humans===1?0:-1;
    if(s.phase!=='end'&&human()&&s.humans>1)panel='pass';
  }
  function enter(game){
    s=game;mode=s.mode;humans=s.humans;panel='';
    safeView();storeGame();draw();
  }
  function storeGame(){
    selected=[];variants=[];variant=0;hintIndex=-1;tips=[];guide='';
    slots[s.rounds]=s;
    write(s.rounds,L.save(s));
  }
  function advance(a){
    const old=s.turn;
    L.step(s,a);
    if(s.phase==='end')tone([392,494,587,784]);
    else if(a==='过')tone([244]);
    else if(a.ids&&s.top?.level)tone([110,165,220,440]);
    else tone([440,554]);
    if(s.turn!==old||a==='下一局')safeView();
    storeGame();draw();
  }
  function pause(){
    if(!live())return;
    panel='pause';draw();
  }
  function dispatch(cmd){
    const [op,arg]=cmd.split('-');
    if(op==='sound'){
      sound=!sound;write('sound',sound?'1':'0');tone([659,784]);$('sound').textContent='音效'+(sound?'开':'关');return;
    }
    if(op==='help'||op==='log'){
      if(panel==='overwrite'||panel==='restart')return;
      panel=op;
    }else if(op==='close'){
      if(s&&s.phase!=='end'&&panel!=='pause')panel='pause';
      else{panel='';if(s&&s.humans>1)safeView()}
    }else if(op==='home'){s=null;panel=''}
    else if(op==='table'){mode=arg;humans=Math.min(humans,mode==='double'?4:3)}
    else if(op==='humans'){humans=humans%(mode==='double'?4:3)+1}
    else if(op==='load')return enter(slots[arg]);
    else if(op==='new'){
      pending=+arg;
      const prev=slots[arg];
      if(prev&&(prev.phase!=='end'||prev.round<prev.rounds))panel='overwrite';
      else return enter(L.create(mode,pending,humans));
    }else if(op==='start')return enter(L.create(mode,pending,humans));
    else if(op==='again')return enter(L.create(s.mode,s.rounds,s.humans));
    else if(op==='next')return advance('下一局');
    else if(op==='pause'||op==='restart')panel=op;
    else if(op==='reveal'){panel='';visible=s.turn}
    else if(op==='sort')sort=(sort+1)%3;
    else if(op==='fast')fast=!fast;
    else if(op==='bid')return advance(L.choices(L.view(s))[+arg]);
    else if(canPick()){
      if(op==='clear')return choose([]);
      if(op==='variant'){variant=(variant+1)%variants.length;return refresh()}
      if(op==='skip'){
        if(s.top)return advance('过');
        guide='自由领出，不可过牌';return refresh();
      }
      if(op==='play'){
        if(variants[variant])return advance(L.action(variants[variant]));
        guide=selected.length?'无法这样出牌，请调整牌型或点提示':'请先选牌，或点「提示」';return refresh();
      }
      if(op==='hint'){
        if(!tips.length)tips=L.hints(L.view(s));
        if(!tips.length){guide='没有能压过的牌，点「不出」';return refresh()}
        hintIndex=(hintIndex+1)%tips.length;
        const m=tips[hintIndex];choose(m.ids,L.key(m));
        if(variants.length===1){
          const last=m.ids.length===s.hands[s.turn].length;
          const friend=s.top&&s.leader!==s.land&&s.turn!==s.land;
          guide=describe(m)+(last?' · 一手走完':friend?' · 队友领牌，可让过':' · 提示 '+(hintIndex+1)+'/'+tips.length);
          refresh();
        }
        return;
      }
      return;
    }
    draw();
  }
  let drag=null;
  function pick(b){
    const id=+b.dataset.id;
    if(!canPick()||!s.hands[s.turn].includes(id))return;
    if(drag){
      if(drag.visited.has(id))return;
      drag.visited.add(id);
      if(selected.includes(id)===drag.on)return;
    }
    tone([340+L.rank(id)*14]);
    choose(selected.includes(id)?selected.filter(i=>i!==id):selected.concat(id));
  }
  root.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-id]');
    if(!b||!canPick()||e.button!==0)return;
    e.preventDefault();
    drag={on:!selected.includes(+b.dataset.id),visited:new Set(),id:e.pointerId};
    root.setPointerCapture(e.pointerId);pick(b);
  });
  root.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-id]');
    if(b)pick(b);
  });
  for(const ev of ['pointerup','lostpointercapture','pointercancel'])root.addEventListener(ev,()=>{drag=null});
  // 遮挡页已卸下共用牌桌。只覆盖确认框，不重绘交接页或恢复手牌。
  function guardPanelExit(e){
    if(!panel||!s||s.phase==='end'||e.defaultPrevented||e.button!==0||
       e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const link=e.target.closest('header a[href="./"]');
    if(!link||!link.textContent.includes('返回上一级')||link.hasAttribute('download')||
       link.target&&link.target!=='_self')return;
    e.preventDefault();
    if(document.querySelector('#arc-table-leave'))return;
    const modal=document.createElement('dialog');
    modal.id='arc-table-leave';
    modal.setAttribute('aria-labelledby','arc-leave-title');
    modal.setAttribute('aria-describedby','arc-leave-note');
    modal.innerHTML='<h2 id="arc-leave-title">离开牌桌？</h2>'+
      '<p id="arc-leave-note">本局尚未结束。返回上一级会离开当前牌桌，未保存的操作可能丢失。</p>'+
      '<form method="dialog"><div><button autofocus>取消</button><button type="button">确认离开</button></div></form>';
    const exit=modal.querySelector('button[type="button"]');
    exit.onclick=()=>{exit.disabled=true;location.assign(link.href)};
    modal.onclose=()=>{
      modal.remove();
      if(link.isConnected)link.focus({preventScroll:true});
    };
    document.body.append(modal);
    modal.showModal();
  }
  document.addEventListener('click',e=>{
    guardPanelExit(e);
    const b=e.target.closest('button');
    if(!b||b.disabled||!b.closest('main,body > header'))return;
    if(b.hasAttribute('data-id')&&e.detail===0)pick(b);
    if(b.dataset.do){tone([520]);dispatch(b.dataset.do)}
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.metaKey||e.ctrlKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]')||panel)return;
    if(e.key==='Escape'&&live()){e.preventDefault();pause();return}
    if(!canPick()||e.target.closest?.('button,a'))return;
    const op={KeyH:'hint',Enter:'play',Space:'skip'}[e.code];
    if(op){e.preventDefault();dispatch(op)}
  });
  for(const ev of ['arcade-pause','blur','pagehide'])window.addEventListener(ev,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  let width=innerWidth;
  window.addEventListener('resize',()=>{if(width!==innerWidth&&live())draw();width=innerWidth});
  draw();
})();
