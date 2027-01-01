import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {damage,fightNews,table} from '../table.mjs'
import {face} from '../ui.mjs'

function rehearsal(){
  return step(step(step(start('game',23,'studio'),'pick',1),'setBoss',12),'fight')
}

test('排行小头像用原图采样，鸡皇沿用立牌，篮球练习生沿用场上立牌',()=>{
  const markup=damage(rehearsal())
  assert.equal(markup.match(/<img /g)?.length,8)
  assert.match(markup,/data-print="1"[^>]*><img [^>]*src="showcase3d\/arena\/prints\/u1.png"/)
  assert.ok(markup.includes('src="showcase3d/player/standee-print.png"'))
  assert.match(face(8),/data-print="8".*art\/u8\.webp/)
  assert.doesNotMatch(face(0)+face(1),/<img /)
})

test('单文件的救场、战报出手与命中头像都使用本地原图，回看保留战报并隐藏救场',t=>{
  const s=rehearsal()
  globalThis.localArt={'art/cues.png':'blob:cue','showcase3d/arena/prints/u1.png':'blob:leader','showcase3d/player/standee-print.png':'blob:cast'}
  t.after(()=>{delete globalThis.localArt})
  const live=table(s,{view:'3d'})
  assert.match(live.match(/data-act="cue".*?<\/button>/)?.[0]||'',/class="cueArt face".*blob:cue.*3 拍后就绪/)
  const hit=step(step(step(step(start('game',23,'studio'),'pick',0),'eight','球场'),'fight'),'tick')
  const news=fightNews(hit)
  assert.match(news,/<h4><span [^>]*><img alt=""/)
  assert.match(news,/class="impact [^"]+"><span [^>]*><img alt=""/)
  const replay=table(hit,{view:'3d',watching:true})
  assert.ok(replay.includes(news))
  assert.ok(!replay.includes('data-act="cue"'))
})

test('读谱点名允许名单换行，倒计时和 Q 提示各自成组，复盘只保留倒计时',()=>{
  let s=rehearsal()
  for(let i=0;i<3;i++)s=step(s,'tick')
  const warning=view=>table(s,{view:'3d',...view}).split('role="status"').at(-1).split('</aside>')[0]
  assert.match(warning(),/已锁定.*<strong>还剩 3 拍<\/strong>.*<strong>按 Q 打断<\/strong>/)
  assert.match(warning({watching:true}),/<strong>还剩 3 拍<\/strong>/)
  assert.doesNotMatch(warning({watching:true}),/按 Q 打断/)
  assert.match(warning({view:'2d'}),/已锁定　还剩 3 拍　按 Q 打断/)
})
