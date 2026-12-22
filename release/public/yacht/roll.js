'use strict'
// Visual simulation only. The dice values and scoring stay in the rules engine.
function yachtRoll(spots,width,height,size,random=Math.random){
  const radius=size/2,frames=[],hits=[],rest=60
  const bodies=spots.map(({x,y,held},i)=>{
    if(held)return {x,y,held,vx:0,vy:0,rx:0,ry:0}
    // Launch across the tray, independent of the die's column. Alongside a
    // fixed die, head for open felt first and bank off the cushion with spin.
    const direction=random()<.5?-1:1
    const vertical=random()<.5?-1:1
    const bank=spots[i+direction]?.held
    const speed=Math.max(width,height)*(2.9+random()*1.35)
    const angle=bank?1.36+random()*.18:.22+random()*1.08
    return {x,y,held,vx:direction*Math.cos(angle)*speed,
      vy:vertical*Math.sin(angle)*speed,rx:0,ry:0,
      bank:bank?direction*(.08+random()*.55):0}
  })
  function capture(){
    frames.push(bodies.map(({x,y,rx,ry})=>({x,y,rx,ry})))
  }
  let tick=0
  function hit(kind,speed){
    if(speed>size*1.5)hits.push({kind,time:tick/120})
  }
  function rail(d,axis,limit){
    if(d.held)return
    const v='v'+axis
    const side=d[axis]<radius?-1:d[axis]>limit-radius?1:0
    if(!side)return
    d[axis]=side<0?radius:limit-radius
    if(d[v]*side>0){
      hit('rail',Math.abs(d[v]))
      if(axis==='y'&&d.bank){
        const speed=Math.hypot(d.vx,d.vy)*.82
        d.vx=Math.sign(d.bank)*speed*Math.cos(d.bank)
        d.vy=-side*speed*Math.abs(Math.sin(d.bank))
        d.bank=0
      }else d[v]*=-.78
    }
  }
  function collide(a,b){
    if(a.held&&b.held)return
    const dx=b.x-a.x,dy=b.y-a.y,distance=Math.hypot(dx,dy)
    const gap=size*(a.held||b.held?1.06:1.01)-distance
    if(gap<=0)return
    const nx=distance?dx/distance:1,ny=distance?dy/distance:0
    const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny
    const impulse=Math.max(0,speed)*1.82
    hit('dice',speed)
    const share=a.held||b.held?1:.5
    function apply(d,k){
      if(d.held)return
      d.x+=nx*gap*k
      d.y+=ny*gap*k
      d.vx+=nx*impulse*k
      d.vy+=ny*impulse*k
    }
    apply(a,-share)
    apply(b,share)
  }
  capture()
  for(tick=1;tick<=rest*2;tick++){
    for(const d of bodies){
      if(d.held)continue
      d.x+=d.vx/120
      d.y+=d.vy/120
      d.rx-=d.vy/size*.75
      d.ry+=d.vx/size*.75
      const drag=tick<72?.984:.928
      d.vx*=drag
      d.vy*=drag
    }
    for(let pass=0;pass<4;pass++){
      for(let i=0;i<bodies.length;i++){
        for(let j=i+1;j<bodies.length;j++)collide(bodies[i],bodies[j])
      }
      for(const d of bodies){
        rail(d,'x',width)
        rail(d,'y',height)
      }
    }
    if(tick%2===0)capture()
  }
  // Ease each cube onto its authoritative face before collecting it.
  for(const [i,d] of bodies.entries()){
    for(const axis of ['rx','ry']){
      const target=Math.round(d[axis]/360)*360
      for(let f=36;f<=rest;f++){
        const t=(f-36)/(rest-36)
        frames[f][i][axis]+=(target-frames[f][i][axis])*t*t*(3-2*t)
      }
      frames[rest][i][axis]=target
      d[axis]=target
    }
  }
  for(let f=0;f<9;f++)capture()
  const stopped=frames.at(-1)
  for(let f=1;f<=21;f++){
    const t=f/21,k=t*t*(3-2*t)
    bodies.forEach((d,i)=>{
      if(d.held)return
      d.x=stopped[i].x*(1-k)+spots[i].x*k
      d.y=stopped[i].y*(1-k)+spots[i].y*k
    })
    capture()
  }
  return {frames,hits,rest}
}
if(typeof module!=='undefined')module.exports=yachtRoll
