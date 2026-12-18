'use strict';
window.MJTiles=(()=>{
  const R=window.Mahjong;
  const green='#0c7358',blue='#235491',red='#c83528';
  const spots=[
    [],[[24,30]],[[24,17],[24,43]],[[11,13],[24,30],[37,47]],
    [[13,17],[35,17],[13,43],[35,43]],
    [[11,12],[37,12],[24,30],[11,48],[37,48]],
    [[13,11],[35,11],[13,30],[35,30],[13,49],[35,49]],
    [[9,9],[24,16],[39,23],[13,36],[35,36],[13,51],[35,51]],
    [10,24,38,52].flatMap(y=>[[14,y],[34,y]]),
    [11,30,49].flatMap(y=>[[9,y],[24,y],[39,y]])
  ];
  function circles(n){
    if(n===1)return '<g transform="translate(24 30)"><circle r="19" fill="#07564b"/><circle r="15" stroke="#eff3ca" stroke-width="2" fill="'+blue+'"/>'+
      Array.from({length:8},(_,i)=>'<ellipse transform="rotate('+i*45+')" cy="-10" rx="2.3" ry="4" fill="#9fe2c4"/>').join('')+
      '<circle r="6" fill="'+red+'" stroke="ivory" stroke-width="2"/></g>';
    const radius=n<=2?11:n<=6?8.7:n===9?6.5:6.8;
    return spots[n].map(([x,y],i)=>{
      const color=n===2?green:n===3?[blue,red,green][i]:n===4?blue:n===5?i===2?red:green:n===6?i<2?green:red:
        n===7?i<3?green:red:n===8?blue:i<3?blue:i<6?red:green;
      return '<g transform="translate('+x+' '+y+')"><circle r="'+radius+'" fill="'+color+'"/><circle r="'+radius*.57+'" fill="none" stroke="#fffde9" stroke-width="1.7"/></g>';
    }).join('');
  }
  function sticks(n){
    if(n===1)return '<path d="M21 35L5 56L19 50L31 34" fill="'+red+'"/><path d="M33 15C47 20 38 38 18 42L9 53L13 38Q15 29 25 20L23 11Q24-1 37 6L44 11Z" fill="'+green+'"/><path d="M23 11Q27-3 38 6L44 11L32 13L32 18Z" fill="'+red+'"/><circle cx="31" cy="8" r="2.2" fill="#191d36"/><path d="M26 21Q38 32 13 39Z" fill="'+blue+'" stroke="#fff6c5" stroke-width="1.6"/><path d="M29 37L31 50M36 34L39 48M25 51L43 48" fill="none" stroke="#925326" stroke-width="3"/>';
    // Keep short, distinct pairs on the six even when a river tile is 16 px wide.
    // The outer caps are inside each rod, leaving clear bands of ivory between rows.
    const rows={
      2:[[24,15],[24,45]],3:[[24,15],[12,45],[36,45]],
      4:[[12,15],[36,15],[12,45],[36,45]],
      5:[[11,13],[37,13],[24,30],[11,47],[37,47]],
      6:[[13,9],[35,9],[13,30],[35,30],[13,51],[35,51]],
      7:[[24,9],[9,30],[24,30],[39,30],[9,51],[24,51],[39,51]],
      8:[[8,16,19],[18,16,-19],[30,16,19],[40,16,-19],[8,44,-19],[18,44,19],[30,44,-19],[40,44,19]],
      9:[9,30,51].flatMap(y=>[[9,y],[24,y],[39,y]])
    };
    return rows[n].map(([x,y,rot=0],i)=>{
      const color=n===5&&i===2||n===7&&i===0||n===9&&i%3===1?red:
        n===6&&(i===2||i===3)?'#176378':n===8?blue:green;
      const h=n<5?10.7:n===5||n===8?8.3:6.5;
      const w=n===6?8.4:n<5?8:n===8?5.3:6.2;
      const cap=w/2+1;
      return '<g class="bamboo" transform="translate('+x+' '+y+') rotate('+rot+')" fill="'+color+'">'+
        '<rect x="'+(-w/2)+'" y="'+(-h)+'" width="'+w+'" height="'+(2*h)+'" rx="1.6"/>'+
        '<path d="M-'+cap+' '+(-h+1)+'H'+cap+' M-'+cap+' 0H'+cap+' M-'+cap+' '+(h-1)+'H'+cap+'" stroke="'+color+'" stroke-linecap="round" stroke-width="2.4"/>'+
        '<path d="M-1.5 '+(-h+2.4)+'V-1.2 M-1.5 1.2V'+(h-2.4)+'" stroke="#e7ffdb" stroke-opacity=".78" stroke-width="1.55"/></g>';
    }).join('');
  }
  function glyph(t){
    const n=t%9+1;
    if(t===27)return '<path d="M24 5V55M7 40V17H41V40M7 37H41" stroke="'+red+'" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    if(t>=18)return sticks(n);
    if(t>=9)return circles(n);
    return '<g font-weight="900" text-anchor="middle" font-family="KaiTi,STKaiti,Microsoft YaHei,sans-serif"><text x="24" y="26" font-size="30" fill="#10253b" stroke="#10253b" stroke-width="1">'+R.name(t)[0]+'</text><text x="24" y="55" font-size="29" fill="'+red+'" stroke="'+red+'" stroke-width=".8">萬</text></g>';
  }
  const images=Array.from({length:28},(_,t)=>'<svg viewBox="0 0 48 60" aria-hidden="true">'+glyph(t)+'</svg>');
  const tile=(t,extra='')=>'<span class="tile '+extra+'" data-face="'+t+'" title="'+R.name(t)+'">'+images[t]+'</span>';
  const back='<span class="tile back"></span>';
  const avatar=i=>'<span class="avatar" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*50+'%"></span>';
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  return {tile,back,avatar,esc};
})();
