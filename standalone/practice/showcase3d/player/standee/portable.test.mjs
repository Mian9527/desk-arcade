import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {build} from './portable.cjs'

test('本地双击包只带这一只立牌、完整绘图、灯光和可回看的出招',async t=>{
  const html=build()
  assert.match(html,/<title>球出道 · 中分篮球手立牌/)
  assert.doesNotMatch(html,/<base\b|<link rel="stylesheet"|<script[^>]* src=|@import|\burl\(/i)
  assert.match(html,/The MIT License[\s\S]+three\.js authors/)
  const match=html.match(/<img[^>]*src="data:image\/png;base64,([^"]+)"/)
  assert.ok(match)
  const png=readFileSync(new URL('../standee-print.png',import.meta.url))
  assert.deepEqual(Buffer.from(match[1],'base64'),png)
  const sources=JSON.parse(html.match(/<script id="sources" type="application\/json">([^<]+)<\/script>/)[1])
  assert.equal(sources['player/standee-print.png'],createHash('sha256').update(png).digest('hex'))
  const {imports}=JSON.parse(html.match(/<script type="importmap">(.+?)<\/script>/s)[1])
  assert.ok(Object.keys(imports).every(k=>!/(actors|sculpt|gloves|model|previous|head|test|server|match)\./.test(k)))
  assert.ok(Object.values(imports).every(v=>v.startsWith('data:text/javascript;base64,')))
  const hooks=registerHooks({
    resolve(name,ctx,next){
      if(Object.hasOwn(imports,name))return {url:imports[name],shortCircuit:true}
      return next(name,ctx)
    }
  })
  t.after(()=>hooks.deregister())
  const T=await import('three.js')
  assert.equal(T.REVISION,'160')
  assert.equal(typeof (await import('player/acrylic.mjs')).createAcrylic,'function')
  assert.equal(typeof (await import('player/standee/cast.mjs')).createCast,'function')
  assert.ok(imports['player/standee/view.mjs'])
})
