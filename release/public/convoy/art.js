'use strict';
window.ConvoyArt = (() => {
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const svg=(box,body,cls='')=>`<svg class="${cls}" viewBox="${box}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const colors=['#9aca60','#f69048','#ee7b83','#fcbb47','#8ee8db','#ffcb57'];
  const icons={
    squid:'<path d="M8 23Q4 3 22 3Q40 3 36 23L31 30H11Z" fill="#bb91d5"/><path d="M13 28Q9 31 10 40M17 29L16 39M25 29L28 39M31 27Q38 31 35 40" fill="none" stroke="#cc94dc" stroke-width="5"/><circle cx="15" cy="18" r="3" fill="white"/><circle cx="28" cy="18" r="3" fill="white"/>',
    conch:'<path d="M5 36Q1 9 17 7Q41 -2 41 22Q41 39 23 40Q16 32 8 41Z" fill="#f5c89f"/><path d="M27 21Q31 27 24 27Q15 26 18 18Q24 10 32 18Q40 25 29 35M6 25L16 33" fill="none" stroke="#c86b48"/>',
    eel:'<path d="M6 11C17 -4 41 8 24 18C-9 37 47 42 37 20" fill="none" stroke="#72e4c2" stroke-width="8"/><path d="M32 2L16 21L25 19L15 38L37 15H28Z" fill="#ffcd64"/>',
    buoy:'<circle cx="22" cy="22" r="18" fill="#e55535"/><path d="M5 22H39M22 4V40" stroke-width="8" stroke="#fff1de"/><circle cx="22" cy="22" r="10" fill="#265e77"/>',
    jelly:'<path d="M3 23Q4 -1 22 3Q40 0 41 23Z" fill="#6ad2e3"/><path d="M10 24q6 4 0 8t0 9M21 24Q14 28 21 34T21 41M31 23Q38 30 31 37" fill="none" stroke-width="4" stroke="#b4f6ec"/>',
    whale:'<path fill="#5dc3d4" d="M3 23Q11 8 26 17Q36 22 36 12L28 7Q32 4 36 8L42 4Q44 12 39 14Q41 36 19 37Q2 37 3 23Z"/><path d="M4 27Q15 33 23 28M14 12L10 6M18 12L21 4" fill="none"/><circle cx="12" cy="22" r="1.4"/>',
    feather:'<path fill="#83dfc5" d="M5 38Q8 7 40 3L36 18L26 19L33 23Q22 38 5 38Z"/><path fill="none" d="M2 41L30 13M15 28L24 27"/>',
    valve:'<path fill="#c26934" d="M17 17V5H27V17M3 15H41V37H3Z"/><path fill="#ffcb6f" d="M8 10V41H14V10ZM30 10V41H36V10Z"/><path stroke="#f97442" d="M9 6H35" stroke-width="5"/>',
    seal:'<path fill="#ea733e" d="M13 22L4 41L18 37L22 24L28 40L40 40L32 21Z"/><circle cx="22" cy="17" r="15" fill="#f6c55d"/><path fill="#fff2bb" d="M22 7L30 17L22 26L13 17Z"/>',
    chest:'<path d="M3 37V13L9 6H35L41 13V37Z" fill="#a66033"/><path fill="#ffbf56" d="M3 16H41V22H3ZM8 8H13V37H8ZM31 8H36V37H31Z"/><path fill="#ffe29b" d="M17 15H27V26H17Z"/>',
    compass:'<circle cx="22" cy="22" r="20" fill="#ffd47a"/><circle cx="22" cy="22" r="15" fill="#146a82"/><path fill="#f75c38" d="M33 10L25 26L18 18Z"/><path fill="#fff7cd" d="M11 34L25 26L18 18Z"/>',
    bell:'<path d="M4 33L10 26L11 16Q11 7 19 7V3H25V7Q33 8 33 16L34 26L40 33Z" fill="#efa342"/><path d="M8 28H36M15 17Q16 11 21 11" stroke="#ffe6a4" fill="none"/><path d="M17 34Q22 46 27 34Z" fill="#ffb83e"/>',
    drum:'<path fill="#e07646" d="M4 10H40V33Q22 44 4 33Z"/><path stroke="#ffd58f" fill="none" d="M5 13L15 35L22 15L31 36L39 12"/><ellipse cx="22" cy="10" rx="18" ry="6" fill="#fff0b6"/>',
    lens:'<path d="M4 26L33 4L41 18L9 35Z" fill="#ec9c4a"/><path d="M12 20L19 29M24 11L32 23" stroke-width="5" stroke="#ffd57d"/><path d="M29 6L36 3L43 17L36 21Z" fill="#70d4ed"/>',
    anchor:'<circle r="5" cx="22" cy="7" stroke="#f5d482" stroke-width="4" fill="none"/><path d="M22 12V40M11 17H33M4 26Q22 51 40 26" stroke="#f5d482" stroke-width="4" fill="none"/><path d="M1 33V21L12 26ZM32 26L43 21V33Z" fill="#ffd87a"/>',
    piston:'<path d="M17 15H27V33H17Z" fill="#ffd477"/><path d="M8 3H36V18H8ZM7 9H37" fill="#bbdbd5"/><circle r="9" cx="22" cy="33" fill="#e7783d"/><circle r="3" cx="22" cy="33" fill="#ffd77b"/>',
    kite:'<path d="M26 2L40 16L20 33L8 11Z" fill="#fee7b2"/><path d="M26 2L24 13L40 16ZM24 13L8 11L20 33Z" fill="#f87850"/><path d="M20 33Q13 44 4 38" fill="none"/>',
    mail:'<path fill="#ffdf9c" d="M3 8H41V36H3Z"/><path fill="#fff0c5" d="M3 8H41L22 26Z"/><circle cx="22" cy="23" r="6" fill="#d75543"/>',
    tea:'<path d="M7 37Q-1 9 32 5Q46 36 7 37" fill="#a8d266"/><path d="M4 40L27 14M14 29L15 16M14 29L27 28" fill="none"/>',
    copper:'<path d="M2 26L10 11L33 5L42 24L33 34L12 40Z" fill="#f8ac56"/><path d="M2 26L25 19L33 5M25 19L33 34" fill="#bc633b"/>',
    silk:'<path d="M6 34L5 11Q5 3 14 5L35 9L36 32Z" fill="#ffac99"/><path d="M11 39L32 38Q47 33 36 23L10 18Q2 21 11 27L28 30L12 31Z" fill="#bf4555"/><path d="M13 16L27 19L29 8L15 5Z" fill="#ffd678"/>',
    spice:'<path d="M4 37Q-1 25 15 14L11 5L21 8L32 4L28 15Q46 26 37 38Z" fill="#fcbb47"/><path d="M14 15L29 13M14 29L30 24M22 20V34M17 21L28 31" fill="none"/>',
    china:'<path d="M13 5H30L27 15Q45 26 29 39H13Q-1 27 16 15Z" fill="#d8fff5"/><path d="M14 12H28M9 23Q16 30 22 23T35 23M12 32H32" stroke="#167898" fill="none"/>',
    gem:'<path fill="#ffad33" d="M3 17L10 6H33L41 17L22 40Z"/><path fill="#ffe381" d="M4 17H40L31 6L23 17L12 6Z"/><path d="M14 18L22 38L28 18Z" fill="#ff833b"/>',
    gold:'<circle cx="22" cy="22" r="19" fill="#f4a136"/><circle cx="22" cy="22" r="14" fill="#ffdb72"/><path d="M22 11L30 22L22 33L14 22Z" fill="#cc6d24" stroke="none"/>',
    fuel:'<path d="M7 36V10L11 4H34L38 10V36L34 40H11Z" fill="#df6d41"/><path d="M6 12H39M6 33H39" stroke="#ffd280"/><path d="M22 15Q10 28 22 29Q34 28 22 15Z" fill="#fff2be"/>',
    hull:'<path d="M22 39L4 22C-3 5 14 0 22 12C32 0 47 8 40 22Z" fill="#ff7959"/><path d="M11 17Q12 12 16 14" fill="none" stroke="#ffdad1"/>',
    rep:'<path fill="#ffc955" d="M22 2L28 14L42 17L32 27L35 41L22 34L9 41L12 27L2 17L16 14Z"/>',
    prop:repeat(4,i=>`<path transform="rotate(${i*90} 22 22)" d="M21 23Q-1 7 19 3Q27 2 23 22Z" fill="#ffc66a"/>`)+'<circle cx="22" cy="22" r="6" fill="#df603b"/>',
    shield:'<path fill="#a6e7ed" d="M4 8L22 2L40 8Q39 34 22 41Q5 34 4 8Z"/><path fill="#347894" d="M22 9L33 13Q34 27 22 34Z"/>',
    tools:'<path d="M4 34L23 17Q19 4 32 3L28 12L33 17L41 12Q42 24 29 23L12 41Z" fill="#ffe2a1"/><circle cx="12" cy="33" r="2"/>',
    fire:'<path d="M23 2Q24 11 17 18L12 11Q-6 35 19 41Q43 44 36 14L32 19Q31 7 23 2Z" fill="#ff783b"/><path d="M23 20Q7 39 23 40Q33 38 23 20" fill="#ffdb72" stroke="none"/>',
    sail:'<path d="M3 30L42 28L35 38H9Z" fill="#f18b46"/><path d="M20 3L20 30M17 7L3 26L17 25ZM23 4Q35 10 38 24H23Z" fill="#fff3ce"/>',
    hook:'<path d="M23 2V28Q19 46 10 26L15 25L4 16Q-1 40 17 41Q31 41 31 26V2Z" fill="#d6ebde"/><path d="M18 6H36V16H18Z" fill="#f09e48"/>',
    chart:'<path d="M4 8L15 3L30 10L40 4V36L30 41L16 35L4 40Z" fill="#ffe5a8"/><path d="M16 6V32M30 13V38M6 25Q16 13 34 25" fill="none" stroke="#b16f31"/>',
    wheel:repeat(8,i=>`<path transform="rotate(${45*i} 22 22)" d="M22 2V22" stroke="#f4c378" stroke-width="4"/>`)+'<circle cx="22" cy="22" r="14" stroke="#ffda91" stroke-width="4" fill="none"/><circle cx="22" cy="22" r="5" fill="#f0a54b"/>'
  };
  const cargo=['tea','copper','silk','spice','china','gem'];
  function icon(id) {
    return svg('0 0 44 44',`<g stroke="#352d29" fill="#173848" stroke-width="2.2">${icons[cargo[id]||id]}</g>`,'ico');
  }
  function island(i) {
    const roof=['#d75234','#e78a37','#d75573','#ef6c31','#47acc5','#dfac30'][i];
    const house=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">
      <path fill="#ffdda3" d="M-14 1V-22H14V1Z"/><path fill="${roof}" d="M-20 -20L0 -42L19 -20Z"/>
      <path fill="#234350" d="M-5 0V-14H4V0"/><path stroke="#fff3c1" d="M-12 -24L0 -37"/></g>`;
    const towers=[
      '<path d="M-14 2L-7 -59H7L14 2Z" fill="#fff2d0"/><path fill="#d24a34" d="M-10 -42H10V-30H-10ZM-13 -51V-67H13V-51ZM-15 -68L0 -82L15 -68Z"/><path fill="#ffe094" d="M-6 -63H6V-54H-6Z"/>',
      '<path fill="#d6794e" d="M-20 0L-17 -58H-6L-3 -28L8 -32V-72H22L26 0Z"/><path stroke="#ffd98d" stroke-width="5" d="M8 -62H21M-17 -51H-6"/>',
      '<path fill="#ffdcad" d="M-17 0V-59H17V0Z"/>'+repeat(3,n=>`<path fill="#d35468" transform="translate(0 ${-n*19})" d="M-30 -19Q-9 -26 0 -43Q9 -26 30 -19Z"/>`),
      '<path stroke-width="5" d="M0 0V-67"/><path d="M-2 -66Q-43 -38 -30 -12L-2 -16Z" fill="#fff1cb"/><path d="M4 -63L27 -20H4Z" fill="#f78439"/>',
      '<path fill="#93d5df" d="M-20 0Q-31 -24 -8 -34V-65H8V-34Q31 -24 20 0Z"/><path fill="#fff9d9" d="M-15 -59H15V-52H-15ZM-19 -12Q0 -31 19 -12Z"/>',
      '<path d="M-29 -3L-35 -49L-15 -39L-6 -74L13 -58L11 -26L33 -48L24 -6Z" fill="#ffb241"/><path d="M-6 -74L-2 -17L13 -58Z" fill="#ffea8a"/>'
    ];
    return svg('-80 -94 160 134',`<ellipse cy="17" rx="72" ry="17" fill="#052d3b" opacity=".5"/>
      <ellipse cy="10" rx="76" ry="18" fill="none" stroke="#9ce5d2" stroke-dasharray="39 8" stroke-width="3"/>
      <g stroke="#173b45" stroke-width="2.6"><path fill="#935232" d="M-67 1L-46 20L6 25L50 18L66 2Z"/>
      <ellipse cy="-2" rx="67" ry="16" fill="#95ba62"/>
      ${repeat(5,n=>`<path transform="translate(${n*24-48} -4)" d="M-16 2L0 -${n%2?52:33}L16 2Z" fill="#36745b"/>`)}
      ${towers[i]}${house(-30,4,.84)}${house(34,4,.68)}
      <path d="M-13 8L5 32H23L5 8Z" fill="#e29551"/><path d="M-6 13L6 13M-2 19H10M4 25H15"/></g>`,'island');
  }
  function sea(s) {
    const [a,b]=[s.port,s.to].map(i=>Convoy.ports[i].slice(1));
    const curve=`M${a[0]*10} ${a[1]*6} Q500 300 ${b[0]*10} ${b[1]*6}`;
    return svg('0 0 1000 600',`<defs>
      <pattern id="waves" width="120" height="85" patternUnits="userSpaceOnUse">
      <path d="M18 24q6 8 12 0q6 8 12 0m29 32q5 7 10 0t10 0" fill="none" stroke="#b6edc9" stroke-width="2" opacity=".24"/>
      </pattern></defs><path d="M0 0H1000V600H0Z" fill="url(#waves)"/>
      <g transform="translate(500 300)" fill="none" stroke="#f9dda1" opacity=".36">
      ${[66,93,110,205].map(r=>`<circle r="${r}"/>`).join('')}
      ${repeat(8,i=>`<g transform="rotate(${i*45})"><path d="M0 -310V0M0 -${i%2?72:130}L-16 -19L0 0Z" fill="#f4dda1"/><path d="M0 -${i%2?72:130}L16 -19L0 0Z"/></g>`)}</g>
      <path d="${curve}" fill="none" stroke="#062e3f" stroke-width="11" opacity=".55"/>
      <path class="route" d="${curve}" fill="none" stroke="#ffdc77" stroke-width="5" stroke-dasharray="9 13"/>`,'sea');
  }
  function porthole() {
    return svg('0 0 100 100',`<circle cx="50" cy="50" r="48" stroke="#251819" stroke-width="4" fill="#be7032"/>
      <path d="M4 53A46 46 0 0 1 96 53Q61 17 4 53" fill="#f6bc66"/>
      ${repeat(8,i=>`<circle transform="rotate(${45*i} 50 50)" cx="50" cy="9" r="3" stroke="#4a2d21" stroke-width="1" fill="#ffda88"/>`)}
      <circle cx="50" cy="50" r="34" fill="#45a8ba" stroke-width="5" stroke="#422e29"/>
      <path d="M19 53Q31 35 46 52T81 47Q73 82 50 81Q22 79 19 53" fill="#154567"/>
      <path d="M20 50Q32 36 46 51T80 46" stroke="#b9f4df" stroke-width="5" fill="none"/>
      <path d="M27 37Q30 29 43 24" stroke="#ffefcc" stroke-width="5" fill="none"/>`,'porthole');
  }
  return {icon,island,sea,colors,porthole};
})();
window.ConvoyArt.threat = type => {
  const path=[
    '<path fill="#526282" d="M39 94C-3 94 3 42 37 46C40 5 99 1 110 36C140 17 166 43 158 67C184 82 165 103 143 98Z"/><path fill="#93acc1" stroke="none" d="M23 66Q30 47 49 56Q61 12 99 35Q54 24 57 73Q45 55 23 66Z"/><path fill="#ffd963" d="M85 57H121L96 91H116L61 142L76 103H55Z"/><path stroke="#94dcec" d="M42 102L34 118M126 112L120 126M145 105L141 114"/>',
    '<path d="M46 70L55 110H115L135 69M95 83V98" fill="none"/><path d="M141 40L175 19L169 51L177 81L133 68Z" fill="#cc5c36"/><ellipse cx="84" cy="49" rx="73" ry="40" fill="#a13b39"/><path fill="#df633f" d="M12 51Q74 4 156 48Q80 79 12 51Z"/><path fill="#2c3549" d="M57 13L50 84L109 86L119 14Q90 3 57 13Z"/><path stroke="#ffebc0" stroke-width="8" d="M69 33L97 66M100 34L65 64"/><path fill="#d08849" d="M27 92L126 94L107 115H42Z"/><path fill="#353949" d="M65 108H87V126H65Z"/><circle cx="76" cy="129" r="10" fill="#edac53"/>',
    '<path d="M10 115L48 62L62 79L80 10L106 71L129 32L156 106Z" fill="#61737a"/><path fill="#2d3d51" d="M50 65L44 101L80 11L79 95L130 34L119 110H21Z"/><path fill="#91dfd1" d="M1 83Q32 115 60 94Q90 110 120 88Q151 108 177 71L166 111Q139 119 117 110Q74 130 44 112L12 116Z"/>'
  ];
  return `<svg class="threat" viewBox="0 0 180 145" stroke="#132b3b" stroke-width="4" stroke-linejoin="round" aria-hidden="true">${path[type]}</svg>`;
};

