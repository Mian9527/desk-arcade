import {basketball} from '../showcase3d/arena/dunk.mjs'
import {ballMark} from '../rookie.mjs'
import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'

import {printPaint} from '../showcase3d/arena/pieces.mjs'

// 每个姿势只登记一次。图集、裁切框、身体中线、显示高度、可选球心。
export const poses={
  idle0:['idle-0',95,112,609,839,399,930,206,727],
  idle1:['idle-0',827,82,613,868,1133,957,937,706],
  idle2:['idle-1',112,137,605,837,414,909,227,739],
  attack1:['attack-0',860,108,516,874,1118,920,1123,557],
  attack2:['attack-1',216,67,413,920,422,1005,429,417],
  attack3:['attack-1',932,24,414,963,1139,1100,1148,132],
  attack4:['attack-2',239,44,438,950,458,1104,462,425],
  attack5:['attack-2',914,29,402,963,1115,1110],
  attack6:['attack-3',165,47,497,940,413,940,421,590],
  skill0:['skill-0',72,97,396,596,270,804],
  skill1:['skill-0',603,38,335,696,770,904],
  skill2:['skill-0',85,778,363,738,266,927],
  skill3:['skill-0',536,802,429,671,750,872],
  skill4:['skill-1',81,27,371,719,266,939],
  skill5:['skill-1',579,26,377,652,767,817],
  skill6:['skill-1',33,790,469,715,267,964],
  skill7:['skill-1',568,829,402,648,769,820],
  shoulder0:['shoulder-0',12,26,464,695,244,931],
  shoulder1:['shoulder-0',510,39,485,670,752,859],
  shoulder2:['shoulder-0',16,781,475,719,253,878],
  shoulder3:['shoulder-0',548,782,422,717,759,909],
  shoulder4:['shoulder-1',44,19,418,725,253,895],
  shoulder5:['shoulder-1',549,55,433,670,765,846],
  shoulder6:['shoulder-1',10,812,502,671,261,846],
  alley0:['alley-0',84,84,360,612,264,790],
  alley2:['alley-0',87,785,345,729,259,947],
  alley3:['alley-0',550,782,437,707,768,920],
  alley4:['alley-1',33,22,460,721,263,912],
  alley5:['alley-1',517,69,481,653,757,840],
  alley6:['alley-1',17,834,496,632,265,780],
  alley7:['alley-1',561,835,419,638,770,795],
  hatch0:['hatch-0',33,17,408,699,237,884],
  hatch1:['hatch-0',587,28,361,686,767,856],
  hatch2:['hatch-0',93,788,340,737,263,931],
  hatch3:['hatch-0',576,777,383,718,767,926],
  hatch4:['hatch-1',42,28,447,719,265,943],
  hatch5:['hatch-1',548,20,404,723,750,961],
  hatch6:['hatch-1',17,859,495,581,264,773],
  hatch7:['hatch-1',572,789,367,697,755,925],
  song0:['song-0',39,82,435,602,256,812],
  song1:['song-0',509,97,502,582,760,746],
  song2:['song-0',48,810,357,677,226,862],
  song3:['song-0',510,833,497,648,758,853],
  song4:['song-1',58,36,400,692,258,894],
  song5:['song-1',546,83,437,643,764,808],
  song6:['song-1',50,777,439,721,269,921],
  song7:['song-1',524,826,470,644,759,794],
  counter0:['counter-0',26,26,472,704,262,870],
  counter1:['counter-0',526,26,478,702,765,860],
  counter2:['counter-0',53,792,415,735,260,900],
  counter3:['counter-0',533,835,467,689,766,824],
  counter5:['counter-1',575,20,372,705,761,900],
  counter6:['counter-1',41,819,429,616,255,785],
  counter7:['counter-1',530,903,459,546,759,726]
}
export const clips={
  idle:['idle0','idle1','idle2','idle0','idle1','idle0'],
  attack:['idle0','attack1','attack2','attack3','attack4','attack5','attack6','idle0'],
  skill:['skill0','skill1','skill2','skill3','skill4','skill5','skill6','skill7'],
  shoulder:['shoulder0','shoulder1','shoulder2','shoulder3','shoulder4','shoulder5','shoulder6','skill7'],
  alley:['alley0','skill2','alley2','alley3','alley4','alley5','alley6','alley7'],
  hatch:['hatch0','hatch1','hatch2','hatch3','hatch4','hatch5','hatch6','hatch7'],
  song:['song0','song1','song2','song3','song4','song5','song6','song7'],
  counter:['counter0','counter1','counter2','counter3','skill2','counter5','counter6','counter7']
}
const sheetsUsed=[...new Set(Object.values(poses).map(p=>p[0]))]

