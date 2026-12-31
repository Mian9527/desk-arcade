import {panel} from './tiger-pass.mjs'
import {blastBeats} from './stunt-blast.mjs'

const clamp=x=>Math.min(1,Math.max(0,x))
function ease(x){
  const k=clamp(x)
  return k*k*(3-2*k)
}
export const contact=.6
export const sounds=[[.24,'duang'],[.57,'palmClap'],[.71,'tapeBack'],[1,'stuntCrash']]
export function gateHits(events,uid){
  return blastBeats(events,uid).map(h=>({...h,end:contact+(h.end-.42)*.72}))
}
export function gatePose(q){
  const open=ease(q/.28),slam=ease((q-.4)/.19)
  const fill=ease((q-.63)/.32)
  const bounce=Math.sin(Math.PI*clamp((q-.12)/.4))
  const release=ease((q-1)/.17),settle=ease((q-1.25)/.24)
  const squeeze=slam-fill
  const tremble=.024*Math.sin(q*96)*fill*(1-release)
  const sx=1-.46*squeeze+.35*(fill-release)+.14*(release-settle)+tremble
  const sy=1+.13*squeeze+.31*(fill-release)-.36*(release-settle)-tremble
  return {sx,sy,lift:.38*bounce+.055*(fill-release),
    gap:.13+.45*open-.37*slam+.31*fill+.29*release+tremble,
    span:.206+.087*open-.205*slam+.084*fill+.034*settle,
    y:.44+.095*open-.067*slam-.028*settle,drive:slam-settle}
}

// 门板以搭档的原地脚点为轴。只挤压漏气篮球本体，底座不随之伸缩。
export function gateScene(c,q,foot,z,stars){
  const {gap}=gatePose(q)
  const pop=clamp((q-1)/.38)
  c.save();c.translate(foot.x,foot.y);c.scale(z,z)
  if(q>0&&pop<1)for(const side of [-1,1]){
    c.save()
    c.globalAlpha*=ease(q/.14)*(1-pop)
    c.translate(side*(gap+.69*pop),-.56-.89*Math.sin(Math.PI*pop))
    c.rotate(side*(.06*Math.sin(q*12)+pop*1.75))
    c.scale(-side*.00258,.00395);c.translate(-128,-160)
    panel(c)
    c.restore()
  }
  if(q>.55&&q<1){
    for(let j=0;j<12;j++){
      const t=((q-.55)*6+j*.37)%1,s=j%2?1:-1
      const x=s*(gap*.65+.32*t),y=-1.04-.56*t
      c.save();c.globalAlpha*=(1-t)*ease((q-.55)/.15)
      c.beginPath();c.ellipse(x,y,.032+.049*t,.08+.048*t,s*.44,0,2*Math.PI)
      c.fillStyle=j%3?'#fff7c4':'#ffa938';c.fill();c.restore()
    }
  }
  if(pop>0&&pop<1){
    c.save();c.translate(0,-.24);c.scale(1,.54)
    c.globalAlpha*=1-pop*pop
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12,d=.22+2.4*pop
      c.save();c.rotate(a);c.beginPath();c.moveTo(d*.62,0)
      c.lineTo(d,-.084);c.lineTo(d*(j%2?1.12:1.44),0);c.lineTo(d,.084)
      c.fillStyle=j%2?'#ff771c':'#ffdd47';c.fill();c.restore()
    }
    for(const [r,w,color] of [[1,.126,'#ed5411'],[1,.052,'#ffef89'],[.77,.036,'#ff9e13']]){
      c.beginPath();c.arc(0,0,(.3+2.75*pop)*r,0,2*Math.PI)
      c.strokeStyle=color;c.lineWidth=w;c.stroke()
    }
    c.restore()
  }
  for(const p of stars){
    c.save();c.translate((p.x-foot.x)/z,(p.y-foot.y)/z)
    c.globalAlpha*=1-ease((q-1.38)/.14)
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3+q*10
      c.save();c.translate(.22*Math.cos(a),.067*Math.sin(a));c.rotate(a)
      c.beginPath()
      for(let j=0;j<10;j++){
        const r=j%2?.043:.104
        c.lineTo(r*Math.sin(j*Math.PI/5),r*Math.cos(j*Math.PI/5))
      }
      c.closePath();c.strokeStyle='#74300d';c.lineWidth=.025;c.stroke()
      c.fillStyle='#fff278';c.fill();c.restore()
    }
    c.restore()
  }
  c.restore()
}
