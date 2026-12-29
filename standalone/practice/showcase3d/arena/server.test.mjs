import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assetMap,route} from './server.cjs'

test('观战入口只读提供本局模块、九幅立牌和本地渲染包，拒绝测试文件和非读请求',()=>{
  const files=assetMap()
  const get=route(files)
  const status=get('GET','/health')
  assert.equal(status.code,200)
  const {ok,game,version}=JSON.parse(status.body)
  assert.equal(ok,true)
  assert.equal(game,'practice-arena')
  assert.match(version,/^[a-f0-9]{12}$/)
  for(const file of ['/showcase3d/three.js','/showcase3d/match.mjs','/showcase3d/arena/score.mjs','/showcase3d/player/standee-print.png','/rules.mjs','/roster.mjs'])
    assert.equal(get('GET',file).code,200,file)
  assert.equal([...files.keys()].filter(p=>p.endsWith('.png')).length,9)
  for(const file of ['/','/showcase3d/arena/','/showcase3d/arena/?sandbox=qa-eight'])
    assert.match(get('GET',file).body.toString(),/id="court"/)
  assert.equal(get('POST','/showcase3d/arena/').code,405)
  assert.equal(get('HEAD','/showcase3d/arena/').body,undefined)
  for(const path of ['/showcase3d/arena/record.test.mjs','/showcase3d/arena/../server.cjs','/showcase3d/arena/prints/art.md','/showcase3d/arena/server.cjs','/.git/HEAD','/showcase3d/app.mjs'])
    assert.equal(get('GET',path).code,404,path)
})
