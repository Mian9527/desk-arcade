// 《球出道》球手的雕塑头。以喙朝向 +Z，下巴最低点为局部原点。
const {sin,cos,PI,sqrt,abs,exp,pow}=Math
const circle=PI*2
const sq=x=>x*x
const clamp=x=>Math.min(1,Math.max(0,x))
const soft=x=>{x=clamp(x);return x*x*(3-2*x)}
const bell=x=>exp(-x*x)

// 发束的截面随曲线变宽、翻卷、收尖。位置和两个半径一起插值。
function spline(points,t){
  const f=clamp(t)*(points.length-1),i=Math.min(points.length-2,Math.floor(f)),u=f-i
  const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)]
  return b.map((v,k)=>v+.5*u*(c[k]-a[k]+u*(2*a[k]-5*v+4*c[k]-d[k]+u*(3*(v-c[k])+d[k]-a[k]))))
}

// 同一材质的曲面合并上传。闭合截面直接共用首尾的顶点与法线。
function surfaces(THREE,group){
  const batches=new Map()
  function grid(name,columns,rows,loop,reverse,point){
    if(!batches.has(name))batches.set(name,{p:[],rgb:[],idx:[]})
    const {p,rgb,idx}=batches.get(name)
    const stride=loop?columns:columns+1,base=p.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<stride;i++){
      const [x,y,z,color]=point(i/columns,j/rows)
      // 毛发与五官共用同一头部局部坐标，成品按身体和球场取景定宽高。
      p.push(.827*x,1.059*y,.936*z)
      rgb.push(color.r,color.g,color.b)
      if(i<columns&&j<rows){
        const a=base+j*stride+i,b=base+j*stride+(i+1)%stride
        const c=a+stride,d=b+stride
        if(reverse)idx.push(a,c,b,b,c,d)
        else idx.push(a,b,c,b,d,c)
      }
    }
  }
  const finish=materials=>{
    for(const [name,{p,rgb,idx}] of batches){
      const geo=new THREE.BufferGeometry()
      geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,...materials[name]}))
      mesh.name=name
      mesh.castShadow=name==='silver'||name==='porcelain'
      mesh.receiveShadow=true
      group.add(mesh)
    }
  }
  return {grid,finish}
}

// 每圈有独立的前后纵深。高光在前额、浅眼窝、喙根和下巴间平滑过渡。
const contours=[
  [0,    .119,.119, .119,.00],
  [.025, .098,.355,-.105,.03],
  [.12,  .065,.521,-.300,.05],
  [.25,  .039,.615,-.452,.09],
  [.435, .016,.695,-.588,.14],
  [.60,  .005,.746,-.692,.18],
  [.75,     0,.752,-.752,.20],
  [.934,    0,.736,-.779,.20],
  [1.11,    0,.732,-.760,.17],
  [1.26,    0,.694,-.702,.13],
  [1.42,    0,.624,-.612,.09],
  [1.56,    0,.504,-.50, .05],
  [1.69,    0,.362,-.349,.03],
  [1.77,    0,.171,-.173,.00],
  [1.8,     0,   0,    0,.00]
]

// 用一条三次贝塞尔曲线从下巴中点连续展开到颞侧。
// 起点切线水平、终点切线竖直，颊下只有一段匀顺的圆弧。
// 后半段沿上额回到头顶，略减弧度以便衔接发际线。
function outline(y){
  const temple=.978
  const lower=y<=temple
  const t=sqrt(clamp(lower?y/temple:(1.8-y)/(1.8-temple)))
  const k=lower?.515:.474
  return .806*t*(3*k*sq(1-t)+3*t*(1-t)+t*t)
}

function section(y){
  let i=0
  while(i<contours.length-2&&contours[i+1][0]<y)i++
  const a=contours[Math.max(0,i-1)],b=contours[i],c=contours[i+1],d=contours[Math.min(i+2,contours.length-1)]
  const h=c[0]-b[0],u=clamp((y-b[0])/h),v=1-u
  const values=b.map((n,k)=>n+(c[k]-n)*u*u*(3-2*u)+h*u*v*(
    v*(c[k]-a[k])/(c[0]-a[0])-u*(d[k]-n)/(d[0]-b[0])))
  return [y,outline(y),...values.slice(1)]
}
function skin(x,y,ring=section(y)){
  const [,w,z,front,,flat]=ring
  const q=sq(x/Math.max(.001,w))
  const a=abs(x)
  const socket=bell((a-.338)/.265)*bell((y-.89)/.172)
  const brow=bell((a-.341)/.29)*bell((y-1.12)/.112)
  const bill=bell(x/.153)*bell((y-.569)/.154)
  const bridge=bell(x/.14)*bell((y-.917)/.157)
  const relief=-.042*socket+.009*brow+.039*bill+.011*bridge
  return z+(front-z)*sqrt(Math.max(0,1-q))*(1+flat*q)+relief*soft((1-q)*2.6)*soft(w/.4)
}

