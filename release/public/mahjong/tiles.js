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
    if(t===27)return '<path fill="'+red+'" fill-rule="evenodd" d="M23 6L18 11L22 12L22 18L9 20L12 29L14 31L22 30Q22 51 24 54Q26 52 26 30L35 29L37 25L40 24L34 16L26 18L26 12L30 11ZM15 22L22 21V27L16 28ZM26 21L33 20L32 26L26 27Z"/>';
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
  for(const flower of '春夏秋冬梅兰竹菊'){
    const color='春夏秋冬'.includes(flower)?red:'#20457b';
    faces.set(flower,art(letter(flower,color,34,34)+
      '<path fill="'+jade+'" d="M25 54Q8 54 5 40Q17 40 25 54M23 54Q32 39 43 40Q40 53 23 54"/>'+
      '<g transform="translate(24 44)" fill="'+color+'">'+Array.from({length:5},(_,i)=>'<ellipse transform="rotate('+i*72+')" cy="-5" rx="3.2" ry="5"/>').join('')+'<circle r="2.4" fill="#f7b924"/></g>'));
  }
  const tile=(t,extra='')=>'<span class="tile '+extra+'" data-face="'+t+'" role="img" aria-label="'+R.name(t)+'" title="'+R.name(t)+'">'+images[t]+'</span>';
  const back='<span class="tile back"></span>';
  const avatar=i=>globalThis.ArcadePortraits?.html(i)??'<span class="avatar" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*50+'%"></span>';
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const face=name=>faces.get(name)??esc(name);
  return {tile,back,avatar,esc,face};
})();
