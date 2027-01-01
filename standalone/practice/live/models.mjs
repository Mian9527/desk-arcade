import {extra} from './models-extra.mjs'
import {armId} from '../weapons.mjs'

// 金属、亮漆及软胶用同一套材质。表面光泽按零件写入，反光随朝向走。
const metal=new Set([0xffc339,0xffb326,0xffec63,0x7285a8,0x62749a,0xd8f8ff,0xd4f3ff])
const matte=new Set([0x25223a,0x191939,0xff7817,0xa44530,0x983615,0xffefcf,0xfff8dd])

function enamel(T){
  return new T.ShaderMaterial({
    vertexColors:true,toneMapped:false,
    vertexShader:`
      attribute float gloss;
      varying vec4 surface;
      varying vec3 facing,local;
      void main(){
        local=position;
        surface=vec4(color,gloss);
        facing=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 surface;
      varying vec3 facing,local;
      uniform mat3 normalMatrix;
      // 皮革沿球面排布，按像素覆盖率滤掉细小颗粒。
      vec3 leather(){
        vec3 p=normalize(local);
        float g=min(min(abs(p.x),abs(p.y)),abs(abs(p.x)-.46-.30*p.y*p.y/max(.001,1.-p.x*p.x))*.86);
        float aa=max(.002,fwidth(g)*.62);
        float shell=smoothstep(.021-aa,.021+aa,g);
        float bevel=smoothstep(.019,.056,g);
        float lat=asin(clamp(p.y,-1.,1.))*22.;
        float row=floor(lat);
        float count=max(4.,floor(136.*cos((row+.5)/22.)+.5));
        vec2 tile=vec2(atan(p.z,p.x)*count/6.2831853+.5*mod(row,2.),lat);
        vec2 d=fract(tile)-.5;
        float pip=1.-smoothstep(.095,.24,dot(d,d));
        float detail=1.-smoothstep(.42,1.2,length(fwidth(p))*22.);
        vec3 n=normalize(normalMatrix*p);
        float relief=.024*bevel+.006*pip*detail*bevel;
        vec2 slope=vec2(dFdx(relief),dFdy(relief))/max(.001,length(fwidth(p)));
        n=normalize(n-vec3(slope,0.));
        vec3 key=normalize(vec3(-.48,.78,.68));
        float light=dot(n,key);
        vec3 skin=vec3(1.,.191,.0116)*mix(vec3(.63,.39,.60),vec3(1.,1.18,1.81),.54+.46*pip*detail);
        skin*=.62+.38*bevel;
        vec3 paint=mix(vec3(.019,.008,.012),skin,shell);
        paint*=vec3(.48,.32,.32)+max(0.,light)*vec3(.90,1.1,1.18);
        float glint=max(0.,dot(n,normalize(key+vec3(0.,0.,1.))));
        paint+=vec3(1.,.84,.65)*(.22*pow(glint,26.)+.13*pow(glint,95.))*(.26+.74*shell);
        paint+=vec3(.46,.32,.23)*pow(1.-max(0.,n.z),3.)*(.28+.72*max(0.,n.x));
        return paint;
      }
      void main(){
        vec3 n=normalize(facing);
        vec3 base=surface.rgb;
        float polished=surface.a;
        // 暖色顶灯，右侧冷光。亮暗交界带一层柔和的反射，暗侧仍保留原色。
        float key=dot(n,vec3(-.44,.72,.53));
        float rim=smoothstep(.48,.98,dot(n,vec3(.87,.36,.33)));
        float diffuse=.34+.40*smoothstep(-.32,.36,key)+.50*max(key,0.);
        vec3 paint=base*diffuse;
        paint+=vec3(.36,.73,1.)*rim*(.13+.29*polished);
        float spec=max(0.,dot(n,vec3(-.25,.405,.879)));
        float gleam=pow(spec,18.)*.14+pow(spec,68.)*.7;
        float strip=1.-smoothstep(.02,.20,abs(n.y+.27*n.x-.29));
        vec3 shine=mix(vec3(1.,.99,.94),base,.39*polished);
        paint+=shine*(gleam*(.14+polished)+.31*strip*polished*polished);
        paint*=.63+.37*smoothstep(.025,.34,n.z);
        if(polished<.001)paint=leather();
        gl_FragColor=vec4(paint,1.);
        #include <colorspace_fragment>
      }`
  })
}

