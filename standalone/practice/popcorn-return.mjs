import {cutSkewer} from './night-market.mjs'
import {flake} from './royal.mjs'
import {flame} from './grill-duet.mjs'
import {popBucket,popGrill} from './popcorn-props.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>Math.sin(Math.PI*clamp(x))
const mix=(a,b,t)=>a+(b-a)*t
const tau=Math.PI*2
const cache=new WeakMap()
function artFor(corn,cook){
  if(!cache.has(corn)){
    const hot=document.createElement('canvas')
    hot.width=corn.naturalWidth;hot.height=corn.naturalHeight
    const c=hot.getContext('2d')
    c.drawImage(corn,0,0)
    c.globalCompositeOperation='source-atop'
    c.fillStyle='#ff3700a6';c.fillRect(0,0,hot.width,hot.height)
    cache.set(corn,hot)
  }
  if(!cache.has(cook))cache.set(cook,cutSkewer(cook))
  return {hot:cache.get(corn),...cache.get(cook)}
}

export function popEvents(events,source,times){
  const hits=[],gifts=new Map(),tracks=[]
  const count=events.filter(e=>e.source===source&&e.type==='seed').length
  const spacing=Math.min(.115,.145/Math.max(1,count-1))
  events.forEach((event,i)=>{
    if(event.source!==source||!['seed','heal','shield'].includes(event.type))return
    const end=times?.[i]??(.78+spacing*Math.min(hits.length,Math.max(0,count-1)))/1.19
    const item={event,end,damage:event.n}
    if(event.type==='seed')hits.push(item)
    else{
      const gift=gifts.get(event.target)??{event,end}
      gift[event.type]=event.n
      gifts.set(event.target,gift)
    }
    if(event.type!=='shield')tracks.push(item)
  })
  return {hits,gifts:[...gifts.values()],tracks}
}

function bucket(c,x,y,s){
  if(s<=0)return
  c.save();c.translate(x,y);c.scale(s,s)
  for(let i=0;i<9;i++)flake(c,(i%5-2)*.17,-.49-.14*Math.sin(i*2.45)**2,.145,i)
  popBucket(c);c.restore()
}
function cloud(c,x,y,r,spin){
  for(let i=0;i<23;i++){
    const a=i*2.4+spin,d=Math.sqrt(i/23)*r
    flake(c,x+d*Math.cos(a),y+.84*d*Math.sin(a),r*(.36+.08*Math.cos(i)),a)
  }
}
function chef(c,art,x,y,t,dir){
  const fan=clamp((t-.105)/.335),power=pulse(fan),wave=Math.sin(tau*3*fan)
  const soot=ease((t-.408)/.046)*(1-ease((t-.8)/.16))
  c.save();c.translate(x,y-.5-.095*pulse((t-.41)/.16))
  c.scale(dir,1)
  c.rotate(.074*power*wave+.16*pulse((t-.415)/.18))
  c.translate(-.55,-.585);c.scale(1.1/627,1.1/627)
  c.drawImage(art.body,0,0)
  c.save();c.translate(229,358);c.rotate(-power*(.79+.6*wave))
  if(t>.11&&t<.416){
    c.drawImage(art.arm,0,283,627,344,-229,-75,627,344)
    c.fillStyle='#8b3614';c.fillRect(-62,-323,12,250)
    c.beginPath();c.moveTo(-56,-228);c.lineTo(-152,-331)
    c.quadraticCurveTo(-65,-430,47,-337);c.closePath()
    c.fillStyle='#ffdc64';c.fill();c.strokeStyle='#772719';c.lineWidth=9;c.stroke()
    for(let i=-2;i<=2;i++){
      c.beginPath();c.moveTo(-56,-237);c.lineTo(-56+40*i,-374+10*i*i);c.stroke()
    }
  }else c.drawImage(art.arm,-229,-358)
  c.restore()
  if(soot>0){
    c.globalAlpha*=soot
    c.fillStyle='#201c24'
    c.beginPath();c.ellipse(342,213,108,79,0,0,tau);c.fill()
    for(let i=0;i<16;i++){
      const a=i*tau/16
      c.beginPath();c.arc(342+99*Math.cos(a),210+68*Math.sin(a),16+8*Math.cos(i*4)**2,0,tau);c.fill()
    }
    c.fillStyle='white'
    for(const side of [-1,1]){
      c.beginPath();c.ellipse(342+side*39,195,24,34,0,0,tau);c.fill()
    }
  }
  c.restore()
}

