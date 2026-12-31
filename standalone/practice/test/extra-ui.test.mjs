import test from 'node:test'
import assert from 'node:assert/strict'
import {homePage,choose,resumeButton} from '../ui.mjs'
import {start,step} from '../rules.mjs'
import {record,history} from '../archive.mjs'
import {header,result,scouting} from '../table.mjs'
import {pilot} from './pilot.mjs'

const ui={rows:[],earned:new Set(),leader:0,mode:'brawl',level:1}

test('首页保留单机入口，网页可进好友联机，离线文件标明仅单机',()=>{
  for(const [protocol,enabled] of [['http:',true],['https:',true],['file:',true],['http:',false]]){
    const html=homePage(ui,protocol,enabled)
    assert.match(html,/data-act="new"/)
    if(protocol==='file:'||!enabled){
      assert.doesNotMatch(html,/data-act="online"/)
      assert.match(html,/仅单机/)
    }else assert.match(html,/data-act="online"[^>]*>.*好友联机/)
  }
})

test('有无续局时首页入口均不重复，右上角只放奖章、音乐盒和音量',()=>{
  const saved=step(start('home-resume',19,'tour'),'pick',0)
  const actions=html=>Array.from(html.matchAll(/data-act="([^"]+)"/g),m=>m[1])
  for(const rows of [[],[saved]]){
    const html=homePage({...ui,rows},'http:',true)
    const tools=html.match(/<div class="homeTools">[\s\S]*?<\/div>/)
    assert.ok(tools)
    assert.deepEqual(actions(tools[0]),['album:4','jukebox','sound'])
    assert.deepEqual(actions(html.replace(tools[0],'')),[
      'new','album','skillMap',...rows.map(s=>'resume:'+s.id),'online','records','daily'
    ])
  }
})

test('可选随机大乱斗，开局与继续时都看得到模式',()=>{
  const html=choose(ui)
  assert.match(html,/data-act="mode:brawl"[^>]*aria-pressed="true"[^>]*>.*随机大乱斗.*每月/)
  assert.doesNotMatch(html,/data-act="floors"/)
  const s=step(start('brawl-resume',42,'brawl'),'pick',0)
  assert.match(resumeButton({rows:[s]}),/大乱斗.*第 1 月/)
})

test('大乱斗逐步还原十个月，复盘选人、布阵、侦察与结算显示原月规则和反制',()=>{
  const first=start('brawl-replay',42,'brawl')
  let s=step(first,'pick',0)
  const log=[record(null,first,'start'),record(first,s,'pick',0)]
  for(const {action,input,state} of pilot(s,{talent:'strong'})){
    log.push(record(s,state,action,input))
    s=state
  }
  const frames=history(JSON.parse(JSON.stringify(log)),s.seq)
  assert.equal(frames.at(-1).phase,'end')
  const watching={...ui,watching:true}
  const plans=new Map(frames.filter(x=>x.phase==='plan').map(x=>[x.month,x]))
  assert.equal(plans.size,10)
  for(const x of plans.values()){
    for(const html of [header(x,ui),header(x,watching),scouting(x)]){
      assert.ok(html.includes(x.brawl.name),x.brawl.name)
      assert.ok(html.includes(x.brawl.text),x.brawl.text)
    }
  }
  assert.ok(choose({...watching,brawl:frames[1].brawl}).includes(frames[1].brawl.name))
  assert.ok(result(s,watching,true).includes(s.brawl.text))
})
