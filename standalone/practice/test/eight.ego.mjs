// 后台 ego lite 专用。每份样本使用新 sandbox，只点页面控件，仅读取本局录像。
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {history} from '../archive.mjs'
import {start,step} from '../rules.mjs'
import {bosses} from '../rivals.mjs'

const titles={球场:['篮球风暴'],鸡群:['机甲继承','再孵化'],唱跳:['连续演出'],背带:['断带狂暴']}
const hits=(s,tag)=>s.fight?.fx.filter(e=>e.type==='eight'&&e.side===0&&titles[tag].includes(e.text))??[]

async function read(page,url){
  const src=url.protocol==='file:'?'data:text/javascript;base64,'+(await readFile(new URL('../archive.mjs',import.meta.url))).toString('base64'):null
  return page.evaluate(async src=>{
    const {createArchive}=await import(src||new URL('archive.mjs',location.href).href)
    const archive=createArchive('-test-'+new URLSearchParams(location.search).get('sandbox'))
    const runs=await archive.summaries(false)
    if(runs.length!==1)throw Error('每局请使用独立的 qa-next04- 隔离参数')
    return (await archive.read(runs[0].id)).log
  },src)
}

// 仅用同种子离线演算挑选能展示招式的陪练，正式对局经页面选首领和开战。
function opponent(state,tag){
  let best=null
  for(const id of bosses.keys()){
    let s=step(state.rival.boss===id?state:step(state,'setBoss',id),'fight')
    const shown=new Set()
    while(s.phase==='battle'){
      for(const e of hits(s,tag))shown.add(e.text)
      if(shown.size===titles[tag].length)return id
      s=step(s,'tick')
    }
    if(shown.size&&best===null)best=id
  }
  assert.notEqual(best,null,tag+' 未找到能触发的首领，种子 '+state.initial)
  return best
}

async function click(page,act,scope='main'){
  await page.snapshot()
  await page.evaluate(async ({act,scope})=>{
    const root=document.querySelector(scope)
    const el=[...root.querySelectorAll('button[data-act]')].find(b=>b.dataset.act===act&&b.offsetWidth&&!b.disabled)
    if(!el)throw Error('按钮不可用 '+act+' '+root.innerText.slice(0,150))
    const scene=document.querySelector('main').firstElementChild
    el.click()
    const deadline=performance.now()+10000
    while(act==='rivals'?!document.querySelector('#sheet').open:act==='close'?document.querySelector('#sheet').open:scene.isConnected){
      if(performance.now()>deadline)throw Error('操作未生效 '+act+' '+document.querySelector('#announce').innerText)
      await new Promise(r=>setTimeout(r,20))
    }
  },{act,scope})
}
async function board(page,view){
  if(view==='2d'){
    if(await page.evaluate(()=>!!document.querySelector('#arena .live-host')))await click(page,'view')
    assert.equal(await page.evaluate(()=>!!document.querySelector('#arena .live-host')),false)
    return 0
  }
  // 桌面默认 3D。首屏冷加载可能触发游戏的 2D 回退，仅在回退后用原按钮重试一次。
  for(let retry=0;retry<=1;retry++){
    await page.waitForFunction(()=>document.querySelector('#arena')&&(
      !!document.querySelector('#arena[data-live="ready"] canvas')||!document.querySelector('#arena .live-host')
    ),undefined,{timeout:15000})
    if(await page.evaluate(()=>!!document.querySelector('#arena[data-live="ready"] canvas')))return retry
    if(retry)throw Error('切回 3D 后再次降级到 2D')
    await click(page,'view')
  }
}
async function seek(page,n){
  await page.evaluate(n=>{
    const input=document.querySelector('#scrub')
    input.value=n
    input.dispatchEvent(new Event('change',{bubbles:true}))
  },n)
}
async function desktop(page){
  const [w,h,over]=await page.evaluate(()=>[innerWidth,innerHeight,document.documentElement.scrollWidth-innerWidth])
  assert.ok((w===1920&&h===1080)||(w===2560&&h===1440),'需要指定桌面视口')
  assert.ok(over<=0,'横向溢出 '+over)
  return w
}

