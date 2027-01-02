import test from 'node:test'
import assert from 'node:assert/strict'
import {celebration} from '../gallery.mjs'

test('新合成三星与两位神话上场各自亮相，复盘一致且不会修改队伍',()=>{
  const team=(id,star=1,pos=17)=>({phase:'plan',squad:[{id,star,pos,uid:1}]})
  const a=team(0,2),b=team(0,3)
  const saved=structuredClone([a,b])
  const hit=celebration(a,b)
  assert.equal(hit.kind,'star')
  assert.match(hit.body,/篮球练习生/)
  assert.deepEqual(celebration(...saved),hit)
  assert.deepEqual([a,b],saved)
  assert.equal(celebration(b,b),null)
  const time=celebration(a,team(26)),space=celebration(a,team(35))
  assert.equal(time.kind,'myth')
  assert.equal(space.kind,'myth')
  assert.match(time.body,/两年半完全体/)
  assert.match(space.body,/宇宙练习生/)
  assert.equal(celebration(a,team(26,1,49)),null)
  assert.equal(celebration(team(26),team(26,1,18)),null)
})

import {album,badge} from '../ui.mjs'
import {skillData} from '../skill-data.mjs'
import {deriveCollection,allOpenings} from '../collection.mjs'
const view=(tab,awards=[])=>({tab,earned:new Set(),collection:deriveCollection([{mode:'tour',phase:'end',awards}])})
test('四档卡册按终局累计，八张异画仅在隐藏卡达成后揭晓',()=>{
  const won=['card:0:4','card:1:3','card:2:2','card:3:1']
  const cards=album(view(8,won))
  for(const label of ['普卡 4/42','闪卡 3/42','金卡 2/42','隐藏卡 1/42'])assert.ok(cards.includes(label))
  const hidden=album(view(9))
  assert.equal((hidden.match(/class="bookCard locked"/g)||[]).length,8)
  assert.doesNotMatch(hidden,/parallel.png|轨道投手/)
  assert.match(album(view(9,won)),/轨道投手/)
  assert.doesNotMatch(album({...view(9,won),variant:1}),/日冕王座/)
})

test('隐藏成就首胜前仅给线索，达成后揭晓',()=>{
  assert.match(album(view(10)),/只开一盏灯/)
  assert.doesNotMatch(album(view(10)),/独角戏/)
  assert.match(album(view(10,['secret:solo'])),/独角戏/)
})


