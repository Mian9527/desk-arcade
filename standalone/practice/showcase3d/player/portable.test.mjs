import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { build } from './portable.cjs'

test('单文件能从内嵌资源加载新旧篮球手、四个全身视角和三个特写，不需要服务',async t=>{
  const html=build()
  assert.match(html,/<title>球出道/)
  assert.doesNotMatch(html,/<base\b|<script[^>]*\bsrc=|<link rel="stylesheet"|@import\b|\burl\(/i)
  assert.match(html,/The MIT License[\s\S]+three\.js authors/)
  for(const view of ['front','side','back','board','face','right','left'])assert.ok(html.includes('data-view="'+view+'"'))
  const {imports}=JSON.parse(html.match(/<script type="importmap">(.+?)<\/script>/s)[1])
  assert.ok(imports['player/view.mjs'])
  assert.ok(Object.values(imports).every(url=>url.startsWith('data:text/javascript;base64,')))
  assert.ok(Object.keys(imports).every(name=>!/test|server|match\.mjs/.test(name)))
  const hooks=registerHooks({
    resolve(name,context,next){
      if(Object.hasOwn(imports,name))return {url:imports[name],shortCircuit:true}
      return next(name,context)
    }
  })
  t.after(()=>hooks.deregister())
  const T=await import('three.js')
  assert.equal(T.REVISION,'160')
  const {createPlayer}=await import('player/model.mjs')
  assert.ok(imports['player/previous.mjs'],'对照应为上次交付的叉腰版本')
  assert.equal(imports['actors.mjs'],undefined)
  const {createPlayer:previous}=await import('player/previous.mjs')
  const current=await createPlayer(T)
  assert.equal(current.getObjectByName('basketball').isMesh,true)
  const old=previous(T)
  assert.equal(old.getObjectByName('basketball').isMesh,true)
  assert.equal(old.getObjectByName('grip-3').isGroup,true)
})

test('交付物可逐项查证使用的模型、原版与引擎源码，不携带本机路径',()=>{
  const html=build()
  const tag=html.match(/<script id="sources" type="application\/json">([^<]+)<\/script>/)
  assert.ok(tag,'应包含源码摘要清单')
  const sources=JSON.parse(tag[1])
  assert.ok(Object.keys(sources).every(name=>!name.includes(':')&&!name.includes('..')&&!name.startsWith('/')))
  for(const [key,relative] of [['player/model.mjs','./model.mjs'],['player/previous.mjs','./previous.mjs'],
    ['three.js','../../../../release/public/office/three.js'],['player/view.css','./view.css']]){
    const bytes=readFileSync(new URL(relative,import.meta.url))
    assert.equal(sources[key],createHash('sha256').update(bytes).digest('hex'))
  }
})

test('原版保留上次交付的圆脸、叉腰手与服饰，仅调整头部导入路径',()=>{
  const delivered={
    'previous':'1c7e1cf92cf94d19a118849f33b2daa13c0ceeb1e7a8b4f104e23b59e6f68b28',
    'previous-head':'9e64b80f915e3847c4e5633ca30bbe578118670ee7d41674a9c1967d4e665445',
    'tailor':'4f25dcea4aae0bc8999988c919bf64e07ba99f7dba4023f0aed0cd0481cccb05',
    'sneakers':'c7d79e91615984962fbc78c414110e8d3393a343b95b4979493dbb7a66ce963b',
    'ball':'bb10f0c12baf862ebb6d4f3b9f1c7b459142fd1d1ca48c6612e7c45a255c7455'
  }
  for(const [name,hash] of Object.entries(delivered)){
    const source=readFileSync(new URL('./'+name+'.mjs',import.meta.url),'utf8')
      .replace("'./previous-head.mjs'","'./head.mjs'").replaceAll('\r\n','\n')
    assert.equal(createHash('sha256').update(source).digest('hex'),hash,name)
  }
})
