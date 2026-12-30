// 后台 ego lite。使用本任务 p1 和独立 sandbox。8 人时保留四个界面，另四席只走公开协议。
// net10(task,address,count,{stop:'waiting'}) → continueNet(task,labels) → closeNet(task,labels)
import assert from 'node:assert/strict'
import {networkInterfaces} from 'node:os'

const net=k=>'[data-net="'+k+'"]'
const act=k=>'.netGame [data-act="'+k+'"]'
const wait=(page,selector)=>page.waitForSelector(selector,{timeout:15000})
const click=async(page,selector)=>{
  await wait(page,selector)
  await page.snapshot()
  await page.click(selector)
}

function local(address){
  const url=new URL(address)
  assert.ok(url.protocol==='http:'&&url.port==='18039'&&
    Object.values(networkInterfaces()).flat().some(a=>!a.internal&&a.address===url.hostname),'只在本机局域网开发服务测试')
  assert.match(url.searchParams.get('sandbox')||'',/^qa-[a-z0-9-]{1,36}$/)
  assert.ok(!url.searchParams.has('room'))
  return url
}
async function checked(task,labels){
  assert.equal(labels[0],'p1')
  const pages=labels.map(label=>task.page(label))
  for(const page of pages){
    const url=new URL(await page.url())
    url.searchParams.delete('room')
    local(url.href)
  }
  return pages
}

// 四个普通 WebSocket 分别排队行动。只读各自座位可见信息，凭据消息不处理、不打印。
async function extras(host,room){
  await host.evaluate(code=>{
    for(let i=4;i<8;i++){
      const socket=new WebSocket('ws://'+location.host+'/practice/play','arcade.v3')
      const send=data=>socket.send(JSON.stringify({room:code,...data}))
      socket.onopen=()=>send({type:'join',name:'外卡'+(i+1),avatar:i})
      let current
      function play(){
        const {seat,phase,round,id,version,match,players,paused}=current
        if(paused||!match)return
        const mine=match.players.find(p=>p.seat===seat)
        let action
        if(phase==='prepare'&&!mine.rank&&!mine.ready){
          if(match.players.some(p=>p.seat<seat&&!p.rank&&!p.ready))return
          const t=match.team
          const occupied=new Set(t?.squad.map(u=>u.pos))
          const pos=[3,11,35,43,9,33].find(p=>!occupied.has(p))
          action=!t?{type:'captain',id:i}:t.shop[0]!=null&&pos!=null&&t.gold>=5?
            {type:'deploy',input:[0,pos]}:{type:'ready'}
        }else if(phase==='fight'&&!mine.rank&&!players.find(p=>p.seat===seat).skip){
          if(players.some(p=>p.seat<seat&&!p.skip&&!match.players.find(x=>x.seat===p.seat)?.rank))return
          action={type:'skip'}
        }
        if(action){
          send({type:'action',version,phase,round,id,action})
        }
      }
      socket.onmessage=({data})=>{
        const m=JSON.parse(data)
        if(m.type==='state'){
          current=m
          if(m.phase==='done'){send({type:'leave'});return}
          play()
        }else if(m.type==='left')socket.close()
      }
    }
  },room)
}

async function join(page,name,code){
  await wait(page,'dialog[open] [name=nickname]')
  await page.snapshot()
  assert.equal(await page.evaluate(()=>document.querySelector('dialog [name=room]').value),code)
  await page.fill('dialog [name=nickname]',name)
  await page.click(net('join'))
  await wait(page,'.netWaiting')
}

