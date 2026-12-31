const ramp=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
const ease=t=>t*t*(3-2*t)
const pulse=(t,a,b)=>Math.sin(Math.PI*ramp(t,a,b))

// 反伤打断时有斩击却没有吸能。回血或击倒会使能量记录落在后续事件上。
export function filmCuts(events,uid){
  const cuts=[]
  for(const [i,e] of events.entries()){
    if(e.type==='slash'&&e.source===uid)cuts.push({i,hit:e,drain:false})
    const cut=cuts.at(-1)
    if(cut&&e.mana?.some(([id])=>id===uid)&&e.mana.some(([id])=>id===cut.hit.target))cut.drain=true
  }
  return cuts
}

function pose(cut,start,q,r){
  const travel=ease(ramp(q,.21,.68))
  const swing=ease(ramp(q,.7,1))*(1-ease(ramp(r,0,.55)))
  return {...cut,start,travel,r,trail:pulse(q,.19,.85),film:ease(ramp(q,.52,.83)),
    slice:ease(ramp(q,.73,1)),lean:.18*swing+.12*pulse(q,.08,.7),
    turn:.39*swing-.24*pulse(q,.46,.87)}
}

export function filmFrame(a,time){
  let start=a.from,begin=a.start
  for(const [j,cut] of a.filmCuts.entries()){
    const at=a.at[cut.i],next=a.filmCuts[j+1]
    const end=next?(at+a.at[next.i])/2:a.finish
    if(!next||time<end)return pose(cut,start,ramp(time,begin,at),ramp(time,at,end))
    start=cut.hit.from
    begin=end
  }
}

export function flatFilm(main,points,t){
  if(main.type!=='skill'||main.moveId!==23)return
  const cuts=filmCuts(main.events,main.source)
  if(!cuts.length)return
  const at=[]
  cuts.forEach(({i},j)=>at[i]=(j+.67)/cuts.length)
  const p=filmFrame({from:main.from,start:0,finish:1,filmCuts:cuts,at},t)
  const a=points[p.start],b=points[p.hit.from],end=points[main.origin],target=points[p.hit.to]
  const z=end.printSize||Math.min(end.w,end.h)
  const x=a.x+(b.x-a.x)*p.travel,y=a.y+(b.y-a.y)*p.travel
  const dir=Math.sign(target.x-b.x)||(main.side?-1:1)
  return {p,z,dir,x:x-end.x,y:y-end.y,start:a,center:{x,y},target}
}

export function filmScene(c,p,start,hand,chest,target,z,dir){
  if(!z||p.r>=1)return
  const {r,trail,film,slice}=p
  c.save()
  c.lineCap='round'
  const line=(x,y,u,v,w,color)=>{
    c.strokeStyle=color;c.lineWidth=w*z
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  if(trail>0){
    c.save()
    c.globalAlpha*=trail
    for(let i=-2;i<=2;i++){
      const y=z*i*.083,k=.24+.14*Math.abs(i)
      const x=start.x+(chest.x-start.x)*k,v=start.y+(chest.y-start.y)*k
      line(x,v+y,chest.x,chest.y+y,.094,'#812bfe69')
      line(x,v+y,chest.x,chest.y+y,.014,'#dcaaff')
    }
    c.restore()
  }
  if(film>0&&r<.57){
    c.save()
    c.translate(target.x,target.y)
    c.scale(z,.77*z*film)
    c.globalAlpha*=1-ease(ramp(r,.14,.57))
    for(const side of [-1,1]){
      c.save()
      c.translate(side*r*.22,side*(.142+.21*r))
      c.rotate(side*r*.92)
      c.fillStyle='#341364'
      c.fillRect(-.125,-.142,.25,.284)
      c.fillStyle='#bb85ff'
      c.fillRect(-.083,-.127,.166,.254)
      c.fillStyle='#f4e6ff'
      for(const x of [-.114,.093])for(let j=-2;j<=2;j++)c.fillRect(x,j*.055-.014,.021,.028)
      c.restore()
    }
    c.restore()
  }
  if(slice>0&&r<.39){
    c.save()
    c.globalAlpha*=1-ease(ramp(r,0,.39))
    const x=target.x+dir*z*(slice-.5)*.96
    const edge=target.x-dir*.48*z
    c.beginPath()
    c.moveTo(hand.x,hand.y)
    c.quadraticCurveTo(hand.x, target.y,edge,target.y)
    c.lineWidth=.025*z
    c.strokeStyle='#ca8bffb0'
    c.stroke()
    for(const [w,col] of [[.103,'#8226e6aa'],[.05,'#b269ff'],[.02,'#fffaff']]){
      line(target.x-dir*.48*z,target.y,x,target.y,w,col)
    }
    line(x,target.y-.095*z,x,target.y+.095*z,.022,'white')
    c.restore()
  }
  if(film&&r<.22){
    const d=.084*z*film*(1-r/.22)
    line(hand.x-d,hand.y,hand.x+d,hand.y,.026,'#ddacff')
    line(hand.x,hand.y-d,hand.x,hand.y+d,.015,'white')
  }
  if(p.drain&&r>0){
    for(let i=0;i<12;i++){
      const u=ramp(r,.023*i,.74+.023*i)
      if(u===0||u===1)continue
      const k=Math.sin(Math.PI*u),d=z*(.053-i*.002)*Math.sqrt(k)
      const x=target.x+(chest.x-target.x)*u
      const y=target.y+(chest.y-target.y)*u-z*k*(.32+.055*Math.sin(i*1.7))
      c.fillStyle='#912dff91';c.beginPath();c.arc(x,y,d*1.85,0,Math.PI*2);c.fill()
      c.fillStyle=i%3?'#e6b6ff':'white';c.beginPath();c.arc(x,y,d*.74,0,Math.PI*2);c.fill()
    }
  }
  c.restore()
}
