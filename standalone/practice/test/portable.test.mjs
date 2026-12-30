import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import {readFileSync} from 'node:fs'
import {pilot} from './pilot.mjs'
import {plan} from './board.ego.mjs'

async function openBundle(t,assets){
  const html=createRequire(import.meta.url)('../portable.cjs').build(assets)
  const online=html.match(/<html [^>]*data-online="([^"]+)"/)?.[1]
  const bundle={textContent:html.match(/id="bundle">([\s\S]*?)<\/script>/)[1],remove(){}}
  const main=Object.assign(new EventTarget(),{querySelector(){return null}})
  const document=Object.assign(new EventTarget(),{
    documentElement:{dataset:online?{online}:{},hasAttribute:key=>key==='data-online'&&!!online},
    getElementById:()=>bundle,createElement:()=>({}),head:{append(style){this.css=style.textContent}},
    querySelector:key=>key==='main'?main:{}
  })
  const played=[]
  class Audio {
    paused=true
    constructor(src){this.src=src}
    async play(){played.push(this.src)}
  }
  for(const [key,value] of Object.entries({document,Audio,window:new EventTarget(),localStorage:{length:0},
    location:{protocol:online?'http:':'file:',search:'?sandbox=qa-bundle',href:'http://localhost/?sandbox=qa-bundle'},matchMedia:()=>({matches:true})})){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>prev?Object.defineProperty(globalThis,key,prev):delete globalThis[key])
  }
  // Node 的 ESM 默认不解析 blob:。让加载器仅从这一份 HTML 创建的 Blob 读取源码。
  let count=0
  const scripts=new Map(),resources=new Map()
  class FileBlob extends Blob{
    constructor(parts,opts){
      super(parts,opts)
      if(this.type==='text/javascript')this.source=parts.join('')
    }
  }
  class LocalURL extends URL{
    static createObjectURL(blob){
      const key=(online?'blob:online/':'blob:offline/')+ ++count
      if(blob.source)scripts.set(key,blob.source)
      else resources.set(key,blob)
      return key
    }
  }
  const hooks=registerHooks({
    resolve(spec,ctx,next){
      if(scripts.has(spec))return {url:spec,shortCircuit:true}
      if(scripts.has(ctx.parentURL))throw Error('离线版仍依赖 '+spec)
      return next(spec,ctx)
    },
    load(url,ctx,next){
      return scripts.has(url)?{format:'module',source:scripts.get(url),shortCircuit:true}:next(url,ctx)
    }
  })
  t.after(()=>hooks.deregister())
  const bootstrap=html.match(/<script>([\s\S]*?)<\/script>/)[1]
  await new Function('URL','Blob','return '+bootstrap)(LocalURL,FileBlob)
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(main.innerHTML?.includes('data-act="new"'),main.textContent)
  assert.ok(document.head.css.includes('url(blob:'))
  assert.equal(main.innerHTML.includes('data-act="online"'),!!online)
  return {scripts,resources,played,entry:document.documentElement.dataset.online}
}

test('联机根页按需载入打包后的联机模块，好友房依赖不从外部读取',async t=>{
  const {scripts,entry}=await openBundle(t,createRequire(import.meta.url)('../assets.cjs').readOnlineAssets())
  assert.ok(scripts.has(entry))
  const {invitation}=await import(entry)
  assert.equal(invitation('http://localhost/?sandbox=qa-bundle','1234'),'http://localhost/?room=1234')
})