export async function net10(task,address,count,options={}){
  const url=local(address)
  assert.ok([2,4,8].includes(count))
  const base=url.searchParams.get('sandbox')
  const pages=[task.page('p1')]
  assert.equal((await task.tabs()).length,1,'请先结束上局测试页，保留 p1')
  while(pages.length<Math.min(4,count))pages.push(await task.newPage())
  const labels=pages.map(p=>p.label)
  const {width=1920,height=1080,kick=false}=options
  await Promise.all(pages.map(p=>p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})))
  const [host]=pages
  url.searchParams.set('sandbox',base+'-1')
  await host.goto(url.href)
  await click(host,'[data-act=online]')
  await click(host,net(count===2?'coop':'producer'))
  await host.fill('.netStage [name=nickname]','主场一号')
  await click(host,net('create'))
  await wait(host,'[data-room]')
  const code=await host.evaluate(()=>document.querySelector('[data-room]').textContent)
  assert.match(code,/^\d{4}$/)
  url.searchParams.set('room',code)
  for(let i=1;i<pages.length;i++){
    url.searchParams.set('sandbox',base+'-'+(i+1))
    const guest=pages[i]
    await guest.goto(url.href)
    await join(guest,'客场'+(i+1),code)
    if(kick&&i===1){
      await click(host,net('kick')+'[data-seat="2"]')
      await click(host,net('confirm'))
      await wait(guest,net('showJoin'))
      await guest.goto(url.href)
      await join(guest,'回场二号',code)
    }
  }
  if(count===8)await extras(host,code)
  await host.waitForFunction(n=>document.querySelectorAll('.netWaiting article:not(.netEmpty)').length===n,count,{timeout:15000})
  return continueNet(task,labels,options)
}

async function phase(page){
  await wait(page,'.netGame[data-phase],.netWaiting')
  return page.evaluate(()=>{
    const game=document.querySelector('.netGame')
    return {phase:game?.dataset.phase||'waiting',round:Number(game?.dataset.round||0),
      replay:!!document.querySelector('[data-net=live]'),overflow:document.documentElement.scrollWidth>innerWidth}
  })
}

// 依次按席操作，等权威状态回到界面才交给下一席，避免使用其他人的旧版本。
async function prepare(page,index,count,round,hold){
  const selector='.netGame[data-phase=prepare][data-round="'+round+'"]'
  await wait(page,selector)
  await page.snapshot()
  return page.evaluate(async({index,count,selector,hold})=>{
    const game=()=>document.querySelector(selector)
    const ui=k=>game()?.querySelector('[data-act="'+k+'"]')
    const press=k=>{
      const item=ui(k)
      if(!item||item.disabled)throw Error('无法操作 '+k)
      item.click()
    }
    function until(check,label){
      if(check())return
      return new Promise((resolve,reject)=>{
        const observer=new MutationObserver(()=>{
          if(check()){observer.disconnect();clearTimeout(timer);resolve()}
        })
        const timer=setTimeout(()=>{
          observer.disconnect()
          reject(Error(label+' '+(document.querySelector('.netNote')?.textContent||'未更新')))
        },6000)
        observer.observe(document.querySelector('.netLobby'),{subtree:true,childList:true,attributes:true})
      })
    }
    const state=game()?.dataset
    if(!state||state.ready==='true'||state.rank)return
    if(ui('captain:'+index)){
      press('captain:'+index)
      await until(()=>ui('ready'),'选择队长')
    }
    const cells=count===2?(index?[35,43,26,42]:[3,2,10,18]):[3,11,35,43,9,33,1,41]
    const taken=pos=>ui('cell:'+pos)?.classList.contains('taken')
    const bench=()=>[48,49,50,51,52,53,54,55].find(taken)
    const cap=count===2?4:8
    const starters=()=>[...game().querySelectorAll('.cell.own.taken:not(.reserve):not(.partner)')].length
    if(starters()<cap&&bench()==null&&ui('buy:0')&&!ui('buy:0').disabled){
      press('buy:0')
      await until(()=>!ui('buy:0'),'招募')
    }
    if(starters()<cap&&bench()!=null){
      const pos=cells.find(n=>!taken(n))
      if(pos!=null){
        press('cell:'+bench())
        press('cell:'+pos)
        await until(()=>taken(pos),'上场')
      }
    }
    const size=starters()
    if(!size)throw Error('没有队员上场')
    if(hold)return size
    press('ready')
    await until(()=>!game()||game().dataset.ready==='true','就绪')
    return size
  },{index,count,selector,hold})
}

