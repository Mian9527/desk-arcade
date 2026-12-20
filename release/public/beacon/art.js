'use strict';
const Harbor = (() => {
  const B=Beacon, tau=Math.PI*2;
  let c;
  const start=(x,y,r=0,s=1)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,s)};
  const end=()=>c.restore();
  function paint(fill,line,w=1) {
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
  }
  function oval(x,y,a,b,fill,line,w) {
    c.beginPath(); c.ellipse(x,y,a,b,0,0,tau);paint(fill,line,w);
  }
  function poly(coords,fill,line,w) {
    c.beginPath();
    for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
    if(fill)c.closePath();
    paint(fill,line,w);
  }
  function glow(x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'a0');g.addColorStop(1,color+'00');
    oval(x,y,r,r,g);
  }
  function label(str,x,y,color,size=16) {
    c.font='bold '+size+'px "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif';c.textAlign='center';c.fillStyle=color;c.fillText(str,x,y);
  }
  function path(d,fill,line,w) {
    c.beginPath();
    c.moveTo(d[0],d[1]);
    for(let j=2;j<d.length;j+=4)c.quadraticCurveTo(d[j],d[j+1],d[j+2],d[j+3]);
    if(fill)c.closePath();
    paint(fill,line,w);
  }
  function arc(x,y,r,a,b,color,w=1) {
    c.beginPath();c.arc(x,y,r,a,b);paint(null,color,w);
  }
  function spark(x,y,z,color) {
    start(x,y,0,z);poly([-7,0,-1,-1,0,-8,1,-1,7,0,1,1,0,8,-1,1],color);end();
  }
  function pine(x,y,h,tint){
    start(x,y,0,h/48);
    poly([-2,-12,-2,2,2,2,2,-12],'#5c4235');
    for(let i=0;i<3;i++){
      const w=13-i*3,sy=-6-i*11;
      poly([-w,sy,0,sy-24,w,sy],'#0f383e');
      poly([-w,sy,0,sy-24,0,sy-3],tint);
      poly([-w+1,sy,0,sy-24,-4,sy-9],'#89d5a78c');
    }
    end();
  }
  function building(x,y,scale){
    start(x,y,0,scale);
    oval(3,3,23,5,'#09172d90');
    poly([-18,1,-18,-18,-8,-26,4,-18,4,1],'#ffd49c','#302f41',1.5);
    poly([3,-15,19,-15,19,0,3,1],'#906255');
    poly([-22,-15,-9,-30,10,-30,23,-15,2,-15,-9,-25,-17,-15],'#bb574a','#442e40',2);
    poly([-21,-16,-9,-30,10,-30],null,'#ffc577',2);
    poly([-11,1,-11,-13,-5,-13,-5,1],'#3c2e40');
    for(const px of [-15,0,9,15])oval(px,-9,1.7,2.6,'#fff5ac');
    glow(7,-9,15,'#ffb951');end();
  }
  function stone(x,y,size) {
    start(x,y,0,size);
    oval(0,3,11,5,'#0b30489a','#92fff260',1.5);
    poly([-9,2,-6,-5,-1,-8,7,-5,9,1,3,4,-4,4],'#182e47');
    poly([-9,2,-6,-5,0,-8,7,-5,1,0,-4,1],'#44617b');
    poly([-6,-5,0,-8,4,-6,-1,-4],'#73959c');
    end();
  }
  function island(x,y,size,map,rnd,cliff=false) {
    start(x,y,0,size);
    const ring=[];
    const count=cliff?19:15;
    for(let j=0;j<count;j++){
      const a=j*tau/count,r=39+rnd()*(cliff?24:13);
      ring.push(Math.cos(a)*r,Math.sin(a)*r*.76);
    }
    const top=map.rock;
    for(const [dy,z,color] of [[12,1.35,'#78fff422'],[10,1.20,'#67f6de4a'],[11,1.09,'#c6fff0b3'],[11,1.04,'#061b32'],[6,1.02,'#253d50']]){
      start(0,dy,0,z);poly(ring,color);end()
    }
    for(let j=0;j<ring.length/2;j+=2){
      const x=ring[j],y=ring[j+1],nx=ring[j+2],ny=ring[j+3];
      poly([x,y,nx,ny,nx+1,ny+7,x+1,y+10],['#1f394e','#324962','#496175','#172d44'][Math.floor(rnd()*4)]);
      poly([x,y,x+1,y+10],null,'#97b4ad50',1.4);
    }
    poly(ring,'#577678');
    start(-1,-2,0,.97);poly(ring,top,'#91c9a578',1.8);end();
    for(let i=0;i<21;i++){
      const a=rnd()*tau,r=26+rnd()*14,tx=Math.cos(a)*r,ty=Math.sin(a)*r*.69;
      oval(tx,ty,2+rnd()*6,1+rnd()*3,rnd()>.4?'#16354756':'#b8edb044');
    }
    if(!cliff){
      for(let i=0;i<2;i++){
        const a=rnd()*tau,r=54+rnd()*10;
        stone(Math.cos(a)*r,Math.sin(a)*r*.81,.37+rnd()*.51);
      }
      if(rnd()>.35){
        const side=rnd()>.5?1:-1;
        pine(28*side,-13,19+rnd()*12,'#398674');
        pine(37*side,-5,13+rnd()*10,'#419d82');
      }
    }
    end();
  }
  function pier(x,y,angle,w) {
    start(x,y,angle);
    poly([0,1,w,1],null,'#03162b99',16);
    for(let i=0;i<w;i+=5)poly([i,-7,i,6],null,i%10?'#935d46':'#b38056',4);
    for(const k of [-6,6]){
      poly([0,k,w,k],null,'#e7bc7b',1);
      for(let i=0;i<w;i+=16)oval(i,k,2.5,2,'#432c38','#ddac6a',1);
    }
    end();
  }
  function sail(x,y,z,lit) {
    start(x,y,0,z);
    oval(-2,5,48,7,'#05243894');
    path([-43,2,-22,0,-4,5,9,8,37,4],null,'#9fe2dc9c',1.6);
    poly([-35,-7,33,-9,22,2,-22,2],'#133041','#7892a0',1.6);
    poly([-32,-6,29,-8,21,-4,-27,-3],'#c18355');
    poly([-4,-8,-4,-61],null,'#24364a',3);
    poly([-4,-55,-4,-47,-21,-51],'#e37e56');
    path([-8,-48,-22,-28,-30,-12,-19,-14,-8,-11],'#96bbbf','#325469',1.4);
    path([-1,-52,24,-35,25,-15,7,-19,-1,-12],lit?'#ffe5b3':'#92a4bb','#24455e',1.6);
    path([-1,-50,12,-32,11,-17,2,-15,-1,-12],lit?'#da966a':'#607990');
    if(lit){
      oval(-19,-8,3,3,'#fff4b7');
      glow(-19,-8,20,'#ffab4d');
      for(let j=0;j<4;j++)oval(-19+Math.sin(j*6)*5,9+j*5,11-j*2,1.3,'#fde3986e');
    }
    end();
  }
  function skeleton(x,y,rot,z) {
    start(x,y,rot,z);
    oval(0,2,94,27,'#0a344389');
    const bone='#a2c9bf';
    path([-84,0,-23,-7,53,2],null,'#315362',10);
    path([-84,0,-23,-7,53,2],null,bone,5);
    for(let i=0;i<10;i++){
      const a=30-10*i,h=29-Math.abs(i-2)*2.75;
      for(const n of [-1,1]){
        path([a,0,a+3,h*n*.72,a-9,h*n],null,'#244c58',6.4);
        path([a,0,a+3,h*n*.72,a-9,h*n],null,bone,3.6);
      }
      oval(a,-1,3,5,'#d9dac2');
    }
    poly([38,-7,51,-18,86,-5,88,3,51,16,38,8],bone,'#305761',2);
    for(const n of [-1,1]){
      poly([51,n*6,52,n*12,61,n*6],'#274554');
      poly([60,n*3,81,n*2],null,'#446772',2);
    }
    end();
  }
  function basalt(x,y,z) {
    start(x,y,0,z);
    oval(0,0,40,9,'#516293','#8ac2de9a',2);
    for(const [px,py,k] of [[-18,0,.55],[2,0,1],[20,1,.37]]){
      start(px,py,0,k);
      poly([-18,0,-3,-68,7,-54,17,-3,6,3],'#162946','#8792cb',1.6);
      poly([-18,0,-3,-68,1,-44,-6,-16],'#55649b');
      poly([-3,-68,7,-54,14,-20,4,-39],'#2a4078');
      poly([0,-48,3,-26,-1,-21,4,-8],null,'#8dbeee',1.4);
      end();
    }
    end();
  }
  function landmarks(m,rnd) {
    if(m===0){
      sail(428,574,1.1,true);sail(515,598,.64,true);
      for(let i=0;i<8;i++){
        const a=1.04+i*.58;
        stone(965+Math.cos(a)*57,118+Math.sin(a)*31,.7+Math.sin(i*.45)*1.05);
      }
      sail(969,124,.78,true);
      pier(40,13,.78,66);sail(108,64,.51,false);
    } else if(m===1){
      skeleton(343,53,.12,.97);
      skeleton(555,462,-.45,.72);
      for(let i=0;i<11;i++)stone(84+rnd()*178,617+rnd()*33,.42+rnd()*.87);
      sail(174,608,.81,false);
      basalt(995,138,1.08);
    } else {
      basalt(231,50,.96);basalt(290,57,.55);
      basalt(986,466,1.2);basalt(1028,452,.58);
      sail(468,635,.64,false);
      for(let i=0;i<8;i++)stone(80+rnd()*270,632+rnd()*27,.45+rnd()*.8);
      sail(682,122,.66,true);
    }
  }
  function background(map,scale) {
    const buffer=document.createElement('canvas');
    buffer.width=Math.round(1080*scale);buffer.height=Math.round(660*scale);
    c=buffer.getContext('2d');c.scale(scale,scale);
    c.lineJoin='round';c.lineCap='round';
    const m=B.maps.indexOf(map);
    let seed=168+471*m;
    function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
    const g=c.createLinearGradient(0,0,240,710);
    map.sea.forEach((v,i)=>g.addColorStop(i/2,v));
    c.fillStyle=g;c.fillRect(0,0,1080,660);
    for(const [x,y] of map.pads){
      glow(x,y,150,['#17ac9c','#47bba0','#7785e8'][m]);
      for(let j=0;j<14;j++){
        const side=rnd()*tau,r=52+rnd()*55;
        oval(x+Math.cos(side)*r,y+Math.sin(side)*r*.79,4+rnd()*20,2+rnd()*7,'#5ee2ce13');
      }
    }
    // Shadowed pockets in deep water, moon flecks, and shoals.
    for(let i=0;i<58;i++)oval(rnd()*1080,rnd()*660,16+rnd()*110,12+rnd()*45,'#041a3012');
    for(let i=0;i<950;i++){
      const x=rnd()*1080,y=rnd()*660,w=rnd()*29;
      poly([x,y,x+w*.42,y-1-rnd()*1.5,x+w,y,x+w*.61,y+.5],i%4?'#7ef7ed1d':'#94f3f432');
    }
    for(const [x,y,z] of [[4,-10,1.6],[86,-16,.95],[1051,0,1.76],[962,-21,1.13],[4,666,1.91],[90,679,.83],[1056,670,1.9],[964,681,1.16]]){
      island(x,y,z,map,rnd,true);
      for(let i=0;i<7;i++)pine(x+rnd()*69-34,y+rnd()*30,28+rnd()*45,'#317565');
    }
    for(let i=0;i<10;i++)stone(rnd()*1080,rnd()*660,.5+rnd()*.63);
    landmarks(m,rnd);
    // Charted channels share a single silhouette where routes converge.
    for(const [width,color] of [[74,'#30ddf513'],[57,'#75e3e22b'],[51,'#a4fff763'],[48,'#155d72'],[43,'#0e4862'],[34,'#103554']]){
      c.beginPath();
      for(const line of map.lines){
        c.moveTo(line.list[0].x,line.list[0].y);
        for(const p of line.list)c.lineTo(p.x,p.y);
      }
      paint(null,color,width);
    }
    const marked=[];
    for(const line of map.lines){
      for(let d=8;d<line.length-50;d+=18){
        const p=B.point(line,d);
        if(marked.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<13))continue;
        marked.push(p);
        start(p.x,p.y,p.angle);
        poly([-3,0,3,0],null,'#bfedff7a',2);
        const side=rnd()>.5?1:-1;
        poly([-2,side*18,rnd()*15,side*18],null,'#6cfff931',1.4);end();
      }
    }
    for(const [x,y] of map.pads)island(x,y,1,map,rnd);
    const {x,y}=map.lines[0].list.at(-1);
    pier(x+36,y+31,2.0,48);
    island(x+88,y+7,2.03,map,rnd,true);
    island(x+34,y,1.13,map,rnd,true);
    for(const [dx,dy,h] of [[67,-21,49],[89,-43,71],[102,-24,62],[84,36,33],[60,48,20]])pine(x+dx,y+dy,h,'#388b6e');
    building(x+74,y+12,.87);
    return buffer;
  }
  function lamp(x,y,time,s,v) {
    start(x+25,y);
    const color=s.hp<=3?'#ff695d':B.lenses[s.lens].color;
    const aim=v.aim&&v.cursor;
    const theta=aim?Math.atan2(aim.y-y+79,aim.x-x-25):Math.PI+Math.cos(time*.47)*.62;
    start(0,-79,theta);
    const g=c.createLinearGradient(0,0,445,0);
    g.addColorStop(0,color+(s.light>=100?'95':'58'));g.addColorStop(1,color+'00');
    poly([0,0,445,-86,445,86],g);
    poly([0,0,398,-22,398,25],g);end();
    oval(2,4,35,13,'#05163093');
    oval(0,1,28,10,'#30435b','#11263b',1.5);
    const wall=c.createLinearGradient(-23,0,23,0);
    for(const [at,col] of [[0,'#f4d28e'],[.42,'#fff5dc'],[.44,'#eedbb7'],[.71,'#c8c6bb'],[.72,'#67839a'],[1,'#425271']])wall.addColorStop(at,col);
    path([-24,-2,-18,-33,-14,-62,0,-64,14,-62,18,-32,24,-2,0,11,-24,-2],wall,'#152d45',2);
    path([-16,-49,0,-44,16,-49,18,-40,19,-32,0,-26,-19,-32,-18,-40,-16,-49],'#e85845');
    path([-22,-16,0,-11,22,-16,23,-12,23,-8,0,-2,-23,-8,-22,-12,-22,-16],'#e85845');
    poly([3,-61,15,-61,23,-3,7,2],'#261f446b');
    path([-12,2,-12,-3,-12,-12,-6,-21,0,-12,0,-6,0,3,-6,3,-12,2],'#372e40','#ffe0a4',1);
    poly([-10,-11,-2,-11,-2,-6,-10,-6],'#ffd27b');
    for(const j of [-54,-25])poly([-5,j-3,-1,j-3,-1,j+3,-5,j+3],'#203554');
    oval(0,-63,21,5,'#112739','#0a1930',2);
    for(let i=-20;i<22;i+=8)poly([i,-61,i,-71],null,'#152737',2);
    poly([-20,-71,20,-71],null,'#ffcb86',1.7);
    poly([-13,-67,-13,-90,13,-90,13,-67],'#fff1a9','#112536',3);
    poly([-21,-90,0,-107,21,-90],'#ed6654','#411f37',2);
    poly([0,-107,21,-90,3,-90],'#912f43');
    poly([0,-105,0,-122],null,'#192b45',2.4);
    poly([1,-121,17,-118+Math.sin(time*3)*1.6,1,-114],'#ff7858');
    glow(0,-79,43+s.light*.19+Math.sin(time*3)*4,color);
    spark(0,-79,1.55,'#fffbe0');
    poly([-35,-79,35,-79],null,'#fff6ca9c',1.3);
    end();
  }
  function turret(x,y,t,scale=1) {
    const color=B.towers[t.kind].color;
    start(x,y,0,scale);
    if(t.star){
      glow(0,0,51,color);
      for(let j=0;j<10;j++){
        start(0,0,tau*j/10);
        poly([-4,-29,0,-37,4,-29],'#ffc45d','#452e2d',1);
        end();
      }
    }
    oval(0,5,33,25,'#07162e');
    oval(0,0,32,24,'#31475c',color,2);
    oval(0,-3,26,20,'#182e43',t.level===3?'#ffdd90':'#92adbb',2);
    for(let n=0;n<8;n++){
      const a=n*tau/8;
      oval(Math.cos(a)*29,Math.sin(a)*21,1.6,1.6,t.level>=2?'#ffe4ab':'#ced8d6')
    }
    glow(0,-10,37,color);
    if(t.kind===0||t.kind===2) {
      const cannon=t.kind===2;
      const recoil=Math.max(0,(t.cool||0)/B.towers[t.kind].delay-.79)*19;
      start(0,-9,t.angle);
      c.translate(-recoil,0);
      if(cannon){
        if(t.path===1)for(const k of [-1,1])poly([-8,k*13,3,k*20,8,k*10],'#ffbc52','#974232',1.5);
        if(t.path===2)oval(0,0,18,18,null,'#9ef1ff',3);
        poly([-11,-13,24,-10,24,10,-11,13],'#526079','#111e37',3);
        poly([2,-8,21,-7,21,-3,2,-4],'#8b9db4');
        poly([19,-12,28,-12,28,12,19,12],color,'#49243a',2);
        oval(-7,0,13,14,'#2d3549','#ffba70',3);
        oval(-7,0,7,7,color);
      } else {
        poly([-15,-5,19,-5,19,5,-15,5],'#b77c4c','#273046',3);
        for(const n of [-1,1]){
          poly([-10,n*22,9,n*12,13,0],null,'#ffe6a2',4);
          poly([-9,n*22,-16,0],null,'#ffecd3',1.4);
        }
        poly([-19,0,22,0],null,'#fff8d4',3);
        poly([32,0,16,-7,19,0,16,7],color);
        if(t.path===1)poly([21,0,29,-5,37,0,29,5],'#ffea97','#9c6939');
        if(t.path===2)for(const n of [-1,1])poly([-11,n*12,20,n*12,15,n*9],null,'#fffcd4',2.5);
      }
      end();
    } else if(t.kind===1) {
      if(t.path===2)arc(0,-12,24,-3.3,-.1,"#fbcbff",3);
      for(let i=-1;i<=1;i++){
        start(i*9,-13-i*i*2,i*.64,i ? .68 : 1);
        poly([0,-25,12,-4,0,18,-12,-4],color,'#145582',2);
        poly([0,-25,-11,-4,0,12],'#e4ffff');
        poly([0,12,0,-5,11,-4],'#268bd1');end()
      }
    } else {
      if(t.path===1)for(const n of [-1,1]){
        poly([n*13,0,n*20,-23],null,'#9a8bcf',3);
        oval(n*20,-23,4,4,'#efdeff',color,2);
      }
      poly([-15,3,-4,-30,4,-30,15,3],'#647199','#18233e',2);
      for(let i=0;i<3;i++)oval(0,-6-i*7,17-i*3,4,'#46328d',color,2);
      oval(0,-31,10,10,t.path===2?'#ffe695':'#efe1ff',color,3);
      glow(0,-31,21,color);
      poly([-7,-32,4,-39,1,-32,7,-32,-4,-24,0,-32],'#954ee0');
    }
    for(let j=0;j<t.level;j++){
      const px=(j-(t.level-1)*.5)*12;
      poly([px-6,21,px,15,px+6,21,px,27],t.path===2?'#fafaff':color,'#0b1f36',2);
    }
    if(t.star){
      oval(-25,-20,11,11,'#0e1832','#ffe294',1.7);
      label(String(t.star),-25,-15,'#ffe294',14);
    }
    end();
  }
  function whale(flap,color) {
    for(const n of [-1,1]){
      path([-19,0,-35,n*4,-43,n*(19+flap*.5),-27,n*21,-18,n*7],color,'#402041',2);
      path([-9,n*8,-16,n*26,-5,n*28,6,n*24,7,n*10],'#763563',color,1.6);
    }
    path([-31,0,-19,-5,-7,-13,21,-24,29,-6,33,14,14,16,-10,20,-19,6,-27,3,-31,0],'#492e60',color,2.4);
    path([-24,0,1,-11,15,-10,24,-6,25,0,12,0,3,4,-13,-1,-24,0],'#955281');
    for(let i=0;i<3;i++)poly([-16+i*6,0,-10+i*6,-6,-11+i*6,0,-10+i*6,6],color);
    for(const n of [-1,1]){
      oval(16,n*11,4,2,'#fff596');
      path([22,n*8,27,n*5,27,0],null,'#ffd2b4',2);
    }
  }
  function squid(flap,color) {
    for(let i=-3;i<=3;i++){
      const y=i*4.6;
      path([-4,y*.6,-21,y*1.8+flap,-30,y*1.55,-38,y*1.26,-41+Math.abs(i)*4,y*2-flap],null,'#281534',5);
      path([-4,y*.6,-21,y*1.8+flap,-30,y*1.55,-38,y*1.26,-41+Math.abs(i)*4,y*2-flap],null,color,2.7);
    }
    path([-17,0,-15,-20,9,-18,21,-15,27,0,21,16,9,18,-15,20,-17,0],'#622e81',color,2);
    path([-13,0,2,-16,17,0,2,16,-13,0],'#a25cd0');
    for(const n of [-1,1]){
      poly([4,n*3,8,n*12,15,n*11,14,n*6],'#331947');
      oval(11,n*8,2.8,2.5,'#ffdc8b');
    }
    spark(-2,0,1,'#f6dfff');
  }
  function serpent(flap,color,big) {
    const line=[-38,-flap*2,-27,11+flap,-15,0,-9,-8-flap*.9,4,0];
    path(line,null,'#101934',big?14:8);
    path(line,null,color,big?11:5);
    path(line,null,'#4166a1',big?6:2);
    for(const n of [-1,1]){
      if(big){
        poly([10,n*5,-6,n*19,-1,n*9,-14,n*14,0,n*3],'#397bc2',color,1.5);
        path([14,n*7,7,n*21,-2,n*22],null,'#ffe5a4',1.7);
      }
      poly([3,0,-5,n*10,12,n*8,21,n*3,20,0],'#214776',color,1.5);
      oval(11,n*5,2.6,1.5,'#fff0ab');
    }
    poly([-7,0,5,-3,1,0,8,1,0,6,2,2],color);
  }
  function animal(type,flap,color){
    if(type==='abyss')return whale(flap,color);
    if(type==='kraken')return squid(flap,color);
    if(type==='wyrm'||type==='eel')return serpent(flap,color,type==='wyrm');
    if(type==='shell'){
      for(const a of [-2.2,-1.4,-.6,.6,1.4,2.2]){
        start(0,0,a);poly([-5,12,2,21,5,10],'#ee6557',color,1.5);end();
      }
      oval(0,0,16,16,'#894756',color,2.4);
      arc(0,0,10,-1,4,color,2);arc(-2,2,6,1,6.2,color,2);
      oval(0,0,2,2,'#fff5c8');
      return;
    }
    if(type==='bell'){
      for(let k=-2;k<=2;k++){
        path([3,k*5,-9,k*8+flap,-14,k*6,-18,k*4,-24,k*6-flap],null,color,1.8);
      }
      path([-5,-14,6,-20,14,-8,21,5,9,13,3,17,-5,14,-1,0,-5,-14],'#235d67',color,2);
      path([0,-10,17,-6,10,7,0,13,0,-10],'#79f6a883');
      poly([0,-2,4,-2,4,-6,7,-6,7,-2,11,-2,11,2,7,2,7,6,4,6,4,2,0,2],'#faffde');
      return;
    }
    if(type==='crab'){
      for(const n of [-1,1]){
        for(let j=-10;j<10;j+=8)poly([j,0,j-2,n*15,j-8+flap*.4,n*18],null,color,3);
        poly([4,3*n,10,n*18,21,n*15,15,n*12,21,7*n],color,'#5e253f',1.7);
      }
      oval(0,0,12,15,'#633148',color,3);
      poly([-9,0,0,-9,6,0,0,9],color);
    } else if(type==='king'){
      for(const n of [-1,1]){
        poly([-1,0,-23,15*n,-12,3*n],'#79449b',color,2);
        poly([1,n*8,-6,n*23,16,n*9],color,'#442453',1.5);
      }
      poly([-20,0,-4,-12,12,-9,18,0,12,9,-4,12],'#4d2f7d',color,2);
      poly([-13,0,-6,-6,2,0,-6,6],color);
      poly([9,-9,19,-13,16,-6,23,0,16,6,19,13,9,9],'#ffcf70','#644948',1.5);
    } else {
      const thin=type!=='wisp',w=thin?10:22;
      for(const n of [-1,1]){
        path([12,0,3,n*(w+flap*.6),-13+flap,n*(w+2),-6,n*(w-7),-10,0],color,'#123049',1.6);
        if(thin)poly([-9,0,-24,n*10,-21,0],color);
      }
      poly([-21,0,-5,-10,11,-8,19,0,11,8,-5,10],'#183050',color,2);
      poly([-16,0,-2,-4,7,0,-2,4],color);
    }
    for(const n of [-1,1])oval(10,4*n,2.4,2.4,'#fffcc6');
  }
  function creature(u,time,focused) {
    if(u.hp<=0)return;
    const b=B.foes[u.type],r=b.boss?1.4:b.elite?1.15:u.type==='fry' ? .69 : .94;
    const color=u.blink?'#ffffff':b.color;
    if(u.haste||b.boss)glow(u.x,u.y,62,b.color);
    start(u.x,u.y,u.angle,r);
    oval(-5,4,22,14,'#030b248c');
    const flap=Math.sin(time*7+u.d*.022)*4;
    const wake=u.haste?1.7:1;
    poly([-15,-8,-38*wake,-9+flap,-16,-4,-34*wake,2+flap,-16,7,-38*wake,10+flap,-11,10],color+'60');
    animal(u.type,flap,color);
    end();
    if(u.slow||u.stun)oval(u.x,u.y,22*r,21*r,null,u.stun?'#ffe597':'#74edff',2);
    if(u.brittle)oval(u.x,u.y,25*r,24*r,null,'#bbf8ff',1);
    if(u.sealed&&u.type==='shell')spark(u.x,u.y,1.3,'#ffe88d');
    if(u.burn)for(let j=0;j<4;j++){
      const a=time*2+j*1.58;
      spark(u.x+Math.cos(a)*16,u.y+Math.sin(a)*15,.7,'#ffad54');
    }
    if(u.bounty)star(u.x,u.y-35*r,7,'#ffd262');
    if(u.charge){
      const ratio=1-u.charge/B.warningTime;
      arc(u.x,u.y,50,0,tau,'#311633',5);
      arc(u.x,u.y,50,-tau*.25,-tau*.25+ratio*tau,'#ff8965',5);
      arc(u.x,u.y,55+Math.sin(13*time)*4,0,tau,'#ffd590b8',1.5);
    }
    if(focused){
      for(let j=0;j<4;j++){
        start(u.x,u.y,j*tau/4+time*.35,r);
        poly([-8,-28,0,-24,8,-28],null,'#061a31',6);
        poly([-8,-28,0,-24,8,-28],null,'#fff5ad',3);
        end();
      }
    }
    if(u.hp<u.max||b.elite){
      const w=b.boss?62:b.elite?40:31;
      const y=u.y-(b.boss?44:26)*r;
      c.fillStyle='#05162c';c.fillRect(u.x-w/2,y,w,6);
      c.fillStyle=b.elite?'#ff799d':color;c.fillRect(u.x-w/2+1,y+1,(w-2)*u.hp/u.max,4);
    }
  }
  function star(x,y,r,color){
    const pts=[];
    for(let i=0;i<10;i++){
      const a=i*tau/10-tau/4,z=i%2?r*.56:r;
      pts.push(x+Math.cos(a)*z,y+Math.sin(a)*z);
    }
    poly(pts,color,'#59361f',1.5)
  }
  function shaft(line,color,width,opacity){
    start(line.ox,line.oy,Math.atan2(line.dy,line.dx));
    c.globalAlpha*=opacity;
    poly([0,-width,1280,-width,1280,width,0,width],color+'32');
    for(const n of [-1,1])poly([0,n*width,1280,n*width],null,color,2);
    poly([0,0,1280,0],null,color,5);
    end();
  }
  function effect(f,base) {
    const k=f.ttl/f.life,t=1-k;
    start(f.x,f.y);
    c.globalAlpha=Math.min(1,k*2);
    if(f.kind==='ray'||f.kind==='arc') {
      const dx=f.tx-f.x,dy=f.ty-f.y,pts=[0,0];
      if(f.kind==='arc')for(let i=1;i<7;i++)pts.push(dx*i/7+Math.sin(i*7+k)*10,dy*i/7+Math.cos(i*5+k)*10);
      pts.push(dx,dy);
      poly(pts,null,f.color+'64',f.heavy?12:7);
      poly(pts,null,f.color,f.heavy?7:4);
      poly(pts,null,'#ffffff',1.3);
      spark(dx,dy,1.6*k,'#fffbd1');
    } else if(f.r){
      if(f.kind==='light'){
        if(f.lens===1){
          c.translate(-f.x,-f.y);shaft(f,f.color,f.r,.9);
          poly([f.ox,f.oy,f.ox+1280*f.dx,f.oy+1280*f.dy],null,'#fff8aece',50*k);
          end();return
        }
        poly([base.x+25-f.x,base.y-78-f.y,0,0],null,f.color+'88',26*k);
        poly([base.x+25-f.x,base.y-78-f.y,0,0],null,'#fff9df',9*k);
        glow(0,0,f.r*1.4,f.color);
      }
      const radius=f.r*(1-k*k);
      oval(0,0,radius,radius,f.color+'1f',f.color,2.6);
      for(let i=0;i<10;i++){
        const a=tau*(i/10+t*.07);
        if(f.kind==='heal'){
          const x=Math.cos(a)*radius*.7,y=Math.sin(a)*radius*.7;
          poly([x-4,y,x+4,y],null,f.color,2);poly([x,y-4,x,y+4],null,f.color,2);
        }else if(f.kind==='break'||f.kind==='forge'||f.kind==='light'){
          spark(Math.cos(a)*radius,Math.sin(a)*radius,1.7*k,'#ffefaa');
        }else if(f.kind==='splash'){
          start(0,0,a);
          poly([0,radius,2,radius*.75,-2,radius*.65],f.ice?'#d2feff':'#fff0a4');end();
        }
      }
    } else {
      for(let j=0;j<10;j++){
        const r=(f.large?58:34)*t;
        const x=Math.cos(j*.628)*r,y=Math.sin(j*.628)*r;
        oval(x,y,2.4,2.4,f.color);
      }
      label(f.coin?'+'+f.coin:'−'+f.loss,0,-8-36*t,f.coin?'#ffdc88':'#ff786d',f.large?25:18);
    }
    end();
  }
  function ring(x,y,r,color) {
    oval(x,y,r,r,color+'18',color+'af',2);
    c.setLineDash([4,9]);oval(x,y,r-5,r-5,null,color+'95',1.5);c.setLineDash([]);
  }
  function zone(z,time) {
    start(z.x,z.y,time*.85);
    if(z.kind==='moon'){
      c.globalAlpha=Math.min(1,z.ttl);
      oval(0,0,z.r,z.r,'#63c7ff23','#9df7fff0',1.8);
      glow(0,0,z.r,'#336483');
      for(let j=0;j<4;j++){
        start(0,0,tau*j/4);
        path([5,8,-50,-77,6,-161,65,-144,131,-93],null,'#aefffc73',4);
        for(let i=0;i<4;i++){
          const a=time+i,r=z.r*(i+1)/5;
          arc(0,0,r,a,a+.5,'#a3ecffab',2);
        }
        spark(25,118,1.5,'#aefaff');
        end();
      }
    }else{
      oval(0,0,z.r,z.r,'#fc6d5725','#ffd1758f',1.5);
      arc(0,0,z.r*z.ttl/.55,0,tau,'#ffc35cbd',2);
    }
    end();
  }
  function icon(canvas,kind){
    c=canvas.getContext('2d');c.lineJoin='round';
    turret(48,57,{kind,level:1,angle:-.68},1.24);
  }
  function portrait(canvas,type) {
    c=canvas.getContext('2d');c.lineJoin='round';c.lineCap='round';
    const b=B.foes[type];
    start(54,45,-.23,b.boss?1.1:1.45);
    glow(0,0,30,b.color);
    animal(type,2,b.color);
    end();
  }
  function scene(s,time) {
    const id=B.weather(s)?.id;
    if(id==='fog'){
      for(let j=0;j<12;j++){
        start((j*371+time*24)%1580-245,(j*51+time*3)%688,.11);
        c.globalAlpha=.38;c.scale(1,.3);glow(0,0,284,'#d2e4f0');end();
      }
    }else if(id==='aurora'||id==='red'||id==='moon'){
      const hue={aurora:'#7dffb5',red:'#ff4968',moon:'#b7e6ff'}[id];
      start(0,0);c.globalAlpha=.39;
      for(let j=0;j<7;j++){
        start(j*185,330+280*Math.cos(time*.5+j*.6),.64);
        c.scale(1,4);glow(0,0,176,hue);end();
      }
      end();
    }else if(id==='rain') {
      for(let j=0;j<100;j++){
        const x=((j*229-time*140)%1100+1100)%1100,y=(j*151+time*480)%690;
        poly([x,y,x-5,y+16],null,'#d2fbff4d',1.4);
      }
    }
    for(let j=0;j<75;j++){
      const x=(j*317+time*(id==='current'?44:8))%1100,y=(j*47)%660;
      c.globalAlpha=(1+Math.sin(j+time*1.6))*.24;
      poly([x,y,x+7,y+1,x+15,y-1],null,'#8de4e5',1.6);
      if(j%7===0)spark(x,y,.68,'#fcffc6');
    }
    c.globalAlpha=1;
  }
  function routes(map,s,v,time) {
    const arrows=[],ready=s.phase==='ready';
    for(const [index,line] of map.lines.entries()){
      const entry=v.forecast?.lanes[index];
      const color=entry?.boss?'#ff7b94':entry?.bounty?'#ffcd62':'#9bedf9';
      if(ready&&(entry?.boss||entry?.bounty)){
        c.setLineDash([9,14]);c.lineDashOffset=-time*25;
        poly(line.list.flatMap(a=>[a.x,a.y]),null,color+'ad',3.5);
        c.setLineDash([]);c.lineDashOffset=0;
      }
      for(let d=48+time*24%155;d<line.length-45;d+=155){
        const p=B.point(line,d);
        if(arrows.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<97))continue;
        arrows.push(p);start(p.x,p.y,p.angle);
        poly([-5,-6,2,0,-5,6],null,ready?color:'#b6f9ffa8',3);end();
      }
      start(20,line.list[0].y);
      for(let i=0;i<2;i++)poly([i*10-6,-9,i*10+2,0,i*10-6,9],null,'#ff9e7b',4);
      if(ready&&entry){
        const warn=entry.boss||entry.bounty;
        poly([-20,-18,33,-18,48,0,33,18,-20,18],'#0b2238',color,1.6);
        const alternate=v.forecast.gate?.lane===index?v.forecast.shortcuts:0;
        label('×'+(entry.count-alternate),7,7,warn?color:'#fff1cd',20);
        if(warn)star(37,-12,10,color);
      }
      end();
    }
  }
  function drawRift(gate,s,v,time) {
    if(!gate||s.riftClosed)return;
    const live=s.phase==='running';
    if(live&&!s.queue.some((u,i)=>i>=s.sent&&u.rift))return;
    const aimed=v.aim&&v.cursor&&B.lit(s,gate,v.cursor);
    start(gate.x,gate.y);
    const color=aimed?'#fff0a7':'#ffb5f2';
    glow(0,0,62,'#fa60dd');
    oval(0,0,32,32,'#341943',color,2);
    start(0,0,-time*1.6);
    for(let j=0;j<4;j++){
      c.rotate(tau/4);
      path([0,-4,-27,-12,-9,-24,4,-32,18,-19],null,'#cb65e4',4);
      arc(0,0,38,.04,1.14,color,2.5);
      spark(12,-25,.9,color);
    }
    end();
    if(live){
      oval(0,0,10,10,'#160e34');
      spark(0,0,1.05,color);
    }else{
      oval(0,0,20,19,'#30173c');
      label('×'+v.forecast.shortcuts,0,7,color,19);
    }
    end();
  }
  function pad(x,y,t,on,moving,time){
    if(on||moving){
      const tint=on?'#fff5b4':'#9bffe9';
      oval(x,y,39,35,null,tint,2.5);
      for(let j=0;j<4;j++)arc(x,y,43,time+tau*j/4,time+tau*j/4+.43,tint,2.8);
    }
    if(t)turret(x,y,t);
    else{
      oval(x,y,27,24,on?'#388a8d':'#102d42de',on?'#fff5b4':'#97dbcd',2);
      oval(x,y,23,20,null,'#65b8ad6e',1);
      const color=on?'#fff5b4':'#b6eee2';
      poly([x-9,y,x+9,y],null,color,4);poly([x,y-9,x,y+9],null,color,4);
    }
  }
  let cache,previous;
  function draw(canvas,s,v,time){
    const map=B.maps[s.map],scale=canvas.width/1080;
    if(previous!==map||cache.width!==canvas.width){cache=background(map,scale);previous=map}
    c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,0);
    c.drawImage(cache,0,0,1080,660);
    c.lineCap=c.lineJoin='round';
    const base=map.lines[0].list.at(-1);
    scene(s,time);routes(map,s,v,time);lamp(base.x,base.y,time,s,v);
    for(const z of s.zones)zone(z,s.time);
    const sel=v.selected>=0?v.selected:v.hover;
    if(sel>=0&&!v.aim&&!v.moving){
      const t=s.towers[sel]||{kind:v.kind,level:1,path:0};
      const [x,y]=map.pads[sel],r=B.stats(s,t).range,col=B.towers[t.kind].color;
      ring(x,y,r,col);
      c.save();c.beginPath();c.arc(x,y,r,0,tau);c.clip();
      for(const line of map.lines)poly(line.list.flatMap(p=>[p.x,p.y]),null,col+'66',8);
      c.restore();
      if(s.perks[6]&&s.towers[sel]){
        map.pads.forEach(([a,b],i)=>{
          if(s.towers[i]&&s.towers[i].kind!==t.kind&&Math.hypot(x-a,y-b)<=210)poly([x,y,a,b],null,'#fff0a1bf',3);
        });
      }
    }
    drawRift(v.forecast?.gate,s,v,time);
    map.pads.forEach(([x,y],i)=>pad(x,y,s.towers[i],!v.aim&&i===sel,v.moving,time));
    const focused=s.units.find(u=>u.id===s.focus);
    for(const u of s.units)if(u!==focused)creature(u,time,false);
    if(focused)creature(focused,time,true);
    for(const f of s.effects)effect(f,base);
    if(v.aim&&v.cursor){
      const {x,y}=v.cursor,lens=B.lenses[s.lens],line=B.beam(s,x,y);
      if(s.lens===1)shaft(line,lens.color,lens.radius,1);
      else{
        ring(x,y,lens.radius,lens.color);
        poly([line.ox,line.oy,x,y],null,'#fff6b683',3);
      }
      for(const u of s.units)if(B.lit(s,u,v.cursor,line))oval(u.x,u.y,21,21,null,'#fff7b0',2.4);
      oval(x,y,12,12,null,lens.color,3);
    }
  }
  return {draw,icon,portrait};
})();