test('离线 HTML 可以启动并按需载入 3D 视图，跨目录导入全部来自当前文件',async t=>{
  const {scripts,resources,played}=await openBundle(t)
  const moduleFor=fn=>import([...scripts].find(([,source])=>source.includes('export function '+fn+'('))[0])
  // 从 HTML 中的实际规则和录像模块重建十个月，核对网页验收所用的操作序列和每月提示。
  const {start,step}=await moduleFor('start')
  const {record,history}=await moduleFor('record')
  const first=start('offline-brawl',42,'brawl')
  const second=step(first,'pick',0)
  const expected=plan(second,'strong',undefined,0)
  const frames=[first,second],log=[record(null,first,'start'),record(first,second,'pick',0)]
  for(const {action,input} of pilot(second,{talent:'strong'})){
    const prev=frames.at(-1),state=step(prev,action,input)
    frames.push(state)
    log.push(record(prev,state,action,input))
  }
  assert.equal(frames.at(-1).phase,'end')
  assert.equal(frames.at(-1).month,10)
  assert.deepEqual(history(JSON.parse(JSON.stringify(log)),log.length-1),JSON.parse(JSON.stringify(frames)))
  assert.deepEqual(log.map(row=>row.check),expected.checks)
  const names=frames.filter((s,i)=>log[i].action==='fight').map(s=>s.brawl.name)
  assert.equal(new Set(names).size,10)
  assert.deepEqual(expected.months.map(m=>m.rule).filter(Boolean),names)
  // 用实际导出的图鉴渲染两张隐藏卡，并核对页面使用的图片、音源均对应内嵌原件。
  const checkResource=async(url,path)=>{
    const blob=resources.get(url)
    assert.ok(blob,path+' 未使用离线资源')
    assert.ok(Buffer.from(await blob.arrayBuffer()).equals(readFileSync(new URL('../'+path,import.meta.url))),path+' 内容不符')
  }
  const {album}=await moduleFor('album')
  const rows=[{mode:'rush',phase:'end',awards:['card:0:4','card:5:4']}]
  for(const [variant,path] of [[0,'art/parallel.png'],[5,'art/jianghu.png']]){
    const page=album({tab:9,variant,rows,earned:new Set()})
    await checkResource(page.match(/background-image:url\(([^)]+)\)/)?.[1],path)
  }
  const {music,flourish}=await moduleFor('music')
  music()
  flourish('star')
  await checkResource(played[0],'sfx/groove.wav')
  await checkResource(played[1],'sfx/spark.wav')
  const views=new Set()
  for(const source of scripts.values()){
    for(const [,url] of source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)){
      assert.ok(scripts.has(url),url)
      views.add(await import(url))
    }
  }
  assert.ok([...views].some(mod=>typeof mod.createLiveView==='function'))
})

test('单文件试玩版只内嵌清单中的网页资源，无外部文件请求',()=>{
  const {build}=createRequire(import.meta.url)('../portable.cjs')
  const html=build()
  const raw=html.match(/<script type="application\/json" id="bundle">([\s\S]+?)<\/script>/)[1]
  const data=JSON.parse(raw)
  const files=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'))
  for(const name of ['growth.mjs','growth-panel.mjs','collection.mjs','gallery.mjs','music.mjs','brawl.mjs']){
    assert.ok(data.modules[name],name+' 未内嵌')
    assert.ok(data.modules[name]===readFileSync(new URL('../'+name,import.meta.url),'utf8'),name+' 版本不符')
  }
  assert.ok(data.css.includes(readFileSync(new URL('../growth.css',import.meta.url),'utf8')),'离线养成面板缺少样式')
  assert.ok(data.css.includes(readFileSync(new URL('../gallery.css',import.meta.url),'utf8')),'离线图鉴缺少样式')
  assert.ok(data.css.includes(readFileSync(new URL('../extra.css',import.meta.url),'utf8')),'离线大乱斗缺少样式')
  assert.ok(data.images['art/parallel.png'],'离线图鉴缺少星际联赛异画')
  assert.ok(data.images['art/jianghu.png'],'离线图鉴缺少江湖异画')
  for(const sound of ['groove','spark','circus','cancan','bee','king'])assert.ok(data.sounds['sfx/'+sound+'.wav'],sound+' 未内嵌')
  assert.deepEqual(Object.keys(data.images).sort(),files.filter(f=>/\.(png|webp|svg)$/.test(f)).sort())
  assert.deepEqual(Object.keys(data.sounds).sort(),files.filter(f=>f.startsWith('sfx/')).sort())
  assert.deepEqual(Object.keys(data.modules).sort(),files.filter(f=>/\.m?js$/.test(f)).sort())
  const office=new URL('../../../release/public/office/',import.meta.url)
  const three=data.modules['showcase3d/three.js']
  assert.ok(three.includes(readFileSync(new URL('THREE-LICENSE',office),'utf8')))
  assert.ok(three.endsWith(readFileSync(new URL('three.js',office),'utf8')))
  for(const [path,value] of Object.entries({...data.images,...data.sounds})){
    assert.ok(Buffer.from(value,'base64').equals(readFileSync(new URL('../'+path,import.meta.url))))
  }
  const page=html.replace(raw,'').replace(/<link\b(?=[^>]*\brel="icon")(?=[^>]*\bhref="data:[^"]*")[^>]*>/g,'')
  assert.doesNotMatch(page,/<link|<script[^>]+src=|<img[^>]+src=/)
  assert.doesNotMatch(data.modules['ui.mjs'],/url\(art\/|src="art\//)
  assert.ok(data.css.includes('.arena')&&data.css.includes('.arcade-guide-scroll'))
  assert.doesNotMatch(html,/\.test\.mjs|server\.cjs|qa-night/)
})
