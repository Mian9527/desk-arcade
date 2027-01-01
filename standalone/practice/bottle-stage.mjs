// 二星的录音卷盘与三星的音叉取自服装，倒带时反向旋转。
export function bottleEcho(c,star,x,y,r,t){
  if(!(star>1&&r>0))return
  c.save();c.translate(x,y);c.scale(r,r)
  c.lineCap='round';c.lineJoin='round'
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    if(star===2){
      c.translate(.87,0);c.rotate(12*t)
      c.beginPath();c.arc(0,0,.42,0,Math.PI*2)
      c.fillStyle='#18303c';c.fill()
      c.strokeStyle='#62ffdb';c.lineWidth=.1;c.stroke()
      for(let j=0;j<3;j++){
        c.rotate(2*Math.PI/3)
        c.beginPath();c.arc(.215,0,.095,0,Math.PI*2)
        c.fillStyle='#fff3d6';c.fill()
      }
      c.fillStyle='#ff5448';c.fillRect(-.085,-.085,.17,.17)
    }else{
      for(let i=0;i<3;i++){
        const h=.26+.4*Math.sin(t*24-i*.88)**2
        const a=.69+i*.21
        c.beginPath();c.moveTo(a+.14,-h);c.lineTo(a,.13);c.lineTo(a-.21,.34)
        c.lineWidth=.21;c.strokeStyle='#310951';c.stroke()
        c.lineWidth=.124;c.strokeStyle=['#faffff','#ff58e1','#a88bff'][i];c.stroke()
      }
      c.translate(1.32,-.38);c.rotate(t*3)
      c.beginPath()
      for(let j=0;j<8;j++){
        const d=j%2?.112:.37
        c.lineTo(Math.cos(j*Math.PI/4)*d,Math.sin(j*Math.PI/4)*d)
      }
      c.closePath();c.lineWidth=.081;c.strokeStyle='#ba31c7';c.stroke();c.fillStyle='white';c.fill()
    }
    c.restore()
  }
  c.restore()
}
