import test from 'node:test'
import assert from 'node:assert/strict'
import {connectLive} from '../live/connect.mjs'
import {createPlayer} from '../live/play.mjs'
import {heroes,leaders,cues} from '../roster.mjs'
import {duets} from '../duets.mjs'

// 复用正式的播放时钟和战斗分镜，仅替代 Node 没有的 DOM、图形设备与扬声器。
async function setup(t,{reduced=false,prepare=async()=>{}}={}){
  t.mock.timers.enable({apis:['setTimeout']})
  const frames=new Map(),renders=[],sounds=[]
  let now=0,id=0,dialog
  const sheet={open:false,querySelector:()=>dialog}
  function showSheet(title,html){
    if(dialog)dialog.isConnected=false
    sheet.open=true
    const host={dataset:{},clientWidth:810,clientHeight:530,replaceChildren(court){this.court=court}}
    const flat={getBoundingClientRect:()=>({width:0}),querySelector:()=>null}
    dialog={title,html,host,isConnected:true,
      flat,
      addEventListener(type,fn){if(type==='click')this.click=act=>fn({
        target:{closest:()=>({dataset:{act},setAttribute(){}})},stopPropagation(){}
      })},
      querySelector(key){return key==='.sampleStage'?host:key==='.sampleArena'?flat:{}}
    }
  }
  const env={performance:{now:()=>now},
    document:Object.assign(new EventTarget(),{hidden:false,
      createElement:()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})}),
    matchMedia:()=>Object.assign(new EventTarget(),{matches:reduced}),
    requestAnimationFrame(fn){frames.set(++id,fn);return id},
    cancelAnimationFrame(n){frames.delete(n)},
    setTimeout,clearTimeout,ResizeObserver:class{observe(){}disconnect(){}}
  }
  const arena={resize(){},prepare,draw(ctx){renders.push(ctx);return []},cancel(){},dispose(){}}
  const live=connectLive({
    load:async()=>({createLiveView:opts=>createPlayer(()=>arena,()=>({update(){},dispose(){}}),opts,env)}),
    sound:(...args)=>sounds.push(args),
    onProject:()=>assert.fail('试招不能给正式棋盘重新定位'),
    onError:()=>assert.fail('试招不能改动正式对局的视图')
  },env)
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  async function advance(ms){
    now+=ms
    t.mock.timers.tick(ms)
    for(const [n,fn] of [...frames])if(frames.delete(n))fn(now)
    await settle()
  }
  let close
  t.after(()=>close?.())
  for(const key of ['matchMedia','document','cancelAnimationFrame','performance']){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value:env[key]})
    t.after(()=>prev?Object.defineProperty(globalThis,key,prev):delete globalThis[key])
  }
  const {preview,stopPreview}=await import('../preview.mjs')
  close=stopPreview
  async function play(id,kind='skill',pairId=null,view='3d',mute=false,prefs){
    preview(sheet,showSheet,id,kind,pairId,mute,view,live,prefs)
    await settle()
  }
  return {play,sheet,dialog:()=>dialog,advance,frames,renders,sounds,settle,close:stopPreview}
}

import {emperorFrame} from '../live/emperor-sprites.mjs'
test('鸡皇六招分别走完八帧后回到待机',async()=>{
  const {sample}=await import('../showcase.mjs')
  const {createLiveScore}=await import('../live/score.mjs')
  for(const [kind,id,name] of [['attack',null,'attack'],['skill',null,'skill'],['cue',null,'cue'],['duet',1,'penalty'],['duet',9,'hatch'],['duet',25,'corn']]){
    const {before,after}=sample(1,kind,id)
    const a=createLiveScore(before,after).beats[0].actions[0]
    const frames=new Set()
    for(let t=a.start;t<a.finish;t+=.01){
      const [move,index]=emperorFrame(a,t)
      assert.equal(move,name)
      frames.add(index)
    }
    assert.equal(frames.size,8)
    if(kind==='attack'){
      for(const [progress,empty] of [[.25,false],[.27,true],[.6,true],[.92,true],[.94,false]]){
        const t=progress<=.6?a.start+(a.impact-a.start)*progress/.6:a.impact+(a.finish-a.impact)*(progress-.6)/.4
        assert.equal(emperorFrame(a,t)[2],empty)
      }
    }
    assert.equal(emperorFrame(a,a.finish)[0],'idle')
  }
})

