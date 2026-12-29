import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../../release/public/office/three.js'
import { createHead } from './head.mjs'

const head=createHead(T)
const shell=head.getObjectByName('porcelain')
const ray=new T.Raycaster()
function measure(mesh,x,y){
  ray.set(new T.Vector3(x,y,2),new T.Vector3(0,0,-1))
  return ray.intersectObject(mesh,false)[0]?.point.z
}
function halfWidth(y){
  let l=0,r=1
  for(let i=0;i<11;i++){
    const mid=(l+r)/2
    if(measure(shell,mid,y)!=null)l=mid
    else r=mid
  }
  return l
}
test('可见额头到下巴长于颊宽，短圆下巴有宽度，能与原身体对接',()=>{
  const box=new T.Box3().setFromObject(head,true)
  assert.ok(Math.abs(box.min.y)<.001 && box.max.y<2.25)
  const width=2*halfWidth(1)
  const hair=head.getObjectByName('silver')
  let forehead=1.2,top=1.85
  for(let i=0;i<8;i++){
    const y=(forehead+top)/2
    if((measure(hair,0,y)??-1)<(measure(shell,0,y)??-2))forehead=y
    else top=y
  }
  assert.ok(forehead/width>1.16&&forehead/width<1.34,'面部长宽比须介于圆脸与狭长脸之间')
  assert.ok(halfWidth(.23)/halfWidth(1)>.616 && halfWidth(.23)/halfWidth(1)<.704,'下巴保留圆弧')
})

test('下颌到太阳穴沿弧线展开，脸颊不外鼓、不出现削直的斜面',()=>{
  const outline=Array.from({length:9},(_,i)=>halfWidth((i+1)/10))
  const spans=outline.slice(1).map((w,i)=>w-outline[i])
  assert.ok(spans.every(s=>s>0))
  assert.ok(spans.every((s,i)=>i===0||spans[i-1]-s>.002))
  assert.ok(outline[8]>outline[6] && outline[8]<halfWidth(1))
})

test('眼窝缓收，喙根与侧面下颌有自然的前后层次',()=>{
  const at=(x,y)=>measure(shell,x,y)
  assert.ok(at(.288,1.12)-at(.288,.937)>.013)
  assert.ok(at(.288,.74)-at(.288,.937)>.026)
  assert.ok(at(0,.615)-at(.176,.615)>.029)
  assert.ok(at(0,.245)<at(0,.53)-.07)
})

test('鸟喙在眼睑下方，嘴角压进脸面，额面与喙之间有连续起伏',()=>{
  const bill=head.getObjectByName('bill'),eyes=head.getObjectByName('enamel')
  const rim=new T.Box3().setFromObject(bill,true)
  const eyeBox=new T.Box3().setFromObject(eyes,true)
  const rootY=(rim.min.y+rim.max.y)/2
  assert.ok(rootY>.57 && rootY<.695 && rim.max.y<eyeBox.min.y)
  assert.ok(rim.max.z-measure(shell,0,rootY)>.125)
  for(const x of [-.28,.28]){
    const eyeZ=measure(eyes,x,.918)
    assert.ok(eyeZ>measure(shell,x,.918) && eyeZ<measure(shell,0,.918))
  }
  const p=bill.geometry.attributes.position
  for(const side of [-1,1]){
    let overlap=false
    for(let i=0;i<p.count;i++){
      if(side*p.getX(i)<.142)continue
      if(p.getZ(i)<measure(shell,p.getX(i),p.getY(i))){overlap=true;break}
    }
    assert.ok(overlap)
  }
})

test('每个瞳孔高光的外缘都接入眼球，近侧面没有独立漂浮的亮片',()=>{
  const eyes=head.getObjectByName('enamel')
  const dots=head.getObjectByName('sparkle')
  const p=dots.geometry.attributes.position
  for(const side of [-1,1]){
    let behind=false,inFront=false
    for(let i=0;i<p.count;i++){
      if(p.getX(i)*side<=0)continue
      const diff=p.getZ(i)-measure(eyes,p.getX(i),p.getY(i))
      assert.ok(Number.isFinite(diff)&&diff<.006)
      if(diff<0)behind=true
      if(diff>0)inFront=true
    }
    assert.ok(behind&&inFront)
  }
})
