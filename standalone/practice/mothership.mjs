const ink='#140a24',tau=Math.PI*2

/**
 * 用指定颜色填充当前路径并描深色粗边。
 * @param {CanvasRenderingContext2D} c Canvas 2D 上下文
 * @param {string} color 填充色，须为合法 CSS 颜色
 * @param {number} w 描边线宽，相对舰宽，须为正数
 * @returns {void} 无返回值；上下文无效时由 Canvas API 抛出异常
 */
function coat(c,color,w){
  c.fillStyle=color;c.fill();c.lineWidth=w;c.strokeStyle=ink;c.stroke()
}

/**
 * 在屏幕坐标绘制宇宙练习生母舰或迷你飞碟。中心为 (x,y)，宽度为 width 像素，闭合高度约宽度的 0.31。
 * open 从 0 到 1 控制母舰底部五扇舱门打开；phase 为跑马灯相位弧度。mini 为真时省略穹顶和舱门，只画托住小鸡的迷你飞碟。
 * 不绘制光束、鸡蛋、人物或小鸡。
 * @param {CanvasRenderingContext2D} c Canvas 2D 上下文，调用前画布须可用
 * @param {number} x 舰体中心横坐标，单位像素
 * @param {number} y 舰体中心纵坐标，单位像素
 * @param {number} width 舰体宽度，单位像素，须为正数
 * @param {number} open 底部舱门开合程度，范围 0 到 1，0 为关闭，1 为全开；迷你飞碟忽略此值
 * @param {number} phase 跑马灯相位，单位弧度，任意实数按周期循环
 * @param {boolean} [mini=false] 为 true 时绘制迷你飞碟
 * @returns {void} 无返回值；上下文无效或参数无法用于 Canvas 时由底层 API 抛出异常
 */
export function saucer(c,x,y,width,open,phase,mini=false){
  const gate=Math.max(0,Math.min(1,open))
  c.save();c.translate(x,y);c.scale(width,width);c.lineJoin=c.lineCap='round'
  c.beginPath();c.ellipse(0,.012,.5,.132,0,0,tau);coat(c,'#f0c03a',.02)
  c.beginPath();c.ellipse(0,.024,.468,.09,0,0,tau);c.strokeStyle='#ffe58a';c.lineWidth=.012;c.stroke()
  c.beginPath();c.ellipse(0,.05,mini?.33:.4,mini?.088:.098,0,0,tau);coat(c,'#c43cff',.022)
  c.beginPath();c.ellipse(0,.078,mini?.27:.328,.04,0,0,tau);c.fillStyle='#8a1cb8';c.fill()
  c.beginPath();c.ellipse(0,-.006,.408,mini?.076:.09,0,0,tau);coat(c,'#2a2158',.022)
  c.beginPath();c.ellipse(-.02,-.03,.33,mini?.048:.056,0,0,tau);c.fillStyle='#433684';c.fill()
  c.beginPath();c.moveTo(-.25,-.022);c.quadraticCurveTo(-.16,-.056,.04,-.05)
  c.quadraticCurveTo(.18,-.044,.27,-.01);c.strokeStyle='#6d5cb0';c.lineWidth=.014;c.stroke()
  c.beginPath();c.moveTo(-.29,.02);c.quadraticCurveTo(-.2,.05,-.06,.054)
  c.strokeStyle='#1a1438';c.lineWidth=.016;c.stroke()
  c.beginPath();c.ellipse(0,.012,.5,.132,0,.12,Math.PI-.12);c.strokeStyle='#d4a017';c.lineWidth=.028;c.stroke()
  if(mini){c.beginPath();c.ellipse(0,-.02,.216,.036,0,0,tau);coat(c,'#4a3c88',.016)}
  for(let i=0;i<16;i++){
    const a=tau*i/16,lx=.468*Math.cos(a),ly=.014+.102*Math.sin(a),glow=.5+.5*Math.sin(phase+a*3)
    c.beginPath();c.arc(lx,ly,.0155,0,tau);coat(c,glow>.66?'#fff4b0':glow>.33?'#ffd24a':'#6a4818',.01)
  }
  if(!mini){
    c.beginPath();c.arc(0,-.04,.112,Math.PI,0);c.quadraticCurveTo(0,.012,-.112,-.04)
    c.closePath();coat(c,'#3ad8e4',.02)
    c.beginPath();c.ellipse(0,-.048,.084,.026,0,0,tau);c.fillStyle='#1e8aa0';c.fill()
    c.beginPath();c.arc(-.026,-.08,.035,Math.PI*1.05,Math.PI*1.62)
    c.strokeStyle='#e8ffff';c.lineWidth=.014;c.stroke()
    c.beginPath();c.moveTo(-.074,-.04);c.quadraticCurveTo(0,-.016,.074,-.04)
    c.strokeStyle='#1a6a78';c.lineWidth=.01;c.stroke()
    for(let i=0;i<5;i++){
      const hx=(i-2)*.108,dir=i<2?-1:1
      c.save();c.translate(hx,.128);c.rotate(dir*gate*1.22)
      c.beginPath();c.moveTo(-.044,0);c.lineTo(.044,0)
      c.quadraticCurveTo(.048,.016,.036,.03);c.lineTo(-.036,.03)
      c.quadraticCurveTo(-.048,.016,-.044,0);c.closePath();coat(c,'#9a2ee0',.014)
      c.fillStyle='#5a1478';c.fillRect(-.03,.008,.06,.01);c.restore()
    }
  }
  c.restore()
}
