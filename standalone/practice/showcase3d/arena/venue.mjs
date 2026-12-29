const TAU=2*Math.PI
const accents=[0x25d6fa,0xff7045]

function satin(T,group,w,h,d,r,y,color){
  const shape=new T.Shape()
  const l=-w/2,t=-d/2,b=d/2,k=w/2
  shape.moveTo(l+r,t)
  shape.lineTo(k-r,t)
  shape.quadraticCurveTo(k,t,k,t+r)
  shape.lineTo(k,b-r)
  shape.quadraticCurveTo(k,b,k-r,b)
  shape.lineTo(l+r,b)
  shape.quadraticCurveTo(l,b,l,b-r)
  shape.lineTo(l,t+r)
  shape.quadraticCurveTo(l,t,l+r,t)
  const bevel=Math.min(.022,h*.25)
  const geo=new T.ExtrudeGeometry(shape,{depth:h-bevel*2,curveSegments:5,bevelSegments:2,
    bevelSize:bevel,bevelThickness:bevel})
  geo.rotateX(-Math.PI/2).translate(0,y-h*.5+bevel,0)
  group.add(new T.Mesh(geo,new T.MeshPhongMaterial({color,shininess:42,specular:0x343253})))
}

// 所有固定件按形状合批。梁、网绳的接头互相咬合，不为每截线段画封口。
function hardware(T,group){
  const boxes=[],bars=[]
  const q=new T.Quaternion(),up=new T.Vector3(0,1,0)
  function box(x,y,z,w,h,d,color,yaw=0){
    const m=new T.Matrix4().makeRotationY(yaw)
    m.scale(new T.Vector3(w,h,d))
    m.setPosition(x,y,z)
    boxes.push([m,color])
  }
  function line(a,b,r,color){
    const start=new T.Vector3(...a),v=new T.Vector3(...b).sub(start)
    const center=start.addScaledVector(v,.5),scale=new T.Vector3(r,v.length(),r)
    q.setFromUnitVectors(up,v.normalize())
    bars.push([new T.Matrix4().compose(center,q,scale),color])
  }
  function build(geometry,rows){
    const mesh=new T.InstancedMesh(geometry,new T.MeshPhongMaterial({
      shininess:32,specular:0x3a4152}),rows.length)
    rows.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,new T.Color(color))
    })
    group.add(mesh)
  }
  function finish(){
    build(new T.BoxGeometry(),boxes)
    build(new T.CylinderGeometry(1,1,1,6,1,true),bars)
  }
  return {box,line,finish}
}

function net(line,hx){
  // 每下一圈错开半个网眼。挂钩、绳结、下口共用端点，网心留空。
  const radii=[.221,.197,.153,.122],heights=[1.131,1.049,.931,.818]
  const knot=(i,j)=>{
    const a=(2*i+j)*Math.PI/9
    return [hx+radii[j]*Math.cos(a),heights[j],-.023+radii[j]*Math.sin(a)]
  }
  for(let i=0;i<9;i++){
    for(let j=0;j<3;j++){
      line(knot(i,j),knot(i,j+1),.0076,0xf9f8ed)
      line(knot(i,j),knot(i-1,j+1),.0076,0xdceffe)
    }
    line(knot(i,3),knot(i+1,3),.008,0xf4f8ff)
  }
}