// 原画和特效共用脚底投影，所有阶段均可按时间直接重绘。
export function popScene(c,t,z,feet,partner,events,point,corn,cook){
  if(!feet||!partner||!(z>0)||t<=0||t>=1)return
  const art=corn?.naturalWidth&&cook?.naturalWidth?artFor(corn,cook):null
  const x=feet.x/z,y=feet.y/z,bx=partner.x/z,by=partner.y/z
  const dir=bx<x?-1:1
  const jump=ease(t/.167),heat=ease((t-.16)/.25)
  const boom=clamp((t-.405)/.173)
  const gx=x-.09*dir,gy=y-.25
  c.save();c.scale(z,z);c.lineCap=c.lineJoin='round'
  if(art)chef(c,art,bx,by,t,dir)
  if(t<.54){
    const s=ease(t/.102)*(1-ease((t-.44)/.1))
    c.save();c.translate(gx,gy);c.scale(s,s)
    popGrill(c)
    for(let i=-3;i<=3;i++)flame(c,i*.154,-.105,.18,.11+heat*(.29+.18*Math.sin(101*t+i)))
    c.restore()
  }
  if(art&&t<.445){
    c.save()
    c.translate(mix(x,gx,jump)+heat*.039*Math.sin(t*t*350),y-.5-.30*pulse(t/.167)-.2*jump)
    c.rotate(-dir*jump*Math.PI/2+.09*heat*Math.sin(144*t))
    c.globalAlpha*=1-ease((t-.405)/.04)
    c.drawImage(corn,-.36,-.5,.72,1)
    c.globalAlpha*=heat
    c.drawImage(art.hot,-.36,-.5,.72,1)
    c.restore()
  }
  if(t>.16&&t<.43){
    for(let i=0;i<24;i++){
      const u=clamp((t-.16-.006*i)/.118)
      if(!u||u===1)continue
      const px=mix(bx-.26*dir,gx+.4*Math.sin(i*4),u)
      c.fillStyle=i%2?'#ff3310':'#ffc125'
      c.fillRect(px,mix(by-.98,gy-.6,u)-.29*pulse(u),.038,.052)
    }
  }
  if(boom>0&&boom<1)cloud(c,gx,gy-.46,.86*pulse(boom),boom)
  for(const [i,{event,end}] of events.hits.entries()){
    const p=point(event)
    if(!p)continue
    const u=clamp((t-.465)/(end-.465)),v=(t-end)/.155
    const tx=p.x/z,ty=p.y/z-.46
    if(u>0&&u<1){
      const k=mix(gx,tx,u),h=mix(gy-.46,ty,u)-(.36+.16*(i%3))*pulse(u)
      cloud(c,k,h,.235,6*u+i)
    }
    if(v>=0&&v<1){
      c.save();c.globalAlpha*=1-v
      for(let j=0;j<12;j++){
        const a=j*tau/12+i,d=.13+.54*Math.sqrt(v)
        flake(c,tx+Math.cos(a)*d,ty+Math.sin(a)*d+.23*v*v,.093,a+v*7)
      }
      c.restore()
    }
  }
  const self=events.gifts.find(g=>g.event.target===g.event.source)
  for(const [i,g] of events.gifts.entries()){
    const p=point(g.event)
    if(!p)continue
    const u=clamp((t-.566)/(g.end-.566)),v=clamp((t-g.end)/.17)
    if(!u)continue
    const tx=p.x/z,ty=p.y/z
    const ex=tx+(tx<bx?-.4:.42),ey=ty-.48
    if(g!==self){
      // 远端纸桶先越过搭档头顶，再沿外侧落下，给白眼睛留出空间。
      const across=(tx-x)*dir>.6
      const travel=across?ease(u/.68):u
      const high=across?Math.min(gy-.88,by-1.4):gy-.83
      const h=mix(high,ey,across?ease((u-.64)/.36):u)-(.24+.12*i)*pulse(u)
      bucket(c,mix(gx,ex,travel),h,.46*ease(u*4)*(1-ease(v)))
    }
    if(v>0&&v<1){
      c.save();c.globalAlpha*=1-v
      if(g.shield){
        c.beginPath();c.ellipse(tx,ty-.48,.46,.56,0,0,tau)
        c.fillStyle='#58daff4f';c.fill();c.strokeStyle='#9cffff';c.lineWidth=.032;c.stroke()
      }
      if(g.heal)for(let j=0;j<5;j++){
        const a=j*tau/5+v,k=tx+.37*Math.cos(a),h=ty-.2+.17*Math.sin(a)-v*.72
        c.fillStyle='#6dff93';c.fillRect(k-.065,h-.022,.13,.044);c.fillRect(k-.022,h-.065,.044,.13)
      }
      c.restore()
    }
  }
  if(t>(self ? .566 : .67)){
    const emerge=ease((t-.715)/.115),out=ease((t-.826)/.174)
    const arrival=self?clamp((t-.566)/(self.end-.566)):1
    const s=(self?(.46+.23*ease((arrival-.62)/.38))*ease(arrival*4):.69*ease((t-.67)/.09))*(1-ease((t-.862)/.109))
    const cy=mix(gy-.83,y-.33,arrival)-.42*pulse(arrival)
    if(art&&emerge){
      c.save()
      c.beginPath();c.rect(x-1,cy-2,2,2-.36*s+out*1.15);c.clip()
      c.translate(x,y+.04-.57*emerge-.57*pulse((t-.826)/.174)+.03*out)
      c.rotate(.116*Math.sin(Math.PI*out))
      c.drawImage(corn,-.36,-.5,.72,1)
      c.restore()
    }
    bucket(c,mix(gx,x,arrival),cy,s)
  }
  c.restore()
}
