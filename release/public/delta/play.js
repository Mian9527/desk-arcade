'use strict';
(()=>{
const D=window.Delta,A=window.DeltaArt,$=id=>document.getElementById(id);
const canvas=$('bay'),modal=$('modal'),cards=[...document.querySelectorAll('[data-slot]')];
const modes=Object.keys(D.modes);
globalThis.window?.ArcadeSolo?.track?.('sim',()=>s);
let s=null,playing=false,slot=0,angle=0,park=false,special=false,focus=null,ghost=null,spots=[],history=[],lastTime=0;
let width,height,dpr,cam={x:0,y:0,z:1},pointers=new Map(),dragged=false,noticeTimer;
let follow=true,dropAt=-1;
let inspected=null,overlay=null;
let audio,sound=read('sound')!=='off',storeOK=true;
function read(k){try{return localStorage.getItem('delta-'+k)}catch{return null}}
function write(k,v){
  try{localStorage.setItem('delta-'+k,v);return true}
  catch{storeOK=false;notice('本机存储不可用，本局仅在当前页面保留');return false}
}
const slots=Object.create(null),records=Object.create(null);
for(const id of modes){
  const saved=D.load(read(id));
  slots[id]=saved?.mode===id&&!saved.end?saved:null;
  const n=Number(read('score-'+id));records[id]=Number.isSafeInteger(n)&&n>0?n:0;
}
let recent=read('recent');
function checkpoint(){
  if(!s)return;
  if(s.end){
    const score=D.stats(s).points;
    if(records[s.mode]<score){records[s.mode]=score;write('score-'+s.mode,score)}
    slots[s.mode]=null;write(s.mode,'');
  }else{
    recent=s.mode;slots[recent]=s;
    if(write(recent,D.save(s)))write('recent',recent);
  }
}
function tone(...notes){
  if(!sound)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    notes.forEach((f,i)=>{
      const at=audio.currentTime+i*.09,g=audio.createGain(),o=audio.createOscillator();
      o.type='sine';o.frequency.value=f;
      g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.09,at+.014);
      g.gain.exponentialRampToValueAtTime(.0001,at+.46);
      o.connect(g).connect(audio.destination);o.start(at);o.stop(at+.48);
    });
  }catch{}
}
function soundText(){$('sound').textContent=sound?'音效开':'音效关'}
$('sound').onclick=()=>{sound=!sound;write('sound',sound?'on':'off');soundText();tone(587,880)};
soundText();
function notice(msg){
  clearTimeout(noticeTimer);$('notice').hidden=false;$('notice').textContent=msg;
  noticeTimer=setTimeout(()=>$('notice').hidden=true,3200);
}
function active(v){
  playing=v;window.ArcadeSolo?.active(v);
  pointers.clear();
}
function popup(title,html,buttons){
  active(false);
  if(storeOK)$('notice').hidden=true;
  $('page').innerHTML='<h2>'+title+'</h2>'+html;
  for(const [name,fn,primary,disable] of buttons){
    const btn=document.createElement('button');btn.innerHTML=name;btn.onclick=fn;
    if(primary)btn.className='accent';
    btn.disabled=!!disable;$('page').append(btn);
  }
  if(!modal.open)modal.showModal();
  else $('page').querySelector('button:enabled')?.focus();
  modal.scrollTop=0;
}
function close(){
  if(modal.open)modal.close();
  if(s&&!s.end&&!s.choice.length)active(true);
}
function home(){
  active(false);s=null;history=[];focus=ghost=inspected=overlay=null;spots=[];close();
  $('home').hidden=false;$('game').hidden=$('pause').hidden=true;
  const id=modes.includes(recent)&&slots[recent]?recent:modes.find(i=>slots[i]);
  $('resume').hidden=!id;
  if(id){
    $('resume').innerHTML='继续 · '+D.modes[id][0]+' <small>已铺 '+slots[id].turn+' 块</small>';
    $('resume').onclick=()=>enter(slots[id]);
  }
  $('record').textContent=Math.max(...Object.values(records))?'本机最高　'+Math.max(...Object.values(records))+' 分':'单人营造　·　每步自动保存';
}
function start(id){
  const run=()=>enter(D.start(id));
  if(!slots[id])return run();
  popup(D.modes[id][0],'<p>本岛已铺设 '+slots[id].turn+' 块。重新开局会替换这个岛的进度。</p>',[
    ['继续营造',()=>enter(slots[id]),true],['重新开局',run],['返回',close]]);
}
function enter(state){
  s=state;history=[];slot=0;reset();dropAt=-1;
  $('home').hidden=true;$('game').hidden=$('pause').hidden=false;
  checkpoint();refresh();center();continueGame();tone(392,587,784);
}
$('quick').onclick=()=>start('isle');
$('long').onclick=()=>start('free');
$('stories').onclick=()=>popup('航行图志','<p>各岛独立存档。选择剧本后可继续上次的建设。</p>',[
  ...['port','vale'].map(id=>[D.modes[id][0]+' · '+D.modes[id][1]+' 步'+(slots[id]?'（有存档）':'')+'<small>'+D.modes[id][3]+'</small>',()=>start(id)]),['返回',close]]);
