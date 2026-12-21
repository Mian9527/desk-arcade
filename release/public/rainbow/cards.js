'use strict';
// 仅用公开牌名绘图。同一牌名的两张牌外观完全相同。
(function (root) {
  const R = typeof module !== 'undefined' ? require('./engine.js') : root.Rainbow;
  const colors = ['霞红','琥珀','青岚','靛潮'];
  const tones = ['#cc3347','#c76708','#008474','#3959b9'];
  const names = ['', '回旋','截停','追二','虹牌','虹雨'];
  const effects = ['', '改变方向','跳过下家','下家摸两张并跳过','指定颜色','指定颜色，下家摸四张并跳过'];
  const symbols = ['','↻','⊘','+2','✦','+4'];
  const label = c => (R.wild(c) ? '' : colors[R.suit(c)]) + (names[R.kind(c)] || R.num(c));
  const describe = c => [label(c),effects[R.kind(c)],R.value(c)+' 分'].filter(Boolean).join('，');
  const shapes = ['<circle r="7"/>','<path d="M0-8 8 6H-8Z"/>','<rect x="-7" y="-7" width="14" height="14" rx="3"/>','<path d="M0-9 8 0 0 9-8 0Z"/>'];
  const star = '<path d="M0-35 Q4-5 33 0 Q4 5 0 35 Q-4 5-33 0 Q-4-5 0-35Z"/>';
  const rays = Array.from({length:32},(_,i)=>'<path transform="rotate('+i*11.25+')" d="M-1-34 0-39 1-34Z"/>').join('');
  const frame = '<rect x="1" y="1" width="118" height="168" rx="12" fill="#fff8e5" stroke="#d9ba83" stroke-width="2"/>';
  const prism = tones.map((tone,i)=>'<path fill="'+tone+'" transform="rotate('+i*90+')" d="M0 0V-39A39 39 0 0 1 39 0Z"/>').join('');
  const back = '<svg aria-hidden="true" viewBox="0 0 120 170">'+frame+
    '<rect x="5" y="5" width="110" height="160" rx="9" fill="#28205b"/><g stroke="#edc776" fill="none">'+
    '<rect x="10" y="10" width="100" height="150" rx="6"/><path d="M60 12 108 85 60 158 12 85Z M12 13 108 157 M108 13 12 157" opacity=".6"/>'+
    '<g transform="translate(60 85)"><circle r="37" fill="#413180"/><circle r="30"/><g fill="#ffdc92">'+rays+star+'</g></g></g></svg>';
  function face(c) {
    const k=R.kind(c), wild=R.wild(c), tone=wild?'#392d73':tones[R.suit(c)];
    const corner='<g class="corner" fill="'+tone+'" text-anchor="middle">'+
      '<text x="21" y="29" font-size="'+(k===3||k===5?20:25)+'">'+(symbols[k]||R.num(c))+'</text>'+
      '<g transform="translate(21 41)">'+(wild?'<g transform="scale(.22)">'+star+'</g>':shapes[R.suit(c)])+'</g></g>';
    let center;
    if(k===1) center='<path fill="none" stroke="white" stroke-width="7" stroke-linecap="round" d="M-23 0A23 23 0 0 1 15-17 M23 0A23 23 0 0 1-15 17"/><path d="M22-27 21-7 2-11ZM-22 27-21 7-2 11Z"/>';
    else if(k===2) center='<circle r="23" fill="none" stroke="white" stroke-width="7"/><path d="M-17 17 17-17" stroke="white" stroke-width="7"/>';
    else if(k===4) center=star;
    else center='<text y="'+(k?14:23)+'" font-size="'+(k?41:66)+'" text-anchor="middle" stroke="#101938" stroke-opacity=".24" stroke-width="5" paint-order="stroke">'+(symbols[k]||R.num(c))+'</text>';
    return '<svg class="face" viewBox="0 0 120 170" role="img" aria-label="'+describe(c)+'" font-family="Arial Black,Arial,Microsoft YaHei,sans-serif" font-weight="900">'+frame+
      '<rect x="6" y="6" width="108" height="158" rx="8" fill="none" stroke="'+tone+'" stroke-width="2"/>'+
      '<path fill="'+tone+'" d="M42 6H110V69L96 50Z M10 101 24 120 78 164H10Z" opacity=".14"/>'+
      corner+'<g transform="rotate(180 60 85)">'+corner+'</g>'+
      '<g transform="translate(60 85)"><circle r="43" fill="'+tone+'"/>'+(wild?prism:'')+
      '<circle r="40" fill="none" stroke="#fff2ca" stroke-width="1.5"/><g fill="#fff5cd" opacity=".55">'+rays+'</g>'+
      '<g fill="white">'+center+'</g></g>'+
      (k?'<text x="60" y="148" font-size="16" text-anchor="middle" fill="'+tone+'">'+names[k]+'</text>':'')+'</svg>';
  }
  const catalog=new Map(Array.from({length:R.N},(_,i)=>[label(i),i]));
  const api={face,back,colors,label,describe,fromLabel:name=>catalog.has(name)?face(catalog.get(name)):''};
  if(typeof module!=='undefined')module.exports=api;
  else root.RainbowCards=api;
})(globalThis);
