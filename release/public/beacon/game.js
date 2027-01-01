'use strict';
(() => {
  const B=Beacon, $=id=>document.getElementById(id);
  $('watchMode').textContent=document.querySelector('script[data-shared]')?'协 作':'单 人';
  const modal=$('modal'), ocean=$('ocean');
  globalThis.window?.ArcadeSolo?.track?.('strategy',()=>state);
  let state=null, map=0, mode='short', daily=false, speed=1, screen='', tick=0, last=0, animation=0, clock=0;
  let view=freshView(), audio, lastShot=0, messageUntil=0, lastSave=0, result='', startBest=0, chargingId=0;
  function freshView(){return {selected:-1,hover:-1,kind:0,pending:false,moving:false,aim:false,cursor:null}}
  function read(key){
    try{return localStorage.getItem('beacon.'+key)}
    catch {$('storage').hidden=false;return null}
  }
  function write(key,val){
    try {
      if(val===null)localStorage.removeItem('beacon.'+key);
      else localStorage.setItem('beacon.'+key,val);
    }catch{$('storage').hidden=false}
  }
  let slot=B.restore(read('watch')), sound=read('sound')!=='off';
  function persist(){
    if(!state||['won','lost'].includes(state.phase))return;
    const raw=B.save(state);
    slot=B.restore(raw);write('watch',raw);
    lastSave=performance.now();
  }
  function dayNumber() {
    const d=new Date();
    return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
  }
  function labelDay(day){return Math.floor(day/100)%100+' 月 '+day%100+' 日'}
  function recordKey(){return 'best.'+map+'.'+mode}
  function best(day=0){
    const n=Number(read(day?'daily.'+map+'.'+day:recordKey()));
    return Number.isSafeInteger(n)&&n>0?n:0;
  }
  function record(n){
    if(n>best())write(recordKey(),String(n));
    if(state.day&&n>best(state.day))write('daily.'+map+'.'+state.day,String(n));
  }
  function describe(s) {
    return B.maps[s.map].name+' · '+(s.day?labelDay(s.day):s.mode==='endless'?'无尽':'短局');
  }
  function active(on){window.ArcadeSolo?.active(on)}
  function unlock(){
    if(!sound)return;
    try{
      if(!audio)audio=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function tone(notes,volume=.05,duration=.17,shape='sine'){
    if(!sound||!audio||audio.state!=='running')return;
    notes.forEach((hz,i)=>{
      const oscillator=audio.createOscillator(),g=audio.createGain(),time=audio.currentTime+i*.09;
      oscillator.frequency.value=hz;oscillator.type=shape;
      g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(volume,time+.008);
      g.gain.exponentialRampToValueAtTime(.0001,time+duration);
      oscillator.connect(g);g.connect(audio.destination);oscillator.start(time);oscillator.stop(time+duration+.01);
    })
  }
  document.addEventListener('pointerdown',unlock,{passive:true});
  function soundLabel(){$('sound').textContent=sound?'音效开':'音效关'}
  $('sound').onclick=()=>{
    sound=!sound;write('sound',sound?'on':'off');soundLabel();unlock();tone([523,784]);
  };
  function popup(name,title,body,options) {
    screen=name;active(false);modal.dataset.page=name;
    $('dialogTitle').textContent=title;
    $('details').innerHTML=body;$('options').replaceChildren();
    for(const [text,action,primary=false] of options) {
      const b=document.createElement('button');b.innerHTML=text;
      if(primary)b.className='gold';
      b.onclick=action;$('options').append(b);
    }
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    $('options').firstElementChild.focus({preventScroll:true});
  }
  function closePanel(resume){
    screen='';
    $('wake').hidden=true;
    document.querySelector('#play aside').inert=false;
    $('pads').inert=view.aim;
    $('deck').inert=false;
    if(modal.open)modal.close();
    last=performance.now();active(!!state&&resume);
  }
  function dismiss(){closePanel(true)}
  function confirmNew(replay){
    if(!slot&&!replay){newGame();return}
    popup('confirm',replay?'重新守夜？':'开始新守夜？',replay?'本局将从第 1 潮重新开始。':
      '将替换「'+B.maps[slot.map].name+' · 第 '+slot.wave+' 潮」的本机进度。最高纪录保留。',[
      ['取消',()=>state?paused():dismiss()],['确定开始',()=>newGame(replay),true]
    ]);
  }
  function menuInfo(){
    $('voyage').hidden=mode!=='endless';
    $('random').setAttribute('aria-pressed',String(!daily));
    $('daily').setAttribute('aria-pressed',String(daily));
    $('voyageHint').textContent=daily?'本机每日一换，重试同一航线':'每局重排敌群与补给';
    const day=mode==='endless'&&daily?dayNumber():0;
    const n=best(day);
    const label=day?labelDay(day)+' 最佳':'本海域最佳';
    $('record').textContent=label+'　'+(n?(mode==='short'&&n===6?'已迎来黎明':'守住 '+n+' 潮'):'暂无纪录')+'　·　自动存档';
  }
  function showMenu(){
    persist();state=null;dismiss();cancelAnimationFrame(animation);
    $('game').hidden=$('pause').hidden=true;$('home').hidden=false;
    document.body.classList.remove('playing');
    $('resume').hidden=!slot;
    if(slot)$('resume').innerHTML='继续守夜<small>'+describe(slot)+' 第 '+slot.wave+' 潮</small>';
    $('maps').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===map)));
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    $('hint').textContent=B.maps[map].hint;
    menuInfo();window.scrollTo(0,0);
  }
  $('random').onclick=()=>{daily=false;menuInfo();tone([440])};
  $('daily').onclick=()=>{daily=true;menuInfo();tone([523])};
  B.maps.forEach((m,i)=>{
    const b=document.createElement('button'),last=m.routes[0].at(-1);
    const lines=m.routes.map(r=>'<polyline points="'+r.map(p=>p.join(',')).join(' ')+'" stroke="#9deadd" stroke-linecap="round" stroke-linejoin="round" stroke-width="22" fill="none"/>').join('');
    b.innerHTML='<svg viewBox="0 0 1080 660" aria-hidden="true"><rect width="1080" height="660" rx="52" fill="'+m.sea[1]+'"/>'+lines+
      m.pads.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="30" fill="'+m.rock+'"/>').join('')+
      '<circle cx="'+last[0]+'" cy="'+last[1]+'" r="47" fill="#ffda7f"/></svg>'+m.name+'<small>'+m.level+'</small>';
    b.onclick=()=>{map=i;showMenu();tone([420])};$('maps').append(b);
  });
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;showMenu();tone([493])});
  $('start').onclick=()=>confirmNew(false);
  $('resume').onclick=()=>{if(slot)enter(B.restore(B.save(slot)))};
  function newGame(retry=false) {
    const day=mode==='endless'&&daily?dayNumber():0;
    const seed=day||Math.floor(Math.random()*0x100000000);
    const args=retry&&state?{seed:state.seed,day:state.day,lens:state.lens}:{seed,day};
    enter(B.create(map,mode,args));
  }
  function enter(s) {
    cancelAnimationFrame(animation);
    state=s;map=s.map;mode=s.mode;daily=!!s.day;startBest=best(s.day);
    chargingId=0;speed=1;view=freshView();tick=clock=0;
    $('message').hidden=true;
    $('game').hidden=$('pause').hidden=false;$('home').hidden=true;
    document.body.classList.add('playing');
    $('region').textContent=describe(s);
    $('pads').replaceChildren();
    B.maps[map].pads.forEach(([x,y],i)=>{
      const b=document.createElement('button');
      b.style.left=x/10.8+'%';b.style.top=y/6.6+'%';
      b.onpointerenter=()=>view.hover=i;
      b.onpointerleave=()=>view.hover=-1;
      b.onfocus=()=>view.hover=i;b.onblur=()=>view.hover=-1;
      b.onclick=()=>select(i);$('pads').append(b);
    });
    size();closePanel(s.phase==='ready');refresh();persist();tone([392,523,659]);
    if(s.phase==='reward')reward();
    else if(s.phase==='running')autoPause();
    draw();animation=requestAnimationFrame(frame);
    window.scrollTo(0,0);
  }
  function size(){
    if(!state)return;
    const w=Math.round(ocean.getBoundingClientRect().width*Math.min(2,window.devicePixelRatio||1));
    ocean.width=Math.max(1080,Math.min(w,2560));ocean.height=Math.round(ocean.width*660/1080);
    draw();
  }
  function draw(){if(state) Harbor.draw(ocean,state,view,clock)}
  window.addEventListener('resize',size);
  function paused(){
    if(!state)return;
    if(state.phase==='reward'){reward();return}
    if(['won','lost'].includes(state.phase)){end();return}
    persist();
    popup('pause','守夜暂停',B.maps[map].name+'　·　第 '+state.wave+' 潮　·　灯火 '+state.hp+'/'+state.max,[
      ['继续守夜',dismiss,true],['查看规则',rules],['重新开始',()=>confirmNew(true)],['保存并返回主菜单',showMenu]
    ]);
  }
  // A modal here would take focus away from public chat or appear over the shared notebook.
  function autoPause(){
    if(!state||screen)return;
    screen='away';active(false);persist();
    $('wake').hidden=false;
    $('pads').inert=true;
    document.querySelector('#play aside').inert=true;
    $('deck').inert=true;
  }
  $('wake').onclick=dismiss;
  window.addEventListener('blur',autoPause);
  window.addEventListener('arcade-pause',autoPause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause()});
  window.addEventListener('pagehide',()=>{autoPause();persist()});
  $('pause').onclick=paused;
  window.addEventListener('focus',()=>{if(!state)menuInfo()});
  function rules(){
    persist();
    popup('rules','守夜手册',
      '<p><strong>布防</strong>　从左侧入海口拦截海怪。点 ＋ 再选塔，或先选塔再点 ＋。优先覆盖弯道与交汇处。守过 6 潮迎来黎明，灯火耗尽则失败。</p>'+
      '<p><strong>调度</strong>　点塔选二级分支，再强化到三级。备战时可以免费调换阵地或花金币修灯。拆除返还总投资的 80%。点「情报」查看这一潮的怪物和航路。</p>'+
      '<p><strong>集火</strong>　点海怪指定目标，射程内的塔优先攻击它。再点同一只取消。Q 优先标记首领，其次是近灯怪物。震荡炮的眩晕结束后，目标会短暂免疫再次炮击眩晕。</p>'+
      '<p><strong>灯镜</strong>　备战时免费换镜。充满后按 F 或点灯镜，再点海面释放，瞄准时是 ¼ 速。击退海怪和时间流逝均能充能。首领蓄力时照中可打断，额外削去 12% 生命上限并返还 25 点能量。</p>'+
      '<p><strong>无尽守夜</strong>　接悬赏会增加敌人，本潮无漏怪才发奖金。每 3 潮选择补给，每 6 潮迎战首领。第 7 潮起海况变化，三级塔可以反复星铸。今日同局按本机日期出题，每天每张图有独立纪录。</p>'+
      '<p><strong>潮穴</strong>　第 13 潮起部分航路出现紫色漩涡。海怪会从此处抄近道。开战后用任一灯镜照中漩涡，可让后续海怪回到原入口。</p>'+
      '<p><strong>存档</strong>　自动保留最近一局。离开页面、开启随手记或输入聊天会暂停守夜。</p>',
      [['知道了',()=>state?paused():dismiss(),true]]);
    window.ArcadeSolo?.guide?.('#dialogTitle');
  }
  $('rules').onclick=rules;
  modal.addEventListener('cancel',e=>{
    e.preventDefault();
    if(['pause','intel','lens','vault'].includes(screen))dismiss();
    else if(['confirm','rules'].includes(screen))state?paused():dismiss();
  });
  const laneName=(i,n)=>n===2?['北路','南路'][i]:['北路','中路','南路'][i];
  function intel() {
    const s=state,f=view.forecast;
    const chart=f.lanes.map((a,i)=>'<span>'+laneName(i,f.lanes.length)+'　'+a.count+' 只'+
      (a.boss?' · 首领':'')+(a.bounty?' · 悬赏':'')+'</span>').join('');
    const roster=Object.keys(f.counts);
    if(roster.includes('shell'))roster.push('fry');
    const info=roster.map(type=>{
      const foe=B.foes[type];
      return '<div class="specimen"><canvas width="96" height="88"></canvas><div><strong style="color:'+foe.color+'">'+
        foe.name+'</strong>　生命 '+B.health(s,type)+'　漏过 −'+foe.loss+'<small>'+foe.desc+'</small></div></div>';
    }).join('');
    const next={...s,wave:s.wave+1,phase:'ready',bounty:false,riftClosed:false};
    const ahead=s.mode==='short'&&s.wave===6?'守完本潮可带上阵地进入无尽。':
      '下一潮 · '+B.forecast(next).name+'　'+(B.weather(next)?.text||'风平浪静')+(B.rift(next)?' · 潮穴':'');
    popup('intel','第 '+s.wave+' 潮 · '+f.name,
      '<div class="manifest">'+chart+'</div>'+(f.gate?'<p><strong>紫色潮穴</strong>　有 '+f.shortcuts+' 只海怪从航路中段出现。灯镜照中可封印，之后的海怪将改从原入口出现。</p>':'')+info+
      '<p>预报按开战队列统计，不含途中召唤和孵化的海怪。点海怪可指定集火。</p><p>'+ahead+'</p>',
      [['返回海图',dismiss,true]]);
    $('details').querySelectorAll('canvas').forEach((c,i)=>Harbor.portrait(c,roster[i]));
  }
  $('intel').onclick=intel;
  function chooseLens(){
    if(state.phase!=='ready')return;
    const symbols=['☀','➶','☾'];
    const options=B.lenses.map((lens,i)=>[
      '<span class="sigil" style="color:'+lens.color+'">'+symbols[i]+'</span>'+lens.name+
      (i===state.lens?' · 已装配':'')+'<small>伤害 '+B.flashDamage({...state,lens:i})+' · '+lens.desc+'</small>',()=>{
        if(!B.setLens(state,i))return;
        dismiss();refresh();persist();tone([523,784]);notify('换上'+lens.name);
      }
    ]);
    options.push(['返回海图',dismiss]);
    popup('lens','灯塔镜室','备战时免费更换，共用现有能量。三种灯镜都能打断首领蓄力。',options);
  }
  $('lens').onclick=chooseLens;
  function perkInfo(s,id){
    return id===4?'立即获得 '+B.supplies(s)+' 金币':B.perks[id][1];
  }
  function bonusText(s) {
    return s.bonus?' · 含悬赏 '+s.bonus+' 金币':'';
  }
  function reward(){
    const s=state;
    const options=B.offers(s).map(i=>[
      B.perks[i][0]+(s.perks[i]?'　×'+s.perks[i]+' → '+(s.perks[i]+1):'')+'<small>'+perkInfo(s,i)+'</small>',()=>{
        if(B.choose(s,i)){dismiss();persist();refresh();tone([659,880]);notify('获得「'+B.perks[i][0]+'」')}
      }
    ]);
    if(s.mode==='endless'&&!s.rerolled&&s.gold>=B.redrawCost){
      options.push(['换一批　−'+B.redrawCost+' 金币',()=>{
        if(B.redraw(s)){persist();tone([494,659]);reward()}
      }]);
    }
    const next={...s,wave:s.wave+1,phase:'ready'};
    popup('reward','潮退 · 选择补给',
      '<p>第 '+s.wave+' 潮结算 <strong>+'+s.payout+' 金币</strong>'+bonusText(s)+'。现有 '+s.gold+' 金币。</p>'+
      '<p>下潮 · '+B.forecast(next).name+'　'+(B.weather(next)?.text||'')+'</p>'+
      (s.wave===6?'<p><strong>星铸已开启</strong>　点三级塔可继续强化，首次解锁专属能力。</p>':'')+
      '<p>三选一，本局可叠加。</p>',options);
  }
  function summary(s) {
    const highlights=[
      ['击退',s.kills],['漏过',s.leaks],['灯镜',s.flashes],['打断',s.interrupts],['悬赏',s.bounties],
      ['星铸',s.towers.reduce((n,t)=>n+(t?.star||0),0)]
    ];
    return '<div class="summary">'+highlights.map(([k,n])=>'<span>'+k+'<b>'+n+'</b></span>').join('')+'</div>'+
      '<p>战斗时间 '+Math.floor(s.time/60)+' 分 '+Math.floor(s.time%60)+' 秒'+(s.seals?'　·　已封印 '+s.seals+' 处潮穴':'')+'</p>';
  }
  $('vault').onclick=()=>{
    const s=state;
    const log=s.perks.map((n,i)=>n?'<p><strong>'+B.perks[i][0]+' ×'+n+'</strong>　'+
      (i===4?'已经领过额外金币。':B.perks[i][1])+'</p>':'').join('');
    const next=mode==='endless'?'第 '+(Math.ceil(s.wave/6)*6)+' 潮 · '+B.foes[B.boss({...s,wave:Math.ceil(s.wave/6)*6})].name:'黎明前还有 '+(7-s.wave)+' 潮';
    popup('vault','守夜日志','<p>'+describe(s)+'　'+next+'</p>'+summary(s)+
      '<h3>本局补给</h3>'+(log||'<p>守过第 3 潮后选择第一项补给。</p>'),[['继续守夜',dismiss,true]]);
  };
  function end(){
    const s=state,won=s.phase==='won';
    const options=[];
    if(won)options.push(['保留阵地 · 续守无尽',()=>{
      if(!B.continueEndless(s))return;
      mode=s.mode;daily=false;startBest=best();
      record(6);$('region').textContent=describe(s);
      refresh();persist();reward();tone([523,659,988]);
    },true]);
    options.push([mode==='endless'?'重试同一航线':'再守一局',()=>newGame(true),!won]);
    if(mode==='endless'&&!s.day)options.push(['更换航线再战',()=>newGame()]);
    options.push(['返回主菜单',showMenu]);
    popup('end',won?'天亮了，航路平安':'灯火熄灭',
      '<p>'+describe(s)+'</p><p><strong>'+result+'</strong></p>'+summary(s)+
      (won?'<p>远方传来归船的汽笛声。</p>':'<p>第 '+s.wave+' 潮 · '+B.forecast(s).name+' 突破防线。'+
        (B.boss(s)?'留好灯镜，在首领蓄力时打断。':'可以用霜晶减速，再用火炮和引雷针清群。')+'</p>'),options);
  }
  function waveChanged(){
    const s=state;
    view=freshView();$('message').hidden=true;
    const completed=s.phase==='lost'||s.phase==='ready'?s.wave-1:s.wave;
    record(completed);chargingId=0;
    refresh();draw();
    if(['lost','won'].includes(s.phase)){
      slot=null;write('watch',null);
      result='守住 '+completed+' 潮'+(completed>startBest?'　·　新纪录！':'　·　最佳 '+best(s.day)+' 潮');
      tone(s.phase==='won'?[392,523,659,784,1046]:[392,329,261,196],.07,.4);
      end();return;
    }
    persist();tone([523,659,784]);
    if(s.phase==='reward')reward();
    else notify('第 '+completed+' 潮守住了　+'+s.payout+' 金币'+bonusText(s));
  }
  function notify(msg,ms=2000){
    $('message').textContent=msg;$('message').hidden=false;messageUntil=performance.now()+ms;
  }
  function clearSelection(){
    view=freshView();$('message').hidden=true;refresh();
  }
  $('cancel').onclick=clearSelection;
  function after(ok,msg){
    if(!ok){notify('金币不足，击退海怪可获得金币');tone([174]);return}
    tone([520,780]);view.pending=false;refresh();persist();notify(msg,1200);
  }
  function place(){
    const {selected,kind}=view;
    after(B.build(state,selected,kind),B.towers[kind].name+' 已就位');
  }
  function select(i){
    if(!state||screen||view.aim)return;
    if(view.moving){
      const previous=view.selected;
      if(previous===i){view.moving=false;refresh();return}
      const swap=!!state.towers[i];
      if(B.move(state,previous,i)){
        view.selected=i;view.moving=false;after(true,swap?'已交换阵地':'已迁移防御塔');
      }
      return;
    }
    if(view.selected===i){clearSelection();return}
    view.selected=i;
    if(view.pending&&!state.towers[i]){place();return}
    view.pending=false;refresh();tone([392],.03);
  }
  function pick(kind){
    if(!state||screen||view.aim)return;
    view.moving=false;view.kind=kind;
    if(view.selected>=0&&!state.towers[view.selected])place();
    else {view.selected=-1;view.pending=true;refresh();tone([440])}
  }
  B.towers.forEach((t,i)=>{
    const button=document.createElement('button');
    button.style.setProperty('--ink',t.color);
    button.innerHTML='<canvas width="96" height="96"></canvas><div><b>'+t.cost+'</b>'+t.name+'<small>'+t.desc+'</small></div>';
    Harbor.icon(button.firstChild,i);
    button.onclick=()=>pick(i);
    button.onpointerenter=()=>{
      if(!view.pending)view.kind=i;
      if(view.selected>=0&&!state.towers[view.selected])previewTower(i);
    };
    button.onpointerleave=()=>{if(view.selected>=0&&!state?.towers[view.selected])$('tip').textContent='选塔建造，悬停预览射程'};
    $('build').append(button);
  });
  function previewTower(kind) {
    const a=B.stats(state,{level:1,kind,path:0});
    $('tip').textContent='伤害 '+a.damage+' · 射程 '+a.range+' · 间隔 '+a.delay.toFixed(2)+' 秒';
  }
  function inspect(t,i) {
    const s=state,info=B.towers[t.kind],a=B.stats(s,t);
    $('context').textContent=info.name+' '+['','Ⅰ','Ⅱ','Ⅲ'][t.level]+(t.path?' · '+info.paths[t.path-1][0]:'')+(t.star?' ★'+t.star:'');
    $('tip').textContent='伤害 '+a.damage+' · 射程 '+a.range+' · 间隔 '+a.delay.toFixed(2)+' 秒'+(a.flag?' · 联防':'');
    $('inspect').replaceChildren();
    const option=(text,fn,price=0,kind='')=>{
      const b=document.createElement('button');b.innerHTML=text;
      if(price)b.dataset.cost=price;
      b.className=kind;b.onclick=fn;$('inspect').append(b);return b;
    };
    if(view.moving){
      $('tip').textContent='点其他礁位迁移，点已有塔交换位置。免费，保留全部升级。';
      option('取消调动',()=>{view.moving=false;refresh()});
      return;
    }
    if(t.level===1)info.paths.forEach(([name,desc],j)=>{
      option('<b>'+a.cost+'</b>'+name+'<small>'+desc+'</small>',()=>after(B.upgrade(s,i,j+1),'升级 · '+name),a.cost);
    });
    else {
      const p=document.createElement('p');p.textContent=info.paths[t.path-1][1]+' · 已击退 '+t.kills;
      $('inspect').append(p);
      if(t.level===2)option('<b>'+a.cost+'</b>强化至三级<small>伤害与射程进一步提升</small>',()=>after(B.upgrade(s,i),'强化完成'),a.cost);
      else if(s.mode==='endless'&&s.wave>=7){
        const cost=B.forgeCost(t);
        option('<b>'+cost+'</b>星铸 ★'+(t.star+1)+'<small>每星 +38% 三级伤害 · '+B.forging[t.kind]+'</small>',
          ()=>after(B.forge(s,i),'星铸完成 ★'+t.star),cost,'forge');
      }else $('tip').textContent+=s.mode==='short'?' · 满级':' · 7 潮可星铸';
    }
    option('优先 · '+B.priorities[t.priority]+'　⇄',()=>{
      if(B.retarget(s,i)){refresh();persist();tone([490])}
    },0,'target');
    if(s.phase==='ready')option('调换阵地',()=>{view.moving=true;refresh();tone([523])},0,'move');
    const value=B.refund(t);
    option('拆除　+'+value,()=>{
      if(B.sell(s,i)){clearSelection();persist();tone([330]);notify('收回 '+value+' 金币')}
    },0,'sell');
  }
  $('bounty').onclick=()=>{
    if(B.toggleBounty(state)){
      refresh();persist();tone(state.bounty?[392,523]:[330]);
      notify(state.bounty?'已接悬赏 · 本潮无漏怪可获奖金':'已撤下悬赏');
    }
  };
  $('repair').onclick=()=>after(B.repair(state),'灯火已修复');
  function focus(u) {
    if(!B.focus(state,u?.id||0))return;
    const active=!!state.focus;
    tone(active?[523,698]:[392]);hud();persist();
    notify(active?'集火 · '+B.foes[u.type].name:'解除集火',1050);
  }
  function priorityTarget(){
    return state.units.find(u=>u.charge)||state.units.find(u=>B.foes[u.type].boss)||state.units[0];
  }
  $('focus').onclick=()=>focus(state.focus?null:priorityTarget());
  function refresh(){
    const s=state,i=view.selected,t=s.towers[i],running=s.phase==='running';
    $('board').classList.toggle('aim',view.aim);
    $('pads').inert=view.aim;
    Array.from($('pads').children).forEach((el,n)=>el.setAttribute('aria-label','阵地 '+(n+1)+' '+(s.towers[n]?B.towers[s.towers[n].kind].name:'空位')));
    $('cancel').hidden=i<0&&!view.pending&&!view.aim;
    $('build').hidden=!!t;
    $('inspect').hidden=!t;
    if(t)inspect(t,i);
    else{
      $('context').textContent=view.aim?'灯镜瞄准中':i>=0?'阵地 '+(i+1)+' · 建造':view.pending?B.towers[view.kind].name+' · 选址':'沿礁布防';
      $('tip').textContent=view.aim?'伤害 '+B.flashDamage(s)+' · '+B.lenses[s.lens].desc:
        i>=0?'选塔建造，悬停预览射程':s.wave===1?'点 ＋ 选址，建议先在弯道建 2–3 座塔':'点 ＋ 建塔，点已建塔强化或换防';
      if(view.pending)previewTower(view.kind);
    }
    Array.from($('build').children).forEach((b,k)=>{
      b.setAttribute('aria-pressed',String(view.pending&&view.kind===k));b.disabled=view.aim;
    });
    const buffs=s.perks.map((n,k)=>n?B.perks[k][0]+' ×'+n:'').filter(Boolean);
    $('perks').textContent=buffs.length?buffs.slice(-5).join('　')+(buffs.length>5?'　…':''):'每 3 潮选择补给，每 6 潮迎战首领';
    $('wave').textContent=s.wave+(mode==='short'?' / 6':' / ∞');
    $('speed').textContent=chargingId?'1×':speed+'×';$('speed').disabled=!!chargingId||view.aim;
    $('launch').textContent=running?'暂停守夜':'迎击第 '+s.wave+' 潮';
    $('lens').disabled=running;
    $('lens').textContent=running?'已锁定':'换镜';
    $('lensName').textContent=['☀　','➶　','☾　'][s.lens]+B.lenses[s.lens].name;
    $('flash').style.setProperty('--lens',B.lenses[s.lens].color);
    view.forecast=B.forecast(s);
    $('forecastTitle').textContent=(running?'迎战':'预报')+' · '+view.forecast.name;
    $('weather').textContent=B.weather(s)?.text||'风平浪静';
    const counts=view.forecast.counts;
    $('enemies').innerHTML=Object.entries(counts).map(([id,n])=>'<span title="'+B.foes[id].desc+'" style="color:'+B.foes[id].color+'">'+B.foes[id].name+' ×'+n+'</span>').join('');
    const ready=s.phase==='ready',job=ready&&B.contract(s);
    $('focus').hidden=!running;
    $('repair').hidden=!ready||s.hp===s.max;
    $('repair').disabled=s.gold<B.repairCost(s);
    $('repair').textContent='修灯 +3　−'+B.repairCost(s);
    $('bounty').hidden=!job;
    if(job){
      $('bounty').setAttribute('aria-pressed',String(s.bounty));
      $('bounty').textContent=(s.bounty?'撤下悬赏':'接悬赏')+'　+'+job.prize;
    }
    if(!running){
      $('deck').classList.remove('warning');
      $('callout').textContent=job?(s.bounty?'已接 · ':'接单后加敌 · ')+laneName(job.lane,view.forecast.lanes.length)+' '+B.foes[job.type].name+' ×'+job.number+'，无漏怪得奖':
        B.boss(s)?'首领蓄力时用灯镜打断':'从左侧入海口拦截海怪，保护右侧灯塔';
    }
    hud();
  }
  function hud() {
    const s=state,run=s.phase==='running';
    $('hp').textContent=s.hp+' / '+s.max;$('gold').textContent=s.gold;$('kills').textContent=s.kills;
    $('hp').classList.toggle('danger',s.hp<=3);
    $('remaining').textContent=run?'剩 '+(s.queue.length-s.sent+s.units.length)+' 只':'共 '+view.forecast.total+' 只';
    $('progress').style.width=(run?100*s.sent/s.queue.length:0)+'%';
    $('flash').disabled=!run||s.light<100;
    $('flash').setAttribute('aria-pressed',String(view.aim));
    $('flash').style.setProperty('--charge',s.light+'%');
    $('charge').textContent=view.aim?'取消':s.light<100?Math.floor(s.light)+'%':run?'就绪':'满能量';
    const rift=view.forecast.gate;
    $('rift').hidden=!rift;
    if(rift){
      const count=run?s.queue.slice(s.sent).filter(u=>u.rift).length:view.forecast.shortcuts;
      $('rift').textContent=s.riftClosed?'潮穴已封印':count?'潮穴 ×'+count+' · 用灯镜照射封印':'潮穴已消退';
    }
    Array.from($('build').children).forEach((b,k)=>b.classList.toggle('poor',s.gold<B.towers[k].cost));
    for(const b of $('inspect').querySelectorAll('[data-cost]'))b.disabled=s.gold<Number(b.dataset.cost);
    if(run){
      const primary=priorityTarget(),selected=s.units.find(u=>u.id===s.focus),u=primary?.charge?primary:selected||primary;
      $('focus').disabled=!s.units.length;
      $('focus').textContent=selected?'解除集火':'集火';
      $('focus').setAttribute('aria-pressed',String(!!selected));
      $('deck').classList.toggle('warning',!!primary?.charge);
      if(!u)$('callout').textContent='点选海怪指挥所有射程内的塔集火';
      else {
        const b=B.foes[u.type],hp=Math.ceil(u.hp/u.max*100)+'%';
        const prefix=selected===u?'集火 · ':b.boss?'首领 · ':'前锋 · ';
        $('callout').textContent=u.charge?b.name+'正蓄力'+b.skill+'　'+u.charge.toFixed(1)+' 秒 · 灯镜可打断':
          prefix+b.name+'　'+hp+(u.haste?' · 加速中':'');
      }
    }
  }
  $('launch').onclick=()=>{
    if(state.phase==='running'){paused();return}
    if(!state.towers.some(Boolean)){notify('先点任意 ＋ 礁位，建造一座塔');return}
    if(B.launch(state)){
      clearSelection();persist();tone([261,392,523]);
      if(view.forecast.gate)notify('紫色潮穴开启 · 灯镜可封印');
      else if(B.boss(state))notify('首领来袭 · 留好灯镜打断蓄力');
      else if(state.bounty)notify('悬赏进行中 · 本潮不能漏怪');
    }
  };
  $('speed').onclick=()=>{speed=speed===1?2:speed===2?3:1;refresh()};
  $('flash').onclick=()=>{
    if(view.aim){clearSelection();return}
    if(state.phase!=='running'||state.light<100)return;
    view=freshView();view.aim=true;refresh();tone([600,900]);
    notify('点海面释放'+B.lenses[state.lens].name+'　·　¼ 速瞄准');
  };
  function coords(e){
    const box=ocean.getBoundingClientRect();
    return {x:(e.clientX-box.left)*1080/box.width,y:(e.clientY-box.top)*660/box.height};
  }
  function nearest(p){
    let best=null,gap=Infinity;
    for(const u of state.units){
      const d=Math.hypot(u.x-p.x,u.y-p.y);
      if(d<gap&&d<=(B.foes[u.type].boss?52:32)){gap=d;best=u}
    }
    return best;
  }
  ocean.onpointermove=e=>{
    if(view.aim)view.cursor=coords(e);
    else ocean.classList.toggle('targetable',state?.phase==='running'&&!!nearest(coords(e)));
  };
  ocean.onpointerleave=()=>view.cursor=null;
  ocean.onclick=e=>{
    if(!state||screen)return;
    const p=coords(e);
    if(view.aim){
      const count=state.interrupts,seals=state.seals;
      if(!B.flash(state,p.x,p.y)){
        notify('未命中，能量保留 · 重新瞄准');return;
      }
      tone([523,784,1046],.075,.45);persist();clearSelection();
      if(state.interrupts>count)notify('成功打断！返还 25 能量');
      else if(state.seals>seals)notify('潮穴封印 · 后续敌人改从入口出现');
      return;
    }
    const u=nearest(p);
    if(u&&state.phase==='running'&&!view.moving)focus(u);
    else clearSelection();
  };
  document.addEventListener('keydown',e=>{
    if(!state||screen||e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.composedPath().some(n=>n.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)||n.id==='arcade-chat'))return;
    const key=e.key.toLowerCase();
    if(![' ','escape','f','q','1','2','3','4'].includes(key))return;
    e.preventDefault();unlock();
    if(key===' ')paused();
    else if(key==='escape')clearSelection();
    else if(key==='f')$('flash').click();
    else if(key==='q'){if(state.phase==='running')$('focus').click()}
    else pick(Number(key)-1);
  });
  function frame(now){
    if(!state)return;
    animation=requestAnimationFrame(frame);
    if(screen)return;
    // In planning, only waves and the lighthouse are moving. Avoid redrawing at high display rates.
    if(state.phase==='ready'&&!state.effects.length&&now-last<32)return;
    const delta=Math.max(0,Math.min(.12,(now-last)/1000));last=now;clock+=delta;
    const s=state,running=s.phase==='running',before=s.hp,fx=s.effects.length;
    if(!running&&!s.effects.length)tick=0;
    else {
      const rate=view.aim ? .25 : chargingId?1:speed;
      tick+=delta*rate;
      while(tick>=1/60){
        tick-=1/60;
        B.step(s,1/60);
        if(running&&s.phase!=='running'){waveChanged();return}
      }
    }
    const warning=s.units.find(u=>u.charge>0);
    if((warning?.id||0)!==chargingId){
      chargingId=warning?.id||0;
      $('speed').textContent=chargingId?'1×':speed+'×';
      $('speed').disabled=!!chargingId||view.aim;
      if(warning){
        tone([392,494,659],.06,.24,'triangle');
        notify(B.foes[warning.type].name+'蓄力 · 灯镜可打断',1600);
      }
      hud();
    }
    if(s.hp<before)tone([190,125],.06,.24,'triangle');
    else if(s.effects.length>fx&&now-lastShot>115){tone([330+s.effects.length%5*40],.017,.083,'triangle');lastShot=now}
    if(now>messageUntil)$('message').hidden=true;
    if(running&&now-lastSave>2500)persist();
    if(running&&Math.floor(clock*12)!==Math.floor((clock-delta)*12))hud();
    draw();
  }
  soundLabel();showMenu();
})();
