import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {travelNote,trip} from '../ui.mjs'
import {start,step} from '../rules.mjs'
import {heroes,traitText} from '../roster.mjs'
import {dossier,synergyInfo} from '../table.mjs'

test('片场手记保留约定与配方提示，终局可以回看沿途选择',()=>{
  const travel={headline:'大鹅捡到一顶假发',hint:'带上圆的和两根长的',history:['第 2 月 · 只剪最后一撮','第 3 月 · 武馆归来']}
  assert.equal(travelNote({mode:'studio'}),'')
  const note=travelNote({travel})
  assert.ok(note.includes(travel.headline)&&note.includes(travel.hint))
  assert.ok(!note.includes(travel.history[0]))
  const end=travelNote({travel},true)
  for(const record of travel.history)assert.ok(end.includes(record))
})

test('地图上月邀约标注原始月份，以免把本月武馆邀请看成下月',()=>{
  const headline='大鹅剪出「唱跳」。下月凭发票拜师'
  const history=['2 月 · '+headline]
  const note=travelNote({phase:'route',month:3,travel:{headline,history}})
  assert.ok(note.includes(history[0]))
})

test('在路线卡选择具体队员，三处目的地和下一站均可辨认，缺钱时明示原因',()=>{
  const s=step(start('map',21,'rush'),'pick',0)
  Object.assign(s,{month:2,phase:'route',routes:[0,12,11]})
  const map=trip(s)
  for(const label of ['便利店','理发店','外景地','武馆','2 金','→'])assert.ok(map.includes(label),label)
  assert.match(map,/<select [^>]*data-target="1"/)
  for(const u of s.squad)assert.ok(map.includes('value="'+u.uid+'"'))
  assert.equal(map.match(/data-act="route:/g).length,3)
  for(const u of s.squad){
    const html=trip(s,u.uid)
    const [,from,to]=html.match(/selected[^>]*data-detail="换出 · (\S+)　[^"]*换入 · (\S+)　/)
    const preview=html.match(/<small aria-live="polite">([^<]+)<\/small>/)[1]
    assert.equal(from,u.hair||heroes[u.id].tags.at(-1))
    assert.equal(preview,'换出 · '+from+'　'+traitText[from]+'\n换入 · '+to+'　'+traitText[to])
  }
  const poor=trip({...s,gold:0})
  assert.match(poor,/data-act="route:1"[^>]*disabled/)
  assert.match(poor,/不足|不够|缺|还差/)
})

test('武馆与拳击馆同屏时分用不同图集，假发支线四站各用一幅无角标插画',()=>{
  const s=step(start('art',21,'rush'),'pick',0)
  const positions=['0% 0%','100% 0%','0% 100%','100% 100%']
  for(const [i,position] of positions.entries()){
    const map=trip({...s,phase:'route',routes:[3,12+i,7]})
    const cards=Array.from(map.matchAll(/<div class="illustration"[^>]*>(.*?)<\/div>/g),m=>m[1])
    assert.equal(cards.length,3)
    assert.match(cards[1],/class="venue branch"/)
    assert.ok(cards[1].includes('background-position:'+position))
    assert.doesNotMatch(cards[1],/<svg/)
    assert.match(cards[2],/class="venue" style="background-position:100% 50%"/)
  }
  const css=readFileSync(new URL('../route.css',import.meta.url),'utf8')
  assert.match(css,/\.venue\.branch\s*\{[^}]*url\(art\/route\.webp\)/)
})

test('换人拜师可查看新招说明、所选编号和学费，重绘显示保留指定人选',()=>{
  const s=step(start('lesson',21,'rush'),'pick',0)
  Object.assign(s,{month:3,phase:'route',routes:[0,13,10]})
  s.travel.owner=s.squad[0].uid
  const pupil=s.squad[1]
  const map=trip(s,pupil.uid)
  assert.ok(map.includes('value="'+pupil.uid+'" selected'))
  assert.ok(map.includes('5 金'))
  assert.ok(heroes.some(h=>map.includes(h.desc)))
})

test('队员资料和八人羁绊来源同步理发，已继承的招式仅在装备时标为学招',()=>{
  const s=step(start('lesson-profile',21,'rush'),'pick',0)
  const u=s.squad[0]
  Object.assign(u,{hair:'唱跳',learned:[2],moveId:2})
  const bio=dossier(s,u)
  assert.match(bio,/已理发/)
  assert.ok(bio.includes('学 · '+heroes[2].skill))
  assert.match(synergyInfo(s,'唱跳'),/data-act="bio:0"[^>]*aria-pressed="true"/)
  u.moveId=u.id
  assert.ok(!dossier(s,u).includes('学 · '))
})
