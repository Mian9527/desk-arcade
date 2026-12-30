// 由后台 ego lite 传入独立任务页。每次运行使用单独的 ?sandbox=qa-...。
import assert from 'node:assert/strict'
import {networkInterfaces} from 'node:os'

const timeout=60000
const button=name=>'[data-act="'+name+'"]'
const ready='main.battle #arena[data-live="ready"] .live-host canvas'
async function open(page,address){
  const url=new URL(address)
  const mine=Object.values(networkInterfaces()).flat().some(x=>x.address===url.hostname&&!x.internal)
  assert.ok(url.protocol==='file:'&&!url.hostname&&url.pathname.endsWith('.html')||
    url.protocol==='http:'&&mine&&Number(url.port)>=18038,'仅允许本机试玩地址')
  assert.match(url.searchParams.get('sandbox')??'',/^qa-[a-z0-9-]+$/)
  await page.goto(address)
  await page.waitForSelector(button('new'),{timeout})
  return page.evaluate(()=>{
    if(document.documentElement.scrollWidth>innerWidth)throw Error('主菜单横向溢出')
    const n=performance.getEntriesByType('navigation')[0]
    return {width:innerWidth,height:innerHeight,domMs:Math.round(n.domContentLoadedEventEnd),
      loadMs:Math.round(n.loadEventEnd),menuObservedMs:Math.round(performance.now()),visible:!document.hidden}
  })
}

async function click(page,name){
  await page.evaluate(async name=>{
    const root=document.querySelector('#sheet[open]')??document.querySelector('main')
    const el=Array.from(root.querySelectorAll('button[data-act]')).find(e=>e.dataset.act===name&&e.offsetWidth)
    if(!el||el.disabled)throw Error('不可用按钮 '+name+'  '+root.innerText.slice(0,140))
    const scene=document.querySelector('main').firstElementChild
    el.click()
    if(name.startsWith('setBoss:')){
      const start=performance.now()
      while(scene.isConnected){
        if(performance.now()-start>8000)throw Error('未切换到镜像阵容')
        await new Promise(resolve=>setTimeout(resolve,16))
      }
    }
  },name)
}

// 逐个打开并等待正式 3D 预览完成初始化，验证面板显示对应武器名。
export async function gallery(page,address,from=0,to){
  const {weapons}=await import('../weapons.mjs')
  const start=await open(page,address)
  await click(page,'album')
  await click(page,'album:6:group')
  const total=await page.evaluate(()=>document.querySelectorAll('main [data-act^="entry:"]').length)
  assert.equal(total,weapons.length)
  to??=total
  assert.ok(from>=0&&to<=total&&to>from)
  const tested=[]
  for(let id=from;id<to;id++){
    await click(page,'entry:'+id)
    await click(page,'attack:'+id)
    await page.waitForSelector('#sheet[open] .showcase[data-weapon="'+id+'"] .sampleStage[data-live=ready] canvas',{timeout})
    await page.evaluate(async name=>{
      await new Promise(resolve=>setTimeout(resolve,420))
      const sheet=document.querySelector('#sheet')
      const stage=sheet.querySelector('.sampleStage canvas')
      if(!stage?.width||!stage.height||!stage.offsetWidth||!stage.offsetHeight)throw Error('空白画布 '+name)
      if(!sheet.innerText.includes(name))throw Error('武器不符 '+name+'  '+sheet.innerText.slice(0,180))
      if(document.documentElement.scrollWidth>innerWidth||sheet.scrollWidth>sheet.clientWidth+1)throw Error('横向溢出 '+name)
    },weapons[id].name)
    tested.push(id)
    await click(page,'close')
  }
  return {start,total,tested}
}

