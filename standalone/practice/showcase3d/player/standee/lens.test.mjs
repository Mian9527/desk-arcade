import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../../release/public/office/three.js'
import {setupLens,poses,boardSlots} from './lens.mjs'

test('四种画幅内完整展示切边、底座和起跳顶点，落点在画布里',()=>{
  const {from,to}=boardSlots(T)
  for(const [width,height,margin,footer] of [[1920,1080,55,126],[2560,1440,72,165],[390,844,95,145],[844,390,21,75]]){
    const camera=new T.PerspectiveCamera(22,1,.1,100)
    for(const [angle,[yaw,pitch]] of Object.entries(poses)){
      const board=angle==='board'||angle==='cast'
      const shot=angle==='cast'
      const top=shot?Math.max(margin,75):margin
      setupLens(T,camera,{width,height,yaw,pitch,board,shot,top,bottom:footer})
      const points=[[-1.34,3.2,0],[1.34,3.2,0],[-1.34,.2,0],[1.34,.2,0],[0,0,.86],[0,0,-.86],[1.17,0,0]]
      const body=points.map(a=>new T.Vector3(...a))
      if(board)body.forEach(v=>v.add(from))
      if(shot)body.push(from.clone().add(new T.Vector3(0,6.25,0)),to)
      for(const v of body){
        const p=v.project(camera)
        const y=(1-p.y)*height/2
        assert.ok(Math.abs(p.x)<.99&&y>=top-2&&y<height-footer+2,[angle,width,height,p.x,y].join(','))
      }
    }
  }
})

test('手机竖屏试放技能时拉近到交手区域，球和立牌同屏',()=>{
  const {from,to}=boardSlots(T)
  const camera=new T.PerspectiveCamera(22,1,.1,100)
  const [yaw,pitch]=poses.cast
  setupLens(T,camera,{width:390,height:844,yaw,pitch,top:90,bottom:135,board:true,shot:true})
  const px=p=>p.clone().project(camera)
  const head=px(from.clone().add(new T.Vector3(0,6,0)))
  const base=px(from.clone().add(new T.Vector3(0,2.82,0)))
  assert.ok((head.y-base.y)*422>84)
  assert.ok(Math.abs(head.x)<.72&&Math.abs(px(to).x)<.72)
})
