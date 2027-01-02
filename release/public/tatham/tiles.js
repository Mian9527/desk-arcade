'use strict';
// A false return keeps the original renderer for unstyled primitives.
window.PuzzleArt=(()=>{
 const game=document.body.dataset.game;
 function disc(c,x,y,r,fill,stroke,width){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function rect(c,x,y,w,h,col){
  if(w!==h||w<8||col>2&&!(game==='lightup'&&col===4))return false;
  c.save();
  const g=c.createLinearGradient(x,y,x+w*.6,y+h);
  g.addColorStop(0,window.colours[col]);
  const ends={
   lightup:['#e3c59d','#927d64','#101528',null,'#ffab24'],
   net:['#061c28','#513326','#38636a'],
   galaxies:['#312e58','#433977','#170f30']
  };
  g.addColorStop(1,ends[game][col]);c.fillStyle=g;c.fillRect(x,y,w,h);
  if(game==='galaxies'){
   for(let i=0;i<15;i++){
    const u=Math.sin(x*47+y*53+i*39)*987,v=Math.sin(x*17+y*9+i*81)*461;
    disc(c,x+w*(.05+.9*(u-Math.floor(u))),y+h*(.05+.9*(v-Math.floor(v))),w*(i%4+1)*.0019,'#d9d6ff77');
   }
  }else{
   c.lineWidth=Math.max(1,w*.015);c.strokeStyle='#ffffff23';
   c.strokeRect(x+w*.04,y+w*.04,w*.92,h*.92);
   if(game==='lightup'&&col===2&&w>20){
    c.strokeStyle='#ffc87a60';c.strokeRect(x+w*.08,y+w*.08,w*.84,h*.84);
   }
   if(game==='net'&&w>24){
    for(const a of [.09,.91])for(const b of [.09,.91])disc(c,x+a*w,y+b*w,w*.016,'#83afad77');
   }
  }
  c.restore();
 }
 function circle(c,x,y,r,col){
  c.save();
  if(game==='loopy'){
   disc(c,x,y,r,'#6a3444');disc(c,x,y,r*.71,'#d68460');
   disc(c,x-r*.14,y-r*.2,r*.37,'#ffdc9e');
  }else if(game==='lightup'){
   const bad=col===5;
   disc(c,x,y,r,bad?'#d73d41':'#fffbdb',bad?'#852538':'#ad6412',Math.max(1,r*.09));
   c.translate(x,y);c.scale(r,r);c.strokeStyle=bad?'#fff':'#ac5a0b';c.lineWidth=.1;c.lineCap='round';
   c.beginPath();c.arc(0,-.16,.42,2.15,Math.PI*2+.99);
   c.lineTo(.18,.4);c.lineTo(-.18,.4);c.closePath();c.moveTo(-.14,.61);c.lineTo(.14,.61);c.stroke();
  }else{
   const white=col===3;
   const glow=c.createRadialGradient(x,y,0,x,y,r);
   glow.addColorStop(0,white?'#fffef4':'#7d6dc2');glow.addColorStop(1,white?'#eba655':'#1b1336');
   disc(c,x,y,r,glow,white?'#fff7d9':'#b8a5ff',Math.max(1,r*.09));
   c.translate(x,y);c.scale(r,r);c.beginPath();
   for(let i=0;i<8;i++){const a=i*Math.PI/4,d=i%2 ? .22 : .8;c.lineTo(Math.cos(a)*d,Math.sin(a)*d)}
   c.fillStyle=white?'#fff':'#beafff';c.fill();
  }
  c.restore();
 }
 function text(c,x,y,col,size,label){
  c.save();c.font='bold '+size+'px '+(game==='loopy'?'Georgia, serif':'system-ui');
  c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=window.colours[col];c.fillText(label,x,y);c.restore();
 }
 function poly(c,n,fill,outline,point){
  // Distinguish square terminals from arbitrary wire polygons, even in rotation.
  if(n!==4||outline!==3||![3,4,5].includes(fill))return false;
  const x=(point(0)+point(4))/2,y=(point(1)+point(5))/2;
  const r=Math.hypot(point(0)-point(2),point(1)-point(3))/2;
  if(Math.abs(Math.hypot(point(2)-point(4),point(3)-point(5))-2*r)>2||r<4)return false;
  c.save();c.translate(x,y);c.rotate(Math.atan2(point(1)-point(3),point(0)-point(2))-Math.PI/2);
  c.beginPath();c.roundRect(-r,-r,2*r,2*r,r*.35);
  c.fillStyle=fill===3?'#ffb361':window.colours[fill];c.fill();
  c.strokeStyle='#0a2734';c.lineWidth=Math.max(1,r*.09);c.stroke();
  c.scale(r,r);c.fillStyle='#12354a';
  if(fill===3){
   c.beginPath();c.moveTo(.15,-.74);c.lineTo(-.5,.1);c.lineTo(-.05,.1);c.lineTo(-.16,.74);c.lineTo(.5,-.13);c.lineTo(.06,-.13);c.closePath();c.fill();
  }else{
   disc(c,0,0,.58,'#183b4d');disc(c,0,0,.36,fill===5?'#86ffdb':'#405c79');
  }
  c.restore();
 }
 return {rect,circle,text,poly};
})();
