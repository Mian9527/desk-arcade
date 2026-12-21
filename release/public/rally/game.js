'use strict';
(()=>{
  const E=window.Rally, P=window.Painter, $=s=>document.getElementById(s);
  const view=new P.View($('road'));
  const keys=new Set(),touches=new Map(),queued=new Set();
  const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',Space:'drift',ShiftLeft:'boost',ShiftRight:'boost'};
  const pad=n=>String(n).padStart(2,'0');
  function time(s){
    const n=Math.floor(s*100+1e-6);
    return pad(Math.floor(n/6000))+':'+pad(Math.floor(n/100)%60)+'.'+pad(n%100);
  }
  function warn(msg){$('warning').textContent=msg;$('warning').hidden=false}
  function get(k){
    try{return localStorage.getItem('rally-'+k)}
    catch{warn('存储不可用，进度仅在本页保留');return null}
  }
  function set(k,v){
    try{localStorage.setItem('rally-'+k,v)}
    catch{warn('保存失败，本次变更仅在本页保留')}
  }
  const raw=get('cup'),saved=E.restore(raw);
  if(raw&&!saved)warn('锦标赛存档损坏，已忽略');
  let setup=E.defaults(),selected=0,sound=get('sound')!=='off';
  try{
    const a=JSON.parse(get('setup'));
    if(E.validSetup(a))setup={tyre:a.tyre,gear:a.gear,assist:a.assist};
  }catch{}
  globalThis.window?.ArcadeSolo?.track?.('sport',()=>r&&({stage:season?.stage,time:r.tick/60,lap:r.cars[0].lap,speed:r.cars[0].v,done:r.done}));
  let season=saved?.season||null,run=saved?.run||null;
  const pb=E.tracks.map(t=>E.record(get('best-'+t.id),t.id));
  let state='home',r=null,cruise=false,last=0,accum=0,back=null,armed=false;
  let ctx,motor,volume,tyreVolume,splitTimes=[],splitText='',splitTick=0;
  function prepareSplits(){
    splitTick=0;splitText='';
    const trace=!r.season&&pb[r.id]?.trace;
    splitTimes=E.tracks[r.id].gates.map(g=>{
      if(!trace)return 0;
      const i=trace.findIndex(a=>a[0]>=g.s);
      if(i<1)return 0;
      const s0=trace[i-1][0],s1=trace[i][0];
      return (i+(g.s-s0)/(s1-s0))*.1;
    });
  }
  function showSplit(p){
    const best=splitTimes[p.gate-1];
    if(!best)return;
    const delta=r.tick/60-best;
    splitText=(delta>0?'落后影子 ':'领先影子 ')+Math.abs(delta).toFixed(1)+' 秒';
    splitTick=r.tick+135;
  }
  function unlock(){
    if(!sound)return;
    try{
      if(!ctx){
        ctx=new AudioContext();volume=ctx.createGain();volume.gain.value=0;
        motor=ctx.createOscillator();motor.type='triangle';motor.frequency.value=52;
        motor.connect(volume);volume.connect(ctx.destination);motor.start();
        // Loop filtered noise under the engine only when the tyres slide.
        const buffer=ctx.createBuffer(1,ctx.sampleRate/2,ctx.sampleRate);
        const samples=buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
        const tyreNoise=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
        tyreNoise.buffer=buffer;tyreNoise.loop=true;
        filter.type='bandpass';filter.frequency.value=1260;filter.Q.value=.8;
        tyreVolume=ctx.createGain();tyreVolume.gain.value=0;
        tyreNoise.connect(filter);filter.connect(tyreVolume);tyreVolume.connect(ctx.destination);
        tyreNoise.start();
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{sound=false;audioLabel()}
  }
  function tone(f,d=.1,end=f){
    if(!ctx||!sound)return;
    const a=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type='sine';o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,a+d);
    g.gain.setValueAtTime(.065,a);g.gain.exponentialRampToValueAtTime(.0001,a+d);
    o.connect(g);g.connect(ctx.destination);o.start();o.stop(a+d);
  }
  function audioLabel(){
    $('audio').textContent='音效 '+(sound?'开':'关');
    $('audio').setAttribute('aria-pressed',String(sound));
  }
  function silence(){
    if(volume)volume.gain.setTargetAtTime(0,ctx.currentTime,.025);
    if(tyreVolume)tyreVolume.gain.setTargetAtTime(0,ctx.currentTime,.025);
  }
  $('audio').onclick=()=>{
    sound=!sound;unlock();audioLabel();set('sound',sound?'on':'off');
    if(sound)tone(410,.13,660);else silence();
  };
  function clear(){
    keys.clear();touches.clear();queued.clear();cruise=false;
    for(const b of document.querySelectorAll('#controls .held'))b.classList.remove('held');
  }
  function active(on){
    window.ArcadeSolo?.active(on);
    if(!on){silence();clear()}
  }
  function save(){
    if(season)set('cup',E.save(season,run));
  }
  function refresh(){
    const t=E.tracks[selected];
    $('number').textContent='线路 '+pad(selected+1)+' / 04';
    $('name').textContent=t.name;
    $('facts').textContent=t.road+'　·　'+t.weather+'　·　'+(t.L/3000).toFixed(2)+' 公里';
    $('record').textContent='金牌 '+time(t.goal)+'　 /　个人最佳 '+(pb[selected]?time(pb[selected].time):'暂无');
    $('garage').textContent='车辆调校　│　'+E.tyres[setup.tyre]+'胎　'+E.gears[setup.gear]+'　'+(setup.assist?'辅助驾驶':'手动驾驶');
    $('cup').textContent=!season?'四站锦标赛':season.stage===4?'锦标赛总榜':'继续锦标赛';
    const a=$('preview'),c=a.getContext('2d');c.clearRect(0,0,a.width,a.height);c.save();c.scale(2,2);
    P.map(c,t,132,92,null,true);c.restore();
  }
  function screen(playing){
    $('home').hidden=$('help').hidden=$('hall').hidden=playing;
    $('road').hidden=$('race').hidden=$('pause').hidden=!playing;
    $('rally').classList.toggle('running',playing);
    $('rally').scrollTop=0;
  }
  function close(){
    $('veil').hidden=true;back=null;
    for(const id of ['home','race','tools','hall'])$(id).inert=false;
    document.activeElement?.blur?.();
  }
  function home(){
    state='home';active(false);r=null;close();screen(false);refresh();
  }
  function panel(tag,title,html,buttons,onback){
    active(false);back=onback;
    $('veil').hidden=false;
    for(const id of ['home','race','tools','hall'])$(id).inert=true;
    const sheet=$('sheet');
    sheet.innerHTML='<small>'+tag+'</small><h2 id="heading">'+title+'</h2>'+html+'<footer></footer>';
    for(const [label,fn,kind] of buttons){
      const b=document.createElement('button');b.textContent=label;b.className=kind||'';
      b.onclick=()=>{unlock();tone(410,.065,530);fn()};sheet.querySelector('footer').append(b);
    }
    sheet.scrollTop=0;sheet.focus({preventScroll:true});
  }
  function guide(returnTo){
    panel('驾驶学校　/　操作与赛制','跑完靠辅助，抢位看时机',`
      <p><strong>↑ / W 给油，↓ / S 刹车或倒车，← → / A D 转向。</strong>辅助驾驶会跟线减速。按 T 自动给油，踩刹车取消。手机可同时按多个按钮。</p>
      <h3>01　入弯按住，绿灯松开</h3>
      <p>车速超过 59 km/h，看到弯前提示再按住空格或漂移键。车尾甩出后，指针进入绿色区域时松开，获得出弯加速和 24 格以上能量。提前松开收益较少，连续按住约 1.9 秒会过热。短暂收油可以帮助转向。</p>
      <p>穿绿门补 26 格。直道点按 Shift 花 40 格开一次涡轮，再次喷射需要松开重按。X 切换下个岔口的路线。橙色近路窄且磨胎，砂石胎占优。按 R 回正停车。</p>
      <h3>02　跟在车后，择机变道</h3>
      <p>贴住前车尾流给油，等蓝色提示变亮，朝空位打方向。拉开横向距离后获得加速，在加速结束前超越该车再补 15 格，同一对手每圈只奖励一次。紧贴同一车道会被压速。林隼爱切弯，赤狐走近路，雪鸮追补能门。</p>
      <h3>03　两圈一站，先看天气</h3>
      <p>四站次圈都会变天。漂移、走近路和蹭路肩消耗轮胎，余量低于 56% 后抓地与极速逐渐下降。首圈按 C 或点击小地图下的按钮切换计划。选择进站会在过线时停 1.5 秒，换上新胎再发车。</p>
      <p>车队目标三选一。精准收漂可减缓磨损，穿门能充满涡轮，尾流超车可延长加速。达标后完赛多得 1 或 2 点维修费。分站前二得 2 点，其余得 1 点。各名次得 10、7、5、3 分。你冲线时，未完赛车手按进度排名。总分相同依次比较分站胜场和车号。</p>
      <p>计时赛只跑一圈，白色影子是本机最佳。锦标赛自动存档。Esc / P 暂停，B 随手记。</p>`,
      [['返回',returnTo,'yellow']],returnTo);
    window.ArcadeSolo?.guide?.('#heading');
  }
  function garage(returnTo){
    const option=(list,name,cur)=>'<div class="line">'+list.map((s,i)=>'<button data-part="'+name+'" data-id="'+i+'" class="'+(i===cur?'chosen':'')+'">'+s+'</button>').join('')+'</div>';
    panel('维修区　/　下次发车生效','车辆调校',
      '<h3>轮胎</h3>'+option(E.tyres,'tyre',setup.tyre)+'<p>公路胎适合干燥柏油，砂石胎擅长林道与近路，雨雪胎在湿地和冻土抓地更牢。</p>'+
      '<h3>变速箱</h3>'+option(E.gears,'gear',setup.gear)+'<p>均衡兼顾起步和极速，短齿加速快，适合多弯路段。长齿极速高，起步慢。</p>'+
      '<h3>转向与入弯减速</h3>'+option(['辅助驾驶','手动驾驶'],'assist',+!setup.assist)+
      '<p>辅助驾驶会主动修正方向，仍可手动抢门。手动驾驶取消自动跟线和入弯限速，需自行控速转向。</p>',
      [['完成调校',returnTo,'yellow']],returnTo);
    for(const b of $('sheet').querySelectorAll('[data-part]'))b.onclick=()=>{
      const {part,id}=b.dataset;
      setup[part]=part==='assist'?!Number(id):Number(id);set('setup',JSON.stringify(setup));
      const pos=$('sheet').scrollTop;garage(returnTo);$('sheet').scrollTop=pos;
    };
  }
  function board(){
    return E.standings(season).map((i,n)=>'<div class="row '+(!i?'you':'')+'"><b>'+pad(n+1)+'　'+E.drivers[i]+'</b><span>'+season.wins[i]+' 胜　'+season.points[i]+' 分</span></div>').join('');
  }
  function newCup(){
    season=E.cup();run=null;save();paddock();
  }
  const plans=['不停站','换公路胎','换砂石胎','换雨雪胎'];
  function paddock(){
    state='cup';screen(false);refresh();
    if(!season)return newCup();
    if(run)return start(run);
    if(season.stage===4){
      const rank=E.standings(season).indexOf(0)+1;
      return panel('四站锦标赛　/　最终排名',rank===1?'总冠军 · 峡湾之王':'总成绩 · 第 '+rank+' 名',
        board()+'<p>分站名次　'+season.history.join('　/　')+'</p>',
        [['新一届锦标赛',newCup,'yellow'],['主菜单',home]],home);
    }
    const t=E.tracks[season.stage],benefit=['抓地','动力','涡轮'];
    const items=benefit.map((s,i)=>'<button data-tune="'+i+'" '+(season.cash<2||season.parts[i]>=2?'disabled':'')+'>'+s+' '+season.parts[i]+'/2</button>').join('');
    const pick=(name,items,cur)=>'<div class="line">'+items.map((label,i)=>
      '<button data-'+name+'="'+i+'" aria-pressed="'+(i===cur)+'" class="'+(i===cur?'chosen':'')+'">'+label+'</button>').join('')+'</div>';
    const jobs=E.contracts.map(job=>job.name+' ×'+job.need),job=E.contracts[season.job];
    const forecast=[
      '次圈降雨。可以先用公路胎抢位，再换雨雪胎。也可全程用雨雪胎，省下进站时间。',
      '浓雾影响视野。砂石胎适合连续两圈走近路，频繁漂移则要留意磨损。',
      '次圈雨停。公路胎跑干地快，若继续走近路，可考虑保留雨雪胎。',
      '雪越来越大。雨雪胎能稳住弯速，连续冲刺会让第二圈的抓地力下降。'
    ][t.id];
    panel('四站锦标赛　/　第 '+(1+season.stage)+' 站 · 两圈',t.name,
      '<div class="brief"><canvas id="routeplan" width="244" height="162" aria-label="本轮路线与砂石近路"></canvas><div><strong>'+
        t.road+'　'+t.weather+' → '+E.forecasts[t.id]+'</strong><p>'+forecast+'</p></div></div>'+
      '<div class="strategy"><div><h3>起步配置</h3><p>'+E.tyres[setup.tyre]+'胎　·　'+E.gears[setup.gear]+'　·　'+(setup.assist?'辅助驾驶':'手动驾驶')+'</p>'+
      '<h3>首圈过线　/　换胎停 1.5 秒</h3>'+pick('plan',plans,season.service+1)+
      '<p>首圈可按 C 改计划。胎量低于 56% 开始掉速。</p>'+
      '<h3>车队目标　/　选一项</h3>'+pick('job',jobs,season.job)+
      '<p>达成后'+job.reward+'，完赛多得 <strong>'+job.cash+' 点维修费</strong>。</p></div>'+
      '<div><h3>维修费 '+season.cash+' 点　/　升级花 2 点</h3><div class="line">'+items+'</div>'+
      '<p>点击即升级，本届有效。抓地提高弯速，动力增强加速和极速，涡轮提升漂移充能和喷射时长。</p>'+
      '<h3>积分榜　/　10、7、5、3 分</h3>'+board()+'</div></div>',
      [['分站发车',()=>start(E.race(t.id,setup,season)),'yellow'],['车辆调校',()=>garage(paddock)],['驾驶指南',()=>guide(paddock)],['主菜单',home]],home);
    const map=$('sheet').querySelector('#routeplan').getContext('2d');
    map.scale(2,2);P.map(map,t,122,81,null,true);
    for(const b of $('sheet').querySelectorAll('[data-plan],[data-job],[data-tune]'))b.onclick=()=>{
      const pos=$('sheet').scrollTop;
      if(b.dataset.plan!==undefined)season.service=Number(b.dataset.plan)-1;
      else if(b.dataset.job!==undefined)season.job=Number(b.dataset.job);
      else if(!E.tune(season,+b.dataset.tune))return;
      save();tone(340,.11,620);paddock();$('sheet').scrollTop=pos;
    };
  }
  function stats(p){
    return '<div class="stats"><div>精准收漂<b>'+p.perfects+'</b></div><div>穿补能门<b>'+p.hits+'</b></div>'+
      (r.season?'<div>尾流超车<b>'+p.passes+'</b></div>':'')+'</div>';
  }
  function result(){
    state='finish';active(false);
    const p=r.cars[0],t=E.tracks[r.id];
    if(r.season){
      run=null;save();
      const rows=E.positions(r).map((a,i)=>'<div class="row '+(a.i?'':'you')+'"><b>'+pad(i+1)+'　'+E.drivers[a.i]+'</b><span>'+(a.time?time(a.time):Math.floor((a.lap+a.s/t.L)*50)+'%')+'　+'+[10,7,5,3][i]+' 分</span></div>').join('');
      panel('锦标赛第 '+season.stage+' 站　/　'+t.name,r.rank===1?'分站冠军':'分站第 '+r.rank+' 名',
        rows+stats(p)+'<p class="badge">'+E.challenge(p).name+(p.paid?'达标 · 额外 +'+E.challenge(p).cash:'未达标')+'　/　共得维修费 '+E.earnings(r)+' 点</p>'+
        '<p>首圈 '+time(p.split-p.lapTime)+'　·　次圈 '+time(p.lapTime)+'　·　'+plans[p.service+1]+'　·　总分 '+season.points[0]+'</p>',
        [[season.stage===4?'查看总榜':'下一站',paddock,'yellow'],['主菜单',home]],home);
    }else{
      const old=pb[r.id],best=!old||p.time<old.time;
      if(best){
        pb[r.id]={time:p.time,trace:p.time<=240?r.trace:[]};
        set('best-'+r.id,JSON.stringify(pb[r.id]));
      }
      const gold=p.time<=t.goal;
      panel('单圈计时赛　/　'+t.name,gold?'金牌达成':'完赛 · 挑战未达标',
        '<h2>'+time(p.time)+'</h2>'+stats(p)+'<p class="badge">'+(best?'个人新纪录':'最佳 '+time(old.time))+'　·　金牌 '+time(t.goal)+'</p><p>'+(gold?'下次追逐自己的白色影子。':t.tip+' 弯前按住空格，亮绿松手，直道点按 Shift。')+'</p>',
        [['再跑一圈',quick,'yellow'],['调校再战',()=>garage(quick)],['主菜单',home]],home);
    }
    tone(380,.53,r.season?r.rank===1?900:540:p.time<=t.goal?960:560);
  }
  function launch(){
    close();state='play';armed=false;last=performance.now();accum=0;
    active(true);draw();
  }
  function start(race){
    unlock();clear();r=race;prepareSplits();view.reset();screen(true);
    if(r.season){run=r;save()}
    launch();
  }
  function quick(){start(E.race(selected,setup))}
  function pauseMenu(){
    state='pause';if(r.season)save();
    panel(r.season?'锦标赛　/　保留当前进度':'单圈计时赛','已暂停',
      '<p>'+E.tracks[r.id].name+'　·　'+time(r.tick/60)+'　·　'+E.tyres[r.cars[0].tyre]+'胎</p><p>继续后按油门恢复。按 R 可在原路段回正停车。</p>',
      [['继续比赛',launch,'yellow'],['驾驶指南',()=>guide(pauseMenu)],['重新发车',()=>start(E.race(r.id,{...r.cars[0],tyre:r.cars[0].gridTyre},r.season))],[r.season?'保存并返回':'主菜单',home]],launch);
  }
  function pause(){if(state==='play')pauseMenu()}
  function toggleCut(){
    const p=r.cars[0],t=E.tracks[r.id];
    if(p.s<t.start||p.s>=t.end&&p.lap+1<r.laps){p.take=!p.take;tone(p.take?680:350);hud()}
  }
  function plan(){
    if(state!=='play')return;
    if(E.changePlan(r,(r.cars[0].service+2)%4-1)){
      save();tone(555,.1,720);hud();
    }
  }
  function auto(){cruise=!cruise;unlock();armed=true;hud()}
  $('help').onclick=()=>guide(home);
  $('garage').onclick=()=>garage(home);
  $('prev').onclick=()=>{selected=(selected+3)%4;refresh()};
  $('next').onclick=()=>{selected=(selected+1)%4;refresh()};
  $('quick').onclick=quick;$('cup').onclick=paddock;$('pause').onclick=pause;
  $('service').onclick=plan;$('cut').onclick=toggleCut;$('cruise').onclick=auto;
  function blocked(e){
    return e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.target.closest?.('input,select,textarea,[contenteditable],#arcade-chat,dialog')||document.querySelector('dialog[open]');
  }
  function press(action){
    unlock();
    if(action==='boost'||action==='drift')queued.add(action);
    if(action==='brake')cruise=false;
    if(action==='gas'||action==='brake')armed=true;
  }
  window.addEventListener('keydown',e=>{
    if(blocked(e)||e.code==='KeyB')return;
    if(state!=='play'){
      if(e.code==='Escape'&&back&&!e.repeat){e.preventDefault();back()}
      return;
    }
    const action=bindings[e.code];
    if(action){
      e.preventDefault();if(!e.repeat){keys.add(e.code);press(action)}
    }else if(!e.repeat){
      if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();pause()}
      if(e.code==='KeyR')E.reset(r);
      if(e.code==='KeyX')toggleCut();
      if(e.code==='KeyC')plan();
      if(e.code==='KeyT')auto();
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  for(const b of document.querySelectorAll('#controls [data-key]')){
    b.addEventListener('pointerdown',e=>{
      if(state!=='play'||e.button!==0)return;
      e.preventDefault();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.key);
      b.classList.add('held');press(b.dataset.key);
    });
    const up=e=>{
      touches.delete(e.pointerId);if(![...touches.values()].includes(b.dataset.key))b.classList.remove('held');
    };
    for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,up);
    b.oncontextmenu=e=>e.preventDefault();
  }
  for(const type of ['arcade-pause','blur','pagehide'])window.addEventListener(type,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function drivingCue(p,t){
    if(!armed)return ['按住 ↑ 或油门'+(r.tick?'继续':'发车'),'start'];
    if(p.pit)return ['换装'+E.tyres[p.service]+'胎 · '+(p.pit/60).toFixed(1)+' 秒','pit'];
    if(p.hot)return ['胎温过高 · 松开漂移','warn'];
    if(p.edge)return ['路肩减速 · 回到路面','warn'];
    if(p.window)return ['现在松开漂移！','release'];
    if(p.skid&&E.corner(t,p).dist< -52)return ['已过弯心 · 松开漂移','warn'];
    if(p.skid)return ['稳住漂移 · 等绿灯','hold'];
    if(p.kick>.45)return ['精准收漂 · 出弯加速','release'];
    const q=E.corner(t,p);
    if(E.canSlide(p,q)&&!p.driftHeld&&q.dist>34)return [(q.dir>0?'右':'左')+'弯 · 按住漂移','hold'];
    if(p.passFlash)return [p.draftPass?'尾流超车 +15':'超越 '+E.drivers[p.lastPass],'pass'];
    if(p.prize)return [E.challenge(p).reward,'release'];
    if(p.driftHeld&&p.heat>.52)return ['松开漂移 · 降温','warn'];
    if(p.flash)return ['穿门 +26','release'];
    if(p.boost)return ['涡轮喷射','pass'];
    if(p.v<0)return ['倒车','warn'];
    if(p.lap&&r.tick/60-p.split<2.4)return ['第 2 圈 · '+E.weather(r),''];
    return [p.v?'':'按油门前进',''];
  }
  function raceHud(p){
    const s=$('service');
    s.hidden=!r.season;
    $('tyre').hidden=!r.season;
    if(!r.season){$('mission').textContent='';$('duel').textContent='';return}
    const job=E.challenge(p);
    $('mission').textContent=p.prize?'目标达成 · 维修费 +'+job.cash:job.name+' '+job.count+'/'+job.need+(p.paid?' ✓':'');
    $('mission').classList.toggle('paid',p.paid);
    $('tyre').textContent=E.tyres[p.tyre]+'胎　余量 '+Math.ceil(100*(1-p.wear))+'%';
    $('tyre').classList.toggle('worn',p.wear>.44);
    s.disabled=!!p.lap;
    s.textContent=p.lap?(p.pit?'维修中':'末圈 · '+E.tyres[p.tyre]+'胎'):'C · '+plans[p.service+1];
    s.classList.toggle('chosen',!p.lap&&p.service>=0);
    const side=p.side<0?'← 左侧':'右侧 →';
    $('duel').textContent=p.wake?'尾流加速 · '+E.drivers[p.target]:
      p.draft>=.62?'拉出超车　'+side:
      p.draft>0?'尾流 '+Math.floor(100*p.draft/.62)+'%':p.block?'同线受阻 · 变道':'';
  }
  function hud(){
    const p=r.cars[0],t=E.tracks[r.id],b=E.bend(t,p);
    const cut=t.inside(p.s),on=cut?p.cut:p.take;
    $('lap').textContent=t.name+'　'+Math.min(r.laps,1+p.lap)+' / '+r.laps;
    $('clock').textContent=time(r.tick/60);
    $('goal').textContent=r.season?'排名 '+(E.positions(r).indexOf(p)+1)+' / 4　'+E.weather(r):r.tick<splitTick?splitText:'金牌 '+time(t.goal);
    const order=r.season?E.positions(r).map(c=>c.i).join(''):'';
    if(!r.season)$('place').textContent=E.weather(r)+'　'+Math.floor(p.s/t.L*100)+'%';
    else if($('place').dataset.order!==order){
      $('place').innerHTML=[...order].map(i=>'<b class="car'+i+'">'+E.drivers[i]+'</b>').join(' · ');
    }
    $('place').dataset.order=order;
    const next=t.gates[p.gate],lane=next&&next.s-p.s<240?(next.off>0?'右门':'左门'):'';
    const sign=Math.abs(b.far)<.29?'↑ 直行':(b.far>0?'↱ 右':'↰ 左')+(Math.abs(b.far)>.85?'急弯':'弯');
    $('turn').textContent=sign+'　'+(lane||(!cut&&p.s<t.start&&t.start-p.s<300?'X 选线':cut?on?'砂石近路':'主路':E.weather(r)));
    $('cut').classList.toggle('chosen',on);$('cut').disabled=cut||p.s>=t.end&&p.lap+1>=r.laps;
    $('cut').textContent=p.s>=t.end&&p.lap+1>=r.laps?'已过岔路':(cut?'':p.s>=t.end?'下圈 ':'X ')+(on?'已选近路':'近路');
    $('cruise').textContent=cruise?'取消定速':'定速 T';
    $('cruise').classList.toggle('chosen',cruise);
    $('speed').textContent=Math.round(Math.abs(p.v)*1.2);
    $('assist').textContent=p.assist?'辅助':'手动';
    $('charge').textContent='涡轮 '+Math.floor(p.charge);
    $('turbo').value=p.charge;$('heat').value=p.heat;
    $('controls').classList.toggle('ready',p.charge>=40&&!p.boost);
    raceHud(p);
    const [msg,kind]=drivingCue(p,t);
    $('signal').textContent=msg;$('signal').className=kind;
    $('drift').textContent=p.window?'松开':'漂移';
    $('drift').classList.toggle('green',p.window);
  }
  function draw(){
    view.draw(r,!r.season&&pb[r.id]?.trace);
    const m=$('map'),c=m.getContext('2d');c.clearRect(0,0,m.width,m.height);c.save();c.scale(2,2);
    P.map(c,E.tracks[r.id],194,142,r);c.restore();hud();
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(state!=='play')return;
    if(!armed){last=now;return}
    accum+=Math.min(.12,Math.max(0,(now-last)/1000));last=now;
    if(accum<E.dt)return;
    const held=new Set([...keys].map(k=>bindings[k]).concat([...touches.values()], [...queued]));
    queued.clear();
    const input={steer:+held.has('right')-Number(held.has('left')),gas:cruise||held.has('gas'),drift:held.has('drift'),boost:held.has('boost'),brake:held.has('brake')};
    const p=r.cars[0];
    while(accum>=E.dt&&!r.done){
      const flash=p.flash,boost=p.boost,lap=p.lap,gate=p.gate;
      const green=p.window,kick=p.kick,wake=p.wake,pass=p.passFlash;
      E.step(r,input);accum-=E.dt;
      if(p.gate>gate)showSplit(p);
      if(!green&&p.window)tone(790,.095,1010);
      if(p.kick>kick)tone(560,.18,1210);
      if(p.wake>wake)tone(260,.22,660);
      if(p.passFlash>pass)tone(800,.18,1220);
      if(p.flash>flash)tone(590,.18,1030);
      if(p.boost>boost)tone(170,.31,780);
      if(lap!==p.lap)tone(590,.28,880);
      if(r.season&&!r.done&&(r.tick%120===0||lap!==p.lap))save();
    }
    if(ctx&&sound){
      motor.frequency.setTargetAtTime(54+(Math.abs(p.v)%46)*1.6+Math.abs(p.v)*.6,ctx.currentTime,.05);
      volume.gain.setTargetAtTime(p.pit?.01:p.boost||p.kick?.065:p.skid?.05:.029,ctx.currentTime,.06);
      tyreVolume?.gain.setTargetAtTime(p.skid?.095:p.edge?.054:p.wake?.032:0,ctx.currentTime,.045);
    }
    draw();
    if(r.done)result();
  }
  window.addEventListener('resize',()=>{if(state==='play')draw()});
  audioLabel();home();requestAnimationFrame(frame);
})();
