'use strict';
(() => {
  const $=id=>document.getElementById(id), E=window.Angler, Lake=window.Lake;
  const storage='angler.satchel.v1';
  const paint=Lake.create($('lake'));
  const panel=$('panel'),act=$('act');
  globalThis.window?.ArcadeSolo?.track?.('sport',()=>s);
  let p=E.blank(),s=null,modal='',holding=false,keyHeld=false,pointer=null,ctx,clock=0,last=0,saveTime=0,frame=0;
  let nextClick=0,sampled=0;
  const label=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
  try{p=E.load(localStorage.getItem(storage))}catch{$('warning').hidden=false}
  function save(){
    if(s?.mode==='season')p.season=s.phase==='over'?null:s;
    try{localStorage.setItem(storage,JSON.stringify(p))}catch{$('warning').hidden=false}
  }
  function sound(notes){
    if(!p.sound||!window.AudioContext)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      notes.forEach((f,i)=>{
        const t=ctx.currentTime+i*.095;
        const osc=ctx.createOscillator(), gain=ctx.createGain();
        osc.type=i%2?'triangle':'sine';osc.frequency.value=f;
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(.095,t+.013);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.38);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);osc.stop(t+.4);
      });
    }catch{}
  }
  function syncSound(){
    document.querySelectorAll('[data-do="sound"]').forEach(el=>{
      el.textContent='音效'+(p.sound?'开':'关');
      el.setAttribute('aria-pressed',String(p.sound));
    });
  }
  // A short, lightly pitched ratchet tied to actual line motion. No audio
  // loops survive a pause, and the bell is reserved for a clean turn.
  function ratchet(){
    if(!ctx||!p.sound||ctx.state!=='running'||clock<nextClick||s.spool<.36)return;
    const tight=s.tension>76,fast=s.energy<=0;
    nextClick=clock+(tight?.15:fast?.088:.126);
    try{
      const t=ctx.currentTime,osc=ctx.createOscillator(),g=ctx.createGain();
      osc.type='triangle';
      osc.frequency.setValueAtTime(350+s.tension*5+(fast?125:0),t);
      osc.frequency.exponentialRampToValueAtTime(120,t+.032);
      g.gain.setValueAtTime(.027*s.spool,t);
      g.gain.exponentialRampToValueAtTime(.0001,t+.052);
      osc.connect(g).connect(ctx.destination);osc.start(t);osc.stop(t+.055);
    }catch{}
  }
  function active(){
    $('game').inert=!!modal;
    const playing=!!s&&!modal&&!['result','over'].includes(s.phase)&&!document.hidden;
    window.ArcadeSolo?.active(playing);
    last=sampled=performance.now();
    if(!playing){release();cancelAnimationFrame(frame);frame=0}
    else if(!frame)frame=requestAnimationFrame(draw);
  }
  function home(){
    save();s=null;modal='';panel.close();
    $('home').hidden=false;$('game').hidden=true;
    $('seasonlabel').textContent=p.season?'续钓赛季':'竞钓赛季';
    $('seasonnote').textContent=p.season?'第 '+(p.season.round+1)+' 竿 · '+p.season.score+' 分':'十二竿 · 三地巡游';
    $('album').textContent='鱼种图鉴　'+p.records.filter(Boolean).length+'/'+E.fish.length;
    syncSound();active();
  }
  function start(mode,resume=false,rule=0){
    s=resume?p.season:E.start(mode,Date.now(),p);
    if(!resume&&mode==='season')E.change(s,'rule',rule);
    modal='';panel.close();
    $('game').hidden=false;$('home').hidden=true;
    clock=0;nextClick=0;saveTime=0;save();sound([392,587,784]);render();
  }
  const btn=(id,label,main=false)=>'<button data-do="'+id+'"'+(main?' class="primary"':'')+'>'+label+'</button>';
  const choice=(id,title,info,current=false,disabled=false)=>'<button class="choice'+(current?' current':'')+'" data-do="'+id+'"'+(disabled?' disabled':'')+'>'+title+'<small>'+info+'</small></button>';
  const art=id=>'<canvas data-fish="'+id+'" width="300" height="142" aria-label="'+E.fish[id].name+'"></canvas>';
  const actions=html=>'<div class="actions">'+html+'</div>';
  const date=(s,i)=>{const w=E.weather(s,i);return E.times[w.time]+' · '+E.skies[w.sky]};
  const name=id=>(E.fish[id].king?'王 · ':E.fish[id].rare?'珍 · ':'')+E.fish[id].name;
  const sealCount=mask=>E.depths.filter((_,i)=>mask&(1<<i)).length;
  const likes=f=>E.baits[f.bait]+' / '+E.depths[f.depth];
  const count=s=>'第 '+(s.round+1)+' / '+E.limit(s)+' 竿';
  function show(id,title,html,back=true,external=false){
    modal=id;
    $('heading').textContent=title;
    $('content').innerHTML=html;
    $('close').hidden=!back;
    for(const el of $('content').querySelectorAll('canvas[data-fish]'))Lake.portrait(el,+el.dataset.fish);
    // solo.js may already have opened its memo or focused the chat field.
    // A second top-layer dialog would cover the memo or steal the caret.
    if(external)panel.open=true;
    else if(!panel.open)panel.showModal();
    panel.scrollTop=0;syncSound();active();
    if(s)save();
  }
  function back(){
    if(['result','over'].includes(modal))return;
    if(modal==='reset'){pause(true);return}
    modal='';panel.close();active();
  }
  function pause(replace=false,external=false){
    if(!s||(!replace&&modal)||['result','over'].includes(s.phase))return;
    show('pause','歇一歇','<p>'+E.sites[s.site]+'　'+count(s)+'　'+s.score+' 分</p><p>'+
      (s.mode==='season'?($('warning').hidden?'赛季已自动保存，继续时从此刻恢复。':'存储受限，离开页面会丢失进度。'):'三竿小钓不存局，回到主菜单将结束这次挑战。')+'</p>'+
      actions(btn('back','继续钓鱼',true)+btn('reset','重开本局')+btn('home','主菜单')),true,external);
  }
  function guide(){
    show('help','一竿入门',`
      <p>三竿小钓在芦花湾累计 <b>170 分</b> 即胜。第一次保持麦粒、浅浮，跟着近岸的银鳞鲫练手。</p>
      <h3 data-manual>① 选鱼，配饵</h3>
      <p>点水面鱼群或用 ← → 切换。按提示点鱼饵（Z）和水深（X）循环选择。普通鱼至少匹配一项，珍稀鱼须两项全对，且落在目标 ±12 米内。</p>
      <h3>② 抛投，等漂没入水</h3>
      <p>点「开始抛投」启动往返标尺，在绿区再点「定点抛出」。偏差超过 12 米将漂到实际落点的鱼群。轻晃是试探，等「沉漂了」出现，立即再点提竿。提前提竿会损失一竿。</p>
      <h3>③ 按住收，松开放</h3>
      <p>提竿后可继续按住。看鱼下方的弧线，白点靠右松手，靠左按住。绿区里耗鱼力，绿区内收线才缩短余线。鱼力耗尽时加速收线。张力顶格或归零超过 0.3 秒会跑鱼，36 秒内收完余线才算钓起。</p>
      <p><b>顺势</b>　出现金色提示时，冲刺、潜底就松开，回头就按住。在绿区保持这个动作约 0.18 秒，多收 5% 至 7% 余线，还能耗掉鱼力。不用连点。当心张力过界，先救线。</p>
      <p>键盘用空格完成每次点击和按住。P / Esc 暂停，B 打开随手记。鼠标、触屏用下方主按钮。</p>
      <h3>竞钓赛季</h3>
      <p>第一竿之前可点左上「累计赛」切换「三溪六尾」。累计赛每尾计分。六尾赛每处钓场只计得分最高的两种鱼，凑齐三处共六种才有奖牌资格，委托额外计分。</p>
      <p>共 4 站，每站 3 竿，累计 1050 / 1450 / 1850 分获铜 / 银 / 金牌，低于铜牌挑战失败。开站先选一项委托，首竿抛出后锁定。每竿可换场，查看预报寻找珍稀鱼。每尾得 1 贝，珍稀得 2 贝，委托另奖分和贝。点「钓具」花贝升级，或免费换缓冲、搏大线组。钓具只在本赛季生效。</p>
      <p>第 4、7、10 竿前各学一项技艺，带到赛季结束。开竿前可在委托里改选。观云换过水情后即锁定。</p>
      <h3>从放流到邀王</h3>
      <p>钓获后选「放流换印」，交回该鱼基础贝，保留得分、纪录和委托。每处钓场浅浮、半水、沉底各放一尾，永久集齐当地三印。点「溪印」花 2 贝邀约该地溪王，不限天气，每处每季仅一竿。半程前连续顺势两次可化解反扑。</p>
      <h3>计分</h3>
      <p>鱼种基础分依次为 24 / 49 / 74 / 99 / 124，溪王 149。体长占比最多加 32，每项匹配加 9，精准加 20，擦边加 10。单尾前三次顺势各加 3 分。偏好天气和时段、精准投饵均提高大鱼机会。</p>`);
  }
  function stamps(mask){
    return '<div class="stamps">'+E.depths.map((d,i)=>'<span class="'+(mask&(1<<i)?'inked':'')+'">'+d+(mask&(1<<i)?' · 已印':' · 待放流')+'</span>').join('')+'</div>';
  }
  const trophyCount=()=>p.records.slice(E.regular).filter(Boolean).length;
  function book(){
    let html='<p>收集 '+p.records.filter(Boolean).length+' / '+E.fish.length+'　·　溪王 '+trophyCount()+' / 3</p>'+
      '<p>珍稀鱼在指定时段和天气同时出现。赛季分层放流集齐三印后，可主动邀约当地溪王。体长纪录和印记跨季保留。</p>';
    E.sites.forEach((site,j)=>{
      html+='<h3>'+site+'</h3>'+stamps(p.marks[j]);
      E.fish.forEach((f,i)=>{
        if(f.site!==j)return;
        html+='<div class="specimen'+(f.king?' royal':'')+'">'+art(i)+'<div><b>'+name(i)+'</b>　'+(p.records[i]?p.records[i]+' 厘米':'未钓获')+
          '<small>'+likes(f)+' · '+(f.king?'邀约 · 偏好':f.rare?'出没':'偏好')+E.times[f.time]+E.skies[f.sky]+' · '+f.min+'–'+f.max+' 厘米</small>'+
          '<small>起手'+E.moves[+f.cycle[0]]+' → '+E.moves[+f.cycle[1]]+' → '+E.moves[+f.cycle[2]]+'</small></div></div>';
      });
    });
    show('book','鱼种图鉴',html);
  }
  function river(){
    let html='<p>每处放流三层鱼可永久解锁溪王。每处每季限邀一次，抛竿扣 2 贝，不限天气。换目标或换场自动取消。</p>'+
      '<p>溪王半程反扑，鱼力恢复 24%、余线增加 15%。提前连续顺势两次即可化解。</p>';
    E.sites.forEach((site,i)=>{
      const id=E.regular+i,f=E.fish[id],here=s.invited&&s.site===i;
      const status=here?'取消邀约':s.hunted&(1<<i)?'本季已邀':s.marks[i]!==7?'尚缺 '+(3-sealCount(s.marks[i]))+' 印':s.coins<2?'还缺 '+(2-s.coins)+' 贝':'邀约 · 2 贝';
      html+='<section class="journal"><h3>'+site+(i===s.site?' · 当前':'')+'</h3>'+stamps(s.marks[i])+
        '<div class="specimen">'+art(id)+'<div><b>'+f.name+'</b>　'+f.min+'–'+f.max+' 厘米<small>'+E.spots[f.depth]+' 米 · '+likes(f)+'</small></div></div>'+
        '<button class="choice'+(here?' current':'')+'" data-do="king'+i+'"'+(E.readyKing(s,i)?'':' disabled')+'>'+status+'</button></section>';
    });
    show('river','三溪寻王 · '+s.coins+' 贝',html);
  }
  function scorecard(){
    return E.standings(s).map((pair,i)=>'<section class="pair"><b>'+E.sites[i]+'</b>'+
      [0,1].map(k=>pair[k]?'<span>'+E.fish[pair[k].id].name+' · '+pair[k].value+'</span>':'<span class="vacant">待补鱼种</span>').join('')+'</section>').join('');
  }
  function league(){
    const locked=s.round>0||!E.stationChoice(s);
    let html='<p>'+(locked?'首竿已抛出，本季赛制锁定。':'首竿抛出后锁定赛制，两种玩法分别记录最佳成绩。')+'</p>';
    if(!locked||!s.rule)html+=choice('rule0','累计赛 · 每尾都计分','十二竿共计 1050 / 1450 / 1850 分获铜 / 银 / 金牌。',!s.rule,locked);
    if(!locked||s.rule)html+=choice('rule1','三溪六尾 · 每处选两种','每处只计最高的两种鱼，系统自动择优。新鱼替换旧鱼只加分差，委托始终计分。集齐六尾且达 700 / 1000 / 1250 分获铜 / 银 / 金牌。',!!s.rule,locked);
    if(s.rule)html+='<h3>入选鱼种 · '+E.standings(s).flat().length+' / 6</h3>'+scorecard();
    html+='<h3>本季学艺</h3>'+knownLessons();
    show('league','赛制与钓况',html);
  }
  function site(){
    const roster=i=>E.sites.map((place,j)=>E.groups(s,j,i).filter(id=>E.fish[id].rare).map(id=>place+' · '+name(id)).join('')).filter(Boolean).join('、');
    let html='<p>'+count(s)+'　'+date(s)+'</p>'+E.sites.map((place,i)=>choice('site'+i,place+(s.site===i?'　当前':''),E.groups(s,i).map(name).join('　'),s.site===i)).join('');
    const canSwap=E.learned(s,2)&&!s.swapped&&!s.invited;
    html+='<h3>后续水情</h3>';
    if(E.learned(s,2))html+='<p>'+(s.swapped?'本站观云已使用。':s.invited?'取消溪王邀约后可换潮。':'点「换到当前」与后续一竿对调水情，每站一次。换潮后观云锁定，注意别错过已接委托。')+'</p>';
    for(let i=s.round+1;i<12;i++)html+='<div class="forecast"><span>第 '+(i+1)+' 竿　'+date(s,i)+
      '<small>'+(roster(i)||'常见鱼群')+'</small></span>'+(canSwap&&s.forecast[i]!==s.forecast[s.round]?btn('swap'+i,'换到当前'):'')+'</div>';
    show('site','择水而钓',html+(s.round===11?'<p>最后一竿</p>':''));
  }
  function jobs(){
    const lock=!E.stationChoice(s);
    let html='<p>本站剩 '+(3-s.round%3)+' 竿。'+(lock?'委托已锁定。':'首竿抛投时锁定选中的委托。')+'</p>';
    E.offers(s).forEach((id,i)=>{
      const j=E.jobs[id],cur=i===s.job;
      html+=choice('job'+i,j[0]+(cur?(s.paid?'　已交付':'　已接 '+s.done+'/'+j[2]):''),j[1]+'　奖励 '+j[3]+' 贝 · '+j[4]+' 分',cur,lock);
    });
    html+='<h3>随身技艺</h3>'+knownLessons();
    if(!lock&&s.round&&!s.swapped)html+=actions(btn('study','改选本站技艺'));
    show('job','本站委托',html);
  }
  function knownLessons(){
    return E.lessons.map(([title,info],k)=>E.learned(s,k)?'<p><b>'+title+'</b>　'+info+'</p>':'').join('')||'<p>第三竿后在溪畔学习第一项技艺。</p>';
  }
  function study(){
    const first=s.round/3*2-2;
    if(!E.stationChoice(s)||first<0||s.swapped)return;
    let html='<p>选一项，带到赛季结束。直接返回默认保留所选，开竿前可点委托改选。</p>';
    for(const i of [first,first+1]){
      const [title,description]=E.lessons[i];
      html+=choice('learn'+i,title+(E.learned(s,i)?' · 已选':''),description,E.learned(s,i));
    }
    show('study',E.stages[s.round/3]+' · 溪畔学艺',html);
  }
  function gear(){
    let html='<p>抛竿前可免费换线组，沿用至再次更换。</p>';
    E.rigs.forEach(([title,info],i)=>{
      html+=choice('rig'+i,title+(s.rig===i?'　使用中':''),info,s.rig===i);
    });
    html+='<h3>升级钓具 · 持有 '+s.coins+' 贝'+(s.invited?'（邀约预留 2 贝）':'')+'</h3><p>普通鱼 +1 贝，珍稀鱼 +2 贝，溪王 +3 贝。钓具本赛季有效。</p>';
    E.gears.forEach(([title,desc],i)=>{
      const max=s.gear[i]===2,cost=E.price(s,i);
      html+=choice('buy'+i,title+'　'+s.gear[i]+'/2　'+(max?'已满级':cost+' 贝升级'),desc,false,max||s.coins-(s.invited?2:0)<cost);
    });
    show('gear','钓具铺',html);
  }
  function result(){
    const f=E.fish[s.id],caught=s.reason===6;
    const tips=[
      f.rare?'珍稀鱼需要饵和水深都匹配，落点也要在目标附近。':'鱼饵和水深都没对上，下次看鱼群偏好。',
      '漂轻晃是鱼在试探。看见「沉漂了」才提竿。',
      '漂没入水后要尽快提竿。羽毛漂能延长咬口。',
      '冲刺时继续收线容易过紧。看到冲刺提示就松开卸力。',
      '鱼回头时张力掉得快，提前按住收线。',
      '绿区内按住才能缩短余线，升级竹节竿会更快。'
    ];
    const coin=(s.released?0:E.shells(f))+ +s.sketch;
    const detail=[E.stylePoints(s)?'顺势 +'+E.stylePoints(s):'',s.sketch?'采风 +12':'',s.quick?'追光 +22':''].filter(Boolean);
    let html='<div class="catch">'+art(s.id)+'<h3>'+name(s.id)+(caught?' · '+s.length+' 厘米':'')+'</h3>'+
      (caught?'<p>'+(s.rule?'鱼值 '+s.gain+' · '+(s.credit?'入选 +'+s.credit+' 分':'未提升名次'):'渔获 +'+s.gain+' 分')+(s.record?'　刷新体长纪录':'')+(s.mode==='season'&&coin?'　+'+coin+' 贝':'')+'</p>':'<p>'+tips[s.reason]+'</p>')+
      (caught&&detail.length?'<small>已含 '+detail.join(' · ')+'</small>':'')+
      (s.elapsed>0?'<div class="castlog"><span>遛鱼 '+s.elapsed.toFixed(1)+' 秒</span><span>绿区 '+Math.round(100*s.steady/s.elapsed)+'%</span><span>顺势 '+s.parries+' 次</span></div>':'')+
      (s.surge?'<p>'+(s.surge===1?'连续顺势，化解反扑':'溪王反扑，'+(caught?'追回余线':'未能追回'))+'</p>':'')+
      '<p>落点 '+s.landing+' 米 · '+['偏离','擦边','精准'][s.quality]+' · 匹配 '+s.match+'/2</p>'+
      (s.bonus?'<b class="money">委托达成　+'+s.bonus+' 分　+'+E.jobs[E.jobId(s)][3]+' 贝</b>':'')+
      '<p>'+count(s)+'　累计 '+s.score+' 分'+(s.rule?'　入选 '+E.standings(s).flat().length+'/6':'')+'</p></div>';
    const end=s.round+1===E.limit(s);
    if(E.canRelease(s))html+='<div class="exchange"><span>'+E.sites[s.site]+' · '+E.depths[f.depth]+'印<br><small>交回基础贝，保留得分与委托</small></span>'+btn('release','放流换印 −'+E.shells(f)+' 贝')+'</div>';
    if(s.released)html+='<div class="exchange"><b>'+E.sites[s.site]+' · 已放流'+(s.marks[s.site]===7?'，溪王已解锁':'')+'</b>'+stamps(s.marks[s.site])+'</div>';
    html+=actions(btn('next',end?'查看结算':s.round%3===2?'下一站':'下一竿',true)+
      (E.canRetry(s)?btn('retry','回竿重钓'):'')+(!end?btn('home','主菜单'):''));
    show('result',s.released?'放归溪流':E.ends[s.reason],html,false);
  }
  function over(){
    const season=s.mode==='season';
    let html='<div class="big">'+E.grade(s)+(season&&s.score<E.thresholds(s)[1][1]&&E.qualified(s)?' · 未获奖牌':'')+'</div><div class="catch"><p>钓起 '+s.count+' 尾 · '+s.score+' 分 · 本机最佳 '+p.best[E.board(s)]+' 分</p>'+
      '<p>顺势 '+s.log.reduce((n,a)=>n+a.parries,0)+' 次'+(season?' · 新印 '+s.log.filter(x=>x.released).length+' 枚 · 钓获溪王 '+s.log.filter(x=>x.reason===6&&E.fish[x.id].king).length+' 尾':'')+'</p></div>'+(s.rule?scorecard():'')+'<div class="list">';
    s.log.forEach((x,i)=>html+='<span>'+(i+1)+'. '+(x.reason===6?E.fish[x.id].name+' '+x.length+' 厘米　+'+x.gain+(x.released?' · 放流':''):E.ends[x.reason])+'</span>');
    html+='</div>'+actions(btn(s.mode,season?'再战赛季':'再钓三竿',true)+btn('home','主菜单'));
    show('over',s.rule?'三溪六尾':season?'竞钓赛季':'三竿小钓',html,false);
  }
  function render(){
    const season=s.mode==='season',ready=s.phase==='ready',f=E.fish[E.groups(s)[s.zone]],fighting=s.phase==='fight';
    $('game').dataset.phase=s.phase;
    $('mode').hidden=season;$('mode').textContent='三竿小钓';
    $('league').hidden=!season;
    $('league').textContent=s.rule?'六尾赛 '+E.standings(s).flat().length+'/6 ›':'累计赛 ›';
    $('round').textContent=(season?E.stages[Math.floor(s.round/3)]+' · ':'')+count(s);
    $('score').textContent=s.score+' / '+E.target(s)+' 分';
    $('day').textContent=E.sites[s.site]+'　'+date(s);
    $('voyage').hidden=!season||!ready;
    if(season){
      const j=E.jobs[E.jobId(s)];
      $('site').textContent=E.learned(s,2)&&!s.swapped?'换场 · 换潮':'换场 · 预报';
      $('job').textContent=j[0]+' '+(s.paid?'已交付':s.done+'/'+j[2]);
      $('gear').textContent='钓具 '+s.coins+' 贝';
      $('river').textContent=s.invited?'取消邀约':E.readyKing(s)?'邀溪王':'溪印 '+sealCount(s.marks[s.site])+'/3';
      $('river').className=s.invited||E.readyKing(s)?'available':'';
      $('day').textContent+='　'+E.rigs[s.rig][0]+'线';
    }
    $('setup').hidden=!ready;
    $('fightstats').hidden=!fighting;
    $('tips').hidden=fighting;
    $('wake').hidden=true;
    $('meter').hidden=ready;
    $('shoals').hidden=!ready;
    $('signal').className='';
    $('signal').textContent='';
    $('track').className='';
    $('shoals').innerHTML=E.groups(s).map((id,i)=>'<button data-do="pick'+i+'" class="'+(i===s.zone?'chosen':'')+'">'+name(id)+' · '+E.spots[i]+' 米</button>').join('');
    [...$('shoals').children].forEach((el,i)=>{
      el.style.left=Lake.points[i][0]*100+'%';el.style.top=Lake.points[i][1]*100+'%';
    });
    const setAct=(a,b)=>act.innerHTML=a+'<small>'+b+'</small>';
    if(ready){
      $('signal').textContent=s.invited?'已邀溪王 · 抛竿扣 2 贝':'点鱼群选目标';
      if(s.rule){
        const threshold=E.cutoff(s,E.groups(s)[s.zone]);
        $('wake').hidden=false;$('wake').textContent=E.sites[s.site]+' · '+(threshold?'超过 '+threshold+' 分可替换':'可补入新鱼种');
      }
      $('zone').textContent=E.zones[s.zone]+' '+E.spots[s.zone]+' 米';
      $('bait').textContent='饵 · '+E.baits[s.bait];
      $('depth').textContent='层 · '+E.depths[s.depth];
      const match=+(s.bait===f.bait)+ +(s.depth===f.depth);
      $('tips').innerHTML='<strong>'+f.name+' 喜 '+likes(f)+'</strong><b>'+(match===2?'匹配 2/2':match===1&&!f.rare?'匹配 1/2':'请调整饵或水层')+'</b>';
      if(s.invited&&match!==2){
        $('signal').textContent='溪王需要饵层全对';
        setAct('配好饵层','再点一次抛投');
      }else setAct('开始抛投','点按 / 空格');
    }else if(s.phase==='cast'){
      setAct('定点抛出','绿区再点一次');
      $('signal').textContent=f.name+'　瞄准 '+E.spots[s.zone]+' 米';
      ticks('6 米','绿色为精准区','78 米');
    }else if(s.phase==='wait'){
      setAct('提竿','等沉漂');
      $('signal').textContent='漂在轻晃，先别提';
      ticks('轻晃','耐心等沉漂','咬口');
    }else if(s.phase==='bite'){
      setAct('立即提竿','点按 / 空格');
      $('signal').textContent='沉漂了！快提竿';
      $('signal').className='hot';ticks('','咬口剩余时间','');
    }else if(s.phase==='fight'){
      setAct('按住收线','松开放线');
      $('day').textContent=name(s.id);
      $('track').className='fight';
    }else{
      paint(s,clock);
      if(s.phase==='result')result();else over();
      return;
    }
    instruments();paint(s,clock);active();
  }
  function ticks(a,b,c){label('lefttick',a);label('middle',b);label('righttick',c)}
  function gauge(n,lo,hi){
    $('needle').style.left=n+'%';$('band').style.left=lo+'%';$('band').style.width=(hi-lo)+'%';
  }
  function instruments(){
    const tips=$('tips');
    if(s.phase==='cast'){
      const target=E.spots[s.zone],rad=E.radius(s),dist=E.distance(s);
      gauge((dist-6)/.72,(target-6-rad)/.72,(target-6+rad)/.72);
      tips.innerHTML='<strong>目标 '+target+' 米　当前 '+dist+' 米</strong><b>绿区 '+(target-rad)+'–'+(target+rad)+' 米</b>';
    }else if(s.phase==='wait'){
      gauge(s.timer/s.delay*100,0,0);
      tips.textContent='落点 '+s.landing+' 米 · 等浮漂完全没入水再提竿';
    }else if(s.phase==='bite'){
      const n=100-100*s.timer/s.window;
      gauge(n,0,n);tips.textContent='鱼咬钩了！点「立即提竿」或按空格';
    }else if(s.phase==='fight'){
      const {move,next,low,high,left,cue,need,action,drag,torque}=E.fightInfo(s),loose=s.tension<low,tight=s.tension>high;
      gauge(s.tension,low,high);
      const warning=tight||loose;
      const opportunity=cue&&(need?s.tension<=high-4:s.tension>=low+4);
      const message=loose?'太松 · 按住收线':tight?'太紧 · 立刻松开':
        opportunity?E.moves[action]+' · '+(need?'按住接线':'松手卸力'):
        s.tension<39?'按住收线':s.tension>63?'松开放线':holding?'收线中 · 留在绿区':'按住收线';
      label('signal',message);
      $('signal').className=warning?'hot':opportunity?'turn':'';
      const note=s.relief>0?'护线结救回 · 已放线':s.rally>0?(s.surge===1?'连续顺势 · 化解反扑':'溪王反扑 · 余线回涨'):
        s.flash>0?'顺势 × '+s.chain+'　收回 '+(4+Math.min(s.chain,3)+(E.learned(s,1)?3:0))+'%':
        s.elapsed<1.1&&s.quick?'追光钩 · 鱼力 −18%':E.fish[s.id].king&&!s.surge?'连续顺势 2 次可化解反扑':'';
      $('wake').hidden=!note;label('wake',note);
      $('linefill').style.transform='scaleX('+s.line/100+')';
      $('energyfill').style.transform='scaleX('+s.energy/100+')';
      label('linevalue',Math.ceil(s.line)+'%');label('energyvalue',Math.ceil(s.energy)+'%');
      label('seconds',Math.ceil(E.timeLimit-s.elapsed)+' 秒');
      $('lead').style.left=Math.min(99,Math.max(1,s.tension+(drag+torque*s.spool)*.2))+'%';
      $('track').className='fight'+(warning?' risk':s.flash>0?' hit':'');
      ticks('松 · 脱钩',s.energy<=0?'鱼已疲劳 · 加速收线':E.moves[move]+' '+Math.max(0,left).toFixed(1)+' 秒 → '+E.moves[next],'紧 · 断线');
    }
  }
  function transition(){
    if(s.phase!=='fight')release();
    if(s.phase==='result'){E.register(p,s);sound(s.reason===6?[523,659,784,1047]:[330,247])}
    else if(s.phase==='bite')sound([880,1175,1319]);
    else if(s.phase==='fight')sound([494,740]);
    else sound([392,523]);
    save();render();
  }
  // Sample a reel change at input time. Applying the new grip retroactively
  // to the whole previous frame would make short pulls depend on refresh rate.
  function windUntil(now){
    if(now<=sampled)return true;
    const dt=Math.min(.1,(now-sampled)/1000);sampled=now;
    const {parries,surge,rescued,energy}=s;
    E.tick(s,dt,holding);
    if(s.phase!=='fight'){transition();return false}
    if(s.surge!==surge)sound(s.surge===1?[660,880,1175]:[392,294,196]);
    else if(!rescued&&s.rescued)sound([262,392]);
    else if(s.parries>parries)sound([587,Math.min(1175,660+98*s.chain)]);
    else if(energy>0&&s.energy===0)sound([440,659]);
    else ratchet();
    return true;
  }
  function draw(now){
    frame=0;
    if(!s||modal||document.hidden)return;
    const dt=Math.min(.1,Math.max(0,(now-last)/1000));
    if(dt<.015){frame=requestAnimationFrame(draw);return}
    clock+=dt;saveTime+=dt;last=now;
    const before=s.phase;
    if(s.phase==='fight'){
      if(!windUntil(now))return;
    }else E.tick(s,dt);
    if(s.phase!==before){transition();return}
    if(s.mode==='season'&&s.phase!=='ready'&&saveTime>=1){save();saveTime=0}
    instruments();paint(s,clock);
    frame=requestAnimationFrame(draw);
  }
  function adjust(key,value){
    if(!E.change(s,key,value))return;
    prepared();
  }
  function prepared(){
    modal='';panel.close();sound([523]);save();render();
  }
  function command(id){
    if(id==='sound'){p.sound=!p.sound;save();syncSound();sound([659,784]);return}
    if(id==='home'){home();return}
    if(id==='help'){guide();return}
    if(id==='book'){book();return}
    if(id==='scores'){
      show('scores','本机纪录','<p>三竿小钓　最高 '+p.best[0]+' 分</p><p>累计赛　最高 '+p.best[1]+' 分</p><p>三溪六尾　集齐后最高 '+p.best[2]+' 分</p><p>收集 '+p.records.filter(Boolean).length+' / '+E.fish.length+' 种，珍稀 '+p.records.filter((v,i)=>v&&E.fish[i].rare&&!E.fish[i].king).length+' / 6 种。</p>'+
        '<h3>三溪寻王 · '+trophyCount()+' / 3</h3>'+E.sites.map((site,i)=>'<p>'+site+' · '+E.fish[E.regular+i].name+'　'+(p.records[E.regular+i]?p.records[E.regular+i]+' 厘米':'待挑战')+'</p>'+stamps(p.marks[i])).join(''));return;
    }
    if(id==='back'){back();return}
    if(id==='short'||id==='season'){start(id,id==='season'&&!!p.season,s?.rule||0);return}
    if(!s)return;
    if(id==='pause'){pause();return}
    if(id==='reset'){
      show('reset','重新开始？','<p>本局分数和钓具将清空，图鉴和本机纪录保留。</p>'+actions(btn('confirm','确认重开',true)+btn('back','取消')));return;
    }
    if(id==='confirm'){start(s.mode,false,s.rule);return}
    if(id==='league'&&s.mode==='season'){league();return}
    if(id==='release'&&E.releaseFish(s)){
      E.register(p,s);sound([659,784,987]);save();result();return;
    }
    if(id==='retry'&&E.retry(s)){prepared();return}
    if(id==='next'&&s.phase==='result'){
      E.action(s);modal='';panel.close();
      const newStation=E.stationChoice(s)&&s.round>0;
      if(newStation)E.learn(s,s.round/3*2-2);
      transition();
      if(newStation)study();
      return;
    }
    if(s.phase!=='ready')return;
    if(['zone','bait','depth'].includes(id)){adjust(id,(s[id]+1)%3);return}
    if(id.startsWith('pick')){adjust('zone',+id.at(-1));return}
    if(s.mode!=='season')return;
    if(id==='site')site();
    else if(id==='job')jobs();
    else if(id==='gear')gear();
    else if(id==='study')study();
    else if(id==='rule0'||id==='rule1')adjust('rule',+id.at(-1));
    else if(id==='river'){
      if(s.invited&&E.invite(s))prepared();else river();
    }
    else if(id.startsWith('king')&&E.invite(s,+id.slice(4)))prepared();
    else if(id.startsWith('swap')&&E.exchange(s,+id.slice(4)))prepared();
    else if(id.startsWith('learn')&&E.learn(s,+id.slice(5)))prepared();
    else if(id.startsWith('site'))adjust('site',+id.at(-1));
    else if(id.startsWith('job'))adjust('job',+id.at(-1));
    else if(id.startsWith('rig'))adjust('rig',+id.at(-1));
    else if(id.startsWith('buy')&&E.buy(s,+id.at(-1))){sound([523,784]);save();render();gear()}
  }
  function press(){
    if(modal||!s)return;
    if(s.phase==='ready'&&s.invited){
      const f=E.fish[E.regular+s.site];
      if(s.bait!==f.bait||s.depth!==f.depth){
        E.change(s,'bait',f.bait);E.change(s,'depth',f.depth);
        prepared();return;
      }
    }
    if(s.phase!=='fight'&&E.action(s))transition();
    if(s.phase==='fight')setReel(true);
  }
  function setReel(on){
    if(on!==holding&&s?.phase==='fight'&&!modal&&!document.hidden&&!windUntil(performance.now()))return;
    holding=on;
    if(holding)act.classList.add('on');else act.classList.remove('on');
  }
  function release(){pointer=null;keyHeld=false;setReel(false)}
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-do]');
    if(!b||b.disabled||modal&&!panel.contains(b))return;
    command(b.dataset.do);
  });
  $('lake').addEventListener('click',e=>{
    if(modal||s?.phase!=='ready')return;
    const box=e.currentTarget.getBoundingClientRect();
    const index=Lake.points.findIndex(([x,y])=>
      Math.abs(e.clientX-box.left-x*box.width)<Math.max(57,box.width*.11)&&
      Math.abs(e.clientY-box.top-y*box.height)<Math.max(22,box.height*.07));
    if(index>=0)adjust('zone',index);
  });
  act.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||modal)return;
    e.preventDefault();act.setPointerCapture(e.pointerId);pointer=e.pointerId;press();
  });
  act.addEventListener('click',e=>{
    if(e.detail!==0||modal||!s)return;
    if(s.phase==='fight')setReel(!holding);
    else press();
  });
  act.addEventListener('contextmenu',e=>e.preventDefault());
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])act.addEventListener(ev,e=>{
    if(e.pointerId!==undefined&&pointer!==e.pointerId)return;
    pointer=null;if(!keyHeld)setReel(false);
  });
  window.addEventListener('keydown',e=>{
    if(modal==='pause'&&e.code==='Escape'&&!e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true]')){
      e.preventDefault();back();return;
    }
    if(!s||modal||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true],dialog'))return;
    if(e.code==='Space'||(e.code==='Enter'&&e.target===act)){
      e.preventDefault();
      if(!e.repeat&&!keyHeld){keyHeld=e.code;press()}
      return;
    }
    if(e.repeat)return;
    if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();pause();return}
    if(s.phase!=='ready')return;
    if(['ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault();adjust('zone',(s.zone+(e.code==='ArrowRight'?1:2))%3);
    }
    if(e.code==='KeyZ')command('bait');
    if(e.code==='KeyX')command('depth');
  });
  window.addEventListener('keyup',e=>{
    if((e.code==='Space'||e.code==='Enter')&&keyHeld===e.code){
      keyHeld=false;if(pointer===null)setReel(false);
    }
  });
  panel.addEventListener('cancel',e=>{e.preventDefault();back()});
  function suspend(){keyHeld=false;release();pause(false,true)}
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
  home();
})();
