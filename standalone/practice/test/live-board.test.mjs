import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {header,table,dropPreview} from '../table.mjs'
import {sample} from '../showcase.mjs'
import * as T from '../../../release/public/office/three.js'
import {arenaView} from '../showcase3d/arena/scene.mjs'
import {hitCell,projectCells} from '../live/stage.mjs'
import {createLiveScore} from '../live/score.mjs'

const view={view:'3d',speed:1,earned:new Set()}
const team=()=>step(start('board',1234,'studio'),'pick',0)

test('从布阵到开战都能切换棋盘，3D 加载期间保留 48 个原生按钮和鼠标操作',()=>{
  const plan=team()
  for(const state of [plan,step(plan,'fight')]){
    assert.match(header(state,view),/data-act="view"[^>]*>2D</)
    const flat={...view,view:'2d'}
    assert.match(header(state,flat),/data-act="view"[^>]*>3D</)
    assert.doesNotMatch(table(state,flat),/class="live-host"/)
    const html=table(state,view)
    const court=html.slice(html.indexOf('id="arena"')).split('</section>')[0]
    assert.match(court,/id="arena">\s*<div class="live-host" aria-hidden="true"><\/div>/)
    const buttons=[...court.matchAll(/<button[^>]*data-pos="(\d+)"[^>]*>/g)]
    assert.deepEqual(buttons.slice(0,48).map(b=>+b[1]),Array.from({length:48},(_,i)=>i))
    assert.equal(buttons.slice(0,48).filter(b=>b[0].includes('data-drag')).length,state===plan?8:0)
    assert.match(buttons[18][0],/aria-label="篮球练习生/)
  }
})

test('救场待播及本拍已放时不可重复触发，最后一击不可抢拍，录像无无效战斗控件',()=>{
  const {before:s}=sample(0,'cue')
  const disabled=key=>new RegExp('data-act="'+key+'"[^>]*disabled')
  for(const mode of ['3d','2d']){
    const ui={...view,view:mode}
    assert.doesNotMatch(table(s,ui),disabled('cue'))
    assert.match(table(s,{...ui,cueUsed:true}),disabled('cue'))
    assert.doesNotMatch(table(s,{...ui,cueUsed:true}),disabled('oneBeat'))
    const last=table(s,{...ui,finishing:true})
    assert.match(last,disabled('cue'))
    assert.match(last,disabled('oneBeat'))
    const watching={...ui,watching:true}
    assert.doesNotMatch(header(s,watching)+table(s,watching),
      /data-act="(cue|oneBeat|speed|view|hold|clarity|skipFight)"/)
  }
})

test('3D 上沿只显示拍数与战报，不抢先替转播镜头揭晓大招和生还人数',()=>{
  const {after:s}=sample(0)
  const html=table(s,view)
  const top=html.slice(html.indexOf('class="centerstage"'),html.indexOf('id="arena"'))
  assert.ok(top.includes('第 '+s.fight.beat+' 拍'))
  assert.match(top,/data-act="readBeat"/)
  assert.doesNotMatch(top,/只因引力|蓄力爆扣|我方|敌方/)
  const flat=table(s,{...view,view:'2d'})
  assert.match(flat.slice(flat.indexOf('class="centerstage"'),flat.indexOf('id="arena"')),/只因引力/)
})

test('桌面 3D 实战和复盘放大后仍有投影和原有操作，布阵和 2D 棋盘始终保留标准布局',()=>{
  const plan=team(),battle=step(plan,'fight')
  const wide={...view,expanded:true,paused:true}
  const normal=header(battle,view)+table(battle,view)
  assert.match(normal,/data-act="expand"[^>]*>放大棋盘</)
  assert.doesNotMatch(normal,/class="battling [^"]*expanded/)
  const zoom=header(battle,wide)+table(battle,wide)
  assert.match(zoom,/data-act="expand"[^>]*>恢复布局</)
  assert.match(zoom,/class="battling [^"]*expanded/)
  for(const key of ['cue','hold','oneBeat','view','speed','clarity','readBeat','skipFight'])
    assert.ok(zoom.includes('data-act="'+key+'"'),key)
  assert.match(zoom,/继续/)
  const replay={...wide,watching:true}
  const screen=header(battle,replay)+table(battle,replay)
  assert.match(screen,/class="battling [^"]*expanded/)
  assert.match(screen,/class="live-host"/)
  assert.doesNotMatch(screen,/data-act="(expand|cue|readBeat)"/)
  for(const [s,ui] of [[plan,wide],[battle,{...wide,view:'2d'}]])
    assert.doesNotMatch(header(s,ui)+table(s,ui),/data-act="expand"|class="battling [^"]*expanded/)
})

// 代替 Node 没有的 DOM 和样式存储，镜头、格子、按钮顺序与命中检测均为真实代码。
function mount(html){
  const buttons=[...html.matchAll(/<button[^>]+data-pos="(\d+)"[^>]*>([\s\S]*?)<\/button>/g)].slice(0,48)
    .map(([,pos,body])=>{
      const attributes={}
      const ink={setAttribute(k,v){attributes[k]=v}}
      const name=body.match(/class="tokenName">([^<]+)/)?.[1]
      const nodes={'.tile polygon':body.includes('<polygon')&&ink,'.tokenName':name&&{textContent:name},
        '.captag':body.includes('class="captag"')}
      return {dataset:{pos},style:{setProperty(k,v){this[k]=v}},querySelector:sel=>nodes[sel],attributes,body}
    })
  const parentElement={querySelectorAll:sel=>sel.includes('.cell')?buttons:[]}
  return {buttons,parentElement}
}

