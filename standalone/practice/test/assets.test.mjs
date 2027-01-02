import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { posix as path } from 'node:path'
import { sheets } from '../roster.mjs'
import { photos } from '../journey.mjs'
import { printPath } from '../live/prints.mjs'

const require=createRequire(import.meta.url)

test('服务资源表允许正式渲染器和共用的 Three.js，不开放样板、测试或任意磁盘路径',()=>{
  const {readAssets}=require('../assets.cjs')
  const office=new URL('../../../release/public/office/',import.meta.url)
  const assets=readAssets()
  for(const name of ['three.js','THREE-LICENSE']){
    assert.ok(assets.get('showcase3d/'+name)?.equals(readFileSync(new URL(name,office))),name)
    assert.equal(existsSync(new URL('../showcase3d/'+name,import.meta.url)),false)
  }
  assert.ok(assets.get('live/view.mjs')?.length)
  assert.ok(assets.get('art/home-qcd.webp')?.length)
  assert.equal(assets.has('art/home.png'),false)
  for(const path of ['../practice/rules.mjs','live/../rules.mjs','showcase3d/arena/app.mjs',
    'showcase3d/match.mjs','showcase3d/arena/score.test.mjs','live/test.test.mjs','test/pilot.mjs',
    'server.cjs','manifest.json','assets.cjs','art/home.png?x=1','art\\court.png','/game.mjs']){
    assert.throws(()=>readAssets([path]),/Invalid practice asset/,path)
  }
})

test('正式棋盘的 42 名队员和 13 名首领都有独立立牌，沿用原有九张图',()=>{
  const root=new URL('../',import.meta.url)
  const files=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'))
  const prints=Array.from({length:55},(_,i)=>printPath(i))
  assert.equal(new Set(prints).size,55)
  assert.equal(prints.filter(f=>f.endsWith('.png')).length,9)
  for(const name of prints){
    assert.ok(files.includes(name),name)
    const bytes=readFileSync(new URL(name,root))
    if(name==='art/u54.svg'){
      assert.match(bytes.toString(),/^<svg .*viewBox=/)
      continue
    }
    const png=name.endsWith('.png')
    assert.equal(png?bytes.toString('ascii',1,4):bytes.toString('ascii',8,12),png?'PNG':'WEBP')
  }
})

test('开发服务能返回渲染模块、图像和许可，隔离查询参数不改变资源内容',()=>{
  const {route}=require('../server.cjs')
  const get=route()
  const health=JSON.parse(get('GET','/health').body)
  assert.equal(health.ok,true)
  assert.equal(health.game,'practice')
  assert.match(health.version,/^[0-9a-f]{12}$/)
  for(const [path,mime] of [['/','text/html'],['/live/view.mjs','text/javascript'],
    ['/showcase3d/three.js','text/javascript'],['/showcase3d/THREE-LICENSE','text/plain'],
    ['/showcase3d/arena/prints/u3.png','image/png'],['/art/u53.webp','image/webp'],['/art/u54.svg','image/svg+xml']]){
    const hit=get('GET',path+'?sandbox=qa-bundle')
    assert.equal(hit.code,200,path)
    assert.equal(hit.type.split(';')[0],mime,path)
    assert.ok(hit.body.equals(get('GET',path).body),path)
    assert.equal(get('HEAD',path).body,undefined,path)
  }
  assert.equal(get('POST','/').code,405)
  for(const path of ['/live/../server.cjs','/assets.cjs','/showcase3d/arena/app.mjs','/test/portable.test.mjs','/manifest.json',
    '/room.cjs','/match.mjs','/journal.cjs']){
    assert.equal(get('GET',path).code,404,path)
  }
})