// 与肩撞、空接、孵化、接力、接化发各自的球权转移时刻对齐。
const beats={
  shoulder:[.075,.19,.32,.44,.52,.6,.81],
  alley:[.16,.31,.49,.61,.71,.83,1.03],
  hatch:[.15,.27,.37,.45,.65,.86,1.06],
  song:[.13,.32,.51,.77,1.16,1.42,1.86],
  counter:[.14,.37,1.03,1.31,1.54,1.69,2.01]
}
export function comboFrame(a,time){
  if(!a||time<a.start||time>=a.finish)return null
  const name=a.shoulder?'shoulder':a.alley?'alley':a.hatchShot?'hatch':a.song?'song':a.counter?'counter':null
  if(!name)return null
  const elapsed=time-a.start
  const t=a.shoulder?elapsed/(a.finish-a.start):a.counter?elapsed*2:elapsed
  let index=0
  while(index<7&&t>=beats[name][index])index++
  return {name,index}
}
const dunkGrip=[.34,1.07,1.2,1.15,.73,.73,.73,.73]
export function dunkFrame(a,t){
  if(t<a.rise)return t<a.start+(a.rise-a.start)*.62?0:1
  if(t<a.peak)return t<a.rise+(a.peak-a.rise)*.62?2:3
  if(t<a.release)return 3
  if(t<a.impact+(a.returnAt-a.impact)*.42)return 4
  if(t<a.returnAt)return 5
  return t<a.returnAt+(a.finish-a.returnAt)*.78?6:7
}

// 第五帧还在持球，第六帧空手。飞行期间只显示空手帧。
export function shotFrame(a,t){
  const launch=a.release+(a.impact-a.release)*.12
  const caught=a.impact+(a.finish-a.impact)*.65
  if(t<a.release)return {index:Math.floor(4*(t-a.start)/(a.release-a.start))}
  if(t<launch)return {index:4}
  if(t>=caught)return {index:t<(caught+a.finish)/2?6:7}
  const travel=t<a.impact?(t-launch)/(a.impact-launch):(caught-t)/(caught-a.impact)
  return {index:5,travel}
}

// 每个动作使用独立原稿，按脚底和身体中线对齐。高清画布保留原稿细线。
const width=768,height=1152
function paintFrame(f,name,index,star,uniforms){
  const [key,x,y,w,h,axis,target,ballX,ballY]=poses[clips[name][index]]
  let im=f.images[key]
  if(star>1&&(name==='attack'||name==='idle')){
    const variant=key+':'+star
    if(!uniforms.has(variant))uniforms.set(variant,uniformSheet(im,star))
    im=uniforms.get(variant)
  }
  const pen=f.pen
  pen.clearRect(0,0,width,height)
  const scale=Math.min(target/h,(width/2-3)/Math.max(axis-x,x+w-axis))
  const left=width/2-(axis-x)*scale,top=height-18-h*scale
  pen.drawImage(im,x,y,w,h,left,top,w*scale,h*scale)
  if(star>1&&ballX){
    pen.save()
    pen.translate(left+(ballX-x)*scale,top+(ballY-y)*scale)
    ballMark(pen,star,62*scale)
    pen.restore()
  }
  f.texture.needsUpdate=true
}

function uniformSheet(im,star){
  const sheet=document.createElement('canvas')
  sheet.width=im.width;sheet.height=im.height
  const c=sheet.getContext('2d')
  c.drawImage(im,0,0)
  const top=Math.floor(im.height*.4)
  const pixels=c.getImageData(0,top,im.width,im.height-top),d=pixels.data
  for(let j=0;j<d.length;j+=4){
    const r=d[j],g=d[j+1],b=d[j+2]
    if(!d[j+3]||g<10||g>95||b<g+8||r<g+5||r>150)continue
    const light=Math.min(255,(r-17)*3.6)
    d[j]=Math.max(r,light)
    d[j+1]=star===2?g*.65:light*.76
    d[j+2]=star===2?b*.74:light*.27
  }
  c.putImageData(pixels,0,top)
  return sheet
}

