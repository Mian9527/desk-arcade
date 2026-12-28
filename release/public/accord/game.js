'use strict'
;(()=>{
  const $=id=>document.getElementById(id)
  let game,bots,timer,sound=true,count=3
  const sizes=document.querySelectorAll('[data-count]')
  for(const button of sizes)button.onclick=()=>{
    count=Number(button.dataset.count)
    for(const item of sizes){
      item.classList.toggle('sel',item===button)
      item.setAttribute('aria-pressed',item===button)
    }
  }
  $('guideBtn').onclick=()=>{$('guide').showModal();window.ArcadeSolo?.guide?.('#guideTitle','#guideClose')}
  $('guideClose').onclick=()=>$('guide').close()
  $('soundBtn').onclick=()=>{
    sound=!sound
    $('soundBtn').textContent=sound?'音效开':'音效关'
  }
  const leave=$('leavePractice')
  document.querySelector('.hallReturn').addEventListener('click',event=>{
    if($('play').hidden)return
    event.preventDefault()
    if(game&&!game.frame().finish){
      leave.returnValue=''
      leave.showModal()
    }else exitPractice()
  })
  leave.onclose=()=>{
    if(leave.returnValue==='leave')exitPractice()
  }
  function exitPractice(){
    clearTimeout(timer)
    window.ArcadeSolo?.active(false)
    game=null
    $('home').hidden=false
    $('play').hidden=true
    $('start').focus()
  }
  $('start').onclick=$('again').onclick=()=>{
    clearTimeout(timer)
    game=MatchSteps.watch(accordDeal(count,n=>Math.floor(Math.random()*n)),'accord',count)
    bots=accordBots()
    $('home').hidden=true
    $('play').hidden=false
    draw()
  }
  window.ArcadeSolo?.track?.('cards',()=>{
    if(!game)return
    const f=game.frame(),{board}=f.view(0)
    return {round:f.round,status:f.finish?'finished':'playing',chips:board.chips[0],history:board.history.length}
  })
  function draw(){
    clearTimeout(timer)
    const f=game.frame(),{board}=f.view(0)
    $('status').textContent=f.finish?'行动结束':f.status
    const replay=$('again')
    replay.hidden=!f.finish
    $('play').append(replay)
    window.ArcadeSolo?.active(!f.finish)
    const focused=document.activeElement
    const focus=focused.closest('.controls')&&(focused.dataset.rank||'confirm')
    ArcadeRender({$,g:{board},room:{me:0},can:!f.finish,submit(_, {data}){
      if(sound)ArcadeKit.beep()
      f.answer(data,0)
      draw()
    }})
    if(f.finish){
      document.querySelector('.outcome').append(replay)
      globalThis.ArcadeShowdown?.solo(board,{},null,{hands:board.shown.slice().sort((a,b)=>a.seat-b.seat).map(p=>p.cards),label:ArcadeShowdown.agent,common:board.common.map(ArcadeShowdown.agent),title:f.finish})
    }
    if(focus)document.querySelector(focus==='confirm'?'.controls .primary':'[data-rank="'+focus+'"].chip')?.focus({preventScroll:true})
    if(f.round<=4){
      const delay=board.chips.slice(1).includes(0)?520:180
      timer=setTimeout(()=>{
        if(bots(game.frame()))draw()
      },delay)
    }
  }
})()