test('赛博主唱连播五招，手动选合拍退出连播',async t=>{
  const {play,dialog,settle,advance}=await setup(t)
  await play(2,'skill')
  dialog().click('allSample')
  await settle()
  for(const action of ['tryAttack','trySkill','tryCue','tryDuo:2','tryDuo:10']){
    assert.match(dialog().html,new RegExp(action+'"[^>]+aria-pressed="true"'))
    assert.match(dialog().html,/停止连播/)
    await advance(200)
    await advance(15000)
    await advance(10)
  }
  assert.match(dialog().html,/tryAttack"[^>]+aria-pressed="true"/)
  dialog().click('tryDuo:2')
  await settle()
  assert.match(dialog().html,/全部连播/)
})

test('篮球练习生全部连播按顺序展示七招，循环回到普攻，手动选招退出连播',async t=>{
  const {play,dialog,settle,advance}=await setup(t)
  await play(0,'skill')
  dialog().click('allSample')
  await settle()
  for(const action of ['tryAttack','trySkill','tryCue','tryDuo:0','tryDuo:9','tryDuo:10','tryDuo:11']){
    assert.match(dialog().html,new RegExp(action+'"[^>]+aria-pressed="true"'))
    assert.match(dialog().html,/停止连播/)
    await advance(200)
    await advance(15000)
    await advance(10)
  }
  assert.match(dialog().html,/tryAttack"[^>]+aria-pressed="true"/)
  dialog().click('tryDuo:10')
  await settle()
  assert.match(dialog().html,/全部连播/)
})

test('篮球练习生沿用原有偏好与正式对手，切招和重播保留身份',async t=>{
  const {play,dialog,settle,close,renders}=await setup(t)
  const {previewPreferences}=await import('../preview.mjs')
  const prefs=previewPreferences('-rookie',{})
  await play(0,'attack',null,'3d',true,prefs)
  assert.equal(dialog().title,'篮球练习生 · 试招')
  assert.match(dialog().html,/tryAttack"[^>]+aria-pressed="true"/)
  for(const action of ['speedSample','trySkill','replaySample']){
    dialog().click(action)
    await settle()
    const units=[...renders.at(-1).units.values()]
    assert.equal(units.filter(u=>!u.side&&u.id===0).length,1)
    assert.ok(units.some(u=>u.side===1))
  }
  assert.match(dialog().html,/trySkill"[^>]+aria-pressed="true"/)
  assert.equal(prefs.read(0).kind,'skill')
  for(const [action,name] of [['tryCue',cues[0][0]],...duets.filter(d=>d.a===0||d.b===0).map(d=>['tryDuo:'+d.id,d.name])]){
    assert.ok(dialog().html.includes('data-act="'+action+'"'))
    dialog().click(action)
    await settle()
    const {kind,pairId}=prefs.read(0)
    assert.equal(kind,action==='tryCue'?'cue':'duet')
    assert.equal(pairId,action==='tryCue'?null:Number(action.split(':')[1]))
    assert.equal(renders.at(-1).focus.fx[0].text,name)
    assert.ok([...renders.at(-1).units.values()].some(u=>!u.side&&u.id===0&&!u.spriteRookie))
  }
  assert.equal(prefs.read(0).rate,1.5)
  close()
})

test('试招按角色记住倍速、循环、星级和合拍，指定入口优先，刷新仍可还原',async t=>{
  const {play,dialog,settle,close}=await setup(t)
  const {previewPreferences}=await import('../preview.mjs')
  const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  const open=(id,kind=null,pair=null)=>play(id,kind,pair,'3d',true,previewPreferences('-test',store))
  const click=async action=>{dialog().click(action);await settle()}
  await open(0)
  for(const action of ['speedSample','loopSample','starSample','tryDuo:9'])await click(action)
  close()
  await open(1)
  assert.match(dialog().html,/speedSample.*>1×</)
  assert.match(dialog().html,/starSample.*>1 星</)
  await click('tryCue')
  await click('prevAttack')
  assert.match(dialog().html,/speedSample.*>1\.5×</)
  assert.match(dialog().html,/starSample.*>2 星</)
  assert.match(dialog().html,/loopSample"[^>]+aria-pressed="false"/)
  await open(0,'attack')
  assert.match(dialog().html,/tryAttack"[^>]+aria-pressed="true"/)
  await open(0,'duet',0)
  assert.match(dialog().html,/tryDuo:0"[^>]+aria-pressed="true"/)
  await open(0)
  assert.match(dialog().html,/tryDuo:9"[^>]+aria-pressed="true"/)
  await open(1)
  assert.match(dialog().html,/tryCue"[^>]+aria-pressed="true"/)
  assert.equal(previewPreferences('-other',store).read(0).rate,1)
})

test('试招忽略损坏或不属于本角色的设置，存储被禁时保留本页选择',async t=>{
  await setup(t)
  const {previewPreferences}=await import('../preview.mjs')
  const prefs=previewPreferences('',{
    getItem:key=>key.endsWith(':1')?'{':'{"kind":"duet","pairId":1,"star":7,"rate":0,"loop":"no"}',
    setItem(){throw Error('禁止存储')}
  })
  for(const id of [0,1])assert.deepEqual(prefs.read(id),{kind:'skill',pairId:null,star:1,rate:1,loop:true})
  prefs.save(0,{loop:false})
  assert.equal(prefs.read(0).loop,false)
  assert.equal(prefs.read(1).loop,true)
})

test('试招在独立三维球场演出第一招蓄力爆扣，音效随落筐发出',async t=>{
  const {play,dialog,advance,renders,sounds}=await setup(t)
  await play(0)
  assert.match(dialog().html,/只因引力/)
  assert.equal(dialog().host.dataset.live,'ready')
  assert.equal(renders[0].focus.dunk,true)
  await advance(200)
  await advance(650)
  assert.ok(renders.at(-1).focus.dunk)
  assert.ok(!sounds.some(([key])=>key==='ball'))
  await advance(1200)
  assert.equal(sounds.filter(([key,,clip])=>key==='ball'&&clip==='basket').length,1)
})

test('练习生试招切星保留七种动作、重播与搭档入口，不影响其他队员',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(0)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:0','tryDuo:9','tryDuo:10','tryDuo:11','replaySample']){
      dialog().click(key)
      await settle()
      const u=[...renders.at(-1).units.values()].find(v=>v.id===0&&!v.side)
      assert.equal(u.star,star,key)
      assert.match(dialog().html,new RegExp(star+' 星'))
    }
  }
  await play(1,'duet',9)
  assert.match(dialog().html,/starSample/)
  await play(12)
  assert.doesNotMatch(dialog().html,/starSample/)
})

test('大鹅中锋切星保留横肘、啄击与两组合拍，篮球练习生同步，退退壶保持原样',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  const check=(id,star)=>assert.equal([...renders.at(-1).units.values()].find(u=>u.id===id&&!u.side).star,star)
  await play(11)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryDuo:0','tryDuo:29','replaySample']){
      dialog().click(key)
      await settle()
      check(11,star)
      if(key==='tryDuo:0')check(0,star)
      if(key==='tryDuo:29')check(40,2)
    }
  }
  for(const [id,pair] of [[0,0],[40,29]]){
    await play(id,'duet',pair)
    assert.match(dialog().html,id===0?/切换合拍双方星级/:/切换大鹅中锋星级/)
    for(const star of [2,3]){
      dialog().click('starSample')
      await settle()
      check(11,star)
      check(id,id===0?star:2)
    }
  }
})

test('蛋壳仔切星覆盖头槌、炸弹与先有鸡，孵化的小鸡保持原样',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(10)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryDuo:14','replaySample']){
      dialog().click(key)
      await settle()
      const units=renders.at(-1).frame.after.units.filter(u=>!u.side)
      assert.equal(units.find(u=>u.id===10&&!u.summon).star,star,key)
      if(key==='tryDuo:14')assert.equal(units.find(u=>u.id===9).star,star)
      if(key==='trySkill'){
        const young=units.filter(u=>u.chick)
        assert.ok(young.length)
        for(const chick of young)assert.equal(chick.star,1)
      }
    }
  }
})

