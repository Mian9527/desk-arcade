/**
 * 将数值限制在闭区间 [0,1]。
 * @param {number} x 任意实数；非有限值按 0 处理。
 * @returns {number} 夹紧后的数值，范围 0 到 1。
 */
function clamp(x){
  const n=Number(x)
  return Number.isFinite(n)?Math.max(0,Math.min(1,n)):0
}

/**
 * 在两端数值之间做线性插值。
 * @param {number} a 起点。
 * @param {number} b 终点。
 * @param {number} t 插值系数，通常在 0 到 1。
 * @returns {number} 插值结果。
 */
function mix(a,b,t){return a+(b-a)*t}

/**
 * 绘制带可选描边的椭圆。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @param {number} x 椭圆中心横坐标。
 * @param {number} y 椭圆中心纵坐标。
 * @param {number} rx 横向半径，需大于 0。
 * @param {number} ry 纵向半径，需大于 0。
 * @param {string} fill 填充色。
 * @param {number} [line=0] 描边宽度；为 0 时不描边。
 * @param {string} [ink='#3a220e'] 描边颜色。
 * @returns {void}
 */
function oval(c,x,y,rx,ry,fill,line=0,ink='#3a220e'){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  c.fillStyle=fill;c.fill()
  if(line){c.lineWidth=line;c.strokeStyle=ink;c.stroke()}
}

/**
 * 描出麻袋外轮廓。宽约 0.8、高约 1，袋口朝局部负 Y，开口中心固定在 (0,-0.43)。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @param {number} u 开口程度，0 为束紧，1 为敞开。
 * @returns {void}
 */
function sackPath(c,u){
  const neck=mix(.11,.25,u)
  const top=mix(-.50,-.47,u)
  c.beginPath()
  c.moveTo(0,.49)
  c.bezierCurveTo(-.26,.51,-.40,.38,-.40,.08)
  c.bezierCurveTo(-.40,-.16,-.37,-.30,-.30,-.36)
  c.quadraticCurveTo(-neck-.06,-.40,-neck,-.43)
  c.quadraticCurveTo(-neck*.55,top,0,top)
  c.quadraticCurveTo(neck*.55,top,neck,-.43)
  c.quadraticCurveTo(neck+.06,-.40,.30,-.36)
  c.bezierCurveTo(.37,-.30,.40,-.16,.40,.08)
  c.bezierCurveTo(.40,.38,.26,.51,0,.49)
  c.closePath()
}

/**
 * 绘制麻布织纹，裁切在袋身内，保证小尺寸仍能看出布面。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @returns {void}
 */
function weave(c){
  c.save()
  c.clip()
  c.strokeStyle='#8d643888'
  c.lineWidth=.007
  for(let i=-7;i<=7;i++){
    c.beginPath();c.moveTo(-.46,i*.072);c.lineTo(.46,i*.072+.11);c.stroke()
    c.beginPath();c.moveTo(i*.072,-.52);c.lineTo(i*.072+.09,.52);c.stroke()
  }
  c.restore()
}

/**
 * 绘制袋身左右高光与底部阴影，突出圆润卡通体积。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @returns {void}
 */
function volume(c){
  c.save();c.clip()
  const shade=c.createLinearGradient(-.4,0,.4,0)
  shade.addColorStop(0,'#f0d7a800')
  shade.addColorStop(.42,'#f0d7a800')
  shade.addColorStop(1,'#6a431866')
  c.fillStyle=shade;c.fillRect(-.42,-.52,.84,1.04)
  const belly=c.createLinearGradient(0,-.2,0,.5)
  belly.addColorStop(0,'#00000000')
  belly.addColorStop(1,'#5a381844')
  c.fillStyle=belly;c.fillRect(-.42,-.2,.84,.72)
  oval(c,-.16,-.08,.10,.16,'#ffe7b055')
  oval(c,-.20,-.14,.045,.07,'#fff6d888')
  c.restore()
}

/**
 * 绘制一片朝向指定侧的绿叶，带深棕描边与叶脉高光。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @param {number} side 叶子朝向，-1 为左，1 为右。
 * @returns {void}
 */