test('只有独立服务的两个入口提供联机脚本和样式，单机清单不包含联机依赖',()=>{
  const {readAssets,readOnlineAssets}=require('../assets.cjs')
  const solo=readAssets(),online=readOnlineAssets()
  const html=online.get('index.html').toString()
  assert.match(html,/<html [^>]*data-online="\.\/online\.mjs"/)
  assert.ok(!solo.get('index.html').includes('data-online'))
  const built=require('../portable.cjs').build(online)
  assert.match(built,/<html [^>]*data-online="\.\/online\.mjs"/)
  const {modules,css,images}=JSON.parse(built.match(/id="bundle">([\s\S]*?)<\/script>/)[1])
  for(const [kind,start,end] of [['profile',0,54],['trait',0,12],['duet',0,38],['weapon',0,58],['parallel',0,16],['perk',24,106]]){
    for(let id=start;id<end;id++){
      const name='art/full-'+kind+'-'+id+'.webp'
      const webp=online.get(name)
      assert.equal(webp?.toString('ascii',8,12),'WEBP',name)
      const extended=webp.toString('ascii',12,16)==='VP8X'
      const width=extended?webp.readUIntLE(24,3)+1:webp.readUInt16LE(26)&0x3fff
      const height=extended?webp.readUIntLE(27,3)+1:webp.readUInt16LE(28)&0x3fff
      assert.deepEqual([width,height],[1254,1254],name)
      assert.ok(!Object.hasOwn(images,name),name+' 不应嵌入首页')
    }
  }
  for(const [kind,count] of [['perk',24],['gear',65]]){
    assert.ok(html.includes('data-hd-'+kind+'="'+count+'"'))
    for(let i=0;i<count;i++){
      const name='art/full-'+kind+'-'+i+'.png'
      const png=online.get(name)
      assert.ok(png?.readUInt32BE(16)>=1024 && png.readUInt32BE(16)===png.readUInt32BE(20),name)
      assert.ok(!Object.hasOwn(images,name),name+' 不应嵌入首页')
    }
  }
  for(const file of ['online.mjs','arena.mjs','online.css','arena.css']){
    assert.ok(!solo.has(file),file)
    assert.ok(online.get(file)?.length,file)
    if(file.endsWith('.css')){
      assert.ok(html.includes('href="'+file+'"'),file)
      assert.ok(css.includes(online.get(file).toString()),file)
    }else assert.equal(modules[file],online.get(file).toString())
  }
})

test('两个服务和打包清单都提供每个依赖、九宫格、外景和样式',()=>{
  const root=new URL('../',import.meta.url)
  const text=f=>readFileSync(new URL(f,root),'utf8')
  const files=JSON.parse(text('manifest.json'))
  assert.equal(new Set(files).size,files.length)
  for(const f of [...sheets.map(name=>'art/'+name+'.webp'),...photos.map(row=>'art/'+row[1]),'art/locations.webp','index.html'])assert.ok(files.includes(f),f)
  const get=require('../server.cjs').route()
  for(const name of files){
    const hit=get('GET','/'+name)
    assert.equal(hit.code,200,name)
    assert.ok(hit.body.length,name)
    if(/\.(?:mjs|html|css)$/.test(name)){
      const links=text(name).matchAll(/(?:(?:from\s+|import\s*\(\s*)['"]|href="|src="|url\()([\w./-]+\.\w+)['")]/g)
      for(const [,link] of links){
        const other=path.join(path.dirname(name),link)
        assert.ok(files.includes(other),name+' → '+other)
      }
    }
  }
  for(const f of ['../../scripts/package.py','../../release/server.cjs'])assert.ok(text(f).includes('manifest.json'),f)
})

test('局域网根页复用单文件资源，压缩和沙箱不改版本，模块入口仍可用',()=>{
  const {gunzipSync}=require('node:zlib')
  const get=require('../server.cjs').route()
  const root=get('GET','/')
  assert.ok(root.body.includes('id="bundle"'))
  const assets=require('../assets.cjs').readOnlineAssets()
  assert.ok(root.body.equals(Buffer.from(require('../portable.cjs').build(assets))))
  const packed=get('GET','/?sandbox=qa-packed','gzip, deflate, br')
  assert.equal(packed.encoding,'gzip')
  assert.ok(gunzipSync(packed.body).equals(root.body))
  assert.equal(get('GET','/','gzip;q=0, br').encoding,undefined)
  assert.equal(get('HEAD','/?sandbox=qa-packed','gzip').body,undefined)
  assert.ok(get('GET','/index.html').body.includes('src="game.mjs"'))
  assert.ok(get('GET','/archive.mjs').body.includes('createArchive'))
  const hash=require('node:crypto').createHash('sha256')
  for(const [name,data] of assets){
    hash.update(name).update(data)
    assert.ok(get('GET','/'+name).body?.equals(data),name)
  }
  assert.equal(JSON.parse(get('GET','/health').body).version,hash.digest('hex').slice(0,12))
})
