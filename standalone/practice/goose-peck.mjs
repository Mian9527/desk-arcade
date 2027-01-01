import {wingPaths,gooseFlash} from './alley.mjs'

// 每次实际啄击取一条主伤害，反伤和被动触发不会生成额外的攻击目标。
export function peckHits(events,uid){
  const hits=[]
  for(const [i,e] of events.entries()){
    if(e.source!==uid)continue
    if(e.type==='burst'&&e.target!==uid)hits.push({i,event:e,heals:[]})
    if(e.type==='heal'&&e.target===uid&&e.n>0&&hits.length)hits.at(-1).heals.push(e)
  }
  return hits.length?hits:null
}

export function flatPecks(events,uid){
  const hits=peckHits(events,uid)
  return hits?.map((h,i)=>{
    const end=hits.length===1?.54:.35+.39*i/(hits.length-1)
    const impacts=[h.event,...h.heals].map(event=>({event,end,damage:event.n}))
    return {...h,end,impacts}
  })
}

const ramp=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
const ease=(x,a,b)=>{const u=ramp(x,a,b);return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u

// 根据相邻两次接触的中点收颈换向。所有量只由当前时间和日志决定。
export function peckPose(times,t,finish){
  const first=times[0],last=times.at(-1)
  let index=0
  while(index+1<times.length&&t>(times[index]+times[index+1])/2)index++
  const hit=times[index],next=times[index+1]
  const start=index?(times[index-1]+hit)/2:first*.48
  const end=next?(hit+next)/2:mix(last,finish,.68)
  const q=ramp(t,start,hit),r=ramp(t,hit,end)
  const reach=ease(q,.1,1)*(1-ease(r,.32,1))
  const open=ease(q,0,.48)*(1-ease(q,.83,1))
  const twist=Math.sin(r*Math.PI*2)*(1-r)
  const spread=ease(t,0,first*.52)*(1-ease(t,last,finish))
  const proud=Math.sin(Math.PI*ramp(t,mix(last,finish,.42),finish))
  return {index,open,reach,twist,spread,proud}
}

export function peckShake(age){
  const u=ramp(age,0,.14)
  return .34*Math.sin(2*Math.PI*u)*(1-u)
}

let wings,patches
export function gooseBody(c,image,spread,proud,tier=1){
  wings??=wingPaths()
  const cuts=tier>1?wingPaths(tier):wings
  patches??=[
    ['#fff0dd',new Path2D('M238 338 Q268 298 294 316 L292 348 L253 352Z')],
    ['#fff8ee',new Path2D('M230 274 L259 262 L301 319 Q278 307 236 348Z')],
    ['#c71429',new Path2D('M226 263 L253 259 L294 307 Q264 299 233 333Z')]
  ]
  const copy=()=>c.drawImage(image,0,0,352,432)
  c.save()
  c.translate(-176,-432)
  c.translate(180,425);c.scale(1+.042*proud,1+.075*proud);c.translate(-180,-425)
  // 护腕下方原本不可见的短裤和膝盖。
  for(const s of [-1,1]){
    c.save()
    if(s<0){c.translate(360,0);c.scale(-1,1)}
    c.strokeStyle='#241219';c.lineWidth=4
    for(const [color,patch] of patches){
      c.fillStyle=color==='#c71429'&&tier>1?(tier===2?'#201e25':'#501287'):color;c.fill(patch);c.stroke(patch)
    }
    c.restore()
  }
  c.save()
  c.beginPath();c.rect(0,tier>1?160:182,352,272);c.clip()
  const torso=new Path2D()
  torso.rect(0,0,352,432)
  for(const path of cuts)torso.addPath(path)
  c.clip(torso,'evenodd');copy()
  c.restore()
  for(const [i,path] of cuts.entries()){
    const x=i?246:113
    c.save()
    c.translate(x,225)
    c.rotate((i?-1:1)*1.13*spread)
    c.translate(-x,-225)
    c.clip(path);copy()
    c.restore()
  }
  c.restore()
}

function accents(c,x,y,age,heal,dir){
  if(age<0||age>.205)return
  const u=age/.205,opacity=c.globalAlpha
  c.save()
  c.translate(x,y)
  c.globalAlpha*=ease(u,0,.105)*(1-ease(u,.46,1))
  for(let i=-1;i<=1;i++){
    c.save()
    c.translate(dir*(i*(26+132*u)+25*Math.sin(5*u+i)),(i?36:-52)+(-63+42*i)*Math.sin(u*Math.PI)+32*u*u)
    c.rotate(dir*(i+4*u));c.scale(1.48,1.48)
    c.fillStyle='#fffefa';c.strokeStyle='#6b819c';c.lineWidth=2.7
    c.beginPath();c.moveTo(-23,0);c.quadraticCurveTo(3,-22,22,-3);c.quadraticCurveTo(-1,12,-23,0)
    c.fill();c.stroke()
    c.beginPath();c.moveTo(-29,3);c.lineTo(9,-4);c.stroke()
    c.restore()
  }
  c.restore()
  if(!heal)return
  c.save()
  c.lineCap='round'
  for(let i=0;i<11;i++){
    const p=ramp(u-i*.026,.067,.72)
    if(p===0||p===1)continue
    c.fillStyle=i?'#29ea97':'#edffcf'
    c.globalAlpha=opacity*(1-i/11)*.95
    c.beginPath();c.arc(x*(1-p),mix(y,-145,p)+93*Math.sin(Math.PI*p),19-i*1.2,0,Math.PI*2);c.fill()
  }
  c.globalAlpha=opacity*Math.sin(Math.PI*ramp(u,.49,1))
  c.strokeStyle='#06ce76';c.lineWidth=15
  c.beginPath();c.moveTo(-22,-145);c.lineTo(22,-145);c.moveTo(0,-167);c.lineTo(0,-123);c.stroke()
  c.restore()
}

export function peckScene(c,image,foot,z,hits,t,finish,side,tier=1){
  if(!image?.naturalWidth||!z||!hits.length)return
  const pose=peckPose(hits.map(h=>h.end),t,finish)
  const {reach,open,twist,spread,proud}=pose
  const contacts=hits.map(({point})=>{
    const dx=(point.x-foot.x)*432/z,dy=(point.y-foot.y)*432/z
    const dir=Math.sign(dx)||side
    const vertical=Math.abs(dx)<48
    return {x:dx-dir*(vertical?77:Math.min(65,Math.abs(dx)*.23)),y:dy-(vertical?Math.sign(dy)*87:0),dir}
  })
  const {x,y,dir}=contacts[pose.index]
  const turn=dir*reach*(-.91+.84*twist)
  const bx=mix(3,x,reach),by=mix(-286-16*spread-36*proud,y,reach)-36*Math.sin(Math.PI*reach)
  const neckX=bx+26*Math.sin(turn),neckY=by-26*Math.cos(turn)
  c.save()
  c.translate(foot.x,foot.y);c.scale(z/432,z/432)
  for(const s of [-1,1])gooseFlash(c,tier,s*158,-208,108*spread*(1-.5*reach),-s,t)
  gooseBody(c,image,spread,proud,tier)
  c.lineCap='round'
  c.beginPath();c.moveTo(4,-221-14*proud)
  c.bezierCurveTo(4,-252-76*reach,neckX-dir*reach*89,neckY-24*reach,neckX,neckY)
  for(const [width,color] of [[65,'#241621'],[57,'#efd4c4'],[48,'#fff6e9']]){
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  c.save()
  c.translate(bx,by);c.rotate(turn);c.translate(-179,-146)
  // 新球衣的喙线在设计图第 130 行，单独裁下下喙以便随啄击张口。
  const sx=tier>1?image.naturalWidth/352:1,sy=tier>1?image.naturalHeight/432:1
  const jaw=tier>1?130:146
  c.drawImage(image,0,0,352*sx,jaw*sy,0,146-jaw,352,jaw)
  c.fillStyle='#521621';c.beginPath();c.ellipse(179,146+8*open,24,3+12*open,0,0,Math.PI*2);c.fill()
  c.drawImage(image,149*sx,jaw*sy,60*sx,10*sy,149,146+18*open,60,10)
  c.restore()
  for(const [i,h] of hits.entries()){
    const p=contacts[i]
    const age=t-h.end
    if(age>=0&&age<.205)gooseFlash(c,tier,p.x,p.y,184*Math.sin(Math.PI*age/.205),p.dir,age)
    accents(c,p.x,p.y,age,h.heals.length,p.dir)
  }
  c.restore()
}
