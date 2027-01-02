import {armId,punchReach} from '../weapons.mjs'
import {slateBeat} from '../attack-art.mjs'

// 只采样本次攻击的时钟，可任意倒放。局部 +X 从握点指向命中点，长度单位为格。
const impact=.6
const turn=Math.PI*2
const unit=x=>Math.max(0,Math.min(1,x))
const smooth=x=>x*x*(3-2*x)
const mix=(a,b,p)=>a+(b-a)*p
const pose=(x=0,y=0,z=0,rx=0,ry=0,rz=0,scale=1)=>({x,y,z,rx,ry,rz,scale})

function basketball(t,d){
  const launch=.21
  const hand=pose(0,0,0,0,0,0,t<launch?1:0)
  if(t<launch||t>impact)return {hand,shot:null}
  const p=(t-launch)/(impact-launch)
  const shot=pose(d*p,.92*p*(1-p),0,0,0,-turn*p)
  shot.progress=p
  return {hand,shot}
}

// 蓄力结束点、仰角、横摆、握点高度、腕部内旋、回带仰角、后撤量。
// 旋转轴在握点。侧扫经过目标后继续摆动，直刺着重收杆。
const swings={
  3: [.365,.68,-.51,.03,-.28,-.34,.12],
  8: [.31,.10,-1.08, .05,-.22,-.07,.06],
  9: [.36,1.14, .03, .06, .15, .28,.08],
  10:[.33,1.38,-.08, .08, .00,-.39,.05],
  11:[.29,.31,-1.24,-.03, .42, .03,.07],
  12:[.40,.06, .13, .00, .08, .13,.15],
  15:[.22,.18,-.51, .01, .62, .10,.07],
  16:[.33,-.39,-.28,-.06,-.24, .79,.04],
  17:[.35,.00, .00, .00, .00, .05,.12],
  20:[.38,.49,-1.37, .07,-.31,-.26,.09],
  23:[.30,.12, .38,-.02,1.21,-.08,.11],
  25:[.29,-.20,-.71,-.13,-.45, .86,.11],
  27:[.41,.03,-.04,-.03, .13, .02,.17],
  30:[.27,.32,-.18, .04, .32, .20,.08],
  34:[.34,1.21,-.12, .11,1.12,-.31,.11],
  37:[.21,.27, .64, .06, .35,-.22,.14],
  40:[.30,-.16,-.09, .03,-.23, .34,.09],
  41:[.37,1.28,-.73, .07,-.09,-.32,.06],
  46:[.27,.74,-.90, .05, .61,-.28,.12],
  49:[.28,1.30, .00, .04, .00,-.34,.075],
  52:[.35,.72,-1.09, .09,-.06,-.14,.08],
  [armId.beak]:[.38,.58, .01, .03, .00, .62,.095],
  [armId.piston]:[.43,.01,-.01, .02, .03, .01,.16],
  [armId.feather]:[.25,-.08,-.41,-.05, .81, .44,.09]
}
const step=(t,a,b)=>smooth(unit((t-a)/(b-a)))
const pulse=(t,a,b,c)=>step(t,a,b)-step(t,b,c)

