'use strict';
const Foundry=(()=>{
  const {units}=Brass;
  const ink='#04151e',gold='#ffc46c',aqua='#67ffea',red='#ff896d';
  const paint=[['#ffd882','#af5322','#582825'],['#99f9ff','#1184a2','#113553'],['#ffaaaa','#c33e49','#541938'],['#d7ff9b','#489c7a','#0b4b4d']];
  const TAU=Math.PI*2;
  function gradient(c,y,h,colors){
    const f=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));return f
  }
  function fill(c,color,line,width=2){
    if(color){c.fillStyle=color;c.fill()}
    if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
  }
  function path(c,points,color,line,width){
    c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(color)c.closePath();fill(c,color,line,width)
  }
  function oval(c,x,y,w,h,color,line,width){
    c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);fill(c,color,line,width)
  }
  function rect(c,x,y,w,h,r,color,line,width){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(c,color,line,width)
  }
  function label(c,str,x,y,size,color,line=ink){
    c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    if(line){c.lineWidth=4;c.strokeStyle=line;c.strokeText(str,x,y)}
    c.fillStyle=color;c.fillText(str,x,y)
  }
  function gear(c,x,y,r,t,col){
    c.save();c.translate(x,y);c.rotate(t);
    for(let i=0;i<12;i++){c.rotate(TAU/12);rect(c,-r*.12,-r,r*.24,r*.27,1,col)}
    oval(c,0,0,r*.72,r*.72,null,col,r*.22);oval(c,0,0,r*.38,r*.38,null,col,r*.08);
    path(c,[-r*.7,0,r*.7,0,0,0,0,r*.7,0,-r*.7],null,col,r*.13);c.restore()
  }
  function bot(c,id,x,y,s,time=0,hurt=0,hit=0,flip=false,boss=false,walk=0){
    c.save();c.translate(x,y);c.scale((flip?-1:1)*s,s);c.lineJoin='round';c.lineCap='round';
    const t=time*3+id,job=id%4,clan=id>>2;
    const [hi,base,lo]=paint[clan],plate=gradient(c,-28,46,[hi,base,lo]),trim=gradient(c,-20,42,['#fff4b1','#e8ab4d','#8a431c','#edb963']);
    const eye=boss?'#ff6330':'#6ffffc';
    function metal(p,color=plate){path(c,p,color,ink,2.6)}
    function rivet(x,y,r=3){oval(c,x,y,r,r,trim,ink,1.5)}
    for(let sign of [-1,1]){
      c.save();c.translate(sign*12,walk*sign*Math.sin(t*5)*5);
      rect(c,-6,9,12,17,3,'#506169',ink,3);
      rect(c,-9,21,22,10,3,trim,ink,3);rect(c,-8,26,20,4,1,lo);c.restore()
    }
    c.translate(hit*6-hurt*4,-1+Math.sin(t)*1.5-2*hit);c.rotate(hit*.11-hurt*.14);
    if(job===0){
      for(const i of [-33,-22]){
        rect(c,i,-26,9,34,3,lo,ink,3);rect(c,i-2,-29,13,7,1,trim,ink);
        oval(c,i+4,-33-3*Math.cos(t+i),3,2,'#fceac175')
      }
      metal([-31,-8,-19,-19,14,-18,31,-6,27,13,14,22,-17,21,-32,8]);
      rect(c,-34,-9,19,21,5,trim,ink,3)
    }else if(job===1){
      metal([-25,-26,-14,-30,-3,12,-17,14,-24,8],trim);
      for(let k=0;k<3;k++)rect(c,-22+k*2,-20+k*8,7,4,1,ink);
      metal([-18,-5,-6,-14,14,-10,20,5,10,19,-11,20,-21,9])
    }else if(job===2){
      for(const sign of [-1,1]){
        c.save();c.rotate(Math.sin(t)*.06);
        metal([-5,1,-43,sign*24,-23,sign*3-2,-36,sign*-4,3,-11]);
        path(c,[-29,sign*14,-12,1],null,hi,2);c.restore()
      }
      metal([-16,-12,15,-7,16,12,-4,20,-20,11]);
      metal([-19,4,-40,18,-24,17,-12,11],trim)
    }else{
      gear(c,-9,-7,30,t*.16,trim);
      metal([-21,-13,17,-9,19,9,10,20,-18,19,-24,4]);
      rect(c,-30,-3,11,21,5,trim,ink,3);
      oval(c,-24,10,4,4,eye)
    }
    oval(c,-2,8,9,9,trim,ink);oval(c,-2,8,5,5,ink);
    oval(c,-1,7,3,3,eye);
    c.save();c.translate(job===2?7:2,job===0?-1:-3);
    if(clan===0){
      metal([-16,-16,-10,-36,1,-30,9,-38,12,-16],trim);
      rect(c,-4,-40,6,17,1,base,ink)
    }else if(clan===1){
      metal([-15,-12,-28,-33,-12,-27,-9,-40,0,-22],hi);
      metal([8,-13,21,-34,22,-15],trim)
    }else if(clan===2){
      for(let k=-1;k<2;k++)metal([k*13-6,-22,k*23-3,-39+(Math.abs(k)*6),k*13+5,-22],trim)
    }else{
      metal([-8,-13,-28,-28,-18,-28,-34,-40,-8,-34,7,-24]);
      path(c,[-24,-34,-7,-25],null,hi,2)
    }
    const w=[21,17,16,18][job];
    rect(c,-w,-27,w*2,27,job===3?13:7,plate,ink,3);
    rect(c,-w+5,-19,w*2-3,14,6,ink,trim,1.5);
    if(job===1){
      oval(c,9,-12,10,10,trim,ink);oval(c,9,-12,7,7,ink);oval(c,10,-13,5,5,eye)
    }else if(job===2){
      metal([-w,-21,22,-27,12,-16,3,-13,-9,-15]);
      path(c,[-5,-13,6,-10,17,-15],null,eye,3)
    }else{
      for(const k of [-1,1])rect(c,4+k*7-3,-16,6,8,2,eye);
      if(job===0)rect(c,-20,-25,45,5,2,trim,ink)
    }
    rivet(-w+1,-10,4);path(c,[-11,-24,-3,-25],null,hi,2);
    if(boss)metal([-21,-30,-22,-47,-9,-38,0,-52,11,-37,23,-47,19,-30],gold);
    c.restore();
    c.save();c.translate(hit*8,0);
    if(job===0){
      metal([12,-6,35,-12,43,-6,40,18,25,28,12,19],trim);
      metal([17,-3,34,-7,38,-3,35,15,25,22,17,16]);
      path(c,[20,2,26,8,35,-1,26,14],hi);
      if(id===4)gear(c,26,7,8,t*.3,trim)
    }else if(job===1){
      c.translate(9,8);c.rotate(-.1-hit*.25);
      rect(c,3,-6,32,12,3,trim,ink,3);
      rect(c,24,-8,12,16,2,lo,ink);rect(c,32,-5,4,10,2,eye);
      if(id===9)rect(c,36,-3,14,6,0,trim,ink);
      if(id===13)rect(c,6,6,28,5,1,trim,ink);
      rect(c,-7,-8,22,18,5,plate,ink,3);rivet(4,0,4)
    }else if(job===2){
      c.translate(18,12);c.rotate(hit*-1.35);
      metal([-5,6,8,-1,23,-28,26,-8,13,6,0,12],trim);
      path(c,[4,6,19,-5,23,-20],null,eye,2);
      if(id===10)metal([14,-13,28,-33,7,-20],hi);
      if(id===2)gear(c,17,-5,10,t*2,trim);
      rivet(0,3,6)
    }else{
      c.translate(24,0);c.rotate(.2*Math.sin(t)+hit*.6);
      rect(c,-3,-19,6,43,2,trim,ink);gear(c,0,-17,13,-t*.36,trim);
      oval(c,0,-17,7,7,eye,ink);rivet(-2,10,5)
    }
    c.restore();
    if(hurt>0){c.globalAlpha=hurt*.53;oval(c,1,-2,30,25,'#ffede1')}
    c.restore()
  }
  const center=p=>[121+(p%8)*130,98+(p>>3)*111];
  function cell(x,y){
    const col=Math.floor((x-56)/130),row=Math.floor((y-42)/111);
    return col<0||col>7||row<0||row>3?-1:row*8+col
  }
  let ground;
  function platform(){
    ground=document.createElement('canvas');ground.width=1152;ground.height=528;
    const c=ground.getContext('2d');
    rect(c,40,41,1072,472,27,gradient(c,41,472,['#231713','#fac676','#743319']),ink,5);
    rect(c,42,25,1068,470,19,gradient(c,20,492,['#ffe9a6','#a16437','#45271a','#a66735','#f8c878']),ink,4);
    rect(c,51,36,1050,455,10,ink,'#523622');
    for(let i=0;i<32;i++){
      const [x,y]=center(i),enemy=i%8>=4,b=(i+(i>>3))%2;
      const colors=enemy?b?['#45505a','#212c37']:['#35424b','#172933']:b?['#19626b','#103947']:['#135261','#102e3e'];
      rect(c,x-64,y-55,128,109,5,gradient(c,y-55,110,colors),enemy?'#886150':'#347c83',1);
      rect(c,x-59,y-50,118,99,3,null,'#06141b65',1.5);
      for(const k of [-1,1])for(const j of [-1,1])oval(c,x+53*k,y+j*44,2,2,'#ffffff45');
      path(c,[x-6,y,x,y-6,x+6,y,x,y+6],null,'#aac6bd40',1.5)
    }
    rect(c,572,37,8,454,2,ink);for(let i=0;i<18;i++)rect(c,574,i*25+45,4,13,2,gold);
    for(const x of [47,1105])for(const y of [36,490]){
      oval(c,x,y,17,17,ink,gold);gear(c,x,y,13,0,'#a56d38');oval(c,x,y,4,4,gold)
    }
    for(let j=0;j<2;j++)for(let k=0;k<8;k++)rect(c,128+j*520+k*54,30,28,4,2,j?red:aqua)
  }
  function board(c,team,selected,clock,sim,now,hover,pad){
    if(!ground)platform();
    c.clearRect(0,0,1152,528);c.lineJoin='round';c.lineCap='round';
    for(const x of [42,1110]){
      gear(c,x,150,94,clock*.19,'#9c6932');gear(c,x,359,131,-clock*.12,'#855125')
    }
    c.drawImage(ground,0,0);
    if(!sim){
      if(pad){
        for(const p of [pad.home,pad.enemy]){
          const [x,y]=center(p);
          rect(c,x-61,y-51,122,103,6,'#ffcc4025',gold,3);
          gear(c,x,y,40,clock*.34,'#ffc46c81');
          label(c,['风','霜','光'][pad.stage],x-46,y+35,19,gold)
        }
      }
      const u=team.find(x=>x.p===selected);
      for(let i=0;i<32;i++){
        const [x,y]=center(i);
        if(u&&Brass.distance(i,u.p)<=u.range)rect(c,x-63,y-54,126,108,5,'#eeee7712','#eaca7459',1);
        if(i===selected||i===hover)rect(c,x-62,y-53,124,106,6,'#ffed9633',gold,4)
      }
    }
    const frame=sim?sim.frames[Math.min(sim.ticks,Math.floor(now))]:team;
    const ev=sim?sim.events.filter(e=>now>=e.tick&&now-e.tick<9):[];
    const positions=frame.map((f,i)=>{
      const [x,y]=center(f.p);
      if(sim){
        for(let j=0;j<4;j++){
          const k=Math.floor(now)-j;
          if(k>0&&sim.frames[k-1][i].p!==f.p){
            const [a,b]=center(sim.frames[k-1][i].p),d=Math.min(1,(now-k)/3.5);
            return [a+(x-a)*d,b+(y-b)*d-(team[i].job===2&&k===1?Math.sin(d*Math.PI)*54:0),1]
          }
        }
      }
      return [x,y,0]
    });
    team.forEach((u,i)=>{
      const f=frame[i];if(f.hp<=0)return;
      const [x,y,walk]=positions[i],color=u.side?red:aqua;
      const hurt=ev.findLast(e=>e.to===i&&['hit','cast'].includes(e.type)),hit=ev.findLast(e=>e.from===i&&['hit','skill'].includes(e.type));
      const pulse=e=>e?Math.max(0,1-(now-e.tick)/3):0;
      oval(c,x,y+29,43,10,'#03161bcb',color,2);
      if(f.shield)oval(c,x,y,47,39,'#5ddeff1c','#73dffc',2);
      bot(c,u.id,x,y+3,u.boss>=0?1.1:.95,clock,pulse(hurt),pulse(hit),u.side,u.boss>=0,walk);
      if(f.frozen)rect(c,x-41,y-38,82,73,15,'#9de9ff77','#b9ffff',3);
      if(u.mark){
        for(const k of [-1,1])path(c,[x+k*47,y-14,x+k*37,y,x+k*47,y+14],gold,ink);
      }
      if(sim){
        rect(c,x-43,y-50,86,11,3,ink);
        rect(c,x-41,y-49,82*f.hp/u.max,6,2,color);
        if(f.shield)rect(c,x-41,y-49,82*f.shield/u.max,3,1,'white');
        for(let j=0;j<f.energy;j++)rect(c,x-40+j*27,y-41,24,3,0,gold)
      }else{
        label(c,(u.boss>=0?'首领':units[u.id].name)+' '+'★'.repeat(u.s),x,y-44,16,u.boss>=0?gold:color);
        if(u.part>=0)label(c,Brass.parts[u.part][0],x+39,y+37,13,gold)
      }
    });
    for(const e of ev){
      const d=(now-e.tick)/9,[x,y]=positions[e.to],[a,b]=positions[e.from];
      const attack=e.type==='hit'||e.type==='cast',down=e.type==='down',skill=e.type==='skill';
      const col=down?red:e.type==='hit'?'#ffe5ac':e.type==='cast'?gold:skill?'#fff09a':aqua;
      c.save();c.globalAlpha=Math.min(1,(1-d)*2);
      if(attack&&d<.28){
        path(c,[a,b,(a+x)/2,(b+y)/2-9,x,y],null,col,e.type==='cast'?6:3);
        oval(c,x,y,8,8,'white')
      }
      if(down||attack||skill){
        for(let k=0;k<9;k++){
          const r=k*2.4,dx=Math.cos(r),dy=Math.sin(r),l=(down?85:50)*d;
          path(c,[x+dx*l,y+dy*l,x+dx*(l+9),y+dy*(l+9)],null,col,down?5:2)
        }
        if(skill||down)oval(c,x,y,8+d*54,6+d*42,null,col,3)
      }
      if(!down){
        const text=attack?'−'+e.value:e.type==='shield'?'盾+'+e.value:e.type==='heal'?'+'+e.value:e.value;
        label(c,text,x+(attack?(e.from%3-1)*20:0),y-(skill?32:6)-d*50,skill?24:e.type==='hit'?17:20,col)
      }
      c.restore()
    }
  }
  function icon(canvas,id){
    const c=canvas.getContext('2d');bot(c,id,60,57,1.16,0)
  }
  return {board,cell,icon}
})();
