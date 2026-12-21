'use strict';
window.Painter=(()=>{
  const {clamp,angle,weather}=Rally;
  const colors=['#ffb71c','#40e9f4','#ff5260','#b098ff'];
  const palette=[
    ['#287f68','#3b956d','#103f47','#139fbb','#465662','#1b6671'],
    ['#ad6648','#c37e4b','#4f3741','#277388','#93604a','#6b4441'],
    ['#3d696a','#527d76','#17374a','#267496','#344557','#21455a'],
    ['#b6d9e2','#e6f4f8','#25516b','#3888ae','#7d98ac','#5485a3']
  ];
  let seed;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  function poly(c,color,...xy){
    c.fillStyle=color;c.beginPath();c.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.closePath();c.fill();
  }
  function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function dot(c,color,x,y,r){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function path(points,close=false){
    const p=new Path2D;
    points.forEach(({x,y},i)=>i?p.lineTo(x,y):p.moveTo(x,y));
    if(close)p.closePath();return p;
  }
  function line(c,p,color,w,dash=[]){
    c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash);c.stroke(p);c.setLineDash([]);
  }
  function prepare(t){
    if(t.art)return t.art;
    seed=t.id+20;
    const p=palette[t.id], edges=t.nodes.filter((_,i)=>i%5===0);
    const main=path(t.nodes.filter((_,i)=>i%2===0),true),spur=path(t.branch.filter((_,i)=>i%2===0));
    const island=[],shore=[],ripples=[],trees=[],rocks=[],specks=[],rails=[],flags=[];
    const water=t.nodes.concat(t.branch).filter((_,i)=>i%6===0);
    for(let s=0;s<t.L;s+=20){
      island.push(t.pose(s,-110-rand()*70));
      shore.push(t.pose(s,120+Math.cos(s*.008)*56+rand()*32));
      if(s%100===0){
        const side=Math.sin(s*.024)>0?1:-1;
        rails.push(t.pose(s,side*59));
      }
    }
    // Cut the fjord into the centre of the circuit. Rocks and trees are kept clear of both routes.
    const lake=path(island,true);
    for(let i=0;i<1350;i++){
      const x=rand()*2850-930,y=rand()*2310-1520;
      ripples.push([x,y,rand()*44+6]);
    }
    function contains(loop,x,y){
      let inside=false;
      for(let i=0,j=loop.length-1;i<loop.length;j=i++){
        const a=loop[i],b=loop[j];
        if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
      }
      return inside;
    }
    for(let i=0;i<2900;i++){
      const x=rand()*2770-930,y=rand()*2220-1540;
      if(water.some(a=>(x-a.x)**2+(y-a.y)**2<88*88))continue;
      if(!contains(shore,x,y)||contains(island,x,y))continue;
      const v={x,y,h:15+rand()*44,w:rand()};
      if(v.w<.19)rocks.push(v);else trees.push(v);
    }
    for(let i=0;i<1550;i++){
      const s=rand()*t.L,cut=t.inside(s)&&rand()>.62;
      specks.push({...t.pose(s,(rand()-.5)*(cut?57:96),cut),w:1+rand()*3});
    }
    for(let s=0;s<t.L;s+=32){
      const d=angle(t.bearing(s+64)-t.bearing(s));
      if(Math.abs(d)>.42)flags.push({...t.pose(s,d>0?-56:56),side:Math.sign(d)});
    }
    const bounds=edges.reduce((b,q)=>[Math.min(q.x,b[0]),Math.min(q.y,b[1]),Math.max(q.x,b[2]),Math.max(q.y,b[3])],[0,0,0,0]);
    return t.art={p,main,spur,lake,shore:path(shore,true),ripples,rocks,trees,specks,rails,flags,bounds};
  }
  function map(c,t,w,h,r,preview=false){
    const {main,spur,bounds:[l,u,x,y]}=prepare(t);
    const z=Math.min((w-24)/(x-l),(h-24)/(y-u));
    c.save();c.translate(w/2-(x+l)*z/2,h/2-(y+u)*z/2);c.scale(z,z);
    c.lineCap='round';c.lineJoin='round';
    line(c,main,'#051424',7/z);line(c,main,preview?'#fff4db':'#dbf7fa',3/z);
    line(c,spur,'#ffb640',2.5/z,[4/z,4/z]);
    dot(c,'#071526',0,0,5/z);dot(c,'#5ffbce',0,0,3/z);
    if(r){
      for(const car of r.cars.slice().reverse()){
        const q=t.pose(car.s,0,car.cut);
        dot(c,'#071526',q.x,q.y,(car.i?4.5:6.5)/z);
        dot(c,colors[car.i],q.x,q.y,(car.i?3:5)/z);
      }
    }
    c.restore();
  }
  function pine(c,p,v,snow,autumn){
    const h=v.h;
    c.save();c.translate(v.x,v.y);
    poly(c,'#1125374d',-h*.42,0,h*.28,h*.27,h*.98,-h*.5,0,-h*.28);
    const a=snow?'#537b89':autumn&&v.w<.43?'#c34632':p[2];
    for(let j=0;j<3;j++){
      const w=h*(.42-.08*j),y=-h*j*.2;
      poly(c,a,-w,y,0,y-h*.65,w,y,0,y+w*.25);
      poly(c,snow?'#f4fdff':autumn&&v.w<.43?'#ffac47':v.w<.63?'#327461':'#438561',-w,y,0,y-h*.65,w*.24,y-w*.4,-w*.32,y-w*.24);
    }
    c.restore();
  }
  function scenery(c,t,visible){
    const {p,shore,lake,trees,rocks,ripples}=prepare(t);
    rect(c,p[3],-3500,-3500,7000,7000);
    c.lineJoin='round';line(c,shore,'#9cebe699',32);line(c,shore,p[5],20);
    c.fillStyle=p[0];c.fill(shore);
    line(c,lake,p[1],28);line(c,lake,p[5],15);line(c,lake,'#b7f4fd',5);
    c.fillStyle=p[3];c.fill(lake);
    for(let [x,y,w] of ripples)if(visible(x,y)){
      rect(c,w>29?'#f6ffed43':'#042e3f24',x,y,w,1.7);
      rect(c,'#f6ffed33',x+8,y+4,w*.35,1);
    }
    c.save();c.clip(shore);
    // Give the islands a jagged treeline while leaving open stretches of water.
    for(let v of trees)if(visible(v.x,v.y))pine(c,p,v,t.id===3,t.id===1);
    for(let {x,y,h} of rocks)if(visible(x,y)){
      const w=h*.36;
      poly(c,p[2],x-w,y,x,y-w,x+w,y-w*.4,x+w*.8,y+w*.6,x-w*.65,y+w*.54);
      poly(c,t.id===3?'#fff':'#899496',x-w,y,x,y-w,x+w,y-w*.4,x,y+w*.08);
    }
    c.restore();
  }
  function devicePoint(c,v){
    const m=c.getTransform();return [m.a*v.x+m.c*v.y+m.e,m.b*v.x+m.d*v.y+m.f];
  }
  function landmark(c,t,visible){
    // Each course has its own roadside vocabulary, painted before the drivable surface.
    for(let s=75;s<t.L;s+=215){
      if(t.inside(s))continue;
      const side=s%2===0?1:-1;
      const v=t.pose(s,side*(124+Math.cos(s)*31));
      if(!visible(v.x,v.y))continue;
      c.save();c.translate(v.x,v.y);c.rotate(v.r+(side>0?Math.PI:0));
      if(t.id===0){
        if(side>0){
          rect(c,'#724434',-13,-39,26,86);
          for(let j=-38;j<48;j+=6)rect(c,'#dfa75a',-13,j,26,4);
          for(let j of [-11,11])for(let k of [-34,39])dot(c,'#fff2bf',j,k,3);
        }else{
          poly(c,'#047d9f',-35,9,-18,-9,34,-8,38,8,11,16);
          poly(c,'#faf7da',-32,2,-17,-10,34,-8,34,6,-14,9);
          poly(c,'#ff6444',-25,-1,24,-8,23,4);
          poly(c,'#fffef6',1,2,14,-36,24,0);
          rect(c,'#244a63',13,-37,1.6,40);
        }
      }else if(t.id===1){
        rect(c,'#45263999',-30,-9,78,35);
        for(let j=0;j<5;j++){
          const y=j*7-19;
          rect(c,'#652e28',-35,y,70,8);rect(c,'#db7f3c',-33,y,65,4);
          dot(c,'#ffce7c',33,y+3,3.2);
        }
        for(let x of [-19,18])rect(c,'#472637',x,-20,5,36);
      }else if(t.id===2){
        rect(c,'#233345aa',-36,-36,91,75);
        for(let j=0;j<2;j++){
          const y=j*32-34;
          rect(c,'#152f3f',-44,y,83,32);
          rect(c,j?'#ff643d':'#f9b731',-44,y,82,28);
          for(let k=-40;k<=32;k+=6)rect(c,'#5a2e3155',k,y+1,3,26);
          rect(c,'#fff3bea6',-43,y,80,2);
        }
      }else{
        poly(c,'#76b5d2',-57,1,-11,-43,42,-33,65,6,14,37,-29,32);
        poly(c,'#e3fbff',-57,-6,-11,-49,42,-39,65,0,14,29,-29,24);
        rect(c,'#994332',-23,-5,46,23);
        rect(c,'#532c3c',-18,3,11,15);
        rect(c,'#ffd87e',6,2,12,9);
        poly(c,'#5083a4',-31,0,-17,-20,19,-20,30,0);
        poly(c,'white',-31,-4,-17,-23,19,-23,30,-4);
      }
      c.restore();
    }
    if(t.id===0){
      // The bridge follows the actual spline rather than a straight chord.
      for(let s=84;s<323;s+=8){
        const q=t.pose(s);
        c.save();c.translate(q.x,q.y);c.rotate(q.r);
        rect(c,'#10415a',-6,-79,12,158);
        for(let y of [-75,66])rect(c,s%24===4?'#f94':'#d5edf0',-5,y,10,9);
        c.restore();
      }
    }
  }
  function road(c,t,visible,player){
    const {p,main,spur,specks,rails,flags}=t.art;
    const dirt=t.id===1;
    c.lineJoin='round';c.lineCap='butt';
    line(c,main,'#11223970',132);line(c,main,p[1],124);
    line(c,main,'#e9efe1',106);line(c,main,'#e55438',106,[15,15]);
    line(c,main,p[4],98);
    line(c,main,'#141f302b',78);line(c,main,p[4],65);
    line(c,main,'#141f301f',33);line(c,main,p[4],20);
    if(!dirt)line(c,main,'#ffefc1be',1.6,[18,19]);
    line(c,spur,'#44282776',72);line(c,spur,'#c98750',66);
    line(c,spur,'#945239',43);line(c,spur,'#c5814d',34);
    line(c,spur,'#ffcf7c',2,[9,14]);
    for(const {x,y,w} of specks)if(visible(x,y))rect(c,w>2?'#19223134':'#fffbde3b',x,y,w,1.5);
    for(const q of rails)if(visible(q.x,q.y)){
      c.save();c.translate(q.x,q.y);c.rotate(q.r);
      rect(c,'#091b30aa',-18,-1,43,6);rect(c,'#c6d6ce',-21,-3,42,3);
      rect(c,'#ff7235',-18,-4,7,5);rect(c,'#ff7235',11,-4,7,5);c.restore();
    }
    for(const q of flags)if(visible(q.x,q.y)){
      c.save();c.translate(q.x,q.y);c.rotate(q.r);
      rect(c,'#142438',-9,-8,18,16);
      c.scale(1,q.side);
      poly(c,'#ffd354',-8,-6,0,0,8,-6,8,0,0,7,-8,0);
      c.restore();
    }
    for(let k=player.gate;k<t.gates.length;k++){
      const a=t.gates[k],q=t.pose(a.s,a.off);
      if(!visible(q.x,q.y))continue;
      c.save();c.translate(q.x,q.y);c.rotate(q.r);
      rect(c,'#35ffd35d',-27,-13,38,26);
      for(let i=-1;i<=1;i++)poly(c,'#73ffdd',i*10-8,-10,i*10,-0,i*10-8,10,i*10-4,10,i*10+4,0,i*10-4,-10);
      for(const y of [-14,14]){
        rect(c,'#102536',-25,y-2,37,4);rect(c,'#70ffda',-24,y-1,35,2);
        dot(c,'#baffef',0,y,3);
      }
      c.restore();
    }
    for(let s=t.start+65;s<t.end-40;s+=72){
      const a=t.pose(s,0,true);
      if(!visible(a.x,a.y))continue;
      c.save();c.translate(a.x,a.y);c.rotate(a.r);
      poly(c,'#ffdc68',-8,-10,4,0,-8,10,0,10,11,0,0,-10);c.restore();
    }
    c.save();c.rotate(t.bearing(0));
    for(let i=-8;i<8;i++)for(let j=0;j<3;j++)rect(c,(i+j)%2?'#10192c':'#ebf2ec',j*6-9,i*6,6,6);
    for(const y of [-63,63]){
      rect(c,'#102032',-18,y-8,36,16);
      rect(c,'#f96b35',-16,y-6,32,12);
      for(let x=-12;x<10;x+=8)rect(c,'#fff0ac',x,y-4,3,8);
    }
    c.restore();
  }
  function guideLine(c,t,r,p){
    const corner=Rally.corner(t,p);
    if(corner&&corner.dist<190&&(p.slide||Rally.canSlide(p,corner))){
      const cut=t.inside(p.s)?p.cut:p.take;
      const apex=corner.apex;
      for(let i=-3;i<=2;i++){
        const s=apex+i*15;
        const a=t.pose(s,corner.dir*(cut&&t.inside(s)?18:31),cut);
        c.save();c.translate(a.x,a.y);c.rotate(a.r);
        const ink=i< -1?'#ffbd40dd':'#70ffcfec';
        poly(c,'#06142082',-8,-6,6,0,-8,6,-1,0);
        poly(c,ink,-8,-6,-3,-6,6,0,-3,6,-8,6,0,0);
        c.restore();
      }
    }
    if(p.draft&&p.target>=0){
      const a=r.cars[p.target];
      if(a.pit||a.time||a.lap!==p.lap||a.s<=p.s||a.s-p.s>250)return;
      for(const side of [-1,1]){
        const pts=[];
        for(let i=0;i<=8;i++){
          const f=i/8;
          pts.push(t.pose(p.s+(a.s-p.s)*f,a.off+side*(16-10*f),a.cut));
        }
        const rail=path(pts);
        line(c,rail,'#122e4366',3);
        c.lineDashOffset=-r.tick*.8;
        line(c,rail,p.draft>=.62?'#75f8ff':'#60bdf4b5',2,[8,5]);
        c.lineDashOffset=0;
      }
    }
  }
  function instrument(c,r,p,t,x,y,zoom){
    const radius=Math.max(31,zoom*32);
    c.save();c.translate(x,y);
    if(p.skid){
      // The pointer sweeps left to right beneath the tail, through a green
      // release band. Use screen space so the dial stays upright in a slide.
      const q=Rally.corner(t,p);
      const at=dist=>Math.PI*(.23+.54*clamp((dist+92)/228,0,1));
      const arc=(a,b,color,width)=>{
        c.beginPath();c.arc(0,0,radius,at(a),at(b));
        c.lineWidth=width;c.strokeStyle=color;c.stroke();
      };
      c.lineCap='round';
      const thick=clamp(zoom*3,4,9);
      arc(-92,136,'#06192dda',thick+6);
      arc(-92,136,'#af5b44',thick);
      arc(15,136,'#ffca57',thick);
      arc(-52,15,p.window?'#a5ffca':'#22d6a6',thick);
      const a=at(q.dist),u=radius*Math.cos(a),v=radius*Math.sin(a);
      dot(c,'#041728',u,v,thick+2);dot(c,p.window?'#7affcd':'#fff',u,v,thick);
    }
    if(p.draft>.05&&!p.pit){
      c.save();c.scale(p.side,1);
      const f=clamp(p.draft/.62,0,1),dy=Math.max(7,4*zoom);
      for(let i=0;i<3;i++){
        const base=radius+dy*(.9*i-.4)+(f===1?Math.sin(r.tick*.2)*2:0);
        const col=f*3>i?(f===1?'#76ffff':'#69baff'):'#12344891';
        poly(c,col,base,-dy,base+dy,0,base,dy,base-.45*dy,dy,base+.45*dy,0,base-.45*dy,-dy);
      }
      c.restore();
    }
    if(p.pit){
      const v=p.pit/Rally.serviceTicks;
      c.beginPath();c.arc(0,0,radius,-Math.PI/2,Math.PI*(1.5-v*2));
      c.strokeStyle='#73f7d5';c.lineWidth=5;c.stroke();
    }
    c.restore();
  }
  function effects(c,a,r){
    if(a.pit){
      for(const side of [-1,1]){
        for(const x of [-13,11]){
          const dist=13+Math.sin(a.pit*Math.PI/90)*6;
          rect(c,'#08192c',x-4,side*dist-2.5,8,5);
          rect(c,'#bceaf4',x-1,side*dist-2,2,4);
        }
      }
    }
    if(a.kick||a.wake){
      const strength=a.kick?Math.min(1,a.kick*2):Math.min(1,a.wake);
      for(const side of [-1,1]){
        const y=side*10,len=16+strength*27+(r.tick%6);
        poly(c,a.kick?'#67ffcdcb':'#60d9ffdb',-13,y,-len-12,y+side*4,-22,y-side*3);
        poly(c,'#f3ffff',-16,y,-len,y+side*2,-20,y-side*1.5);
      }
    }
    if(a.window||a.hot){
      for(const side of [-1,1]){
        const hue=a.hot?'#ff754a':'#67ffbd';
        for(let i=0;i<4;i++){
          const f=(r.tick*3+i*7)%25;
          rect(c,hue,-13-f,side*(8+Math.sin(f*.45+i)*3),3,1.65);
        }
      }
    }
  }
  function vehicle(c,col,boost){
    // Local +X points to the nose.
    if(boost){
      for(const y of [-6,6]){
        poly(c,'#57dfffab',-17,y-4,-47,y,-17,y+4);
        poly(c,'#daffff',-17,y-2,-33,y,-17,y+2);
      }
    }
    poly(c,'#07152770',-21,-8,-17,-11,19,-9,23,-3,22,9,17,12,-17,13,-22,9);
    rect(c,'#07152799',-20,-9,42,22);
    for(const x of [-15,8])for(const y of [-11,7])rect(c,'#091524',x,y,9,4);
    poly(c,'#12243a',-20,-9,15,-10,20,-7,20,8,13,10,-19,10);
    poly(c,col,-19,-9,15,-9,19,-6,19,6,15,9,-19,9);
    rect(c,'#fff2cf',-18,-4,36,7);rect(c,'#ef3922',-18,-2,36,3);
    poly(c,'#09233a',-14,-7,10,-7,10,7,-14,7);
    poly(c,'#26617d',4,-7,9,-6,9,6,4,5);
    poly(c,'#b1ffff',5,-6,8,-6,5,4);
    rect(c,col,-9,-6,13,12);rect(c,'#fff7df',-9,-3,13,6);rect(c,'#ec4221',-9,-2,13,3);
    rect(c,'#fff599',-9,-8,13,1);
    for(const y of [-8,4]){
      rect(c,'#fffad7',16,y,3,4);rect(c,'#ff4834',-20,y,3,4);
      rect(c,'#0a2332',-17,y,2,4);
    }
    rect(c,'#10263b',-20,-10,3,20);rect(c,col,-20,-10,1,20);
    // Wheel arches, side mirrors, bonnet vents and glints along the fenders.
    poly(c,'#3d224166',-16,7,12,7,16,8,-16,9);
    for(const side of [-1,1]){
      rect(c,'#0a1827',3,side*9-1,3,2);
      rect(c,col,2,side*10-1,3,2);
      rect(c,'#ffffff9e',-15,side*8-.5,7,1);
      rect(c,'#15314a',12,side*5-1,2,2);
      rect(c,'#15223c',-14,side*4-1,4,1);
      rect(c,'#ffe0ad',-20,side*9-1,1.5,2);
      dot(c,'#ffffff',18,side*5,1.3);
      dot(c,'#ff4f31',-17,side*7,1.6);
    }
    poly(c,'#6bacbe',-13,-6,-10,-5,-10,2);
  }
  class View {
    constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.reset()}
    reset(){this.rotation=null;this.camSpeed=null;this.dust=[];this.trails=[];this.tick=-1}
    draw(r,ghost){
      const me=r.me||0,t=Rally.tracks[r.id],p=r.cars[me],q=t.pose(p.s,p.off,p.cut),sky=weather(r);
      const canvas=this.canvas,c=this.c,w=canvas.clientWidth,h=canvas.clientHeight;
      const d=Math.min(devicePixelRatio||1,1.65);
      if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
        canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
      }
      const elapsed=Math.min(8,Math.max(0,r.tick-this.tick));
      if(this.camSpeed===null)this.camSpeed=p.v;
      this.camSpeed+=(p.v-this.camSpeed)*(1-.90**elapsed);
      const scale=Math.min(w/328,h/475)*(1.12-.0013*this.camSpeed);
      const zoom=Math.max(.4,scale),rad=Math.hypot(w,h)/zoom*.92+90;
      const visible=(x,y)=>Math.abs(x-q.x)<rad&&Math.abs(y-q.y)<rad;
      let turn=angle(t.bearing(p.s+48,p.cut||p.take&&!t.inside(p.s))-q.r);
      const target=q.r+clamp(turn*.52,-.33,.33);
      const anchor=w<h?.56:.64;
      if(this.rotation===null)this.rotation=target;
      else this.rotation+=angle(target-this.rotation)*(1-.85**elapsed);
      c.setTransform(d,0,0,d,0,0);c.save();c.translate(w/2,h*anchor);
      c.scale(zoom,zoom*.92);c.rotate(-this.rotation-Math.PI/2);c.translate(-q.x,-q.y);
      prepare(t);scenery(c,t,visible);landmark(c,t,visible);road(c,t,visible,p);
      guideLine(c,t,r,p);
      const cars=r.cars.slice().reverse(),labels=[];
      if(ghost&&r.tick>=6&&ghost[Math.floor(r.tick/6)-1]){
        const i=Math.floor(r.tick/6)-1,a=ghost[i],b=ghost[i+1]||a,f=r.tick%6/6;
        const mix=k=>a[k]+(b[k]-a[k])*f;
        cars.unshift({s:mix(0),off:mix(1),yaw:mix(2)/100,cut:a[3],i:4});
      }
      for(const tr of this.trails){
        c.save();c.translate(tr.x,tr.y);c.rotate(tr.r);
        c.globalAlpha=.45*(1-(r.tick-tr.tick)/380);
        for(let y of [-8,8])rect(c,'#112333',-17,y,9,2.6);
        c.restore();
      }
      this.trails=this.trails.filter(a=>r.tick-a.tick<370);
      for(const a of cars){
        if(a.i!==me&&a.time)continue;
        const s=t.pose(a.s,a.off,a.cut);if(!visible(s.x,s.y))continue;
        s.r+=a.yaw;
        if(elapsed&&a.i!==4&&a.v>30){
          if(a.skid||a.edge||a.cut&&t.inside(a.s)||t.id===1||t.id===3){
            if(a.i===me||a.skid)this.trails.push({...s,tick:r.tick});
            this.dust.push({x:s.x-15*Math.cos(s.r),y:s.y-15*Math.sin(s.r),dx:Math.random()-.5,dy:Math.random()-.5,tick:r.tick});
          }
        }
        if(a.i!==me)labels.push([a.i,...devicePoint(c,s)]);
        c.save();c.translate(s.x,s.y);c.rotate(s.r);
        if(a.i!==me)c.globalAlpha=a.i===4?.4:.84;
        effects(c,a,r);vehicle(c,colors[a.i]||'#f5ffff',a.boost);c.restore();
      }
      this.dust=this.dust.filter(a=>r.tick-a.tick<27);
      c.save();for(const a of this.dust){
        const age=r.tick-a.tick;c.globalAlpha=.43*(1-age/27);
        dot(c,sky==='阵雨'||t.id===3?'#e5f8ff':'#ffdfac',a.x+age*a.dx,a.y+age*a.dy,4+age*.48);
      }c.restore();c.restore();this.tick=r.tick;
      if(sky==='落日')rect(c,'#ff75491a',0,0,w,h);
      if(sky==='浓雾'||sky==='暴雪'){
        const fog=c.createRadialGradient(w/2,h*.62,35,w/2,h*.62,h*.65);
        fog.addColorStop(0,'#d7faff00');fog.addColorStop(1,'#d7faffbb');rect(c,fog,0,0,w,h);
      }
      if(['阵雨','暴雪','飘雪'].includes(sky)){
        const rain=sky==='阵雨';
        if(rain)rect(c,'#10508426',0,0,w,h);
        c.beginPath();
        for(let i=0;i<(sky==='暴雪'?370:170);i++){
          const x=(i*399.72+r.tick*(rain?3:.8))%w,y=(i*i*51.2+r.tick*(rain?14:i%3+1))%h;
          if(rain){c.moveTo(x,y);c.lineTo(x+4,y+18)}else rect(c,'#f5ffffae',x,y,3,3);
        }
        c.strokeStyle='#bdf4ff69';c.stroke();
      }
      instrument(c,r,p,t,w/2,h*anchor,zoom);
      c.font='bold 12px system-ui';c.textAlign='center';
      for(const [i,x,y] of labels){
        const X=x/d,Y=y/d-26*zoom-13;
        if(Math.abs(X-w/2)<42*zoom&&Math.abs(Y-h*anchor)<40*zoom)continue;
        rect(c,'#071929da',X-19,Y-11,38,20);c.fillStyle=colors[i]||'#fff';c.fillText(Rally.drivers[i]||'影子',X,Y+3);
      }
    }
  }
  return {map,View,colors};
})();
