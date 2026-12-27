'use strict';
(() => {
  const U=Ur,$=id=>document.getElementById(id);
  const coin=s=>s?'lapis':'ivory';
  const img=(name,cls='')=>`<img src="${name}.svg" alt="" class="${cls}" draggable="false">`;
  const button=(key,label,css='')=>`<button data-do="${key}" class="${css}">${label}</button>`;
  const choices=html=>'<div class="choices">'+html+'</div>';
  const row=(a,b,c)=>`<div class="row"><span>${a}</span><strong>${b}</strong><span>${c}</span></div>`;
  const pct=n=>(n*100/16)+'%';
  const descriptions=['偏爱冲刺，优先带领前锋穿过共道。','偏爱吃子，愿意冒险在共道等候对手。','计算风险，权衡下次掷骰的多种可能。'];
  const tileNames=['','star','wave','sun','lotus','wave','star','sun','lotus','star','wave','star','sun','wave','lotus'];
  globalThis.window?.ArcadeSolo?.track?.('board',()=>g);
  let g=null,layer='',timer=0,busy=false,level=1,sound=true,audio=null,hint=null;
  const memory={};
  function read(key){
    if(key in memory)return memory[key];
    try{return localStorage.getItem('ur.'+key)}catch{$('warning').hidden=false;return null}
  }
  function write(key,value){
    memory[key]=value;
    try{
      if(value===null)localStorage.removeItem('ur.'+key);
      else localStorage.setItem('ur.'+key,value);
    }catch{$('warning').hidden=false}
  }
  const slot=mode=>mode==='tour'?'journey':'round';
  function saved(key){
    const match=U.load(read(key));
    return match&&match.phase!=='done'&&slot(match.mode)===key?match:null;
  }
  function persist(){
    if(g.phase==='done'){
      write(slot(g.mode),null);
      const record=records[g.mode];
      record[0]++;
      record[1]+=Number(g.side===0);
      if(g.side===0){
        const total=g.results.reduce((a,r)=>a+r.stats[0].rolls,0);
        record[2]=Math.min(record[2]||Infinity,total);
      }
      write('records',JSON.stringify(records));
    }else write(slot(g.mode),U.save(g));
  }
  const records={};
  let prior;
  try{prior=JSON.parse(read('records'))}catch{}
  for(const mode in U.modes){
    const a=prior?.[mode];
    records[mode]=Array.isArray(a)&&a.length===3&&a.every(n=>Number.isSafeInteger(n)&&n>=0&&n<1e9)&&a[0]>=a[1]?a:[0,0,0];
  }
  if(['0','1','2'].includes(read('level')))level=Number(read('level'));
  sound=read('sound')!=='off';
  function soundLabel(){
    $('sound').textContent='音效'+(sound?'开':'关');
    $('sound').setAttribute('aria-pressed',String(sound));
  }
  function unlock(){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function play(notes){
    if(!sound||!audio||audio.state!=='running')return;
    notes.forEach((hz,i)=>{
      const start=audio.currentTime+i*.083;
      const osc=audio.createOscillator(),vol=audio.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(hz,start);
      osc.frequency.exponentialRampToValueAtTime(hz*.94,start+.15);
      vol.gain.setValueAtTime(.001,start);
      vol.gain.exponentialRampToValueAtTime(.104,start+.009);
      vol.gain.exponentialRampToValueAtTime(.0001,start+.22);
      osc.connect(vol).connect(audio.destination);osc.start(start);osc.stop(start+.25);
    });
  }
  const active=on=>window.ArcadeSolo?.active(on);
  const ai=()=>g.side===1&&g.mode!=='duo';
  const label=s=>s===0?(g.mode==='duo'?'贝母':'贝母 · 你'):(g.mode==='duo'?'青金':'青金 · '+U.styles[g.ai]);
  const dice=()=>U.bitCount(g.mask);
  const isPlay=()=>g&&(g.phase==='move'||g.phase==='roll');
  function stopClock(){clearTimeout(timer);busy=false}
  function close(){
    layer='';$('veil').hidden=true;$('page').inert=false;
  }
  function dialog(id,title,content){
    stopClock();active(false);layer=id;
    $('panel').innerHTML='<h2 id="caption">'+title+'</h2>'+content;
    $('veil').hidden=false;$('page').inert=true;
    $('panel').scrollTop=0;
    if(!document.querySelector('dialog[open]'))$('panel').focus({preventScroll:true});
  }
  function view(match){
    $('home').hidden=match;
    $('match').hidden=$('stop').hidden=$('heading').hidden=!match;
    document.body.classList.toggle('play',match);
  }
  function home(){
    stopClock();close();view(false);active(false);
    g=null;hint=null;
    $('style').textContent='单局对手 · '+U.styles[level];
    $('continue').innerHTML=['round','journey'].map(key=>{
      const a=saved(key);
      if(!a)return '';
      const summary=key==='journey'?'战绩 '+U.score(a).join(' ∶ '):'已出场 '+U.count(a,0,15)+' / '+a.size;
      return button(key,'继续'+U.modes[a.mode]+'　·　'+summary);
    }).join('');
  }
  function start(mode,n=3){
    g=U.game(mode,level,Math.floor(Math.random()*2),n);
    hint=null;persist();resume();
  }
  function request(mode){
    const old=saved(slot(mode));
    if(mode==='duo'||old){
      dialog('start',U.modes[mode],
        (old?'<p>新开将替换「'+U.modes[old.mode]+'」的本机进度。</p>':'')+
        (mode==='duo'?'<p>轮流操作，贝母在下，青金在上。随机决定先手。</p>':'')+
        choices(button('home','取消')+(mode==='duo'?button('new-duo','三子')+button('seven','七子','gold'):button('new-'+mode,'确认新开','gold'))));
    }else start(mode);
  }
  function camp(){
    const i=g.results.length,[name,bot,...routes]=U.legs[i];
    const seen=g.results.map((r,k)=>`<div>${U.legs[k][0]} · ${U.routes[r.route][0]}　${r.win?'负':'胜'}　${r.out.join(' ∶ ')}</div>`).join('');
    dialog('camp','第 '+(i+1)+' 站 · '+name,
      '<p>双河远征　'+U.score(g).join(' ∶ ')+'　五局三胜，每站增加一子，轮换先手。</p>'+
      (seen?'<div class="slate">'+seen+'</div>':'')+
      '<p>本局各 <b>'+(i+3)+' 子</b>　对手 · '+U.styles[bot]+'　'+U.names[(g.first+i)%2]+'先行</p>'+
      '<p>选一条路线启程，特殊规则对双方同时生效。</p>'+
      '<div class="routepick">'+routes.map((k,j)=>button('leg'+j,img(({bloom:'lotus',wind:'pip',fort:'star',tide:'wave'})[k])+U.routes[k][0]+'<small>'+U.routes[k][1]+'</small>')).join('')+'</div>'+
      choices(button('home','保存并返回')+button('rules','基础玩法')));
  }
  function player(s){
    const box=$(s?'blue':'white');
    const done=U.count(g,s,15);
    box.classList.toggle('now',g.side===s);
    box.innerHTML=img(coin(s))+'<strong>'+label(s)+'</strong><span>营中 '+U.count(g,s,0)+'</span>'+
      (g.wind[s]?'<em>风印 ×1</em>':'')+'<b>出场 '+done+' / '+g.size+'</b>'+
      '<div class="progress">'+Array.from({length:g.size},(_,i)=>'<i>'+(i<done?img(coin(s)):'')+'</i>').join('')+'</div>';
  }
  const address=(s,p)=>'c'+(U.shared(p)?2:s)+'-'+p;
  function cell(s,p,options){
    const gate=p===0||p===15,shared=U.shared(p);
    const side=g.board[s].includes(p)?s:shared&&g.board[1-s].includes(p)?1-s:null;
    const tile=gate?'gate'+(p?' exit':''):U.flower(g,p)?'lotus':tileNames[p];
    const idx=options.findIndex(m=>m.to===p&&(shared||g.side===s));
    const move=options[idx];
    let cls='cell '+tile;
    if(move)cls+=' legal';
    else if(g.last?.to===p&&(shared||g.last.s===s))cls+=' trail';
    if(hint&&(shared||g.side===s)&&(hint.from===p||hint.to===p))cls+=' mark';
    const arrow=p<4||p===13?'←':p===4?(s?'↓':'↑'):p===12?(g.side?'↑':'↓'):p===14?'←':'→';
    const info=gate?(p?'出场':'营地'):p+' 格'+(U.safe(g,p)?' 庇护':'')+(U.flower(g,p)?' 花格':'');
    const title=move?U.describe(move):info+(side!==null&&!gate?' '+U.names[side]:'');
    const face=gate?(p?'<span>←</span><span>15 出</span>':img(coin(s))+'<span>入 ×'+U.count(g,s,0)+'</span>'):
      '<span class="num">'+p+arrow+'</span>'+(U.safe(g,p)?'<span class="shield">盾</span>':'')+
      (side!==null?img(coin(side),'piece'):'');
    const badge=move?`<span class="tag ${move.hit?'hit':''}">${idx+1}·${move.hit?'吃':move.again?'花':move.to===15?'出':'走'}</span>`:'';
    return `<button id="${address(s,p)}" class="${cls}" title="${title}" aria-label="${title}" ${move?'data-do="move'+idx+'"':'disabled'}>${face+badge}</button>`;
  }
  function paintBoard(options){
    const row=s=>[4,3,2,1,0,15,14,13].map(p=>cell(s,p,options)).join('');
    $('board').innerHTML=row(1)+[5,6,7,8,9,10,11,12].map(p=>cell(g.side,p,options)).join('')+row(0);
    player(0);player(1);
  }
  function preview(){
    let total=0;
    $('odds').innerHTML=U.weights.map((w,d)=>{
      const moves=U.moves(g,d);
      if(moves.length)total+=w;
      const cls=(moves.length?'possible ':'')+(g.mask!==null&&dice()===d?'rolled':'');
      return `<span class="${cls}" title="${moves.length} 种走法"><b>${d} 点</b>${pct(w)}</span>`;
    }).join('');
    $('chances').textContent='当前可走概率 '+pct(total);
  }
  function detail(m){
    const chance=U.exposure(g,g.side,m.to);
    const note=m.again?'再掷一次':m.to===15?'精确出场':U.safe(g,m.to)?'庇护':!U.shared(m.to)?'私道':
      chance?'受击 '+(chance*100)+'%':'暂时安全';
    return (m.hit?'吃子 · ':'')+note;
  }
  function paint(toss=false){
    const rolling=g.phase==='roll',cpu=ai(),can=!(cpu||rolling||busy);
    const legal=U.moves(g),options=can?legal:[];
    $('name').textContent=g.mode==='tour'?U.legs[g.results.length][0]+' · '+U.score(g).join(' ∶ '):U.modes[g.mode];
    $('route').textContent=U.routes[g.route][0]+' · 规则';
    $('turn').innerHTML=img(coin(g.side))+U.names[g.side]+(cpu?'思考':g.mode==='duo'?'行棋':'回合')+'<b>'+(rolling?'待掷':dice()+' 点')+'</b>';
    $('dice').classList.toggle('toss',toss);
    $('dice').classList.toggle('waiting',rolling);
    $('dice').innerHTML=[0,1,2,3].map(i=>img(g.mask&(1<<i)?'pip':'blank')).join('');
    paintBoard(options);preview();
    const wind=can&&g.wind[g.side];
    let guide='';
    if(rolling){
      guide=(g.last?.again?'落在花格，再掷一次。':'')+(cpu?U.styles[g.ai]+'即将掷骰。':g.stats[g.side].rolls?'先把全部棋子送到第 15 步。':'掷四骰，数蓝尖。点亮的格子就是落点。');
    }else if(busy)guide='四骰落定中…';
    else if(!legal.length)guide=(dice()?'没有合法落点。':'零点停步。')+(wind?'可用风印重掷。':'即将换手。');
    else if(cpu)guide=U.styles[g.ai]+'正在选择路线。';
    else if(hint)guide='建议 '+U.describe(hint)+'。'+(hint.hit?'让对方从营地重来。':hint.again?'继续掌握先手。':hint.to===15?'正好出场。':'兼顾推进和被吃风险。');
    else guide=legal.length===1?'点击发光落点，或按空格走这一步。':'选发光的落点。受击率指对手下一掷能吃到此子的概率。';
    $('guide').textContent=guide;
    $('actions').innerHTML=rolling&&!cpu?button('roll','掷骰','gold'):
      options.length?options.map((m,i)=>button('move'+i,options.length===1?U.describe(m):'<strong>'+ (i+1)+'</strong> '+U.describe(m).split(' ·')[0]+'<small>'+detail(m)+'</small>',options.length===1?'gold':m.from===hint?.from?'suggest':'')).join(''):
      wind?button('pass','停步换手'):'';
    $('assist').innerHTML=(options.length>1?button('hint','星官提示'):'')+(wind?button('wind','用风印重掷'):'');
    $('last').textContent=g.log[0]||'从营地向左入场，走完中排后，折回自己的出口。';
  }
  function resume(){
    stopClock();close();
    if(!g)return home();
    if(g.phase==='camp')return camp();
    if(!isPlay())return report(true);
    view(true);active(true);paint();schedule();
  }
  function pause(){
    if(layer||!isPlay())return;
    dialog('pause','已暂停','<p>'+U.modes[g.mode]+' · '+U.names[g.side]+(g.phase==='move'?'已经掷出 '+dice()+' 点。':'待掷骰。')+' 每一步都会自动记录。</p>'+
      choices(button('resume','继续对局','gold')+button('rules','玩法')+button('report','战报'))+
      choices(button('leave','保存并返回主菜单')+button('restart','重新开始')));
  }
  function schedule(){
    if(layer||!isPlay())return;
    if(g.phase==='roll'){
      if(ai())timer=setTimeout(roll,565);
    }else if(ai())timer=setTimeout(()=>commit(U.choose(g)),530);
    else if(!U.moves(g).length&&!g.wind[g.side])timer=setTimeout(()=>commit(31),960);
  }
  function roll(){
    if(layer||busy||g.phase!=='roll')return;
    if(!U.act(g,Math.floor(Math.random()*16)))return;
    hint=null;busy=true;persist();play([290,420,368,530]);paint(true);
    timer=setTimeout(()=>{busy=false;paint();schedule()},425);
  }
  function commit(code){
    if(layer||busy||g.phase!=='move')return;
    const s=g.side;
    if(!U.act(g,code))return;
    hint=null;persist();
    if(!isPlay()){
      play(g.side===0||g.mode==='duo'?[330,440,554,660,880]:[440,329,247]);
      paintBoard([]);
      report(true);
      return;
    }
    const move=code<31&&g.last;
    if(move)play(move.hit?[120,98,275]:move.again?[494,660,988]:move.to===15?[440,659,880]:[210,325]);
    else play(code===32?[330,554,744]:[128]);
    paint();
    if(move&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const start=$(address(s,move.from)).getBoundingClientRect();
      const target=$(address(s,move.to)),end=target.getBoundingClientRect();
      const dx=start.x-end.x,dy=start.y-end.y;
      (target.querySelector('.piece')||target).animate?.([
        {transform:'translate('+dx+'px,'+dy+'px)'},
        {transform:'translate('+(dx/2)+'px,'+(dy/2-22)+'px) scale(1.12)'},
        {transform:'translate(0,0)'}
      ],{duration:310,easing:'ease-out'});
    }
    schedule();
  }
  function rules(){
    const route=g&&g.phase!=='camp'?'<p><b>'+U.routes[g.route][0]+'</b>　'+U.routes[g.route][1]+'</p>':'';
    const paused=layer==='pause';
    dialog(paused?'rulesPause':'rules','如何赢下乌尔王棋',
      '<p>本作采用二十格竞走的休闲规则。贝母走下排，青金走上排。先让己方全部棋子出场者获胜。</p>'+
      '<div class="slate"><div>① 从「入」向左走 1–4，转入中排。</div><div>② 共道 5–12 向右，与对手争道。</div><div>③ 从 12 转回己方 13、14，向左到 15 出场。</div></div>'+
      '<p><b>四枚二值骰</b>　每枚各有一半机会亮蓝尖，合计 0–4 点。每次用全部点数走一子。掷到 0 或无路时停步换手，有路必须走。</p>'+
      '<p><b>吃子和庇护</b>　可以跨子，不能叠己子。共道落在敌子上就让它回营。带盾的第 8 格保护占领者，不能被吃，也不能挤入。</p>'+
      '<p><b>花格连掷</b>　落在 4、8、14 再掷一次，可换子走。超过 15 就不能走该子。例：营中掷出 4，直达第 4 格，立即连掷。</p>'+
      '<p><b>操作</b>　点「掷骰」后点发光的目的格。键盘用空格掷骰或执行唯一走法，数字选步，H 提示，Esc 暂停。概率条亮边表示当前一掷可走的点数。</p>'+
      '<p><b>双河远征</b>　五局三胜，双方轮换先手。每站开局选一种共同规则，棋子从三枚渐增至七枚。单局与远征各留一份进度。</p>'+
      route+choices(button(paused?'backPause':g?'resume':'home',g?'返回':'知道了','gold')));
    window.ArcadeSolo?.guide?.('#caption');
  }
  function report(end=false){
    const [a,b]=g.stats,tour=g.mode==='tour',done=g.phase==='done';
    const title=!end?'本局战报':tour?(done?(g.side?'远征惜败':'远征凯旋'):(g.side?'本站失利':'本站告捷')):U.names[g.side]+'获胜';
    const rolls=U.weights.map((_,d)=>row(a.dice[d],d+' 点',b.dice[d])).join('');
    let action=button('resume','返回对局','gold');
    if(end)action=button('home','主菜单')+(done?button('again',tour?'重走远征':'再来一局','gold'):button('next','前往下一站','gold'));
    const recap=tour?'<p>远征比分　'+U.score(g).join(' ∶ ')+'</p>'+g.results.map((r,i)=>row(r.out[0],U.legs[i][0]+' · '+U.routes[r.route][0],r.out[1])).join(''):'';
    dialog(end?'end':'report',title,
      '<p>'+U.modes[g.mode]+'　·　'+U.routes[g.route][0]+'　·　各 '+g.size+' 子</p>'+
      row(label(0),'对阵',label(1))+row(U.count(g,0,15),'已出场',U.count(g,1,15))+
      row(a.rolls,'掷骰',b.rolls)+row(a.hits,'吃子',b.hits)+row(a.bonus,'连掷',b.bonus)+row(a.pass,'停步',b.pass)+
      choices(action)+recap+
      '<details><summary>掷骰分布</summary>'+rolls+'</details>'+
      (g.log.length?'<h3>最近棋步</h3><div class="slate history">'+g.log.map(line=>'<div>'+line+'</div>').join('')+'</div>':''));
  }
  function record(){
    dialog('record','本机战绩','<p>以贝母方统计胜场，远征按整趟计算。最少掷骰为获胜时贝母方累计次数。</p>'+
      Object.entries(records).map(([mode,[all,wins,best]])=>'<div class="slate"><b>'+U.modes[mode]+'</b><div>'+wins+' 胜 / '+all+' 场　最少掷骰 '+(best||'—')+'</div></div>').join('')+choices(button('home','返回','gold')));
  }
  function dispatch(key){
    unlock();
    if(key==='sound'){
      sound=!sound;write('sound',sound?'on':'off');soundLabel();unlock();play([440,660]);return;
    }
    if(key==='backPause'){
      close();pause();
      // The guide's native dialog finishes restoring focus after its close click.
      const trigger=$('panel').querySelector('[data-do="rules"]');
      if(trigger)requestAnimationFrame(()=>trigger.focus({preventScroll:true}));
      return;
    }
    if(key==='leave'||key==='exit'){
      const menu=key==='leave';
      const message=$('warning').hidden?'本局已自动保存，可在单人设置页继续。':
        menu?'进度仅在当前页面保留。':'浏览器无法保存，离开此页将丢失本局进度。';
      return dialog(key,'离开当前对局？','<p>'+message+'</p>'+
        choices(button(menu?'backPause':'resume','取消','gold')+button(menu?'home':'confirmExit',menu?'返回主菜单':'返回上一级')));
    }
    if(key==='confirmExit')return location.assign(document.querySelector('.back').href);
    if(key==='home')return home();
    if(key==='rules')return rules();
    if(key==='record')return record();
    if(key==='report')return report();
    if(key==='pause')return pause();
    if(key==='resume')return resume();
    if(key==='style'){
      dialog('style','选择单局对手','<div class="options">'+U.styles.map((t,i)=>button('ai'+i,t+(level===i?' · 当前':'')+'<small>'+descriptions[i]+'</small>',level===i?'selected':'')).join('')+'</div>'+choices(button('home','返回')));
      return;
    }
    if(key.startsWith('ai')){
      level=Number(key.slice(2));write('level',String(level));return home();
    }
    if(key==='round'||key==='journey'){
      g=saved(key);return resume();
    }
    if(Object.hasOwn(U.modes,key))return request(key);
    if(key.startsWith('new-'))return start(key.slice(4));
    if(key==='seven')return start('duo',7);
    if(key==='restart'){
      return dialog('restart','重新开始？','<p>将放弃本次'+U.modes[g.mode]+'的全部进度。</p>'+choices(button('resume','继续原局')+button('again','确认重开','gold')));
    }
    if(key==='again')return start(g.mode,g.n);
    if(key==='next'||key.startsWith('leg')){
      if(U.act(g,key==='next'?35:key==='leg0'?33:34)){
        persist();resume();
      }
      return;
    }
    if(layer||!isPlay()||ai()||busy)return;
    if(key==='roll')return roll();
    if(g.phase!=='move'){
      if(key==='hint'||key.startsWith('move'))$('guide').textContent='请先掷骰，再选择落点。';
      return;
    }
    if(key==='hint'){hint=U.rank(g,2)[0];paint();return}
    if(key==='wind')return commit(32);
    if(key==='pass')return commit(31);
    if(key.startsWith('move')){
      const m=U.moves(g)[Number(key.slice(4))];
      if(m)commit(16+m.from);
      else $('guide').textContent='没有第 '+(Number(key.slice(4))+1)+' 个走法，请选发光的落点。';
    }
  }
  for(const node of [$('page'),$('panel')])node.addEventListener('click',e=>{
    const el=e.target.closest('button[data-do],a[data-do]');
    if(el?.dataset.do==='exit'){
      if(!isPlay()||layer)return;
      e.preventDefault();
    }
    if(el&&!el.disabled)dispatch(el.dataset.do);
  });
  window.addEventListener('keydown',e=>{
    if(e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
        e.target.closest?.('input,select,textarea,[contenteditable],#arcade-chat,dialog')||
        document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){
      if(layer==='end'||layer==='camp')return;
      e.preventDefault();
      if(!layer)pause();
      else if(layer==='rulesPause'||layer==='leave')dispatch('backPause');
      else if(g)resume();
      else home();
      return;
    }
    if(layer||!isPlay()||ai()||busy)return;
    if(e.code==='Space'){
      if(e.target.closest?.('button,a')&&e.target.matches(':focus-visible'))return;
      e.preventDefault();
      if(g.phase==='roll')dispatch('roll');
      else if(U.moves(g).length===1)dispatch('move0');
    }else if(/^[1-8]$/.test(e.key))dispatch('move'+(Number(e.key)-1));
    else if(e.key.toLowerCase()==='h')dispatch('hint');
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  soundLabel();home();
})();