function pause(){
  if(!playing)return;
  active(false);
  const memo=document.querySelector('dialog[open]');
  if(memo){
    memo.addEventListener('close',()=>{if(s&&!s.end&&!modal.open)pausePanel()},{once:true});
    return;
  }
  pausePanel();
}
function pausePanel(){
  popup('泊船小憩','<p>'+D.modes[s.mode][0]+' · 已铺 '+s.turn+' 块　'+(storeOK?'进度已自动保存':'进度仅在本页保留')+'</p>',[
    ['继续营造',close,true],['玩法手册',()=>rules(close)],['重新开局',()=>confirmRestart()],['返回主菜单',home]]);
}
function confirmRestart(){
  popup('重新开局','<p>本岛进度会被覆盖，其他岛屿不受影响。</p>',[
    ['保留进度',close,true],['重新开局',()=>enter(D.start(s.mode))]]);
}
$('pause').onclick=pause;
function rules(back){
  popup('河湾营造手册',`<p>每步选一块候选，再点地图上的 ＋ 预览，最后确认。深绿 ＋ 可直接铺，浅色 ＋ 会尝试转到合适角度。所有邻边须一一对应，黄路接黄路、蓝河接蓝河、草地接草地。</p>
  <h3>第一座岛</h3><p>先把巷尾人家放在灯塔正右，再把河畔稻田放在右下。林地可放左下。用另一户与泉林封好左侧道路和左上水路，继续建够 3 户、保住 4 生态。第 12 步季末结算。</p>
  <h3>连通和封闭</h3><p>同一块内同色分支全连通，桥上水陆分开。一整条网络所有端点都有接应才算封闭，伸出边界仍是开口。封闭得 10 分及每块 3 分。堤岸公园可代替任一候选，自动接住周边端口，需 2 木，木不足时改付 4 金。</p>
  <h3>每 4 步结一季</h3><p>顶栏括号显示按现有布局预计的净变化。每户耗 1 粮，产 2 金，通钟楼港或工坊再得 1 金。每田产 2 粮，水通钟楼港或泉林再加 2。每林产 1 木，每工坊用 1 木制 4 金。季节与政策会改变收支。连续两个季末缺粮即失守，可在「营造」买粮。</p>
  <h3>地标与长线</h3><p>渡口或拱桥码头路通民居且水通田园，成为水陆地标，每季 3 金、计 18 分。林地 +2 生态，邻接至少两块民居再 +2。工坊 −2，公园 +1。长线在「营造」拓地，每 8 步二选一政策替换旧政。</p>
  <h3>无尽河湾</h3><p>每年 16 步。首年打基础，次年起春天选委托、冬末守险。点「巡防簿」看预报，点「寻险」定位红旗。封网、铺路、引水可直接解围。点已建地块还能修永久设施。守住民心，或在「营造」主动封卷。</p>
  <h3>掌舵</h3><p>拖动平移，滚轮或双指缩放，点全景归中。1–3 选牌，R 旋转，方向键轮选空位，回车确认，F 寻险，Z 撤销，Esc 暂停，B 随手记。可撤销本次游玩最近 20 个操作，重新载入后清空撤销历史。</p>`,[['知道了',back,true],['沙盘巡防详解',()=>guide(back)]]);
  window.ArcadeSolo?.guide?.('#page>h2',':scope > button:first-of-type');
}
$('rules').onclick=()=>rules(close);
function guide(back){
  popup('巡防与河务',`<p>每年春初标出本年受险地块，位置到冬末不变。新建地块不入本年名单，会影响旧城防护。第 5 年起两类险情同来，第 8 年起每四年三险并至。</p>
    <h3>看图解围</h3><p>${Object.values(D.hazards).map(([name,tips])=>'<b>'+name+'</b>　'+tips).join('<br>')}</p>
    <p>红旗待护，金旗由救援船暂保，绿勾已安全。点「寻险」轮看险处，亮线显示相连路网与水网，亮点指向开放端口。选牌铺地时，预览会显示风险变化。</p>
    <h3>修设施还是派船</h3><p>点已建地块即可施工，每季一次，不占铺地步数。一格只能保留一座，改建会替换旧设施。望楼保本格和相邻六格，分水闸、驿站能照顾整条水路或道路。次年起每个开放端口每季养护 1 金，每座设施每季用 1 粮、1 金。</p>
    <p>每季可派一船。商船需水陆地标，可赚分。救援船只管当年，自动保住最多两处剩余险情，每年可派 1 艘，有两座水陆地标可派第 2 艘。买粮每次涨一倍，下季复原。</p>
    <h3>民心与委托</h3><p>春季可改接当年委托。年末完成得 100 分、10 金并抵消 1 点损失。每处失守扣 1 民心，前 3 年最多扣 2，以后最多扣 3。民心归零会结束本局。全守住回 1 民心，上限 6，并按年资和连续守成次数得分。</p>
    <h3>第四年起 · 春招工匠</h3><p>点「工匠」或按 T，选一家签约到冬末。每季可将一张候选改为泉田、驿市或烽林，自动接合所有邻边。泉田、驿市可用 R 转出新支路，转向已建地块就能收口。再次按 T 取消预览，不退签约费。未用名额不累积。</p>
    <p>从第四年起，住户与工坊总量每超过生态 1 点，每季多用 1 金清淤。林地邻两户可补生态。</p>`,[['明白了',back,true]]);
  window.ArcadeSolo?.guide?.('#page>h2',':scope > button:first-of-type');
}
const costText=cost=>['food','logs','gold'].map((k,i)=>cost[k]?cost[k]+[' 粮',' 木',' 金'][i]:'').filter(Boolean).join(' / ');
const forecastName=r=>r.waves.map(x=>D.hazards[x][0]).join(' · ');
const goalText=([name,value,n])=>name+' '+value+' / '+n;
const stock=()=>s.food+' 粮　'+s.logs+' 木　'+s.gold+' 金';
const timeLeft=()=>16-s.turn%16;
function trustText(r){
  if(r.change<=-s.bay.trust)return '冬末将失守';
  if(!r.pending)return '全守 +'+r.reward+' 分'+(r.change?' · 民心 +1':'');
  return r.change?'预计民心 '+D.signed(r.change):'委托可抵损失';
}
function reliefButton(m,r){
  const action={type:'relief'},limit=D.reliefLimit(m);
  let desc=costText(D.reliefDeal(s));
  if(!r.pending)desc='所有险处已有照应';
  else if(s.bay.relief>=limit*2)desc=limit===1?'年内已派 1 艘，建成两座水陆地标再派':'本年已派满';
  else if(s.sailed)desc='本季船已出港';
  return ['派救援船 · 保 2 处 <small>'+desc+'</small>',()=>{
    act(action);notice('救援船已出发，剩余 '+D.risk(s).pending+' 处待护');
  },false,!D.step(s,action)];
}
function civic(){
  if(!D.established(s)){guide(close);return}
  const board=D.survey(s),r=D.risk(s,board),m=board.m;
  const spring=s.turn%16<4,other=1-s.bay.route;
  const choose={type:'contract',route:other};
  popup('巡防簿',`<div class="report"><b>${forecastName(r)}　·　冬末还有 ${timeLeft()} 步</b>
    <p>民心 ${s.bay.trust} / 6　·　${r.pending} 处待护　·　${trustText(r)}</p>
    ${r.waves.map(type=>{
      const sites=r.sites.filter(x=>x.type===type);
      return '<div><b>'+D.hazards[type][0]+' '+sites.filter(x=>x.reason).length+'/'+sites.length+'</b>　'+D.hazards[type][1]+'</div>';
    }).join('')}
    <small>已派救援船 ${s.bay.relief/2} / ${D.reliefLimit(m)} 艘，另保 ${r.rescued} 处</small></div>
    <p>点已建地块可修设施。望楼能保相邻六格。<br>${s.bay.built?'下季可再施工':'本季还可施工 1 次'}　·　${stock()}</p>
    <p><b>委托　${goalText(D.goals(s,m)[0])}</b><br>完成得 100 分、10 金，可抵 1 点民心损失。${spring?'入夏前可更换。':'入夏已锁定。'}</p>`,[
      ...(r.exposed.length?[['寻险 · 定位地图',patrol,true]]:[]),
      reliefButton(m,r),
      ...(spring?[['改接 · '+goalText(D.contracts(s,m)[other]),()=>{act(choose);notice('已改接 · '+goalText(D.goals(s)[0]))}]]:[]),
      ['巡防详解',()=>guide(civic)],['返回地图',close]]);
}
function craft(){
  if(D.age(s)<4)return;
  const guild=s.bay.guild;
  if(guild){
    if(s.bay.issued){notice('本季工匠已出工，下季恢复');return}
    park=false;special=!special;angle=0;refresh();tone(440,587);
    return;
  }
  if(s.turn%16>=4){notice('来年春季可招工匠');return}
  popup('春招工匠',`<div class="report"><b>余 ${4-s.turn%16} 步可签约　·　${stock()}</b>
    <p>本年限选一家。每季可把一张候选改成专属地块，铺设仍占一步。只收一次签约费。</p></div>
    <p>所有邻边自动吻合。泉田和驿市还能用 R 延伸一条新支路，朝向已建地块即可收口。</p>`,[
    ...Object.entries(D.guilds).map(([id,[name,description]])=>{
      const action={type:'hire',id},cost=D.fee(s,id),v=D.step(s,action);
      return [name+' · '+D.types[id][0]+'　'+costText(cost)+'<small>'+description+'</small>'+
        (v&&v.food+D.income(v).food<0?'<span class="danger">签约后有缺粮风险</span>':''),
        ()=>{act(action);craft();notice('签约'+name+'　按 T 切换专属地块')},false,!v];
    }),['暂不签约',close]]);
}
$('craft').onclick=craft;
function manage(){
  const m=D.stats(s),p=D.income(s,m);
  const describe=D.policies[s.policy],cargo=D.shipment(s,m),deal=D.importDeal(s),city=D.established(s);
  popup('营造司',`<p>已接通商站 ${m.trade} 户 · 灌溉 ${m.wet} 田 · 开工 ${p.work} 坊<br>水陆地标 ${m.land} · 林园 ${m.garden} · 封闭 ${m.closed} 网<br>开放端口 ${m.open} · 生态 ${m.green} · 得分 ${m.points}</p>
  <p>${describe?describe.join('　'):'当前无政策'}<br>${D.events[s.event].join('　')}</p>
  ${city?'<div class="report"><b>'+stock()+'</b><br>设施 '+m.works+' 座 · 每季养护 '+m.works+' 粮 / '+p.upkeep+' 金'+(D.age(s)>=4?'<br>含清淤 '+p.cleanup+' 金（住户与工坊 '+(m.home+m.mill)+'，生态 '+m.green+'）':'')+'<br>本季再买粮价格翻倍，下季恢复。</div>':''}`,[
    [park?'取消修堤':'改为堤岸公园 <small>消耗所选牌 · '+(s.logs>=2?'2 木':'4 金')+'</small>',()=>{
      close();park=!park;special=false;angle=0;refresh();
    },true,!park&&s.logs<2&&s.gold<4],
    ['买 '+deal.food+' 粮 <small>'+deal.gold+' 金</small>',()=>act({type:'buy'}),false,!D.step(s,{type:'buy'})],
    ...(s.mode==='isle'?[]:[['向外拓一圈 <small>'+D.price(s)+' 金</small>',()=>act({type:'expand'}),false,s.gold<D.price(s)]]),
    ...(city?[['巡防簿 · 委托与险情',civic],reliefButton(m,D.risk(s))]:[]),
    ...(s.mode==='free'?[[s.sailed?'本季船已出港':cargo.name+' · +'+cargo.points+' 分 <small>'+(m.land?'消耗 '+cargo.food+' 粮 / '+cargo.logs+' 木 / '+cargo.gold+' 金':'先建设水陆地标')+'</small>',()=>{act({type:'ship'});notice(cargo.name+'已出港　+'+cargo.points+' 分')},false,!cargo.ready||!D.step(s,{type:'ship'})],
      ['封卷结算',()=>popup('封卷结算','<p>结算会结束本局并留下最高分。</p>',[['继续建设',close,true],['确定封卷',()=>act({type:'finish'})]]),false,!s.turn]]:[]),
    ['返回地图',close]]);
}
$('manage').onclick=manage;
$('goal').onclick=()=>D.established(s)?civic():manage();
$('civic').onclick=civic;
function markers(r){
  if(!r)return [];
  let spare=r.rescued;
  return r.sites.map(site=>{
    const rescue=!site.reason&&spare>0;
    if(rescue)spare--;
    return {...site,rescue};
  });
}
function siteNote(board,i){
  const site=board.sites[i],lines=[];
  if(site.road)lines.push('路网 '+site.road.size+' 格 · '+site.road.open+' 开口 · '+(site.trade?'通商站':'未通商站'));
  if(site.water)lines.push('水网 '+site.water.size+' 格 · '+site.water.open+' 开口 · '+(site.wet?'通水源':'未通水源'));
  if(site.kind==='farm')lines.push(site.wet?'已灌溉':'未灌溉');
  if(site.kind==='wood')lines.push('相邻 '+site.homes+' 户'+(site.homes>=2?' · 已成林园':' · 两户成林园'));
  if(site.kind==='port')lines.push(site.land?'已成水陆地标':'还需要'+(site.road?.kinds.has('home')?'':'接民居 ')+(site.water?.kinds.has('farm')?'':'水通田园'));
  if(D.guilds[site.t.id])lines.push(D.guilds[site.t.id][1]);
  return lines.join('<br>');
}
function details(i){
  const board=D.survey(s),t=s.tiles[i],r=D.risk(s,board),target=markers(r).find(x=>x.i===i);
  const name=D.types[t.id][0],buttons=[];
  const summary=target?'<div class="report"><b>'+D.hazards[target.type][0]+' · '+(target.reason||(target.rescue?'救援船暂保':'待护'))+'</b><br>'+D.hazards[target.type][1]+'</div>':'';
  for(const id of ['gate','post','tower']){
    const plan=D.workPlan(s,i,id);if(!plan)continue;
    const action={type:'work',id,i};
    const trial={...s,tiles:plan.tiles},after=D.survey(trial),check=D.risk(trial,after);
    const gains=[];
    const saved=r.exposed.length-check.exposed.length;
    if(saved)gains.push('险处 '+D.signed(-saved));
    if(after.m.wet!==board.m.wet)gains.push('灌溉 '+D.signed(after.m.wet-board.m.wet));
    if(after.m.trade!==board.m.trade)gains.push('通商 '+D.signed(after.m.trade-board.m.trade));
    const due=D.step(s,action);
    const shortage=due&&due.food+D.income(due,after.m).food<0;
    buttons.push([(t.work?'改建':'修')+D.works[id][0]+'　'+costText(plan.cost)+
      '<small>'+D.works[id][1]+'</small>'+
      (gains.length?'<b>'+gains.join(' · ')+'</b>':'')+
      (shortage?'<span class="danger">季末将缺粮</span>':''),
      ()=>{act(action);notice(D.works[id][0]+'落成　'+(gains.join(' · ')||'本季已施工'))},false,!due]);
  }
  const live=t.work?D.works[t.work][0]+' · '+D.works[t.work][1]+'。改建会替换旧设施。':'每座设施每季耗 1 粮、1 金。';
  popup(name,summary+'<p>'+siteNote(board,i)+'</p><p>'+live+'</p>'+
    '<p><b>'+stock()+'</b>　'+(s.bay.built?'下季可再施工':'本季还可施工一次')+'</p>',[
    ...buttons,['地图定位 · 查看连线',()=>locate(i),true],['返回',close]]);
}
function locate(i){
  close();focus=ghost=null;inspected=i;follow=false;
  refresh();
  const [x,y]=A.xy(s.tiles[i]),area=mapBounds();
  const z=Math.max(.45,Math.min(1.8,(area.r-area.l)/430,(area.b-area.t)/285));
  cam={x:(area.l+area.r)*.5-x*z,y:(area.t+area.b)*.5-y*z,z};
}
function patrol(){
  if(!D.established(s))return;
  const r=D.risk(s),list=markers(r).filter(x=>!x.reason).sort((a,b)=>Number(a.rescue)-Number(b.rescue));
  if(!list.length){notice('本年险处已全部守住');return}
  const n=list.findIndex(x=>x.i===inspected);
  locate(list[(n+1)%list.length].i);
}
$('patrol').onclick=patrol;
$('detail').onclick=()=>details(inspected);
$('overview').onclick=()=>{inspected=null;refresh();center()};
function continueGame(){
  if(s.end){
    const m=D.stats(s),win=s.end==='win'||s.end==='retire';
    const title={win:'筑城告成',miss:'尚有遗憾',famine:'两季缺粮',retire:'河湾长卷',desert:'民心尽失'}[s.end];
    popup(title,`<p>${D.modes[s.mode][0]} · ${s.turn} 步 · <b>${m.points} 分</b>　最高 ${records[s.mode]}</p>
    <p>${s.mode==='free'?'完成委托 '+s.orders+' 次 · 出航 '+s.voyages+' 次':D.goals(s,m).map(([n,v,t])=>n+'　'+v+' / '+t).join('<br>')}</p>
    ${s.bay?'<div class="report">守住全部险处 '+s.bay.clears+' 年 · 最长连守 '+s.bay.best+' 年<br>民心 '+s.bay.trust+' / 6　·　设施 '+m.works+' 座</div>':''}
    ${s.end==='desert'?'<p>'+s.last+'。下次可在冬末前派救援船，或修望楼护住相邻险处。</p>':''}
    <p>封闭 ${m.closed} 网 · 地标 ${m.land} · 住户 ${m.home} · 生态 ${m.green}</p>`,[
      ['再建一座',()=>enter(D.start(s.mode)),true],...(!win&&history.length?[['撤销上一步',undo]]:[]),['返回主菜单',home]]);
    tone(...(win?[392,494,587,784,988]:[392,330,262]));
  }else if(s.choice.length){
    const r=D.established(s)?D.risk(s):null;
    const news=r?'<div class="report"><b>民心 '+s.bay.trust+'/6　·　'+forecastName(r)+'</b><p>冬末还有 '+timeLeft()+' 步，待护 '+r.pending+' 处。点「寻险」定位，点地块修设施。</p>委托 · '+goalText(D.goals(s)[0])+(s.turn%16===0?'，春季可在巡防簿更换。':'。')+'</div>':'';
    const hiring=D.age(s)>=4&&s.turn%16===0?'<p>本季可点「工匠」签约，获得全年专属地块。</p>':'';
    const choices=s.choice.map(id=>{
      const next=D.step(s,{type:'policy',id}),p=D.income(next);
      return [D.policies[id][0]+'<small>'+D.policies[id][1]+'</small>'+
        '<small>本季预计　粮'+D.signed(p.food)+'　木'+D.signed(p.logs)+'　金'+D.signed(p.gold)+'</small>',()=>act({type:'policy',id})];
    });
    if(history.length)choices.push(['撤销上一块',undo]);
    popup('议定新政','<p>'+s.last+'</p>'+news+hiring+'<p>新政即刻生效，替换旧政。8 步后重新议定。</p>',choices);
  }else close();
}
modal.addEventListener('cancel',e=>{
  e.preventDefault();if(s&&(s.end||s.choice.length))return;close();
});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function reset(){focus=ghost=inspected=null;angle=0;park=special=false}
function act(action){
  const next=D.step(s,action);if(!next)return;
  const before=D.stats(s);
  history.push(s);if(history.length>20)history.shift();s=next;
  const placed=action.type==='place',after=D.stats(s);
  if(placed){
    const reward=[after.closed>before.closed?'封闭成网！':'',after.land>before.land?'水陆地标落成！':'',s.last].filter(Boolean).join('　');
    if(reward)notice(reward);
    if(after.closed>before.closed||after.land>before.land)tone(523,659,784,1047);else tone(440,659);
    slot=(slot+1)%3;reset();dropAt=frameTime;
  }else if(action.type==='work'){
    reset();tone(523,698,880);
  }else{
    if(park&&s.logs<2&&s.gold<4)reset();
    tone(523,698);
  }
  checkpoint();refresh();if(follow||action.type==='expand')center();continueGame();
}
function undo(){
  if(!history.length)return;
  s=history.pop();reset();slot=0;checkpoint();refresh();if(follow)center();continueGame();tone(494,392);
  notice('已撤销');
}
$('undo').onclick=undo;
function select(i){
  slot=i;reset();refresh();tone(392+49*i);
}
cards.forEach((c,i)=>{c.setAttribute('aria-keyshortcuts',i+1);c.onclick=()=>select(i)});
function rotate(){
  if(park)return;
  angle=(angle+1)%6;refresh();tone(523);
}
$('rotate').onclick=rotate;
function build(){
  if(!ghost)return;
  const action={type:'place',slot,q:ghost.q,r:ghost.r,a:angle,park,special};
  if(s.bay&&s.turn%4===3){
    const end=D.step(s,action)?.end;
    if(end==='famine'||end==='desert'){
      popup('这一步将结束本局',end==='desert'?
        '<p>本年仍有险处未守住，冬末民心会归零。可以先看巡防簿，或尝试别的铺法。</p>':
        '<p>季末将连续两季缺粮。可以在营造中补粮，或换田园、连通水源。</p>',
        [['返回地图',close,true],[end==='desert'?'查看巡防簿':'打开营造',end==='desert'?civic:manage],['仍然铺设',()=>act(action)]]);
      return;
    }
  }
  act(action);
}
$('build').onclick=build;
function pick(point){
  inspected=null;
  const p=spots.find(p=>p.q===point.q&&p.r===point.r);
  if(!p){
    const tile=D.index(s).get(D.key(point.q,point.r));
    if(tile&&D.established(s)){
      focus=null;refresh();details(s.tiles.indexOf(tile));return;
    }
    if(tile)notice(D.types[tile.id][0]+' · '+D.types[tile.id][3]);
    focus=null;
  }else{
    focus={q:p.q,r:p.r};if(p.auto)angle=p.a;tone(587);
  }
  refresh();
}
function refresh(){
  const id=park?'park':special?s.bay.guild:s.hand[slot],b=D.index(s);
  spots=D.frontier(s,b).map(p=>{
    for(let j=0;j<6;j++){
      const a=(angle+j)%6;
      if(D.fit(s,id,p.q,p.r,a,b))return {...p,a,auto:true,match:!j};
    }
    return p;
  });
  ghost=focus?D.fit(s,id,focus.q,focus.r,angle,b):null;
  const board=D.survey(s),now=board.m,preview=ghost?{...s,tiles:s.tiles.concat(ghost)}:s;
  if(ghost&&park){
    if(preview.logs>=2)preview.logs-=2;else preview.gold-=4;
  }
  const forecast=ghost?D.survey(preview):board,m=forecast.m,prod=D.income(preview,m),limit=D.modes[s.mode][1];
  const current=D.established(s)?D.risk(s,board):null;
  const risk=current&&ghost?D.risk(preview,forecast):current;
  overlay=risk?{sites:forecast.sites,markers:markers(risk),inspected}:null;
  $('look').hidden=inspected===null;
  $('civic').hidden=!!limit;
  $('patrol').hidden=!current?.exposed.length;
  const guild=s.bay?.guild;
  $('craft').hidden=D.age(s)<4||!guild&&s.turn%16>=4;
  $('craft').textContent=guild?(s.bay.issued?'已用':special?'取消':D.types[guild][0]):'工匠';
  $('craft').disabled=!!s.bay?.issued;
  $('craft').setAttribute('aria-pressed',special);
  if(!limit){
    $('civic').innerHTML=risk?
      '<b>巡防簿　·　民心 '+s.bay.trust+'/6　›</b><span>'+forecastName(risk)+' · '+timeLeft()+' 步</span><span class="'+(risk.change<0?'danger':'')+'">待护 '+risk.pending+' 处 · '+trustText(risk)+'</span>':
      '<b>巡防簿　·　来年海潮　›</b><span>先封水网，留木修闸</span>';
  }
  const name=D.modes[s.mode][0],event=D.events[s.event];
  $('resources').innerHTML=['food','logs','gold'].map((k,i)=>'<span>'+['粮 ','木 ','金 '][i]+preview[k]+'<em>('+D.signed(prod[k])+')</em></span>').join('')+'<span>生态 '+m.green+'</span><span>'+now.points+' 分</span>';
  $('goal').innerHTML='<small>'+(limit?'第 '+(Math.min(limit,s.turn+1))+' / '+limit+' 步':'第 '+(Math.floor(s.turn/16)+1)+' 年 · '+s.turn+' 步')+'</small><b>'+name+'</b><br>'+
    D.goals(preview,m).map(([g,v,n])=>'<div>'+(limit?'':'年末 · ')+g+' <strong class="'+(v>=n?'pass':'')+'">'+v+' / '+n+'</strong></div>').join('');
  $('forecast').innerHTML=['春','夏','秋','冬'][Math.floor(s.turn/4)%4]+' · '+event[0]+' · '+(4-s.turn%4)+' 步后结算<br>'+event[1]+'<br>补牌 · '+D.types[D.nextCard(s)][0]+(s.mode==='free'&&D.shipment(s,now).ready?'<br>营造 · 可派船出航':'')+
    (s.hunger?'<br><span class="danger">已断粮一季</span>':'')+(s.food+prod.food<0?'<br><span class="danger">预计缺粮，营造可补给</span>':'');
  cards.forEach((c,i)=>{
    const on=slot===i,k=on?id:s.hand[i];
    c.setAttribute('aria-pressed',on);c.querySelector('span').textContent=D.types[k][0];
    A.card(c.querySelector('canvas'),k,on?angle:0,on&&ghost?ghost.e:null);
  });
  $('build').disabled=!ghost;$('undo').disabled=!history.length;$('rotate').disabled=park||D.rotate(id,1)===D.rotate(id,0);
  let tip=D.types[id][3]+'　·　点 ＋ 预览';
  if(!s.turn&&!slot&&!park&&!angle)tip='先点灯塔右侧 ＋ 接通黄路，再确认铺设';
  if(s.turn===1&&slot===1&&!park&&s.tiles[1].id==='lane'&&s.tiles[1].q===1)tip='再点灯塔右下 ＋ 接水，稻田每季多产 2 粮';
  if(!spots.some(p=>p.auto))tip=spots.length?'此牌无合适位置，换牌或在营造中修堤':'岛内已满，打开营造向外拓地';
  if(focus){
    tip='邻边不合，尝试旋转或换一处';
    if(ghost){
      const changes=Object.entries({closed:'封闭',land:'地标',wet:'灌溉',trade:'通商',green:'生态',home:'住户'}).filter(([k])=>m[k]!==now[k]).map(([k,n])=>n+D.signed(m[k]-now[k]));
      if(risk&&risk.exposed.length!==current.exposed.length)changes.unshift('险处 '+D.signed(risk.exposed.length-current.exposed.length));
      if(special)changes.unshift(id==='beacon'?'林防守护':ghost.e[angle]!=='-'&&!b.has(D.exitKey(ghost,angle))?'向外延伸':'收口');
      tip=(changes.join(' · ')||D.types[id][3])+'　｜　确认铺设';
    }
  }
  if(inspected!==null){
    const site=board.sites[inspected],flag=overlay.markers.find(x=>x.i===inspected);
    tip=D.types[site.t.id][0]+' · '+(flag?D.hazards[flag.type][0]+' · '+(flag.reason||D.hazards[flag.type][1]):'亮线为连通路网和水网');
  }
  $('tips').textContent=tip;
}

