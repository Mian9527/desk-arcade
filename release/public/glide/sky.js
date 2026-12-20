'use strict';

(function (root) {
  const {noise, clamp, currentGate, gates, aim, diveDepth, region, leg} = root.GlideFlight;
  const tau = Math.PI * 2;
  const schemes = [
    ['#207fb2','#82d9e6','#fff0c6','#86bfd0','#436f94','#226284','#25888a','#acda93','#fff6d5','#679eb5'],
    ['#565a98','#faa180','#ffe9a1','#ce8692','#854e78','#523f66','#855569','#ffc771','#fff0b8','#c78283'],
    ['#272e70','#9b87c7','#ffcdbd','#9484c1','#615499','#40437a','#5664aa','#e0d2ff','#ffe5ef','#897dc1'],
    ['#126f89','#62d4ce','#f7ffcf','#6fbcb9','#267a89','#16516b','#188677','#def79d','#ffffdf','#69a6b2']
  ];
  // Highlight, fabric, deep shadow, piping, stripe and centre gusset.
  const sails = [
    ['#ffae44','#ff542a','#c02f26','#ffde75','#ffab22','#b82f23'],
    ['#97fdff','#13a9d5','#1454a0','#f1ffff','#44ebef','#2051a4'],
    ['#fff39a','#f9ad20','#d85814','#fff8cd','#f56827','#a23b31'],
    ['#d4caff','#8b67f6','#433090','#f9efff','#fc76c5','#5336a4'],
    ['#d0f779','#00c5a4','#00666f','#ecffa7','#75e452','#057773'],
    ['#7060ac','#272955','#0b1435','#ffed97','#ffd35d','#111f43']
  ];
  function scene(canvas) {
    const ctx = canvas.getContext('2d', {alpha: false});
    let c = ctx, w, H, density, bg, p, clouds, theme, portrait, terrainSeed;
    let horizon, eye, focal, center, time, z, x, y, menu, axis;
    let spark=null, pilotX, pilotY, zoomSpeed=42, fading=null;
    const poly = (color, ...points) => {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
      c.closePath(); c.fill();
    };
    function line(color, width, ...points) {
      c.strokeStyle = color; c.lineWidth = width;
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
      c.stroke();
    }
    function oval(color, a, b, rx, ry = rx) {
      c.fillStyle = color; c.beginPath(); c.ellipse(a,b,rx,ry,0,0,tau); c.fill();
    }
    function grad(a,b,d,e,...colors) {
      const g = c.createLinearGradient(a,b,d,e);
      colors.forEach((col,i) => g.addColorStop(i/(colors.length-1),col));
      return g;
    }
    function glow(a,b,r,color) {
      const g = c.createRadialGradient(a,b,0,a,b,r);
      g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
      oval(g,a,b,r);
    }
    function layer(width,height) {
      const el = document.createElement('canvas');
      el.width = Math.ceil(width); el.height = Math.ceil(height);
      c = el.getContext('2d');
      return el;
    }
    function resize(width,height,dpr) {
      // A minimized tab can briefly report a zero-height viewport.
      H = 900; w = clamp(width * H / Math.max(1,height),220,3600);
      density = clamp(height*dpr/H,.1,Math.min(1.6,2560/w));
      canvas.width = Math.round(w*density);
      canvas.height = Math.round(H*density);
      portrait = w < 950;
      bg = null;fading=null;
    }
    // Paint lit edges and shadow banks once. Reuse at many depths.
    function cloud(seed) {
      const el = layer(640,240);
      const tufts = [];
      for (let j = 0; j < 35; j++) {
        const a = (j-17)*15, n = noise(seed + j);
        const r = 10+(1-Math.abs(a)/290)*(26+61*n);
        tufts.push([a+320,144-r*.56-noise(j*3+seed)*22,r]);
      }
      for (const [a,b,r] of tufts) oval(p[8],a,b,r*1.35,r);
      const light = grad(0,28,0,176,'#fffef5',p[8],p[3]);
      for (const [a,b,r] of tufts) oval(light,a-3,b+6,r*1.36,r);
      oval(p[3],310,162,250,32);
      for (const [a,b,r] of tufts) oval(p[3],a-10,165-r*.25,r*1.45,r*.63);
      c.globalCompositeOperation='destination-in';
      c.fillStyle=grad(0,65,0,210,'#fff','#ffffffab','#ffffff00');
      c.fillRect(0,0,640,240);
      return el;
    }
    function backdrop(index,seed) {
      theme = index; p = schemes[index];
      terrainSeed=seed;
      clouds = [cloud(256+seed),cloud(319+seed),cloud(989+seed)];
      bg = layer((w+200)*density,1000*density);
      c.scale(density,density);
      const W = w + 200;
      const sx=W*(menu?.69:seed?.23+.53*noise(seed+101):.68);
      const sy=menu?218:seed?164+noise(seed+115)*123:245;
      c.fillStyle = grad(0,0,0,515,p[0],p[1],p[2]); c.fillRect(0,0,W,520);
      c.fillStyle = grad(0,500,0,1000,p[2],p[3],p[9]); c.fillRect(0,500,W,500);
      if(theme===2) {
        for(let i=0;i<108;i++) {
          oval(i%3?'#fffbec8a':'#edffffba',W*noise(i+101),52+noise(i*17)*190,.6+noise(i+408)*1.4);
        }
        for (let j=0;j<3;j++){
          c.fillStyle=grad(0,30,0,230,'#abffed00','#86ffec52','#8eecfa00');
          c.beginPath();
          const v=32*j;
          c.moveTo(0,20+v); c.bezierCurveTo(W*.34,63+v,W*.13,204+v,W*.8,61+v);
          c.bezierCurveTo(W*.31,247+v,W*.32,99+v,0,95+v);
          c.fill();
        }
        glow(sx,sy,310,'#d3ebff91');
      } else {
        glow(sx,sy,465,'#fff4cbb0'); glow(sx,sy,198,'#ffefad');
      }
      for (let i=0;i<70;i++) {
        const a=noise(i*7)*W, b=noise(i+97)*330+50, r=18+noise(91*i)*215;
        poly('#fffbe938',a-r,b,a+r,b-r*.12,a+r*.34,b-r*.02);
      }
      oval('#fffef1',sx,sy,menu?55:38);
      if(theme===2) {
        oval('#dbd3e8c2',sx+7,sy-15,7);
        oval('#d8d3ea91',sx+17,sy+3,5);
        oval('#d8d3eaad',sx-14,sy+8,10);
      }
      for (let i=0;i<14;i++) {
        c.globalAlpha=.35+noise(i)*.5;
        const u=120+noise(i*7+seed)*480;
        c.drawImage(clouds[i%3],W*noise(i+96+seed)-u*.5,219+noise(i*5+seed)*144-u*.18,u,u*.28);
      }
      c.globalAlpha=1;
      for (let j=0; j<3; j++) {
        const floor = 520 + j*44;
        for (let i=-2; i<W/104+2; i++) {
          const k=seed+153+j*72+i, a=i*104+noise(k)*63;
          const r=120+noise(k+4)*238;
          const ht=(102+noise(k+1)*146 + 105*Math.abs(a-sx)/W)*(1-.4*Math.exp(-(((a-sx)/180)**2)));
          const b=floor-ht, u = (a<sx ? 1 : -1)*r;
          const dark=grad(0,b,0,floor,[p[3],p[4],p[5]][j],p[3]);
          poly(dark,a-r,floor,a-.65*r,b+ht*.57,a-.46*r,b+ht*.5,a-.22*r,b+ht*.18,a-.13*r,b+ht*.16,
            a,b,a+.23*r,b+ht*.25,a+.37*r,b+ht*.29,a+.55*r,b+ht*.58,a+r,floor);
          poly('#fff4c457',a,b,a+u*.29,b+ht*.35,a+u*.22,b+ht*.34,a+u*.61,b+ht*.78,a+u*.04,b+ht*.49,a-u*.04,b+ht*.28);
          if(ht>205) {
            poly(p[8],a,b,a+r*.23,b+ht*.25,a+r*.37,b+ht*.29,a+r*.45,b+ht*.42,a+r*.17,b+ht*.24,
              a+r*.14,b+ht*.29,a+r*.02,b+ht*.12,a-r*.08,b+ht*.25,a-r*.09,b+ht*.18,a-r*.32,b+ht*.34,
              a-r*.22,b+ht*.18,a-r*.13,b+ht*.16);
          }
          poly('#20396021',a,b+ht*.18,a-r*.24,b+ht*.61,a-r*.5,b+ht*.78,a-r*.14,b+ht*.32);
        }
        c.fillStyle=grad(0,floor-174,0,floor,'#ffffff00',p[2]+'db');
        c.fillRect(0,floor-174,W,176);
      }
      for (let i=0;i<52;i++) {
        const u=240+noise(i+2)*530;
        c.drawImage(clouds[i%3],W*noise(i+355)-u*.5,397+i*6+noise(i)*69,u,u*.32);
      }
      glow(sx,sy+64,306,theme===2?'#ffe8f544':'#ffe6a36b');
      for(let i=0;i<7;i++){
        const l=sx-W*(.14+noise(i+10)*.64);
        poly('#ffeda91a',sx,sy,l,920,l+noise(i)*175,920);
      }
      c = ctx;
    }
    function peak(a,b,size,side,n) {
      c.save(); c.translate(a,b); c.scale(size*side,size);
      const h=140+noise(n)*114;
      const shade=grad(0,0,0,h+80,p[5],p[4],p[3]);
      poly(shade,-450,h+860,-382,h,-204,14,-142,-29,-71,-50,-44,-12,-7,-5,9,2,22,27,19,35,38,74,52,85,168,h+860);
      poly(p[6],-144,-29,-69,-54,-44,-20,-25,-12,-8,-10,10,2,20,19,-15,7,-43,15,-61,4,-87,8);
      poly(p[7],-71,-54,-44,-20,-25,-12,-8,-10,10,2,20,19,-29,-6,-59,-22);
      poly(p[6]+'bc',-48,12,-21,6,1,43,5,77,40,119,-13,80);
      poly('#183c583d',-86,1,-54,7,-43,52,-36,63,-21,150,-76,89);
      poly('#fff0bb3d',20,19,22,27,19,35,38,74,52,85,62,143,20,83,13,43,-14,7);
      for(let i=0;i<15;i++){
        const u=noise(n+i)*75, v=3-u*.72 + noise(i+n*3)*7;
        const r=4+noise(n+8*i)*16;
        poly(i%3?p[5]:p[6],-u-r*.33,v,-u-r*.12,v-r*.52,-u-r*.24,v-r*.44,-u,v-r,-u+r*.27,v-r*.39,-u+r*.15,v-r*.46,-u+r*.34,v);
        poly(p[7]+'8c',-u,v-r,-u+r*.3,v,-u+r*.1,v-r*.26);
      }
      c.restore();
    }
    function balloon(a,b,r) {
      c.save(); c.translate(a,b); c.scale(r,r);
      line('#664050',1,-12,13,-5,34,5,34,12,13);
      poly('#633f44',-5,32,5,32,4,39,-4,39);
      for(let side of [-1,1]) {
        c.save(); c.scale(side,1);
        for (let j=0;j<3;j++){
          c.fillStyle=['#ab3737','#fff3d7','#f66538'][j];
          const t=(3-j)/3;
          c.beginPath();c.moveTo(-.2,-24);c.bezierCurveTo(28*t,-24,25*t,8,6*t,24);c.lineTo(-.2,24);c.fill();
        }
        c.restore();
      }
      oval('#ffe4a988',-6,-14,5,3);
      c.restore();
    }
    function island(a,b,r,n) {
      c.save();c.translate(a,b);c.scale(r,r);
      const rock=grad(0,-4,0,54,p[5],p[6]);
      poly(rock,-49,1,50,2,39,23,31,22,22,40,8,35,-4,59,-17,28,-30,27);
      poly('#aad87766',-49,1,-26,4,-4,59,-17,28,-30,27);
      poly(p[7],-51,1,-29,-9,17,-12,51,1,39,7,-29,8);
      poly(p[6],-31,0,-9,-13,20,-13,38,-4,22,0);
      for(let j=0;j<7;j++){
        const u=noise(j+n)*57-29,v=noise(j*9+n)*21+12;
        poly(j%2===0?p[6]:p[5],u-6,-5,u,-v,u+6,-5);
      }
      const stream=grad(0,5,0,157,'#fdfff0','#bff6ffd9','#bff6ff00');
      const wave=Math.sin(time*2+n)*3;
      poly(stream,10,4,21,4,22,67,31+wave,151,19+wave,155,13,76);
      line(stream,2,26,9,28,75,36+wave,120);
      c.restore();
    }
    function terrain() {
      for(let i = Math.floor(z/85)+11; i>=Math.floor(z/85); i--) {
        for (let side of [-1,1]) {
          const n=i*13+side*52;
          const d=i*85+noise(n)*62-z+39;
          if(d<12) continue;
          const size=focal/d;
          const a=center+(side*(233+noise(n+3)*131)-x)*size;
          const b=horizon+(eye-50-noise(n+1)*156)*size;
          if(a+size*140<0||a-size*140>w) continue;
          c.globalAlpha=clamp(1.23-d/880,.12,1);
          peak(a,b,size, -side,n);
        }
        if(theme===3 && i%3===0) {
          const d=i*85-z+39,side=i%2===0?1:-1;
          if(d>40) {
            const scale=focal/d;
            c.globalAlpha=clamp(1.18-d/920,.16,1);
            island(center+(side*(154+noise(i)*62)-x)*scale,
              horizon+(eye-169-noise(i+1)*52)*scale,scale*.78,i);
          }
        }
        const d=i*85+25-z+39;
        if(d<24) continue;
        const scale=focal/d;
        c.globalAlpha=clamp(1-d/1400,.22,.97);
        for(let j=-2;j<=2;j++) {
          const n=i*5+j, u=(102+noise(33+n)*197)*scale;
          const a=center+(j*140+noise(n)*74-x)*scale;
          const b=horizon+(eye+6-noise(n*4)*12)*scale;
          if(a+u*.5>0&&a-u*.5<w&&b-u*.15<900)
            c.drawImage(clouds[Math.abs(n)%3],a-u*.5,b-u*.15,u,u*.32);
        }
      }
      c.globalAlpha=1;
      for(let j=0;j<(menu||theme>=2?1:4);j++) {
        const d=990-((z+230*j)%940), scale=focal/d;
        balloon(center+((j%2?1:-1)*(116+noise(j)*64)-x)*scale,
          horizon+(eye-157-30*noise(j)-4*Math.sin(j+time))*scale,scale*.36);
      }
      if(menu) {
        peak(w*.94,526,2.75,-1,71);
        peak(w*.39,630,3.3,1,36);
        c.drawImage(clouds[2],w*.47,695,1020,319);
        balloon(w*.864,256+7*Math.sin(time*.7),1.36);
        balloon(w*.817,285+6*Math.cos(time*.5),.58);
      }
    }
    function airTrace(s) {
      // The gusts stream sideways and thermals rise past both wing tips.
      if(Math.abs(s.wind)>3){
        const dir=Math.sign(s.wind);
        c.save();
        c.translate(dir===1?0:w,0);c.scale(dir,1);
        for(let j=0;j<6;j++){
          const u=(time*.56+noise(j+205))%1;
          const x=(u*1.26-.2)*w,y=200+noise(j*81)*464;
          if(x>w*.38&&x<w*.68)continue;
          c.globalAlpha=Math.sin(u*Math.PI)*.045*Math.abs(s.wind);
          c.strokeStyle='#ffffe7';c.lineWidth=2.5;
          c.beginPath();c.moveTo(x-94,y-6);c.quadraticCurveTo(x-22,y+2,x,y);c.stroke();
        }
        c.restore();
      }
      if(theme===1 || theme===2){
        for(let i=0;i<(theme===2?55:23);i++){
          const u=(z/210+noise(i*13))%1;
          const a=center+(noise(i+41)-.5)*w*(.66+u)+s.wind*3;
          const b=(noise(i*73)*940+time*(theme===2?68:29))%940-20;
          const r=1+u*u*3.7;
          if(Math.abs(a-center)<w*.13 && b>300&&b<660)continue;
          if(theme===2)oval('#fffaffbd',a,b,r*.76);
          else {
            const dx=r*Math.sin(time*4+i)*2;
            poly('#ffd277da',a,b-r,a+dx,b,a,b+r*1.5,a-dx,b);
          }
        }
      }
      if(s.draft>0) {
        c.save();
        c.globalAlpha=Math.min(s.draft*2,1);
        for(let i=0;i<20;i++){
          const u=(time*1.3+noise(i*11))%1,side=i%2?1:-1;
          const a=pilotX+side*(.19+noise(i)*.25)*Math.min(w,1270);
          const b=912-u*680;
          line('#a0ffd5b5',3,a,b,a+side*6,b+54);
          if(i%3===0)line('#d9ffde',3,a-9,b+16,a,b,a+11,b+12);
        }
        c.restore();
      }
    }

    function loop(a,b,r,type,near,aligned,pass=false) {
      const hot=type==='lift', end=type==='finish', gold=type==='gold', kite=type==='kite';
      const col=end?'#ff6150':hot?'#00d499':gold?'#ffaf0a':kite?'#a469fe':'#00bdea';
      if (a+r*1.4<0 || a-r*1.4>w || b+r*1.4<0 || b-r*1.4>900) return;
      c.save(); c.translate(a,b);
      function arc(color,thick,start=0,amount=tau,offset=0) {
        c.beginPath();c.arc(0,0,r+offset,start,start+amount);
        c.lineWidth=thick;c.strokeStyle=color;c.stroke();
      }
      const thick=Math.max(near?5:2,r*(near?.094:.07));
      if(kite) {
        for(const side of [-1,1]){
          c.save(); c.scale(side,1);
          const wave=.14*Math.sin(time*6+side);
          poly('#5d3eab',.7*r,-.71*r,r,-.73*r,1.5*r,(-1+wave)*r,
            1.41*r,(-.74+wave)*r,1.55*r,(-.72+wave)*r,.98*r,-.52*r,.72*r,-.55*r);
          line('#e5d2ff',r*.05,.72*r,-.66*r,r,-.61*r,1.42*r,(-.84+wave)*r);
          c.restore();
        }
      }
      arc('#132f4e91',thick+2.4,0,tau,1.5);
      arc(col,thick);
      arc('#fffde2',thick*.23,0,tau,-thick*.34);
      for(let j=0;j<12;j++) arc('#fffceb',thick,j*tau/12,.116);
      if (end||pass) for(let j=0;j<32;j++) arc(j%2?'#fff':'#142e40',thick*.7,j*tau/32,tau/32,thick*.84);
      if(pass) {
        // Wind pennants signal that these two rings choose the next valley.
        const d=hot?-1:1;
        c.save(); c.scale(d,1);
        for(const side of [-1,1]){
          const y=side*r*.16;
          poly(col,r*1.03,y-r*.15,r*1.53,y-r*.15,r*1.36,y,r*1.53,y+r*.15,r*1.03,y+r*.15);
          line('#fffff1',r*.035,r*1.16,y-r*.085,r*1.28,y,r*1.16,y+r*.085);
        }
        c.restore();
      }
      if(near) {
        if(aligned) oval('#ffffdf27',0,0,r);
        arc(aligned?'#fffeca':col+'55',thick*.16,0,tau,thick*.86);
        for(let j=0;j<4;j++){
          c.rotate(Math.PI/2);
          poly('#fffce6',0,-r*.86,-thick,-r*1.03,thick,-r*1.03);
          poly(col,0,-r*.91,-thick*.53,-r*1.01,thick*.53,-r*1.01);
        }
        if(!menu&&!kite) {
          c.setLineDash([5,7]); arc('#ffffffaa',1.7,0,tau,-r*.58); c.setLineDash([]);
        }
      }
      if(hot){
        for (let i=0;i<12;i++) {
          const v=(time*.63+i/12)%1, u=Math.sin(i*19+time)*r*.62;
          line('#caffe6',Math.max(1,r*.031),u,r*(.8-v*1.55),u,r*(.92-v*1.55));
        }
      }
      if (hot||gold||end) {
        const u=clamp(r*.22,10,27), v=-r-u-4;
        oval('#143749',0,v,u+1.6); oval(col,0,v,u);
        if(hot) for(let i of [-.2,.25]) line('#fff',u*.21,-u*.53,v+(i+.22)*u,0,v+(i-.22)*u,u*.53,v+(i+.22)*u);
        else if(gold) poly('#fff',u*.43,v-u*.77,-u*.52,v+u*.07,0,v+u*.07,-u*.42,v+u*.81,u*.56,v-u*.16,0,v-u*.16);
        else line('#fff',u*.21,-u*.42,v,-u*.1,v+u*.39,u*.48,v-u*.33);
      }
      c.restore();
    }
    function ribbon(a,b,r,side,order,ahead) {
      c.save();
      c.translate(a,b);c.scale(side,1);
      const size=clamp(r*.36,14,36);
      const start=.66*r, top=-.75*r;
      const arc=clamp(r*.042,2,5);
      c.beginPath();c.arc(0,0,r*1.13,-2.31,-.83);
      c.strokeStyle='#fff3dc';c.lineWidth=arc+2;c.stroke();
      c.strokeStyle='#fc367d';c.lineWidth=arc;c.stroke();
      // Leave the coloured path and arc on distant openings, but never let
      // their flags overlap the near lane and imply two valid relay targets.
      if(ahead && order>1) {c.restore();return;}
      c.translate(start,top);c.scale(size,size);
      line('#572944',.15,0,0,0,-1.55);
      line('#fff6dd',.063,0,0,0,-1.55);
      const wave=Math.sin(time*7+order)*.12;
      poly('#853052',.02,-1.49,1.8,-1.49+wave,1.42,-.94,1.8,-.45+wave,.02,-.45);
      poly('#ff367c',.02,-1.47,1.64,-1.47+wave,1.29,-1,1.64,-.56+wave,.02,-.56);
      for(let i=0;i<order;i++) {
        const u=.68+(i-(order-1)/2)*.32;
        line('#fff6d4',.16,u,-1.25,u,-.78);
      }
      c.restore();
    }
    function course(s, path) {
      if(menu) {
        for(let j=4;j>=0;j--) loop(w*(.59+j*.02),409-j*16,76/(1+j*.85),['gold','blue','lift','blue','blue'][j],j===0,false);
        return;
      }
      let nextFlag;
      for(let j=4;j>=0;j--){
        if(s.mode==='race'&&s.next+j>=gates) continue;
        if(s.mode==='trip'&&s.next%gates+j>=gates)continue;
        const g=j?currentGate(s,j):path.g, depth=g.z-z+39, scale=focal/depth;
        const relay=g.link && (j>=g.link-1 || s.chain===g.link-1-j);
        const flag=relay && g.holes.find(h=>h.mark);
        if(flag) {
          const a=center+(flag.x-x)*scale, b=horizon+(eye-flag.y)*scale;
          if(nextFlag && nextFlag.order===g.link+1) {
            c.save();
            c.globalAlpha=.84-j*.15;
            c.setLineDash([12,7]);c.lineDashOffset=-time*36;
            line('#fffcf1',5,a,b,nextFlag.a,nextFlag.b);
            line('#f13578',3,a,b,nextFlag.a,nextFlag.b);
            c.restore();
          }
          nextFlag={a,b,order:g.link};
        }
        c.globalAlpha=[1,.61,.4,.25,.13][j];
        for (const h of g.holes) loop(center+(h.x-x)*scale,horizon+(eye-h.y)*scale,
          h.r*scale,h.type,j===0,(h===path.h||g.drift)&&path.ratio<=1,g.choice);
        if(flag) {
          c.globalAlpha=Math.max(c.globalAlpha,.82-j*.15);
          const other=g.holes.find(h=>h!==flag);
          const side=nextFlag.a>w*.78?-1:nextFlag.a<w*.22?1:other && other.x>flag.x?-1:1;
          ribbon(nextFlag.a,nextFlag.b,flag.r*scale,side,g.link,j);
        }
      }
      c.globalAlpha=1;
      const {g,h,ratio}=path;
      const scale=focal/(g.z-z+39), a=center+(h.x-x)*scale,b=horizon+(eye-h.y)*scale;
      const u=center+(path.x-x)*scale, v=horizon+(eye-path.y)*scale;
      const outside=a<30||a>w-30||b<102||b>814;
      if (ratio>.42) {
        c.setLineDash([5,7]);
        line('#17456599',3,u,v,a,b);
        line('#ffffffdb',1.7,u,v,a,b);c.setLineDash([]);
      }
      c.save(); c.translate(clamp(a,29,w-29),clamp(b,105,810));
      if (outside) {
        c.rotate(Math.atan2(b-v,a-u));oval('#102e45c9',0,0,23);
        poly('#ffce51',14,0,-9,-12,-4,0,-9,12);
      } else if(g.drift) {
        // The star shows the moving ring's centre at the time of crossing.
        const dx=(g.holes[0].x-h.x)*scale, dy=(h.y-g.holes[0].y)*scale;
        line('#65439eac',3,dx,dy,0,0);
        c.setLineDash([5,6]);c.beginPath();c.arc(0,0,h.r*scale*.42,0,tau);
        c.lineWidth=2;c.strokeStyle='#7446bb';c.stroke();c.setLineDash([]);
        oval('#53388c',0,0,12);
        poly('#fff097',0,-11,3,-3,11,0,3,3,0,11,-3,3,-11,0,-3,-3);
      } else {
        oval('#15445cb0',0,0,6); oval('#fff9d8',0,0,3.5);
      }
      c.restore();
    }
    // The diamond is a lead indicator on the gate plane. Keep it in front of
    // the sail during the last few metres so it doesn't disappear behind it.
    function marker(path) {
      const scale=focal/(path.g.z-z+39);
      const u=center+(path.x-x)*scale, v=horizon+(eye-path.y)*scale;
      const r=clamp(10/density,10,16);
      const col=path.ratio<=.42?'#ffe374':path.ratio<=1?'#70ffaf':'#fff';
      c.save();
      c.translate(u,v);
      if (path.g.z-z<6) c.globalAlpha=.7;
      oval('#0a2f46e8',0,0,r);
      poly(col,0,-r*.78,r*.67,0,0,r*.78,-r*.67,0);
      if (path.ratio<=.42) {
        line('#133955',r*.16,-r*.35,0,-r*.1,r*.22,r*.32,-r*.24);
      }
      c.restore();
    }
    function glider(bank,boost,ready,air,paint=0) {
      const colors=sails[paint];
      const bend=3*Math.sin(time*3)+3*Math.sin(time*5);
      // Normalized rear view, 600 units wide. Port and starboard flex separately.
      for(const side of [-1,1]) {
        c.save(); c.scale(side,1);
        const tip=9 + bend + side*bank*18;
        for(let j=0;j<2;j++) {
          const trail=c.createLinearGradient(298,tip,390,tip+209);
          trail.addColorStop(0,ready?'#55f8ff':boost?'#fff38e':air?'#78ffcf':'#ffffffd4');trail.addColorStop(1,'#ffffff00');
          c.beginPath(); c.moveTo(290-j*17,tip);
          c.bezierCurveTo(331-j*24,tip+46,390-side*bank*160,121,532-side*bank*305,298);
          c.strokeStyle=trail; c.lineWidth=boost||ready?8-j*5:3-j*2; c.stroke();
        }
        line('#14344b',2,0,70,196,tip-15,0,-55);
        line('#284761',1.8,0,53,79,-32);
        line('#1a3645',6,0,-35,42,69,0,71);
        line('#ece7cb',1.5,0,-35,41,68);
        c.restore();
      }
      // Pilot, harness, gloves and fluttering scarf
      c.save();c.translate(-bank*24,0);c.rotate(-bank*.42);
      for(let j=0;j<2;j++) {
        const v=5*Math.sin(time*10+j);
        poly(j?'#fff1bc':'#f04b2e',-9,41,-30,44+v,-65-j*9,39-v,-96,54+v,-62,47-v,-28,52+v,-8,47);
      }
      for(const side of [-1,1]) {
        line('#152b45',12,side*5,54,side*24,64,side*32+bank*22,69);
        line('#ff782f',6,side*8,51,side*21,59);
      }
      oval('#112944',0,66,19,28);
      oval('#1c5161',0,73,13,21);
      line('#f5ca79',3,-13,68,0,78,13,68);
      oval('#17283e',0,34,15,16);oval('#ffefe1',0,29,13,11);
      poly('#fd5327',-5,19,3,18,7,37,-3,38);
      line('#ff5431',6,-12,45,1,48,13,45);
      c.restore();
      for(const side of [-1,1]){
        c.save(); c.scale(side,1);
        const tip=9+bend+side*bank*18;
        const fabric=grad(70,-53,72,32,colors[0],colors[1],colors[2]);
        poly('#172f48',-1,-69,83,-57,208,-27,302,tip,288,tip+7,218,tip+1,150,7,83,9,39,16,-1,31);
        poly(fabric,-1,-68,89,-53,219,-22,299,tip,219,tip-3,151,4,84,5,31,15,-1,27);
        poly(colors[3],0,-68,88,-53,220,-22,296,tip-1,206,-19,78,-49,0,-62);
        poly(paint===5?'#72eade':'#ffebcd',26,16,62,-53,181,-25,105,5,85,5);
        poly(paint===5?'#c7ffeb':'#fafaf0',62,-53,181,-25,111,-12,64,-14);
        poly('#193d55',111,5,193,-23,213,-18,151,4);
        poly(colors[4],169,2,224,-15,242,-9,196,1);
        poly(colors[5],1,-59,35,15,1,28);
        for(let j=1;j<7;j++) {
          const u=j*41,v=u<81?22-u*.18:5+(tip-7)*(u-81)/200;
          line('#8423204a',1.45,0,-65,u,v);
          line('#fff4b54a',1,0,-66,u+3,v-1);
        }
        poly('#16334c',0,-70,13,-57,7,26,0,32);
        poly('#ffecd0',0,-67,5,-48,1,12);
        if(paint===5) {
          for(const [a,b,r] of [[32,-33,9],[25,-12,4],[52,-42,4],[235,-5,3]]) {
            poly('#fff4a5',a,b-r,a+r*.25,b-r*.25,a+r,b,a+r*.25,b+r*.25,
              a,b+r,a-r*.25,b+r*.25,a-r,b,a-r*.25,b-r*.25);
          }
        }
        poly('#193344',268,tip-10,302,tip,288,tip+7,257,tip+4);
        oval('#fff9b6',295,tip+1,3);
        if(ready||boost) {
          const color=ready?'#b1ffff':'#fff182';
          glow(292,tip,27+5*Math.sin(time*13),color);
          line(color,3,264,tip-8,298,tip);
        }
        c.restore();
      }
      line('#2c3441',4,0,-68,0,-90);
      poly(paint===5?'#ffdc62':colors[1],0,-90,28,-82+3*Math.sin(time*8),0,-75);
    }
    function preview(surface,paint) {
      c=surface.getContext('2d');
      c.save();
      c.clearRect(0,0,surface.width,surface.height);
      c.translate(surface.width/2,surface.height*.5);
      c.scale(surface.width/680,surface.width/680);
      c.rotate(-.095);
      glider(-.095,false,false,false,paint);
      c.restore();
      c=ctx;
    }
    function draw(s,t,home,path,paint=0) {
      const dt=t-(time||0);
      if (home || !time || s.time<.1 || dt>.25) zoomSpeed=s.speed;
      else zoomSpeed+=(s.speed-zoomSpeed)*(1-Math.exp(-5*dt));
      time=t; z=s.z; y=s.y; menu=home;
      const idx=s.mode==='race'?0:region(s);
      const seed=leg(s)?1+Math.floor(noise(s.seed+Math.floor(s.next/gates)*71)*1e6):0;
      if(!bg || idx!==theme || axis!==home || seed!==terrainSeed) {
        fading=bg && !home && !axis && s.mode==='trip' && s.next%gates===0 ? {img:bg,at:t}:null;
        axis=home;backdrop(idx,seed);
      }
      c.setTransform(density,0,0,density,0,0);
      const bank=home ? -.18+Math.sin(t*.72)*.082 : clamp((s.vx-s.wind)*.009,-.46,.46);
      const bend=home ? 0 : s.vy*.46;
      horizon=(home?434:425)+bend;
      focal=Math.min(790,w*.94)*(home?1:1-(zoomSpeed-50)*.00265);
      center=home&&!portrait?w*.68:w*.5;
      pilotX=home?center:center+bank*Math.min(96,w*.135);
      pilotY=home?497+8*Math.sin(t*1.43):579-s.vy*.75;
      x=s.x-(pilotX-center)*39/focal;
      eye=y+(home?136:pilotY-horizon)*39/focal;
      if(home&&portrait) {
        c.fillStyle=p[3];c.fillRect(0,645,w,255);
        c.translate(0,-242);
      }
      const left=-100-x*.48-bank*38,top=clamp(-58+bend+y*.24,-99,0);
      c.drawImage(bg,left,top,w+200,1000);
      if(fading) {
        const u=clamp((t-fading.at)/1.65,0,1);
        c.globalAlpha=1-u*u*(3-2*u);
        c.drawImage(fading.img,left,top,w+200,1000);
        c.globalAlpha=1;
        if(u>=1)fading=null;
      }
      terrain();
      if(!menu)airTrace(s);
      for(let j=0;j<8;j++){
        const a=w*(.36+noise(j)*.45)+Math.sin(.1*t+j)*24, b=205+noise(52+j)*132+Math.sin(t+j)*6;
        const r=3+noise(j*8)*9, v=Math.sin(t*2.8+j)*r*.42;
        line('#2a4961b3',1.75,a-r,b+v,a-r*.42,b-1,a,b+3,a+r*.5,b-2,a+r,b+v);
      }
      if (!menu && !path && s.state==='flying') path=aim(s);
      if(menu||s.state==='flying')course(s,path);
      if(!menu) {
        if(spark && t-spark.at<.53){
          const u=(t-spark.at)/.53;
          c.globalAlpha=1-u;
          for(let i=0;i<36;i++){
            const a=i/36*tau, r=(.7+noise(i)*.5)*focal*(.21+u*.79);
            const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
            line(i%2?'#fffef2':spark.color,3+noise(i)*4,pilotX+dx,pilotY+dy,
              pilotX+dx*1.15,pilotY+dy*1.15);
          }
          c.globalAlpha=1;
        }
        for(let i=0;i<86;i++){
          const a=noise(i)*tau, d=(noise(i*91)+z/110)%1, r=58+d*d*1000;
          const l=r*(s.boosting?.24:.063);
          line(s.boosting?'#fff5d5b5':'#ffffff66',1.5,center+Math.cos(a)*r,horizon+Math.sin(a)*r,
            center+Math.cos(a)*(r+l),horizon+Math.sin(a)*(r+l));
        }
      }
      c.save(); c.translate(pilotX,pilotY);
      const size=home?Math.min(1.54,w*(portrait?.00127:.00074)):Math.min(.52,w*.00071);
      c.rotate(bank);c.scale(size,size*(1+s.vy*.008));
      glider(bank,s.boosting,s.dive>=diveDepth,s.draft>0,paint);
      c.restore();
      if(!menu&&s.state==='flying')marker(path);
      if(!menu && (s.y<22||s.lift<18)){
        const r=c.createRadialGradient(center,480,125,center,480,Math.max(180,Math.min(w,860)*.68));
        r.addColorStop(0,'#ff422000');r.addColorStop(1,'#ff42205a');c.fillStyle=r;c.fillRect(0,0,w,900);
      }
    }
    function celebrate(type){
      spark=type?{at:time,color:type==='lift'?'#67ffd8':type==='gold'?'#ffd654':type==='kite'?'#d4acff':'#a2f6ff'}:null;
    }
    return {resize,draw,celebrate,preview};
  }
  root.GlideScene = scene;
})(globalThis);
