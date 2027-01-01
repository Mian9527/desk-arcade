'use strict';
(function(){
  const E=window.Pool,T=window.PoolTable,$=id=>document.getElementById(id);
  const modes={drill:'残局速打',match:'完整对局',duo:'同屏双人',practice:'自由练习',tour:'巡回挑战'};
  const levels=['新手','熟手','高手'],groups=['待分组','全色','花色'];
  const slots={},history={},prefix='pool.v1.';
  let unavailable=false;
  function read(key){try{return localStorage.getItem(prefix+key)}catch{unavailable=true;return null}}
  function write(key,val){
    try{localStorage.setItem(prefix+key,JSON.stringify(val))}
    catch{unavailable=true;$('storage').textContent='存储空间不可用，本次进度仅在页面内保留。'}
  }
  function parsed(key){
    try{const raw=read(key);return raw&&raw.length<24000?JSON.parse(raw):null}catch{return null}
  }
  const stats={games:0,wins:0,tours:0,titles:0,best:0,drills:[0,0,0,0,0]};
  const stored=parsed('stats'),number=n=>Number.isSafeInteger(n)&&n>=0&&n<1e9;
  if(stored&&Object.keys(stats).every(k=>k==='drills'?
    Array.isArray(stored[k])&&stored[k].length===5&&stored[k].every(number):number(stored[k])))
    for(const k of Object.keys(stats))stats[k]=stored[k];
  let recent='';
  for(const mode of Object.keys(modes)){
    const save=parsed(mode),s=E.restore(JSON.stringify(save?.s));
    if(!s||s.mode!==mode)continue;
    slots[mode]=s;
    const h=save.h;
    if(h&&E.restore(JSON.stringify(h.s))?.mode===mode&&h.s.winner===-1&&
       h.input&&['a','p','x','y'].every(k=>Number.isFinite(h.input[k])))history[mode]=h;
    if(parsed('recent')===mode)recent=mode;
  }
  let sound=parsed('audio')!==false,ac,lastHit=0;
  function audio(){
    if(!sound)return;
    try{
      if(!ac)ac=new AudioContext();
      if(ac.state==='suspended')ac.resume().catch(()=>{});
    }catch{}
  }
  function tone(type,amount=1){
    if(!ac||!sound||ac.state!=='running')return;
    const t=ac.currentTime;
    if(type==='hit'&&t-lastHit<.022)return;
    if(type==='hit')lastHit=t;
    const [pitch,decay,volume]=({hit:[1340,.047,.09],rail:[205,.09,.12],drop:[139,.23,.16],
      cue:[515,.071,.14],win:[660,.41,.08],end:[245,.31,.06]})[type];
    for(const ratio of [1,1.73]){
      const oscillator=ac.createOscillator(),gain=ac.createGain();
      oscillator.type=type==='drop'||type==='rail'?'sine':'triangle';
      oscillator.frequency.setValueAtTime(pitch*ratio,t);
      oscillator.frequency.exponentialRampToValueAtTime(pitch*ratio*(type==='win'?1.5:.5),t+decay);
      gain.gain.setValueAtTime(volume*Math.min(1,.25+amount)/ratio,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+decay);
      oscillator.connect(gain).connect(ac.destination);oscillator.start(t);oscillator.stop(t+decay);
    }
  }
  function soundLabel(){$('sound').textContent=sound?'声音开':'声音关'}
  soundLabel();
  $('sound').onclick=()=>{sound=!sound;audio();soundLabel();write('audio',sound);tone('hit')};
  globalThis.window?.ArcadeSolo?.track?.('sport',()=>s);
  let s=null,motion=null,playing=false,replay=false,editing=false,mark=0,guide=2,input,aiWait=0;
  let pointer=null,hold=null,drops=[],stamp=0,debt=0,exitSheet=null,dirty=false,archive=false;
  const sheet=$('sheet'),canvas=$('table');
  const cpu=()=>s?.turn===1&&['match','tour'].includes(s.mode);
  const ready=()=>playing&&!motion&&!replay&&!cpu()&&s?.winner===-1;
  const ongoing=u=>u&&(u.winner===-1||u.mode==='tour'&&Math.max(...u.score)<3);
  function save(){
    slots[s.mode]=s;recent=s.mode;
    write(s.mode,{s,h:history[s.mode]});write('recent',recent);
  }
  function active(on){
    playing=on;window.ArcadeSolo?.active(on);pointer=hold=null;
    stamp=performance.now();dirty=true;
  }
  function hide(){if(sheet.open)sheet.close();exitSheet=null}
  function modal(tag,title,body,choices,back,rulesOpen=false){
    active(false);exitSheet=back;
    $('sheet').classList.toggle('arcade-manual',rulesOpen);
    $('tag').textContent=tag;$('heading').textContent=title;$('copy').textContent=body;
    $('close').hidden=!back;$('choices').replaceChildren();
    for(const [label,fn,detail,gold] of choices){
      const b=document.createElement('button');b.textContent=label;
      if(detail){
        b.classList.add('wide');const sub=document.createElement('small');sub.textContent=detail;b.append(sub);
      }
      if(gold)b.classList.add('gold');
      b.onclick=()=>{audio();fn()};$('choices').append(b);
    }
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;$('choices').firstElementChild?.focus({preventScroll:true});
  }
  $('close').onclick=()=>exitSheet?.();
  sheet.addEventListener('cancel',e=>{e.preventDefault();exitSheet?.()});
  const title=u=>u.mode==='drill'?E.drills[u.idx][0]:u.mode==='tour'?'巡回 '+u.score.join('∶'):modes[u.mode];
  function home(){
    hide();active(false);s=motion=null;replay=archive=false;drops=[];
    $('play').hidden=$('pause').hidden=true;$('home').hidden=false;
    $('tourtext').textContent=ongoing(slots.tour)?'继续挑战 · '+slots.tour.score.join('∶'):'五局三胜 · 自选球台';
    $('resume').hidden=!Object.values(slots).some(ongoing);
    $('storage').textContent=unavailable?'本机存储不可用，刷新后可能丢失进度。':'';
  }
  function restoreMenu(){
    const items=Object.values(slots).filter(ongoing).sort((a,b)=>(b.mode===recent)-(a.mode===recent));
    modal('本机存档','继续对局','每种模式各留一份进度，击球结束后自动记录。',items.map(u=>
      [title(u),()=>enter(u),E.cloths[u.t].name+' · 已打 '+u.shots+' 杆']),home);
  }
  $('resume').onclick=restoreMenu;
  function fresh(mode,level=1,idx=0){
    const start=()=>{history[mode]=null;enter(E.create(mode,level,idx))};
    if(ongoing(slots[mode])){
      const u=slots[mode];
      const target=mode==='drill'?E.drills[idx][0]:mode==='match'?levels[level]+'电脑':modes[mode];
      modal('已有进度',title(u),'继续上次的球局，或另开「'+target+'」并覆盖此模式的旧进度。',
        [['继续上次',()=>enter(u),null,true],['另开新局',start]],home);
    }else start();
  }
  function drills(){
    modal('单人 · 限杆清台','残局速打','先清全色，再单独打黑八。空杆后仍可继续，犯规立即失败。',
      E.drills.map(([name,,count],i)=>['0'+(i+1)+'　'+name,()=>fresh('drill',1,i),
        '限 '+count+' 杆　'+(stats.drills[i]?'最佳 '+stats.drills[i]+' 杆':'尚未通关'),i===0]),home);
  }
  $('quick').onclick=drills;
  function match(){
    modal('一局定胜负','完整对局','你先开球。电脑在判断进攻、处理障碍和瞄准精度上各有差异。',[
      ['新手电脑',()=>fresh('match',0),'优先尝试直接进攻，有较大瞄准偏差。',true],
      ['熟手电脑',()=>fresh('match',1),'预演进攻路线，兼顾防守。'],
      ['高手电脑',()=>fresh('match',2),'精细选线，用高低杆衔接下一球。'],
      ['同屏双人',()=>fresh('duo'),'共用球台，按球权提示交替击球。']],home);
  }
  $('match').onclick=match;
  function tour(){
    if(ongoing(slots.tour)){enter(slots.tour);return}
    modal('五局三胜 · 轮流开球','巡回挑战','首局在青玉台对阵熟手，第三局起对阵高手。每局结束后由你选下一张球台，变化的袋口、台速和反弹同样影响双方。\n\n可以随时暂停，回到本机接着打。',[
      ['开始挑战',()=>fresh('tour'),null,true],['返回',home]],home);
  }
  $('tour').onclick=tour;
  $('practice').onclick=()=>fresh('practice');
  $('records').onclick=()=>{
    const latest=Object.keys(slots).filter(k=>history[k]);
    modal('仅保存在此设备','本机纪录',
      '单局人机　'+stats.wins+' 胜 / '+stats.games+' 局\n巡回夺冠　'+stats.titles+' 次 / '+stats.tours+' 次挑战\n对战单方最高连进　'+stats.best+' 球\n残局通过　'+stats.drills.filter(Boolean).length+' / 5\n'+
      (latest.length?'\n选择模式，回看该模式的上一杆。':''),
      [...latest.map(k=>['回看 · '+modes[k],()=>{enter(slots[k],true);watch()}]),['返回',home]],home);
  };
  function rules(back){
    modal('本厅休闲细则','八球规则',
      '开球　头线后摆白球。进任意目标球可续打，黑八复位，暂不分组。无进球时至少四颗不同目标球碰库。\n\n分组　开球后首次合法进球，以最先落袋的普通球定全色（1–7）或花色（9–15）。开放球台不得先碰黑八。合法打进己方球续杆，对方球落袋不复位。\n\n犯规　白球落袋、空碰、首碰错误或碰球后无球落袋且无球碰库，对手全台自由球。\n\n黑八　必须在出杆前已清完本组，单独打黑八，任意袋有效，无需报袋。早进、同杆清组带进黑八或进黑同时犯规均判负。',[
        ['操作教学',()=>teach(back)],['知道了',back,null,true]],back,true);
  }
  function teach(back){
    modal('瞄准 · 出杆 · 走位','新手教学',
      '① 点按目标方向或在桌面拖动。白虚线是白球路线，圆圈为碰撞位置，红圈表示首碰犯规。金线看目标球，青线看白球偏转或反弹，仅作方向参考。\n\n② 用 − / ＋ 微调。点选白球杆法盘，上为跟进，下为回拉，左右塞改变碰库反弹。点杆法文字回中杆。调力度后按「击球」。\n\n③ 自由球或开球时点「摆球」，在合法位置点按，再点「摆好」。练习可先点任意球再拖动。\n\n键盘　← → 微调，↑ ↓ 改力度，空格击球，Esc 暂停。首试推荐「残局速打」第一关，直接用初始瞄准和 25% 力度。',[
        ['八球规则',()=>rules(back)],['知道了',back,null,true]],back,true);
  }
  $('learn').onclick=()=>teach(home);
  $('help').onclick=()=>rules(s?resume:home);
  function enter(u,forReplay=false){
    if(s?.mode!==u.mode)guide=u.mode==='practice'?3:2;
    archive=forReplay;
    audio();hide();s=u;motion=null;replay=false;drops=[];debt=0;
    $('home').hidden=true;$('play').hidden=$('pause').hidden=false;
    if(!forReplay)save();
    if(s.winner!==-1&&!forReplay){refresh();finish();return}
    resetAim();resume();
  }
  function resume(){
    hide();active(true);refresh();
  }
  function restart(){
    history[s.mode]=null;
    enter(E.create(s.mode,s.level,s.idx));
  }
  function pause(){
    if(!s||!playing)return;
    const buttons=[['继续游戏',resume,null,true],['操作教学',()=>teach(pauseMenu)],['八球规则',()=>rules(pauseMenu)]];
    if(replay)buttons.push(['结束回看',stopWatch]);
    else if(s.mode!=='tour')buttons.push(['重新打本局',restart]);
    else buttons.push(['重开巡回',()=>modal('五局三胜','重新开始挑战？','当前挑战比分和局面将重置。',[
      ['保留进度',pauseMenu,null,true],['确认重开',()=>{history.tour=null;enter(E.create('tour'))}]],pauseMenu)]);
    if(!motion&&s.mode==='practice'){
      if(history.practice)buttons.push(['撤回上一杆',()=>{
        const h=history.practice;history.practice=null;enter(h.s);input={...h.input};meters();
      }]);
      buttons.push(['只留黑八',()=>{s.balls=s.balls.filter(b=>b.n===0||b.n===8);history.practice=null;enter(s)}],
        ['补回彩球',()=>{for(let n=1;n<=15;n++)if(!E.get(s.balls,n))s.balls.push(E.free(s.balls,n,s.t,600,250));enter(s)}]);
    }
    buttons.push(['返回主菜单',home]);
    function pauseMenu(){
      modal(title(s),'已暂停',unavailable?'存储不可用，仅在当前页面保留。':
        motion?'离开会回到这一杆出手前的进度。':'当前局面已自动保存。',buttons,resume);
    }
    pauseMenu();
  }
  $('pause').onclick=pause;
  window.addEventListener('arcade-pause',pause);window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function person(i,u=s){
    return u.mode==='duo'?['甲方','乙方'][i]:i?levels[u.level]+'电脑':'你';
  }
  function finish(){
    const won=s.winner===0,tour=s.mode==='tour',drill=s.mode==='drill';
    const more=tour&&Math.max(...s.score)<3;
    const name=drill?(won?'残局破解':'挑战未过'):tour&&!more?(won?'巡回夺冠':'挑战结束'):person(s.winner)+'获胜';
    const detail=s.reason+'　·　本局 '+s.shots+' 杆'+(tour?'\n累计比分　你 '+s.score.join(' ∶ ')+' 电脑':'');
    const actions=[];
    if(more){
      for(const t of [1,2]){
        const table=E.cloths[t];
        actions.push(['下一局 · '+table.name,()=>{history.tour=null;enter(E.next(s,t))},table.detail]);
      }
    }else{
      if(drill&&won&&s.idx<4)actions.push(['下一关',()=>fresh('drill',1,s.idx+1),null,true]);
      actions.push([drill?'重试本关':tour?'再次挑战':'再来一局',restart,null,!drill||!won]);
    }
    if(history[s.mode])actions.push(['回看末杆',watch]);
    if(drill)actions.push(['选择残局',()=>{home();drills()}]);
    actions.push(['返回主菜单',home]);
    modal(modes[s.mode],name,detail+(more?'\n选择下一局球台，双方共用。':''),actions,home);
  }
  function record(){
    if(s.mode==='drill'&&s.winner===0)stats.drills[s.idx]=Math.min(stats.drills[s.idx]||99,s.shots);
    if(['duo','match','tour'].includes(s.mode))stats.best=Math.max(stats.best,s.best);
    if(s.mode==='match'){stats.games++;if(!s.winner)stats.wins++}
    if(s.mode==='tour'&&Math.max(...s.score)===3){stats.tours++;if(!s.winner)stats.titles++}
    write('stats',stats);
  }
  function resetAim(){
    const c=E.get(s.balls,0);
    let a=Math.atan2(250-c.y,750-c.x),p=s.breaking ? 0.94 : .36;
    if(s.mode==='drill'&&s.shots===0){
      const b=E.get(s.balls,E.drills[s.idx][3][1][0]);
      a=Math.atan2(b.y-c.y,b.x-c.x);p=s.idx===0 ? 0.25 : .34;
    }
    input={a,p,x:0,y:0};editing=s.hand&&!cpu();mark=0;aiWait=1.08;
  }
  function status(message){
    let label=message;
    if(!label){
      const lead=s.reason?s.reason+'　·　':'';
      if(replay)label='慢速回看　·　不改变球局';
      else if(s.winner!==-1)label=s.reason;
      else if(motion)label=person(s.turn)+'击球中…';
      else if(cpu())label=lead+person(1)+'正在选线…';
      else if(editing)label=s.mode==='practice'?'点选或拖动球，点空位移动，再按「摆好」':
        '点选白球位置，再按「摆好」'+(s.breaking?'（限左侧头线内）':'（全台自由球）');
      else if(s.mode==='drill')label=!s.shots?E.drills[s.idx][1]:
        (E.targets(s)[0]?.n===8?'清台完成，单独打黑八。':'先碰全色球，留好下一杆。')+'　剩 '+(E.drills[s.idx][2]-s.shots)+' 杆';
      else if(s.mode==='practice')label=guide===3?'青圈预测白球落点，红圈提示落袋　·　暂停可撤杆或补球':'可随时摆球　·　黑八自动复位　·　暂停可撤杆或补球';
      else label=lead+person(s.turn)+(s.breaking?'开球，可在左侧头线内摆球':E.targets(s)[0]?.n===8?'攻黑八 · 任意袋':'击球 · '+(s.groups[s.turn]?'先碰'+groups[s.groups[s.turn]]:'开放球台，先碰普通球'));
    }
    $('notice').textContent=label;
  }
  function seat(id,i,u){
    const div=$(id),head=document.createElement('div'),sub=document.createElement('small');
    div.classList.toggle('active',u.turn===i);div.replaceChildren();
    head.textContent=person(i,u);const g=u.groups[i];
    if(i===1&&['practice','drill'].includes(u.mode)){
      head.textContent=u.mode==='practice'?'任意球':'剩 '+Math.max(0,E.drills[u.idx][2]-u.shots)+' 杆';
      sub.textContent=u.mode==='practice'?'不限杆数':'限 '+E.drills[u.idx][2]+' 杆';
      head.append(sub);div.append(head);return;
    }
    const list=u.balls.filter(b=>g&&E.group(b.n)===g).sort((a,b)=>a.n-b.n);
    if(g&&!list.length&&E.get(u.balls,8))list.push({n:8});
    sub.textContent=u.mode==='practice'?'自由击打':list[0]?.n===8?'黑八':groups[g];head.append(sub);div.append(head);
    const row=document.createElement('span');row.className='balls';
    for(const b of list){
      const token=document.createElement('i'),number=document.createElement('b');
      token.style.setProperty('--ink',T.ink(b.n));if(b.n>8)token.className='stripe';
      number.textContent=b.n;token.append(number);row.append(token);
    }
    div.append(row);
  }
  function meters(){
    $('percent').textContent=Math.round(input.p*100)+'%';$('power').value=Math.round(input.p*100);
    $('angle').textContent=((input.a*180/Math.PI%360+360)%360).toFixed(2)+'°';
    $('neutral').textContent=(input.x<-.12?'左':input.x>.12?'右':'')+(input.y>.12?'高杆':input.y<-.12?'低杆':'中杆');
    const dot=$('english').firstElementChild;
    dot.style.left=(50+input.x*38)+'%';dot.style.top=(50-input.y*38)+'%';dirty=true;
  }
  function refresh(){
    const u=replay?history[s.mode].s:s;
    seat('left',0,u);seat('right',1,u);
    const sub=document.createElement('small');
    $('round').textContent=title(u);
    sub.textContent=E.cloths[u.t].name+' · 第 '+(u.shots+(u.winner<0?1:0))+' 杆';$('round').append(sub);
    $('badge').hidden=!replay;$('badge').textContent='回看 × 0.65';
    $('guide').textContent=['辅助已关','短辅助线','长辅助线','走位预演'][guide];
    $('edit').textContent=editing?'摆好':'摆球';
    $('edit').disabled=!ready()||!(s.hand||s.breaking||s.mode==='practice');
    $('review').disabled=!replay&&(!history[s.mode]||!!motion);
    $('review').textContent=replay?'结束回看':'回看';
    for(const id of ['fire','minus','plus','power','english','neutral','suggest','guide'])$(id).disabled=!ready()||editing;
    $('fire').textContent=motion?'走球中':cpu()?'思考中':'击球';
    $('tips').textContent=unavailable?'存储不可用，本次进度仅在页面内保留。':'点按或拖动瞄准　·　← → 微调　·　↑ ↓ 力度　·　杆法盘上高下低，点文字复位　·　空格击球';
    status();if(input)meters();dirty=true;
  }
  function watch(){
    if(replay){stopWatch();return}
    const h=history[s.mode];if(!h||motion)return;
    hide();replay=true;motion=E.start(h.s,h.input);drops=[];debt=0;active(true);refresh();
  }
  function stopWatch(){
    hide();replay=false;motion=null;drops=[];debt=0;
    if(archive){home();$('records').onclick();return}
    if(s.winner!==-1){refresh();finish()}else resume();
  }
  $('review').onclick=watch;
  let pending;
  function fire(plan){
    if(!playing||motion||s.winner!==-1)return;
    audio();pending={s:E.copy(s),input:{a:plan.a,p:plan.p,x:plan.x,y:plan.y}};
    motion=E.start(s,plan);drops=[];debt=0;pointer=hold=null;
    tone('cue',plan.p);refresh();
  }
  function shoot(){if(ready()&&!editing)fire(input)}
  $('fire').onclick=shoot;
  function finishShot(){
    if(replay){stopWatch();return}
    history[s.mode]=pending;
    s=E.settle(s,motion);motion=null;drops=[];save();
    if(s.winner!==-1){
      tone(s.winner&&s.mode!=='duo'?'end':'win');record();refresh();finish();
    }else{resetAim();refresh()}
  }
  function event(type,v,b){
    if(type==='drop')drops.push({x:b.x,y:b.y,n:b.n,hole:motion.down.at(-1).hole,life:1});
    tone(type,v);
  }
  function frame(time){
    const dt=Math.max(0,Math.min(.065,(time-stamp)/1000));stamp=time;
    if(playing){
      if(hold&&time>hold.until){adjust(hold.dir*2);hold.until=time+42}
      if(motion){
        debt+=dt*(replay ? 0.65 : 1.46);
        while(debt>=E.DT&&!motion.done){E.step(motion,event);debt-=E.DT}
        drops=drops.filter(b=>(b.life-=dt*4)>0);
        if(motion.done&&!drops.length)finishShot();
        dirty=true;
      }else if(cpu()&&(aiWait-=dt)<=0){
        const plan=E.bot(s);
        if(s.hand)E.place(s,0,plan.c.x,plan.c.y);
        input={a:plan.a,p:plan.p,x:plan.x,y:plan.y};fire(plan);
      }
    }
    if(s&&dirty){
      dirty=false;
      T.draw(replay?history[s.mode].s:s,motion,input,guide,ready(),editing,mark,drops);
    }
    requestAnimationFrame(frame);
  }
  $('guide').onclick=()=>{guide=(guide+1)%(s.mode==='practice'?4:3);refresh()};
  $('suggest').onclick=()=>{
    if(!ready()||editing)return;
    const p=E.hint(s);input.a=p.a;input.p=Math.round(p.p*100)/100;
    meters();status('参考 '+p.n+' 号球　·　已调角度和力度，杆法由你选择，不保证进球。');
  };
  $('edit').onclick=()=>{
    if(!ready())return;
    editing=!editing;mark=0;
    if(!editing&&s.breaking)input.a=Math.atan2(250-s.balls[0].y,750-s.balls[0].x);
    refresh();
  };
  $('power').oninput=e=>{input.p=Number(e.target.value)/100;meters()};
  $('neutral').onclick=()=>{input.x=input.y=0;meters()};
  function adjust(dir){if(ready()&&!editing){input.a+=dir*Math.PI/1800;meters()}}
  for(const [id,dir] of [['minus',-1],['plus',1]]){
    $(id).onpointerdown=e=>{
      if(e.button!==0)return;
      $(id).setPointerCapture(e.pointerId);adjust(dir);hold={dir,until:performance.now()+360};
    };
    $(id).onclick=e=>{if(!e.detail)adjust(dir)};
    $(id).onlostpointercapture=()=>{hold=null};
  }
  function interact(e){
    if(!ready()||!pointer||e.pointerId!==pointer.id)return;
    const r=e.currentTarget.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
    if(e.currentTarget!==canvas){
      const d=Math.max(.38,Math.hypot(u-.5,v-.5));
      input.x=(u-.5)/d;input.y=(.5-v)/d;meters();return;
    }
    const x=u*1120-60,y=v*620-60,c=E.get(s.balls,0);
    if(editing){
      if(e.type==='pointerdown'){
        const b=s.balls.find(b=>Math.hypot(b.x-x,b.y-y)<=19&&(s.mode==='practice'||!b.n));
        if(b){mark=b.n;dirty=true;status('已选'+(mark?mark+' 号球':'白球')+'，拖动或点空位移动');return}
      }
      if(E.place(s,mark,x,y)){
        dirty=true;status('位置已选定，按「摆好」返回瞄准');save();
      }else status(s.breaking?'请放在左侧头线内，避开球和袋口':'请避开其他球、库边和袋口');
    }else if(Math.hypot(x-c.x,y-c.y)>10){
      input.a=Math.atan2(y-c.y,x-c.x);meters();
    }
  }
  for(const el of [canvas,$('english')]){
    el.onpointerdown=e=>{
      if(!ready()||e.button!==0||pointer)return;
      el.setPointerCapture(e.pointerId);pointer={id:e.pointerId};interact(e);
    };
    el.onpointermove=interact;
    el.onlostpointercapture=()=>{pointer=null};
  }
  window.addEventListener('keydown',e=>{
    if(!playing||sheet.open||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||
       e.target.closest?.('input:not([type=range]),select,textarea,[contenteditable],#arcade-chat,dialog'))return;
    if(e.key==='Escape'){e.preventDefault();pause();return}
    if(!ready()||editing)return;
    if(e.code==='Space'){
      if(e.target.closest?.('header'))return;
      e.preventDefault();if(!e.repeat)shoot();
    }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();adjust((e.key==='ArrowLeft'?-1:1)*(e.shiftKey ? 0.2 : 1));
    }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();input.p=Math.max(.04,Math.min(1,input.p+(e.key==='ArrowUp' ? 0.01 : -.01)));meters();
    }
  });
  home();requestAnimationFrame(frame);
})();
