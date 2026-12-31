// 只用本机开发服务和本机导出的单文件，用 ego-browser nodejs 传入当前任务的 page。
// 所有操作经页面控件，读取本次测试的独立存档核对步骤，不向应用注入状态。
import { pilot } from './pilot.mjs'
import { challengePilot } from './challenge-pilot.mjs'
import assert from 'node:assert/strict'
import { record } from '../archive.mjs'
import { start, step } from '../rules.mjs'
import { readFile } from 'node:fs/promises'

function check(ok,reason){
  if(!ok)throw Error(reason)
}
function localhost(address){
  const url=new URL(address)
  const file=url.protocol==='file:'&&!url.hostname&&url.pathname.endsWith('.html')
  check(file||url.protocol==='http:'&&url.port!=='8000'&&/^192\.168\.\d+\.\d+$/.test(url.hostname),'只允许本机导出文件和局域网开发地址')
  check(/^qa-[a-z0-9-]+$/.test(url.searchParams.get('sandbox')),'需要 ?sandbox=qa-独立名称')
}
async function read(page,id=null){
  const offline=(await page.url()).startsWith('file:')
  const module=offline?'data:text/javascript;base64,'+(await readFile(new URL('../archive.mjs',import.meta.url))).toString('base64'):null
  return page.evaluate(async ({id,module})=>{
    const {createArchive}=await import(module||new URL('archive.mjs',location.href).href)
    const name=new URLSearchParams(location.search).get('sandbox')
    const archive=createArchive('-test-'+name)
    const rows=await archive.summaries(false)
    const info=id?rows.find(r=>r.id===id):rows.toSorted((a,b)=>b.id.localeCompare(a.id))[0]
    if(!info)throw Error('未找到测试对局')
    const {log,frames}=await archive.read(info.id)
    return {state:frames.at(-1),opening:log[0].input,checks:log.map(row=>row.check),count:rows.length}
  },{id,module})
}
function plan(s,level,perkSlot,opening){
  const first=start(s.id,s.initial,s.mode,s.difficulty,s.challenge,opening||undefined)
  const expected=step(first,'pick',s.leader)
  const checks=[record(null,first,'start',opening).check,record(first,expected,'pick',s.leader).check]
  check(s.seq===1&&s.phase==='plan','应从第一月布阵开始')
  const months=[]
  let previous=expected,keys=[],cueAt=[]
  const actions=s.challenge?challengePilot(expected):pilot(expected,{talent:level,perkSlot})
  for(const {state,action,input} of actions){
    switch(action){
      case 'tick':break
      case 'route':keys.push('route:'+(Array.isArray(input)?input[0]:input));break
      case 'buy':case 'story':case 'perk':case 'spot':
        keys.push(action+':'+input);break
      case 'move':keys.push(...input.map(i=>'cell:'+i));break
      case 'band':keys.push('band:'+input);break
      case 'setBoss':keys.push('rivals','setBoss:'+input);break
      case 'format':keys.push('formats','format:'+input);break
      case 'recast':keys.push('crew','seat:'+input[0],'recast:'+input[1],'close');break
      case 'craft':keys.push('bag',...input.map(i=>'item:'+i),'craft','close');break
      case 'equip':keys.push('bag','wear:'+input[1],'item:'+input[0],'equip','close');break
      case 'cue':cueAt.push(previous.fight.beat);break
      default:keys.push(action)
    }
    checks.push(record(previous,state,action,input).check)
    if(state.phase==='result'||state.phase==='end'){
      months.push({keys,cueAt,month:state.month,won:state.fight.won,score:state.score,
        rule:keys.at(-1)==='fight'?state.brawl?.name:undefined,
        beats:state.fight.beat,moment:checks.length-1-Math.max(1,state.fight.beat-2),
        take:state.mode==='studio'?state.wins+state.losses:0})
      keys=[]
      cueAt=[]
    }
    previous=state
  }
  check(previous.phase==='end','离线预计未结束')
  return {checks,months,last:previous}
}

