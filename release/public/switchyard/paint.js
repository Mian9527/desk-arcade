'use strict';
(function(root){
  const E=root.Switchyard;
  const TAU=Math.PI*2, ink='#293e46';
  const controls={'1':[655,291],'2':[870,272],'3':[870,571],'4':[180,267],'5':[180,453],Q:[345,265],W:[345,455]};
  // Tiny single-ink postmarks. The same die appears on the offer, ticket
  // and completed page of the passport.
  const dies={
    mill:'M22 49L27 32H37L42 49M15 49H49M32 29L24 12H32V29L49 21V29H32L40 46H32V29L15 37V29Z',
    post:'M13 20H51V46H13ZM13 20L32 35L51 20M13 46L26 31M51 46L38 31M25 14H39',
    twin:'M24 15L28 24L38 25L30 32L33 42L24 36L15 42L18 32L10 25L20 24ZM43 29L46 36L54 37L48 42L50 49L43 45L37 49L39 42L34 37L41 36ZM44 11V21M39 16H49',
    coast:'M37 10L17 35H29L26 53L47 26H34ZM12 23H19M44 40H51',
    mine:'M15 34L23 20L28 28L36 13L49 34M15 34H49L43 45H21ZM23 43V49H27V43M37 43V49H41V43M29 26L35 30L39 24',
    garden:'M32 23C15 6 9 30 23 32C6 49 30 55 32 41C49 58 55 34 41 32C58 15 34 9 32 23ZM28 32A4 4 0 1 1 36 32A4 4 0 1 1 28 32',
    clock:'M32 18V32L42 38M12 32A20 20 0 1 1 52 32A20 20 0 1 1 12 32M12 32H17M47 32H52M32 47V52',
    port:'M14 32H50L43 42H21ZM23 32V24H42V32M27 24V15H34V24M13 47Q18 43 23 47T33 47T43 47T53 47M35 15L41 13'
  };
  function seal(key){
    return '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">'+
      '<circle cx="32" cy="32" r="30"/><circle cx="32" cy="32" r="26" stroke-width="1.6" stroke-dasharray="1 3"/><path d="'+dies[key]+'"/></svg>';
  }
  function painter(canvas,makeCanvas,small=false){
    let c=canvas.getContext('2d'),land,theme,scene,seed=17;
    const random=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296);
    const color=(...colors)=>colors[Math.floor(random()*colors.length)];
    const local=(x,y,fn,angle=0,size=1)=>{
      c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);fn();c.restore();
    };
    function grad(y,h,...colors){
      const g=c.createLinearGradient(0,y,0,y+h);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
      return g;
    }
    function finish(fill,stroke,w){
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
    }
    function box(x,y,w,h,r,f,s,l=2){
      c.beginPath();c.roundRect(x,y,w,h,r);finish(f,s,l);
    }
    function dot(x,y,r,f,s,l=2,h=r){
      c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);finish(f,s,l);
    }
    function poly(points,f,s,l=2){
      c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
      if(f)c.closePath();
      finish(f,s,l);
    }
    const line=(x,y,a,b,s,w)=>poly([x,y,a,b],null,s,w);
    function text(str,x,y,size,f,s,w=3){
      c.font='900 '+size+'px "Trebuchet MS","Microsoft YaHei",sans-serif';
      c.textAlign='center';c.textBaseline='middle';
      if(s){c.strokeStyle=s;c.lineWidth=w;c.strokeText(str,x,y)}
      c.fillStyle=f;c.fillText(str,x,y);
    }
    function tree(x,y,z,type){
      local(x,y,()=>{
        dot(6,3,17,'#3769434f',null,0,7);
        line(0,0,0,-21,'#735335',6);
        if(type===1||scene==='snow'){
          for(let i=0;i<3;i++){
            let w=18-i*3, yy=-7-i*12;
            poly([-w,yy,0,yy-w*1.55,w,yy,0,yy+4],['#257363','#318968','#4dae71'][i],'#326f55',1.5);
            poly([-w,yy,0,yy-w*1.55,-3,yy-1],i===2?'#92d970':'#60bf66');
            if(scene==='snow')poly([-w,yy,0,yy-w*1.55,w,yy,2,yy-5,-4,yy-2,-7,yy-6],'#f4fffa');
          }
        }else{
          const a=scene==='spring'?color(['#bd5768','#ff94a2','#ffd3c2'],['#ae5078','#ec85b2','#ffd0da']):
            type===2?['#bb592c','#ea8832','#ffcb58']:color(['#459347','#73ba45','#b7dd54'],['#208761','#42b66f','#94d950']);
          dot(0,-26,18,a[0],'#34604988',2,21);
          dot(-3,-31,16,a[1],null,0,17);
          dot(-7,-39,9,a[2],null,0,5.5);
          dot(-13,-32,2.4,a[2]);
          dot(7,-25,2,'#ffffff5c');
        }
      },0,z);
    }
    function fence(x,y,n){
      local(x,y,()=>{
        for(let j=0;j<2;j++)line(0,-5-j*6,n*17,-5-j*6,'#c29259',5);
        for(let j=0;j<=n;j++)box(j*17-3,-17,6,19,2,'#fff2ce','#b07b47',1.6);
      });
    }
    function house(x,y,z,roof='#e6663f',wall='#ffe8b4'){
      local(x,y,()=>{
        dot(6,0,45,'#40684654',null,0,10);
        box(-32,-42,64,43,3,wall,'#925331',2);
        box(-32,-41,64,19,2,'#85402645');
        box(-6,-19,14,20,2,'#995436','#7b4233');
        dot(4,-8,1.7,'#ffec95');
        for(let u of [-20,20]){
          box(u-6,-19,12,12,2,'#49858e','#fffceb',2);
          line(u,-18,u,-8,'#ffedc7',2);
          line(u-7,-5,u+7,-5,'#c67e46',3);
        }
        box(13,-66,13,25,1,'#b14f35','#843d30');
        box(11,-70,17,7,1,'#ffdfbb','#843d30');
        poly([-40,-25,-25,-55,25,-55,40,-25],roof,'#794138',2.6);
        for(let i=0;i<3;i++)line(-35+i*4,-30-i*8,35-i*4,-30-i*8,'#62274244',2);
        for(let j=-3;j<4;j++)line(7*j,-54,j*10,-27,'#ffefc845',2);
        line(-25,-55,25,-55,'#ffdc9c',4);
        line(-38,-24,38,-24,'#fff1c9',3);
        if(scene==='snow'){
          line(-25,-54,25,-54,'#f4ffff',8);
          line(-36,-26,36,-26,'#e8f9ff',7);
        }
        poly([-12,-29,0,-42,12,-29,12,-21,-12,-21],wall,'#985039',2);
        poly([-14,-30,0,-44,14,-30],null,'#813938',4);
        dot(0,-30,4,'#3d757a');
        for(let i=0;i<3;i++)dot(20-i*5,-77-i*9,4+i*1.3,'#fff9e698');
      },0,z);
    }
    function field(x,y,w,h){
      local(x,y,()=>{
        box(0,0,w,h,9,'#c88643','#ffe6a4',4);
        for(let i=6;i<w-6;i+=10){
          line(i+3,6,i+3,h-6,'#995331',5);
          line(i,6,i,h-6,'#edb43e',7);
          for(let j=6;j<h-5;j+=6)dot(i-1,j,2.7,color('#ffcf50','#ffe886','#ffec91'));
        }
      },-.09);
    }
    function mill(t){
      local(213,390,()=>{
        dot(5,0,44,'#476c4055',null,0,10);
        poly([-29,0,-16,-73,16,-73,29,0],'#ffedc0','#975331',3);
        box(-7,-18,14,18,4,'#824431');
        poly([-26,-61,0,-91,26,-61],'#df4a32','#903d2e',3);
        line(-26,-60,26,-60,'#ffca77',4);
        local(0,-53,()=>{
          for(let i=0;i<4;i++){
            c.rotate(Math.PI/2);
            box(7,-14,48,14,1,'#fff6d7','#885336',2);
            for(let j=15;j<53;j+=9)line(j,0,j,-13,'#c08754',2);
            line(0,0,56,0,'#9a5031',4);
          }
          dot(0,0,9,'#f3b237','#8f4a31',3);
        },t*.42);
      });
    }
    function water(){

      for(const [w,clr] of [[142,'#719e53'],[134,'#fee09c'],[114,'#b2f1ce'],[104,'#4ec9cd'],[92,'#36b8ca']]){
        c.beginPath();c.moveTo(510,-60);
        c.bezierCurveTo(520,95,785,10,661,180);
        c.bezierCurveTo(537,350,527,326,582,450);
        c.bezierCurveTo(637,574,754,592,510,800);
        c.lineWidth=w;c.strokeStyle=clr;c.stroke();
      }
      for(let i=0;i<3;i++){
        const [x,y]=[[646,108],[596,244],[640,585]][i];
        for(let j=0;j<11;j++){
          const a=x+random()*53-27,b=y+random()*56-28;
          line(a,b,a+random()*12+3,b,'#b2f3db95',3);
        }
      }
    }
    function road(coords,w){
      for(let [d,col] of [[6,'#bf9c5c80'],[3,'#ffedb7'],[0,'#edcf89']])poly(coords,null,col,w+d);
    }
    function rails(key){
      const edge=E.edges[key];
      const stroke=(offset,width,col)=>{
        c.beginPath();
        for(let d=0;d<=edge.length+3;d+=3){
          let {x,y,angle:a}=E.locate(key,Math.min(d,edge.length));
          c.lineTo(x-Math.sin(a)*offset,y+Math.cos(a)*offset);
        }
        c.lineWidth=width;c.strokeStyle=col;c.stroke();
      };
      stroke(2,37,'#58472d59');stroke(0,32,'#bdab81');
      for(let d=4;d<edge.length;d+=13){
        const p=E.locate(key,d);
        local(p.x,p.y,()=>{
          box(-3,-16,7,33,1,'#965634','#703d2a',1.6);
          line(-1,-14,-1,14,'#da9153',2);
        },p.angle);
      }
      for(let o of [-9,9]){
        stroke(o,6,ink);stroke(o-.5,3,'#e6e3ce');
      }
    }
    function station(i,dest){
      const [x,y]=E.nodes[E.letter(i)],col=E.stops[dest];
      local(x,y,()=>{
        box(-82,-36,148,75,8,'#967356','#846449',3);
        box(-82,-37,148,70,8,'#ebdbb5','#fff6d6',3);
        for(let a=-71;a<59;a+=14)line(a,-34,a,31,'#c69f74',2);
        box(-6,-26,71,50,4,col.color,ink,3);
        box(-12,-30,68,54,5,col.dark,ink,3);
        box(-10,-27,63,42,4,col.color);
        for(let j=0;j<5;j++)line(-7+j*13,-26,-7+j*13,13,col.light,3);
        box(-20,-21,11,44,3,'#fff1c6',ink,3);
        for(let j=0;j<4;j++)box(-19,-19+j*11,9,5,0,col.color);
      });
    }
    function mail(x,y,r,taken=false){
      local(x,y,()=>{
        box(-14,-10,28,20,3,taken?'#68dda1':'#fff8db',ink,2.5);
        poly([-12,-7,0,2,12,-7],null,ink,2);
        line(-12,7,-5,-1,ink,1.6);line(12,7,5,-1,ink,1.6);
        dot(0,2,3,'#d95431');
      },0,r);
    }
    function star(x,y,r,fill='#ffdc54'){
      const points=[];
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,radius=i%2?r*.48:r;
        points.push(x+Math.sin(a)*radius,y-Math.cos(a)*radius);
      }
      poly(points,fill,ink,r*.15);
    }
    function landmarks(){
      if(scene==='autumn'){
        for(const [x,y] of [[118,353],[1015,365],[778,327]]){
          local(x,y,()=>{
            dot(2,1,17,'#65302166',null,0,6);
            box(-12,-39,24,39,3,'#bf3b28',ink);
            box(-15,-44,30,12,5,'#ea6545',ink);
            line(-7,-28,7,-28,ink,4);
            mail(0,-14,.6);
          });
        }
        line(584,295,584,327,ink,5);
        mail(584,297,1.22);
      }else if(scene==='night'){
        for(const [x,y,n] of [[340,22,9],[705,656,7],[30,290,4],[964,141,5]]){
          const wire=[];
          for(let i=0;i<=n;i++)wire.push(x+37*i,y+18*Math.sin(i*Math.PI/n));
          poly(wire,null,ink,3);
          for(let i=0;i<=n;i++){
            const a=wire[2*i],b=wire[2*i+1]+13;
            dot(a,b,20,'#ffab5631');
            dot(a,b,10,i%2?'#ef5741':'#ffbe47',ink,2,12);
            dot(a,b,4,'#ffe49c',null,0,9);
            box(a-5,b-14,10,5,1,'#fcce5d');
            line(a,b+12,a,b+18,'#f2a745',3);
          }
        }
      }else if(scene==='snow'){
        local(425,169,()=>{
          poly([-34,1,-22,-41,15,-54,31,-10,37,1],'#536c83',ink,3);
          poly([-31,-15,-22,-41,15,-54,29,-20,7,-35,-11,-20],'#f4fcff');
          box(-19,-30,39,32,5,'#9e694b',ink,3);
          box(-12,-24,25,26,5,ink);
          box(-22,-33,46,8,2,'#c88548',ink,2);
          for(let x of [-16,17])dot(x,-19,4,'#ffce55',ink,1);
          poly([-10,-9,11,-9,8,-1,-7,-1],'#abbaad',ink,2);
        });
      }else if(scene==='spring'){
        for(const [x,y] of [[33,301],[94,421],[398,553],[749,404],[732,166],[980,692]]){
          for(let i=0;i<15;i++){
            const a=x+random()*67,b=y+random()*26;
            dot(a,b+3,7,'#44804c');dot(a,b,6,color('#f8789b','#fff4b5','#faab49'));
            dot(a,b,2,'#ae5a39');
          }
        }
      }else if(scene==='copper'){
        local(497,186,()=>{
          box(-22,-48,45,46,3,'#bb6743',ink,3);
          poly([-31,-48,0,-83,31,-48],'#438274',ink,3);
          dot(0,-25,19,'#fff1b4',ink,3);
          poly([-10,-31,0,-25,5,-38],null,ink,4);
          line(0,-84,0,-95,'#69402b',3);
          dot(0,-94,4,'#ffcc4d');
        });
      }else if(scene==='coast'||scene==='port'){
        local(704,272,()=>{
          dot(6,1,27,'#4e7c686b',null,0,8);
          poly([-20,0,-12,-58,12,-58,20,0],'#fff7d4',ink,3);
          poly([-18,-14,-16,-28,14,-40,16,-26],'#e55336');
          box(-14,-72,28,21,4,'#ffdf7d',ink,3);
          poly([-19,-72,0,-88,19,-72],'#de523b',ink,3);
          line(-18,-51,18,-51,ink,5);dot(0,-62,5,'#fff6ce');
        });
        for(const [x,y] of [[576,554],[580,154],[619,228]]){
          local(x,y,()=>{
            for(let i=0;i<7;i++)box(i*8,0,8,25,2,'#bf8149','#855335',1.6);
            for(let j of [3,52])dot(j,2,5,'#eeaa61',ink,1);
            dot(16,14,8,'#ee5935','#fffcea',3);dot(16,14,4,'#945b36');
          },-.18);
        }
      }
    }
    function landscape(s){
      seed=37;
      const level=s.level;
      const outer=level>=3;
      const autumn=['autumn','night','copper'].includes(scene);
      const palettes={
        autumn:['#e9bc68','#d3cb64','#e4aa5b'],night:['#957784','#b8a697','#908289'],
        snow:['#badce6','#e1f6f9','#96cbd3'],copper:['#f0ad68','#e4c586','#dc8563'],
        spring:['#8fcea0','#c0df94','#8ec477'],port:['#82c9aa','#abda9e','#7ab9ad'],
        coast:['#75cdbf','#fee293','#7bd5c7']
      };
      box(0,0,1200,720,0,grad(0,720,...(palettes[scene]||['#90cb6d','#b8da73','#8ec960'])));
      for(let i=0;i<130;i++)dot(random()*1200,random()*720,random()*63+12,
        scene==='snow'?color('#fcffff54','#67a2c31e'):color('#f1ed8c28','#6ead4c29'),null,0,random()*24+14);
      for(let i=0;i<1800;i++){
        const x=random()*1200,y=random()*720;
        const a=random();
        if(scene==='snow'){dot(x,y,random()*2+1,color('#ffffff99','#5a8db528'));continue}
        if(a<.24){
          line(x-3,y-3,x,y,'#558f4385',2);line(x+3,y-4,x,y,'#558f4385',2);
        }else dot(x,y,1+random()*2,a<.29?color('#fff4ce','#ff9d40','#fff2a5'):color('#e6ef8d72','#639d463d'));
      }
      road([-8,372,142,372,284,371,369,307,420,163,464,70,449,-10],19);
      road([287,368,401,472,420,566,380,748],18);
      road([937,-18,950,134,958,373,960,551,919,741],21);
      road([1200,359,743,359,682,437,731,597,829,719],16);
      water();
      field(19,314,116,46);field(60,384,112,63);
      field(749,385,104,51);
      if(scene==='snow')for(const [x,y,w,h] of [[19,314,116,46],[60,384,112,63],[749,385,104,51]]){
        local(x,y,()=>box(0,0,w,h,9,'#e8faffbb','#ffffff',4),-.09);
      }
      if(!outer){field(274,45,105,74);field(395,596,108,76);field(744,87,84,54)}
      for(let [x,y,n] of [[12,291,7],[28,465,6],[767,449,5],[379,78,4],[975,704,7],[18,119,6],[749,64,5],[458,516,3]])fence(x,y,n);
      for(let [x,y,n] of [[-10,43,8],[207,56,5],[764,39,7],[1010,42,7],[-14,705,13],[1000,706,5],[420,708,5],[997,366,5],[426,169,3],[687,493,3],[476,276,2],[280,340,2],[285,420,2],[412,579,3],[709,195,3],[10,430,2],[1004,522,4],[1005,217,4]]){
        for(let i=0;i<n;i++)tree(x+31*i,y+random()*21-11,.68+random()*.5,autumn?color(2,1,2):color(0,0,1));
      }
      if(!outer){
        for(let [x,y,n] of [[170,143,4],[300,644,3],[827,641,3],[870,106,2]])for(let i=0;i<n;i++)tree(x+32*i,y,1,i%2);
        house(419,124,1.12);house(776,624,1.05,'#277e88');
        house(350,662,.9,'#457fa1');
      }
      house(64,111,1.12,'#277f91');house(136,96,.84);
      house(73,630,1.11);house(155,626,.85,'#317792');
      house(506,197,.89,'#34808b');house(820,340,.7);
      house(1099,375,.77,'#277e88');house(1171,366,.9);
      house(487,559,.87,'#cf5d39');
      for(let [x,y] of [[27,205],[27,515]]){
        box(x-30,y-35,128,74,6,'#dbb685','#a37651',3);
        for(let i=0;i<10;i++)line(x-27+i*12,y-33,x-27+i*12,y+36,'#b88b5e',2);
      }
      // Plank bridge across the river.
      box(488,332,166,64,6,'#74422c','#6f4233',3);
      for(let i=0;i<14;i++)box(488+12*i,332,11,56,2,'#d58c52','#95502d',1.5);
      for(let y of [332,388]){
        line(486,y,654,y,'#7c3a29',7);line(487,y-2,654,y-2,'#ffcb79',3);
        for(let i=0;i<5;i++)dot(490+i*41,y,5,'#e69b55','#76412b');
      }
      if(outer)for(const [key,d] of Object.entries(E.spans)){
        const {x,y}=E.locate(key,d);
        local(x,y,()=>{
          box(-90,-23,180,52,4,'#744635',ink,2);
          for(let i=-7;i<=7;i++)box(i*12-5,-22,10,45,1,'#d4985b');
          for(const j of [-22,22]){
            line(-90,j,90,j,'#ffcb7a',4);
            for(let i=-2;i<=2;i++)dot(i*44,j,4.5,'#f4be7c','#744635');
          }
        });
      }
      for(let i=0;i<4;i++)station(i,E.destination(s,i));
      for(let k in E.edges)if(outer||!['4U','5V'].includes(k))rails(k);
      for(let y of [205,515]){
        box(-16,y-34,73,71,4,'#ffe5b2',ink,3);
        box(18,y-24,43,48,7,'#3e4541',ink,3);
        box(-19,y-39,57,74,5,'#277785',ink,3);
        for(let j=0;j<7;j++)line(-12,y-34+j*10,34,y-34+j*10,'#65aab0',3);
        box(-8,y-7,42,14,3,'#1c5561',ink,2);
        text(y===205?'北':'南',17,y,23,'#fff2c7',ink,4);
      }
      if(scene==='night'){
        box(0,0,1200,720,0,'#23255291');
        for(const [x,y] of [[64,96],[136,85],[73,616],[155,615],[506,186],[820,331],[1099,365],[1171,355],[487,548],[495,331],[652,389]]){
          const glow=c.createRadialGradient(x,y,2,x,y,53);
          glow.addColorStop(0,'#fffac7e6');glow.addColorStop(.32,'#ffbc598a');glow.addColorStop(1,'#ff974000');
          dot(x,y,53,glow);dot(x,y,4,'#fff5b9');
        }
      }
      if(s.tour)landmarks();
    }

    function label(s,i){
      const dest=E.destination(s,i),[x,y]=E.nodes[E.letter(i)],col=E.stops[dest];
      local(x-25,y-54,()=>{
        if(small){
          box(-42,-26,84,57,12,col.color,ink,5);
          text(E.letter(dest),0,6,48,'white',col.dark,5);
          return;
        }
        box(-59,-20,119,45,10,ink,ink,4);
        box(-59,-22,119,42,9,'#fff6d9',ink,3);
        box(-54,-17,34,32,6,col.color,col.dark,2);
        text(E.letter(dest),-37,0,27,'white',col.dark,3);
        text(col.name,18,0,24,ink);
      });
    }
    function highlight(s,clock){
      const keys=new Map([...E.route(s,'N'),...E.route(s,'S')].map(k=>[k,0]));
      for(const t of s.trains){
        const edge=t.path.at(-1);
        keys.set(edge,Math.min(keys.get(edge)??Infinity,t.d));
        for(const k of E.route(s,edge[1]))keys.set(k,0);
      }
      for(const [k,start] of keys){
        const e=E.edges[k];
        c.beginPath();
        for(const p of e.points)if(p.d>=start)c.lineTo(p.x,p.y);
        c.strokeStyle='#f8c235';c.lineWidth=9;c.stroke();
        c.strokeStyle='#fff9a3';c.lineWidth=5;c.stroke();
        for(let d=(clock*45)%90;d<e.length;d+=90){
          if(d<start)continue;
          const p=E.locate(k,d);
          local(p.x,p.y,()=>poly([-4,-5,2,0,-4,5],null,'#b76114',3),p.angle);
        }
      }
    }
    function train(t,clock,skin,s){
      const col=E.stops[t.dest],p=E.position(t),v=s.tour;
      const car=(behind,engine)=>{
        const a=E.position(t,behind);
        if(a.x<49)return;
        local(a.x,a.y,()=>{
          box(-25,-13,48,34,8,'#182f3e66');
          box(-24,-15,48,30,4,ink,ink,2);
          for(let i of [-14,0,14]){
            box(i-5,-18,10,36,3,ink);
            for(let y of [-16,16])dot(i,y,3,'#e9bc60');
          }
          if(engine){
            poly([21,-15,28,-10,28,10,21,15],'#f86138',ink,2);
            box(-7,-12,28,24,6,grad(-12,24,col.light,col.color,col.dark),ink,2);
            box(-23,-15,22,30,4,col.color,ink,2);
            box(-19,-11,13,21,2,col.dark);
            line(-20,-11,-4,-11,col.light,3);
            line(4,-10,4,10,'#ffdf7d',3);
            dot(14,0,8,'#4b4e49',ink,3);
            dot(14,0,5,ink,'#ffc86a',2);
            dot(25,0,4,'#fffad6','#ef9c2a');
            line(-32,0,-24,0,ink,5);
            if(skin===1){
              box(-24,-15,23,30,4,null,'#ffda72',3.2);
              for(let x of [1,9,20])line(x,-12,x,12,'#ffe383',2);
              dot(14,0,8,null,'#ffce59',2);
            }else if(skin===2){
              poly([-21,-14,9,-14,27,-7,29,0,27,7,9,14,-21,14],'#f4eedb',ink,2);
              box(-18,-10,28,20,5,col.color);
              poly([6,-10,15,-8,20,0,15,8,6,10],'#255560',ink,2);
              line(-15,-6,6,-6,col.light,3);dot(24,0,3,'#f5bd2b');
            }else if(skin===3){
              box(-24,-15,24,30,4,grad(-14,28,'#503579','#974493','#3b215f'),'#ffe482',2);
              star(-12,0,10);
              dot(14,0,9,null,'#ffd677',2);
            }
          }else{
            box(-22,-14,44,28,5,col.color,ink);
            box(-18,-9,36,18,4,col.light,col.dark,2);
            for(let j=-13;j<=13;j+=13)line(j,-8,j,8,col.color,3);
            if(t.freight){
              box(-19,-11,38,22,2,'#5b5344','#ffc56e',2);
              for(let j=0;j<7;j++)dot(-14+j*4.7,j%2?4:-3,5.3,j%2?'#435164':'#738295',ink,1.6);
            }else if(skin===1){
              line(-19,-12,19,-12,'#ffed92',3);line(-19,12,19,12,'#ffd65a',3);
            }else if(skin===2){
              for(let j=-13;j<=13;j+=13)box(j-5,-7,10,14,2,'#315466','#fff7df');
            }else if(skin===3)star(0,0,11);
            if(t.mail)mail(0,0,.9,t.path.includes('M1'));
            if(t.twin)star(0,0,12);
          }
        },a.angle);
      };
      if(t.freight)car(134,false);
      car(79,false);car(24,true);
      if(p.x<44)return;
      for(let j=0;j<5;j++){
        const age=(clock*1.35+j*.2)%1;
        const a=E.position(t,11+(t.wait?0:age*58));
        c.globalAlpha=(1-age)*.78;
        const x=Math.max(42,a.x)-age*18,y=a.y-age*37;
        if(skin===3)star(x,y,4+age*8,j%2?'#fff674':'#e7b8ff');
        else if(skin!==2)dot(x,y,4+age*10,'#fffdf2','#e8ebdc',1);
      }
      c.globalAlpha=1;
      const urgent=t.due-clock<4;
      const budget=t.wait?E.slack(s,t):null;
      // Keep the destination clear of switches as the engine passes.
      const anchor=E.position(t,27);
      const under=anchor.x>1000||['S5','5W','WM','5V','M1'].includes(t.path.at(-1));
      local(Math.max(70,anchor.x),anchor.y+(under?1:-1)*(small?43:35),()=>{
        dot(1,2,19,ink);
        dot(0,0,19,col.color,'#fff5d9',3.5);
        text(E.letter(t.dest),0,1,26,'white',col.dark,3);
        special(t,-21,-13);
        if(budget!=null&&budget<4){
          box(15,-14,63,27,8,'#b43c23','white',2);
          text(budget>0?'余'+budget.toFixed(1):'晚点',46,0,17,'white');
        }else if(urgent){
          box(15,-14,34,26,8,'#c63128','white',2);
          text(Math.ceil(t.due-clock)+'s',32,0,17,'white');
        }else if(t.twin&&v?.windows[t.twin]>clock){
          box(14,-13,44,26,9,'#753175','#ffdf68',2);
          text((v.windows[t.twin]-clock).toFixed(1),36,0,18,'#fffacc');
        }
      },0,small?1.53:1);
    }
    function special(t,x,y){
      local(x,y,()=>{
        if(t.fast)poly([-2,-10,8,-10,2,0,9,0,-6,17,-2,4,-10,4],'#fff47c',ink,2);
        if(t.mail)mail(-1,-2,.85,t.path?.includes('M1'));
        if(t.twin){star(-1,0,16);text(t.twin,-1,1,14,ink)}
        if(t.freight)poly([-12,0,0,-12,12,0,0,12],'#6a8197',ink,3);
      });
    }
    function departure(s,lane){
      if(!E.ready(s,lane))return;
      const t=s.queues[lane][0],seconds=Math.max(1,Math.ceil(t.ready+4-s.time));
      local(90,lane?515:205,()=>{
        const col=E.stops[t.dest];
        box(-43,-23,86,50,13,ink,ink,3);
        const relay=E.opportunity(s,lane);
        box(-43,-25,86,47,13,col.color,relay?'#ffda41':'#fff9e3',relay?7:4);
        text(E.letter(t.dest),-20,0,32,'white',col.dark,3);
        text(seconds,7,0,24,'white',col.dark,3);
        poly([21,-10,34,0,21,10],'#ffffcd');
        special(t,-39,-22);
        if(relay)star(37,-22,15);
      },0,small?1.24:1);
    }
    function dial(s,k,hover,alert){
      const [x,y]=controls[k],[u,v]=E.nodes[k];
      line(x,y,u,v,ink,7);line(x,y,u,v,'#fcf2d0',3);
      const signal=k==='Q'||k==='W';
      const red=s.red[Number(k==='W')];
      const face=signal?(red?'#e74132':'#049877'):'#ffce49';
      c.save();
      if(small){c.translate(x,y);c.scale(1.45,1.45);c.translate(-x,-y)}
      if(E.travel.clockwork(s.tour)&&k==='1'){
        local(x,y,()=>{
          for(let i=0;i<10;i++){
            c.rotate(TAU/10);
            box(-6,-37,12,12,3,'#bc7140',ink);
          }
        },s.time*.6);
      }
      if(alert){
        dot(x,y,32+2*Math.sin(s.time*9),null,'#fffbd1',9);
        dot(x,y,32+2*Math.sin(s.time*9),null,alert==='mail'?'#216eb1':'#d34523',5);
      }
      const locked=E.travel.blocked(s.tour)===k;
      dot(x,y+4,27,ink);
      dot(x,y,26,locked?'#677c78':face,ink,4);
      dot(x,y,22,null,hover?'white':'#ffffff8c',hover?4:2);
      if(locked){
        box(x-13,y-2,26,16,3,'#fff5bf',ink,2);
        box(x-8,y-13,16,12,5,null,'#fff5bf',4);
        dot(x,y+6,3,ink);
      }else if(signal){
        if(red)box(x-12,y-4,24,8,2,'#fff7de');
        else poly([x-7,y-13,x+12,y,x-7,y+13],'#fff7de');
      }else local(x,y,()=>{
        poly([-13,-4,1,-4,1,-12,15,0,1,12,1,4,-13,4],ink);
      },s.switches[k]?.64:-.64);
      dot(x-24,y-16,13,ink);
      text(k,x-24,y-15,18,'white');
      if(alert==='turn'){
        dot(x+25,y-22,12,'#c83426','white',2);
        text('!',x+25,y-21,19,'white');
      }else if(alert==='mail')mail(x+25,y-22,.96);
      c.restore();
    }
    function atmosphere(t){
      if(scene==='snow'||scene==='spring'||scene==='night'){
        for(let j=0;j<48;j++){
          const x=(j*197+t*9+Math.sin(t+j)*17)%1200;
          if(scene==='night'){
            dot(x,30+(j*129)%654+8*Math.sin(t+j),1.8+Math.sin(j+t*2),'#ffee8e99');
          }else{
            const y=(j*151+t*(33+j%6*3))%720;
            if(scene==='snow')dot(x,y,1+j%3,'#ffffffba');
            else local(x,y,()=>dot(0,0,5,'#ffe3e4ab',null,0,2.3),j+t);
          }
        }
      }
    }
    function works(v){
      const k=E.travel.blocked(v);
      if(!k)return;
      local(464,k==='4'?96:624,()=>{
        for(const x of [-20,20])line(x,-18,x,18,ink,7);
        box(-37,-10,74,20,3,'#ffdc71',ink,3);
        for(let i=0;i<5;i++)line(-31+i*13,7,-24+i*13,-7,ink,6);
        for(let x of [-20,20])dot(x,-20,6,'#ff6123',ink,2);
      });
    }
    function ferry(gate,trains){
      if(!gate)return;
      const {closed,elapsed,duration,seconds}=gate;
      if(closed){
        for(const [k,d] of Object.entries(E.spans)){
          const {x,y}=E.locate(k,d);
          for(const i of [-1,1])dot(x+i*88,y+22,6,'#5bffc2',ink,2);
        }
        for(const y of [205,515]){
          local(332,y,()=>{
            box(-6,-28,11,56,3,'#fff3d0',ink,2);
            for(let i=0;i<4;i++)box(-5,-25+i*13,9,7,0,'#d83c27');
            dot(0,-28,7,'#ef4639',ink,2);
          });
        }
        // The barriers are upstream. Give the last train time to clear.
        const occupied=trains.some(t=>['QM','WM','M1'].includes(t.path.at(-1))||
          t.path.at(-1)[0]==='1'&&t.d<100);
        if(!occupied&&elapsed>4.25&&elapsed<duration-.25){
          box(525,327,91,69,2,'#38bacc');
          for(let x of [522,614]){
            box(x-4,325,9,71,2,'#bb7146',ink);
            for(let i=0;i<4;i++)box(x-3,329+i*17,7,6,0,'#fff1a8');
          }
          const q=(elapsed-4.25)/(duration-4.5);
          local(566+10*Math.sin(q*TAU),245+q*232,()=>{
            dot(0,0,25,'#b6f2e9',null,0,54);
            poly([-20,-40,20,-40,19,24,0,48,-19,24],'#df5134',ink,3);
            box(-15,-31,30,54,7,'#fff1ba',ink,2);
            box(-12,0,24,13,2,'#20626e',ink,2);
            dot(0,-15,8,'#393a42','#f2af38',3);
            for(let i=0;i<4;i++)dot(-i*3,-25-i*10,i+4,'#fffae3ac');
          },Math.sin(q*TAU)*.14);
        }
      }
      box(414,137,183,39,11,closed?'#af4127':ink,'#fff1ae',3);
      text((closed?'恢复通行 ':'渡船抵达 ')+seconds+'s',505,157,22,'#fff9da');
    }
    function render(s,clock=s.time,hover='',skin=0){
      const nextTheme=s.tour?s.tour.key+s.tour.order.join(''):String(s.level);
      if(!land||theme!==nextTheme){
        theme=nextTheme;
        scene=s.tour?E.travel.info(s.tour).scene:s.level===5?'night':s.level===4?'autumn':'meadow';
        land=makeCanvas(canvas.width,canvas.height);
        const current=c;
        c=land.getContext('2d');
        c.scale(canvas.width/1200,canvas.height/720);
        c.lineCap=c.lineJoin='round';
        landscape(s);c=current;
      }
      c.setTransform(1,0,0,1,0,0);c.drawImage(land,0,0);
      c.scale(canvas.width/1200,canvas.height/720);
      c.lineCap=c.lineJoin='round';
      for(let i=0;i<4;i++)label(s,i);
      for(let i=0;i<3;i++){
        if((scene==='port'||scene==='autumn')&&i===1)continue;
        local([633,570,616][i]+Math.sin(clock+i)*6,[144,300,493][i],()=>{
          dot(0,2,10,'#135e8d59',null,0,19);
          dot(0,0,9,'#e2763c','#fff2c7',3,16);
          poly([0,-16,-12,7,0,6],'#fff7cf');
          poly([3,-12,11,5,3,5],'#ffffee');
        },[.6,.34,-.65][i]);
      }
      mill(clock);
      atmosphere(clock);
      highlight(s,clock);
      const alerts=E.alerts(s),gate=E.travel.lock(s);
      ferry(gate,s.trains);
      works(s.tour);
      for(const k in controls)if(s.level>=3||!['4','5'].includes(k))dial(s,k,k===hover,alerts[k]);
      for(const t of s.trains)train(t,clock,skin,s);
      departure(s,0);departure(s,1);
      const traffic=E.traffic(s),lamp=traffic.lane?'W':'Q';
      const board={both:'先放一列',hold:lamp+' 让车中',clear:lamp+' 可放行',risk:'留意会车',late:'已过信号',
        gate:traffic.caution&&traffic.lane<0?'需亮红灯':''}[traffic.state];
      if(board){
        const x=scene==='autumn'?492:511;
        const bg=traffic.state==='clear'?'#097755':['hold','both'].includes(traffic.state)?'#8a521c':'#b54029';
        const gold=traffic.state==='clear'&&E.opportunity(s,traffic.lane,true);
        box(x-62,275,125,39,10,gold?'#ffda58':bg,'#fff5cf',3);
        text(board,x,295,23,gold?ink:'white');
      }
      const shown=new Set();
      for(let i=s.events.length-1;i>=0;i--){
        const e=s.events[i];
        if(!e.msg)continue;
        const cell=Math.round(e.x/110)+','+Math.round(e.y/60);
        if(shown.has(cell))continue;
        shown.add(cell);
        const age=s.time-e.time;
        c.globalAlpha=Math.min(1,(2-age)*2);
        if(e.type==='arrive'&&age<1){
          for(let i=0;i<15;i++){
            const a=i*TAU/15,r=(28+(i%3)*19)*Math.sqrt(age);
            local(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r+40*age*age,()=>{
              box(-3,-6,6,12,1,['#ffef9d','#fc8258','#fffdf6'][i%3]);
            },a+age*9);
          }
        }
        const msg=e.msg.replace('−♥','−1').replace('+♥','补心');
        const y=e.type==='bypass'?(e.y<200?155:558):e.y+53-age*14;
        text(msg,Math.max(96,Math.min(e.x,1100)),y,26,e.type==='fault'?'#ffcc92':'#fcffa2',ink,6);
        c.globalAlpha=1;
      }
    }
    return render;
  }
  root.YardArt={painter,controls,seal};
})(globalThis);
