'use strict';
(() => {
  const canvas = document.querySelector('#board');
  const ctx = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const size = 1000, pad = 79, scale = 1.5;
  canvas.width = canvas.height = base.width = base.height = size * scale;
  ctx.scale(scale,scale);
  const gap = n => (size-2*pad)/(n-1);
  const xy = (p,n) => [pad+(p%n)*gap(n),pad+Math.floor(p/n)*gap(n)];
  let cached;
  function path(c,points,color,width=1) {
    c.beginPath();
    points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
    c.strokeStyle=color;
    c.lineWidth=width;
    c.stroke();
  }
  function circle(c,x,y,r,fill,stroke,width=1) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if (fill) {c.fillStyle=fill;c.fill();}
    if (stroke) {c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function stops(gradient,list) {
    for (const [p,color] of list) gradient.addColorStop(p,color);
    return gradient;
  }
  function paintBase(n) {
    const c=base.getContext('2d');
    c.setTransform(scale,0,0,scale,0,0);
    c.clearRect(0,0,size,size);
    c.save();
    c.beginPath();c.roundRect(0,0,size,size,34);c.clip();
    c.fillStyle=stops(c.createLinearGradient(20,0,860,1060),[
      [0,'#536788'],[.24,'#35496b'],[.67,'#25365b'],[1,'#111e3d']]);
    c.fillRect(0,0,size,size);
    // Veins and mineral flecks in the slate, identical after every resize.
    let seed=917;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    for (let i=0;i<280;i++) {
      const y=rand()*1500-180;
      c.beginPath();c.moveTo(0,y);
      c.bezierCurveTo(240,y-137,430,y+112,1000,y-135-rand()*200);
      c.lineWidth=rand()*7;c.strokeStyle=rand()>.4?'#0c153809':'#d8eaff06';c.stroke();
    }
    for (let i=0;i<29000;i++) {
      c.fillStyle=rand()>.5?'#ffecaf14':'#09143024';
      c.fillRect(rand()*size,rand()*size,rand()*3,1.4);
    }
    for (const [d,w,color] of [[3,7,'#a4784c'],[7,3,'#fde5ae'],[14,10,'#172542'],[21,2,'#bea076']]) {
      c.beginPath();c.roundRect(d,d,size-2*d,size-2*d,34-d);
      c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
    for (let i=0;i<4;i++) {
      path(c,[[22,96],[22,57],[39,57],[39,39],[57,39],[57,22],[96,22]],'#e8c188',2.6);
      path(c,[[27,33],[33,27],[39,33],[33,39],[27,33]],'#ffda90',2);
      c.translate(size,0);c.rotate(Math.PI/2);
    }
    c.font='500 '+(n===15?23:28)+'px Georgia, serif';
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f5dbb0';
    for (let i=0;i<n;i++) {
      const pos=pad+i*gap(n), edge=i===0||i===n-1;
      const width=edge?3:1.65, color=edge?'#eed3a5':'#dbbc89d9';
      path(c,[[pad,pos],[size-pad,pos]],color,width);
      path(c,[[pos,pad],[pos,size-pad]],color,width);
      for (const offset of [47,954]) {
        c.fillText(String.fromCharCode(65+i),pos,offset);
        c.fillText(i+1,offset,pos);
      }
    }
    const m=(n-1)/2, k=n===15 ? 3 : 2;
    for (const [a,b] of [[m,m],[k,k],[2*m-k,k],[k,2*m-k],[2*m-k,2*m-k]]) {
      circle(c,pad+a*gap(n),pad+b*gap(n),n===15?6:8,'#ffe0a5','#5a4737',1);
    }
    c.restore();cached=n;
  }
  function stone(x,y,r,black) {
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    circle(ctx,.1,.22,1.2,stops(ctx.createRadialGradient(0,.23,.5,0,.23,1.24),
      [[0,'#000719df'],[1,'#02081800']]));
    const fill=stops(ctx.createRadialGradient(-.32,-.5,.04,-.1,-.15,1.15),black ?
      [[0,'#7886a3'],[.26,'#364769'],[.57,'#121c34'],[.81,'#030817'],[.96,'#161b2c'],[1,'#756965']] :
      [[0,'#fffef9'],[.33,'#fff6e2'],[.62,'#ffe8b9'],[.86,'#edbb83'],[.96,'#bb8056'],[1,'#fff4c3']]);
    circle(ctx,0,0,1,fill,black?'#abb8d38a':'#fff2c2',.035);
    ctx.beginPath();ctx.ellipse(-.31,-.64,.29,.075,-.44,0,Math.PI*2);
    ctx.fillStyle=black?'#fff9dd5e':'#ffffffe0';ctx.fill();
    ctx.beginPath();ctx.arc(0,0,.85,.92,2.25);
    ctx.strokeStyle='#ffe79b40';ctx.lineWidth=.05;ctx.stroke();
    ctx.restore();
  }
  function draw(g,steps,cursor,hint) {
    const {n,moves}=g, d=gap(n), r=d*.456;
    if (cached!==n) paintBase(n);
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(base,0,0,size,size);
    for (let i=0;i<steps;i++) {
      const [x,y]=xy(moves[i],n);
      stone(x,y,r,i%2===0);
    }
    if (g.result?.line.length && steps===moves.length) {
      ctx.save();
      ctx.shadowColor='#ffba51';ctx.shadowBlur=12;
      path(ctx,g.result.line.map(p=>xy(p,n)),'#b45327',6);
      path(ctx,g.result.line.map(p=>xy(p,n)),'#ffe18d',3);
      for (const p of g.result.line) circle(ctx,...xy(p,n),r,null,'#ffdd8a',3);
      ctx.restore();
    }
    if (steps) {
      const [x,y]=xy(moves[steps-1],n);
      circle(ctx,x,y,r*.2,'#df472e','#fff0c1',2);
    }
    if (hint!=null) {
      const [x,y]=xy(hint,n);
      circle(ctx,x,y,.83*r,'#2d716fbb','#96fff1',3);
      path(ctx,[[x,y-r*.45],[x+r*.45,y],[x,y+r*.45],[x-r*.45,y],[x,y-r*.45]],'#c6fff4',3);
    }
    if (cursor!=null && !g.board[cursor]) {
      const [x,y]=xy(cursor,n);
      circle(ctx,x,y,.85*r,steps%2?'#fff8dd88':'#090e22aa','#fff2c6',2.4);
    } else if (cursor!=null) {
      circle(ctx,...xy(cursor,n),r*1.08,null,'#98e3ed',2);
    }
  }
  function hit(event,n) {
    const rect=canvas.getBoundingClientRect();
    const ix=Math.round(((event.clientX-rect.left)/rect.width*size-pad)/gap(n));
    const iy=Math.round(((event.clientY-rect.top)/rect.height*size-pad)/gap(n));
    return ix<0||ix>=n||iy<0||iy>=n ? null : iy*n+ix;
  }
  function preview({seed,n}) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=168;
    tile.setAttribute('aria-hidden','true');
    const c=tile.getContext('2d');
    c.fillStyle='#25365b';c.fillRect(0,0,168,168);
    const step=144/(n-1);
    for (let i=0;i<n;i++) {
      const v=12+i*step;
      path(c,[[12,v],[156,v]],'#d8be91',1.35);
      path(c,[[v,12],[v,156]],'#d8be91',1.35);
    }
    seed.forEach((p,i)=>circle(c,12+(p%n)*step,12+Math.floor(p/n)*step,
      step*.48,i%2?'#fff0bc':'#020614',i%2?'#ffdb9f':'#7ea2d4',1.5));
    return tile;
  }
  window.JadeBoard={draw,hit,preview};
})();