function rack(T,group,{box,line},s,color){
  const dark=0x1a223a,steel=0x7485a2
  // 两边的篮板略朝观众席偏转，背板近侧不侵入最外一格的投影。
  const yaw=-s*1.14
  box(s*4.96,-.248,0,.56,.24,1.09,dark)
  box(s*4.96,-.116,0,.51,.046,1.01,steel)
  box(s*4.96,-.079,0,.47,.035,.98,0x343d59)
  box(s*4.96,-.056,0,.37,.018,.85,dark)
  box(s*4.96,.47,0,.178,1.07,.24,steel)
  box(s*4.96,.222,0,.263,.51,.36,dark)
  for(const sign of [-1,1]){
    box(s*4.96+sign*.203,-.051,0,.024,.022,.88,color)
    box(s*4.96+sign*.109,.222,.182,.022,.49,.022,steel)
    line([s*4.96,.5,sign*.085],[s*4.62,1.31,sign*.085],.043,steel)
  }
  box(s*4.96,.222,.181,.143,.45,.016,color)
  box(s*4.96,.222,.193,.069,.325,.018,dark)
  box(s*4.96,.49,0,.275,.047,.365,steel)
  line([s*4.96,1,0],[s*4.53,1,0],.05,dark)
  const board=new T.Mesh(new T.BoxGeometry(1.42,.84,.05),new T.MeshPhongMaterial({
    color:0xa9d6ff,transparent:true,opacity:.34,depthWrite:false,specular:0xedfaff,shininess:58}))
  board.position.set(s*4.63,1.35,-.18)
  board.rotation.y=yaw
  group.add(board)
  for(const edge of [-1,1]){
    const at=(delta,height,w,h,depth,c,offset=0)=>{
      box(s*4.63+delta*Math.cos(yaw)+offset*Math.sin(yaw),1.35+height,
        -.18-delta*Math.sin(yaw)+offset*Math.cos(yaw),w,h,depth,c,yaw)
    }
    at(edge*.706,0,.055,.865,.078,0x647391)
    at(edge*.706,0,.029,.848,.016,0xe0f0ff,.046)
    at(0,edge*.414,1.44,.059,.078,dark)
    at(0,edge*.414,1.413,.034,.015,color,.047)
    at(0,edge*.377,1.366,.012,.015,0xe2f2ff,.034)
    at(edge*.65,0,.012,.762,.015,0xe2f2ff,.034)
    at(edge*.674,-.40,.098,.093,.092,steel)
    at(edge*.288,-.04,.025,.355,.023,0xffffff,.034)
    at(0,edge*.165-.04,.6,.025,.023,0xffffff,.034)
  }
  const orange=0xff7726,hx=s*4.292
  const goal=new T.Mesh(new T.TorusGeometry(.224,.027,10,48),new T.MeshPhongMaterial({
    color:orange,emissive:0x742307,specular:0xffd7a4,shininess:50}))
  goal.name='goal'
  goal.position.set(hx,1.148,-.023)
  goal.rotation.x=Math.PI/2
  group.add(goal)
  box(s*4.585,1.126,-.159,.172,.113,.049,dark,yaw)
  line([s*4.588,1.144,-.167],[s*4.484,1.144,-.11],.029,orange)
  net(line,hx)
}

function sideline({box,line},side,color){
  const dark=0x141a30,steel=0x7184a3
  for(const end of [-1,1]){
    // 铝包边内嵌窄色带，外侧前沿有一道退台。顶面不高出落子平面。
    box(side*2.02,-.021,end*3.04,4.02,.018,.034,color)
    box(side*2.02,-.021,end*3.077,4.02,.018,.012,steel)
    box(side*4.04,-.021,end*1.525,.034,.018,3.06,color)
    box(side*4.086,-.021,end*1.525,.012,.018,3.06,steel)
    box(side*2.02,-.217,end*3.229,4.02,.106,.028,dark)
    box(side*2.02,-.205,end*3.249,3.96,.035,.016,color)
    for(let i=0;i<4;i++){
      const x=side*(.53+.99*i)
      box(x,-.021,end*3.14,.804,.018,.048,dark)
      box(x,-.011,end*3.14,.757,.011,.016,0x62728c)
      line([x+side*.49,-.032,end*3.14],[x+side*.49,-.006,end*3.14],.03,steel)
      box(x+side*.49,-.21,end*3.257,.045,.107,.021,steel)
    }
    // 四角的矮灯嵌在暗色灯槽中。地面的漫反射已烘入看台贴图。
    const x=side*4.807,z=end*2.64
    box(x,-.26,z,.628,.206,.31,dark)
    box(x,-.146,z,.568,.028,.261,steel)
    box(x,-.122,z,.522,.026,.226,0x242845)
    for(let i=-1;i<=1;i++)box(x+.144*i,-.103,z,.094,.02,.137,i?0x9faccc:color)
  }
  // 后排挡板与灯座共用一组实例，降低远处灯带的对比度。
  const x=side*2.31
  box(x,-.217,-3.96,4.6,.296,.168,dark)
  box(x,-.066,-3.96,4.6,.026,.18,0x4c506e)
  box(x,-.113,-3.865,4.565,.019,.018,0x606a87)
  for(let j=0;j<6;j++){
    const u=side*(.39+j*.77)
    box(u,-.231,-3.87,.716,.14,.033,0x262945)
    box(u,-.217,-3.847,.59,.023,.016,side<0?0x41698c:0x8a5367)
  }
}

