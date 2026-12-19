'use strict';
// Side-view clashes are cosmetic. HP and counterattacks are settled by the server.
const Duel=(()=>{
  const A=Art,R=Banner,{box,text,oval,line}=A;
  const W=900,H=378;
  function scenery(g,e){
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;
    const c=cv.getContext('2d'),pal=A.pal(g.map);
    for(let i=0;i<8;i++)box(c,['#4c81bd','#669cce','#7ab2de','#92cee5','#b0dfe9','#ffe8bc','#ffe2a3','#e6b584'][i],0,25*i,W,25);
    oval(c,'#fff6c0',708,92,47,47);
    for(let i=0;i<9;i++)for(let j=0;j<4;j++)box(c,'#fff9e1c9',i*123-72+Math.sin(i+j)*14,46+(i*37)%70+j*6,68+j*12,6);
    for(let i=-1;i<9;i++){
      c.globalAlpha=.38;c.drawImage(A.tile(A.mountain[g.map]),i*135,53+i%3*23,210,171);
    }
    c.globalAlpha=1;
    box(c,pal[1],0,198,W,H-198);
    for(let i=0;i<32;i++)c.drawImage(A.tile(A.forest[g.map]),i*33-35,138+i%3*14,85,86);
    for(let i=0;i<186;i++){
      const y=220+i*47%158;
      box(c,pal[[0,2,3,4][i%4]],i*177%900,y,4+i*31%39,3+i%4);
    }
    for(let i=0;i<2;i++){
      const tile=g.tiles[i?e.target:e.to],side=g.owner[i?e.target:e.to];
      const pic={c:0,v:1,s:2,x:3,m:A.mountain[g.map],f:A.forest[g.map]}[tile];
      if(pic!==undefined)c.drawImage(A.tile(pic,pic<2&&side>=0?side:0),i?712:0,56,188,183);
      if(tile==='~'||tile==='O'||tile==='#')box(c,tile==='#'?'#10182a':tile==='O'?'#174883':pal[7],i*450,215,450,163);
    }
    return cv;
  }
  function draw(c,bg,e,t){
    const first=e.before,second=e.victim;
    const step=t>800?1:0,p=Math.min(1,(t-step*800)/780);
    const lunge=Math.sin(Math.PI*Math.min(1,p*1.2));
    const actor=step?second:first;
    const ranged=R.types[actor.type].max>1||actor.type==='drake';
    const impact=p>=.5&&p<.81;
    const recoil=impact?Math.sin((p-.5)*10)*18:0;
    const dir=step?-1:1;
    const x=[200,700];x[step]+=dir*lunge*(ranged?20:322);x[1-step]+=dir*recoil;
    c.save();if(impact)c.translate(Math.round(4*Math.sin(t*.14)),0);
    c.drawImage(bg,0,0);
    for(let i=0;i<2;i++){
      const u=i?second:first;
      const hp=u.hp-(i?(t>=390?e.hit:0):(t>=1190?e.back:0));
      const count=['drake','stone','siege','marshal'].includes(u.type)?1:Math.ceil(hp/35);
      if(hp>0)for(let n=count-1;n>=0;n--){
        const size=count>1?134:180,d=i?-1:1;
        const px=x[i]+[0,-79,58][n]*d,py=289+[0,-21,28][n]-Math.abs(Math.sin(p*Math.PI*4))*((step===i)?9:0);
        oval(c,'#1d263b61',px,py-3,size*.41,10);
        A.sprite(c,u.type,u.side,px,py,size,i===1);
      }
      const left=i?531:20;
      box(c,'#0c1d32e8',left,13,349,62);box(c,A.team[u.side],left,13,7,62);
      text(c,R.colors[u.side]+' · '+R.types[u.type].name,left+19,34,23,'white','left');
      text(c,String(hp),left+322,34,23,'#fff0b0','right');
      box(c,'#662d3b',left+20,54,309,9);box(c,'#8bff88',left+20,54,hp*3.09,9);
    }
    if(ranged&&p<.52){
      const f=Math.min(1,p*2),px=x[step]+dir*500*f,py=215-Math.sin(Math.PI*f)*105;
      const tint=actor.type==='seer'?'#ae7aff':'#ffb235';
      line(c,tint,11,px-36*dir,py+(Math.cos(f*Math.PI)*22),px,py);
      oval(c,'#fff7c4',px,py,11,11);
    }
    if(impact){
      const cx=x[1-step]-dir*42,cy=212;
      for(let i=0;i<15;i++){
        const k=(p-.5)*3.22,dx=Math.cos(i*2.4),dy=Math.sin(i*2.4),d=18+k*(55+i%5*17);
        line(c,i%2?'#fff8d4':'#ffb028',8*(1-k)+1,cx+dx*d,cy+dy*d,cx+dx*d*1.5,cy+dy*d*1.5);
      }
    }
    if(p>=.5)text(c,'−'+(step?e.back:e.hit),x[1-step],190-(p-.5)*130,55,'#ffdf74');
    box(c,'#132239da',335,319,230,45);
    text(c,step?'反击':e.poison?'寒毒突袭':'进攻',450,342,26,'#ffe5a1');
    c.restore();
  }
  let frame=0;
  function stop(){
    cancelAnimationFrame(frame);
    document.querySelector('#scene').hidden=true;
  }
  function run(g,e,sound){
    stop();
    const el=document.querySelector('#scene'),cv=el.querySelector('canvas'),c=cv.getContext('2d');
    el.hidden=false;
    const bg=scenery(g,e),start=performance.now(),duration=e.back?1630:790;
    let beat=0;
    function tick(ts){
      const t=Math.max(0,ts-start);
      if(t>duration){stop();return}
      if((beat===0&&t>390)||(beat===1&&e.back&&t>1190)){beat++;sound('hit')}
      draw(c,bg,e,t);frame=requestAnimationFrame(tick);
    }
    tick(start);el.onclick=stop;
  }
  return {run,stop};
})();