async function skip(page,round){
  await page.snapshot()
  const selector='.netGame[data-phase=fight][data-round="'+round+'"]'
  await page.waitForFunction(r=>{
    const game=document.querySelector('.netGame')
    return game&&(Number(game.dataset.round)>=r||game.dataset.phase==='done')&&
      !(game.dataset.phase==='prepare'&&Number(game.dataset.round)===r)
  },round,{timeout:10000})
  await page.evaluate(sel=>{
    const vote=()=>document.querySelector(sel+' [data-act=skip]')
    if(!vote()||vote().disabled||document.querySelector(sel)?.dataset.rank)return
    return new Promise((resolve,reject)=>{
      const observer=new MutationObserver(events=>{
        if(!vote()||vote().disabled){observer.disconnect();clearTimeout(timer);resolve()}
        else if(events.some(e=>e.target.matches?.('.netNote')&&e.target.textContent.includes('房间已更新')))vote().click()
      })
      const timer=setTimeout(()=>{observer.disconnect();reject(Error('跳过未确认'))},7000)
      observer.observe(document.querySelector('.netLobby'),{subtree:true,childList:true,attributes:true})
      vote().click()
    })
  },selector)
}

async function replay(page){
  await click(page,net('replay'))
  await wait(page,net('first')+':disabled')
  const range='input[aria-label="录像进度"]'
  const steps=await page.evaluate(s=>Number(document.querySelector(s).max)+1,range)
  assert.ok(steps>2)
  await click(page,net('next'))
  await wait(page,range+'[value="1"]')
  await click(page,net('previous'))
  await wait(page,range+'[value="0"]')
  await click(page,net('end'))
  await wait(page,net('end')+':disabled')
  assert.equal((await phase(page)).phase,'done')
  await click(page,net('live'))
  await wait(page,net('replay'))
  return steps
}

export async function continueNet(task,labels,{stop='replay',reconnect=false}={}){
  const pages=await checked(task,labels)
  const [host]=pages,guest=pages.at(-1),rounds=[]
  let state=await phase(host)
  const summary=async()=>({labels,rounds,pages:await Promise.all(pages.map(phase))})
  if(state.phase==='waiting'){
    if(stop==='waiting')return summary()
    await click(host,net('start'))
    await Promise.all(pages.map(p=>wait(p,act('captain:0'))))
    state=await phase(host)
  }
  if(state.replay){
    await click(host,net('live'))
    state=await phase(host)
  }
  if(reconnect){
    const before=await phase(guest)
    await guest.reload()
    const resumed=await phase(guest)
    assert.equal(resumed.round,before.round)
    assert.equal(resumed.phase,before.phase)
    await host.waitForFunction(()=>!document.querySelector('.netLobby nav')?.textContent.includes('等待重连'))
  }
  for(let n=0;n<30;n++){
    const {phase:stage,round}=state
    if(stage==='done')break
    if(stage==='prepare'){
      const lineup=[]
      for(const [i,page] of pages.entries())lineup.push(await prepare(page,i,pages.length,round,stop==='prepare'))
      rounds.push({round,lineup})
      if(stop==='prepare')return summary()
      await wait(host,'.netGame[data-phase=fight],.netGame[data-phase=done]')
      state=await phase(host)
    }
    if(state.phase==='fight'){
      if(stop==='fight')return summary()
      for(const page of pages)await skip(page,state.round)
      await host.waitForFunction(r=>{
        const g=document.querySelector('.netGame')
        return g&&(g.dataset.phase!=='fight'||Number(g.dataset.round)!==r)
      },state.round,{timeout:45000})
    }
    state=await phase(host)
  }
  assert.equal(state.phase,'done')
  await Promise.all(pages.map(p=>wait(p,net('replay'))))
  if(stop==='done')return summary()
  const steps=[]
  for(const page of pages)steps.push(await replay(page))
  assert.equal(new Set(steps).size,1)
  return {...await summary(),steps}
}

export async function closeNet(task,labels){
  const pages=await checked(task,labels)
  for(const page of pages.toReversed()){
    if(await page.evaluate(()=>!!document.querySelector('[data-net=live]')))await click(page,net('live'))
    if(await page.evaluate(()=>!!document.querySelector('[data-net=leave]'))){
      await click(page,net('leave'))
      await click(page,net('confirm'))
      await wait(page,net('showJoin'))
    }
    if(page!==pages[0])await page.close()
  }
}
