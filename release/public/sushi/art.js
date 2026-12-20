'use strict';
(function (root) {
  const svg = (s, view = '0 0 120 100', weight = 4) =>
    `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="${view}" stroke="#442d32" stroke-width="${weight}" stroke-linejoin="round" stroke-linecap="round" fill="none">${s}</svg>`;
  const rice = `<path fill="#f5d9aa" d="M15 57Q8 39 25 35Q26 23 44 28Q55 14 69 24Q85 17 94 32Q111 32 106 50Q116 66 103 75Q105 89 83 87Q69 95 58 89Q44 97 31 87Q6 88 15 70Q7 64 15 57Z"/>
    <path fill="#fffff7" stroke="none" d="M17 58Q10 39 28 37Q28 27 45 30Q55 18 69 27Q85 20 93 35Q109 33 103 52Q110 73 88 73Q71 87 54 78Q31 87 17 73Z"/>
    <path stroke="#e7be97" d="M26 57l5 2m11 -14 3 -3m21 10 5 1m-22 15 4 -2m33 -20 3 3m-9 19 6 1"/> `;
  const fish = `<path d="M5 47Q12 9 39 11Q102 3 115 44Q117 58 99 52Q56 45 15 56Q2 58 5 47" fill="#ff7451"/>
    <path d="M33 16Q30 34 12 51M51 13Q50 32 32 47M68 15Q65 30 55 45M84 18Q84 35 96 49" stroke="#ffdab1" stroke-width="5"/>
    <path stroke="ivory" d="M24 25l16 -4m8 -1h3"/>`;
  const egg = `<path d="M6 30 21 11H102L114 28V50Q62 45 6 54Z" fill="#f39b30"/><path d="M6 30 21 11H102L114 28Z" fill="#ffe273"/>
    <path d="M22 21h34M64 21h4" stroke="#fffac4"/><path d="M15 42l8 -1m67 -3h14" stroke="#ffcc55"/>`;
  const weed = `<path d="M13 22H107V80H13Z" fill="#204853"/><path d="M20 38l11 -10m-9 32 32 -32m-21 45 16 -16m28 2 21 -21m-9 32 10 -10" stroke="#45706b" stroke-width="6"/>`;
  const roe = [[31,26],[50,19],[70,20],[89,26],[25,42],[46,38],[66,39],[89,45],[54,53],[75,55]].map(([x,y]) =>
    `<circle cx="${x}" cy="${y}" r="11" stroke-width="3" fill="#fc6530"/><circle cx="${x-3}" cy="${y-4}" r="3.5" fill="#fff3bc" stroke="none"/>`).join('');
  const shift = (s, y, x = 0, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})">${s}</g>`;
  const ingredients = [rice, shift(fish, 17), shift(egg, 17), weed, shift(roe, 13)];
  const band = '<path d="M48 11H71L75 90H45Z" fill="#23464c"/><path d="M54 22v26m0 6v5" stroke="#628180"/>';
  const boat = '<path d="M10 40V69C10 99 110 99 110 69V40C110 71 10 71 10 40Z" fill="#24464b"/><path stroke="#53817e" d="M21 60v9m8 -6v11"/>';
  const maki = (fill, topping) => `<path d="M10 38V64C10 101 110 101 110 64V38" fill="#24464b"/>
    <ellipse cx="60" cy="37" rx="50" ry="31" fill="#fff4d6"/>
    <ellipse cx="60" cy="37" rx="31" ry="21" fill="${fill}"/>${topping}
    <path d="M20 64v5m9 -1v10m57 -5v6" stroke="#588580"/>`;
  const petals = Array.from({ length: 5 }, (_, i) => `<path transform="rotate(${72*i} 60 34)" stroke-width="2.6"
    d="M60 36Q37 21 53 9Q65 3 71 12Q77 23 60 36" fill="#ff9789"/>`).join('');
  const dishes = [
    rice + fish, rice + egg, rice + shift(band, 14, 9, .84), rice + egg + band,
    rice + roe + boat, rice + shift(fish, 15) + shift(fish, -3),
    rice + shift(fish, 14) + shift(roe, -2, 16, .67),
    rice + egg + shift(roe, -2, 15, .72) + boat,
    '<path d="M11 39V66C11 99 109 99 109 66V39Z" fill="#23464c"/><ellipse cx="60" cy="38" rx="49" ry="31" fill="ivory"/><ellipse cx="60" cy="38" rx="26" ry="17" fill="#ff7658"/><path fill="#ffda54" d="M62 21Q35 41 62 55Q95 37 62 21Z"/><path d="M24 67v5m9 -3v8" stroke="#57807b"/>',
    rice + shift(egg, 19) + fish + '<g fill="#ffdfab" stroke-width="2"><circle cx="57" cy="36" r="9"/><circle cx="43" cy="25" r="5"/><circle cx="56" cy="19" r="5"/><circle cx="70" cy="22" r="5"/></g>'
  ];
  dishes.push(
    maki('#f99040', shift(roe, 14, 23, .61)),
    rice + shift(egg, 11) + fish + shift(petals + '<circle cx="60" cy="34" r="7" fill="#ffdc4c" stroke-width="2"/>', 2, 13, .78),
    maki('#ff7451', '<path stroke="#ffe9ad" stroke-width="6" d="M38 46Q43 28 55 26Q49 35 55 45Q71 20 82 37"/>'),
    rice + shift(fish, 2, 9, .83) + shift(roe, 5, 18, .7) + boat +
      '<path fill="#ff9a48" stroke="none" d="M60 60l4 8 9 -1 -5 7 8 2 -15 5 -1 5 -1 -5 -15 -5 8 -2 -5 -7 9 1Z"/>'
  );
  const colors = [
    ['#fffcdf','#ed913c'], ['#ffcf7e','#d77336'], ['#a9c4c2','#456273'],
    ['#fff1dd','#313f4a'], ['#ffe3cc','#bd7d57'], ['#fff6e3','#ffb4ad'], ['#b59489','#744641']
  ];
  function cat(i, mood = 'idle') {
    const [fur, spot] = colors[i];
    const eyes = mood === 'happy' ? 'M50 75q9 -17 18 0m43 0q10 -17 19 0' :
      mood === 'sad' ? 'M53 64l15 11 -15 5m74 -16 -15 11 15 5' :
      'M58 67v9m64 -9v9';
    const hat = [
      '<path fill="#f66452" d="M65 11Q86 -3 96 12Q111 1 116 15L114 30Q95 26 91 19Q75 29 65 26Z"/>',
      '<path d="M68 11Q90 -1 107 12L117 31H62Z" fill="#ffdf74"/><path d="M56 31H123" stroke-width="8"/>',
      '<path d="M89 28Q80 4 56 7Q59 27 89 28Q122 28 119 5Q99 6 89 28" fill="#91c653"/>',
      '<g stroke-width="4"><circle cx="59" cy="72" r="20"/><circle cx="121" cy="72" r="20"/><path d="M80 70q10 -6 20 0"/></g>',
      '<path d="M71 24Q78 5 122 7L124 30Z" fill="#ee6151"/><path d="M102 29L144 34" stroke-width="7"/>',
      '<g fill="#ffc04c"><path d="M118 21Q111 0 131 8Q146 1 144 18Q160 30 139 35Q119 44 118 21"/><circle cx="131" cy="21" r="5" fill="ivory"/></g>',
      '<path fill="#97d4cf" d="M19 52Q92 28 161 51L161 36Q91 14 19 36Z"/><circle fill="#ff6341" cx="90" cy="34" r="10"/>'
    ][i];
    return svg(`<path fill="${fur}" d="M21 56Q12 -22 59 27Q90 18 121 27Q169 -23 159 57Q196 119 90 119Q-18 119 21 56Z"/>
      <path d="M33 37Q30 16 46 33M133 33Q151 17 147 37" stroke="#ff9086" stroke-width="7"/>
      <path d="M53 32Q63 28 83 27Q77 50 60 48Z M93 27L109 27Q110 46 100 45Z" stroke="none" fill="${spot}"/>
      <ellipse cx="90" cy="91" rx="36" ry="25" fill="#fff7df" stroke="none"/>
      <g stroke="#ff9e8a" stroke-width="11"><path d="M36 87h10m89 0h10"/></g>
      <path d="${eyes}" stroke-width="${mood === 'idle' ? 10 : 6}"/>${hat}
      <path d="M87 78h6l-3 3Z" fill="#613c33"/>
      <path d="${mood === 'sad' ? 'M77 94Q90 84 103 94' : 'M74 87q6 10 16 -1q10 10 16 1'}"/>
      <path d="M5 76l19 6M6 96l18 -3m132 -11 19 -6m-19 17 18 3"/>
      <g fill="${fur}"><path d="M26 123Q24 98 43 98Q63 98 61 123Z"/><path d="M118 123Q118 98 136 98Q154 98 154 123Z"/></g>`, '0 0 180 126', 5);
  }
  const symbols = {
    drum:'<ellipse cx="12" cy="12" rx="10" ry="4"/><path d="M2 12v6c0 5 20 5 20 0v-6m-16 3 4 6 4 -5 4 4M4 2l6 9m9 -9 -4 9"/>',
    crown:'<path d="M3 7l5 4 4-8 4 8 5-4-2 13H5Z" fill="#ffc13d" stroke="#602e22" stroke-width="1.5"/><path d="M6 17H18" stroke="#fff492"/><g fill="#ff784b" stroke="#602e22" stroke-width="1.2"><circle cx="3" cy="7" r="2"/><circle cx="21" cy="7" r="2"/><circle cx="12" cy="3" r="2"/><path d="m12 9 2 3-2 3-2-3Z"/></g>',
    back:'<path d="M19 12H4m7 -7 -7 7 7 7"/>',
    sound:'<path d="M3 9h4l5 -5v16l-5 -5H3ZM16 9q3 3 0 6m3 -9q6 6 0 12"/>',
    mute:'<path d="M3 9h4l5 -5v16l-5 -5H3ZM16 9l6 6m0 -6 -6 6"/>',
    rules:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.1"/>',
    pause:'<path d="M8 5v14m8 -14v14" stroke-width="4"/>',
    next:'<path d="M9 5l7 7 -7 7" stroke-width="3"/>',
    undo:'<path d="M3 9h11q7 0 7 5t-7 5H9M8 4 3 9l5 5"/>',
    close:'<path d="M5 5l14 14M5 19 19 5"/>',
    paw:'<g stroke="none" fill="currentColor"><path d="M5 16Q12 3 19 16Q23 24 12 21Q1 24 5 16"/><ellipse cx="4" cy="9" rx="3" ry="3.6"/><ellipse cx="12" cy="5" rx="3" ry="4"/><ellipse cx="20" cy="9" rx="3" ry="3.6"/></g>',
    coin:'<circle fill="#ffcd51" cx="12" cy="12" r="10.6" stroke="#964621"/><path d="M5 12Q9 5 15 11L19 8V16L15 13Q9 19 5 12" fill="#c06429" stroke="none"/><path stroke="#fff9b3" d="M6 6l2 -1"/>',
    sun:'<circle fill="#fff7ab" cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2 -2M18 6l2 -2"/>',
    shop:'<path d="M4 10v11h16V10M9 20v-6h6v6"/><path d="M2 9l3 -6h14l3 6q-2 5 -5 1q-3 4 -5 0q-2 4 -5 0q-4 4 -5 -1Z" fill="#ffcd6c"/>'
  };
  function icon(key) {
    return svg(symbols[key], '0 0 24 24', 2).replace('#442d32', 'currentColor');
  }
  const art = { food: i => svg(ingredients[i]), dish: i => svg(dishes[i]), cat, icon };
  if (typeof module !== 'undefined' && module.exports) module.exports = art;
  else root.SushiArt = art;
})(globalThis);
