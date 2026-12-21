'use strict';
(()=>{
  const E=window.Switchyard, Art=window.YardArt;
  const T=E.travel;
  const $=id=>document.getElementById(id);
  const canvas=document.querySelector('canvas'), keys=Object.keys(Art.controls);
  const prefix='switchyard:v1:';
  let writable=true;
  const session=new Map();
  function get(key,fallback){
    try{return JSON.parse(session.has(key)?session.get(key):localStorage.getItem(prefix+key))??fallback}
    catch{return fallback}
  }
  function put(key,value){
    const data=value==null?null:JSON.stringify(value);
    try{
      if(value==null)localStorage.removeItem(prefix+key);
      else localStorage.setItem(prefix+key,data);
      session.delete(key);
    }catch{writable=false;session.set(key,data)}
  }
  const records=E.levels.map((_,i)=>get('best'+i,{}));
  const journal=get('stamps',{});
  const unlocked=k=>k==='mill'||journal[k]>=1;
  let origin=get('origin','mill');
  if(!T.keys.includes(origin)||!unlocked(origin))origin='mill';
  const stamps=()=>T.keys.filter(k=>journal[k]>=1).length;
  const gold=()=>T.keys.filter(k=>journal[k]===2).length;
  const styles=[
    ['经典蒸汽','原装',()=>true],
    ['鎏金号','2 枚章',()=>stamps()>=2],
    ['银翼号','5 枚章',()=>stamps()>=5],
    ['星河号','8 枚金章',()=>gold()===8]
  ];
  let skin=get('skin',0);
  if(!Number.isInteger(skin)||!styles[skin]?.[2]())skin=0;
  function restore(i){
    const s=get('save'+i,null);
    if(!s||!['running','station'].includes(s.status)||s.level!==i||!Number.isFinite(s.time)||
      !Array.isArray(s.trains)||!Array.isArray(s.queues)||s.queues.length!==2||
      !s.queues.every(Array.isArray)||!s.switches||!s.red||!Array.isArray(s.events))return null;
    if(i===E.ENDLESS&&!s.tour)T.migrate(s);
    if(i>=E.ENDLESS&&(!T.keys.includes(s.tour?.key)||s.tour.order?.length!==4))return null;
    if(s.status==='station'&&!s.tour?.choices?.length)return null;
    return s;
  }
  let sound=!!get('sound',true),audio;
  function unlock(){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function play(kind){
    if(!sound||!audio||audio.state!=='running')return;
    const tunes={lever:[540],start:[440,660],arrive:[659,830,988],fault:[262,196],won:[523,659,784,1046],lost:[330,294,220],pause:[392,330],
      stamp:[784,988,1175,1568],spring:[520,690],station:[523,784,659,988,1046],ferry:[330,494],relay:[880,1175],bypass:[659,988]};
    (tunes[kind]||[440]).forEach((f,i)=>{
      const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.084;
      const len=kind==='lever'?.068:.21;
      o.type=kind==='fault'?'triangle':'sine';
      o.frequency.setValueAtTime(f,t);
      if(kind==='lever')o.frequency.exponentialRampToValueAtTime(170,t+len);
      g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.075,t+.008);
      g.gain.exponentialRampToValueAtTime(.0001,t+len);
      o.connect(g).connect(audio.destination);o.start(t);o.stop(t+len+.01);
    });
  }
  document.addEventListener('pointerdown',unlock,{passive:true});
  function soundLabel(){
    $('sound').textContent=sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',String(sound));
  }
  $('sound').onclick=()=>{sound=!sound;put('sound',sound);unlock();soundLabel();play('arrive')};
  soundLabel();

  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>s);
  let s=null,paused=false,speed=1,history=[],carry=0,last=0,hover='',paint,dirty=true;
  let demo=E.create(0),demoClock=0,refresh=0,stamp=0;
  demo.queues=[[],[]];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function resize(){
    const scale=Math.max(1,Math.min(2,window.devicePixelRatio*canvas.clientWidth/1200));
    canvas.width=Math.round(1200*scale);canvas.height=Math.round(720*scale);
    paint=Art.painter(canvas,(w,h)=>{
      const el=document.createElement('canvas');el.width=w;el.height=h;return el;
    },canvas.clientWidth<680);
    dirty=true;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function preview(){
    const t=demoClock;
    demo.trains=[];
    for(let i=0;i<4;i++){
      const n=(t/13+i/4)%1;
      const path=[i%2?'S5':'N4',i%2?'5W':'4Q',i%2?'WM':'QM','M1',i<2?'12':'13',['2U','2B','3C','3V'][i]];
      if(i===0)path.push('UA');
      if(i===3)path.push('VD');
      let d=n*path.reduce((sum,key)=>sum+E.edges[key].length,0);
      for(let j=0;j<path.length;j++){
        if(d<=E.edges[path[j]].length){
          demo.trains.push({path:path.slice(0,j+1),d,dest:i,due:Infinity});
          break;
        }
        d-=E.edges[path[j]].length;
      }
    }
    for(let k of ['1','2','3']){
      const upcoming=demo.trains.filter(t=>t.path.at(-1)[1]===k);
      if(upcoming.length)demo.switches[k]=k==='1'?Number(upcoming[0].dest>1):upcoming[0].dest%2;
    }
    paint(demo,t,'',skin);
  }
  function save(){
    if(s?.status==='station')put('save'+s.level,s);
    if(s?.status!=='running')return;
    // Keep a sparse recovery trail on disk. A reload should not strand a
    // train that has just taken a wrong fork or leave it without an undo.
    const trail=[];
    for(const f of history){
      if(f.time<s.time&&(!trail.length||f.time-trail.at(-1).time>2.49))trail.push(f);
    }
    put('save'+s.level,{...s,trail});
  }
  function active(){
    window.ArcadeSolo?.active(!!s&&s.status==='running'&&!paused);
  }
  function menu(){
    save();s=null;active();history=[];hover='';
    $('finish').close();$('station').close();$('menu').hidden=false;$('panel').hidden=true;
    $('levers').hidden=true;$('badge').hidden=true;
    $('hint').textContent='把列车送到同字母的站台，过桥前记得让车。';
    $('tag').textContent='调度指南';$('tag').className='';
    $('list').replaceChildren();
    let total=0;
    for(let i=0;i<E.ENDLESS;i++){
      const stars=Math.min(3,Math.max(0,records[i].stars|0)),saved=restore(i);
      total+=stars;
      const b=document.createElement('button');
      b.innerHTML='<b>'+(i+1)+'</b><span>'+E.levels[i][0]+'</span><small></small>';
      b.lastChild.textContent=saved?'继续 ›':'★'.repeat(stars)+'☆'.repeat(3-stars);
      b.title='最高分 '+(records[i].score|0);
      b.setAttribute('aria-label','第 '+(i+1)+' 关 '+E.levels[i][0]+'，'+(saved?'继续，':'')+b.title);
      b.onclick=()=>start(i,saved);
      $('list').append(b);
    }
    $('stars').textContent='★ '+total+' / 18';
    const endless=restore(E.ENDLESS);
    $('record').textContent=endless?'续跑第 '+endless.tour.number+' 段 ›':T.lines[origin].name+'出发 ›';
    $('endless').onclick=()=>start(E.ENDLESS,endless);
    dayLabel();
    $('storage').textContent=writable?'长途最佳 '+(records[E.ENDLESS].delivered||0)+' 列 · 集章 '+stamps()+'/8 · 本机存档':'存储不可用，进度仅本页有效';
    demoClock=1.42;dirty=true;
  }
  function dayLabel(){
    const today=T.dateSeed(new Date()),daily=restore(E.DAILY),record=records[E.DAILY];
    $('dayBest').textContent=daily?.seed===today?'继续 '+daily.tour.number+'/3 ›':
      record.seed===today?'最高 '+record.score+' 分':'每日三段';
    $('daily').title=T.dailyLines(today).map(k=>T.lines[k].name).join(' → ');
  }
  $('daily').onclick=()=>{
    const today=T.dateSeed(new Date()),daily=restore(E.DAILY);
    start(E.DAILY,daily?.seed===today?daily:null,today);
  };
  window.addEventListener('focus',()=>{if(!s)dayLabel()});
  function start(i,saved=null,seed=Date.now()>>>0,from=origin){
    $('finish').close();$('restart').close();
    s=saved||E.create(i,seed,from);
    speed=1;
    enter(!!saved);
  }
  function enter(resume){
    const i=s.level,v=s.tour;
    paused=resume;carry=0;last=performance.now();
    history=Array.isArray(s.trail)?s.trail:[];delete s.trail;
    stamp=s.time;refresh=0;
    E.remember(history,s);save();
    $('menu').hidden=true;$('panel').hidden=false;$('levers').hidden=false;
    $('panel').classList.toggle('tour',!!v);
    $('mission').hidden=!v;
    $('shift').textContent=v?(v.daily?v.number+'/3':'第 '+v.number+' 段')+' · '+T.info(v).name:
      '0'+(i+1)+'　'+E.levels[i][0];
    if(v)$('symbol').innerHTML=Art.seal(v.key);
    for(const k of keys){
      $('key'+k).hidden=i<3&&(+k>3);
      $('key'+k).disabled=k===T.blocked(v);
    }
    active();update();dirty=true;
    if(s.status==='station')station();
    else if(!resume)play('start');
  }
  function pause(value=true){
    if(!s||s.status!=='running'||paused===value)return;
    paused=value;carry=0;last=performance.now();
    active();update();save();play('pause');dirty=true;
  }
  window.addEventListener('blur',()=>pause());
  window.addEventListener('arcade-pause',()=>pause());
  window.addEventListener('pagehide',()=>{pause();save()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('rules').onclick=()=>{pause();$('guide').showModal();window.ArcadeSolo?.guide?.('#guideTitle','#close');};
  $('close').onclick=()=>$('guide').close();
  $('pause').onclick=()=>pause(!paused);
  $('back').onclick=$('choose').onclick=menu;
  $('again').onclick=$('repeatSeed').onclick=()=>start(s.level,null,s.seed,s.tour?.origin);
  $('retry').onclick=()=>{
    if(!s.tour){start(s.level,null,s.seed);return}
    pause();$('changeSeed').hidden=s.tour.daily;
    $('changeSeed').textContent='新班表 · '+T.lines[origin].name;
    $('restart').showModal();
  };
  $('cancelRestart').onclick=()=>$('restart').close();
  $('changeSeed').onclick=()=>start(E.ENDLESS);
  $('speed').onclick=()=>{speed=speed===1?2:speed===2?.5:1;update();play('lever')};

  function rewind(){
    const state=E.rewind(history,s);
    if(!state)return;
    s=state;stamp=s.time;carry=0;paused=true;dirty=true;hover='';
    $('finish').close();
    save();active();update();play('pause');
  }
  $('undo').onclick=rewind;
  function dispatch(i){
    if(s&&E.send(s,i)){
      update();dirty=true;play('start');
      if(paused)save();
    }
  }
  $('north').onclick=()=>dispatch(0);
  $('south').onclick=()=>dispatch(1);
  for(const i of [0,1]){
    const btn=document.createElement('button');
    btn.id='depot'+i;
    btn.style.left='7.5%';
    btn.style.top=(i?515:205)/7.2+'%';
    btn.style.width='max(9%,44px)';
    btn.setAttribute('aria-label',i?'南库发车':'北库发车');
    btn.onclick=()=>dispatch(i);
    $('levers').append(btn);
  }
  function flip(k){
    if(s&&E.toggle(s,k)){
      play('lever');update();dirty=true;
      if(paused)save();
    }
  }
  for(const k of keys){
    const [x,y]=Art.controls[k],btn=document.createElement('button');
    btn.id='key'+k;
    btn.style.left=x/12+'%';btn.style.top=y/7.2+'%';
    btn.onclick=()=>flip(k);
    btn.onpointerenter=()=>{hover=k;dirty=true};
    btn.onpointerleave=()=>{hover='';dirty=true};
    $('levers').append(btn);
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,dialog,input,select,textarea,[contenteditable]')||
      !s||s.status!=='running'||document.querySelector('dialog[open]'))return;
    const key=e.key.toUpperCase();
    if(key==='B')return;
    unlock();
    if(keys.includes(key))flip(key);
    else if(key==='F'||key==='J')dispatch(key==='F'?0:1);
    else if(e.code==='Space'||key==='ESCAPE')pause(!paused);
    else if(key==='Z')rewind();
    else return;
    e.preventDefault();
  });
  const paceLabel={normal:'普通班',easy:'宽裕班 · 每列多 2 秒',rush:'加班车 · 多一批，每列多 50 分'};
  function record(){
    const v=s.tour;
    const old=v?.daily&&records[s.level].seed!==s.seed?{}:records[s.level];
    const best={seed:s.seed,score:Math.max(s.score,old.score||0),stars:Math.max(E.stars(s),old.stars||0),
      delivered:Math.max(s.delivered,old.delivered||0),chain:Math.max(s.best,old.chain||0),
      legs:Math.max(v?v.number-Number(s.status==='lost'):0,old.legs||0)};
    records[s.level]=best;
    put('best'+s.level,best);
    if(v?.award&&v.award>(journal[v.key]||0)){
      journal[v.key]=v.award;
      put('stamps',journal);
      v.fresh=true;
    }
  }
  function station(){
    const v=s.tour;
    $('stationTitle').textContent='第 '+v.number+' 段 · '+T.info(v).name;
    $('stationSeal').innerHTML=Art.seal(v.key);
    $('stationSeal').className='seal rank'+v.award;
    $('award').textContent=v.award?(v.fresh?'首次获得':'获得')+(v.award===2?'金章':'车站章')+
      '　+'+v.bonus+' 分':'任务未完成，仍可前往下一站';
    $('bill').textContent='本段 +'+(s.score-v.base)+' 分　累计 '+s.delivered+' 列 · '+s.score+' 分\n'+
      '♥ '+s.lives+'　回退票 '+v.passes+'/'+T.TICKETS+'　集章 '+v.stamps+'　接力 '+v.relays+' 次';
    $('chooseLine').textContent=v.daily?'今日班表 · 下一段':'选择下一段';
    $('offers').replaceChildren();
    v.choices.forEach(({key,pace,extra},index)=>{
      const b=document.createElement('button'),line=T.lines[key];
      b.className='offer '+pace;
      const modifier=extra?' · '+T.extras[extra]:'';
      const collection=['未收集','已盖章','★ 金章'][journal[key]|0];
      b.innerHTML='<span class="offerStamp"><span class="seal">'+Art.seal(key)+'</span>'+collection+'</span><span><b>'+line.name+modifier+'</b><small>'+
        paceLabel[pace]+'</small><span>'+line.task+' × '+T.target(key,extra)+'</span></span><strong>›</strong>';
      b.title=T.info({key,extra}).tip;
      b.onclick=()=>{
        if(T.proceed(s,index)){
          $('station').close();
          enter(false);
        }
      };
      $('offers').append(b);
    });
    $('station').showModal();
  }
  $('leaveStation').onclick=menu;
  $('station').addEventListener('cancel',e=>{e.preventDefault();menu()});
  $('album').onclick=()=>{
    pause();
    const best=records[E.ENDLESS];
    $('stampCount').textContent=stamps()+'/8 · 金章 '+gold();
    $('career').textContent='长途最佳　'+(best.legs||0)+' 段 · '+(best.delivered||0)+' 列 · '+
      (best.score||0)+' 分 · 连送 '+(best.chain||0);
    stampChoices();
    paintChoices();
    $('passport').showModal();
  };
  function stampChoices(){
    $('origin').textContent='新长途从'+T.lines[origin].name+'出发。点已收集的车站章切换起点，续玩不受影响。';
    $('stamps').replaceChildren();
    for(const k of T.keys){
      const tile=document.createElement('button'),rank=journal[k]|0;
      tile.disabled=!unlocked(k);
      tile.setAttribute('aria-pressed',String(k===origin));
      tile.className='rank'+rank;
      tile.innerHTML='<span class="seal">'+Art.seal(k)+'</span><b>'+T.lines[k].name+
        '</b><small>'+(k===origin?'首站 · ':'')+['未收集','已盖章','★ 金章'][rank]+'</small>';
      tile.title=(unlocked(k)?'设为新长途首站。':'完成任务后解锁。')+T.lines[k].tip;
      tile.onclick=()=>{
        origin=k;put('origin',origin);play('lever');
        if(!s&&!restore(E.ENDLESS))$('record').textContent=T.lines[origin].name+'出发 ›';
        stampChoices();$('stamps').children[T.keys.indexOf(k)].focus();
      };
      $('stamps').append(tile);
    }
  }
  function paintChoices(){
    $('paints').replaceChildren();
    styles.forEach(([name,price,available],i)=>{
      const b=document.createElement('button');
      b.disabled=!available();
      b.setAttribute('aria-pressed',String(i===skin));
      b.innerHTML='<span class="paintChip paint'+i+'"></span>'+name+'<small>'+
        (i===skin?'使用中':available()?'换上':price+'解锁')+'</small>';
      b.onclick=()=>{
        skin=i;put('skin',skin);play('arrive');dirty=true;
        paintChoices();$('paints').children[i].focus();
      };
      $('paints').append(b);
    });
  }
  $('closeAlbum').onclick=()=>$('passport').close();
  const sign=t=>t.fast?'⚡':t.mail?'✉':t.freight?'◆':t.twin?'★':'';
  $('mission').onclick=()=>{
    pause();
    const v=s.tour,line=T.info(v);
    $('lineSeal').innerHTML=Art.seal(v.key);
    $('lineName').textContent=line.name;
    $('lineGoal').textContent=T.task(v);
    $('lineTip').textContent=line.tip;
    $('legStats').textContent=paceLabel[v.pace]+' · 车速 '+Math.round(s.speed/117*100)+'% · 回退票 '+v.passes+' 张\n'+
      (v.daily?v.day.map(k=>T.lines[k].name).join(' → '):'已盖 '+v.stamps+' 章　金章 '+v.gold+' 枚　最长连送 '+s.best+' 列');
    $('timetable').replaceChildren();
    const jobs=s.queues.flat().sort((a,b)=>a.ready-b.ready);
    if(!jobs.length)$('timetable').textContent='列车已全部发出';
    for(const t of jobs){
      const row=document.createElement('span');
      row.textContent=(t.lane?'南 ':'北 ')+E.letter(t.dest)+sign(t)+'　'+
        (t.ready>s.time?Math.ceil(t.ready-s.time)+' 秒后':'已就绪');
      row.style.borderColor=E.stops[t.dest].dark;
      $('timetable').append(row);
    }
    $('legend').textContent='⚡ 特快　✉ 邮车　◆ 货车　★ 双星\n班表显示就绪时间。就绪 4 秒后自动发车。';
    $('manifest').showModal();
  };
  $('closeManifest').onclick=()=>$('manifest').close();
  function finish(){
    active();record();
    if(s.status==='station'){
      save();station();play('station');return;
    }
    put('save'+s.level,null);
    const v=s.tour,won=s.status==='won',stars=E.stars(s);
    $('result').textContent=won?(v?'今日班表完成':'顺利收班'):v?.daily?'今日挑战结束':v?'长途值班结束':'安全心耗尽';
    $('medal').textContent=won&&!v?'★'.repeat(stars)+'☆'.repeat(3-stars):s.delivered+' 列到站';
    const fault=s.events.findLast(e=>e.type==='fault');
    $('summary').textContent=(!won&&fault?fault.msg.replace('  −♥','')+'\n':'')+
      '得分 '+s.score+'　最高 '+records[s.level].score+'\n最长连送 '+s.best+' 列'+
      (v?'\n完成 '+(v.number-Number(!won))+' 段 · 接力 '+(v.totalRelays||0)+' 次\n集章 '+v.stamps+' 枚 · 金章 '+v.gold+' 枚':'');
    const next=s.level+1;
    if(won){
      $('next').textContent=v?'回到选关':next===E.ENDLESS?'挑战长途':'下一班 · '+E.levels[next][0];
      $('next').onclick=v?menu:()=>start(next,restore(next));
    }else{
      const retry=E.canRewind(history,s);
      $('next').textContent=retry?(v?'用一张回退票':'回退再试'):'回到选关';
      $('next').onclick=retry?rewind:menu;
    }
    $('finish').showModal();play(s.status);
  }
  $('finish').addEventListener('cancel',e=>{e.preventDefault();menu()});

  function label(key,value){
    const el=$(key);
    if(el.textContent!==value)el.textContent=value;
  }
  function platform(lane){
    const b=$(lane?'south':'north'),[job,next]=s.queues[lane];
    const can=E.ready(s,lane),relay=E.opportunity(s,lane);
    const budget=can?E.slack(s,job):Infinity;
    b.disabled=!can;
    b.classList.toggle('relay',relay);
    b.classList.toggle('urgent',budget<2.5);
    $('depot'+lane).hidden=!can;
    let info='已发完',action='休息';
    if(job){
      const left=Math.max(0,Math.ceil(job.ready-s.time));
      const sub=left?left+' 秒后就绪':!can?'等待空轨':budget<=0?'预计晚点':
        budget<job.ready+4-s.time?'余量 '+budget.toFixed(1)+' 秒':Math.max(1,Math.ceil(job.ready+4-s.time))+' 秒后自动';
      const stop=E.stops[job.dest];
      info='<i style="background:'+stop.dark+'">'+E.letter(job.dest)+'</i>'+stop.name+sign(job)+
        '<small>'+sub+(next?' · 下列 '+E.letter(next.dest)+sign(next):'')+'</small>';
      action=can?(relay?'接力 ':'发车 ')+(lane?'J':'F'):'准备';
    }
    if(b.dataset.info!==info){
      b.dataset.info=info;
      b.children[1].innerHTML=info;
    }
    if(b.lastChild.textContent!==action)b.lastChild.textContent=action;
  }
  function update(){
    const v=s.tour,gate=T.lock(s);
    const m=Math.floor(s.time/60),sec=Math.floor(s.time%60);
    label('clock',String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0'));
    label('progress',v?s.delivered+' 列':s.delivered+' / '+s.serial);
    label('points',String(s.score));
    label('lives','♥'.repeat(s.lives)+'♡'.repeat(3-s.lives));
    label('speed',speed+'×');label('pause',paused?'▶ 继续':'Ⅱ 暂停');
    label('undo',v?'↶ 回退 ×'+v.passes:'↶ 回退');
    $('badge').hidden=!paused||s.status!=='running';$('undo').disabled=!E.canRewind(history,s);
    if(v){
      const count=v.count-s.queues[0].length-s.queues[1].length-s.trains.length;
      const ready=v.done>=v.target;
      $('mission').classList.toggle('achieved',ready);
      label('goal',(ready?'✓ ':'')+T.task(v));
      $('filled').style.width=100*Math.min(1,v.done/v.target)+'%';
      let status='本段 '+count+'/'+v.count+' · '+(v.pace==='easy'?'时限 +2 秒':v.pace==='rush'?'每列 +50':'点此看班表');
      const twin=s.trains.find(t=>v.windows[t.twin]>s.time);
      if(twin)status='★ 等 '+E.letter(twin.dest)+' 车　剩 '+(v.windows[twin.twin]-s.time).toFixed(1)+' 秒';
      else if(v.key==='garden'&&!ready)status='还需送达 '+[0,1,2,3].filter(i=>!(v.seen&(1<<i))).map(E.letter).join('、');
      else if(gate)status=gate.seconds+' 秒后'+(gate.closed?'开桥 · 记得让车':'封桥 · 外线通行');
      else if(v.key==='clock'&&!ready)status='当前连送 '+v.chain+' 列 · 1 号自动换向';
      else if(ready)status='本段 '+count+'/'+v.count+' · '+(v.used||v.faults?'可得车站章':'可得金章');
      label('routeStatus',status);
    }
    platform(0);platform(1);
    for(const k of keys){
      const toggle=+k>0;
      const desc=T.blocked(v)===k?'外线检修中':toggle?k+' 号岔 · 向'+(s.switches[k]?'下':'上'):(k==='Q'?'北':'南')+'线 · '+(s.red[+(k==='W')]?'红灯，点击放行':'绿灯，点击拦车');
      if($('key'+k).title!==desc){
        $('key'+k).title=desc;$('key'+k).setAttribute('aria-label',desc);
      }
    }
    const fault=s.events.findLast(e=>e.type==='fault');
    const traffic=E.traffic(s),lamp=traffic.lane?'南线 W':'北线 Q';
    const urgent=s.queues.findIndex(([t],lane)=>t&&E.ready(s,lane)&&E.slack(s,t)<t.ready+4-s.time);
    const late=s.trains.find(t=>t.wrongAt==null&&E.slack(s,t)<=0);
    const wrong=s.trains.find(t=>t.wrongAt!=null);
    const refund=v&&!v.passes?'回退票已用完。':'按 Z 或点回退重新安排。';
    let tag=s.combo>=2?'连送 ×'+s.combo:'调度指南',hint=v?T.info(v).tip:E.levels[s.level][1],alert=false;
    if(fault){
      alert=true;tag='注意';hint=fault.msg+'　'+refund;
    }else if(wrong){
      alert=true;tag='偏离路线';hint=E.letter(wrong.dest)+' 车已错过岔口。'+refund;
    }else if(late){
      alert=true;tag='预计晚点';hint=E.letter(late.dest)+' 车按最快路线也来不及了。'+refund;
    }else if(gate?.closed){
      alert=true;tag='封桥 '+gate.seconds+' 秒';
      hint=traffic.caution&&traffic.lane<0?'两条主线都在等候。恢复通行前点 Q 或 W 拦住一列。':'渡船经过，主线暂时拦车。外线仍可过河。';
    }else if(traffic.state==='both'){
      tag='双红灯';hint='两列都被拦住了。先点 Q 或 W 放一列，再等另一列出现放行提示。';
    }else if(traffic.state==='hold'){
      tag='让车中';hint=lamp+' 已设红灯。等桥头出现放行提示再点红灯。';
    }else if(traffic.state==='clear'){
      const relay=E.opportunity(s,traffic.lane,true);
      tag=relay?'接力机会':'可以放行';hint='间隔已足够，点'+lamp+' 红灯放行。'+(relay?'接力过桥并送达，加 80 分。':'');
    }else if(traffic.state==='risk'){
      alert=true;tag='会车';hint='两车接近窄桥，点 '+(traffic.lane<0?'Q 或 W':lamp)+' 拦住一列。货车要多让半个车身。';
    }else if(traffic.state==='late'){
      alert=true;tag='已过灯';hint='两列都已过信号灯，间隔太短。'+refund;
    }else if(urgent>=0){
      alert=true;tag='优先发车';hint=(urgent?'南库 J':'北库 F')+' 等自动发车会晚点，请提前发车。余量按最快路线估算。';
    }else if(s.level===0){
      const t=s.trains.find(t=>!['UA','VD','2B','3C','2U','3V'].includes(t.path.at(-1)));
      if(t){
        const upper=t.dest<2;
        const past=t.path.at(-1)[0]==='1';
        tag='去 '+E.letter(t.dest)+' 站';
        hint=(!past?'1 号向'+(upper?'上':'下')+' → ':'')+(upper?'2':'3')+' 号向'+(t.dest%2?'下':'上')+'，黄线指向'+E.stops[t.dest].name+'站。';
      }
    }
    $('tag').classList.toggle('alert',alert);label('tag',tag);label('hint',hint);
  }
  function frame(now){
    const elapsed=Math.min(.16,Math.max(0,(now-last)/1000));last=now;
    if(!s){
      if(!motion.matches)demoClock+=elapsed;
      if(dirty||(!motion.matches&&now-refresh>32)){
        preview();refresh=now;dirty=false;
      }
    }else{
      if(!paused&&s.status==='running'){
        carry+=elapsed*speed;
        while(carry>=E.DT){
          carry-=E.DT;E.tick(s);dirty=true;
          for(const e of s.events)if(e.time===s.time)play(e.type);
          if(s.status!=='running'){update();finish();break}
          if(s.time-stamp>=.499){
            E.remember(history,s);stamp=s.time;
            if(Math.round(stamp*2)%6===0)save();
          }
        }
        if(now-refresh>85){update();refresh=now}
      }
      if(dirty){paint(s,s.time,hover,skin);dirty=false}
    }
    requestAnimationFrame(frame);
  }
  menu();requestAnimationFrame(frame);
})();
