'use strict';
function ShadowArt(canvas,E){
  const c=canvas.getContext('2d'),a=56,b=31,w=1080,h=706;
  const ink='#07111e',pearl='#faf2cf',gold='#efbf75',aqua='#7cf5d8',red='#ff796c',violet='#ccb0fe';
  const point=p=>[540+(E.x(p)-E.y(p))*a,127+(E.x(p)+E.y(p))*b];
  const tile=(dx=0,dy=0,r=1)=>[dx,dy-b*r,dx+a*r,dy,dx,dy+b*r,dx-a*r,dy];
  const shift=(x,y,fn)=>{c.save();c.translate(x,y);fn();c.restore()};
  const on=(p,fn)=>shift(...point(p),fn);
  function path(arr,fill,stroke,line=1){
    c.beginPath();c.moveTo(arr[0],arr[1]);
    for(let i=2;i<arr.length;i+=2)c.lineTo(arr[i],arr[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke()}
  }
  function oval(x,y,rx,ry,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill();
  }
  function halo(x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    oval(x,y,r,r,g);
  }
  function box(x,y,width,height,col){c.fillStyle=col;c.fillRect(x,y,width,height)}
  function block(r,z,top,left,right,edge){
    const u=a*r,v=b*r;
    path([-u,-z,0,v-z,0,v,-u,0],left);
    path([0,v-z,u,-z,u,0,0,v],right);
    path(tile(0,-z,r),top,edge,1.3);
  }
  function label(str,x,y,col,size=18){
    c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.lineWidth=5;c.strokeStyle=ink;c.strokeText(str,x,y);c.fillStyle=col;c.fillText(str,x,y);
  }
  function statue(){
    block(.84,17,'#426074','#1c3042','#0e1b2a','#577383');
    shift(0,-18,()=>block(.61,6,'#597487','#243548','#192637','#617e85'));
    path([-20,-27,-17,-41,-6,-48,-10,-61,-6,-68,6,-69,11,-63,8,-51,6,-48,17,-44,22,-31,3,-20],'#4b687d', '#88a1a4');
    path([-20,-27,-17,-41,-6,-48,-10,-61,-6,-68,5,-68,-3,-63,-2,-51,5,-46,-12,-40,-7,-27],'#a9bbbb');
    path([4,-49,16,-43,22,-31,4,-20,-6,-25,8,-39,-11,-31],'#33485e');
    path([-11,-57,-2,-60,8,-58,10,-63,5,-69,-4,-70,-11,-65],'#79939e');
    path([-11,-58,-7,-63,0,-61,4,-65,9,-63],null,'#bed0c3',2);
  }
  function obstacle(p){
    if(p%5===0||p%7===2){statue();return}
    block(.97,26,'#253d51','#152638','#101b2b','#4d6374');
    path(tile(0,-26,.8),'#1b3043','#466077');
    path(tile(0,-26,.3),'#314759','#537784');
    for(const sign of [-1,1]){
      path([sign*53,-17,0,12,sign*-53,-17],null,'#846f57');
      path([sign*41,-18,sign*41,3,sign*12,19,sign*12,-2],null,'#284155',2);
    }
  }
  function curtain(){
    halo(0,-13,52,'#9879f040');
    block(.7,5,'#423b65','#242039','#171633','#a895c6');
    path([-27,-9,-27,-50,0,-63,27,-50,27,-9,0,6],'#292642','#b49ad7',1.6);
    path([-26,-50,-3,-61,-11,-28,-20,-23,-10,-4,-26,-10],'#9075b2');
    path([26,-50,3,-61,11,-29,20,-23,10,-4,26,-10],'#75549b');
    path([-27,-48,0,-61,27,-48],null,'#f0cf9f',3);
    path([-27,-52,0,-37,27,-52,0,-63],'#68558f');
    label('隐',0,-15,'#f4deff',19);
  }
  function door(){
    block(.77,6,'#584236','#382534','#191723',gold);
    path([-29,-9,-29,-52,0,-68,29,-52,29,-9,0,8],'#422d30',gold,2);
    path([-24,-11,-24,-49,0,-61,24,-49,24,-11,0,2],'#654331','#df9c53',1.7);
    path([0,-62,0,2],null,'#1b1924',3);
    path([0,-51,14,-32,0,-14,-14,-32],'#472a25',gold,2);
    oval(0,-34,4,4,pearl);box(-2,-31,4,7,pearl);
  }
  function jewel(){
    halo(0,-34,69,'#ffbc4e6b');
    block(.64,8,'#6e523a','#422f26','#413133',gold);
    shift(0,-9,()=>block(.43,12,'#fdce85','#926a41','#66413a',pearl));
    path([-25,-47,-13,-57,13,-57,25,-47,0,-22],'#fff9c4',pearl,2);
    path([-25,-47,0,-22,-10,-47,0,-57,10,-47,0,-22,25,-47],'#ed9142');
    path([-10,-47,10,-47,0,-22],'#ffc950');
    path([18,-68,20,-57,29,-55,20,-54,18,-43,16,-54,7,-55,16,-57],pearl);
    label('珍品',0,10,pearl,17);
  }
  function exit(ready){
    halo(0,-8,54,ready?'#76ffd685':'#65ffdc33');
    path(tile(0,0,.87),'#123d45',aqua,2);
    path([0,0,0,-42,20,-30,20,-9],null,aqua,3);
    path([0,0,-20,-9,-20,-32,0,-43],'#41aa93',aqua,2);
    label('撤离',0,8,aqua,17);
  }
  function envelope(active){
    const y=active?-87:-14;
    halo(0,y,active?62:41,'#f7426066');
    shift(0,y,()=>{
      path([-21,-12,21,-12,21,12,-21,12],'#9c2d45','#ffb8a1',1.7);
      path([-20,11,0,-3,20,11],'#d65258');
      path([-20,-11,0,4,20,-11],'#eb8172','#ffcd95',1.6);
      oval(0,2,5,5,gold);oval(0,2,3,3,'#902e3f');
    });
  }
  function lookingGlass(){
    halo(0,-21,57,'#53abff69');
    block(.5,6,'#2d658b','#1e485e','#112946','#69cbfc');
    oval(0,-29,20,28,'#93d5f4');oval(0,-29,17,25,'#1c325a');
    oval(0,-30,14,21,'#276794');
    path([-13,-24,-2,-50,5,-48,-10,-14],'#bdefff');
    path([-4,-10,10,-43,13,-36,1,-9],'#86cef3');
    label('镜',0,4,'#a5dffe',16);
  }
  function flower(open){
    if(!open){path(tile(0,1,.33),'#12354c','#467996');return}
    halo(0,-8,42,'#4dd2ff77');
    for(const sign of [1,-1]){
      path([0,1,sign*16,-25,sign*18,-6,0,5],'#53b4ed',pearl);
      path([0,4,sign*29,-10,sign*17,4,0,9],'#2483c4','#9fcaf6');
    }
    path([0,2,-9,-13,0,-32,9,-13],'#b2f2fa',pearl);
    oval(0,-6,6,5,gold);
  }
  function thief(s){
    const color=E.hidden(s)?violet:aqua;
    oval(0,0,27,10,'#031522ab');
    halo(0,-26,59,'#56ffd637');
    if(s.smoke){
      for(let i=0;i<4;i++)halo(-13+i*10,-16-i*7,38,'#ddaffc88');
    }
    path([-13,-23,-23,2,-5,-1,0,-14,8,2,21,3,11,-26],'#081020',color,2);
    path([-10,-34,-22,-15,9,-16,25,-5,12,-37],'#182237',color,2);
    path([-16,-42,-21,-56,-11,-68,5,-69,15,-59,12,-42,2,-33,-11,-35],'#091527',color,2);
    path([-18,-55,-10,-65,6,-67,12,-54,-3,-59],'#26556a');
    path([-17,-49,5,-55,-5,-47,-12,-46],pearl);
    path([-15,-39,-6,-34,17,-45,27,-41,45,-49,33,-32,17,-35,-4,-25,-14,-30],'#f15a58','#ffab75');
    path([-13,-86,-3,-78,7,-86],null,color,4);
  }
  function guard(g){
    oval(0,1,22,8,'#061120ab');
    const dx=[1,1,-1,-1][g.d],dy=[-1,1,1,-1][g.d];
    const u=dx*36,v=dy*20;
    path([u-dx*16,v-dy*1,u,v,u-dx*3,v-dy*11],null,'#ffd4a3',4);
    path([-13,-21,-17,2,-3,2,0,-11,6,2,18,2,11,-21],'#311e2a','#e06d59',2);
    path([-16,-31,0,-41,15,-32,21,-9,0,-6,-20,-12],'#732e3d','#f58562',1.5);
    path([-13,-31,3,-11,8,-12,-6,-34],'#deb072');
    oval(0,-41,13,14,'#201726');
    path([-15,-43,-20,-54,0,-60,19,-53,14,-42,0,-46],'#a64248','#ff9774',2);
    path([-16,-45,0,-48,16,-44,5,-39,-10,-39],ink);
    oval(0,-52,3,3,gold);oval(dx*6,-39,5,2,'#ffe2b7');
    halo(dx*18,-20,24,'#ff7843b3');oval(dx*18,-20,5,6,pearl);
    if(g.hold)label('听',0,-72,gold,17);
  }
  function backdrop(){
    shift(540,375,()=>{
      block(9.1,0,'#0b1a29',ink,ink);
      shift(0,3,()=>block(9,3,'#1a3344','#1c3445','#152738'));
      shift(0,35,()=>block(9,32,'#203247','#172839','#0b1929'));
      path([-503,16,0,295,503,16],null,'#9e8155',2);
    });
    for(const sign of [-1,1]){
      c.save();c.translate(540,96);c.transform(sign,.554,0,1,0,0);
      box(0,-73,504,73,sign===1?'#172d40':'#112338');
      for(let j=0;j<9;j++){
        const o=j*56;
        box(o+4,-66,48,63,'#0e1d2e');
        if(j%3===1){
          box(o+10,-58,36,49,'#977859');box(o+13,-55,30,43,'#253445');
          oval(o+28,-39,10,10,'#d8ad77');
          path([o+13,-20,o+25,-40,o+32,-30,o+43,-45,o+43,-12,o+13,-12],'#415c66');
        }else{
          box(o+13,-58,30,50,'#29465c');box(o+26,-58,4,50,ink);
          box(o+13,-42,30,3,ink);
        }
        box(o,-78,4,78,'#506171');
      }
      box(0,-75,504,3,'#b4905f');box(0,-5,504,3,'#735d4e');
      c.restore();
    }
  }
  const order=Array.from({length:81},(_,i)=>i).sort((i,j)=>(E.x(i)+E.y(i))-(E.x(j)+E.y(j)));
  function hit(ev){
    const r=canvas.getBoundingClientRect(),dx=(w*(ev.clientX-r.left)/r.width-540)/a,dy=(h*(ev.clientY-r.top)/r.height-127)/b;
    const i=Math.round((dx+dy)/2),j=Math.round((dy-dx)/2);
    return i>=0&&i<9&&j>=0&&j<9?E.at(i,j):-1;
  }
  function draw(s,{aim,jump,hover,forecast,tip,trail,from,progress=1}){
    const scale=Math.min(2,Math.max(1,window.devicePixelRatio||1,canvas.clientWidth/w));
    if(canvas.width!==Math.round(w*scale)){canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)}
    c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);c.lineJoin='round';
    const m=E.maps[s.id],view=E.vision(s);
    const lure=aim&&E.valid(hover)?E.act(s,hover+10):null;
    const jumping=jump&&[6,7,8,9].find(a=>E.stepTarget(s,a)===hover);
    const next=lure||(jumping?E.act(s,jumping):forecast?E.act(s,4):null);
    const future=next?E.vision(next):null;
    backdrop();
    for(const p of order)on(p,()=>{
      const safe=m.grid[p]==='H';
      path(tile(),(E.x(p)+E.y(p))%2?'#203a4b':'#244154','#0b1b2b',2);
      path(tile(0,0,.91),null,'#395465',.65);
      if(E.dark(s))path(tile(),'#05102977');
      if(view.has(p)&&!safe)path(tile(0,0,.96),'#9a403a','#f68462',1.8);
      if(future?.has(p)&&!safe){c.setLineDash([5,5]);path(tile(0,0,.78),null,'#ffc285',2);c.setLineDash([])}
      const sound=lure?.noise||s.noise;
      if(sound&&E.dist(sound.p,p)<=sound.r)path(tile(0,0,.97),null,'#ffe08673',1);
      if(aim&&s.lures&&!E.wall(s,p)&&p!==s.p&&E.dist(s.p,p)<=5)path(tile(0,0,.76),'#eac26630',gold,1.7);
    });
    for(const {path:route} of m.routes){
      c.setLineDash([7,6]);path([...route,route[0]].flatMap(point),null,'#ffad8aab',2.5);c.setLineDash([]);
    }
    if(m.mirrors.length){
      c.setLineDash([3,11]);path(m.mirrors.flatMap(point),null,'#80d6f66e',2.2);c.setLineDash([]);
    }
    for(const g of s.guards){
      const [u,v]=point(g.p);
      for(const p of E.field(s,g)){
        const [i,j]=point(p);
        path([u,v-24,i-20,j,i,j+12,i+20,j],'#ffae731d');
      }
    }
    if(trail)trail.slice(-4).forEach((old,i)=>on(old.p,()=>{
      c.globalAlpha=(i+1)*.19;oval(-6,2,3,6,aqua);oval(5,-4,3,6,aqua);
    }));
    for(const p of order)on(p,()=>{
      if(m.grid[p]==='#')obstacle(p);
      if(m.grid[p]==='H'&&p!==s.p)curtain();
      if(m.grid[p]==='D'&&E.wall(s,p))door();
      if(m.grid[p]==='M'&&p!==s.p)lookingGlass();
      if(m.grid[p]==='L'&&p!==s.p)flower(E.freshBloom(s,p));
      if(m.grid[p]==='!'&&p!==s.p)label('铃',0,0,gold);
      if(p===E.letter(s)&&!s.mail&&p!==s.p)envelope(tip===91);
      if(p===m.treasure&&!s.loot)jewel();
      if(p===m.exit&&p!==s.p)exit(s.loot);
      if(p===m.seal&&!s.seal){
        halo(0,-8,34,'#ffd46a88');oval(0,-8,16,16,'#e8ae4f');oval(0,-8,13,13,'#74462b');label('印',0,-7,gold,16);
      }
    });
    if(s.noise)on(s.noise.p,()=>{
      for(let i=1;i<=3;i++)path(tile(0,0,.35*i),null,gold,1.6);
    });
    for(const [j,g] of s.guards.entries()){
      const [u,v]=point(g.p),[i,k]=point(from?.guards[j].p??g.p);
      shift(i+(u-i)*progress,k+(v-k)*progress,()=>guard(g));
      if(next){
        const t=next.guards[j],heard=lure&&E.dist(hover,g.p)<=lure.noise.r;
        if(heard)on(g.p,()=>label('听 '+['↗','↘','↙','↖'][t.d],0,-75,gold,21));
        else if(g.p!==t.p)on(t.p,()=>{
          path(tile(0,0,.53),'#482b30',red,2);
          label(['↗','↘','↙','↖'][t.d],0,-1,'#ffd8aa',21);
        });
      }
    }
    const [u,v]=point(s.p),[i,k]=point(from?.p??s.p);
    const through=from&&m.grid[s.p]==='M'&&E.dist(from.p,s.p)>2;
    if(through){
      const [a,b]=point(E.mirror(s,s.p));
      halo(a,b,48,'#91dfff7d');halo(u,v,48,'#91dfff7d');
      c.save();c.globalAlpha=Math.abs(2*progress-1);
      shift(progress<.5?i+(a-i)*progress*2:u,progress<.5?k+(b-k)*progress*2:v,()=>thief(s));
      c.restore();
    }else{
      const height=from&&from.charges>s.charges&&s.relic===0?35:7;
      shift(i+(u-i)*progress,k+(v-k)*progress-(u===i?0:Math.sin(progress*Math.PI)*height),()=>thief(s));
    }
    if(E.letter(s)===s.p&&!s.mail)on(s.p,()=>envelope(true));
    if(s.mail)shift(u+17,v-55,()=>{c.scale(.52,.52);envelope(false)});
    if(!aim)for(let d=0;d<4;d++){
      const action=jump?d+6:d,t=E.act(s,action);if(!t)continue;
      const p=E.stepTarget(s,action);
      on(p,()=>{
        const col=tip===action?pearl:t.hit?red:jump?gold:aqua;
        path(tile(0,0,.9),'#0d243356',col,tip===action?5:2);
        const text=tip===action?'提示':t.hit?'+'+t.hit:t.p===s.p?'开':jump?'跃':['↗','↘','↙','↖'][d];
        label(text,0,8,col,tip===action?16:21);
      });
    }
    if(E.valid(hover))on(hover,()=>path(tile(0,0,.99),'#fff2c017',pearl,2.8));
  }
  // Floor plans use the same projection and patrol paths as the playable board.
  function plan(m,letter){
    const coord=p=>[101+(E.x(p)-E.y(p))*10,62+(E.x(p)+E.y(p)-8)*6];
    const ink={S:aqua,E:aqua,'#':'#496076',D:'#be853e',T:gold,H:violet,L:'#93ebff',M:'#4bafff','*':'#fbb34a'};
    const tiles=[...m.grid].map((ch,p)=>{
      const [x,y]=coord(p);
      return '<path d="M'+x+' '+(y-5.5)+'l9 5.5 -9 5.5 -9 -5.5z" fill="'+(letter===p?'#ea676b':ink[ch]||'#193347')+'"/>';
    });
    const guards=m.routes.map(({path,initial})=>{
      const [x,y]=coord(path[initial]);
      return '<polyline points="'+[...path,path[0]].map(p=>coord(p).join(',')).join(' ')+'" fill="none" stroke="#ff896d" stroke-dasharray="3 2"/>'+
        '<circle cx="'+x+'" cy="'+y+'" r="4" fill="#ff836f"/>';
    });
    return '<svg viewBox="0 0 202 124" aria-hidden="true">'+tiles.join('')+guards.join('')+'</svg>';
  }
  return {draw,hit,plan};
}
