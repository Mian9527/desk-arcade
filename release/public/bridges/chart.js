'use strict';
// Coordinates, clipping and dirty regions come from the original Bridges engine.
window.PuzzleArt=(()=>{
 const tau=Math.PI*2;
 let sea,centre;
 function disc(c,x,y,r,fill,stroke,width=1){
  c.beginPath();c.arc(x,y,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 }
 function water(){
  if(sea)return sea;
  sea=document.createElement('canvas');sea.width=sea.height=1200;
  const c=sea.getContext('2d'),g=c.createLinearGradient(100,0,900,1200);
  g.addColorStop(0,'#145267');g.addColorStop(.6,'#0b4457');g.addColorStop(1,'#082f47');
  c.fillStyle=g;c.fillRect(0,0,1200,1200);
  // Depth contours follow the coastline, with small breaks of reflected light.
  for(const [x,y,rx,ry] of [[-60,160,310,510],[1270,840,350,420],[850,-180,480,310],[240,1390,410,420]]){
   for(let j=11;j>0;j--){
    c.beginPath();
    for(let k=0;k<=240;k++){
     const a=k*tau/240,r=(.33+j*.067)*(1+.09*Math.sin(a*5+j*.08)+.025*Math.sin(a*12)+.04*Math.cos(a*3));
     c.lineTo(x+rx*r*Math.cos(a),y+ry*r*Math.sin(a));
    }
    c.closePath();c.fillStyle='#29b69a06';c.fill();c.strokeStyle='#82e3ca24';c.lineWidth=1.3;c.stroke();
   }
  }
  for(let y=25;y<1200;y+=50)for(let x=25;x<1200;x+=50){
   disc(c,x,y,1.5,'#c5fffa42');
   if((x*31+y*13)%650===100){
    c.strokeStyle='#93dbce38';c.lineWidth=1.7;c.beginPath();c.moveTo(x-10,y+17);
    for(let i=-10;i<=10;i+=10)c.quadraticCurveTo(x+i+5,y+21,x+i+10,y+17);
    c.stroke();
   }
  }
  return sea;
 }
 function rect(c,x,y,w,h,col,scale){
  const size=c.canvas.width/scale;
  if(!col){
   if(w>0&&h>0&&size>0)c.drawImage(water(),x*1200/size,y*1200/size,w*1200/size,h*1200/size,x,y,w,h);
   return;
  }
  c.save();c.translate(x,y);
  if(w<h){c.translate(w,0);c.rotate(Math.PI/2);[w,h]=[h,w]}
  if(col!==1){
   c.fillStyle=({2:'#fffbe7',4:'#58f6dd',5:'#208d81',6:'#5bb6b3',8:'#ff6d62'})[col]||'#ffdb8a';
   c.fillRect(0,0,w,h);
  }else{
   c.fillStyle='#532f22';c.fillRect(0,0,w,h);
   c.fillStyle='#f3be72';c.fillRect(0,h*.1,w,h*.75);
   c.fillStyle='#ffdfa1';c.fillRect(0,h*.13,w,h*.13);
   c.fillStyle='#91532c';
   for(let i=0;i<w;i+=Math.max(4,h*.7))c.fillRect(i,0,1,h);
  }
  c.restore();
 }
 function circle(c,x,y,r,col){
  const outer=[1,2,4,8].includes(col);
  if(outer){
   centre={x,y,r,col};
   c.save();c.translate(x,y);c.scale(r,r);
   const coast=(radius,fill)=>{
    c.beginPath();
    for(let i=0;i<=96;i++){
     const a=tau*i/96,d=radius*(.95+.026*Math.cos(7*a+x)+.022*Math.cos(11*a+y));
     c.lineTo(Math.cos(a)*d,Math.sin(a)*d);
    }
    c.closePath();c.fillStyle=fill;c.fill();
   };
   coast(1,({4:'#93ffdf',8:'#ff7c71',2:'#fff'})[col]||'#399f9e');
   coast(.93,'#82dcbe');coast(.88,'#32625a');coast(.84,'#e5b66c');coast(.78,'#648f55');
   for(let i=0;i<23;i++){
    const a=i*tau/23+x,dx=.69*Math.cos(a),dy=.69*Math.sin(a);
    disc(c,dx,dy,.07+.025*Math.sin(i*23),['#477849','#95b960','#639852'][i%3]);
   }
   c.restore();
  }else{
   const R=centre.r,edge=centre.col===8?'#ff574a':centre.col===4?'#50ffd5':col===5?'#6bffd6':'#efbd74';
   disc(c,x,y+R*.04,R*.66,'#082e39');
   const g=c.createLinearGradient(x,y-R*.6,x,y+R*.6);
   g.addColorStop(0,col===5?'#a6ffde':col===9?'#ffcf73':'#fffbdd');
   g.addColorStop(1,col===5?'#4cc9ad':col===9?'#ffa737':'#edc688');
   disc(c,x,y,R*.61,g,edge,R*.058);
   disc(c,x,y,R*.53,null,'#6444245e',Math.max(.8,R*.018));
   if(col===5){
    disc(c,x+R*.46,y-R*.45,R*.22,'#075e53','#a8ffdf',R*.035);
    c.beginPath();c.moveTo(x+R*.36,y-R*.46);c.lineTo(x+R*.44,y-R*.38);c.lineTo(x+R*.57,y-R*.53);
    c.lineWidth=R*.047;c.strokeStyle='#fff';c.stroke();
   }
  }
 }
 function text(c,x,y,col,size,label){
  c.save();c.font='bold '+Math.round(centre.r*(label.length===1 ? .86 : .66))+'px Georgia,serif';
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=centre.col===8?'#b02a26':'#123944';
  c.fillText(label,x,centre.y+centre.r*.045);c.restore();
 }
 return {rect,circle,text};
})();