// Miniature figureheads use the same copper trim as the ship on the title art.
(() => {
  const A=window.ConvoyArt;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const svg=(box,cls,body)=>`<svg viewBox="${box}" class="${cls}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const box=(x,y,color='#d88a47')=>`<g transform="translate(${x} ${y})" stroke="#522d25" stroke-width="2.5"><path fill="${color}" d="M0 0h20v20H0ZM0 0l20 20M0 20L20 0"/></g>`;
  const ship=(id)=>{
    const color=['#ed6340','#70bada','#77ddbd','#ffb747'][id];
    const piping=`<path d="M62 62L56 19H71L79 62Z" fill="#c55636"/><path d="M53 17H74V25H53Z" fill="#f6be62"/><path d="M62 33H71" stroke="#ffc676"/>`;
    const specialty=[
      `<g transform="translate(-21 10)">${piping}</g><path d="M32 70L22 45Q32 52 39 52L34 38Q53 58 48 70Z" fill="#ff803c"/>`,
      '<path fill="#6696ab" d="M30 68L44 50H72L88 68ZM125 67L144 43H171L181 60Z"/><path d="M42 61H69M145 52H166" stroke="#cae8da"/>',
      '<path fill="#ffeeae" d="M76 1L9 52L68 49ZM132 8L178 49L131 51Z"/><path fill="#44bd9e" d="M75 2L9 52L33 52ZM132 8L178 49L160 49Z"/><path d="M76 1V63M132 8V61"/>',
      box(24,50)+box(45,50)+box(35,29,'#eab154')+box(140,41)+box(161,41,'#9bc79c')+box(150,21)
    ][id];
    return `<g stroke="#132c3b" stroke-width="3">
      <path fill="#ffcf7e" d="M45 75V55H86V32H122V65H146V79Z"/>
      <path d="M78 33L89 23H123L131 32Z" fill="${color}"/>
      <path d="M94 41h19v9H94ZM104 41V50" fill="#317184"/>
      ${id===2?'':piping}${specialty}
      <path d="M104 22V4M104 5L69 9L104 16Z" fill="${color}"/>
      <path fill="#18384c" d="M10 65Q120 78 203 52L176 96L39 99Z"/>
      <path d="M10 65Q120 78 203 52" stroke="#ffd171" stroke-width="5"/>
      <path d="M22 84Q104 93 189 77L177 97H37Z" fill="${color}"/>
      ${repeat(3,i=>`<circle r="3.3" fill="#ffe6a7" stroke-width="1.5" cx="${135+i*14}" cy="${76-i*2}"/>`)}
      <circle r="26" cx="80" cy="77" fill="${color}"/>
      <circle r="19" cx="80" cy="77" fill="#283c47" stroke="#ffc976"/>
      ${repeat(10,i=>`<path transform="rotate(${i*36} 80 77)" d="M80 60V75" stroke="${color}"/>`)}
      <circle cx="80" cy="77" r="6" fill="#ffcf72"/>
      <path fill="#71cabd" stroke="#d8ffdb" stroke-width="3" d="M3 93Q27 104 50 94Q79 108 100 92Q122 103 149 91Q176 99 203 80Q190 110 96 105T3 93Z"/>
      </g>`;
  };
  A.vessel=id=>svg('0 -3 210 114','vessel',ship(id));
  const pictures={
    whale:`<g transform="translate(400 180)" stroke="#153b50" stroke-width="4">
      <path fill="#387996" d="M-150 46Q-140 -51 -37 -35C51 -18 72 21 119 -36Q80 -47 69 -86Q113 -78 132 -62Q147 -94 187 -98Q182 -54 146 -36Q132 84 -35 83Q-131 85 -150 46Z"/>
      <path fill="#96dfd3" d="M-149 41Q-95 69 8 8Q-25 96 -110 73Z"/>
      <path fill="#4597ae" d="M-13 9Q33 15 49 69Q2 56 -13 9Z"/>
      <path d="M-119 57L-115 69M-99 54L-94 75M-79 49L-72 77M-59 43L-52 71"/>
      <circle cx="-98" cy="18" r="7" fill="#103348"/><circle cx="-96" cy="16" r="2.5" stroke="none" fill="white"/>
      <path d="M-54 -48Q-87 -112 -124 -78M-49 -53Q-48 -126 -6 -114M-39 -47Q-3 -86 12 -67" stroke="#d9fff6" stroke-width="7" fill="none"/>
      <path d="M-131 2Q-112 -30 -55 -27M98 -13Q122 -21 132 -40" fill="none" stroke="#94ded1"/>
      </g>`,
    tower:`<g transform="translate(429 234)" stroke="#1c3548" stroke-width="4">
      <path fill="#27465b" d="M-165 27L-119 -11L-85 -23L-22 -19L4 -38L72 -10L106 16L144 36Z"/>
      <path fill="#fff0be" d="M-38 -16L-21 -144H21L39 -16Z"/>
      <path fill="#d5553d" d="M-26 -112H26L30 -84H-30ZM-33 -52H34L38 -26H-37Z"/>
      <path fill="#fdb94b" d="M-25 -144V-187H25V-144Z"/><path fill="#d04d3e" d="M-38 -185L0 -218L38 -185ZM-36 -150H36V-138H-36Z"/>
      <path d="M0 -218V-228M-14 -185V-153M14 -185V-153M-3 -73V-63M-3 -42V-31"/>
      <path fill="#fff7b5" opacity=".6" d="M0 -165L-300 -240V-161Z" stroke="none"/>
      <circle cy="-165" r="10" fill="#fffde6" stroke="none"/>
      <path fill="#ecb574" d="M-117 -17V-51L-85 -76L-42 -48V-17Z"/><path d="M-129 -48L-86 -80L-35 -47" stroke="#ab4c36" stroke-width="10" fill="none"/>
      </g>`,
    mail:`<g transform="translate(416 126) rotate(-9)" stroke="#452e32" stroke-width="4">
      <path fill="#ede5c6" d="M-11 -23Q-60 -102 -182 -97Q-140 -83 -137 -62Q-109 -36 -102 -33Q-90 -6 -24 5L61 5Q103 -14 120 -57Q136 -65 154 -93Q179 -107 190 -130Q68 -112 23 -29Z"/>
      <path fill="#2b4b61" d="M-171 -91L-105 -71L-112 -48L-139 -66ZM173 -121L112 -94L111 -60L149 -92Z"/>
      <path fill="#faf3cc" d="M-38 33Q-46 -5 -16 -41Q15 -79 43 -23L67 -17L32 1L11 43Z"/>
      <circle r="4" cx="24" cy="-30"/><path fill="#f69c42" d="M40 -26L74 -17L34 0Z"/>
      <path fill="#f8d595" d="M-89 13H62V113H-89Z"/><path fill="#fff1be" d="M-89 13H62L-12 76Z"/>
      <circle r="19" cx="-12" cy="72" fill="#c54433"/><path fill="#ffcf77" d="M-12 61L-2 73L-12 83L-22 73Z"/>
      </g>`,
    wreck:`<g transform="translate(398 174) rotate(13)" stroke="#18384a" stroke-width="5">
      <path d="M-115 29L-46 -123L61 -3L69 -130L158 -2" fill="none"/>
      <path d="M-47 -133V39M68 -145V42" stroke-width="9"/>
      <path fill="#e3c697" d="M-53 -114Q-134 -61 -116 -13L-83 -26L-62 -7ZM77 -120L133 -35L99 -41L92 -19L75 -28Z"/>
      <path fill="#a33b32" d="M69 -147L146 -130L119 -119L68 -125Z"/>
      <path fill="#734735" d="M-166 6L-76 23L-25 21L-8 56L6 32L18 45L21 16L165 -13L114 88L-82 94Z"/>
      <path d="M-167 3L-26 23M22 14L166 -15M-123 53L-39 59M25 56L139 32" stroke="#e39c57" stroke-width="8"/>
      ${repeat(3,i=>`<circle cx="${39+28*i}" cy="${34-6*i}" r="8" fill="#133347"/>`)}
      </g>`,
    market:`<g transform="translate(419 208)" stroke="#433332" stroke-width="4">
      <path fill="#6f4035" d="M-176 4H180L149 51H-142Z"/>
      <path fill="#e18540" d="M-108 6V-106H114V6Z"/>
      <path fill="#4a3540" d="M-92 -80H97V-32H-92Z"/>
      ${repeat(8,i=>`<path fill="${i%2?'#d95238':'#ffe3a1'}" d="M${-80+i*20} -157H${-60+i*20}L${-108+i*36} -97q-18 29 -36 0Z"/>`)}
      <path fill="#ff9d46" d="M-83 -160H83V-150H-83Z"/>
      <path d="M-130 -98V5M127 -98V5M-14 -160V-195L59 -182L-12 -171" fill="#cb4439"/>
      ${repeat(5,i=>`<path d="M${-72+i*36} -78v17"/><circle cx="${-72+i*36}" cy="-58" r="10" fill="#ffe478"/>`)}
      ${repeat(4,i=>box(-150+i*22,-13))}${box(103,-15)}${box(125,-15)}${box(112,-36)}
      </g>`,
    kite:`<g transform="translate(420 120) rotate(-13)" stroke="#3a3644" stroke-width="4">
      <path fill="none" d="M-74 -24L-113 35Q-196 126 -257 61M70 -45L13 92"/>
      <path fill="#ffe7ac" d="M-170 39L39 -101L172 9L65 -6L8 78L-26 13L-84 57L-91 22Z"/>
      <path fill="#dc5744" d="M-170 39L39 -101L-91 22ZM39 -101L172 9L65 -6ZM39 -101L-26 13L8 78Z"/>
      <path fill="#1d858c" d="M39 -101L-84 57L-26 13ZM39 -101L65 -6L8 78Z"/>
      <path d="M-26 13L-51 59L15 96L65 -6" fill="none"/>
      <path fill="#dda052" d="M-86 55L36 95L8 115L-75 92Z"/>
      <path d="M-66 75L-17 92" stroke="#ffd788"/>
      </g>`
  };
  A.scene=(type,hazard,echo=false)=>{
    const sky=echo?['#28224b','#c48483','#ffc667']:[
      ['#183952','#6589ac','#fac88b'],['#554365','#ef9260','#ffe6ad'],['#12647a','#4ab5b7','#fde4a3']
    ][hazard];
    return svg('0 0 640 320','seascape',`<defs><linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient></defs>
      <path fill="url(#sky)" d="M0 0H640V260H0Z"/>
      <circle cx="331" cy="124" r="85" fill="#fff2be" opacity=".85"/>
      <circle cx="331" cy="124" r="98" stroke="#ffeba6" stroke-width="4" stroke-dasharray="1 7" fill="none" opacity=".7"/>
      <path d="M79 116Q141 62 171 96Q191 83 220 111L344 120ZM411 58L517 52Q545 11 582 35Q625 10 649 28V62Z" fill="#ffedc5" opacity=".58"/>
      <path fill="#326477" d="M0 88L104 128L143 99L216 180L249 165L319 211L453 177L510 206L555 151L574 162L644 92V252H0Z"/>
      <path fill="#1a495c" d="M0 193L72 149L232 223L267 203L351 236L527 219L554 201L596 188L640 146V264H0Z"/>
      <path fill="#208993" d="M0 239H640V320H0Z"/>
      ${pictures[type]||''}
      <path d="M0 257Q42 232 120 253T237 255Q289 243 340 264Q370 245 409 252Q454 269 494 249Q525 265 582 245L641 236V320H0Z" fill="#126676" stroke="#68c9c3" stroke-width="5"/>
      <path d="M0 259Q126 238 260 272T509 273Q565 254 644 268V320H0Z" fill="#0e4056"/>
      ${repeat(21,i=>`<path d="M${i*107%615} ${268+i*71%52}l${10+i%6*6} -3" fill="none" stroke="#87dad5" stroke-width="3" opacity=".48"/>`)}
      ${echo?repeat(10,i=>`<path d="M${130+49*i} ${18+i*34%102}v16m-8 -8h16" stroke="#fff4cb" stroke-width="2"/>`):''}`);
  };
})();
