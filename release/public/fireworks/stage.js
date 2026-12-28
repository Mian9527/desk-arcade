'use strict';
function makeStage(canvas, colors) {
  const g=canvas.getContext('2d');
  const sky=document.createElement('canvas');
  sky.width=1200; sky.height=600;
  const b=sky.getContext('2d');
  let seed=1948;
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  const wash=b.createLinearGradient(0,0,0,600);
  ['#070922','#19215a','#463068','#bc6178','#27224b','#080f2b'].forEach((v,i)=>wash.addColorStop(i/5,v));
  b.fillStyle=wash;b.fillRect(0,0,1200,600);
  function glow(ctx,x,y,r,color){
    const t=ctx.createRadialGradient(x,y,0,x,y,r);
    t.addColorStop(0,color);t.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle=t;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let i=0;i<550;i++){
    b.globalAlpha=random()*.8;b.fillStyle='#dfefff';
    b.fillRect(random()*1200,random()*390,1.7,1.7);
  }
  b.globalAlpha=1;
  glow(b,1050,76,115,'#afcdff44');
  b.fillStyle='#fff0cf';b.beginPath();b.arc(1050,76,24,0,Math.PI*2);b.fill();
  b.fillStyle='#1f2350';b.beginPath();b.arc(1041,69,24,0,Math.PI*2);b.fill();
  for(let layer=0;layer<3;layer++){
    for(let x=0;x<1200;){
      const w=10+random()*38,h=14+random()*(80-layer*20)*(1+Math.cos(x/190)*.5);
      b.fillStyle=['#432859','#241d49','#0e1633'][layer];b.fillRect(x,478-h,w,480-(478-h));
      for(let dx=4;dx<w-3;dx+=6)for(let dy=6;dy<h;dy+=9){
        if(random()>.36)continue;
        b.fillStyle=random()<.5?'#f89f7390':'#9ccfff80';b.fillRect(x+dx,478-h+dy,3,4);
      }
      x+=w+random()*6;
    }
  }
  // Suspension bridge and strings of amber lamps.
  b.fillStyle='#070e28';b.fillRect(0,448,1200,8);
  for(const x of [240,960])b.fillRect(x-5,355,10,125);
  for(let x=0;x<1200;x+=8){
    const y=364+74*(1-Math.pow((x-600)/360,2));
    const top=x<240||x>960?363+Math.abs(x<240?x-240:x-960)*.32:y;
    b.fillStyle='#100f29';b.fillRect(x,top,1,448-top);b.fillRect(x,top,8,2);
    b.fillStyle='#ffcb86';b.fillRect(x,top,2,2);
  }
  for(let i=0;i<95;i++){
    const x=random()*1200;
    glow(b,x,475,12,'#ff854399');b.fillStyle='#ffeea1';b.fillRect(x,473,4,3);
  }
  // Evaluate every trail analytically so reverse scrubbing never needs frame history.
  function flower(s,t){
    const x=150+s.x*225,y=318-s.h*85,col=colors[s.c],dt=t-Fireworks.bloom(s);
    if(t<s.at||dt>=21)return;
    if(dt<0){
      const p=(t-s.at)/Fireworks.flight(s.h);
      for(let j=0;j<38;j++){
        const u=Math.max(0,p-j*.009),a=467-(467-y)*u*(1.45-.45*u);
        g.globalAlpha=1-j/38;g.fillStyle=j<4?'#fff5ce':col;
        g.fillRect(x-2+Math.sin(j*9)*j*.13,a,4,5);
      }
      g.globalAlpha=1;return;
    }
    const age=dt/21;
    g.globalAlpha=1-age;glow(g,x,y,125,col+'30');glow(g,x,y,54,col+'dd');
    g.globalAlpha=Math.pow(1-age,.65);
    const point=(a,r,u)=>{
      const scale=(1-Math.exp(-5*u))*r;
      return [x+Math.cos(a)*scale,y+Math.sin(a)*scale+u*u*[154,40,65,42][s.f]];
    };
    for(let j=0;j<148;j++){
      const a=j*2.39996-Math.PI/2;
      const jitter=Math.sin(j*13.89)*.5+.5;
      const radius=[70+56*jitter,105+5*jitter,75+37*Math.cos(a*6)+7*jitter,85-37*Math.sin(a*5)+4*jitter][s.f];
      const [px,py]=point(a,radius,age);
      g.strokeStyle=col;g.lineWidth=1.8;
      g.beginPath();g.moveTo(px,py);
      for(let k=1;k<=5;k++)g.lineTo(...point(a,radius,Math.max(0,age-k*(s.f===0?.045:.009))));
      g.stroke();
      g.fillStyle=j%3?col:'#fffbe9';
      g.fillRect(px-1,py-1,2+2*jitter,2+2*jitter);
      if(j%5===0)glow(g,px,py,10,col+'99');
    }
    g.globalAlpha=1;
  }
  return (shots,t,index)=>{
    g.drawImage(sky,0,0);
    g.globalCompositeOperation='lighter';
    for(const s of shots)flower(s,t);
    g.globalCompositeOperation='source-over';
    g.globalAlpha=.55;
    for(let j=0;j<120;j+=2){
      const offset=Math.sin(j*8+t*.18)*(2+j*.08)+Math.sin(j*.9-t*.12)*6;
      g.drawImage(canvas,0,478-j*3,1200,2,offset,480+j,1200,2);
    }
    g.globalAlpha=1;
    if(index>=0){
      const s=shots[index],x=150+s.x*225,y=318-s.h*85;
      g.strokeStyle='#fff5dc';g.lineWidth=2;g.setLineDash([6,8]);
      g.beginPath();g.moveTo(x,460);g.lineTo(x,y+24);g.stroke();
      g.setLineDash([]);g.beginPath();g.arc(x,y,23,0,Math.PI*2);g.stroke();
      g.font='bold 24px system-ui';g.textAlign='center';g.fillStyle='#ffffff';g.fillText(index+1,x,y+8);
    }
  };
}
