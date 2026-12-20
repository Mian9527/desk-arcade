'use strict';
const Atelier=(()=>{
  const icons=[
    '<path d="M28 3C28 14 7 25 9 37A19 18 0 1 0 47 37C49 26 31 14 28 3Z"/><path d="M17 38Q17 29 26 24" stroke="white" stroke-width="5" fill="none"/>',
    '<path d="M7 52C22 26 5 17 46 4L41 21L32 24L42 25Q37 43 16 43Z"/><path d="M5 54L38 15" stroke="white" stroke-width="3"/>',
    '<path d="M7 27L26 2L48 19L39 47L18 53Z"/><path d="M26 2L20 25L48 19L35 31L18 53L20 25L7 27Z" fill="#fff" opacity=".49"/>',
    '<path d="M23 24L14 51Q29 56 39 49L30 24Z" fill="#ffe8c0"/><path d="M2 30Q24-18 54 29Q34 40 2 30Z"/><circle cx="23" cy="18" r="5" fill="#fff"/><circle cx="35" cy="25" r="3" fill="#fff"/>',
    '<path d="M5 48Q-1 4 29 6C64 8 54 47 29 46Z"/><path d="M15 42C4 10 39 8 39 26S17 37 26 24" fill="none" stroke="#fff" stroke-width="4"/>',
    '<path d="M27 49Q2 47 3 18L18 25L27 4L39 25L52 16Q52 45 27 49Z"/><path d="M18 25L28 46L39 25L28 36Z" fill="#fff"/><circle cx="28" cy="29" r="5" fill="#ffdc85"/>',
    '<path d="M3 17Q31-2 52 18L28 53Z"/><path d="M6 23Q30 7 48 23M12 32Q26 21 42 32M20 40Q27 34 35 40" fill="none" stroke="#fff" stroke-width="3"/>',
    '<circle cx="27" cy="33" r="19"/><path d="M26 18Q26 4 48 3Q44 20 26 18" fill="#7bdb94"/><circle cx="19" cy="28" r="5" fill="#fff"/>',
    '<circle cx="27" cy="45" r="7"/><path d="M3 41C18 32 9 10 26 8Q43 8 43 25L52 40Z"/><path d="M27 13L30 23L40 26L30 28L27 37L23 28L14 26L23 23Z" fill="white"/>',
    '<path d="M3 41Q30 28 44 2Q49 42 26 54Z"/><path d="M14 35L32 45M24 27L39 34M33 18L42 24" stroke="#fff" stroke-width="3"/>',
    '<path d="M25 53V35Q1 33 3 5Q29 8 28 28Q32 12 54 14Q53 35 31 36V53Z"/><path d="M14 17L27 33L44 22" fill="none" stroke="white" stroke-width="3"/>',
    '<path d="M18 4L39 6L53 30L37 50L11 46L3 24Z"/><path d="M37 12L17 22L34 29L18 40" fill="none" stroke="#fff" stroke-width="4"/>'
  ];
  const colors=['#4ceadc','#bcd7ff','#ff895e','#db94ff','#94acff','#ff80b3','#82f2ff','#fe696c','#ffd669','#ffc596','#83e192','#b59aff'];
  const item=i=>'<svg aria-hidden="true" class="item" viewBox="0 0 56 56" fill="'+colors[i]+'" stroke="#fff3ce" stroke-width="1.15" stroke-linejoin="round">'+icons[i]+'</svg>';
  const glow='<path d="M0-9 Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9" fill="#fff5cb"/>';
  const sparkles=Array.from({length:24},(_,i)=>'<g transform="translate('+(18+i*88%284)+' '+(20+i*i*47%214)+') scale('+(i%4+1)*.26+')"><g class="glint g'+i%3+'">'+glow+'</g></g>').join('');
  function flask(p) {
    const drops=p.seq.map((i,j)=>{
      const y=209-(j+1)*114/p.size, c=colors[p.ids[i]];
      return '<g class="pour"><path d="M67 '+y+'q40-9 93 0t93 0v61H67Z" fill="'+c+'"/><ellipse cx="160" cy="'+y+'" rx="89" ry="7" fill="'+c+'" stroke="white" stroke-opacity=".6"/></g>';
    }).reverse().join('');
    const fire=Array.from({length:p.temp*2+1},(_,i)=>'<path class="glint g'+i%3+'" transform="translate('+(160+18*(i-p.temp))+' 230)" d="M-7 0Q-9-6 0-18Q15 2 0 3Z" fill="#ffbf65"/>').join('');
    return `<svg class="flask" viewBox="0 0 320 246" aria-hidden="true">
    <defs>
     <radialGradient id="halo"><stop stop-color="#83efff" stop-opacity=".68"/><stop offset="1" stop-color="#47cbe9" stop-opacity="0"/></radialGradient>
     <linearGradient id="gl"><stop stop-color="#91edff" stop-opacity=".95"/><stop offset=".28" stop-color="#bbfaff" stop-opacity=".12"/><stop offset=".61" stop-color="#372561" stop-opacity=".2"/><stop offset=".92" stop-color="#101336" stop-opacity=".61"/><stop offset="1" stop-color="#bbfaff" stop-opacity=".9"/></linearGradient>
     <linearGradient id="au" x2="0" y2="1"><stop stop-color="#ffe9ad"/><stop offset=".38" stop-color="#e49c55"/><stop offset=".7" stop-color="#80432d"/><stop offset="1" stop-color="#ffa970"/></linearGradient>
     <path id="orb" d="M136 32H184V62C184 80 241 81 241 144C241 173 222 201 190 209H130C98 201 79 173 79 144C79 81 136 80 136 62Z"/>
     <clipPath id="in"><use href="#orb"/></clipPath>
    </defs>
    <circle cx="160" cy="127" r="155" fill="url(#halo)"/>
    <g stroke="#fed995" fill="none" opacity=".73">
      <circle cx="160" cy="129" r="108"/><circle cx="160" cy="129" r="116" stroke-dasharray="1 7" stroke-width="3"/>
      <ellipse cx="160" cy="129" rx="158" ry="47" transform="rotate(-23 160 129)"/><path d="M52 129L160 21L268 129L160 237Z"/>
    </g>
    <ellipse cx="160" cy="233" rx="115" ry="11" fill="#0c0d22" stroke="#db9960"/>
    <path fill="url(#au)" d="M71 230H249L239 240H81ZM79 207H241L233 216H87Z"/>
    ${fire}
    <use href="#orb" fill="#162047" opacity=".7"/>
    <g clip-path="url(#in)">${drops}</g>
    <use href="#orb" fill="url(#gl)" stroke="#beffff" stroke-width="2"/>
    <path fill="url(#au)" d="M128 25H192V39H128ZM128 56Q160 61 192 56V67Q160 72 128 67ZM130 73Q160 84 190 73V78Q160 89 130 78Z"/>
    <ellipse cx="160" cy="25" rx="32" ry="5" fill="#1d1731" stroke="#fff2bb" stroke-width="3"/>
    <path d="M112 98Q88 117 91 146M92 159L96 170M210 184Q224 172 226 158" fill="none" stroke="white" stroke-width="6" stroke-linecap="round" opacity=".84"/>
    <path d="M160 101L171 131L202 143L171 151L160 188L149 151L118 143L149 131Z" fill="#20173e" fill-opacity=".54" stroke="#ffe5ac" stroke-width="3"/>
    <g transform="translate(160 143) scale(3)">${glow}</g>${sparkles}</svg>`;
  }
  return {item,flask};
})();
