'use strict';
(()=>{
  const R=Rigging,$=id=>document.getElementById(id),db=ArcadeKit.store('rigging');
  const titles='初飞 双燕 斜风 逐云 蝶舞 回旋 松间 青岚 穿林 柳浪 雾岭 栖枝 牵丝 借风 归雁 游龙 碧落 万里'.split(' ');
  let index=0,l,s,picked=-1,drag=null,hint=null,hints=0,sound=db.get('sound',true);
  const beep=f=>ArcadeKit.beep(f,.095,'sine',.045,sound);
  function best(i){
    const steps=db.get('best'+i,null);
    return Number.isSafeInteger(steps)&&steps>=R.levels[i].par?steps:null;
  }
  const note=t=>$('note').textContent=t;
  const pins=() => [...$('pins').children];
  function select(i){
    index=i;
    const page=Math.floor(i/6);
    [...$('chapters').children].forEach((b,j)=>{
      b.classList.toggle('sel',j===page);
      b.setAttribute('aria-pressed',j===page);
      b.onclick=()=>select(j*6);
    });
    if(!$('levels').children.length)for(let j=0;j<6;j++){
      const b=document.createElement('button');
      $('levels').append(b);
    }
    [...$('levels').children].forEach((b,j)=>{
      const n=page*6+j;
      b.textContent=n+1;
      b.className=(n===i?'sel ':'')+(best(n)?'cleared':'');
      b.setAttribute('aria-pressed',n===i);
      b.setAttribute('aria-label','第'+(n+1)+'关 '+titles[n]+(best(n)?' 已放飞':''));
      b.onclick=()=>select(n);
    });
    $('best').textContent=titles[i]+' · 目标 '+R.levels[i].par+' 步 · '+(best(i)?'最佳 '+best(i)+' 步':'尚未放飞');
  }
  function resetSelection(){cancelDrag();picked=-1;hint=null}
  function home(){
    $('sheet').close();
    resetSelection();
    $('play').hidden=true;
    $('home').hidden=false;
    $('back').textContent='‹ 返回街机厅';
    ArcadeSolo.active(false);
    select(index);
    $('start').focus({preventScroll:true});
  }
  function start(){
    $('sheet').close();
    resetSelection();
    l=R.levels[index];s=R.begin(l);hints=0;
    $('play').hidden=false;
    $('home').hidden=true;
    $('back').textContent='‹ 返回上一级';
    $('name').textContent=(index+1)+' · '+titles[index];
    $('pins').replaceChildren(...l.hooks.map(([x,y],h)=>{
      const b=document.createElement('button');
      b.style.left=x/6+'%';b.style.top=y/4.4+'%';
      b.append(document.createElement('span'));
      b.onclick=()=>activate(h);
      b.onpointerdown=e=>{
        const i=s.p.indexOf(h);
        if(i<0||drag||!e.isPrimary||e.button!==0)return;
        drag={id:e.pointerId,i,x:e.clientX,y:e.clientY,active:false};
      };
      return b;
    }));
    draw();
    pins()[s.p[0]].focus({preventScroll:true});
    ArcadeSolo.active(true);
  }
  const palette=['#1760a1','#cb4428','#6e3e91','#006857'];
  function draw(message){
    $('ghost').removeAttribute('d');
    const pts=R.points(l,s.p),hits=R.knots(l,s.p);
    $('stats').textContent='交叉 '+hits.length+' · '+s.history.length+' 步 / 目标 '+l.par;
    $('undo').disabled=!s.history.length;
    $('hint').textContent=hint&&!hint.show?'看落点':'提示';
    let art='';
    if(l.tree){
      const [x,y,r]=l.tree;
      art+='<g transform="translate('+x+' '+y+')"><circle r="'+r+'" fill="url(#leaf)" stroke="#20563b" stroke-width="2"/>';
      for(let a=0;a<6;a++)art+='<circle transform="rotate('+a*60+')" cy="-'+r*.51+'" r="'+r*.44+'" fill="url(#leaf)"/>';
      art+='<circle r="'+r*.49+'" fill="url(#leaf)"/></g>';
    }
    l.edges.forEach(([a,b,max],k)=>{
      const path='M'+pts[a]+'L'+pts[b],color=max?'#894300':palette[k%4];
      art+='<path d="'+path+'" stroke="#fff9df" stroke-width="7"/><path d="'+path+'" stroke="'+color+'" stroke-width="4"/>';
      if(max)art+='<path d="'+path+'" stroke="#ffdb4f" stroke-width="3" stroke-dasharray="8 4"/>';
    });
    for(const [x,y] of hits)art+='<use href="#knot" x="'+x+'" y="'+y+'"/>';
    $('net').innerHTML=art;
    pins().forEach((b,h)=>{
      const i=s.p.indexOf(h),fixed=l.fixed.includes(h);
      const error=picked>=0?R.trial(l,s.p,picked,h):'';
      b.className=fixed?'fixed':i>=0?'spool':picked<0?'empty':error?'blocked':'open';
      b.classList.toggle('picked',i>=0&&i===picked);
      b.classList.toggle('target',!!hint?.show&&hint.h===h);
      b.firstChild.textContent=i>=0?i+1:b.classList.contains('blocked')?'×':'';
      b.setAttribute('aria-label',fixed?'固定钉':i>=0?(i+1)+'号线轴':'挂钩'+(h+1)+' '+error);
      b.tabIndex=fixed||i<0&&(picked<0||error)?-1:0;
    });
    note(message||(picked>=0?'已选 '+(picked+1)+' 号轴 · 绿圈可挂，灰叉不可挂':index===0?'把右上 1 号轴拖到下方空圈，解开红叉。':index<6?'拖动编号轴消除红叉，菱形铜钉固定不动。':index<12?'绕开绿色树冠，别让线擦过其他柱子。':'金色虚线限长，落线还要避开树冠。'));
  }
  function activate(h){
    if(s.won)return;
    const i=s.p.indexOf(h);
    if(i>=0){
      hint=null;picked=picked===i?-1:i;
      draw();beep(450);return;
    }
    if(picked<0)return note('先选择带数字的线轴，菱形铜钉不可移动。');
    drop(h);
  }
  function drop(h){
    const err=R.trial(l,s.p,picked,h);
    if(err){draw(err);beep(155);return}
    s=R.move(l,s,picked,h);
    resetSelection();draw();beep(s.won?950:620);
    pins()[h].focus({preventScroll:true});
    if(s.won){
      db.set('best'+index,Math.min(best(index)||Infinity,s.history.length));
      ArcadeSolo.active(false);
      sheet();
    }
  }
  function nearest(e){
    const r=$('sky').getBoundingClientRect();
    const x=(e.clientX-r.left)*600/r.width,y=(e.clientY-r.top)*440/r.height;
    if(x<0||x>600||y<0||y>440)return -1;
    return l.hooks.findIndex(([a,b])=>Math.hypot(x-a,y-b)<=43);
  }
  const sky=$('sky');
  sky.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.active){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
      drag.active=true;sky.setPointerCapture(e.pointerId);picked=drag.i;hint=null;draw();
    }
    const r=sky.getBoundingClientRect(),[x,y]=l.hooks[s.p[picked]];
    const dx=(e.clientX-r.left)*600/r.width-x,dy=(e.clientY-r.top)*440/r.height-y;
    const b=pins()[s.p[picked]];
    b.style.zIndex=2;
    b.style.transform='translate('+dx*r.width/600+'px,'+dy*r.height/440+'px)';
    const h=nearest(e),err=R.trial(l,s.p,picked,h);
    const node=l.fixed.length+picked,pts=R.points(l,s.p);
    const path=l.edges.filter(([a,b])=>a===node||b===node)
      .map(([a,b])=>'M'+pts[a===node?b:a]+'L'+[x+dx,y+dy]).join('');
    $('ghost').setAttribute('d',path);
    $('ghost').setAttribute('stroke',err?'#b0352d':'#147850');
    pins().forEach((el,n)=>el.classList.toggle('target',!err&&n===h));
    note(err||'松手改挂 · 剩余交叉 '+R.knots(l,s.p.with(picked,h)).length);
  };
  function cancelDrag(){
    if(!drag)return;
    const b=pins()[s.p[drag.i]];
    b.style.transform='';b.style.zIndex='';
    drag=null;draw();
  }
  window.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const active=drag.active;
    cancelDrag();
    if(active)drop(nearest(e));
  });
  window.addEventListener('pointercancel',cancelDrag);
  window.addEventListener('blur',cancelDrag);
  window.addEventListener('arcade-pause',cancelDrag);
  $('undo').onclick=()=>{s=R.undo(s);resetSelection();draw();beep(340)};
  $('hint').onclick=()=>{
    if(!hint||hint.show){
      const [[i,h]]=R.solve(l,s.p);
      hints++;picked=i;hint={h,show:false};
      draw('试试 '+(i+1)+' 号轴，再按提示查看落点。');
    }else{
      hint.show=true;
      draw('把 '+(picked+1)+' 号轴移到金圈。');
      pins()[hint.h].focus({preventScroll:true});
    }
  };
  sky.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    const list=picked<0?s.p:l.hooks.map((_,i)=>i).filter(h=>!R.trial(l,s.p,picked,h));
    if(!list.length)return note('这根轴暂时无处可挂，按 Esc 换一根。');
    const n=list.indexOf(pins().indexOf(document.activeElement));
    const step=['ArrowRight','ArrowDown'].includes(e.key)?1:-1;
    pins()[list[n<0?0:(n+step+list.length)%list.length]].focus();
  };
  document.addEventListener('keydown',e=>{
    if($('play').hidden||document.querySelector('dialog[open]')||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||drag||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
    if(e.key==='Escape'){
      if(picked<0){e.preventDefault();return sheet()}
      const h=s.p[picked];resetSelection();draw();pins()[h].focus();
    }
    if(e.key.toLowerCase()==='z')$('undo').click();
    if(e.key.toLowerCase()==='h')$('hint').click();
  });
  function sheet(){
    cancelDrag();
    $('result').textContent=s.won?(s.history.length===l.par?'完美放飞':'顺利放飞'):'暂停解线';
    $('summary').textContent=titles[index]+' · '+s.history.length+' 步 · 目标 '+l.par+' 步 · 提示 '+hints+' 次';
    $('resume').textContent=!s.won?'继续':index===17?'回到选关':'下一关';
    $('sheet').showModal();
  }
  $('sheet').oncancel=e=>{if(s.won){e.preventDefault();home()}};
  $('resume').onclick=()=>{
    if(!s.won)return $('sheet').close();
    if(index===17)return home();
    index++;start();
  };
  $('back').onclick=e=>{if(!$('play').hidden){e.preventDefault();home()}};
  $('menu').onclick=home;
  $('pause').onclick=sheet;
  $('again').onclick=$('reset').onclick=$('start').onclick=start;
  $('guideBtn').onclick=()=>{
    cancelDrag();$('guide').showModal();
    ArcadeSolo.guide('#guideTitle','#guideClose');
  };
  $('guideClose').onclick=()=>$('guide').close();
  const audioLabel=()=>$('sound').textContent=sound?'音效开':'音效关';
  $('sound').onclick=()=>{sound=!sound;db.set('sound',sound);audioLabel();beep(520)};
  ArcadeSolo.track('board',()=>s&&!$('play').hidden?{
    level:index+1,moves:s.history.length,won:s.won,board:s.p,
    remaining:R.knots(l,s.p).length,status:s.won?'won':$('sheet').open?'paused':'playing'
  }:null);
  audioLabel();select(0);
})();
