import assert from 'node:assert/strict'
import {check,localhost,read,plan,controls} from './board.ego.mjs'

// 每次载入都在玩家进入赛场前安装观察器。只读视图切换按钮、提示与球场绘制标志。
function observeView(){
  const probe={fallbacks:0,paints:0,skips:0,speeds:0}
  const painted=new WeakSet()
  const inspect=()=>{
    const label=document.querySelector('main [data-act="view"]')?.textContent.trim()
    if(label==='3D'||document.querySelector('#announce')?.textContent.includes('已切换到 2D'))probe.fallbacks=1
    const board=document.querySelector('main.battle #arena[data-live="ready"]')
    if(board&&!painted.has(board)){
      painted.add(board)
      probe.paints++
    }
  }
  const observer=new MutationObserver(inspect)
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-live']})
  const action=e=>{
    const key=e.target.closest('[data-act]')?.dataset.act
    if(key==='skipFight')probe.skips++
    if(key==='speed')probe.speeds++
    if(key==='view'&&e.target.closest('.transport')){
      inspect()
      observer.disconnect()
      document.removeEventListener('click',action,true)
    }
  }
  document.addEventListener('click',action,true)
  window.__routeViewProbe=probe
  inspect()
}
async function assertView(page,phase){
  const stats=await page.evaluate(()=>window.__routeViewProbe)
  check(stats?.fallbacks===0,phase+' · 3D 自动回退次数 '+stats?.fallbacks)
  return stats
}
async function ready3D(page,scope){
  await page.waitForFunction(scope=>window.__routeViewProbe.fallbacks||
    !!document.querySelector(scope+' #arena[data-live="ready"] canvas'),scope,{timeout:90000})
  return assertView(page,scope)
}

async function verifyResult(page,month){
  await page.waitForSelector('main.result,main.end',{timeout:60000})
  await assertView(page,'第 '+month.month+' 月')
  const view=await page.evaluate(()=>document.querySelector('main').innerText)
  check(view.includes('第 '+month.month+' 月')&&view.includes(month.score+' 分'),'第 '+month.month+' 月结算不一致')
}

async function quickBattle(page,month,keys){
  await page.evaluate(controls,{keys:[...keys,'skipFight'],normalSpeed:true})
  await verifyResult(page,month)
}

