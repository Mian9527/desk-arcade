'use strict';
// 同一组刀线，分别用浅枫木和烟熏胡桃木呈现。
const Wood=(()=>{
  const palettes=[
    ['#543316','#98572c','#c48349','#e9b677','#f9d9a1','#fff3d3','#fff9e6'],
    ['#130e12','#27191b','#492724','#6b3b31','#975a3f','#cf9059','#ffcd89']
  ];
  const parts=[
    [],
    ['M39 59 Q41 68 28 81 L73 81 Q59 69 61 59Z','M40 59L48 61 42 81H31Z','M57 60L62 58 60 69 71 81H55Z'],
    ['M22 81L28 69 48 50 47 44 37 46 24 57 13 53 10 44 25 28 31 21 40 17 37 6 51 14 60 7 61 17 73 23 82 35 87 51 82 59 86 71 77 82Z',
     'M11 44L35 26 43 18 39 10 51 16 59 10 51 23 38 29 29 40 17 46Z M27 70L54 48 54 39 64 32 61 48 42 81H24Z',
     'M59 17L72 24 81 36 86 51 81 59 85 71 77 80H60L68 59 68 43Z M15 51L25 49 39 40 53 39 48 46 37 46 24 56Z'],
    ['M35 51C19 34 40 24 50 9C61 24 80 34 65 51L60 55Q60 69 74 80H26Q41 68 40 55Z',
     'M34 46Q24 36 49 14L43 31 39 42 44 52Z M42 57H49L43 79H29Z',
     'M51 13Q82 40 61 51H53L61 39Z M57 55L61 55Q63 70 72 78H54Z'],
    ['M19 17H32V29H43V17H57V29H68V17H81V40L68 49 65 71 74 81H26L35 71 32 49 19 40Z',
     'M21 20H29V36L21 39Z M45 19H51V35H44Z M33 48H44L42 72 32 79 37 70Z',
     'M71 19H79V40L67 47H54L63 39 68 32Z M55 49H67L64 70 72 80H60Z'],
    ['M17 21L33 35 35 15 45 33 50 9 56 33 66 15 68 35 83 21 68 50 60 54Q57 69 76 81H24Q42 68 40 54L32 50Z',
     'M19 25L34 38 37 48 32 47Z M36 20L48 42 41 49Z M51 16L55 34 49 46Z M41 55H47L42 76 30 79 39 67Z',
     'M65 18L62 46 54 49Z M81 25L68 48 63 49Z M55 54L61 55Q60 67 73 79H54Z'],
    ['M45 4H55V13H64V22H55V29Q73 22 78 35Q81 44 64 53L60 57Q59 69 75 81H25Q41 68 40 57L36 53Q19 44 22 35Q27 22 45 29V22H36V13H45Z',
     'M46 6H52V16H61V18H49V28H46V18H38V15H46Z M26 37Q29 26 46 33L39 38 40 50Z M41 56H49L44 78 30 79 39 68Z',
     'M56 33Q79 21 76 40L63 51 56 53 64 38Z M56 56L61 55Q59 67 73 80H56Z']
  ];
  function piece(t,side){
    const id=(side?'dark':'light')+t, [line,deep,shade,mid,base,light,rim]=palettes[side];
    const [body,lit,dim]=parts[t],paint='url(#'+id+'wood)';
    const band=(x,y,w,h)=>'<path d="M'+x+' '+y+'q'+w/2+' -4 '+w+' 0l3 '+h+'q-'+(w/2+3)+' 6 -'+(w+6)+' 0Z" fill="'+paint+'" stroke="'+line+'" stroke-width="2.2"/><path d="M'+x+' '+y+'q'+w/2+' -4 '+w+' 0" fill="none" stroke="'+light+'" stroke-width="1.6"/>';
    let detail='';
    if(t===1) detail=band(33,56,34,5)+'<circle cx="50" cy="40" r="20" fill="url(#'+id+'orb)" stroke="'+line+'" stroke-width="2.5"/><path d="M34 39Q37 25 51 25L41 31Z" fill="'+rim+'"/>';
    if(t===2) detail=`<path d="M29 30L42 24 38 33 30 33Z M15 45L21 43 19 48Z" fill="${line}"/><path d="M34 30L38 28" stroke="${rim}" stroke-width="2.2"/>
      <path d="M61 19L70 33 81 36M68 35L72 46 85 52M71 48L72 57 82 61M70 59L67 69 83 72M25 39L31 51" fill="none" stroke="${line}" stroke-width="2.8"/>
      <path d="M64 20L72 25 80 35M73 38L82 43M74 49L81 55M73 60L82 68M31 69L54 51" stroke="${light}" stroke-width="2" fill="none"/>`;
    if(t===3)detail=`<circle cx="50" cy="11" r="6" fill="url(#${id}orb)" stroke="${line}" stroke-width="2"/><path d="M63 24L46 42" stroke="${line}" stroke-width="5"/><path d="M64 27L49 43" stroke="${light}" stroke-width="2"/>`+band(30,52,40,6);
    if(t===4)detail=band(28,43,44,5)+band(31,71,38,4)+`<path d="M21 38H79" stroke="${line}" stroke-width="3"/>`;
    if(t===5)detail=[[17,20],[35,15],[50,10],[66,15],[83,20]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4.3" fill="url(#${id}orb)" stroke="${line}" stroke-width="2"/>`).join('')+band(29,49,42,6);
    if(t===6)detail=band(30,51,40,6)+`<path d="M50 30L60 38 50 49 40 38Z" fill="${deep}" stroke="${line}" stroke-width="2"/><path d="M50 32L57 38 50 40 43 38Z" fill="${light}"/>`;
    return `<symbol id="${id}" viewBox="0 0 100 110">
      <linearGradient id="${id}wood"><stop stop-color="${shade}"/><stop offset=".16" stop-color="${base}"/><stop offset=".28" stop-color="${light}"/><stop offset=".39" stop-color="${base}"/><stop offset=".6" stop-color="${mid}"/><stop offset=".82" stop-color="${shade}"/><stop offset=".93" stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <radialGradient id="${id}orb" cx=".31" cy=".24" r=".82"><stop stop-color="${light}"/><stop offset=".36" stop-color="${base}"/><stop offset=".7" stop-color="${mid}"/><stop offset=".92" stop-color="${deep}"/><stop offset="1" stop-color="${shade}"/></radialGradient>
      <ellipse cx="51" cy="99" rx="43" ry="8" fill="#081712" opacity=".4"/>
      <g stroke-linejoin="round" stroke-linecap="round">
      <path d="${body}" fill="${paint}" stroke="${line}" stroke-width="3.4"/>
      <path d="${lit}" fill="${light}"/><path d="${dim}" fill="${deep}" opacity=".73"/>
      ${detail}
      ${band(25,79,50,6)}
      <path d="M23 86Q50 89 77 86L85 95V99Q50 108 15 99V95Z" fill="${paint}" stroke="${line}" stroke-width="3"/>
      <path d="M17 95Q50 102 83 95" fill="none" stroke="${deep}" stroke-width="3"/>
      <path d="M24 87L18 94 31 96 36 89Z" fill="${light}"/>
      <path d="M18 98Q40 103 68 101" fill="none" stroke="${rim}" opacity=".72" stroke-width="1.6"/>
      </g></symbol>`;
  }
  const symbols=palettes.map((_,side)=>parts.slice(1).map((_,i)=>piece(i+1,side)).join('')).join('');
  const icon=p=>`<svg aria-hidden="true" viewBox="0 0 100 110"><use href="#${p>0?'light':'dark'}${Math.abs(p)}"/></svg>`;
  return {symbols,icon};
})();