async function controls(input){
  const keys=Array.isArray(input)?input:input.keys
  const root=document.querySelector('main'),sheet=document.querySelector('#sheet')
  const pause=()=>new Promise(resolve=>setTimeout(resolve,12))
  const waiting=async (fn,tag)=>{
    const start=performance.now()
    while(!fn()){
      if(performance.now()-start>20000)throw Error('等待 '+tag+' 超时 '+root.className+' '+(root.querySelector('.fixture')?.innerText||'')+' '+document.querySelector('#announce').textContent)
      await pause()
    }
  }
  const find=act=>Array.from((sheet.open?sheet:root).querySelectorAll('button[data-act]')).find(el=>el.dataset.act===act&&el.getBoundingClientRect().width>0)
  const click=async act=>{
    const el=find(act)
    if(!el||el.disabled)throw Error('不可操作 '+act+' '+root.className+' '+(sheet.open?sheet.innerText:root.innerText).slice(0,160))
    const scene=root.firstElementChild
    el.click()
    if(act==='close')await waiting(()=>!sheet.open,act)
    else if(['bag','rivals','formats','crew'].includes(act))await waiting(()=>sheet.open,act)
    else if(/^(setBoss|format):/.test(act))await waiting(()=>!sheet.open&&!scene.isConnected,act)
    else if(act!=='skipFight')await waiting(()=>!el.isConnected,act)
  }
  for(const act of keys){
    if(act==='skipFight'&&root.matches('.result,.end'))return
    if(act.startsWith('@beat')){
      // 2D 四倍速的一拍可能短于跨进程轮询间隔，在页面内看准这一拍就按下救场。
      const beat=Number(act.slice(5))
      await waiting(()=>{
        const atBeat=root.querySelector('.fixture[data-beat="'+beat+'"]')||
          root.querySelector('.fixture.liveBeat span')?.textContent.startsWith('第 '+beat+' 拍')
        return atBeat&&!!root.querySelector('[data-act=cue]:enabled')
      },act)
      continue
    }
    if(act.startsWith('route:')){
      const venues=Array.from(root.querySelectorAll('.venue'))
      if(venues.length!==3||venues.some(el=>el.offsetHeight<48||el.offsetHeight<el.parentElement.offsetHeight*.9))throw Error('行程插画被压缩')
    }
    await click(act)
    if(act==='fight'&&!input.normalSpeed){
      if(find('clarity')?.textContent==='聚焦')await click('clarity')
      while(find('speed')&&find('speed').textContent!=='4×')await click('speed')
    }
    if(document.documentElement.scrollWidth>innerWidth)throw Error(act+' 操作后横向溢出')
  }
}

export {check,localhost,read,plan,controls}

// 首次建场和完整回合可能超过 ego 单次 evaluate 的等待时间。把较长的等待放到页面外。
async function playMonth(page,month,live){
  const timeout=60000
  const fight=month.keys.at(-1)==='fight'
  await page.evaluate(controls,fight?month.keys.slice(0,-1):month.keys)
  if(fight){
    if(month.rule){
      const rule=await page.evaluate(()=>document.querySelector('main.plan .brawlNotice')?.innerText)
      check(rule?.includes(month.rule),'第 '+month.month+' 月赛制不符，应为 '+month.rule+'，页面显示 '+rule)
    }
    if(live)await page.waitForSelector('main.plan #arena[data-live=ready] .live-host canvas',{timeout})
    await page.evaluate(controls,['fight'])
    if(live)await page.waitForSelector('main.battle #arena[data-live=ready] .live-host canvas',{timeout})
    if(month.cueAt.length){
      await page.evaluate(controls,month.cueAt.flatMap(beat=>['@beat'+beat,'cue']))
      // 3D 播放时救场会先排队，等实际扣掉次数再跳过，避免把“本拍已按下”当成已结算。
      await page.waitForFunction(live=>!!document.querySelector('main.result,main.end')||
        ((!live||!!document.querySelector('#arena[data-live=ready] .live-host canvas'))&&
        document.querySelector('main [data-act=cue] small')?.textContent==='本场已用'),live,{timeout})
    }
    await page.evaluate(controls,['skipFight'])
  }
  await page.waitForSelector('main.result,main.end',{timeout})
  const title=month.take?('第 '+month.take+' 场'):('第 '+month.month+' 月')
  const {text,width}=await page.evaluate(()=>({text:document.querySelector('main').innerText,width:innerWidth}))
  if(!text.includes(title)||!month.take&&!text.includes(month.score+' 分')&&width>650)throw Error('结算不一致 '+title+' '+month.score+' '+text.slice(0,100))
}