function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight;dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  if(s)center();
}
function mapBounds(){
  const portrait=width<=730&&!(height<=570&&width>height);
  return {t:portrait?$('ledger').getBoundingClientRect().bottom+8:$('resources').getBoundingClientRect().bottom+8,
    b:$('control').getBoundingClientRect().top-8,l:portrait?2:$('ledger').getBoundingClientRect().right+6,r:portrait?width-2:width-62};
}
function center(){
  follow=true;
  const pts=[...s.tiles,...D.frontier(s)].map(A.xy);
  let l=0,t=0,r=0,b=0;
  for(const [x,y] of pts){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  const {l:left,t:top,r:right,b:bottom}=mapBounds();
  const z=Math.max(.065,Math.min(2.25,(right-left)/(r-l+143),(bottom-top)/(b-t+145)));
  cam={x:(left+right-(r+l)*z)/2,y:(top+bottom-(t+b-18)*z)/2,z};
}
function zoom(f,x=width/2,y=height/2){
  follow=false;
  const z=Math.min(4,Math.max(.045,cam.z*f));
  cam.x=x-(x-cam.x)*z/cam.z;cam.y=y-(y-cam.y)*z/cam.z;cam.z=z;
}
$('center').onclick=center;$('out').onclick=()=>zoom(.8);$('in').onclick=()=>zoom(1.25);
canvas.addEventListener('wheel',e=>{
  if(!playing)return;
  e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.16),e.clientX,e.clientY);
},{passive:false});
canvas.addEventListener('pointerdown',e=>{
  if(!playing||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});dragged=pointers.size>1;
});
canvas.addEventListener('pointermove',e=>{
  const last=pointers.get(e.pointerId);if(!playing||!last)return;
  const x=e.clientX,y=e.clientY,dx=x-last.x,dy=y-last.y;
  if(!dragged&&Math.hypot(dx,dy)<5)return;
  dragged=true;follow=false;
  if(pointers.size===1){cam.x+=dx;cam.y+=dy}
  if(pointers.size===2){
    const other=[...pointers.values()].find(p=>p!==last);
    const d=Math.hypot(last.x-other.x,last.y-other.y);
    if(d>4)zoom(Math.hypot(x-other.x,y-other.y)/d,other.x,other.y);
  }
  pointers.set(e.pointerId,{x,y});
});
canvas.addEventListener('pointerup',e=>{
  if(!pointers.delete(e.pointerId)||!playing||dragged)return;
  pick(A.hit((e.clientX-cam.x)/cam.z,(e.clientY-cam.y)/cam.z));
});
for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
window.addEventListener('keydown',e=>{
  if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.repeat||modal.open||!playing||
    e.target.closest?.('textarea,input,select,[contenteditable],#arcade-chat,dialog'))return;
  const code=e.code;
  if(/^Digit[1-3]$/.test(code))select(Number(code[5])-1);
  else if(code==='Escape')pause();
  else if(code==='KeyR')rotate();
  else if(code==='KeyF')patrol();
  else if(code==='KeyT')craft();
  else if(code==='KeyZ')undo();
  else if(code==='Enter'&&ghost)build();
  else if(code.startsWith('Arrow')){
    const options=spots.filter(p=>p.auto);
    if(options.length){
      const i=options.findIndex(p=>p.q===focus?.q&&p.r===focus?.r);
      const step=code==='ArrowLeft'||code==='ArrowUp'?-1:1;
      pick(options[i<0?0:(i+step+options.length)%options.length]);
    }
  }else return;
  e.preventDefault();
});
const scene={tiles:[
  [0,-2,'wood'],[1,-2,'mill','-r--r-'],[2,-2,'wood'],[-1,-1,'pond','w-----'],[0,-1,'stream','-w-w--'],[1,-1,'bend','r---r-'],[2,-1,'lane','---r--'],
  [-2,0,'lane','r-----'],[-1,0,'row','r--r--'],[0,0,'town','rw-rw-'],[1,0,'bend','-r-r--'],[2,0,'wood'],
  [-2,1,'field'],[-1,1,'wood'],[0,1,'canal','-w--w-'],[1,1,'mill','-r--r-'],
  [-1,2,'lane','r-----'],[0,2,'dock','---rw-']
].map(([q,r,id,e='------'])=>({q,r,id,e}))};
let frameTime=0;
const still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function paint(ms){
  requestAnimationFrame(paint);
  if(document.hidden||ms-lastTime<(still?90:32))return;
  if(!still&&(!s||playing))frameTime+=Math.min(70,ms-lastTime)/1000;
  lastTime=ms;
  const portrait=width/height<=.8;
  const menuCam=portrait?{x:width*.5,y:height*.276,z:Math.min(width/665,height/1100)}:
    {x:width*.69,y:height*.51,z:Math.min(width/1115,height/535)};
  const c=s?cam:menuCam;
  A.frame(canvas,{w:width,h:height,dpr,cx:c.x,cy:c.y,z:c.z,s:s||scene,spots,ghost,focus,menu:!s,time:frameTime,overlay,landing:still?1:(frameTime-dropAt)/.38});
}
window.addEventListener('resize',resize);
home();resize();requestAnimationFrame(paint);
})();
