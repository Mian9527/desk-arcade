'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const {levels,count,cost,step,error,record,create}=Reef;
  const store=ArcadeKit.store('reef'), labels={C:'鹿角珊瑚',G:'海草',S:'清洁虾',A:'藻毯',c:'幼苗',w:'白化礁','.':'空地','#':'深沟'};
  const arrows={1:'→','-1':'←',5:'↓','-5':'↑'}, weather={'.':'平潮',H:'热浪',L:'退潮'};
  const species=Object.keys(cost);
  const saved=levels.map((_,i)=>record(i,store.get('route'+i,null)));
  let id=0, state=null, plan=null, tool='C', preview=false, sound=store.get('sound',true);
  const beep=f=>ArcadeKit.beep(f,.16,'sine',.055,sound);
  const text=(key,value)=>$(key).textContent=value;
  const pos=i=>'ABCDE'[i%5]+(1+Math.floor(i/5));
  const branch='M47 79Q54 58 44 37L46 13M47 51L28 44L26 26M27 41L14 32M48 67L19 58L12 48M50 58L66 42L68 23M67 41L83 33L85 21M50 73L76 64L85 49M45 38L56 26L56 19M76 63L75 51';
  const art={
    C:`<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${branch}" stroke="#842943" stroke-width="10" transform="translate(0 4)"/><path d="${branch}" stroke="url(#coral)" stroke-width="9"/><path d="${branch}" stroke="#fff7be" opacity=".44" stroke-width="2.7" transform="translate(-2 -2)"/></g>`,
    G:[-42,42,-22,25,0].map((r,i)=>`<path transform="rotate(${r} 50 80)" d="M50 82Q26 58 44 ${12+i*3}Q45 37 55 46Q62 63 50 82" fill="url(#kelp)" stroke="#24765b" stroke-width="1.6"/><path transform="rotate(${r} 50 80)" d="M50 80Q42 60 45 37" fill="none" stroke="#f6ffac" opacity=".6" stroke-width="2"/>`).join(''),
    S:'<path d="M33 44Q8 21 36 13T76 19M32 43Q6 43 11 16M43 56L35 70M50 57L45 72M59 58L57 70" fill="none" stroke="#fffad7" stroke-width="3"/><path fill="#ff7648" stroke="#922f37" stroke-width="2" d="M11 39L41 34Q91 23 78 67L88 80L69 77L56 87L59 72L70 64Q64 53 43 57Q24 58 11 39"/><path d="M44 35L41 56M58 35L54 56M71 42L62 56M80 56L69 61" fill="none" stroke="#fff5db" stroke-width="7"/><circle cx="28" cy="39" r="8" fill="#fff"/><circle cx="26" cy="38" r="5" fill="#271933"/>',
    A:Array.from({length:13},(_,i)=>`<circle cx="${50+Math.cos(i*2.4)*i*2.6}" cy="${53+Math.sin(i*2.4)*i*2.2}" r="14" fill="url(#algae)" stroke="#512856" stroke-width="2"/>`).join(''),
    '#':'<ellipse cx="50" cy="53" rx="40" ry="33" fill="#01162c" stroke="#397484" stroke-width="5"/><ellipse cx="50" cy="54" rx="29" ry="21" fill="#00091e"/>',
    '.':'<path d="M38 50H62M50 38V62" stroke="#cff" stroke-width="3" opacity=".55" stroke-linecap="round"/>'
  };
  art.c='<g transform="translate(21 30) scale(.58)">'+art.C+'</g>';
  art.w=art.C.replace('url(#coral)','#dce5ef').replace('#842943','#58768b');
  function icon(c) {
    return `<svg aria-hidden="true" viewBox="0 0 100 100">${'.#'.includes(c)?'':'<ellipse fill="#04173766" cx="50" cy="83" rx="33" ry="7"/>'}${art[c]}</svg>`;
  }
  $('board').innerHTML=`<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
  <linearGradient id="coral" x2="0" y2="1"><stop stop-color="#ffdf94"/><stop offset=".34" stop-color="#ff784e"/><stop offset="1" stop-color="#ed3662"/></linearGradient>
  <linearGradient id="kelp" x2="0" y2="1"><stop stop-color="#e0ff79"/><stop offset=".5" stop-color="#56e077"/><stop offset="1" stop-color="#008974"/></linearGradient>
  <radialGradient id="algae" cx=".3" cy=".2" r=".9"><stop stop-color="#f392fa"/><stop offset="1" stop-color="#60298e"/></radialGradient></defs></svg>`;
  function button(parent,html,click) {
    const b=document.createElement('button');
    b.innerHTML=html; b.onclick=click; $(parent).append(b);
    return b;
  }
  const areas=levels.map((l,i)=>button('levels',l.name+(saved[i]?' ✓':''),()=>choose(i)));
  const slots=Array.from({length:20},(_,i)=>button('board','',()=>place(i)));
  const tools=species.map(c=>button('tools',icon(c)+'<span>'+(c==='C'?'珊瑚苗':labels[c])+' · '+cost[c]+'</span>',()=>select(c)));
  function choose(i) {
    id=i;
    areas.forEach((b,j)=>{
      b.classList.toggle('sel',i===j);
      b.setAttribute('aria-pressed',i===j);
      b.textContent=levels[j].name+(saved[j]?' ✓':'');
    });
    const l=levels[i];
    text('record',l.flow.length+' 潮 · 经费 '+l.budget+' · 目标 '+l.target+' 礁　'+(saved[i]?'最佳 '+saved[i]+' 分':'未通关'));
  }
  function select(c) {
    if (cost[c]>state.budget) return;
    tool=c; plan=null; preview=false; beep(460); draw();
  }
  function place(i) {
    const msg=state.reasons?.[i];
    if (preview) {
      const after=step(state,plan);
      text('hint',pos(i)+' '+labels[state.cells[i]]+' → '+labels[after.cells[i]]+' · '+(after.reasons[i]|| (plan?.to===i?'本潮投放':'保持原状')));
      return;
    }
    if (plan?.to===i) return clear();
    const next={piece:tool,to:i}, problem=error(state,next);
    if (problem) {
      text('hint',pos(i)+' '+labels[state.cells[i]]+(msg?' · '+msg:'')+' · '+problem);
      beep(170); return;
    }
    plan=next; beep(590); draw();
  }
  function clear() { plan=null; preview=false; draw(); }
  function draw() {
    const l=levels[id], t=state.turn, next=state.done?state:step(state,plan);
    const n=count(state.cells), future=count(next.cells);
    const index=Math.min(t,l.flow.length-1);
    text('name',l.name);
    text('tide','第 '+(index+1)+' / '+l.flow.length+' 潮');
    text('cash','经费 '+state.budget+(plan?' → '+next.budget:''));
    text('forecast',(preview?'预演中':'本潮')+'　'+weather[l.weather[index]]+'　洋流 '+arrows[l.flow[index]]);
    $('timeline').innerHTML=l.flow.map((d,i)=>`<span class="${i<index?'past':i===index?'now':''}">${arrows[d]}<small>${weather[l.weather[i]]}</small></span>`).join('');
    text('goal','终潮目标　成礁 '+n.coral+'/'+l.target+'　海草 '+(n.grass?'✓':'缺')+'　虾 '+(n.shrimp?'✓':'缺'));
    slots.forEach((b,i)=>{
      const c=state.cells[i], f=next.cells[i], rich=l.rich.includes(i), selected=plan?.to===i;
      const show=preview?f:selected?(tool==='C'?'c':tool):c;
      b.className=[rich?'rich':'',selected?'selected':'',preview&&c!==f?'change':'',show==='w'?'bleach':''].join(' ');
      b.innerHTML=icon(show)+'<small>'+pos(i)+'</small>'+(rich?'<i>✦</i>':'');
      b.title=pos(i)+' '+labels[show]+(rich?' · 富养地':'')+(preview && next.reasons[i]?' · '+next.reasons[i]:'');
      b.setAttribute('aria-label',b.title);
    });
    tools.forEach((b,i)=>{
      b.disabled=cost[species[i]]>state.budget;
      b.setAttribute('aria-pressed',species[i]===tool&&!b.disabled);
    });
    const hint=state.budget===0?'经费用完，继续推进观察演化。':t===0 && tool==='C'?l.hint:
      ({C:'选金色光点或紧邻海草、成礁的空地。',G:'庇护上下左右，防热浪和退潮。',S:'除四邻藻，化解邻礁争食。'})[tool];
    text('hint',preview?'亮框是潮后变化，点格查原因，点「潮前」返回。':plan?pos(plan.to)+' 待投 · 点别处改投，推进后生效。':hint);
    text('report',(plan?'投放后':'观望后')+'　成礁 '+future.coral+'　幼苗 '+future.young+'　白化 '+future.weak);
    $('clear').disabled=!plan;
    $('preview').setAttribute('aria-pressed',preview);
    text('preview',preview?'潮前':'预演');
    text('go',plan?'确认投放':'观望一潮');
  }
  function start() {
    $('sheet').close();
    state=create(id); tool='C';
    $('home').hidden=$('hall').hidden=true;
    $('back').hidden=$('pause').hidden=$('play').hidden=false;
    clear(); beep(520); ArcadeSolo.active(true);
    slots[id===0?5:0].focus();
  }
  function home() {
    $('sheet').close(); state=null;
    $('back').hidden=$('pause').hidden=$('play').hidden=true;
    $('home').hidden=$('hall').hidden=false;
    choose(id); ArcadeSolo.active(false); $('start').focus();
  }
  function sheet() {
    const n=count(state.cells);
    text('heading',state.done?(state.won?'礁群复苏':'修复未达标'):'潮汐暂停');
    text('summary',state.done?
      '成礁 '+n.coral+'/'+levels[id].target+' · 海草 '+n.grass+' · 虾 '+n.shrimp+'　共 '+state.score+' 分。'+
      (state.won?' 本海域最佳 '+saved[id]+' 分。':levels[id].hint):'当前投放方案已保留。');
    $('resume').hidden=state.done && (!state.won || id===levels.length-1);
    text('resume',state.done?'下一海域':'继续育礁');
    $('sheet').showModal();
  }
  function advance() {
    if(state.done) return;
    state=step(state,plan);
    tool=species.find(c=>cost[c]<=state.budget)||'S';
    clear();
    if(!state.done) { beep(680); return; }
    if(state.won && state.score>saved[id]) {
      store.set('route'+id,state.history); saved[id]=state.score;
    }
    beep(state.won?880:200); ArcadeSolo.active(false); sheet();
  }
  $('sheet').oncancel=e=>{ if(state.done){ e.preventDefault(); home(); } };
  $('resume').onclick=()=>{ if(state.done){choose(id+1); start();}else $('sheet').close(); };
  $('pause').onclick=sheet;
  $('start').onclick=$('again').onclick=start;
  $('menu').onclick=$('back').onclick=home;
  $('go').onclick=advance;
  $('clear').onclick=clear;
  $('preview').onclick=()=>{ preview=!preview; draw(); };
  $('help').onclick=()=>{ $('guide').showModal(); ArcadeSolo.guide('#guideTitle','#guideClose'); };
  $('guideClose').onclick=()=>$('guide').close();
  const audio=()=>text('sound',sound?'音效开':'音效关');
  $('sound').onclick=()=>{sound=!sound; store.set('sound',sound); audio(); beep(660);};
  document.addEventListener('keydown',e=>{
    if(!state || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') ||
      !e.target.closest('main,body.reef>header') || e.target.closest('input,textarea,[contenteditable]')) return;
    const k=e.key.toLowerCase();
    if(e.repeat && !k.startsWith('arrow')) {e.preventDefault();return;}
    if(k==='escape') {e.preventDefault();sheet();}
    else if(k==='p') $('preview').click();
    else if(k==='n') advance();
    else if(['1','2','3'].includes(k)) select(species[Number(k)-1]);
    else if(k.startsWith('arrow')){
      e.preventDefault();
      const i=slots.indexOf(e.target),d={arrowleft:-1,arrowright:1,arrowup:-5,arrowdown:5}[k];
      if(i<0) slots[0].focus();
      else if(Math.abs(i%5-(i+d)%5)<=1)slots[i+d]?.focus();
    }
  });
  ArcadeSolo.track('board',()=>state && ({
    level:id+1,turn:state.turn,remaining:state.budget,score:state.score,won:state.won,done:state.done,
    board:state.cells.map(c=>'.#CcGwSA'.indexOf(c)),history:state.history
  }));
  choose(0); audio();
})();