// 可选 perkSlot 固定强化栏位，便于复查指定赛程；省略时保留原有自动策略。
export async function season(page,address,mode,leader=0,difficulty=0,talent='normal',perkSlot,boardView='auto',challenge=0,bonus={}){
  localhost(address)
  check(['auto','2d','3d'].includes(boardView),'未知棋盘视图')
  check(challenge===0||mode==='tour'&&Number.isInteger(challenge)&&challenge>0&&challenge<=20,'请选择生涯挑战第 1 至 20 层')
  await page.goto(address)
  await page.waitForSelector('[data-act="new"]')
  const studio=mode==='studio'
  const floors=challenge?['floors','floor:'+challenge,'applyFloor']:[]
  const picks=Object.entries(bonus).map(([kind,id])=>'bonus:'+kind+':'+id)
  const actions=mode==='daily'?[]:['new',...(studio?[]:['mode:'+mode])]
  if(mode==='daily'){
    await page.click('[data-act="daily"]')
    await page.waitForSelector('main [data-act^="leader:"]')
    const pool=await page.evaluate(()=>Array.from(document.querySelectorAll('main [data-act^="leader:"]'),
      el=>Number(el.dataset.act.split(':')[1])))
    check(new Set(pool).size===3,'今日队长名单不完整')
    if(!pool.includes(leader))leader=pool[0]
  }
  for(const action of [...actions,'leader:'+leader,...(mode==='daily'?[]:['difficulty:'+difficulty]),...floors,...picks,studio?'studio':'start']){
    if(action.startsWith('bonus:'))await page.waitForSelector('[data-act="'+action+'"]')
    await page.evaluate(a=>document.querySelector('[data-act="'+a+'"]').click(),action)
    if(action==='new')await page.waitForSelector('.casting')
  }
  await page.waitForSelector('.plan .arena')
  const {state,opening}=await read(page)
  assert.deepEqual(opening,picks.length?bonus:0,'开局收藏选择记录不一致')
  check(state.mode===mode&&state.leader===leader,'队长或模式不一致')
  check(state.challenge===challenge&&state.difficulty===(mode==='daily'?0:difficulty),'难度或挑战层不一致')
  const {months,checks,last}=plan(state,talent,perkSlot,opening)
  await page.reload()
  const resume='[data-act="resume:'+state.id+'"]'
  await page.waitForSelector(resume,{timeout:20000})
  await page.click(resume)
  await page.waitForSelector('.plan .arena')
  assert.deepEqual((await read(page,state.id)).state,state,'刷新续局后布阵不一致')
  const live=await page.evaluate(view=>{
    const in3D=()=>!!document.querySelector('#arena .live-host')
    if(view!=='auto'&&in3D()!==(view==='3d')){
      document.querySelector('.switchView')?.click()
      if(in3D()!==(view==='3d'))throw Error('未能切换棋盘到 '+view)
    }
    return in3D()
  },boardView)
  for(const month of months)await playMonth(page,month,live)
  await page.reload()
  await page.waitForSelector('[data-act="records"]')
  await page.click('[data-act="records"]')
  const play='[data-act="watch:'+state.id+'"]'
  await page.waitForSelector(play)
  await page.click(play)
  await page.waitForSelector('#scrub')
  await page.evaluate(()=>{
    const scrub=document.querySelector('#scrub')
    scrub.value=scrub.max
    scrub.dispatchEvent(new Event('change',{bubbles:true}))
  })
  await page.waitForSelector('main.end.watching')
  const view=await page.evaluate(()=>document.body.innerText)
  const tally=studio?last.wins+' 胜 '+last.losses+' 负':last.score+' 分'
  check(view.includes(last.reason)&&view.includes(tally),'复盘终局不同，预期 '+last.reason+' '+tally+'，实际 '+view.slice(0,140))
  const saved=await read(page,state.id)
  check(saved.checks.length===checks.length,'保存条数不同 '+saved.checks.length+' / '+checks.length)
  const incorrect=checks.findIndex((value,i)=>value!==saved.checks[i])
  check(incorrect===-1,'录像结果不一致，第 '+incorrect+' 步')
  assert.deepEqual(saved.state,JSON.parse(JSON.stringify(last)))
  const rules=months.map(m=>m.rule).filter(Boolean)
  if(mode==='brawl')check(rules.length===last.month&&new Set(rules).size===last.month,'每月应有一条不同的赛制')
  return {mode,leader,challenge,resumed:state.seq,view:live?'3d':'2d',...(studio?{takes:last.wins+last.losses}:{months:last.month}),...(rules.length?{rules}:{}),outcome:last.reason,score:last.score,steps:checks.length,seed:state.initial}
}

