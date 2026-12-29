import * as T from './three.js'

function surface(width,height){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return {texture,ctx:canvas.getContext('2d')}
}

function rect(c,x,y,w,h,r,color){
  c.fillStyle=color
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  c.fill()
}

function arc(c,x,y,r,a=0,b=2*Math.PI){
  c.beginPath()
  c.arc(x,y,r,a,b)
  c.stroke()
}

function line(c,...pairs){
  c.beginPath()
  c.moveTo(pairs[0],pairs[1])
  for(let i=2;i<pairs.length;i+=2)c.lineTo(pairs[i],pairs[i+1])
  c.stroke()
}

// 球场纹理直接按棋盘格坐标铺开，整张图共享半场线和圆弧。
export function floorPaint(spots){
  const {ctx:c,texture}=surface(2048,1536)
  c.scale(256,256)
  c.beginPath()
  for(let i=0;i<48;i++)c.roundRect(i%8+.017,Math.floor(i/8)+.017,.966,.966,.046)
  c.clip()
  for(let i=0;i<48;i++){
    const x=i%8,y=Math.floor(i/8),odd=(x+y)%2,light=spots.includes(i)
    const color=light?['#ffce54','#e47826']:x<4?
      odd?['#29aec7','#3178bb']:['#2594bb','#3469ad']:
      odd?['#ed6479','#b44872']:['#d04d70','#983867']
    const coat=c.createLinearGradient(x,y,x+.23,y+.98)
    coat.addColorStop(0,color[0])
    coat.addColorStop(1,color[1])
    c.fillStyle=coat
    c.fillRect(x,y,1,1)
    for(let j=0;j<7;j++)if((x+j)%2){
      c.fillStyle='#fff8c608'
      c.fillRect(x+j/7,y,.14,1)
    }
    if(light){
      c.lineWidth=.023
      c.strokeStyle='#fff2b7'
      c.beginPath()
      c.roundRect(x+.057,y+.057,.886,.886,.058)
      c.stroke()
      c.fillStyle='#fff5a9'
      c.beginPath()
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4,r=k%2?.098:.24
        c.lineTo(x+.5+Math.cos(a)*r,y+.5+Math.sin(a)*r)
      }
      c.fill()
    }
    c.fillStyle='#ffffff37'
    c.fillRect(x+.01,y+.012,.98,.019)
    c.fillStyle='#1111373d'
    c.fillRect(x+.01,y+.958,.98,.03)
  }
  c.strokeStyle='#effbff96'
  c.lineWidth=.034
  c.strokeRect(.116,.116,7.768,5.768)
  c.lineWidth=.076
  line(c,4,0,4,6)
  c.lineWidth=.033
  arc(c,4,3,1.03)
  arc(c,4,3,.95)
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(8,0);c.scale(-1,1)}
    c.lineWidth=.033
    c.fillStyle=side?'#ff976b31':'#75fee92f'
    c.fillRect(0,2,1.5,2)
    line(c,.08,2,1.5,2,1.5,4,.08,4)
    arc(c,1.5,3,.62,-Math.PI/2,Math.PI/2)
    arc(c,0,3,2.42,-Math.PI/2,Math.PI/2)
    c.setLineDash([.12,.10])
    arc(c,1.5,3,.62,Math.PI/2,Math.PI*1.5)
    c.setLineDash([])
    c.fillStyle='#fdf1d275'
    for(const z of [.15,5.76]){
      for(let j=0;j<18;j++){
        const x=.22+j*.074
        c.beginPath()
        c.moveTo(x,z+.09);c.lineTo(x+.052,z);c.lineTo(x+.088,z);c.lineTo(x+.036,z+.09)
        c.fill()
      }
    }
    c.restore()
  }
  c.save()
  c.translate(4,3)
  c.rotate(-.23)
  c.fillStyle='#111542a3'
  c.beginPath()
  c.arc(0,0,.82,0,Math.PI*2)
  c.fill()
  c.lineWidth=.065
  c.strokeStyle='#f6e8bcce'
  arc(c,0,0,.57)
  line(c,-.57,0,.57,0)
  line(c,0,-.57,0,.57)
  for(const side of [-1,1]){
    c.beginPath()
    c.moveTo(side*.37,-.44)
    c.quadraticCurveTo(side*.10,0,side*.37,.44)
    c.stroke()
  }
  c.restore()
  return texture
}

export function glowTexture(){
  const {ctx,texture}=surface(128,128)
  const falloff=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [stop,alpha] of [[0,1],[.33,.75],[.6,.4],[.82,.115],[1,0]])
    falloff.addColorStop(stop,'rgba(255,255,255,'+alpha+')')
  ctx.fillStyle=falloff
  ctx.fillRect(0,0,128,128)
  return texture
}

export function ticker(){
  const {texture,ctx:c}=surface(1152,232)
  const label=(str,x,y,size,color)=>{
    c.font='900 '+size+'px "Microsoft YaHei UI","PingFang SC",sans-serif'
    c.fillStyle=color
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillText(str,x,y)
  }
  let last=''
  const update=(beat,blue,red)=>{
    const key=[beat,blue,red].join('-')
    if(key===last)return
    last=key
    c.fillStyle='#0f1027'
    c.fillRect(0,0,1152,232)
    for(let x=9;x<1152;x+=14)for(let y=8;y<232;y+=14){
      c.fillStyle='#2b2741'
      c.fillRect(x,y,5,5)
    }
    const light='#79fff8',warm='#ff778f'
    for(const [x,n,col,team] of [[0,blue,light,'夜市队'],[776,red,warm,'镜像队']]){
      const left=x===0
      const start=left?16:1136
      rect(c,start-(left?0:14),16,14,200,5,col)
      label(team,x+(left?133:243),119,56,col)
      label(n,x+(left?300:76),126,158,'#fffbed')
    }
    rect(c,401,26,350,180,24,'#220f1f')
    label('球出道',576,71,53,'#fff4d2')
    label('第 '+String(beat).padStart(2,'0')+' 拍',576,154,73,'#ffcd49')
    texture.needsUpdate=true
  }
  update(1,8,8)
  return {texture,update}
}
