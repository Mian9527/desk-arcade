'use strict';
(()=>{
  const T=Tractor,$=s=>document.querySelector(s);
  const app=$('#app'),modal=$('#modal');
  const labels=['','单副打百分','双副升级','三副拖拉机'];
  const key=long=>'tractor-'+(duo?'pair-':'')+(long?'long':'short');
  const memory=new Map();
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>game);
  let viewer=0;
  globalThis.ArcadeTable?.watch(()=>({
    state:game?.phase==='bid'&&game.round===1?{...game,dealer:-1}:game,
    engine:T,names:seat,me:viewer,human,scoreUnit:'级',
    scores:i=>T.pip(game.levels[i%2])+' 级'
  }));
  let table=2,game=null,timer=null,selected=[],paused=false,showLast=false,fast=false,rankOrder=false;
  let audio,focusId=null,proceed,handKey='',message='';
  const seat=i=>duo&&i%2===0?(i===0?'南家':'北家'):T.seats[i],team=i=>i%2?'东西':'我方';
  const human=i=>i===0||duo&&i===2;
  const privateSeat=()=>duo?game.turn:0;
  const eventText=t=>duo?t.replace(/^你/,'南家').replace('北 · 远山','北家'):t;
  const rule=i=>T.tables[i];
  const bidName=s=>s.phase==='bid'&&!s.bid?'待定':s.trump===4?'无主':T.suits[s.trump]+' 主';
  const req=s=>40*s.decks;
  const btn=(act,text,cls='',disabled=false)=>'<button data-act="'+act+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  const act=on=>window.ArcadeSolo?.active(on);
  function warning(s){$('#warn').textContent=s}
  function get(k){
    if(memory.has(k))return memory.get(k);
    try{return localStorage.getItem(k)}catch{warning('本机存储不可用，本页内可续玩');return null}
  }
  function put(k,v){
    memory.set(k,v);
    try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}
    catch{warning('未能写入存储，请保持本页打开。当前进度仅在本页有效。')}
  }
  function load(long){
    const raw=get(key(long));
    if(!raw)return null;
    try{
      const saved=T.decode(raw);
      if(saved.long!==long||saved.result?.over)throw Error('存档模式不符');
      return saved;
    }catch{warning('已跳过损坏的'+(long?'长线':'短局')+'存档，可重新开局');return null}
  }
  function save(){
    put(key(game.long),game.result?.over?null:T.encode(game));
  }
  let sound=get('tractor-sound')!=='off',duo=get('tractor-players')==='2',revealed=false;
  function soundLabel(){$('#sound').textContent=sound?'音效开':'音效关'}
  function tone(freq=420,time=.09,delay=0){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const o=audio.createOscillator(),v=audio.createGain(),at=audio.currentTime+delay;
      o.type='triangle';o.frequency.value=freq;
      v.gain.setValueAtTime(.001,at);
      v.gain.exponentialRampToValueAtTime(.09,at+.009);
      v.gain.exponentialRampToValueAtTime(.001,at+time);
      o.connect(v).connect(audio.destination);o.start(at);o.stop(at+time+.02);
    }catch{}
  }
  function fanfare(good){
    (good?[392,494,587,784]:[440,370,294]).forEach((hz,i)=>tone(hz,.27,i*.09));
  }
  function menu(){
    clearTimeout(timer);act(false);game=null;paused=false;$('#pause').hidden=true;
    const {decks,name,detail}=rule(table);
    const resume=[false,true].map(long=>{
      const old=load(long);
      return old?btn(long?'resumeLong':'resumeShort','续玩'+(long?'长线':'短局')+' · '+labels[old.decks]+' / 第 '+old.round+' 局 ›','resume'):'';
    }).join('');
    const hands=[0,12,25,39][decks];
    app.innerHTML=`<section class="home">
      <div class="poster"><div><p>稻浪牌社　 /　 四人对家</p>
        <h1>升级<span>拖拉机</span></h1><small>和北家搭档，守底，抢分，冲上 A。</small></div></div>
      <section class="lobby">
        <div class="players"><div class="player-mode">${duo?'两人轮看 · 南北联手':'单人 · 三位电脑牌友'}</div>${btn('players',duo?'切回单人':'双人同屏')}</div>
        <div class="tabs">${[0,2,4].map((id,i)=>btn('table'+id,'<b>'+labels[i+1]+'</b><small>'+(40*(i+1))+' 分上台</small>',decks===i+1?'chosen':'')).join('')}</div>
        <div class="modes">${T.tables.map((r,i)=>r.decks===decks?btn('table'+i,r.name,i===table?'picked':''):'').join('')}</div>
        <div class="desc">
        <b>${name}　·　每人 ${hands} 张，底 ${decks===2?8:6} 张</b>
        <p>${detail}</p>
        <small>${decks===1?'只亮级牌，不反主。可甩同门大牌。':(decks===2?'可反主、连对、甩牌与毙牌。':'可反主、连对、三同、连刻与甩牌。')+(table?' 每 '+20*decks+' 分一档。':'') }</small>
        </div>
        <div class="launch">${btn('short','开打一局','gold')}${btn('long','长线冲 A','teal')}</div>
        <p class="fine">短局一把定胜负　·　长线从 2 打过 A　·　分别自动存档</p>
        ${resume}
      </section></section>`;

  }
  function progress(s){
    const target=req(s);
    if(s.phase==='bid'&&s.round===1)return '<div class="meter"><b>闲家 '+target+' 分上台</b><small>抢庄中</small></div>';
    return '<div class="meter"><b>闲家 '+(s.dealer%2?'我方':'东西')+'　'+s.captured+' / '+target+' 分</b><progress value="'+Math.min(target,s.captured)+'" max="'+target+'"></progress></div>';
  }
  function status(s){
    return `<div class="match"><div><strong>${labels[s.decks]}</strong> · ${rule(s.table).name}<small>${s.long?'长线 · 第 '+s.round+' 局':'短局'}　我方 ${T.pip(s.levels[0])}　东西 ${T.pip(s.levels[1])}</small></div>
    <div class="trump">打 ${T.pip(s.level)}　${bidName(s)}<small>${s.phase==='bid'&&s.round===1?'末亮者坐庄':seat(s.dealer)+' 坐庄'}　底 ${s.size}</small></div>
    ${progress(s)}</div>`;
  }
  function face(c,s,mini=false){
    const trump=T.lane(s,c)===4;
    return '<span class="face'+(trump?' master':'')+(mini?' mini':'')+'">'+window.SeatCard(T,c)+(T.points([c])?'<em>•</em>':'')+'</span>';
  }
  function minis(a,s){
    return '<div class="minis" tabindex="0" role="group" aria-label="出牌，共 '+a.length+' 张">'+T.sort(s,a).map(c=>face(c,s,true)).join('')+'</div>';
  }
  const last=s=>s.history.at(-1);
  function stage(s){
    const row=showLast?last(s):null;
    const trick=row?.trick||s.trick;
    const leading=trick.length?T.winner(s,trick):-1;
    function box(i){
      const play=trick.find(x=>x.seat===i);
      const current=!row&&i===s.turn;
      const flag=leading===i?row?'收墩':'暂大':current?'行动中':i===2?'搭档':'';
      const info=play?(play.failed?'甩败 · ':'')+(play!==trick[0]&&T.lane(s,trick[0].cards[0])!==4&&play.cards.every(c=>T.lane(s,c)===4)&&leading===i?'毙 · ':'')+T.describe(s,play.cards):'';
      return `<div class="seat pos${i}${current?' current':''}${leading===i?' winner':''}">
      <div class="nickname"><span class="seal">${['南','东','北','西'][i]}</span><b>${duo&&human(i)?'玩家':i?seat(i).slice(4):'你'}</b><small>${i===s.dealer&&(s.phase!=='bid'||s.round>1)?'庄 · ':''}${s.hands[i].length} 张</small><strong>${flag}</strong></div>
      ${play?minis(play.cards,s)+'<small>'+info+'</small>':!row&&s.front?.[i]?minis(s.front[i],s):'<div class="empty">'+(s.bid?.seat===i&&s.phase==='bid'?T.call(s.bid):i%2?'东西联手':'南北同队')+'</div>'}</div>`;
    }
    const tip=s.phase==='bid'?'亮主':s.phase==='bury'?'埋底':'第 '+(s.history.length+(row?0:1))+' 墩';
    const log=row?seat(row.who)+' 收 '+row.value+' 分':trick.length?seat(trick[0].seat)+' 领牌 · '+T.points(trick.flatMap(p=>p.cards))+' 分':last(s)?'上墩 '+seat(last(s).who)+' 收 '+last(s).value+' 分':eventText(s.events.at(-1)||'南北搭档');
    return [2,3,1,0].map(box).join('')+'<div class="center"><small>'+tip+'</small><b>'+log+'</b></div>';
  }
  function duty(s){
    if(showLast)return seat(last(s).who)+' 收墩，下一墩先出';
    if(duo&&human(s.turn)&&!revealed)return '请把设备交给'+seat(s.turn)+'，另一位请回避';
    if(!human(s.turn))return seat(s.turn)+' 正在'+({bid:'考虑亮主',bury:'埋底',play:'选牌'}[s.phase])+'…';
    if(s.phase==='bid')return T.bids(s,s.hands[privateSeat()]).length?'点下方亮牌，或选择不亮':'没有可亮的牌，请点不亮';
    if(s.phase==='bury')return '新底牌标◆ · 埋回 '+s.size+' 张 · 已选 '+selected.length+' 张，含 '+T.points(selected)+' 分';
    if(!s.trick.length)return seat(s.turn)+'领牌 · 选同门单张'+(s.decks>1?'、对子、连组':'')+'或甩牌';
    const a=s.trick[0].cards,l=T.lane(s,a[0]);
    const held=s.hands[privateSeat()].filter(c=>T.lane(s,c)===l).length;
    return '跟 '+T.suits[l]+' 门 · '+T.describe(s,a)+' / '+a.length+' 张'+(held===0?(l===4?' · 缺主可垫':' · 缺门可毙或垫'):held<a.length?' · 跟完 '+held+' 张再补足':'');
  }
  function allowed(){return game&&!paused&&!showLast&&!game.result&&human(game.turn)&&(!duo||revealed)&&!modal.open}
  function picking(){return allowed()&&game.phase!=='bid'}
  function controls(){
    const s=game;
    let buttons='',help=message;
    if(allowed()){
      if(s.phase==='bid'){
        buttons=T.bids(s,s.hands[privateSeat()]).map(b=>btn('bid'+b.key,(s.bid?'反 ':'亮 ')+T.call(b),'gold')).join('')+btn('pass','不亮','teal');
        help=help||(s.bid?'当前 '+seat(s.bid.seat)+' '+T.call(s.bid):'打 '+T.pip(s.level)+'，亮出级牌决定主花色');
      }else{
        const error=T.check(s,s.hands[privateSeat()],selected);
        buttons=btn('hint','提示')+btn('clear','清选','',!selected.length)+btn('play',s.phase==='bury'?'确认埋底':'出牌'+(selected.length?' · '+selected.length:''),'gold',!!error);
        help=help||(selected.length?error||(s.phase==='bury'?'可以埋底':T.describe(s,selected)):'点牌选中 · H 提示 · 回车确认');
      }
    }else if(showLast)buttons=btn('skip','下一墩 ›');
    else if(duo&&human(s.turn))buttons=btn('reveal',seat(s.turn)+'看牌','gold');
    $('#controls').innerHTML='<div><b>'+duty(s)+'</b><small>'+help+'</small></div><div class="actions">'+buttons+'</div>';
  }
  function hand(){
    const s=game,el=$('#cards');
    if(!el)return;
    if(duo&&!allowed()){el.innerHTML='';handKey='';return}
    const cards=T.sort(s,s.hands[privateSeat()],rankOrder);
    const width=el.clientWidth;
    const compact=width>620&&typeof innerHeight==='number'&&innerHeight<=520;
    const stamp=[width,compact,s.level,s.trump,...cards].join(':');
    if(stamp!==handKey){
      handKey=stamp;
      const rows=Math.ceil(cards.length/Math.max(1,Math.floor((width-22)/(compact?29:width>700?37:30))));
      const per=Math.max(1,Math.ceil(cards.length/rows));
      const step=Math.min(width>700?76:55,Math.max(24,(width-22)/per));
      el.style.setProperty('--step',step+'px');
      el.innerHTML='';
      for(let i=0;i<cards.length;i+=per){
        const row=document.createElement('div');
        row.className='fan';
        row.innerHTML=cards.slice(i,i+per).map(c=>{
          const master=T.lane(s,c)===4;
          return '<button data-card="'+c+'"'+(master?' class="master"':'')+' aria-label="'+T.name(c)+(master?' 主牌':'')+'">'+face(c,s)+'</button>';
        }).join('');
        el.append(row);
      }
    }
    const lead=s.trick[0]?.cards[0],l=lead==null?null:T.lane(s,lead);
    const must=l!==null&&cards.filter(c=>T.lane(s,c)===l).length>=s.trick[0].cards.length;
    el.querySelectorAll('button').forEach(b=>{
      const c=Number(b.dataset.card);
      b.disabled=!picking();
      b.classList.toggle('fresh',s.phase==='bury'&&s.dealer===privateSeat()&&s.hands[s.dealer].slice(-s.size).includes(c));
      b.classList.toggle('mute',must&&T.lane(s,c)!==l);
      b.setAttribute('aria-pressed',String(selected.includes(c)));
    });
  }
  function select(c){
    if(!picking())return;
    focusId=c;message='';
    if(selected.includes(c))selected=selected.filter(x=>x!==c);
    else{
      const max=game.phase==='bury'?game.size:game.trick[0]?.cards.length;
      if(max===1)selected=[];
      if(max&&selected.length===max)message='已选够 '+max+' 张，请先取消一张';
      else selected.push(c);
    }
    tone(330+selected.length*24,.05);controls();hand();
  }

  function render(){
    clearTimeout(timer);
    const s=game;
    if(!s)return menu();
    if(s.result)return results();
    if(human(s.turn))viewer=s.turn;
    $('#pause').hidden=paused;act(!paused);
    if(paused){
      app.innerHTML='<section class="paper pause"><p class="eyebrow">牌局暂停　·　'+labels[s.decks]+'</p><h2>第 '+s.round+' 局</h2><p>'+rule(s.table).name+' · 我方 '+T.pip(s.levels[0])+' / 东西 '+T.pip(s.levels[1])+'</p>'+btn('continue','继续牌局','gold')+btn('restart','重新开局')+btn('menu','回选桌')+'</section>';
      handKey='';return;
    }
    if(!$('#board')){
      app.innerHTML=`<section id="board"><div id="top"></div><div id="stage"></div>
       <div id="controls" aria-live="polite"></div>
       <div class="tools"><span>金边为主　• 分牌</span>
       <div>${btn('history','牌谱')}${btn('sort','整理手牌')}${btn('speed','常速')}</div></div>
       <section id="cards" aria-label="你的手牌"></section></section>`;
      handKey='';
    }
    $('#top').innerHTML=status(s);
    $('#stage').innerHTML=stage(s);
    $('[data-act="speed"]').textContent=fast?'快速':'常速';
    $('[data-act="sort"]').textContent=rankOrder?'按花色整理':'按点数整理';
    controls();hand();
    if(showLast)timer=setTimeout(skip,fast?600:1650);
    else if(!human(s.turn))timer=setTimeout(()=>advance(T.suggest(T.view(game))),fast?180:610);
  }
  function skip(){showLast=false;render()}
  function advance(a){
    if(paused||modal.open||!game||game.result)return;
    const n=game.history.length;
    const previous=game.turn;
    T.move(game,a);
    if(previous!==game.turn)revealed=false;
    showLast=game.history.length!==n;
    selected=[];message='';focusId=null;
    save();
    if(game.result)fanfare(!game.result.team);
    else if(showLast)tone(last(game).who%2?260:620,.19);
    else tone(225+game.turn*47,.085);
    render();
  }
  function start(s){
    viewer=0;revealed=false;game=s;table=s.table;paused=false;selected=[];showLast=false;message='';focusId=null;handKey='';
    tone(330);tone(495,.16,.08);save();render();
  }
  function results(){
    globalThis.ArcadeShowdown?.solo(game,T,seat);
    act(false);$('#pause').hidden=true;
    const s=game,r=s.result;
    const lines=[
      ['闲家 · '+team(s.dealer+1)+' 面分',s.captured],
      [seat(last(s).who)+(r.cut?' 抠底':' 守底')+' · '+T.describe(s,last(s).trick[0].cards),r.base+' × '+r.mult+' = '+r.mult*r.base],
      ['闲家总分 / 上台线',r.total+' / '+req(s)],
      [(r.win?'换庄':'守庄')+' · '+team(r.team),r.up?'升 '+r.up+' 级':'上台不升级'],
      ['我方 / 东西',r.levels.map(v=>v>14?'过 A':T.pip(v)).join(' / ')]
    ];

    app.innerHTML=`<section class="paper end">
      <p class="eyebrow">${labels[s.decks]}　/　${rule(table).name}　/　第 ${s.round} 局</p>
      <h2>${r.team?'东西':'我方'}${s.long&&r.over?'过 A 夺冠':r.team?'赢下本局':'获胜'}</h2>
      ${lines.map(([a,b])=>'<div class="stat"><span>'+a+'</span><b>'+b+'</b></div>').join('')}
      <p>底牌 · ${r.base} 分</p>${minis(s.bottom,s)}
      <p>${r.over?'本场结束 · 共 '+s.history.length+' 墩':'下局 '+seat(r.dealer)+' 坐庄，打 '+T.pip(r.levels[r.team])}</p>
      <div class="actions">${r.over?btn('again','再来一场','gold'):btn('next','继续下一局','gold')}${btn('history','牌谱')}${btn('menu','回选桌')}</div>
      </section>`;
  }
  function pause(){
    if(!game||game.result||paused)return;
    paused=true;revealed=false;render();
  }
  function panel(title,html,callback,confirmLabel='确认重开'){
    pause();proceed=callback;
    modal.innerHTML='<h2 id="heading">'+title+'</h2>'+html+'<div class="actions">'+btn('close',callback?'取消':'知道了')+(callback?btn('yes',confirmLabel,'gold'):'')+'</div>';
    modal.showModal();modal.scrollTop=0;
  }
  function help(){
    const {decks,detail,name}=rule(table),step=20*decks;
    panel('牌桌指南',`<p class="eyebrow">${labels[decks]} · ${name}</p><p>${detail}</p>
      <h3>先分队，再抢分</h3><p>南北对家，你与北家联手，逆时针出牌。5 值 5 分，10 和 K 各值 10 分。闲家抢到 ${step*2} 分就赢，庄家要压在这条线以下。每墩最大的一家收走分牌并领下一墩。</p>
      <h3>亮主与埋底</h3><p>本桌整手发完轮流亮，初局从你开始。可不亮。无人亮就翻底找第一张非王定花色，全王打无主。首局最后亮者坐庄，无人亮由你坐庄。之后由上一局决定庄家。</p>
      <p>${decks===1?'一张级牌定主，单副无反主。':'同张级牌可多张亮主。同级不互压，不能自反。由弱至强为单级、双级、'+(decks===2?'双小王、双大王。':(table===4?'双小王、双大王、':'')+'三级、三小王、三大王。')+'王叫无主。'}庄家收底后埋回等量任意牌，留意末墩失守会翻倍。</p>
      <h3>金边为主，先跟门</h3><p>大王 ＞ 小王 ＞ 正级 ＞ 其余同大的副级 ＞ 主花色 A 到 2。无主时只有王和同大的级牌为主。其他花色独立成门。所有序列跳过级点，同大的牌先出为大。</p>
      <p>领出几张就跟几张，有该门先跟完，缺张再垫。全缺副门时可垫牌，或出全主同型毙牌，更大的同型主能盖毙。混垫不能赢。</p>
      ${decks>1?'<h3>跟型次序</h3><p>对子必须同花同点。两组起连续对子可连出，例如打 5 时同门 44 和 66 是拖拉机。'+(decks===3?'三张相同为刻，连续刻子为连刻。三带二按刻加对。先尽量连刻，再尽量连对，余位先刻后对。'+(table===6?'单对领出可保三同。':'没有对子要拆刻跟对。'):'有连对先跟连对，连不齐尽量跟短连对，再补足对子。')+'按刻、对、单依次配各组，同类先配长组。连组不足时先配最长可用段。</p>':''}
      <h3>甩牌有风险</h3><p>可以一起领出同门几组牌。其他任一家（含搭档）有同门同型能压其中一组，自动改出可压组中张数最少、再比最小的一组，不罚分。多组毙牌必须能按领牌拆齐，先比最大张数组，等长先比刻，再逐组比。</p>
      <h3>末墩与换庄</h3><p>闲家末墩赢则加底分乘抠底倍数，庄家守底不加。甩牌以张数最多的一组计倍。 ${table===0?detail:'闲家 0 分庄升 3，低于 '+step+' 分庄升 2，未满 '+step*2+' 分庄升 1。达到上台线换庄，每再多 '+step+' 分闲升 1。'}守庄交对家，换庄交下家。长线两队各从 2 起，先超过 A 胜。</p>
      <h3>操作</h3><p>双人同屏时南北两人轮流接设备看牌，东西由电脑控制，存档与单人分开。点牌选中，再点取消。H 提示，左右键移牌、空格选中，回车确认出牌或埋底，Esc 暂停。牌谱可回看每墩。离开页面或打开教学后请手动继续。各桌只采用所列选规，均为四人家庭积分局。</p>`);
    window.ArcadeSolo?.guide?.('#heading');
  }
  function history(){
    const s=game;
    panel('牌谱 · 第 '+s.round+' 局','<p>'+s.events.map(eventText).join('　/　')+'</p>'+
      (!duo&&s.dealer===0&&s.bottom.length&&s.phase!=='bid'?'<p>你埋的底牌</p>'+minis(s.bottom,s):'')+
      s.history.slice().reverse().map((r,i)=>'<h3>第 '+(s.history.length-i)+' 墩　'+seat(r.who)+' 收 '+r.value+' 分</h3>'+
      r.trick.map(p=>'<p>'+seat(p.seat)+(p.failed?' 甩败':'')+'　'+p.cards.map(T.name).join(' ')+'</p>').join('')).join(''));
  }
  function newGame(long){
    const create=()=>start(T.deal(table,long));
    if(load(long))panel('重新开局？','<p>这会替换现有'+(long?'长线':'短局')+'存档。另一模式不受影响。</p>',create);
    else create();
  }
  function run(a){
    if(a==='close'||a==='yes'){
      modal.close();if(a==='yes')proceed?.();return;
    }
    if(modal.open)return;
    if(a==='sound'){sound=!sound;put('tractor-sound',sound?'on':'off');soundLabel();tone();return}
    if(a==='rules')return help();
    if(a==='history')return history();
    if(a==='pause')return pause();
    if(a==='continue'){paused=false;render();return}
    if(a==='menu')return menu();
    if(a==='players'&&!game){duo=!duo;put('tractor-players',duo?'2':'1');return menu()}
    if(a==='reveal'&&duo&&human(game.turn)){revealed=true;render();return}
    if(a==='restart'||a==='again')return newGame(game.long);
    if(a==='next')return start(T.next(game));
    if(a.startsWith('table')){table=Number(a.slice(5));menu();return}
    if(a==='short'||a==='long')return newGame(a==='long');
    if(a.startsWith('resume')){const s=load(a==='resumeLong');if(s)start(s);return}
    if(a==='skip')return skip();
    if(a==='sort'){rankOrder=!rankOrder;render();return}
    if(a==='speed'){fast=!fast;render();return}
    if(!allowed())return;
    if(a==='pass')return advance(null);
    if(a.startsWith('bid'))return advance(Number(a.slice(3)));
    if(!picking())return;
    if(a==='play'){
      message=T.check(game,game.hands[privateSeat()],selected);
      if(message)return controls();
      return advance(selected);
    }
    if(a==='clear'||a==='hint'){
      selected=a==='clear'?[]:T.suggest(T.view(game));message='';
      tone(480);hand();controls();
    }
  }
  document.addEventListener('click',e=>{
    // Pausing replaces #board, so the shared table exit guard is inactive.
    if(paused&&game&&!game.result&&!e.defaultPrevented&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){
      const back=e.target.closest('header a[href="./"]');
      if(back){
        e.preventDefault();
        panel('离开牌桌？','<p>本局尚未结束，返回上一级会离开牌桌，未确认的选牌不会保留。</p>',
          ()=>location.assign(back.href),'确认离开');
        return;
      }
    }
    const b=e.target.closest('button');
    if(!b||b.disabled||(!app.contains(b)&&!modal.contains(b)&&!b.closest('header')))return;
    if(b.dataset.card!==undefined)select(Number(b.dataset.card));
    else if(b.dataset.act)run(b.dataset.act);
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.code==='KeyB'||document.querySelector('dialog[open]')||
       e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable=true],[role=dialog]'))return;
    if(!game||game.result||paused)return;
    if(e.key==='Escape'){pause();return}
    if(e.target.closest?.('.minis')||!picking())return;
    if(e.code==='KeyH'){e.preventDefault();run('hint')}
    if(e.key==='Enter'&&!e.target.closest?.('button:not([data-card]),a')){e.preventDefault();run('play')}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const cards=T.sort(game,game.hands[privateSeat()],rankOrder);
      let i=cards.indexOf(focusId);
      i=i<0?0:(cards.length+i+(e.key==='ArrowRight'?1:-1))%cards.length;
      focusId=cards[i];$('[data-card="'+focusId+'"]').focus();e.preventDefault();
    }
  });
  window.addEventListener('resize',()=>{if(game&&!paused&&!game.result)hand()});
  for(const name of ['arcade-pause','blur','pagehide'])window.addEventListener(name,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  soundLabel();menu();
})();
