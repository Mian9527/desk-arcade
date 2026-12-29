import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {createStage,hitCell,projectCells} from '../live/stage.mjs'
import {createPlayer} from '../live/play.mjs'
import {start,step} from '../rules.mjs'

// 用真实相机投影和画布尺寸验证输出，Node 环境不打开 WebGL 上下文。
class Surface {
  constructor({canvas}){this.canvas=canvas}
  ratio=1
  setPixelRatio(ratio){this.ratio=ratio}
  setSize(w,h){this.setDrawingBufferSize(w,h,this.ratio)}
  setDrawingBufferSize(w,h,ratio){
    this.canvas.width=Math.floor(w*ratio)
    this.canvas.height=Math.floor(h*ratio)
    this.canvas.changes++
  }
  render(){}
  dispose(){}
}

function stage(t,dpr=1){
  const original=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')
  Object.defineProperty(globalThis,'devicePixelRatio',{value:dpr,configurable:true})
  const canvas={changes:0}
  const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const arena=createStage({...T,WebGLRenderer:Surface},{canvas,venue:new T.Group(),load:async()=>ink})
  t.after(()=>{
    arena.dispose()
    if(original)Object.defineProperty(globalThis,'devicePixelRatio',original)
    else delete globalThis.devicePixelRatio
  })
  return {arena,canvas}
}

test('桌面 1 倍屏精绘普通对战与图鉴，反复排版不重建画布，大屏遵守像素预算',t=>{
  const {arena,canvas}=stage(t)
  for(const [w,h] of [[870,575],[1380,860],[1890,998],[1920,1200],[2510,1330],[3840,2160]]){
    arena.resize(w,h)
    assert.ok(canvas.width>=1.35*w||canvas.width*canvas.height>3680000,w+'×'+h+' 采样不足')
    assert.ok(canvas.width*canvas.height<=3700000)
    assert.ok(Math.abs(canvas.width*h/w-canvas.height)<1)
    const changes=canvas.changes
    arena.resize(w,h)
    arena.resize(0,0)
    assert.equal(canvas.changes,changes)
    const center=arena.project(new T.Vector3())
    assert.ok(Math.abs(center.x-w/2)<.001)
  }
})

test('暂停与偶发慢帧不降采样，持续跟不上时只回到原生分辨率一次，播放时钟不中断',async t=>{
  const {arena,canvas}=stage(t,1.25)
  let now=0,frame=null,time=0
  const document=new EventTarget()
  document.createElement=()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})
  const player=createPlayer(()=>arena,()=>({update(){},dispose(){}}),{onPaint:ctx=>time=ctx.time},{
    document,performance:{now:()=>now},matchMedia:()=>new EventTarget(),
    requestAnimationFrame(cb){frame=cb;return 1},cancelAnimationFrame(){frame=null},
    ResizeObserver:class{observe(){}disconnect(){}}
  })
  t.after(()=>player.dispose())
  const host={clientWidth:1200,clientHeight:800,replaceChildren(){}}
  const plan=step(start('sampling',23,'studio'),'pick',0)
  const prior=step(step(step(plan,'fight'),'tick'),'tick')
  await player.show(host,prior,step(prior,'tick'),{speed:.5,paused:true})
  const tick=ms=>{now+=ms;frame(now)}
  const high=canvas.width
  for(let i=0;i<24;i++){
    player.update({paused:true})
    tick(1000)
  }
  assert.equal(time,0)
  player.update({paused:false})
  tick(80)
  for(let i=0;i<20;i++)tick(16)
  assert.equal(canvas.width,high)
  const changes=canvas.changes
  for(let i=0;i<30;i++)tick(50)
  assert.ok(high>canvas.width)
  assert.equal(canvas.width,1500)
  assert.equal(canvas.height,1000)
  for(let i=0;i<30;i++)tick(16)
  assert.equal(canvas.changes,changes+1)
  assert.ok(Math.abs(time-1.19)<.0001)
})

test('常规与放大镜头让出转播栏和救场键，棋盘、两侧篮架与 48 个可点击地格完整入镜',t=>{
  const {arena,canvas}=stage(t,2)
  arena.resize(870,575)
  assert.deepEqual([canvas.width,canvas.height],[1740,1150])
  // 普通和 F 画布的可用尺寸，覆盖 1080p、1440p 和偏高桌面窗口。
  for(const [screenW,screenH,w,h,coverage] of [
    [1920,1080,1380,860,.25],[1920,1080,1890,996,.33],
    [2560,1440,1880,1200,.26],[2560,1440,2520,1340,.34],
    [1721,1261,1410,1060,.25],[1721,1261,1690,1170,.36]
  ]){
    arena.resize(w,h)
    assert.ok(canvas.width*canvas.height<=3700000)
    const cells=projectCells(arena,[])
    const [nw,ne,se,sw]=[cells[0].points[0],cells[7].points[1],cells[47].points[2],cells[40].points[3]]
    const area=((ne[0]-nw[0])+(se[0]-sw[0]))*(se[1]-ne[1])/2
    assert.ok(area>=screenW*screenH*coverage,w+'×'+h+' 棋盘过小')
    assert.ok(nw[1]>110&&sw[1]<h-100)
    for(const cell of cells)assert.equal(hitCell(cells,cell.x,cell.y),cell.pos)
    for(const dir of [-1,1]){
      for(const [x,y,z] of [[5.24,-.13,.55],[4.98,1.8,.52],[5.13,-.09,2.8],[4.27,-.33,3.3]]){
        const p=arena.project(new T.Vector3(dir*x,y,z))
        assert.ok(p.visible&&p.x>4&&p.x<w-4)
      }
    }
  }
})
