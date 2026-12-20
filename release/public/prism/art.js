'use strict';

const PrismArt = ((P)=>{
  const {colors,names}=P;
  const svg=body=>'<svg viewBox="0 0 100 100" aria-hidden="true">'+body+'</svg>';
  const ring=(r,stroke,fill='none',width=2)=>`<circle cx="50" cy="50" r="${r}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"/>`;
  const repeat=(n,body)=>Array.from({length:n},(_,j)=>`<g transform="rotate(${360*j/n} 50 50)">${body}</g>`).join('');
  const defs=`<defs>
    <linearGradient id="pg-brass" x1=".2" y1="0" x2=".68" y2="1">
      <stop stop-color="#ffffe8"/><stop offset=".24" stop-color="#fff4ad"/><stop offset=".53" stop-color="#bd8148"/>
      <stop offset=".73" stop-color="#ffda76"/><stop offset="1" stop-color="#935633"/>
    </linearGradient>
    <linearGradient id="pg-quartz" x2=".26" y2="1">
      <stop stop-color="#ffffff"/><stop offset=".35" stop-color="#74fff9"/><stop offset=".68" stop-color="#32a5c7"/>
      <stop offset="1" stop-color="#27558a"/>
    </linearGradient>
    <radialGradient id="pg-well" cx=".48" cy=".7" r=".72">
      <stop stop-color="#415575"/><stop offset=".68" stop-color="#15294b"/><stop offset="1" stop-color="#08162f"/>
    </radialGradient>
    <radialGradient id="pg-space">
      <stop stop-color="#415294"/><stop offset=".6" stop-color="#19204b"/><stop offset="1" stop-color="#060f22"/>
    </radialGradient>
    <radialGradient id="pg-halo">
      <stop stop-color="#ffffe4"/><stop offset=".35" stop-color="#fff1ca" stop-opacity=".42"/><stop offset="1" stop-color="#d9fff8" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
  const gleam='<path fill="#fffde5" d="M50 0Q51 10 57 11 51 12 50 22 49 12 43 11 49 10 50 0"/>';
  const lotusPetal=`<path d="M0 0Q-15 -22 -3 -41L1 -46Q12 -25 0 0" fill="#4cc2a7" opacity=".36"/>
    <path d="M0 0Q1 -26 1 -46" stroke="#a5e4bf" stroke-width="1" fill="none"/>`;
  function backdrop(w,h) {
    const W=w*100,H=h*100;
    const frond=`<path d="M7 144Q32 26 83 16Q136 8 196 8M13 88Q23 27 52 7" fill="none" stroke="#96e4cb" stroke-width="1.7"/>
      <g transform="translate(20 86) rotate(28)">${lotusPetal}</g>
      <g transform="translate(53 34) rotate(75) scale(.7)">${lotusPetal}</g>
      <g transform="translate(93 16) rotate(101) scale(.77)">${lotusPetal}</g>
      <path d="M10 10L32 13 14 32Z" stroke="#ffe6ae" fill="#68968a"/>
      <circle cx="20" cy="55" r="3.5" fill="#ffec94"/><circle cx="110" cy="11" r="3" fill="#ffec94"/>`;
    let cells='';
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const a=x*100,b=y*100;
      cells+=`<rect x="${a+2}" y="${b+2}" width="96" height="96" rx="13" fill="${(x+y)%2?'#aceee4':'#acd6ff'}" fill-opacity="${(x*3+y*13)%5*.006+.014}" stroke="#a5dfed" stroke-opacity=".08"/>
        <path d="M${a+50} ${b+46}l4 4-4 4-4-4Z" fill="#bcf6f0" opacity=".28"/>`;
      if (x&&y) cells+=`<path d="M${a} ${b-7}q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7" fill="#abead9" opacity=".3"/>`;
    }
    return `${cells}<g opacity=".4">${frond}<g transform="translate(${W} 0) scale(-1 1)">${frond}</g>
      <g transform="translate(0 ${H}) scale(1 -1)">${frond}</g>
      <g transform="translate(${W} ${H}) scale(-1 -1)">${frond}</g></g>`;
  }
  function flower(color,lit,mini=false) {
    const c=colors[color], count=[0,6,5,8,7,6,7,8][color];
    const tip=lit?2:8;
    const petals=repeat(count,`<path d="M50 51L35 24 50 ${tip} 65 24Z" fill="${c}" stroke="${lit?'#fffbd4':c}" stroke-width="1.45"/>
      <path d="M50 50L35 24 50 ${tip}Z" fill="#28125a" opacity=".44"/>
      <path d="M50 ${tip}L43 21 65 24Z" fill="white" opacity=".68"/>
      <path d="M50 47L43 21 65 24Z" fill="#fff" opacity=".2"/>
      <path d="M50 ${tip}L35 24 43 21Z" fill="#fff" opacity=".78"/>`);
    return svg(`<g class="${lit?'blossom':'bud'}">
      ${lit?ring(46,'#fff7c9',c+'44',1):ring(41,c+'50','#0a2035',1.5)}
      <g transform="rotate(${color*13} 50 50)">
        ${repeat(count,'<path d="M50 25L34 7 35 21Z" fill="#438c87" stroke="#80d4ac" stroke-width="1.5"/>')}
        ${petals}
      </g>
      ${ring(19,'url(#pg-brass)',lit?'#ffe28c':'#111d39',3)}
      ${lit?'<path d="M40 50L47 57 61 42" stroke="#653921" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>':
        mini?ring(12,c,c):`<text class="petal-label" x="50" y="59" text-anchor="middle" fill="${c}" font-weight="bold" font-size="24">${names[color]}</text>`}
      ${lit?'<g transform="rotate(32 50 50)">'+gleam+'</g>':''}
    </g>`);
  }
  const linkColors=['','#ffdf80','#94f6ff','#efb6ff','#ffb8a3'];
  function optic(kind,value,{link,ice,locked,turn,hit,back}={}) {
    const split=kind==='split';
    const c=locked?'#a2e6ff':ice?'#ff975d':link?linkColors[link]:'#91c5d6';
    let art;
    if (kind==='filter') {
      const tint=colors[1<<value];
      art=`<g transform="rotate(${back?45:-45} 50 50)">
        <path d="M8 50L26 21H74L92 50 74 79H26Z" fill="${tint}" stroke="#fff4cf" stroke-width="1.8"/>
        <path d="M8 50L26 21 45 50 74 79H26Z" fill="#111540" opacity=".47"/>
        <path d="M26 21H74L58 34 45 50Z" fill="white" opacity=".56"/>
        <path d="M74 21L92 50 74 79 58 34Z" fill="#fff" opacity=".23"/>
        <path d="M8 50L26 21 35 28Z" fill="#fff" opacity=".62"/>
        <path d="M7 50H93" stroke="#162043" stroke-width="10"/>
        <path d="M7 50H93" stroke="white" stroke-width="5"/>
        <path d="M7 42L14 50 7 58 2 50ZM93 42L98 50 93 58 86 50Z" fill="url(#pg-brass)"/>
      </g><g transform="translate(${back?78:22} 23)">
        <circle r="17" fill="#08142d" stroke="${tint}" stroke-width="2"/>
        <text text-anchor="middle" y="8" font-size="23" font-weight="bold" fill="${tint}">${names[1<<value]}</text>
      </g>`;
    } else if (kind==='vane') {
      art=`<g class="${turn?'tilt':''}"><g transform="rotate(${value*90} 50 50)">
        ${repeat(4,'<path d="M50 48Q14 43 30 18Q46 11 59 15Q33 21 50 48" fill="url(#pg-quartz)" stroke="#c0f5ed" stroke-width="1.2"/>')}
        ${ring(15,'#ffefb7','#193554',2.2)}
        <path d="M12 50L29 39 28 44H52L43 25 90 50 43 75 52 56H28L29 61Z" fill="url(#pg-brass)" stroke="#2f2545" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M14 50L29 41 28 45H54L46 28 87 50Z" fill="#fff8cb"/>
        <path d="M56 61L65 50 56 39 79 50Z" fill="#bd632d"/>
      </g></g>`;
    } else if (kind==='dye') {
      const tint=colors[1<<value];
      art=[1,2,4].map((x,j)=>`<path d="M24 18Q50 -2 76 18" transform="rotate(${120*j} 50 50)" fill="none" stroke="${colors[x]}" stroke-width="5" stroke-linecap="round"/>`).join('')+
        `<path d="M50 16L79 33V67L50 84 21 67V33Z" fill="${tint}" stroke="#e9fffc" stroke-width="2"/>
        <path d="M21 33L50 16 79 33 50 43Z" fill="#fff" opacity=".58"/>
        <path d="M21 33L50 43V84L21 67Z" fill="#10133e" opacity=".32"/>
        <path d="M21 33L32 38 30 58 21 67ZM79 33L70 60 79 67Z" fill="#fff" opacity=".52"/>
        <path d="M21 67L50 60 79 67 50 84Z" fill="#3d2b8b" opacity=".3"/>
        <text x="50" y="61" fill="#081430" stroke="${tint}" stroke-width="1" paint-order="stroke" font-weight="bold" font-size="28" text-anchor="middle">${names[1<<value]}</text>`;
    } else {
      art=`<g class="${turn?'tilt':''}"><g transform="rotate(${value?45:-45} 50 50)">
        ${split?`<path d="M6 50L50 12 94 50 50 88Z" fill="#af69ff" stroke="#ffedcd" stroke-width="2.2"/>
        <path d="M6 50L50 12 61 50Z" fill="#ffa0f0"/><path d="M94 50L50 88 61 50Z" fill="#45e7ff"/>
        <path d="M6 50L50 88 39 50Z" fill="#9650dc"/><path d="M6 50L50 12 39 50Z" fill="#fff" opacity=".38"/>
        <path d="M50 12L61 50 50 88 39 50Z" fill="#fff" opacity=".25" stroke="white" stroke-width="1.6"/>`:
        `<path d="M9 40H91L95 50 91 60H9L5 50Z" fill="url(#pg-quartz)" stroke="#aaffff" stroke-width="1.8"/>
        <path d="M9 40H91L77 50H15Z" fill="#bcfffa"/><path d="M27 58L45 42H58L40 58ZM53 58L71 42H78L60 58Z" fill="#fff" opacity=".6"/>`}
        <path d="M8 50H92" stroke="white" stroke-width="3.6"/>
        <path d="M6 39H14V61H6ZM86 39H94V61H86Z" fill="url(#pg-brass)" stroke="#fff3bd" stroke-width="1.5"/>
      </g></g>`;
    }
    const band=ice ? repeat(8,`<path d="M41 7L50 1 59 7 50 12Z" stroke="${c}" stroke-width=".8" fill="${c}" fill-opacity="${locked ? .56 : .28}"/>`) : '';
    const frost=ice ? `<g transform="translate(82 18)"><g class="badge"><circle r="15" fill="${locked?'#103654':'#672a2e'}" stroke="${c}" stroke-width="2"/>
      ${locked?'<path d="M0 -11V11M-10 -5L10 5M-10 5L10 -5M-4 -9L0 -6 4 -9M-4 9L0 6 4 9" stroke="#d5f7ff" stroke-width="2.3" fill="none"/>':
        '<path d="M0 -11Q14 1 6 8 0 13-6 8-12 3-6-6L-4 0Z" fill="#ffd385"/>'}</g></g>` : '';
    const badge=link?`<g transform="translate(18 18)"><g class="badge"><circle r="15" stroke="#101832" stroke-width="2.5" fill="${linkColors[link]}"/>
      <text text-anchor="middle" y="8" font-size="24" font-weight="900" fill="#142440">${link}</text></g></g>`:'';
    return svg(`${ring(45,c,'url(#pg-well)',link?3.5:2)}
      ${ring(40,hit?colors[hit]:'#50728f','none',hit?2.3:1)}
      ${band}${art}${frost}${badge}`);
  }
  function gate(pair,hit) {
    const sun=pair==='U', c=sun?'#ffc46b':'#ad9aff', light=sun?'#fff0b0':'#e1dcff';
    const sign=sun ? ring(10,'#ffecb3','#ffd066',2)+repeat(8,'<path d="M50 36L50 30" stroke="#ffe696" stroke-linecap="round" stroke-width="3.5"/>'):
      '<path d="M60 33A19 19 0 1 0 66 59 16 16 0 0 1 60 33" fill="#efeaff"/><path d="M61 39L64 45 69 46 64 49 61 55 59 49 53 46 59 45Z" fill="#c6beff"/>';
    return svg(`${ring(43,c,'url(#pg-space)',1.8)}
      ${ring(39,c+'88','none',5)}${ring(35,hit?colors[hit]:light,'none',hit?3.8:1.2)}
      <g class="swirl${hit?' open':''}">${repeat(3,`<path d="M41 4Q80 5 81 44Q69 13 41 13Z" fill="${light}"/>
        <path d="M30 26Q61 4 79 39" fill="none" stroke="${c}" stroke-width="2.2"/>
        <circle cx="36" cy="8" r="3.2" fill="${light}"/>`)}</g>${sign}`);
  }
  function lamp(color,d) {
    if (!color) return svg(`${ring(40,'#8a94b9','#0b1a36',3)}
      ${repeat(8,'<circle cx="50" cy="16" r="2" fill="#8994a4"/>')}
      ${ring(28,'#7084ac','url(#pg-space)')}
      <path d="M46 30A21 21 0 1 0 70 57A19 19 0 0 1 46 30" fill="#b0bada"/>
      <path d="M54 35H66L54 48H66" fill="none" stroke="#d0d6f6" stroke-width="3"/>`);
    const c=colors[color];
    return svg(`<g transform="rotate(${d*90} 50 50)">
      ${ring(40,'url(#pg-brass)','url(#pg-space)',4)}
      ${repeat(8,'<circle cx="50" cy="15" r="2" fill="#ffe7ac"/>')}
      ${ring(29,c,c+'66')}${ring(23,c,c)}
      <path d="M41 35L64 50 41 65Z" fill="white" stroke="#0a123965" stroke-width="1.8"/>
      <path d="M81 33L98 50 81 67Z" fill="${c}" stroke="#fffbde" stroke-width="2.2"/>
      <path d="M32 40Q37 29 49 30" fill="none" stroke="#fff" opacity=".72" stroke-width="4"/>
    </g>`);
  }
  const bud=svg(`${ring(43,'#916ac0','#16102c',1.8)}
    <path d="M50 89Q12 88 10 61Q26 60 50 81Q74 60 90 61Q88 88 50 89" fill="#4999a9" stroke="#8be5cf" stroke-width="1.8"/>
    <path d="M50 82Q15 44 50 9Q85 44 50 82" fill="#ab74ec" stroke="#f3cdff" stroke-width="2"/>
    <path d="M50 13L50 72 64 40Z" fill="#ffe3ff" opacity=".56"/>
    <path d="M50 85Q13 74 18 29Q43 31 50 67Q57 31 82 29Q87 74 50 85" fill="#673fa8" stroke="#c3a0f7" stroke-width="2"/>
    <path d="M50 83Q30 61 21 32Q43 41 50 70Q57 41 79 32Q70 61 50 83" fill="#aa7de2"/>
    <circle cx="50" cy="60" r="18" fill="#20102b" stroke="#ff97b4" stroke-width="3"/>
    <path d="M39 60H61" stroke="#ffacca" stroke-width="6" stroke-linecap="round"/>`);
  const rock=svg(`<path d="M13 69L17 35 40 14 74 22 92 59 65 85 28 83Z" fill="#283752" stroke="#516989" stroke-width="2"/>
    <path d="M17 35L40 14 74 22 57 42Z" fill="#536888"/><path d="M57 42L92 59 65 85 28 83Z" fill="#172440"/>
    <g transform="translate(44 38) rotate(-34) scale(.6)">${lotusPetal}</g>
    <g transform="translate(44 38) rotate(53) scale(.7)">${lotusPetal}</g>`);

  // Follow a source downstream or a flower upstream through split/merge points.
  function branches(board,beams,selected) {
    const used=new Set(), stack=[];
    const kind=board.tiles[selected]?.kind;
    if (!['flower','light','bud'].includes(kind)) return used;
    const children=kind==='light' ? beams.map(()=>[]) : null;
    for (let i=0;i<beams.length;i++) {
      const b=beams[i];
      if (children) {
        if (b.i===selected) stack.push(i);
        if (b.parent>=0) children[b.parent].push(i);
        if (b.joins) for (const j of b.joins) children[j].push(i);
      } else if (board.next[b.i*4+b.d]===selected) stack.push(i);
    }
    while (stack.length) {
      const i=stack.pop();
      if (i<0 || used.has(i)) continue;
      used.add(i);
      if (children) stack.push(...children[i]);
      else {
        stack.push(beams[i].parent);
        if (beams[i].joins) stack.push(...beams[i].joins);
      }
    }
    return used;
  }
  function connector(board,i,j,c) {
    const point=n=>[(n%board.w+.5)*100,(Math.floor(n/board.w)+.5)*100];
    const [x,y]=point(i), [u,v]=point(j);
    const cx=Math.max(45,Math.min(board.w*100-45,(x+u)/2+(v-y)*.19));
    const cy=Math.max(45,Math.min(board.h*100-45,(y+v)/2+(x-u)*.19));
    const path=`M${x} ${y}Q${cx} ${cy} ${u} ${v}`;
    return `<path d="${path}" fill="none" stroke="#060a20" stroke-width="5" opacity=".55"/>
      <path class="connect" d="${path}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="7 8"/>`;
  }
  function rays(board,result,selected) {
    const {w}=board,{beams,jumps}=result, marked=branches(board,beams,selected);
    const points=new Map(), paths=[], currents=[];
    let guides='';
    const tile=board.tiles[selected];
    if (tile?.kind==='gate') guides=connector(board,selected,tile.exit,tile.pair==='U'?'#ffcc83':'#c0b6ff');
    if (tile?.link) {
      for (const p of board.axes[tile.axis].members) if (p.i!==selected) guides+=connector(board,selected,p.i,linkColors[p.link]);
    }
    if (marked.size) {
      for (const jump of jumps) if (marked.has(jump.parent)) guides+=connector(board,jump.i,jump.exit,colors[jump.c]);
    }
    // Pack simultaneous rays side by side, including rays going opposite ways.
    for (const [index,b] of beams.entries()) {
      const next=board.next[b.i*4+b.d];
      const edge=next<0 ? -1-b.i*4-b.d : Math.min(b.i,next)*2+b.d%2;
      if (!points.has(edge)) points.set(edge,[]);
      points.get(edge).push(index);
    }
    for (const bundle of points.values()) for (const [lane,index] of bundle.entries()) {
      const {i,d,c,outside}=beams[index], len=outside?50:100;
      const offset=(lane-(bundle.length-1)/2)*7;
      const x=(i%w+.5)*100+(d%2?offset:0), y=(Math.floor(i/w)+.5)*100+(d%2?0:offset);
      const path=`d="M${x} ${y}l${P.dx[d]*len} ${P.dy[d]*len}"`;
      const dim=marked.size&&!marked.has(index);
      paths.push(`<path ${path} stroke="${colors[c]}"${dim?' opacity=".16"':''}/>`);
      if (!dim) currents.push(`<path ${path}/>`);
    }
    const lines=paths.join(''), current=currents.join('');
    return `<g stroke-linecap="round" fill="none">
      <g opacity=".09" stroke-width="28">${lines}</g><g opacity=".25" stroke-width="14">${lines}</g>
      <g stroke-width="6.5">${lines}</g><g opacity=".56" stroke="white" stroke-width="1.8">${current}</g>
      <g class="beam" stroke="white" stroke-width="3.7" stroke-dasharray="5 28">${current}</g>
      ${guides}</g>`;
  }
  function warning(board,result,i) {
    const {beams,jumps}=result, marked=branches(board,beams,i);
    let d='', portals='';
    for (const index of marked) {
      const b=beams[index],x=(b.i%board.w+.5)*100,y=(Math.floor(b.i/board.w)+.5)*100;
      d+=`M${x} ${y}l${P.dx[b.d]*100} ${P.dy[b.d]*100}`;
    }
    for (const jump of jumps) if (marked.has(jump.parent)) portals+=connector(board,jump.i,jump.exit,'#ff618a');
    return `<g class="danger" fill="none" stroke-linecap="round">
      <path d="${d}" stroke="#531b3d" stroke-width="13"/>
      <path d="${d}" stroke="#ff7798" stroke-width="7" stroke-dasharray="10 10"/>
      ${portals}</g>`;
  }
  return {defs,backdrop,flower,optic,gate,lamp,bud,rock,branches,rays,warning};
})(typeof module!=='undefined'?require('./engine.js'):Prism);
if (typeof module!=='undefined') module.exports=PrismArt;
