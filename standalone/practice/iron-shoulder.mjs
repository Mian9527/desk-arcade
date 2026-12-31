// 只因铁山靠：虚影由梳冠、喙、颈羽和尾羽构成，所有运动只取决于当前进度。
import {crest} from './rookie.mjs'
const unit=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const t=unit(x);return t*t*(3-2*t)}
const tau=Math.PI*2

function rooster(c,rush){
  function paint(path,fill,edge='#ff9b15',w=2){
    const p=new Path2D(path)
    c.fillStyle=fill;c.fill(p)
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}
  }
  for(let i=0;i<6;i++){
    c.save()
    c.translate(-17,28)
    c.rotate(i*.164-.22+.12*rush)
    c.scale(1-i*.061,1)
    paint('M0 0 Q-37 -48 -102 -23 Q-55 -31 -24 2 L-47 -5 Q-24 18 0 11Z',
      i%2?'#ffb620aa':'#ffec72bb','#fff59a',1.2)
    c.restore()
  }
  // 火焰梳冠和下垂的肉髯
  paint('M-22 -28 Q-48 -43 -37 -61 Q-32 -51 -22 -52 Q-30 -70 -13 -81 Q-15 -66 -3 -62 Q-1 -84 15 -90 Q11 -68 23 -62 Q37 -74 43 -60 Q50 -39 22 -31Z','#ff7117','#fff17a',2.8)
  paint('M25 -24 Q47 -2 35 12 Q26 19 20 7 Q14 17 8 8 L8 -19Z','#ff6316')
  paint('M-53 48 Q-22 16 -24 -9 L-45 2 Q-38 -15 -24 -24 L-38 -22 Q-12 -65 23 -43 Q37 -38 38 -22 L20 -12 Q7 -2 20 30 L6 22 L-5 52 L-14 36 L-29 60 L-28 34Z','#ffca31','#fff7ae',3)
  paint('M-30 30 Q-6 -3 -8 -20 L-24 -12 Q-13 -37 8 -36 L22 -16 Q6 -9 10 13 L1 4 L-10 32 L-13 18Z','#fff8ac',null)
  paint('M29 -25 Q51 -32 61 -12 L28 -15 L48 -8 L27 -4 L20 -14Z','#ff9e10','#fff692',2)
  paint('M-5 -43 L30 -32 Q12 -12 5 -29Z','#652015','#fffcc3',2)
  paint('M10 -33 Q17 -26 22 -31Z','#fff',null)
  paint('M-15 -53 L5 -64 L-3 -48Z','#fff596',null)
}

export function ironScene(c,origin,targets,q,z,side,star=1){
  if(!origin||q<=0||q>=1||!z)return
  const dir=side?-1:1
  crest(c,star,origin,z,(q-.2)/.61,dir)
  const rush=smooth((q-.49)/.16),out=1-smooth((q-.70)/.23)
  c.save()
  c.lineJoin='round';c.lineCap='round'
  c.translate(origin.x,origin.y)
  c.scale(dir*z,z)
  const flare=smooth((q-.245)/.24)*out
  if(flare>0&&typeof Path2D!=='undefined'){
    c.save()
    c.globalAlpha*=flare*.88
    // 颈羽从背带处扬起，金鸡随撞肩向前探。
    const neck=-.87+.26*rush
    c.save()
    c.translate(-.26,-.06)
    for(let j=0;j<5;j++){
      const x=neck+.21-.155*j
      c.beginPath()
      c.moveTo(.14-j*.052,.15)
      c.quadraticCurveTo(-.16,-.42,x,-.86+.06*j)
      c.quadraticCurveTo(-.24,-.21,-.25-j*.052,-.04)
      c.lineTo(-.21-j*.033,-.12)
      c.closePath()
      c.fillStyle=j%2?'#ff912564':'#ffcc417e';c.fill()
      c.strokeStyle='#ffea8299';c.lineWidth=.013;c.stroke()
    }
    c.restore()
    c.translate(neck,-.72-.17*flare+.065*rush)
    const k=.0092*(.58+.56*flare+.22*rush)
    c.scale(k,k)
    c.rotate(-.21+.45*rush)
    c.shadowColor='#ff8000';c.shadowBlur=9
    rooster(c,rush)
    c.restore()
    if(star===3){
      c.save()
      c.globalAlpha*=flare*.68
      c.translate(.04+1.32*rush,-.34)
      c.scale(.011,.011)
      rooster(c,1)
      c.restore()
    }
  }
  for(const [i,t] of [.24,.42,.64].entries()){
    const age=unit((q-t+.06)/.16)
    if(age===0||age===1)continue
    c.save()
    c.globalAlpha*=Math.sin(Math.PI*age)
    c.translate(i===0?-.28:i===1?.29:.38,-.12)
    for(let j=0;j<8;j++){
      c.rotate(tau/8)
      c.fillStyle=j%2?'#ff9824':'#fff696'
      c.beginPath();c.moveTo(.13,-.038);c.lineTo((i===2?.64:.37)*age+.24,0);c.lineTo(.13,.038);c.fill()
    }
    c.restore()
  }
  const wave=unit((q-.557)/.34)
  if(wave>0&&wave<1){
    c.save()
    c.globalAlpha*=1-smooth((wave-.54)/.46)
    const span=Math.max(1,...targets.map(b=>Math.hypot(b.x-origin.x,b.y-origin.y)/z))
    for(let i=0;i<3;i++){
      const r=(span+.74)*(1-(1-wave)**2)-i*.20
      if(r<=0)continue
      for(const [width,color] of [[.126,star===2?'#ff112788':'#ff6d1955'],[.062,star===2?'#ff3437':'#ffbd1b'],[.022,'#fff9bd']]){
        c.beginPath();c.arc(.17,0,r,-1.38,1.38);c.lineWidth=width/(i+1);c.strokeStyle=color;c.stroke()
      }
    }
    c.restore()
  }
  c.restore()
  const hit=unit((q-.645)/.292)
  if(hit<=0||hit>=1)return
  c.save()
  c.globalAlpha*=1-hit
  for(const p of targets){
    c.save()
    c.translate(p.x,p.y+.32*z);c.scale(z,z*.48)
    c.lineWidth=.047;c.strokeStyle='#fff294'
    c.beginPath();c.arc(0,0,.22+.55*hit,0,tau);c.stroke()
    for(let j=0;j<7;j++){
      c.rotate(tau/7)
      c.fillStyle=j%2?'#fff599':'#ffa921'
      c.beginPath();c.moveTo(.32,0);c.lineTo(.36+.56*hit,-.047);c.lineTo(.62+.56*hit,0);c.lineTo(.36+.56*hit,.047);c.fill()
    }
    c.restore()
  }
  c.restore()
}