test('黑哨鸡切星覆盖红牌、合盾和三组合拍，双向进入时只升级已接入的队员',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(9)
  const check=(id,star)=>assert.equal([...renders.at(-1).units.values()].find(u=>u.id===id&&!u.side).star,star)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryDuo:1','tryDuo:5','tryDuo:14','replaySample']){
      dialog().click(key)
      await settle()
      check(9,star)
      if(key==='tryDuo:1')check(1,star)
      if(key==='tryDuo:5')check(5,star)
      if(key==='tryDuo:14')check(10,star)
    }
  }
  for(const [mate,pair] of [[1,1],[5,5],[10,14]]){
    await play(mate,'duet',pair)
    assert.match(dialog().html,/切换合拍双方星级/)
    for(const star of [2,3]){
      dialog().click('starSample')
      await settle()
      check(9,star)
      check(mate,star)
    }
  }
})

test('橙龙切星保留特技拳、金龙、爆破及三组合拍，搭档保持原星级',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(8)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:8','tryDuo:34','tryDuo:35','replaySample']){
      dialog().click(key)
      await settle()
      const team=[...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
      assert.equal(team.find(u=>u.id===8).star,star,key)
      for(const u of team)if(u.id!==8)assert.equal(u.star,2,key)
      assert.match(dialog().html,/切换橙龙星级/)
    }
  }
})

test('马抱锅切星后保留拳法、五连鞭、接化发和三组合拍',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(3)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:3','tryDuo:11','tryDuo:36','replaySample']){
      dialog().click(key)
      await settle()
      const team=[...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
      assert.equal(team.find(u=>u.id===3).star,star,key)
      if(key==='tryDuo:11')assert.equal(team.find(u=>u.id===0).star,star)
    }
  }
  await play(12,'duet',36)
  assert.match(dialog().html,/切换马抱锅星级/)
})

test('瓜保熟切星覆盖吐籽、砸瓜、滚瓜和两组合拍',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(6)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:6','tryDuo:12','replaySample']){
      dialog().click(key)
      await settle()
      const team=[...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
      assert.equal(team.find(u=>u.id===6).star,star,key)
      if(key.startsWith('tryDuo'))assert.equal(team.find(u=>u.id===(key==='tryDuo:6'?5:4)).star,star)
    }
  }
})

