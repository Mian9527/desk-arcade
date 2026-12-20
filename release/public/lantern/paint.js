'use strict';
function lanternPainter(canvas){
  let c=canvas.getContext('2d');
  const ink='#190f29',gold='#ffca56',cream='#fff2c8',red='#ff5537',aqua='#65ffe4';
  const pi=Math.PI, tau=2*pi, sin=Math.sin;
  const palettes=[
    ['#0b1537','#28767c','#ff8135','#513344'],
    ['#0c214d','#309bb1','#74fada','#164964'],
    ['#261d4b','#97507b','#ff889b','#493253'],
    ['#361336','#d55234','#ffcf66','#612936'],
    ['#14102c','#4d4c9d','#c3bcff','#302a52']
  ];
  const cache=document.createElement('canvas');
  cache.width=2240;cache.height=630;
  let cached=-1,now=0,particles=[],shake=0;
  function at(x,y,draw,sx=1,sy=sx,rotation=0){
    c.save();c.translate(x,y);c.rotate(rotation);c.scale(sx,sy);draw();c.restore();
  }
  function box(x,y,w,h,f){
    c.fillStyle=f;c.fillRect(x,y,w,h);
  }
  function path(d,fill,line,w=2){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke(p);}
  }
  function oval(x,y,a,b,f,line,w=2){
    c.beginPath();c.ellipse(x,y,a,b,0,0,tau);
    if(f){c.fillStyle=f;c.fill();}
    if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke();}
  }
  function txt(t,x,y,n,color=cream,align='center',edge=0){
    c.font='900 '+n+'px "Microsoft YaHei", "PingFang SC", sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
    if(edge){c.lineWidth=edge;c.strokeStyle=ink;c.strokeText(t,x,y);}
    c.fillStyle=color;c.fillText(t,x,y);
  }
  function fade(y,h,a,b){
    const g=c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,a);g.addColorStop(1,b);return g;
  }
  function glow(x,y,r,a){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,a);g.addColorStop(1,'transparent');
    box(x-r,y-r,2*r,2*r,g);
  }
  function lamp(x,y,r,lit=false){
    at(x,y,()=>{
      if(lit)glow(0,0,53,'#ffcc49dd');
      box(-1,-41,2,77,gold);
      box(-3,24,6,10,red);box(-8,-22,16,43,'#542034');
      oval(0,0,16,19,lit?'#ffde4e':'#f84129',gold,1.6);
      oval(0,0,9,19,null,lit?red:'#ff9941',1.8);
      box(-1,-19,2,37,cream);
      box(-7,-21,14,3,gold);box(-7,18,14,3,gold);
      oval(0,0,4,6,cream);
    },r,r,sin(now*.04+x)*.11);
  }
  function roof(x,y,scale,color,edge){
    at(x,y,()=>{
      path('M-170 -42 Q-142 -10 -28 -60 L0 -73 L28 -60 Q142 -10 170 -42 Q145 -2 105 0 H-105 Q-145 -2 -170 -42Z',color,edge,3);
      for(let j=-6;j<=6;j++){
        const u=j*20;
        path('M'+u+' -4 l'+(-u*.24)+' '+(-49+Math.abs(u)*.24),null,edge+'55',4);
      }
      box(-114,0,228,6,edge);
      path('M-152 -21 Q-126 -7 -66 -12H66 Q126 -7 152 -21',null,edge,2);
    },scale);
  }
  function background(stage){
    const old=c;
    c=cache.getContext('2d');c.lineJoin='round';
    const [sky,haze,light,road]=palettes[stage];
    const st=Lantern.streets[stage];
    box(0,0,2240,360,fade(0,345,sky,haze));
    for(let i=0;i<165;i++)box(i*103%2240,i*i*79%206,2,2,'#ffebbf99');
    for(let x=0;x<2240;x+=1120){
      glow(x+510,147,165,light+'99');
      oval(x+510,147,66,66,cream);
      oval(x+510,147,61,61,null,gold);
      for(let j=0;j<5;j++){
        const u=x+166+j*216, y=233-sin(j*5+stage)*42;
        box(u-53,y,106,135,sky+'cc');
        for(let k=0;k<2;k++){
          roof(u,y+45*k,.55,sky,haze);
          for(let m=-4;m<5;m++)box(u+m*10,y+45*k+8,5,14,light+'99');
        }
      }
      at(x+663,192,()=>{
        box(-27,-74,54,214,sky);box(-2,-136,4,60,light);
        for(let k=0;k<4;k++){
          roof(0,-77+k*38,.28+k*.09,sky,light);
          for(let j=-2;j<=2;j++)box(j*9-2,-68+k*38,5,15,light);
        }
      });
    }
    for(let n=0;n<9;n++){
      const x=n*280,y=n%4===2?236:193+16*sin(n*8);
      box(x-135,y,270,333-y,'#25172e');
      box(x-121,y+9,242,318-y,fade(y,125,'#7b2433','#32152e'));
      for(let j=-5;j<=5;j++) {
        const v=x+j*21;
        box(v-7,y+20,14,70,fade(y+20,70,'#ffb947','#ce3222'));
        box(v-7,y+45,14,3,ink);
        box(v-1,y+21,2,49,'#883534');
      }
      for(const j of [-120,-65,65,120]){
        box(x+j-7,y,14,331-y,'#56142b');box(x+j-5,y,3,331-y,red);
        box(x+j-10,309,20,15,ink);
      }
      roof(x,y,.98,sky,haze);
      box(x-62,y-15,124,36,ink);box(x-59,y-12,118,30,light);
      box(x-57,y-10,114,26,'#46172a');
      txt(n%2?st.sign:['鼓乐','舞狮堂','花灯会'][n%3],x,y+4,19,gold);
      for(const j of [-92,92]){
        glow(x+j,y+47,79,'#ff6a23c0');lamp(x+j,y+43,1.05);
      }
      box(x-137,287,274,41,fade(287,41,'#3d132b',ink));
      for(let k=-4;k<=4;k++){
        box(x+k*29-11,293,22,22,'#743037');
        box(x+k*29-7,298,14,12,'#281833');
      }
    }
    // Shopfront ornaments double as district markers as the street scrolls.
    for(let j=0;j<8;j++){
      const x=j*280+140;
      at(x,265,()=>{
        box(-5,-98,10,152,ink);box(-3,-96,3,141,gold);
        if(stage===0){
          for(let k=0;k<6;k++)at(0,-28,()=>oval(0,-16,9,14,red,gold),1,1,k*pi/3);
          oval(0,-28,9,9,cream);box(-5,2,10,31,red);
        }else if(stage===1){
          path('M-2 -66Q30 -89 62 -65L92 -76L79 -58L95 -38L62 -47Q37 -31 -2 -48Z','#287687',cream,3);
          oval(14,-57,7,7,cream);oval(12,-57,4,4,ink);
          path('M29 -72Q42 -57 29 -43 M44 -72Q56 -58 44 -45',null,gold,4);
          lamp(0,1,.7);
        }else if(stage===2){
          at(0,-35,()=>{
            for(let k=0;k<12;k++)at(0,0,()=>{
              path('M0 0L-13 -48L13 -48Z',k%2?'#bc335e':'#ed7368',cream,1.2);
            },1,1,k*pi/6);
            oval(0,0,8,8,gold,ink,3);
          },1,1,j*.5);
        }else if(stage===3){
          for(let k=0;k<10;k++)at(0,k*11-87,()=>{
            box(0,-7,35,14,red);box(27,-7,5,14,gold);
          },k%2?1:-1,1,k%2?.52:-.52);
        }else{
          path('M-28 -92H28V27L0 42L-28 27Z','#45367d',gold,3);
          oval(0,-36,19,19,cream);oval(6,-41,16,16,'#45367d');
          txt('✦',8,-44,17,gold);
        }
      });
    }
    box(0,322,2240,308,fade(322,308,road,'#16152e'));
    box(0,321,2240,5,light);
    for(let i=-2;i<19;i++){
      const x=i*140;
      glow(x,351,137,i%2?'#ff713d5e':light+'44');
      for(let j=0;j<38;j++){
        const u=x+sin(j*83)*j*1.8;
        box(u-18,333+j*6,12+j,2,j%2?light+'2a':'#ff85571f');
      }
    }
    let y=327;
    for(let j=0;j<8;j++){
      const h=20+j*6;
      box(0,y,2240,2,'#130f2688');box(0,y+2,2240,1,'#fff3bb40');
      for(let k=-1;k<17;k++){
        const x=k*160+(j%2)*84;
        path('M'+x+' '+y+'l'+(k%3*6-7)+' '+h,null,'#130f2688');
      }
      y+=h;
    }
    for(let i=0;i<160;i++)at(i*211%2240,330+i*73%255,()=>box(-3,-1,8,3,i%2?'#de4e29':'#ebb269'),1,1,i*4);
    for(let x=-280;x<2240;x+=560){
      path('M'+x+' 6q280 187 560 0',null,ink,4);
      for(let i=1;i<=8;i++){
        const u=i/9;
        lamp(x+560*u,34+374*u*(1-u),.65);
      }
    }
    box(0,576,2240,54,fade(576,54,'#100d20aa',ink));
    c=old;cached=stage;
  }
  function lion(p,moving){
    const blue=p.id===1;
    const color=blue?'#0facab':'#f63b25',shade=blue?'#105378':'#971334',trim=blue?aqua:gold;
    const run=moving?sin(now*.31+p.id):0;
    const jump=p.jump?sin(pi*p.jump/32)*112:0;
    const attack=p.hit&& (p.chain===3?p.hit>13:p.hit>6);
    const bob=sin(now*.13+p.id)*2+Math.abs(run)*5;
    if(!p.hp){
      at(p.x,p.y-23,()=>{oval(0,0,35,24,shade,gold,3);txt('鼓',0,1,24);});
      txt('靠近击鼓',p.x,p.y-62,16,gold,'center',4);return;
    }
    if(p.safe&&p.safe<44&&now%8<3)c.globalAlpha=.65;
    at(p.x,p.y-jump,()=>{
      // Feet and scalloped silk train
      for(let j=0;j<4;j++){
        const f=j%2?1:-1,x=(j<2?-34:8)+f*9+run*7*f;
        const y=p.jump?-8:Math.min(0,run*11*f);
        box(x-5,y-28,11,23,color);
        oval(x+2,y-5,11,6,trim,ink,3);
      }
      at(-16,-28-bob,()=>{
        path('M-8 -6Q-45 -3 -51 -35Q-61 -10 -48 4L-59 2Q-45 23 -22 11L-15 18L3 8L12 18L34 8L33 -21Z',shade,ink,4);
        path('M-44 -11Q-35 -46 -2 -32L27 -20L19 1L3 -5L-11 5L-24 -3L-39 4Z',color,trim,4);
        path('M-34 -18L-23 -12L-12 -20L0 -11L13 -18',null,cream,3);
      },1,1,run*.12);
      at(14+(attack?13:0),-58-bob+(p.guard?11:0),()=>{
        path('M-29 -12Q-55 -9 -49 -45L-25 -36L-8 -49L-4 -62L9 -47L28 -36Q37 -19 30 3L36 17L23 34L18 28L8 42L-16 32L-31 19L-45 24L-38 11L-49 7Z',trim,ink,4);
        path('M-40 -18Q-24 -47 12 -35Q36 -33 32 -7L33 15Q8 29 -30 13Z',color,ink,3);
        at(2,14,()=>{
          path('M-20 0Q12 12 34 1Q24 34 -16 15Z',cream,ink,3);
          path('M-14 2L32 1Q18 21 -14 9Z',ink);
          box(9,8,12,5,red);
        },1,attack?1.3:.85,attack?.25:.04);
        for(const side of [1,-1]){
          const x=side===1?24:-12;
          at(x,-9,()=>{
            oval(0,0,16,17,cream,ink,3);
            oval(2,1,12,12,blue?gold:aqua,ink,2);
            oval(4,0,9,10,ink);oval(1,-5,4,4,'#fff');
            path('M-20 -9Q-13 -30 9 -23L18 -29Q24 -17 14 -14Q0 -19 -20 -9',cream,ink,3);
          },side===1?.82:1,1,side*.14);
        }
        path('M-11 8Q0 1 11 6Q24 2 36 9L35 17Q17 10 -4 18Z',cream,ink,3);
        oval(15,6,13,7,color,ink,3);
        oval(4,-34,9,10,trim,ink,2);oval(4,-35,5,6,blue?red:'#088c90');
        oval(-29,6,7,8,trim);oval(-29,6,4,4,shade);
      },1,1,p.hurt?-.42:p.jump?-.22:attack?.14:run*.09);
      if(p.guard){
        oval(0,-47,65,60,'#74ffe72a',p.perfect?gold:aqua,4);
        oval(33,-32,21,24,red,ink,4);oval(34,-33,18,20,cream,gold,3);oval(34,-33,6,7,red);
      }
    },p.dir,1);
    c.globalAlpha=1;
    const y=p.y-134-jump;
    txt((p.id+1)+'P',p.x,y,17,trim,'center',5);
    path('M'+(p.x-6)+' '+(y+10)+'h12l-6 7Z',trim);
  }
  function mask(e){
    const b=e.boss,k=e.kind,v=e.variant;
    const color=b?[gold,aqua,'#ff94c2','#ff7438','#d1a4ff'][cached]:
      ({p:'#df94ff',k:'#ff7e53',s:'#b3b0fd',f:'#82e4ff'})[k];
    const size=b?1.55:k==='k'?.87:1;
    const alert=e.wind>0;
    at(e.x,e.y,()=>{
      const bob=alert?4:sin(now*.13+v)*4;
      const fill=e.flash?cream:'#2c1945';
      at(0,-40+bob,()=>{
        for(let i=-1;i<=1;i++)path('M-12 -2Q-27 8 '+(-46+i*15)+' '+(26+i*8)+'L-3 29Z',fill,ink,2);
        path('M-23 -9L18 -10L29 33L13 27L3 39L-9 29L-26 35Z',fill,ink,4);
        path('M-17 13L0 29L18 12L4 17L-2 15Z',color);
        if(k==='f'||(b&&cached===3)){
          for(const d of [-1,1])at(d*13,-15,()=>{
            path('M-5 7L52 -40L46 -9L61 -16L44 13L1 21Z',fill,color,2);
            path('M8 6L40 -19L30 1L47 -3L17 12Z',color);
          },d,1,sin(now*.16)*.2*d);
        }
        if(k==='k'||b){
          path('M-15 -23L-37 -60L-7 -43L0 -28L21 -55L23 -21Z',color,ink,3);
        }
        if(b&&cached===1)path('M-23 -6L-54 -34L-51 -1L-75 -8L-57 18L-21 19Z','#237587',color,3);
        if(b&&cached===4){
          oval(0,-21,52,52,null,gold,3);
          path('M-24 -34L-36 -74L-20 -55L-7 -80L6 -54L21 -75L15 -34Z',ink,color,3);
        }
        path('M-30 -29L-8 -41L24 -32L31 -8L12 14L-17 6Z',fill,ink,4);
        path('M-24 -27L-4 -34L26 -26L20 -1L8 9L-10 0Z',e.flash?'#fff':color,ink,3);
        path('M-22 -24L3 -14L23 -22L16 -7L5 -10L-13 -9Z',ink);
        box(-9,-16,8,5,alert?red:cream);box(12,-16,6,5,alert?red:cream);
        path('M2 -6L13 -6L9 1Z',ink);
        if(k==='p'||(b&&cached===2)){
          path('M-41 -31L-5 -55L35 -30L-8 -24Z',fill,ink,4);
          path('M-41 -31L-8 -24L35 -30M-5 -55L-15 -28M-5 -55L12 -27',null,color,3);
          box(-4,-63,4,10,gold);
        }
        if(e.armor){
          path('M-10 -1L21 -16L42 -3L37 23L20 36L-4 21Z',ink,color,4);
          path('M6 4L21 -3L30 4L21 22Z',color);
        }
        if(e.stun>15)txt('✦',-23,-56,26,gold);
      },1,1,alert?-.16:e.flash?-.21:0);
    },e.dir*size,size);
    if(!b){
      box(e.x-26,e.y+8,52,7,ink);box(e.x-24,e.y+10,48*e.hp/e.max,3,color);
    }
    if(alert)txt('!',e.x,e.y-(b?200:121),32,cream,'center',7);
  }
  function warning(e){
    const a=e.action,progress=1-e.wind/a.duration;
    const hot=e.wind<=19,col=hot?'#fff8a7':'#ff6457';
    at(a.x,a.y,()=>{
      if(a.type==='fan'){
        for(let n=e.boss?-2:0;n<=(e.boss?2:0);n++){
          at(0,0,()=>{
            box(0,-4,700,8,'#ff452d66');box(0,-2,progress*700,4,col);
          },1,1,a.angle+n*.24);
        }
      }else if(a.type==='dash'){
        box(-a.rx,-a.ry,a.rx*2,a.ry*2,'#ff4a314a');
        for(const d of [-1,1])box(-a.rx,a.ry*d,a.rx*2,4,col);
        box(-a.rx,-3,progress*a.rx*2,6,col);
      }else{
        oval(0,0,a.rx,a.ry,'#ff453941',col,3);
        oval(0,0,a.rx*progress,a.ry*progress,'#ff53374d',col,2);
      }
    });
    if(hot)txt(a.type==='fan'?'纸箭！':'鼓！',e.x,e.y+28,21,col,'center',5);
  }
  function silk(x,y,r){
    at(x,y,()=>{
      oval(0,0,17,17,red,ink,5);oval(0,0,16,16,null,gold,2);
      path('M-16 0Q0 -18 16 0Q0 18 -16 0M0 -16Q18 0 0 16Q-18 0 0 -16',aqua,cream,2);
      oval(0,0,6,6,gold,ink);
      path('M-12 10Q-16 22 -31 16L-25 24L-35 24Q-20 32 -9 14Z',red,gold);
    },r,r,now*.18);
  }
  function effects(s){
    for(const e of s.events){
      const kind=e.kind;
      if(kind==='ouch'||kind==='break'||kind==='counter'||kind==='land')shake=kind==='break'?4:7;
      const color=kind==='ouch'?red:kind==='counter'||kind==='catch'?aqua:gold;
      if(e.label)particles.push({...e,kind:'text',life:46,max:46,color});
      if(['swipe','counter','land','drum','strike','spawn'].includes(kind))
        particles.push({...e,life:15,max:15,color});
      if(['hit','break','catch','lamp','ouch','counter'].includes(kind)){
        for(let i=0;i<(kind==='break'?23:9);i++)
          particles.push({kind:'spark',x:e.x,y:e.y-55,dx:Math.random()*16-8,dy:-Math.random()*12,life:23,max:23,color:i%3?color:cream});
      }
    }
    particles=particles.filter(p=>--p.life>0);
    for(const p of particles)if(p.kind==='spark'){
      p.x+=p.dx;p.y+=p.dy;p.dy+=.68;
    }
    shake*=.81;
  }
  function drawEffects(){
    for(const p of particles){
      const f=p.life/p.max,u=1-f;
      c.globalAlpha=Math.min(1,f*2);
      at(p.x,p.y,()=>{
        if(p.kind==='text')txt(p.label,0,-101-u*72,22,p.color,'center',5);
        if(p.kind==='spark')at(0,0,()=>box(-5,-2,14,5,p.color),f,f,u*5+p.dx);
        if(p.kind==='swipe')at(0,-52,()=>{
          path('M30 -67 Q210 -20 46 46 Q167 -19 30 -67',cream);
          path('M55 -69 Q204 -25 80 41',null,gold,4);
        },p.side*(.8+.3*u),1,u*.8*p.side);
        if(p.kind==='strike')oval(0,0,p.side.rx,p.side.ry,'#ff4b3666',red,7*f);
        if(['drum','spawn','counter','land'].includes(p.kind)){
          const r=(p.kind==='counter'?227:p.kind==='land'?154:90)*(.35+.65*u);
          oval(0,-6,r,r*.5,null,p.kind==='counter'?aqua:gold,9*f);
          oval(0,-6,r*.87,r*.45,null,cream,3*f);
        }
      });
    }
    c.globalAlpha=1;
  }
  function hud(s){
    const boss=s.enemies.find(e=>e.boss);
    const b=s.ball;
    box(0,0,1120,111,fade(0,111,'#100e24','#100e2400'));
    s.players.forEach((p,i)=>{
      const x=i?794:23,color=i?aqua:gold;
      at(x,17,()=>{
        path('M0 0 H304 L292 35H0Z',ink,color);
        txt((i+1)+'P',23,19,20,color);
        for(let j=0;j<p.max;j++)box(46+j*242/p.max,9,242/p.max-3,18,j<p.hp?color:'#54324b');
        ['跃','鼓','球'].forEach((t,j)=>{
          const cd=[p.leap,p.drum,b.owner===i?b.cd:1][j],ready=!cd;
          const a=j*87;
          box(a,43,80,27,'#170f27db');txt(t,a+16,57,18,ready?cream:'#ad91a1');
          txt(ready?(j===2&&b.bonus?'连抛':'就绪'):j===2&&b.owner!==i?'—':(cd/60).toFixed(1),a+53,57,16,ready?color:'#b89aa4');
        });
      });
    });
    if(s.count===1){
      txt(String(s.score).padStart(7,'0'),1092,37,32,cream,'right',5);
      txt('已收 '+s.lamps+' 盏',1092,74,20,gold,'right',5);
    }
    path('M373 0H747L726 61H394Z',ink,gold,2);
    txt(Lantern.streets[s.stage].name,455,30,23,gold);
    txt(Math.ceil(s.time/60),560,30,40,s.time<600?red:cream);
    txt(s.wave===2?'首领战':'第 '+(s.wave+1)+' / 3 波',662,30,20,cream);
    if(boss){
      box(395,77,330,14,ink);box(398,80,324*boss.hp/boss.max,8,red);
      txt(Lantern.streets[s.stage].boss,560,107,19,cream,'center',5);
    }else if(s.count===2)txt(s.score+' 分  ·  '+s.lamps+' 盏',560,84,18,gold,'center',5);
    if(s.combo>=3)txt(s.combo+' 连击',26,127,29,gold,'left',5);
    const beat=Lantern.beats(s);
    box(0,579,1120,51,'#120e24e6');
    txt(s.mode==='short'?'短街挑战':'五街巡游   '+(s.stage+1)+' / 5',22,606,20,cream,'left');
    for(const d of [-1,1]){
      box(560+(d===1?0:-145),604,145,3,'#754451');
      oval(560+d*beat*7,606,8,8,gold);
    }
    oval(560,605,beat<=6?23:18,beat<=6?red:ink,gold,3);
    txt('鼓',560,606,19,cream);
    const hint=s.phase==='scroll'?'收灯齐了，下一波补满体力！':
      s.players.some(p=>!p.hp)?'靠近队友击鼓救援':
      !s.pending.length&&!s.enemies.length?'走近金灯，收齐过关':
      s.enemies.some(e=>e.wind>0&&e.wind<20&&e.action.type!=='fan')?'现在击鼓！':
      s.shots.length?'纸箭近身时击鼓':
      b.back&&b.owner===-1?'靠近金圈接球':
      s.enemies.some(e=>e.armor)?'腾跃落地可破盾':'红圈变金时击鼓反震';
    txt(hint,1094,606,20,gold,'right');
    if(s.tick<100||s.phase==='scroll'){
      const label=s.phase==='scroll'?'收灯成功   »':s.wave===2?Lantern.streets[s.stage].boss+'  现身':s.wave===0?'靠近纸影  ·  按住舞狮':'第二波  ·  腾跃破阵';
      box(371,156,378,52,'#180e28da');txt(label,560,182,25,cream);
    }
  }
  function draw(s,inputs){
    if(cached!==s.stage)background(s.stage);
    now=s.tick+(s.phase==='scroll'?92-s.clear:0);
    const progress=s.phase==='scroll'?(1-s.clear/92):0;
    const pan=560*(s.wave+progress*progress*(3-2*progress));
    c.save();
    c.lineJoin='round';c.lineCap='round';
    c.drawImage(cache,-Math.round(pan),0);
    if(s.stage===3||s.phase==='scroll'){
      for(let i=0;i<3;i++){
        const f=(now+i*51)%154/154;
        c.globalAlpha=1-f;
        at(179+i*383,136+i%2*28,()=>{
          for(let k=0;k<22;k++)at(0,0,()=>{
            box(0,Math.sqrt(f)*(k%2?82:124),3,13*(1-f),k%2?gold:cream);
          },1,1,tau*k/22);
        });
      }
      c.globalAlpha=1;
    }
    for(let i=0;i<32;i++){
      const x=(i*131+now*(i%3+1)*.37)%1150,y=298-(i*89+now*.59)%310;
      oval(x,y,i%3+1,2,i%3?gold:red);
    }
    c.translate(shake*sin(now*7),shake*sin(now*13));
    const list=[...s.players,...s.enemies].sort((a,b)=>a.y-b.y);
    for(const e of list)oval(e.x,e.y,44,13,'#0c082576');
    for(const e of s.enemies)if(e.wind)warning(e);
    for(const d of s.drops)lamp(d.x,d.y-38+sin(d.age*.1)*5,.91,true);
    const b=s.ball;
    if(b.owner===-1&&b.back){
      oval(b.target.x,b.target.y,63,33,'#ffe36836',gold,3);
      txt('接',b.target.x,b.target.y+22,16,cream,'center',4);
    }
    for(const e of list){
      const i=inputs[e.id];
      if(e.kind)mask(e);
      else lion(e,i&&(i.x||i.y)||s.phase==='scroll');
    }
    if(b.owner===-1)silk(b.x,b.y-56-sin(b.age*.15)*13,1.08);
    else if(!b.cd){
      const p=s.players[b.owner];
      if(p&&!p.jump)silk(p.x-p.dir*58,p.y-83+sin(now*.1)*6,.74);
    }
    for(const o of s.shots)at(o.x,o.y-43,()=>{
      path('M-25 -9L16 0L-25 9L-12 0Z',red,cream,3);
    },1,1,Math.atan2(o.vy,o.vx));
    drawEffects();c.restore();hud(s);
    if(s.phase==='scroll'&&s.clear<21){
      c.globalAlpha=1-s.clear/21;box(0,0,1120,630,ink);c.globalAlpha=1;
    }else if(s.tick<16){
      c.globalAlpha=.68*(1-s.tick/16);box(0,0,1120,630,ink);c.globalAlpha=1;
    }
  }
  return {draw,effects,reset(){particles=[];shake=0;}};
}
