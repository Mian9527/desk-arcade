'use strict'
const Optics = (() => {
  // Clockwise from the northwest port. Mirror 0 = /, 1 = backslash.
  function port(n) {
    const i=(n-1)%5
    return [[i,-1,0,1],[5,i,-1,0],[4-i,5,0,-1],[-1,4-i,1,0]][Math.floor((n-1)/5)]
  }
  function trace(n,stars) {
    let [x,y,dx,dy]=port(n)
    let mask=0
    const path=[[x,y,mask]]
    while(true){
      x+=dx
      y+=dy
      path.push([x,y,mask])
      if(x<0||x>4||y<0||y>4){
        const exit=y<0?x+1:x>4?6+y:y>4?15-x:20-y
        return {exit,mask,path}
      }
      const index=stars.findIndex(s=>s?.cell===y*5+x)
      const star=stars[index]
      if(star) mask|=1<<(index%3)
      if(star) [dx,dy]=star.flip?[dy,dx]:[-dy,-dx]
    }
  }
  return {port,trace}
})()
if(typeof module!=="undefined") module.exports=Optics