async function season(page,address,evidence){
  const mode='rush',leader=0
  localhost(address)
  await page.goto(address,{timeout:60000})
  await page.waitForSelector('[data-act="new"]')
  let natural,fallbacks=0
  await page.evaluate(observeView)
  for(const action of ['new','mode:rush','leader:0','difficulty:0','start']){
    await page.evaluate(a=>document.querySelector('[data-act="'+a+'"]').click(),action)
  }
  await page.waitForSelector('.plan .arena')
  const {state}=await read(page)
  check(state.mode===mode&&state.leader===leader,'队长或模式不一致')
  const {months,checks,last}=plan(state,'route')
  for(const month of months){
    if(month.month===1){
      await ready3D(page,'main.plan')
      const began=Date.now()
      await page.evaluate(controls,{keys:month.keys,normalSpeed:true})
      await page.waitForFunction(()=>window.__routeViewProbe.fallbacks||!!document.querySelector('main.result'),undefined,{timeout:180000})
      const {skips,speeds,paints}=await assertView(page,'首月自然观战')
      check(!skips&&!speeds&&paints>0,'首战没有完整的 1× 3D 观战记录')
      await verifyResult(page,month)
      natural={month:1,beats:month.beats,speed:1,skips,paintedBoards:paints,elapsedMs:Date.now()-began}
      continue
    }
    if(month.month>4){
      await quickBattle(page,month,month.keys)
      continue
    }
    const [next,route,...rest]=month.keys
    await page.evaluate(controls,[next])
    await page.waitForSelector('[data-stop="'+(10+month.month)+'"]')
    if(month.month===3){
      const before=await read(page,state.id)
      fallbacks+=(await assertView(page,'第 3 月刷新前')).fallbacks
      await page.reload({timeout:60000})
      await page.evaluate(observeView)
      const resume='[data-act="resume:'+state.id+'"]'
      await page.waitForSelector(resume)
      await page.click(resume)
      await page.waitForSelector('[data-stop="13"]')
      assert.deepEqual(await read(page,state.id),before)
    }
    await evidence('map-'+month.month)
    await page.evaluate(controls,[route,...rest.slice(0,-1)])
    if(month.month===3){
      const current=(await read(page,state.id)).state
      assert.ok(current.travel.solved&&current.squad[0].learned?.length===1&&current.squad[0].moveId===current.squad[0].learned[0],'应已拜师并解开配方')
      await evidence('recipe')
    }
    await quickBattle(page,month,['fight'])
    if(month.month===4){
      const elite=(await read(page,state.id)).state
      check(elite.elite&&elite.fight.won===month.won,'精英战结果不符')
      await evidence('elite')
    }
  }
  fallbacks+=(await assertView(page,'录像厅刷新前')).fallbacks
  await page.reload({timeout:60000})
  await page.evaluate(observeView)
  await page.waitForSelector('[data-act="records"]')
  await page.click('[data-act="records"]')
  const play='[data-act="watch:'+state.id+'"]'
  await page.waitForSelector(play)
  await page.click(play)
  await page.waitForSelector('#scrub')
  {
    await page.evaluate(n=>{
      const scrub=document.querySelector('#scrub')
      scrub.value=n
      scrub.dispatchEvent(new Event('change',{bubbles:true}))
    },months[3].moment)
    await evidence('replay-3d')
    await page.click('.transport [data-act="view"]')
    fallbacks+=(await assertView(page,'主动切换 2D 前')).fallbacks
    await page.waitForFunction(()=>document.querySelector('main.battle.watching .transport [data-act="view"]')?.textContent.trim()==='3D'&&
      document.querySelector('#arena')&&!document.querySelector('#arena .live-host'),undefined,{timeout:60000})
    await evidence('replay-2d')
  }
  await page.evaluate(()=>{
    const scrub=document.querySelector('#scrub')
    scrub.value=scrub.max
    scrub.dispatchEvent(new Event('change',{bubbles:true}))
  })
  await page.waitForSelector('main.end.watching')
  const view=await page.evaluate(()=>document.body.innerText)
  check(view.includes(last.reason)&&view.includes(last.score+' 分'),'复盘终局不同')
  const saved=await read(page,state.id)
  check(saved.checks.length===checks.length,'保存条数不同 '+saved.checks.length+' / '+checks.length)
  const incorrect=checks.findIndex((value,i)=>value!==saved.checks[i])
  check(incorrect===-1,'录像结果不一致，第 '+incorrect+' 步')
  assert.deepEqual(saved.state,JSON.parse(JSON.stringify(last)))
  await evidence('end')
  return {mode,leader,months:last.month,outcome:last.reason,score:last.score,steps:checks.length,seed:state.initial,
    history:last.travel.history,eliteWin:months[3].won,natural,fallbacks}
}

// 仅在已隔离的本地地址运行。按视口区分文件名，保留两种桌面尺寸的证据。
export async function routeDemo(page,address,folder){
  check(/^qa-next07-[a-z0-9-]{1,38}$/.test(new URL(address).searchParams.get('sandbox')),'需要独立的第七步测试名')
  const files=[]
  const capture=async name=>{
    if(name==='recipe'||name==='replay-3d')await ready3D(page,name==='recipe'?'main.plan':'main.battle.watching')
    await assertView(page,name)
    const {width,height,overflow}=await page.evaluate(async()=>{
      const artwork=new Set()
      for(const element of document.querySelectorAll('main *')){
        if(!element.getClientRects().length)continue
        const css=getComputedStyle(element).backgroundImage
        for(const [,url] of css.matchAll(/url\("([^"]+)"\)/g))artwork.add(url)
      }
      await Promise.all([document.fonts.ready,...Array.from(artwork,url=>{
        const image=new Image()
        image.src=url
        return image.decode()
      })])
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth}
    })
    assert.ok(width===1920&&height===1080||width===2560&&height===1440)
    assert.equal(overflow,0,name+' 横向溢出')
    const path=folder+'/'+width+'-'+name+'.png'
    await page.screenshot({path})
    files.push(path)
  }
  return {...await season(page,address,capture),files}
}
