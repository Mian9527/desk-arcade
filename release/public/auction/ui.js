'use strict';
const $=selector=>document.querySelector(selector);
const main=$('#main'),modal=$('#modal');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=n=>Number(n).toLocaleString('en-US');
const signed=n=>(n>0?'+':'')+number(n);
const delta=n=>'<strong class="'+(n>0?'profit':n<0?'loss':'even')+'">'+signed(n)+'</strong>';
const coin=n=>'<span class="coins"><b aria-hidden="true"></b>'+number(n)+'</span>';
const iconPaths={
  gavel:'<path d="m12 3 9 9m-16-2 9 9M6 11l7-7 7 7-7 7ZM9.5 14.5 3 21"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2m0-17a4 4 0 0 1 0 8m2 2q4 1 4 7"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  help:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3v.2"/>',
  close:'<path d="M6 6l12 12m0-12L6 18"/>',
  trophy:'<path d="M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10"/>',
  book:'<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v15"/>',
  door:'<path d="M10 3H4v18h6m-1-9h13m-5-5 5 5-5 5"/>',
  note:'<path d="M20 13v6q0 2-2 2H5q-2 0-2-2V6q0-2 2-2h6m-3 12 1-5L18 2l4 4-9 9z"/>',
  arrow:'<path d="M4 12h15m-6-7 7 7-7 7"/>',
  chevron:'<path d="m8 5 7 7-7 7"/>',
  glass:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
  check:'<path d="m4 13 5 5L20 6"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 5V3H3v12h2"/>',
  crown:'<path d="M5 17 2 6l6 4 4-7 4 7 6-4-3 11zm1 4h12"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  minus:'<path d="M5 12h14"/>',
  rise:'<path d="M2 18l7-8 5 4 8-10m-8 0h8v8"/>',
  bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
  tag:'<path d="m2 2 10 1 10 10-9 9L3 12z"/><circle cx="8" cy="8" r="1"/>',
  star:'<path d="m12 2 3 7 7 .5-5.4 5 1.6 7L12 18l-6.2 3.5 1.6-7-5.4-5L9 9Z"/>',
};
const icon=n=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+iconPaths[n]+'</svg>';
const button=(action,content,cls='btn',extra='')=>'<button type="button" class="'+cls+'" data-do="'+action+'" '+extra+'>'+content+'</button>';
const ib=(action,title,key,cls='round')=>button(action,icon(key),cls,'title="'+title+'" aria-label="'+title+'"');
const sprite=(file,index)=>{
  const grid=file==='loot'?4:3;
  return '<i aria-hidden="true" class="sprite '+file+' row'+Math.floor(index/grid)+' col'+(index%grid)+'" style="background-position:'+((index%grid)*100/(grid-1))+'% '+(Math.floor(index/grid)*100/(grid-1))+'%"></i>';
};
const face=(n,portrait)=>globalThis.ArcadePortraits?.valid(portrait)?ArcadePortraits.html(portrait,'portrait'):'<span class="portrait">'+sprite('faces',n)+'</span>';
const store={
  read(k,def,tab=false){try{return JSON.parse((tab?sessionStorage:localStorage).getItem((k==='memo'?'crate-':'arcade2.auction.')+k))??def;}catch{return def;}},
  set(k,v,tab=false){try{(tab?sessionStorage:localStorage).setItem((k==='memo'?'crate-':'arcade2.auction.')+k,JSON.stringify(v));return true;}catch{return false;}}
};
let toastTimer;
function toast(message){
  clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').hidden=false;
  toastTimer=setTimeout(()=>$('#toast').hidden=true,2550);
}
let audio,sound=store.read('sound',true);
function unlock(){
  if(!sound||!window.AudioContext)return;
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}
}
function chime(kind){
  if(!audio||!sound||!$('#notes').hidden||document.hidden)return;
  const pattern={tap:[480],bid:[330,494],scan:[660,880,1320],win:[523,659,784,1047],loss:[392,330,247],open:[220,440,660,880],pass:[350,260],end:[392,523,659,784,988,1047]}[kind]||[520];
  pattern.forEach((freq,i)=>{
    const t=audio.currentTime+i*(kind==='tap'?.03:.075);
    const o=audio.createOscillator(),g=audio.createGain();
    o.type='triangle';o.frequency.value=freq;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.009);
    g.gain.exponentialRampToValueAtTime(.0001,t+(kind==='tap'?.07:.29));
    o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.31);
  });
}
function tools(inGame=false){
  return '<div class="tools">'+(inGame?ib('help','玩法','help'):'')+
    ib('sound',sound?'关闭音效':'打开音效',sound?'sound':'mute')+
    button('notes',icon('note')+'<span>随手记</span><kbd>B</kbd>','utility','title="B 键收起游戏" aria-label="随手记"')+'</div>';
}
function pop(title,content,cls=''){
  modal.innerHTML='<section class="dialog '+cls+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'">'+
    '<header><h2>'+title+'</h2>'+ib('close','关闭','close')+'</header>'+content+'</section>';
  modal.hidden=false;main.inert=true;
}
function closePop(){
  modal.hidden=true;modal.innerHTML='';main.inert=false;
}
const GOODS=['搪瓷壶','青花瓷','鎏金龙','翡翠白菜','显像管电视','双卡录音机','胶片相机','黄铜留声机','旧皮靴','签名球鞋','蓝盘金表','祖母绿手袋','发条机器人','限量车模','招财猫','极光蓝钻'];
