'use strict';
function BaseballField(canvas) {
  const bg=document.createElement('canvas');
  bg.width=1000;bg.height=660;
  let c=bg.getContext('2d');
  const ink='#101834',white='#fff6da',mint='#62ffe3',gold='#ffdc54',red='#ff6945';
  const kits=[['#62aaff','#373785'],[red,'#b32a51'],['#e6dbff','#875abf'],[gold,'#c55138']];
  function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(x,y,w,h,color,stroke='',line=3){
    c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke()}
  }
  function path(d,color,stroke=ink,w=5){
    const p=new Path2D(d);
    if(color){c.fillStyle=color;c.fill(p)}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
  }
  function line(color,w,...ps){
    c.beginPath();c.moveTo(ps[0],ps[1]);
    for(let i=2;i<ps.length;i+=2)c.lineTo(ps[i],ps[i+1]);
    c.lineWidth=w;c.strokeStyle=color;c.stroke();
  }
  function text(t,x,y,size,color=white){
    c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.fillStyle=color;c.textAlign='center';c.fillText(t,x,y);
  }
  function grad(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,h);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  function stadium(){
    box(0,0,1000,220,grad(0,200,'#563276','#ef626b','#ffb04d'));
    oval(656,118,91,91,grad(28,186,'#fffba2','#ff8241'));
    for(let i=0;i<7;i++)box(565,85+14*i,182,2+i*.6,'#fd7462');
    path('M0 100L400 42 0 120M1000 24L735 67 1000 47M0 37L270 13 0 48','#ffa277','');
    for(let i=0;i<35;i++){
      const h=42+Math.sin(i*2.7)*26;
      box(i*30,165-h,28,h+35,'#50305a');
      box(i*30+8,154-h,3,12,'#50305a');
      for(let j=0;j<4;j++)box(i*30+4+j*6,172-h,3,5,'#fe9363');
    }
    for(const x of [62,842]){
      box(x+46,38,9,127,ink);box(x-6,13,110,52,ink);
      c.shadowColor=white;c.shadowBlur=14;
      for(let i=0;i<18;i++)box(x+17*(i%6),18+Math.floor(i/6)*15,13,11,white);
      c.shadowBlur=0;
    }
    path('M0 64Q510 235 1000 64V255H0Z',ink,'#463666',8);
    for(let i=0;i<900;i++){
      const x=(i*113.8)%1000,y=160-((x-500)/52)**2+(i*77)%85;
      box(x,y,6,4,['#9a4770','#ce7a7a','#55b2c3','#edb650','#563570','#26395b','#944963'][i%7]);
    }
    path('M0 126Q500 237 1000 126V229H0Z','#144767',mint,4);
    for(let i=0;i<15;i++)box(i*75,187,3,36,'#215b74');
    path('M0 176Q500 260 1000 176V660H0Z',grad(200,560,'#1b9a80','#096060'),'#ffbd51',5);
    for(let i=0;i<11;i++){
      const x=i*110-80;
      path('M'+x+' 228h55l-280 230h-90z','#1543592d','');
    }
    path('M0 292L500 229 1000 292V354L500 262 0 354Z','#c56846','');
    path('M0 320L500 545 1000 320M500 550L500 630','',white,6);
    oval(500,279,140,25,'#c76545');oval(500,274,137,19,'#eb9957');
    box(457,268,86,6,white);
    oval(500,561,447,138,'#a64637');oval(500,549,442,132,grad(420,650,'#e98c58','#9d4238'));
    for(let i=0;i<180;i++){
      const x=500+403*Math.cos(i*9)*Math.sin(i);
      box(x,552+112*Math.sin(i*9)*Math.sin(i),3+i%11,3,'#55213342');
    }
    path('M120 565L216 457H360L322 565ZM680 565L644 457H786L882 565Z','','#ffe9bbbd',5);
    path('M436 538H564L586 558 500 583 414 558Z',white,'#9e5142',4);
  }
  stadium();
  c=canvas.getContext('2d');
  c.lineCap='round';c.lineJoin='round';
  function pitcher(side,wind,t,id){
    const shirt=side?kits[id][0]:mint;
    const lift=Math.sin(wind*Math.PI),lean=wind*9;
    c.save();c.translate(500+lean,272);
    oval(-lean,0,48,6,'#491f3c88');
    function limb(x,y,u,v,w,k,color){
      line(ink,15,x,y,u,v,w,k);line(color,10,x,y,u,v,w,k);
    }
    limb(-5,-39,-13,-25,-18-lean,-3,white);
    limb(4,-39,17+wind*13,-24-lift*22,21+wind*11,-4-lift*20,white);
    path('M-17-66L14-68 12-38H-11Z',shirt,ink,4);
    limb(11,-61,22,-46,7+wind*19,-52,shirt);
    oval(9+wind*18,-54,10,9,'#793c35',ink);
    const x=-9-lift*28-wind*17,y=-53-wind*25-lift*19+Math.sin(t/410)*2;
    limb(-12,-63,-19-lift*14,-49-wind*20,x,y,shirt);
    if(wind<1)oval(x,y,6,6,white,ink,2);
    oval(-1,-80,14,15,'#ffb767',ink,3);
    box(-9,-80,4,4,ink);box(2,-80,4,4,ink);
    path('M-18-85Q-15-106 4-100Q17-98 15-84L-22-82Z',shirt,ink,4);
    c.restore();
  }
  function batter(side,swing,t,p,id){
    const [shirt,shade]=side?['#27cfcb','#116391']:kits[id];
    const reach=Math.sin(swing*Math.PI*.78),breath=3*Math.sin(t*.004);
    c.save();c.translate(226,552);
    oval(18,4,136,19,'#45193388');
    path('M-42-119L-74-53-81-13-34-9-18-53 22-94Z',white,ink,8);
    path('M3-112L63-65 84-12 118-20 103-87 49-134Z',white,ink,8);
    path('M-83-42L-42-37-38-11-30-5-30 3H-100L-93-10ZM78-32L116-44 120-17 138-7 139 0H84Z',shade,ink,8);
    c.translate(reach*28,breath);
    path('M-61-234L-26-257 46-237 61-184 49-119-46-105-76-189Z',shirt,ink,9);
    path('M-65-205L-28-141 39-160 36-127-45-115Z',shade,'');
    path('M-52-123L51-137 53-119-45-101Z',ink,ink);
    path('M-40-211L-14-216-4-157-21-154-28-195-38-190ZM-1-217L25-221 35-163 18-160 11-200 2-196Z',white,'');
    path('M-24-263L-16-234 20-233 25-260Z','#ef8952',ink,7);
    path('M-38-299Q-11-339 62-315L74-285 84-272 72-267 65-247 11-242-30-262Z','#ffbd75',ink,7);
    path('M-61-290Q-65-365 9-363Q66-365 72-310L102-303 101-294 16-298 0-264-40-267Z',shade,ink,8);
    path('M-47-312Q-35-367 33-349L52-329-18-330Z',shirt,'');
    path('M-34-331Q-1-359 26-345L-16-338Z',white,'');
    oval(-2,-288,14,20,shirt,ink,5);oval(0,-285,6,9,ink);
    path('M44-285L66-282 60-271 53-272Z',ink,'');
    // The bat follows the hands through the depth of the plate.
    const contact=p ? 413+p.y*110-552 : -132;
    const hx=-37+reach*168,hy=-194+reach*(contact+194);
    const angle=-2.12+Math.min(1.2,swing*1.85)*2.09+Math.sin(t/360)*.05;
    c.save();c.translate(hx,hy);c.rotate(angle);
    path('M-27-11L-18-12-12-6 196-15Q215-13 215 0T196 15L-14 6-18 12-27 11Z','#ffc357',ink,6);
    line(white,4,60,-4,192,-9);
    for(let j=0;j<5;j++)line(shade,5,5+j*7,-5,7+j*7,5);
    c.restore();
    line(ink,38,31,-213,48+reach*30,-164,hx,hy);
    line('#ffac68',24,31,-213,48+reach*30,-164,hx,hy);
    line(ink,41,-46,-212,-68+reach*90,-160,hx+22,hy+12);
    line(shade,27,-46,-212,-68+reach*90,-160,hx+22,hy+12);
    oval(hx+13,hy+4,25,18,white,ink,6);
    c.restore();
  }
  function zone(s,loc,p,prog){
    box(395,303,210,220,'#0c1e4166');
    for(let i=1;i<3;i++){
      line('#ffffff77',2,395+i*70,303,395+i*70,523);
      line('#ffffff77',2,395,303+i*220/3,605,303+i*220/3);
    }
    c.strokeStyle=white;c.lineWidth=4;c.strokeRect(395,303,210,220);
    if(!p&&!s.side){
      const row=Baseball.batter(s).hot;
      box(395,303+row*220/3,210,220/3,'#ff3a2970');
      const x=loc===9?650:loc===10?473:430+(loc%3)*70;
      const y=loc===10?558:loc===9?428:340+Math.floor(loc/3)*73;
      oval(x,y,21,21,ink,mint,4);
      line(mint,4,x-11,y,x+11,y);line(mint,4,x,y-11,x,y+11);
    }
    if(p&&prog>.61){
      const x=500+p.x*105,y=413+p.y*110;
      oval(x,y,29,29,'#0b1b4499',p.loc>=9?red:mint,5);
    }
  }
  function ball(x,y,r,spin){
    c.save();c.translate(x,y);c.rotate(spin);c.scale(r/20,r/20);
    oval(0,0,20,20,white,ink,2.5);
    path('M-10-16Q3 0-10 16M12-15Q-1 0 12 15','','#ed4541',3.5);
    c.restore();
  }
  function diamond(s,t,fx){
    const points=[[0,72],[100,0],[0,-72],[-100,0],[0,72]];
    c.save();
    c.translate(516,383);
    oval(0,0,203,151,'#0b1936ed',mint);
    path('M0 72L100 0 0-72-100 0Z','#135c5e','#f7c377',11);
    const start=fx?.runner||s.risk.base;
    for(let i=1;i<=4;i++){
      const [x,y]=points[i];
      c.save();c.translate(x,y);c.rotate(Math.PI/4);
      box(-11,-11,22,22,white);
      c.restore();
      if(i<4&&(s.bases&(1<<(i-1)))&&!(fx&&i===start+1))oval(x,y,13,13,gold,ink);
    }
    const [x,y]=points[start],[dx,dy]=points[start+1];
    const u=fx?Math.min(1,fx.age/330)*(fx.safe?1:.8):(t%1150)/1150;
    line(mint,4,x,y,dx,dy);
    oval(x+(dx-x)*u,y+(dy-y)*u,13,13,fx&&!fx.safe?red:gold,ink);
    text(fx?(fx.safe?'安全':'触杀'):s.risk.chance+'%',0,9,29);
    text(['','','冲二垒','冲三垒','冲本垒'][start+1],0,122,23);
    c.restore();
  }
  function draw(s,loc,power,flight,fx,t){
    c.drawImage(bg,0,0);
    const {p,age=-1,delta=null}=flight||{};
    const prog=p?(age-500)/p.duration:0;
    const side=flight?.side??fx?.side??s.side;
    const swing=delta!=null ? Math.min(1,(age-500-p.duration-delta)/205) :
      (p&&!side&&flight.swings?Math.min(1,Math.max(0,(age-500-p.duration+80)/180)):0);
    pitcher(side,p?Math.min(1,age/500):0,t,s.club);
    if(!fx&&s.stage==='ready')zone(s,loc,p,prog);
    batter(side,Math.max(0,fx?.swing?Math.min(1,.5+fx.age/400):swing),t,p||fx?.p,s.club);
    let label=p&&prog>=.28?Baseball.types[p.type]:side?'主队打击':'主队投球';
    box(22,24,172,48,'#101834e0');text(label,108,57,25,mint);
    if(p&&prog>=0){
      const u=Math.min(prog,1.23);
      for(let j=8;j>=0;j--){
        const a=Math.max(0,u-j*.012);
        const x=474+(26+p.x*105)*a*a+(p.type===1?-106:16)*Math.sin(a*Math.PI);
        const y=194+(219+p.y*110)*a*a-(p.type===2?58:17)*Math.sin(a*Math.PI);
        const size=6+19*a*a;
        if(j)oval(x,y,size*.84,size*.84,['#ffe27070','#4dfcea77','#c081ff77'][p.type]);
        else ball(x,y,size,age*.014);
      }
    }
    if(side&&!fx&&s.stage==='ready'){
      box(107,585,786,61,'#0b1737ef');
      text('挥棒',167,625,24);
      const d=p?.duration||1280;
      const w=440*(power?125:195)/d;
      box(220,610,560,12,'#506181');
      box(660-w,603,2*w,26,'#178b90');
      box(660-w*.36,603,w*.72,26,mint);
      const cursor=220+440*Math.max(0,Math.min(1.26,delta==null?prog:1+delta/d));
      box(cursor-5,594,10,43,gold);
      text(power?'强挥':'稳打',835,624,24,gold);
    }
    if(fx){
      const u=Math.min(1,fx.age/820);
      if(fx.contact){
        const x=500+fx.p.x*105,y=413+fx.p.y*110;
        const tx=x+fx.dir*u,ty=y+(195-y)*u-Math.sin(Math.PI*u)*(fx.ground?0:fx.hr?320:180);
        line('#fff7acbb',7,tx,ty,tx-fx.dir*.075,ty+20);
        ball(tx,ty,22-18*u,t*.02);
        for(let i=0;i<16;i++){
          const a=i*.393;
          line(gold,4,x+120*u*Math.cos(a),y+120*u*Math.sin(a),x+142*u*Math.cos(a),y+142*u*Math.sin(a));
        }
      }
      if(fx.runs)for(let i=0;i<48;i++)box((i*157+u*147)%1000,((i*59+u*720)%850)-180,7,15,[mint,gold,red][i%3]);
    }
    if((!fx&&s.stage==='run')||fx?.runner)diamond(s,t,fx);
  }
  return draw;
}
