'use strict';
// Reuse the local courts. Only aiming and previews run here; the server
// simulates every shot, including fouls and any resulting change of turn.
(()=>{
  const canvas=document.getElementById('sheet'),ctx=canvas.getContext('2d');
  const rad=Math.PI/180;
  let repaint,animation;
  window.addEventListener('resize',()=>repaint?.(true));
  function lane(b,values,frame){
    const {rack,oil,wear}=b;
    const x=p=>480+p*72,y=p=>730-p*21;
    ctx.fillStyle='#123747';ctx.fillRect(0,0,960,800);
    for(let i=0;i<24;i++){
      ctx.fillStyle=i%2?'#e7bb80':'#dbad73';
      ctx.fillRect(120+i*30,0,30,800);
    }
    ctx.fillStyle='#3f4a56';
    for(const i of [-4,-2,0,2,4]){
      ctx.beginPath();ctx.moveTo(x(i),410);ctx.lineTo(x(i)-9,430);ctx.lineTo(x(i)+9,430);ctx.fill();
    }
    function dot(x,y,r,color){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
      ctx.strokeStyle='#3e2b2466';ctx.lineWidth=3;ctx.stroke();
    }
    if(values&&!frame){
      const sim=Tenpin.simulate(rack,oil,values,true,wear);
      ctx.beginPath();ctx.moveTo(x(values[0]),730);
      for(const item of sim.frames){if(item.y>23)break;ctx.lineTo(x(item.x),y(item.y))}
      ctx.strokeStyle='#204657';ctx.lineWidth=6;ctx.setLineDash([11,10]);ctx.stroke();ctx.setLineDash([]);
    }
    (frame?.rack||Tenpin.pins).forEach(([u,v,down],i)=>{
      if(!(rack&1<<i)||down>5)return;
      dot(x(u),y(v),26,'#fffdf5');dot(x(u),y(v),13,'#d44932');
    });
    dot(x(frame?.x??values?.[0]??0),y(frame?.y??0),35,'#403687');
  }
  window.ArcadeRender=({$,g,can,changed,submit})=>{
    const b=g.board,s=b.g,kind=b.kind;
    cancelAnimationFrame(animation);
    $('field').hidden=false;$('field').className='sport '+kind;
    canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=null;
    const fields=[...$('fields').querySelectorAll('input')];
    const values=()=>Object.fromEntries(fields.map(x=>[x.name,+x.value]));
    function set(obj){
      for(const field of fields)if(obj[field.name]!==undefined){field.value=obj[field.name];field.oninput()}
      repaint();
    }
    fields.forEach(field=>field.addEventListener('input',()=>repaint()));
    function animate(ms,paint){
      cancelAnimationFrame(animation);
      const start=performance.now();
      function tick(t){
        const f=(t-start)/ms;
        if(f>=1){repaint();return}
        paint(f);animation=requestAnimationFrame(tick);
      }
      animation=requestAnimationFrame(tick);
    }
    const motion=changed&&!matchMedia('(prefers-reduced-motion:reduce)').matches;
    const aim=fn=>{
      if(!can)return;
      canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fn(e)};
      canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))fn(e)};
    };
    if(kind==='darts'){
      let center={x:0,y:-103},hold=null;
      repaint=resize=>{
        if(resize)DartBoard.resize();
        const ms=hold?performance.now()-hold.at:680;
        const actual=Darts.throwPoint(center,Date.now(),ms);
        DartBoard.render(s,can?{center,actual,held:!!hold}:null,null,false);
      };
      if(can){
        canvas.onpointermove=e=>{center=DartBoard.coords(e);repaint()};
        canvas.onpointerdown=e=>{
          if(hold)return;
          canvas.setPointerCapture(e.pointerId);center=DartBoard.coords(e);
          hold={id:e.pointerId,at:performance.now()};
          function draw(){if(hold){repaint();animation=requestAnimationFrame(draw)}}
          draw();
        };
        canvas.onpointercancel=()=>{hold=null;repaint()};
        canvas.onpointerup=e=>{
          if(hold?.id!==e.pointerId)return;
          const ms=performance.now()-hold.at;hold=null;
          submit('answer',{...center,ms});
        };
      }
    }else if(kind==='golf'){
      const c=Golf.course(s),pos=s.players[s.turn].pos,r=Golf.ranges(c,pos);
      repaint=resize=>{
        if(resize)GolfView.fit(c,pos,false);
        const v=values(),aim={club:v.club-1,power:v.power/100,dir:v.dir*rad};
        let preview=null;
        if(can){
          const range=r[aim.club];
          if(range)preview={...Golf.shoot(c,pos,aim),aim,range};
          $('prompt').textContent=range?Golf.clubs[aim.club][0]+' · '+Math.round(range*aim.power)+' 米 · 点场地可自动选杆':'当前球位不能使用这支球杆。';
        }
        GolfView.draw(performance.now()/1000,null,0,preview,s.players.map(p=>p.pos));
      };
      aim(ev=>{
        const rect=canvas.getBoundingClientRect(),p=GolfView.world(ev.clientX-rect.left,ev.clientY-rect.top);
        const a=Golf.aimAt(c,pos,p);set({club:a.club+1,dir:a.dir/rad,power:a.power*100});
      });
    }else if(kind==='tenpin'){
      repaint=()=>lane(b,can?Object.values(values()):null);
      aim(e=>{
        const rect=canvas.getBoundingClientRect();
        set({aim:((e.clientX-rect.left)/rect.width-.5)*960/72});
      });
      if(motion&&b.shot){
        const {a,rack,wear}=b.shot,{frames}=Tenpin.simulate(rack,b.oil,a,true,wear);
        animate(1100,t=>lane({...b,rack},null,frames[Math.floor(t*frames.length)]));
      }
    }else if(kind==='pool'){
      repaint=()=>{
        const v=values(),p={a:v.angle*rad,p:v.power/100,x:v.x,y:v.y};
        PoolTable.draw(s,null,p,2,can,false);
      };
      aim(e=>{
        const rect=canvas.getBoundingClientRect(),cue=Pool.get(s.balls,0);
        const dx=(e.clientX-rect.left)*1120/rect.width-60-cue.x;
        const dy=(e.clientY-rect.top)*620/rect.height-60-cue.y;
        set({angle:Math.atan2(dy,dx)/rad});
      });
      if(motion&&b.motion){
        const m=Pool.start(b.motion,b.motion.input);
        animate(1250,t=>{
          while(!m.done&&m.age<t*5/Pool.DT)Pool.step(m);
          PoolTable.draw(s,m,null,0,false,false);
        });
      }
    }else if(kind==='curling'){
      repaint=resize=>{
        if(resize)Rink.resize(s);
        const v=values();let ghost=null;
        if(can){
          s.aim=Curling.shot(v);
          ghost=Curling.simulate(s.board,s.aim,Curling.turn(s),Curling.config(s),Curling.protectedTurn(s),v.brush,true);
        }
        Rink.render(s,ghost,null,[]);
      };
      aim(e=>{
        const p=Rink.point(e),v=values();
        set(Curling.draw(p.x,p.y,v.spin,Curling.config(s),v.brush));
      });
    }
    repaint(true);
  };
})();
