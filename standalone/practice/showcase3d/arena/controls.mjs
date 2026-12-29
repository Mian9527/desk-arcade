const $=id=>document.getElementById(id)
const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
const ms=value=>Math.round(value*1000)
const rates=[1,1.5,2,.5,.75]
function write(el,text){
  if(el.textContent!==text)el.textContent=text
}

export function connectControls({venue,play,preference,redraw,setReduced}){
  const group=$('controls'),playBtn=$('play'),label=playBtn.querySelector('span')
  const range=$('time'),speed=$('speed'),dunk=$('dunk'),simple=$('simple')
  const now=$('now'),total=$('total')
  let lastMode='',ended=false
  function update(info){
    if(info.ended!==ended){
      ended=info.ended
      $('result').textContent=ended?(info.alive[0]?'蓝队胜出':'红队胜出'):''
    }
    const {time,start,end,playing,preview}=play
    const current=clock(time-start)
    const mode=[playing,preview,time===start,time===end,play.speed,preference.matches].join('/')
    if(mode!==lastMode){
      lastMode=mode
      playBtn.dataset.playing=String(playing)
      write(label,playing?'暂停':time===end?'再看一次':time===start?(preview?'播放回看':'完整对战'):'继续')
      write(dunk,preview?'返回比赛':'暴扣回看')
      dunk.dataset.preview=String(preview)
      simple.hidden=preview||playing||time!==0||!preference.matches
      range.min=ms(start)
      range.max=ms(end)
      write(total,clock(end-start))
      write(speed,play.speed+'×')
      speed.setAttribute('aria-label','播放速度 '+play.speed+' 倍')
    }
    write(now,current)
    range.value=ms(time)
    range.setAttribute('aria-valuetext',current+' / '+total.textContent)
  }
  function toggle(){
    if(!play.preview&&!play.playing&&(play.time===0||play.time===play.end))setReduced(false)
    play.toggle()
    redraw()
  }
  function seek(t){
    play.seek(t)
    redraw()
  }
  function restore(){
    group.hidden=false
    $('clean').focus()
  }

  playBtn.addEventListener('click',toggle)
  simple.addEventListener('click',()=>{
    setReduced(true)
    play.toggle()
    playBtn.focus()
    redraw()
  })
  $('restart').addEventListener('click',()=>{
    play.seek(play.start)
    toggle()
  })
  dunk.addEventListener('click',()=>{
    play.highlight()
    redraw()
  })
  speed.addEventListener('click',()=>{
    play.rate(rates[(rates.indexOf(play.speed)+1)%rates.length])
    redraw()
  })
  range.addEventListener('input',()=>seek(range.valueAsNumber/1000))
  $('clean').addEventListener('click',()=>{group.hidden=true})
  venue.addEventListener('click',e=>{
    if(group.hidden&&!group.contains(e.target))restore()
  })
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return
    if(e.key==='Escape'&&group.hidden){restore();return}
    if(e.key===' '&&e.target.tagName!=='BUTTON'){
      e.preventDefault()
      if(!e.repeat)toggle()
    }
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      seek(play.time+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?5:.1))
    }
  })
  return {update}
}
