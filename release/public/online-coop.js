'use strict';
(()=>{
 let pick,tool,dir=1,swap=false,rot=0,flip=false,pin=false,phase=0;
 window.ArcadeRender=({$,g,button,can,submit,changed,act})=>{
  const b=g.board,f=$('field');
  if(changed){
   pick=null;
   if(!g.step){rot=phase=0;swap=pin=flip=false;tool=null}
  }
  f.hidden=false;f.className='coGrid';
  const send=data=>submit('answer',{data});
  function draw(){
   f.replaceChildren();
   function row(cols){
    const el=document.createElement('div');
    el.style.cssText=cols?'display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:2px;position:relative':'display:flex;flex-wrap:wrap;justify-content:center;gap:4px';
    f.append(el);return el;
   }
   function key(el,label,fn,on=false){
    const k=button(String(label),()=>{fn();draw()});
    k.disabled=!can||!fn;k.classList.toggle('lit',on);el.append(k);return k;
   }
   function tools(values,labels=values){
    const r=row();
    if(!values.includes(tool))tool=values[0];
    values.forEach((v,i)=>key(r,labels[i],()=>tool=v,v===tool));
   }
   switch(b.kind){
    case 'fifteen':{
     const r=row(b.n);
     b.cells.forEach((v,i)=>key(r,v||'',Fifteen.legal(b.n,b.cells.indexOf(0),i)&&(()=>send(i))));
     break;
    }
    case 'hanoi':{
     const r=row(b.p);
     for(let i=0;i<b.p;i++){
      const k=key(r,'',()=>pick==null?pick=i:pick===i?pick=null:send([pick,i]),pick===i);
      k.style.height='260px';k.style.verticalAlign='bottom';
      b.pos.forEach((p,j)=>{if(p===i){
       const d=document.createElement('div');d.textContent=j+1;
       d.style.cssText='border-radius:12px;background:hsl('+j*38+' 80% 70%);margin:3px auto;width:'+(30+70*(j+1)/b.pos.length)+'%';
       k.append(d);
      }});
      k.append('柱 '+(i+1));
     }break;
    }
    case 'knight':case 'pegs':{
     const r=row(b.w||7);
     for(let i=0;i<(b.w?b.w*b.h:49);i++){
      if(b.holes?!b.holes.includes(i):b.blocks.includes(i)){r.append(document.createElement('span'));continue}
      if(b.path)key(r,(b.path.indexOf(i)+1)||'·',b.choices.includes(i)&&(()=>send(i)),b.choices.includes(i));
      else{
       const to=b.choices.some(([x,y])=>x===pick&&y===i);
       key(r,b.pegs.includes(i)?'●':'○',to?()=>send([pick,i]):b.choices.some(([x])=>x===i)&&(()=>pick=i),to||pick===i);
      }
     }break;
    }
    case 'latin':case 'nonogram':{
     const n=b.n||9;
     if(b.clues)tools([1,-1],['填色','标空']);else tools([1,2,3,4,5,6,7,8,9]);
     const r=row(b.clues?n+1:n);
     if(b.clues){r.append(document.createElement('span'));b.clues.slice(n).forEach(c=>key(r,c.join('\n')))}
     b.cells.forEach((v,i)=>{
      if(b.clues&&i%n===0)key(r,b.clues[i/n].join(' '));
      const k=key(r,b.clues?v===1?'■':v?'×':'':v||'',!v&&(()=>send([i,tool])),b.fixed?.[i]);
      if(b.fixed){if(i%3===2)k.style.borderRight='3px solid #486573';if(Math.floor(i/9)%3===2)k.style.borderBottom='3px solid #486573'}
     });break;
    }
    case 'klondike':{
     const top=row(7),bottom=row(7);
     f.classList.add('k-table');
     if(can)$('prompt').textContent=b.dead?'已陷入死局，试试撤销之前的移牌。':'点选来源牌列，再点高亮的目标。';
     const deal=b.stock||b.piles.find(p=>p.key==='w').faces.length;
     const stock=key(top,'',deal&&(()=>act(0)));
     stock.setAttribute('aria-label',b.stock?'翻牌，余 '+b.stock+' 张':deal?'重新翻牌':'已翻完');
     stock.innerHTML=b.stock?KlondikeFaces.back+'<span class="k-count">'+b.stock+'</span>':
      '<span class="k-slot">'+(deal?'重发':'—')+'</span>';
     for(const p of b.piles){
      const move=pick?.moves.find(([v])=>v===p.key);
      const slot={w:'弃牌',a:'♠',b:'♥',c:'♣',d:'♦'}[p.key]||'K';
      const k=key(+p.key?bottom:top,'',
       ()=>move?send(pick.key+p.key):pick=pick===p?null:p,!!move||pick===p);
      if(p.key==='a')k.style.gridColumn='4';
      k.setAttribute('aria-label',[(+p.key?'第 '+p.key+' 列':p.key==='w'?'弃牌':'回收位'),
       p.down?p.down+' 张暗牌':'',p.faces.join(' ')||slot,move?'移 '+move[1]+' 张':''].filter(Boolean).join('，'));
      k.innerHTML=KlondikeFaces.back.repeat(p.down)+
       (p.faces.map((value,i)=>KlondikeFaces.fromLabel(value,i<p.faces.length-1 ? .34 : 0)).join('')||'<span class="k-slot">'+slot+'</span>')+
       (move?'<span class="k-count">移 '+move[1]+'</span>':'');
     }break;
    }
    case 'cascade':{
     const r=row(),colors=['·','🔴','🔵','🟡','🟢','🟣','🟠'];
     key(r,dir===1?'顺时针':'逆时针',()=>dir=-dir);
     if(!b.swaps)swap=false;
     key(r,b.queue.map(i=>colors[i]).join(' → ')+' 换色 ×'+b.swaps,b.swaps&&(()=>swap=!swap),swap);
     const grid=row(7);
     Cascade.columns.forEach((col,i)=>key(grid,col.map(j=>colors[b.cells[j]]).join('\n'),()=>{send([i,dir,swap]);swap=false}));
     break;
    }
    case 'signal':{
     const opts=[['.','清空'],...Signal.parts.flatMap(([codes,name])=>Array.from(codes,c=>[c,name+c])).filter(([c])=>b.advanced||!Signal.special(c))];
     tools(opts.map(x=>x[0]),opts.map(x=>x[1]));
     const r=row(5);
     Array.from(b.cells).forEach((v,i)=>key(r,v===' '||v==='#'?'':v,b.initial[i]==='.'&&(()=>send([i,tool]))));
     const bits=v=>v==null?'—':v.toString(2).padStart(b.beats,'0');
     b.phases.forEach(p=>p.source.forEach((v,i)=>{if(v!=null||p.goal[i]!=null||p.actual[i]!=null)row().append((i+1)+' 行 '+bits(v)+' → '+bits(p.actual[i])+' 目标 '+bits(p.goal[i]))}));
     break;
    }
    case 'prism':{
     const board=Prism.campaign(b.level).board,A=PrismArt;
     if(board.dual)key(row(),phase?'夜':'昼',()=>phase=1-phase);
     const view=Prism.trace(board,b.state,true,phase);
     const r=row(board.w);r.style.gap=0;
     board.tiles.forEach(t=>{
      const k=key(r,'',t.k!=null&&(()=>send(t.k)));
      k.style.aspectRatio='1';k.style.background='#143348';
      const color=phase?t.night:t.color,hit=view.received[t.i];
      k.innerHTML=t.k!=null?A.optic(t.kind,b.state[t.k],{...t,hit,locked:!Prism.unlocked(board.axes[t.axis],view.power)}):
        t.kind==='flower'?A.flower(color,hit===color):t.kind==='light'?A.lamp(color,t.d):
        t.kind==='gate'?A.gate(t.pair,hit):t.kind==='bud'?A.bud:t.kind==='.'?'':A.rock;
     });
     r.insertAdjacentHTML('beforeend','<svg style="position:absolute;inset:0;pointer-events:none;width:100%" viewBox="0 0 '+board.w*100+' '+board.h*100+'">'+A.defs+A.rays(board,view,null)+'</svg>');
     break;
    }
    case 'tangram':{
     const r=row(),colors=['#dc6845','#3889bf','#c48632','#4f9976','#925cb0','#ce6286','#488984'];
     if(pick==null){pick=b.pieces.findIndex(p=>!p.on);if(pick<0)pick=0;rot=b.pieces[pick].r;flip=b.pieces[pick].f}
     b.pieces.forEach((p,i)=>key(r,(i+1)+' '+Tangram.names[i],()=>{pick=i;rot=p.r;flip=p.f},pick===i));
     const p=b.pieces[pick],put=(x,y,on)=>send([pick,x,y,rot,pick===4&&flip,on]);
     key(r,'旋转 '+rot*45+'°',()=>rot=(rot+1)%8);
     if(pick===4)key(r,'翻面',()=>flip=!flip,flip);
     if(p.on)key(r,'收回',()=>put(0,0,false));
     const c=document.createElement('canvas');c.width=c.height=600;c.style.width='100%';f.append(c);
     const ctx=c.getContext('2d');ctx.translate(300,300);ctx.scale(70,70);ctx.lineWidth=.035;
     function path(pts,color){ctx.beginPath();pts.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();if(color){ctx.fillStyle=color;ctx.fill()}ctx.stroke()}
     b.pieces.forEach((v,i)=>{if(v.on)path(Tangram.polygon(i,v),colors[i])});
     b.outline.forEach(l=>path(l));
     path(Tangram.polygon(pick,{x:-3,y:-3,r:rot,f:pick===4&&flip}),colors[pick]);
     c.onclick=e=>{if(can)put((e.offsetX/c.clientWidth-.5)*600/70,(e.offsetY/c.clientHeight-.5)*600/70,true)};
     break;
    }
    case 'stack':{
     const s=b.state,E=StackEngine,ids=s.stock.flatMap((n,i)=>n?[i]:[]);
     tools(ids,ids.map(i=>E.woods[i].name+' ×'+s.stock[i]));
     const r=row();key(r,'旋转 '+rot*90+'°',()=>rot=(rot+1)%4);
     if(!s.pins)pin=false;
     key(r,'铆接',s.pins&&(()=>pin=!pin),pin);
     const grid=row(16);
     for(let y=Math.max(6,s.height);y>=-1;y--)for(let x=0;x<16;x++){
      const block=s.blocks.find(v=>v.cells.some(([a,b])=>a===x&&b===y));
      const k=key(grid,y===-1?x+1:'',tool!=null&&(()=>send([tool,rot,x,pin])));
      k.style.minHeight='20px';
      if(block)k.style.background=E.woods[block.k].color;
      else if(y===-1&&s.bases.some(([a,b])=>x>=a&&x<b))k.style.background='#9ab4bd';
     }break;
    }
   }
  }
  draw();
 };
})();
