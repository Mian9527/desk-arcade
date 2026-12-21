'use strict';
(()=>{
  const C=window.Cadence,$=s=>document.querySelector(s),menu=$('#menu'),popup=$('#popup');
  const band=new RainBand(),stage=new RainStage();
  const slot='cadence.progress.v1';
  let data=C.defaults();
  function warning(){ $('#warning').textContent='存储不可用，本次进度仅保留到关闭页面。' }
  try{data=C.read(localStorage.getItem(slot))}catch{warning()}
  function persist(){
    try{localStorage.setItem(slot,JSON.stringify(data))}catch{warning()}
  }
  let song=0,level=0,mix=0,shield=false,part=0,speed=1,loop=false;
  globalThis.window?.ArcadeSolo?.track?.('action',()=>game);
  let view='home',attempt,game,from,lead,cal=null,confirmStart;
  let currentMission=null,drill=null,weakest=null;
  const keys=new Map(),down=new Set();
  const hint=['按亮线敲击，金色菱形是重音。','每隔几拍多一声短回应。','每拍拆成三份，留意长短交替。','部分正拍提前，律动和急雨有密集合奏。','删去碎音，留出长按空间。'];
  const format=n=>n.toLocaleString('zh-CN');
  const pad=n=>String(n).padStart(2,'0');
  const signed=n=>(n>0?'+':'')+n+' ms';
  const beatName=a=>C.songs[a.song].name+' · '+(a.parts?'串烧':C.mixes[a.mix]);
  const opt=a=>C.mission(C.options(data.path.length,data.cycle,data.path,a.level,a.legacy)[a.side],a.shield);
  const stamps=n=>'<span class="stars" aria-label="'+n+' 星">'+[0,1,2].map(i=>'<i class="'+(i<n?'lit':'')+'"></i>').join('')+'</span>';
  const target=(o,r,live=false)=>{
    const m=C.objective(r,o);
    return '准度 '+o.target+'% · '+m.name+' '+(live?m.actual+'/'+m.need:'至少 '+m.need+' / '+m.total);
  };
  const action=(id,label,cls='',disabled=false)=>'<button data-do="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const buttonGroup=(id,items,index)=>'<div class="switch">'+items.map((v,i)=>'<button data-do="'+id+i+'" aria-pressed="'+(index===i)+'">'+v+'</button>').join('')+'</div>';
  const levels=()=>buttonGroup('level',C.levels,level);
  const scrollControl=()=>'<div class="stack scroll"><small>音符落速 · 不影响音乐速度和判定</small>'+
    buttonGroup('scroll',['0.85 倍','标准','1.2 倍'],[.85,1,1.2].indexOf(data.scroll))+'</div>';
  const heading=(label)=>'<div class="row"><b class="kicker">'+label+'</b>'+action('home','返回选曲','plain')+'</div>';
  function show(page,body){
    view=page;
    window.ArcadeSolo?.active(false);
    band.stop();
    document.body.classList.remove('playing');
    $('#live').hidden=true;
    menu.hidden=false;
    menu.innerHTML='<section class="'+(view==='home'?'hero':'sheet')+' stack">'+body+'</section>';
  }
  function home(){
    drill=null;
    const s=C.songs[song],locked=song>=data.open,best=data.bests[[song,level,mix].join('-')];
    const save=data.save;
    const resume=save?action('resumeSave','续演 · '+(save.side<0?'':'巡演 ')+C.songs[save.song].name+'　从第 '+(save.mark.bar+1)+' 小节开始','alt wide'):'';
    show('home',`
      <div>
        <div class="row"><div class="kicker">雨夜现场　/　四轨节奏</div>${action('book','挑战谱册','plain')}</div>
        <h1>雨巷<span>鼓点</span></h1>
        <p>音符落在亮线上时，按 D F J K 或点对应轨道。长条按住到底。</p>
      </div>
      <div class="track">
        <button data-do="prev" aria-label="上一首">‹</button>
        <div><h3><b>${pad(song+1)} / 06</b>　${s.name}</h3>
        <small>${s.style}　${s.bpm} BPM　${s.meter}　${Math.round(C.chart({song}).duration/1000)} 秒</small></div>
        <button data-do="next" aria-label="下一首">›</button>
      </div>
      ${levels()}
      <div class="row">
        <span class="note">${locked?'通关《'+C.songs[song-1].name+'》或巡演第 '+(song-2)+' 站解锁':best?'最高分　'+format(best):level?'双键合奏 · 建议键盘或多点触控':'准度达 60% 通关 · 可单指玩'}</span>
        ${action('mix','混音 · '+C.mixes[mix]+' ›','plain')}
      </div>
      <div class="actions">
        ${action('single','单曲开演','primary',locked)}
        ${action('tour','巡演路线','alt')}
        ${action('practice','分段练习','',locked)}
        ${resume}
      </div>`);
  }
  function book(){
    const scores=Object.values(data.bests);
    const cells=C.mixes.map((m,i)=>'<b>'+m+'</b>'+C.levels.map((l,j)=>{
      const score=data.bests[[song,j,i].join('-')];
      return action('select'+i+j,score===undefined?'—':Math.floor(score/10000)+'%',score>=960000?'alt':'',song>=data.open);
    }).join('')).join('');
    modal(`<h2>挑战谱册</h2>
      <p>六曲共 90 张谱，收集各谱的 S 评价。已通关 ${scores.filter(x=>x>=600000).length} 张，S 评价 ${scores.filter(x=>x>=960000).length} 张。</p>
      <div class="row">${action('before','‹')}<strong>${C.songs[song].name}</strong>${action('after','›')}</div>
      <div class="records"><span></span><span>入门</span><span>律动</span><span>急雨</span>${cells}</div>
      <small>显示历史最佳准度。96% 获得 S。点击已解锁曲目的格子切换谱面。</small>`);
  }
  function tour(){
    drill=null;
    if(data.bank<2)shield=false;
    const step=data.path.length;
    const count=data.runStars.reduce((a,b)=>a+b,0);
    const record=data.badges.reduce((a,b)=>a+b,0);
    const set=C.program(data.cycle,data.path).first;
    const ways=C.options(step,data.cycle,data.path,level).map((o,i)=>{
      const m=C.mission(o,shield);
      const s=C.songs[o.song],summary=C.summary(C.chart({...o,level}));
      const preview=o.parts?o.parts.map(v=>C.mixes[v]).join(' › '):step===4?
        (i?'将已收集的四段倒序演出。':'按收集顺序演出四段。'):hint[o.mix];
      return action('route'+i,`<span class="row"><strong>${i?'夜渡':'沿街'}　${beatName(o)}</strong>
        <b>${step===5?(i?'重组四段':'保留编排'):'+'+m.reward+' 灯火'}</b></span>
        <span class="row"><span>${target(m,summary)}</span>${stamps(data.badges[step*2+i])}</span>
        <small>${s.meter}　${s.bpm} BPM　${preview}</small>`,'choice');
    }).join('');
    show('tour',`
      ${heading('巡演路线　/　第 '+(data.cycle+1)+' 轮')}
      <div class="row"><h2>${C.stops[step]} · ${step===5?'压轴串烧':'选路'}</h2><strong class="teal">灯火　${data.bank} / 9</strong></div>
      <div class="rail">${C.stops.map((v,i)=>'<span class="'+(i<step?'past':i===step?'here':'')+'">'+v+(i<step?(data.path[i]?' · 渡':' · 街'):'')+'</span>').join('')}</div>
      <div class="setlist"><b>压轴</b>${[0,1,2,3].map(i=>'<span class="'+(i<set.length?'taken':'')+'">'+(C.mixes[set[i]]??'待选')+'</span>').join('')}</div>
      ${levels()}
      <p>${step<4?'前四站各选一段混音，花市决定顺序，天台连成一曲。前三站各解锁一首。':step===4?'这站决定压轴的演出顺序。沿街保留上方顺序，夜渡倒序。':'沿街按编排演出，夜渡会换序并加入一段新混音。每四小节换一次。'}点击路线立即开演。</p>
      ${ways}
      <div class="row">${action('shield',shield?'已点灯 · 取消':'点灯 · 消耗 2 灯火',shield?'alt':'',data.bank<2)}
      ${action('rules','巡演规则','plain')}</div>
      <small>本轮 ${count} / 18 星　·　最佳 ${data.bestTour} 星　·　路线集星 ${record} / 36</small>`);
  }
  function rules(){
    modal(`<h2>集满一巷星光</h2>
      <p>一站有两条路。准度达标，再完成指定次数就过站。失败不扣灯火，可以换路、换难度或练习薄弱乐句。</p>
      <p>重音要敲到正拍或稳拍。合奏要两键都命中，时差不超过 104 毫秒。长按要守到尾端。连击看最长的一段。</p>
      <p>过站得一星，不点灯加一星，准度达 88% 再加一星。两条路分别记最高星数，一轮最多 18 星，六站共 36 星可集。</p>
      <p>点灯让两项目标各降 10 个百分点，最低 5%，过站才扣 2 灯火。点灯后沿街和夜渡都只回 1 灯火。每轮末灯火重置，集星保留。</p>
      <p>天台把四段不同的混音接成完整演出。夜渡把第二段、第四段和第一段接在一起，最后换成未收集的第五种混音。串烧独立结算，不覆盖单曲纪录。</p>`,'返回选路');
  }
  function practice(){
    const medley=drill?.parts;
    if(medley)mix=medley[part];
    show('practice',`
      ${heading('分段练习')}
      <h2>${C.songs[song].name}</h2>
      ${levels()}
      ${medley?'<strong>串烧 · '+C.mixes[mix]+'</strong>':buttonGroup('remix',C.mixes,mix)}
      <p>${hint[mix]}　练习不计纪录，保留正式演出存档。</p>
      <strong>小节</strong>
      ${buttonGroup('part',['1–4','5–8','9–12','13–16'],part)}
      <strong>速度</strong>
      ${buttonGroup('speed',['65%','80%','原速'],[.65,.8,1].indexOf(speed))}
      <div class="actions">${action('loop',loop?'循环 开':'循环 关',loop?'alt':'')}${action('study','开始练习','primary')}</div>
      ${drill?action('rejoin',drill.side<0?'重试原曲':'重试本站','alt'):''}`);
  }
  function modal(body,close='关闭'){
    popup.innerHTML='<div class="stack">'+body+(close?action('close',close,'alt'):'')+'</div>';
    if(view==='pause'){
      // Keep the shared notes dialog above the pause sheet and leave chat focus intact.
      popup.setAttribute('open','');
      $('#live').inert=true;
    }else if(!popup.open)popup.showModal();
  }
  function close(){
    if(cal){cal=null;band.stop()}
    $('#live').inert=false;
    popup.close();
  }
  function help(){
    modal(`<h2>听雨落拍</h2>
    <p><b class="teal">D　F　J　K</b> 对应从左到右四轨。音符中心到亮线就按，鼠标或手指点轨道任意位置也行。首曲原奏入门前四拍依次按 D、F、J、K。</p>
    <p>菱形金边是重音。长条按到尾端碰线，金线相连的两键一起按，时差 104 毫秒以内算合奏。入门、律动、急雨最多同时用 1、2、3 指。</p>
    <p>正拍、稳拍、擦边分别得 100%、76%、38% 分值。漏拍或空击断连，空击扣四分之一个音符。敲击后轨道显示早晚毫秒数。</p>
    <p>当前${C.levels[level]}难度的正拍、稳拍和擦边时差依次为 ±${C.windows[level].join('、±')} 毫秒。轨道下方的白点居中表示同步，左早右晚。</p>
    <p>单曲准度 60% 过关，通关最新解锁曲再开下一首。巡演还要达到屏幕上的重音、连击、正拍、长按或合奏目标。双键有一键漏拍，这一组会断连。</p>
    <p>Esc 暂停。每四小节自动保存一次，暂停续演从当前乐句开头重来。只保留一场未完成的正式演出。按 B 打开随手记。</p>`,'明白了');
    window.ArcadeSolo?.guide?.('#popup .stack>h2');
  }
  function updateSound(){
    band.quiet(data.mute);
    $('#sound').textContent=data.mute?'声音 关':'声音 开';
    $('#quiet').textContent=data.mute?'开声':'静音';
  }
  function calibrate(){
    modal(`<h2>节拍校准</h2><p>点下方按钮开始。跟着每次闪光或鼓声点击，也可按空格。采集 8 拍的中位数，正值让判定线上的音符晚到。</p>
      <button id="tap" data-do="tap">开始打拍</button>
      <div class="row">${action('minus','− 10')}<strong id="offset"></strong>${action('plus','+ 10')}</div>
      ${action('reset','恢复 0 ms','plain')}${scrollControl()}`,'保存并返回');
    cal={start:null,last:0,taps:[],next:1};
    refreshOffset();
  }
  function refreshOffset(){ $('#offset').textContent=signed(data.offset);persist() }
  function stamp(e){
    const now=performance.now();
    let t=e?.timeStamp;
    if(t>1e12)t-=performance.timeOrigin;
    return Number.isFinite(t)&&t>0&&t>=now-180&&t<=now+1?Math.min(now,t):now;
  }
  function tap(at=performance.now()){
    if(!cal)return;
    if(cal.start===null){
      band.open();cal.start=performance.now();cal.taps=[];cal.last=0;cal.next=1;
      $('#tap').textContent='跟随下一拍点击';return;
    }
    const elapsed=at-cal.start,i=Math.round(elapsed/600),delta=elapsed-600*i;
    if(i<=cal.last||Math.abs(delta)>240)return;
    cal.last=i;cal.taps.push(delta);
    $('#tap').textContent=cal.taps.length+' / 8　'+signed(Math.round(delta));
    if(cal.taps.length===8){
      const x=cal.taps.sort((a,b)=>a-b);
      const stable=x[6]-x[1]<=105;
      if(stable)data.offset=Math.round((x[3]+x[4])/2);
      refreshOffset();cal.start=null;band.stop();
      $('#tap').classList.remove('flash');
      $('#tap').textContent=stable?'已校准 · 再测一次':'节拍不稳 · 保留原值，请重测';
    }
  }
  function calibrating(now){
    const ms=now-cal.start;
    while(cal.next*600<ms+140){
      const delay=cal.next++*600-ms;
      if(delay>=-50)band.note('drum',240,170,.45,delay);
    }
    $('#tap').classList.toggle('flash',ms>=600&&ms%600<110);
  }
  function begin(a){
    if(!a.study&&data.save){
      confirmStart=a;
      modal('<h2>切换演出？</h2><p>当前未完成的《'+C.songs[data.save.song].name+'》将从头再来。已通过的巡演站点与纪录都会保留。</p>'+action('confirm','开始新演出','primary'),'保留存档');
      return;
    }
    play(a);
  }
  function save(){
    if(!attempt.study){
      data.save={...attempt,mark:game.mark};
      persist();
    }
  }
  function play(a,mark,repeat=false){
    if(popup.open)close();
    attempt={song:a.song,level:a.level,mix:a.mix,side:a.side,shield:a.shield,study:!!a.study,parts:a.parts??null,legacy:!!a.legacy};
    if(a.study)Object.assign(attempt,{start:a.start,count:4,speed:a.speed});
    const c=C.chart(attempt);
    game=new C.Round(c,mark);
    from=game.mark.bar*c.barMs;
    lead=repeat?c.countIn.at(-2):c.countIn[0];
    view='live';keys.clear();down.clear();
    menu.hidden=true;$('#live').hidden=false;
    document.body.classList.add('playing');
    document.activeElement?.blur();
    currentMission=a.side<0?null:opt(attempt);
    $('#track').textContent=beatName(attempt);
    $('#goal').textContent=a.study?'练习 · '+(a.start+1)+'–'+(a.start+4)+' 小节':a.side<0?C.levels[a.level]+' · 准度 60%':target(currentMission,game.result(),true);
    stage.fit();
    save();
    window.ArcadeSolo?.active(true);
    band.start(c,from,lead);
  }
  function pause(){
    if(cal?.start!=null){cal.start=null;band.stop();$('#tap').textContent='重新校准';$('#tap').classList.remove('flash')}
    if(view!=='live')return;
    view='pause';keys.clear();down.clear();band.stop();
    window.ArcadeSolo?.active(false);
    save();
    modal(`<b class="kicker">暂停演出</b><h2>${beatName(attempt)}</h2>
    <p>继续将从第 ${game.chart.start+game.mark.bar+1} 小节重新倒数。此乐句的分数也会重算。</p>
    ${scrollControl()}
    ${action('continue','继续演奏','primary')}
    <div class="actions">${action('retry','从头再来')}${action('exit',attempt.study?'返回练习':'保存并退出')}</div>`,null);
  }
  function complete(r){
    const a=attempt;
    if(a.study&&loop){play(a,null,true);return}
    const tourRun=a.side>=0,mission=currentMission;
    weakest=C.weakPart(game,mission?.goal);
    const outcome=a.study?null:C.settle(data,a,r);
    if(outcome?.win&&tourRun)shield=false;
    if(outcome)persist();
    const hits=r.total-r.miss;
    const label=a.study?'乐句完成':outcome.final?'巡演圆满':outcome.win?(tourRun?'过站成功':'演出成功'):'未达目标';
    let report=outcome?.opened?'新曲解锁 · '+C.songs[data.open-1].name+'。 ':'';
    if(tourRun){
      const obj=C.objective(r,mission);
      report+='准度目标 '+mission.target+'%，'+obj.name+'完成 '+obj.actual+' / '+obj.need+'。';
      if(outcome.win)report+=outcome.final?'本轮共 '+outcome.totalStars+' 星，最佳 '+data.bestTour+' 星。':'灯火余量 '+data.bank+'。';
    }
    if(outcome&&!outcome.win&&weakest)report+='建议慢练第 '+(4*weakest.part+1)+'–'+(4*weakest.part+4)+' 小节。';
    if(!tourRun&&!a.study)report+='单曲目标 60%。';
    const cells=[['准度',r.acc+'%'],['最长连击',r.best],['平均时差',hits?signed(Math.round(r.delta/hits)):'—'],['正拍',r.perfect],['稳拍 / 擦边',r.good+' / '+r.near],['漏拍 / 空击',r.miss+' / '+r.stray]];
    show('result',`
      <div class="row"><b class="kicker">${label}</b>${action('home','返回选曲','plain')}</div>
      <div class="row"><div><small>${beatName(a)}　${C.levels[a.level]}</small>
      <h2>${format(r.score)}</h2><small>${a.study?'练习不计纪录':a.parts?'天台串烧':r.score>outcome.prior?'个人新纪录':'最佳 '+format(outcome.prior)}</small></div><span class="rank">${r.grade}</span></div>
      ${tourRun&&outcome.win?'<div class="row">'+stamps(outcome.stars)+'<small>本轮 '+outcome.totalStars+' / 18 星</small></div>':''}
      <div class="statline">${cells.map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')}</div>
      <p>重音 ${r.accent}/${r.heavy}　长按 ${r.holds}/${r.long}　${r.duets?'合奏 '+r.pairs+'/'+r.duets+'　':''}偏早 ${r.early}　偏晚 ${r.late}</p>
      <p>${report}</p>
      <div class="actions">
      ${tourRun?action('tour',outcome.win?'继续巡演':'重新选路','primary'):action('practice','分段练习','alt')}
      ${tourRun&&outcome.win?(a.parts?action('book','挑战谱册'):action('encore','单曲返场','',a.song>=data.open)):action('retry','再来一次',tourRun?'alt':'primary')}
      ${outcome&&!outcome.win?action('weak','练薄弱段'):''}
      ${a.study&&drill?action('rejoin',drill.side<0?'重试原曲':'重试本站','alt'):''}
      ${!a.study&&!tourRun&&outcome.win&&song+1<data.open?action('nextSong','下一曲'):''}
      </div>`);
  }
  function command(id){
    const single=()=>({song,level,mix,side:-1,shield:false});
    if(id.startsWith('scroll')){
      data.scroll=[.85,1,1.2][+id.at(-1)];persist();
      const control=popup.querySelector('.scroll');
      control.outerHTML=scrollControl();
      return;
    }
    if(id.startsWith('level')){
      level=+id.at(-1);
      ({home,tour,practice})[view]();return;
    }
    if(id.startsWith('route')){
      begin(C.entry(data,+id.at(-1),level,shield));return;
    }
    if(id.startsWith('select')){mix=+id.at(-2);level=+id.at(-1);close();home();return}
    if(id.startsWith('remix')){mix=+id.at(-1);practice();return}
    if(id.startsWith('part')){part=+id.at(-1);practice();return}
    if(id.startsWith('speed')){speed=[.65,.8,1][+id.at(-1)];practice();return}
    switch(id){
      case 'book':book();break;
      case 'before':case 'after':song=(song+(id==='before'?5:1))%6;home();book();break;
      case 'prev':song=(song+5)%6;home();break;
      case 'next':song=(song+1)%6;home();break;
      case 'nextSong':song++;begin(single());break;
      case 'mix':mix=(mix+1)%5;home();break;
      case 'single':begin(single());break;
      case 'tour':tour();break;
      case 'rules':rules();break;
      case 'home':home();break;
      case 'shield':shield=!shield;tour();break;
      case 'practice':practice();break;
      case 'weak':
        drill=attempt;song=drill.song;level=drill.level;mix=drill.mix;
        part=weakest?.part??0;speed=.8;loop=false;practice();break;
      case 'rejoin':{
        const a=drill;drill=null;level=a.level;mix=a.mix;song=a.song;begin(a);break;
      }
      case 'loop':loop=!loop;practice();break;
      case 'study':begin({...single(),study:true,start:part*4,speed,legacy:!!drill?.legacy});break;
      case 'retry':play(attempt);break;
      case 'encore':song=attempt.song;level=attempt.level;mix=attempt.mix;play(single());break;
      case 'resumeSave':{
        const a=data.save;
        if(a.side<0){song=a.song;mix=a.mix}
        level=a.level;shield=a.shield;
        play(a,a.mark);break;
      }
      case 'confirm':play(confirmStart);break;
      case 'continue':play(attempt,game.mark);break;
      case 'exit':close();attempt.study?practice():home();break;
      case 'close':close();break;
      case 'minus':case 'plus':case 'reset':
        data.offset=id==='reset'?0:C.clamp(data.offset+(id==='plus'?10:-10),-240,240);
        refreshOffset();break;
      case 'tap':tap();break;
    }
  }
  function click(e){
    const btn=e.target.closest?.('[data-do]');
    if(btn?.dataset.do==='tap'&&e.detail>0)return;
    if(btn&&!btn.disabled)command(btn.dataset.do);
  }
  menu.addEventListener('click',click);
  popup.addEventListener('pointerdown',e=>{
    if(cal&&e.button===0&&e.target.closest?.('#tap')){
      e.preventDefault();tap(stamp(e));
    }
  });
  popup.addEventListener('click',click);
  popup.addEventListener('cancel',e=>{e.preventDefault();if(view!=='pause')close()});
  $('#help').addEventListener('click',help);
  $('#adjust').addEventListener('click',calibrate);
  for(const id of ['#sound','#quiet'])$(id).addEventListener('click',()=>{
    data.mute=!data.mute;updateSound();persist();
  });
  $('#pause').addEventListener('click',pause);
  function clock(e){return Math.max(game.time,band.now(stamp(e))-data.offset)}
  function press(id,lane,e){
    if(view!=='live'||keys.has(id))return;
    keys.set(id,lane);if(down.has(lane))return;
    down.add(lane);
    const ok=game.hit(lane,clock(e));
    band.strike(lane,ok,ok&&game.log.at(-1)?.heavy);
  }
  function release(id,e){
    if(view!=='live'||!keys.has(id))return;
    const lane=keys.get(id);keys.delete(id);
    if([...keys.values()].includes(lane))return;
    down.delete(lane);game.release(lane,clock(e));
  }
  const board=$('#board');
  board.addEventListener('contextmenu',e=>e.preventDefault());
  board.addEventListener('pointerdown',e=>{
    if(view!=='live'||e.button!==0)return;
    e.preventDefault();
    const box=board.getBoundingClientRect();
    board.setPointerCapture(e.pointerId);
    press(e.pointerId,C.clamp(Math.floor((e.clientX-box.left)*4/box.width),0,3),e);
  });
  board.addEventListener('pointerup',e=>release(e.pointerId,e));
  for(const evt of ['pointercancel','lostpointercapture'])board.addEventListener(evt,e=>{
    if(keys.has(e.pointerId))pause();
  });
  const ignore=e=>e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable=true]');
  window.addEventListener('keydown',e=>{
    if(ignore(e))return;
    if(popup.open){
      if(cal&&e.code==='Space'){e.preventDefault();if(!e.repeat)tap(stamp(e))}
      return;
    }
    if(view!=='live'||document.querySelector('dialog[open]'))return;
    const lane=['KeyD','KeyF','KeyJ','KeyK'].indexOf(e.code);
    if(e.code==='Escape'||lane>=0){
      e.preventDefault();
      if(!e.repeat)e.code==='Escape'?pause():press(e.code,lane,e);
    }
  });
  window.addEventListener('keyup',e=>release(e.code,e));
  for(const evt of ['blur','arcade-pause','pagehide'])window.addEventListener(evt,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  let last=0,previous='';
  function frame(ms){
    if(view==='live'){
      const raw=band.now(),t=raw-data.offset;
      band.schedule(raw);
      // Give already stamped input events a short delivery margin. Hit feedback
      // is immediate and the actual grade windows never expand with frame rate.
      game.advance(t-48);
      for(const event of game.log){
        if(!event.sounded&&(event.held||event.pair)&&event.grade!=='miss'){
          event.sounded=true;
          if(t-event.time<100)band.chime(event.tone,event.pair);
        }
      }
      if(!attempt.study&&game.mark.bar!==data.save.mark.bar)save();
      const r=game.result();
      if(r.done)complete(r);
      else{
        const label=format(r.score)+' 分';
        if(previous!==label){$('#score').textContent=label;previous=label}
        if(currentMission){
          const request=target(currentMission,r,true);
          if($('#goal').textContent!==request)$('#goal').textContent=request;
        }
        if(attempt.parts){
          const section=C.clamp(Math.floor(t/game.chart.barMs/4),0,3);
          const partLabel='串烧 '+(section+1)+'/4 · '+C.mixes[attempt.parts[section]];
          if($('#track').textContent!==partLabel)$('#track').textContent=partLabel;
        }
        const accuracy=r.perfect+r.good+r.near+r.miss?r.runningAcc+'%':'—';
        const chain=r.combo+' 连击 · '+accuracy;
        if($('#chain').textContent!==chain)$('#chain').textContent=chain;
        $('#progress').value=C.clamp(t/game.chart.duration,0,1);
        stage.draw(game,t,from,lead,down,data.scroll);
      }
    }else if(view!=='pause'&&ms-last>41){stage.weather(ms);last=ms}
    if(cal?.start!=null)calibrating(performance.now());
    requestAnimationFrame(frame);
  }
  updateSound();home();requestAnimationFrame(frame);
})();