test('歌瓶切星保留普攻、配音、倒带和四组合拍',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(5)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:3','tryDuo:5','tryDuo:6','tryDuo:13','replaySample']){
      dialog().click(key)
      await settle()
      const team=[...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
      assert.equal(team.find(u=>u.id===5).star,star,key)
      if(key==='tryDuo:3')assert.equal(team.find(u=>u.id===3).star,star)
    }
  }
  await play(6,'duet',6)
  assert.match(dialog().html,/切换合拍双方星级/)
})

test('雷菌切星后保留飞来一机、ARE U OK、送手环和两组合拍',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(4)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:4','tryDuo:12','replaySample']){
      dialog().click(key)
      await settle()
      const team=[...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
      assert.equal(team.find(u=>u.id===4).star,star,key)
    }
  }
  await play(28,'duet',4)
  assert.match(dialog().html,/切换雷菌星级/)
  await play(6,'duet',12)
  assert.match(dialog().html,/切换合拍双方星级/)
})

test('主唱试招切星覆盖高音、全麦、返场和两组合拍',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(2)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:2','tryDuo:10','replaySample']){
      dialog().click(key)
      await settle()
      const team=[...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
      assert.equal(team.find(u=>u.id===2).star,star,key)
      if(key==='tryDuo:10')assert.equal(team.find(u=>u.id===0).star,star)
    }
  }
})

test('鸡皇试招切星覆盖金蛋、御鸡、救场和三组合拍，共同试招同步换装',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(1)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:1','tryDuo:9','tryDuo:25','replaySample']){
      dialog().click(key)
      await settle()
      const units=[...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
      assert.equal(units.find(u=>u.id===1).star,star,key)
      if(key==='tryDuo:9')assert.equal(units.find(u=>u.id===0).star,star)
      assert.match(dialog().html,new RegExp(star+' 星'))
    }
  }
  await play(36,'duet',25)
  dialog().click('starSample')
  await settle()
  assert.match(dialog().html,/切换鸡皇星级/)
})

