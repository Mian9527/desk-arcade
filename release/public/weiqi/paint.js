'use strict';
window.WeiqiPaint = (() => {
  const size=1200, face=document.createElement('canvas');
  face.width=face.height=size;
  let lastN;
  const gap=n=>size/(n+1);
  function random(seed) {
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function gradient(g,...colors) {
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function oval(ctx,x,y,rx,ry,fill,stroke,width) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    if (fill) {ctx.fillStyle=fill;ctx.fill();}
    if (stroke) {ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function stroke(ctx,color,w,...pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2) ctx.lineTo(pts[i],pts[i+1]);
    ctx.strokeStyle=color;
    ctx.lineWidth=w;
    ctx.stroke();
  }
  function stone(ctx,x,y,r,color) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(r,r);
    const black=color===1;
    const g=ctx.createRadialGradient(-.36,-.51,.03,-.12,-.09,1.16);
    const paint=black ? gradient(g,'#828d90','#38434a','#172024','#070a0e','#020407','#18191c') :
      gradient(g,'#ffffff','#fffef6','#f5f4ec','#e3e1d5','#c8c0af','#898274');
    oval(ctx,.085,.16,1.05,1.02,'#481f0945');
    oval(ctx,.055,.105,1,.99,'#33170385');
    oval(ctx,0,0,1,1,paint,black?'#18130d':'#b3a385',.018);
    ctx.rotate(-.37);
    oval(ctx,-.12,-.66,.29,.106,black?'#e5f7ff59':'#ffffffc9');
    ctx.beginPath();
    ctx.arc(0,0,.924,3.68,4.97);
    ctx.strokeStyle=black?'#ecffff42':'#ffffffc9';
    ctx.lineWidth=.025;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0,0,.93,.98,2.07);
    ctx.strokeStyle=black?'#e6b37a29':'#fdfcef77';
    ctx.stroke();
    ctx.restore();
  }
  function bowl(canvas,color) {
    const c=canvas.getContext('2d'),rng=random(color*1187);
    c.translate(140,91);
    oval(c,5,72,115,42,'#0114118f');
    oval(c,0,22,122,86,gradient(c.createRadialGradient(-68,-6,6,0,10,132),'#ecad5b','#a7542c','#6f3117','#30160e','#160d09'));
    for(let i=0;i<20;i++) {
      c.beginPath();
      c.ellipse(0,i*1.9,118,68,0,.27,2.82);
      c.strokeStyle=i%2?'#ffce8628':'#14070247';
      c.lineWidth=rng()*2;
      c.stroke();
    }
    const rim=gradient(c.createLinearGradient(-100,-60,100,74),'#62321c','#d78d4b','#f6c16c','#883f20','#311307');
    oval(c,0,0,124,75,rim,'#ebbc78',1.8);
    oval(c,0,0,109,63,'#27140b','#5d2a18',5);
    c.save();
    c.clip();
    for(let y=-3;y<=2;y++) for(let x=-3;x<=3;x++) {
      c.save();
      c.translate(x*35+rng()*12-6,y*20+rng()*7-4);
      c.rotate(rng()*.9-.45);
      c.scale(1,.81);
      stone(c,0,0,20,color);
      c.restore();
    }
    c.restore();
  }
  function timber(n) {
    const c=face.getContext('2d'),rng=random(386),d=gap(n);
    c.fillStyle=gradient(c.createLinearGradient(0,0,1120,1600),'#efb85e','#f8ce7e','#efbe6a','#df9a42');
    c.fillRect(0,0,size,size);
    // Straight grain interrupted by fine curved growth lines.
    for(let k=0;k<965;k++) {
      const x=rng()*size;
      c.beginPath();
      for(let i=-1;i<33;i++) {
        const y=i*39;
        c.lineTo(x+5*Math.sin(x*.011+y*.004)+11*Math.sin(x*.021+y*.002)+rng()*1.5,y);
      }
      c.lineWidth=.65+rng()*2.3;
      c.strokeStyle=k%2?'#b1651919':'#fff0ad33';
      c.stroke();
    }
    c.strokeStyle='#ad5e20';
    c.lineWidth=14;
    c.strokeRect(0,0,size,size);
    c.strokeStyle='#ffdf94';
    c.lineWidth=6;
    c.strokeRect(9,9,size-18,size-18);
    const stars=n===19?[3,9,15]:[2,(n-1)/2,n-3];
    c.fillStyle='#513318';
    c.textAlign='center';
    c.textBaseline='middle';
    c.font='600 '+Math.min(30,d*.44)+'px Georgia,serif';
    for(let i=0;i<n;i++) {
      const u=(i+1)*d,w=i===0||i===n-1?3.5:2;
      stroke(c,'#532d11',w,u,d,u,size-d);
      stroke(c,'#532d11',w,d,u,size-d,u);
      for(const a of [.49*d,size-.49*d]) {
        c.fillText('ABCDEFGHJKLMNOPQRST'[i],u,a+2);
        c.fillText(n-i,a,u+2);
      }
    }
    for(const x of stars) for(const y of stars) {
      if (n!==19 && (x===(n-1)/2)!==(y===(n-1)/2)) continue;
      oval(c,(x+1)*d,(y+1)*d,Math.max(6,d*.083),Math.max(6,d*.083),'#40210b');
    }
    lastN=n;
  }
  function point(canvas,n,e) {
    const rect=canvas.getBoundingClientRect();
    const x=Math.round((e.clientX-rect.left)*(n+1)/rect.width)-1;
    const y=Math.round((e.clientY-rect.top)*(n+1)/rect.height)-1;
    return x>=0&&y>=0&&x<n&&y<n ? x+y*n : -1;
  }
  function draw(canvas,g,view) {
    const ctx=canvas.getContext('2d'),{n}=g,d=gap(n);
    if (n!==lastN) timber(n);
    ctx.drawImage(face,0,0);
    const b=g.frames[view.frame], last=g.moves[view.frame-1],t=d*.055;
    for(let p=0;p<n*n;p++) {
      const x=(p%n+1)*d,y=(Math.floor(p/n)+1)*d;
      const ring=(r,c)=>oval(ctx,x,y,d*r,d*r,null,c,t);
      if (b[p]) {
        ctx.globalAlpha=view.map && g.dead.has(p) ? .48 : 1;
        stone(ctx,x,y,d*.464,b[p]);
        ctx.globalAlpha=1;
        if (!view.map && last===p) ring(.155,b[p]===1?'#ffcf76':'#bf462b');
        if (view.target?.includes(p)) ring(.26,'#ef7145');
        if (view.block?.stones.includes(p)) ring(.335,'#4ebfa9');
      }
      if (view.map) {
        if (g.dead.has(p)) {
          const a=d*.23;
          stroke(ctx,'#9e2e13',t,x-a,y-a,x+a,y+a);
          stroke(ctx,'#9e2e13',t,x-a,y+a,x+a,y-a);
        } else if (view.map[p]) {
          ctx.fillStyle=view.map[p]===1?'#172223':'#fffbed';
          ctx.fillRect(x-d*.18,y-d*.18,d*.36,d*.36);
        }
      }
      if (view.block?.air.has(p)) oval(ctx,x,y,d*.13,d*.13,'#006756','#fff6cb',t*.5);
      if (view.ripple) {
        const {p:placed,caught,fraction}=view.ripple;
        ctx.globalAlpha=(1-fraction)**2;
        if (placed===p) ring(.44+fraction*.43,'#fffcbe');
        if (caught.includes(p)) ring(.4-fraction*.32,'#bc3920');
        ctx.globalAlpha=1;
      }
      if (view.hint===p) {
        ring(.35,'#fff5c0');
        ring(.29,'#006452');
      }
      if (view.cursor===p) {
        if (!b[p] && view.canPlay) {
          ctx.globalAlpha=.51;
          stone(ctx,x,y,d*.445,g.turn);
          ctx.globalAlpha=1;
        }
        for(const a of [-1,1]) for(const h of [-1,1]) {
          stroke(ctx,'#a53313',t,x+a*d*.23,y+h*d*.43,x+a*d*.43,y+h*d*.43,x+a*d*.43,y+h*d*.23);
        }
      }
    }
  }
  return {draw,bowl,point};
})();
