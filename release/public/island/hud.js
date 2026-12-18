const FAMILY='"Microsoft YaHei UI","PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif';
const font=(size,weight)=>weight+' '+size+'px '+FAMILY;
const paint=new Map();
function color(rgb,a){
  const key=rgb*1024+Math.round(a*1000);
  if(paint.has(key))return paint.get(key);
  const value='rgba('+(rgb>>16&255)+','+(rgb>>8&255)+','+(rgb&255)+','+a+')';
  if(paint.size<1024)paint.set(key,value);
  return value;
}
export function surface(canvas,memory,album,wordmark){
  const ctx=canvas.getContext('2d');
  const measureCache=new Map();
  function str(ptr,len){return String.fromCodePoint(...new Uint32Array(memory(),ptr,len));}
  function path(x,y,w,h,r){
    ctx.beginPath();
    if(r>0)ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2));
    else ctx.rect(x,y,w,h);
  }
  function type(text,x,y,w,h,size,weight,align,multi){
    ctx.font=font(size,weight);
    ctx.textAlign=align<0?'left':align>0?'right':'center';
    const tx=x+(align<0?0:align>0?w:w*.5);
    const line=size*1.42;
    if(!multi||ctx.measureText(text).width<=w){
      ctx.fillText(text,tx,y+h*.5+size*.028,w);return;
    }
    const lines=[];let part='';
    for(const ch of text){
      if(ch==='\n'||(part&&ctx.measureText(part+ch).width>w&&!/[。！？，、）”]/u.test(ch))){
        lines.push(part);part='';
      }
      if(ch!=='\n')part+=ch;
    }
    if(part)lines.push(part);
    const step=Math.min(line,(h+1)/Math.max(1,lines.length));
    let pos=y+h*.5-(lines.length-1)*step*.5+size*.028;
    for(const s of lines){ctx.fillText(s,tx,pos,w);pos+=step;}
  }
  return function hud(op,x,y,w,h,a,b,c,d,e,f,g,j){
    switch(op){
    case 0:
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.setTransform(x,0,0,x,0,0);ctx.lineJoin=ctx.lineCap='round';
      ctx.textBaseline='middle';ctx.imageSmoothingQuality='high';
      break;
    case 1:
      canvas.classList.toggle('hot',!!x);
      break;
    case 2:
      ctx.fillStyle=color(a,b);
      if(c>0){path(x,y,w,h,c);ctx.fill();}else ctx.fillRect(x,y,w,h);break;
    case 3:
      ctx.strokeStyle=color(a,b);ctx.lineWidth=d;path(x,y,w,h,c);ctx.stroke();break;
    case 4:
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(w,h);ctx.strokeStyle=color(a,b);ctx.lineWidth=c;ctx.stroke();break;
    case 5:case 6:case 7:
      ctx.beginPath();ctx.ellipse(x,y,w,h,0,op===7?d:0,op===7?e:Math.PI*2,op===7&&e<d);
      if(op===5){ctx.fillStyle=color(a,b);ctx.fill();}
      else {ctx.strokeStyle=color(a,b);ctx.lineWidth=c;ctx.stroke();}
      break;
    case 8:{
      const pts=new Float32Array(memory(),x,y*2);
      ctx.beginPath();
      for(let k=0;k<pts.length;k+=2)ctx.lineTo(pts[k],pts[k+1]);
      ctx.closePath();ctx.fillStyle=color(a,b);ctx.fill();break;
    }
    case 9:{
      const grad=ctx.createLinearGradient(x,y,e?x:x+w,e?y+h:y);
      grad.addColorStop(0,color(a,b));grad.addColorStop(1,color(c,d));
      ctx.fillStyle=grad;path(x,y,w,h,f);ctx.fill();break;
    }
    case 10:
      ctx.fillStyle=color(a,b);type(str(c,d),x,y,w,h,e,f,g,j);break;
    case 11:
      ctx.globalAlpha=b;ctx.drawImage(album,(a%4)*376,Math.floor(a/4)*244,376,244,x,y,w,h);
      ctx.globalAlpha=1;break;
    case 13:
      if(wordmark?.naturalWidth)ctx.drawImage(wordmark,x,y,w,h);
      else {ctx.fillStyle='#ffdd87';type('摸鱼小岛',x,y,w,h,34,800,0,false)}
      break;
    case 12:{
      const caption=str(x,y),key=w+'_'+h+'_'+caption;
      if(measureCache.has(key))return measureCache.get(key);
      ctx.font=font(w,h);
      const n=ctx.measureText(caption).width;
      if(measureCache.size<1800)measureCache.set(key,n);
      return n;
    }
    }
    return 0;
  };
}
