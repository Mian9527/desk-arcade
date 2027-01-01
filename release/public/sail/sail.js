'use strict';
(() => {
  const S=Sail,$=id=>document.getElementById(id);
  const view=$('view'),battle=$('battle'),rail=$('rail'),veil=$('veil'),panel=$('panel');
  const action=(key,text,cls='',off=false)=>'<button class="'+cls+'" data-do="'+key+'"'+(off?' disabled':'')+'>'+text+'</button>';
  const directions=['东 →','东南 ↘','南 ↓','西南 ↙','西 ←','西北 ↖','北 ↑','东北 ↗'];
  const weather={'东流':'行船向东漂移','疾风':'航速 +18%','薄雾':'射程上限 245','晴海':'视野良好','星夜':'胜利获星木龙骨'};
  const hulls=[S.hulls,S.crew,S.gear];
  const names=['旗舰 · 长风','僚舰 · 飞燕'];
  globalThis.window?.ArcadeSolo?.track?.('strategy',()=>run);
  let run=null,load=[[0,1,0],[1,0,1]],orders,preview,selected=0,inspect=-1,paths=[];
  let screen='home',popup='',anim=null,last=0,clock=0,ctx,recorded=false;
  let memory={},local=true;
  function read(k){
    try{return local?localStorage.getItem('sail.'+k):memory[k];}
    catch{storageError();return memory[k];}
  }
  function storageError(){
    local=false;$('notice').hidden=false;
    $('notice').textContent='本机存储不可用，本页关闭后新进度将丢失。';
  }
  function write(k,v){
    memory[k]=v;
    if(local)try{localStorage.setItem('sail.'+k,v);}catch{storageError();}
  }
  let sound=read('sound')!=='0';
  function soundText(){$('sound').textContent='音效'+(sound?'开':'关');}
  soundText();
  let saved=S.restore(read('voyage'));
  if(saved?.short||['won','lost'].includes(saved?.phase))saved=null;
  const stat=k=>{const n=Number(read(k));return Number.isSafeInteger(n)&&n>0&&n<100000?n:0;};
  const scores={best:stat('best'),wins:stat('wins'),depth:Math.min(5,stat('depth'))};
  function play(freq,duration=.12,delay=0,volume=.045,kind='sine'){
    if(!sound)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      const t=ctx.currentTime+delay,g=ctx.createGain(),o=ctx.createOscillator();
      o.type=kind;o.frequency.value=freq;
      if(kind==='triangle')o.frequency.exponentialRampToValueAtTime(33,t+duration);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.012);
      g.gain.exponentialRampToValueAtTime(.0001,t+duration);
      o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+duration+.02);
    }catch{}
  }
  function active(){
    const on=!popup&&['route','port','battle'].includes(screen);
    window.ArcadeSolo?.active(on);
    $('stop').hidden=!on;
  }
  function show(id,html=''){
    screen=id;popup='';veil.hidden=true;
    document.body.className=id==='home'?'home':id==='battle'?'fight':'';
    view.hidden=id==='battle';battle.hidden=!view.hidden;view.innerHTML=html;
    active();window.scrollTo(0,0);
  }
  function home(){
    anim=null;run=null;recorded=false;
    show('home','<div class="menu"><div class="seal"></div><div class="kicker">远洋战术志　/　风帆纪</div><h1>群岛舰队</h1>'+
      '<p>风定航迹，双舷齐鸣。两舰共赴风暴。</p>'+
      action('quick','短局演习<small>风铃湾　·　即刻开战 ›</small>','gold')+
      (saved?action('resume','继续远征<small>第 '+saved.stage+' 海域　·　'+({route:'选航线',port:'整备',battle:'第 '+saved.b?.turn+' 轮'})[saved.phase]+' ›</small>'):'')+
      action('build','群岛远征<small>编组舰队　·　五片海域 ›</small>')+
      action('practice','自选演习<small>变换舰型　·　挑战首领 ›</small>')+
      '<p class="records">风铃湾最快 '+(scores.best?scores.best+' 轮':'—')+'　 /　远征最远 '+scores.depth+' 海域　 /　凯旋 '+scores.wins+' 次</p></div>');
  }
  let practice=0;
  function setup(short){
    const columns=load.map((row,i)=>{
      const [h,c,g]=row,[,hp,range,power,speed,desc]=S.hulls[h];
      return '<div><h3>'+names[i]+'</h3>'+row.map((v,j)=>'<p class="fine">'+['舰型','船员','装备'][j]+'</p><div class="choices">'+
        hulls[j].map(([n],k)=>action('load-'+i+'-'+j+'-'+k,n,k===v?'picked':'')).join('')+'</div><small>'+
        (j===0?desc:hulls[j][v][1])+'</small>').join('')+
        '<p class="summary">耐久 '+(hp+(g===1?4:0))+'　火力 '+power+'　射程 '+(range+(g===0?45:0))+'　航速 '+speed+'</p></div>';
    }).join('');
    const pos=window.scrollY,update=screen===(short?'practice':'build');
    show(short?'practice':'build','<div class="paper"><div class="split"><h2>'+(short?'自选演习':'组建远征舰队')+'</h2>'+action('home','返回')+'</div><p>'+
      (short?'单场挑战，可调整两舰搭配。':'连续五战，耐久继承。拾取残图，寻找沉星暗道，最终挑战烬冠号。')+
      '</p><div class="fleet">'+columns+'</div>'+
      (short?'<div class="footer">'+S.maps.map(([n],k)=>action('map-'+k,n,k===practice?'picked':'')).join('')+'</div>':'')+
      '<div class="footer"><span>'+(short?S.types[S.maps[practice][1]]+' · '+S.maps[practice][5]:saved?'开始新航程将替换原远征进度。':'每次正式下令后，自动保存到本机。')+'</span>'+
      action(short?'trial':'sail',short?'开始演习':'启航远征','primary')+'</div></div>');
    if(update)window.scrollTo(0,pos);
  }
  const tally=()=>run.fleet.map(s=>s.name+' '+(s.hp||0)+'/'+s.max).join('　')+'　|　补给 '+run.stock+'　残图 '+run.charts;
  function miniature(k){
    const [,type,,land,reef,buoy]=S.maps[k];
    const circle=([x,y,r],color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
    return '<svg viewBox="0 0 960 640" aria-hidden="true"><rect width="960" height="640" fill="#216973"/>'+
      '<path d="M0 160H960M0 320H960M0 480H960M240 0V640M480 0V640M720 0V640" stroke="#ffffff30" stroke-width="4"/>'+
      reef.map(a=>circle(a,'#bf9961')).join('')+land.map(([x,y,r])=>circle([x,y,r+13],'#ebce83')+circle([x,y,r],'#4f824d')).join('')+
      '<path d="M120 340Q300 155 495 303T850 300" fill="none" stroke="#ffe798" stroke-width="13" stroke-dasharray="25 15"/>'+
      circle([120,340,32],'#9ffff9')+circle([type==='hold'?480:830,300,42],'#f18052')+(k<6?circle([...buoy,23],'#f7bdf6'):'')+'</svg>';
  }
  function journey(){
    const port=run.phase==='port';
    const text=run.secret?'星木龙骨已装配 · 耐久上限各 +3':run.charts>=2?(run.stage===5?'航向熔金王座':'集齐残图 · 可选沉星暗道'):'集齐两张残图，在第五战前寻找隐藏航线。';
    const perks=run.mods.map(i=>S.upgrades[i].join(' ')).join('　/　');
    let cards;
    if(port){
      const opts=[['rest','驻港大修','双舰各修 4 点，不耗补给'],['chart','夜探潮窟','补给 +1，残图 +1，飞燕损 2（保底 1）'],...S.offers(run).map(k=>[k,...S.upgrades[k]])];
      cards=action('repair','消耗 2 补给 · 两舰各修 6','repair',run.stock<2||!run.fleet.some(s=>s.hp<s.max))+
        '<p>可先花补给维修。再选一项，驶往下一片海域。</p><div class="ports">'+
        opts.map(([k,n,d])=>action('port-'+k,'<h3>'+n+'</h3><small>'+d+'</small>')).join('')+'</div>';
    }else{
      cards='<p class="fine">全歼亦可过关。完成突围或占领目标，额外获残图 +1、补给 +1。</p><div class="ports">'+S.routes(run).map(k=>{
        const [n,type,limit,,, ,w]=S.maps[k];
        return action('route-'+k,miniature(k)+'<h3>'+n+'</h3><b>'+S.types[type]+' · '+limit+' 轮</b><small>'+w+' · '+weather[w]+'</small><span>'+
          (k===6?'三舰埋伏，胜后双舰耐久上限和当前值各 +3，另获 2 补给':k===7?'避开锁定旗舰上轮位置的臼炮，斩首即可取胜':(run.stage>=3?'三':'两')+'艘敌舰 · 紫圈内停船获残图和补给')+'</span>','');
      }).join('')+'</div>';
    }
    show(run.phase,'<div class="paper"><div class="kicker">群岛远征　/　第 '+run.stage+' 海域　·　共 5 战</div><h2>'+
      (port?run.b.name+' · '+run.reason:'选择航线')+'</h2><div class="tide">'+tally()+(perks?'<br>'+perks:'')+'</div>'+
      (port?'<small>已获 1 补给，沉没僚舰打捞至至少 1 点耐久。</small>':'')+cards+
      '<div class="footer"><span>'+text+'</span>'+action('home','返回主菜单')+'</div></div>');
  }
  function result(){
    const won=run.phase==='won';
    if(!recorded){
      recorded=true;
      if(won&&run.short&&run.b.k===0&&JSON.stringify(run.init)===JSON.stringify(S.create().init))
        scores.best=Math.min(scores.best||Infinity,run.turns);
      if(won&&!run.short)scores.wins++;
      for(const k in scores)write(k,String(scores[k]));
      (won?[392,494,587,784]:[294,220,147]).forEach((f,i)=>play(f,.6,i*.14));
    }
    show('result','<div class="paper result"><div class="kicker">'+(run.short?'单场演习':'群岛远征')+'　/　'+run.b.name+'</div><h2>'+
      (won?run.short?'演习告捷':'远征凯旋':'航程终止')+'</h2><p>'+run.reason+'</p><div class="stats">用时 '+run.turns+' 轮　击沉 '+run.kills+' 艘　胜利 '+run.wins+' 场</div><p>'+
      (run.short?'长风剩余 '+run.fleet[0].hp+'　飞燕剩余 '+run.fleet[1].hp:tally()+(run.secret?'　·　发现沉星暗道':''))+
      '</p><p>'+(won?run.short?'试试改变舰型和航线，或带这支舰队驶入连续五战。':'你的旗帜已越过熔金王座。':'旗舰沉没会立即失利。善用架盾、侧舷集火与地形遮蔽，抢在潮汐结束前完成目标。')+
      '</p><div class="buttons">'+action('again',run.short?'再演一场':'同航线重来','primary')+
      action('build','群岛远征')+action('home','主菜单')+'</div></div>');
  }
  function persist(){
    if(run.short)return;
    scores.depth=Math.max(scores.depth,run.stage);write('depth',String(scores.depth));
    const done=['lost','won'].includes(run.phase);
    const raw=done?'':S.save(run);
    saved=done?null:S.restore(raw);
    write('voyage',raw);
  }
  function render(){
    if(run.phase==='battle'){
      selected=0;inspect=-1;orders=[[0,1,0],[0,1,0]];
      if(screen!=='battle')show('battle');
      update();
    }else if(['port','route'].includes(run.phase))journey();
    else result();
  }
  function commit(a){S.command(run,a);persist();render();}
  function begin(r){recorded=false;run=r;persist();render();}
  function update(){
    const b=run.b,s=b.ships[selected],o=orders[selected];
    preview=S.preview(run,orders);
    paths=[];
    if(!anim&&inspect<0){
      for(const t of [-1,0,1])for(const v of [0,1,2]){
        const item=[t,v,o[2]];
        if(!S.legal(run,s,item))continue;
        const draft=orders.slice();draft[selected]=item;
        const end=S.preview(run,draft).ships[selected];
        paths.push({item,end});
      }
    }
    const p=preview.ships[selected],f=preview.ships[inspect>=0?inspect:selected];
    $('weather').innerHTML='<b>'+b.name+' · '+b.weather+'</b><span>'+weather[b.weather]+'</span><strong>风向 '+directions[b.wind]+'</strong><span>下轮 '+(b.turn===b.limit?'—':directions[b.next])+'</span>';
    const goal=b.type==='hold'?'占领灯塔 '+b.hold+'/3 轮':S.types[b.type];
    const tabs=b.ships.slice(0,2).map((a,i)=>action('ship-'+i,a.name+' '+a.hp+'/'+a.max+
      '<span>'+(a.hp?['左','直','右'][orders[i][0]+1]+['停','半','满'][orders[i][1]]+' · '+['齐射','猛击','架盾'][orders[i][2]]:'已沉没')+'</span>',selected===i?'picked':'',!a.hp)).join('');
    const controls=[['转舵','左转','直行','右转'],['帆速','收帆','半帆','满帆'],['战术','齐射',s.cd?'冷却 '+s.cd:'猛击','架盾']].map(([title,...keys],i)=>{
      const desc=[p.h===s.h?'航向 '+directions[p.h]:directions[s.h]+' 至 '+directions[p.h],
        '航程 '+Math.round(S.dist(s,p)),['两舷各击最近目标','伤害 +2 · 随后冷却','停火 · 减伤 '+(run.mods.includes(5)?4:2)][o[2]]][i];
      return '<div><div class="row"><span>'+title+'</span><small>'+desc+'</small></div><div class="buttons">'+
        keys.map((name,j)=>{
          const candidate=o.slice();candidate[i]=j-(i===0?1:0);
          return action('order-'+i+'-'+candidate[i],name,candidate[i]===o[i]?'picked':'',!S.legal(run,s,candidate));
        }).join('')+'</div></div>';
    }).join('');
    const hits=preview.ships.filter(a=>a.hp&&(a.damage||a.reasons.length)).map(a=>'<span class="'+(a.ai?'':'warning')+'">'+a.name+
      (a.damage?' −'+a.damage:'')+(a.damage>=a.hp?' 沉没':'')+(a.reasons.length?'·'+a.reasons.join('·'):'')+'</span>').join('　');
    const demo=run.short&&b.turn===1&&b.k===0&&run.seed===0&&run.init[2].flat().join('')==='010101';
    const locked=s.full&&s.hull!==1&&!run.mods.includes(0)&&(s.hull===2||s.last);
    const hint=inspect>=0?f.name+' · '+S.enemies[f.ai][5]+' · 射程 '+f.reach+' · 火力 '+f.power+'。点空白返回。':
      locked?'上轮满帆，惯性限制转舵。':demo?action('demo','示范集火','demo')+'先试右转，用两舰侧舷夹击赤鲨。':
      (b.type==='king'?'臼炮落在红圈，驶离避险。':b.type==='hold'?'任一我舰独占金圈，敌舰在圈内则不计。':b.type==='gate'?'让长风停在金圈内，飞燕牵制。':'点海面选航迹，点红舰看敌方射界。')+' 旗舰须存活。';
    rail.innerHTML='<div class="wide"><div class="row"><small>'+(run.short?'演习':'远征 '+run.stage+'/5')+'　·　第 '+b.turn+' / '+b.limit+' 轮</small><small>'+(run.short?'旗舰长风':'补给 '+run.stock+' · 残图 '+run.charts)+'</small></div><h3>'+goal+'</h3></div>'+
      '<div class="wide tabs">'+tabs+'</div>'+controls+
      '<div class="forecast" aria-live="polite"><b>'+ (anim?'同步结算':'预计损伤')+'　</b>'+(hits||'两军无损')+'</div>'+
      '<div class="wide hint">'+hint+'</div>'+action('go',anim?'舰队行动中…':'同步执行　›','wide execute primary',!!anim);
  }
  function setOrder(i,v){
    const next=orders[selected].slice();next[i]=v;
    if(S.legal(run,run.b.ships[selected],next)){orders[selected]=next;inspect=-1;update();}
  }
  function select(i){
    if(run.b.ships[i]?.hp){
      if(i<2){selected=i;inspect=-1;}
      else inspect=inspect===i?-1:i;
      update();
    }
  }
  Chart.canvas.addEventListener('click',e=>{
    if(anim||popup||screen!=='battle')return;
    const rect=Chart.canvas.getBoundingClientRect(),pt={x:(e.clientX-rect.left)*S.W/rect.width,y:(e.clientY-rect.top)*S.H/rect.height};
    const ship=run.b.ships.filter(a=>a.hp).sort((a,b)=>S.dist(a,pt)-S.dist(b,pt))[0];
    if(S.dist(ship,pt)<43){select(ship.id);return;}
    if(inspect>=0){inspect=-1;update();return;}
    const s=run.b.ships[selected];
    let score=Infinity;
    for(const {item,end} of paths){
      const d=S.dist(pt,end)+Math.abs(S.diff(end.h,S.angle(s,pt)))*6;
      if(d<score){score=d;orders[selected]=item;}
    }
    update();
  });

  function modal(id){
    popup=id;veil.hidden=false;active();
    if(id==='help')panel.innerHTML='<div class="split"><h2 data-manual>航海手册</h2>'+action('close','返回')+'</div>'+
      '<p><b>一　先看箭头。</b> 敌舰的红色航迹已锁定。蓝色双舰默认直行半帆，分别点长风、飞燕改令，或点海面圆点选航迹。金色虚线是我方射击，红色是敌方。预计损伤已计入双方命令。</p>'+
      '<p><b>二　船身横过来。</b> 每轮可转 45°，收帆能原地转。只在航迹终点开火，左右各打射界内最近一舰，岛屿挡炮。两舰同击一敌额外伤 1。点敌舰可看其射程和意图。猛击每发 +2，之后冷却两轮。架盾停火，抵消本轮总伤害 2 点。</p>'+
      '<p><b>三　看风和浅滩。</b> 顺风最快，逆风慢。满帆转弯后下轮不能直接反舵，战列舰满帆后须直行，快帆舰不限。驶过浅滩减速并伤 1，撞岛或边界会停，满帆再伤 2。终点过近双方各伤 2。</p>'+
      '<p><b>四　旗舰必须存活。</b> 全歼可提前获胜。远征完成突围或占领，额外获残图和补给各 1。突围要长风停进金圈，占领要任一我舰在圈内且无敌舰，累计三轮。烬冠号每轮炮击长风原位，红圈伤 4。双方同时开火，旗舰同归于尽算败。</p>'+
      '<p><b>五　远征五战。</b> 紫圈内结束回合取残图和补给各 1。两张残图可发现沉星暗道。战后可花补给维修，再从整修、探图和改装中选一项。每次执行后自动保存，演习独立。</p>'+
      '<p class="fine">快捷键　F 换舰 · Q W E 转舵 · A S D 帆速 · 1 2 3 战术 · 空格执行 · Esc 暂停 · B 随手记</p>'+action('close','知道了','primary');
    else if(id==='replace')panel.innerHTML='<h2>重新出航？</h2><p>原远征进度将被替换。</p><div class="buttons">'+action('close','取消')+action('new','确认启航','primary')+'</div>';
    else panel.innerHTML='<div class="kicker">群岛舰队</div><h2>已暂停</h2><p>'+
      (run.short?'返回主菜单将结束本场演习。':local?'远征进度保存至上次下令，未执行的指令不会写入。':'暂存于当前页面，关闭后会丢失。')+
      '</p><div class="stack">'+action('close','继续航行','primary')+action('guide','航海手册')+action('home','返回主菜单')+'</div>';
    panel.scrollTop=0;
    panel.querySelector('button')?.focus({preventScroll:true});
  }
  function close(){popup='';veil.hidden=true;last=0;active();}
  function pause(){
    if(!popup&&['battle','route','port'].includes(screen))modal('pause');
  }
  function go(){
    if(anim)return;
    if(window.innerWidth<=900)window.scrollTo(0,0);
    anim={elapsed:0,fired:false};inspect=-1;update();play(164,.28);
    for(const btn of rail.querySelectorAll('button'))btn.disabled=true;
  }
  function handle(key){
    if(key==='sound'){sound=!sound;write('sound',sound?'1':'0');soundText();play(523);return;}
    play(455,.075);
    if(key==='home')return home();
    if(key==='help'||key==='guide')return modal('help');
    if(key==='close')return close();
    if(key==='pause')return pause();
    if(key==='quick')return begin(S.create());
    if(key==='resume'&&saved)return begin(S.restore(S.save(saved)));
    if(key==='again')return begin(S.create(...run.init));
    if(key==='practice'||key==='build')return setup(key==='practice');
    if(key==='trial')return begin(S.create(true,0,load,practice));
    if(key==='sail'&&saved)return modal('replace');
    if(key==='sail'||key==='new')return begin(S.create(false,Math.floor(Math.random()*100000),load));
    if(key.startsWith('load-')){
      const [,i,j,k]=key.split('-');load[+i][+j]=+k;return setup(screen==='practice');
    }
    if(key.startsWith('map-')){practice=+key.slice(4);return setup(true);}
    if(key.startsWith('route-'))return commit(+key.slice(6));
    if(key.startsWith('port-')){const v=key.slice(5);return commit(isNaN(+v)?v:+v);}
    if(key==='repair')return commit('repair');
    if(anim||screen!=='battle')return;
    if(key.startsWith('ship-'))select(+key.slice(5));
    if(key.startsWith('order-'))setOrder(+key[6],+key.slice(8));
    if(key==='demo'){orders=[[1,2,0],[1,1,0]];inspect=-1;selected=0;update();}
    if(key==='go')go();
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-do]');
    if(!btn||btn.disabled||popup&&!panel.contains(btn))return;
    if(btn.closest('#rail')||btn.closest('nav'))btn.blur();
    handle(btn.dataset.do);
  });
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||
      e.target.closest?.('input,textarea,select,[contenteditable],#arcade-chat,dialog')||document.querySelector('dialog[open]'))return;
    if(e.code==='Escape'){if(popup)close();else pause();return;}
    if(popup||anim||screen!=='battle')return;
    if(e.code==='Space'&&!e.target.closest?.('button,a')){e.preventDefault();go();return;}
    if(e.code==='KeyF')select(1-selected);
    ['QWE','ASD','123'].forEach((keys,i)=>{
      if(!/^(Key[A-Z]|Digit[1-3])$/.test(e.code))return;
      const v=keys.indexOf(e.code.at(-1));
      if(v!==-1)setOrder(i,v-(i===0?1:0));
    });
  });
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now){
    requestAnimationFrame(frame);
    if(popup||screen!=='battle'||document.hidden){last=0;return;}
    if(last&&now-last<(anim?16:reduce?250:40))return;
    const dt=last?Math.min(100,now-last):0;last=now;
    if(!reduce)clock+=dt/1000;
    let progress=null;
    if(anim){
      anim.elapsed+=dt;progress=anim.elapsed/(reduce?400:1580);
      if(progress>.52&&!anim.fired){
        anim.fired=true;
        preview.shots.forEach((q,i)=>play(165+18*i,.43,i*.052,.19,'triangle'));
        if(preview.ships.some(s=>s.hp&&s.damage>=s.hp))play(88,.7,.18,.16,'triangle');
      }
      if(progress>=1){anim=null;commit(orders);if(screen!=='battle')return;progress=null;}
    }
    Chart.draw(run.b,preview,selected,clock,progress,inspect,paths);
  }
  home();requestAnimationFrame(frame);
})();
