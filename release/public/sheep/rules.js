'use strict'
const Pasture=(()=>{
  // 门中线、半宽、羊群中心和数量、草垛、三星时间。
  const levels=[
    ['晨光草甸',270,174,[[270,270,4]],[],16,'点右侧门内的箭头，跟在羊群后面直跑'],
    ['风车坡',155,98,[[320,240,5]],[],23,'跑到羊群左下方，把羊往右上方赶'],
    ['秋收小径',350,90,[[260,350,6]],[[410,195],[605,445]],32,'绕开草垛，贴近队尾再吠叫'],
    ['双溪谷',270,100,[[270,115,3],[280,425,3]],[],38,'吹哨聚到犬右侧，等羊靠近再向门口跑'],
    ['黑脸山丘',164,79,[[235,340,5],[460,115,3]],[[410,240],[620,325]],48,'黑脸羊胆小，隔远一点慢慢逼近'],
    ['金穗湾',390,74,[[210,118,4],[300,415,4]],[[365,155],[515,320],[655,175]],55,'先送下方羊群，再回头接上方的小队'],
    ['曲折栈道',270,67,[[230,270,7]],[[390,220],[419,335],[580,115],[580,425]],58,'走上下两翼，进门前吹哨合队'],
    ['归家暮色',210,63,[[230,135,3],[255,420,4],[555,365,3]],[[370,285],[510,150],[675,365]],70,'分批进门，留意草垛背后的落单羊']
  ].map(([name,y,gap,groups,hay,par,hint])=>({name,y,gap,groups,hay,par,hint}))
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
  function create(i){
    if(!Number.isInteger(i)||!levels[i]) throw RangeError('牧场不存在')
    const level=levels[i],flock=[]
    for(const [x,y,n] of level.groups)for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n,r=9*n
      flock.push({x:x+r*Math.cos(a),y:y+r*Math.sin(a),vx:0,vy:0,black:i>=4&&flock.length%3===0})
    }
    return {i,level,flock,dog:{x:85,y:i===2?350:270,vx:0,vy:0},ticks:0,saved:0,stars:0,call:0,bark:0}
  }
  // 每步位移小于半径。门柱用圆端线段，草垛用圆，沿接触面滑动。
  function move(s,p,r){
    p.x+=p.vx/60;p.y+=p.vy/60
    function repel(x,y,size){
      const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy)
      if(d<size&&d>0){
        p.x=x+dx*size/d;p.y=y+dy*size/d
      }
    }
    const {hay,y,gap}=s.level
    for(const [a,b] of hay)repel(a,b,r+40)
    repel(800,Math.min(p.y,y-gap),r+8)
    repel(800,Math.max(p.y,y+gap),r+8)
    p.x=clamp(p.x,15+r,945-r);p.y=clamp(p.y,15+r,525-r)
  }
  function signal(s,key){
    if(s.stars||!['call','bark'].includes(key)||s[key])return false
    s[key]=key==='call'?270:150
    if(key==='bark')s.call=Math.min(s.call,90)
    else s.bark=Math.min(s.bark,110)
    return true
  }
  function step(s,x=0,y=0){
    if(s.stars||!Number.isFinite(x)||!Number.isFinite(y))return
    const dog=s.dog,n=Math.max(1,Math.hypot(x,y)),speed=s.call>90?151:222
    dog.vx=speed*x/n;dog.vy=speed*y/n
    move(s,dog,17)
    const out=s.flock.filter(p=>!p.home)
    const next=out.map(p=>{
      let dx=p.x-dog.x,dy=p.y-dog.y,d=Math.max(1,Math.hypot(dx,dy))
      const fear=p.black?212:175,calling=s.call>90&&d<510
      if(calling){dx-=110;d=Math.max(1,Math.hypot(dx,dy))}
      let push=calling?-Math.min(210,d*3):clamp((fear-d)*2,0,196)
      if(s.bark>110&&d<260)push=280
      let u=push*dx/d,v=push*dy/d
      // 随前进方向收束，减少直赶时两翼四散。
      if(push>0&&dog.vx*dx+dog.vy*dy>0&&s.bark<=110){
        u=.42*u+.65*push*dog.vx/speed;v=.42*v+.65*push*dog.vy/speed
      }
      for(const q of out)if(q!==p){
        const a=q.x-p.x,b=q.y-p.y,l=Math.max(1,Math.hypot(a,b))
        if(l>164)continue
        const k=l<40?(l-40)*5:.24*(l-40)
        u+=a*k/l+.07*q.vx;v+=b*k/l+.07*q.vy
      }
      // 受驱赶时沿围栏寻找门口；背向门吹哨仍可召回。
      if(p.x>615&&(push>0||calling&&dog.x>p.x||p.vx>12||p.x>770)&&!(calling&&dog.x<p.x)){
        const off=s.level.y-p.y
        v=v*.23+clamp(off*2,-155,155)
        u=Math.abs(off)<s.level.gap-19?165:Math.max(38,u*.34)
      }
      for(const [a,b] of s.level.hay){
        const h=p.x-a,k=p.y-b,l=Math.hypot(h,k)
        if(l<86){u+=h*(86-l)*2/l;v+=k*(86-l)*2/l}
      }
      const scale=Math.max(1,Math.hypot(u,v)/285)
      return [p.vx*.88+.12*u/scale,p.vy*.88+.12*v/scale]
    })
    out.forEach((p,j)=>{
      ;[p.vx,p.vy]=next[j]
      move(s,p,16)
      if(p.x>=822){
        p.home=++s.saved
        if(s.saved===s.flock.length)s.stars=1+Number(s.ticks<s.level.par*120)+Number(s.ticks<s.level.par*60)
      }
    })
    s.ticks++
    if(s.call)s.call--
    if(s.bark)s.bark--
  }
  function best(s,old){
    const time=Number.isSafeInteger(old)&&old>0?old:null
    return s.stars?Math.min(time||Infinity,s.ticks):time
  }
  return {levels,create,step,signal,best}
})()
if(typeof module!=='undefined')module.exports=Pasture



