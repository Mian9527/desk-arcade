import {start,step} from './rules.mjs'
import {guardRoster} from './guard-shot.mjs'
import {heroes, standing, home, bench, traits, daySeed,dailyPlan} from './roster.mjs'
import {pairUp, duets, partners} from './duets.mjs'
import {opponents,twists,stages} from './rivals.mjs'
import {onAir} from './commentary.mjs'
import {beatDetails,beatTime,nextSpeed} from './broadcast.mjs'
import {photos} from './journey.mjs'
import {createArchive} from './archive.mjs'
import {perks} from './perks.mjs'
import {medals,medalCount} from './honors.mjs'
import {deriveCollection,openingOptions} from './collection.mjs'
import {celebration} from './gallery.mjs'
import {gallerySource} from './icon-atlas.mjs'
import {music,flourish,openMusicBox,restoreMusic} from './music.mjs'
import {btn,icon,soundBtn,homePage,resumeButton,choose,dailyStage,records,album,trip,esc} from './ui.mjs'
import {header,table,dropPreview,result,dossier,workshop,tradeMenu,synergyInfo,duetInfo,teamInfo,breakdown,castList,rivalList,formatList,perkDescription,scouting} from './table.mjs'
import {sound,playEffects,clearEffects} from './fx.mjs'
import {preview as tryMove,previewPreferences,stopPreview,toggleSampleSize} from './preview.mjs'
import {connectLive} from './live/connect.mjs'
import {projectBoard} from './live/board.mjs'
import {createSidelines} from './live/sidelines.mjs'
import {growthPanel} from './growth-panel.mjs'
import {floorPicker,floorInfo} from './challenge-ui.mjs'

const $=selector=>document.querySelector(selector)
const main=$('main'),guide=$('#guide'),sheet=$('#sheet'),toast=$('#announce')
const query=new URLSearchParams(location.search)
const onlinePath=['http:','https:'].includes(location.protocol)&&document.documentElement?.dataset?.online
let online=false
const sandbox=query.has('sandbox')?'-test-'+query.get('sandbox').replace(/[^a-z0-9_-]/gi,'').slice(0,48):''
const musicKey='practice-music'+sandbox
const samplePrefs=previewPreferences(sandbox)
restoreMusic(musicKey)
const archive=createArchive(sandbox)
const desktop=matchMedia('(min-width: 1024px)').matches
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const ui={page:'home',leader:0,mode:'tour',level:0,challenge:0,tab:0,mute:true,speed:1,detail:'focus',paused:false,rows:[],earned:new Set(),
  collection:deriveCollection([]),bonus:{},variant:null,
  view:desktop?'3d':'2d',expanded:false,watching:false,finishing:false,cueUsed:false,
  selected:null,focusTag:null,ingredients:[],wearer:null,feed:[],panel:'',playing:false}
let state=null,previous=null,watch=null,hintTimer=0,saving=false,fast=false
let single=false,queuedCue=false,queuedStep=false,verdict=false,instant=true
const sidelines=createSidelines(main)
const live=connectLive({sound,urls:typeof localArt==='undefined'?{}:localArt,
  onPaint:sidelines.paint,
  onProject(cells,host){
    if((press||drag)&&host.parentElement.dataset.live!=='ready')return
    projectBoard(cells,host)
    host.parentElement.dataset.live='ready'
  },
  onError(error){
    console.warn('球场加载失败',error)
    ui.view='2d'
    instant=true
    draw()
    note('3D 球场暂不可用，已切换到 2D')
  }})
const inBattle=()=>ui.finishing||state?.phase==='battle'
const canExpand=()=>desktop&&ui.view==='3d'&&inBattle()
const shownFight=()=>sidelines.current()?.fight??state.fight
const paused=()=>document.hidden||guide.open||sheet.open||!!document.querySelector('.artViewer[open]')||(watch?!ui.playing:ui.paused)
let audioReady=false
function syncMusic(){
  if(!audioReady)return
  const stopped=document.hidden||guide.open||!!document.querySelector('.artViewer[open]')||sheet.open&&['menu','sample','conflict'].includes(ui.panel)
  music({mute:ui.mute,paused:stopped||(watch?!ui.playing:ui.paused)})
}
const premiereTime=2500
function celebrate(before,current){
  if(document.hidden||fast)return
  const show=celebration(before,current)
  if(!show)return
  if(ui.detail==='quiet'||ui.speed>=4||reduced)return note(show.title)
  const host=sheet.open?sheet:main
  host.insertAdjacentHTML?.('beforeend',show.body)
  const card=host.querySelector('.curtainCall')
  if(card)setTimeout(()=>card.remove(),premiereTime)
  if(!ui.mute&&(!watch||ui.playing))flourish(show.kind)
  if(watch&&ui.playing)schedule(premiereTime)
}
const liveOptions=()=>({paused:paused(),speed:ui.speed,mute:ui.mute,detail:ui.speed>=4?'quiet':ui.detail,
  selected:ui.selected,hover:null})
