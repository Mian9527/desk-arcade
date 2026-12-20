'use strict';
(function(root) {
  const paper='#fff9e9', gold='#daa650', red='#b32935', ink='#152e3a', cream='#ffe3a3';
  const paths=[
    'M0-49 C-9-33-43-15-43 9 C-43 35-12 37-4 16 Q-5 34-20 44 H20 Q5 34 4 16 C12 37 43 35 43 9 C43-15 9-33 0-49Z',
    'M0 45 C-11 29-46 9-46-17 C-46-46-13-50 0-27 C13-50 46-46 46-17 C46 9 11 29 0 45Z',
    'M-13-6 A23 23 0 1 1 13-6 A21 21 0 1 1 5 18 Q6 35 20 45H-20 Q-6 35-5 18 A21 21 0 1 1-13-6Z',
    'M0-49 Q14-24 38 0 Q14 24 0 49 Q-14 24-38 0 Q-14-24 0-49Z'
  ];
  const color=i=>i%2?red:ink;
  const pip=(i,x,y,size,fill=color(i),flip=false)=>`<path fill="${fill}" transform="translate(${x} ${y}) scale(${(flip?-1:1)*size/100})" d="${paths[i]}"/>`;
  const star=(x,y,r=4,fill=gold)=>`<path transform="translate(${x} ${y}) scale(${r/10})" fill="${fill}" d="M0-11 Q1-1 9 0 Q1 1 0 11 Q-1 1-9 0 Q-1-1 0-11Z"/>`;
  const repeat=(n,build)=>Array.from({length:n},(_,i)=>build(i)).join('');
  function rose(x,y,r=1) {
    return `<g transform="translate(${x} ${y}) scale(${r})" stroke="${ink}" stroke-width=".75">
      ${repeat(7,i=>`<path transform="rotate(${i*360/7})" fill="${red}" d="M0 0 Q-7-6-3-9 Q0-11 3-9 Q7-6 0 0Z"/>`)}
      <circle r="4" fill="${gold}"/><circle r="2" fill="${cream}"/></g>`;
  }
  const court = (i,r) => {
    const q=r===12, k=r===13;
    const cloth=i%2?'#ae3038':'#136456', accent=i%2?'#166350':'#a22c39';
    const hair=q?'#d48e42':k?'#334554':'#833b2c';
    const portrait=`
      <path fill="${hair}" d="M28 101 Q36 90 34 77 Q32 48 55 45 Q82 43 82 73 L76 102Z"/>
      <path fill="#f4c79a" d="M46 87 L49 66 L68 50 L78 56 L78 66 L83 74 L78 75 L77 80 Q79 88 68 86 L67 103 L45 104Z"/>
      <path fill="#db915f" stroke="none" d="M50 71 Q52 84 68 86 L67 95 Q50 89 50 71"/>
      <path fill="${ink}" d="M65 66 Q70 62 76 65 Q70 64 65 66 M66 68 Q72 70 75 68 Q72 72 66 68"/>
      <path fill="none" d="M71 69 l1 2 M78 78 l-6 1 4 1"/>
      <path fill="${hair}" d="M66 51 Q66 62 55 66 Q51 63 49 69 Q48 73 55 75 Q50 90 42 92 L36 85 Q28 53 54 49Z"/>
      <path fill="none" stroke="${gold}" d="M57 54 Q38 60 40 80 M61 55 Q38 69 45 83"/>
      <path fill="${cloth}" d="M22 133 L24 112 Q26 99 49 94 L64 105 L68 94 L84 101 Q96 106 98 133Z"/>
      <path fill="${accent}" d="M45 89 L64 104 L69 91 L75 96 L65 117 L37 96Z"/>
      <path fill="none" stroke="${gold}" stroke-width="2.5" d="M42 92 L65 111 L72 94 M32 103 L58 133 M70 133 L86 103"/>
      ${repeat(4,j=>star(30+4*j,111+6*j,2,cream))}
      ${k ? `
        <path fill="${hair}" d="M54 68 Q64 82 72 76 Q80 83 80 94 Q80 113 61 119 Q63 110 51 103 Q43 98 48 83Z"/>
        <path stroke="${gold}" fill="none" d="M56 83 Q54 96 66 102 L66 110 M61 85 Q75 91 70 106 M74 85 Q77 92 75 98"/>
        <path fill="${hair}" d="M73 77 Q68 70 57 79 Q61 83 73 77 Q79 84 83 79 Q77 80 76 76Z"/>
        <path fill="${gold}" d="M38 57 L30 35 L46 45 L55 30 L64 43 L81 34 L76 55Z"/>
        <path fill="${accent}" d="M37 51 L77 47 L77 55 L38 59Z"/>
        ${repeat(3,j=>pip(i,46+11*j,54-j,6,cream))}
        <path fill="${paper}" d="M87 111 L85 54 L90 39 L95 54 L93 111Z"/><path d="M90 44 V111"/>
        <path fill="${gold}" d="M80 109 H100 L97 114 L93 112 V132 H87 V112 L82 114Z"/>
      `:q ? `
        <path fill="${hair}" d="M49 65 Q63 85 47 97 Q37 103 53 114 Q39 114 34 107 Q32 114 42 123 Q14 114 29 86 Q35 75 33 67Z"/>
        <path stroke="${cream}" fill="none" d="M40 68 Q47 79 36 94 Q32 101 38 106 M34 81 Q17 110 36 117 M45 70 Q51 78 43 94"/>
        <path fill="${gold}" d="M35 64 L27 48 L42 51 L43 36 L57 45 L68 29 L72 47 L83 42 L78 55 Q59 52 35 64Z"/>
        <path fill="none" stroke="${cream}" stroke-width="2" d="M36 60 Q54 49 77 51"/>
        ${rose(41,60,.91)}${rose(31,67,.6)}${rose(35,77,.47)}
        <circle fill="${paper}" cx="54" cy="74" r="2"/><path fill="${gold}" d="M54 77 Q47 88 54 89 Q61 88 54 77Z"/>
        <path fill="#287358" d="M87 132 Q94 103 90 85 Q92 97 97 94 Q98 103 91 108 Q84 96 79 103 L90 112Z"/>
        ${rose(90,85,1.15)}
        ${repeat(8,j=>`<circle cx="${50+j*3}" cy="${103+8*Math.sin(j*.45)}" r="1.65" fill="${paper}"/>`)}
      `:`
        <path fill="${cloth}" d="M37 61 Q28 61 28 53 Q28 30 63 40 Q78 40 82 55 L50 60Z"/>
        <path fill="${gold}" d="M35 58 Q57 48 84 53 L82 59 Q51 57 36 64Z"/>
        <path fill="${accent}" d="M45 58 Q38 29 73 26 Q60 31 68 34 Q55 36 59 40 Q50 41 45 58Z"/>
        <path fill="none" stroke="${cream}" d="M45 55 Q42 40 66 29"/>
        ${rose(42,57,.65)}
        <path fill="${hair}" d="M37 86 Q42 80 48 87 Q52 97 40 98 Q44 93 37 92 Q30 93 30 87 Q31 76 40 78Z"/>
        <path stroke="${gold}" stroke-width="4" d="M84 133 L91 74"/>
        <path fill="${accent}" d="M90 55 L100 68 L91 80 L83 67Z"/>${pip(i,91,67,12,cream)}
      `}
      ${pip(i,65,124,14,cream)}`;
    return `<rect x="19" y="23" width="82" height="114" rx="38" fill="${ink}"/>
      <circle cx="59" cy="71" r="36" fill="${gold}"/>${repeat(24,j=>`<path d="M59 38 L60 67 L58 67Z" fill="${cream}" transform="rotate(${j*15} 59 71)"/>`)}
      <g stroke="${ink}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round" transform="${q?'':'translate(120) scale(-1 1)'}">${portrait}</g>
      <path fill="${ink}" stroke="${gold}" stroke-width="1.4" d="M20 129 H100 L96 135 H24Z"/>${star(60,132,6)}`;
  };
  function center(i,r) {
    if(r>10)return court(i,r);
    if(r===1)return `<g>${repeat(36,j=>`<path transform="rotate(${j*10} 60 85)" d="M60 39 l1 12 h-2Z" fill="${gold}"/>`)}${pip(i,60,85,68)}${star(60,86,10,cream)}${star(60,86,5,gold)}</g>`;
    const points=[];
    const ys=r<4?[39,131]:r<6?[40,130]:r<9?[39,85,131]:[36,69,101,134];
    for(const y of ys)for(const x of r<4?[60]:[39,81])points.push([x,y]);
    if([3,5,9].includes(r))points.push([60,85]);
    if(r===7||r===8)points.push([60,62]);
    if(r===8)points.push([60,108]);
    if(r===10)points.push([60,52],[60,118]);
    return points.map(([x,y])=>pip(i,x,y,r>8?24:r<4?34:27,color(i),y>85)).join('');
  }
  const corner=(i,r)=>`<text x="14" y="22" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="${r===10?20:24}" fill="${color(i)}">${['','A',2,3,4,5,6,7,8,9,10,'J','Q','K'][r]}</text>${pip(i,14,34,16)}`;
  function back() {
    return `<rect x="4" y="4" width="112" height="162" rx="6" fill="#183e50"/>
      <g fill="none" stroke="${gold}"><rect x="8" y="8" width="104" height="154" rx="4"/>
      <rect x="11" y="11" width="98" height="148" rx="3" stroke-width=".5"/>
      ${repeat(2,j=>`<g transform="rotate(${j*180} 60 85)">
      <path d="M14 33Q34 28 38 14H82Q86 28 106 33 L60 89Z"/>
      <path d="M60 17Q52 37 60 65 Q68 37 60 17 M54 57 Q25 51 32 31 Q53 34 54 57 M66 57 Q95 51 88 31 Q67 34 66 57"/>
      <path d="M15 44L44 85 15 126Z M105 44L76 85 105 126Z"/>
      ${star(23,22,7)}${star(97,22,7)}${star(22,85,6)}${star(98,85,6)}</g>`)}
      <circle cx="60" cy="85" r="32" fill="#134e51"/><circle cx="60" cy="85" r="29"/></g>
      ${repeat(12,j=>`<path transform="rotate(${30*j} 60 85)" fill="${gold}" d="M60 58 Q51 69 60 85 Q69 69 60 58Z"/>`)}
      <circle cx="60" cy="85" r="15" fill="${ink}"/>${pip(0,60,85,23,cream)}`;
  }
  function face(id) {
    const i=Math.floor(id/13),r=id%13+1;
    return `<rect x=".5" y=".5" width="119" height="169" rx="8" fill="${paper}" stroke="#c6b996"/>`+
      (id===52?back():`${center(i,r)}${corner(i,r)}<g transform="rotate(180 60 85)">${corner(i,r)}</g>`);
  }
  const art = {pip,star,rose,repeat,face};
  if(typeof module==='object')module.exports=art;
  else root.KlondikeArt=art;
})(globalThis);
