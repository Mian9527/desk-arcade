'use strict';
(()=>{
  const W=Wuhan, $=id=>document.getElementById(id);
  const {names,tables,face}=W, seats=['本家','下家','对家','上家'];
  const sign=n=>n>0?'+'+n:String(n);
  const threshold=n=>n?n+' 番 · '+2**n+' 分':'不限番';
  const sorted=a=>a.slice().sort((a,b)=>a-b);
  const btn=(action,label,cls='',extra='')=>'<button data-do="'+action+'" class="'+cls+'" '+extra+'>'+label+'</button>';
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:W,names:names}));
  let key=0,min=4,s=null,mode='home',panel='',timer,speed=1,sort=true,auto=false;
  let selected=-1,display=[],actions=[],hint='',pending=0,audio,sound=true;
  const slots={};
  function warning(str) { $('warning').textContent=str }
  try {
    sound=localStorage.getItem('wuhan-sound')!=='off';
    for(const n of [1,8]) {
      const raw=localStorage.getItem('wuhan-save-'+n);
      if(!raw) continue;
      const old=W.load(raw);
      if(old?.rounds===n) slots[n]=old;
      else warning('存档损坏，已跳过该桌。可重新开局。');
    }
  } catch { warning('无法读取本机存档，本次仍可游玩。') }
  function persist() {
    slots[s.rounds]=s;
    try { localStorage.setItem('wuhan-save-'+s.rounds,W.save(s)) }
    catch { warning('浏览器拒绝保存，仅在本页保留进度。') }
  }
  function chime(kind) {
    if(!sound) return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const tones=kind==='胡'?[392,494,587,784]:kind==='开'?[294,440,587]:kind==='打'?[330,233]:[523,659];
      tones.forEach((hz,i)=>{
        const at=audio.currentTime+i*(kind==='打'?.024:.095);
        const o=audio.createOscillator(),g=audio.createGain();
        o.type=kind==='打'?'triangle':'sine';
        o.frequency.value=hz;
        g.gain.setValueAtTime(.001,at);
        g.gain.exponentialRampToValueAtTime(.09,at+.006);
        g.gain.exponentialRampToValueAtTime(.001,at+(kind==='打'?.075:.32));
        o.connect(g).connect(audio.destination); o.start(at); o.stop(at+.34);
      });
    }catch{}
  }
  function tile(t,cls='') {
    if(t===null) return '<span class="tile mj-stone back"></span>';
    const tag=t===s?.wild?'赖':s?.fixed.includes(t)?'杠':'';
    const mark=tag?'<em>'+tag+'</em>':'';
    const art=window.MJTiles.face(face(t));
    return '<span role="img" class="tile mj-stone '+cls+(tag?' marked':'')+'" title="'+face(t)+tag+'" aria-label="'+face(t)+tag+'">'+art+mark+'</span>';
  }
  const run=(tiles,cls='')=>'<span class="run '+cls+'">'+tiles.map(t=>tile(t)).join('')+'</span>';
  function exposed(p,i) {
    return p.sets.map(m=>run(m.kind==='暗杠'&&i!==0&&!s.result?[null,null,null,null]:m.tiles,'pack')).join('')+
      p.bonus.map(m=>tile(m.t,'bonus')).join('');
  }
  function info(k,m) {
    return '<strong>'+tables[k].name+'　'+threshold(m)+'</strong><p>固定杠牌为'+tables[k].special+'。'+tables[k].note+'</p>';
  }
  function menu() {
    $('tables').innerHTML=tables.map((r,i)=>btn('table'+i,r.name+'<small>'+r.min+' 番起</small>',i===key?'on':'')).join('');
    $('explain').innerHTML=info(key,min);
    $('limit').innerHTML='<span>起胡</span>'+[4,5,6,0].map(n=>btn('min'+n,n?n+' 番':'不限',n===min?'on':'')).join('')+
      '<small>'+(min===tables[key].min?'推荐':'自定桌规')+'</small>';
    $('starts').innerHTML=btn('start1','开局 · 一局','major')+btn('start8','八局赛');
    $('resume').innerHTML=[1,8].map(n=>{
      const a=slots[n];
      if(!a||a.result&&a.round===n) return '';
      return btn('resume'+n,'继续'+(n===1?'短局':'八局赛')+'　'+tables[a.key].name+' · 第 '+a.round+' 局 ›','link');
    }).join('');
  }
  function seat(i) {
    const p=s.players[i],active=i===s.turn&&!s.result;
    return '<div class="who '+(active?'focus':'')+'"><strong>'+names[i]+'</strong>'+
      (s.dealer===i?'<b class="bank">庄</b>':'')+'<span>'+sign(s.scores[i])+'</span><small>'+
      W.mouths(p)+'口 · '+W.fan(p,s.key).n+'番</small></div>';
  }
  function recent(i) {
    const out=s.players[i].lastOut;
    return out?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+tile(out[0])+'</span>':'';
  }
  function rival(i) {
    const p=s.players[i];
    return '<button class="rival r'+i+'" data-do="record" aria-label="查看'+names[i]+'的牌河">'+seat(i)+
      '<div class="backs">'+run(p.hand.map(()=>null))+'</div><div class="shown">'+exposed(p,i)+'</div>'+
      '<div class="river">'+recent(i)+p.river.map(t=>tile(t)).join('')+'</div></button>';
  }
  function center() {
    const last=s.last, label=s.phase==='claim'?'等'+names[s.turn]+'应牌':s.turn===0?'轮到你了':names[s.turn]+'思考中';
    return '<div class="center"><div class="medal">'+(last?tile(last.tile,'fresh'):'<b>江</b>')+
      '<div><small>'+(last?names[last.from]+(last.rob?' 补杠':' 打出'):'晴川夜渡')+'</small><strong>'+(last?face(last.tile):'四人桌')+'</strong></div></div>'+
      '<strong>'+label+'</strong><small>'+s.log.slice(0,2).join('　')+'</small></div>';
  }
  function board() {
    $('strip').innerHTML='<span>余 <strong>'+s.wall.length+'</strong> 张</span><span>翻 '+tile(s.flip)+'</span><span>赖 '+tile(s.wild)+'</span><span>单杠 '+run(s.fixed)+'</span>'+
      btn('record','牌谱')+btn('speed',speed+'×');
    $('felt').innerHTML=rival(3)+rival(2)+rival(1)+center()+
      '<button class="myriver river" data-do="record" aria-label="我的牌河">'+recent(0)+s.players[0].river.map(t=>tile(t)).join('')+'</button>';
    for(const river of $('felt').querySelectorAll('.river')) river.scrollTop=river.querySelector('.seat-discard')?0:river.scrollHeight;
    rack();
  }
  const label=a=>a.kind==='过'?'过':a.kind==='吃'?'吃 '+a.take.map(face).join(' '):a.kind==='胡'?(s.phase==='claim'?'胡牌':'自摸胡'):a.kind+' '+face(a.t);
  function arrange() {
    const h=s.players[0].hand.slice();
    const draw=s.turn===0&&s.phase==='play'&&s.drawn!==null;
    if(draw) h.pop();
    display=sort?sorted(h):h;
    if(draw) display.push(s.drawn);
  }
  function rack() {
    const p=s.players[0],mine=s.turn===0&&!s.result,can=mine&&s.phase==='play'&&!auto;
    const chosen=display[selected];
    const index=actions.findIndex(a=>a.kind==='打'&&a.t===chosen);
    const tools=btn('hint','提示','',mine&&!auto?'':'disabled')+btn('sort',sort?'已理牌':'理牌',sort?'on':'')+btn('auto',auto?'接管':'托管',auto?'on':'');
    let buttons='',msg='';
    if(mine&&!auto) {
      buttons=actions.map((a,i)=>a.kind==='打'?'':btn('act'+i,label(a),a.kind==='过'?'':a.kind==='胡'?'major win':'call')).join('');
      if(can) {
        buttons+=btn('act'+index,index<0?'出牌':'打 '+face(chosen),'major',index<0?'disabled':'');
        const evalSelf=s.drawn!==null?W.inspect(s,0,W.context(s)):null;
        msg=evalSelf?.legal?'可以胡牌，'+(evalSelf.soft?'软胡':'硬胡')+' · 赚 '+evalSelf.delta[0]+' 分':
          evalSelf?.low?evalSelf.reason:!W.mouths(p)?'先吃碰开口，留二五八作将':'点选手牌，再点一次打出';
        if(index>=0) {
          const waits=W.waits(W.view(s),W.without(p.hand,[chosen]));
          if(waits.length) msg='普通自摸候选　'+waits.map(w=>face(w.t)+(w.ok?'':'(番不足)')).join('、');
          else msg='已选 '+face(chosen)+'，再点一次打出';
        } else if(chosen!==undefined) msg='单张杠会从牌尾补牌，点击上方杠牌按钮确认';
      } else msg='接 '+face(s.last.tile)+'？选择行动或过牌';
    } else msg=auto?'托管中 · 随时可接管':W.mouths(p)?'留意牌河，开口与杠也会放大失分':'等上家出牌可吃，任一家出牌可碰';
    $('rack').innerHTML='<div class="mine">'+seat(0)+'<div class="shown">'+exposed(p,0)+'</div><div class="tools">'+tools+'</div></div>'+
      '<div class="decision"><div class="tip" role="status">'+(hint||msg)+'</div><div class="calls">'+buttons+'</div></div>'+
      '<div class="hand">'+display.map((t,i)=>btn('pick'+i,tile(t), (selected===i?'selected ':'')+(mine&&s.phase==='play'&&s.drawn!==null&&i===display.length-1?'drawn':''),'aria-label="'+face(t)+(t===s.wild?'赖子':s.fixed.includes(t)?'单杠':'')+'" '+(can?'':'disabled'))).join('')+'</div>';
  }
  function scoreList() {
    const order=[0,1,2,3].sort((a,b)=>s.scores[b]-s.scores[a]);
    return '<div class="scores">'+order.map(i=>'<div class="'+(i===0?'me':'')+'">'+names[i]+'<strong>'+sign(s.scores[i])+'</strong><small>'+(s.result?'本局 '+sign(s.result.delta[i]):seats[i])+'</small></div>').join('')+'</div>';
  }
  function results() {
    globalThis.ArcadeShowdown?.solo(s,W,names,{tiles:true});
    const b=s.result,final=s.round===s.rounds;
    const title=b.id<0?'牌尽流局':names[b.id]+(b.id===b.from?'自摸胡':'胡牌 · '+names[b.from]+'放冲');
    let detail='<p>牌墙已空，本局各家积分不变。</p>';
    if(b.id>=0) {
      const p=s.players[b.id],hand=b.id===b.from?p.hand:[...p.hand,s.last.tile];
      detail='<h3>'+(b.soft?'软胡':'硬胡')+'　'+(b.big.join(' · ')||'小胡')+'</h3><div class="review">'+exposed(p,b.id)+run(sorted(hand))+'</div>'+
        '<p>基础 '+b.base+' 分 × 胡家 '+2**b.common+' 倍（'+fanText(p)+(b.soft?'，赖子替牌':'，硬胡 +1')+'）</p>'+
        b.lines.map(l=>'<p>'+names[l.i]+'　'+b.base+' × '+2**b.common+' × '+2**l.other+'（口杠）'+(l.dealer?' × 2 庄':'')+
          (l.extra!==1?' × '+l.extra+(b.id===b.from?' 自摸':' 放冲'):'')+' = '+l.raw+(l.raw>400?'，封顶 400':'')+'</p>').join('')+
        '<small>起胡看最低一家　'+b.low+' ≥ '+2**s.min+'　·　三家合计 +'+b.delta[b.id]+'</small>';
    }
    const rank=1+s.scores.filter(x=>x>s.scores[0]).length;
    return '<h2>'+title+'</h2>'+detail+'<h3>'+(final?(s.rounds===8?'八局总榜':'本局排名')+' · 你排第 '+rank:'第 '+s.round+' 局累计积分')+'</h3>'+scoreList()+
      '<div class="row">'+btn(final?'again':'next',final?'再来一场':'下一局','major')+btn('record','牌谱')+btn('menu','主菜单')+'</div>';
  }
  function fanText(p) {
    return Object.entries(W.fan(p,s.key).factors).filter(([,n])=>n).map(([k,n])=>k+' +'+n).join('，')||'口杠 0';
  }
  function record() {
    return '<small>下家阿芦 → 对家江叔 → 上家小棠 → 你</small>'+
      s.players.map((p,i)=>'<h3>'+names[i]+'　'+fanText(p)+'</h3><div class="review">'+exposed(p,i)+'</div><div class="review">'+(run(p.river))+'</div>').join('')+
      '<p>'+s.log.join(' / ')+'</p><h3>逐局积分　你 · 阿芦 · 江叔 · 小棠</h3>'+
      s.history.map((h,i)=>'<p>第 '+(i+1)+' 局　'+h.delta.map(sign).join('　')+'</p>').join('')+btn('back','返回','major');
  }
  function help() {
    return info(key,min)+
      '<p>四人用 136 张，庄家先出。上家出牌才可吃顺子，任一家出牌可碰同牌或明杠。胡优先于碰杠，最后才吃，同级按下家顺序截胡。吃碰后直接出牌。</p>'+
      '<div class="review">'+run([0,1,2],'pack')+run([9,10,11],'pack')+run([24,25,26],'pack')+run([27,27,27],'pack')+run([4,4])+'</div>'+
      '<p>牌型示意（忽略本局标记）　四组顺子、刻子或杠，加一对将。必须吃、碰或明杠至少一次。小胡将牌限二、五、八，手里最多一张赖子。</p>'+
      '<h3 data-manual>留赖还是杠掉？</h3><p>翻牌的同花下一张是赖，九回一，字按东南西北中发白循环，跳过固定杠牌。翻中遇到重复皮，往前补足种类。赖子替牌算软胡，按原面成牌算硬胡。赖与固定牌都不能吃碰或放冲，固定牌不能留手胡。</p>'+
      '<p>固定牌、赖子可单张杠。四张相同可暗杠，有碰再添一张可补杠，补杠可被抢。杠后从尾补牌。暗杠和单张杠不算开口。牌墙空时只能胡或出牌，单张杠无牌可补即流局。</p>'+
      '<h3>如何过门槛</h3><p>小胡底分 1。每家分别算，双方口杠番相加。明杠、补杠和固定牌杠各加一番，暗杠和赖子杠各加两番。补杠沿用碰的开口。硬胡加一番，每番翻倍。小胡涉及庄家再翻倍，自摸三家翻倍，放冲仅该家翻倍。</p>'+
      '<p>大胡每项底分 10，相加后算双方口杠与硬胡，庄不加，自摸或放冲改乘 1.5。碰碰胡、清一色不限将。全为二五八或全字可直接算将一色、风一色。四口单钓二五八接炮算全求人。抢补杠、杠上花、末张自摸算大胡，普通牌型仍需二五八将。</p>'+
      '<p>本厅约定每家都达起胡分才可胡，各家失分封顶 400，不算承包。可改门槛练习。八局赛看总分，庄胡或流局连庄，其余顺延。仅作家庭积分，地方口径有别。</p>'+
      '<h3>操作</h3><p>点牌选中，再点或按出牌。左右键选牌，回车确认，空格过，H 提示，Esc 暂停。点牌河可查整桌明牌。托管随时能接管。</p>'+btn('back','知道了','major');
  }
  function overlay() {
    const l=$('layer');
    let html='';
    if(panel==='help') html=help();
    else if(panel==='record') html=record();
    else if(panel==='leave') html='<h2>返回主菜单？</h2><p>本局尚未结束。返回后，可在本页选择继续游戏。</p><div class="row">'+btn('back','取消')+btn('leave','返回主菜单')+'</div>';
    else if(panel==='confirm') html='<h2>重新开桌？</h2><p>会替换'+(pending===8?'八局赛':'短局')+'尚未结束的本机进度。</p><div class="row">'+btn('back','取消')+btn('confirm','确认开局','major')+'</div>';
    else if(mode==='pause') html='<h2>暂歇片刻</h2>'+info(s.key,s.min)+scoreList()+'<div class="row">'+btn('continue','继续游戏','major')+btn('restart','重新开局')+btn('menu','主菜单')+'</div>';
    else if(mode==='end') html=results();
    l.hidden=!html;
    const title=panel==='help'?'先开口，再凑将':panel==='record'?'桌上牌谱':'';
    const close=panel?btn('back','关闭','close'):'';
    const top=title?'<div class="sheetHeading"><h2>'+title+'</h2>'+close+'</div>':close;
    l.innerHTML=html?'<article role="dialog" aria-label="牌局信息">'+top+html+'</article>':'';
    if(l.firstChild) l.firstChild.scrollTop=0;
  }
  function render() {
    clearTimeout(timer);
    const live=mode==='play'&&!panel;
    window.ArcadeSolo?.active(live);
    $('home').hidden=mode!=='home';
    $('board').hidden=mode==='home';
    $('pause').hidden=!live;
    $('caption').textContent=mode==='home'?'晴川夜渡':tables[s.key].name+' · '+(s.min?s.min+'番':'不限')+'　'+s.round+'/'+s.rounds;
    $('sound').textContent=sound?'音效开':'音效关';
    if(mode==='home') menu();
    else {
      actions=W.legal(s);
      arrange();
      board();
      if(live&&(auto||s.turn!==0)) timer=setTimeout(()=>{
        const v=W.view(s);
        act(v.actions.indexOf(W.choose(v)));
      }, (s.phase==='claim'?380:620)/speed);
    }
    overlay();
  }
  function reset() { selected=-1; hint=''; }
  function enter(state) {
    s=state; min=s.min; key=s.key; panel=''; mode=s.result?'end':'play'; auto=false;
    reset(); persist(); chime('开'); render();
  }
  function act(i) {
    if(mode!=='play'||panel||!actions[i]) return;
    const kind=actions[i].kind;
    W.play(s,i); reset(); persist();
    if(kind!=='过') chime(kind);
    if(s.result) {mode='end';auto=false}
    render();
  }
  function pause() {
    if(mode!=='play') return;
    mode='pause'; auto=false; reset(); persist(); render();
  }
  function pick(i) {
    if(s.turn!==0||s.phase!=='play'||auto||i<0||i>=display.length) return;
    if(selected===i) {
      const a=actions.findIndex(x=>x.t===display[i]&&x.kind==='打');
      if(a>=0) return act(a);
    }
    selected=i; hint=''; rack();
  }
  function suggest() {
    const a=W.choose(W.view(s));
    if(a.kind==='打') {
      selected=display.lastIndexOf(a.t);
      const ready=W.waits(W.view(s),W.without(s.players[0].hand,[a.t])).filter(x=>x.ok);
      hint='建议打 '+face(a.t)+' · '+(ready.length?'可自摸 '+ready.map(x=>face(x.t)).join('、'):'优先留搭子和二五八将');
    } else hint='建议'+label(a)+' · '+(a.kind==='过'?'保住现有搭子':a.kind==='胡'?'已过起胡门槛':a.kind.endsWith('杠')?'加番并从尾补牌':'开口后才可胡牌');
    rack();
  }
  function command(c) {
    const n=Number(c.match(/-?\d+$/)?.[0]);
    if(c==='sound') {
      sound=!sound;
      try {localStorage.setItem('wuhan-sound',sound?'on':'off')} catch {warning('音效偏好仅本页有效')}
      $('sound').textContent=sound?'音效开':'音效关'; chime('开'); return;
    }
    if(c==='back') panel='';
    else if(c==='help'||c==='record') {panel=c;auto=false}
    else if(c==='pause') return pause();
    else if(c==='continue') mode='play';
    else if(c==='menu'&&mode==='pause') panel='leave';
    else if(c==='menu'||c==='leave') {panel='';mode='home';s=null;auto=false}
    else if(c==='confirm'||c==='again') return enter(W.start(key,c==='again'?s.rounds:pending,min));
    else if(c==='restart'||c.startsWith('start')) {
      pending=c==='restart'?s.rounds:n;
      const old=slots[pending];
      if(!old||old.result&&old.round===pending) return enter(W.start(key,pending,min));
      panel='confirm';
    }
    else if(c==='next') return enter(W.next(s));
    else if(c.startsWith('resume')) return enter(slots[n]);
    else if(c.startsWith('table')) {key=n;min=tables[n].min}
    else if(c.startsWith('min')) min=n;
    else if(mode==='play'&&!panel) {
      if(c==='speed') speed=speed===1?3:1;
      if(c==='hint') return suggest();
      if(c==='sort') {sort=!sort;reset()}
      if(c==='auto') {auto=!auto; reset()}
      if(c.startsWith('pick')) return pick(n);
      if(c.startsWith('act')&&!auto&&s.turn===0) return act(n);
    }
    render();
  }
  document.querySelector('main').addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(b&&!b.disabled&&($('layer').hidden||$('layer').contains(b))) command(b.dataset.do);
  });
  window.addEventListener('keydown',e=>{
    if(e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||
      e.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable],a')||
      mode!=='play'||panel) return;
    if(e.key==='Escape') return pause();
    if(auto||s.turn!==0||e.target.closest?.('button')) return;
    if(e.code==='KeyH') suggest();
    else if(e.key===' ') act(actions.findIndex(a=>a.kind==='过'));
    else if(e.key==='Enter') pick(selected);
    else if(e.key==='ArrowRight'||e.key==='ArrowLeft') pick(selected<0?0:(selected+display.length+(e.key==='ArrowLeft'?-1:1))%display.length);
    else return;
    e.preventDefault();
  });
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  render();
})();
