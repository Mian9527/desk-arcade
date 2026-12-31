// 牌根位于底座底面，根节点矩阵由对战轨迹控制。向后的小倾角保留俯视时的脸部细节。
const lean=-.17,seat=.076,lens=.025

function registration(image){
  if(!image)throw Error('缺少立牌画稿')
  let sample=image
  if(!sample.data){
    const c=document.createElement('canvas')
    const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height
    const ratio=Math.min(1,192/Math.max(width,height))
    c.width=Math.round(width*ratio)
    c.height=Math.round(height*ratio)
    const ctx=c.getContext('2d')
    ctx.drawImage(image,0,0,c.width,c.height)
    sample=ctx.getImageData(0,0,c.width,c.height)
  }
  const {data,width:w,height:h}=sample
  let left=w,right=0,top=h,bottom=0
  const runs=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const begin=x
    while(x<w&&data[4*(w*y+x)+3]>44)x++
    if(x-begin<2)continue
    runs.push({y,begin,end:x})
    left=Math.min(left,begin)
    right=Math.max(right,x)
    top=Math.min(top,y)
    bottom=y+1
  }
  if(!runs.length)throw Error('立牌印刷稿为空')
  const pitch=Math.min(1.017/(bottom-top),.873/(right-left))
  return {w,h,runs,ox:(left+right)*.5,oy:bottom,pitch,height:(bottom-top)*pitch}
}

// 从每张剪影最靠下的鞋底宽段求两处榫眼。左右鞋底不等高时，
// 透明插脚分别延至各自的鞋底，眼睛和手指的空隙不再切穿。
function tenons({runs,ox,oy,pitch}){
  return [-1,1].map(side=>{
    let best=-Infinity,x=side*.178,y=oy
    for(const row of runs){
      const edge=(row.begin+row.end)*.5-ox
      const d=(oy-row.y)*pitch
      if(d>.28||side*edge<0)continue
      const score=Math.min(.13,(row.end-row.begin)*pitch)-d*1.5
      if(score<=best)continue
      best=score
      x=side*Math.min(.28,Math.max(.075,Math.abs(edge)*pitch))
      y=row.y
    }
    // 靠近底座边沿的鞋和抬脚姿势，沿插脚中轴向上找实墨。
    const axis=ox+x/pitch
    for(let i=runs.length-1;i>=0;i--){
      const run=runs[i]
      if(run.begin<=axis&&axis<=run.end){y=run.y;break}
    }
    return {x,y}
  })
}

function profile(T,die,tabs){
  const {w,h,runs,pitch,ox,oy}=die
  const radius=Math.max(2,Math.round(lens/pitch)),pad=radius+3
  const stride=w+pad*2,rows=h+pad*2+Math.ceil(seat/pitch)
  const mask=new Uint8Array(stride*rows)
  for(let dy=-radius;dy<=radius;dy++){
    const dx=Math.round(Math.sqrt(radius*radius-dy*dy))
    for(const run of runs){
      const at=(run.y+pad+dy)*stride+pad
      mask.fill(1,at+run.begin-dx,at+run.end+dx)
    }
  }
  for(const tab of tabs){
    const left=Math.round(ox+(tab.x-.048)/pitch),right=Math.round(ox+(tab.x+.048)/pitch)
    const end=oy+Math.ceil((seat-.005)/pitch)
    for(let y=tab.y-1;y<end;y++){
      const offset=(pad+y)*stride+pad
      mask.fill(1,offset+left,offset+right)
    }
  }
  // 像素边界按外轮廓方向连接。采样间距对应俯视时大约两像素，
  // 只将平滑后的短轮廓送进挤出器，双方与分身共享同一刀模。
  // 斜向相邻的两个实像素在同一顶点各有一条出边。以有向边为键，
  // 遇到岔口先沿外沿左转，内孔归入另一条环路，不覆盖也不拼接。
  const links=new Set(),step=[1,stride,-1,-stride]
  for(let p=0;p<mask.length;p++){
    if(!mask[p])continue
    if(!mask[p-stride])links.add(4*p)
    if(!mask[p+1])links.add(4*(p+1)+1)
    if(!mask[p+stride])links.add(4*(p+1+stride)+2)
    if(!mask[p-1])links.add(4*(p+stride)+3)
  }
  let outside=[],largest=0
  while(links.size){
    const edge=links.values().next().value,start=edge>>2,points=[]
    let at=start,d=edge&3,area=0
    while(links.delete(4*at+d)){
      points.push(at)
      if(d&1)area+=(d===1?1:-1)*(at%stride)
      at+=step[d]
      if(at===start)break
      const left=(d+3)%4
      if(links.has(4*at+left))d=left
      else if(!links.has(4*at+d))d=(d+1)%4
    }
    if(at===start&&area>largest){
      outside=points
      largest=area
    }
  }
  if(outside.length<3)throw Error('亚克力切线未闭合')
  const n=outside.length,samples=Math.min(218,Math.round(n*pitch/.015))
  const ring=[],r=Math.ceil(.024/pitch)
  for(let i=0;i<samples;i++){
    const index=Math.round(i*n/samples)
    let sx=0,sy=0,weight=0
    for(let j=-r;j<=r;j++){
      const p=outside[(index+j+n)%n],k=1+r-Math.abs(j)
      sx+=(p%stride)*k
      sy+=Math.floor(p/stride)*k
      weight+=k
    }
    ring.push(new T.Vector2((sx/weight-pad-ox)*pitch,seat+(oy+pad-sy/weight)*pitch))
  }
  return new T.Shape(ring)
}

