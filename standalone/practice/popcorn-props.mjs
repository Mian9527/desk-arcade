const ink='#24140c',red='#d4271c',paper='#f6f1e6',gold='#f0c43a'
/**
 * 填充当前路径并描厚深色边。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文
 * @param {string} color 填充色
 * @returns {void} 上下文无效时由 Canvas 抛出异常
 */
function paint(c,color){c.fillStyle=color;c.fill();c.strokeStyle=ink;c.stroke()}
/**
 * 追加圆角矩形。w/h 须大于 0，r 取 0 到较短边一半，Y 向下。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文
 * @param {number} x 左上角横坐标
 * @param {number} y 左上角纵坐标
 * @param {number} w 宽度
 * @param {number} h 高度
 * @param {number} r 圆角半径
 * @returns {void} 无返回值
 */
function box(c,x,y,w,h,r){
  c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r)
  c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h)
  c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r)
  c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath()
}
/**
 * 描出爆米花桶身轮廓，上宽 1、下宽 0.73，底边落在 y=.45。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文
 * @returns {void} 无返回值
 */
function tub(c){
  c.beginPath();c.moveTo(-.5,-.45);c.lineTo(-.365,.4);c.quadraticCurveTo(0,.5,.365,.4);c.lineTo(.5,-.45);c.closePath()
}
/**
 * 以原点为桶身中心绘制空的红白竖条纹爆米花纸桶。
 * 上宽 1、下宽 0.73、高 0.90，口沿中心 (0,-.45)；暗红内腔、正面金星与高光。不画爆米花或文字。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文，调用前将原点置于桶身中心
 * @returns {void} 上下文无效时由 Canvas 抛出异常
 */
export function popBucket(c){
  c.save();c.lineJoin=c.lineCap='round';c.lineWidth=.05
  c.beginPath();c.ellipse(0,.385,.365,.065,0,0,Math.PI*2);paint(c,'#b41c16')
  c.save();tub(c);c.clip()
  for(let i=0;i<7;i++){
    const a=-1+2*i/7,b=-1+2*(i+1)/7
    c.beginPath();c.moveTo(.5*a,-.45);c.lineTo(.365*a,.45);c.lineTo(.365*b,.45);c.lineTo(.5*b,-.45);c.closePath()
    c.fillStyle=i%2?paper:red;c.fill()
  }
  c.beginPath();c.moveTo(-.3,-.2);c.quadraticCurveTo(-.36,.04,-.26,.3)
  c.lineTo(-.17,.28);c.quadraticCurveTo(-.24,.04,-.2,-.18);c.closePath();c.fillStyle='#fff7';c.fill();c.restore()
  tub(c);c.strokeStyle=ink;c.stroke()
  c.beginPath();c.ellipse(0,-.45,.5,.11,0,0,Math.PI*2);paint(c,'#efe6d4')
  c.beginPath();c.ellipse(0,-.45,.42,.078,0,0,Math.PI*2);paint(c,'#6c1410')
  c.beginPath()
  for(let i=0;i<10;i++){
    const a=-Math.PI/2+i*Math.PI/5,q=i%2?.072:.17,x=Math.cos(a)*q,y=.05+Math.sin(a)*q
    i?c.lineTo(x,y):c.moveTo(x,y)
  }
  c.closePath();paint(c,gold)
  c.beginPath();c.ellipse(-.045,.01,.042,.028,-.55,0,Math.PI*2);c.fillStyle='#fff3ae';c.fill()
  c.restore()
}
/**
 * 以原点为烤网中心绘制暗铁烧烤架。
 * 宽 1.24、高 0.48，含炭红余烬、金属烤网与短腿；不画火苗。
 * @param {CanvasRenderingContext2D} c Canvas2D 上下文，调用前将原点置于烤网中心
 * @returns {void} 上下文无效时由 Canvas 抛出异常
 */
export function popGrill(c){
  c.save();c.lineJoin=c.lineCap='round';c.lineWidth=.046
  for(const x of [-.44,-.16,.16,.44]){
    c.beginPath();c.moveTo(x-.048,.1);c.lineTo(x-.055,.24);c.lineTo(x+.055,.24);c.lineTo(x+.048,.1);c.closePath()
    paint(c,'#2b2927')
  }
  c.beginPath();box(c,-.62,-.24,1.24,.36,.09);paint(c,'#3c3936')
  c.beginPath();box(c,-.52,-.155,1.04,.22,.06);c.fillStyle='#1a1412';c.fill()
  for(const [x,y,rx,ry,col] of [[-.3,-.03,.12,.05,'#c42a10'],[.04,.02,.15,.055,'#c42a10'],[.32,-.02,.11,.048,'#c42a10'],[-.28,-.05,.055,.024,'#e85c16'],[.06,.01,.06,.026,'#e85c16']]){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=col;c.fill()
  }
  c.strokeStyle='#c9ced2';c.lineWidth=.04
  for(const y of [-.1,-.03,.04]){c.beginPath();c.moveTo(-.46,y);c.lineTo(.46,y);c.stroke()}
  for(const x of [-.3,-.1,.1,.3]){c.beginPath();c.moveTo(x,-.12);c.lineTo(x,.05);c.stroke()}
  c.strokeStyle=ink;c.lineWidth=.046;c.beginPath();box(c,-.62,-.24,1.24,.36,.09);c.stroke()
  c.beginPath();c.moveTo(-.46,-.2);c.quadraticCurveTo(-.12,-.225,.28,-.2)
  c.strokeStyle='#8d8983';c.lineWidth=.028;c.stroke();c.restore()
}
