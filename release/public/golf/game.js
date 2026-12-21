'use strict';
(()=>{
  const G=window.Golf,V=window.GolfView,$=id=>document.getElementById(id);
  const canvas=document.querySelector('canvas'),modal=$('modal');
  const label=(id,value)=>$(id).textContent=value;
  const hide=(id,hidden)=>$(id).hidden=hidden;
  const line=(parent,text,tag='p')=>{
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  };
  const fmt=x=>x.toFixed(1);
  const routeNames=['朝阳岬','潮生岛'];
  function warning(text){label('warning',text);hide('warning',false)}
  const {read,write}=G.archive(()=>localStorage,warning);
  const raw=read('tour');
  let saved=G.restore(raw),sound=read('sound')!=='off',records={};
  if(raw!==null&&!saved)warning('比杆存档损坏，已跳过。可重新开赛。');
  for(const mode of ['tour','near'])for(const route of [0,1]){
    const key=mode+route,v=read(key);
    if(v&&Number.isFinite(+v)&&+v>=(mode==='tour'?18:0)&&+v<=(mode==='tour'?161:180))records[key]=+v;
  }
  function save(){
    if(s.mode!=='tour')return;
    const value=s.done?null:JSON.stringify(s);
    saved=G.restore(value);
    write('tour',value);
  }
  let audio;
  function tone(f=520,d=.1,end=f,delay=0){
    if(!sound||!window.AudioContext)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const o=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay;
      o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
      gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.13,t+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,t+d);
      o.connect(gain).connect(audio.destination);o.start(t);o.stop(t+d+.01);
    }catch{sound=false;updateSound()}
  }
  function chord(win){
    (win?[523,659,784,1047]:[494,440,330]).forEach((f,i)=>tone(f,.28,f,i*.103));
  }
  function updateSound(){label('sound',sound?'音效 开':'音效 关')}
  $('sound').onclick=()=>{sound=!sound;updateSound();write('sound',sound?'on':'off');tone()};
  updateSound();

  globalThis.window?.ArcadeSolo?.track?.('sport',()=>s);
  let group='solo',route=0,s,screen,stage,c,player,aim,ranges,preview,shot,progress,elapsed,full;
  let clock=0,prevTime=0,frame=0,hold,drag,miss=0,bot=false,unit,short;
  function stopInput(){
    clearTimeout(hold);hold=null;drag=null;
  }
  function activity(){
    const live=screen==='match'&&!modal.open&&!document.hidden&&!s.done;
    window.ArcadeSolo?.active(live);
    cancelAnimationFrame(frame);prevTime=0;
    if(live){
      $('field').focus({preventScroll:true});
      frame=requestAnimationFrame(tick);
    }
  }
  function show(name){
    screen=name;
    for(const id of ['menu','match','finish'])hide(id,id!==name);
    hide('pause',name!=='match');stopInput();activity();
    window.scrollTo(0,0);
  }
  function menu(){
    show('menu');
    document.querySelectorAll('[data-group]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.group===group));
    document.querySelectorAll('[data-route]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.route===route));
    label('groupinfo',group==='solo'?'独自挑战球场目标，刷新个人纪录':group==='cpu'?'1 人对电脑 · 同一阵风，轮流挥杆':G.roster[group].length+' 人同屏 · 每杆轮换，最低分获胜');
    $('near').querySelector('small').textContent='3 洞 · 每洞一杆 · '+(group==='solo'?'累计 ≤ 15 米':'累计距离最短获胜');
    label('records','个人最佳　'+(records['near'+route]??'—')+' 米　 /　'+(records['tour'+route]??'—')+' 杆');
    hide('resume',!saved);
    if(saved)label('resume','继续比杆 · '+routeNames[saved.route]+' · 第 '+(saved.hole+1)+' 洞');
  }
  $('groups').onclick=e=>{if(e.target.dataset.group){group=e.target.dataset.group;menu()}};
  $('routes').onclick=e=>{if(e.target.dataset.route){route=+e.target.dataset.route;menu()}};
  function dialog(title,body,actions){
    stopInput();label('title',title);
    const details=$('details');details.replaceChildren();body(details);
    $('actions').replaceChildren();
    for(const [text,fn] of actions){
      const el=line($('actions'),text,'button');
      if(el===$('actions').firstChild)el.className='orange';
      el.onclick=()=>{modal.close();fn()};
    }
    modal.showModal();activity();
  }
  modal.oncancel=e=>e.preventDefault();
  function pause(){
    if(screen!=='match'||modal.open||s.done)return;
    dialog('比赛暂停',el=>{
      line(el,routeNames[s.route]+' · 第 '+(s.hole+1)+' 洞　'+s.players[s.turn].name);
      line(el,short?'回菜单将结束本次挑战。':'已完成的击球在本页保留，回菜单可续玩。');
    },[['继续比赛',activity],['重新开局',()=>confirmNew(s.mode,true)],['返回菜单',menu]]);
  }
  $('pause').onclick=pause;
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('help').onclick=()=>{
    dialog('球童手册',el=>{
      for(const msg of [
        '① 点或拖球场自动选杆。白圈是无风瞄点，黄圈是计入风后的预计落点。落地还会前滚，木杆滚得远，挖起杆容易停。',
        '② 点“开始挥杆”，指针进入中央绿区时再点一次。越偏离中心，球越短，方向也会向对应侧偏。没有出杆时限。',
        '③ 果岭自动换推杆。箭头指向下坡，虚线只预示前段。朝上坡一侧瞄，顺坡减力，逆坡加力。冲太快会过洞。',
        '④ 深绿长草减程，沙坑限挖起杆。比杆落水罚一杆，原地重打，每洞最多标准杆加五。分岔可抄近路，也可绕水保守打。',
        '最近旗每洞每人一次，落水或离旗超 60 米均计 60 米。三洞总和越低越好。比杆打满十八洞，按总杆数排名，平分并列。',
        '单人目标为三洞不超过 15 米或十八洞不超过 71 杆。多人每杆轮换，已完成者跳过。新开比杆会替换旧进度。',
        '键鼠操作　← → 转向，↑ ↓ 力度，按住 Shift 精调，Q / E 换杆，R 推荐，空格挥杆与继续，Esc 暂停，B 随手记。'
      ])line(el,msg);
    },[[screen==='match'?'继续比赛':'知道了',activity]]);
    window.ArcadeSolo?.guide?.('#title');
  };
  function begin(state){
    s=state;group=s.group;route=s.route;short=s.mode==='near';unit=short?' 米':' 杆';
    save();show('match');turn();
    tone(440,.12,660);
  }
  function confirmNew(mode,restart=false){
    dialog(restart?'重新开局？':'替换比杆存档？',el=>{
      line(el,restart?'本局成绩将清空，从第一洞重新打，同样的风况。':'新比赛将覆盖 '+routeNames[saved.route]+' 的第 '+(saved.hole+1)+' 洞进度。');
    },[['取消',restart?pause:menu],['确认开赛',()=>begin(G.create(mode,group,route,restart?s.seed:undefined))]]);
  }
  $('near').onclick=()=>begin(G.create('near',group,route));
  $('tour').onclick=()=>saved?confirmNew('tour'):begin(G.create('tour',group,route));
  $('resume').onclick=()=>{if(saved)begin(saved)};
  $('again').onclick=()=>begin(G.create(s.mode,s.group,s.route));
  $('back').onclick=menu;
  function table(el){
    const grid=line(el,'','table'),row=line(grid,'','tr');
    for(const text of ['洞',short?'米':'标准',...s.players.map(a=>a.name.replace('电脑 · ',''))])line(row,text,'th');
    for(let i=0;i<=(s.done?s.hole:Math.min(s.hole,17));i++){
      const course=G.course({...s,hole:i}),tr=line(grid,'','tr');
      line(tr,(i+1)+' '+course.name,'td');line(tr,short?course.size:course.par,'td');
      for(const a of s.players)line(tr,a.card[i]??'—','td');
    }
    const end=line(grid,'','tr');line(end,'合计','td');line(end,short?'米':'杆','td');
    for(const a of s.players)line(end,G.total(a),'td');
  }
  $('card').onclick=()=>dialog('已完成球洞',table,[['继续比赛',activity]]);
  function finish(){
    show('finish');
    const {low,goal,winners,win}=G.result(s),alone=s.players.length===1;
    const key=s.mode+s.route,personal=G.total(s.players[0]),best=personal<(records[key]??Infinity);
    if(best){records[key]=personal;write(key,String(personal))}
    label('outcome',alone?(win?'挑战成功！':'未达目标'):(winners.length>1?'并列第一':winners[0].name+' 获胜'));
    label('summary',routeNames[s.route]+' · '+(short?'最近旗挑战':'十八洞比杆')+'　'+
      (alone?'目标 ≤ '+goal:'最低 '+low)+unit+(best?'　个人新纪录！':'')+
      '　末杆 · '+player.name+' '+(shot.wet?'落水':shot.sunk?'进洞':short?'距旗 '+fmt(shot.distance)+' 米':'封顶'));
    label('totals',s.players.map(a=>a.name+'　'+G.total(a)+unit).join('　 /　'));
    $('board').replaceChildren();table($('board'));chord(win||s.group!=='cpu'&&!alone);
  }
  function weather(){
    const green=G.terrain(c,player.pos)==='果岭',v=green?c.slope:c.wind;
    label('wind',(green?'下坡 ':'海风 ')+V.arrow(v)+' '+fmt(Math.hypot(v.x,v.y))+(green?' %':' 米/秒'));
  }
  function turn(){
    stopInput();stage='aim';elapsed=0;shot=null;progress=0;full=false;miss=0;
    c=G.course(s);player=structuredClone(s.players[s.turn]);bot=s.group==='cpu'&&s.turn===1;
    ranges=G.ranges(c,player.pos);
    aim=bot?G.computer(c,player.pos):G.suggest(c,player.pos);
    label('format',routeNames[route]+' / '+(short?'最近旗':'比杆')+'　'+(s.hole+1)+' / '+(short?3:18));
    hide('standing',false);
    const best=s.players.filter(a=>a.card.length>s.hole).map(a=>a.card[s.hole]);
    label('standing','已完成 '+G.total(player)+unit+(best.length?'　·　本洞领先 '+Math.min(...best)+unit:
      short?s.players.length===1?'　·　目标 15 米':'　·　本洞率先开球':'　·　同期标准 '+G.parSum(s,s.hole)+' 杆'));
    label('hole',c.name+' · '+c.size+' 米 · 标准 '+c.par);
    label('player',player.name+'　'+(short?'开球':'第 '+(player.strokes+1)+' 杆'));
    label('lie',G.terrain(c,player.pos));label('distance','距旗 '+fmt(G.dist(player.pos,c.pin))+' 米');
    hide('report',true);hide('controls',false);hide('call',true);hide('timing',false);
    hide('zoom',G.dist(player.pos,c.pin)>=54);label('zoom','全景');
    $('needle').style.left='50%';$('hit').disabled=bot;
    label('hit',bot?'电脑正在读风…':aim.club===5?'开始推杆':'开始挥杆');
    label('guide',bot?'电脑将自动出杆，下一杆请等交接提示。':'点球场瞄准 · 空格或点两次挥杆，停在绿区');
    V.fit(c,player.pos,full);weather();update();
    draw();
  }
  $('zoom').onclick=()=>{
    full=!full;label('zoom',full?'近景':'全景');V.fit(c,player.pos,full);weather();draw();
  };
  function update(){
    const r=ranges[aim.club];
    preview=Object.assign(G.shoot(c,player.pos,aim,0),{aim,range:r});
    label('club',G.clubs[aim.club][0]+' · '+Math.round(r)+' 米');
    label('power',fmt(aim.power*100)+'%');label('meters',fmt(r*aim.power)+' 米');
    $('fill').style.width=aim.power*100+'%';
    const lie=G.terrain(c,preview.carry);
    label('hint',preview.putt?'网格箭头指下坡，往上坡侧瞄。虚线仅显示前段，注意收力。':
      (G.terrain(c,player.pos)==='沙坑'?'沙坑脱困 · 仅限挖起杆。':'白圈瞄准，黄圈落地。')+
      '预计落在'+lie+(preview.wet?'，有落水风险！':lie==='沙坑'?'，几乎不滚。':
        '，前滚约 '+fmt(G.dist(preview.carry,preview.end))+' 米。'));
    for(const el of $('controls').querySelectorAll('button')){
      el.disabled=bot||stage!=='aim'||(['prev','next'].includes(el.id)&&ranges.filter(Boolean).length===1);
    }
  }
  function canAim(){return screen==='match'&&!modal.open&&stage==='aim'&&!bot}
  function change(n){
    if(!canAim())return;
    let i=aim.club;
    do{i=(i+n+6)%6}while(!ranges[i]);
    aim.club=i;update();
  }
  function reset(){if(canAim()){aim=G.suggest(c,player.pos);update()}}
  $('reset').onclick=reset;$('prev').onclick=()=>change(-1);$('next').onclick=()=>change(1);
  function adjust(key,fine=false){
    if(!canAim())return;
    const dir=(key==='left'?-1:key==='right'?1:0);
    if(dir)aim.dir+=dir*(fine?.0015:.0075);
    else aim.power=G.clamp(aim.power+(key==='up'?1:-1)*(fine?.001:.005),.005,1);
    update();
  }
  for(const el of document.querySelectorAll('[data-adjust]')){
    el.onpointerdown=e=>{
      if(e.button!==0||!canAim())return;
      stopInput();el.setPointerCapture(e.pointerId);adjust(el.dataset.adjust);
      const repeat=()=>{if(canAim()){adjust(el.dataset.adjust);hold=setTimeout(repeat,53)}};
      hold=setTimeout(repeat,340);
    };
    el.onlostpointercapture=stopInput;
    el.onclick=e=>{if(!e.detail)adjust(el.dataset.adjust)};
  }
  function point(e){
    if(!canAim()||drag!==e.pointerId)return;
    const rect=canvas.getBoundingClientRect();
    aim=G.aimAt(c,player.pos,V.world(e.clientX-rect.left,e.clientY-rect.top));update();
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||!canAim())return;
    canvas.setPointerCapture(e.pointerId);drag=e.pointerId;point(e);
  };
  canvas.onpointermove=point;canvas.onlostpointercapture=stopInput;
  function hit(){
    if(modal.open||screen!=='match')return;
    if(stage==='result'){turn();return}
    if(bot||stage==='flight')return;
    if(stage==='aim'){
      stopInput();elapsed=0;stage='timing';$('needle').style.left='0%';update();tone(350,.09,540);
      label('hit','击球！');label('guide','指针到中央绿区时再按一次，越接近中心越准。');
    }else if(stage==='timing'){
      const x=needle();
      launch(Math.sign(x)*Math.max(0,(Math.abs(x)-.14)/.86));
    }
  }
  $('hit').onclick=hit;
  function needle(){return -Math.cos(elapsed*Math.PI/(aim.club===5?1550:1280))}
  function launch(error){
    miss=error;stage='flight';elapsed=0;
    shot=G.shoot(c,player.pos,aim,error);progress=0;
    $('hit').disabled=true;
    label('hit',shot.putt?'滚动中…':'飞行中…');
    label('call',error===0?'完美击球！':Math.abs(error)<.23?'好球！':error<0?'偏左':'偏右');
    hide('call',false);tone(shot.putt?600:1080,.13,165);
  }
  function land(){
    stage='result';progress=1;
    const before=s.hole,score=G.play(s,aim,miss);
    save();draw();
    if(s.done){finish();return}
    const report=$('report'),who=s.players[s.turn].name;
    report.replaceChildren();
    const rank=['信天翁！','老鹰球！','小鸟球！','标准杆','柏忌','双柏忌'][score.score-c.par+3];
    const title=shot.wet?'落水':shot.sunk?(player.strokes===0?'一杆进洞！':rank||'漂亮入洞！'):shot.lie;
    label('call',title);
    line(report,title,'strong');
    line(report,short?'本洞计 '+score.score+' 米'+(shot.wet?'（落水）':''):
      score.capped?'达到上限，本洞计 '+score.score+' 杆':
      shot.wet?'罚一杆，回原位重打。':shot.sunk?'本洞 '+score.score+' 杆 · 标准 '+c.par+' 杆':
      '剩余 '+fmt(shot.distance)+' 米 · 已打 '+(player.strokes+1)+' 杆');
    if(score.score!==undefined){
      const total=G.total(player)+score.score;
      line(report,'累计 '+(short?fmt(total):total)+unit);
    }
    label('distance',shot.wet?'落水':'距旗 '+fmt(shot.distance)+' 米');
    label('lie',shot.sunk?'已入洞':shot.lie);
    hide('standing',true);
    if(shot.sunk)chord(true);else tone(shot.wet?240:550,.19,shot.wet?65:360);
    hide('controls',true);hide('report',false);hide('timing',true);
    label('guide',before!==s.hole?'本洞结束 · '+who+' 先开球':'轮到 '+who+'，确认后继续');
    label('hit',before!==s.hole?'下一洞':s.players.length>1?'交给 '+who:'下一杆');
    $('hit').disabled=false;
  }
  function draw(){
    const ghosts=s.players.filter(a=>a.name!==player.name&&a.strokes&&a.card.length===s.hole).map(a=>a.pos);
    V.draw(clock,shot,progress,shot?null:preview,ghosts);
  }
  function tick(time){
    const dt=prevTime?Math.min(65,time-prevTime):0;prevTime=time;
    clock+=dt;elapsed+=dt;
    if(stage==='timing')$('needle').style.left=(50+50*needle())+'%';
    if(stage==='aim'&&bot&&elapsed>=1050){
      launch(G.cpuError(s));
    }
    if(stage==='flight'){
      progress=Math.min(1,elapsed/(shot.putt?1060:1590));
      if(progress===1){land();if(s.done)return}
    }
    draw();frame=requestAnimationFrame(tick);
  }
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||screen!=='match'||modal.open||
       document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog,[role=dialog]'))return;
    const key=e.code;
    if(key==='Space'&&e.target.closest?.('button,a')&&e.target.matches(':focus-visible')&&e.target!==$('hit'))return;
    if(!['Space','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyQ','KeyE','KeyR'].includes(key))return;
    e.preventDefault();
    if(key.startsWith('Arrow')){
      $('field').focus({preventScroll:true});adjust(key.slice(5).toLowerCase(),e.shiftKey);
    }
    else if(!e.repeat){
      if(key==='Escape')pause();
      if(key==='Space')hit();
      if(key==='KeyQ'||key==='KeyE')change(key==='KeyQ'?-1:1);
      if(key==='KeyR')reset();
    }
  });
  new ResizeObserver(()=>{if(screen==='match'&&c){V.resize();weather();draw()}}).observe(canvas);
  menu();
})();
