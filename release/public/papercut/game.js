'use strict';
(()=>{
const R=PaperRules,$=id=>document.getElementById(id),store=ArcadeKit.store('papercut');
const book=store.get('book',{})||{}, sheet=$('sheet');
let s,spec,tool,cursor,mark,busy=false,sound=store.get('sound',true);
const paths={
  p:'M-34 0Q-4 -30 34 0Q-4 30 -34 0Z',
  k:'M-31 0L0 -19L31 0L0 19Z',
  m:'M-15 0C-39 -10 -20 -37 -5 -20C7 -41 33 -23 18 -10C40 -11 40 11 18 10C33 23 7 41 -5 20C-20 37 -39 10 -15 0Z',
  s:'M-33 0Q-5 -4 0 -26Q5 -4 33 0Q5 4 0 26Q-5 4 -33 0Z'
};
const ring=i=>Math.floor(i/16);
const angle=i=>(i%16+.5)*22.5;
function point(i){
  const r=[69,133,193][ring(i)],a=angle(i)*Math.PI/180;
  return [Math.cos(a)*r,Math.sin(a)*r];
}
function shape(i,type){
  return '<path transform="translate('+point(i)+') rotate('+angle(i)+') scale('+[.40,.77,.91][ring(i)]+')" d="'+paths[type]+'"/>';
}
function arc(f){
  if(f.includes('d'))return 'M0 0H240L170 170Z';
  if(f.length===2)return 'M0 0H240V240H0Z';
  if(f==='x')return 'M0 -240H240V240H0Z';
  if(f==='y')return 'M-240 0H240V240H-240Z';
  return 'M-240 -240H240V240H-240Z';
}
const stamps=R.sites.slice(0,16).map(i=>'<g transform="rotate('+i*22.5+')"><path d="M210 0l5 -3 5 3 -5 3Z"/><path d="M214 6Q209 42 197 76" fill="none" stroke="#ffd08a"/></g>').join('');
// One mask per illustration. A hole is transparent only when every layer was cut.
function paper(key,holes,f='',pins=false){
  let cut='',dots='';
  for(const i of R.sites){
    if(!R.visible(f,i))continue;
    const pile=R.stack(f,i),type=holes[i];
    if(type&&pile.every(n=>holes[n]===type))cut+=shape(i,type);
    if(!pins)continue;
    const blocked=pile.some(n=>holes[n]);
    const [x,y]=point(i);
    dots+='<g transform="translate('+x+' '+y+')">';
    if(!blocked)dots+='<circle r="4" fill="#ffdf93" stroke="#901f22"/>';
    else if(!type||pile.some(n=>holes[n]!==type))dots+='<circle r="6" fill="#7d1125" stroke="#fab178"/>';
    if(i===mark||i===cursor)dots+='<circle r="'+(i===mark?18:12)+'" fill="none" stroke="'+(i===mark?'#ffef90':'white')+'" stroke-width="3"/>';
    dots+='</g>';
  }
  const edge='<circle r="225"/>';
  const layers=Array.from({length:2**f.length-1},(_,j)=>'<use href="#'+key+'-face" y="'+(j+1)*1.35+'" fill="'+(j%2?'#ff9773':'#9b1820')+'"/>').reverse().join('');
  return `<defs><linearGradient id="${key}-red" x2=".75" y2="1"><stop stop-color="#ff5740"/><stop offset=".46" stop-color="#db1e26"/><stop offset="1" stop-color="#a2092b"/></linearGradient>
  <clipPath id="${key}-edge"><path d="${arc(f)}"/></clipPath>
  <mask id="${key}-holes" maskUnits="userSpaceOnUse" x="-240" y="-240" width="480" height="480"><circle r="225" fill="white"/><g fill="black">${cut}</g></mask>
  <g id="${key}-face" clip-path="url(#${key}-edge)" mask="url(#${key}-holes)">${edge}
  <g fill="#ffce84" opacity=".72">${stamps}<circle r="221" fill="none" stroke="#ffdc97" stroke-width="1.5"/>
  <path d="M-27 0Q0 -6 0 -27Q6 0 27 0Q0 6 0 27Q-6 0 -27 0Z"/></g>
  <circle r="7" fill="#a31129" stroke="#ffe09b"/></g></defs>
  ${layers}<use href="#${key}-face" fill="url(#${key}-red)"/>${dots}`;
}
function draw(){
  const f=s.folds;
  const creases=['M0 -225V225','M-225 0H225','M-159 -159L159 159'];
  sheet.innerHTML='<circle r="225" fill="#74381612" stroke="#986137" stroke-dasharray="5 5"/>'+
    paper('working',s.holes,f,true)+
    '<g stroke="#ffdc92" stroke-width="2.4" stroke-dasharray="9 6" clip-path="url(#working-edge)">'+
    [...spec.axes].map((a,i)=>R.can(s,a)?'<path d="'+creases[i]+'"/>':'').join('')+'</g>';
  if(f){
    const edge=f.includes('d')?'M225 0H0L159 159':f.length===2?'M225 0H0V225':f==='x'?'M0 -225V225':'M-225 0H225';
    sheet.innerHTML+='<path d="'+edge+'" stroke="#ffb571" fill="none" stroke-width="3"/>';
  }
}
function flip(f,axis,opening){
  const moving={x:'M0 -240H-240V240H0Z',y:'M-240 0V-240H240V0Z',d:'M0 0V240H240Z'};
  const base=opening?f.slice(0,-1):f;
  const fixed=opening?f:f+axis;
  sheet.innerHTML=paper('fixed',s.holes,fixed)+
    '<clipPath id="leaf"><path d="'+moving[axis]+'"/></clipPath><g id="flap" clip-path="url(#leaf)">'+paper('turn',s.holes,base)+'</g>';
  const reflect={x:'scaleX(-1)',y:'scaleY(-1)',d:'rotate(45deg) scaleY(-1) rotate(-45deg)'}[axis];
  const flat=axis==='d'?'rotate(45deg) scaleY(1) rotate(-45deg)':'none';
  return $('flap').animate([{transform:flat},{transform:reflect}],{duration:340,easing:'ease-in-out',direction:opening?'reverse':'normal'}).finished;
}
const scissors=`<g stroke="#683715" stroke-width="2" stroke-linejoin="round">
<g id="blade"><path fill="#fff8dd" d="M0 0L51 24L48 32Q20 20 0 0Z"/><ellipse cx="66" cy="38" rx="16" ry="9" fill="none" stroke="#e49f37" stroke-width="6"/></g>
<path fill="#c6d6cb" d="M2 22L50 15L52 23Q22 27 2 22Z"/><ellipse cx="69" cy="16" rx="15" ry="9" fill="none" stroke="#ffce62" stroke-width="6"/>
<circle cx="40" cy="21" r="4" fill="#ffdc83"/></g>`;
async function snip(i){
  sheet.insertAdjacentHTML('beforeend','<g transform="translate('+point(i)+') rotate('+(angle(i)+180)+')">'+scissors+'</g>');
  const blade=$('blade');
  blade.style.transformOrigin='40px 21px';
  await blade.animate([{transform:'rotate(0deg)'},{transform:'rotate(-32deg)'},{transform:'rotate(-15deg)'}],220).finished;
}
function message(text){$('prompt').textContent=text}
function hint(){
  const next=spec.recipe.find((a,i)=>a!==s.history[i]);
  mark=null;
  if(!spec.recipe.slice(0,s.history.length).every((a,i)=>a===s.history[i])||s.history.length>spec.recipe.length){
    message('与示范走法不同。可自行验花，或撤销一步再问。');
  }else if(!next)message('剪好了，点「展开验花」。');
  else if(next.length===1)message('点「'+R.folds[next]+'」'+(next==='x'?'，左半盖住右半。':next==='y'?'，上半盖住下半。':next==='d'?'，折成八层。':'，打开最上层。'));
  else{
    mark=+next.slice(1);
    message('用「'+R.shapes[next[0]]+'」剪亮圈里的金点。');
  }
  draw();
}
function paint(){
  const left=spec.limit-s.cuts;
  $('count').textContent=s.level<0?'已剪 '+s.cuts+' 刀':'余 '+left+' 刀';
  $('layer').textContent=2**s.folds.length+' 层纸';
  for(const btn of $('folds').children)btn.disabled=!R.can(s,btn.dataset.action);
  for(const btn of $('shapes').children)btn.setAttribute('aria-pressed',btn.dataset.tool===tool);
  $('undo').disabled=!s.history.length;
  $('show').disabled=!R.can(s,'show');
  if(s.level<0)$('target').innerHTML=paper('preview',s.holes);
  if(s.level===0)hint();
  else{
    draw();
    message(!left?'剪数用完了，展开看看吧。':s.level<0?'试试折成八层，一剪开八朵花。':s.folds?'选剪口，点金点。一剪穿过 '+2**s.folds.length+' 层。':'观察样花的对称方向，先折纸或直接剪。');
  }
}
function tone(freq){ArcadeKit.beep(freq,.09,'triangle',.065,sound)}
function result(){
  const win=s.phase==='won',art=s.phase==='art';
  if(win){
    Object.assign(book,R.record(book,s));
    store.set('book',book);
  }
  const match=R.sites.filter(i=>s.holes[i]&&s.holes[i]===spec.target?.[i]).length;
  $('outcome').textContent=art?'灯下赏花':win?'交样成功 · '+spec.name:'花样还有出入';
  $('summary').textContent=art?'共剪 '+s.cuts+' 刀，开出 '+Object.keys(s.holes).length+' 个孔。':win?'用了 '+s.cuts+' 刀，本关最佳 '+book[s.level]+' 刀。':'吻合 '+match+' / '+Object.keys(spec.target).length+' 孔，错剪 '+(Object.keys(s.holes).length-match)+' 孔。';
  $('next').textContent=win?(s.level===R.levels.length-1?'挑选样花':'下一关'):art?'继续剪纸':'返回修改';
  $('art').innerHTML=paper('final',s.holes);
  $('result').showModal();
  tone(win||art?880:145);
  ArcadeSolo.active(false);
}
async function doAction(a){
  if(busy||!s||s.phase!=='play')return;
  if(a==='undo'){
    if(!R.undo(s))return message('还没有可以撤销的步骤。');
    cursor=mark=null;
    paint();tone(270);return;
  }
  if(!R.can(s,a)){
    tone(130);
    message(a==='show'?'先在金点上剪一刀。':a.length===1?'现在不能这样折。斜折需要先向右、向下各折一次。':s.cuts>=spec.limit?'剪数用完了，请展开或撤销。':'这叠纸已有孔，换个金点或退一折。');
    return;
  }
  busy=true;
  const cut=a!=='show'&&a.length>1;
  tone(cut?1160:330);
  try{
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&sheet.animate){
      if(a==='show'){
        for(let f=s.folds;f;f=f.slice(0,-1))await flip(f,f.at(-1),true);
      }else if(cut)await snip(+a.slice(1));
      else await flip(s.folds,a==='b'?s.folds.at(-1):a,a==='b');
    }
    R.act(s,a);
    mark=cursor=null;
    if(a==='show'){sheet.innerHTML=paper('working',s.holes);result()}
    else {paint();sheet.focus({preventScroll:true})}
  }finally{busy=false}
}
function select(t){
  if(busy||!spec.tools.includes(t))return;
  tool=t;
  for(const btn of $('shapes').children)btn.setAttribute('aria-pressed',btn.dataset.tool===tool);
  sheet.focus({preventScroll:true});tone(570);
}
function start(i){
  if(busy)return;
  document.querySelector('dialog[open]')?.close();
  s=R.start(i);spec=R.levels[i]||R.free;
  tool='p';mark=cursor=null;
  $('home').hidden=document.querySelector('.hallReturn').hidden=true;
  $('play').hidden=$('pause').hidden=$('back').hidden=false;
  $('title').textContent=(i<0?'':(i+1)+' · ')+spec.name;
  $('label').textContent=i<0?'透光预览':'客人样花';
  $('hint').hidden=i<0;
  $('show').textContent=i<0?'展开赏花':'展开验花';
  if(i>=0)$('target').innerHTML=paper('sample',spec.target);
  $('folds').innerHTML=[...spec.axes+'b'].map(a=>'<button data-action="'+a+'">'+R.folds[a]+'</button>').join('');
  $('shapes').innerHTML=[...spec.tools].map(t=>'<button data-tool="'+t+'"><svg viewBox="-36 -32 72 64"><path fill="currentColor" d="'+paths[t]+'"/></svg>'+R.shapes[t]+'</button>').join('');
  paint();ArcadeSolo.active(true);sheet.focus({preventScroll:true});
}
function home(){
  if(busy)return;
  document.querySelector('dialog[open]')?.close();
  s=null;
  $('home').hidden=document.querySelector('.hallReturn').hidden=false;
  $('play').hidden=$('pause').hidden=$('back').hidden=true;
  const next=R.levels.findIndex((_,i)=>!book[i]);
  $('record').textContent='已交样 '+R.levels.filter((_,i)=>book[i]).length+' / '+R.levels.length+'　·　折红纸，剪出镜像花纹';
  $('start').textContent=next<=0?'开始剪纸':'继续第 '+(next+1)+' 关';
  $('start').onclick=()=>start(Math.max(0,next));
  ArcadeSolo.active(false);
}
function album(){
  $('levels').innerHTML=R.levels.map((l,i)=>'<button class="btn" data-level="'+i+'">'+(i+1)+' '+l.name+'<small>'+(book[i]?'已交 · '+book[i]+' 刀':'限 '+l.limit+' 刀')+'</small></button>').join('');
  $('album').showModal();
}
$('choose').onclick=album;
$('levels').onclick=e=>{const b=e.target.closest('button');if(b)start(+b.dataset.level)};
$('free').onclick=()=>start(-1);
$('back').onclick=home;
$('pause').onclick=()=>{if(!busy){$('rest').showModal();ArcadeSolo.active(false)}};
$('rest').onclose=()=>ArcadeSolo.active(!!s);
$('help').onclick=()=>{if(!busy)$('guide').showModal()};
$('guideClose').onclick=()=>$('guide').close();
$('sound').onclick=()=>{sound=!sound;store.set('sound',sound);$('sound').textContent=sound?'音效开':'音效关';tone(640)};
$('sound').textContent=sound?'音效开':'音效关';
$('next').onclick=()=>{
  $('result').close();
  if(s.phase==='won'){
    if(s.level===R.levels.length-1){home();album()}
    else start(s.level+1);
  }else{R.undo(s);paint();ArcadeSolo.active(true)}
};
$('result').oncancel=e=>{e.preventDefault();if(s.phase==='won')home();else $('next').click()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('[data-restart],#reset').forEach(b=>b.onclick=()=>start(s.level));
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=home);
$('hint').onclick=()=>{if(!busy){hint();sheet.focus({preventScroll:true})}};
$('folds').onclick=e=>{if(e.target.dataset.action)doAction(e.target.dataset.action)};
$('shapes').onclick=e=>{const b=e.target.closest('button');if(b)select(b.dataset.tool)};
$('undo').onclick=()=>doAction('undo');
$('show').onclick=()=>doAction('show');
sheet.onclick=e=>{
  if(busy)return;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(sheet.getScreenCTM().inverse());
  let best=null,distance=32;
  for(const i of R.sites.filter(n=>R.visible(s.folds,n))){
    const [x,y]=point(i),d=Math.hypot(p.x-x,p.y-y);
    if(d<distance){best=i;distance=d}
  }
  if(best===null)return message('请点红纸上的金点落剪。');
  doAction(tool+best);
};
document.addEventListener('keydown',e=>{
  if(!s||busy||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||document.querySelector('dialog[open]')||e.target.closest('input,textarea,[contenteditable]')||e.target.shadowRoot)return;
  const k=e.key.toLowerCase();
  if(k.startsWith('arrow')){
    e.preventDefault();
    const r=ring(cursor??mark??33);
    const target=(r+(k==='arrowup'?2:k==='arrowdown'?1:0))%3;
    const ids=R.sites.filter(i=>R.visible(s.folds,i)&&ring(i)===target);
    const old=cursor??mark??ids[0];
    const j=ids.indexOf(target*16+old%16);
    cursor=cursor===null?(mark??ids[0]):ids[(j+ids.length+(k==='arrowleft'?-1:k==='arrowright'?1:0))%ids.length];
    sheet.focus({preventScroll:true});draw();return;
  }
  if(e.repeat)return;
  if(k===' '&&e.target===sheet){
    e.preventDefault();
    const i=cursor??mark;
    if(i===null)return message('用方向键选金点，再按空格。');
    doAction(tool+i);
  }else if('qwer'.split('').includes(k))select('pkms'['qwer'.indexOf(k)]);
  else{
    const a={'1':'x','2':'y','3':'d','4':'b',z:'undo',f:'show'}[k];
    if(a)doAction(a);
  }
});
ArcadeSolo.track('puzzle',()=>s&&({mode:s.level<0?'free':'order',phase:s.phase,level:s.level+1,steps:s.cuts,remaining:spec.limit-s.cuts,cells:Object.keys(s.holes).length,stage:s.folds||'flat',moves:s.history.length,last:{action:s.history.at(-1)}}));
home();
})();
