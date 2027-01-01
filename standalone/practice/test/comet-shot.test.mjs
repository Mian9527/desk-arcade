import test from 'node:test'
import assert from 'node:assert/strict'
import {cometPose} from '../attack-art.mjs'

/**
 * 核对彗尾发射姿态：中段三颗行星分位绕行、融合后离环飞出、收势回落，左右朝向与倒序重采一致。
 * q 为起手到命中，范围 0..1；dir 为朝向，取 ±1；rest 为命中到收势，范围 0..1。
 * 返回值无意义；断言失败时由 node:test 抛出。
 */
test('彗尾发射中段三星分位，融合后飞出，收势回落，左右与倒放一致',()=>{
  /**
   * 采样指定进度与朝向的彗尾姿态。
   * @param {number} q 起手到命中进度，范围 0..1。
   * @param {number} dir 朝向，取 ±1。
   * @param {number} [rest=0] 命中到收势进度，范围 0..1。
   * @returns {{planets:Array<{x:number,y:number}>,radius:number,travel:number,lift:number}} 行星、半径、飞行进度和抬升。
   * @throws {TypeError} cometPose 未导出或返回值不是对象时抛出。
   */
  const pose=(q,dir,rest=0)=>cometPose(q,dir,rest)
  for(const dir of [-1,1]){
    const orbit=pose(.32,dir)
    assert.ok(Array.isArray(orbit.planets))
    assert.equal(orbit.planets.length,3)
    for(const p of orbit.planets){
      assert.equal(typeof p.x,'number')
      assert.equal(typeof p.y,'number')
    }
    const [a,b,c]=orbit.planets
    assert.ok(a.x!==b.x||a.y!==b.y)
    assert.ok(a.x!==c.x||a.y!==c.y)
    assert.ok(b.x!==c.x||b.y!==c.y)
    assert.ok(orbit.lift>0)
    const fuse=pose(.6,dir)
    assert.ok(Array.isArray(fuse.planets))
    assert.equal(fuse.planets.length,0)
    assert.ok(fuse.radius>0)
    assert.equal(fuse.travel,0)
    const flight=pose(.82,dir).travel
    assert.ok(flight>0&&flight<1)
    assert.equal(pose(1,dir).travel,1)
    assert.equal(pose(1,dir,1).lift,0)
    const frames=[[.32,0],[.6,0],[.82,0],[1,0],[1,1]]
    const poses=frames.map(([q,rest])=>pose(q,dir,rest))
    assert.deepEqual(frames.slice().reverse().map(([q,rest])=>pose(q,dir,rest)),poses.slice().reverse())
  }
})