export function createSpriteFighter(T,arena){
  const uniforms=new Map()
  const fighters=new Map();let sheets,images
  async function load(kind){
    const path='art/trainee-hd-'+kind+'.png',im=new Image()
    im.src=typeof localArt==='undefined'?new URL(path,document.baseURI).href:localArt[path]
    await im.decode()
    if(kind!=='hatch-1')return im
    // 孵化收势原稿透明区有浅雾，上传前一次性去掉低覆盖率底色。
    const sheet=document.createElement('canvas')
    sheet.width=im.width;sheet.height=im.height
    const c=sheet.getContext('2d')
    c.drawImage(im,0,0)
    const pixels=c.getImageData(0,0,im.width,im.height)
    for(let i=3;i<pixels.data.length;i+=4)if(pixels.data[i]<205)pixels.data[i]=0
    c.putImageData(pixels,0,0)
    return sheet
  }
  async function ready(){
    // 素材缺失时保留原立牌和球路，避免整场降级。
    if(typeof Image==='undefined'||typeof document==='undefined')return false
    sheets??=Promise.all(sheetsUsed.map(async name=>[name,await load(name)])).then(Object.fromEntries)
    try{images=await sheets;return true}
    catch(error){sheets=null;console.warn('篮球练习生动画加载失败',error);return false}
  }
  function prepare(model){
    model.userData.restGrip=model.userData.ball
    model.userData.slam=(a,t)=>{
      const index=dunkFrame(a,t)
      model.userData.slamPose={index}
      const overhead=index>=1&&index<=3
      return [0,dunkGrip[index],overhead?.045:.2]
    }
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    const paint=printPaint(T,canvas),texture=paint.map
    const mesh=new T.Mesh(new T.PlaneGeometry(.86,1.39),paint)
    mesh.name='sprite-fighter';mesh.position.set(0,.73,.05);mesh.rotation.x=-.17
    for(const name of ['uv-print','acrylic-cut','shooting-arms','shooting-gloves']){
      const old=model.getObjectByName(name)
      if(old)old.visible=false
    }
    model.add(mesh)
    const star=model.userData.printTier
    const ball=basketball(T,.13,star)
    model.userData.spriteBall=ball
    ball.visible=false
    arena.scene.add(ball)
    const base=model.getObjectByName('court-base'),stand=new T.Matrix4().makeRotationY(model.userData.baseYaw)
    fighters.set(model,{pen:canvas.getContext('2d'),texture,mesh,images,ball,base,stand,last:''})
  }
  function update(ctx){for(const [model,f] of fighters){
    f.ball.visible=false;if(!model.visible||!model.parent||!f.mesh.visible)continue
    const uid=[...arena.models].find(([,m])=>m===model)?.[0]
    const cast=castOf(activeCasts(ctx),uid)
    const combo=ctx.reduced?null:comboFrame(cast,ctx.time)
    const a=ctx.actions.find(a=>a.uid===uid&&(a.dunk||a.type==='attack')&&ctx.time>=a.start&&ctx.time<a.finish)
    let i=Math.floor(ctx.time/.16)%6,k='idle'
    if(f.base){
      if(combo||a?.dunk&&!ctx.reduced){
        f.base.matrixAutoUpdate=false
        f.base.matrix.copy(f.base.parent.matrixWorld).invert().multiply(f.stand.setPosition(arena.point((combo?cast:a).from)))
        f.base.matrixWorldNeedsUpdate=true
      }else if(!f.base.matrixAutoUpdate){
        f.base.matrixAutoUpdate=true
        f.base.updateMatrix()
      }
    }
    if(combo){
      k=combo.name
      i=combo.index
    }else if(a?.dunk&&!ctx.reduced){
      k='skill'
      i=dunkFrame(a,ctx.time)
    }else if(a&&!ctx.reduced){
      k='attack'
      const {index,travel}=shotFrame(a,ctx.time)
      i=index
      if(travel!=null){
        f.ball.position.copy(arena.point(a.from)).lerp(arena.point(a.to),travel)
        f.ball.position.y=.8+.4*Math.sin(Math.PI*travel)
        f.ball.rotation.z=-travel*6
        f.ball.visible=true
      }
    }
    const key=clips[k][i];if(f.last===key)continue;f.last=key
    paintFrame(f,k,i,model.userData.printTier,uniforms)
  }}
  function release(model){
    const f=fighters.get(model)
    if(!f)return
    f.mesh.geometry.dispose();f.mesh.material.dispose();f.texture.dispose()
    f.ball.geometry.dispose();f.ball.material.dispose();f.ball.removeFromParent()
    delete model.userData.spriteBall
    fighters.delete(model)
  }
  function dispose(){for(const model of fighters.keys())release(model);uniforms.clear()}
  return {ready,prepare,update,release,dispose}
}
