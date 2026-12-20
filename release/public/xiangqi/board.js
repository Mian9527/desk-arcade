'use strict';
(()=>{
  const X=window.Xiangqi, tau=Math.PI*2;
  const script='"STKaiti","KaiTi","Kaiti SC","FangSong","Songti SC","SimSun",serif';
  const red='#9d2114',black='#172f2b';
  const point=i=>[66+(i%9)*96,68+Math.floor(i/9)*96];
  function sheet(w,h,ratio=2){
    const canvas=document.createElement('canvas');
    canvas.width=w*ratio;canvas.height=h*ratio;
    const c=canvas.getContext('2d');c.scale(ratio,ratio);return c;
  }
  function circle(c,x,y,r,color,width=0){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function lines(c,pts,color,w=2){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke();
  }
  function tint(grad,...colors){
    colors.forEach((col,i)=>grad.addColorStop(i/(colors.length-1),col));return grad;
  }
  function wood(c,w,h,seed){
    const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
    for(let i=0;i<h*1.4;i++){
      const y=rand()*h;
      c.lineWidth=.4+rand()*1.8;
      c.strokeStyle=rand()>.55?'#7c350811':'#fff5ca26';
      c.beginPath();c.moveTo(0,y);
      c.bezierCurveTo(w*.38,y+h*.04*Math.sin(y*.06),w*.57,y+h*.019*Math.cos(y*.035),w,y+h*.025*Math.cos(y*.047));
      c.stroke();
    }
  }
  function surface(){
    const c=sheet(900,1000);
    c.fillStyle=tint(c.createLinearGradient(0,0,735,1000),'#ffda98','#ecc083','#e7ae6c','#ffd899','#d49753');
    c.fillRect(0,0,900,1000);wood(c,900,1000,304);
    const line='#653611';
    for(const [pad,color,w] of [[6,'#693619',12],[13,'#ffeda4',2],[19,'#89562c',3],[57,line,3]]){
      c.strokeStyle=color;c.lineWidth=w;c.strokeRect(pad,pad+2,900-2*pad,996-2*pad);
    }
    for(let i=0;i<=9;i++){
      const y=68+i*96;lines(c,[66,y,834,y],line,3);
      if(i===9)continue;
      const x=66+i*96;
      if(!i||i===8)lines(c,[x,68,x,932],line,3);
      else{lines(c,[x,68,x,452],line,3);lines(c,[x,548,x,932],line,3)}
    }
    for(const top of [68,740]){
      lines(c,[354,top,546,top+192],line);lines(c,[546,top,354,top+192],line);
    }
    for(const j of [19,25,64,70,27,29,31,33,35,54,56,58,60,62]){
      const [x,y]=point(j);
      for(const d of [-1,1])for(const e of [-1,1]){
        if(x+d*24<66||x+d*24>834)continue;
        lines(c,[x+8*d,y+23*e,x+8*d,y+8*e,x+23*d,y+8*e],line,3);
      }
    }
    c.fillStyle='#603720';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 54px '+script;
    for(const [i,word] of [...'楚河汉界'].entries())c.fillText(word,[168,278,622,732][i],503);
    for(const sx of [-1,1])for(const sy of [-1,1]){
      c.save();c.translate(sx===1?0:900,sy===1?0:1000);c.scale(sx,sy);
      lines(c,[28,94,28,30,49,30,49,50,36,50,36,38,41,38,41,43],line,3);
      lines(c,[36,58,36,78,44,78,44,59],line,3);c.restore();
    }
    return c.canvas;
  }
  const sprites=new Map();
  function disc(p){
    if(sprites.has(p))return sprites.get(p);
    const c=sheet(120,120,3),ink=p>0?red:black;
    c.translate(60,60);
    c.shadowBlur=16;c.shadowOffsetX=5;c.shadowOffsetY=15;c.shadowColor='#4a210f95';
    circle(c,0,3,42,'#492509');c.shadowColor='transparent';
    const edge=tint(c.createLinearGradient(-42,0,42,0),'#73380d','#db8937','#ffcb75','#bc6a24','#92450f','#62300d');
    for(let i=4;i>=-3;i--)circle(c,0,i,42,edge);
    c.translate(0,-4);
    circle(c,0,0,41,tint(c.createLinearGradient(-24,-38,20,36),'#fff8ca','#ffdf90','#985017'));
    circle(c,0,0,39,tint(c.createRadialGradient(-11,-19,2,0,0,47),'#fff2bd','#ffda88','#dc8c32'));
    c.save();c.beginPath();c.arc(0,0,38,0,tau);c.clip();c.translate(-40,-40);wood(c,80,80,491+Math.abs(p));c.restore();
    circle(c,0,.9,36,'#fff3c3',2.7);circle(c,0,0,36,ink,2.3);
    circle(c,0,0,32.5,ink,1);
    c.font='bold 49px '+script;c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#fff1b1';c.fillText(X.name(p),0,4,53);
    c.fillStyle=ink;c.fillText(X.name(p),0,2,53);
    c.lineWidth=.65;c.strokeStyle=p>0?'#72180c':'#131a16';c.strokeText(X.name(p),0,1.5,53);
    sprites.set(p,c.canvas);return c.canvas;
  }
  const tile=surface();
  function piece(c,p,x,y,k=1){c.drawImage(disc(p),x-60*k,y-60*k,120*k,120*k)}
  function hero(){
    const canvas=document.querySelector('#hero'),c=canvas.getContext('2d');
    c.scale(2,2);
    c.translate(425,355);c.rotate(-.19);c.scale(1,.7);c.translate(-425,-355);
    c.save();c.beginPath();c.roundRect(67,103,712,570,24);c.clip();
    c.fillStyle=tint(c.createLinearGradient(70,150,770,740),'#482011','#ab612e','#4c2c18','#613418');
    c.fillRect(55,100,744,600);
    c.drawImage(tile,267,195,366,278,67,103,712,540);
    c.strokeStyle='#6d3b1b';c.lineWidth=4;c.strokeRect(80,116,686,512);
    c.restore();
    piece(c,-1,423,229,2.05);piece(c,4,236,416,2.15);piece(c,-6,610,229,1.95);piece(c,5,610,603,2.38);
  }
  let raf;
  function render(canvas,view){
    cancelAnimationFrame(raf);
    if(!view.animate||!view.last||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      draw(canvas,view,1);return;
    }
    const start=performance.now();
    function tick(now){
      const t=Math.min(1,Math.max(0,(now-start)/155));
      draw(canvas,view,t);
      if(t<1)raf=requestAnimationFrame(tick);
    }
    tick(start);
  }
  function draw(canvas,view,t){
    const {board,flip,selected,targets,threats,cursor,last,check,turn}=view;
    const c=canvas.getContext('2d'),pos=i=>point(flip?89-i:i);
    c.setTransform(2,0,0,2,0,0);
    c.drawImage(tile,0,0,900,1000);
    c.textAlign='center';c.textBaseline='middle';c.font='bold 24px '+script;
    for(let i=0;i<9;i++){
      const x=66+i*96;
      c.fillStyle=flip?red:black;c.fillText(flip?'九八七六五四三二一'[i]:String(i+1),x,40);
      c.fillStyle=flip?black:red;c.fillText(flip?String(9-i):'九八七六五四三二一'[i],x,962);
    }
    if(last){
      const a=pos(X.from(last)),b=pos(X.to(last));
      c.setLineDash([9,8]);lines(c,[...a,...b],'#20594cc0',6);c.setLineDash([]);
      circle(c,...a,14,'#1c5b4b',5);circle(c,...a,5,'#1c5b4b');
    }
    for(let i=0;i<90;i++){
      const [x,y]=pos(i),p=board[i];
      if(!p||t<1&&i===X.to(last))continue;
      if(check&&p===turn)circle(c,x,y,47,'#c22312');
      else if(last&&X.to(last)===i)circle(c,x,y,46,'#287b61');
      if(selected===i){circle(c,x,y,47,'#11604f');piece(c,p,x,y-5,1.04)}
      else piece(c,p,x,y);
      if(threats.has(i)){
        circle(c,x+31,y-30,13,'#a22514');c.fillStyle='#fff8d6';c.font='bold 22px sans-serif';c.fillText('!',x+31,y-29);
      }
    }
    if(t<1){
      const [u,v]=pos(X.from(last)),[x,y]=pos(X.to(last));
      const p=board[X.to(last)], f=1-(1-t)**3;
      if(view.captured&&f<.85)piece(c,view.captured,x,y,1-f*.15);
      const lift=Math.sin(f*Math.PI);
      piece(c,p,u+(x-u)*f,v+(y-v)*f-lift*(Math.abs(p)===4?46:13),1+.07*lift);
    }
    for(const i of targets){
      const [x,y]=pos(i);
      if(board[i]){
        for(const a of [-1,1])for(const b of [-1,1])
          lines(c,[x+20*a,y+43*b,x+43*a,y+43*b,x+43*a,y+20*b],'#b32a15',7);
      }else{
        circle(c,x,y,17,'#fff8cd');circle(c,x,y,14,'#12624f');circle(c,x-3,y-3,5,'#77b79a');
      }
    }
    if(cursor>=0){
      const [x,y]=pos(cursor);
      c.strokeStyle='#125888';c.lineWidth=4;c.strokeRect(x-45,y-45,90,90);
    }
  }
  window.XiangqiBoard={render,hero};
})();
