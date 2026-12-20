'use strict';
window.BoxingRing=(()=>{
  const ink='#130f25',white='#fff3cb',gold='#ffd563',aqua='#47f7eb',red='#ff594d';
  const skins=[
    ['#f39358','#984239','#ffcc83','#22203d','#1883b9',aqua,'#105373'],
    ['#f3ac71','#b05440','#ffe1a2','#292238','#ec394c','#ff9676','#9d203d'],
    ['#b96641','#793439','#ffad67','#402640','#d04a1b','#ffb239','#963123'],
    ['#e68a56','#9d3f35','#ffd797','#6d243a','#a049cd','#f69aff','#642a9b'],
    ['#925045','#562733','#de8051','#22182c','#d19124','#fff392','#ae4726'],
    ['#f59055','#a84138','#ffc17f','#ffdf9d','#499c4d','#c5ff4c','#136253'],
    ['#ca7253','#803147','#ffb573','#1f1633','#e02e72','#ff8ab8','#822069']
  ];
  let c,back;
  function poly(fill,pts,width=0,edge=ink){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(width){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
  }
  const line=(color,w,...p)=>poly(null,p,w,color);
  function oval(x,y,w,h,color,border=0){
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
    if(border){c.strokeStyle=ink;c.lineWidth=border;c.stroke()}
  }
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function grad(y,end,...colors){
    let g=c.createLinearGradient(0,y,0,end);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(x-r,y-r,2*r,2*r,g);
  }
  function star(x,y,r,col){
    const p=[];
    for(let i=0;i<10;i++){
      const k=i%2?r*.43:r;
      p.push(x+Math.sin(i*Math.PI/5)*k,y-Math.cos(i*Math.PI/5)*k);
    }
    poly(col,p);
  }
  function background(){
    back=document.createElement('canvas');back.width=2200;back.height=1060;
    c=back.getContext('2d');c.scale(2,2);
    let seed=76;
    const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
    rect(0,0,1100,530,grad(0,330,'#080d25','#36265c','#db5167'));
    glow(550,184,285,'#f4615555');
    for(let x=0;x<1100;){
      let w=23+Math.floor(rand()*51),h=60+rand()*138;
      rect(x,260-h,w,h,'#1c1a40');
      rect(x+12,248-h,w*.36,15,'#1c1a40');
      if(rand()<.42)rect(x+16,199-h,2,60,'#1c1a40');
      for(let y=270-h;y<230;y+=10)for(let j=x+4;j<x+w-5;j+=8)
        if(rand()<.32)rect(j,y,4,5,rand()<.5?'#ed806b':'#675282');
      x+=w+4;
    }
    for(const side of [0,1]){
      c.save();
      if(side){c.translate(1100,0);c.scale(-1,1)}
      let hue=side?'#ff714c':'#45e6ff';
      poly('#0f112b',[0,0,445,0,445,19,0,99]);
      for(let i=0;i<12;i++)line('#44355b',3,i*38,92-i*7,i*38+17,5,i*38+38,85-i*7);
      line(hue,3,0,100,445,20);
      for(let x=64;x<450;x+=135){
        c.save();c.translate(x,80-x*.18);
        poly(grad(0,292,hue+'44',hue+'00'),[-20,1,22,0,380,293,71,293]);
        glow(0,0,91,hue+'bb');
        for(let j=-2;j<3;j++)oval(j*11,-j*2,4.4,5,white);
        c.restore();
      }
      c.restore();
    }
    for(let i=0;i<4;i++){
      const y=227+i*35;
      rect(0,y,1100,40,'#161532');
      for(let x=-5;x<1110;x+=13+rand()*13){
        const h=y-rand()*21,col=['#322955','#221d42','#14162f','#181934'][i];
        if(rand()<.24)line(col,6,x,h+21,x-12,h+4,x-16,h-12);
        oval(x,h,7,9,col);oval(x,h+24,15,18,col);
        if(rand()<.45)rect(x-6,h-8,9,2,i>1?'#524472':'#87618d');
        if(rand()<.1)line(rand()<.55?'#ed736c':'#49c8ec',3,x+8,h-10,x+11,h-22);
      }
      if(i===1)rect(0,y+8,1100,5,'#cd4968');
    }
    c.save();c.translate(550,125);
    for(let i=0;i<2;i++){
      for(let j=0;j<4;j++)poly('#e68957',[38,-23+j*12,145-j*18,-23+j*12,133-j*18,-17+j*12,38,-17+j*12]);
      c.scale(-1,1);
    }
    poly('#211537',[0,-55,58,-24,48,30,0,60,-48,30,-58,-24],5,gold);
    star(0,-32,10,gold);
    c.textAlign='center';c.fillStyle=white;c.font='italic 900 61px Arial';c.fillText('12',-3,25);
    c.restore();
    rect(0,347,1100,183,grad(347,530,'#2a4062','#6c83a1','#343f65'));
    for(let x=-200;x<=1300;x+=120)line('#071a3825',2,550+(x-550)*.6,347,x,530);
    for(let j of [366,393,435,500])rect(0,j,1100,2,'#1f30552e');
    c.save();c.translate(550,440);c.scale(1,.26);
    for(let radius of [272,257,199]){
      c.strokeStyle='#cad9e368';c.lineWidth=radius===257?3:10;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
    }
    star(0,0,178,'#c7d8df44');c.restore();
    for(let x of [36,1064]){
      rect(x-15,156,30,208,ink);
      rect(x-11,159,22,202,x===36?'#126895':'#99234a');
      rect(x-6,159,4,202,'#fff5');
      for(let y=188;y<340;y+=65){
        rect(x-23,y-12,46,38,ink);rect(x-19,y-9,38,31,x===36?'#349bb4':'#cc4047');
        star(x,y+7,9,white);
      }
    }
    for(let i=0;i<3;i++){
      let y=194+i*64;
      for(let [dy,width,color] of [[4,13,'#10132bd6'],[0,9,['#ea354a','#ebdab1','#278ebb'][i]],[-3,2,'#fff9']]){
        line(color,width,-10,y+dy-7,36,y+dy,550,y+dy+12,1064,y+dy,1110,y+dy-7);
      }
    }
    rect(0,510,1100,20,'#141631');rect(0,510,1100,5,'#382843');
    for(let j=0;j<1100;j+=29)rect(j,518,18,4,j<550?'#3ecadb':'#ff535b');
  }
  function segment(x,y,x2,y2,w,v,color,shade,high){
    c.save();c.translate(x,y);
    const len=Math.hypot(x2-x,y2-y);
    c.rotate(Math.atan2(y2-y,x2-x));
    poly(color,[-w*.55,-w*.58,0,-w,len*.56,-w*.9,len,-v,len+v*.65,0,len,v,len*.38,w,-w*.4,w*.7],4);
    poly(shade,[-w*.48,w*.32,len*.52,w*.46,len,v*.18,len,v,len*.38,w,-w*.35,w*.7]);
    line(high,3,1,-w+3,len*.43,-w*.86+2);c.restore();
  }
  function glove(x,y,angle,kit){
    const [,,,,base,hi,dark]=kit;
    c.save();c.translate(x,y);c.rotate(angle);
    poly(white,[-39,-14,-14,-19,-15,17,-40,13],4);
    line(dark,3,-33,-13,-34,12);line(dark,2,-28,-13,-29,12);
    poly(base,[-24,-16,-9,-26,12,-27,24,-20,28,-6,25,12,11,23,-9,24,-25,14],4);
    poly(dark,[-22,-3,-8,8,15,10,25,-3,23,11,10,21,-8,21,-22,13]);
    poly(hi,[-20,-12,-7,-24,11,-25,21,-18,-4,-16]);
    poly(base,[-19,13,-15,0,-5,-4,6,3,8,13,1,20,-9,21],3);
    line(hi,3,-12,2,-6,0,1,4);
    line(white,2,2,-20,11,-20);c.restore();
  }
  function head(id,k){
    const [skin,shade,light,hair,base,hi]=k;
    poly(skin,[-27,-25,17,-28,27,-15,25,-1,32,11,25,13,23,29,12,34,-9,29,-27,5],4);
    poly(shade,[-23,-16,8,-18,-1,-6,1,16,18,21,23,18,20,28,12,32,-9,27,-24,4]);
    poly(light,[14,-16,24,-11,22,-2,29,10,23,10,19,4,10,10,6,5]);
    oval(-16,4,8,10,skin,2);line(shade,3,-19,3,-15,1,-14,6);
    if(id===2||id===6)poly(hair,[-10,14,5,22,16,18,24,20,22,31,12,38,-7,32]);
    if(id===4){
      poly(light,[-24,-18,-13,-28,11,-27,18,-22,-8,-23]);
      poly(hair,[-18,11,-4,22,8,24,16,19,24,21,22,34,8,40,-10,33]);
    }else if(id===1||id===3){
      for(let i=0;i<6;i++)oval(-24+i*9,-18-Math.sin(i*.64)*12,12,13,hair,2);
      oval(-24,-9,9,10,hair);
      if(id===3){oval(-32,-32,17,19,hair,4);line(hi,4,-26,-15,-15,-26)}
    }else{
      poly(hair,[-26,-2,-36,-18,-28,-18,-39,-35,-16,-31,-19,-44,2,-36,19,-44,16,-36,34,-32,22,-17,2,-18,-9,-10,-9,3,-16,-6],4);
      poly(id===5?'#fff5ce':'#545076',[-28,-31,-11,-26,-13,-35,4,-29,21,-35,6,-24,-14,-22]);
    }
    if(!id||id===5){
      poly(base,[-22,-17,24,-20,26,-13,-23,-9],2);
      line(hi,2,-19,-15,17,-18);
    }
    poly(white,[5,-7,22,-4,17,2,10,1],1.6);oval(16,-3,3,4,ink);
    line(ink,4,3,-10,22,-5);line(ink,2,15,11,21,12);
    line(ink,3,10,18,22,17);
    line(light,2,4,4,10,7);
  }
  function fighter(f,side,id,t,dist){
    const kit=skins[id],[skin,shade,light,hair,base,hi,dark]=kit;
    const a=f.act,swing=a==='jab'||a==='hook',hook=a==='hook';
    const p=swing?Math.min(1,f.age/f.wind):0;
    const extend=swing?Math.max(0,Math.min(1,(f.age-f.wind+6)/6,1-(f.age-f.wind)/12)):0;
    const load=swing?Math.min(1,p*1.7)*(1-extend):0;
    const slip=a==='slip'?Math.min(1,(f.age+2)/5,(29-f.age)/9):0;
    const guard=a==='guard'?1:0,hurt=f.hurt/13;
    const stride=f.stride?Math.sin(t*.31)*12:0;
    const crouch=slip*37+load*(hook?19:6)+guard*10+Math.sin(t*.108+side)*4+Math.abs(stride)*.5;
    const lean=extend*(hook?47:33)-load*19-slip*43-hurt*24-guard*7;
    const hip=308+crouch;
    c.save();c.translate(f.x,0);c.scale(side?-1:1,1);
    oval(0,451,121,17,'#10122a73');
    for(const dir of [1,-1]){
      const x=dir*65+stride*dir-8,y=444-Math.max(0,dir*stride);
      const knee=x*.8+17+crouch*.5;
      segment(dir*18,hip,knee,hip+61,24,17,skin,shade,light);
      segment(knee,hip+60,x,y-22,17,11,skin,shade,light);
      poly(dark,[x-18,y-45,x+9,y-43,x+13,y-17,x+34,y-6,x+35,y+5,x-18,y+5],4);
      poly(white,[x-16,y-41,x+8,y-39,x+9,y-28,x-15,y-30]);
      line(hi,4,x-10,y-19,x+6,y-9,x+20,y-10);line(white,5,x-16,y+1,x+32,y+1);
    }
    c.translate(0,hip);
    function arm(front){
      const punch=front?!hook&&swing:hook;
      const sx=lean+(front?28:-28),sy=-81;
      const end=Math.max(109,Math.min(dist-54,hook?183:240));
      const tx=lean+(front?97:34)-(front?26:2)*guard-(punch?load*(hook?55:20):0);
      const ty=(front?-102:-83)-(front?27:35)*guard+(punch?load*21:0)+(a==='break'?64:0);
      const k=punch?extend:0;
      const x=tx*(1-k)+end*k,y=ty*(1-k)-132*k;
      const ex=(sx+x)/2+(front?4:-22)*(1-k),ey=(sy+y)/2+(front?55:68)*(1-k)+(hook?24:6)*k;
      segment(sx,sy,ex,ey,21,16,skin,shade,light);
      oval(ex,ey,15,14,skin);
      segment(ex,ey,x,y,16,12,skin,shade,light);
      oval(sx,sy,20,19,skin);
      line(light,3,sx-12,sy-10,sx-4,sy-16,sx+7,sy-15);
      if(punch&&load>.25){
        oval(x,y,36+load*9,36+load*9,hook?'#ff783938':'#ffed7030');
        line(hook?red:gold,4,x-19,y-36,x+9,y-40,x+31,y-24);
      }
      if(k>.35){
        for(let j=-1;j<=1;j++)poly(hi,[x-92+j*8,y+19*j+19,x-13,y+19*j,x-13,y+19*j+6]);
      }
      glove(x,y,Math.atan2(y-ey,x-ex),kit);
    }
    arm(true);
    c.save();c.transform(1,0,-lean/100,1,0,0);
    poly(skin,[-32,5,-39,-53,-48,-90,-15,-107,-10,-131,18,-135,30,-100,48,-85,42,-53,26,-30,29,6],4);
    poly(shade,[-31,1,-37,-54,-40,-83,-24,-92,-13,-72,21,-61,39,-65,26,-46,-4,-41,5,-21,23,-11,21,1]);
    poly(light,[-32,-93,-14,-104,-10,-119,-6,-104,20,-89,-8,-93]);
    line(shade,3,13,-82,20,-63,35,-65);line(shade,3,13,-37,24,-37);line(shade,3,12,-24,23,-24);
    c.restore();
    poly(base,[-37,-9,32,-9,58,34,14,43,0,27,-5,43,-59,38],5);
    poly(dark,[-36,1,-5,1,0,27,-8,41,-52,35]);
    poly(white,[-36,-15,30,-15,36,0,-40,0],3);
    line(hi,6,-32,3,-48,34);line(hi,4,32,3,49,32);star(24,19,10,white);
    c.save();c.translate(lean+25-hurt*19,-133+guard*9+load*5);c.rotate(.06+load*.18+guard*.18-hurt*.43);
    head(id,kit);c.restore();
    arm(false);
    c.restore();
  }
  function surface(canvas){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpi=Math.min(2,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){
      canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
    }
    c=canvas.getContext('2d');c.setTransform(dpi,0,0,dpi,0,0);
    c.clearRect(0,0,w,h);c.lineJoin='round';c.lineCap='round';
    return {w,h};
  }
  function portrait(canvas,id,t){
    const size=surface(canvas);if(!size)return;
    const {w,h}=size;
    const z=Math.min(w/314,h/208);
    c.translate(w*.65,h*.31-173*z);c.scale(z,z);
    fighter({act:'idle',x:0,hurt:0,age:0},1,id,t,260);
  }
  function render(canvas,s,fx){
    if(!back)background();
    const size=surface(canvas);if(!size)return;
    const {w,h}=size,[a,b]=s.fighters,d=b.x-a.x;
    const z=Math.min(h/425,w/Math.max(660,d+245));
    const scale=Math.min(h/404,Math.max(w/1100,z));
    const x=w>1100*scale?(w-1100*scale)/2:Math.min(0,Math.max(w-1100*scale,w/2-(a.x+b.x)*scale/2));
    const y=Math.min((h-530*scale)*.55,h-469*scale);
    rect(0,0,w,h,'#0e1227');
    c.translate(x+(s.freeze?Math.sin(performance.now()*.25)*3:0),y);
    c.scale(scale,scale);c.drawImage(back,0,0,1100,530);
    for(let j=0;j<5;j++){
      let x=(j*223+Math.floor(s.tick/20)*127)%1100,y=220+(j*47)%107;
      let l=Math.max(0,1-(s.tick%20)/6);
      if(l>0){glow(x,y,42*l,'#fff9dbcc');line(white,2,x-9*l,y,x+9*l,y);line(white,2,x,y-9*l,x,y+9*l)}
    }
    const order=a.age>=a.wind-5&&a.wind?[1,0]:[0,1];
    for(let i of order)fighter(s.fighters[i],i,i?s.level%6+1:0,s.tick,d);
    for(let e of fx){
      const life=e.age/26;
      c.save();c.translate(e.x,e.y);c.globalAlpha=1-life*life;
      for(let i=0;i<11;i++){
        c.rotate(Math.PI*2/11);
        const l=life*86+6;
        poly(i%2?white:e.color,[l,-4,l+Math.max(0,1-life*2)*(32+i%4*7),0,l,4]);
      }
      c.translate(0,-43-life*47);c.font='italic 1000 34px system-ui';c.textAlign='center';
      c.lineWidth=7;c.strokeStyle=ink;c.strokeText(e.label,0,0);c.fillStyle=e.color;c.fillText(e.label,0,0);c.restore();
    }
  }
  return {render,portrait};
})();