test('镜头尺寸改变后，48 个键盘按钮、指针落点及梯形边缘仍与球场逐格吻合',async()=>{
  const {projectBoard}=await import('../live/board.mjs')
  const view3=arenaView(T),model={userData:{height:1.1}}
  const state=team()
  const host=mount(table(state,view))
  for(const [w,h] of [[1010,664],[1350,886]]){
    view3.resize(w,h)
    const cells=projectCells({...view3,models:new Map(state.squad.map(u=>[u.uid,model]))},
      state.squad.map(u=>({...u,hp:1})))
    projectBoard(cells,host)
    for(const {dataset:{pos},style,attributes} of host.buttons){
      const x=parseFloat(style.left),y=parseFloat(style.top)
      const width=parseFloat(style.width),height=parseFloat(style.height)
      assert.ok(width>=24&&height>=24&&x>=0&&y>=0&&x+width<=w&&y+height<=h)
      assert.equal(hitCell(cells,x+width/2,y+height/2),+pos)
      const points=attributes.points.split(' ').map(pair=>pair.split(',').map(Number))
      assert.equal(points.length,4)
      for(const [i,[px,py]] of points.entries()){
        const [a,b]=cells[pos].points[i]
        assert.ok(Math.hypot(px+x-a,py+y-b)<.1)
      }
    }
  }
})

test('同列密排的名字避开前排脸部，同时保留星级、队长、装备和所选角色的射程',async()=>{
  const {projectBoard}=await import('../live/board.mjs')
  const s=step(step(team(),'equip',[0,18]),'move',[2,26])
  const html=table(s,{...view,selected:18}),host=mount(html)
  const {body,style}=host.buttons[18]
  assert.match(body,/class="stars">★★/)
  for(const label of ['篮球练习生','captag','worn'])assert.ok(body.includes(label))
  assert.match(html,/class="cell [^"]*inReach/)
  const camera=arenaView(T)
  camera.resize(1010,664)
  const model={userData:{height:1.1}}
  const cells=projectCells({...camera,models:new Map(s.squad.map(u=>[u.uid,model]))},
    s.squad.map(u=>({...u,hp:1})))
  projectBoard(cells,host)
  const center=cells[18].y+parseFloat(style['--tag-shift'])
  assert.ok(center>cells[18].face[1]+20)
  assert.ok(center<cells[26].face[1]-20)
})

test('四行以上连续立牌在空侧展示名签，不跨半场，也不挤占同一行的其他角色或条目',async()=>{
  const {projectBoard}=await import('../live/board.mjs')
  const s=team(),host=mount(table(s,view)),camera=arenaView(T)
  const units=createLiveScore(null,s).match.initial.units
  const models=new Map(units.map(u=>[u.uid,{userData:{height:1.1}}]))
  for(const [w,h] of [[1010,664],[1350,886]]){
    camera.resize(w,h)
    const cells=projectCells({...camera,models},units)
    projectBoard(cells,host)
    const used=new Set()
    for(const button of host.buttons){
      const p=+button.dataset.pos,side=button.dataset.tagSide
      if([6,14,22,30].includes(p))assert.ok(side,'竖排 '+p)
      if(!side)continue
      const other=p+(side==='right'?1:-1)
      assert.equal(Math.floor(p/4),Math.floor(other/4))
      assert.ok(!cells[other].face&&!used.has(other))
      used.add(other)
    }
  }
})

test('拖动、落子再到窗口缩放，横竖斜三种合拍线的标记都落在对应搭档之间',async()=>{
  const {projectBoard}=await import('../live/board.mjs')
  const s=step(start('board',17,'rush'),'pick',0)
  const camera=arenaView(T)
  for(const dest of [26,19,18]){
    const drag=dropPreview(s,'move',[17,dest])
    const dropped=table(step(s,'move',[17,dest]),view)
    assert.match(drag.text,/鹅来运转/)
    assert.ok(dropped.includes(drag.links))
    const match=drag.links.match(/<g[^>]*data-a="(\d+)" data-b="(\d+)"/)
    assert.ok(match)
    const [,a,b]=match
    assert.deepEqual(new Set([+a,+b]),new Set([dest,27]))
    const path={},coin={}
    const node=out=>({setAttribute(k,v){out[k]=v}})
    const group={dataset:{a,b},querySelectorAll:()=>[node(path)],querySelector:()=>node(coin)}
    const svg={removeAttribute(){},querySelectorAll:()=>[group]}
    const board={querySelectorAll:sel=>sel.includes('.links')?[svg]:[]}
    for(const [w,h] of [[1010,664],[1350,886]]){
      camera.resize(w,h)
      const cells=projectCells({...camera,models:new Map()},[])
      projectBoard(cells,{parentElement:board})
      const x=+coin.cx,y=+coin.cy
      assert.ok(path.d&&!path.d.includes('NaN'))
      for(const p of [dest,27])assert.ok(Math.hypot(x-cells[p].x,y-cells[p].y)<h*.106)
      if(dest===19)assert.ok(Math.abs(x-cells[dest].x)>w*.025,'同列时绕开前排角色')
    }
  }
})
