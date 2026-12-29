// 仅在 ego-browser 的独立任务页运行。所有玩家操作均走控件，存档只读。
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {start,step} from '../rules.mjs'
import {record} from '../archive.mjs'
import {opening,play} from './growth-plan.mjs'
import {heroes} from '../roster.mjs'

function guard(address){
  const u=new URL(address)
  const local=u.protocol==='http:'&&u.port!=='8000'&&+u.port>=1024&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)
  assert.ok(local||u.protocol==='file:'&&!u.hostname&&u.pathname.endsWith('.html'))
  assert.match(u.searchParams.get('sandbox')||'',/^qa-next06-[a-z0-9-]{1,38}$/)
}

async function saved(page,id){
  const address=await page.url()
  guard(address)
  const module=address.startsWith('file:')?'data:text/javascript;base64,'+(await readFile(new URL('../archive.mjs',import.meta.url))).toString('base64'):null
  return page.evaluate(async({module,id})=>{
    const {createArchive}=await import(module||new URL('archive.mjs',location.href).href)
    const db=createArchive('-test-'+new URL(location.href).searchParams.get('sandbox'))
    if(!id){
      const list=await db.summaries(false)
      id=list.sort((a,b)=>b.id.localeCompare(a.id))[0]?.id
    }
    const {log,frames}=await db.read(id)
    return {state:frames.at(-1),checks:log.map(r=>r.check)}
  },{module,id})
}

async function buttons(keys){
  const root=document.querySelector('main'),sheet=document.querySelector('#sheet')
  const scope=()=>sheet.open?sheet:root
  const until=async(test,key)=>{
    const first=performance.now()
    while(!test()){
      if(performance.now()-first>20000)throw Error('等待 '+key+' 超时 '+scope().innerText.slice(0,200))
      await new Promise(resolve=>setTimeout(resolve,16))
    }
  }
  for(const key of keys){
    if(Array.isArray(key)){
      const [slot,uid]=key
      const find=()=>root.querySelector('select[data-target="'+slot+'"]')
      const field=find()
      if(!field||field.disabled||!Array.from(field.options).some(o=>!o.disabled&&o.value===String(uid)))throw Error('行程无法选择队员 #'+uid)
      field.value=String(uid)
      field.dispatchEvent(new Event('change',{bubbles:true}))
      await until(()=>find()?.value===String(uid),'选择队员 #'+uid)
      continue
    }
    const el=Array.from(scope().querySelectorAll('button[data-act]')).find(b=>b.dataset.act===key&&b.getBoundingClientRect().width)
    if(!el||el.disabled)throw Error('不可操作 '+key+' '+scope().innerText.slice(0,240))
    el.click()
    if(key==='close')await until(()=>!sheet.open,key)
    else if(key==='growth'||key==='bag')await until(()=>sheet.open,key)
    else if(key==='skipFight')await until(()=>root.matches('.result,.end'),key)
    else await until(()=>!el.isConnected,key)
    if(document.documentElement.scrollWidth>innerWidth)throw Error(key+' 横向溢出')
  }
}

function buttonsFor({action,input}){
  switch(action){
    case 'tick':return []
    case 'route':return Array.isArray(input)?[input,'route:'+input[0]]:['route:'+input]
    case 'move':return input.map(p=>'cell:'+p)
    case 'craft':return ['bag',...input.map(i=>'item:'+i),'craft','close']
    case 'equip':return ['bag','wear:'+input[1],'item:'+input[0],'equip','close']
    case 'convert':return ['growth','growTab:2','convert','close']
    case 'fight':return ['fight','skipFight']
    default:return [input==null?action:action+':'+input]
  }
}

async function open(page,address,mode,leader){
  guard(address)
  await page.goto(address)
  await page.waitForSelector('[data-act="new"]')
  assert.ok(await page.evaluate(()=>innerWidth===1920&&innerHeight===1080||innerWidth===2560&&innerHeight===1440))
  const studio=mode==='studio'
  await page.evaluate(buttons,['new',...studio?[]:['mode:'+mode],'leader:'+leader,studio?'studio':'start'])
  await page.waitForSelector('.plan .arena')
  const {state}=await saved(page)
  assert.equal(state.mode,mode)
  assert.equal(state.leader,leader)
  const first=start(state.id,state.initial,mode,0)
  const second=step(first,'pick',leader)
  assert.deepEqual(state,JSON.parse(JSON.stringify(second)))
  const checks=[record(null,first,'start').check,record(first,second,'pick',leader).check]
  const [fuse,swap]=opening(second)
  await page.evaluate(buttons,['growth','growTab:1','donor:'+fuse.input[1],'fuse','switchMove:'+swap.input[1]])
  checks.push(record(second,fuse.state,'fuse',fuse.input).check,record(fuse.state,swap.state,'switchMove',swap.input).check)
  const actual=await saved(page,state.id)
  assert.deepEqual(actual.checks,checks)
  return {checks,state:swap.state,summary:{mode,leader,seed:state.initial,original:heroes[leader].skill,learned:heroes[swap.input[1]].skill}}
}

export async function demo(page,address,mode='tour',leader=0){
  return (await open(page,address,mode,leader)).summary
}

export async function season(page,address,mode,leader=0){
  const {checks,state,summary}=await open(page,address,mode,leader)
  await page.reload()
  const resume='[data-act="resume:'+state.id+'"]'
  await page.waitForSelector(resume)
  await page.click(resume)
  await page.waitForSelector('.plan .arena')
  if(await page.evaluate(()=>document.querySelector('[data-act="view"]')?.textContent.trim()==='2D'))await page.evaluate(buttons,['view'])
  let last=state,keys=[],fan=0
  for(const turn of play(state)){
    const {state:next,action,input}=turn
    checks.push(record(last,next,action,input).check)
    if(action==='convert')fan=next.month
    keys.push(...buttonsFor(turn))
    if(next.phase==='result'||next.phase==='end'){
      await page.evaluate(buttons,keys)
      keys=[]
    }
    last=next
  }
  await page.waitForSelector('main.end')
  await page.reload()
  await page.waitForSelector('[data-act="records"]')
  await page.click('[data-act="records"]')
  const watch='[data-act="watch:'+state.id+'"]'
  await page.waitForSelector(watch)
  await page.click(watch)
  await page.waitForSelector('#scrub')
  await page.evaluate(()=>{
    const slider=document.querySelector('#scrub')
    slider.value=slider.max
    slider.dispatchEvent(new Event('change',{bubbles:true}))
  })
  await page.waitForSelector('main.end.watching')
  const view=await page.evaluate(()=>document.body.innerText)
  assert.ok(view.includes(last.reason)&&view.includes(mode==='studio'?last.wins+' 胜 '+last.losses+' 负':last.score+' 分'),view)
  const actual=await saved(page,state.id)
  assert.equal(actual.checks.length,checks.length)
  const bad=checks.findIndex((c,i)=>actual.checks[i]!==c)
  assert.equal(bad,-1,'录像与演算首个差异 '+bad)
  assert.deepEqual(actual.state,JSON.parse(JSON.stringify(last)))
  return {...summary,fanMonth:fan,months:last.month,reason:last.reason,score:last.score,steps:checks.length}
}
