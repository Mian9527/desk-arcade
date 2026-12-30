import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createArchive} from '../archive.mjs'

// 在 Node 中只替代页面设备，事件走游戏入口，读回本机录像检查开局。
async function launch(t,search='',online){
  const data=new Map()
  const storage={get length(){return data.size},key:i=>[...data.keys()][i],
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
  const main=Object.assign(new EventTarget(),{querySelector:()=>null,querySelectorAll:()=>[]})
  const sheet={close(){this.open=false}},toast={classList:{add(){},remove(){}}}
  const element=()=>Object.assign(new EventTarget(),{
    nodes:new Map(),value:'',classList:{remove(){}},replaceChildren(){this.innerHTML=''},
    querySelector(key){
      if(!this.nodes.has(key))this.nodes.set(key,element())
      return this.nodes.get(key)
    },
    showModal(){this.open=true},close(){this.open=false},remove(){this.removed=true},
    hidePopover(){},reset(){},focus(){},matches:()=>false
  })
  const guide=element(),roomHelp={}
  const document=Object.assign(new EventTarget(),{
    createElement:element,body:{append(node){this.last=node}},
    documentElement:{dataset:{online},hasAttribute:k=>k==='data-online'&&!!online},
    querySelector:key=>({main,'#sheet':sheet,'#guide':guide,'#room-guide':roomHelp,'#announce':toast})[key]})
  const location=new URL((online?'https://example.org/':'file:///practice.html')+'?sandbox=entry'+search)
  const history={replaceState(state,title,url){location.href=url.href}}
  const globals={document,localStorage:storage,location,history,
    window:Object.assign(new EventTarget(),{scrollTo(){}}),matchMedia:()=>({matches:false}),cancelAnimationFrame(){}}
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  if(online==='./online.mjs')await import('../online.mjs')
  await import('../game.mjs?entry='+encodeURIComponent(t.name))
  await settle()
  async function click(act,room=false){
    const button={dataset:room?{net:act}:{act},focus(){},closest:key=>key===(room?'[data-net]':'button[data-act]')?button:null}
    const event=new Event('click')
    Object.defineProperty(event,'target',{value:button})
    ;(room?document.body.last:document).dispatchEvent(event)
    await settle()
  }
  return {main,click,toast,guide,roomHelp,archive:createArchive('-test-entry',storage,async()=>null)}
}

test('四位邀请打开加入页，联机帮助与单机操作隔离，返回菜单可重新进入',async t=>{
  const {main,click,guide,roomHelp,archive}=await launch(t,'&room=0091','./online.mjs')
  const root=document.body.last
  assert.ok(main.inert)
  assert.match(root.querySelector('dialog').innerHTML,/name="room"[^>]*value="0091"/)
  await click('cancel',true)
  assert.equal(location.search,'?sandbox=entry')
  await click('help',true)
  assert.ok(guide.open&&!roomHelp.hidden)
  guide.close()
  await click('start')
  assert.deepEqual(await archive.summaries(),[])
  await click('back',true)
  assert.ok(!main.inert&&root.removed)
  await click('guide')
  assert.ok(guide.open&&roomHelp.hidden)
  guide.close()
  await click('online')
  assert.ok(main.inert&&document.body.last!==root)
  await click('back',true)
  await click('new')
  assert.ok(main.innerHTML.includes('data-act="mode:brawl"'))
})

test('联机模块不可用时能从邀请页回到单机，保留新局和录像厅入口',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {main,toast,click}=await launch(t,'&room=0091','./missing-online-module.mjs')
  assert.match(toast.textContent||'',/联机/)
  assert.ok(!main.inert)
  assert.ok(main.innerHTML.includes('data-act="records"'))
  await click('new')
  assert.ok(main.innerHTML.includes('data-act="mode:brawl"'))
})

test('局内玩法能查到大乱斗的抽取、反制和胜负规则',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const rules=html.match(/<h3>随机大乱斗<\/h3>([\s\S]*?)<h3>/)?.[1]
  assert.ok(rules)
  for(const clue of ['不重复','第 5 拍','锁','大考','获胜'])assert.ok(rules.includes(clue),clue)
})

test('联机玩法说明保留断线时限、回座方式和两种赛制，离线默认隐藏',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const rules=html.match(/<div id="room-guide" hidden>([\s\S]*?)<\/div>/)?.[1]
  assert.ok(rules)
  for(const clue of ['双人合作','全民制作人','30 秒','标签页','90 秒','整局复盘'])assert.ok(rules.includes(clue),clue)
})

test('离线版忽略邀请，大乱斗可切难度，录像选人页保留首月规则，续局不另开',async t=>{
  const {main,click,archive}=await launch(t,'&room=1234')
  assert.ok(!main.innerHTML.includes('data-act="online"'))
  await click('new')
  assert.ok(main.innerHTML.includes('data-act="mode:brawl"'))
  await click('mode:brawl')
  await click('difficulty:1')
  await click('start')
  const [row]=await archive.summaries()
  assert.equal(row.mode,'brawl')
  assert.equal(row.difficulty,1)
  const {frames}=await archive.read(row.id)
  const rule=frames[1].brawl.name
  assert.ok(main.innerHTML.includes(rule),rule)
  await click('records')
  await click('watch:'+row.id)
  assert.ok(main.innerHTML.includes(rule),rule)
  await click('records')
  await click('resume:'+row.id)
  assert.ok(main.innerHTML.includes(rule),rule)
  assert.deepEqual(await archive.summaries(),[row])
})