// 使用 ego lite 模拟手指从招募卡的头像起拖。子元素的隐式捕获交给按钮时不能误判为取消。
export async function touchPlacement(page,address){
  localhost(address)
  await page.goto(address)
  await page.waitForSelector('[data-act="new"]')
  for(const key of ['new','mode:rush','leader:0','start']){
    await page.evaluate(key=>document.querySelector('[data-act="'+key+'"]').click(),key)
    if(key==='new')await page.waitForSelector('.casting')
  }
  await page.waitForSelector('.plan .arena')
  const finger=async (type,x,y)=>page.cdp('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y,id:0,force:.8}]})
  const xy=p=>page.evaluate(p=>{
    const element=document.querySelector(typeof p==='string'?p:'[data-pos="'+p+'"]')
    const box=element.getBoundingClientRect()
    return [Math.round(box.x+box.width/2),Math.round(box.y+box.height/2)]
  },p)
  const drag=async (from,to,expected,cancel=false)=>{
    const [x,y]=await xy(from),[tx,ty]=await xy(to)
    await finger('touchStart',x,y)
    for(let j=1;j<=6;j++)await finger('touchMove',Math.round(x+(tx-x)*j/6),Math.round(y+(ty-y)*j/6))
    await page.waitForSelector('.dropMessage',{timeout:2800})
    const text=await page.evaluate(()=>document.querySelector('.dropMessage').textContent)
    await finger(cancel?'touchCancel':'touchEnd')
    assert.match(text,expected)
    await page.waitForFunction(()=>!document.querySelector('.dropMessage,.placing,.projectLinks'),undefined,{timeout:2000})
  }
  const placed=p=>page.waitForFunction(p=>document.querySelector('[data-pos="'+p+'"]').classList.contains('taken'),p,{timeout:2500})
  const mustHave=async(gold,n)=>assert.deepEqual(await page.evaluate(()=>[
    Number(document.querySelector('.cash').textContent),document.querySelectorAll('#arena .own.taken').length]),[gold,n])
  const offer='[data-act="buy:0"] .face'
  await page.cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})
  try{
    await drag(17,18,/第 4 拍 · 鹅来运转/)
    await placed(18)
    await drag(offer,9,/篮球练习生/,true)
    await mustHave(10,2)
    await drag(offer,9,/篮球练习生/)
    await placed(9)
    await mustHave(9,3)
    // 首个补位使用的是队长同款，再来一张会触发升星。选择不触发合成的招募卡测试满员拒绝。
    const other=await page.evaluate(()=>Array.from(document.querySelectorAll('.purchase')).find(el=>!el.innerText.includes('篮球练习生'))?.dataset.act)
    if(other){
      await drag('[data-act="'+other+'"] .face',8,/上场人数已满/)
      await mustHave(9,3)
    }
    await drag(9,48,/候场/)
    await placed(48)
    await mustHave(9,2)
    await drag(48,9,/篮球练习生/)
    await placed(9)
    await mustHave(9,3)
    const {state}=await read(page)
    assert.equal(state.seq,5)
    return {touch:true,steps:state.seq+1,hasFullTest:!!other}
  }finally{
    await page.cdp('Emulation.setTouchEmulationEnabled',{enabled:false})
  }
}