const byPos=pos=>state?.squad.find(u=>u.pos===pos)
const ms=()=>beatTime(inBattle()?state.fight:null,ui.speed)
const motion=(s,hold=false,silent=false)=>ui.view==='2d'&&!sidelines.current()&&playEffects(s.fight,beatTime(s.fight,ui.speed),ui.mute||silent,
  {detail:ui.speed>=4?'quiet':ui.detail,hold,previousFight:previous?.fight,guardMembers:guardRoster(s.fight,s.leader)})
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
function note(message) {
  clearTimeout(hintTimer)
  toast.textContent=message
  toast.classList.add('show')
  hintTimer=setTimeout(()=>toast.classList.remove('show'),2500)
}
function fail(e){
  console.warn(e)
  note(e.message||'操作未完成')
  sound('error',ui.mute)
}
function applyRows(rows){
  ui.rows=rows.sort((a,b)=>b.id.localeCompare(a.id))
  ui.earned=new Set(ui.rows.flatMap(row=>row.awards).filter(k=>Object.hasOwn(medals,k)))
  ui.collection=deriveCollection(ui.rows)
}
async function refresh(){
  applyRows(await archive.summaries(false))
}
function clear(){
  live.hide()
  previous=null
  instant=true
  single=queuedCue=queuedStep=verdict=ui.finishing=ui.cueUsed=false
  clearTimeout(hintTimer)
  toast.classList.remove('show')
  clearEffects()
  ui.selected=ui.focusTag=null
  ui.ingredients=[]
  ui.feed=[]
  ui.quip=''
  ui.playing=ui.paused=fast=false
}
// 分类切换写入历史，选卡只更新当前记录。保留原路径、房间和隔离存档参数。
const albumPaths=['members','traits','perks','gear','medals','duets','weapons','endings','cards','variants','achievements','openings']
function readAlbumRoute(){
  const match=/^#\/album\/([a-z]+)(?:\/(\d{1,3}))?$/.exec(location.hash)
  if(!match)return null
  const tab=albumPaths.indexOf(match[1])
  if(tab<0)return null
  const id=match[2]===undefined?null:Number(match[2])
  return {page:'album',tab,entry:tab===9?0:id??0,variant:tab===9?id:null}
}
function writeAlbumRoute(replace=false){
  if(!window.history)return
  const id=ui.tab===9?ui.variant:ui.entry||null
  const hash=ui.page==='album'?'#/album/'+albumPaths[ui.tab]+(id==null?'':'/'+id):''
  if(location.hash===hash)return
  const url=new URL(location.href)
  url.hash=hash
  window.history[replace?'replaceState':'pushState'](window.history.state,'',url)
}
function revealEntry(){
  main.querySelector('.bookList [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
}
window.addEventListener('hashchange',()=>{
  const route=readAlbumRoute()
  if(state||watch||online||saving){
    if(route)writeAlbumRoute(true)
    return
  }
  if(!route&&ui.page!=='album')return
  sheetClose()
  if(guide.open)guide.close()
  if(route)Object.assign(ui,route)
  page(route?'album':'home',true)
  if(route)revealEntry()
})
function selectDaily(seed){
  const plan=dailyPlan(seed)
  ui.dailySeed=seed
  ui.mode='daily'
  ui.level=ui.challenge=0
  if(!plan.leaders.includes(ui.leader))ui.leader=plan.leaders[0]
}
function page(name,fromHistory=false) {
  clear()
  ui.bonus={}
  state=watch=null
  if(name==='daily')selectDaily(daySeed())
  else if(ui.mode==='daily')ui.mode='tour'
  const albumChange=ui.page==='album'||name==='album'
  ui.page=name
  if(albumChange&&!fromHistory)writeAlbumRoute()
  draw()
  window.scrollTo(0,0)
}
function frameContent(s,screen){
  if(s.phase==='pick'&&s.mode==='daily')return dailyStage(ui,s)
  if(s.phase==='pick')return choose({...ui,bonus:s.opening??{},brawl:watch?.frames[1]?.brawl})
  let content
  if(['battle','plan'].includes(s.phase)){
    const shown=screen&&ui.view==='2d'?{...s,fight:screen.focus}:s
    content=table(shown,screen?{...ui,readout:screen.focus,quip:screen.quip}:ui)
  }
  else if(s.phase==='end'||s.phase==='result')content=result(s,ui,!!watch)
  else {
    const next=watch?.log[watch.pos+1]
    const target=watch?(next?.action==='route'?next.input[1]:null):Number(main.querySelector('select[data-target]')?.value)
    content=trip(s,target)
  }
  return header(s,ui)+content
}
function replayControls(){
  const {pos,log}=watch
  const expand=ui.expanded?'恢复布局':'放大棋盘'
  const max=log.length-1
  const row=log[pos]
  const names={start:'开局',pick:'队长登台',buy:'签约',deploy:'签约上场',sell:'解约',move:'调位',train:'训练',reroll:'刷新',fight:'开战',
    tick:'第 '+state.fight?.beat+' 拍',cue:'队长救场',challenge:'加演',craft:'合成',equip:'穿戴',remove:'卸下',lock:'锁定',retire:'退赛',
    trade:state.traded>=10?'换片场':'以旧换新',swapGear:'换装',
    fuse:'异种融合',convert:'黑粉转队',switchMove:'战前换招',
    band:'整队换阵',eight:'八人阵容',scout:'定向特招',recast:'替补登场',setBoss:'更换首领',format:'选择赛制',again:'换阵再打',
    route:'行程',next:state.phase==='end'?'定稿':'下月',retake:'换阵重拍',story:'片场抉择',perk:'强化',spot:'外景'}
  return `<nav class="transport">${btn('records','退出复盘','minor')}${btn('prev','上一步','',{off:pos===0})}
    ${btn('playback',ui.playing?icon('pause'):icon('play'),'lime',{tip:ui.playing?'暂停回放':'播放回放'})}
    ${btn('forward','下一步','',{off:pos===max})}
    <div><span>${pos} / ${max} · ${names[row.action]||''}</span><input id="scrub" aria-label="录像进度" type="range" min="0" max="${max}" value="${pos}"></div>
    ${btn('jump','下场战斗','minor',{off:!log.slice(pos+1).some(r=>r.action==='fight')})}
    ${state.challenge?btn('floorInfo','规则','minor',{tip:'规则 · 挑战 '+state.challenge+' 层'}):''}
    ${inBattle()?btn('readBeatReplay','战报','minor',{tip:'查看本拍战报'}):''}
    ${canExpand()?btn('expand',expand,'minor expandBoard',{tip:expand+' · F'}):''}
    ${desktop?btn('view',ui.view==='3d'?'2D':'3D','minor',{tip:'切换棋盘'}):''}
    ${inBattle()?btn('clarity',ui.detail==='quiet'?'极简':'聚焦','minor'):''}
    ${soundBtn(ui)}
    ${btn('speed',ui.speed+'×','minor')}</nav>`
}
function draw(){
  const key=document.activeElement?.dataset.act
  const scrubbing=document.activeElement?.id==='scrub'
  ui.watching=!!watch
  // 已经落盘的结算只给播放器，比分、奖励和最后一击的退场信息等盖章后再显示。
  const screen=sidelines.show(previous,!instant&&!fast&&inBattle()?state:null,ui)
  const scene=ui.finishing?{...previous,fight:screen?.fight??state.fight}:screen?{...state,fight:screen.fight}:state
  let html
  if(scene){
    const frame=frameContent(scene,screen)
    html=watch?'<div inert>'+frame+'</div>'+replayControls():frame
  }else html=({home:homePage,choose,daily:dailyStage,records,album})[ui.page](ui)
  main.className=(scene?.phase||ui.page)+(watch?' watching':'')
  const list=!scene&&ui.page==='album'?main.querySelector('.bookList'):null
  const offset=list?.dataset?.tab===String(ui.tab)?list.scrollTop:0
  main.innerHTML=html
  if(offset)main.querySelector('.bookList').scrollTop=offset
  const host=ui.view==='3d'&&!fast&&main.querySelector('#arena .live-host')
  if(host||screen&&ui.view==='2d')live.show(host||null,previous,state,{...liveOptions(),instant})
  // 直达图鉴时，存档可能晚于试招首帧加载。底页重绘不能取消弹窗借用的播放器。
  else if(!sheet.open||ui.panel!=='sample')live.hide()
  if(ui.view==='3d'&&!state&&(ui.page==='choose'||ui.page==='daily'))live.preload(ui.leader)
  if(verdict)stamp()
  if(scrubbing)main.querySelector('#scrub')?.focus({preventScroll:true})
  if(key&&!sheet.open&&!guide.open)main.querySelector('[data-act="'+CSS.escape(key)+'"]:not(:disabled)')?.focus({preventScroll:true})
  schedule()
}
function showArt(button){
  if(document.querySelector('.artViewer'))return
  const viewer=document.createElement('dialog')
  viewer.className='artViewer'
  viewer.setAttribute('aria-labelledby','art-viewer-title')
  const title=button.getAttribute('aria-label')?.replace(/^查看大图 · /,'')||'图片'
  viewer.innerHTML=`<header><h2 id="art-viewer-title">${esc(title)}</h2><button type="button" aria-label="关闭大图">×</button></header><div class="bookArt">${button.innerHTML}</div>`
  const art=viewer.querySelector('.bookArt')
  // 武器的持有者和右下角武器分别升级，保留原有叠放和矢量图层。
  for(const tile of art.querySelectorAll('.bookSprite,.traitIcon,.parallel,[data-print]')){
    const src=gallerySource(tile.dataset,document.documentElement.dataset)
    if(!src)continue
    const image=new Image()
    image.alt=title
    image.src=src
    image.decode().then(()=>{
      if(!viewer.open)return
      if(tile.hasAttribute('data-print')){
        tile.style.setProperty('--print','none')
        tile.append(image)
      }else if(tile.hasAttribute('data-weapon-icon')){
        tile.style.backgroundImage='none'
        tile.append(image)
      }else if(tile.parentElement.classList.contains('item')){
        tile.parentElement.replaceWith(image)
      }else tile.replaceWith(image)
    }).catch(()=>{
      if(viewer.open)viewer.querySelector('h2').textContent=title+'（大图加载失败，显示预览）'
    })
  }
  viewer.querySelector('button').addEventListener('click',()=>viewer.close())
  viewer.addEventListener('click',e=>{
    e.stopPropagation()
    if(e.target!==viewer)return
    const r=viewer.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close()
  })
  viewer.addEventListener('close',()=>{viewer.remove();syncMusic()},{once:true})
  document.body.append(viewer)
  viewer.showModal()
  syncMusic()
}
function showSheet(title,body,type='info'){
  live.schedule(null,0,{paused:true})
  const key=sheet.open&&document.activeElement?.dataset.act
  ui.panel=type
  const roll=sheet.open?sheet.scrollTop:0
  if(type==='sample'&&sheet.open&&sheet.dataset?.sampleFull){
    sheet.querySelector('#sheet-title').textContent=title
    sheet.querySelector('section').innerHTML=body
  }else sheet.innerHTML=`<header><h2 id="sheet-title">${title}</h2>${btn('close','×','iconbtn',{tip:'关闭'})}</header><section>${body}</section>`
  if(!sheet.open)sheet.showModal()
  else if(key){
    const target=sheet.querySelector('[data-act="'+CSS.escape(key)+'"]:not(:disabled)')||sheet.querySelector('[data-act="close"]')
    target.focus({preventScroll:true})
  }
  sheet.scrollTop=roll
  syncMusic()
}
function menu() {
  if(fast){fast=false;instant=true;draw()}
  showSheet('中场休息',`<div class="pauseMenu">${btn('close','继续','lime primary')}${btn('guide','玩法')}${btn('sound',ui.mute?'开启音乐与音效':'关闭音乐与音效','minor')}
    ${btn('clarity',ui.detail==='quiet'?'切换到聚焦特效':'切换到极简特效','minor')}
    ${btn('home','保存并返回主菜单','minor')}${state.phase==='end'||ui.finishing?'':btn('retire','结束本局','sell')}</div>`,'menu')
}
function sheetClose() {
  stopPreview()
  if(sheet.open)sheet.close()
  ui.panel=''
  if(ui.focusTag){ui.focusTag=null;draw()}
}
function openBag(pos=ui.selected,index=null){
  ui.wearer=pos??standing(state)[0]?.pos??state.squad[0].pos
  ui.ingredients=index==null?[]:[index]
  showSheet('道具箱',workshop(state,ui),'bag')
}
function openGrowth(target,tab=0,donor=null,notice=''){
  const scroll=sheet.querySelector('.growList')?.scrollTop||0
  ui.growth={target,tab,donor,notice}
  showSheet('角色养成　'+icon('coin')+state.gold,growthPanel(state,ui.growth),'growth')
  const list=sheet.querySelector('.growList')
  list.scrollTop=scroll
  list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  if(notice)sheet.querySelector('.growNotice').focus()
}
function schedule(minimum=0){
  syncMusic()
  if(sheet.open&&ui.panel==='sample')return
  const run=!saving&&!paused()&&(watch||inBattle())
  live.schedule(run?advance:null,fast?12:verdict?ui.speed>=2?240:410:Math.max(ms(),minimum),liveOptions(),verdict)
}
function advance(){
  if(saving||paused())return
  if(verdict)return reveal()
  if(ui.finishing){
    clearEffects()
    verdict=true
    stamp()
    return schedule()
  }
  if(watch){
    if(watch.pos<watch.log.length-1)return seek(watch.pos+1,true)
    ui.playing=false
    return draw()
  }
  if(queuedCue)return act('cue')
  if(queuedStep)return act('tick')
  if(single){
    single=false
    ui.paused=true
    return draw()
  }
  if(inBattle())act('tick')
}
function feed(s) {
  const f=s.fight
  if(!f)return
  ui.priorQuip=ui.quip
  const comment=onAir(s)
  const special=f.fx.some(e=>['cue','duet','twist'].includes(e.type))
  if(comment&&(special||!ui.quip||f.beat-ui.quipAt>=3)){
    ui.quip=comment
    ui.quipAt=f.beat
  }
  ui.feed.push(f)
  if(ui.feed.length>6)ui.feed.shift()
}
function rebuildFeed(saved,position){
  ui.feed=[]
  ui.quip=''
  for(let i=Math.max(0,position-12);i<=position;i++){
    const frame=saved.frames[i]
    if(frame.phase==='battle'&&frame.month===state.month&&(frame.mode!=='studio'||frame.wins+frame.losses===state.wins+state.losses))feed(frame)
  }
}
function setFrame(before,current,action){
  previous=before
  state=current
  instant=!before||fast||ui.view==='2d'
  verdict=queuedCue=queuedStep=false
  ui.cueUsed=action==='cue'
  ui.finishing=!fast&&(action==='tick'||action==='cue')&&before?.phase==='battle'&&current.phase!=='battle'
}
function seek(pos,play=false) {
  clearEffects()
  const adjacent=pos===watch.pos+1&&pos<watch.frames.length
  const consecutive=play&&adjacent
  if(!consecutive)live.hide()
  const before=consecutive?watch.frames[watch.pos]:null
  watch.pos=Math.max(0,Math.min(watch.log.length-1,pos))
  setFrame(before,watch.frames[watch.pos],watch.log[watch.pos].action)
  ui.playing=play&&(watch.pos<watch.log.length-1||inBattle())
  rebuildFeed(watch,watch.pos)
  draw()
  if(adjacent)celebrate(watch.frames[pos-1],state)
  if(inBattle())motion(state,!play,!play)
}
async function load(id,replay) {
  const saved=await archive.read(id)
  if(saved.frames[0].daily&&!replay)await refresh()
  clear()
  ui.leader=saved.frames[1]?.leader??0
  ui.mode=saved.frames[0].mode==='studio'?'tour':saved.frames[0].mode
  ui.level=saved.frames[0].difficulty
  ui.challenge=saved.frames[0].challenge
  if(replay){
    watch=saved
    seek(0)
  }else{
    setFrame(null,saved.frames.at(-1),saved.log.at(-1).action)
    watch=null
    rebuildFeed(saved,saved.frames.length-1)
    draw()
    if(state.phase==='battle')menu()
  }
  window.scrollTo(0,0)
}
async function activate(studio=false){
  if(saving)return
  const daily=ui.page==='daily'
  if(daily&&(state||studio))return
  const seed=daily?daySeed():studio?newSeed():ui.rematch?.initial??newSeed()
  if(daily&&seed!==ui.dailySeed){
    selectDaily(seed)
    draw()
    return note('今日赛程已更新，请重新确认队长')
  }
  const id=Date.now()+'-'+newSeed()
  const opening=!studio&&ui.mode!=='daily'&&Object.keys(ui.bonus).length?{...ui.bonus}:undefined
  const initial=start(id,seed,studio?'studio':ui.mode,ui.level,!studio&&ui.mode==='tour'?ui.challenge:0,opening)
  saving=true
  try{
    await archive.save(null,initial,'start',opening??0)
    ui.rematch=null
    clear()
    state=initial
  }finally{saving=false}
  await act('pick',ui.leader)
}

function stamp(){
  const mark=document.createElement('b')
  mark.textContent=state.fight.won?'全员退场！':state.fight.beat>=48?'时间到！':'本场失利'
  mark.className='verdict'+(state.fight.won?' won':'')
  main.querySelector('#arena').append(mark)
}
function reveal(){
  verdict=ui.finishing=single=ui.paused=false
  if(watch&&watch.pos===watch.log.length-1)ui.playing=false
  ui.feed=[]
  ui.quip=''
  clearEffects()
  draw()
  sound(state.fight.won?'win':'lost',ui.mute)
  if(!watch)window.scrollTo(0,0)
}
async function act(action,input=0){
  if(saving||watch||!state||ui.finishing)return
  const prev=state
  try{
    const next=step(prev,action,input)
    saving=true
    live.schedule(null)
    try{
      await archive.save(prev,next,action,input)
    }catch(err){
      ui.paused=true
      showSheet('写入未完成','<p>'+esc(err.message)+'</p>'+btn('records','返回录像厅'),'conflict')
      return
    }
    setFrame(prev,next,action)
    const change=prev.phase!==state.phase
    if(ui.finishing){
      ui.paused=false
      draw()
      motion(state)
      return
    }
    if(change){
      ui.selected=ui.focusTag=null
      ui.feed=[]
      ui.quip=''
      ui.paused=single=fast=false
      clearEffects()
      toast.classList.remove('show')
      window.scrollTo(0,0)
    }
    if(['move','sell','buy','deploy','recast','band','eight','fuse','convert','setBoss','format'].includes(action))ui.selected=null
    if(action==='retire')sheetClose()
    if(prev.phase==='result'&&action!=='retake')for(const k of prev.awards)if(Object.hasOwn(medals,k))ui.earned.add(k)
    if(state.phase==='battle')feed(state)
    if(!fast)draw()
    if(ui.panel==='growth'&&sheet.open){
      const target=action==='convert'?state.transferPos:ui.growth.target
      openGrowth(target,0,null,state.notice+(state.merges>prev.merges?' · 已升星':''))
    }
    if(ui.panel==='bag'&&sheet.open){
      ui.ingredients=[]
      showSheet('道具箱',workshop(state,ui),'bag')
      if(action==='trade')sheet.querySelector('.tradeOffer')?.focus()
    }
    if(action==='recast'&&sheet.open){
      const slots=state.squad.filter(u=>!u.captain)
      ui.seat=slots[(slots.findIndex(u=>u.pos===ui.seat)+1)%slots.length].pos
      showSheet('自由换人',castList(state,ui.seat),'crew')
    }
    if(next.merges>prev.merges){
      const u=next.squad.find(u=>u.star>(prev.squad.find(v=>v.uid===u.uid)?.star||1))
      note(u?heroes[u.id].name+' '+'★'.repeat(u.star)+' 合成！':'合成成功')
      sound('merge',ui.mute)
    }else if(state.phase==='battle'){
      if(!fast)motion(state,ui.paused)
      if(action==='fight')sound('start',ui.mute)
    }else if(state.phase==='result'||state.phase==='end'){
      sound(state.fight?.won?'win':'lost',ui.mute)
    }else{
      sound(action==='reroll'?'roll':['buy','deploy'].includes(action)?'buy':['trade','craft'].includes(action)?'merge':'tap',ui.mute)
      if(action==='move'||action==='deploy'){
        const before=pairUp(standing(prev))
        const pair=pairUp(standing(next)).find(p=>!before.some(v=>v.id===p.id))
        if(pair){note('合拍成功 · '+duets[pair.id].name+'　 第 '+pair.beat+' 拍');sound('merge',ui.mute)}
      }
      if(action==='band')note('阵容就绪 · 道具已重置')
      if(change&&state.phase==='plan'&&state.notice)note(state.notice)
      else if(action==='buy'&&state.month===1&&standing(state).length<state.cap)note('已签约 · 选中候场头像，再点青色空格上场')
    }
    celebrate(prev,next)
  }catch(err){fail(err)}
  finally{saving=false;schedule()}
}

function selectCell(p) {
  if(inBattle()){
    const v=shownFight().units.find(u=>u.pos===p&&u.hp)
    if(v)showSheet('战场详情',dossier(state,v))
    return
  }
  if(!home(p)&&!bench(p)){
    const u=opponents(state).find(v=>v.pos===p)
    if(u)showSheet('对手情报',dossier(state,{...u,side:1}))
    return
  }
  if(ui.selected===p)ui.selected=null
  else if(ui.selected!=null)return act('move',[ui.selected,p])
  else if(byPos(p))ui.selected=p
  else return note(bench(p)?'点一张招募卡签约队员':'先选一名队员，再点这里')
  sound('select',ui.mute)
  draw()
}
function showGuide(button){
  button?.focus()
  const roomGuide=$('#room-guide')
  if(roomGuide)roomGuide.hidden=!online
  guide.showModal()
  guide.querySelector('section').scrollTop=0
  schedule()
}
function toggleSound(){
  audioReady=true
  ui.mute=!ui.mute
  sound('toggle',ui.mute)
  syncMusic()
  return ui.mute
}
async function enterOnline(auto=false){
  if(!onlinePath||online||state||ui.page!=='home')return
  // 独立服务注入联机模块，离线 HTML 无需载入房间资源。
  function close(){
    online=main.inert=main.hidden=false
    draw()
    main.querySelector('[data-act="online"]')?.focus({preventScroll:true})
  }
  try{
    const {onlineIntent,openOnline}=await import(onlinePath)
    const mode=auto?onlineIntent():'join'
    if(!mode||online||state||ui.page!=='home'||guide.open||sheet.open)return
    online=main.inert=main.hidden=true
    await openOnline({mode,close,help:showGuide,sound:toggleSound,muted:()=>ui.mute})
  }catch{
    if(online)close()
    note('好友联机暂时无法加载，仍可单机练习')
  }
}
async function command(button) {
  const [cmd,raw]=button.dataset.act.split(':')
  audioReady=true
  if(cmd!=='sound')syncMusic()
  const i=Number(raw)
  if(fast||saving&&cmd!=='sound')return
  if(cmd==='jukebox')return openMusicBox($('#jukebox'),musicKey,()=>ui.mute,()=>{
    if(ui.mute){toggleSound();draw()}
    else syncMusic()
  })
  if(watch&&!['records','prev','forward','playback','speed','jump','view','sound','clarity','expand','readBeatReplay','floorInfo','close'].includes(cmd))return
  switch(cmd){
    case 'online':return enterOnline()
    case 'skillMap':{
      const {openSkillMap}=await import('./skill-map.mjs')
      if(ui.page==='home'&&!state)openSkillMap()
      return
    }
    case 'home': case 'records': case 'new': case 'daily':
      live.schedule(null,0,{paused:true})
      ui.playing=false
      ui.paused=true
      sheetClose()
      ui.rematch=null
      const returnDaily=watch&&cmd==='records'&&ui.page==='daily'
      await refresh()
      return page(returnDaily?'daily':cmd==='new'?'choose':cmd)
    case 'resume':case 'watch':return load(raw,cmd==='watch')
    case 'rematch':{
      const old=ui.rows.find(r=>r.id===raw)
      if(!old||old.mode==='daily')return
      ui.rematch=old
      ui.mode=old.mode
      ui.level=old.difficulty
      ui.challenge=old.challenge
      ui.leader=old.leader
      return page('choose')
    }
    case 'prev':return seek(watch.pos-1)
    case 'forward':return seek(watch.pos+1)
    case 'jump':return seek(watch.log.findIndex((e,j)=>j>watch.pos&&e.action==='fight'))
    case 'playback':
      if(!ui.playing&&!ui.finishing&&watch.pos===watch.log.length-1)return seek(0,true)
      ui.playing=!ui.playing
      if(!ui.playing)clearEffects()
      return draw()
    case 'expand':
      if(!canExpand())return
      ui.expanded=!ui.expanded
      return draw()
    case 'view':
      clearEffects()
      // 首帧还没画出时可直接切走，不让平面棋盘继续等待图稿。
      if(!live.presenting(state,true))instant=true
      ui.view=ui.view==='3d'?'2d':'3d'
      draw()
      if(inBattle()&&!verdict)motion(state,paused(),true)
      return
    case 'speed':
      ui.speed=nextSpeed(ui.speed);return draw()
    case 'hold':
      single=false
      ui.paused=!ui.paused
      draw()
      if(ui.paused&&!verdict&&ui.view==='2d'&&!sidelines.current())playEffects(state.fight,ms(),true,{detail:'quiet',hold:true})
      else clearEffects()
      return
    case 'oneBeat':
      if(ui.finishing||single&&!ui.paused)return
      single=true
      ui.paused=false
      if(live.presenting(state)){
        queuedStep=!queuedCue
        return draw()
      }
      return act(queuedCue?'cue':'tick')
    case 'cue':
      if(state?.phase!=='battle'||ui.cueUsed||state.fight.beat<3||!state.fight.cues)return
      if(ui.paused){single=true;ui.paused=false}
      if(live.presenting(state)){
        queuedCue=ui.cueUsed=true
        return draw()
      }
      return act('cue')
    case 'clarity':
      ui.detail=ui.detail==='quiet'?'focus':'quiet'
      draw()
      if(ui.panel==='menu')return menu()
      if(inBattle()&&!verdict)motion(state,paused(),true)
      return
    case 'readBeat':case 'readBeatReplay':case 'beatInfo':{
      const fight=shownFight()
      return showSheet('第 '+fight.beat+' 拍',beatDetails(fight,ui.feed.filter(f=>f!==state.fight)),'beat')
    }
    case 'album':
      if(ui.page!=='album'||state)await refresh()
      if(ui.page==='album'&&ui.tab===(i||0)&&!state)return
      ui.tab=i||0
      ui.entry=0
      return page('album')
    case 'recipe':
      ui.entry=i
      writeAlbumRoute(true)
      draw()
      return revealEntry()
    case 'entry':ui.entry=i;writeAlbumRoute(true);break
    case 'variant':ui.variant=i;writeAlbumRoute(true);break
    case 'guide':return showGuide(button)
    case 'sound':toggleSound();draw();if(ui.panel==='menu')menu();return
    case 'close':sheetClose();return
    case 'menu':return menu()
    case 'retire':return showSheet('确认结束本局？','<p>退赛会保留录像，但不能继续本局。</p>'+btn('close','继续练习')+btn('confirmRetire','确认退赛','sell'))
    case 'confirmRetire':return act('retire')
    case 'mode':
      if(ui.page!=='choose'||raw==='daily')return
      ui.mode=raw
      if(raw!=='tour')ui.challenge=0
      if(ui.rematch?.mode!==raw)ui.rematch=null
      break
    case 'difficulty':if(ui.page!=='choose')return;ui.level=i;break
    case 'floorInfo':
      return showSheet('挑战 '+state.challenge+' 层 · 规则与对策',floorInfo(state),'floorInfo')
    case 'floors':case 'floor':
      ui.previewFloor=cmd==='floors'?ui.challenge||1:i
      return showSheet('规则挑战 · 逐层叠加',floorPicker(ui.previewFloor),'floors')
    case 'applyFloor':
      ui.challenge=ui.previewFloor
      sheetClose()
      break
    case 'leader':
      if(ui.page==='daily'&&!dailyPlan(ui.dailySeed).leaders.includes(i))return
      ui.leader=i
      if(ui.bonus.buddy!=null&&!openingOptions(ui.rows,i).buddies.some(o=>o.id===ui.bonus.buddy))delete ui.bonus.buddy
      break
    case 'bonus':{
      if(state||ui.page!=='choose'||ui.mode==='daily')return
      const group={buddy:'buddies',gear:'gears',tactic:'tactics'}[raw]
      if(!group)return
      const value=button.dataset.act.split(':')[2]
      if(value==='')delete ui.bonus[raw]
      else{
        const choice=openingOptions(ui.rows,ui.leader)[group].find(o=>String(o.id)===value)
        if(!choice)return
        ui.bonus[raw]=choice.id
      }
      break
    }
    case 'sample':return tryMove(sheet,showSheet,i,null,null,ui.mute,ui.view,live,samplePrefs)
    case 'attack':return tryMove(sheet,showSheet,i,'attack',null,ui.mute,ui.view,live,samplePrefs)
    case 'pairSample':{
      const {a,b}=duets[i]
      const id=ui.page==='choose'&&ui.leader===b?b:a
      return tryMove(sheet,showSheet,id,'duet',i,ui.mute,ui.view,live,samplePrefs)
    }
    case 'start':return activate()
    case 'studio':return activate(true)
    case 'crew':case 'seat':{
      if(!state.squad.some(u=>!u.captain))return note('只剩队长，先选一套阵容重新编队吧')
      const pos=cmd==='seat'?i:ui.selected
      ui.seat=state.squad.find(u=>!u.captain&&u.pos===pos)?.pos??state.squad.find(u=>!u.captain).pos
      return showSheet('自由换人',castList(state,ui.seat),'crew')
    }
    case 'recast':return act(cmd,[ui.seat,i])
    case 'rivals':return showSheet('挑选陪练首领',rivalList(state))
    case 'scoutRival':return showSheet('侦察 · '+state.rival.name,scouting(state))
    case 'formats':return showSheet('第 5 拍 · 临时赛制',formatList(state))
    case 'setBoss':case 'format':sheetClose();return act(cmd,i)
    case 'eight':case 'band':{
      const full=cmd==='eight'
      const captain=full?'切换为预设队长':'恢复开局队长'
      if((state.band===null&&!state.eight)||state.bag.length!==10||state.gold!==50||state.squad.some(u=>u.moveId!=null))
        return showSheet('重新编队？','<p>'+captain+'，重新安排八人站位。清除继承招式、换招和转队记录，恢复 50 金和十件散件。</p>'+btn('close','先等等')+btn((full?'confirmEight:':'confirmBand:')+raw,'重新编队','lime'))
      return act(cmd,full?raw:i)
    }
    case 'confirmEight':sheetClose();return act('eight',raw)
    case 'confirmBand':sheetClose();return act('band',i)
    case 'cell':return selectCell(i)
    case 'team':return showSheet('我的战队',teamInfo(ui.finishing?previous:state,ui),'team')
    case 'duets':return showSheet('双人合拍',duetInfo(state),'duets')
    case 'twist':{
      const [title,info,line]=twists[state.rival.twist]
      return showSheet('第 5 拍 · '+title,'<p>'+line+'</p><h3>'+(state.brawl?.text??info)+'</h3><p>'+stages[state.rival.stage].join(' · ')+'</p>')
    }
    case 'breakdown':return showSheet('本场战报',breakdown(state))
    case 'zoomArt':return showArt(button)
    case 'bio':return showSheet('队员资料',dossier(state||{mode:ui.mode,month:1,difficulty:0},{id:i,star:1,gear:[]}))
    case 'details':return showSheet('队员资料',dossier(state,byPos(i)))
    case 'trait':
      ui.focusTag=traits[i];draw()
      return showSheet('羁绊',synergyInfo(state,traits[i]),'trait')
    case 'scout':sheetClose();return act('scout',raw)
    case 'perks':return showSheet('整局强化',state.perks.map(k=>'<h3>'+perks[k].name+'</h3><p>'+perkDescription(state,k)+'</p>').join(''))
    case 'quick':{
      const target=Array.from({length:56},(_,k)=>k).find(p=>(home(ui.selected)?bench(p):home(p))&&!byPos(p))
      if(target==null)return note('没有空位，直接交换吧')
      return act('move',[ui.selected,target])
    }
    case 'sell':return act('sell',ui.selected)
    case 'retake':return showSheet('重拍这一场？','<p>回到这场开战前，返还扣掉的人气，撤回本场奖励。可以重新布阵和挑选出手时机。整局只有这一次。</p>'+btn('close','先等等')+btn('confirmRetake','换阵重拍','lime'))
    case 'confirmRetake':sheetClose();return act('retake')
    case 'route':{
      const target=button.closest('.stop').querySelector('select')
      return act(cmd,target?[i,Number(target.value)]:i)
    }
    case 'risk':
      return showSheet('要加演吗？','<p>'+(state.rival.boss===8?'仅首领':'对手')+'体力和攻击提高 25%。本场赢了多拿 '+(state.rival.boss>=0?'4 金、1 件散件':'2 金')+'和 150 积分，输了多掉 '+(state.challenge>=11?10:5)+' 人气。</p>'+btn('challenge',state.risk?'取消加演':'挑战加演','lime'))
    case 'challenge':sheetClose();return act(cmd)
    case 'train':if(sheet.open)sheetClose();return act(cmd)
    case 'bag':return openBag(raw==null?ui.selected:i)
    case 'growth':return openGrowth(ui.selected??state.squad.find(u=>u.captain).pos)
    case 'growPick':return openGrowth(i,ui.growth.tab===1?1:0)
    case 'growTab':return openGrowth(ui.growth.target,i)
    case 'donor':return openGrowth(ui.growth.target,1,ui.growth.donor===i?null:i)
    case 'fuse':return act(cmd,[ui.growth.target,ui.growth.donor])
    case 'switchMove':return act(cmd,[ui.growth.target,i])
    case 'convert':return act(cmd)
    case 'wear':ui.wearer=i;return showSheet('道具箱',workshop(state,ui),'bag')
    case 'item':
      if(!sheet.open)return openBag(ui.selected,i)
      if(ui.ingredients.includes(i))ui.ingredients=ui.ingredients.filter(j=>j!==i)
      else if(ui.ingredients.length===1&&state.bag[i]<10&&state.bag[ui.ingredients[0]]<10)ui.ingredients.push(i)
      else ui.ingredients=[i]
      showSheet('道具箱',workshop(state,ui),'bag')
      if(ui.ingredients.length===2&&state.bag[ui.ingredients[0]]===state.bag[ui.ingredients[1]])
        sheet.querySelector('[data-act="craft"]').focus()
      return
    case 'tradeMenu':
      showSheet('以旧换新',tradeMenu(state,ui),'bag')
      sheet.scrollTop=0
      sheet.querySelector('.quotePart').focus({preventScroll:true})
      return
    case 'quote':
      return showSheet('以旧换新',tradeMenu(state,ui,button.getAttribute('aria-pressed')==='true'?null:i),'bag')
    case 'cancelTrade':
      showSheet('道具箱',workshop(state,ui),'bag')
      sheet.querySelector('[data-act="tradeMenu"]').focus()
      return
    case 'trade':return act('trade',[...ui.ingredients,i])
    case 'swapGear':return act('swapGear',[ui.ingredients[0],ui.wearer,i])
    case 'combine':
      ui.ingredients=raw.split(',').map(Number)
      showSheet('道具箱',workshop(state,ui),'bag')
      sheet.querySelector('[data-act="craft"]').focus()
      return
    case 'craft':return act('craft',ui.ingredients)
    case 'equip':return act('equip',[ui.ingredients[0],ui.wearer])
    case 'remove':if(ui.panel!=='bag')return;return act('remove',raw.split(',').map(Number))
    case 'skipFight':
      if(ui.finishing)return reveal()
      ui.paused=single=false
      fast=true
      live.hide()
      clearEffects()
      return schedule()
    default:return act(cmd,raw==null?0:i)
  }
  sound('select',ui.mute);draw()
}

document.addEventListener('click',e=>{
  if(e.target.closest('#guide')){
    if(e.target.closest('button'))guide.close()
    return
  }
  if(online)return
  if(e.target===sheet){
    const r=sheet.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheetClose()
    return
  }
  const button=e.target.closest('button[data-act]')
  if(!button){
    if(!watch&&e.target.closest('.photo'))$('#hint').textContent=photos[state.photo][3]
    return
  }
  command(button).catch(fail)
})
document.addEventListener('keydown',e=>{
  if(document.querySelector('.artViewer[open]'))return
  if(online)return
  if(sheet.open&&ui.panel==='sample'&&e.code==='KeyF'&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    e.preventDefault()
    if(!e.repeat)toggleSampleSize(sheet)
    return
  }
  if(guide.open||sheet.open||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return
  if(!watch&&inBattle()&&e.code==='Space'){
    e.preventDefault()
    if(!e.repeat&&!saving)command({dataset:{act:'hold'}}).catch(fail)
    return
  }
  if(e.repeat||saving)return
  if(canExpand()&&e.key?.toLowerCase()==='f'){
    e.preventDefault()
    return command({dataset:{act:'expand'}}).catch(fail)
  }
  if(drag){
    if(e.key==='Escape')finishDrag({type:'pointercancel',pointerId:drag.pointer,clientX:-1,clientY:-1})
    return
  }
  if(e.key==='Escape'){
    if(watch)return command({dataset:{act:'records'}}).catch(fail)
    if(ui.selected!=null){ui.selected=null;draw();return}
    if(state)menu()
    else if(ui.page!=='home')page('home')
  }
  if(watch||!state)return
  if(state.phase==='battle'&&e.key.toLowerCase()==='q')command({dataset:{act:'cue'}}).catch(fail)
  if(state.phase==='plan'&&state.mode!=='studio'&&e.key.toLowerCase()==='d')act('reroll')
})
document.addEventListener('change',e=>{
  if(online)return
  if(e.target.id==='scrub')seek(Number(e.target.value))
  if(e.target.matches('select[data-target]')){
    const description=e.target.parentElement.querySelector('small')
    if(description)description.textContent=e.target.selectedOptions[0].dataset.detail
  }
})
guide.onclose=()=>schedule()
sheet.oncancel=e=>{
  if(!sheet.dataset?.sampleFull)return
  e.preventDefault()
  toggleSampleSize(sheet)
}
sheet.onclose=()=>{
  // 同一帧可能关掉旧面板又打开新的道具箱。旧 close 事件不能重置新面板。
  if(sheet.open)return
  if(sheet.dataset?.sampleFull)toggleSampleSize(sheet)
  stopPreview()
  if(document.activeElement===document.body&&sheet.querySelector('.growthPanel'))main.querySelector('[data-act="growth"]')?.focus({preventScroll:true})
  if(ui.focusTag){ui.focusTag=null;draw()}
  ui.panel=''
  schedule()
}
window.addEventListener('resize',()=>{
  if(!sheet.open||ui.panel!=='sample')clearEffects()
})
window.addEventListener('scroll',clearEffects,{passive:true})
document.addEventListener('visibilitychange',()=>{
  syncMusic()
  if(sheet.open&&ui.panel==='sample')return
  if(document.hidden){
    live.schedule(null,0,{paused:true})
    if(watch){ui.playing=false;draw()}
    else if(inBattle()&&!guide.open&&!sheet.open)menu()
  }else schedule()
})

// 同一套格子既能点选互换，也接受鼠标或触控拖放。
let drag=null,press=null,ignoreUntil=0
function projectedCell(e,faces){
  const pos=live.pointAt(e.clientX,e.clientY,faces)
  return pos==null?null:main.querySelector('#arena [data-pos="'+pos+'"]')
}
function dropTarget(e){
  if(ui.view==='3d'&&main.querySelector('#arena')?.dataset.live==='ready'){
    const floor=projectedCell(e,false)
    if(floor)return home(Number(floor.dataset.pos))?floor:null
    return document.elementFromPoint(e.clientX,e.clientY)?.closest('.cell.own.reserve')
  }
  return document.elementFromPoint(e.clientX,e.clientY)?.closest('.cell.own')
}
function clearDrop(){
  if(!drag?.marked)return
  for(const [element,cls] of drag.marked)element.classList.remove(cls)
  drag.marked=null
  main.querySelector('.dropMessage')?.remove()
  main.querySelector('.projectLinks')?.remove()
}
function preview(over){
  if(over===drag.over)return
  clearDrop()
  drag.over=over
  live.hover(over?Number(over.dataset.pos):null)
  if(!over||over===drag.cell)return
  drag.marked=[]
  const mark=(el,cls)=>{
    if(!el||el.classList.contains(cls))return
    el.classList.add(cls)
    drag.marked.push([el,cls])
  }
  const message=document.createElement('div')
  message.className='dropMessage'
  main.querySelector('.fixture').append(message)
  try{
    const guess=dropPreview(state,drag.offer?'deploy':'move',[drag.from,Number(over.dataset.pos)])
    const cells=main.querySelectorAll('#arena .cell')
    for(const p of guess.area)mark(cells[p],'inReach')
    for(const p of guess.targets)mark(cells[p],'marked')
    const links=document.createElement('div')
    links.className='projectLinks'
    links.innerHTML=guess.links
    main.querySelector('#arena').append(links)
    live.project()
    mark(over,'drop')
    message.textContent=guess.text
  }catch(error){
    mark(over,'blocked')
    message.classList.add('warning')
    message.textContent=error.message
  }
}
main.addEventListener('pointerdown',e=>{
  if(online||!e.isPrimary||e.button!==0||watch||saving||fast)return
  ignoreUntil=0
  const board=ui.view==='3d'&&e.target.closest('#arena')
  let cell=e.target.closest('[data-drag],.purchase')
  if(board){
    press={x:e.clientX,y:e.clientY,pointer:e.pointerId,board}
    if(board.dataset.live==='ready'){
      // 立牌的脸可能正盖着后排的另一个按钮。抬手前保留真正抓到的牌。
      const piece=projectedCell(e,true)
      press.pick=(ui.selected==null?null:projectedCell(e,false))??piece
      if(inBattle())press.uid=shownFight().units.find(u=>u.hp&&u.pos===Number(piece?.dataset.pos))?.uid
      cell=piece?.dataset.drag?piece:null
    }
  }
  if(!cell||cell.disabled)return
  const offer=cell.classList.contains('purchase')
  const from=offer?Number(cell.dataset.act.split(':')[1]):Number(cell.dataset.pos)
  drag={cell,from,offer,x:e.clientX,y:e.clientY,pointer:e.pointerId}
})
main.addEventListener('pointermove',e=>{
  if(!drag){
    if(!watch&&ui.view==='3d'&&state?.phase==='plan'){
      const board=e.target.closest('#arena[data-live="ready"]')
      live.hover(board?live.pointAt(e.clientX,e.clientY,ui.selected==null):null)
    }
    return
  }
  if(drag.pointer!==e.pointerId)return
  if(!drag.moved){
    if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<8)return
    if(!drag.cell.isConnected||state?.phase!=='plan'){drag=null;return}
    drag.cell.setPointerCapture(e.pointerId)
    toast.classList.remove('show')
    drag.moved=true
    drag.cell.classList.add('dragging')
    const id=drag.offer?state.shop[drag.from]:byPos(drag.from).id
    const match=partners(id)
    for(const v of standing(state))if(match.some(d=>d.other===v.id)){
      main.querySelector('[data-pos="'+v.pos+'"]')?.classList.add('match')
    }
    main.classList.add('placing')
  }
  preview(dropTarget(e))
})
main.addEventListener('pointerleave',()=>{if(!drag)live.hover(null)})
function finishDrag(e) {
  const tapped=press?.pointer===e.pointerId?press:null
  if(tapped){
    press=null
    if(tapped.board.dataset.live!=='ready')requestAnimationFrame(()=>live.project())
    else if(e.type==='pointerup'&&!drag?.moved&&Math.hypot(tapped.x-e.clientX,tapped.y-e.clientY)<8){
      ignoreUntil=performance.now()+130
      drag=null
      let button=tapped.pick
      if(inBattle()){
        const unit=shownFight().units.find(u=>u.uid===tapped.uid&&u.hp)
        button=unit&&main.querySelector('#arena [data-pos="'+unit.pos+'"]')
      }
      if(button?.isConnected&&!button.disabled){
        button.focus?.({preventScroll:true})
        command(button).catch(fail)
      }
    }
  }
  if(!drag||drag.pointer!==e.pointerId)return
  const {cell,from,moved,offer}=drag
  const over=moved&&e.type==='pointerup'?dropTarget(e):null
  clearDrop()
  drag=null
  live.hover(null)
  if(!tapped&&ui.view==='3d')live.project()
  if(!moved)return
  main.classList.remove('placing')
  for(const el of main.querySelectorAll('.match'))el.classList.remove('match')
  cell.classList.remove('dragging')
  over?.classList.remove('drop')
  ignoreUntil=performance.now()+130
  if(e.type==='pointerup'&&over&&over!==cell)act(offer?'deploy':'move',[from,Number(over.dataset.pos)])
}
document.addEventListener('pointerup',finishDrag)
document.addEventListener('pointercancel',finishDrag)
// 手指可能先按在头像或文字上，浏览器会把隐式捕获从它转交给外层按钮。
// 只有按钮本身丢失捕获才取消拖放。
document.addEventListener('lostpointercapture',e=>{
  if(drag?.cell===e.target)finishDrag(e)
})
document.addEventListener('click',e=>{if(e.detail&&performance.now()<ignoreUntil)e.stopPropagation()},true)
const initialAlbum=readAlbumRoute()
if(initialAlbum)Object.assign(ui,initialAlbum)
draw()
if(initialAlbum)revealEntry()
function refreshFooter(){
  // 初次查询存档可能跨过一次按下和松开。保留封面和正在操作的按钮节点。
  const footer=main.querySelector('#home footer')
  if(!footer)return
  if(footer.querySelector(':active')){
    requestAnimationFrame(refreshFooter)
    return
  }
  footer.querySelector('[data-act="album:4"] span').textContent=ui.earned.size+' / '+medalCount
  const resume=resumeButton(ui)
  const old=footer.querySelector('.resume')
  if(old&&old.outerHTML!==resume)old.outerHTML=resume
  else if(!old&&resume)footer.insertAdjacentHTML('afterbegin',resume)
}
function refreshCollectionPage(){
  if(state)return
  if(ui.page==='home')return refreshFooter()
  if(main.querySelector('button:active'))return requestAnimationFrame(refreshCollectionPage)
  draw()
}
async function boot(){
  await refresh()
  if(ui.page==='album')refreshCollectionPage()
  else refreshFooter()
  // IndexedDB 超过本地回退时限才打开时，补齐正在查看的收藏和选人，不重置自选。
  const rows=await archive.summaries()
  if(rows.length>ui.rows.length){
    // 续局中补入历史收藏时排除本局，结算只比较本局以前已经收录的卡。
    applyRows(state&&!watch?rows.filter(row=>row.id!==state.id):rows)
    if(state?.phase==='end'&&!watch)draw()
    else refreshCollectionPage()
  }
}
boot().catch(fail)
if(onlinePath)enterOnline(true)