function leaf(c,side){
  c.save();c.scale(side,1)
  c.beginPath()
  c.moveTo(.02,.10)
  c.quadraticCurveTo(.22,.04,.20,-.16)
  c.quadraticCurveTo(.08,-.08,.03,-.02)
  c.quadraticCurveTo(.10,.04,.02,.10)
  c.fillStyle='#3fa83a';c.fill()
  c.lineWidth=.018;c.strokeStyle='#3a220e';c.stroke()
  c.beginPath()
  c.moveTo(.05,.06);c.quadraticCurveTo(.14,-.02,.16,-.12)
  c.lineWidth=.010;c.strokeStyle='#8ee06a';c.stroke()
  c.beginPath()
  c.moveTo(.04,.02)
  c.quadraticCurveTo(.18,-.10,.12,-.20)
  c.quadraticCurveTo(.05,-.12,.04,.02)
  c.fillStyle='#58c44a';c.fill()
  c.lineWidth=.016;c.strokeStyle='#3a220e';c.stroke()
  c.restore()
}

/**
 * 绘制正面大号金黄玉米图案，含籽粒网格与高光。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @returns {void}
 */
function cornMark(c){
  c.save()
  c.translate(0,.06)
  leaf(c,-1);leaf(c,1)
  c.beginPath()
  c.moveTo(0,-.22)
  c.bezierCurveTo(.11,-.22,.125,-.06,.11,.12)
  c.bezierCurveTo(.09,.22,.04,.26,0,.27)
  c.bezierCurveTo(-.04,.26,-.09,.22,-.11,.12)
  c.bezierCurveTo(-.125,-.06,-.11,-.22,0,-.22)
  c.fillStyle='#f0b31a';c.fill()
  c.lineWidth=.022;c.strokeStyle='#3a220e';c.stroke()
  c.save();c.clip()
  for(let row=0;row<6;row++){
    const y=-.16+row*.068
    const span=.078-Math.abs(row-2.4)*.008
    for(let col=-2;col<=2;col++){
      const x=col*span*.92+(row%2?.012:0)
      if(Math.abs(x)>span+.01)continue
      oval(c,x,y,.028,.024,row%2?'#ffd34a':'#ffe37a',.006,'#c48412')
    }
  }
  oval(c,-.03,-.12,.028,.05,'#fff4b0aa')
  c.restore()
  c.beginPath()
  c.moveTo(0,-.22);c.quadraticCurveTo(.01,-.28,.04,-.30)
  c.lineWidth=.016;c.strokeStyle='#3a220e';c.stroke()
  c.lineWidth=.010;c.strokeStyle='#6aaa32';c.stroke()
  c.restore()
}

/**
 * 在袋口内绘制金玉米堆，裁切到开口椭圆，不产生飞散颗粒。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @param {number} u 开口程度，0 到 1。
 * @returns {void}
 */
function cornFill(c,u){
  if(u<=.08)return
  const rx=mix(.04,.22,u),ry=mix(.012,.055,u)
  c.save()
  c.beginPath();c.ellipse(0,-.43,rx,ry,0,0,Math.PI*2);c.clip()
  oval(c,0,-.43,rx,ry,'#6a3e18')
  const n=Math.round(5+7*u)
  for(let i=0;i<n;i++){
    const t=i/Math.max(1,n-1)
    const x=(t-.5)*rx*1.7
    const y=-.43+(.012-.028*((i*3)%5)/4)*u
    oval(c,x,y,.036*u+.012,.028*u+.01,i%2?'#ffd24a':'#ffe27a',.007,'#3a220e')
  }
  oval(c,-.04*u,-.445,.05*u,.018*u,'#fff1a8cc')
  c.restore()
}

/**
 * 绘制袋口：束紧时收成布褶，敞开时露出后沿、内腔与前沿。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @param {number} u 开口程度，0 到 1。
 * @returns {void}
 */
