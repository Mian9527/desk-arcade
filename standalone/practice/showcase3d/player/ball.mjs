const tau=Math.PI*2
// Keep the UV poles in the middle of a leather panel, away from black channels.
const seamTurn=.53,cs=Math.cos(seamTurn),sn=Math.sin(seamTurn)
const saturate=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const t=saturate(x);return t*t*(3-2*t)}

// The channel profile is shared by geometry and diffuse/bump textures.
function groove(x,y){
  return Math.min(Math.abs(x),Math.abs(y),Math.abs(Math.abs(x)-.425-.47*y*y)*.91)
}

function ballLeather(T){
  const w=1536,h=768
  const paint=new Uint8Array(w*h*4),bumps=new Uint8Array(w*h)
  const pips=74
  const cos=new Float32Array(w)
  for(let i=0;i<w;i++)cos[i]=Math.cos(tau*(i+.5)/w)
  for(let j=0;j<h;j++){
    const v=(j+.5)/h,lat=v*Math.PI
    const y=-Math.cos(lat),r=Math.sin(lat)
    const row=v*pips,band=Math.floor(row)
    const repeat=Math.max(5,Math.round(2*pips*.91*Math.sin((band+.5)*Math.PI/pips)))
    for(let i=0;i<w;i++){
      const x=-cos[i]*r,channel=groove(x*cs-y*sn,x*sn+y*cs)
      const cell=repeat*(i+.5)/w+(band%2)/2
      const dx=cell-Math.floor(cell)-.5,dy=row-band-.5
      const pip=smooth(1-4.3*dx*dx-4.9*dy*dy)
      const gum=smooth((channel-.018)/.007)
      const dip=smooth((channel-.021)/.026)
      const tint=saturate(.79+.13*dip+.075*pip+.014*Math.sin(Math.floor(cell)*2.23+band*.72))
      const n=j*w+i
      paint[n*4]=30*(1-gum)+255*gum*tint
      paint[n*4+1]=19*(1-gum)+103*gum*tint
      paint[n*4+2]=26*(1-gum)+22*gum*tint
      paint[n*4+3]=255
      bumps[n]=Math.round(24+gum*(17+120*dip+94*pip))
    }
  }
  function data(array,format,colorSpace){
    const tex=new T.DataTexture(array,w,h,format)
    tex.wrapS=T.RepeatWrapping
    tex.minFilter=T.LinearMipMapLinearFilter
    tex.magFilter=T.LinearFilter
    tex.anisotropy=4
    tex.generateMipmaps=true
    tex.colorSpace=colorSpace
    tex.needsUpdate=true
    return tex
  }
  return new T.MeshStandardMaterial({
    color:0xffffff,roughness:.62,
    map:data(paint,T.RGBAFormat,T.SRGBColorSpace),
    bumpMap:data(bumps,T.RedFormat,T.NoColorSpace),bumpScale:.0018
  })
}

export function ball(T,player,center,radius){
  const geometry=new T.SphereGeometry(radius,192,112).rotateZ(seamTurn)
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const gap=groove(p.getX(i)/radius,p.getY(i)/radius)
    const scale=1-.011*(1-smooth((gap-.008)/.036))
    p.setXYZ(i,p.getX(i)*scale,p.getY(i)*scale,p.getZ(i)*scale)
  }
  geometry.computeVertexNormals()
  const basketball=new T.Mesh(geometry,ballLeather(T))
  basketball.name='basketball'
  basketball.castShadow=true
  basketball.receiveShadow=true
  basketball.position.set(...center)
  basketball.rotation.set(.19,-.27,-.39)
  player.add(basketball)
  return basketball
}
