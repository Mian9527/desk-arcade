'use strict';
window.MJTiles=(()=>{
  const R=window.Mahjong, numbers='一二三四五六七八九';
  // Ink inlay on a 48 × 60 face. Lay out each suit at the proportions of the physical set.
  const jade='#24582e',ink='#1a1720',red='#bd1c25',ivory='#fff6dc';
  const pair=(x,y)=>[[x,y],[48-x,y]];
  const triple=y=>[[11,y],[24,y],[37,y]];
  const dots=[
    [],[],[[24,17],[24,43]],[[14,15],[24,30],[34,45]],
    [...pair(15,17),...pair(15,43)],
    [...pair(15,17),[24,30],...pair(15,43)],
    [...pair(17,13),...pair(17,35),...pair(17,49)],
    [[12,12],[24,17],[36,22],...pair(17,36),...pair(17,50)],
    [10.5,23.5,36.5,49.5].flatMap(y=>pair(17.5,y)),
    [13,30,47].flatMap(triple)
  ];
  function circles(n){
    if(n===1)return '<g transform="translate(24 30)" fill="'+jade+'">'+
      '<circle r="19"/><circle r="16.7" stroke="'+ivory+'" stroke-width="1.2"/>'+
      Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+')" d="M-1.8-9.5C-5-17 5-17 1.8-9.5" fill="none" stroke="'+ivory+'" stroke-width="1.35"/>').join('')+
      '<circle r="7.7" fill="'+red+'" stroke="'+ivory+'" stroke-width="1.4"/>'+
      Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+')" fill="'+ivory+'" d="M0-1.3Q-3.8-6.3 0-5.8Q3.8-6.3 0-1.3"/>').join('')+'</g>';
    const colors=['','','gk','grk','gkkg','gkrkg','ggrrrr','gggrrrr','kkkkkkkk','gggrrrkkk'];
    const r=[0,0,10.5,7.9,7.2,7.1,6.85,6.6,6.45,6.45][n];
    return dots[n].map(([x,y],i)=>{
      const color={g:jade,k:ink,r:red}[colors[n][i]];
      return '<g class="pip" transform="translate('+x+' '+y+') scale('+r/10+')" fill="'+color+'">'+
        '<circle r="10"/><path d="M0-7a7 7 0 1 1 0 14a7 7 0 1 1 0-14M0-3a3 3 0 1 1 0 6a3 3 0 1 1 0-6" fill="none" stroke="'+ivory+'" stroke-width="1.7"/></g>';
    }).join('');
  }
  // Perched green songbird. Separate the beak, cheek and tail at small sizes.
  const bird='<g stroke-linejoin="round" stroke-linecap="round">'+
    '<path fill="#15472b" d="M21 31Q27 48 38 57Q34 46 31 33L43 53Q40 41 32 27Z"/>'+
    '<path d="M19 31L17 39M26 32L25 38" stroke="#843c1d" stroke-width="2.4"/>'+
    '<path d="M4 43Q19 37 43 36" stroke="#254e28" stroke-width="2.5"/>'+
    '<path fill="#4d7831" d="M10 40Q3 42 2 34Q9 34 10 40M36 36Q36 29 45 29Q44 35 36 36"/>'+
    '<path fill="'+ink+'" d="M13 12L2 16L14 18Z"/>'+
    '<path fill="#1a542e" d="M10 16C9 6 17 3 24 6Q29 8 35 3Q33 11 27 12C28 17 36 21 36 32Q24 39 14 32C8 28 8 21 10 16"/>'+
    '<path fill="#faf2d5" d="M11 17Q17 17 23 11Q21 18 25 19Q18 26 24 33Q9 33 11 17"/>'+
    '<path fill="#619047" d="M11 11Q15 4 24 8Q27 9 31 7Q27 11 22 10Q15 8 11 11"/>'+
    '<circle cx="15.8" cy="13.1" r="3" fill="#fff7d6"/><circle cx="15.5" cy="13" r="2" fill="#15191b"/><circle cx="15" cy="12.4" r=".64" fill="white"/>'+
    '<circle cx="18" cy="20" r="3.8" fill="'+red+'"/>'+
    '<path fill="#103e2a" stroke="'+ivory+'" stroke-width="1.3" d="M23 20C29 13 36 22 37 30L40 38Q21 32 23 20Z"/>'+
    '<path fill="#5d8e42" d="M25 21Q31 16 35 28Q29 27 25 21"/>'+
    '<path d="M25 25L34 31M29 28L33 28M28 38L34 49" stroke="#efe29d" stroke-width="1.1"/></g>';
  const sticksAt=[
    [],[],[[24,17],[24,43]],[[24,17],...pair(13,43)],
    [...pair(16,17),...pair(16,43)],
    [...pair(13,17),[24,30],...pair(13,43)],
    [17,43].flatMap(y=>[[14,y],[24,y],[34,y]]),
    [[24,13],...triple(31),...triple(49)],
    [[13,16],[19,17,38],[29,17,-38],[35,16],[13,44],[19,43,-38],[29,43,38],[35,44]],
    [13,30,47].flatMap(y=>[[13,y],[24,y],[35,y]])
  ];
  function sticks(n){
    if(n===1)return bird;
    const [w,h]=n===8?[6.2,22]:n===7||n===9?[6.5,15.2]:[7.8,22.7];
    return sticksAt[n].map(([x,y,rot=0],i)=>{
      const color=n===5&&i===2||n===7&&i===0||n===9&&i%3===1?red:jade;
      // The eight is a single paired W/M silhouette with straight outer edges.
      if(n===8){
        const d=rot?20:h;
        return '<g class="bamboo" transform="translate('+x+' '+y+') rotate('+rot+')" stroke-linecap="round">'+
          '<path d="M0-'+(d-w)/2+'V'+(d-w)/2+'" stroke="'+jade+'" stroke-width="'+w+'"/>'+
          '<path d="M0-'+(d-w)/2+'V'+(d-w)/2+'" stroke="#eee9bf" stroke-opacity=".62" stroke-width="1.15"/></g>';
      }
      return '<g class="bamboo" transform="translate('+x+' '+y+') scale('+w/8+' '+h/24+')" fill="'+color+'">'+
        '<path d="M0-12C4-12 5-8 3.2-4Q4.8 0 3.2 4C5 8 4 12 0 12S-5 8-3.2 4Q-4.8 0-3.2-4C-5-8-4-12 0-12Z"/>'+
        '<path d="M-.8-9V9" stroke="'+ivory+'" stroke-opacity=".74" stroke-width="1.2" stroke-linecap="round"/></g>';
    }).join('');
  }
  function glyph(t){
    const n=t%9+1;
    if(t===27)return '<path fill="'+red+'" fill-rule="evenodd" transform="translate(-17.8 -17.9) scale(.127)" d="M302 260Q297 240 300 215L300 204Q300 184 319 185Q346 196 352 213Q355 219 352 226Q347 236 346 265Q362 262 384 259Q394 258 399 254Q408 248 421 256L449 275Q470 289 453 304Q415 343 388 361Q398 370 396 382Q396 391 384 390Q367 389 343 393C337 471 334 525 322 564Q317 576 315 563C308 515 303 445 307 403Q272 414 256 395L254 418Q253 429 242 421C219 406 207 378 207 342Q207 323 201 316Q198 306 199 297Q216 302 232 336Q241 304 298 281L307 278Q312 273 313 217Q313 207 309 214L302 260ZM310 313Q296 321 280 325Q263 328 259 336Q248 361 252 378Q275 365 308 358ZM346 293L345 345Q373 330 397 288Q404 272 390 277Z"/>';
    if(t>=18)return sticks(n);
    if(t>=9)return circles(n);
    return '<g font-weight="900" text-anchor="middle" font-family="KaiTi,STKaiti,Kaiti SC,serif"><text x="24" y="25" font-size="29" fill="'+ink+'" stroke="'+ink+'" stroke-width=".75">'+numbers[t]+'</text><text x="24" y="54" font-size="30" fill="'+red+'" stroke="'+red+'" stroke-width=".6">萬</text></g>';
  }
  const images=Array.from({length:28},(_,t)=>'<svg viewBox="0 0 48 60" aria-hidden="true"><g stroke="none" fill="none">'+glyph(t)+'</g></svg>');
  // Local engines number their suits, winds and flowers differently. Use the
  // engine's display name as the key. Sichuan's red dragon stays at index 27.
  const faces=new Map([['中',images[27]],['红中',images[27]]]);
  for(let i=0;i<27;i++){
    const suit='万筒条'[Math.floor(i/9)];
    for(const rank of [numbers[i%9],i%9+1]){
      faces.set(rank+suit,images[i]);
      if(suit==='条')faces.set(rank+'索',images[i]);
    }
  }
  const art=body=>'<svg viewBox="0 0 48 60" aria-hidden="true">'+body+'</svg>';
  const letter=(text,color,size=41,y=44)=>'<text x="24" y="'+y+'" text-anchor="middle" font-family="KaiTi,STKaiti,Kaiti SC,serif" font-weight="900" font-size="'+size+'" fill="'+color+'" stroke="'+color+'" stroke-width=".7">'+text+'</text>';
  for(const wind of '东南西北风'){
    const face=art(letter(({东:'東',风:'風'})[wind]||wind,ink));
    faces.set(wind,face);
    if(wind!=='风')faces.set(wind+'风',face);
  }
  faces.set('发',art(letter('發',jade)));
  faces.set('白',art('<path fill="none" stroke="#20457b" stroke-width="4" d="M7 7H41V53H7Z"/><path fill="none" stroke="#20457b" stroke-width="1.6" d="M12 12H36V48H12Z"/>'));
  faces.set('发财',faces.get('发'));
  faces.set('白板',faces.get('白'));
  // 与幺鸡共用墨绿、朱红与象牙白，细线留白表现刻痕。
  const bloom=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')" fill="'+red+'">'+
    Array.from({length:5},(_,i)=>'<path transform="rotate('+i*72+')" d="M0-.5Q-7-4-3-8Q-1-9 0-7Q1-9 3-8Q7-4 0-.5Z" stroke="'+ivory+'" stroke-width=".55"/>').join('')+
    '<circle r="2" fill="'+ivory+'"/><circle r="1" fill="'+red+'"/></g>';
  const seasons=[
    // 春桃
    '<path fill="#15472b" d="M4 55Q14 44 20 38L24 34L25 20L27 31Q34 23 38 5Q39 14 37 20Q43 17 45 13Q44 21 35 24Q31 31 25 37Q31 39 43 33Q36 41 22 41L13 52L11 58Z"/>'+
    '<path fill="#4d7831" d="M26 24Q18 19 21 6Q31 13 26 24M32 40Q43 39 45 47Q36 48 32 40M19 46Q30 44 33 55Q22 55 19 46M10 42Q2 39 3 29Q11 31 10 42"/>'+
    '<path fill="none" stroke="'+ivory+'" d="M23 14L26 23M20 46L29 52M32 40L41 45"/>'+
    bloom(33,17,1.04)+bloom(15,28,.86)+bloom(25,37,1.12)+
    '<path fill="'+red+'" d="M35 31Q37 23 44 25Q43 33 35 31M12 46Q4 45 4 41Q10 39 12 46"/>',
    // 夏荷
    '<path stroke="#15472b" fill="none" stroke-width="2" d="M27 29Q25 41 30 56M10 45Q11 39 8 29"/>'+
    '<path fill="'+red+'" d="M8 35Q2 30 8 21Q13 28 8 35"/><path fill="#15472b" d="M10 36Q4 35 3 30L9 33L13 28Q13 34 10 36"/>'+
    '<path fill="#1a542e" d="M3 46Q10 34 22 37Q28 39 33 37Q42 35 46 44Q41 54 24 52L21 43L19 53Q7 54 3 46"/>'+
    '<path fill="#4d7831" d="M3 46Q9 38 16 41Q27 46 36 40Q43 36 46 44Q43 46 37 45Q22 50 10 46Q6 45 3 46"/>'+
    '<g fill="'+red+'" stroke="'+ivory+'" stroke-linejoin="round" stroke-width="1.2"><path d="M28 34Q20 32 17 13Q24 16 26 19L29 3Q37 11 33 22Q36 15 42 14Q39 26 28 34Z"/>'+
    '<path d="M28 34Q19 25 29 9Q37 24 28 34Z"/><path d="M28 34Q15 33 12 20Q24 22 28 34Q32 20 46 19Q41 32 28 34Z"/></g>'+
    '<path d="M9 46L21 44L40 45M21 44L13 50M21 44L30 50" fill="none" stroke="'+ivory+'" stroke-width=".9"/>',
    // 秋枫
    '<path fill="#4d7831" d="M6 54Q18 42 18 28L16 21L23 24L27 12L30 16L41 4L39 19L45 19L36 30L41 31Q32 39 21 38Q14 45 6 54Z"/>'+
    '<path d="M21 35L37 12M30 24L29 18M28 27L38 23" fill="none" stroke="'+ivory+'" stroke-width="1.2"/>'+
    '<path fill="'+red+'" stroke="'+ivory+'" stroke-linejoin="round" d="M13 43Q9 41 4 36L8 35Q3 29 4 22Q9 23 15 30L17 24L22 30L24 23L27 25L37 19L34 30L38 29L31 36L38 37L36 40L45 44L34 47L35 50L23 47L28 56L14 46Z"/>'+
    '<path fill="none" stroke="'+ivory+'" stroke-width="1.1" d="M14 44Q23 37 32 25M15 43L9 29M15 44L36 44M15 43L18 32"/>'+
    '<path fill="#15472b" d="M4 55Q13 44 21 39L8 57Z"/>',
    // 冬雪
    '<circle cx="34" cy="13" r="5.8" fill="'+red+'"/>'+
    '<path d="M3 44L14 23L20 29L27 15L37 29L41 23L46 33V39Q33 39 28 43L14 46Z" fill="#4d7831"/>'+
    '<path d="M19 35L27 19L35 31L30 26L30 31L26 25L23 32L22 29ZM36 32L41 26L45 32L41 29L40 33L38 30Z" fill="'+ivory+'"/>'+
    '<path fill="#15472b" d="M2 49Q17 42 34 42Q19 45 16 51Q31 49 43 55Q10 51 4 56ZM27 39Q34 34 46 35L45 39Q35 37 27 39"/>'+
    '<g fill="#1a542e"><path d="M10 49L11 41Q6 44 1 43Q10 35 11 31L4 33Q12 25 14 15Q16 23 23 30L17 29Q20 34 26 38Q21 39 15 37L15 48Z"/><path d="M34 47V39L29 40L34 33L32 33L37 24L41 32L39 32L45 39L38 38V47Z"/></g>'+
    '<path fill="'+ivory+'" d="M6 32L14 20L21 28L14 24L12 29L11 27ZM3 42Q8 38 14 31L23 37L14 35L9 39L10 36ZM31 39L37 31L42 37L37 35Z"/>'+
    '<g fill="#15472b"><circle cx="22" cy="10" r="1.5"/><circle cx="44" cy="18" r="1.45"/></g>'
  ];
  const illustrated=(name,color,drawing)=>art('<g transform="translate(-15 -1)">'+letter(name,color,16,18)+'</g>'+drawing);
  [...'春夏秋冬'].forEach((name,i)=>faces.set(name,illustrated(name,red,seasons[i])));
  const gentlemen=[
    // 梅
    '<path fill="#15472b" d="M2 53Q5 46 14 39L22 36L19 26L24 32L31 12L32 5L35 3L33 17L43 11L43 14L32 21L27 33L41 28L44 30L29 36L25 40L39 45L41 48L21 41Q14 43 9 56Z"/>'+
    '<path d="M15 41L9 30L8 23M17 40L12 31L19 23M33 33L39 23" fill="none" stroke="#1a542e" stroke-width="1.5"/>'+
    Array.from([[31,13,1.05],[11,30,.93],[34,32,1.14],[22,43,.75]],([x,y,k])=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+
      Array.from({length:5},(_,j)=>'<circle transform="rotate('+j*72+')" cy="-5.4" r="4.3" stroke="'+ivory+'" stroke-width=".65" fill="'+red+'"/>').join('')+
      '<circle r="2.1" fill="'+ivory+'"/><circle r="1.15" fill="'+jade+'"/></g>').join('')+
    '<path fill="'+red+'" d="M39 24Q37 17 44 17Q47 23 39 24M19 27Q14 22 21 20Q25 24 19 27M34 43Q41 39 42 44Q40 50 34 43"/>',
    // 兰
    '<path fill="#15472b" d="M17 56Q1 49 5 24Q8 43 22 52C14 29 13 23 14 21C19 38 24 47 23 54Q30 23 46 27Q36 28 26 56Z"/>'+
    '<path fill="#4d7831" d="M12 54Q23 29 29 7Q23 45 16 56ZM20 54Q39 23 45 42Q36 33 24 57Z"/>'+
    '<path fill="none" stroke="#15472b" stroke-width="1.8" d="M22 56Q29 44 28 35L35 15"/>'+
    '<g fill="'+red+'" stroke="'+ivory+'" stroke-width=".65"><path d="M34 16Q22 16 21 7Q29 6 34 16Q26 2 37 3Q41 6 34 16Q44 4 46 12Q44 19 34 16Z"/>'+
    '<path d="M34 14Q24 12 22 22Q28 24 34 17Q34 27 42 24Q43 18 34 14Z"/>'+
    '<path d="M22 33Q15 24 21 23Q26 23 23 32Q27 24 32 27Q33 33 24 33Q30 39 24 40Q20 40 22 34Q12 38 12 31Q14 27 22 33Z"/></g>'+
    '<circle fill="'+jade+'" cx="34" cy="16" r="1.9"/><circle fill="'+ivory+'" cx="22" cy="33" r="1.5"/>',
    // 竹
    '<path fill="#1a542e" d="M10 56L15 41L21 43L16 57ZM16 39L21 24L26 26L21 41ZM22 22L28 6L32 7L27 24Z"/>'+
    '<path stroke="#15472b" stroke-width="1.4" fill="none" d="M20 42Q26 33 44 32M23 25L42 13M15 43L8 26"/>'+
    '<path fill="#4d7831" d="M31 21Q28 9 44 4Q40 13 31 21M14 40Q1 36 4 20Q13 27 14 40M28 35Q27 22 38 19Q36 30 28 35M24 39Q38 37 44 50Q30 47 24 39"/>'+
    '<path fill="#15472b" d="M32 19Q42 17 46 26Q37 25 32 19M13 34Q9 24 16 19Q19 27 13 34M32 34Q43 30 46 39Q39 38 32 34M23 40Q34 48 29 57Q20 51 23 40"/>',
    // 菊
    '<path stroke="#16472a" stroke-width="2.5" fill="none" d="M13 56Q25 40 30 19M20 45L10 34M20 47L37 43"/>'+
    '<path fill="#1a542e" d="M19 43Q7 46 4 38L8 38Q2 34 3 28L7 30L6 23Q15 25 15 34L18 32L19 43M20 47Q26 36 32 38L31 41L44 36L42 44L46 43Q40 51 33 49L35 53Q26 53 20 47"/>'+
    '<path stroke="'+ivory+'" d="M19 43L9 32M20 47L36 44" fill="none"/>'+
    '<g transform="translate(30 20)" fill="'+red+'" stroke="'+ivory+'" stroke-width=".7">'+
    Array.from({length:13},(_,j)=>'<path transform="rotate('+j*360/13+')" d="M0 0C-8-14-3-18 1-16Q5-15 1-9Q1-12-1-12Q-2-8 0 0"/>').join('')+
    '<circle r="6"/><circle r="3" fill="'+ivory+'"/><circle r="2"/></g>'
  ];
  [...'梅兰竹菊'].forEach((name,i)=>faces.set(name,illustrated(name,'#20457b',gentlemen[i])));
  const tile=(t,extra='')=>'<span class="tile '+extra+'" data-face="'+t+'" role="img" aria-label="'+R.name(t)+'" title="'+R.name(t)+'">'+images[t]+'</span>';
  const back='<span class="tile back"></span>';
  const avatar=i=>globalThis.ArcadePortraits?.html(i)??'<span class="avatar" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*50+'%"></span>';
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const face=name=>faces.get(name)??esc(name);
  return {tile,back,avatar,esc,face};
})();
