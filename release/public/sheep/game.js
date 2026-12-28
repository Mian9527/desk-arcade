'use strict'
;(()=>{
  const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
  const draw=painter(canvas),store=ArcadeKit.store('sheep'),keys=new Set()
  const portrait=matchMedia('(max-width:700px) and (orientation:portrait)')
  const guide=$('guide'),sheet=$('sheet')
  let started=false,index=0,state,target,sound=store.get('sound',true),previous=0,acc=0,pointer=null
  const tone=f=>ArcadeKit.beep(f,.16,'sine',.075,sound)
  const time=ticks=>(ticks/60).toFixed(1)+' 秒'
  function select(i){
    index=i
    Array.from($('levels').children).forEach((b,j)=>{
      const old=Pasture.best(Pasture.create(j),store.get('best'+j,null))
      b.textContent=(j+1)+' '+Pasture.levels[j].name
      if(old)b.append(Object.assign(document.createElement('small'),{textContent:'✓'}))
      b.classList.toggle('sel',i===j);b.setAttribute('aria-pressed',String(i===j))
      if(j===i)$('bestline').textContent='三星 '+Pasture.levels[i].par+' 秒　·　'+(old?'最佳 '+time(old):'尚未完成')
    })
  }
  Pasture.levels.forEach((level,i)=>{
    const b=document.createElement('button')
    b.onclick=()=>select(i);$('levels').append(b)
  })
  select(0)
  function soundLabel(){$('soundBtn').textContent='音效'+(sound?'开':'关')}
  $('soundBtn').onclick=()=>{sound=!sound;store.set('sound',sound);soundLabel();tone(680)}
  soundLabel()
  const live=()=>state&&!state.stars&&!document.querySelector('dialog[open]')
  function reset(){keys.clear();pointer=null;target=null;previous=acc=0}
  function menu(){
    reset();state=null;sheet.close();ArcadeSolo.active(false)
    $('back').textContent='‹ 返回街机厅';$('play').hidden=true;$('home').hidden=false
    select(index);$('start').focus()
  }
  $('back').onclick=e=>{if(state){e.preventDefault();menu()}}
  function start(){
    reset();started=false;state=Pasture.create(index);sheet.close()
    $('home').hidden=true;$('play').hidden=false;$('back').textContent='‹ 返回上一级'
    $('name').textContent=state.level.name
    canvas.focus({preventScroll:true});ArcadeSolo.active(true);tone(523);paint()
  }
  function show(){
    reset()
    const {stars,ticks,level}=state
    if(stars){
      store.set('best'+index,Pasture.best(state,store.get('best'+index,null)))
      tone(990)
    }
    ArcadeSolo.active(false)
    $('heading').textContent=stars?'全员归圈　'+'★'.repeat(stars):'放牧暂停'
    $('result').textContent=level.name+' · '+time(ticks)+' · 三星 '+level.par+' 秒'
    $('proceed').textContent=stars?(index===Pasture.levels.length-1?'重新选关':'下一牧场'):'继续放牧'
    sheet.showModal()
  }
  function resume(){sheet.close();previous=0;ArcadeSolo.active(true);canvas.focus()}
  $('proceed').onclick=()=>{
    if(!state.stars)return resume()
    if(index===Pasture.levels.length-1)return menu()
    index++;start()
  }
  sheet.oncancel=e=>{e.preventDefault();state.stars?menu():resume()}
  $('menu').onclick=menu;$('restart').onclick=$('start').onclick=start
  $('pause').onclick=show
  $('guideBtn').onclick=()=>{
    reset();guide.showModal();ArcadeSolo.guide('#guideTitle','#guideClose')
  }
  $('guideClose').onclick=()=>guide.close()
  guide.onclose=()=>{previous=0}
  function signal(key){
    if(live()&&Pasture.signal(state,key)){started=true;tone(key==='call'?1160:158)}
  }
  $('call').onclick=()=>signal('call')
  $('bark').onclick=()=>signal('bark')
  function point(e){
    const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
    target=portrait.matches?{x:(1-y)*960,y:x*540}:{x:x*960,y:y*540}
    target.x=Math.min(928,Math.max(32,target.x));target.y=Math.min(508,Math.max(32,target.y))
  }
  canvas.onpointerdown=e=>{
    if(!live()||e.button||!e.isPrimary)return
    pointer=e.pointerId;canvas.setPointerCapture(pointer);point(e)
  }
  canvas.onpointermove=e=>{if(e.pointerId===pointer)point(e)}
  canvas.onlostpointercapture=()=>{pointer=null}
  canvas.onpointercancel=()=>{pointer=target=null}
  const directions={ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s',KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'}
  window.addEventListener('keydown',e=>{
    if(!live()||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return
    if(directions[e.code]){e.preventDefault();keys.add(e.code);target=null}
    else if(!e.repeat){
      if(e.code==='KeyQ')signal('call')
      if(e.code==='KeyE')signal('bark')
      if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();show()}
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  window.addEventListener('arcade-pause',reset)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&live())show()})
  function tick(){
    const {dog,saved}=state
    const down=k=>Number([...keys].some(code=>directions[code]===k))
    let x=down('d')-down('a'),y=down('s')-down('w')
    if(portrait.matches)[x,y]=[-y,x]
    if(target){
      x=target.x-dog.x;y=target.y-dog.y
      const r=Math.max(4,Math.hypot(x,y))
      x/=r;y/=r
      if(r===4&&pointer===null)target=null
    }
    if(x||y)started=true
    if(started)Pasture.step(state,x,y)
    if(saved!==state.saved)tone(570+state.saved*37)
  }
  function paint(){
    draw(state,target,portrait.matches)
    const label=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t}
    label('count','入圈 '+state.saved+' / '+state.flock.length)
    label('clock',time(state.ticks))
    label('tip',portrait.matches?state.level.hint.replace('右侧','上方').replace('左下方','右下方').replace('右上方','左上方').replace('右侧','上方').replace('下方羊群','右侧羊群').replace('上方的小队','左侧的小队').replace('上下两翼','左右两翼'):state.level.hint)
    for(const [key,title] of [['call','吹哨 Q'],['bark','吠叫 E']]){
      const cd=state[key]
      $(key).disabled=!!cd
      label(key,cd?title.slice(0,2)+' '+Math.ceil(cd/60)+'s':title)
    }
  }
  function frame(now){
    if(live()){
      acc+=previous?Math.min(150,now-previous):0;previous=now
      while(acc>=1000/60&&!state.stars){tick();acc-=1000/60}
      paint()
      if(state.stars)show()
    }
    requestAnimationFrame(frame)
  }
  ArcadeSolo.track('action',()=>state&&({level:index+1,progress:state.saved,remaining:state.flock.length-state.saved,
    time:state.ticks/60,score:state.stars,phase:state.stars?'won':live()?'play':'paused'}))
  requestAnimationFrame(frame)
})()