async function measure(page,ms){
  return page.evaluate(ms=>new Promise((resolve,reject)=>{
    const times=[]
    let rebuilding=0
    const frames=globalThis.PerformanceObserver?.supportedEntryTypes?.includes('long-animation-frame')?[]:null
    const observer=frames?new PerformanceObserver(entries=>frames.push(...entries.getEntries())):null
    observer?.observe({type:'long-animation-frame'})
    const fail=message=>{observer?.disconnect();reject(Error(message))}
    const draw=now=>{
      if(document.hidden)return fail('测试页处于隐藏状态')
      if(!document.querySelector('main.battle #arena .live-host'))return fail('实战 3D 画布中断')
      if(!document.querySelector('#arena[data-live=ready] .live-host canvas'))rebuilding++
      times.push(now)
      const duration=now-times[0]
      if(duration<ms)return requestAnimationFrame(draw)
      if(observer){frames.push(...observer.takeRecords());observer.disconnect()}
      const delays=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
      const rounded=n=>Math.round(n*10)/10
      resolve({duration:rounded(duration),intervals:delays.length,rebuilding,rafPerSecond:rounded(delays.length*1000/duration),
        medianMs:rounded(delays[Math.floor(delays.length*.5)]),p95Ms:rounded(delays[Math.floor(delays.length*.95)]),
        worstMs:rounded(delays.at(-1)),over50ms:delays.filter(d=>d>50).length,longAnimationFrames:frames?.length??null})
    }
    requestAnimationFrame(draw)
  }),ms)
}

// 选八人排练并切换到镜像场，实测浏览器帧回调节拍，不把它等同于显卡实际吞吐。
export async function battle(page,address){
  const start=await open(page,address)
  assert.ok(start.visible,'测试页不能为 hidden')
  for(const action of ['new','leader:0','studio'])await click(page,action)
  const board='main.plan #arena[data-live=ready] .live-host canvas'
  await page.waitForSelector(board,{timeout})
  await click(page,'rivals')
  await page.waitForSelector('#sheet[open] '+button('setBoss:8'),{timeout})
  await click(page,'setBoss:8')
  await page.waitForSelector(board,{timeout})
  await click(page,'fight')
  await page.waitForSelector(ready,{timeout})
  const controls=await page.evaluate(()=>{
    const cmd=act=>document.querySelector('main [data-act="'+act+'"]')
    const key=(key,code)=>document.dispatchEvent(new KeyboardEvent('keydown',{key,code,bubbles:true,cancelable:true}))
    const check=(ok,msg)=>{if(!ok)throw Error(msg)}
    key(' ','Space')
    check(cmd('hold').textContent.includes('继续'),'空格暂停失败')
    key('f','KeyF')
    check(!!document.querySelector('.expanded'),'放大失败')
    check(document.documentElement.scrollWidth<=innerWidth,'放大战场横向溢出')
    key('f','KeyF')
    check(!document.querySelector('.expanded'),'恢复失败')
    const detail=cmd('clarity').textContent
    cmd('clarity').click()
    check(cmd('clarity').textContent!==detail,'极简切换失败')
    cmd('clarity').click()
    const speeds=[cmd('speed').textContent]
    do{
      cmd('speed').click()
      speeds.push(cmd('speed').textContent)
      check(speeds.length<=8,'速度切换失败')
    }while(speeds.at(-1)!==speeds[0])
    check(speeds.includes('4×'),'缺少四倍速')
    cmd('view').click()
    check(!document.querySelector('#arena .live-host')&&cmd('view').textContent==='3D','切换 2D 失败')
    return {speeds,detail,paused:true,expanded:true,flat:true}
  })
  await click(page,'hold')
  await page.waitForSelector('main.battle [data-act=cue]:enabled',{timeout})
  await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'q',code:'KeyQ',bubbles:true})))
  await page.waitForFunction(()=>document.querySelector('main [data-act=cue] small')?.textContent==='本场已用',undefined,{timeout})
  await click(page,'view')
  await page.waitForSelector(ready,{timeout})
  const pacing=await measure(page,3000)
  await click(page,'skipFight')
  await page.waitForSelector('main.result',{timeout})
  await click(page,'next')
  await page.waitForSelector('main.end',{timeout})
  const summary=await page.evaluate(()=>{
    if(document.documentElement.scrollWidth>innerWidth)throw Error('结算溢出')
    return document.querySelector('main').innerText.slice(0,160)
  })
  return {start,controls,cue:true,pacing,summary}
}
