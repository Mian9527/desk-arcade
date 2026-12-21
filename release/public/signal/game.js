'use strict';
(()=>{
const $=id=>document.getElementById(id);
const E=window.Signal;
const key='signal.radio.v1';
let storeOK=true,raw='';
try{raw=localStorage.getItem(key)}catch{storeOK=false}
const data=E.restore(raw);
globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>state);
let page='home',mode='',scene,state,checked,tool='-',cursor=12,suggest=-1,beat=0,timer=null,speed=1;
let audio=null,paused=false,finished=false,buttons=[],cancel=null;
const names=[['初灯小径','交汇溪流','钟摆林地','回声峡谷','繁星湿地','黎明山顶'],
  ['夜露灯语','风穿栈桥','巡林修缮','最后一班']];
const styleNames={free:'自由接线',fix:'旧台抢修',wind:'追风调频',relay:'接力连播'};
const styleInfo={
  free:'从空插板开始。选一个频段，每次都会抽取不同的分流、交叉或合流任务。',
  fix:'一座旧台错接了几格。在备件限额内修好它。反复调同一格只算一次，复原就退还备件。',
  wind:'同一套接线要经得住不同风向。比较前两期相同的光源，找到哪些灯接到了风口。',
  relay:'连续值守三班，下一班直接继承你交出的线路。两次选路，走溪岸多一枚备件，走风脊遇变风、额外得两分。满分 13。'
};
let dialStyle=data.radio?.style||'free',seriesPoints=0;
const tempos=[880,470,240],pace=['慢速','常速','快速'];
const sfx=(pitch=440,length=.12,delay=0)=>{
  if(data.mute||!audio||audio.state!=='running')return;
  try{
    const t=audio.currentTime+delay, tone=audio.createOscillator(),env=audio.createGain();
    tone.type='sine';tone.frequency.setValueAtTime(pitch,t);
    env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(.055,t+.012);
    env.gain.exponentialRampToValueAtTime(.0001,t+length);
    tone.connect(env).connect(audio.destination);tone.start(t);tone.stop(t+length+.01);
  }catch{}
};
function unlockAudio(){
  if(data.mute)return;
  try{
    if(!audio)audio=new AudioContext();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
document.addEventListener('pointerdown',unlockAudio,{passive:true});
function save(){
  try{localStorage.setItem(key,JSON.stringify(data));storeOK=true}catch{storeOK=false}
  $('local').textContent=storeOK?'进度与纪录自动保存在本机':'存储不可用，本次进度仅保留在当前页面';
  $('local').classList.toggle('bad',!storeOK);
}
function recordDraft(){
  if(mode==='trail')data.drafts[scene.id]=state;
  if(mode==='random')data.radio.state=state;
  if(mode!=='quick')save();
}
function setActive(value){window.ArcadeSolo?.active(value)}
function stop(){
  clearInterval(timer);timer=null;
  $('run').textContent='循环';$('run').classList.remove('active');
}
function show(id){
  stop();page=id;paused=false;finished=false;
  for(const s of ['home','map','tuner','play'])$(s).hidden=s!==id;
  $('pause').hidden=id!=='play';
  setActive(id==='play');
  window.scrollTo(0,0);
}
function popup(title,body,choices,onCancel,wide=false){
  stop();paused=true;setActive(false);
  $('modal').classList.toggle('wide',wide);
  $('heading').textContent=title;$('body').innerHTML=body;
  $('actions').innerHTML=choices.map(([text],i)=>'<button data-action="'+i+'" class="'+(i?'':'amber')+'">'+text+'</button>').join('');
  buttons=choices;cancel=onCancel||choices[0][1];
  if(!$('modal').open)$('modal').showModal();
  $('actions').firstElementChild.focus({preventScroll:true});
  $('modal').scrollTop=0;
}
function dismiss(fn){
  $('modal').close();
  paused=false;
  fn?.();
  if(page==='play'&&!paused&&!finished)setActive(true);
}
$('modal').addEventListener('cancel',e=>{e.preventDefault();dismiss(cancel)});
$('actions').onclick=e=>{
  const button=e.target.closest('[data-action]');
  if(button)dismiss(buttons[Number(button.dataset.action)][1]);
};
function home(){
  show('home');
  $('progress').textContent=data.records.filter(Boolean).length+' / '+E.stations.length+' 站 · 两篇可选';
  $('randominfo').textContent=data.radio?'续接 · '+styleNames[data.radio.style]:'自由 · 抢修 · 追风 · 接力';
  $('local').textContent=storeOK?'巡台与随机局自动保存在本机':'本机存储不可用，仅本页有效';
}
const stars=n=>'✦'.repeat(n)+'✧'.repeat(3-n);
function map(){
  show('map');
  const night=data.mapPage===1,offset=night?E.chapter:0,end=night?E.stations.length:E.chapter;
  const records=data.records.slice(offset,end);
  $('total').textContent='本篇萤光 '+records.reduce((n,r)=>n+(r?.stars||0),0)+' / '+(3*records.length);
  document.querySelectorAll('[data-map]').forEach(b=>b.classList.toggle('active',+b.dataset.map===data.mapPage));
  $('chapterinfo').textContent=(night?'夜航从第 17 站独立开始。先认识捕闪、余辉和轮值，再穿过风口，修复旧台。':'初次玩从第 01 站开始。想挑战进阶机关可直接切换夜航篇。')+
    ' 每区任选两站通关，前往下一区。';
  $('routes').innerHTML=names[data.mapPage].map((name,k)=>{
    const start=offset+k*3,open=E.unlocked(data.records,start);
    const block=E.stations.slice(start,Math.min(start+3,end));
    const count=block.filter(s=>data.records[s.id]).length;
    return '<div class="route"><strong>'+name+'<small>'+(open?count+' / '+block.length+' 已通':'前区通两站解锁')+'</small></strong>'+
      block.map(s=>{
        const r=data.records[s.id],draft=data.drafts[s.id];
        return '<button data-station="'+s.id+'" '+(open?'':'disabled')+' class="'+(r?'done':'')+'">'+
          String(s.id+1).padStart(2,'0')+' '+s.title+'<small>'+(draft?'续接 · ':'')+(r?stars(r.stars):
            s.base?'抢修 · '+s.limit+' 备件':hasWind(s)?'追风 · '+s.phases.length+' 期':s.phases.length+' 期 · '+s.beats+' 拍')+'</small></button>';
      }).join('')+'</div>';
  }).join('');
}
function tuner(){
  show('tuner');
  const r=data.radio;
  $('resume').innerHTML=r?'<button data-go="resume" class="amber">'+(r.waiting?'继续选路':'继续调频')+
    '<small>'+styleNames[r.style]+' · '+E.journey(r).station.title+'</small></button>':'';
  $('invalid').textContent='';
  $('history').hidden=!data.recent.length;
  $('recent').innerHTML=data.recent.map(item=>{
    const spec=E.parseCode(item.code),unit=spec.style==='relay'?' 分':' 枚';
    return '<button data-code="'+item.code+'"><span>'+E.tiers[spec.tier]+' · '+styleNames[spec.style]+
      '　<b>'+item.code+'</b></span><small>最佳 '+item.score+unit+' · '+item.spent+' 电'+(item.changed?' · '+item.changed+' 备件':'')+'</small></button>';
  }).join('');
  tune(dialStyle);
}
function tune(style){
  dialStyle=style;
  document.querySelectorAll('[data-style]').forEach(b=>b.classList.toggle('active',b.dataset.style===style));
  $('styleinfo').textContent=styleInfo[style];
  $('needle').className=style;
  $('tiers').innerHTML=E.tiers.map((v,i)=>{
    const n=style==='wind'?Math.max(2,i+1):i+1;
    const info=style==='relay'?'完成 '+data.series[i].wins+' 次 · 最佳 '+data.series[i].best+' / 13':n+' 期 · 本档已通 '+data.counts[i]+' 局';
    return '<button data-tier="'+i+'">'+v+' · '+['入门','进阶','高手'][i]+'<small>'+info+'</small></button>';
  }).join('');
}
function begin(spec){
  data.radio={edition:2,style:dialStyle,legs:[],...spec};
  dialStyle=data.radio.style;
  resumeRandom();
}
function random(tier){begin({tier,seed:Math.floor(Math.random()*4294967296)})}
function resumeRandom(){
  const r=data.radio;
  const journey=E.journey(r);
  seriesPoints=journey.points;
  if(r.waiting)return chooseRoute(journey.station,r.state);
  start('random',journey.station,r.state);
}
function confirmTune(next){
  if(data.radio)popup('换一个频段？','<p>正在进行的随机局和接力进度会被替换。累计纪录保留。</p>',[['开始新局',next],['取消']],()=>{});
  else next();
}
$('replay').onclick=()=>{
  const spec=E.parseCode($('code').value);
  if(!spec){$('invalid').textContent='题号格式有误，示例 F23-1B。';return}
  confirmTune(()=>begin({...spec,replay:true}));
};
$('code').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('replay').click()}});
function trail(i,replay=false){
  if(!E.unlocked(data.records,i))return;
  data.mapPage=Number(i>=E.chapter);
  const best=data.records[i];
  const draft=replay?null:data.drafts[i];
  start('trail',E.stations[i],draft);
  if(best&&!draft&&!replay)message('本站已通，尝试节省电量或不看提示。重接菜单可取回最佳线路。');
}
function quick(i=0){start('quick',E.stations[i])}
function back(){
  if(mode==='trail')map();
  else if(mode==='random')tuner();
  else home();
}
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||paused||b.disabled)return;
  const d=b.dataset;
  if(d.go)({home,quick,trail:map,random:tuner,resume:resumeRandom})[d.go]();
  if(d.map!=null){data.mapPage=+d.map;save();map()}
  if(d.station!=null)trail(+d.station);
  if(d.style!=null)tune(d.style);
  if(d.tier!=null)confirmTune(()=>random(+d.tier));
  if(d.code!=null){
    const spec=E.parseCode(d.code);
    if(spec)confirmTune(()=>begin({...spec,replay:true}));
  }
});
const hasWind=s=>s.phases.some(p=>Object.keys(p.wind).length>0);
const weather=p=>Object.entries(p.wind).map(([i,c])=>E.address(+i)+' '+E.winds[c]).join('、')||'静风';
function briefing(s){
  if(s.brief)return s.brief;
  if(s.base)return '原机已接好。用 '+s.limit+' 枚备件修正灯谱，改同一格只算一次，复原退还。';
  if(hasWind(s))return '比较前两期，光源相同。让需要变化的光从蓝色风口经过。';
  if(s.style==='relay')return '三班接力从这里开始。下一班会继承你这次的线路，尽量留下好改的接法。';
  return '将左侧光源接到右侧标号灯，'+(s.phases.length>1?'同一线路须通过全部 '+s.phases.length+' 期。':'每一拍都要和目标相同。')+' 参考耗电 '+s.par+'。';
}
function start(kind,s,draft){
  mode=kind;scene=s;state=E.resume(s,draft);
  beat=0;suggest=-1;cursor=s.id===0||s.id===1?12:s.base?s.base.search(/[^.#]/):s.initial.indexOf('.');
  tool=s.id===0?'1':s.id===1?'p':'-';
  show('play');
  $('back').textContent='‹ '+({trail:'巡台图',quick:'主菜单',random:'选频'})[mode];
  $('title').textContent=(mode==='quick'?'练习 '+(s.id+1)+' · ':mode==='trail'?String(s.id+1).padStart(2,'0')+' · ':'')+s.title;
  $('original').hidden=!s.base;
  $('parts').classList.toggle('advanced',s.advanced);
  $('keys').textContent='左键安装 · 点同款旋转 · 右键拆除　/　方向键定位 · '+(s.advanced?'1–9、0、-、=':'1–9')+' 选件 · 回车安装 · R 转向 · Z 撤销 · 空格循环 · Esc 暂停';
  refresh();
  if(checked.won)return message('已恢复吻合的接线。可直接发报，或留样后试试更省电的解法。');
  message(s.id===0?'先点 C3 装「延迟 +1」，再点发报验收。金色是目标，绿色是实收。':
    s.id===1?'点 C3 分一束给上排。点已装的同款元件，可切换分叉方向。':
    s.id===2?'斜接把光送至相邻行。试试在 B2 用向下斜接，让 C3 翻转亮灭，再延迟两拍。':
    (draft?'已续接。':'')+briefing(s));
}
function message(text,error=false){
  $('prompt').textContent=text+(!storeOK?'（存储不可用）':'');
  $('prompt').classList.toggle('bad',error);
}
function symbol(c){
  let lines,word='';
  const d='up'.includes(c)?-1:1;
  switch(c){
    case '-':lines='M1 16H46m-7-6 7 6-7 6';break;
    case 'd':case 'u':case 'p':case 'q':
      lines='M1 16H18L38 '+(16+12*d)+'m-8 0h8v'+(-8*d)+('pq'.includes(c)?'M18 16H46m-6-5 6 5-6 5':'');break;
    case 'n':lines='M1 16H11V5L31 16 11 27V16M39 16H47M39 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0';break;
    case 'g':lines='M2 25H16V7H46M11 15L16 7 21 15M30 25V17H38V25';break;
    case 'h':lines='M2 7H16V25H46M11 17L16 25 21 17M30 15V7H38V15';break;
    case 'j':lines='M2 14H9V4H23V14H46M2 28H9V18H37V28H46';break;
    case 'k':lines='M2 14H9V4H37V14H46M2 28H23V18H37V28H46';break;
    case 'm':case 'l':lines='M1 7H14L32 25H46M1 25H14L32 7H46'+(c==='m'?'M4 3V11M8 3V11':'M4 21V29M8 21V29');break;
    case '&':lines='M1 10H12M1 22H12M12 4H24A12 12 0 0 1 24 28H12ZM36 16H47';break;
    case 'x':case '|':lines='M1 10H13M1 22H13M11 4Q20 16 11 28Q32 28 39 16Q32 4 11 4ZM39 16H47'+(c==='x'?'M5 4Q14 16 5 28':'');break;
    default:
      if('123'.includes(c)){
        lines='M1 16H7V4H41V28H7V16M41 16H47';word='+'+c;
      }else{
        lines='M1 16H9M39 16H47M24 2A14 14 0 1 1 23.9 2';
        word=['奇','偶','1/3','2/3','3/3']['abcef'.indexOf(c)];
      }
  }
  return '<svg viewBox="0 0 48 32" aria-hidden="true"><path d="'+lines+'" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'+
    (word?'<text x="24" y="21" text-anchor="middle" font-weight="bold" fill="currentColor" font-size="14">'+word+'</text>':'')+'</svg>';
}
const current=()=>checked.results[state.phase];
function strip(v){
  if(v==null)return '';
  let html='';
  for(let i=0;i<scene.beats;i++)html+='<b class="'+(E.bit(v,i)?'on ':'')+(i===beat?'now':'')+'"></b>';
  return '<div class="strip">'+html+'</div>';
}
function port(row,end){
  const phase=scene.phases[state.phase],v=end?phase.goal[row]:phase.source[row];
  if(v===null)return '<div class="port blank">'+(end?'·':row+1)+'</div>';
  const on=E.bit(end?current().outputs[row]:v,beat);
  return '<div class="port '+(end?'end ':'')+(on?'live':'')+'">'+(end?'灯':'源')+(row+1)+strip(v)+'</div>';
}
function paintBoard(){
  const path=current();
  $('wires').innerHTML=path.wires.map(({col,row,dy,value})=>{
    const x=(col+1)*100+50,y=row*100+50,ny=y+100*dy;
    return '<path d="M'+x+' '+y+' C'+(x+74)+' '+y+' '+(x+26)+' '+ny+' '+(x+100)+' '+ny+'" class="'+(E.bit(value,beat)?'lit':'')+'"/>';
  }).join('');
  const focused=document.activeElement?.dataset?.cell;
  let html='';
  for(let r=0;r<5;r++){
    html+=port(r,false);
    for(let col=0;col<5;col++){
      const i=r*5+col,c=state.board[i],v=path.values[i],empty=c==='.',fixed=scene.initial[i]!=='.';
      const gust=scene.phases[state.phase].wind[i],changed=checked.changed.includes(i);
      const title=E.address(i)+' '+E.label(c)+(fixed?' · 固定':'')+(gust?' · 风口'+E.winds[gust]:'')+
        (changed?' · 原件'+E.label(scene.base[i]):'');
      html+='<button data-cell="'+i+'" tabindex="'+(i===cursor?0:-1)+'" class="slot'+
        (c==='#'?' stump':empty?'':' filled')+(fixed&&c!=='#'?' fixed':'')+(i===cursor?' here':'')+(i===suggest?' suggest':'')+
        (path.faults.includes(i)?' fault':'')+(E.bit(v,beat)?' live':'')+(gust?' gust':'')+(changed?' changed':'')+'" aria-label="'+title+'" title="'+title+'">'+
        (gust?'<span class="windtag">'+({n:'反',1:'+1',a:'奇',b:'偶'})[gust]+'</span>':'')+
        (c==='#'?'<svg viewBox="0 0 36 32" aria-hidden="true"><path d="M18 27Q0 26 4 10Q20 11 18 27M18 24Q14 6 33 4Q35 20 18 24" fill="currentColor"/><path d="M19 31Q14 23 27 10M18 27L9 15" fill="none" stroke="#49372f" stroke-width="2"/></svg>':empty?E.address(i):symbol(c)+strip(v))+'</button>';
    }
    html+=port(r,true);
  }
  $('slots').innerHTML=html;
  if(focused!=null)$('slots').querySelector('[data-cell="'+focused+'"]').focus({preventScroll:true});
  const value=path.values[cursor],code=state.board[cursor],inputs=path.pins[cursor].length;
  $('readout').textContent=E.address(cursor)+' · '+E.label(code)+(checked.changed.includes(cursor)?'（原 '+E.label(scene.base[cursor])+'）':'')+'　'+(code==='#'?'树结不可安装':
    (scene.initial[cursor]!=='.'?'固定 · ':'')+inputs+' 束进入'+(value===null?
      path.faults.includes(cursor)?' · '+(E.dual(code)?'此处需要正好两束光':'同格多束光，需要逻辑门'):' · 未输出':
      '　输出 '+Array.from({length:scene.beats},(_,i)=>E.bit(value,i)).join('')));
  paintProbe();
}
function paintProbe(){
  $('probe').hidden=tool!=='probe';
  if(tool!=='probe')return;
  const path=current();
  const lines=path.pins[cursor].map((v,i)=>['入'+(i+1),v]);
  if(scene.phases[state.phase].wind[cursor])lines.push(['风前',path.raw[cursor]]);
  lines.push(['输出',path.values[cursor]]);
  $('probe').innerHTML=lines.map(([text,v])=>{
    const bars=Array.from({length:scene.beats},(_,i)=>
      '<i data-tick="'+i+'" class="'+(v===null?'broken':E.bit(v,i)?'on':'')+(beat===i?' now':'')+'"></i>').join('');
    return '<div class="wave"><span>'+text+'</span><div>'+bars+'</div></div>';
  }).join('');
}
function paintScope(){
  const path=current();
  let html='';
  scene.phases[state.phase].goal.forEach((v,row)=>{
    if(v==null)return;
    const value=path.outputs[row];
    let a='',b='';
    for(let i=0;i<scene.beats;i++){
      const want=E.bit(v,i),got=E.bit(value,i),now=i===beat?' now':'';
      a+='<i data-tick="'+i+'" class="'+(want?'on':'')+now+'"></i>';
      b+='<i data-tick="'+i+'" class="'+(value==null?'broken':(got?'on ':'')+(want!==got?'wrong':''))+now+'"></i>';
    }
    html+='<div class="wave"><span>灯'+(row+1)+'</span><div class="goal">'+a+'</div><span class="actual">'+(value===null?path.pins[25+row].length?'混线':'断线':'实收')+'</span><div>'+b+'</div></div>';
  });
  $('waves').innerHTML=html;
  $('beat').textContent=(beat+1)+' / '+scene.beats+' 拍';
}
function paintParts(){
  paintProbe();
  const focus=document.activeElement?.dataset?.part;
  $('parts').innerHTML=E.parts.slice(0,scene.advanced?12:9).map(([codes,name,price],i)=>{
    const active=codes.includes(tool),code=active?tool:codes[0];
    return '<button data-part="'+i+'" class="chip'+(active?' selected':'')+'" aria-pressed="'+active+'" title="'+E.label(code)+' · 耗电 '+price+'">'+
      symbol(code)+'<span>'+name+'</span><sup>'+price+'</sup></button>';
  }).join('');
  if(focus!=null)$('parts').children[focus]?.focus({preventScroll:true});
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('selected',b.dataset.tool===tool));
  $('description').textContent=E.part[tool]?E.label(tool)+' · '+E.part[tool][2]+' 电　'+E.part[tool][3]:
    tool==='erase'?'点已装元件拆除，重新选件结束。':tool==='probe'?'点格子看每束输入和输出，点灯条定位到某一拍。':
    tool==='restore'?'点带铜色标记的格子，退回本班开始时的元件和备件。':'点插板上已有的元件切换方向或档位。';
}
function paint(){
  paintBoard();paintScope();
}
function refresh(){
  checked=E.evaluate(scene,state.board);
  const over=scene.base&&checked.changed.length>scene.limit;
  $('budget').textContent='耗电 '+checked.spent+' / '+scene.budget+'　参考 '+scene.par+
    (scene.base?'　备件 '+checked.changed.length+' / '+scene.limit:'');
  $('budget').classList.toggle('bad',checked.spent>scene.budget||over);
  const tags=[];
  if(mode==='random')tags.push('题号 '+E.dialCode(data.radio));
  if(scene.style==='relay')tags.push('第 '+((scene.round||0)+1)+' / 3 班 · 已得 '+seriesPoints+' 分'+(scene.route==='wind'?' · 加奖 2 分':''));
  if(hasWind(scene))tags.push('本期风向 · '+weather(scene.phases[state.phase]));
  if(scene.base)tags.push('改动 '+(checked.changed.map(E.address).join('、')||'无')+' · 参考 '+scene.target+' 格');
  $('conditions').hidden=!tags.length;
  $('conditions').textContent=tags.join('　');
  $('undo').disabled=!state.undo.length;
  $('phases').innerHTML=checked.results.map((r,i)=>'<button data-phase="'+i+'" class="'+(state.phase===i?'active':'')+'">'+(i+1)+'期'+(!r.wrong.length?' ✓':'')+'</button>').join('');
  $('send').textContent=checked.won?'发报验收　✓':'发报验收';
  $('compare').textContent=state.snapshot?'对照留样':'全期对照';
  paintParts();paint();recordDraft();
}


function feedback(){
  const {failed,spent,won}=checked;
  if(scene.base&&checked.changed.length>scene.limit)return message('备件超出 '+(checked.changed.length-scene.limit)+' 枚。用「复原」点改过的格子，退回备件。',true);
  if(spent>scene.budget)return message('超过预算 '+(spent-scene.budget)+' 电。直通免费，可拆下多余元件。',true);
  if(won)return message('全部灯光吻合！点击「发报验收」完成本次委托。');
  if(!current().wrong.length)return message('本期已对齐，切到第 '+(failed+1)+' 期继续调试。');
  if(current().faults.length)return message(E.address(current().faults[0])+' 的入线数量不符。逻辑门和轮值接两束，其余接一束。',true);
  if(scene.id===0)return message('C3 需要延迟 +1。重复点击延迟元件能换档。');
  if(scene.id===1)return message('C3 需要分叉向上。点同款元件可转向。');
  message('检查灯 '+current().wrong.map(n=>n+1).join('、')+'。金色目标在上，绿色实收在下，红边为错拍。');
}
function edit(i,action=tool){
  stop();cursor=i;
  const c=state.board[i];
  if(action==='probe'){
    paintBoard();
    return message('测灯 · '+E.address(i)+'　'+E.label(c)+'。入线按来源从上到下排列，点击灯条可定位节拍。');
  }
  if(scene.initial[i]!=='.'){
    paintBoard();
    return message(c==='#'?'这里是树结，请绕行。':'铜钉固定的「'+E.label(c)+'」不可移动。');
  }
  let code=action;
  if(action==='erase')code='.';
  else if(action==='restore'){
    if(!scene.base||scene.base[i]===c){
      paintBoard();return message('这里还是原件。请选择带铜色标记的格子。');
    }
    code=scene.base[i];
  }
  else if(action==='rotate'||(E.part[c]&&E.part[c]===E.part[action]))code=E.rotate(c);
  if(E.place(scene,state,i,code)){
    suggest=-1;
    sfx(code==='.'?240:392+(i%5)*49);
    refresh();feedback();
  }else{
    paintBoard();
    message(c==='.'?'这是空槽，先从元件盒选一件。':E.label(c)+' 只有一个档位，可换其他元件或拆除。');
  }
}
function choose(i){
  if(!scene.advanced&&i>=9)return;
  if(tool==='probe')feedback();
  const codes=E.parts[i][0];
  tool=codes.includes(tool)?E.rotate(tool):codes[0];paintParts();sfx(630);
}
$('slots').addEventListener('pointerdown',stop);
$('slots').onclick=e=>{
  const b=e.target.closest('[data-cell]');
  if(b)edit(+b.dataset.cell);
};
$('slots').oncontextmenu=e=>{
  e.preventDefault();
  const b=e.target.closest('[data-cell]');
  if(b)edit(+b.dataset.cell,'erase');
};
$('parts').onclick=e=>{
  const b=e.target.closest('[data-part]');
  if(b)choose(+b.dataset.part);
};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{
  if(tool==='probe')feedback();
  tool=tool===b.dataset.tool?'-':b.dataset.tool;
  paintParts();
});
$('undo').onclick=()=>{
  stop();suggest=-1;
  if(E.undo(state)){refresh();feedback();sfx(315)}
};
$('reset').onclick=()=>{
  const choices=[['重新接线',()=>start(mode,scene)],['保留当前']];
  const best=mode==='trail'&&data.records[scene.id];
  if(best)choices.push(['取回最佳',()=>start(mode,scene,{board:best.board,tips:best.blind?0:3})]);
  popup('重接这座电台？','<p>将'+(scene.base?'恢复本班开始时的线路':'清空本局接线')+'，清空留样、撤销记录与提示次数。此前的纪录保留。</p>',choices,()=>{});
};
$('hint').onclick=()=>{
  stop();const help=E.hint(scene,state);
  suggest=help.index??-1;recordDraft();paintBoard();
  message(help.text+(state.tips===1?'（本局少一枚萤光）':''));
};
function tick(){
  beat=(beat+1)%scene.beats;
  paint();
  current().outputs.forEach((v,i)=>{
    if(scene.phases[state.phase].goal[i]!=null&&E.bit(v,beat))sfx([392,440,523.25,659.25,784][i],.21);
  });
}
function loop(){
  if(timer!==null)return stop();
  $('run').textContent='停播';$('run').classList.add('active');
  timer=setInterval(tick,tempos[speed]);
}
$('run').onclick=loop;
$('step').onclick=()=>{stop();tick()};
$('waves').onclick=$('probe').onclick=e=>{
  const value=e.target.dataset.tick;
  if(value==null)return;
  stop();beat=Number(value);paint();sfx(392+beat*32);
};
$('speed').onclick=()=>{
  speed=(speed+1)%3;$('speed').textContent=pace[speed];
  if(timer!==null){stop();loop()}
};
$('phases').onclick=e=>{
  const i=e.target.dataset.phase;
  if(i==null)return;
  stop();state.phase=+i;beat=0;refresh();feedback();
};
function taskNotes(){
  let text='<p>'+briefing(scene)+'</p><p><b>验收</b>　同一套接线通过全部 '+scene.phases.length+' 期，耗电不超过 '+scene.budget+'。'+
    (scene.base?'最多改 '+scene.limit+' 格，铜色标记表示已改。复原工具可逐格还原。':'')+'</p>'+
    '<p><b>节用萤光</b>　耗电不超过 '+scene.par+(scene.base?' 且改动不超过 '+scene.target+' 格':'')+'。</p>';
  if(hasWind(scene))text+='<p><b>风口</b>　蓝色格先执行元件功能，再受风改变，最后送往下一列。分叉两路同时受风。用「测灯」对比风前、风后。</p>';
  if(scene.advanced)text+=E.parts.slice(9).map(([codes,name,,info])=>'<p><b>'+name+'</b>　'+info+'</p>').join('');
  if(scene.style==='relay')text+='<p><b>接力连播</b>　'+styleInfo.relay+'</p>';
  if(mode==='random')text+='<p><b>题号 '+E.dialCode(data.radio)+'</b>　选频时输入可从头再玩。重玩不增加通关次数。</p>';
  return text;
}
$('task').onclick=()=>popup(scene.title,taskNotes(),[['继续接线']]);
function spectrum(name,v,kind){
  let bars='';
  for(let i=0;i<scene.beats;i++)bars+='<i class="'+(v===null?'broken':E.bit(v,i)?'on':'')+'"></i>';
  return '<div class="wave"><span>'+name+'</span><div class="'+kind+'">'+bars+'</div></div>';
}
$('compare').onclick=()=>{
  const memory=state.snapshot?E.evaluate(scene,state.snapshot):null;
  const summary=r=>r.matched+' / '+r.targets+' 路吻合 · '+r.spent+' 电'+(scene.base?' · '+r.changed.length+' 备件':'');
  const views=scene.phases.map((p,i)=>{
    const path=checked.results[i];
    return '<article><b>第 '+(i+1)+' 期'+(!path.wrong.length?' ✓':'')+'</b><small>'+weather(p)+'</small>'+
      p.source.map((v,j)=>v===null?'':spectrum('源'+(j+1),v,'source')).join('')+
      p.goal.map((v,j)=>v===null?'':'<section>'+spectrum('灯'+(j+1),v,'goal')+spectrum('收'+(j+1),path.outputs[j],'received')+
        (memory?spectrum('样'+(j+1),memory.results[i].outputs[j],'sample'):'')+'</section>').join('')+'</article>';
  }).join('');
  const choices=[['返回插板']];
  if(state.snapshot!==state.board)choices.push([memory?'更新留样':'留下样本',()=>{
    state.snapshot=state.board;refresh();message('已留下这套接线。可以放心尝试其他解法，点「对照留样」随时取回。');
  }]);
  if(memory&&state.snapshot!==state.board)choices.push(['取回留样',()=>{
    if(E.recall(scene,state)){suggest=-1;refresh();feedback()}
  }]);
  const description='<p>蓝色为光源，金色为目标，绿色为实收。斜纹表示断线或混线。'+(memory?'紫色为留样。':'留一份样本，再试另一种解法。')+'</p>'+
    '<div class="metrics">当前　'+summary(checked)+(memory?'<br>留样　'+summary(memory):'')+'</div>';
  popup('全期对照',description+'<div class="spectra">'+views+'</div>',
    [...choices,...scene.phases.map((_,i)=>['看第 '+(i+1)+' 期',()=>{state.phase=i;beat=0;refresh();feedback()}])],()=>{},true);
};
function chooseRoute(s,d){
  const r=data.radio,result=E.grade(s,d.board,d.tips===0);
  const added=result.stars+(s.route==='wind'?2:0);
  const options=['calm','wind'].map(route=>E.nextStation(s,d.board,route));
  const desc='<div class="stars">'+stars(result.stars)+'</div><p>'+s.title+' · 本班 +'+added+' 分，累计 '+(seriesPoints+added)+
    ' 分。下一班继承你提交的线路。'+(s.base?'本班用了 '+checkedCount(s,d.board)+' 枚备件。':'')+'</p>'+
    options.map((next,i)=>{
      const initial=E.evaluate(next,next.base);
      return '<article class="option"><b>'+(i?'风脊 · 额外 2 分':'溪岸 · 多一枚备件')+'</b><p>'+
        (next.brief||('改动上限 '+next.limit+' 格，参考 '+next.target+' 格。'+(i?
          '风口 '+next.phases.map(weather).slice(1).join('、')+'。':'全程静风。')))+
        '</p><small>现有线路吻合 '+initial.matched+' / '+initial.targets+' 路　耗电 '+initial.spent+' / '+next.budget+'</small></article>';
    }).join('')+(!storeOK?'<p>存储不可用，选路进度仅在本页有效。</p>':'');
  const take=route=>{
    r.legs.push({board:d.board,blind:d.tips===0,route});
    r.waiting=false;delete r.state;
    resumeRandom();
  };
  popup('接力 · 选下一班',desc,[['走溪岸',()=>take('calm')],['上风脊',()=>take('wind')],['稍后选路',tuner]],tuner);
}
const checkedCount=(s,board)=>E.changes(s.base,board).length;
function report(){
  stop();
  if(!checked.won){
    sfx(180,.3);
    if(checked.failed<0){
      feedback();$('prompt').scrollIntoView({block:'nearest'});return;
    }
    state.phase=checked.failed;
    const r=current().wrong[0],v=current().outputs[r],want=scene.phases[state.phase].goal[r];
    const diff=Array.from({length:scene.beats},(_,i)=>i).filter(i=>E.bit(v,i)!==E.bit(want,i));
    beat=v===null?0:diff[0];refresh();
    const issue=v===null?(current().pins[25+r].length?'收到多束光，请用逻辑门汇合。':'还没收到信号。'):
      '第 '+(beat+1)+' 拍应'+(E.bit(want,beat)?'亮':'灭')+'，共 '+diff.length+' 拍不符。';
    message('未通过 · 第 '+(state.phase+1)+' 期，灯 '+(r+1)+' '+issue+(checked.spent>scene.budget?' 还需节省电量。':'')+
      (scene.base&&checked.changed.length>scene.limit?' 备件也已超额。':''),true);
    $('prompt').scrollIntoView({block:'nearest'});return;
  }
  finished=true;
  [523,659,784,1046].forEach((p,i)=>sfx(p,.34,i*.115));
  const result=E.grade(scene,state.board,state.tips===0);
  const {blind,frugal,stars:points}=result;
  let desc='<div class="stars">'+stars(points)+'</div><p>'+scene.title+' · '+scene.phases.length+' 期全部吻合<br>耗电 '+checked.spent+' / '+scene.budget+
    (scene.base?' · 备件 '+checked.changed.length+' / '+scene.limit:'')+'<br>'+(frugal?'达到节用目标':'节用目标为 '+scene.par+' 电'+(scene.base?'、'+scene.target+' 枚备件':''))+
    ' · '+(blind?'独立完成':'下次试试不用提示')+'</p>';
  const actions=[];
  if(mode==='trail'){
    const i=scene.id,old=data.records[i],before=data.records.filter(Boolean).length;
    const tied=old&&points===old.stars;
    if(!old||points>old.stars||(tied&&(checked.spent<E.cost(old.board)||
      (scene.base&&checked.spent===E.cost(old.board)&&checked.changed.length<checkedCount(scene,old.board)))))data.records[i]=result;
    data.drafts[i]=null;save();
    const next=E.following(data.records,i);
    if(next)actions.push(['下一站 · '+next.title,()=>trail(next.id)]);
    const count=data.records.filter(Boolean).length;
    desc+='<p>已点亮 '+count+' / '+E.stations.length+' 站。'+(count===E.stations.length?'整个森林都听见了你的电台。':
      i===15?'林间篇的山顶亮了。':i===E.stations.length-1?'最后一班接力已送达。':before<count?'接线纪录已更新。':'')+'</p>';
    actions.push(['巡台图',map],['再试一次',()=>trail(i,true)]);
  }else if(mode==='quick'){
    if(scene.id<2)actions.push(['下一课',()=>quick(scene.id+1)]);
    else actions.push(['林间巡台',map]);
    actions.push(['重玩',()=>quick(scene.id)],['主菜单',home]);
    desc+='<p>练习局不影响巡台进度。</p>';
  }else{
    const r=data.radio,{tier,seed,replay,style,edition}=r;
    let totalPoints=points,totalPower=checked.spent,totalParts=checked.changed.length;
    if(style==='relay'){
      if(r.legs.length<E.stages-1){
        r.waiting=true;save();
        return chooseRoute(scene,state);
      }
      const score=seriesPoints+points+(scene.route==='wind'?2:0),track=data.series[tier];
      if(!replay)track.wins=Math.min(999999,track.wins+1);
      track.best=Math.max(track.best,score);
      totalPoints=score;
      const log=E.journey(r).history.map(line=>{
        totalPower+=line.spent;totalParts+=line.changed;
        return line.title+'　+'+line.score;
      }).join('<br>');
      desc+='<p><b>三班连播 '+score+' / 13 分 · 最佳 '+track.best+'</b><br>'+log+'<br>'+scene.title+'　+'+(score-seriesPoints)+'</p>';
    }else{
      if(!replay)data.counts[tier]=Math.min(999999,data.counts[tier]+1);
      desc+='<p>本档单局累计通过 '+data.counts[tier]+' 局。</p>';
    }
    const record=E.archive(data,r,totalPoints,totalPower,totalParts);
    desc+='<p>题号 <b>'+record.best.code+'</b>'+(replay?' · 重玩不重复计数':'')+
      '<br>'+(record.improved?'刷新纪录 · ':'')+'本题最佳 '+record.best.score+(style==='relay'?' 分':' 枚')+
      ' · '+record.best.spent+' 电'+(record.best.changed?' · '+record.best.changed+' 备件':'')+'</p>';
    data.radio=null;save();
    actions.push(['再调一局',()=>begin({tier,style,seed:Math.floor(Math.random()*4294967296)})],
      ['重接同题',()=>begin({tier,seed,style,edition,replay:true})],['换频段',tuner],['主菜单',home]);
  }
  const title=scene.style==='relay'?'接力完成，天亮了':(scene.id===15||scene.id===E.stations.length-1)&&mode==='trail'?'黎明，收听完毕':'收到了，灯火正好';
  popup(title,desc+(!storeOK?'<p>存储不可用，进度仅本页有效。</p>':''),actions,back);
}
$('send').onclick=report;
$('back').onclick=back;
function pause(){
  if(page!=='play'||paused||finished)return;
  popup('电台休息中','<p>循环已停止。'+(mode==='quick'?'离开练习会结束本局。':storeOK?'已保留当前接线。':'进度仅在本页有效。')+'</p>',
    [['继续接线'],['玩法',manual],['主菜单',home]]);
}
function manual(){
  popup('让萤火对上节拍',
    '<p><b>从左向右</b>　每一列都要有元件。用免费直通补空格，斜接跨一行。分叉送出直行和斜行两束。铜钉固定，树结绕开。越界的光会消失。</p>'+
    '<p><b>看灯接线</b>　左侧是输入，右侧是目标。灯条从左到右循环，白框是当前拍。校对区上金下绿，红边代表错拍。单步和循环只预览，发报一次检查全部期次。</p>'+
    '<p><b>巧用元件</b>　点选后再点格子安装。重复点同类切换方向、延迟或定时档位。转向也可用旋转工具。两线相交互不影响，同槽汇合需装双输入逻辑门。</p>'+
    '<p><b>逐拍排查</b>　点「测灯」再点格子，板下会并排显示各束输入和输出。点击任一波形可跳到对应拍，切回元件盒继续装配。</p>'+
    '<p><b>赢得萤光</b>　右上是耗电。预算内全灯吻合得一枚，耗电和备件都不高于参考再得一枚，本局不用提示再得一枚。提示依次给思路、位置与参考元件。</p>'+
    '<p><b>夜航篇与随机局</b>　捕闪和余辉会比较相邻两拍，轮值交替读取两路光。「全期对照」可看风向与各期灯谱，也能留一份样本，试过其他解法再取回。抢修按最终改动格数计算，按「任务单」查看当前规则。</p>'+
    '<p>快速点灯有三课。林间巡台与随机频段各自保留进度。B 打开随手记。</p>',[['知道了']]);
  window.ArcadeSolo?.guide?.('#heading');
}
function soundLabel(){$('audio').textContent=data.mute?'音效关':'音效开'}
$('audio').onclick=()=>{data.mute=!data.mute;unlockAudio();soundLabel();save();sfx(784)};
$('manual').onclick=manual;
$('pause').onclick=pause;
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('keydown',e=>{
  if(page!=='play'||paused||finished||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.isComposing||
    e.target.closest?.('input,textarea,select,[contenteditable],dialog,#arcade-chat')||document.querySelector('dialog[open]'))return;
  const k=e.key.toLowerCase();
  if(e.repeat&&!k.startsWith('arrow'))return;
  if(k==='enter'&&e.target.closest?.('button:not([data-cell])'))return;
  if(k.startsWith('arrow')){
    cursor=Math.max(0,Math.min(4,Math.floor(cursor/5)+(k==='arrowup'?-1:k==='arrowdown'?1:0)))*5+
      Math.max(0,Math.min(4,cursor%5+(k==='arrowleft'?-1:k==='arrowright'?1:0)));
    paintBoard();$('slots').querySelector('[data-cell="'+cursor+'"]').focus({preventScroll:true});
  }else if(/^[1-9]$/.test(k))choose(+k-1);
  else if(scene.advanced&&['0','-','='].includes(k))choose(9+['0','-','='].indexOf(k));
  else if(k==='escape')pause();
  else if(k==='r')edit(cursor,'rotate');
  else if(k==='z')$('undo').click();
  else if(k==='delete'||k==='backspace')edit(cursor,'erase');
  else if(k==='enter')edit(cursor);
  else if(k===' ')loop();
  else return;
  unlockAudio();e.preventDefault();
});
document.querySelector('.motes').innerHTML=Array.from({length:18},(_,i)=>'<i style="--x:'+(37+i*17%60)+'%;--y:'+(14+i*29%77)+'%;--d:-'+i*.81+'s"></i>').join('');
soundLabel();home();
})();
