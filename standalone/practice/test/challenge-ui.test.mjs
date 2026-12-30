import test from 'node:test'
import assert from 'node:assert/strict'
import {endingScene,floorInfo,floorPicker} from '../challenge-ui.mjs'
import {album,choose,records,resumeButton} from '../ui.mjs'
import {challenges} from '../challenge.mjs'
import {secretEndings} from '../honors.mjs'

test('单场获胜、退赛和淘汰不播放隐藏结局',()=>{
  for(const s of [{phase:'result',victory:true},{phase:'end',victory:false}]){
    assert.equal(endingScene(s,{}),'')
  }
})

test('只有生涯可选规则挑战，开局、继续及录像可辨认层号',()=>{
  const ui={leader:0,mode:'tour',level:1,rows:[],challenge:20}
  assert.match(choose(ui),/data-act="floors"[^>]*>[^<]*挑战[^<]*20 层/)
  for(const mode of ['daily','rush','endless'])assert.doesNotMatch(choose({...ui,mode}),/data-act="floors"/)
  ui.rows=[{id:'42-test',leader:0,mode:'tour',difficulty:1,challenge:20,phase:'plan',month:3,seq:82}]
  assert.match(records(ui),/20 层/)
  assert.match(resumeButton(ui),/20 层/)
})

test('可直接预览全部二十层，当前新增规则与已叠加对策始终可读',()=>{
  for(let level=0;level<=20;level++){
    const panel=floorPicker(level)
    assert.equal(panel.match(/data-act="floor:\d+"/g).length,21)
    assert.ok(panel.includes('data-act="applyFloor"'))
    assert.match(panel,new RegExp('data-act="floor:'+level+'"[^>]*aria-pressed="true"'))
    for(const entry of challenges) {
      assert.equal(panel.includes(entry.rule),entry.level<=level)
      assert.equal(panel.includes(entry.counter),entry.level<=level)
    }
  }
})

test('八张结局线索不会提前揭晓标题，通关后可查达成条件；普通收束不占席位',()=>{
  const ui={tab:7,earned:new Set(),rows:[]}
  const hidden=album(ui)
  const scenes=new Set()
  for(const item of secretEndings){
    assert.ok(album({...ui,entry:secretEndings.indexOf(item)}).includes(item.hint))
    assert.ok(!hidden.includes(item.name))
    const s={mode:'tour',phase:'end',victory:true,reason:item.name}
    ui.rows.push(s)
    const scene=endingScene(s,ui)
    assert.ok(scene.includes(item.goal)&&scene.includes(item.encore))
    assert.equal(endingScene(s,{...ui,watching:true}),scene)
    scenes.add(scene.match(/data-scene="(\w+)"/)[1])
  }
  assert.equal(scenes.size,8)
  for(const item of secretEndings)assert.ok(album({...ui,entry:secretEndings.indexOf(item)}).includes(item.goal))
  assert.equal(endingScene({phase:'end',victory:true,reason:'全宇宙出道'},ui),'')
})

test('复盘只展示该帧已抽到的通告，局内随时可读各层对策',()=>{
  const state={challenge:10,embargo:1,month:4}
  const first=floorInfo(state)
  assert.match(first,/加急选角/)
  assert.doesNotMatch(first,/新人抢手/)
  assert.ok(first.includes(challenges[9].counter))
  assert.ok(!first.includes(challenges[10].rule))
  assert.equal(first,floorInfo(JSON.parse(JSON.stringify(state))))
})
