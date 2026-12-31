import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {face,homePage,trip} from '../ui.mjs'
import {printPath} from '../live/prints.mjs'

const index=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const ui={rows:[],earned:new Set(),mute:true}

test('首页提供开始练习、图鉴与技能图谱，局内仍有玩法说明',()=>{
  const home=homePage(ui)
  assert.equal(index.match(/<title>(.*?)<\/title>/)?.[1],'球出道')
  assert.match(index,/<h2[^>]*>球出道 · 玩法/)
  assert.match(index,/<link rel="icon" [^>]*href="data:image\//)
  assert.match(index,/<link rel="preload"[^>]*href="art\/home-qcd\.webp"/)
  assert.match(home,/<img [^>]*src="art\/home-qcd\.webp"[^>]*alt="球出道"/)
  for(const action of ['new','album','skillMap'])assert.ok(home.includes('data-act="'+action+'"'),action)
  assert.doesNotMatch(home,/data-act="guide"|hot help/)
})

test('入口加载正式棋盘，玩法说明能查到视图切换、战斗控制和早期赛程',()=>{
  const guide=index.match(/<dialog id="guide"[\s\S]*?<\/dialog>/)[0]
  assert.ok(index.includes('href="live.css"'))
  for(const hint of ['3D','2D','空格','下一拍','Q','前 12 个月','二星','以旧换新']){
    assert.ok(guide.includes(hint),hint)
  }
})

test('海报三个入口的点击区域与高亮描边共用同一组斜角',()=>{
  const html=homePage(ui)
  for(const action of ['new','album','skillMap']){
    const tag=html.match(new RegExp('<button [^>]*data-act="'+action+'"[^>]*class="hot [^]*?</button>'))?.[0]
    assert.ok(tag,action)
    const [,width,height]=tag.match(/viewBox="0 0 (\d+) (\d+)"/)
    const points=tag.match(/points="([^"]+)"/)[1].split(' ').map(pair=>pair.split(',').map(Number))
    assert.ok(points.length>=6)
    const clip=points.map(([x,y])=>(100*x/width).toFixed(4)+'% '+(100*y/height).toFixed(4)+'%').join(',')
    assert.ok(tag.includes('--edge:polygon('+clip+')'),action)
  }
})

test('离线菜单、九宫格头像、三处外景共用随文件带入的图片',t=>{
  const localArt={
    'art/home-qcd.webp':'blob:poster','art/cast.webp':'blob:actors','art/river.png':'blob:river',
    'art/market.webp':'blob:market','art/lane.webp':'blob:lane'
  }
  globalThis.localArt=localArt
  t.after(()=>{delete globalThis.localArt})
  assert.match(homePage(ui),/src="blob:poster"/)
  assert.match(face(0),/url\(blob:actors\)/)
  for(const [photo,scene] of ['river','market','lane'].entries()){
    assert.ok(trip({phase:'location',photo}).includes('src="blob:'+scene+'"'))
  }
})

test('鸡皇、马抱锅、机甲战鸡与五位换装嘉宾的头像直接沿用场上立牌，其他队员和首领使用漫画头像',t=>{
  const printed=[1,3,17,18,37,38,39,40,41]
  for(let id=0;id<54;id++){
    const markup=face(id)
    if(printed.includes(id))assert.ok(markup.includes('url('+printPath(id)+')'),id+' 号造型不一致')
    else assert.match(markup,/url\(art\/\w+\.webp\)/)
  }
  globalThis.localArt={'showcase3d/arena/prints/u38.png':'blob:electric'}
  t.after(()=>{delete globalThis.localArt})
  assert.match(face(38),/url\(blob:electric\)/)
})
