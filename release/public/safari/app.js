'use strict';
(()=>{
const E=window.SafariEngine, Art=window.SafariScene
const $=id=>document.getElementById(id), text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v}
const on=(id,fn)=>$(id).addEventListener('click',fn)
const popup=$('popup'), field=$('field'), screens=['menu','camp','play','result','collection']
const keys=new Set()
globalThis.window?.ArcadeSolo?.track?.('sim',()=>game);
let game, screen, drag=null, audio, last=0, savedAt=0, toastUntil=0
function read(key){
 try{return localStorage.getItem('safari.'+key)}catch{$('notice').hidden=false;return null}
}
function write(key,value){
 try{localStorage.setItem('safari.'+key,value)}catch{$('notice').hidden=false}
}
let trip=E.restore(read('trip')), sound=read('sound')!=='0'
let photos=[],guide=[],records=[0,0],displays=[],encounters=[],stamps=[]
function remember(p){
 let discovery=''
 if(p.score>=65&&E.action(p)){
  const idx=p.pose==='对视'?2*E.species.length+p.id:2*p.id+Number(p.pose===E.species[p.id].alt)
  if(!displays[idx])discovery='新动作'
  if(!displays[idx]||displays[idx].score<p.score)displays[idx]=p
 }
 if(p.story>=0&&p.score>=70){
  if(!encounters[p.story])discovery='新相遇'
  if(!encounters[p.story]||encounters[p.story].score<p.score)encounters[p.story]=p
 }
 return discovery
}
try{
 const a=JSON.parse(read('archive'))
 if(Array.isArray(a?.photos))photos=a.photos.slice(0,24).filter(E.validPhoto)
 if(Array.isArray(a?.guide))guide=a.guide.slice(0,8).map((p,i)=>E.validPhoto(p)&&p.id===i?p:null)
 if(Array.isArray(a?.records))records=records.map((_,i)=>Number.isInteger(a.records[i])&&a.records[i]>=0&&a.records[i]<5000?a.records[i]:0)
 if(Array.isArray(a?.stamps))stamps=E.projects.map((_,i)=>a.stamps[i]===true)
 for(const list of [a?.displays,a?.encounters,photos,guide])if(Array.isArray(list)){
  for(const p of list.slice(0,24))if(E.validPhoto(p))remember(p)
 }
}catch{}
function archive(){write('archive',JSON.stringify({photos,guide,records,displays,encounters,stamps}))}
function save(){
 if(!game?.long)return
 trip=game.phase==='result'&&game.stage===3?null:game
 write('trip',JSON.stringify(trip))
 savedAt=game.leg?.t||0
}
function ping(freq=700,dur=.09,delay=0,sharp=false){
 if(!sound)return
 try{
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume()
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay
  o.type=sharp?'triangle':'sine';o.frequency.value=freq
  o.frequency.exponentialRampToValueAtTime(sharp?90:freq*1.14,t+dur)
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.095,t+.006);g.gain.exponentialRampToValueAtTime(.001,t+dur)
  o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur)
 }catch{}
}
function active(){
 const live=screen==='play'&&!popup.open&&game?.phase==='live'&&!document.hidden
 window.ArcadeSolo?.active(!!live)
 keys.clear();drag=null;last=performance.now()
}
function show(id){
 popup.close()
 screen=id
 for(const name of screens)$(name).hidden=name!==id
 $('safari').dataset.screen=id
 active()
 window.scrollTo(0,0)
}
function modal(body,actions,kind='info'){
 popup.innerHTML=body+'<div class="row">'+actions.map(([label],i)=>'<button'+(i===0?' class="gold"':'')+'>'+label+'</button>').join('')+'</div>'
 popup.dataset.kind=kind
 popup.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
  popup.close();actions[i][1]?.();active()
 })
 if(!popup.open)popup.showModal()
 popup.scrollTop=0;active()
}
popup.addEventListener('cancel',e=>{
 e.preventDefault()
 const kind=popup.dataset.kind
 popup.close()
 if(screen==='play'&&kind!=='pause')pause()
 else active()
})
function home(){
 show('menu')
 $('resume').hidden=!trip
 text('resume','继续考察　·　第 '+((trip?.stage||0)+1)+' 站')
 text('records','物种 '+guide.filter(Boolean).length+'/'+E.species.length+'　动作 '+displays.filter(Boolean).length+'/'+(3*E.species.length)+'　相遇 '+encounters.filter(Boolean).length+'/'+E.stories.length+'　专题 '+stamps.filter(Boolean).length+'/'+E.projects.length)
 text('high','短局最高 '+records[0]+'　　考察最高 '+records[1])
}
function help(){
 if(screen==='play')save()
 modal(`<div class="kicker">野外手册　/　操作与计分</div><h2>等它回头，再按快门</h2>
 <p>快速拍摄有 90 秒、10 张胶卷。点梅花鹿对焦，绿框出现后按快门。再拍赤狐或雪兔，每种至少 65 分即可收工。没有动物入镜也会消耗胶卷。</p>
 <p>点击或拖动实景移动取景框，抬手锁定最靠近框中心的动物。滚轮或 ＋／− 改变倍率。键盘用方向键或 WASD 移动，F 对焦，Z / X 变焦，空格拍照，C 潜伏，Esc 暂停。用取景中心瞄准金色足迹按 T，或直接点足迹。</p>
 <p>满分 100。对焦 26，居中或三分构图 20，主体占画幅约七成 20，特殊姿态 18，光线 16。裁切影响构图，树干、芦苇和其他动物遮挡最多扣 55 分。向移动光带靠近，雨夜可带夜光镜。</p>
 <h3>留意草尖与水纹</h3>
 <p>每种动物有两种特殊动作。看到「伏低 → 跃扑」等预兆，留点空间等它动。画面上方出现青色提示时，先缩至 1 倍，再点两只动物之间的菱形对焦。两只都完整入镜后，按整体构图计分。每站首张 70 分互动同框另加 50 分，物种记录只计算对焦的主角。</p>
 <p>快门积累惊扰，超过 40 会吓跑附近动物约 4.5 秒。潜伏能减弱噪声并加快恢复，代价是变焦上限降至 1.6 倍。找齐两处足迹，珍稀动物会留到本站结束。</p>
 <p>想拍对视，按 C 潜伏，对焦后跟住同一只动物 2 秒。惊扰降至 12 以内、视线清晰且没有相遇预告时，点「回望」或再按 F，趁它注视镜头按快门。每只动物每站只回应一次。动作图鉴收录 65 分以上的照片，回望镜头专题要求 3 种动物各达 76 分。</p>
 <h3>四站考察</h3>
 <p>考察四站，每站 105 秒。完成至少 3 份指定委托，累计拍到 4 种不同动物（各 65 分）即获胜。每站每种合格照片取最高分相加，完成委托加 100，特写奖励加 60。两项各给 1 补给点。第 2 站起每站增补 2 张胶卷。带光线条件的委托可等光带移近或带夜光镜。指定姿态的委托要在动物做出该动作时拍摄。</p>
 <p>第一站出发前选专题。旅程获胜并达成专题可额外获得 160 分和纪念章。转场多给 1 张胶卷。安静完成委托后原地回访能提前认出足迹，惊扰后立即回访则更容易吓跑动物。转场可消除警戒。</p>
 <p>营地可用补给点购买当次胶卷，或投资整趟旅程生效的设施。拍摄中按 H 查手记，有双镜包时按 Q 可换一次装备。相册保留最近 24 张有主体的照片，图鉴单独保留各物种、动作和相遇的最高合格作品。考察自动存于本机，短局不会覆盖考察。</p>`,[[screen==='play'?'继续拍摄':'知道了']])
 window.ArcadeSolo?.guide?.('#popup>h2');
}
function pause(){
 if(screen!=='play'||game.phase!=='live')return
 save()
 if(popup.open)return
 modal('<div class="kicker">取景已暂停</div><h2>'+E.places[game.leg.place]+'</h2><p>'+(game.long?'返回后可从「继续考察」接着拍摄。':'回主菜单将结束这次短局，已拍照片仍会保留。')+'</p>',[['继续拍摄'],['拍摄指南',help],['回主菜单',home]],'pause')
}
function startLong(){
 game=E.create(true,randomSeed());save();camp()
}
function listFound(){
 return game.found.map(id=>E.species[id].name).join('、')||'尚无记录'
}
function logbook(){
 return '<p>委托 '+game.contracts+' / 3　·　物种 '+game.found.length+' / 4　·　积分 '+game.total+'<br>已拍到 '+listFound()+'</p>'
}
function projectLine(now){
 const p=E.projectProgress(game,now)
 return p?p.name+'　'+p.count+' / '+p.need:''
}
function forecast(){
 const steps=[0,1,2,3].map(i=>{
  const past=game.history[i]
  const list=past?[E.places[past.place]+' · '+(past.ok?'完成':'未达成')+' · 最高 '+past.best+' 分']:
   E.routes(game,i).map(r=>E.places[r.place]+' · '+E.skies[r.sky]+'　'+r.label)
  return '<div class="forecast"><b>第 '+(i+1)+' 站'+(i===game.stage?' · 当前':'')+'</b><p>'+list.join('<br>')+'</p></div>'
 })
 modal('<div class="kicker">四站考察　/　路线预报</div><h2>先看看后面的委托</h2>'+steps.join('')+
  '<p>每站任选一处。安静完成后回访会多认出一处足迹，惊扰降低 30%，同框时间增加 0.6 秒。吓跑动物后立即回访会增加 30% 惊扰。转场可重置警戒，多得 1 张胶卷。</p>',[['返回营地']])
}
function trustLine(route){
 if(route.move)return '转场 · 额外补 1 张'
 if(route.trust===1)return '熟悉 · 预知足迹，惊扰降低 30%'
 if(route.trust===-1)return '警戒 · 惊扰增加 30%'
 return ''
}
function camp(){
 show('camp')
 const r=E.routes(game)
 let {place=game.history.at(-1)?.place===0?1:0,g=0,buy=false,upgrade=-1}=game.plan||{}
 $('camp').innerHTML=`<div class="kicker">考察旅程　/　第 ${game.stage+1} 站，共四站</div>
 <div class="sectionhead"><h2>下一个观察点</h2><button id="forecast">四站预报</button></div>
 <div class="summary">${logbook()}<p>四站完成 3 份委托，拍到 4 种动物（每种 ≥ 65 分）。<br>每站 105 秒，余片保留。特写和委托各奖 1 补给点。</p></div>
 <div class="projectline"><b id="topic"></b><span id="brief"></span><button id="selectproject">${game.stage?'专题进度':'换专题'}</button></div>
 <div class="routes">${r.map(a=>`<button><canvas width="480" height="136"></canvas><b>${E.places[a.place]}　·　${E.skies[a.sky]}</b><strong>${a.label}</strong><small>${E.events[a.event]}</small>${trustLine(a)?'<small class="relation">'+trustLine(a)+'</small>':''}</button>`).join('')}</div>
 <h3>选择一件装备</h3><div class="gearlist">${E.gear.map(a=>'<button><b>'+a[0]+'</b><small>'+a[1]+'</small></button>').join('')}</div>
 <div class="supplyline"><div><b id="supply"></b><small id="owned"></small></div>
 <button id="buy">换胶卷</button><button id="invest">营地升级</button><button id="go" class="gold">出发拍摄</button><button id="exit">回主菜单</button></div>`
 const routes=$('camp').querySelectorAll('.routes button'), gears=$('camp').querySelectorAll('.gearlist button')
 function update(){
  const pack=E.prepare(game,place,g,buy,upgrade)
  routes.forEach((b,i)=>b.setAttribute('aria-pressed',i===place))
  gears.forEach((b,i)=>b.setAttribute('aria-pressed',i===g))
  text('topic','专题 · '+projectLine())
  text('brief',E.projects[game.project].note)
  text('supply','出发时 '+pack.film+' 张胶卷　余 '+pack.credits+' 点')
  const perks=E.upgrades.filter((v,i)=>pack.perks&(1<<i)).map(v=>v.name)
  text('owned',perks.length?'全程生效　'+perks.join('、'):'可留点数，用于后续营地升级')
  $('buy').disabled=!buy&&pack.credits<2;text('buy',buy?'取消换片':'2 点换 4 张')
  text('invest',upgrade===-1?'营地升级':'调整升级')
  game.plan={place,g,buy,upgrade}
  save()
 }
 routes.forEach((b,i)=>{
  const l=E.prepare(game,i,0).leg;l.t=5
  b.querySelector('canvas').getContext('2d').drawImage(Art.paint(l),0,256,1440,408,0,0,480,136)
  b.onclick=()=>{place=i;update()}
 })
 gears.forEach((b,i)=>b.onclick=()=>{g=i;update()})
 on('forecast',forecast)
 on('selectproject',()=>{
  const choose=game.stage===0
  const all=E.projects.map((a,i)=>{
   const progress=E.projectProgress({...game,project:i})
   return '<p><b>'+a.name+'</b>　'+(stamps[i]?'已盖章　':'')+(choose?'':progress.count+' / '+a.need+'　')+a.note+'</p>'
  })
  modal('<div class="kicker">专题摄影　/　'+E.projects[game.project].name+'</div><h2>'+(choose?'为这趟旅程选一个主题':'专题进度')+'</h2>'+
   (choose?all.join(''):all[game.project])+
   '<p>第 1 站出发后锁定。旅程获胜的同时完成选定专题，另加 160 分并在图鉴盖章。</p>',
   [['返回'],...(choose?E.projects.map((a,i)=>[a.name,()=>{E.chooseProject(game,i);update()}]):[])])
 })
 on('invest',()=>{
  const budget=game.credits-(buy?2:0)
  const lines=[],choices=[['返回']]
  E.upgrades.forEach((u,i)=>{
   const owned=game.perks&(1<<i)
   const state=owned?'已安装':i===upgrade?'已选':u.cost+' 点'
   lines.push('<p><b>'+u.name+'　·　'+state+'</b><br>'+u.note+'</p>')
   if(!owned&&u.cost<=budget&&i!==upgrade)choices.push([u.name,()=>{upgrade=i;update()}])
  })
  if(upgrade!==-1)choices.push(['取消升级',()=>{upgrade=-1;update()}])
  modal('<div class="kicker">营地升级　/　可用 '+budget+' 点</div><h2>从本站用到旅程结束</h2>'+lines.join('')+'<p>每站最多安装一件，出发时扣点。可保留补给点，委托与特写各奖 1 点。</p>',choices)
 })
 on('buy',()=>{buy=!buy;update()});on('exit',home)
 on('go',()=>{if(E.depart(game,place,g,buy,upgrade)){save();play()}})
 update()
}
function play(){
 show('play');ping();toastUntil=0
 const l=game.leg
 text('location',E.places[l.place]+' · '+E.skies[l.sky]+(game.long?'　'+(game.stage+1)+'/4':''))
 text('hint','点动物对焦 · 滚轮变焦 · C 潜伏跟拍 2 秒后按 F 回望 · 空格拍摄 · H 查手记')
 $('toast').hidden=true
 draw()
}
const running=()=>screen==='play'&&!popup.open&&!document.hidden&&game?.phase==='live'
function tell(msg){
 text('toast',msg);$('toast').hidden=false;toastUntil=performance.now()+2250
}
function brief(r,p){
 if(!r)return '两种各 ≥ 65 分　'+p.ids.length+'/2'
 if(r.kind==='series'&&p.missing.length===1)return E.species[r.target].name+' · 还差'+p.missing[0]+' ≥ 72 分'
 return r.label
}
function notes(){
 if(!running())return
 save()
 const l=game.leg,p=E.progress(game),r=game.long?E.routes(game)[l.place]:null
 const e=E.encounter(l),project=E.projectProgress(game,p)
 const hint=e?(e.active?'正在发生':Math.ceil(e.until)+' 秒后')+' · '+e.action+'。两只都完整入镜时，按组合计分。':''
 const list=E.species.slice(4*l.place,4*l.place+4).map(a=>{
  const shots=l.shots.filter(x=>x.id===a.id)
  const best=Math.max(0,...shots.map(x=>x.score))
  const marks=[a.pose,a.alt].map((kind,i)=>(shots.some(x=>x.pose===kind&&x.score>=65)?'✓ ':'')+a.cues[i]+' → '+kind)
  return '<p><b>'+a.name+'　'+(best?best+' 分':'待拍')+'</b><br>'+marks.join('　')+'</p>'
 })
 const trust=game.long&&game.v===2?(p.quiet?'尚未惊动动物，安静完成可获得回访优势。':'已惊动动物，下站转场可避开警戒。'):''
 modal('<div class="kicker">野外手记　/　计时已暂停</div><h2>'+(p.ok?'委托完成':'本站目标')+'</h2><p>'+brief(r,p)+'</p>'+
  (game.v===2?list.join(''):'')+(hint?'<h3>相遇预报</h3><p>'+hint+'</p>':'')+
  (game.long&&project?'<h3>'+projectLine(p)+'</h3><p>'+project.note+'</p><p>'+trust+'</p>':'')+
  '<p>本次快门将增加 '+Math.round(E.noiseCost(l))+' 惊扰。累计超过 40 时会吓跑附近动物。</p>',[['继续拍摄'],['拍摄指南',help]])
}
function swap(){
 if(!running()||!(game.leg.perks&4)||game.leg.swapped)return
 const choices=[['暂不更换']]
 E.gear.forEach(([name],i)=>{
  if(i!==game.leg.gear)choices.push([name,()=>{
   if(E.switchGear(game,i)){save();draw();tell('已换装 · '+name)}
  }])
 })
 modal('<div class="kicker">双镜包　/　每站一次</div><h2>更换装备</h2>'+
  E.gear.map(([name,desc],i)=>'<p><b>'+name+(i===game.leg.gear?' · 当前':'')+'</b>　'+desc+'</p>').join(''),choices)
}
function advice(l,v,r,p,e){
 const a=v?.a
 if(e?.warning&&!e.broken&&(r?.kind==='pair'&&!p.ok||a?.meeting!=null)){
  if(v?.story>=0)return '两只完整入镜，快门！'
  if(l.z>1.01)return '缩到 1 倍，准备拍同框'
  if(e.active)return '点青色菱形，锁定同框'
 }
 if(!a)return '点动物，让它进入取景框'
 if(!v.focused)return '按对焦，锁定主体'
 if(a.pose==='对视')return '它在看你，快按快门！'
 if(E.watchReady(l,v))return '点「回望」或按 F'
 if(E.watching(l,v))return '保持对焦 · '+(2-l.held).toFixed(1)+' 秒后可回望'
 if(l.blind&&l.look&&l.look[a.i]<0&&l.noise>12)return '等惊扰降到 12，再跟拍'
 if(v.block>.19)return '有遮挡，等它走到空地'
 if(a.scared)return '受惊了，静候片刻'
 if(v.clip>.03)return '画面裁切，缩小倍率'
 if(a.next)return a.pose+' → '+a.next+'，准备快门'
 if(r&&!p.ok&&a.id===l.target){
  if(r.kind==='light'&&v.parts[4]<r.light)return '等光带移到主体上'
  const need=r.kind==='pose'?a.pose===E.species[a.id].pose?'':E.species[a.id].pose:
   r.kind==='alt'?a.pose===a.alt?'':a.alt:r.kind==='series'&&!p.missing.includes(a.pose)?p.missing.join('或'):''
  if(need)return '等待'+need
 }
 if(v.parts[2]<14)return '主体偏小，试试放大'
 if(a.special)return '精彩瞬间，按快门！'
 return '已对焦，可等特殊动作'
}
let previousCue=''
function updateMeter(l,v){
 const p=E.progress(game),a=v?.a,e=E.encounter(l)
 text('timer',Math.ceil(l.limit-l.t)+' 秒');text('film','余 '+game.film+' 张')
 const route=game.long?E.routes(game)[l.place]:null
 const liveLight=route?.kind==='light'&&v&&!p.ok?'（现 '+v.parts[4]+'）':''
 text('mission',(p.ok?'已达成 · ':'')+brief(route,p)+liveLight)
 text('bonus',p.duo&&p.extra?'特写与同框已达成':p.extra?'特写已达成 · 同框 ≥ 70 分再奖 50':'特写奖励 · 特殊姿态或珍稀种 ≥ 76 分')
 text('trail',l.marks===3?'珍稀种已现身':'金色足迹 '+(l.marks?1:0)+'/2')
 const cost=E.noiseCost(l)
 text('noise',cost?'惊扰 '+Math.ceil(l.noise)+'（+'+Math.round(cost)+'）':'静音剩 '+(2-l.spent)+' 张')
 $('noise').dataset.risk=cost&&l.noise+cost>40?'high':'low'
 const canSwap=!!(l.perks&4)&&!l.swapped
 $('gear').disabled=!canSwap
 text('gear',E.gear[l.gear][0]+(canSwap?' · 换装':''))
 text('scale',l.z.toFixed(1)+' ×')
 text('blind',l.blind?'退出潜伏':'潜伏')
 $('blind').setAttribute('aria-pressed',l.blind)
 const ready=E.watchReady(l,v)
 text('focus',ready?'回望':'对焦')
 $('focus').dataset.ready=String(ready)
 text('end',p.ok?'完成收工':'收工')
 text('subject',a?a.name+' · '+a.pose:'等待入镜')
 text('rating',v?'约 '+v.score+' 分':'—')
 text('advice',advice(l,v,route,p,e))
 text('details',v?'构图 '+v.parts[1]+'　大小 '+v.parts[2]+'　光线 '+v.parts[4]+'　遮挡 '+v.parts[5]:'移动取景框寻找动物')
 const warning=e?.warning
 $('sign').hidden=!warning
 if(warning){
  const cue=e.active?(e.broken?'受惊散开 · 等下一次相遇':(v?.story>=0?'同框就绪':'1 倍点菱形对焦')+' · '+Math.ceil(Math.min(l.limit,e.end)-l.t)+' 秒'):
   e.sign+' · '+Math.ceil(e.until)+' 秒后，先缩至 1 倍'
  text('sign',e.name+'　'+cue)
  if(previousCue!==cue&&e.active&&!e.broken&&!previousCue.includes('同框就绪')&&!previousCue.includes('点菱形')){
   ping(570,.1);ping(860,.14,.12)
  }
  previousCue=cue
 }else previousCue=''
 if(l.spent){
  const next=game.long&&game.v===2?'　·　专题 '+projectLine(p):''
  text('hint','本站合格　'+(p.ids.map(i=>E.species[i].name).join('、')||'暂无')+next+(p.ok?'　·　可收工':''))
 }
}
function draw(){
 const l=game.leg,actors=E.subjects(l),v=E.evaluate(l,actors),src=Art.paint(l,actors)
 Art.overlay(field,l,v,src);Art.crop($('lens'),l,src,v)
 updateMeter(l,v)
 if(performance.now()>toastUntil)$('toast').hidden=true
}
function shutter(){
 if(!running())return
 const shot=E.shoot(game)
 if(!shot)return
 ping(1530,.065,0,true);ping(520,.08,.07,true)
 $('flash').animate?.([{opacity:.66},{opacity:0}],{duration:180})
 const p=shot.photo
 if(p){
  photos.unshift(p);photos.length=Math.min(photos.length,24)
  const fresh=!guide[p.id]&&p.score>=65
  if(p.score>=65&&(!guide[p.id]||guide[p.id].score<p.score))guide[p.id]=p
  const newMark=remember(p)
  archive()
  const name=p.story>=0?E.stories[p.story].name:E.species[p.id].name+' · '+p.pose
  tell(name+'　'+p.score+' 分'+(newMark?'　'+newMark:fresh?'　图鉴解锁':''))
 }else tell('空镜 · 消耗 1 张，请先点动物')
 if(game.phase==='result')result()
 else{save();draw()}
}
function renderPhoto(canvas,p){Art.crop(canvas,p)}
function result(){
 show('result')
 const end=!game.long||game.stage===3,p=E.progress(game),ok=end?E.won(game):p.ok
 const best=[...game.leg.shots].sort((a,b)=>b.score-a.score)[0]
 const goal=game.long?E.projectProgress(game):null,earned=end&&ok&&goal?.done
 if(end){
  const i=Number(game.long)
  if(earned)stamps[game.project]=true
  records[i]=Math.max(records[i],game.total);archive()
 }
 save()
 ping(ok?610:300,.24);ping(ok?910:223,.27,.16)
 $('result').innerHTML=`<div class="kicker">${game.long?'第 '+(game.stage+1)+' 站':'快速拍摄'}　/　${E.places[game.leg.place]}　·　共用 ${game.leg.spent} 张胶卷</div>
 <h2>${end?(ok?(game.long?'考察圆满完成':'拍摄成功'):(game.long?'考察未达标':'拍摄未达标')):p.ok?'委托完成':'本站委托未完成'}</h2>
 <div class="review">${best?'<button id="best"><canvas width="720" height="450"></canvas><b>本站最佳　'+E.species[best.id].name+' · '+best.pose+'　'+best.score+' 分</b></button>':''}
 <div><h3>累计积分　${game.total}</h3><p>合格作品 +${p.portfolio}　委托 +${p.ok?100:0}　特写 +${p.extra?60:0}${p.duo?'　同框 +50':''}</p>
 ${goal?'<p class="relation">'+projectLine()+(earned?'　专题盖章 +160':end?'　未盖章':'')+'</p>':''}
 ${game.long&&!p.ok?'<p>未完成　'+brief(E.routes(game)[game.leg.place],p)+'</p>':''}
 ${game.long?logbook()+'<p>达标条件为完成 3 份委托、拍到 4 种动物。<br>余片 '+game.film+' 张　补给 '+game.credits+' 点</p>':'<p>需要两种动物各达 65 分。<br>本次合格物种　'+listFound()+'</p>'}
 <p>${!end&&goal?trustLine(E.routes(game,game.stage+1)[game.leg.place])||'转场额外获得一张胶卷。':ok?'点照片可查看分项与构图。':'点动物锁定对焦，调整倍率使主体占画幅约七成。'}</p></div></div>
 <div class="row"><button class="gold" id="again">${end?(game.long?'重新考察':'再拍一局'):'下一站'}</button><button id="reel">本站底片</button><button id="exit">回主菜单</button></div>`
 if(best){renderPhoto($('best').querySelector('canvas'),best);on('best',()=>inspect(best))}
 if(!game.long){
  const change=document.createElement('button')
  change.textContent='换景再拍'
  change.onclick=()=>{
   const {place,sky}=game.leg
   game=E.create(false,randomSeed());game.leg.place=1-place;game.leg.sky=(sky+1)%4
   play()
  }
  $('result').querySelector('.row').append(change)
 }
 on('again',()=>{if(!end){E.advance(game);save();camp()}else if(game.long)startLong();else quick()})
 on('exit',home);on('reel',()=>collection('reel'))
}
function inspect(p){
 const v=E.evaluate(p)
 modal(`<h2>${v.a.name} · ${p.pose}　${p.score} 分</h2><canvas id="print" width="800" height="500"></canvas>
 <p>${E.places[p.place]} · ${E.skies[p.sky]}　${E.gear[p.gear]}　${p.z.toFixed(1)} 倍</p>
 <p>对焦 ${v.parts[0]}　构图 ${v.parts[1]}　大小 ${v.parts[2]}　姿态 ${v.parts[3]}　光线 ${v.parts[4]}　遮挡 ${v.parts[5]}</p>
 ${p.story>=0?'<p class="relation">'+E.stories[p.story].name+' · '+E.stories[p.story].action+'</p>':''}
 <p>${v.a.note}</p>`,[['返回']])
 renderPhoto($('print'),p)
}
function collection(mode){
 const tabs=[['book','物种'],['actions','动作'],['stories','相遇'],['medals','专题']]
 const reel=mode==='reel',book=tabs.some(([key])=>mode===key)
 show('collection')
 const heading=book?'物种图鉴':reel?'本站底片':'我的相册 · 最近 24 张'
 const explain={book:'每种动物拍到 65 分，留存最佳作品',actions:'每个动作达到 65 分，留下独立照片',
  stories:'两只完整入镜并对焦，达到 70 分',medals:'考察获胜并完成选定专题，获得纪念章'}
 $('collection').innerHTML='<div class="kicker">自然摄影手记　/　'+(explain[mode]||'点照片查看分项')+'</div><div class="row"><h2>'+heading+'</h2><button id="return">'+(reel?'回结算':'回主菜单')+'</button></div>'+
  (book?'<div class="tabs">'+tabs.map(([key,label])=>'<button id="tab'+key+'" aria-pressed="'+(mode===key)+'">'+label+'</button>').join('')+'</div>':'')+'<div id="prints"></div>'
 if(book)for(const [id] of tabs)on(`tab${id}`,()=>collection(id))
 const prints=$('prints')
 prints.dataset.page=mode
 function tile(p,title,hint,earned=false){
  const el=document.createElement(p?'button':'div')
  const badge=mode==='medals'?'<span class="stamp" data-earned="'+earned+'">'+(earned?'已盖章':'待完成')+'</span>':''
  el.innerHTML=(p?'<canvas width="352" height="220"></canvas>':'')+badge+'<b>'+title+(p?'　'+p.score+' 分':'')+'</b><small>'+hint+'</small>'
  if(p){
   renderPhoto(el.querySelector('canvas'),p)
   el.onclick=()=>inspect(p)
  }
  prints.append(el)
 }
 if(mode==='book'){
  E.species.forEach((a,i)=>tile(guide[i],a.name,guide[i]?a.hint:E.places[i>>2]+(a.rare?' · 寻找金色足迹':' · 等待拍摄')))
 }else if(mode==='actions'){
  E.species.forEach((a,i)=>[a.pose,a.alt].forEach((pose,j)=>{
   tile(displays[i*2+j],a.name+' · '+pose,'前兆 · '+a.cues[j]+(j?'　'+a.note:'　'+a.hint))
  }))
  E.species.forEach((a,i)=>tile(displays[2*E.species.length+i],a.name+' · 对视','潜伏跟拍 2 秒，点回望后拍照'))
 }else if(mode==='stories'){
  E.stories.forEach((event,i)=>tile(encounters[i],event.name,E.places[i>>1]+' · '+event.sign+'。'+event.action+'。'))
 }else if(mode==='medals'){
  E.projects.forEach((a,i)=>tile(null,a.name,a.note,stamps[i]))
 }else{
  const list=reel?[...game.leg.shots].reverse():photos
  if(!list.length)text('prints','还没有拍到动物。对焦后按快门试试。')
  list.forEach(p=>tile(p,E.species[p.id].name,E.places[p.place]+' · '+(E.stories[p.story]?.name||p.pose)))
 }
 on('return',reel?result:home)
}
function randomSeed(){return Math.floor(Math.random()*4294967296)}
function quick(){game=E.create(false,randomSeed());play()}
on('quick',quick)
on('tour',()=>trip?modal('<h2>开启新旅程？</h2><p>将覆盖本机尚未结束的考察。图鉴和相册不受影响。</p>',[['保留存档'],['重新考察',startLong]]):startLong())
on('resume',()=>{game=trip;if(game)({live:play,camp,result})[game.phase]()})
on('album',()=>collection('album'));on('book',()=>collection('book'))
on('sound',()=>{sound=!sound;text('sound',sound?'音效开':'音效关');write('sound',sound?'1':'0');ping()})
text('sound',sound?'音效开':'音效关')
on('guide',help);on('pause',pause);on('shoot',shutter)
on('notes',notes);on('gear',swap)
on('end',()=>{
 if(!running())return
 const finish=()=>{E.finish(game);result()}
 if(E.progress(game).ok)finish()
 else modal('<h2>提前收工？</h2><p>当前委托还未完成。'+(game.long?'收工后将用掉本站机会。':'本局将判为未达标。')+'</p>',[['继续拍摄'],['确认收工',finish]])
})
function zoom(dir){
 if(!running())return
 const l=game.leg
 E.aim(l,l.x,l.y,l.z+dir*.1)
}
function focus(){
 if(!running())return
 if(E.focus(game.leg))ping(960,.05)
 else tell('框内没有动物')
}
function focusOrPortrait(){
 if(!running())return
 if(!E.portrait(game))return focus()
 ping(790);ping(1080,.09,.12)
 tell('对视中 · 快按快门！')
 save()
}
function blind(){
 if(!running())return
 const l=game.leg;l.blind=!l.blind;zoom(0)
 if(!l.blind&&l.look){l.observing=-1;l.held=0}
 tell(l.blind?'潜伏中 · 对焦跟拍 2 秒后可回望':'恢复自由拍摄')
}
function trace(x,y){
 const l=game.leg
 if(!E.track(l,x,y))return false
 tell(l.marks===3?'踪迹确认 · 珍稀动物出现':'找到足迹 · 还差一处')
 ping(650);ping(920,.16,.1);save();return true
}
on('in',()=>zoom(1));on('out',()=>zoom(-1));on('focus',focusOrPortrait);on('blind',blind)
function point(e){
 const r=field.getBoundingClientRect()
 return [(e.clientX-r.left)*1440/r.width,(e.clientY-r.top)*810/r.height]
}
field.addEventListener('pointerdown',e=>{
 if(!running()||drag!==null||e.button!==0)return
 const [x,y]=point(e)
 if(trace(x,y))return
 drag=e.pointerId;field.setPointerCapture(drag);E.aim(game.leg,x,y)
})
field.addEventListener('pointermove',e=>{if(running()&&drag===e.pointerId)E.aim(game.leg,...point(e))})
field.addEventListener('pointerup',e=>{
 if(running()&&drag===e.pointerId){drag=null;E.aim(game.leg,...point(e));focus()}
})
field.addEventListener('lostpointercapture',()=>{drag=null})
field.addEventListener('wheel',e=>{if(running()){e.preventDefault();zoom(-Math.sign(e.deltaY))}},{passive:false})
const motions=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS']
window.addEventListener('keydown',e=>{
 if(!running()||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return
 const code=e.code
 if(motions.includes(code)){keys.add(code);e.preventDefault();return}
 const fn={Space:shutter,KeyZ:()=>zoom(-1),KeyX:()=>zoom(1),KeyF:focusOrPortrait,Escape:pause,KeyC:blind,KeyH:notes,KeyQ:swap,KeyT:()=>trace(game.leg.x,game.leg.y)}[code]
 if(fn){e.preventDefault();if(!e.repeat)fn()}
})
window.addEventListener('keyup',e=>keys.delete(e.code))
for(const name of ['arcade-pause','blur','pagehide'])window.addEventListener(name,pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
function loop(now){
 requestAnimationFrame(loop)
 if(!running()||now-last<1000/40)return
 const dt=Math.min(.25,(now-last)/1000);last=now
 const l=game.leg
 const val=i=>Number(keys.has(motions[i])||keys.has(motions[i+4]))
 if(keys.size)E.aim(l,l.x+dt*525*(val(1)-val(0)),l.y+dt*525*(val(3)-val(2)))
 E.tick(game,dt)
 if(game.phase==='result')return result()
 if(game.long&&l.t-savedAt>2)save()
 draw()
}
home()
requestAnimationFrame(loop)
})()