export function createVenue(T,paint,stands){
  const arena=new T.Group(),rails=hardware(T,arena)
  satin(T,arena,8.44,.174,6.41,.18,-.25,0x151931)
  satin(T,arena,8.47,.047,6.445,.19,-.147,0x8192ac)
  satin(T,arena,8.45,.10,6.42,.18,-.08,0x303859)
  const hardwood=new T.Mesh(new T.PlaneGeometry(8,6),new T.MeshPhongMaterial({
    map:paint,shininess:30,specular:0x29364a}))
  hardwood.name='court-floor'
  hardwood.rotation.x=-Math.PI/2
  arena.add(hardwood)
  const ground=new T.Mesh(new T.PlaneGeometry(24,18),new T.MeshBasicMaterial({map:stands}))
  ground.position.y=-.37
  ground.rotation.x=-Math.PI/2
  arena.add(ground)
  for(const side of [-1,1]){
    const color=accents[side===1?1:0]
    sideline(rails,side,color)
    rack(T,arena,rails,side,color)
  }
  rails.finish()
  return arena
}

function canvasMap(T,w,h,density,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w*density
  canvas.height=h*density
  const c=canvas.getContext('2d')
  c.scale(density,density)
  draw(c)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

function path(c,...points){
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.stroke()
}

function arc(c,x,y,r,a=0,b=TAU){
  c.beginPath()
  c.arc(x,y,r,a,b)
  c.stroke()
}

function variation(state){
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}

// 用格号决定木条与年轮。切换加成格、倒放录像不会让清漆下面的花纹跳动。
function timber(c,x,y){
  const rand=variation(9547+(x+8*y)*2971)
  const w=1/6
  for(let j=0;j<6;j++){
    const u=x+j*w,seam=y+.075+rand()*.84
    c.fillStyle=rand()>.45?'#ffecc811':'#10112913'
    c.fillRect(u,y,w,seam-y)
    c.fillStyle=rand()>.45?'#fff2d10d':'#1510250f'
    c.fillRect(u,seam,w,1+y-seam)
    c.fillStyle='#0f163330'
    c.fillRect(u,y,.008,1)
    c.fillRect(u,seam,w,.008)
    c.fillStyle='#f0f7ff1b'
    c.fillRect(u+.008,y,.006,1)
    c.fillRect(u,seam+.008,w,.006)
    // 把近乎平行的纤维合成一笔，避免窄纹在镜头拉远时形成摩尔纹。
    const bend=(rand()-.5)*.052
    c.beginPath()
    for(let k=0;k<5;k++){
      const px=u+.021+k*.03+rand()*.009
      c.moveTo(px,y)
      c.bezierCurveTo(px+bend,y+.42,px-bend*1.4,y+.68,px,y+1)
    }
    c.lineWidth=.006
    c.strokeStyle=j%2?'#18172a1a':'#fff7d518'
    c.stroke()
  }
}

function hotTile(c,x,y){
  c.beginPath()
  c.roundRect(x+.064,y+.064,.872,.872,.058)
  c.lineWidth=.044
  c.strokeStyle='#8d372aab'
  c.stroke()
  c.lineWidth=.022
  c.strokeStyle='#ffedb4'
  c.stroke()
  c.beginPath()
  for(let j=0;j<8;j++){
    const r=j%2?.098:.259,a=TAU*j/8
    c.lineTo(x+.5+r*Math.cos(a),y+.5+r*Math.sin(a))
  }
  c.closePath()
  c.lineJoin='round'
  c.strokeStyle='#a5522a'
  c.lineWidth=.052
  c.stroke()
  c.fillStyle='#fff1bd'
  c.fill()
}

function maple(c,spots,changed){
  c.save()
  if(changed){
    // 裁剪整格，连同横跨多格的球场线一起还原。底图与热区共用同一张贴图。
    c.beginPath()
    for(const i of changed)c.rect(i%8,Math.floor(i/8),1,1)
    c.clip()
  }
  c.fillStyle='#111a32'
  c.fillRect(0,0,8,6)
  // 横贯半场的柔光箱倒影。只调局部亮度，边缘棋格与中心格明度接近。
  const varnish=c.createLinearGradient(.25,0,7.75,1.3)
  for(const [offset,glow] of [[0,'00'],[.15,'1e'],[.19,'0b'],[.25,'16'],[.38,'00'],
    [.74,'00'],[.81,'17'],[.88,'0b'],[.94,'1e'],[1,'00']]){
    varnish.addColorStop(offset,'#fffcf1'+glow)
  }
  for(let i=0;i<48;i++){
    if(changed&&!changed.has(i))continue
    const x=i%8,y=Math.floor(i/8),odd=(x+y)%2
    const palette=spots.includes(i)?['#f4ac54','#c56a2b']:
      x<4?(odd?['#367da3','#254d78']:['#468fba','#335b88']):
          (odd?['#b85465','#813652']:['#ca6877','#94455e'])
    const tile=c.createLinearGradient(x,y,x+.14,y+.97)
    tile.addColorStop(0,palette[0])
    tile.addColorStop(1,palette[1])
    c.beginPath()
    c.roundRect(x+.011,y+.011,.978,.978,.036)
    c.fillStyle=tile
    c.fill()
    c.save()
    c.clip()
    timber(c,x,y)
    c.fillStyle=varnish
    c.fillRect(x,y,1,1)
    c.fillStyle='#0c0f2750'
    c.fillRect(x,y+.956,1,.044)
    c.fillRect(x+.975,y,.025,1)
    c.fillStyle='#ffffff50'
    c.fillRect(x,y+.011,1,.014)
    c.fillRect(x+.011,y,.009,1)
    c.restore()
  }
  c.save()
  c.lineCap='round'
  c.lineJoin='round'
  c.strokeStyle='#fffdf89c'
  c.lineWidth=.022
  c.strokeRect(.113,.113,7.774,5.774)
  arc(c,4,3,1.017)
  for(const side of [0,1]){
    c.save()
    if(side){c.translate(8,0);c.scale(-1,1)}
    c.fillStyle=side?'#ffa5521f':'#49e7ff1f'
    c.fillRect(.113,1.88,1.61,2.24)
    path(c,.113,1.88,1.723,1.88,1.723,4.12,.113,4.12)
    for(const x of [.51,.82,1.13,1.44]){
      path(c,x,1.79,x,1.88)
      path(c,x,4.12,x,4.21)
    }
    path(c,3.96,.113,3.96,2)
    path(c,3.96,4,3.96,5.887)
    arc(c,.277,3,.42,-Math.PI/2,Math.PI/2)
    arc(c,1.723,3,.61,-Math.PI/2,Math.PI/2)
    path(c,.113,.51,.459,.51)
    arc(c,.459,3,2.49,-Math.PI/2,Math.PI/2)
    path(c,.113,5.49,.459,5.49)
    c.setLineDash([.11,.085])
    arc(c,1.723,3,.61,Math.PI/2,Math.PI*1.5)
    c.restore()
  }
  c.translate(4,3)
  c.rotate(-.34)
  c.beginPath()
  c.arc(0,0,.947,0,TAU)
  c.fillStyle='#191e478c'
  c.fill()
  c.strokeStyle='#faebc583'
  c.lineWidth=.013
  arc(c,0,0,.932)
  c.lineWidth=.04
  c.strokeStyle='#ffe3b797'
  arc(c,0,0,.541)
  path(c,-.54,0,.54,0)
  path(c,0,-.54,0,.54)
  for(const sign of [-1,1]){
    c.beginPath()
    c.moveTo(sign*.355,-.412)
    c.quadraticCurveTo(sign*.092,0,sign*.355,.412)
    c.stroke()
  }
  c.restore()
  for(const i of spots)if(!changed||changed.has(i))hotTile(c,i%8,Math.floor(i/8))
  c.restore()
}

function wash(c,x,y,w,h,tint){
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const fade=c.createRadialGradient(0,0,.05,0,0,1)
  fade.addColorStop(0,tint)
  fade.addColorStop(1,tint.slice(0,7)+'00')
  c.fillStyle=fade
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function supporter(c,rand,ice,x,y){
  const r=.062+rand()*.022,hx=x+(rand()-.5)*.092,hy=y-.106-rand()*.081
  const shirt=rand()<.4?(ice?'#264362':'#503043'):rand()<.5?'#1b2137':'#2f324b'
  const edge=ice?'#4f6b87':'#825465'
  const cheer=rand(),hand=rand()<.5?-1:1
  if(cheer<.46)for(const sign of [-1,1]){
    if(cheer>.08&&sign!==hand)continue
    const wristX=x+sign*(.104+.084*rand()),wristY=y-.124-rand()*.135
    c.lineWidth=.056
    c.strokeStyle=shirt
    path(c,x+.081*sign,y+.016,x+sign*.156,y-.027,wristX,wristY)
    c.lineWidth=.045
    c.strokeStyle=edge
    path(c,wristX,wristY,wristX+.008*sign,wristY-.016)
    if(cheer>.34)continue
    const angle=rand()*1.64-.82,len=.123+rand()*.129
    const tx=wristX+len*Math.sin(angle),ty=wristY-len*Math.cos(angle)
    if(rand()<.24)wash(c,tx,ty,.126,.119,ice?'#4bcaff47':'#ff835a47')
    c.lineWidth=.021+rand()*.009
    c.strokeStyle=ice?'#67ccfa':'#ff8462'
    path(c,wristX,wristY,tx,ty)
  }
  // 肩膀与低头、侧倾的头部形成连贯轮廓，只给迎光一侧勾一小截边。
  c.fillStyle=shirt
  c.beginPath()
  c.moveTo(x-.143,y+.114)
  c.quadraticCurveTo(x-.152,y-.054,hx-.044,hy+.104)
  c.lineTo(hx-.042,hy+.036)
  c.lineTo(hx+.042,hy+.036)
  c.lineTo(hx+.044,hy+.104)
  c.quadraticCurveTo(x+.145,y-.033,x+.148,y+.115)
  c.closePath()
  c.fill()
  c.fillStyle=rand()<.55?'#12172c':'#252840'
  c.beginPath()
  c.ellipse(hx,hy,r,r*1.34,(rand()-.5)*.62,0,TAU)
  c.fill()
  c.lineWidth=.016
  c.strokeStyle=edge
  c.beginPath()
  c.moveTo(x-.134,y+.023)
  c.quadraticCurveTo(x-.113,y-.036,hx-.059,hy+.099)
  c.stroke()
}

function lamps(c,x,y,angle,ice){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  wash(c,0,0,.52,.24,ice?'#45a3ec44':'#ee705339')
  c.fillStyle='#11172e'
  c.beginPath()
  c.roundRect(-.208,-.064,.416,.128,.032)
  c.fill()
  c.strokeStyle='#3a4364'
  c.lineWidth=.015
  c.stroke()
  for(let i=-1;i<=1;i++){
    c.fillStyle=ice?'#529bc3':'#b96960'
    c.beginPath()
    c.ellipse(i*.119,0,.043,.034,0,0,TAU)
    c.fill()
    c.fillStyle=ice?'#9bd4e9':'#efbea3'
    c.fillRect(i*.119-.022,-.015,.044,.025)
  }
  c.restore()
}

// 分层铺开人群，远排先画。场边看台同样面朝镜头，避免将剪影横躺或倒置。
function tiers(c,rand,ice){
  c.save()
  c.lineCap=c.lineJoin='round'
  for(let j=5;j>=0;j--){
    c.globalAlpha=.76-j*.109
    for(let x=.11+rand()*.12;x<5.31;x+=.266+rand()*.101){
      if(rand()<.075)continue
      const y=-4.32-j*.344-.072*Math.cos(x*1.7)+(.5-rand())*.165
      supporter(c,rand,ice,x,y)
    }
    for(let y=-6.21;y<5.02;y+=.283+rand()*.108){
      if(rand()<.08)continue
      const x=5.58+j*.333+(.5-rand())*.116
      supporter(c,rand,ice,x,y)
    }
  }
  c.globalAlpha=.79
  lamps(c,2.79,-4.27,0,ice)
  lamps(c,4.888,-4.114,.39,ice)
  lamps(c,5.392,-1.81,Math.PI/2,ice)
  lamps(c,5.392,1.81,Math.PI/2,ice)
  c.restore()
}

// 看台与地面反光按景深烘在低密度贴图上，不占用逐帧绘制预算。
function surround(c){
  c.fillStyle='#0c0f22'
  c.fillRect(0,0,24,18)
  c.translate(12,9)
  const rand=variation(82624)
  for(const side of [-1,1]){
    const ice=side<0,tint=ice?'#3cacf1':'#fb7452'
    c.save()
    c.scale(side,1)
    wash(c,3.6,-.35,4.6,6.45,tint+'5b')
    tiers(c,rand,ice)
    // 篮架、灯座和后场挡板均压住地面暗部。
    wash(c,4.97,.12,.68,1.07,'#04071fe8')
    wash(c,2.25,-3.9,3.2,.31,'#07091ba8')
    wash(c,2.15,3.29,2.94,.68,tint+'3e')
    for(const sign of [-1,1]){
      wash(c,4.8,sign*2.64,.79,.71,tint+'4c')
      wash(c,4.8,sign*2.64+.074,.56,.33,'#06081de0')
      c.strokeStyle=ice?'#5fdbff4e':'#ff866657'
      c.lineWidth=.018
      path(c,4.42,sign*.9,4.42,sign*2.9,4.04,sign*3.46,0,sign*3.46)
      c.lineWidth=.07
      c.strokeStyle='#0c102858'
      path(c,4.33,sign*.62,4.33,sign*2.86,4,sign*3.36,0,sign*3.36)
    }
    wash(c,3.97,-4.52,2.57,1.44,tint+'1d')
    c.restore()
  }
}

export function populateVenue(T,spots){
  const arena=createVenue(T,canvasMap(T,8,6,232,c=>maple(c,spots)),canvasMap(T,24,18,60,surround))
  arena.userData.spots=[...spots]
  return arena
}

export function redrawSpots(venue,spots){
  const before=venue.userData.spots
  const changed=before&&new Set([...before,...spots].filter(i=>before.includes(i)!==spots.includes(i)))
  if(changed?.size===0)return
  const texture=venue.getObjectByName('court-floor').material.map
  const canvas=texture.image
  const c=canvas.getContext('2d')
  c.setTransform(canvas.width/8,0,0,canvas.height/6,0,0)
  maple(c,spots,changed)
  venue.userData.spots=[...spots]
  texture.needsUpdate=true
}