function mouth(c,u){
  const rx=mix(.09,.24,u)
  if(u<.18){
    c.beginPath()
    c.moveTo(-.10,-.43)
    c.quadraticCurveTo(-.06,-.50,-.02,-.47)
    c.quadraticCurveTo(0,-.51,.03,-.47)
    c.quadraticCurveTo(.07,-.50,.10,-.43)
    c.fillStyle='#c49a5a';c.fill()
    c.lineWidth=.022;c.strokeStyle='#3a220e';c.stroke()
    return
  }
  c.beginPath();c.ellipse(0,-.43,rx,.052*u+.02,0,Math.PI,Math.PI*2)
  c.fillStyle='#b8894c';c.fill()
  c.lineWidth=.022;c.strokeStyle='#3a220e';c.stroke()
  cornFill(c,u)
  c.beginPath();c.ellipse(0,-.43,rx,.048*u+.018,0,0,Math.PI)
  c.strokeStyle='#3a220e';c.lineWidth=.024;c.stroke()
  c.beginPath();c.ellipse(0,-.418,rx*.92,.028*u+.01,0,.12,Math.PI-.12)
  c.strokeStyle='#e8c888';c.lineWidth=.012;c.stroke()
}

/**
 * 绘制红绳：束紧时绕颈打结，敞开时绳圈松开但仍贴在袋口。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文。
 * @param {number} u 开口程度，0 到 1。
 * @returns {void}
 */
function rope(c,u){
  const rx=mix(.12,.25,u)
  const tight=1-u
  c.lineCap='round'
  for(const [dy,w] of [[-.012,.028],[.016,.024]]){
    c.beginPath()
    c.ellipse(0,-.43+dy*tight,rx,mix(.028,.040,u),0,0,Math.PI*2)
    c.strokeStyle='#8a1d1d';c.lineWidth=w+.010;c.stroke()
    c.strokeStyle='#e23a32';c.lineWidth=w;c.stroke()
  }
  const kx=mix(0,.02,u),ky=mix(-.43,-.40,u)
  oval(c,kx,ky,.038,.030,'#c42824',.016)
  oval(c,kx-.008,ky-.006,.014,.010,'#ff7a70')
  if(tight>.15){
    c.beginPath();c.moveTo(kx+.03,ky)
    c.quadraticCurveTo(kx+.08,ky+.04,kx+.10,ky+.08*tight)
    c.strokeStyle='#8a1d1d';c.lineWidth=.022;c.stroke()
    c.strokeStyle='#e23a32';c.lineWidth=.014;c.stroke()
    c.beginPath();c.moveTo(kx-.02,ky+.01)
    c.quadraticCurveTo(kx-.07,ky+.05,kx-.09,ky+.09*tight)
    c.strokeStyle='#8a1d1d';c.lineWidth=.022;c.stroke()
    c.strokeStyle='#e23a32';c.lineWidth=.014;c.stroke()
  }
}

/**
 * 绘制棕色麻布饲料袋。当前原点为袋身中心，宽约 0.8、高约 1，
 * 袋口朝局部负 Y，开口中心在 (0,-.43)。不绘制背景、文字或飞散粒子。
 * @param {CanvasRenderingContext2D} c Canvas2D 绘图上下文。
 * @param {number} open 开口程度，0 表示红绳束紧，1 表示敞开并露出金玉米；越界值会被夹紧到 0 至 1。
 * @returns {void}
 * @throws {TypeError} 当 c 不是可用的 Canvas2D 上下文时，后续绘图调用会抛出异常。
 */
export function feedSack(c,open){
  const u=clamp(open)
  c.save()
  c.lineJoin=c.lineCap='round'
  sackPath(c,u)
  const cloth=c.createLinearGradient(-.4,-.2,.4,.4)
  cloth.addColorStop(0,'#e2c48a')
  cloth.addColorStop(.38,'#c9a05c')
  cloth.addColorStop(1,'#a07840')
  c.fillStyle=cloth;c.fill()
  weave(c)
  sackPath(c,u);volume(c)
  cornMark(c)
  mouth(c,u)
  rope(c,u)
  sackPath(c,u)
  c.lineWidth=.030;c.strokeStyle='#3a220e';c.stroke()
  c.restore()
}