// 分段动作与蓄力、收招共享时钟。所有额外偏移在碰撞帧归零。
function articulate(id,t,h){
  switch(id){
    case 3:{
      h.rz-=1.1*punchReach(0,t)
      h.ry+=.42*(punchReach(1,t)-punchReach(0,t))
      break
    }
    case 8:
      h.x+=.095*pulse(t,.31,.5,.6)
      h.rz-=.21*pulse(t,.14,.28,.54)
      break
    case 9: // 举牌停顿在 swing 的时钟映射中处理
      h.y+=.08*pulse(t,.02,.22,.59)
      h.rx+=.61*pulse(t,.43,.54,.6)
      break
    case 10: // 蛋锤先垫起，再落地颤两下
      h.y+=.08*pulse(t,.18,.43,.59)+.045*pulse(t,.65,.7,.78)
      h.rz+=.24*pulse(t,.74,.79,.9)
      break
    case 11: // 拖拍沿地面画弧，再翻拍
      h.y-=.105*pulse(t,.04,.32,.58)
      h.rx-=1.12*pulse(t,.33,.48,.6)
      h.z+=.11*pulse(t,.36,.52,.6)
      break
    case 12: // 竹棍点刺，虚晃一下再进杆
      h.x+=.14*pulse(t,.14,.23,.34)-.06*pulse(t,.63,.7,.79)
      h.rz+=.23*pulse(t,0,.25,.4)
      break
    case 15: // 外钳前探，合拢时左右交错
      h.ry+=.88*pulse(t,.28,.46,.5)-.23*pulse(t,.5,.54,.6)
      h.x+=.11*pulse(t,.18,.4,.6)
      h.rx-=.76*pulse(t,.3,.49,.6)
      break
    case 16: // 贴地挑梳，再将梳背翻上
      h.x+=.13*pulse(t,.21,.44,.6)
      h.y+=.09*pulse(t,.6,.76,.98)
      h.rx+=1.25*pulse(t,.6,.78,1)
      break
    case 17:{
      const motor=pulse(t,.09,.25,.72)
      h.rx=3*turn*step(t,0,.82)
      h.y+=.02*motor*Math.sin(80*t)*(1-step(t,.51,.6))
      h.x+=.017*motor*Math.sin(80*t)*(1-step(t,.51,.6))
      break
    }
    case 20: // 搭肩托戟，平送后反手压刃
      h.y+=.065*pulse(t,.03,.18,.5)
      h.rx+=1.38*pulse(t,.1,.33,.59)-.87*pulse(t,.6,.73,1)
      break
    case 23: // 开刃停一下，转到剪切面再猛合
      h.rx-=1.48*pulse(t,.24,.48,.6)
      h.z+=.12*pulse(t,.17,.41,.6)
      h.ry+=.37*pulse(t,.45,.51,.6)
      break
    case 25: // 低位勾拳沿半圆抄起
      h.z+=.14*pulse(t,.1,.4,.6)
      h.x+=.085*pulse(t,.24,.46,.6)
      h.y+=.11*pulse(t,.6,.69,.89)
      break
    case 27: // 打气筒双段压缩
      h.stretch*=1-.23*pulse(t,.02,.13,.24)-.34*pulse(t,.24,.44,.59)
      h.x+=.12*pulse(t,.12,.23,.36)
      break
    case 30: // 先立盾蓄势，撞后吸收震动
      h.ry-=.88*pulse(t,.02,.28,.53)
      h.z+=.08*pulse(t,.04,.28,.53)
      h.rx+=.19*Math.sin((t-.6)*60)*pulse(t,.6,.65,.9)
      break
    case 34:
      h.rz-=.42*pulse(t,.18,.27,.36)
      h.z+=.1*pulse(t,.24,.41,.6)
      h.rx+=1.28*pulse(t,.6,.67,.93)
      break
    case 37: // 镰尖从侧方绕入，命中后往回勾
      h.x+=.14*pulse(t,.14,.36,.6)
      h.z-=.15*pulse(t,.22,.43,.6)
      h.ry+=1.07*pulse(t,.6,.74,.91)
      break
    case 40: // 提壶，倾斜壶嘴，再回正
      h.y+=.11*pulse(t,.05,.22,.49)
      h.rz-=.23*pulse(t,.23,.41,.59)
      h.x+=.105*pulse(t,.19,.36,.59)
      break
    case 41:
      h.ry+=.96*pulse(t,.04,.18,.35)
      h.z+=.15*pulse(t,.18,.4,.6)
      h.y-=.05*pulse(t,.6,.69,.84)
      break
    case 46:
      h.z+=.12*pulse(t,.18,.38,.59)-.08*pulse(t,.6,.71,.95)
      h.rz+=.46*pulse(t,.05,.21,.47)
      break
    case 49: // 顶点悬停，重力下落，短促顿挫
      h.y+=.11*step(t,.03,.26)*(1-unit((t-.4)/.2)**2)
      h.rz+=.23*pulse(t,.32,.44,.6)
      h.y-=.075*pulse(t,.6,.65,.76)
      break
    case 52: // 杠铃绕身扫一圈
      h.ry-=turn*step(t,.06,.57)
      h.z+=.19*pulse(t,.08,.37,.54)
      break
    case armId.beak:
      h.y+=.065*pulse(t,.14,.34,.57)
      h.x+=.08*pulse(t,.09,.21,.31)+.065*pulse(t,.71,.79,.87)
      break
    case armId.piston:
      h.stretch*=1-.44*pulse(t,.02,.46,.59)
      h.y+=.016*pulse(t,.14,.39,.58)*Math.sin(58*t)
      h.x-=.11*pulse(t,.6,.67,.78)
      break
    case armId.feather:
      h.y+=.083*pulse(t,.07,.21,.34)-.04*pulse(t,.32,.43,.58)
      h.rx+=turn*step(t,.23,.58)
      break
  }
}
function swing(w,t,d,flag,size){
  if(w.id===9&&t<impact)t=t<.24?t*1.5:t<.39?.36:.36+(t-.39)*.24/.21
  const [end,pitch,sweep,lift,roll,follow,pull]=swings[w.id]
  const wind=smooth(unit(t/end))
  const fire=unit((t-end)/(impact-end))**2
  const reset=smooth(unit((t-.64)/.36))
  const load=wind-fire
  const press=fire-reset
  const kick=t>=1?0:Math.sin(Math.PI*unit((t-impact)/.4)**.55)*(1-reset)
  const blocked=flag==='block'
  const length=.48*size
  const reach=Math.min(.19,Math.max(.04,d-length))
  const ratio=(d-reach)/length
  const scale=1+(Math.min(1.3,Math.max(.85,ratio))-1+(flag==='crit'?.1:0))*press
  const x=-pull*load+reach*press-(blocked?.22:w.id===37?.31:pull)*kick
  const y=lift*load+follow*.065*kick
  const z=.04*load+(flag==='dodge'?.21:0)*press
  const rz=.26*(1-wind+reset)+pitch*load+(blocked?.87:follow)*kick
  const ry=sweep*(load-(blocked?-.25:.62)*kick)
  const hand=pose(x,y,z,roll*(load-.48*kick),ry,rz,scale)
  hand.stretch=1+(Math.max(1,Math.min(1.62,ratio/1.3))-1)*press
  articulate(w.id,t,hand)
  // 射程装备使目标超出臂展时，整件器械脱手滑行再回到手中，避免无限拉长模型。
  const extra=Math.max(0,d-reach-1.62*1.3*length)
  if(extra){
    const travel=pulse(t,.32,impact,.93)
    hand.x+=extra*travel
    hand.y+=Math.min(.3,extra*.22)*4*travel*(1-travel)
  }
  return {hand,shot:null}
}

