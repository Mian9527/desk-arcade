'use strict';

const AirMap = (() => {
  const board=document.querySelector('#board');
  const colors=['#df4739','#00896f','#2464c3','#e89b19'];
  const names=['赤霞','青松','海蓝','金麦'];
  const quarter=[[0,-7],[1,-7],[2,-7],[2,-6],[2,-5],[2,-4],[2,-3],
    [3,-2],[4,-2],[5,-2],[6,-2],[7,-2],[7,-1]];
  function spin([x,y],r) {
    for(let i=0;i<r;i++) [x,y]=[-y,x];
    return [x*51,y*51];
  }
  const loop=Array.from({length:52},(_,i)=>spin(quarter[i%13],Math.floor(i/13)));
  function point(c,p,id=0) {
    if(p<0 || p===56) return spin([4.63+1.5*(id%2),-5.78+1.46*Math.floor(id/2)],c);
    if(!p) return spin([3.25,-6],c);
    return p>50 ? spin([0,p-57],c) : loop[Feiqi.ring(c,p)];
  }
  function bearing(c,p) {
    if(p<0) return 225+c*90;
    const [x,y]=point(c,p),[a,b]=point(c,p+1);
    return Math.atan2(b-y,a-x)*180/Math.PI+90;
  }
  const at=(xy,s)=>`<g transform="translate(${xy})">${s}</g>`;
  const dot=(r,fill,line='none',w=2)=>`<circle r="${r}" fill="${fill}" stroke="${line}" stroke-width="${w}"/>`;
  const label=(y,text,fill,size)=>`<text text-anchor="middle" font-size="${size}" font-weight="900" fill="${fill}" y="${y}">${text}</text>`;
  const chevron='<path d="M-8 4L0 -4L8 4" fill="none" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
  let frame;
  function terrain(g) {
    let s=`<defs>
      <pattern id="sea" width="60" height="60" patternUnits="userSpaceOnUse">
        <path fill="none" stroke="#fff" opacity=".14" d="M0 0V60H60M20 25q6 5 12 0t12 0"/>
      </pattern>
      <radialGradient id="sky"><stop stop-color="#a5e7df"/><stop offset="1" stop-color="#59bcca"/></radialGradient>
      <linearGradient id="glaze" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".15"/></linearGradient>
      <g id="island"><path fill="#53a7a5" d="M-26 6Q-20-10-2-10T26 6Q24 20-6 19T-26 6"/><ellipse cy="4" rx="28" ry="12" fill="#fbe4a4"/><ellipse rx="23" ry="10" fill="#84c982"/><path fill="#227b66" d="M-18 2l10-26L2 2M-2 6L9-30 20 6"/><path fill="#37a276" d="M-8-24V2H2M9-30V6H20"/></g>
      <g id="plane"><path fill="currentColor" stroke="#fffaf0" stroke-linejoin="round" stroke-width="3" d="M0-27Q6-26 6-11L25 3V10L6 6 4 16 11 21V25L0 22 -11 25V21L-4 16 -6 6 -25 10V3L-6-11Q-6-26 0-27Z"/><path fill="#103c50" d="M-4-11Q0-17 4-11L4-7Q0-10-4-7Z"/><path stroke="#ffe2a2" stroke-width="3" d="M-19 1V8M19 1V8"/></g>
    </defs>
    <rect x="-430" y="-430" width="860" height="860" fill="url(#sky)"/>
    <rect x="-430" y="-430" width="860" height="860" fill="url(#sea)"/>
    ${dot(327,'none','#ffffff45')}${dot(228,'none','#ffffff45')}
    <path d="M${loop.join('L')}Z" fill="#daf4e9" stroke="#fef6dc" stroke-width="54" stroke-linejoin="round"/>
    ${dot(79,'#13536a','#e8c685',5)}
    <path fill="#ffedbf" d="M0-42L8-9 42 0 8 9 0 42 -8 9 -42 0 -8-9Z"/>
    <path fill="#e08c4d" d="M0 0V-42L8-9M0 0H42L8 9M0 0V42L-8 9M0 0H-42L-8-9"/>
    ${dot(5,'#fffae5')}
    `;
    for(let c=0;c<4;c++) {
      const ink=colors[c],seat=g.teams.findIndex(t=>t.color===c);
      const base=spin([5.38,-5.23],c);
      s+=at(spin([6.66,-2.96],c),'<use href="#island"/>');
      s+=at(spin([3.04,-3.29],c),'<use href="#island" transform="scale(.66)"/>');
      s+=at(base,`<g opacity="${seat<0?.46:1}">
        <rect x="-110" y="-112" width="220" height="236" rx="60" fill="#124458" opacity=".25"/>
        <rect x="-110" y="-120" width="220" height="236" rx="60" fill="#fff9e7" stroke="${ink}" stroke-width="6"/>
        <rect x="-96" y="-106" width="192" height="208" rx="49" stroke-dasharray="9 6" fill="${ink}1c" stroke="${ink}" stroke-width="2"/>
        </g>`);
      s+=at([base[0],base[1]-96],`<rect x="-56" y="-18" width="112" height="36" rx="18" fill="${seat<0?'#678e98':ink}"/>${label(8,names[c],'white',23)}`);
      for(let j=0;j<4;j++) s+=at(point(c,-1,j),dot(27,'#fffdf4',ink+'88',3)+label(7,seat>=0&&j<g.c.size?j+1:'·',ink,21));
      s+=at(point(c,0),dot(25,ink,'white',4)+`<g transform="rotate(${bearing(c,0)})">${chevron}</g>`);
      for(let p=51;p<=56;p++) s+=at(point(c,p),dot(21,ink,'#fff',3)+(p===56?
        label(9,'★','white',26):`<g transform="rotate(${c*90+180})">${chevron}</g>`));
    }
    if(['chain','stop'].includes(g.c.air)) for(const {color:c} of g.teams) {
      const ink=colors[c];
      s+=`<g transform="rotate(${90*c})"><path d="M78 153H-78" stroke="${ink}" stroke-width="5" stroke-dasharray="7 5"/>
        <path d="M-75 153l15-10v20Z" fill="${ink}"/></g>`;
    }
    loop.forEach((xy,i)=>{
      const c=i%4, gate=i%13===0;
      const special=i===Feiqi.ring(c,18)&&['stop','chain'].includes(g.c.air);
      const [x,y]=loop[(i+1)%52];
      const angle=Math.atan2(y-xy[1],x-xy[0])*180/Math.PI+90;
      s+=at(xy,dot(22,colors[c])+dot(22,'url(#glaze)')+
        (gate?`<g transform="rotate(${i/13*90+180})">${chevron}</g>`:
         special?label(9,'✦','white',28):
         `<g opacity=".6" transform="rotate(${angle}) scale(.65)">${chevron}</g>`));
    });
    board.innerHTML=s+'<g id="trail"/><g id="pieces"/><g id="moving"/>';
  }

  function piece(c,p,ids,active=false) {
    const key=ids.length>1?'×'+ids.length:ids[0]+1;
    if(p===56) return dot(23,colors[c])+label(9,'✓','#fff',28);
    return `<g class="token${active?' pick':''}" color="${colors[c]}" ${active?'data-id="'+ids[0]+'"':''}>
      ${active?'<circle class="pulse" r="28" stroke="#fffc87" fill="#fff6a4" stroke-width="4"/>':''}
      <use href="#plane" transform="rotate(${bearing(c,p)})"/>
      <rect x="-12" y="-9" width="24" height="20" rx="9" fill="#113548"/>
      ${label(7,key,'white',16)}
      <circle r="26" fill="transparent"/>
    </g>`;
  }
  function draw(g,active=false,animated=null) {
    cancelAnimationFrame(frame);
    const legal=active?Feiqi.moves(g):[];
    const layer=board.querySelector('#pieces');
    let s='';
    g.teams.forEach((t,i)=>{
      const groups=new Map();
      t.pos.forEach((p,j)=>{
        if(animated && animated.seat===i && animated.ids.includes(j)) return;
        const xy=point(t.color,p,j).join(',');
        if(!groups.has(xy)) groups.set(xy,[]);
        groups.get(xy).push(j);
      });
      groups.forEach((ids,xy)=>{
        const can=i===g.turn && legal.some(m=>m.id===ids[0]);
        s+=at(xy,piece(t.color,t.pos[ids[0]],ids,can));
      });
    });
    layer.innerHTML=s;
    board.querySelector('#moving').replaceChildren();
    preview(g,null);
  }
  function preview(g,m) {
    const layer=board.querySelector('#trail');
    if(!m) {layer.replaceChildren();return}
    const c=g.teams[m.seat??g.turn].color;
    const pts=[m.from,...m.steps].map(p=>point(c,p,m.id));
    layer.innerHTML=`<path d="M${pts.join('L')}" fill="none" stroke="#113548" stroke-width="6" stroke-dasharray="8 5"/>`+
      at(pts.at(-1),dot(25,'#fffaa888','#153f55',4));
  }
  function animate(g,m,ms) {
    draw(g,false,m);
    preview(g,m);
    const c=g.teams[m.seat].color;
    const pts=[m.from,...m.steps].map(p=>point(c,p,m.id));
    const layer=board.querySelector('#moving');
    layer.innerHTML=piece(c,m.from,m.ids);
    const start=performance.now();
    function tick(time) {
      const t=Math.max(0,(time-start)/ms);
      if(t>=1) {draw(g);return}
      const k=t*(pts.length-1),j=Math.floor(k),u=k-j;
      const [x,y]=pts[j],[a,b]=pts[j+1],hop=Math.sin(u*Math.PI);
      layer.setAttribute('transform',`translate(${x+(a-x)*u} ${y+(b-y)*u-hop*10}) scale(${1+hop*.23})`);
      frame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  return {terrain,draw,preview,animate,colors,names,point};
})();
