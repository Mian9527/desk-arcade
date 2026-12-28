'use strict'
;(()=>{
  const $=id=>document.getElementById(id)
  const {labels,coord,dirOf}=PlaneGrid
  const store=ArcadeKit.store('planes')
  let sound=store.get('sound',true),manual=false,dir=0,mine,enemy,game,timer
  const beep=f=>ArcadeKit.beep(f,.12,'sine',.05,sound)
  function mode(m){
    manual=m
    for(const id of ['auto','manual']){
      const selected=(id==='manual')===manual
      $(id).classList.toggle('sel',selected)
      $(id).setAttribute('aria-pressed',selected)
    }
  }
  $('auto').onclick=()=>mode(false)
  $('manual').onclick=()=>mode(true)
  const soundText=()=>$('soundBtn').textContent=sound?'音效开':'音效关'
  soundText()
  $('soundBtn').onclick=()=>{sound=!sound;store.set('sound',sound);soundText();beep(500)}
  $('guideBtn').onclick=()=>{
    $('guide').showModal()
    window.ArcadeSolo?.guide?.('#guideTitle','#guideClose')
  }
  $('guideClose').onclick=()=>$('guide').close()
  const boards=[PlaneGrid.create($('enemy'),attack),PlaneGrid.create($('mine'),place)]
  function paint(side,fleet,shots=[],last=-1){
    const active=side===0&&game.winner===null
    const notes=side===1?null:game.notes
    boards[side](fleet,shots,last,notes,side===1?!game:active,active&&game.turn!==0)
  }
  let record
  function save(action){
    record(action,{seats:['human','bot'],manual,dir,mine,enemy,shots:game?.shots,turn:game?.turn,
      deadline:game?.deadline,notes:game?[...game.notes]:[],winner:game?.winner},
      game?.winner!=null?'击毁全部机头':null)
  }
  function setup(type='deploy',input){
    save({type,seat:0,input})
    paint(1,mine)
    $('status').textContent='已布阵 '+mine.length+' / 3'
    $('our').textContent=mine.length===3?'准备就绪':'选择机头位置'
    $('hint').textContent=mine.length===3?'点飞机可收回重摆':'机头朝'+['上','右','下','左'][dir]
    $('fight').disabled=mine.length!==3
    $('rotate').disabled=mine.length===3
    $('clear').disabled=!mine.length
    $('preview').style.transform='rotate('+dir*90+'deg)'
  }
  function place(i){
    if(game)return
    const index=mine.findIndex(p=>p.includes(i))
    if(index>=0)dir=dirOf(mine.splice(index,1)[0])
    else{
      if(mine.length===3)return ArcadeKit.toast('先点一架飞机收回')
      const p=Planes.plane(i,dir)
      if(!p||!Planes.valid([...mine,p]))return ArcadeKit.toast(p?'飞机不能重叠':'飞机超出边界')
      mine.push(p)
    }
    beep(520)
    setup('place',i)
  }
  $('rotate').onclick=()=>{dir=(dir+1)%4;setup('rotate')}
  $('clear').onclick=()=>{mine=[];setup('clear')}
  $('shuffle').onclick=()=>{mine=Planes.random();setup('shuffle')}
  let ticker
  function stopTimers(){
    clearTimeout(timer)
    clearInterval(ticker)
    $('clock').hidden=true
  }
  function begin(){
    stopTimers()
    window.ArcadeSolo?.active(false)
    game=null
    $('tools').hidden=true
    dir=0
    mine=manual?[]:Planes.random()
    $('home').hidden=$('target').hidden=$('again').hidden=$('legend').hidden=true
    $('play').hidden=$('setup').hidden=false
    enemy=null
    record=MatchSteps.local('planes','bot')
    setup('start')
    window.scrollTo(0,0)
  }
  $('start').onclick=$('again').onclick=begin
  $('menu').onclick=()=>{
    stopTimers()
    window.ArcadeSolo?.active(false)
    $('play').hidden=true
    $('home').hidden=false
    $('start').focus()
  }
  $('fight').onclick=()=>{
    enemy=Planes.random()
    game=Planes.start(mine,enemy)
    save({type:'fight',seat:0})
    window.ArcadeSolo?.active(true)
    $('setup').hidden=true
    $('target').hidden=$('legend').hidden=false
    $('tools').hidden=false
    $('mark').disabled=false
    lastShot=-1
    setMarking(false)
    $('our').textContent=$('their').textContent='剩余 3 架'
    paint(0,[])
    paint(1,mine)
    $('clock').hidden=false
    tick()
    ticker=setInterval(tick,200)
    window.scrollTo(0,0)
  }
  function tick(){
    if(game.winner!==null)return
    const shot=game.expire()
    if(shot){
      clearTimeout(timer)
      showShot(shot.side,shot.index,shot.result,true)
    }
    if(game.winner===null)PlaneGrid.countdown($('clock'),game.deadline)
  }
  function showShot(side,i,r,random=false){
    if(!r)return false
    save({type:random?'timeout':'fire',seat:side,input:i,result:r})
    if(!side)lastShot=i
    const over=game.winner!==null
    const shots=game.shots[side]
    const left=3-shots.filter(v=>v==='head').length
    $(side?'our':'their').textContent=(random?'随机 ':'')+coord(i)+' '+labels[r]+' · 剩余 '+left+' 架'
    paint(side,side?mine:over?enemy:[],shots,i)
    beep({miss:175,hit:385,head:820}[r])
    if(over){
      stopTimers()
      $('tools').hidden=true
      if(side)paint(0,enemy,game.shots[0])
      $('status').textContent=(side?'电脑获胜':'你赢了')+' · '+game.shots[0].filter(Boolean).length+' 回合'
      $('again').hidden=false
    }else{
      $('mark').disabled=!side
      if(side){
        setMarking(false)
        paint(0,[],game.shots[0],lastShot)
      }else{
        $('status').textContent=random?'超时随机攻击':'电脑瞄准中…'
        timer=setTimeout(()=>{
          if(Date.now()>=game.deadline)return tick()
          const cell=Planes.choose(game.shots[1])
          showShot(1,cell,game.fire(1,cell))
        },420)
      }
      PlaneGrid.countdown($('clock'),game.deadline)
    }
    return !over
  }
  window.ArcadeSolo?.track?.('puzzle',()=>game&&({
    moves:game.shots[0].filter(Boolean).length,
    matched:game.shots[0].filter(r=>r==='head').length,
    status:game.winner===null?'playing':game.winner?'lost':'won'
  }))
  let lastShot,marking,ink=0
  const palette=PlaneGrid.palette(ink,color=>{ink=color})
  $('tools').append(palette)
  function setMarking(on){
    if(!game||game.turn!==0||game.winner!==null)return
    marking=on
    palette.hidden=!on
    $('mark').setAttribute('aria-pressed',on)
    $('bomb').setAttribute('aria-pressed',!on)
    $('status').textContent=on?'标记中':'轮到你攻击'
    $('enemy').classList.toggle('marking',on)
  }
  $('bomb').onclick=()=>setMarking(false)
  $('mark').onclick=()=>setMarking(true)
  function attack(i){
    if(!game||game.turn!==0)return
    if(Date.now()>=game.deadline)return tick()
    if(marking){
      if(game.toggleMark(i,ink)){save({type:'mark',seat:0,input:[i,ink]});paint(0,[],game.shots[0],lastShot)}
      return
    }
    showShot(0,i,game.fire(0,i))
  }
})()