// 放手时刻、预摆角、放手角、弧顶高度、横偏量、空中自转圈数、出射点。
// 抛出持有物时，起点为其几何中心。音波、箭矢等从器械末端出发。
export const eggRelease=.26
const flights={
  1: [eggRelease,1.23,.34,.35, .02, .32,.39],
  2: [.21, .74,.16,.02, .00, .00,.38],
  4: [.22,-.08,.02,.245,.035,-1,.0],
  5: [.27, .96,.43,.14, .05, .12,.41],
  6: [.20,.06,0,.018,0,0,0],
  7: [.23,.05,0,.049,.012,0,0],
  13:[.23,-.17,.08,.01, .00, .00,.42],
  14:[.28,-.43,.51,.31, .11, .08,.36],
  18:[.31,1.05,.02,.04,-.08, .00,.23],
  19:[.26, .71,.21,.15, .24, .78,.34],
  21:[.32, .12,.09,.09, .00, .00,.27],
  22:[.25,1.27,.31,.13,-.21,-.46,.31],
  24:[.20,-.18,.59,.43, .04,-.86,.32],
  26:[.28, .43,.00,.18, .17,1.35,.00],
  28:[.24, .81,.37,.01, .06, .00,.42],
  29:[.22, .29,.07,.11,-.26,-1.4,.29],
  31:[.26,-.39,.48,.41,-.06,-.93,.34],
  32:[impact*slateBeat, .83,.17,.14,0,-1,.35],
  33:[.33, .23,.01,.00, .03, .00,.24],
  35:[.27, .62,.07,.03, .01, .00,.44],
  36:[.23,-.41,.42,.46, 0, 1,.41],
  38:[.28, .03,.11,.02,-.04, .00,.39],
  39:[.30, .92,.18,.17, .01, .00,.26],
  42:[.24, .38,.12,.11, .00,1.00,.34],
  43:[.29,-.22,.29,.24, .21,-.65,.37],
  44:[.25, .11,.18,.17,.09,-1.75,.25],
  45:[.31,-.16,.16,.05, .12, .00,.33],
  47:[.27, .73,0,.14, .03, 0,.29],
  48:[.32, .63,.04,.26, .01,-.40,.31],
  50:[.27, .46,.09,.08,-.13,1.25,.34],
  51:[.30,-.34,.46,.39, .14,-.82,.38],
  53:[.24,1.10,-.12,.19,-.23, .22,.35],
  [armId.tuningFork]:[.32,.88,.06,.025,.025,0,.48]
}
const thrown={6:1.8,18:1.47,22:1.19,26:1,39:1.35}
function launch(id,t,d,size,anchored){
  const [release,wind,aim,height,bend,spin,muzzle]=flights[id]
  const load=smooth(unit(t/(release*.56)))
  const flick=smooth(unit((t/release-.56)/.44))
  const returnTime=unit((t-release)/(.91-release))
  const rest=smooth(returnTime)
  const recoil=Math.sin(Math.PI*returnTime**.45)*(1-rest)
  const draw=load-flick
  const push=flick-rest
  const shake=Math.sin(t*52)*draw
  let rz=.25*(1-load+rest)+wind*draw+aim*push+.17*recoil
  let rx=0,ry=0
  let y=.04*draw*Math.sign(wind)+.045*push
  let x=-(id===21?.16:.08)*draw+.07*push-(id===35?.23:.11)*recoil
  switch(id){
    case 7: y+=.018*shake;break
    case 19: ry=-1.15*draw+.55*recoil;break
    case 26: rx=turn*flick;y+=.13*draw;break
    case 28: case 44: case 47: rz+=.33*shake;break
    case 29: ry=-.43*draw;break
    case 33: rx=turn*load;break
    case 38: x+=.047*shake;break
    case 48: case 53: y+=.09*draw-.11*push;break
    case armId.tuningFork:{
      // 先虚点一拍，第二次落腕时才把音符送出，让音叉顺势回弹收招。
      const tap=pulse(t,.08,.16,.24)
      rz+=.25*pulse(t,0,.08,.16)-.93*tap+.36*pulse(t,.32,.42,.65)
      x+=.075*tap
      y-=.067*tap
      break
    }
    case 50: ry=turn*flick;break
  }
  const scale=thrown[id]&&t>=release?smooth(unit((t-.68)/.26)):1
  const hand=pose(x,y,0,rx,ry,rz,scale)
  if(t<release||t>impact)return {hand,shot:null}
  const p=(t-release)/(impact-release)
  const arch=4*p*(1-p)
  const originX=anchored?0:.07+size*muzzle*Math.cos(aim)
  const originY=anchored?0:.045+size*muzzle*Math.sin(aim)-(id===48||id===53?.11:0)
  const shot=pose(mix(originX,d,p),originY*(1-p)+height*arch,bend*arch,
    0,0,aim*(1-p)+spin*turn*p)
  shot.progress=p
  if(thrown[id]&&!anchored)shot.scale=mix(thrown[id],1,smooth(unit(3*p)))
  switch(id){
    case 7: shot.scale=.48+.87*smooth(unit(p*3.4));break
    case 2: case 13: case 42: case 43: case 45:
      shot.scale=.52+.88*smooth(p);break
    case 6: shot.scale=.67+.24*arch;break
    case 26: shot.rx=turn*p;break
    case 5: case 19: case 22: case 53:
      shot.y+=.09*arch*Math.sin(turn*p);shot.ry=.52*arch;break
    case 18: case 21: case 35: case 39:
      shot.rz=Math.atan2(4*height*(1-2*p)-originY,Math.max(.25,d-originX));break
    case 28: case 38: shot.y+=.07*arch*Math.sin(3*turn*p);break
    case 29: shot.rx=.76;break
    case armId.tuningFork:
      shot.y+=.17*Math.sin(turn*p)**2
      shot.rz+=.19*Math.sin(2*turn*p)
      break
  }
  return {hand,shot}
}

export function sampleMotion(w,progress,distance,flag='hit',side=1,size=1){
  const t=progress>=1?0:unit(progress)
  if(w.melee)return swing(w,t,distance,flag,size)
  const frame=w.id===0?basketball(t,distance):launch(w.id,t,distance,size,!!w.origin)
  const {shot}=frame
  if(shot){
    if(t===impact){shot.x=distance;shot.y=0;shot.z=0}
    if(flag==='crit')shot.scale*=1.17
    if(flag==='dodge')shot.z+=.34*smooth(unit((t-.34)/.26))
  }
  return frame
}
