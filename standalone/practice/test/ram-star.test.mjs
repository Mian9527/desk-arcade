import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {printPath,printTier,printKey} from '../live/prints.mjs'
import {sample} from '../showcase.mjs'
import {connectLive} from '../live/connect.mjs'
import {createPlayer} from '../live/play.mjs'

/** 藤歌儿图鉴编号。取值范围为整数 7。 */
const RAM_ID=7
/** 红拳领舞图鉴编号。取值范围为整数 25。 */
const FIST_ID=25
/** 歌瓶图鉴编号。取值范围为整数 5。 */
const BOTTLE_ID=5
/** 尚未升级切星的下一名队员编号。取值范围为整数 12。 */
const NEXT_ID=12
/** 草原拳击赛合拍编号。取值范围为整数 7。 */
const GRASS_DUET=7
/** 左右声道合拍编号。取值范围为整数 13。 */
const STEREO_DUET=13
/** 藤歌儿一星印刷路径。 */
const STAR1_PATH='art/u7.webp'
/** 藤歌儿二星印刷路径。 */
const STAR2_PATH='art/ram-2.webp'
/** 藤歌儿三星印刷路径。 */
const STAR3_PATH='art/ram-3.webp'
/** 试招可切换的星级。取值范围为 1、2、3。 */
const STARS=[1,2,3]
/** 已升级切星的队员编号。取值范围为 0 至 7。 */
const UPGRADED=[0,1,2,3,4,5,6,7,8,9,10,11]
/** 样例开局默认星级。取值范围为整数 2。 */
const SAMPLE_STAR=2

/**
 * 读取练习场资源清单。
 * @returns {string[]} 资源相对路径列表。清单不是合法 JSON 时抛出语法错误。
 */
function readManifest(){
  return JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'))
}

/**
 * 取出样例开局中的己方非召唤队员。
 * @param {object} take 试招样例。需含 before.fight.units。
 * @returns {object[]} 己方正式队员列表。take 缺战斗单位时抛出类型错误。
 */
function allies(take){
  return take.before.fight.units.filter(u=>!u.side&&!u.summon)
}

/**
 * 记录样例开局的站位、体力和星级，供对照切星后是否保留原状态。
 * @param {object} take 试招样例。需含 before.fight.units。
 * @returns {Array<{uid:number,id:number,pos:number,hp:number,star:number}>} 单位快照。
 */
function snapshot(take){
  return take.before.fight.units.map(u=>({uid:u.uid,id:u.id,pos:u.pos,hp:u.hp,star:u.star}))
}

/**
 * 搭建与正式试招相同的播放环境，仅替换 Node 没有的 DOM、图形设备和扬声器。
 * @param {object} t Node 测试上下文。需提供 mock.timers 与 after。
 * @returns {Promise<{play:Function,dialog:Function,renders:object[],settle:Function}>} 试招操作句柄。
 */
async function setup(t){
  t.mock.timers.enable({apis:['setTimeout']})
  const frames=new Map(),renders=[]
  let now=0,id=0,dialog
  const sheet={open:false,querySelector:()=>dialog}
  /**
   * 展示试招面板并绑定点击转发。
   * @param {string} title 面板标题。
   * @param {string} html 面板 HTML。
   * @returns {void}
   */
  function showSheet(title,html){
    if(dialog)dialog.isConnected=false
    sheet.open=true
    const host={dataset:{},clientWidth:810,clientHeight:530,replaceChildren(court){this.court=court}}
    const flat={getBoundingClientRect:()=>({width:0}),querySelector:()=>null}
    dialog={title,html,host,isConnected:true,flat,
      addEventListener(type,fn){if(type==='click')this.click=act=>fn({
        target:{closest:()=>({dataset:{act},setAttribute(){}})},stopPropagation(){}
      })},
      querySelector(key){return key==='.sampleStage'?host:key==='.sampleArena'?flat:{}}
    }
  }
  const env={performance:{now:()=>now},
    document:Object.assign(new EventTarget(),{hidden:false,
      createElement:()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})}),
    matchMedia:()=>Object.assign(new EventTarget(),{matches:false}),
    requestAnimationFrame(fn){frames.set(++id,fn);return id},
    cancelAnimationFrame(n){frames.delete(n)},
    setTimeout,clearTimeout,ResizeObserver:class{observe(){}disconnect(){}}
  }
  const arena={resize(){},prepare:async()=>{},draw(ctx){renders.push(ctx);return []},cancel(){},dispose(){}}
  const live=connectLive({
    load:async()=>({createLiveView:opts=>createPlayer(()=>arena,()=>({update(){},dispose(){}}),opts,env)}),
    sound(){},
    onProject:()=>assert.fail('试招不能给正式棋盘重新定位'),
    onError:()=>assert.fail('试招不能改动正式对局的视图')
  },env)
  /** 等待本轮微任务结束。 @returns {Promise<void>} */
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  let close
  t.after(()=>close?.())
  for(const key of ['matchMedia','document','cancelAnimationFrame','performance']){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value:env[key]})
    t.after(()=>prev?Object.defineProperty(globalThis,key,prev):delete globalThis[key])
  }
  const {preview,stopPreview}=await import('../preview.mjs')
  close=stopPreview
  /**
   * 打开指定队员的试招。
   * @param {number} who 队员或武器编号。取值范围为非负整数。
   * @param {string} [kind='skill'] 试招类型。取值为 attack、skill、cue 或 duet。
   * @param {number|null} [pairId=null] 合拍编号。非合拍时为 null。
   * @returns {Promise<void>}
   */
  async function play(who,kind='skill',pairId=null){
    preview(sheet,showSheet,who,kind,pairId,true,'3d',live)
    await settle()
  }
  return {play,dialog:()=>dialog,renders,settle}
}

