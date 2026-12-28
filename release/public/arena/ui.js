'use strict';
const $=selector=>document.querySelector(selector);
const main=$('main'),modal=$('#modal');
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
const button=(action,content,cls='btn',extra='')=>'<button type="button" class="'+cls+'" data-act="'+action+'" '+extra+'>'+content+'</button>';
const ib=(action,title,key,cls='round')=>button(action,icon(key),cls,'title="'+title+'" aria-label="'+title+'"');

const colors=['#4ef6ff','#ff43b9','#ffc342','#a4ff39'];
const titles=['流光','绯翼','雷角','电弧'];
function avatar(n,portrait){
 if(globalThis.ArcadePortraits?.valid(portrait))return ArcadePortraits.html(portrait,'pilot customPilot');
 return '<i class="pilot" style="--t:'+colors[n]+';background-position:'+(n%2*100)+'% '+(Math.floor(n/2)*100)+'%" aria-hidden="true"></i>';}
Object.assign(iconPaths,{
 play:'<path fill="currentColor" stroke="none" d="M6 3L21 12 6 21Z"/>',
 back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 shield:'<path d="M12 2 3 6v6q1 7 9 10 8-3 9-10V6z"/><path d="m8 12 3 3 5-6"/>',
 fire:'<path d="m3 3 18 9-18 9 4-9zM7 12h9"/>',
 heavy:'<path d="M5 8h14l3 13H2z"/><circle cx="12" cy="5" r="3"/>',
 pulse:'<path d="M6 6q-7 6 0 12M18 6q7 6 0 12M9 9q-4 3 0 6m6-6q4 3 0 6"/><circle cx="12" cy="12" r="1"/>'
});
const store={
  read(k,def,tab=false){try{return JSON.parse((tab?sessionStorage:localStorage).getItem((k==='note'?'arena-':'arcade2.arena.')+k))??def;}catch{return def;}},
  set(k,v,tab=false){try{(tab?sessionStorage:localStorage).setItem((k==='note'?'arena-':'arcade2.arena.')+k,JSON.stringify(v));return true;}catch{return false;}}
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

function topTools(full=true){
 return '<div class="tools">'+(full?ib('board','排行榜','trophy'):'')+ib('help','玩法','help')+ib('audio',sound?'关闭音效':'打开音效',sound?'sound':'mute')+
 button('note',icon('note')+'<kbd>B</kbd>','round note','title="随手记" aria-label="随手记"')+'</div>';
}
function pop(title,body,cls=''){
 modal.innerHTML='<section role="dialog" class="'+cls+'" aria-label="'+esc(title)+'"><header><h2>'+title+'</h2>'+ib('close','关闭','close')+'</header>'+body+'</section>';
 main.inert=true;modal.hidden=false;
}
function closePop(){main.inert=false;modal.hidden=true;modal.innerHTML='';}
function tone(start,stop,len,wave,level,delay=0){
 const at=audio.currentTime+delay,o=audio.createOscillator(),gain=audio.createGain();
 o.type=wave;o.frequency.setValueAtTime(start,at);o.frequency.exponentialRampToValueAtTime(stop,at+len);
 gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level*1.6,at+.005);gain.gain.exponentialRampToValueAtTime(.0001,at+len);
 o.connect(gain).connect(audio.destination);o.start(at);o.stop(at+len+.008);
}
function sfx(kind,vol=1){
 if(!audio||!sound||document.hidden||!$('#notes').hidden)return;
 const note=({shoot:[160,680,.16,'sine'],fall:[450,38,.46,'sine'],collapse:[114,29,.27,'triangle'],
   save:[510,1170,.21,'sine'],bounce:[265,950,.16,'triangle'],heavy:[212,64,.24,'triangle'],
   shield:[610,1250,.27,'sine'],pulse:[760,116,.38,'sine']})[kind]||[320,960,.15,'triangle'];
 tone(...note,.125*vol);
}
let lastClang=-1,metal;
function impactSound(e){
 if(!audio||!sound||document.hidden||!$('#notes').hidden||audio.currentTime-lastClang<.046)return;
 lastClang=audio.currentTime;
 const force=e.power,block=e.guard!==undefined;
 const level=(e.local?1:.66)*(.18+force*.82);
 tone(block?430:200,block?155:43,.12+force*.15,'triangle',.115*level);
 if(force>.54)tone(e.armored?105:144,32,.33,'sine',.14*level,.008);
 if(block||e.chain>1){
   const freq=block?890:415*Math.pow(2,Math.min(e.chain,6)/6);
   tone(freq,freq*.86,.19,'sine',.052*level,.01);
 }
 // Reuse one short noise buffer. Only the envelope and filter change per hit.
 if(!metal){
   metal=audio.createBuffer(1,Math.ceil(audio.sampleRate*.15),audio.sampleRate);
   const samples=metal.getChannelData(0);
   for(let j=0;j<samples.length;j++)samples[j]=2*Math.random()-1;
 }
 const at=audio.currentTime,src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
 src.buffer=metal;filter.type='bandpass';filter.frequency.value=block?3580:e.armored?1250:2350;filter.Q.value=.86;
 gain.gain.setValueAtTime(.216*level,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.052+force*.087);
 src.connect(filter).connect(gain).connect(audio.destination);src.start(at);src.stop(at+.15);
}
