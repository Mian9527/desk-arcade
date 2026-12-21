'use strict';
(() => {
  const E=window.Grapple, art=window.GrappleArt, $=id=>document.getElementById(id);
  const keys=new Set(), fingers=new Map(), buttons=[...document.querySelectorAll('[data-key]')];
  const input={hook:false,reel:false,glide:false}, session=new Map();
  globalThis.window?.ArcadeSolo?.track?.('action',()=>g);
  let mode='',g=null,trip=null,selected=0,ghost=null,best=null,frame=0,elapsed=0,last=0;
  let note=0,lastCue='',audio=null,waiting=false,wingLatch=false,releaseQueued=false;
  let focus=null,focusKey='',previous=null;
  const fmt=n=>(n/100).toFixed(2)+' 秒';
  const active=on=>window.ArcadeSolo?.active(on);
  function read(k){
    if(session.has(k))return session.get(k);
    try{return localStorage.getItem('grapple.'+k)}catch{$('warning').hidden=false;return null}
  }
  function save(k,value){
    session.set(k,value);
    try{
      if(value===null)localStorage.removeItem('grapple.'+k);
      else localStorage.setItem('grapple.'+k,value);
    }catch{$('warning').hidden=false}
  }
  function checkpoint(){if(trip)save('trip',E.saveTrip(trip,g))}
  function record(n){
    try{
      const r=JSON.parse(read('best'+n));
      if(!Number.isInteger(r.score)||r.score<=0||r.score>120000)return null;
      if(!Array.isArray(r.trace)||r.trace.length>1500||!r.trace.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isInteger(v)&&Math.abs(v)<12000)))r.trace=[];
      return r;
    }catch{return null}
  }
  let sound=read('sound')!=='0', shadow=read('ghost')!=='0', fast=read('pace')==='1';
  function lamps(){
    const mask=k=>{
      const n=Number(read(k));
      return Number.isInteger(n)&&n>=0&&n<=255?n:0;
    };
    const lit=mask('lit');
    return {lit,gold:lit&mask('gold')};
  }
  function archive(){
    const a=lamps();
    save('lit',String(a.lit|trip.lit));save('gold',String(a.gold|trip.gold));
  }
  function unlock(){
    if(!sound)return;
    try{
      if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{audio=null}
  }
  function tone(hz,duration,delay=0,type='sine',end=hz){
    if(!sound||!audio||audio.state!=='running')return;
    const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+delay;
    o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.075,t+.009);
    a.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(a);a.connect(audio.destination);o.start(t);o.stop(t+duration+.02);
  }
  function chime(notes){notes.forEach((hz,i)=>tone(hz,.28,i*.077,'triangle'))}
  function options(){
    $('sound').textContent='音效 · '+(sound?'开':'关');
    $('ghost').textContent='影子 · '+(shadow?'开':'关');
  }
  function marks(i){
    const m=Number(read('marks'+i));
    return Number.isInteger(m)&&m>=0&&m<=7?m:0;
  }
  function collection(){
    return E.routes.reduce((sum,_,i)=>sum+E.count(marks(i)),0);
  }
  function pick(i){
    selected=(i+E.routes.length)%E.routes.length;
    const spec=E.info('short',selected),r=record(selected);
    $('place').textContent='0'+(selected+1)+'　'+spec.name+' · '+E.count(marks(selected))+'/3 印';
    $('detail').textContent=spec.desc+' · '+(r?'最佳 '+fmt(r.score):'目标 '+fmt(E.targets[selected]));
  }
  function sync(){
    const held=input.hook;
    for(const k of Object.keys(input)){
      input[k]=[...keys].some(code=>codes[code]===k)||[...fingers.values()].some(p=>p.key===k||p.drag===k);
    }
    if(held&&!input.hook&&g?.rope&&mode==='play'&&!waiting)releaseQueued=true;
    if(input.hook)wingLatch=false;
    if(wingLatch)input.glide=true;
    for(const b of buttons)b.classList.toggle('held',input[b.dataset.key]);
  }
  function clear(){keys.clear();fingers.clear();wingLatch=false;sync();releaseQueued=false}
  function switchTo(next){
    cancelAnimationFrame(frame);
    clear();mode=next;
    const play=mode==='play',menu=mode==='menu';
    $('menu').hidden=!menu;
    $('hud').hidden=!play;
    $('pause').hidden=!play;
    $('over').hidden=play||menu;
    document.querySelector('header').inert=!$('over').hidden;
    active(play);
  }
  function home(){
    switchTo('menu');g=null;
    trip=E.loadTrip(read('trip'));
    const pb=record('trip');
    $('tripdetail').textContent=trip?'续行 · 第 '+(trip.leg+1)+' / 8 站':pb?'最佳 '+fmt(pb.score):'八站接力 · 自动保存';
    pick(selected);options();
  }
  function modal(state,tag,title,paras,actions){
    switchTo(state);$('tag').textContent=tag;$('headline').textContent=title;
    $('copy').replaceChildren();$('choices').replaceChildren();
    for(let message of paras){
      const p=document.createElement('p');
      if(message.startsWith('#')){p.className='stats';message=message.slice(1)}
      p.textContent=message;$('copy').append(p);
    }
    for(const [label,cb,css,desc] of actions){
      const b=document.createElement('button');b.textContent=label;b.className=css||'';
      if(desc){const hint=document.createElement('small');hint.textContent=desc;b.append(hint)}
      b.addEventListener('click',()=>{unlock();cb()});
      $('choices').append(b);
    }
    $('over').scrollTop=0;
  }
  function book(returnTo){
    modal('book','信 使 须 知','把包裹送到信封旗',[
      '按住空格、画面或「挂索」。金色时松手，蓝色时松开再按，接住下一环。提示期间动作和计时一起放慢，暂停里可调节奏。',
      '按住 W 收绳避红棘，双环处可走上层。飞远了，离索后再按 W 压翼减速。飞短了，按住 Shift 滑翔。单手在画面上按住后上滑收绳、下滑松手自动滑翔。',
      '落点对准栈台金心时会出现金星。落台前一刻或落地后金条消失前按住挂索，借力起跳，落得越准起步越快。长峡可收绳或滑翔一跃而过。',
      '首次挂索起计时。失手回到最近栈台，罚 3 秒。每封归档信抵 0.40 秒。短途无伤、全信、速递分开盖印，累计 6、12、18 印换披风。',
      '远征共八站，失手扣 1 耐久，超时或耐久耗尽即结束。每站得 1 票，每两封信多 1 票，峭壁线收齐至少一半再加 3 票。远征自动保存在本机。',
      '第五站起每条路都有点灯任务。护封可免一次损失，急件限时点灯能获金灯。星灯试飞可单练，不消耗远征资源。',
      'Esc 或 P 暂停，B 打开随手记。'
    ],[['知道了',returnTo,'primary']]);
    window.ArcadeSolo?.guide?.('#headline');
  }
  function chart(){
    g=null;
    const a=lamps();
    modal('chart','星 灯 试 飞','八盏归航灯',[
      '#远征已点亮 '+E.count(a.lit)+' / 8　其中金灯 '+E.count(a.gold),
      '任选一段用基础装备练习，独立计时。正式远征到站才点灯，带急件达标可换金灯。点亮 4 盏和 8 盏可换星光尾迹。'
    ],[['回到营地',home,'quiet']]);
    const list=document.createElement('div');list.id='atlas';
    E.jobs.forEach(([name,goal,need,limit],id)=>{
      const b=document.createElement('button'),stop=document.createElement('small'),task=document.createElement('small'),label=document.createElement('b');
      const pb=record('trial'+id);
      const info=E.info('trip',4+(id>>1),!!(id&1));
      b.className='chapter shade'+(id>>1)+(a.gold&(1<<id)?' gold':a.lit&(1<<id)?' lit':'');
      stop.textContent=info.name+' · '+(id%2?'峭壁':'林间');
      label.textContent=name;
      task.textContent=pb?'试飞最佳 '+fmt(pb.score):'金灯 '+fmt(limit);
      b.title=goal+(need>1?' × '+need:'');
      b.append(stop,label,task);
      b.addEventListener('click',()=>begin(false,id));list.append(b);
    });
    $('copy').append(list);
  }
  function begin(long=false,trial=null){
    unlock();
    if(!long)trip=null;
    g=trial===null?E.create(selected,long?trip:null):E.practice(trial);
    best=long?null:record(g.trial?'trial'+trial:selected);
    ghost=shadow?best?.trace:null;
    $('stage').textContent=(long?(g.index+1)+'/8 · ':g.trial?'试飞 · ':'')+g.spec.name;
    $('route').replaceChildren(...g.map.gaps.map(()=>document.createElement('i')));
    $('feedback').textContent='';note=0;
    g.cape=Math.floor(collection()/6);
    g.stars=E.count(lamps().lit);
    $('order').hidden=g.spec.job<0;
    art.reset(g);checkpoint();resume();
    chime([392,523]);
  }
  function expedition(){
    if(!trip)trip=E.newTrip();
    if(trip.stops)station();else begin(true);
  }
  function station(stay=false){
    g=null;
    const scroll=stay?$('over').scrollTop:0;
    const leg=trip.leg;
    const a=lamps();
    const routes=[false,true].map(h=>{
      const info=E.info('trip',leg,h),n=info.code.length;
      const tag=h?'收 '+Math.ceil(n/2)+' 信加 3 票':'第 '+(leg+1)+' 站';
      let desc=h?'收 '+Math.ceil(n/2)+' 封信，额外得 3 枚邮票':'稳妥路线 · 第 '+(leg+1)+' 站';
      if(info.job>=0){
        const [,goal,need,limit]=E.jobs[info.job];
        const status=a.gold&(1<<info.job)?'金灯':a.lit&(1<<info.job)?'已亮':'点灯';
        desc=status+' · '+goal+(need>1?' × '+need:'')+(trip.wrap===2?' · '+fmt(limit):'');
      }
      return [info.desc+'　'+n+' 道峡谷'+(info.job>=0?' · '+tag:''),()=>{trip.high=h;begin(true)},h?'route primary':'route',desc];
    });
    modal('station','远 征 补 给 站','下一站 · '+E.info('trip',leg).name,[
      '#邮票 '+trip.stamps+'　耐久 '+trip.life+' / 6　已收信 '+trip.delivered,
      leg<4?'选择装备，或留着邮票应急。工具在本次远征持续生效。':'工具长期生效。封装只用一站，出发前可免费改选。'
    ],[...routes,['保存回营',home,'quiet']]);
    const list=document.createElement('div');list.id='tools';
    E.tools.forEach(([label,desc,cost],i)=>{
      const b=document.createElement('button'),small=document.createElement('small'),price=document.createElement('b');
      const owned=i===5?trip.life>=6:!!(trip.kit&(1<<i));
      price.textContent=owned?(i===5?'已满':'已装'):cost+' 票';b.append(price,label);small.textContent=desc;b.append(small);
      b.disabled=owned||trip.stamps<cost;
      b.addEventListener('click',()=>{if(E.buy(trip,i)){chime([659,880]);checkpoint();station(true)}});
      list.append(b);
    });
    $('copy').append(list);
    if(leg>=4){
      const pack=document.createElement('div');pack.id='wraps';
      E.wraps.forEach(([label,desc,cost],id)=>{
        const b=document.createElement('button'),price=document.createElement('small');
        b.className=trip.wrap===id?'picked':'';
        b.ariaPressed=String(trip.wrap===id);
        price.textContent=desc;b.append(label+(cost?' · '+cost+' 票':''),price);
        b.disabled=trip.stamps+E.wraps[trip.wrap][2]<cost;
        b.addEventListener('click',()=>{if(E.wrap(trip,id)){tone(698,.13);checkpoint();station(true)}});
        pack.append(b);
      });
      $('copy').append(pack);
    }
    $('over').scrollTop=scroll;
  }
  function abandon(){
    modal('discard','重 置 远 征','放弃本次远征？',['会清除这次的站点、装备与邮票。个人纪录会保留。'],[
      ['继续远征',()=>g?pauseSheet():station(),'primary'],
      ['重新出发',()=>{trip=E.newTrip();begin(true)},'quiet']
    ]);
  }
  function pauseSheet(){
    const buttons=[['继续飞行',resume,'primary'],['飞行手册',()=>book(pauseSheet)]];
    buttons.push(['节奏 · '+(fast?'利落':'舒缓'),()=>{fast=!fast;save('pace',fast?'1':'0');pauseSheet()}]);
    buttons.push(trip?['重置远征',abandon,'quiet']:['重新挑战',()=>begin(false,g.trial?g.spec.job:null),'quiet']);
    buttons.push(g.trial?['星灯试飞',chart,'quiet']:[trip?'保存回营':'回到营地',home,'quiet']);
    const desc=trip?'本机续玩从最近栈台起飞，保留已耗时间和包裹耐久。':'本局计时已停。重新挑战会从起点出发。';
    const paras=['#'+g.spec.name+'　栈台 '+g.check+' / '+g.map.gaps.length+'　余 '+E.timeLeft(g).toFixed(1)+' 秒',desc];
    if(trip)paras.push('装备 · '+(E.tools.filter((_,i)=>trip.kit&(1<<i)).map(t=>t[0]).join('、')||'基础飞索'));
    const j=E.job(g);
    if(j)paras.push(j.name+' · '+j.goal+' '+j.progress+'/'+j.need+' · 金灯 '+fmt(j.limit));
    if(g.rope)paras.push('恢复后先按住挂索，摆荡才会继续。');
    modal('pause','中 途 休 息','飞行暂停',paras,buttons);
  }
  function pause(){if(mode==='play'){checkpoint();pauseSheet()}}
  function resume(){
    switchTo('play');elapsed=0;waiting=!!g.rope;lastCue='';
    focusKey='';focus=null;previous=null;
    last=performance.now();
    frame=requestAnimationFrame(loop);
  }
  function finish(){
    const won=g.status==='won',all=trip&&trip.leg===E.legs;
    let title,paras=[],actions=[];
    if(won){
      chime([392,494,587,784,988]);
      const letters=E.count(g.banked),pts=E.score(g);
      paras.push('#'+fmt(pts)+'　收信 '+letters+' / '+g.map.mail.length+'　失手 '+g.falls);
      paras.push('飞行 '+fmt(Math.round(g.ticks/E.HZ*100))+' ＋ 罚时 '+g.penalty+' 秒 − 信件 '+fmt(letters*40));
      title='包裹送达';
      const j=E.job(g);
      if(j){
        const outcome=g.trial?(j.gold?'达到金灯标准':j.lit?'完成试飞任务':'试飞未达标'):
          j.gold?'金灯点亮 · 急件加 4 票':j.lit?'星灯点亮':'星灯未亮';
        paras.push(j.name+' · '+j.progress+'/'+j.need+'　'+outcome);
        if(trip)archive();
      }
      if(g.trial){
        title='星灯试飞完成';
        if(!best||pts<best.score){
          save('besttrial'+j.id,JSON.stringify({score:pts,trace:g.trace}));
          title='刷新试飞纪录';
        }
        paras.push('金灯目标 '+fmt(j.limit)+' · 正式远征进度不变');
        actions.push(['再试一次',()=>begin(false,j.id),'primary'],['星灯试飞',chart]);
      }else if(!trip){
        const stamps=E.seals(g),old=marks(selected);
        save('marks'+selected,String(old|stamps));
        const got=['无伤','全信','速递'].map((s,i)=>((stamps&(1<<i))?'● ':'○ ')+s).join('　');
        const total=collection();
        paras.push(got+'（目标 '+fmt(E.targets[selected])+'）','本线累计 '+E.count(old|stamps)+'/3 印 · 全线 '+total+'/18 印 · '+(['晚霞','翠羽','星夜','流金'][Math.floor(total/6)])+'披风');
        if(!best||pts<best.score){
          save('best'+selected,JSON.stringify({score:pts,trace:g.trace}));
          title='刷新个人最佳';
        }else paras.push('本机最佳 '+fmt(best.score));
        actions.push(['再飞一次',()=>begin(),'primary'],['下一条路线',()=>{pick(selected+1);begin()}]);
      }else if(all){
        title='云上邮局 · 全线送达';
        const pb=record('trip');
        const improved=!pb||trip.total<pb.score;
        if(improved)save('besttrip',JSON.stringify({score:trip.total}));
        paras.push('#八站合计 '+fmt(trip.total)+' · '+trip.delivered+' 封信',
          '本次点亮 '+E.count(trip.lit)+' / 4 盏星灯，其中金灯 '+E.count(trip.gold)+' 盏。',
          improved?'刷新本机远征纪录！':'本机最佳 '+fmt(pb.score));
        save('trip',null);
        actions.push(['新远征',()=>{trip=null;expedition()},'primary']);
      }else {
        checkpoint();
        paras.push('获得 '+E.reward(g)+' 枚邮票 · 耐久 '+trip.life+' / 6 · 已保存');
        actions.push(['前往补给站',station,'primary']);
      }
    }else{
      chime([392,330,220]);
      title=E.timeLeft(g)<=0?'投递超时':'包裹耐久耗尽';
      paras.push('#已过 '+g.check+' 道峡谷 · 失手 '+g.falls+' 次');
      paras.push(tip(g.map.gaps[g.check].kind));
      if(trip){save('trip',null);paras.push('远征在第 '+(g.index+1)+' 站结束。下次可用邮票修补包裹。')}
      actions.push([trip?'新远征':'重新挑战',()=>{if(trip){trip=null;expedition()}else begin(false,g.trial?g.spec.job:null)},'primary']);
      if(g.trial)actions.push(['星灯试飞',chart]);
    }
    actions.push(['回到营地',home,'quiet']);
    modal('result',g.spec.name+'　·　'+(trip?'林 海 远 征':g.trial?'星 灯 试 飞':'短 途 速 递'),title,paras,actions);
  }
  function tip(kind){
    return {s:'按住挂索，金色时松手',w:'风带托举，留意金色落点',f:'先按收绳可走高线取信',m:'跟随移动环，金色时松手',c:g?.spec.job===1?'收绳等金色，可单索飞越':'蓝色松手，再按挂索接第二环',t:'先按住收绳，再挂索越红棘',
      a:'低飞穿过花棚，别收绳',b:'浮台升降，瞄准落点星标',r:'连续接两环，蓝色松手再挂',z:'双接索，追上终点浮台'}[kind];
  }
  function notify(text,duration=.86){$('feedback').textContent=text;note=duration}
  function event(name){
    if((g.ground||g.restore)&&wingLatch){wingLatch=false;sync()}
    switch(name){
      case 'cast':
        tone(360,.13,0,'triangle',990);
        if(g.airCasts){
          chime([660,784+Math.min(3,g.airCasts)*98]);art.burst(g,'#88fffa',8);
          notify('空中接索 × '+g.airCasts,.6);
        }else if(g.linked){
          tone(523,.2,.045,'sine',1046);art.burst(g,'#ffdc75',6);
          notify(g.centerStart?'金心起跳':'借力起跳',.54);
        }
        break;
      case 'release':tone(610,.12,0,'sine',210);art.burst(g,'#ffefac',4);break;
      case 'mail':chime([880,1175]);art.burst(g,'#ffe447',12);notify('收信 · −0.40 秒');break;
      case 'land':
        tone(190,.16,0,'triangle',80);
        if(g.perfect){chime([659,988]);notify('正中金心',.58)}
        art.burst(g,g.perfect?'#ffe878':'#d2ffac',g.perfect?12:6);checkpoint();break;
      case 'fall':
        tone(300,.28,0,'triangle',64);art.burst(g,'#ff9463',14);checkpoint();
        notify(g.guarded?'护封生效 · 免罚':g.reason+' · 罚 '+(trip?.kit&16?1:3)+' 秒',1.4);break;
    }
  }
  function caption(id,value){
    const el=$(id);
    if(el.textContent!==value)el.textContent=value;
  }
  function ui(hint,delta){
    caption('clock',Math.max(0,E.timeLeft(g)).toFixed(1)+' 秒');
    caption('letters',E.count(g.collected)+'/'+g.map.mail.length);
    caption('life',trip?'耐久 '+trip.life:'');
    caption('reelLabel',!g.ground&&!g.rope&&!g.restore&&g.brakeReady&&!input.hook?'压翼':'收绳');
    const order=E.job(g);
    if(order){
      const extra=g.wrap===1?' · 护封':g.trial||g.wrap===2?' · '+fmt(order.limit):'';
      caption('order',(order.lit?'已达成 · '+order.name:order.goal+' '+order.progress+'/'+order.need)+extra);
      $('order').classList.toggle('lit',order.lit);
    }
    for(const [i,p] of [...$('route').children].entries())p.classList.toggle('done',i<g.check);
    if(note>0&&(note-=delta)<=0)$('feedback').textContent='';
    const kind=g.map.gaps[g.rope?g.map.rings[g.rope.id].gap:g.check]?.kind;
    let cue,desc,style='';
    if(g.restore){cue='返回栈台';desc='松开按键再试一次'}
    else if(waiting){cue='按住挂索';desc='继续摆荡'}
    else if(g.ground){
      cue=E.push(g)?'再挂借力':kind==='t'?'收绳避棘':'按住挂索';
      desc=kind==='s'?'空格或按住画面 · 金色时松手':tip(kind);
    }else if(g.rope&&hint?.go){
      style='go';cue='松手！';desc=input.glide?'保持滑翔':hint.perfect?'正对金心 · 借力更快':'金色轨迹可落台';
    }else if(g.rope&&hint?.transfer){
      style='blue';cue='松手！';desc=g.spec.job===1&&input.reel?'或继续收绳等金色':'飞出后再挂下一环';
    }else if(g.rope){
      cue=(g.rope.reeling?'收绳 ':'绳长 ')+Math.round(g.rope.len/10)+' 米';
      desc=kind==='t'?'按住收绳避棘':g.map.rings[g.rope.id].relay?'蓝色时松手再接索':'等轨迹变金色再松手';
    }else if(g.buffered){
      cue='已准备借力';desc='继续按住挂索';
    }else if(hint?.relay){
      style='blue';cue='再按挂索';desc='接住下一环';
    }else{
      cue=g.braking?'压翼减速':g.gliding?'滑翔 '+Math.ceil(g.wing*100/(trip?.kit&2?2.2:1.15))+'%':'飞行中';
      desc=hint?.go?(hint.ticks<=E.BUFFER&&g.vy>=0?'现在可按住挂索借力':'落台再按可借力'):E.target(g,input.reel)?'可空中接索':'飞远按压翼 · 飞短按滑翔';
    }
    if(style&&style!==lastCue)tone(style==='go'?988:700,.15);
    lastCue=style;
    if($('guide').className!==style)$('guide').className=style;
    caption('cue',cue);caption('hint',desc);
  }
  function loop(now){
    if(mode!=='play')return;
    const delta=Math.min(.06,Math.max(0,(now-last)/1000));last=now;
    if(input.hook)waiting=false;
    let wall=waiting?0:delta, hint=E.guide(g,input.glide,false);
    while(wall>0){
      const controls=releaseQueued?{...input,hook:false}:input;
      const key=(hint?.go||hint?.transfer)&&controls.hook?
        [g.casts,hint.pad,hint.transfer,input.reel,input.glide].join('/'):'';
      if(key!==focusKey){
        focusKey=key;focus=key?E.focus(g,input,hint,fast):null;
      }
      const next=!g.ground&&!g.rope&&!g.restore&&g.map.rings[g.prevRing]?.relay&&E.target(g,input.reel);
      const rate=focus?.scale||(next&&!controls.hook?.46:1);
      // Keep a fraction of a simulation tick. Changing focus must never turn leftover
      // slow-motion wall time into several uncommanded frames on release.
      const cost=(1-elapsed)/(rate*E.HZ);
      if(wall<cost){elapsed+=wall*rate*E.HZ;break}
      wall-=cost;elapsed=0;
      previous={x:g.x,y:g.y,ticks:g.ticks,restore:g.restore};
      E.step(g,controls);releaseQueued=false;event(g.event);
      if(g.status!=='play'){art.draw(g,input,null,ghost,delta);finish();return}
      hint=E.guide(g,input.glide,false);
    }
    hint=E.guide(g,input.glide)||E.flight(g,input);
    if(hint&&focus&&g.rope)hint.remaining=Math.max(0,1-(g.ticks+elapsed-focus.start)/focus.span);
    ui(hint,delta);art.draw(g,input,hint,ghost,delta,previous,elapsed);
    frame=requestAnimationFrame(loop);
  }
  $('sound').onclick=()=>{sound=!sound;save('sound',sound?'1':'0');options();unlock();tone(550,.14)};
  $('ghost').onclick=()=>{shadow=!shadow;save('ghost',shadow?'1':'0');options()};
  $('prev').onclick=()=>pick(selected-1);
  $('next').onclick=()=>pick(selected+1);
  $('quick').onclick=()=>begin();
  $('long').onclick=expedition;
  $('chart').onclick=chart;
  $('pause').onclick=pause;
  $('manual').onclick=()=>book(home);
  const codes={Space:'hook',KeyW:'reel',ArrowUp:'reel',ShiftLeft:'glide',ShiftRight:'glide'};
  const blocked=e=>e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('#arcade-chat,input,textarea,select,dialog,[contenteditable=true]')||document.querySelector('dialog[open]');
  window.addEventListener('keydown',e=>{
    if(blocked(e)||e.defaultPrevented||e.repeat)return;
    if(e.code==='Escape'||e.code==='KeyP'){
      if(mode==='play'){e.preventDefault();pause()}
      else if(mode==='pause'){e.preventDefault();resume()}
      return;
    }
    if(mode!=='play'||!codes[e.code])return;
    e.preventDefault();keys.add(e.code);sync();
  });
  window.addEventListener('keyup',e=>{if(codes[e.code]){keys.delete(e.code);sync()}});
  for(const surface of [...buttons,document.querySelector('canvas')]){
    surface.addEventListener('pointerdown',e=>{
      if(mode!=='play'||e.button!==0)return;
      e.preventDefault();surface.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,{key:surface.dataset.key||'hook',y:e.clientY,drag:''});sync();
    });
    surface.addEventListener('pointermove',e=>{
      const p=fingers.get(e.pointerId);
      if(!p||p.key!=='hook'||mode!=='play')return;
      const dy=e.clientY-p.y;
      const drag=dy<-32?'reel':dy>32?'glide':Math.abs(dy)<18?'':p.drag;
      if(drag!==p.drag){p.drag=drag;sync()}
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{
      const p=fingers.get(e.pointerId);
      if(!p)return;
      if(name==='pointerup'&&p.drag==='glide'&&g?.rope)wingLatch=true;
      fingers.delete(e.pointerId);sync();
    });
    surface.addEventListener('contextmenu',e=>e.preventDefault());
  }
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',()=>{art.resize();if(g&&mode==='play')art.reset(g)});
  home();
})();