// 每面中间保留一块平面，外圈顶点在八个小圆角上。只建立一次拓扑，
// 每个零件按实际最薄边计算半径，避免细长的金属边被拉成椭圆。
function chamfer(T){
  const g=new T.BoxGeometry(1,1,1,3,3,3)
  const {position:p,normal:n}=g.attributes
  const axis=v=>Math.abs(v)>.4?Math.sign(v):0
  const v=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.set(axis(p.getX(i)),axis(p.getY(i)),axis(p.getZ(i))).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
  return (a,b,d,r)=>{
    for(let i=0;i<p.count;i++){
      p.setXYZ(i,
        Math.sign(p.getX(i))*(a*.5-r)+r*n.getX(i),
        Math.sign(p.getY(i))*(b*.5-r)+r*n.getY(i),
        Math.sign(p.getZ(i))*(d*.5-r)+r*n.getZ(i))
    }
    return g
  }
}

// 两条大圆与两条弧缝贴着同一个球面。沟沿微高，交叉处错开深度，
// 避免旋转中四个相交的圆环浮出球面或闪烁。
function panelSeams(T){
  const p=[],n=[],index=[]
  const path=(j,a)=>{
    const s=Math.sin(a),c=Math.cos(a)
    if(j===0)return new T.Vector3(c,0,s)
    if(j===1)return new T.Vector3(0,s,c)
    const x=(j===2?1:-1)*(.46+.30*s*s),r=Math.sqrt(1-x*x)
    return new T.Vector3(x,r*s,r*c)
  }
  const count=48
  for(let j=0;j<4;j++)for(let i=0;i<=count;i++){
    const a=i*2*Math.PI/count,center=path(j,a)
    const tangent=path(j,a+.01).sub(path(j,a-.01))
    const side=new T.Vector3().crossVectors(center,tangent).normalize()
    const start=p.length/3
    for(const d of [-.059,-.035,.035,.059]){
      const lip=Math.abs(d)>.04
      const v=center.clone().addScaledVector(side,d).normalize()
      const normal=v.clone().addScaledVector(side,lip?-.4*Math.sign(d):0).normalize()
      v.multiplyScalar(1.005+(lip?.008:0)+.001*j)
      p.push(v.x,v.y,v.z)
      n.push(normal.x,normal.y,normal.z)
    }
    if(i<count)for(let k=start;k<start+3;k++)index.push(k,k+4,k+1,k+1,k+4,k+5)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setIndex(index)
  return g
}

// 每件道具合成一个带顶点色的索引网格。
// 模型局部坐标以握点为原点，+X 指向目标，+Z 为正面。投射物围绕中心旋转。
function sculpt(T,w,shot,unit){
  const vertices=[],colors=[],normals=[],gloss=[],indices=[]
  const leatherBall=w.id===0||shot&&w.shot==='streetball'
  // 一场中所有武器共用 CPU 侧单位几何，变换后直接写进合批网格。
  const pos=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix4(),nm=new T.Matrix3()
  function add(c,g,x,y,z,sx=1,sy=1,sz=1,q=new T.Quaternion()){
    const color=new T.Color(c),offset=vertices.length/3
    // 零光泽通道标记橙皮篮球，仍共用一份武器材质。
    const shine=leatherBall?0:metal.has(c)?245:matte.has(c)?36:115
    matrix.compose(pos.set(x,y,z),q,normal.set(sx,sy,sz))
    nm.getNormalMatrix(matrix)
    const {position:p,normal:n}=g.attributes
    for(let i=0;i<p.count;i++){
      pos.fromBufferAttribute(p,i).applyMatrix4(matrix)
      normal.fromBufferAttribute(n,i).applyNormalMatrix(nm)
      vertices.push(pos.x,pos.y,pos.z)
      normals.push(Math.round(32767*normal.x),Math.round(32767*normal.y),Math.round(32767*normal.z))
      colors.push(color.r,color.g,color.b)
      gloss.push(shine)
    }
    if(g.index)for(const i of g.index.array)indices.push(offset+i)
    else for(let i=0;i<p.count;i++)indices.push(offset+i)
  }
  function oval(c,x,y,z,a,b=a,d=a){
    add(c,unit.ball??=new T.SphereGeometry(1,16,10),x,y,z,a,b,d)
  }
  function ring(c,x,y,z,r,t,rx=0,ry=0,rz=0,arc=2*Math.PI){
    const g=new T.TorusGeometry(r,t,6,Math.max(8,Math.ceil(arc*4)),arc)
    add(c,g,x,y,z,1,1,1,new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'ZYX')))
  }
  function box(c,x,y,z,a,b,d,rz=0){
    const q=new T.Quaternion().setFromAxisAngle(unit.z,rz)
    const smallest=Math.min(a,b,d)
    if(smallest<.038)return add(c,unit.box??=new T.BoxGeometry(),x,y,z,a,b,d,q)
    const rounded=unit.rounded??=chamfer(T)
    add(c,rounded(a,b,d,Math.min(.048,.24*smallest)),x,y,z,1,1,1,q)
  }
  function rod(c,x,y,z,ex,ey,ez,r,tip=r){
    const axis=new T.Vector3(ex-x,ey-y,ez-z),length=axis.length()
    const q=new T.Quaternion().setFromUnitVectors(unit.y,axis.normalize())
    if(tip===r){
      add(c,unit.pin??=new T.CylinderGeometry(1,1,1,10),(x+ex)/2,(y+ey)/2,(z+ez)/2,r,length,r,q)
    }else{
      add(c,new T.CylinderGeometry(tip,r,length,10),(x+ex)/2,(y+ey)/2,(z+ez)/2,1,1,1,q)
    }
  }
  function poly(c,points,depth,z=0){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const body=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
    add(c,body,0,0,z-depth/2)
  }
  function ball(r,c){
    const surface=leatherBall?(unit.basketball??=new T.SphereGeometry(1,50,36)):(unit.leather??=new T.SphereGeometry(1,28,18))
    add(c,surface,0,0,0,r,r,r)
    add(ink,unit.seams??=panelSeams(T),0,0,0,r,r,r)
  }
  const kit={oval,ring,rod,box,poly,ball}
  if(w.id>=27&&w.id<=53)extra(kit,w,shot)
  else draw(kit,w,shot)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('normal',new T.Int16BufferAttribute(normals,3,true))
  g.setAttribute('gloss',new T.Uint8BufferAttribute(gloss,1,true))
  g.setIndex(indices)
  return g
}