export function createHead(THREE){
  const head=new THREE.Group()
  head.name='中分篮球手'
  const {grid,finish}=surfaces(THREE,head)
  const color=hex=>new THREE.Color(hex)
  const ivory=color(0xffebc9),pink=color(0xfb885d),shaded=color(0xaa736c)
  const rings=Array.from({length:105},(_,i)=>section(.9*(1-cos(PI*i/104))))
  grid('porcelain',160,rings.length-1,true,false,(u,v)=>{
    const ring=rings[Math.round(v*(rings.length-1))]
    const [y,w,corner,,back]=ring
    const a=circle*u,x=w*sin(a)
    const z=cos(a)>=0?skin(x,y,ring):corner+(corner-back)*cos(a)
    const front=soft(z/.43)
    const cheek=bell((abs(x)-.532)/.158)*bell((y-.628)/.086)*front
    const under=soft((.34-y)/.43)
    const edge=1.53-.49*soft((abs(x)-.22)/.505)
    const shade=soft((y-edge+.13)/.19)*front
    const eyes=bell((abs(x)-.35)/.245)*bell((y-.883)/.162)*front
    const chin=bell(x/.146)*bell((y-.483)/.063)*front
    const c=ivory.clone().lerp(pink,.426*cheek).lerp(shaded,.19*under+.46*shade+.155*eyes+.185*chin)
    return [x,y,z,c]
  })

  const ink=color(0x201528),iris=color(0x925129),white=color(0xfffbef),gold=color(0xffbf63)
  for(const side of [-1,1]){
    // 一边眉峰略微上挑，眼神保持正向。睑缘与虹膜都限制在同一眼窝的弧面内。
    const lift=side>0?.022:0
    const top=x=>.95+lift+(x-.341)*(side>0?.072:.041)-.01*sq((x-.341)/.24)
    const lens=(x,y)=>{
      const q=sq((x-.345)/.262)+sq((y-.88)/.214)
      return skin(x,y)+.003+.047*sq(clamp(1-q*.88))
    }
    function eye(span,height,depth,paint,cx=.345){
      grid('enamel',48,16,false,side>0,(u,v)=>{
        const t=PI*(u-.5),x=cx+span*sin(t)
        const y=top(x)-height*cos(t)*v
        return [x*side,y,lens(x,y)+depth,paint(u,v)]
      })
    }
    eye(.251,.2,.0,()=>ink)
    eye(.228,.178,.004,(u,v)=>white.clone().lerp(color(0x937282),.32*bell(v/.33)))
    eye(.125,.142,.008,(u,v)=>ink.clone().lerp(iris,v*v))
    eye(.092,.111,.013,()=>ink,.337)
    function shine(x0,y0,w,h,c){
      grid('sparkle',20,4,true,true,(u,v)=>{
        const x=x0+w*v*cos(circle*u),y=y0+h*v*sin(circle*u)
        return [x,y,lens(x*side,y)+.010+.007*(1-v*v),c]
      })
    }
    shine(.322*side-.027,.888+lift,.028,.022,white)
    shine(.337*side+.031,.866+lift,.012,.009,gold)

    // 下边缘嵌入眼白的上眼睑，独立眉弓从额面轻轻抬起。
    grid('brow',18,44,true,side>0,(u,v)=>{
      const x=.084+.532*v
      const taper=pow(sin(PI*v),.27)
      const h=.009+.017*taper
      const y=top(x)+.009+h*sin(circle*u)
      const z=lens(x,y)+.002+.026*taper*cos(circle*u)-.019*(1-taper)
      return [x*side,y,z,ink]
    })
    grid('brow',18,36,true,side>0,(u,v)=>{
      const x=.142+.461*v
      const taper=pow(sin(PI*v),.45)
      const y=top(x)+.107+lift+.026*sin(PI*v)-.015*v+(.008+.013*taper)*(1-.48*v)*sin(circle*u)
      const z=skin(x,y)-.005+(.003+.024*taper)*cos(circle*u)
      return [x*side,y,z,color(0x51435a)]
    })
  }

  // 鸟喙的上缘衔接中线。喙下弧收进小下巴，朝一侧轻轻抬起的嘴角给出表情。
  const honey=color(0xffbd36),orange=color(0xfe7620),seam=color(0x802e20)
  const lip=x=>.592-.012*x*x+.014*x+.026*pow(x,4)
  for(const side of [-1,1]){
    grid('bill',44,18,false,side>0,(u,t)=>{
      const x=sin((u-.5)*PI),w=sqrt(Math.max(0,1-x*x)),roof=side>0
      const px=x*.182
      const curve=(1-sqrt(x*x+.014)+.007)*.61+w*.39
      const y=lip(x)+side*((roof?.131:.089)*curve*pow(1-t,1.2)+.009*w*t)
      const z=skin(px,y)-.012+w*(roof?.174:.155)*sin(t*PI*.5)
      const c=orange.clone().lerp(honey,roof?.95-.54*x*x:.39-.25*x*x)
      return [px,y,z,c]
    })
  }
  grid('brow',44,10,false,false,(u,t)=>{
    const x=sin((u-.5)*PI),px=x*.182,w=sqrt(Math.max(0,1-x*x))
    const y=lip(x)+.023*(t-.5)*w
    return [px,y,skin(px,y)-.014+.155*w,seam]
  })

  const silver=color(0xbab9ca),pearl=color(0xfff7ed),ash=color(0x40334f),slate=color(0x706a83)
  // 贴头的底发从圆润的枕部延伸到耳侧和额角，给中缝与发梢下面提供深色衬底。
  grid('silver',144,37,true,false,(u,t)=>{
    const a=(u-.5)*circle,l=abs(a)
    const edge=1.568-.7*soft((l-.13)/1.28)-.26*soft((l-1.27)/.95)+.07*soft((l-2.35)/.7)
    const angle=Math.asin((edge+.08-.975)/1.003)
    const h=angle+(PI/2-angle)*t
    const r=cos(h),part=bell(r*sin(a)*13)*(.5+.5*soft(cos(a)+.5))
    const fluting=.5+.5*cos(29*a+1.7*sin(5*t))
    const dome=r*(.704+.284*soft(t*11)+.012*fluting-.035*part)
    const x=.923*dome*sin(a),z=.864*dome*cos(a)-.042
    const y=.975+1.003*sin(h)-.076*part*sq(sin(h))-.098*bell((t-.034)/.043)
    const c=slate.clone().lerp(ash,.63*part+.12*(1-fluting)).lerp(silver,.52*soft(t*3))
    return [x,y,z,c]
  })

  // 侧视时刘海需要包住太阳穴。每束沿三维样条扫掠椭圆截面，发纹也顺着弧线扭转。
  const V=THREE.Vector3
  function lock(side,points,axis,tint,seed,sections=38){
    const n=new V(...axis).normalize()
    const curves=[]
    for(let i=0;i<=sections;i++){
      const t=i/sections
      const [x,y,z,w,d]=spline(points,t)
      const center=new V(x,y,z),pre=new V(...spline(points,t-.002)),post=new V(...spline(points,t+.002))
      const tangent=post.sub(pre).normalize(),across=n.clone().cross(tangent).normalize()
      const out=tangent.clone().cross(across).normalize()
      curves.push({center,w:Math.max(.001,w),d:Math.max(.001,d),across,out})
    }
    grid('silver',40,sections,true,side<0,(u,t)=>{
      const {center,w,d,across,out}=curves[Math.round(t*sections)]
      const a=u*circle,phase=cos(a)*PI*2+.42*sin(6*t+seed)+seed
      const flute=.53+.28*cos(2.35*phase)+.19*cos(4.63*phase+.76*sin(phase))
      const glossy=pow(Math.max(0,sin(a)),1.4)
      const detail=.964+.056*flute
      const p=center.clone().addScaledVector(across,w*cos(a)).addScaledVector(out,d*sin(a)*detail)
      const shine=bell((t-.32-.056*cos(a))/.12)+.72*bell((t-.7+.115*cos(a))/.1)
      const rim=soft((sin(a)+.18)/1.06)
      const c=ash.clone().lerp(silver,.16+.57*rim+.205*flute)
        .lerp(pearl,clamp((.11+.31*shine)*glossy+.21*flute*glossy))
        .lerp(slate,clamp(.37*bell(t/.22)+.11*bell((t-1)/.15)))
        .multiplyScalar(tint)
      return [side*p.x,p.y,p.z,c]
    })
  }
  for(const side of [-1,1]){
    // 额前主发瓣，沿内弯掠过眉尾，发尖回卷。
    const a=side>0?.012:0
    lock(side,[
      [.002,1.528,.452,.015,.026],
      [.102,1.724,.565,.098,.109],
      [.255,1.753+a,.585,.158,.164],
      [.406,1.604,.603,.158,.149],
      [.507,1.386,.650,.132,.117],
      [.650,1.245,.586,.105,.103],
      [.829,1.18,.464,.077,.063],
      [.93,1.09,.373,.047,.041],
      [.933,.984,.337,.001,.001]
    ],[.16,0,1],1,1.5,52)
    // 第二瓣从顶线向外隆起，在鬓角上方形成一条轻微反翘的 S 形剪影。
    lock(side,[
      [.003,1.677,.444,.025,.035],
      [.11,1.85,.438,.09,.10],
      [.296,1.859,.420,.151,.15],
      [.483,1.734+a,.457,.178,.165],
      [.627,1.53,.469,.156,.152],
      [.779,1.414,.424,.115,.119],
      [.931,1.37,.311,.072,.086],
      [1.025,1.272,.240,.035,.043],
      [1.009,1.205,.199,.001,.002]
    ],[.3,.15,1],.97,3)
    lock(side,[
      [.005,1.8,.26,.041,.064],
      [.136,1.922,.261,.086,.131],
      [.343,1.886,.264,.117,.174],
      [.557,1.72,.263,.135,.181],
      [.728,1.556,.235,.105,.17],
      [.857,1.492,.204,.070,.091],
      [.982,1.508,.164,.001,.001]
    ],[.28,.2,1],.95,4)
    // 填满前额内弯与顶冠，向鬓角倾斜的背梳弧度衔接前后两组发流。
    lock(side,[
      [.001,1.515,.443,.01,.019],
      [.083,1.627,.515,.072,.081],
      [.202,1.658,.57,.09,.097],
      [.299,1.591,.584,.079,.119],
      [.403,1.356,.62,.04,.077],
      [.562,1.268,.53,.001,.002]
    ],[.16,0,1],.51,.8,30)
    lock(side,[
      [.002,1.87,.028,.012,.035],
      [.164,1.923,.072,.105,.142],
      [.372,1.859,.097,.102,.177],
      [.613,1.675,.126,.127,.191],
      [.788,1.453,.071,.135,.149],
      [.906,1.286,.038,.093,.114],
      [.968,1.1,.025,.04,.061],
      [.994,.971,.028,.002,.002]
    ],[.32,.12,1],.88,.2)
    // 脸侧向后收束，耳前留出整块蛋形脸颊。
    lock(side,[
      [.544,1.44,.463,.022,.06],
      [.689,1.308,.484,.096,.101],
      [.823,1.226,.392,.150,.15],
      [.915,1.064,.287,.155,.122],
      [.891,.877,.19,.131,.132],
      [.811,.727,.154,.059,.107],
      [.766,.648,.151,.001,.001]
    ],[.86,0,.52],.82,1)
    lock(side,[
      [.65,1.493,.262,.034,.064],
      [.82,1.338,.205,.125,.159],
      [.921,1.21,.105,.157,.144],
      [.948,1.02,-.012,.139,.108],
      [.889,.853,-.111,.128,.113],
      [.823,.731,-.145,.065,.071],
      [.832,.652,-.12,.002,.002]
    ],[1,.05,.11],.87,5)
    // 冠部和枕部的发流逐束向后梳。改变末端长度以免形成生硬齐切边。
    for(let j=0;j<5;j++){
      const angle=1.52+.344*j
      const knots=[]
      for(let k=0;k<=8;k++){
        const t=k/8
        const phi=t*(2.04+.1*sin(3.7*j))
        const azimuth=angle+.36*sin(t*PI*1.7+.1*j)*(j===4?.28:.76)
        const r=sin(phi)
        const fade=pow(sin(PI*t),.63)
        const width=.008+r*.228*soft((1-t)*4.7)+.024*fade
        const depth=.003+.117*fade
        knots.push([.908*sin(azimuth)*r,.987+.97*cos(phi),-.038+.855*cos(azimuth)*r,width,depth])
      }
      lock(side,knots,[sin(angle),.16,cos(angle)],.93-.025*(j%2),j+2.5,40)
      const base=[]
      for(let k=0;k<=6;k++){
        const t=k/6
        const phi=1.29+t*(.89+.066*sin(3.7*j))
        const a=angle+.145-.153*sin(t*PI*.7)
        const r=sin(phi)*(.96-.065*soft((t-.79)/.21))
        base.push([.925*sin(a)*r,.966+.927*cos(phi),-.028+.865*cos(a)*r,
          .018+.21*pow(sin(PI*t),.52),.003+.107*sin(PI*t)])
      }
      lock(side,base,[sin(angle),.02,cos(angle)],.64,j,24)
    }
  }

  finish({
    porcelain:{roughness:.48},silver:{roughness:.4,metalness:.13},
    brow:{roughness:.56},enamel:{roughness:.41},bill:{roughness:.36},
    sparkle:{emissive:0xfff3cf,emissiveIntensity:.35,roughness:.16}
  })
  return head
}