/**
 * 取出最近一次三维试招中的己方正式队员。
 * @param {object[]} renders 试招绘制记录。最后一项需含 units。
 * @returns {object[]} 己方非召唤队员。尚无绘制时抛出类型错误。
 */
function teamOf(renders){
  return [...renders.at(-1).units.values()].filter(u=>!u.side&&!u.summon)
}

test('藤歌儿一星印刷路径为 art/u7.webp',()=>{
  assert.equal(printPath(RAM_ID),STAR1_PATH)
  assert.equal(printPath(RAM_ID,1),STAR1_PATH)
})

test('藤歌儿二三星印刷路径为 art/ram-2.webp 与 art/ram-3.webp',()=>{
  assert.equal(printPath(RAM_ID,2),STAR2_PATH)
  assert.equal(printPath(RAM_ID,3),STAR3_PATH)
  assert.notEqual(printPath(RAM_ID,2),printPath(RAM_ID,1))
  assert.notEqual(printPath(RAM_ID,3),printPath(RAM_ID,1))
  assert.notEqual(printPath(RAM_ID,2),printPath(RAM_ID,3))
})

test('藤歌儿非二三星印刷路径回落到 art/u7.webp',()=>{
  for(const star of [0,4,1.5,undefined,null,'2'])
    assert.equal(printPath(RAM_ID,star),STAR1_PATH,String(star))
})

test('藤歌儿 printTier 保留二三星并在其余星级回落到 1',()=>{
  assert.equal(printTier({id:RAM_ID,star:1}),1)
  assert.equal(printTier({id:RAM_ID,star:2}),2)
  assert.equal(printTier({id:RAM_ID,star:3}),3)
  assert.equal(printTier({id:RAM_ID}),1)
  assert.equal(printTier({id:RAM_ID,star:0}),1)
  assert.equal(printTier({id:RAM_ID,star:4}),1)
  assert.equal(printTier({id:NEXT_ID,star:2}),1)
  assert.equal(printTier({id:NEXT_ID,star:3}),1)
  assert.equal(printTier({id:FIST_ID,star:2}),1)
  assert.equal(printTier({id:FIST_ID,star:3}),1)
})

test('仅已升级的 id0 至 id11 保留二三星印刷档',()=>{
  for(const id of UPGRADED){
    assert.equal(printTier({id,star:2}),2,String(id))
    assert.equal(printTier({id,star:3}),3,String(id))
  }
  assert.equal(printTier({id:NEXT_ID,star:2}),1)
  assert.equal(printTier({id:FIST_ID,star:3}),1)
})

test('藤歌儿 printKey 三档缓存隔离，一星回落键仍为角色编号',()=>{
  assert.equal(printKey(RAM_ID,1),RAM_ID)
  assert.equal(printKey(RAM_ID,2),RAM_ID+':2')
  assert.equal(printKey(RAM_ID,3),RAM_ID+':3')
  const keys=STARS.map(star=>printKey(RAM_ID,printTier({id:RAM_ID,star})))
  assert.deepEqual(keys,[RAM_ID,RAM_ID+':2',RAM_ID+':3'])
  assert.equal(new Set(keys).size,3)
  assert.equal(printKey(RAM_ID,printTier({id:RAM_ID,star:1})),RAM_ID)
  assert.equal(printKey(RAM_ID,printTier({id:RAM_ID,star:4})),RAM_ID)
  assert.equal(printKey(NEXT_ID,printTier({id:NEXT_ID,star:3})),NEXT_ID)
  assert.equal(printKey(FIST_ID,printTier({id:FIST_ID,star:3})),FIST_ID)
})

