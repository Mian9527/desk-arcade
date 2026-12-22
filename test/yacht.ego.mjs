// Run from a background ego-browser task on a fresh, isolated Yacht game.
export async function checkRoll(page){
  await page.waitForSelector('.yachtDesk:not(.rolling)')
  await page.snapshot()
  if(await page.evaluate(()=>document.querySelector('#y-roll').textContent==='掷骰')){
    await page.click('#y-roll')
    await page.waitForSelector('.personal .yachtDesk:not(.rolling) #y-die2')
  }
  const result=await page.evaluate(()=>{
    document.querySelector('#y-die2').click()
    document.querySelector('#y-roll').click()
    const cup=document.querySelector('.cup')
    const animations=cup.getAnimations({subtree:true})
    const cubes=[...cup.querySelectorAll('.toss .cube')]
    const pinned=cup.children[2],origin=pinned.getBoundingClientRect()
    const matrix=node=>new DOMMatrixReadOnly(getComputedStyle(node).transform)
    let error=0,count=0,drift=0
    for(const ms of [0,55,110,180,260,375,480,600,745,840,900,1000,1150,1350,1499]){
      for(const a of animations){a.pause();a.currentTime=ms}
      const rect=pinned.getBoundingClientRect()
      drift=Math.max(drift,Math.abs(rect.x-origin.x),Math.abs(rect.y-origin.y))
      for(const cube of cubes){
        const m=matrix(cube)
        const lengths=[Math.hypot(m.m11,m.m12,m.m13),Math.hypot(m.m21,m.m22,m.m23),Math.hypot(m.m31,m.m32,m.m33)]
        const css=getComputedStyle(cube)
        const w=parseFloat(css.width),h=parseFloat(css.height)
        const depth=matrix(cube.firstElementChild).m43-matrix(cube.children[1]).m43
        const sides=[w*lengths[0],h*lengths[1],depth*lengths[2]]
        error=Math.max(error,Math.max(...sides)/Math.min(...sides)-1)
        count++
      }
    }
    for(const a of animations)a.play()
    return {count,error,drift}
  })
  if(result.count!==60||!(result.error<.001)||result.drift!==0)throw Error(JSON.stringify(result))
  await page.waitForSelector('.yachtDesk:not(.rolling)')
  return result
}