for (const [title, id, manual, ...pairs] of [
  ['瓜保熟', 6, 6, 6, 12],
  ['藤歌儿', 7, 7, 7, 13],
  ['橙龙', 8, 34, 8, 34, 35],
]) {
  test(`${title}全部连播按顺序展示所有招式，循环回到普攻，手动选合拍退出连播`, async t => {
    const {play, dialog, settle, advance} = await setup(t)
    await play(id, 'skill')
    dialog().click('allSample')
    await settle()
    for (const action of ['tryAttack', 'trySkill', 'tryCue', ...pairs.map(pair=>`tryDuo:${pair}`)]) {
      assert.match(dialog().html, new RegExp(action + '"[^>]+aria-pressed="true"'))
      assert.match(dialog().html, /停止连播/)
      await advance(200)
      await advance(15000)
      await advance(10)
    }
    assert.match(dialog().html, /tryAttack"[^>]+aria-pressed="true"/)
    assert.match(dialog().html, /停止连播/)
    dialog().click(`tryDuo:${manual}`)
    await settle()
    assert.match(dialog().html, new RegExp(`tryDuo:${manual}"[^>]+aria-pressed="true"`))
    assert.doesNotMatch(dialog().html,/tryAttack"[^>]+aria-pressed="true"/)
    assert.match(dialog().html, /全部连播/)
  })
}

for(const id of [0,1,2,3,6,7,8])test(({0:'跳投',1:'鸡冠权杖',2:'赛博话筒',3:'左右开弓',6:'吐瓜籽',7:'金角歌喉',8:'特技拳'})[id]+'循环复用同一块球场，第二次播放从起手开始',async t=>{
  const {play,dialog,advance,renders}=await setup(t)
  await play(id,'attack')
  const panel=dialog()
  for(let i=0;i<2;i++){
    await advance(200)
    await advance(5000)
    assert.ok(renders.at(-1).time>0)
    await advance(10)
    assert.equal(dialog(),panel)
    assert.equal(renders.at(-1).time,0)
  }
})

test('试招全屏跟随原生退出，受限时仍保留视口放大',async t=>{
  await setup(t)
  const {toggleSampleSize}=await import('../preview.mjs')
  const host={async requestFullscreen(){document.fullscreenElement=host}}
  const sheet={dataset:{},querySelector:()=>host}
  document.exitFullscreen=async()=>{document.fullscreenElement=null;host.onfullscreenchange()}
  toggleSampleSize(sheet)
  assert.equal(document.fullscreenElement,host)
  assert.equal(sheet.dataset.sampleFull,'true')
  await document.exitFullscreen()
  assert.equal(sheet.dataset.sampleFull,undefined)
  toggleSampleSize(sheet)
  toggleSampleSize(sheet)
  assert.equal(document.fullscreenElement,null)
  host.requestFullscreen=async()=>{throw Error('内嵌环境')}
  toggleSampleSize(sheet)
  await Promise.resolve()
  assert.equal(sheet.dataset.sampleFull,'true')
  toggleSampleSize(sheet)
  assert.equal(sheet.dataset.sampleFull,undefined)
})

test('循环可持续重放，切换保留，关掉后播完停止，关闭弹窗取消后续播放',async t=>{
  const {play,dialog,advance,close,settle}=await setup(t)
  await play(4,'attack')
  const run=async()=>{
    const current=dialog()
    await advance(200)
    await advance(5000)
    await advance(10)
    return dialog()!==current
  }
  assert.match(dialog().html,/loopSample"[^>]+aria-pressed="true"/)
  assert.equal(await run(),true)
  assert.equal(await run(),true)
  dialog().click('nextAttack')
  await settle()
  assert.match(dialog().html,/loopSample"[^>]+aria-pressed="true"/)
  assert.equal(await run(),true)
  dialog().click('loopSample')
  assert.equal(await run(),false)
  dialog().click('prevAttack')
  await settle()
  assert.match(dialog().html,/loopSample"[^>]+aria-pressed="false"/)
  assert.equal(await run(),false)
  dialog().click('loopSample')
  await settle()
  close()
  assert.equal(await run(),false)
  await play(9,'attack')
  assert.equal(await run(),true)
})

test('三维试招变速不中断当前招式，重播和换招沿用，重新打开恢复原速',async t=>{
  const {play,dialog,advance,renders,settle}=await setup(t)
  await play(0)
  const panel=dialog()
  assert.match(panel.html,/speedSample.*>1×</)
  await advance(190)
  await advance(100)
  const step=renders.at(-1).time
  assert.ok(step>0)
  let elapsed=step
  for(const rate of [1.5,2,.5,1,1.5]){
    panel.click('speedSample')
    await advance(100)
    elapsed+=step*rate
    assert.equal(dialog(),panel)
    assert.ok(Math.abs(renders.at(-1).time-elapsed)<1e-6)
  }
  for(const action of ['replaySample','tryAttack','tryCue','tryDuo:0']){
    dialog().click(action)
    await settle()
    assert.match(dialog().html,/speedSample.*>1\.5×</)
  }
  await play(0)
  assert.match(dialog().html,/speedSample.*>1×</)
})

test('二维试招切速只缩放剩余时间，循环沿用倍速',async t=>{
  const {play,dialog,advance}=await setup(t)
  await play(1,'attack',null,'2d')
  const first=dialog()
  await advance(190)
  await advance(550)
  first.click('speedSample')
  first.click('speedSample')
  await advance(499)
  assert.equal(dialog(),first)
  await advance(1)
  assert.notEqual(dialog(),first)
  assert.match(dialog().html,/speedSample.*>2×</)
})

test('二维试招播完再循环，关掉弹窗后不再重播',async t=>{
  const {play,dialog,advance,close}=await setup(t)
  await play(1,'attack',null,'2d')
  const first=dialog()
  await advance(190)
  await advance(1549)
  assert.equal(dialog(),first)
  await advance(1)
  assert.notEqual(dialog(),first)
  const second=dialog()
  await advance(190)
  close()
  await advance(3000)
  assert.equal(dialog(),second)
})

test('试招切到救场、合拍及重播始终播放完整三维动画，使用同一块球场',async t=>{
  const {play,dialog,renders,sounds,advance,settle}=await setup(t,{reduced:true})
  await play(0,'skill',null,'3d',true)
  const court=dialog().host.court
  assert.ok(court)
  for(const [key,skill] of [['tryCue','只因铁山靠'],['tryDuo:0','鹅来运转'],
    ['replaySample','鹅来运转'],['trySkill','只因引力']]){
    dialog().click(key)
    await settle()
    assert.equal(dialog().host.court,court)
    assert.equal(renders.at(-1).focus.fx[0].text,skill)
    assert.equal(renders.at(-1).reduced,false)
    assert.equal(renders.at(-1).time,0)
    await advance(190)
    await advance(380)
    assert.ok(renders.at(-1).time>0)
  }
  assert.deepEqual(sounds,[])
})

test('关闭试招即停止播放，延迟载入的上一个角色无法抢回画面和声音',async t=>{
  const loading=Promise.withResolvers()
  let first=true
  const {play,renders,sounds,frames,settle,advance,close}=await setup(t,{prepare(){
    if(first){first=false;return loading.promise}
  }})
  await play(0)
  close()
  loading.resolve()
  await settle()
  await advance(8000)
  assert.equal(renders.length,0)
  await play(2)
  await advance(200)
  await advance(200)
  const count=[renders.length,sounds.length]
  assert.ok(count[0]>0&&count[1]>0)
  close()
  assert.equal(frames.size,0)
  await advance(2000)
  assert.deepEqual([renders.length,sounds.length],count)
})

test('三维设备不可用时在原对话框播放二维试招，重试可以恢复三维',async t=>{
  let lost=true
  const {play,dialog,advance,renders,settle}=await setup(t,{prepare(){
    if(lost)throw Error('设备不可用')
  }})
  await play(0)
  assert.match(dialog().host.outerHTML,/sampleArena/)
  await advance(200)
  assert.match(dialog().flat.outerHTML,/sampleArena/)
  assert.equal(renders.length,0)
  lost=false
  dialog().click('replaySample')
  await settle()
  assert.equal(dialog().host.dataset.live,'ready')
  assert.ok(renders.at(-1).focus.dunk)
  await play(2,'skill',null,'2d')
  assert.match(dialog().html,/sampleArena/)
  assert.doesNotMatch(dialog().html,/sampleStage/)
  await advance(200)
  assert.match(dialog().flat.outerHTML,/sampleArena/)
})

test('鸽子导演切换普攻、绝招和合拍时保留同一组浏览按钮和招式顺序',async t=>{
  const {play,dialog,settle}=await setup(t)
  await play(13,'attack')
  for(const act of ['trySkill','tryDuo:15','tryAttack']){
    dialog().click(act)
    await settle()
    const html=dialog().html
    assert.ok(html.includes('14 / 58'))
    assert.deepEqual([...html.matchAll(/data-act="(prevAttack|nextAttack|try[^"]+)"/g)].map(m=>m[1]),
      ['prevAttack','nextAttack','tryAttack','trySkill','tryDuo:15'])
  }
})

test('瓜保熟救场三次滚瓜只咬一口，逐次命中发声',async t=>{
  const {play,advance,renders,sounds}=await setup(t)
  await play(6,'cue')
  const a=renders.at(-1).focus
  assert.equal(a.market,'share')
  assert.equal(a.fx.filter(e=>e.type==='out').length,1)
  assert.equal(a.fx.filter(e=>e.type==='heal').length,3)
  await advance(190)
  await advance(2000)
  const cues=()=>sounds.map(([key])=>key).filter(k=>['melonTap','melonThud','melonBite'].includes(k))
  assert.deepEqual(cues(),['melonTap'])
  await advance(1150)
  assert.deepEqual(cues(),['melonTap','melonThud','melonThud','melonThud'])
  await advance(750)
  assert.deepEqual(cues(),['melonTap','melonThud','melonThud','melonThud','melonBite'])
})

test('瓜保熟救场只按实战击倒与治疗记录分瓜，零至三次击倒倒放一致',async()=>{
  const {sample}=await import('../showcase.mjs')
  const {step}=await import('../rules.mjs')
  const {createLiveScore}=await import('../live/score.mjs')
  const {shareRolls,shareImpacts}=await import('../melon-shot.mjs')
  const {vitalTracks}=await import('../flat.mjs')
  for(let n=0;n<=3;n++){
    const {before}=sample(6,'cue')
    before.fight.units.filter(u=>u.side).forEach((u,i)=>u.hp=i<n?1:u.max)
    const after=step(before,'cue'),score=createLiveScore(before,after)
    const a=score.beats[0].actions[0],rolls=shareRolls(a.fx,a)
    assert.equal(rolls.length,3)
    assert.equal(rolls.filter(r=>r.down).length,n)
    assert.equal(rolls.flatMap(r=>r.allies).length,n*3)
    const flat=shareRolls(after.fight.fx)
    const tracks=vitalTracks(after.fight,shareImpacts(after.fight.fx))
    assert.equal(tracks.length,n?6:3)
    for(const track of tracks){
      const unit=before.fight.units.find(u=>u.uid===track.unit.uid)
      assert.equal(track.value(0),unit.hp)
      assert.equal(track.value(1),track.unit.hp)
      for(const r of flat){
        const delta=r.allies.find(e=>e.target===unit.uid)?.n??(r.target===unit.uid?-r.event.n:0)
        assert.equal(track.value(r.hit)-track.value(r.hit-.001),delta)
      }
    }
    for(const [i,r] of rolls.entries()){
      assert.ok(r.launch<r.hit&&(!i||r.hit>rolls[i-1].hit))
      assert.equal(r.allies.length,r.down?3:0)
      assert.ok(r.allies.every(e=>e.n>0&&e.type==='heal'))
    }
    score.at(score.duration)
    score.at(0)
    assert.deepEqual(shareRolls(a.fx,a),rolls)
    assert.deepEqual([...score.at(score.duration).units.values()],after.fight.units)
  }
})

test('瓜保熟敲瓜两次后才抛瓜，落地只裂一次，溅射沿用实战分镜',async t=>{
  const {play,advance,renders,sounds}=await setup(t)
  const {melonClock,melonPose,taps}=await import('../melon-shot.mjs')
  await play(6)
  const a=renders.at(-1).focus
  assert.equal(a.market,'split')
  assert.equal(melonClock(a.release,a),1)
  assert.equal(melonClock(a.impact,a),2)
  assert.ok(melonPose(.84).y< -500)
  assert.deepEqual(taps.map(t=>melonPose(t).tap),[1,1])
  assert.equal(a.fx.filter(e=>e.type==='melon').length,1)
  const seeds=a.fx.flatMap((e,i)=>e.type==='seed'?[a.at[i]]:[])
  assert.ok(seeds.length>1&&seeds.every(at=>at>a.impact))
  const soundsOf=key=>sounds.filter(([name])=>name===key).length
  await advance(190)
  await advance(1000)
  assert.equal(soundsOf('melonTap'),2)
  assert.equal(soundsOf('crackMelon'),0)
  await advance(2400)
  assert.equal(soundsOf('crackMelon'),1)
  assert.equal(soundsOf('melonTap'),2)
})

test('左右声道两个入口均按左、右、左、右、合唱播放，全队只回能一次',async t=>{
  const {play,dialog,advance,renders,sounds,frames}=await setup(t)
  for(const id of [5,7]){
    sounds.length=0
    await play(id,'duet',13)
    dialog().click('loopSample')
    const a=renders.at(-1).focus
    assert.equal(a.dub,'stereo')
    assert.deepEqual(a.fx.slice(1).map(e=>[e.type,e.n]),Array(3).fill(['energy',20]))
    await advance(190)
    for(let i=0;i<40;i++)await advance(100)
    const last=renders.at(-1)
    assert.equal(last.time,last.duration)
    assert.deepEqual([...last.units.values()],last.frame.after.units)
    assert.ok([...last.units.values()].filter(u=>!u.side).every(u=>u.again))
    const voices=sounds.filter(([name])=>name.includes('Voice'))
    assert.deepEqual(voices.map(v=>v[0]),['leftVoice','rightVoice','leftVoice','rightVoice','bothVoices'])
    assert.ok(voices[0][3]>voices[2][3]&&voices[1][3]>voices[3][3])
    assert.equal(frames.size,0)
  }
})

test('左右声道合唱分别送入左、右声像节点，静音不创建新声源',async t=>{
  await setup(t)
  const {sound}=await import('../fx.mjs?stereo-test')
  const pans=[]
  const param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){}})
  const node=()=>({gain:param(),frequency:param(),Q:{},connect(out){return out},start(){},stop(){}})
  class AudioContext{
    currentTime=0
    destination={}
    createGain=node
    createOscillator=node
    createBiquadFilter=node
    createStereoPanner(){
      const pan={};pans.push(pan)
      return {...node(),pan}
    }
  }
  t.mock.method(globalThis,'fetch',async()=>{throw Error('仅用合成音')})
  for(const [k,v] of Object.entries({window:{AudioContext},AudioContext})){
    const original=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{value:v,configurable:true})
    t.after(()=>original?Object.defineProperty(globalThis,k,original):delete globalThis[k])
  }
  for(const key of ['leftVoice','rightVoice','bothVoices'])sound(key,false,null,210)
  sound('bothVoices',true)
  assert.deepEqual(pans.map(p=>p.value),[-.88,.88,-.88,.88])
})

test('听声辨瓜两端试招只结算一次，敲两下、喊话、盖章和爆音各按时间触发',async t=>{
  const {play,dialog,advance,renders,sounds,frames}=await setup(t)
  for(const id of [5,6]){
    sounds.length=0
    await play(id,'duet',6)
    dialog().click('loopSample')
    const a=renders.at(-1).focus
    assert.equal(a.market,'tap')
    assert.deepEqual(a.fx.map(e=>e.type),['duet','melon','stun','energy','energy'])
    assert.deepEqual(a.fx.slice(3).map(e=>e.n),[30,30])
    assert.equal(a.fx[1].target,a.fx[2].target)
    await advance(190)
    for(let i=0;i<16;i++)await advance(250)
    const last=renders.at(-1)
    assert.equal(last.time,last.duration)
    assert.deepEqual([...last.units.values()],last.frame.after.units)
    assert.deepEqual(sounds.map(([name])=>name).filter(name=>/^(melonTap|knock|ripe)/.test(name)),
      ['melonTap','melonTap','ripeCall','ripeStamp','ripeHit'])
    assert.equal(frames.size,0)
  }
})

test('哨声循环从歌瓶和黑哨鸡两端进入均能播完，四次哨声对应同一份战报',async t=>{
  const {play,advance,renders,sounds,frames}=await setup(t)
  for(const id of [5,9]){
    sounds.length=0
    await play(id,'duet',5)
    const a=renders.at(-1).focus
    assert.equal(a.dub,'whistle')
    assert.deepEqual(a.fx.map(e=>e.type),['duet','stun','stun','shield','shield'])
    await advance(190)
    for(let i=0;i<16;i++)await advance(250)
    const last=renders.at(-1)
    assert.equal(last.time,last.duration)
    assert.deepEqual([...last.units.values()],last.frame.after.units)
    assert.deepEqual(sounds.map(([name])=>name).filter(name=>/^(liveTweet|echo)/.test(name)),
      ['liveTweet','echoOne','echoTwo','echoThree'])
    assert.equal(frames.size,0)
  }
})

test('42 个绝招、15 个救场和 38 种合拍均能在同一设备完整播完对应的一拍',async t=>{
  const {play,dialog,advance,renders,frames}=await setup(t)
  const list=[
    ...heroes.map(h=>[h.id,'skill',null,h.skill]),
    ...leaders.map(id=>[id,'cue',null,cues[id][0]]),
    ...duets.map(d=>[d.b,'duet',d.id,d.name])
  ]
  assert.equal(list.length,95)
  let court
  for(const [id,kind,pair,title] of list){
    await play(id,kind,pair)
    court??=dialog().host.court
    assert.equal(dialog().host.court,court)
    assert.equal(renders.at(-1).focus.fx[0].text,title)
    await advance(190)
    // 慢动作超过常规四秒窗口，分别验证末帧前后。
    const slow=({'天堂级返场':.28,'草原拳击赛':.26,'先有鸡':.32,'关门放球':.30,
      '全屏鸡幕':.295,'剪出第三个我':.31,'共享充电宝':.29,'给我一拳':.32,'太极养生局':.31})[title]
    if(slow){
      const ms=Math.ceil(renders.at(-1).duration*1000/slow)
      await advance(ms-1)
      assert.ok(renders.at(-1).time<renders.at(-1).duration)
      await advance(2)
    }else await advance(4000)
    const frame=renders.at(-1)
    assert.ok(frame.time>0&&frame.time===frame.duration,title)
    assert.deepEqual([...frame.units.values()],frame.frame.after.units,title)
    assert.equal(frames.size,0)
  }
})

test('普攻试招在同一播放器连续切换全部武器，可往返首尾并返回绝招',async t=>{
  const {play,dialog,settle,advance,renders,frames}=await setup(t)
  await play(0)
  const court=dialog().host.court
  for(let id=0;id<58;id++){
    dialog().click(id?'nextAttack':'tryAttack')
    await settle()
    assert.equal(dialog().host.court,court)
    assert.ok(dialog().html.includes('data-weapon="'+id+'"'))
    await advance(190)
    await advance(5000)
    const frame=renders.at(-1)
    assert.equal(frame.frame.after.demoAttack,true)
    assert.equal(frame.time,frame.duration)
    assert.ok(frame.duration>0)
    assert.equal(frames.size,0)
  }
  for(const [act,id] of [['nextAttack',0],['prevAttack',57],['nextAttack',0]]){
    dialog().click(act)
    await settle()
    assert.ok(dialog().html.includes('data-weapon="'+id+'"'))
  }
  dialog().click('trySkill')
  await settle()
  assert.ok(renders.at(-1).focus.dunk)
})

test('关闭试招在 10 毫秒内淡出残音和已排队的合成音，快速重开仍正常发声',async t=>{
  const {play,close}=await setup(t)
  const {sound}=await import('../fx.mjs')
  const sources=[]
  const param=()=>({value:1,setValueAtTime(){},exponentialRampToValueAtTime(){},
    linearRampToValueAtTime(value,time){if(value===0)this.silentAt=time}})
  const node=()=>({gain:param(),frequency:param(),connect(out){return this.out=out},
    start(){sources.push(this)},stop(time){this.stopAt=time}})
  class AudioContext{
    currentTime=0
    destination={}
    createGain=node
    createOscillator=node
  }
  const audibleAt=(source,at)=>{
    if(source.stopAt<=at)return false
    for(let n=source.out;n;n=n.out)if(n.gain?.silentAt<=at)return false
    return true
  }
  t.mock.method(globalThis,'fetch',async()=>{throw Error('使用合成音')})
  for(const [k,v] of Object.entries({window:{AudioContext},AudioContext})){
    const original=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{value:v,configurable:true})
    t.after(()=>original?Object.defineProperty(globalThis,k,original):delete globalThis[k])
  }
  await play(0)
  sound('coin',false)
  assert.equal(sources.length,2)
  close()
  assert.ok(sources.every(s=>!audibleAt(s,.01)))
  await play(2)
  sound('hit',false)
  assert.ok(audibleAt(sources.at(-1),.01))
})

test('马抱锅全部连播按顺序展示六招，循环回到普攻，手动选合拍退出连播',async t=>{
  const {play,dialog,settle,advance}=await setup(t)
  await play(3,'skill')
  dialog().click('allSample')
  await settle()
  for(const action of ['tryAttack','trySkill','tryCue','tryDuo:3','tryDuo:11','tryDuo:36']){
    assert.match(dialog().html,new RegExp(action+'"[^>]+aria-pressed="true"'))
    assert.match(dialog().html,/停止连播/)
    await advance(200)
    await advance(15000)
    await advance(10)
  }
  assert.match(dialog().html,/tryAttack"[^>]+aria-pressed="true"/)
  dialog().click('tryDuo:3')
  await settle()
  assert.match(dialog().html,/全部连播/)
})
