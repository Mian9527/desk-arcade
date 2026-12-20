'use strict';
const Ground=(()=>{
  const W=1280,H=770,pi=Math.PI;
  const bg=document.createElement('canvas');bg.width=W;bg.height=H;
  let cached='',c;
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function dot(x,y,w,h,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,2*pi);c.fill();
  }
  function path(points,col,fill=false,width=3){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(fill){c.fillStyle=col;c.fill()}else{c.lineWidth=width;c.strokeStyle=col;c.stroke()}
  }
  function label(t,x,y,size,col){
    c.fillStyle=col;c.textAlign='center';c.font='900 '+size+'px "Microsoft YaHei",sans-serif';c.fillText(t,x,y)
  }
  function glow(x,y,r,col){
    const d=c.createRadialGradient(x,y,0,x,y,r);
    d.addColorStop(0,col);d.addColorStop(1,'transparent');rect(x-r,y-r,2*r,2*r,d)
  }
  function stadium(g){
    cached=g.sky+'-'+g.rival.id;
    c=bg.getContext('2d');
    let seed=848;
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
    rect(0,0,W,H,'#081727');
    const seats=['#103451','#bc4c38','#0a213c','#406382','#efa952','#527c8a','#f38954','#173352'];
    for(let k=0;k<8;k++){
      const start=k*160;
      rect(start,0,14,104,'#1e3b53');
      for(let y=0;y<105;y+=12){
        rect(start,y,14,2,'#648298');
        for(let x=start+20;x<start+158;x+=9){
          if(rnd()<.12)continue;
          const h=y+rnd()*6;
          dot(x,h,3,4,rnd()<.6?'#172437':'#d79273');
          rect(x-4,h+3,8,7,seats[Math.floor(rnd()*8)]);
        }
      }
    }
    for(let i of [0,1]){
      const x=260+740*i;
      path([[x,100],[x+18,28]],'#dde0c9');
      path([[x+18,26],[x+61,39],[x+91,31],[x+81,78],[x+49,82],[x+8,66]],i?'#459ae5':'#f14934',true);
      path([[x+20,48],[x+53,57],[x+82,52]],'#fff4cd',false,6);
    }
    for(let x=0;x<W;x+=160){
      rect(x,97,158,29,x%320?'#f5c556':'#193454');
      label(x%320?'★   海 风 镇   ★':'草 根 球 会',x+79,118,16,x%320?'#203653':'#fff3d2')
    }
    rect(0,126,W,H-126,'#155540');
    const turf=c.createLinearGradient(0,140,0,740);
    turf.addColorStop(0,'#286d51');turf.addColorStop(.46,'#399760');turf.addColorStop(1,'#22734c');
    rect(25,132,1230,607,turf);
    for(let i=0;i<14;i+=2)rect(80+80*i,132,80,607,'#002d2227');
    for(let i=0;i<23500;i++)rect(25+rnd()*1229,132+rnd()*606,2+rnd()*3,1,rnd()<.5?'#efe7b626':'#092d3321');
    const chalk='#e7ffd6c9';c.strokeStyle=chalk;c.lineWidth=3;c.strokeRect(80,161,1120,548);
    path([[640,161],[640,709]],chalk);
    c.beginPath();c.ellipse(640,435,109,85,0,0,pi*2);c.stroke();dot(640,435,5,4,chalk);
    for(let i=0;i<2;i++){
      c.save();
      if(i){c.translate(W,0);c.scale(-1,1)}
      c.strokeRect(80,275,187,320);c.strokeRect(80,349,72,172);
      c.beginPath();c.ellipse(204,435,92,78,0,-.81,.81);c.stroke();dot(204,435,5,4,chalk);
      path([[79,386],[79,484],[27,484],[27,347],[67,340]],'#09263477',true);
      for(let x=28;x<77;x+=8)path([[x,481],[x-2,347]],'#edfcf09a',false,1);
      for(let y=347;y<483;y+=8)path([[27,y],[67,y-5]],'#edfcf084',false,1);
      path([[79,386],[68,340],[29,348],[29,484],[79,484],[68,438],[68,340]],'#fff6ce',false,4);
      path([[29,445],[68,438]],'#fffa',false,3);
      path([[79,386],[79,484]],'#d6e9c3',false,2);
      for(const y of [161,709]){
        path([[80,y],[80,y-34]],'#fff7dc');
        path([[80,y-35],[102,y-31],[80,y-20]],'#ff9f27',true);
      }
      c.restore()
    }
    rect(0,738,1280,32,'#10213a');
    for(let x=0;x<W;x+=12)rect(x,743,9,4,x%24?'#eabc55':'#4f7a89');
    for(let x of [115,1165]){
      path([[x-52,20],[x+52,20],[x+270,640],[x-270,640]],'#fffbb309',true);
      glow(x,32,282,'#fff5c980');
      for(let i=-4;i<=4;i++)for(let y=16;y<50;y+=13)rect(x+14*i,y,11,10,'#fffbe6')
    }
    if(g.sky===1)rect(0,0,W,H,'#20386435');
  }
  const {motion:M}=Club;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
  const project=(p,side)=>[80+(side?68-p.x:p.x)*1120/68,435+p.y*548/42];
  const resultText={goal:'破 门 ！',save:'飞 身 扑 救',miss:'射 偏',cut:'截 断 传 球',post:'击 中 门 框',block:'挺 身 封 堵'};
  function footballer(p,unit,side,carrier,keeper,ball){
    const [x,y]=p.xy;
    const shirt=keeper?(side?'#db91fa':'#ffd84c'):side?'#4ac8ff':'#ff5037';
    const dark=keeper?'#502867':side?'#1552a3':'#a92039';
    const skin=['#ffbc89','#b77851','#ee9e69','#dd8654'][unit.id%4];
    const pace=clamp(Math.sqrt(p.vx*p.vx+p.vy*p.vy)/5,0,1);
    const direction=Math.abs(p.dx)>2&&!keeper?Math.sign(p.dx):Math.sign(ball[0]-x)||(side?-1:1);
    const phase=p.d*2.16+unit.id*.73;
    const stride=Math.sin(phase)*pace;
    const bob=1.9*pace*Math.abs(Math.sin(phase))+.68*Math.sin(phase*.63);
    c.save();c.translate(x,y);
    c.lineCap='round';c.lineJoin='round';
    dot(3,1,18+Math.abs(p.dive)*10,6,'#00142266');
    if(carrier){
      dot(0,0,20,7,'#fff48e');dot(0,0,16,5,'#246447')
    }
    c.translate(0,-bob-p.jump*10);
    c.scale(direction,1);
    c.rotate((.085*pace+.11*p.kick)-.79*Math.abs(p.dive));
    c.translate(0,Math.abs(p.dive)*8);
    const shorts=keeper?'#362150':'#13243c';
    for(const sign of [-1,1]){
      const swing=sign*stride*7+(sign>0?p.kick*12:-p.kick*3)+sign*Math.abs(p.stretch)*4;
      const up=Math.max(0,-Math.cos(phase)*sign)*pace*6+Math.abs(p.kick)*(sign>0?8:2);
      const knee=sign*3+swing*.64+2;
      const foot=sign*4+swing;
      path([[sign*4,-17],[knee,-9-up*.38],[foot,-2-up]],skin,false,6.7);
      path([[knee,-8-up*.38],[foot,-2-up]],shirt,false,6.8);
      path([[foot-2,-2-up],[foot+4,-1-up]],'#081a2b',false,5);
      rect(foot,-4-up,4,1.5,'#ffdc5e');
      path([[sign*4,-19],[sign*4+swing*.23,-14]],shorts,false,8.2);
    }
    // Swing the arms opposite the legs; a diving keeper lifts both gloves.
    for(const sign of [-1,1]){
      const ax=sign*8,ay=-32;
      const elbow=sign*13-sign*stride*4+p.hands*sign*3;
      const end=sign*12-sign*stride*9+4;
      const handY=-19-p.hands*23-Math.abs(stride)*4;
      path([[ax,ay],[elbow,-24-p.hands*10],[end,handY]],skin,false,5.5);
      path([[ax,ay],[sign*11,-29-p.hands*6]],shirt,false,8.7);
      if(keeper)dot(end,handY,4.4,4.8,'#fbffe7')
    }
    path([[-11,-34],[-4,-37],[6,-37],[11,-34],[9,-17],[-10,-17]],dark,true);
    path([[-8,-33],[8,-34],[9,-20],[-8,-19]],shirt,true);
    path([[-9,-34],[-3,-35],[0,-32],[4,-35],[9,-34]],'#fff2cc',false,2);
    c.save();c.scale(direction,1);
    label(String(unit.number||unit.id),0,-21,12,keeper&&!side?'#472743':'#fff');
    c.restore();
    c.translate(p.kick*2,0);
    rect(-4,-39,9,5,skin);
    dot(1,-43,9.7,9.5,skin);
    dot(10,-41,2.5,2.4,skin);
    path([[-10,-41],[-10,-50],[-6,-54],[3,-55],[9,-53],[12,-48],[5,-48],[1,-46],[-5,-47],[-6,-41]],'#122035',true);
    if(unit.id%4===1)path([[-9,-49],[-3,-54],[5,-55]],'#6b3a32',false,3);
    if(unit.id%4===3)path([[-10,-49],[8,-50]],'#f8d45a',false,2.5);
    rect(6,-45,2.7,3.5,'#121c30');
    c.restore()
  }
  function ballSprite(q,side,t){
    const [x,y]=project(q,side);
    const z=q.z*22;
    dot(x+q.z*2,y+1,8.8+q.z,4.4,'#0b24376b');
    c.save();c.translate(x,y-7-z);
    c.rotate(t*12);
    dot(0,0,9.2,9.2,'#061a34');
    dot(0,0,8.1,8.1,'#fffbe5');
    dot(0,0,3,3,'#1b2a3f');
    for(let a=0;a<5;a++){
      c.rotate(2*pi/5);dot(0,-7,2.5,2.3,'#183054');
      path([[0,-3],[0,-6]],'#738896',false,.8)
    }
    c.restore()
  }
  function weather(g,time){
    if(g.sky===1)for(let i=0;i<208;i++){
      const x=(i*713-time*146%W+W)%W,y=(i*329+time*700)%H;
      path([[x,y],[x-4,y+13]],'#d7f1ff69',false,1.4)
    }
    if(g.sky===2)for(let i=0;i<18;i++){
      const x=(i*393+time*220)%W,y=(i*117)%H;
      path([[x,y],[x+28,y-5]],'#fffaba40',false,2)
    }
    // Tiny animated highlights above the advertising boards.
    for(let j=0;j<6;j++){
      const phase=time*1.8+j*7.18;
      if(Math.sin(phase*2.7)>.97){
        const x=(Math.floor(phase)*217+212)%W,y=(j*19+13)%80;
        rect(x-4,y,9,2,'#fffcde');rect(x,y-3,2,8,'#ffffff')
      }
    }
  }
  function track(scene,t,full){
    for(const link of scene.links){
      if(link.t0>=t||link.kind==='control'||(!full&&link.t1<t-.23))continue;
      const u=clamp((t-link.t0)/(link.t1-link.t0),0,1);
      const low=full?0:Math.max(0,u-.29);
      const trail=[];
      for(let k=0;k<=12;k++){
        const q=M.flight(link,low+(u-low)*k/12);
        const [x,y]=project(q,scene.e.side);trail.push([x,y-7-q.z*22])
      }
      path(trail,full?(link.kind==='shot'?'#ffe65a':'#f8ffe0b8'):'#fffacc91',false,full?3:4);
      if(full)dot(...trail[0],4,4,'#fff39a')
    }
  }
  function net(scene,after){
    const e=scene.e;
    if(e.result!=='goal'||after<=0||after>1.2)return;
    const point=scene.links.at(-1).to,force=Math.sin(after*18)*Math.exp(-after*3);
    c.save();
    if(e.side){c.translate(W,0);c.scale(-1,1)}
    const y=project(point,0)[1];
    for(let b=0;b<6;b++){
      const x=1204+b*8;
      path([[x,348],[x+force*12,y],[x,484]],'#fcffd399',false,2)
    }
    c.restore()
  }
  function draw(canvas,g,scene=null,progress=0,time=0,analysis=false){
    if(cached!==g.sky+'-'+g.rival.id)stadium(g);
    c=canvas.getContext('2d');
    const e=scene?.e,side=e?.side||0;
    const frame=scene?M.sample(scene,scene.time*progress):null;
    const players=frame?.players||M.shape(g.form,0).concat(M.shape(g.rival.form,1))
      .map(p=>({...p,d:0,vx:0,vy:0,kick:0,dive:0,jump:0,hands:0,stretch:0}));
    const ball=frame?.ball||{x:34,y:0,z:0};
    const xy=project(ball,side),t=frame?.t||0;
    // Gentle zoom on the final third, anchored to the correct goalmouth.
    const zoom=scene?1+(analysis?.13:.075)*smooth((t-scene.end+3)/2.6):1;
    c.save();
    c.translate((1-zoom)*(side?80:1200),(1-zoom)*418);
    c.scale(zoom,zoom);
    c.drawImage(bg,0,0);
    weather(g,frame?t:time);
    if(frame)track(scene,t,analysis);
    const onField=players.map((p,k)=>{
      const team=k<7?side:1-side;
      const list=team?g.away:g.home;
      const unit=e?list.find(x=>x.id===e.ids[k]):list[k%7];
      p.xy=project(p,side);p.dx=p.vx*(side?-1:1);
      return {k,p,team,unit}
    });
    onField.sort((a,b)=>a.p.xy[1]-b.p.xy[1]);
    let caption=null;
    for(const {k,p,team,unit} of onField){
      const carrier=frame?.carrier===k;
      footballer(p,unit,team,carrier,k%7===0,xy);
      if(carrier)caption=[unit.name,...p.xy]
    }
    if(frame)net(scene,frame.after);
    ballSprite(ball,side,t);
    if(caption&&(!frame.done||e.result==='cut')){
      const [name,X,Y]=caption,x=clamp(X,48,1232),y=Y-90;
      rect(x-41,y,82,25,'#07192cee');label(name,x,y+19,18,'#fff3c9')
    }
    c.restore();
    if(!frame)return;
    const {segment,done,after}=frame;
    const phase=done?resultText[e.result]:segment.kind==='shot'||segment.kind==='block'?
      (segment.from.z>1?'头球攻门':e.distance+' 米射门'):M.labels[e.pattern];
    const minute=done?e.minute:e.i*3+Math.floor((e.minute-e.i*3)*t/scene.end);
    rect(350,16,580,62,'#061d32ed');
    rect(350,16,8,62,side?'#65c9ff':'#ff6c45');
    label(minute+'′　'+Club.names[side?g.rival.id:0]+' · '+phase,640,58,28,side?'#b2eaff':'#ffd9bd');
    if(done){
      const goal=e.result==='goal';
      if(goal)for(let i=1;i<92;i++){
        c.save();c.translate((i*379+Math.sin(i+after*3)*33)%W,(after*318+173*i)%H);
        c.rotate(3*after+i);rect(-5,-2,13,6,['#ffcb5c','#ff6449','#fff3cb'][i%3]);c.restore()
      }
      const name=['cut','block'].includes(e.result)?e.stopper:e.name;
      const x=side?862:418;
      rect(x-210,318,420,goal?111:79,'#071c32eb');
      rect(x-210,318,7,goal?111:79,goal?'#ffd25e':'#75c9fc');
      label(name+' · '+resultText[e.result],x,371,35,goal?'#ffdb63':'#fff3da');
      if(goal)label(e.assist+' 助攻　/　'+e.distance+' 米',x,409,23,'#f7f1d0');
    }
    // A short broadcast cut bridges the three simulated minutes between clips.
    if(!analysis){
      const fade=Math.max(0,1-t/.16,1-(scene.time-t)/.17);
      if(fade>0){c.save();c.globalAlpha=fade*.78;rect(0,0,W,H,'#061b30');c.restore()}
    }
  }
  return {draw}
})();
