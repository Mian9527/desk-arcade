// 杖托位于各自 627 × 627 印刷稿上。抽出手臂时，手和宝珠用同一段位移。
export function staffTip(star,animated=true){
  if(star===2)return animated?[.252,.697]:[.239,.704]
  if(star===3)return animated?[.281,.697]:[.267,.704]
  return [.287,.766]
}

export const royalColor=star=>star===2?'#37c9ff':star===3?'#ff5a17':'#ffbd11'
const tau=Math.PI*2

// 二星是沿菱形四角展开的银翼，三星为随杖旋转的十二道日芒。
export function seal(c,star,x,y,r,t){
  if(!(star>1&&r>0))return
  c.save()
  c.translate(x,y);c.scale(r,r)
  c.lineJoin='round'
  const blue=star===2
  c.strokeStyle=blue?'#bffbff':'#ffed78'
  c.fillStyle=blue?'#1684e6':'#ff4818'
  c.lineWidth=.055
  if(blue){
    for(const d of [-1,1]){
      c.save();c.scale(d,1);c.rotate(-.16*Math.cos(t*18))
      for(let j=0;j<3;j++){
        c.beginPath();c.moveTo(.19,0)
        c.lineTo(1.25-j*.18,-.65+j*.34);c.lineTo(.86-j*.16,-.19+j*.29)
        c.lineTo(.22,.23);c.closePath();c.fill();c.stroke()
      }
      c.restore()
    }
    c.beginPath();c.moveTo(0,-.69);c.lineTo(.44,0);c.lineTo(0,.69);c.lineTo(-.44,0)
    c.closePath();c.fill();c.stroke()
  }else{
    c.rotate(t*2.25)
    for(let i=0;i<12;i++){
      c.rotate(tau/12)
      c.beginPath();c.moveTo(-.14,-.43);c.lineTo(0,i%2?-1.17:-.83)
      c.lineTo(.14,-.43);c.closePath();c.fill();c.stroke()
    }
    c.beginPath();c.arc(0,0,.45,0,tau);c.fill();c.stroke()
  }
  c.fillStyle='#fffad5';c.beginPath();c.arc(-.07,-.1,.18,0,tau);c.fill()
  c.restore()
}

export function sealBurst(c,star,p,z,u){
  if(!p||!(star>1&&u>0&&u<1))return
  c.save()
  c.globalAlpha*=Math.sin(Math.PI*u)**.55
  const n=star===2?4:7
  for(let i=0;i<n;i++){
    const angle=tau*i/n+.43*u
    const r=z*(.19+.48*u)
    seal(c,star,p.x+r*Math.cos(angle),p.y+r*.8*Math.sin(angle),z*(.12-.06*u),u)
  }
  c.restore()
}

export function royalTrail(c,star,from,p,z,t){
  if(!p||!from||!(star>1))return
  const angle=Math.atan2(p.y-from.y,p.x-from.x)
  const length=Math.min(z*.71,Math.hypot(p.x-from.x,p.y-from.y))
  c.save();c.translate(p.x,p.y);c.rotate(angle)
  c.lineCap='round'
  for(const d of [-1,1]){
    c.beginPath();c.moveTo(0,0)
    c.quadraticCurveTo(-length*.54,length*d*(.14+.08*Math.sin(t*33)),-length,d*.025*z)
    c.strokeStyle=royalColor(star);c.lineWidth=.049*z;c.stroke()
    c.strokeStyle='#fffbd3';c.lineWidth=.014*z;c.stroke()
  }
  c.restore()
  seal(c,star,p.x,p.y,.134*z,t)
}

// 与原有金蛋使用相同的原点、尺寸和投掷轨迹。镶嵌花纹随网格翻转。
export function royalGem(T,star){
  const geometry=new T.SphereGeometry(1,32,24)
  geometry.scale(.236,.302,.236)
  const material=new T.ShaderMaterial({
    uniforms:{blue:{value:star===2}},
    vertexShader:`varying vec3 eye,local;
      void main(){
        eye=normalMatrix*normal;local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 eye,local;
      uniform bool blue;
      void main(){
        vec3 n=normalize(eye),v=normalize(local);
        float light=dot(n,normalize(vec3(-.42,.69,.58)));
        vec3 rim=blue?vec3(.75,1.,1.):vec3(1.,.9,.23);
        vec3 color=mix(blue?vec3(.04,.08,.56):vec3(.72,.02,.08),
          blue?vec3(.12,.79,1.):vec3(1.,.6,.05),smoothstep(-.54,.87,light));
        float a=atan(v.x,v.z);
        float line=abs(abs(v.y)-.22-.13*cos(a*(blue?4.:7.)));
        color=mix(color,rim,1.-smoothstep(.026,.10,line));
        color+=rim*(pow(max(0.,light),13.)+pow(1.-max(n.z,0.),2.));
        gl_FragColor=vec4(color,1.);
      }`
  })
  return new T.Mesh(geometry,material)
}
