import {heroes,talents,life,bosses,twists,cards,start,step,history} from './rules.mjs'
const main=document.querySelector('main'), guide=document.querySelector('dialog')
const db=location.search.includes('sandbox')?sessionStorage:localStorage
const prefix='stage30.'
let s,frames,pos,selected,timer,audio,muted=false
const btn=(act,label,cls='',off=false)=>'<button class="'+cls+'" data-act="'+act+'" '+(off?'disabled':'')+'>'+label+'</button>'
const portrait=i=>'<div class="portrait p'+i+'"></div>'
const top=()=>'<nav>'+btn('home','‹ 菜单')+btn('guide','玩法')+btn('sound',muted?'音效关':'音效开')+'</nav>'
function beep(freq){
 if(muted||!window.AudioContext)return
 audio??=new AudioContext()
 const osc=audio.createOscillator(),gain=audio.createGain()
 osc.frequency.value=freq
 osc.frequency.exponentialRampToValueAtTime(85,audio.currentTime+.12)
 gain.gain.value=.08
 gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.15)
 osc.connect(gain).connect(audio.destination)
 osc.start();osc.stop(audio.currentTime+.16)
}
function show(html){
 clearTimeout(timer)
 main.innerHTML=html
 window.scrollTo(0,0)
}
function home(){
 frames=s=selected=null
 show('<div class="poster"><img src="art/home.png" alt="练习时长两年半">'+btn('new','开始练习','hot play')+btn('album','图鉴','hot book')+btn('guide','玩法','hot help')+'</div><footer>'+btn('records','录像厅 · 续局')+btn('sound',muted?'音效关':'音效开')+'</footer>')
}
function records(){
 frames=s=null
 const rows=Object.keys(db).filter(k=>/^stage30\.\d+-\d+$/.test(k)).sort().reverse().map(k=>{
  try{
   const run=JSON.parse(db[k])
   history(run)
   return '<article>'+new Date(Number(run.id.split('-')[0])).toLocaleString()+' · '+heroes[run.hero]+' · 第 '+(run.round+1)*6+' 月 · '+run.score+' 人气 '+btn('watch'+run.id,'复盘')+(run.phase==='end'?run.reason:btn('resume'+run.id,'继续','primary'))+'</article>'
  }catch{return '<article>录像缺步或版本异常</article>'}
 })
 show(top()+'<h1>录像厅</h1>'+(rows.join('')||'<p>还没开机，导演正在吃盒饭。</p>'))
}
function album(){
 show(top()+'<h1>造型图鉴</h1><div class="grid">'+heroes.map((name,i)=>'<article>'+portrait(i)+name+'<p>'+talents[i]+'</p></article>').join('')+'</div><h2>训练卡</h2><div class="grid">'+cards.map(([icon,name,text])=>'<article>'+icon+' '+name+'<p>'+text+'</p></article>').join('')+'</div>')
}
function save(action,i){
 s=step(s,action,i)
 try{db.setItem(prefix+s.id,JSON.stringify(s))}catch{alert('存储空间不足，本步未保存。')}
 selected=null
 beep(action==='auto'?170:440)
 render()
}
function schedule(){
 clearTimeout(timer)
 if(!frames&&s?.phase==='auto'&&!guide.open)timer=setTimeout(()=>save('auto',0),1050)
}
function battle(){
 const r=s.round
 const meter=(title,value,max)=>'<section>'+title+' '+value+' / '+max+'<div><i style="width:'+100*value/max+'%"></i></div></section>'
 const ended=['end','clear'].includes(s.phase)
 return '<div class="meters">'+meter(heroes[s.hero],s.hp,100)+meter(bosses[r],s.enemy,life[r])+'</div>'+
 '<div class="court">'+portrait(s.hero)+'<div class="rooster"></div>'+
 (s.hit?'<strong>−'+s.hit+'</strong><span class="ball">🏀</span>':'')+
 '<aside>🐣 '+s.birds+'　🛡️ '+s.shield+'　体力 −'+(s.loss&&s.hit?s.loss:0)+'</aside></div>'+
 (ended?'<h2>'+s.reason+' · '+s.score+' 人气</h2><p>'+(!s.enemy?['体育老师把你的篮球成绩算进了语文。','裁判申请回看录像，发现自己也在弹射。','保卫科没收了鸡蛋，连夜孵出了新科长。','调音师拔掉了电源，观众还在自动和声。','导演宣布你正式出道。首份工作是教篮球。'][r]:'下次录制请自备替补背带。')+'</p>'+(s.phase==='clear'?btn('next','领盒饭，下一场 »','primary'):btn('new','再练一次','primary')+btn('watch'+s.id,'整局复盘')):
 '<h2>'+(s.phase==='auto'?'下一拍自动进攻':'第 '+(s.beat+1)+' / 6 拍 · 选招')+'　对手反击 '+(8+3*r+(r===4&&s.phase==='auto'?5:0))+'</h2><div class="moves">'+
 ['🏀 运球突破','🥚 下蛋突击','💥 铁山靠'].map((name,i)=>{
 const forecast=step(s,s.phase,s.phase==='auto'?0:i)
 return btn('hit'+i,name+'<small>'+(s.phase==='auto'?'自动拍': '打 '+forecast.hit+' · 扣血 '+forecast.loss+(i===1?' · 鸡 +2':i===2?' · 盾 +25':''))+'</small>',i===2?'gold':'',s.phase==='auto')
 }).join('')+'</div>')
}
function render(){
 const pick=s.phase==='pick',draft=s.phase==='draft',r=s.round
 const bar=frames?'<nav>'+btn('records','退出复盘')+btn('back','上一步','',pos===0)+(pos+1)+' / '+frames.length+btn('forward','下一步','',pos===frames.length-1)+'</nav>':top()
 let html=pick?'<h1>本月造型三选一</h1>':'<h1>第 '+6*(r+1)+' 月 · '+bosses[r]+'</h1><p>'+twists[r]+'</p>'
 if(s.phase==='location'){
  show(bar+'<div '+(frames?'inert':'')+'><h1>外景 · 江边采风</h1><p>摄影师说，有人比我们先到了。点一下你觉得眼熟的地方。</p><div class="spot"><img src="art/river.png" alt="江边采风"><button data-act="find" aria-label="查看岛上竹林"></button></div><p id="hint" aria-live="polite"></p>'+btn('skip','赶回摄影棚 »')+'</div>')
  return
 }
 if(draft&&r===1&&s.deck.length===2&&s.found)html+='<p class="bonus">林业局来电：这片竹林一直坚持自己梳头。人气 +250</p>'
 if(pick||draft){
  if(draft)html+='<h2>'+heroes[s.hero]+'　♥ '+s.hp+'　训练 '+(s.deck.length%2+1)+' / 2</h2>'
  html+='<div class="grid">'+(pick?heroes:s.offers).map((id,i)=>{
   const [icon,name,text]=pick?['',id,talents[i]]:cards[id]
   return btn('choose'+i,(pick?portrait(i):'<b>'+icon+'</b>')+name+'<small>'+text+'</small>',(selected===i?'chosen ':'')+'card')
  }).join('')+'</div>'+btn('confirm',pick?'确认上场 »':'收下训练卡 »','primary',selected==null)
 }else html+=battle()
 if(!pick)html+='<details><summary>我的构筑 · '+s.deck.length+' 张　★ '+s.score+'</summary>'+talents[s.hero]+s.deck.map(id=>'<p>'+cards[id].join(' ')+'</p>').join('')+'</details>'
 show(bar+'<div '+(frames?'inert':'')+'>'+html+'</div>')
 schedule()
}
function select(i){
 selected=selected===i?null:i
 document.querySelectorAll('.card').forEach((el,j)=>{
  el.classList.toggle('chosen',j===selected)
  el.setAttribute('aria-pressed',j===selected)
 })
 document.querySelector('[data-act=confirm]').disabled=selected==null
 beep(650)
}
main.onclick=e=>{
 const button=e.target.closest('button')
 if(!button){
  if(!frames&&e.target.closest('.spot'))document.querySelector('#hint').textContent='摄影师摇了摇头，把镜头往岸上挪了挪。'
  return
 }
 const a=button.dataset.act
 if(a==='guide'){clearTimeout(timer);button.focus();guide.showModal()}
 if(a==='sound'){muted=!muted;button.textContent=muted?'音效关':'音效开';beep(520)}
 if(a==='home')home()
 if(a==='records')records()
 if(a==='album')album()
 if(a==='new'){
  frames=selected=null
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  s=start(Date.now()+'-'+seed,seed)
  render()
 }
 if(a.startsWith('choose'))select(+a.at(-1))
 if(a==='confirm')save(s.phase,selected)
 if(a.startsWith('hit'))save('skill',+a.at(-1))
 if(a==='find')save('location',1)
 if(a==='skip')save('location',0)
 if(a==='next')save('clear',0)
 if(/^(watch|resume)/.test(a)){
  const run=JSON.parse(db[prefix+a.replace(/^(watch|resume)/,'')])
  const timeline=history(run)
  frames=a.startsWith('watch')?timeline:null
  selected=null;pos=0;s=frames?frames[0]:run;render()
 }
 if(a==='forward'||a==='back'){pos+=a==='back'?-1:1;s=frames[pos];render()}
}
guide.onclick=e=>{if(e.target.closest('button'))guide.close()}
guide.onclose=schedule
home()
