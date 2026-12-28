'use strict'
const $=id=>document.getElementById(id)
let level=0,game,sound=true
const save=ArcadeKit.store('probe')
const cleared=new Set(save.get('cleared',[]))
window.ArcadeSolo?.track?.('puzzle',()=>game&&({
  level:level+1,moves:game.log.size,won:game.won
}))
function tone(freq){ ArcadeKit.beep(freq,.13,'sine',.06,sound) }
function button(parent,label,act){
  const el=document.createElement('button')
  el.textContent=label
  el.onclick=act
  $(parent).append(el)
  return el
}

function select(i){
  level=i
  const tier=Math.floor(level/20)
  for(const [j,el] of [...$('tiers').children].entries()){
    el.classList.toggle('sel',tier===j)
    el.setAttribute('aria-pressed',tier===j)
  }
  for(const [j,el] of [...$('levels').children].entries()){
    const id=tier*20+j,done=cleared.has(id)
    el.classList.toggle('done',done)
    el.setAttribute('aria-pressed',id===i)
    el.setAttribute('aria-label','第 '+(j+1)+' 图'+(done?' 已通关':''))
  }
  $('start').textContent='开始 · '+Probe.levels[i].name
}
Probe.tiers.forEach((name,i)=>button('tiers',name,()=>select(i*20)))
for(let j=0;j<20;j++)button('levels',String(j+1).padStart(2,'0'),()=>select(Math.floor(level/20)*20+j))
select(0)
$('sound').onclick=()=>{
  sound=!sound
  $('sound').textContent=sound?'音效开':'音效关'
  tone(640)
}
$('help').onclick=()=>{
  $('guide').showModal()
  ArcadeSolo.guide('#guideTitle','#guideClose')
}
$('guideClose').onclick=()=>$('guide').close()
function screen(playing){
  $('home').hidden=document.querySelector('.hallReturn').hidden=playing
  $('play').hidden=$('back').hidden=!playing
  ArcadeSolo.active(playing)
  window.scrollTo(0,0)
}
$('back').onclick=()=>screen(false)
const update=mountProbeChart($('chart'),{
  tone,notice:ArcadeKit.toast,
  next(completed){
    if(completed){
      ArcadeSolo.active(false)
      cleared.add(level)
      save.set('cleared',[...cleared])
      select(level)
      return
    }
    select((level+1)%Probe.levels.length)
    begin()
  }
})
function begin(){
  game=MatchSteps.probe(Probe.session(level),level)
  game.nextLabel=level===Probe.levels.length-1?'返回第一关':'下一关'
  $('title').textContent=Probe.tiers[Math.floor(level/20)]+' · 第 '+(level%20+1)+' 图'
  screen(true)
  update(game,true)
  tone(440)
}
$('start').onclick=$('retry').onclick=begin
