let loop,cue,level=0
const songs=[
  ['开场热身','球出道','sfx/groove.wav'],
  ['只因引力','篮球练习生','sfx/dribble.wav'],
  ['全麦开大','赛博主唱','sfx/thunder.wav'],
  ['闪电五连鞭','马抱锅','sfx/kungfu.wav'],
  ['角斗士入场曲','小丑登场','sfx/circus.wav'],
  ['康康舞曲','全员整活','sfx/cancan.wav'],
  ['野蜂飞舞','手速拉满','sfx/bee.wav'],
  ['山魔王的宫殿','逐渐失控','sfx/king.wav']
]
const builtins=songs.length
let track=0,gain=.5,held=false,problem=''
export function restoreMusic(key){
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(Number.isInteger(saved?.track)&&saved.track>=0&&saved.track<builtins)track=saved.track
    if(saved?.gain>=0&&saved.gain<=1&&Number.isFinite(saved.gain))gain=saved.gain
  }catch{}
}

export function selectSong(index){
  if(!songs[index])return
  if(index!==track||problem){
    loop?.pause()
    loop=null
    track=index
    problem=''
  }
  held=false
}

export function openMusicBox(box,key,muted,play){
  const list=box.querySelector('section'),volume=box.querySelector('input[type=range]')
  const toggle=box.querySelector('[data-toggle]'),files=box.querySelector('[type=file]')
  const status=box.querySelector('output')
  const save=()=>{
    try{localStorage.setItem(key,JSON.stringify({track:track<builtins?track:0,gain}))}catch{}
  }
  function refresh(){
    for(const [i,row] of Array.from(list.children).entries())row.setAttribute('aria-pressed',i===track)
    toggle.textContent=held||muted()||problem?'播放':'暂停'
    status.textContent=problem
    volume.value=gain*100
  }
  function choose(i){
    selectSong(i)
    if(!gain)gain=.5
    play()
    save()
    refresh()
    list.children[i].scrollIntoView({block:'nearest'})
  }
  function rows(){
    list.replaceChildren()
    songs.forEach(([title,artist],i)=>{
      const row=document.createElement('button'),tag=document.createElement('small')
      row.className='minor'
      row.textContent=title
      tag.textContent=artist
      row.append(tag)
      row.onclick=()=>choose(i)
      list.append(row)
    })
  }
  box.onkeydown=e=>e.stopPropagation()
  box.querySelector('[data-close]').onclick=()=>box.close()
  box.querySelector('[data-prev]').onclick=()=>choose((track+songs.length-1)%songs.length)
  box.querySelector('[data-next]').onclick=()=>choose((track+1)%songs.length)
  toggle.onclick=()=>{
    if(held||muted()||problem)return choose(track)
    held=true
    loop?.pause()
    refresh()
  }
  volume.oninput=()=>{
    gain=volume.valueAsNumber/100
    if(loop)loop.volume=level*.64*gain
    save()
  }
  files.onchange=()=>{
    const first=songs.length
    for(const file of files.files)songs.push([file.name,'本地',URL.createObjectURL(file)])
    files.value=''
    if(first===songs.length)return
    rows()
    choose(first)
  }
  box.querySelector('[data-add]').onclick=()=>files.click()
  rows()
  refresh()
  box.showModal()
  list.children[track].scrollIntoView({block:'nearest'})
  showProblem=refresh
  box.onclose=()=>{showProblem=null}
}
let showProblem


// 由输入和界面暂停状态驱动，播放进度不参与对局或复盘计时。
export function music({mute,paused,volume=.5}={}){
  level=mute||paused||!Number.isFinite(volume)?0:Math.max(0,Math.min(1,volume))
  if(!level||typeof Audio==='undefined'){
    loop?.pause()
    cue?.pause()
    return
  }
  if(!loop){
    const player=loop=new Audio(songs[track][2])
    player.onerror=()=>{
      if(loop!==player)return
      problem='无法播放，请换一首或检查文件格式'
      held=true
      showProblem?.()
    }
    loop.loop=true
  }
  loop.volume=level*.64*gain
  if(cue)cue.volume=level
  // 浏览器可能拦截首次播放，下次操作再试。
  if(!held&&loop.paused){
    const player=loop
    player.play().catch(error=>{
      if(error.name==='NotSupportedError')player.onerror()
    })
  }
}

export function flourish(kind){
  if(!level||typeof Audio==='undefined'||!['star','myth'].includes(kind))return
  cue??=new Audio('sfx/spark.wav')
  cue.volume=level
  cue.currentTime=0
  cue.preservesPitch=false
  cue.playbackRate=kind==='myth'?.78:1.18
  cue.play().catch(()=>{})
}
