const ink='#24140c',lite='#fff6d0'

/**
 * 填充当前路径并描深色圆角边。
 * @param {CanvasRenderingContext2D} c 画布上下文
 * @param {string} color 主体填充色，须为合法 CSS 颜色
 * @returns {void} 无返回值
 */
function paint(c,color){c.fillStyle=color;c.fill();c.strokeStyle=ink;c.stroke()}

/**
 * 以局部原点为中心绘制收获小图标。
 * 左侧鲜绿色医疗加号，右侧朱红向上攻击箭头；金白高光与深色描边。
 * 两枚合计宽约 1、高约 0.53，圆润饱满，36 像素宽仍清晰；无文字、底板或其他图案。
 * @param {CanvasRenderingContext2D} c Canvas 2D 上下文，调用时原点位于图标组中心
 * @returns {void} 无返回值；上下文无效时由 Canvas API 抛出异常
 */
export function harvestIcons(c){
  c.save();c.lineJoin=c.lineCap='round';c.lineWidth=.05
  c.save();c.translate(-.27,0);c.beginPath();c.moveTo(-.02,-.245)
  c.lineTo(.02,-.245);c.quadraticCurveTo(.07,-.245,.07,-.2);c.lineTo(.07,-.095)
  c.quadraticCurveTo(.07,-.07,.095,-.07);c.lineTo(.2,-.07);c.quadraticCurveTo(.245,-.07,.245,-.02)
  c.lineTo(.245,.02);c.quadraticCurveTo(.245,.07,.2,.07);c.lineTo(.095,.07)
  c.quadraticCurveTo(.07,.07,.07,.095);c.lineTo(.07,.2);c.quadraticCurveTo(.07,.245,.02,.245)
  c.lineTo(-.02,.245);c.quadraticCurveTo(-.07,.245,-.07,.2);c.lineTo(-.07,.095)
  c.quadraticCurveTo(-.07,.07,-.095,.07);c.lineTo(-.2,.07);c.quadraticCurveTo(-.245,.07,-.245,.02)
  c.lineTo(-.245,-.02);c.quadraticCurveTo(-.245,-.07,-.2,-.07);c.lineTo(-.095,-.07)
  c.quadraticCurveTo(-.07,-.07,-.07,-.095);c.lineTo(-.07,-.2);c.quadraticCurveTo(-.07,-.245,-.02,-.245)
  c.closePath();paint(c,'#28e85e')
  c.beginPath();c.moveTo(-.03,-.19);c.quadraticCurveTo(0,-.212,.028,-.186)
  c.lineTo(.028,-.1);c.quadraticCurveTo(-.008,-.09,-.03,-.118);c.closePath();c.fillStyle=lite;c.fill();c.restore()
  c.save();c.translate(.268,.004);c.beginPath();c.moveTo(0,-.236)
  c.quadraticCurveTo(.11,-.09,.198,-.01);c.lineTo(.08,-.01);c.lineTo(.08,.152)
  c.quadraticCurveTo(.08,.23,0,.23);c.quadraticCurveTo(-.08,.23,-.08,.152)
  c.lineTo(-.08,-.01);c.lineTo(-.198,-.01);c.quadraticCurveTo(-.11,-.09,0,-.236)
  c.closePath();paint(c,'#e43322')
  c.beginPath();c.moveTo(-.026,-.168);c.quadraticCurveTo(-.008,-.05,-.02,.088)
  c.lineTo(.014,.088);c.quadraticCurveTo(.018,-.048,-.006,-.162);c.closePath();c.fillStyle=lite;c.fill()
  c.restore();c.restore()
}