test('manifest.json 含藤歌儿二三星资源 art/ram-2.webp 与 art/ram-3.webp',()=>{
  const files=readManifest()
  assert.ok(files.includes(STAR1_PATH),STAR1_PATH)
  assert.ok(files.includes(STAR2_PATH),STAR2_PATH)
  assert.ok(files.includes(STAR3_PATH),STAR3_PATH)
})

test('藤歌儿样例开局保留原始二星星级、站位和体力',()=>{
  const takes=[
    sample(RAM_ID,'attack'),
    sample(RAM_ID,'skill'),
    sample(RAM_ID,'cue'),
    sample(RAM_ID,'duet',GRASS_DUET),
    sample(RAM_ID,'duet',STEREO_DUET)
  ]
  for(const take of takes){
    const ram=allies(take).find(u=>u.id===RAM_ID)
    assert.equal(ram.star,SAMPLE_STAR)
    const fist=allies(take).find(u=>u.id===FIST_ID)
    if(fist)assert.equal(fist.star,SAMPLE_STAR)
  }
})

test('藤歌儿试招切星覆盖草原怒音、草原开嗓、天堂级返场和两组合拍',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(RAM_ID)
  assert.match(dialog().html,/切换藤歌儿星级/)
  for(const star of [2,3,1]){
    for(const key of ['starSample','tryAttack','trySkill','tryCue','tryDuo:'+GRASS_DUET,'tryDuo:'+STEREO_DUET,'replaySample']){
      dialog().click(key)
      await settle()
      const team=teamOf(renders)
      assert.equal(team.find(u=>u.id===RAM_ID).star,star,key)
      if(key==='tryDuo:'+GRASS_DUET){
        assert.equal(team.find(u=>u.id===FIST_ID).star,SAMPLE_STAR)
        assert.match(dialog().html,/切换藤歌儿星级/)
      }
      if(key==='tryDuo:'+STEREO_DUET){
        assert.equal(team.find(u=>u.id===BOTTLE_ID).star,star)
        assert.match(dialog().html,/切换合拍双方星级/)
      }
      for(const mate of team.filter(u=>u.id!==RAM_ID&&u.id!==BOTTLE_ID))
        assert.equal(mate.star,SAMPLE_STAR,key)
      assert.match(dialog().html,new RegExp(star+' 星'))
    }
  }
})

test('左右声道两个入口均切换合拍双方星级',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  for(const who of [RAM_ID,BOTTLE_ID]){
    await play(who,'duet',STEREO_DUET)
    assert.match(dialog().html,/切换合拍双方星级/)
    for(const star of [2,3,1]){
      dialog().click('starSample')
      await settle()
      const team=teamOf(renders)
      assert.equal(team.find(u=>u.id===RAM_ID).star,star)
      assert.equal(team.find(u=>u.id===BOTTLE_ID).star,star)
    }
  }
})

test('草原拳击赛切星时红拳保持原星级，红拳入口不能切星',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  await play(RAM_ID,'duet',GRASS_DUET)
  const fistStar=teamOf(renders).find(u=>u.id===FIST_ID).star
  assert.equal(fistStar,SAMPLE_STAR)
  for(const star of [2,3,1]){
    dialog().click('starSample')
    await settle()
    const team=teamOf(renders)
    assert.equal(team.find(u=>u.id===RAM_ID).star,star)
    assert.equal(team.find(u=>u.id===FIST_ID).star,fistStar)
  }
  await play(FIST_ID)
  assert.doesNotMatch(dialog().html,/starSample/)
  await play(FIST_ID,'duet',GRASS_DUET)
  assert.match(dialog().html,/切换藤歌儿星级/)
  dialog().click('starSample')
  await settle()
  const team=teamOf(renders)
  assert.equal(team.find(u=>u.id===RAM_ID).star,2)
  assert.equal(team.find(u=>u.id===FIST_ID).star,SAMPLE_STAR)
})

test('仅已升级 id0 至 id11 的试招可切星，切星后样例原始状态不变',async t=>{
  const {play,dialog,renders,settle}=await setup(t)
  const original=snapshot(sample(RAM_ID,'skill'))
  for(const id of UPGRADED){
    await play(id)
    assert.match(dialog().html,/starSample/,String(id))
  }
  await play(NEXT_ID)
  assert.doesNotMatch(dialog().html,/starSample/)
  await play(RAM_ID,'skill')
  const ram=teamOf(renders).find(u=>u.id===RAM_ID)
  const hp=ram.hp,pos=ram.pos
  for(const star of [2,3,1]){
    dialog().click('starSample')
    await settle()
    const next=teamOf(renders).find(u=>u.id===RAM_ID)
    assert.equal(next.star,star)
    assert.equal(next.hp,hp)
    assert.equal(next.pos,pos)
  }
  assert.deepEqual(snapshot(sample(RAM_ID,'skill')),original)
})
