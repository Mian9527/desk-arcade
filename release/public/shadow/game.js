'use strict';
(()=>{
  const E=Shadow,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const canvas=$('canvas'),art=ShadowArt(canvas,E),panel=$('#panel');
  const number=n=>String(n).padStart(2,'0');
  globalThis.window?.ArcadeSolo?.track?.('strategy',()=>run?.s);
  let run=null,pick=0,phase='home',aim=false,jump=false,hover=-1,forecast=false,tip=-1,frame,closeAction;
  let issue=0;
  const collection=E.books.map(()=>({score:0,stamps:0,paths:Array(8).fill(0)}));
  const endings=[
    '干花在天亮时展开。第一位写信的人，原来一直坐在入口。',
    '金印落进盒盖的凹槽。邮轮名单最后一行，写着你的名字。',
    '落幕时没有掌声。散场后的空椅上，安静地躺着一朵白玫瑰。',
    '两只纸鹤飞过屋脊。展开最后一张纸，背面是回家的路。',
    '汽笛尚未响起。你在甲板上看完了整个日出。',
    '三张清晰的照片挂进暗房。雨水洗去了第四个脚印。',
    '一场旧梦仍封在门后。你收起钥匙，听见里面传来琴声。',
    '红笺在水面拼成一轮月。雾港的最后一盏灯熄灭了。'
  ];
  let sound=true,audio,notice='',saved={},blocked=false,best={short:[],tour:0};
  const key=name=>'shadow.'+name;
  function storageError(){
    blocked=true;$('#storage').textContent='本机存储不可用，进度仅保留到关闭页面。';
  }
  function read(name){
    try{return localStorage.getItem(key(name))}catch{storageError();return null}
  }
  function store(name,value){
    try{localStorage.setItem(key(name),value)}catch{storageError()}
  }
  for(const mode of ['short','tour']){
    const data=read(mode),r=E.restore(data);
    if(r?.s.mode===mode)saved[mode]=data;
    else if(data)$('#storage').textContent='发现无法复原的存档，已忽略。可安全新开。';
  }
  const clean=n=>Number.isInteger(n)&&n>=0&&n<=12000?n:0;
  try{
    const archive=JSON.parse(read('archive'));
    if(archive?.v===1&&Array.isArray(archive.entries)){
      if(Number.isInteger(archive.next)&&E.books[archive.next])issue=archive.next;
      collection.forEach((entry,i)=>{
        const row=archive.entries[i];
        if(clean(row?.score)&&Number.isInteger(row.stamps)&&row.stamps>0&&row.stamps<=15){
          entry.score=row.score;entry.stamps=row.stamps;
          if(Array.isArray(row.paths))entry.paths=entry.paths.map((_,index)=>clean(row.paths[index]));
        }
      });
    }
  }catch{}
  const ongoing=E.restore(saved.tour)?.s;
  if(E.isBook(ongoing)&&!(ongoing.level===3&&ongoing.status==='win'))issue=ongoing.book;
  try{
    const info=JSON.parse(read('best'));
    if(info){best.tour=clean(info.tour);best.short=E.maps.map((_,i)=>clean(info.short?.[i]))}
  }catch{}
  function save(){
    saved[run.s.mode]=E.serialize(run);store(run.s.mode,saved[run.s.mode]);
  }
  function record(){
    const s=run.s;
    if(s.status!=='win')return;
    if(s.mode==='short')best.short[s.id]=Math.max(E.score(s),best.short[s.id]||0);
    else if(s.level===3){
      const result=s.total+E.score(s);
      best.tour=Math.max(best.tour,result);
      if(E.isBook(s)){
        const entry=collection[s.book];
        entry.score=Math.max(entry.score,result);
        const p=E.progress(s);
        entry.stamps|=p.stamps;
        entry.paths[p.route]=Math.max(entry.paths[p.route],result);
        issue=(s.book+1)%E.books.length;
        store('archive',JSON.stringify({v:1,next:issue,entries:collection}));
      }
    }
    store('best',JSON.stringify(best));
  }
  function beep(notes,volume=.045){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      notes.forEach((hz,i)=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+.095*i;
        osc.type=hz<180?'triangle':'sine';osc.frequency.value=hz;
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.01);
        gain.gain.exponentialRampToValueAtTime(.0001,t+(hz<180?.12:.38));
        osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.4);
      });
    }catch{}
  }
  function audioLabel(){
    $('#sound').textContent='音效 · '+(sound?'开':'关');$('#sound').setAttribute('aria-pressed',String(sound));
  }
  sound=read('sound')!=='off';audioLabel();
  $('#sound').onclick=()=>{
    sound=!sound;audioLabel();store('sound',sound?'on':'off');
    if(sound)beep([392,587]);else audio?.suspend().catch(()=>{});
  };
  function setPhase(value){
    phase=value;window.ArcadeSolo?.active(value==='play');
    if(value!=='play')cancelAnimationFrame(frame);
  }
  function button(name,fn,primary=false){
    const b=document.createElement('button');b.textContent=name;b.onclick=fn;
    if(primary)b.className='primary';
    return b;
  }
  function dismiss(){if(panel.open)panel.close();closeAction=null}
  function show(caption,title,body,actions,escape,wide=false){
    setPhase('dialog');closeAction=escape;
    panel.classList.toggle('wide',wide);
    $('#caption').textContent=caption;$('#heading').textContent=title;$('#detail').innerHTML=body;
    $('#buttons').replaceChildren(...actions.map(([label,fn],i)=>button(label,fn,!i)));
    const memo=$('dialog[open]:not(#panel)');
    if(!panel.open&&memo){
      memo.addEventListener('close',()=>{if(phase==='dialog'&&!panel.open)panel.showModal()},{once:true});
    }else if(!panel.open)panel.showModal();
    panel.scrollTop=0;
  }
  panel.addEventListener('cancel',e=>{e.preventDefault();closeAction?.()});
  function pickMap(step){
    pick=(pick+step+E.shortCount)%E.shortCount;
    $('#picked').textContent='速潜选馆　'+number(pick+1)+' / '+number(E.shortCount)+'　'+E.maps[pick].name;
    $('#records').textContent='本馆最佳　'+(best.short[pick]||'—')+'　　 四馆最高　'+(best.tour||'—');
  }
  function home(){
    dismiss();setPhase('home');run=null;
    $('#play').hidden=true;$('#pause').hidden=true;$('#home').hidden=false;
    pickMap(0);$('#continues').replaceChildren();
    $('#ticket').textContent='四馆连潜　·　'+number(issue+1)+'　'+E.books[issue].name;
    $('#collected').textContent='已结 '+collection.filter(row=>row.stamps&1).length+' / '+E.books.length;
    for(const mode of ['short','tour']){
      const r=E.restore(saved[mode]);
      if(!r)continue;
      const s=r.s;
      if(s.status==='win'&&(mode==='short'||s.level===3))continue;
      $('#continues').append(button(mode==='short'?'续玩速潜 · '+E.maps[s.id].name:'续玩委托 · 第 '+(s.level+1)+' 馆',()=>enter(r)));
    }
  }
  function fresh(mode,book=issue){
    const prev=E.restore(saved[mode])?.s;
    const start=()=>{
      if(mode==='tour')issue=book;
      enter(mode==='tour'?E.commission(book):E.create('short',pick));
    };
    if(prev&&(prev.level||prev.turn)&&!(prev.status==='win'&&(mode==='short'||prev.level===3))){
      show('重新启程',mode==='tour'?'重开连续委托？':'重开单馆速潜？',
        '<p>将替换此模式中「'+E.maps[prev.id].name+'」的进度，另一模式不受影响。</p>',
        [['开始新局',start],['返回',home]],home);
    }else start();
  }
  $('#left').onclick=()=>pickMap(-1);$('#right').onclick=()=>pickMap(1);
  $('#quick').onclick=()=>fresh('short');$('#long').onclick=()=>fresh('tour');
  function stamps(mask){
    return '<div class="stamps">'+['四馆撤离','附约达成','四馆全约','四封密函'].map((name,i)=>
      '<span class="'+(mask&(1<<i)?'earned':'')+'">'+name+'</span>').join('')+'</div>';
  }
  function pathRecord(book,current=-1){
    const scores=collection[book].paths,count=scores.filter(Boolean).length;
    const segments=scores.map((score,i)=>{
      const row=E.books[book].stages.slice(1).map((ids,j)=>E.maps[ids[(i>>j)&1]].name);
      const note=row.join(' · ')+'　'+(score?score+' 分':'未走过');
      return '<span class="'+(score?'passed ':'')+(current===i?'now':'')+'" title="'+note+'"></span>';
    });
    const best=current>=0?'本线最佳 '+scores[current]+' 分':'本单最佳 '+(collection[book].score||'—');
    return '<div class="pathrecord"><small>路线 '+count+' / 8</small><div>'+segments.join('')+'</div><small>'+best+'</small></div>';
  }
  function timeline(book,s){
    const rows=s?E.progress(s).rows:[];
    return '<ol class="timeline">'+book.stages.map((ids,i)=>{
      const row=rows[i],active=s?.level===i&&!row;
      const venue=row?E.maps[row.id].name:active?E.maps[s.id].name:ids.map(id=>E.maps[id].name).join(' / ');
      const result=row?[(row.contracts?'契约':'撤离'),row.seal?'金印':'',row.mail?'密函':'','余 '+row.time+' 拍'].filter(Boolean).join(' · '):active?'潜行中':i?'二选一':'首馆';
      return '<li class="'+(active?'here':row?'passed':'')+'"><b>'+number(i+1)+'</b><span>'+venue+'</span><small>'+result+'</small></li>';
    }).join('')+'</ol>';
  }
  function archive(id=issue){
    const book=E.books[id],row=collection[id];
    show('雾港委托簿　/　'+number(id+1)+' · '+number(E.books.length),book.name,
      '<div class="index" id="index"></div><p>'+book.story+'</p>'+
      '<p class="bonus"><strong>附约 +600</strong>　'+book.task+'</p>'+timeline(book)+
      pathRecord(id)+'<p>以下印章可分多次收集</p>'+stamps(row.stamps),
      [['接下此单',()=>fresh('tour',id)],['返回主菜单',home]],home,true);
    collection.forEach((item,i)=>{
      const b=button(number(i+1),()=>archive(i));
      b.classList.toggle('passed',!!(item.stamps&1));
      b.setAttribute('aria-pressed',String(i===id));
      b.setAttribute('aria-label',E.books[i].name);
      $('#index').append(b);
    });
  }
  $('#archive').onclick=()=>archive();
  function missionText(s){
    const book=E.books[s.book],p=E.progress(s);
    return '<p class="bonus"><strong>附约 +600</strong>　'+book.task+'　'+p.points+' / '+book.target+'</p>';
  }
  function brief(){
    const s=run.s,book=E.books[s.book],p=E.progress(s);
    const relic=s.rank?E.relics[s.relic].join(' · ')+'。本馆余 '+s.charges+' 次。':'带出金印，馆间可换飞燕靴、烟晶盒或逆行表。';
    show('委托簿　/　'+number(s.book+1),book.name,missionText(s)+timeline(book,s)+
      '<p>已撤离 '+p.rows.length+' 馆，履约 '+p.contracts+' 馆，带出密函 '+p.mail+' 封。附约与印章在每馆撤离时结算。</p>'+
      '<p><strong>金印 '+E.seals(s)+' 枚</strong>　'+relic+' 未花的金印在终局每枚 +70。</p>'+
      '<p><strong>密函 +240</strong>　走到红信封，按 C 花一拍取函。此后本馆亮灯时视距 +1，路过不取没有代价。点「寻函」只给提示。</p>'+
      (book.key==='chorus'?'<p>本馆纸鹤引动两人　'+(s.chorus?'已完成':'尚未完成')+'</p>':'')+
      pathRecord(s.book)+stamps(collection[s.book].stamps),
      [['继续潜行',resume],['玩法',()=>rules(brief)]],resume,true);
  }
  $('#brief').onclick=brief;
  function resume(){
    dismiss();$('#play').inert=false;$('#pause').textContent='暂停';
    setPhase('play');refresh();
  }
  function resetView(){aim=false;jump=false;hover=-1;tip=-1;notice=''}
  function enter(r){
    run=r;resetView();forecast=false;
    $('#play').hidden=false;$('#pause').hidden=false;$('#home').hidden=true;
    save();
    if(run.s.status==='play'){resume();beep([196,293,392])}
    else{refresh();finish()}
  }
  function again(){E.restart(run);enter(run)}
  function undo(){
    if(!E.undo(run))return;
    resetView();save();resume();beep([262,196]);
  }
  function pause(){
    if(phase!=='play')return;
    resetView();refresh();save();
    // Keep the chat input focused. A modal here would immediately steal it.
    if(document.activeElement?.id==='arcade-chat'){
      setPhase('chat');$('#play').inert=true;$('#pause').textContent='继续';return;
    }
    pauseMenu();
  }
  function pauseMenu(){
    show('帷幕落下','行动暂停','<p>'+E.maps[run.s.id].name+' · 已用 '+run.s.turn+' 拍</p><p>'+
      (blocked?'当前进度仅在本页面保留。':'进度已保存在本机。')+'</p>',
      [['继续潜行',resume],['玩法',()=>rules(pauseMenu)],['重试本馆',again],['主菜单',home]],resume);
  }
  $('#pause').onclick=()=>phase==='chat'?resume():pause();
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function rules(back){
    show('馆内手册　/　一动一拍','在闭馆钟响前撤离',`
      <p><strong>01　走到金色宝石，再走到青门。</strong> 点相邻亮边格移动，遇铜门第一拍开门，第二拍进入。金印与契约都是额外报酬。最后一拍仍可撤离。</p>
      <p><strong>02　先看脚下的预估。</strong> 青色箭头安全，红字为本拍警戒增量。虚线是巡路，小箭头是朝向。红面为当前视线，按 F 看原地等待后的橙色虚框。</p>
      <p><strong>03　巡卫在你之后行动。</strong> 一拍内移动前后任一视线扫到你，警戒 +1。堵住巡卫去路为 +2。警戒达 2 视距加一，满格落网。紫帷自动隐身，在里面等待每拍 −1。</p>
      <p><strong>04　让他们转身。</strong> 开门、取宝、风铃的声响半径分别为 2、3、4。纸鹤可投到 5 步内非墙格，声响半径 6。距离按横纵格数相加。听到声响的巡卫立即转向声源主方向，停留本拍与下拍。墨瓶让本拍及随后两拍视距降至 1。</p>
      <p><strong>05　报酬。</strong> 撤离 500，每剩一拍 +10，契约 +300，金印 +150，零目击 +180，工具节余最高 +100，每用一次扣 25。连续委托继承工具，馆间四选一，已选补给不能再选。失败可撤销或重试本馆。</p>
      <p><strong>06　连续委托。</strong> 从「委托簿」选一单，连闯四馆。附约全程累计，完成后另付 600。金印可换一件随身信物，每馆可用一次。再花一印强化，每馆两次。终局每枚余印 +70。信物不扣工具节余，使用会破坏「不用任何工具」契约。</p>
      <p><strong>07　寻函与夜展。</strong> 红信封上按 C 才会取函，携带至撤离 +240，本馆常亮视距 +1。蓝镜成对互通，蓝莲首次踩中降一格警戒并断灯两拍。待在帷幕中可以等候钟声或阵雨，右上角显示临近的时机。</p>
      <p>W ↗　D ↘　S ↙　A ↖　空格等待　Q 诱饵再点格　E 断灯　Z 撤销　H 提示　R 信物　C 寻函 / 取函　Esc 暂停</p>`,
      [['知道了',back]],back);
    window.ArcadeSolo?.guide?.('#heading');
  }
  $('#rules').onclick=()=>rules(run?resume:home);
  function finish(){
    const s=run.s,m=E.maps[s.id],win=s.status==='win',tour=s.mode==='tour',more=tour&&s.level<3;
    const caption=tour?'连续委托　/　'+(s.level+1)+' · 4':'单馆速潜　/　'+m.name;
    const desc='<p>用时 '+s.turn+' 拍　·　目击 '+s.seen+' 拍　·　工具 '+s.spent+' 次</p>';
    if(!win){
      show(caption,s.status==='caught'?'警戒已满':'闭馆钟响了',
        desc+'<p>'+s.event+'</p><p>'+(s.status==='caught'?'试着躲入紫帷等待，或用纸鹤让巡卫转向。':'先放下金印与契约，直取珍品再撤离。')+'</p>',
        [['撤销上一步',undo],['重试本馆',again],['主菜单',home]],undo);
      return;
    }
    record();
    const file=E.isBook(s),p=E.progress(s);
    let extra='';
    if(file){
      extra='<p>本馆密函 '+(s.mail?'已带出 +240':'未带出')+'　·　可用金印 '+E.seals(s)+' 枚</p>'+missionText(s);
      if(!more)extra+='<p>终局另计 '+p.bonus+' 分（留印 '+E.seals(s)*70+'，附约 '+(p.done?600:0)+'）</p>'+
        '<p class="ending">'+(p.done?endings[s.book]:'青门合上，雇主只取走了珍品。未结的附约，留给下一次夜行。')+'</p>'+
        timeline(E.books[s.book],s)+pathRecord(s.book,p.route)+stamps(p.stamps);
    }
    show(caption,tour&&!more?(file?E.books[s.book].name+' · 谢幕':'四馆谢幕'):'携宝撤离',
      '<p><strong>'+m.item+'　·　本馆 '+(E.score(s)-(p?.bonus||0))+' 分</strong></p>'+desc+
      '<p>契约「'+E.goals[m.goal]+'」'+(E.contract(s)?'达成 +300':'未达成')+'<br>金印 '+(s.seal?'已收下 +150':'未带出')+
      (tour?'<br>累计报酬 '+(s.total+E.score(s))+' 分':'')+'</p>'+extra,
      [more?['选择下一馆',branch]:tour?['再接一单',()=>archive()]:['下一馆速潜',()=>{pick=(s.id+1)%E.shortCount;enter(E.create('short',pick))}],
        ...(file&&!more?[['重玩此单',()=>enter(E.commission(s.book))]]:[]),
        ['重试本馆',again],['主菜单',home]],home,file&&!more);
  }
  function branch(){
    const s=run.s,ids=E.itinerary(s)[s.level+1],file=E.isBook(s);
    const future=ids.map(id=>E.pathsAfter(s,id));
    const unseen=future.map(options=>options.filter(index=>!collection[s.book].paths[index]).length);
    let dest=ids[unseen[1]>unseen[0]?1:0],kit=E.kits.findIndex((_,i)=>!s.used.includes(i)),forge=-1;
    show('第 '+(s.level+2)+' 馆　/　纸鹤 '+s.lures+'　墨瓶 '+s.inks+(file?'　金印 '+E.seals(s):''),'下一站',
      (file?missionText(s):'')+'<div class="options" id="maps"></div><p id="intro"></p>'+
      '<div class="supplies"><div><strong>补给 · 每种限选一次</strong><div class="options" id="kits"></div></div>'+
      (file?'<div><strong>金印工坊 · 可留存</strong><div class="options" id="forge"></div></div>':'')+'</div>'+
      (file?'<p id="trade" aria-live="polite"></p>':''),
      [['确认潜入',()=>{if(E.advance(run,dest,kit,forge))enter(run)}],['返回结算',finish]],finish,true);
    function update(){
      all('#maps button').forEach((b,i)=>b.setAttribute('aria-pressed',String(ids[i]===dest)));
      all('#kits button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===kit)));
      const m=E.maps[dest];
      $('#intro').textContent=E.effects[m.effect]+'。契约 · '+E.goals[m.goal]+'。';
      if(!file)return;
      all('#forge button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.forge)===forge)));
      const remaining=E.seals(s)-Number(forge!==-1),tool=forge===-1?s.relic:forge;
      let description=tool<0?'花一枚金印换一件信物，后续每馆可用。':
        E.relics[tool].join(' · ')+'。每馆 '+(s.rank+Number(forge!==-1))+' 次，整单绑定。';
      if(E.books[s.book].key==='bank'&&remaining+3-s.level<3)description+=' 留印附约将无法达成。';
      $('#trade').textContent='余印 '+remaining+' 枚，每枚终局 +70。'+description;
    }
    for(const [i,id] of ids.entries()){
      const m=E.maps[id],b=button(m.name,()=>{dest=id;update()});
      const badge=file?'<small class="newpath">'+(unseen[i]?'还有 '+unseen[i]+' 条新路线':'此线已走遍')+'</small>':'';
      b.innerHTML=art.plan(m,file?E.letter({book:s.book,id}):-1)+'<span>'+m.name+'<small>'+m.item+' · '+m.limit+' 拍</small><small>'+E.goals[m.goal]+'</small>'+badge+'</span>';
      $('#maps').append(b);
    }
    E.kits.forEach(([name,desc],id)=>{
      const b=button(name,()=>{kit=id;update()});b.disabled=s.used.includes(id);
      b.innerHTML+='<small>'+(b.disabled?'已选过':desc)+'</small>';$('#kits').append(b);
    });
    if(file){
      for(const k of [-1,0,1,2]){
        if(k>=0&&s.rank&&s.relic!==k)continue;
        const text=k<0?'留存金印':E.relics[k][0],b=button(text,()=>{forge=k;update()});
        b.dataset.forge=k;
        b.disabled=k>=0&&!E.canForge(s,k);
        const sub=k<0?'不消耗':s.rank===2?'已满级':s.rank?'强化 · 1 印':['跃两格','烟幕三拍','巡卫掉头'][k]+' · 1 印';
        b.innerHTML+='<small>'+sub+'</small>';$('#forge').append(b);
      }
    }
    update();
  }
  function paint(from,progress){
    if(run)art.draw(run.s,{aim,jump,hover,forecast,tip,trail:run.trail,from,progress});
  }
  function slide(from){
    cancelAnimationFrame(frame);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){paint();return}
    const then=performance.now();
    function tick(now){
      const part=Math.max(0,Math.min(1,(now-then)/180));
      paint(from,1-(1-part)**3);
      if(part<1&&phase==='play')frame=requestAnimationFrame(tick);
    }
    tick(then);
  }
  function describe(){
    const s=run.s,m=E.maps[s.id],p=hover;
    let str=notice;
    if(aim){
      str='点金框格投掷纸鹤，范围 5 步。再按 Q 取消。';
      const t=E.valid(p)?E.act(s,p+10):null;
      if(t)str=t.event+'，本拍警戒 +'+t.hit;
    }else if(jump){
      const a=[6,7,8,9].find(v=>E.stepTarget(s,v)===p),t=a&&E.act(s,a);
      if(t)str=t.event+'，本拍警戒 +'+t.hit;
      else str=str||'选金框或方向跃两格。再按 R 取消。';
    }else if(!str&&E.valid(p)){
      const g=s.guards.find(g=>g.p===p);
      if(g)str='巡卫朝'+E.names[g.d]+'，'+(g.hold?'下拍继续停留。':'沿虚线巡逻。');
      else if(p===E.letter(s)&&!s.mail)str='密函 · 站上此格后按 C，携函撤离 +240，亮灯视距 +1。';
      else if(p===s.p)str='你在这里。点脚下等待一拍。';
      else if(m.grid[p]==='L')str=E.freshBloom(s,p)?'蓝莲 · 触发时降一格警戒并断灯两拍。':'蓝莲已经凋谢。';
      else if(m.grid[p]==='M')str='蓝镜 · 踏入后，立即抵达另一面镜子。';
      else if(E.near(p,s.p)){
        const t=E.act(s,E.face(s.p,p));
        str=t?t.event+(t.noise?' · 声响 '+t.noise.r:''):'雕塑或隔墙，无法通过。';
      }else str=({H:'帷幕 · 自动隐身，等待降警戒',D:E.wall(s,p)?'铜门 · 相邻时点按开启':'已开启的铜门',T:s.loot?'空展台':'目标 · '+m.item,E:'青门 · 取得珍品后从此撤离','*':s.seal?'已取得金印':'金印 · 额外报酬 150','!':'风铃 · 触发半径 4 的声响','#':'雕塑或隔墙 · 遮住视线'})[m.grid[p]];
    }
    $('#inspect').textContent=str||(forecast?'原地等待后，红框箭头是巡卫落点与朝向，橙色虚框是视线。':s.p===E.letter(s)&&!s.mail?'按 C 花一拍取函，撤离 +240，亮灯视距 +1。':E.curtain(s)?'正在藏身 · 等待可降低警戒。':'点亮边邻格走动。方向键上红字预告本拍风险，按 H 取提示。');
  }
  function schedule(s){
    const effect=E.maps[s.id].effect;
    const cycle={chime:[4,'钟响'],rain:[3,'阵雨'],surf:[3,'潮音'],pulse:[6,'月蚀'],stars:[6,'月蚀']}[effect];
    if(!cycle||(effect==='surf'&&!s.loot))return '';
    const [period,label]=cycle;
    const left=period-s.turn%period-(period===6?1:0);
    return left<=1?'本拍'+label:'第 '+(s.turn+left)+' 拍'+label;
  }
  function showMission(s){
    $('#mission').hidden=!E.isBook(s);
    if(!E.isBook(s))return;
    const book=E.books[s.book],p=E.progress(s),take=s.p===E.letter(s);
    $('#brief').textContent=book.task+'　'+p.points+'/'+book.target+'　›';
    const read=$('#letter'),tool=$('#relic');
    const risk=a=>{const hit=E.act(s,a)?.hit;return hit?' +'+hit:''};
    read.disabled=s.mail;
    read.classList.toggle('pick',take&&!s.mail);
    read.textContent=s.mail?'携函 +240':take?'取函 C'+risk(91):'寻函 C';
    tool.disabled=!!s.rank&&!s.charges;
    tool.setAttribute('aria-pressed',String(jump));
    tool.textContent=jump?'取消跃步 R':s.rank?E.relics[s.relic][0]+' '+s.charges+' · R'+risk(92):'金印 '+E.seals(s)+' · 委托簿';
  }
  function refresh(){
    const s=run.s,m=E.maps[s.id],tour=s.mode==='tour',file=E.isBook(s);
    $('#series').textContent=tour?(file?E.books[s.book].name:'连续委托')+'　/　'+(s.level+1)+' · 4':'单馆速潜　/　'+number(s.id+1);
    $('#title').textContent=m.name;
    $('#twist').textContent=[E.effects[m.effect],schedule(s),s.reverse?'反向巡逻':''].filter(Boolean).join('　');
    $('#turn').textContent='余 '+number(m.limit-s.turn)+' 拍';
    $('#target').textContent=s.loot?'前往青门撤离':'取走'+m.item;
    $('#contract').textContent='契约　'+E.goals[m.goal]+(E.contract(s)?' ✓':'')+(s.seal&&m.goal!=='coin'?'　金印 ✓':'');
    $('#alert').textContent=s.heat>=2?'警报':'警戒';$('#alert').classList.toggle('danger',s.heat>=2);
    $('#bars').innerHTML=Array.from({length:s.max},(_,i)=>'<i'+(i<s.heat?' class="filled"':'')+'></i>').join('');
    $('#bars').setAttribute('aria-label','警戒 '+s.heat+' / '+s.max);
    $('#light').textContent=(s.smoke?'烟幕 '+s.smoke+' 拍 · ':'')+(s.dark?'断灯 '+s.dark+' 拍 · ':E.eclipse(s)?'月蚀 · ':'')+'视距 '+E.radius(s);
    $('#log').textContent=s.turn?s.event+(s.noise?' · 声响 '+s.noise.r:''):(s.id===0?'第一步试试 W ↗。拿金色珍品后去青门，金印可选。':'拿金色珍品后去青门。红信封可选，取函后视距 +1。');
    if(!s.turn&&!file&&s.id!==0)$('#log').textContent='找好退路。拿金色珍品后，从青门撤离。';
    all('[data-a]').forEach(b=>{
      const a=Number(b.dataset.a),t=E.act(s,jump&&a<4?a+6:a);
      b.disabled=!t;b.classList.toggle('danger',!!t?.hit);
      const extra=t?.hit?' +'+t.hit:'';
      if(a<4)b.innerHTML=['W ↗','D ↘','↙ S','↖ A'][a]+(t&&t.p===s.p?'<small>开门'+extra+'</small>':extra?'<small>警戒'+extra+'</small>':'');
      else b.textContent=(a===4?'等待 · 空格':'断灯 '+s.inks+' · E')+extra;
    });
    $('#lure').disabled=!s.lures;$('#lure').textContent=aim?'取消 · Q':'诱饵 '+s.lures+' · Q';
    $('#lure').setAttribute('aria-pressed',String(aim));$('#look').setAttribute('aria-pressed',String(forecast));
    $('#back').disabled=!run.trail.length;
    showMission(s);
    $('#pocket').textContent=tour?'累计 '+s.total+' 分　·　'+(file&&s.rank?'金印 '+E.seals(s)+'　·　':'')+(s.kit>=0?E.kits[s.kit].join(' '):'余下工具带到下一馆'):'金印 +150　·　契约 +300　·　零目击 +180';
    describe();paint();
  }
  function act(a){
    if(phase!=='play')return;
    const prev=run.s;
    if(!E.play(run,a)){
      notice='无法这样行动，请选亮边邻格。';describe();return;
    }
    const s=run.s;resetView();save();refresh();
    if(s.status!=='play'){
      beep(s.status==='win'?[392,494,587,784,988]:[196,146,98]);finish();return;
    }
    slide(prev);
    beep(s.hit?[155,123,155]:s.loot!==prev.loot||s.seal!==prev.seal?[587,880,1175]:a===91?[494,622,740]:s.charges<prev.charges?[880,440,659]:s.bloom!==prev.bloom?[330,494,659]:a===5?[220,147,110]:a>=10?[660,528,784]:s.noise?[247,165]:a===4?[147]:[s.turn%2?102:121],.06);
  }
  function hint(letter=false){
    resetView();
    const s=run.s,{a,exact,plan}=ShadowGuide.hint(run,letter);tip=a;
    jump=a>=6&&a<=9;
    const d=jump?a-6:a;
    const key=d<4?(jump?'跃步 ':'')+E.names[d]+' '+['W','D','S','A'][d]:
      a===4?'原地等待':a===91?'取函 C':a===92?E.relics[s.relic][0]+' R':'断灯 E';
    const label=letter||s.mail?'密函路线':'金印契约路线';
    notice=a===null?(letter?'暂未找到带函路线。按 H 可单独寻找撤离路线。':'未找到脱身路线，试试撤销。'):
      (exact?label:plan?(letter?'带函':'')+plan.length+' 拍可撤离':'临场建议，仅预估一拍')+' · '+key;
    refresh();
  }
  function findLetter(){
    const s=run.s;
    if(!E.isBook(s)||s.mail)return;
    if(s.p===E.letter(s))act(91);else hint(true);
  }
  function relic(){
    const s=run.s;
    if(!E.isBook(s))return;
    if(!s.rank){brief();return}
    if(!s.charges)return;
    if(s.relic===0){
      const on=!jump;resetView();jump=on;
      if(on&&![6,7,8,9].some(a=>E.act(s,a))){
        jump=false;notice='这里没有能落脚的跃点。先移动一格试试。';
      }
      refresh();
    }else act(92);
  }
  function direction(a){act(jump&&a<4?a+6:a)}
  function lure(){
    if(!run.s.lures)return;
    jump=false;aim=!aim;notice='';tip=-1;refresh();
  }
  function look(){forecast=!forecast;notice='';tip=-1;refresh()}
  all('[data-a]').forEach(b=>b.onclick=()=>direction(Number(b.dataset.a)));
  $('#back').onclick=undo;$('#hint').onclick=()=>hint();$('#lure').onclick=lure;$('#look').onclick=look;
  $('#letter').onclick=findLetter;$('#relic').onclick=relic;
  canvas.addEventListener('pointermove',e=>{
    if(phase!=='play'||e.pointerType==='touch')return;
    const p=art.hit(e);if(p===hover)return;hover=p;describe();paint();
  });
  canvas.addEventListener('pointerleave',()=>{if(phase==='play'){hover=-1;describe();paint()}});
  canvas.addEventListener('click',e=>{
    if(phase!=='play')return;
    const p=art.hit(e),s=run.s;
    if(!E.valid(p))return;
    if(jump){
      const a=[6,7,8,9].find(v=>E.stepTarget(s,v)===p&&E.act(s,v));
      if(a)act(a);else $('#inspect').textContent='选金框格跃步，或按 R 取消。';
    }else if(aim){
      if(E.act(s,10+p))act(10+p);
      else $('#inspect').textContent='投掷点无效，请选金框格。';
    }else if(s.p===p)act(4);
    else if(E.near(s.p,p))act(E.face(s.p,p));
    else{notice='';hover=p;describe();paint()}
  });
  window.addEventListener('keydown',e=>{
    if(phase!=='play'||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
      e.target.closest?.('#arcade-chat,dialog,input,select,textarea,[contenteditable]'))return;
    const a=['KeyW','KeyD','KeyS','KeyA','Space','KeyE'].indexOf(e.code);
    const arrow=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.code);
    const fn={KeyQ:lure,KeyH:hint,KeyZ:undo,KeyF:look,KeyC:findLetter,KeyR:relic,Escape:aim?lure:jump?relic:pause}[e.code];
    if(a<0&&arrow<0&&!fn)return;
    e.preventDefault();
    if(fn)fn();else direction(Math.max(a,arrow));
  });
  window.addEventListener('resize',()=>{if(run)paint()});
  home();
})();