function crystal(T,map){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{ink:{value:map},sand:{value:new T.Vector2(1,0)}},
    vertexShader:`
      varying vec3 local,n,eye;
      varying vec2 st;
      varying float face;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        local=position;
        n=normalMatrix*normal;
        eye=isOrthographic?vec3(0.,0.,1.):-p.xyz;
        st=uv;
        face=step(.999,abs(normal.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D ink;
      uniform vec2 sand;
      varying vec3 local,n,eye;
      varying vec2 st;
      varying float face;
      float strip(float x,float width){
        float t=x/width;
        return exp(-t*t);
      }
      void main(){
        if(sand.x<1. && st.y>sand.x)discard;
        vec3 N=normalize(n),E=normalize(eye);
        vec3 R=reflect(-E,N);
        float roll=1.-abs(dot(N,E));
        float printed=smoothstep(.12,.48,texture2D(ink,st).a);
        vec3 pearl=vec3(.92,.98,1.);
        vec3 tint;
        float alpha;
        if(face>.5){
          // 入射角决定棚灯倒影。只让透明边吃光，不把深色线稿涂成灰色。
          float d=local.x-.34*local.y+.26+.70*R.x;
          float reflection=.68*strip(d,.13)+.32*strip(d+.18,.024);
          tint=mix(vec3(.23,.68,.96),pearl,.40+.60*reflection);
          alpha=mix(.077+.12*roll*roll+.15*reflection,
                    .003+.018*roll*roll+.026*reflection,printed);
        }else{
          // 透明夹层中段深，外唇拐过两道斜面，转身时各接住不同方向的灯。
          float facet=smoothstep(.013,.0185,abs(local.z));
          float lamp=.85*R.x+.5*R.y;
          float glow=strip(lamp-.53,.19)+.72*strip(lamp+.68,.11);
          vec3 ice=mix(vec3(.027,.09,.28),vec3(.13,.66,.96),.53+.47*R.x);
          vec3 rim=mix(ice,vec3(1.,.61,.23),smoothstep(.44,.92,R.y-.33*R.x));
          tint=mix(rim,pearl,min(1.,.52*facet+.61*glow));
          alpha=.39+.29*facet+.26*glow+.055*roll;
        }
        if(!gl_FrontFacing)alpha*=.46;
        gl_FragColor=vec4(tint,alpha);
        #include <colorspace_fragment>
      }`
  })
}

function mount(T,parent,name,geometry,material){
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  parent.add(mesh)
  return mesh
}

