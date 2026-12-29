import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import {createRequire} from 'node:module'
import {fitFigure,arrangeCamera,views,details} from './lens.mjs'
import {createPlayer as previous} from './previous.mjs'

test('展示页与原战场分开，单人视图只暴露本身模块和既有素材',()=>{
  const {assets}=createRequire(import.meta.url)('../server.cjs')
  const served=assets()
  assert.ok(served.has('/showcase3d/player/index.html'))
  assert.ok(served.has('/showcase3d/player/view.mjs'))
  assert.ok(!served.has('/showcase3d/player/view.test.mjs'))
  assert.ok(served.has('/showcase3d/three.js'))
})

test('棋盘机位保留正面摄影棚的角色比例，按实战一格和实物身高关系缩小',()=>{
  const camera=new T.PerspectiveCamera(20,1,.18,80)
  const size=(board,zoom=1)=>{
    const [yaw,pitch]=views[board?'board':'front']
    arrangeCamera(T,camera,{width:1920,height:1080,yaw,pitch,board,zoom})
    return new T.Vector3(0,3.2,0).project(camera).y-new T.Vector3(0,0,0).project(camera).y
  }
  const shelf=size(false),court=size(true)
  assert.ok(court>.2&&court<shelf*.34)
  assert.ok(Math.abs(size(true,1.6)/court-1.6)<.001)
})

test('上次交付的圆脸篮球手保留独立手套和球鞋，双脚贴地，放大至同高',()=>{
  const figure=fitFigure(T,previous(T))
  const bounds=new T.Box3().setFromObject(figure,true)
  assert.ok(Math.abs(bounds.min.y)<1e-5)
  assert.ok(Math.abs(bounds.max.y-3.2)<1e-5)
})

test('四种画幅四个机位中，新旧共用镜头范围，头脚始终在安全区内',()=>{
  for(const [width,height] of [[1920,1080],[2560,1440],[390,844],[844,390]]){
    const camera=new T.PerspectiveCamera()
    for(const [name,[yaw,pitch]] of Object.entries(views)){
      arrangeCamera(T,camera,{width,height,yaw,pitch,board:name==='board'})
      for(const [x,y,z] of [[0,3.2,0],[-.46,0,.33],[.46,0,.33],[1.45,1.45,.34],[-1,1.5,.16]]){
        const pixel=new T.Vector3(x,y,z).project(camera)
        assert.ok(Math.abs(pixel.x)<.98&&Math.abs(pixel.y)<.98,JSON.stringify({width,height,yaw,pitch,x,y,z,pixel}))
      }
    }
  }
})

test('正面和侧后近景围绕所选部位旋转，画面中心的双手及面部可继续放大',()=>{
  const targets={face:[-.06,2.29,.32],right:[-.57,.976,.36],left:[1,1.1,.54]}
  for(const [width,height] of [[1920,1080],[390,844],[844,390]]){
    for(const [part,xyz] of Object.entries(targets)){
      const [angle,pitch]=details[part]
      const camera=new T.PerspectiveCamera()
      for(const yaw of [angle,angle+108]){
        const project=zoom=>{
          arrangeCamera(T,camera,{width,height,yaw,pitch,part,zoom})
          const p=new T.Vector3(...xyz).project(camera)
          const top=new T.Vector3(...xyz).add(new T.Vector3(0,part==='face'?.56:.15,0)).project(camera)
          assert.ok(Math.abs(p.x)<.32&&Math.abs(p.y)<.34,part)
          return top.y-p.y
        }
        const original=project(1)
        assert.ok(original>.1&&original<.9,part)
        assert.ok(project(1.5)>original*1.4)
      }
    }
  }
})

test('窗口接近方形时，地台底边仍在两行控制按钮上方',()=>{
  const camera=new T.PerspectiveCamera()
  for(const [width,height] of [[360,360],[640,600]]){
    arrangeCamera(T,camera,{width,height,yaw:0,pitch:8,clearance:128})
    const rim=new T.Vector3(0,-.213,1.42).project(camera)
    assert.ok((1-rim.y)*height*.5<height-115)
  }
})
