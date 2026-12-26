'use strict';
(() => {
  const E=Zhongyuan, $=id=>document.getElementById(id);
  const cities={
    z:['郑州','下跑翻混','只许自摸。翻牌的下一张是混，能补顺子、刻子和将。','翻混','无混',
      '开牌前各选 0～3 跑。尾部留七墩，翻一张，数牌同门九回一，字牌按东南西北中发白循环。混可打，不能碰杠。无混则摸到底。另可胡七对（混只作本牌，四张算两对）或四混。每家胡分与杠分均按 1 加双方跑数。七对、四混、杠上花的胡分翻倍，重合也只翻一次。'],
    l:['洛阳','河洛杠次','开杠时，先试亮出的次牌。合牌即为杠次，否则从尾部补摸。','软次','硬次',
      '尾张为次牌，不作万能牌。只收自摸类，不接炮。软次还可普通自摸，硬次只收杠次或皮次。摸牌后暗手集齐三张次牌即为皮次，无需成组。本桌取自摸每家 1 分，明次 2 分，暗次或皮次 4 分，补杠成次算明次。另计每笔杠 1 分。'],
    x:['信阳','大嘴小嘴','可接炮，杠不计分。门清、断门、清缺和长套都能给胡牌加分。','普通起胡','门清限胡',
      '本桌取部分嘴型相加。牌钱、小跑各 1，缺一门数牌加 1，缺门且无字再加 3，门清（只许暗杠）加 3。单门至少八张加 1，至少十张再加 2，集齐同门一到九加 2。按牌面计，杠算四张。接炮一家付，自摸三家各付两倍。七对或清一色接炮也翻倍，自摸则在双倍后各加 4，重合只算一次。选门清限胡时，门清须有清缺、龙、十张、七对或清一色之一。'],
    k:['开封','万岁山积分','可胡别人打的牌。自摸每家 10 分，接炮收 5 分，留心对手的杠。','基本牌型','自定 · 加七对',
      '参考万岁山活动报道的积分。接炮只收出牌人 5 分，自摸每家 10 分，明杠收点杠者 5 分，暗杠每家 10 分。报道未详列牌型，采用本厅基础规则，可自定加七对。']
  };
  const names=['你','小禾','砚青','阿棠'], key='zhongyuan.league.v1';
  const sig=n=>n>0?'+'+n:String(n);
  const button=(a,label,cls='',off=false)=>'<button data-do="'+a+'" class="'+cls+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const pick=(a,label,on)=>'<button data-do="'+a+'" aria-pressed="'+on+'">'+label+'</button>';
  const label=s=>cities[s.city][0]+' · '+cities[s.city][s.option?4:3];
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:names}));
  let s,slot=null,city='z',option=false,run=0,mode='menu',selected=-1,sorted=false,quick=false,
    timer,ctx,sound=true,message='',replace=false;
  function notice(text) { $('notice').hidden=false;$('notice').textContent=text }
  try {
    const raw=localStorage.getItem(key);
    slot=E.load(raw);
    if(raw&&slot?.length!==8){slot=null;notice('联赛存档损坏，已忽略。可以重新开局。')}
    sound=localStorage.getItem('zhongyuan.audio')!=='off';
  } catch {notice('存储不可用，联赛仅在本页保留。')}
  function store() {
    if(s.length!==8) return;
    slot=s;
    try {localStorage.setItem(key,E.save(s))}
    catch {notice('未能写入存档，本次联赛仅在本页更新。')}
  }
  function tone(hz=500,d=.085) {
    if(!sound) return;
    try {
      ctx??=new AudioContext();
      if(ctx.state==='suspended') ctx.resume().catch(()=>{});
      const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
      osc.type='triangle';osc.frequency.setValueAtTime(hz,now);osc.frequency.exponentialRampToValueAtTime(hz*.62,now+d);
      gain.gain.setValueAtTime(.095,now);gain.gain.exponentialRampToValueAtTime(.0001,now+d);
      osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(now+d);
    } catch {}
  }
  function audioLabel(){$('sound').textContent='音效 '+(sound?'开':'关')}
  $('sound').onclick=()=>{
    sound=!sound;audioLabel();tone();
    try{localStorage.setItem('zhongyuan.audio',sound?'on':'off')}catch{notice('音效设置只在本页生效。')}
  };
  const runs=()=>'<div class="choice"><b>本局下跑</b>'+[0,1,2,3].map(n=>pick('run'+n,n===0?'不跑':n+' 跑',run===n)).join('')+'</div>';
  function configure() {
    const c=cities[city];
    $('cities').innerHTML=Object.entries(cities).map(([id,a])=>pick('city'+id,'<b>'+a[0]+'</b><small>'+a[1]+'</small>',id===city)).join('');
    $('intro').textContent=city==='z'?(option?'无混，只许自摸，可胡七对。':c[2])+' 每笔胡、杠分为 1 加双方跑数，特殊胡另翻倍。':
      city==='l'?c[2]+(option?' 硬次禁普通自摸。':' 软次也能自摸。'):city==='x'&&option?'门清须清缺、龙、十张、七对或清一色，碰后可平胡。':c[2];
    $('variants').innerHTML='<div class="choice"><b>桌规</b>'+pick('std',c[3],!option)+pick('alt',c[4],option)+'</div>';
    $('runs').innerHTML=city==='z'?runs():'';
    $('resume').hidden=!slot;
    if(slot) $('resume').textContent=(slot.round===8&&slot.end?'查看总榜':'继续联赛')+'　'+label(slot)+'　'+slot.round+' / 8';
  }
  function state(m) {
    mode=m;clearTimeout(timer);
    window.ArcadeSolo?.active(m==='play');
    $('lobby').hidden=!!s;$('game').hidden=!s;
    $('pause').hidden=m!=='play';
    // Reuse the pause dialog so its delayed close event cannot dismiss the new guide.
    if(m!=='guide'&&$('sheet').open) $('sheet').close();
  }
  function menu(){$('tableTitle').textContent='中原麻将';s=null;state('menu');configure()}
  function sheet(m,title,html) {
    state(m);
    $('inside').innerHTML='<h2 id="heading">'+title+'</h2>'+html;
    if(!$('sheet').open) $('sheet').showModal();
    $('sheet').scrollTop=0;
  }
  let guideFrom;
  function guide(){
    guideFrom=mode;
    const c=cities[s?.city??city];
    sheet('guide','玩法 · '+c[0],'<h3>先凑四组，再留一对</h3><p>四人，万筒条与七种字牌各四张，共 136 张。庄家先出，依次轮转。三张同花色连续数牌是顺子，三张相同是刻子，四张相同可开杠。字牌不能连顺。</p>'+
      '<div class="example">'+[0,1,2,12,12,12,21,22,23,31,31,31,28,28].map(t=>tile(t)).join('')+'</div>'+
      '<p>自动摸牌后选一张，再点它或按「出牌」。理牌可取消选择。应答时按提示碰、杠、胡或过。别人打出你有两张的牌可碰，有三张可明杠。碰后直接出牌。自摸回合可暗杠或给自己的碰补杠。杠后尾补。无需报听。</p>'+
      '<h3>'+c[1]+'</h3><p>'+c[5]+'</p><h3>本厅共用约定</h3><p>不吃、不抢杠，胡优先于碰杠，多人能胡按出牌者下家起依次询问，只胡一家。明杠由出牌人负担，补杠找原被碰者，暗杠三家各计。荒庄整局归零。七对允许四张算两对。除郑州翻混外均无混。</p>'+
      '<p>四地采用民间或活动规则选编，倍数和未详处用本厅约定。联赛八局，首局你坐庄，之后赢家坐庄，荒庄连庄。累计分最高者获胜，可并列。仅家庭娱乐。</p>'+
      '<p>← → 选牌，回车出牌，H 提示，Esc 暂停。提示按可见牌估算，未见张数含对手手牌。B 打开随手记。</p>'+button('close','知道了','gold'));
    window.ArcadeSolo?.guide?.('#heading');
  }
  function pause() {
    if(mode!=='play') return;
    sheet('paused','已暂停','<p>'+label(s)+'　 第 '+s.round+' 局　'+(s.length===8?'联赛进度已在本页保留':'单局返回选桌后结束')+'</p><div class="buttons">'+button('go','继续游戏','gold')+button('guide','玩法')+button('restart','重新开始')+button('menu','返回选桌')+'</div>');
  }
  function confirmNew() {
    sheet('confirm',replace?'开始新联赛？':'重新开始？','<p>'+(replace||s?.length===8?'当前联赛将被替换，从第一局重新计分。':'本局会重新洗牌发牌。')+'</p>'+button('yes','确定重开','gold')+button('close','取消'));
  }
  function tile(t,extra='',index=null) {
    const tag=index===null?'span':'button';
    const wild=t===s?.wild && t>=0;
    return '<'+tag+' class="tile mj-stone '+extra+(t<0?' back':'')+(wild?' wild':'')+'" '+(index===null?'':'data-do="tile'+index+'" ')+
      'title="'+(t<0?'暗杠':E.name(t))+'" aria-label="'+(t<0?'暗杠':E.name(t)+(wild?' 混':''))+'">'+(t<0?'':window.MJTiles.face(E.name(t)))+'</'+tag+'>';
  }
  function arranged() {
    const h=s.players[0].hand.slice();
    const draw=!sorted&&s.turn===0&&s.phase==='turn'&&s.drawn!==null?h.pop():null;
    h.sort((a,b)=>(b===s.wild)-(a===s.wild)||a-b);
    if(draw!==null) h.push(draw);
    return h;
  }
  function melds(i,open=false) {
    return s.players[i].melds.map(m=>'<span class="set">'+tile(i&&!open&&m.type==='暗杠'?-1:m.t)+m.type+'</span>').join('');
  }
  function drawBoard() {
    $('tableTitle').textContent=label(s)+' · '+(s.length===8?'联赛 '+s.round+'/8':'快速一局');
    $('rivers').innerHTML=[2,3,1,0].map(i=>{
      const p=s.players[i];
      return '<article class="seat '+(i===s.turn&&!s.end?'turn':'')+'"><div class="seatline"><b>'+names[i]+'</b>'+
        (s.dealer===i?'<em>庄</em>':'')+'<strong>'+sig(s.base[i])+'</strong>'+
        (s.city==='z'?'<small>'+s.runs[i]+'跑</small>':'')+'<small>'+p.hand.length+' 张</small></div>'+
        (i?'<div class="backs" aria-hidden="true">'+'<i class="mj-stone back"></i>'.repeat(p.hand.length)+'</div>':'')+
        '<div class="sets">'+melds(i)+'</div><div class="river">'+(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')+''+p.river.map((t,j)=>tile(t,s.pending?.from===i&&j===p.river.length-1?'hot':'')).join('')+'</div></article>';
    }).join('');
    document.querySelectorAll('.river').forEach(el=>{el.scrollTop=el.scrollHeight});
    const c=cities[s.city];
    $('info').innerHTML='<div class="round"><b>'+label(s)+'</b><span>第 '+s.round+' / '+s.length+' 局</span></div>'+
      '<div class="wall">余 <strong>'+s.wall.length+'</strong> 张</div>'+
      '<div class="mark">'+(s.mark>=0?(s.city==='z'?'翻 '+tile(s.mark)+' 混 '+tile(s.wild):'次牌 '+tile(s.mark)):'无混 · 可接炮'.replace('可接炮',s.city==='z'?'只自摸':'可接炮'))+'</div>'+
      '<small>'+(s.city==='z'?'只自摸 · 七对可胡':s.city==='l'?'不接炮 · 三张次牌可胡':c[1])+'</small>'+
      '<div class="log">'+s.log.slice(-5).map(([i,msg])=>'<div>'+names[i]+'　'+msg+'</div>').join('')+'</div>';
    dock();
  }
  const actionLabel=a=>({hu:'胡牌',pass:'过',peng:'碰',gang:'明杠'}[a]||
    (a[0]==='d'?'打出 ':s.players[0].melds.some(m=>m.t===+a.slice(1))?'补杠 ':'暗杠 ')+E.name(+a.slice(1)));
  function dock() {
    const mine=!s.end&&s.turn===0,playing=mine&&s.phase==='turn',h=arranged();
    const acts=mine?E.legal(s):[];
    $('hint').disabled=!mine;
    $('speed').textContent=quick?'快速':'常速';
    $('hand').innerHTML=h.map((t,i)=>tile(t,(selected===i?'selected ':'')+
      (playing&&!sorted&&s.drawn!==null&&i===h.length-1?'new':''),playing?i:null)).join('');
    let cue=s.end?'本局结束':!mine?names[s.turn]+' 正在思考…':!playing?names[s.pending.from]+' 打出 '+E.name(s.pending.t):
      acts.includes('hu')?'可以胡牌！':s.source==='peng'?'碰牌成功，请出一张':'点选手牌，再点一次打出';
    if(playing&&selected>=0&&!message){
      const w=E.waits(E.view(s),h[selected]);
      cue='打 '+E.name(h[selected])+(w.length?' 听 '+w.map(a=>E.name(a.t)).join('、'):' · 再点确认');
    }
    $('cue').textContent=message||cue;
    $('moves').innerHTML=acts.filter(a=>!a.startsWith('d')).map(a=>button('act'+a,actionLabel(a),a==='pass'?'':'gold')).join('')+
      (playing?button('drop',selected<0?'出牌':'出牌 · '+E.name(h[selected]),'gold',selected<0):!mine?'<span>'+s.log.slice(-1).map(([i,msg])=>names[i]+'　'+msg).join('')+'</span>':'');
  }
  function result() {
    globalThis.ArcadeShowdown?.solo(s,E,names,{tiles:true});
    const r=s.end,i=r.winner,final=s.round===s.length;
    const title=i===null?'荒庄 · 本局不计分':names[i]+(i===0?'胡了':'获胜')+' · '+r.via+' '+r.kind;
    const ranks=[0,1,2,3].sort((a,b)=>r.total[b]-r.total[a]);
    const leaders=ranks.filter(j=>r.total[j]===r.total[ranks[0]]);
    sheet('result',title,(i===null?'':'<div class="example">'+melds(i,true)+s.players[i].hand.slice().sort((a,b)=>a-b).map(t=>tile(t)).join('')+'</div>')+
      '<p>'+label(s)+'　'+s.round+' / '+s.length+(r.from!==null?'　'+names[r.from]+' 放炮':'')+'</p>'+
      (final&&s.length===8?'<h3>联赛冠军 · '+leaders.map(j=>names[j]).join('、')+'</h3>':'')+
      '<table><thead><tr><th>座位</th><th>本局（分）</th><th>累计（分）</th></tr></thead><tbody>'+ranks.map(j=>'<tr><td>'+names[j]+(s.city==='z'?' · '+s.runs[j]+'跑':'')+'</td><td>'+sig(r.delta[j])+'</td><td>'+sig(r.total[j])+'</td></tr>').join('')+'</tbody></table>'+
      r.detail.map(row=>'<p>'+row+'</p>').join('')+
      '<div class="ledger">'+r.lines.map(l=>'<div>'+l.why+'　'+names[l.a]+' → '+names[l.b]+'　'+l.n+' 分</div>').join('')+'</div>'+
      (s.city==='z'?runs():'')+'<div class="buttons">'+button(final?'again':'next',final?(s.length===8?'新联赛':'再来一局'):'下一局','gold')+button('menu','返回选桌')+'</div>');
  }
  function play() {
    if(s.end){drawBoard();result();return}
    state('play');drawBoard();
    if(s.turn!==0) timer=setTimeout(()=>{
      if(mode==='play') move(E.advice(E.view(s)).action);
    },quick?130:510);
  }
  function begin(game) {
    s=game;selected=-1;message='';sorted=false;run=s.runs[0];
    store();tone(680,.19);play();
  }
  function move(action) {
    E.act(s,action);store();selected=-1;message='';sorted=false;
    tone(s.end?980:action.startsWith('d')?380:610,s.end?.winner===0?.48:.09);
    play();
  }
  function select(i) {
    if(s.turn!==0||s.phase!=='turn') return;
    if(i===selected) move('d'+arranged()[i]);
    else {selected=i;message='';tone();dock()}
  }
  function command(a) {
    if(a==='guide') return guide();
    if(a==='close'){
      if(mode==='guide'&&guideFrom==='play') return play();
      if(mode==='guide'&&guideFrom==='paused'){
        state('play');pause();
        $('inside').querySelector('[data-do="guide"]').focus();
        return;
      }
      if(!s) return menu();
      state('play');return pause();
    }
    if(a==='menu'&&mode==='paused'){
      const note=s.length===8?'当前联赛已保留，可从选桌页继续。':'快速一局不会保存，离开将结束本局。';
      return sheet('leaving','返回选桌？','<p>'+note+'</p><div class="buttons">'+button('close','取消','gold')+button('menu','确认离开')+'</div>');
    }
    if(a==='menu') return menu();
    if(a.startsWith('run')){
      run=+a.slice(3);
      if(s) result(); else configure();
      return;
    }
    if(mode==='menu'){
      if(a.startsWith('city')){city=a.slice(4);option=false}
      if(a==='std'||a==='alt') option=a==='alt';
      if(a==='resume') return begin(slot);
      if(a==='long'&&slot&&!(slot.end&&slot.round===8)){replace=true;return confirmNew()}
      if(a==='short'||a==='long') return begin(E.start({city,option,run,length:a==='long'?8:1}));
      tone();configure();return;
    }
    if(a==='go') return play();
    if(a==='restart'){replace=false;return confirmNew()}
    if(a==='yes'&&!s) return begin(E.start({city,option,run,length:8}));
    if(a==='yes'||a==='again') return begin(E.start({city:s.city,option:s.option,run,length:s.length}));
    if(a==='next') return begin(E.next(s,run));
    if(mode!=='play') return;
    if(a==='speed'){quick=!quick;return play()}
    if(a==='sort'){sorted=true;selected=-1;message='已按花色理牌';return dock()}
    if(s.turn!==0) return;
    if(a==='hint'){
      const h=E.advice(E.view(s));
      message='建议'+actionLabel(h.action)+' · '+h.reason;
      if(h.action[0]==='d') selected=arranged().indexOf(+h.action.slice(1));
      dock();
    } else if(a.startsWith('tile')) select(+a.slice(4));
    else if(a==='drop'&&selected>=0) select(selected);
    else if(a.startsWith('act')) move(a.slice(3));
  }
  document.querySelector('main').addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(b&&!b.disabled) command(b.dataset.do);
  });
  $('help').onclick=guide;$('pause').onclick=pause;
  $('sheet').addEventListener('cancel',e=>{
    e.preventDefault();
    if(mode==='guide'||mode==='confirm'||mode==='leaving') command('close');
  });
  window.addEventListener('keydown',e=>{
    if(mode!=='play'||e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]')) return;
    if(e.key==='Escape') return pause();
    if(s.turn!==0) return;
    if(e.key==='Enter'&&selected<0&&s.phase==='turn'&&!e.target.closest?.('button,a')){
      e.preventDefault();$('cue').textContent='请先点选手牌或用方向键选牌';return;
    }
    if(e.code==='KeyH') return command('hint');
    if(s.phase!=='turn') return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      const len=s.players[0].hand.length;
      selected=selected<0?(e.key==='ArrowLeft'?len-1:0):(selected+(e.key==='ArrowLeft'?-1:1)+len)%len;
      message='';dock();
    } else if(e.key==='Enter'&&selected>=0&&!e.target.closest?.('button,a')){
      e.preventDefault();command('drop');
    }
  });
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  audioLabel();menu();
})();