function printPaint(T,image){
  const map=image.data?new T.DataTexture(image.data,image.width,image.height):new T.Texture(image)
  map.flipY=true
  // 原稿是 sRGB 漫画。先按覆盖率预乘，再用色码生成缩略层，
  // 避免透明区串色，以及黑白线稿在线性光平均后发灰。过滤完再解码。
  map.colorSpace=T.NoColorSpace
  map.premultiplyAlpha=true
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  const print=new T.ShaderMaterial({
    side:T.DoubleSide,toneMapped:false,alphaToCoverage:true,
    uniforms:{timeStop:{value:0},signalLoss:{value:0},tvNoise:{value:0},ink:{value:map},sand:{value:new T.Vector2(1,0)}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D ink;
      uniform vec2 sand;
      uniform float tvNoise;
      uniform float timeStop;
      uniform float signalLoss;
      #ifdef SWEET_NOTE
      uniform vec3 sweet;
      #endif
      #ifdef RAM_VOICE
      uniform vec4 voice;
      uniform float meadow;
      uniform float heaven;
      #endif
      #ifdef STUNT_PUNCH
      uniform vec2 stunt;
      #endif
      varying vec2 st;
      void main(){
        vec2 coord=st;
        if(sand.x<1. && st.y>sand.x)discard;
        if(sand.y>0.){
          float sleeve=1.-smoothstep(.265,.43,st.x);
          coord.y-=.076*sand.y*sleeve*smoothstep(.33,.55,st.y);
        }
        #ifdef SWEET_NOTE
          vec2 pos=vec2(st.x,1.-st.y);
          float mic=1.-smoothstep(.58,1.,length((pos-vec2(.27,.393))/vec2(.19,.14)));
          float braid=smoothstep(.29,.455,abs(pos.x-.5))*smoothstep(.15,.41,pos.y)*(1.-smoothstep(.56,.71,pos.y));
          coord.y-=.032*mic*sweet.x+.028*braid*sweet.y;
          coord.x-=.012*mic*sweet.x+.016*braid*sweet.z;
        #endif
        #ifdef RAM_VOICE
          vec2 face=vec2(st.x,1.-st.y);
          float chin=1.-smoothstep(.65,1.,length((face-vec2(.48,.423))/vec2(.083,.081)));
          float tips=1.-smoothstep(.6,1.,length((vec2(abs(face.x-.47),face.y)-vec2(.114,.272))/vec2(.06,.046)));
          coord.x+=voice.y*.013*chin;
          coord.y+=voice.y*.011*tips;
          coord.x-=sign(face.x-.47)*voice.w*.019*tips;
          vec2 mouth=face-vec2(.467,.307);
          float lip=1.-smoothstep(.45,1.,length(mouth/vec2(.089,.091)));
          coord.y+=mouth.y*voice.z*.32*lip;
          // 只抬起原画的外侧掌心，腕口保持连接，按胸的手留在原处。
          vec2 palm=face-vec2(.847,.474);
          float fan=1.-smoothstep(.34,1.,length(palm/vec2(.164,.165)));
          coord.y-=meadow*fan*.038;
          coord.x-=meadow*fan*.013;
          // 返场时向外打开按胸的手，袖口和掌心一起移动。
          vec2 arm=face-vec2(.317,.529);
          float sleeve=1.-smoothstep(.32,1.,length(arm/vec2(.24,.163)));
          coord.x+=heaven*sleeve*.064;
          coord.y-=heaven*sleeve*.024;
        #endif
        #ifdef STUNT_PUNCH
          vec2 portrait=vec2(st.x,1.-st.y);
          vec2 knuckle=portrait-vec2(.25,.62);
          float fist=1.-smoothstep(.24,1.,length(knuckle/vec2(.176,.142)));
          coord-=vec2(knuckle.x+.055,-knuckle.y+.024)*fist*stunt.x*.61;
          float mane=1.-smoothstep(.38,1.,length((vec2(abs(portrait.x-.5),portrait.y)-vec2(.286,.292))/vec2(.108,.157)));
          coord.x-=sign(portrait.x-.5)*stunt.y*.028*mane;
          coord.y-=stunt.y*.043*mane;
        #endif
        if(tvNoise>0.)coord.x+=.073*tvNoise*sin(floor(st.y*13.)*7.7+floor(tvNoise*7.)*3.);
        vec4 texel=texture2D(ink,coord,-.22);
        if(tvNoise>0.){
          vec2 shift=vec2(.058*tvNoise,0.);
          vec4 red=texture2D(ink,coord-shift);
          vec4 blue=texture2D(ink,coord+shift);
          texel.rb=max(texel.rb*(1.-.45*tvNoise),vec2(red.r,blue.b)+.27*tvNoise*vec2(red.a,blue.a));
          texel.a=max(texel.a,.74*max(red.a,blue.a));
        }
        if(texel.a<.26)discard;
        vec3 c=min(texel.rgb/texel.a,vec3(1.));
        if(sand.x<1.)c=mix(c,vec3(1.,.82,.26),smoothstep(sand.x-.09,sand.x,st.y));
        #ifdef RAM_VOICE
          float horn=1.-smoothstep(.80,1.,length((vec2(abs(face.x-.465),face.y)-vec2(.268,.192))/vec2(.154,.18)));
          float yellow=smoothstep(.22,.50,c.r-c.b);
          vec2 curl=vec2(abs(face.x-.465),face.y)-vec2(.268,.192);
          float turn=atan(curl.y,curl.x)/6.283185+.5;
          float lit=smoothstep(turn*.66,turn*.66+.34,voice.x);
          c=mix(c,vec3(1.,.97,.42),lit*horn*yellow*.72);
          c+=vec3(.26,.19,.07)*horn*yellow*lit*pow(max(0.,cos(18.*(voice.x-turn))),4.);
        #endif
        if(timeStop>0.)c=vec3(.22+.78*dot(c,vec3(.299,.587,.114)));
        if(signalLoss>0.){
          vec2 cell=floor(st*vec2(41.,56.));
          float grain=fract(sin(dot(cell,vec2(17.3,91.7))+floor(signalLoss*17.))*43758.5);
          float snow=step(.51,grain)*.84+.09;
          c=mix(c,vec3(snow),smoothstep(.03,.34,signalLoss));
        }
        vec3 linear=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));
        gl_FragColor=vec4(linear,smoothstep(.11,.85,texel.a));
        #include <colorspace_fragment>
      }`
  })
  // 场地按 material.map 预热并回收印刷稿，包括镜像及分身共享的纹理。
  print.map=map
  return print
}

function alignPrint(geometry,die){
  const {position,uv}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const u=(position.getX(i)/die.pitch+die.ox)/die.w
    const v=1-((seat-position.getY(i))/die.pitch+die.oy)/die.h
    uv.setXY(i,u,v)
  }
}

function plate(T,parent,image,die,tabs){
  const shape=profile(T,die,tabs)
  const ink=new T.ShapeGeometry(shape)
  alignPrint(ink,die)
  const print=printPaint(T,image)
  mount(T,parent,'uv-print',ink,print).rotation.x=lean
  const geo=new T.ExtrudeGeometry(shape,{depth:.027,bevelSize:.004,bevelThickness:.005,bevelSegments:2})
  geo.translate(0,0,-.0135)
  alignPrint(geo,die)
  const sheet=mount(T,parent,'acrylic-cut',geo,crystal(T,print.map))
  sheet.rotation.x=lean
  sheet.renderOrder=2
}

function baseGeometry(T,tabs){
  const oval=new T.Shape()
  oval.absellipse(0,0,.374,.271,0,2*Math.PI)
  for(const {x} of tabs){
    const slot=new T.Path()
    slot.moveTo(x-.063,-.021)
    slot.lineTo(x-.063,.029)
    slot.lineTo(x-.053,.039)
    slot.lineTo(x+.053,.039)
    slot.lineTo(x+.063,.029)
    slot.lineTo(x+.063,-.021)
    slot.lineTo(x+.053,-.031)
    slot.lineTo(x-.053,-.031)
    slot.closePath()
    oval.holes.push(slot)
  }
  const geo=new T.ExtrudeGeometry(oval,{depth:.04,curveSegments:30,
    bevelSegments:2,bevelSize:.006,bevelThickness:.006})
  // 底座不贴图，复用坐标缓冲传递榫眼中心，同队仍共享一种材质。
  const sockets=geo.attributes.uv
  for(let i=0;i<sockets.count;i++)sockets.setXY(i,tabs[0].x,tabs[1].x)
  geo.deleteAttribute('uv').setAttribute('sockets',sockets)
  return geo.rotateX(-Math.PI/2).translate(0,.006,0)
}

// 同队共用底座材质。球纹、刻度、边灯与浅色倒角按实体坐标绘制，
// 转动、升空和缩小后不会在牌脚下滑动，也不必额外下载贴图。
function basePaint(T,side){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:true,
    uniforms:{team:{value:new T.Color(side?0xff5531:0x0bd5ff)}},
    vertexShader:`
      attribute vec2 sockets;
      varying vec2 holes;
      varying vec3 p,n;
      void main(){
        p=position;
        n=normalMatrix*normal;
        holes=sockets;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 team;
      varying vec2 holes;
      varying vec3 p,n;
      float pinstripe(float d,float w){
        float aa=max(.0001,fwidth(d)*.5);
        return min(w/aa,1.)*(1.-smoothstep(max(0.,w-aa),w+aa,abs(d)));
      }
      void main(){
        vec2 q=p.xz/vec2(.38,.277);
        float d=length(q);
        float polished=smoothstep(.81,.86,d);
        float reflectance=pow(abs(dot(normalize(n),normalize(vec3(.6,.45,.77)))),12.);
        vec3 white=vec3(.91,.97,1.);
        vec3 field=mix(vec3(.006,.012,.042),team,.035+.06*(1.-d));
        // 队色嵌圈外沿抛光，底部留一截深色台阶，亮面不会盖满侧壁。
        float edge=smoothstep(.003,.039,p.y);
        vec3 rim=mix(team,white,.03+.14*smoothstep(.2,.94,-q.y));
        vec3 c=mix(field,rim*(.10+.90*edge),polished);
        c=mix(c,white,.77*pinstripe(d-.967,.010)+.56*pinstripe(d-.844,.011));
        c+=white*.63*reflectance*polished*edge;
        c+=team*pinstripe(d-.738,.020)*smoothstep(.43,.69,abs(q.x))*.83;
        float box=7.*(p.x+.58*p.z+.12);
        c+=.10*white*exp(-box*box);
        // 槽口压暗和沿边的一道反射随双脚位置变化。
        vec2 slot=vec2(min(abs(p.x-holes.x),abs(p.x-holes.y)),abs(p.z+.004));
        float gap=length(max(vec2(0.),slot-vec2(.053,.025)))-.010;
        c*=.29+.71*smoothstep(-.005,.063,gap);
        c+=.27*rim*pinstripe(gap-.008,.004);
        // 前沿的篮球徽记在特写可辨弧线，缩小时保留完整金色外圈。
        vec2 b=p.xz-vec2(0.,.153);
        float ball=length(b)-.058;
        float ink=min(abs(b.y),min(abs(b.x),abs(abs(b.x)-.025-5.*b.y*b.y)));
        float fill=1.-smoothstep(-.008,0.,ball);
        float mark=max(pinstripe(ball,.0057),fill*pinstripe(ink,.0036));
        vec3 gold=mix(vec3(.88,.29,.024),vec3(1.,.81,.27),smoothstep(-.05,.05,-b.y-.52*b.x));
        c=mix(c,gold,.16*fill+.84*mark);
        gl_FragColor=vec4(c,.94+.06*polished);
        #include <colorspace_fragment>
      }`
  })
}

function actor(T,image){
  const die=registration(image)
  const scale=new T.Group()
  const tabs=tenons(die)
  plate(T,scale,image,die,tabs)
  const top=seat+die.height+lens
  const ball=new T.Vector3(-.274*die.height,seat+.239*die.height,.022)
  ball.applyAxisAngle(new T.Vector3(1,0,0),lean)
  return {scale,height:top*Math.cos(lean),ball,base:baseGeometry(T,tabs)}
}

// 同一块球场只为每个形象裁一次板。换阵、召唤与回看只新建可独立运动的根节点。
export function createPlateFactory(T){
  const inventory=new Map()
  const bases=[basePaint(T,0),basePaint(T,1)]
  return function make({id,side},image,printKey=id){
    if(!inventory.has(printKey))inventory.set(printKey,actor(T,image))
    const source=inventory.get(printKey)
    const model=new T.Group(),print=source.scale.clone()
    // 印刷稿与透明切边同步压缩，鞋底和底座不参与。
    if(id===27)for(const name of ['uv-print','acrylic-cut']){
      const mesh=print.getObjectByName(name),mat=mesh.material
      if(!mat.uniforms.pressure){
        mat.uniforms.pressure={value:0}
        mat.vertexShader=`
          uniform float pressure;
          vec3 ballPoint(vec3 p){
            float k=pressure*smoothstep(.42,.67,uv.y);
            p.x*=1.+(k<0.?-.2:.054)*k;
            p.y-=max(0.,uv.y-.44)*.19*k;
            return p;
          }`+mat.vertexShader.replace('vec4(position,1.)','vec4(ballPoint(position),1.)')
      }
      mesh.onBeforeRender=()=>{
        mat.uniforms.pressure.value=model.userData.pressure??0
        mat.uniformsNeedUpdate=true
      }
    }
    if(id===21){
      const art=print.getObjectByName('uv-print'),mat=art.material
      mat.defines.SWEET_NOTE=1
      mat.uniforms.sweet??={value:new T.Vector3()}
      art.onBeforeRender=()=>{
        mat.uniforms.sweet.value.set(model.userData.micLift??0,model.userData.braid??0,model.userData.braidSwing??0)
        mat.uniformsNeedUpdate=true
      }
    }
    if(id===7){
      // 同一张印刷稿的镜像和分身各自按出手时刻驱动。
      const artwork=print.getObjectByName('uv-print')
      const mat=artwork.material
      mat.defines.RAM_VOICE=1
      mat.uniforms.heaven??={value:0}
      mat.uniforms.meadow??={value:0}
      mat.uniforms.voice??={value:new T.Vector4()}
      artwork.onBeforeRender=()=>{
        mat.uniforms.heaven.value=model.userData.heaven??0
        mat.uniforms.meadow.value=model.userData.meadow??0
        mat.uniforms.voice.value.set(model.userData.hornLight??0,model.userData.vibrato??0,model.userData.open??0,model.userData.spread??0)
        mat.uniformsNeedUpdate=true
      }
    }
    if(id===8){
      const artwork=print.getObjectByName('uv-print'),mat=artwork.material
      mat.defines.STUNT_PUNCH=1
      mat.uniforms.stunt??={value:new T.Vector2()}
      artwork.onBeforeRender=()=>{
        mat.uniforms.stunt.value.set(model.userData.swing??0,model.userData.bounce??0)
        mat.uniformsNeedUpdate=true
      }
    }
    const radius=id===10?.245:.38,scale=radius/.38
    mount(T,print,'court-base',source.base,bases[side]).renderOrder=1
    print.scale.setScalar(scale)
    model.add(print)
    model.rotation.y=side?-.2:.2
    model.userData={id,side,radius,baseYaw:model.rotation.y,height:source.height*scale,
      airLayers:id===27?['uv-print','acrylic-cut'].map(name=>print.getObjectByName(name)):null,
      ball:source.ball.clone().multiplyScalar(scale).toArray()}
    return model
  }
}

export function deploy(T,match,prints){
  const make=createPlateFactory(T),models=new Map()
  const lineup=new Map(match.initial.units.map(u=>[u.uid,u]))
  for(const unit of match.frames.at(-1).after.units){
    const model=make(unit,prints.get(unit.id))
    const initial=lineup.get(unit.uid)
    model.visible=!!initial
    if(initial)model.position.set(initial.pos%8-3.5,0,Math.floor(initial.pos/8)-2.5)
    models.set(unit.uid,model)
  }
  return models
}

export async function loadPrints(match,baseURL=import.meta.url,ImageAsset=Image){
  const ids=[...new Set(match.frames.at(-1).after.units.map(u=>u.id))]
  const urls=typeof baseURL==='string'||baseURL instanceof URL
  return new Map(await Promise.all(ids.map(async id=>{
    const file=id===0?'../player/standee-print.png':'./prints/u'+id+'.png'
    const src=urls?new URL(file,baseURL).href:baseURL[id]
    if(!src)throw Error('缺少立牌画稿 '+id)
    const image=new ImageAsset()
    image.decoding='async'
    image.src=src
    await image.decode()
    return [id,image]
  })))
}