// 立牌的立绘既有直接背景也有伪元素裁片。等待两帧跨过解码后的样式与合成。
async function paint(view){
  const sources=new Set()
  for(const el of document.querySelectorAll('body,main,main *')){
    for(const pseudo of [null,'::before','::after']){
      const style=getComputedStyle(el,pseudo)
      if(pseudo&&style.content==='none')continue
      for(const match of style.backgroundImage.matchAll(/url\("([^"]+)"\)/g))sources.add(match[1])
    }
  }
  await Promise.all([...sources].map(async src=>{
    const image=new Image()
    image.src=src
    await image.decode()
  }))
  await Promise.all([...document.images].filter(el=>el.offsetWidth).map(el=>el.decode()))
  await document.fonts.ready
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
  // data-live 由三维画布完成 arena.draw 和 HUD 绘制后设置。
  if(view==='3d'&&!document.querySelector('#arena[data-live="ready"] canvas')?.width)throw Error('3D 尚未绘制')
}

export async function eight(page,address,dir,tag='球场',view='3d'){
  const url=new URL(address)
  assert.ok(url.protocol==='file:'&&!url.hostname&&url.pathname.endsWith('.html')||
    url.protocol==='http:'&&/^192\.168\.\d+\.\d+$/.test(url.hostname)&&Number(url.port)>=18034)
  assert.match(url.searchParams.get('sandbox')||'',/^qa-next04-[a-z0-9-]{1,38}$/)
  assert.ok(Object.hasOwn(titles,tag)&&['2d','3d'].includes(view))
  await page.goto(address)
  await page.waitForSelector('[data-act="new"]')
  const width=await desktop(page)
  const shot=async label=>{
    if(!dir)return
    await page.evaluate(paint,view)
    return page.screenshot({path:join(dir,[tag,view,width,label].join('-')+'.png')})
  }
  for(const key of ['new','studio','eight:'+tag])await click(page,key)
  const plan=await read(page,url)
  const s=history(plan,plan.length-1).at(-1)
  assert.equal(plan.at(-1).action,'eight')
  assert.equal(s.mode,'studio')
  const boss=opponent(s,tag)
  if(boss!==s.rival.boss){
    await click(page,'rivals')
    await click(page,'setBoss:'+boss,'#sheet')
  }
  const retries={plan:await board(page,view)}
  await desktop(page)
  await shot('布阵')
  await click(page,'fight')
  await page.waitForSelector('main.battle .cuebar')
  await click(page,'hold')
  const before=await read(page,url)
  const saved=history(before,before.length-1).at(-1)
  assert.equal(saved.phase,'battle')
  assert.ok(saved.fight.bonds[0][tag]>=8)
  await page.reload()
  await page.waitForSelector('[data-act="resume:'+s.id+'"]')
  await click(page,'resume:'+s.id)
  await page.waitForSelector('#sheet[open] .pauseMenu')
  assert.deepEqual(await read(page,url),before)
  await click(page,'close','.pauseMenu')
  retries.battle=await board(page,view)
  await desktop(page)
  for(let k=0;k<4;k++){
    const speed=await page.evaluate(()=>document.querySelector('.cuebar .speed')?.textContent)
    if(!speed||speed==='4×')break
    await click(page,'speed')
  }
  await page.waitForSelector('main.result',{timeout:90000})
  await desktop(page)
  await click(page,'next')
  await page.waitForSelector('main.end')
  await page.reload()
  await page.waitForSelector('[data-act="records"]')
  await click(page,'records')
  await page.waitForSelector('[data-act="watch:'+s.id+'"]')
  await click(page,'watch:'+s.id)
  await page.waitForSelector('#scrub')
  const log=await read(page,url)
  const frames=history(log,log.length-1)
  assert.deepEqual(log.slice(0,before.length),before)
  let expected=start(s.id,s.initial,s.mode,s.difficulty)
  const events=[]
  for(const [i,row] of log.entries()){
    if(i)expected=step(expected,row.action,row.input)
    assert.deepEqual(frames[i],JSON.parse(JSON.stringify(expected)),'日志还原不一致，第 '+i+' 步')
    if(expected.phase==='battle')for(const e of hits(expected,tag))events.push({i,beat:expected.fight.beat,title:e.text})
  }
  assert.equal(expected.phase,'end')
  assert.ok(events.length,tag+' 未触发')
  const event=events.find(e=>e.title==='再孵化')||events[0]
  await seek(page,event.i)
  await page.waitForSelector('main.battle.watching')
  retries.replay=await board(page,view)
  await page.waitForFunction(t=>document.querySelector('.broadcast[data-kind="eight"]')?.innerText.includes(t)||
    document.querySelector('.director')?.innerText.includes(t),event.title,{timeout:10000})
  await desktop(page)
  await shot('复盘')
  await seek(page,log.length-1)
  await page.waitForSelector('main.end.watching')
  const end=await page.evaluate(()=>document.querySelector('main').innerText)
  assert.ok(end.includes(expected.reason)&&end.includes(expected.wins+' 胜 '+expected.losses+' 负'),end)
  await desktop(page)
  return {tag,view,width,retries,leader:s.leader,boss,seed:s.initial,steps:log.length,resumed:saved.seq,events,won:expected.victory}
}
