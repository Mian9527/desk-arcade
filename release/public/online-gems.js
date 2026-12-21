'use strict';
(()=>{
  const canvas=document.getElementById('sheet'),c=canvas.getContext('2d');
  canvas.style.touchAction='none';canvas.style.cursor='pointer';
  canvas.style.maxWidth='min(100%,61svh)';
  const hues=[0,354,36,160,201,270,313],sides=[0,4,6,5,8,3,10];
  let session,pick=-1,drag=-1,previous,flash=0;
  function paint(b){
    c.fillStyle='#0b1b32';c.fillRect(0,0,640,712);
    for(const [i,v] of b.cells.entries()){
      const x=i%8*80+40,y=Math.floor(i/8)*80+40;
      const color='hsl('+hues[v]+',85%,61%)';
      c.fillStyle=i===pick?'#ffe39c':(i+Math.floor(i/8))%2?'#18304d':'#142a43';
      c.beginPath();c.roundRect(x-38,y-38,76,76,14);c.fill();
      const grad=c.createLinearGradient(x,y-31,x,y+31);
      grad.addColorStop(0,'white');grad.addColorStop(.3,color);grad.addColorStop(1,'hsl('+hues[v]+',90%,32%)');
      const polygon=r=>{
        c.beginPath();
        for(let k=0;k<sides[v];k++){
          const a=k*Math.PI*2/sides[v]-Math.PI/2;
          const l=v===6&&k%2?r*.66:r;
          c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l+(v===5?5:0));
        }
        c.closePath();
      };
      polygon(32);c.fillStyle=grad;c.fill();c.lineWidth=2;c.strokeStyle='#ffffff95';c.stroke();
      polygon(19);c.stroke();c.fillStyle='#ffffff24';c.fill();
    }
    c.fillStyle='#62ecc6';c.fillRect(0,644,640*(1-b.time),5);
    if(b.ice||b.shield){c.lineWidth=10;c.strokeStyle=b.ice?'#7adfff':'#fff08c';c.strokeRect(5,5,630,630)}
    c.textAlign='center';c.font='bold 26px system-ui';c.fillStyle=b.ice?'#88edff':'#ffe397';
    c.fillText(b.ice?'❄ 冰冻中':(b.shield?'护盾 · ':'')+(b.label||'交换相邻宝石'),320,688);
  }
  function cell(e){
    const r=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-r.left)*8/r.width),y=Math.floor((e.clientY-r.top)*712/r.height/80);
    return x<0||x>7||y<0||y>7?-1:y*8+x;
  }
  function swap(a,b){
    const d=[-1,1,-8,8].indexOf(b-a);
    if(d<0||Math.abs(a%8-b%8)>1)return false;
    session.send('control',{keys:a*4+d,serial:previous.serial});
    pick=-1;paint(previous);return true;
  }
  canvas.onpointerdown=e=>{
    if(!session||!previous?.ready)return;
    drag=cell(e);canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointercancel=()=>drag=-1;
  canvas.onpointerup=e=>{
    const start=drag,end=cell(e);drag=-1;
    if(!session||!previous?.ready||start<0||end<0)return;
    if(start!==end&&swap(start,end)||pick>=0&&swap(pick,end))return;
    pick=pick===end?-1:end;paint(previous);
  };
  function tick(g){
    if(!session)return;
    const {$,room}=session,b=g.board;
    $('status').textContent=g.status;
    [...$('players').children].forEach((el,i)=>{
      el.querySelector('.score').textContent=g.scores[i];
      el.querySelector('small').textContent=g.details[i];
    });
    if(previous&&previous.serial!==b.serial){
      pick=drag=-1;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        canvas.animate([{filter:'brightness(1.35)'},{filter:'none'}],{duration:180});
    }
    if(!previous||previous.serial!==b.serial||previous.label!==b.label||previous.ice!==b.ice||
       previous.shield!==b.shield||Date.now()>flash){paint(b);flash=Date.now()+200}
    previous=b;
  }
  function stop(){session=previous=null;pick=drag=-1}
  function render(ctx){
    stop();
    const {$,g,room}=ctx;
    $('field').hidden=false;$('field').className='sport live';
    paint(g.board);
    if(g.phase==='end')return;
    if(room.users.some(u=>!u.online)){$('prompt').textContent='暂停 · 等待重连';return}
    session=ctx;
    $('prompt').textContent='连击冰冻 '+ctx.name((room.me+1)%room.count)+' · 单步消除 7 颗获得护盾';
    tick(g);
  }
  window.ArcadeRender=Object.assign(render,{tick,stop});
})();