import {choose} from '../ui.mjs'
test('仅正式非每日场次可替换已解锁的搭档、散件与战术',()=>{
  const ui={mode:'rush',rows:[{mode:'tour',phase:'end',awards:['card:5:3','card:0:2']}],leader:0,level:0,bonus:{buddy:5}}
  const html=choose(ui)
  for(const choice of ['buddy:5','gear:2','tactic:audition','tactic:bootcamp'])assert.ok(html.includes('data-act="bonus:'+choice+'"'))
  assert.doesNotMatch(html,/bonus:buddy:0"|bonus:gear:3"/)
  assert.doesNotMatch(choose({...ui,mode:'daily'}),/data-act="bonus:/)
  assert.match(album({...view(11),entry:allOpenings.buddies.length}),/张普卡/)
})


test('水墨江湖与星际联赛独立展示，卡册同时保留两个世界的异画',()=>{
  const ui=view(9,['card:5:4','card:0:4'])
  const ink=album({...ui,variant:5})
  assert.match(ink,/听泉客/)
  assert.match(ink,/jianghu.png/)
  assert.doesNotMatch(ink,/parallel.png/)
  assert.match(album({...ui,tab:8}),/jianghu.png/)
  assert.match(album({...ui,tab:8}),/parallel.png/)
})
import {readFileSync} from 'node:fs'

test('异画按四列两行裁切，演出不截获点击且尊重减少动态效果偏好',()=>{
  const css=readFileSync(new URL('../gallery.css',import.meta.url),'utf8')
  assert.match(css,/\.parallel\s*\{[^}]*background-size:\s*400% 200%/)
  assert.match(css,/\.curtainCall\s*\{[^}]*pointer-events:\s*none/)
  assert.match(css,/prefers-reduced-motion:\s*no-preference/)
})

test('复盘开局只显示当时选择，静音按钮同时说明音乐与音效',()=>{
  const ui={watching:true,mode:'rush',rows:[],leader:0,level:0,bonus:{gear:2,tactic:'bootcamp'}}
  const html=choose(ui)
  assert.ok(html.includes('提前集训')&&html.includes('话筒'))
  assert.ok(html.includes('关闭音乐与音效'))
  const later=[{mode:'tour',phase:'end',awards:['card:5:3','card:0:2']}]
  assert.equal(choose({...ui,rows:later}),html)
  assert.doesNotMatch(html,/bonus:tactic:audition/)
})

test('异画切换与选卡焦点各自独立，两套共十六张图不串格',()=>{
  const awards=Array.from({length:42},(_,i)=>'card:'+i+':4')
  for(const variant of [0,5]){
    const html=album({...view(9,awards),variant})
    const actions=html.match(/data-act="variant:[^"]+"/g)
    assert.equal(actions.length,10)
    assert.equal(new Set(actions).size,10)
    assert.equal(new Set(html.match(/background-position:[^"]+/g)).size,8)
  }
})

import {result} from '../table.mjs'
test('正式终局展示新增卡级、异画与成就，重复领取和复盘都不再提示',()=>{
  const s={mode:'tour',phase:'end',victory:false,reason:'主动退赛',month:1,wins:1,losses:0,
    squad:[],score:0,rival:{boss:-1,name:'客队'},awards:['card:0:4','secret:solo']}
  const ui=view(8)
  const html=result(s,ui)
  assert.ok(html.includes('轨道投手')&&html.includes('独角戏')&&html.includes('隐藏卡'))
  assert.doesNotMatch(result(s,ui,true),/轨道投手|独角戏/)
  assert.doesNotMatch(result(s,view(8,s.awards)),/轨道投手|独角戏/)
})

test('图鉴三大类中的每一页均可独立选卡，详情与选中项同步',()=>{
  for(const tabs of [[0,1,5],[6,3,2,11],[8,9,4,10,7]]){
    for(const tab of tabs){
      const html=album({...view(tab),entry:1,variant:1})
      const [head,detail]=html.split('<aside')
      assert.equal(head.match(/:group"/g).length,3)
      for(const id of tabs)assert.ok(head.includes('data-act="album:'+id+'"'))
      const current=head.match(/data-act="(?:entry|variant):1"[^>]*aria-pressed="true".*?<b>(.*?)<\/b>/)
      assert.ok(current,tab)
      assert.ok(detail.includes('<h2>'+current[1]),tab)
      assert.doesNotMatch(html,/undefined|NaN/)
    }
  }
})

test('球场和鸡群的卡片、详情分别使用对应的独立图标',()=>{
  const [cards,detail]=album(view(1)).split('<aside')
  for(const part of [cards,detail])assert.match(part,/class="traitIcon" src="art\/trait-court.webp"/)
  const flock=album({...view(1),entry:1}).split('<aside')[1]
  assert.doesNotMatch(flock,/trait-court/)
  for(const part of [cards,flock])assert.ok(part.includes('art/trait-flock.webp'))
})

import {gear} from '../gear.mjs'
import {weapons} from '../weapons.mjs'
import {duets} from '../duets.mjs'
import {traits} from '../roster.mjs'
import {perks} from '../perks.mjs'

test('279 个图鉴图标各自独立，卡片与详情指向同一张图集中的同一格',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  const icons=new Set()
  for(const [tab,list] of [[1,traits],[5,duets],[3,gear],[6,weapons],[2,Object.values(perks)]]){
    const cards=[...album(view(tab)).matchAll(/<span class="bookThumb">(.*?)<\/span><span><b>(.*?)<\/b>/g)]
    assert.equal(cards.length,list.length)
    for(const [entry,[,art,name]] of cards.entries()){
      assert.equal(name,list[entry].name??list[entry])
      const detail=album({...view(tab),entry}).split('<aside')[1]
      assert.ok(detail.includes(art),name)
      const file=art.match(/art\/[\w-]+\.webp/)[0]
      assert.ok(manifest.includes(file),file)
      icons.add(file+' '+(art.match(/background-position:[^"]+/)?.[0]??''))
    }
  }
  assert.equal(icons.size,279)
})

test('装备与合成材料可以双向查询，同种散件保留两份',()=>{
  for(const g of gear){
    const detail=album({...view(3),entry:g.id}).split('<aside')[1]
    const ids=Array.from(detail.matchAll(/data-act="recipe:(\d+)"/g),m=>Number(m[1]))
    assert.deepEqual(ids,g.id>=10?g.parts:gear.filter(o=>o.id>=10&&o.parts.includes(g.id)).map(o=>o.id))
  }
})

test('阵容徽章、羁绊图鉴和技能图谱共用十二枚图标',()=>{
  const {nodes}=skillData()
  const cards=album(view(1))
  for(const [i,t] of traits.entries()){
    const [path,cols,slot]=nodes['t'+i].i
    const html=badge(t)
    assert.ok(html.includes(path),t)
    assert.ok(cards.includes(html.split('>')[1]+'>'),t)
    if(cols>1)assert.ok(html.includes('data-trait-icon="'+slot+'"'),t)
  }
})

test('队员、羁绊和合拍详情每格至少 512 像素，卡片与详情使用同一格',()=>{
  const files=new Map()
  const dims=path=>{
    if(!files.has(path)){
      const bytes=readFileSync(new URL('../'+path,import.meta.url))
      const extended=bytes.toString('ascii',12,16)==='VP8X'
      files.set(path,extended?[bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1]:[bytes.readUInt16LE(26)&16383,bytes.readUInt16LE(28)&16383])
    }
    return files.get(path)
  }
  for(const [tab,count] of [[0,42],[1,12],[5,38]]){
    const seen=new Set()
    for(let entry=0;entry<count;entry++){
      const [cards,detail]=album({...view(tab),entry}).split('<aside')
      const path=detail.match(/art\/[\w-]+\.webp/)[0]
      const pos=detail.match(/background-position:([^";]+)/)?.[1]??''
      const [cols,rows]=tab===0?[3,2]:path.includes('book-')?[4,4]:[1,1]
      const [w,h]=dims(path)
      assert.ok(w>=512*cols&&h>=512*rows,path)
      assert.ok(cards.includes(path))
      if(tab===0)assert.ok(detail.includes('data-profile="'+entry+'"'))
      seen.add(path+' '+pos)
    }
    assert.equal(seen.size,count)
  }
})
