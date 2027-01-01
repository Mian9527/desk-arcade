'use strict';
function drawIsland(svg,s,prev){
  const level=Clockbot.levels[s.n],tiles=[];
  level.rows.forEach((line,y)=>[...line].forEach((ch,x)=>{
    if(ch!=='#')tiles.push({ch,x,y,u:(x-y)*60,v:(x+y)*33});
  }));
  tiles.sort((a,b)=>a.v-b.v);
  const us=tiles.map(t=>t.u),vs=tiles.map(t=>t.v);
  const x0=Math.min(...us)-83,y0=Math.min(...vs)-113;
  svg.setAttribute('viewBox',[x0,y0,Math.max(...us)-x0+83,Math.max(...vs)-y0+104].join(' '));
  const grad=(id,a,b,c)=>`<linearGradient id="${id}" x2=".25" y2="1"><stop stop-color="${a}"/><stop offset=".48" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  let art=`<defs>${grad('brass','#fff3aa','#e5a246','#71331d')}${grad('sea','#a8ffff','#2fb4cf','#145078')}${grad('stone','#f9f0ce','#d6c89c','#ac8d60')}${grad('dark','#387890','#164461','#081831')}
  <radialGradient id="shine"><stop stop-color="#ffff9e"/><stop offset="1" stop-color="#ff9a1b" stop-opacity="0"/></radialGradient>
  <g id="gear" fill="none" stroke="url(#brass)"><circle r="18" stroke-width="7"/><circle r="22" stroke-width="6" stroke-dasharray="7 6.82"/><circle r="7" stroke-width="6"/><path d="M-16 0H16M0-16V16" stroke-width="5"/></g>
  </defs>`;
  let bot='',label='';
  for(const {ch,x,y,u,v} of tiles){
    const here=x===s.x&&y===s.y,on=s.lit.includes(x+','+y),tower='*RC@'.includes(ch);
    const red=/r/i.test(ch),cyan=/c/i.test(ch);
    const floor=red?'#fa7059':cyan?'#40e8e1':here||on?'#ffcd54':'url(#stone)';
    art+=`<g transform="translate(${u} ${v})" stroke-linejoin="round">
    <path d="M-58 2V43L0 76 58 43V2" fill="#0c2432" stroke="#061725" stroke-width="3"/>
    <path d="M-58 0V35L0 68V33" fill="url(#dark)"/><path d="M58 0V35L0 68V33" fill="#122c40"/>
    <path d="M-58 30L0 63 58 30M-58 36L0 69 58 36" stroke="#be8342" stroke-width="2" fill="none"/>
    <use href="#gear" transform="translate(-29 35) skewY(29) scale(.49)"/>
    <path d="M13 34L46 15M13 40L46 21" stroke="#397089" stroke-width="3"/>
    <path d="M-59 0L0 33 59 0V9L0 42 -59 9Z" fill="url(#brass)" stroke="#673d24"/>
    <path d="M-58 0L0 -32 58 0 0 32Z" fill="${floor}" stroke="#ffefbb" stroke-width="2"/>
    <path d="M-48 0L0 -26 48 0 0 26Z" stroke="#6c4c36" opacity=".53" fill="none"/>
    ${red?'<path d="M-39 0L0 -21 39 0 0 21Z" stroke="white" stroke-width="3" fill="none"/>':cyan?'<ellipse rx="32" ry="18" stroke="white" stroke-width="3" fill="none"/>':''}
    <g fill="#644737"><circle cx="-51" r="2"/><circle cx="51" r="2"/></g>`;
    if(tower)art+=`<g transform="translate(${here?32:0} 0) scale(${here?.68:1})">
    <ellipse cy="3" rx="22" ry="10" fill="#42201177"/>
    <path d="M-17 0L-11 -30H11L17 0Q0 10 -17 0" fill="url(#brass)" stroke="#592c19"/>
    <path d="M-14 -10Q0 -5 14 -10L12 -20Q0 -15 -12 -20Z" fill="#923a27"/>
    <rect x="-15" y="-51" width="30" height="23" rx="5" fill="${on?'#fffaa5':'#203751'}" stroke="#e9ae54" stroke-width="4"/>
    <path d="M-21 -51L0 -66 21 -51Q0 -45 -21 -51" fill="url(#sea)" stroke="#103a50"/>
    <circle cy="-66" r="4" fill="#ffcf70"/><circle cy="-39" r="6" fill="${on?'white':'#ffa254'}"/>
    ${on?'<circle cy="-39" r="60" fill="url(#shine)"/>':''}</g>`;
    art+='</g>';
    if(!here)continue;
    label=(red?'红砖':cyan?'青砖':'普通砖')+(tower?on?' · 已亮':' · 有灯':'')+' · 朝'+['右下','左下','左上','右上'][s.d];
    const dx=prev?prev.x-x:0,dy=prev?prev.y-y:0;
    bot=`<g transform="translate(${u} ${v})"><g>
    ${(dx||dy)&&!matchMedia('(prefers-reduced-motion: reduce)').matches?`<animateTransform attributeName="transform" type="translate" values="${60*(dx-dy)} ${33*(dx+dy)};${30*(dx-dy)} ${16.5*(dx+dy)-10};0 0" dur=".23s"/>`:''}
    <ellipse cy="2" rx="26" ry="10" fill="#35180766"/>
    <g transform="scale(${s.d===1||s.d===2?-1:1} 1)" stroke="#062535" stroke-width="2">
    <path d="M-18 -2V-15M9 0V-13" stroke-width="14" stroke-linecap="round"/>
    <path d="M-6 -57V-78C-40 -106 -40 -55 -6 -78C26 -106 26 -54 -6 -78" fill="none" stroke="#ffca5a" stroke-width="6"/>
    <rect x="-23" y="-36" width="41" height="28" rx="10" fill="url(#sea)"/>
    <circle cx="-5" cy="-19" r="6" fill="url(#brass)"/>
    <rect x="-33" y="-34" width="13" height="24" rx="6" fill="url(#brass)"/>
    <rect x="-29" y="-68" width="55" height="39" rx="15" fill="url(#sea)"/>
    <rect x="-19" y="-61" width="45" height="27" rx="12" fill="#082234" stroke="#ffce73" stroke-width="3"/>
    <path d="M-6 -51V-44M14 -51V-44" stroke="#ffef9c" stroke-linecap="round" stroke-width="8"/>
    <circle cx="-29" cy="-49" r="6" fill="url(#brass)"/></g></g>
    <path transform="scale(1 .55) rotate(${45+90*s.d})" d="M36 -15L64 0 36 15 42 0Z" stroke="#54361a" stroke-width="4" fill="#ffdf36"/></g>`;
  }
  svg.innerHTML=art+bot;
  svg.setAttribute('aria-label',label);
  return label;
}
