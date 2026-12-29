import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import {readFileSync} from 'node:fs'

test('离线 HTML 可以启动并按需载入 3D 视图，跨目录导入全部来自当前文件',async t=>{
  const html=createRequire(import.meta.url)('../portable.cjs').build()
  const bundle={textContent:html.match(/id="bundle">([\s\S]*?)<\/script>/)[1],remove(){}}
  const main=Object.assign(new EventTarget(),{querySelector(){return null}})
  const document=Object.assign(new EventTarget(),{
    getElementById:()=>bundle,createElement:()=>({}),head:{append(style){this.css=style.textContent}},
    querySelector:key=>key==='main'?main:{}
  })
  for(const [key,value] of Object.entries({document,window:new EventTarget(),localStorage:{length:0},
    location:{search:'?sandbox=qa-bundle'},matchMedia:()=>({matches:true})})){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>prev?Object.defineProperty(globalThis,key,prev):delete globalThis[key])
  }
  // Node 的 ESM 默认不解析 blob:。让加载器仅从这一份 HTML 创建的 Blob 读取源码。
  let count=0
  const scripts=new Map()
  class FileBlob extends Blob{
    constructor(parts,opts){
      super(parts,opts)
      if(this.type==='text/javascript')this.source=parts.join('')
    }
  }
  class LocalURL extends URL{
    static createObjectURL(blob){
      const key='blob:offline/'+ ++count
      if(blob.source)scripts.set(key,blob.source)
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
  for(const name of ['growth.mjs','growth-panel.mjs']){
    assert.ok(data.modules[name],name+' 未内嵌')
    assert.ok(data.modules[name]===readFileSync(new URL('../'+name,import.meta.url),'utf8'),name+' 版本不符')
  }
  assert.ok(data.css.includes(readFileSync(new URL('../growth.css',import.meta.url),'utf8')),'离线养成面板缺少样式')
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