export function createWeaponModels(T){
  const material=enamel(T)
  const cache=new Map(),unit={y:new T.Vector3(0,1,0),z:new T.Vector3(0,0,1)}
  function get(w,shot=false,fold=0){
    const key=w.id+(shot&&w.shot&&w.id!==0&&w.id!==26&&w.shape!=='phone'?':shot':'')+(fold?':fold'+fold:'')
    if(fold)w={...w,shot:fold>0?'mailTop':'mailBottom'}
    if(!cache.has(key))cache.set(key,sculpt(T,w,shot&&!!w.shot,unit))
    const model=new T.Mesh(cache.get(key),material)
    model.name=shot?w.shot:w.name
    return model
  }
  function dispose(){
    for(const g of cache.values())g.dispose()
    cache.clear()
    material.dispose()
  }
  return {get,dispose}
}

const ink=0x25223a,steel=0x7285a8,ice=0xd8f8ff,gold=0xffc339,red=0xf53e45,
  jade=0x17c28d,mint=0x5cffe1,pink=0xff6caa,cream=0xffefcf,wood=0xa44530,sky=0x369ffb,
  orange=0xff7817,violet=0x8952d9,pi=Math.PI

function draw({box,rod,ring,poly,oval,ball},w,shot){
  // 交替色的握把和护圈，在缩小后仍能分清柄与刃。
  const grip=(length,c=ink)=>{
    rod(c,-.12,0,0,length,0,0,.079,.06)
    for(const x of [-.11,.12])rod(gold,x-.022,0,0,x+.022,0,0,.087)
  }
  const arc=(c,x,y,r,a,width=.048,z=0)=>ring(c,x,y,z,r,width,0,0,-a,a*2)
  const melon=(x,s)=>{
    for(const [k,c,z] of [[1,jade,.12],[.84,cream,.14],[.72,red,.16]]){
      const pts=[[x,0]]
      for(let i=-6;i<=6;i++){
        const a=i*.16
        pts.push([x+k*s*Math.cos(a),k*s*Math.sin(a)])
      }
      poly(c,pts,z)
    }
    for(const i of [-1,0,1])oval(ink,x+s*(i?.4:.52),s*i*.2,.079,.042,.027,.017)
  }
  const blade=(x,k)=>{
    const p=(a,b)=>[x+a*k,b*k]
    poly(ice,[p(.2,-.116),p(.82,-.085),p(1.1,0),p(.82,.085),p(.2,.116)],.073)
    poly(sky,[p(.2,-.116),p(.82,-.085),p(1.1,0),p(.2,0)],.086)
    rod(violet,x-.1*k,0,0,x+.2*k,0,0,.074*k)
    box(gold,x+.19*k,0,0,.086*k,.44*k,.12)
    oval(mint,x+.2*k,0,.075,.087*k)
  }
  const charm=(x,k)=>{
    box(gold,x,0,0,.8*k,.42*k,.067)
    for(const i of [-1,1])box(red,x+.32*i*k,0,.038,.043*k,.41*k,.017)
    box(red,x,0,.04,.21*k,.21*k,.018,.78)
    box(cream,x,0,.055,.09*k,.09*k,.02,.78)
  }
  if(shot)switch(w.shot){
    case 'egg':
      oval(gold,0,0,0,.236,.302,.236)
      oval(cream,-.077,.113,.194,.046,.072,.026)
      return
    case 'wave':
      // 麦头飞出的中心音符，三道扩散环按镜头投影绘制。
      oval(mint,-.078,-.108,0,.104,.079,.056)
      box(mint,.011,.049,0,.049,.325,.056)
      box(mint,.106,.186,0,.224,.071,.056,-.37)
      return
    case 'phone':break
    case 'note':
      oval(mint,-.082,-.17,0,.161,.115,.093)
      box(mint,.024,.06,0,.091,.451,.08)
      box(gold,.13,.18,0,.293,.13,.094,-.47)
      return
    case 'staffNote':
      // 三道渐细的谱线托住一颗带旗的音符，手持和飞出时共用金边与青玉色。
      for(let i=-1;i<=1;i++)rod(i?mint:ice,-.4+.066*Math.abs(i),.13*i,-.06,.09,.13*i,-.06,.014,.034)
      oval(ink,-.016,-.122,0,.195,.148,.103)
      oval(gold,-.016,-.122,.046,.164,.118,.089)
      oval(mint,-.016,-.122,.081,.131,.092,.074)
      oval(ice,-.061,-.088,.149,.039,.021,.011)
      rod(gold,.106,-.118,0,.106,.255,0,.049,.044)
      poly(gold,[[.063,.255],[.147,.255],[.274,.202],[.343,.091],[.329,-.014],[.266,.07],[.181,.119],[.077,.132]],.098)
      poly(cream,[[.079,.231],[.14,.231],[.259,.182],[.292,.129],[.164,.183],[.079,.192]],.018,.051)
      return
    case 'pip':
      // 黑籽留一圈浅色外壳，越过深色地板和立牌时仍能辨认。
      oval(cream,-.025,0,0,.192,.119,.076)
      oval(0x100c22,-.028,0,.019,.18,.104,.086)
      poly(cream,[[.05,-.108],[.268,0],[.05,.108]],.044)
      poly(0x100c22,[[.054,-.088],[.238,0],[.054,.088]],.066,.008)
      oval(ice,-.092,.041,.094,.047,.016,.012)
      return
    case 'roar':
      // 单个八分音符，符尾向右弯，深色包边和金色切面在浅色球场上也清楚。
      oval(0x32182b,-.105,-.255,0,.247,.177,.074)
      box(0x32182b,.062,.045,0,.184,.77,.094)
      poly(0x32182b,[[0,.43],[.15,.43],[.22,.34],[.345,.24],[.394,.12],[.38,-.01],[.29,-.12],[.22,-.1],[.24,.026],[.19,.105],[.04,.163]],.09)
      oval(0xe77906,-.105,-.255,.055,.208,.136,.065)
      oval(0xffcf19,-.105,-.225,.079,.192,.108,.057)
      box(0xffcd18,.062,.052,.066,.097,.678,.066)
      poly(0xffcb14,[[.04,.39],[.126,.39],[.19,.315],[.31,.215],[.355,.11],[.34,.013],[.283,-.048],[.284,.036],[.217,.135],[.05,.205]],.046,.072)
      rod(cream,.039,-.16,.102,.039,.36,.102,.013)
      rod(cream,.111,.352,.102,.238,.239,.102,.014)
      oval(cream,-.161,-.183,.135,.071,.024,.011)
      return
    case 'mail':
      box(cream,0,0,0,.68,.445,.062)
      for(const i of [-1,1])rod(ink,i*.33,.202,.04,0,-.05,.04,.019)
      oval(red,0,-.05,.058,.09)
      return
    case 'mailTop':case 'mailBottom':{
      const s=w.shot==='mailTop'?1:-1
      box(cream,0,s*.164,0,.68,.328,.018)
      box(gold,0,s*.315,.012,.68,.026,.008)
      for(let i=0;i<3;i++)box(i===2&&s>0?red:ink,-.038*i,s*(.086+i*.082),.014,.52-i*.076,.022,.008)
      return
    }
    case 'pinkNote':
      box(pink,.091,.105,0,.086,.51,.068)
      poly(pink,[[.05,.36],[.14,.36],[.32,.23],[.35,.09],[.24,.16],[.05,.21]],.08)
      for(const k of [1,.85]){
        const heart=[[-.08,-.36],[-.3,-.15],[-.32,-.06],[-.29,.018],[-.22,.054],[-.146,.05],[-.08,-.012],[-.014,.05],[.06,.054],[.13,.018],[.16,-.06],[.14,-.15]]
        poly(k===1?ink:pink,heart.map(([x,y])=>[(x+.08)*k-.08,(y+.13)*k-.13]),.055,k===1?0:.055)
      }
      oval(cream,-.203,-.041,.118,.045,.024,.01)
      return
    case 'sand':
      for(let i=0;i<9;i++)oval(i%2?gold:cream,.23*Math.cos(i*2.4),.23*Math.sin(i*2.4),0,.059)
      poly(gold,[[-.15,0],[0,.24],[.15,0],[0,-.24]],.11)
      return
    case 'shout':
      poly(gold,[[-.34,.04],[-.05,.24],[-.04,.085],[.35,.17],[-.11,-.24],[-.087,-.042]],.14)
      return
    case 'droplet':
      oval(sky,0,0,0,.195)
      oval(ice,-.066,.078,.143,.048,.024,.026)
      return
    case 'sword':
      poly(mint,[[-.53,.015],[.12,.115],[.55,0],[.12,-.115]],.065)
      poly(ice,[[-.37,0],[.15,.068],[.46,0],[.15,-.068]],.025,.04)
      for(const i of [-1,1])rod(mint,-.37,.174*i,0,.04,.133*i,0,.01,.026)
      return
    case 'petal':
      for(let i=0;i<5;i++)oval(i%2?pink:0xffa7df,.16*Math.cos(i*1.257),.16*Math.sin(i*1.257),0,.132,.132,.07)
      oval(gold,0,0,0,.12)
      return
    case 'arrow':
      rod(ice,-.32,0,0,.21,0,0,.045)
      poly(pink,[[.06,.18],[.37,0],[.06,-.18]],.13)
      for(const i of [-1,1])box(gold,-.23,.065*i,0,.225,.1,.08,-.43*i)
      return
    case 'talisman':charm(0,.84);return
    case 'streetball':ball(.272,orange);return
  }
  switch(w.id){
    case 0:ball(.329,orange);break
    case 1:
      grip(.68,red)
      ring(gold,.694,0,0,.206,.054)
      oval(cream,.694,0,0,.163,.163,.15)
      for(const i of [-1,0,1])oval(red,.926-.052*Math.abs(i),.14*i,0,i?.108:.171,.097,.081)
      oval(gold,.696,0,.14,.094)
      break
    case 2:
      rod(ink,-.12,0,0,.61,0,0,.069,.124)
      rod(mint,.13,0,0,.434,0,0,.107,.121)
      oval(steel,.71,0,0,.253,.249,.245)
      ring(pink,.72,0,0,.244,.03,0,pi/2)
      for(const i of [-1,1])ring(ice,.72+.102*i,0,0,.223,.017,0,pi/2)
      break
    case 3:{
      // 分叉电弧，外沿用深淤紫，内芯保留冷紫亮线。
      const path=[[0,0],[.15,.055],[.26,-.048],[.42,.09],[.46,-.013],[.57,.018],[.65,-.105],[.78,.043],[.83,-.006],[1,0]]
      for(const [c,width,z] of [[0x33134e,.041,0],[0x7735b7,.029,.013],[0xd8afff,.008,.026]]){
        const edge=(s)=>path.map(([x,y])=>[x,y+s*width*(1-.72*x)])
        poly(c,[...edge(1),...edge(-1).reverse()],.011,z)
        poly(c,[[.41,.08],[.52,.19],[.61,.147],[.71,.205],[.605,.147-width],[.52,.19-width],[.41,.08-width]],.009,z)
        poly(c,[[.64,-.08],[.7,-.185],[.81,-.21],[.7,-.185+width],[.64,-.08+width]],.009,z)
      }
      break
    }
    case 4:
      box(ink,0,0,0,.41,.79,.088)
      box(0xff6900,0,0,-.046,.37,.74,.011)
      for(const x of [.12,.05,-.02,-.115])box(0xffffff,x,0,-.055,.034,.157,.01)
      box(0xffffff,.05,.065,-.055,.17,.032,.01)
      box(0xff6900,0,0,.038,.397,.778,.063)
      box(0x161624,-.059,.231,.081,.258,.242,.057)
      for(const [x,y] of [[-.113,.279],[-.113,.176],[.001,.279]]){
        ring(steel,x,y,.117,.044,.009)
        oval(0x162039,x,y,.12,.038,.038,.012)
        oval(ice,x-.009,y+.012,.133,.011)
      }
      oval(cream,.003,.174,.113,.021)
      for(const x of [-.101,-.042,.018,.099])box(0xffffff,x,-.168,.073,.029,.128,.012)
      box(0xffffff,-.042,-.118,.073,.144,.029,.012)
      break
    case 5:
      rod(jade,-.092,0,0,.502,0,0,.18,.199)
      rod(mint,.502,0,0,.707,0,0,.199,.09)
      rod(jade,.695,0,0,.933,0,0,.096)
      rod(gold,.85,0,0,.942,0,0,.137)
      rod(cream,.093,0,0,.343,0,0,.206)
      box(red,.21,0,.2,.14,.14,.043,.78)
      break
    case 6:
      grip(.349,wood);melon(.16,.662);break
    case 7:
      for(const s of [-1,1]){
        ring(gold,.2*s,.095,0,.187,.061,0,0,s>0?-2.1:-.4,5.72)
        oval(cream,.2*s,.084,0,.084)
      }
      oval(ink,0,-.085,0,.126,.165,.072)
      oval(red,0,-.13,.055,.081,.069,.031)
      break
    case 8:
      oval(orange,.04,0,0,.235,.173,.165)
      ring(gold,.14,0,0,.172,.04,0,1.57)
      oval(cream,.37,0,0,.255,.22,.2)
      for(let i=0;i<4;i++)oval(cream,.534,.15-i*.1,.087,.097,.067,.114)
      oval(cream,.34,-.1,.157,.131,.078,.087)
      break
    case 9:
      box(ink,.291,0,0,.857,.553,.071)
      box(red,.291,0,.021,.797,.494,.075)
      box(cream,.586,0,.064,.057,.34,.021)
      ring(gold,.213,0,.076,.107,.035)
      box(gold,.352,.063,.076,.207,.086,.061)
      oval(ink,.211,0,.063,.058,.058,.025)
      break
    case 10:
      grip(.76,wood)
      rod(cream,.708,-.326,0,.708,.179,0,.243,.227)
      rod(gold,.708,-.348,0,.708,-.243,0,.254)
      oval(orange,.708,.154,0,.187)
      poly(cream,[[.475,.131],[.475,.336],[.577,.182],[.697,.269],[.783,.157],[.929,.325],[.929,.122]],.184)
      break
    case 11:
      grip(.615,sky)
      rod(ink,.286,0,0,.482,0,0,.072)
      rod(gold,.442,0,0,.543,0,0,.081,.055)
      ring(orange,.797,0,0,.248,.057)
      ring(cream,.797,0,.022,.202,.014)
      for(let i=-2;i<=2;i++){
        const y=i*.084,d=Math.sqrt(.217**2-y*y)
        box(ice,.797,y,0,d*2,.023,.023)
        box(ice,.797+y,0,.017,.023,d*2,.023)
      }
      break
    case 12:
      rod(jade,-.128,0,0,1,0,0,.102,.075)
      for(const x of [-.089,.253,.59,.975])rod(0xcdff76,x-.033,0,0,x+.033,0,0,.113)
      poly(jade,[[.6,.065],[.78,.255],[1,.301],[.81,.117]],.06)
      break
    case 13:
      box(ink,.028,.037,0,.15,.38,.15,.27)
      rod(red,-.088,.116,0,.24,.116,0,.161)
      rod(cream,.24,.116,0,.788,.116,0,.136,.327)
      ring(red,.788,.116,0,.318,.048,0,pi/2)
      rod(ink,.78,.116,0,.79,.116,0,.306)
      break
    case 14:
      grip(.78,wood)
      oval(wood,.72,-.055,0,.289,.219,.224)
      oval(sky,.72,.111,.039,.225,.102,.178)
      ring(gold,.72,.105,0,.228,.032,pi*.43)
      break
    case 15:
      grip(.414)
      oval(red,.427,0,0,.25,.245,.155)
      for(const i of [-1,1])poly(red,[[.41,.03*i],[.46,.258*i],[.795,.325*i],[1.031,.074*i],[.754,.168*i],[.637,.057*i]],.206)
      ring(ink,.412,0,.139,.12,.042)
      oval(mint,.412,0,.147,.072)
      break
    case 16:
      grip(.366,red)
      box(red,.601,.093,0,.783,.18,.15)
      for(let i=0;i<6;i++)rod(gold,.284+i*.128,.03,0,.284+i*.128,-.244,0,.056,.021)
      break
    case 17:
      box(ink,.068,0,0,.38,.342,.301)
      box(orange,.234,0,0,.156,.433,.367)
      rod(steel,.305,0,0,1.08,0,0,.21,.005)
      for(let i=0;i<4;i++)ring(ice,.403+.154*i,0,0,.192-.04*i,.035,0,pi/2,.26)
      break
    case 18:blade(0,1);break
    case 19:
      grip(.24,red)
      for(let i=-4;i<4;i++){
        const p=a=>[.054+.786*Math.cos(.169*a),.786*Math.sin(.169*a)]
        poly(i%2?pink:cream,[[.054,0],p(i),p(i+1)],.065)
        const [x,y]=p(i)
        rod(gold,.054,0,.038,x,y,.038,.018)
      }
      arc(red,.054,0,.75,.676,.029,.038)
      oval(gold,.067,0,.034,.083)
      break
    case 20:
      grip(.86,wood)
      poly(ice,[[.7,.091],[.915,.158],[1.17,0],[.915,-.158],[.7,-.091]],.112)
      poly(sky,[[.448,0],[.717,.105],[.814,.393],[.532,.246]],.133)
      rod(gold,.5,0,0,.692,0,0,.117)
      break
    case 21:
      for(const i of [-1,1]){
        rod(gold,.032,0,0,.332,i*.286,0,.067)
        rod(gold,.332,i*.286,0,.219,i*.514,0,.061,.03)
        rod(ice,.219,i*.514,0,-.134,0,0,.017)
        poly(pink,[[.057,0],[.213,.271*i],[-.13,.256*i]],.105)
      }
      oval(red,.034,0,.067,.099)
      rod(ice,-.158,0,0,.739,0,0,.037)
      poly(pink,[[.594,.105],[.857,0],[.594,-.105]],.113)
      break
    case 22:charm(.318,1);break
    case 23:
      for(const i of [-1,1]){
        ring(i>0?red:sky,.027,.139*i,0,.125,.043)
        poly(ice,[[.104,.086*i],[.177,.19*i],[.865,-.084*i],[1.036,-.221*i]],.064,.036*i)
      }
      oval(gold,.524,0,.048,.097)
      break
    case 24:{
      grip(.412,steel)
      const rows=[[.292,0],[.219,-.136],[.169,-.32]]
      const knot=(j,i)=>{
        const [r,h]=rows[j],a=(i+(j%2)*.5)*pi/4
        return [.671+r*Math.cos(a),h+.353*r*Math.sin(a),.936*r*Math.sin(a)]
      }
      for(const [j,[r,h]] of rows.entries()){
        ring(j===0?orange:ice,.671,h,0,r,j===0?.049:.016,1.21)
        if(j===2)break
        for(let i=0;i<8;i++){
          for(const d of [0,j?1:-1])rod(ice,...knot(j,i),...knot(j+1,i+d),.013)
        }
      }
      break
    }
    case 25:
      rod(ink,-.112,0,0,.222,0,0,.172)
      rod(cream,.019,0,0,.143,0,0,.185)
      for(const x of [.003,.159])rod(gold,x-.016,0,0,x+.016,0,0,.191)
      box(ink,.08,0,.173,.133,.17,.062)
      box(gold,.08,0,.207,.078,.078,.027,.785)
      oval(red,.493,0,0,.379,.31,.238)
      oval(0xa41c34,.37,-.122,.128,.189,.166,.146)
      oval(red,.342,-.139,.147,.177,.157,.128)
      oval(cream,.622,.133,.197,.118,.05,.023)
      break
    case 26:
      ball(.248,0x299dff)
      break
    case armId.tuningFork:
      grip(.29,violet)
      ring(gold,.477,0,0,.185,.074,0,0,pi/2,pi)
      for(const s of [-1,1]){
        const y=.185*s
        box(gold,.67,y,0,.408,.148,.142)
        box(cream,.636,y,.07,.28,.031,.014)
        rod(ink,.794,y,0,.854,y,0,.09)
        rod(gold,.84,y,0,.902,y,0,.106,.093)
        rod(mint,.902,y,0,.982,y,0,.087,.094)
        rod(mint,.982,y,0,1.027,y,0,.094,.046)
        box(ice,.941,y,.082,.068,.026,.018)
      }
      oval(ink,.26,0,.035,.138,.138,.095)
      ring(gold,.26,0,.097,.111,.019)
      box(mint,.26,0,.12,.115,.115,.059,.785)
      box(ice,.243,.015,.15,.044,.044,.013,.785)
      break
    case armId.beak:
      oval(cream,.085,0,0,.228)
      poly(orange,[[.141,.159],[.422,.141],[.743,-.014],[.176,.005]],.241)
      poly(gold,[[.135,-.159],[.717,-.046],[.127,-.03]],.2)
      oval(wood,.34,.079,.117,.033)
      break
    case armId.piston:
      box(steel,.123,0,0,.516,.312,.311)
      for(const x of [-.082,.311])box(ink,x,0,0,.095,.383,.371)
      rod(ice,.33,0,0,.804,0,0,.094)
      rod(orange,.734,0,0,.941,0,0,.236)
      ring(ink,.831,0,0,.236,.033,0,pi/2)
      break
    case armId.feather:
      grip(.301)
      poly(mint,[[.157,0],[.275,.134],[.528,.207],[.465,.109],[.66,.198],[1.03,.017],[.59,-.177],[.468,-.084],[.52,-.192],[.284,-.146]],.087)
      rod(ice,.135,0,.05,1.023,.017,.05,.041,.012)
      break
    default:throw new RangeError('未知武器 '+w.id)
  }
}
