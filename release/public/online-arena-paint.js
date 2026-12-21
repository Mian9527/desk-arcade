'use strict';
const ArenaPaint=(()=>{
  const colors=['#67f9b7','#ff966b','#6edaff','#ffe575','#cf9aff','#fe80bb','#bde961','#ffeff9'];
  const images={};
  function image(file){
    if(!images[file]){
      const img=new Image();img.src=file;images[file]=img;
    }
    return images[file];
  }
  function draw(canvas,s,me,kind){
    const c=canvas.getContext('2d');
    const circle=(x,y,r,color,outline=false)=>{
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);
      if(outline){c.strokeStyle=color;c.lineWidth=3;c.stroke()}
      else{c.fillStyle=color;c.fill()}
    };
    function text(label,x,y,size=18,color='#fff'){
      c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';
      c.strokeStyle='#041520';c.lineWidth=4;c.strokeText(label,x,y);c.fillStyle=color;c.fillText(label,x,y);
    }
    function bar(x,y,w,v,color){
      c.fillStyle='#081624';c.fillRect(x-w/2-2,y-2,w+4,9);
      c.fillStyle=color;c.fillRect(x-w/2,y,w*v,5);
    }
    const bg=c.createRadialGradient(500,320,80,500,320,590);
    bg.addColorStop(0,'#153942');bg.addColorStop(1,'#061324');c.fillStyle=bg;c.fillRect(0,0,1000,600);
    if(kind==='snake'){
      const pos=id=>[(id%s.w+.5)*25,(Math.floor(id/s.w)+.5)*25];
      c.fillStyle='#78c6db30';
      for(let x=25;x<1000;x+=25)for(let y=25;y<600;y+=25)c.fillRect(x-1,y-1,2,2);
      c.strokeStyle=s.wrap?'#48d8cd':'#ff6262';c.lineWidth=5;
      if(s.wrap)c.setLineDash([17,7]);
      c.strokeRect(1,1,998,598);c.setLineDash([]);
      for(const id of s.food){
        const [x,y]=pos(id);
        circle(x,y,12,'#ffb04133');circle(x,y,8,'#ff713c');circle(x-2,y-3,3,'#ffe1a1');
        c.fillStyle='#a5dc65';c.fillRect(x+1,y-11,6,4);
      }
      s.snakes.forEach((p,i)=>{
        if(!p.alive)return;
        const color=colors[i];
        for(let k=p.body.length-1;k>=0;k--){
          const [x,y]=pos(p.body[k]);
          c.fillStyle=color;c.globalAlpha=k?1-.5*k/p.body.length:1;
          c.beginPath();c.roundRect(x-11,y-11,22,22,k?6:9);c.fill();c.globalAlpha=1;
          if(k)continue;
          if(i===me)circle(x,y,15,'white',true);
          c.save();c.translate(x,y);c.rotate([Math.PI,0,-Math.PI/2,Math.PI/2][p.dir]);
          for(const h of [-5,5]){circle(4,h,4,'#fff');circle(6,h,2.5,'#041626')}
          c.restore();
          text(i===me?'我':String(i+1),x,y<36?y+26:y-25,17,color);
        }
      });
      if(!s.snakes[me].alive)text(s.mode==='points'?'复活倒计时 '+Math.max(0,Math.ceil((s.snakes[me].respawn-s.ticks)/60)):'已淘汰 · 观战中',500,35,20);
      if(s.ticks<0)text('准备  '+Math.ceil(-s.ticks/60),500,300,42);
      return;
    }
    const room=image('art/rooms'+(1+Math.floor((s.floor-1)/4))+'.jpg');
    if(room.naturalWidth){
      const w=room.naturalWidth/2,h=room.naturalHeight/2,id=(s.floor-1)%4;
      c.drawImage(room,(id%2)*w,Math.floor(id/2)*h,w,h,0,0,1000,600);
      c.fillStyle='#00121c57';c.fillRect(0,0,1000,600);
    }
    function sprite(id,x,y,size){
      const [file,k,cols]=VaultData.atlas(id);
      const img=image(id?'art/'+file+'.webp':'/art/dahuang.webp'),unit=img.naturalWidth/cols;
      if(unit)c.drawImage(img,(k%cols)*unit,Math.floor(k/cols)*unit,unit,unit,x-size/2,y-size/2,size,size);
      else circle(x,y,size*.35,id?'#fa695c':'#fdd76d');
    }
    for(const m of s.foes){
      circle(m.x,m.y+m.r*.6,m.r,'#28091766');
      sprite(VaultData.foes[m.kind][1],m.x,m.y,m.r*2.7);
      bar(m.x,m.y-m.r-6,m.r*2,m.hp/m.max,'#ff665c');
      if(m.boss)text(VaultData.foes[m.kind][0],m.x,m.y+57,19,'#ffda83');
    }
    const roles=['战士','射手','法师','牧师'],skills=['震地护甲','急速连射','全屏雷击','全队治疗'];
    s.team.forEach((p,i)=>{
      const color=colors[i];
      circle(p.x,p.y,26,color,true);
      if(p.safe)circle(p.x,p.y,31,'#d9ffff88',true);
      if(p.hp){
        sprite(0,p.x,p.y,52);
        const gear=image('art/weapons.webp'),u=gear.naturalWidth/4,k=[0,3,6,7][p.role];
        if(u)c.drawImage(gear,(k%4)*u,Math.floor(k/4)*u,u,u,p.x+9,p.y-4,26,26);
      }
      else{circle(p.x,p.y,73,'#83ffe432');text('✚',p.x,p.y,30,'#99ffda')}
      bar(p.x,p.y-30,54,p.hp?p.hp/[160,100,90,110][p.role]:p.rescue/120,color);
      text((me===i?'我':i+1)+' · '+(p.hp?roles[p.role]:'救援'),p.x,p.y<55?p.y+42:p.y-43,16,color);
    });
    for(const e of s.effects){
      if(e.r)circle(e.x,e.y,e.r*(25-e.life)/24,colors[e.role],true);
      else{c.beginPath();c.moveTo(e.x,e.y);c.lineTo(e.tx,e.ty);c.lineWidth=4;c.strokeStyle=colors[e.role];c.stroke()}
    }
    for(const b of s.shots){circle(b.x,b.y,9,'#ff3046');circle(b.x,b.y,5,'#ffe1ac')}
    const p=s.team[me],cd=v=>v?Math.ceil(v/60)+'s':'就绪';
    if(s.ticks<0){
      text('J 切换职业 · '+Math.ceil(-s.ticks/60),500,120,32);
      text(roles[p.role]+'  /  '+skills[p.role],500,167,24,colors[me]);
    }else if(s.rest)text('楼层肃清 · 生命 +24',500,125,29,'#bdffb7');
    text(p.hp?'J '+skills[p.role]+' '+cd(p.cd)+'     K 冲刺 '+cd(p.dash):'等待队友靠近救援',500,579,18);
  }
  return draw;
})();
