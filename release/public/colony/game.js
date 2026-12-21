'use strict';
(() => {
  const E=Colony;
  const $=s=>document.querySelector(s);
  const app=$('#app'),main=$('main'),overlay=$('#overlay'),sky=$('#sky');
  globalThis.window?.ArcadeSolo?.track?.('sim',()=>current?.state);
  let current=null,tab=0,who=0,modal='',audio=null,timer=0,failed=false;
  let wave=0,path=0;
  const state=()=>current?.state;
  const draw=polarScene($('canvas'),state);
  const memory={};
  function msg(text){
    $('#toast').textContent=text;
    clearTimeout(timer);
    timer=setTimeout(()=>$('#toast').textContent='',3000);
  }
  function read(key){
    if(key in memory)return memory[key];
    try{return localStorage.getItem('colony-'+key)}catch{return null}
  }
  function write(key,value){
    memory[key]=value;
    try{
      if(value===null)localStorage.removeItem('colony-'+key);
      else localStorage.setItem('colony-'+key,value);
    }catch{failed=true;msg('本机存储受限，进度仅保留到关闭页面')}
  }
  function saved(m){const g=E.restore(read('save-'+m));return g&&g.state.mode===m&&!g.state.result?g:null}
  function best(m){const n=Number(read('best-'+m));return Number.isInteger(n)&&n>0&&n<99999?n:0}
  const endings=[
    ['黎明幸存者','达成接应目标，保留最初的科考站'],
    ['冰原家园','建成三座扩建舱'],
    ['晨曦实验室','完成一列研究'],
    ['星图领航者','探索至少三处遗址'],
    ['极地新城','完成三项新城工程'],
    ['全员归港','接回全部 36 人'],
    ['万家灯火','36 人归港并完成新城']
  ];
  function records(){
    let a;
    try{a=JSON.parse(read('archive'))}catch{}
    const ids=(raw,len)=>Array.isArray(raw)?Array.from(new Set(raw.filter(x=>Number.isInteger(x)&&x>=0&&x<len))):[];
    return {journal:ids(a?.journal,E.journals.length),ends:ids(a?.ends,endings.length),
      people:Number.isInteger(a?.people)&&a.people>0&&a.people<=36?a.people:0};
  }
  function record(s){
    if(!s.convoy)return;
    const a=records();
    for(const id of s.convoy.journal)if(!a.journal.includes(id))a.journal.push(id);
    if(s.result?.won){
      const id=endings.findIndex(([name])=>name===s.result.title);
      if(id>=0&&!a.ends.includes(id))a.ends.push(id);
      a.people=Math.max(a.people,E.rescueStats(s).people);
    }
    const value=JSON.stringify(a);
    if((a.journal.length||a.ends.length)&&value!==read('archive'))write('archive',value);
  }
  function store(){
    const s=state();
    record(s);
    if(s.result){
      write('save-'+s.mode,null);
      if(s.result.won&&s.result.score>best(s.mode))write('best-'+s.mode,String(s.result.score));
    }else write('save-'+s.mode,current.save());
  }
  let sound=read('sound')!=='off';
  function ring(kind='tap'){
    if(!sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const tones={tap:[630],next:[246,369,493],event:[415,330],win:[330,415,494,659,830],loss:[262,220,164]};
      tones[kind].forEach((f,i)=>{
        const a=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+.11*i;
        a.type='sine';a.frequency.value=f;
        g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.085,at+.012);
        g.gain.exponentialRampToValueAtTime(.0001,at+(kind==='tap'?.13:.57));
        a.connect(g);g.connect(audio.destination);a.start(at);a.stop(at+.6);
      });
    }catch{sound=false;msg('当前环境不支持合成音效')}
  }
  const icons=[
    'M13 2c2 6-5 7-1 12 1-4 5-4 5-7 8 9 2 15-5 15S1 15 6 9c0 3 1 4 2 4-2-5 4-7 5-11Z',
    'M4 20C16 23 22 15 21 3 8 4 3 8 4 20Zm0 0L16 8M9 15v-4m4 0h4',
    'M12 21 3 12C-2 4 8 0 12 7 16 0 26 4 21 12Z',
    'M2 7 12 2l10 5v10l-10 5-10-5Zm0 0 10 5 10-5M12 12v10M7 5l10 5v5',
    'M9 3h6m-5 0v7L4 20q0 2 3 2h10q3 0 3-2l-6-10V3M8 15h8',
    'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M17 19l-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1',
    'M2 20 10 4l3 6 3-4 6 14ZM7 10l3 2 3-2m-1 10 3-6M18 3h4M20 1v4',
    'M9 21l3-12 3 12M7 14a7 7 0 0 1 0-10m10 0a7 7 0 0 1 0 10M4 17a11 11 0 0 1 0-16m16 0a11 11 0 0 1 0 16M10 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
  ];
  function icon(i){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'}
  function portrait(i){
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="${E.people[i][3]}" d="M1 46Q1 33 13 30A19 19 0 1 1 35 30Q47 33 47 46Z"/><circle cx="24" cy="20" r="15" fill="#ffe9bd"/><rect x="11" y="12" width="26" height="16" rx="7" fill="#102334"/><path fill="#5298a9" d="M15 16h18v4H15z"/><path stroke="#c9ffff" stroke-width="2" d="m24 21 4-5m0 5 4-5"/><path fill="#2b4157" d="M14 33h20l-2 5H16zM22 38h4v8h-4z"/><path stroke="#fff4da" stroke-width="3" d="M6 41h10m16 0h10"/></svg>`;
  }
  function btn(cmd,label,cls='',disable=false,aria=''){
    return `<button data-do="${cmd}" class="${cls}"${disable?' disabled':''}${aria?' aria-label="'+aria+'"':''}>${label}</button>`;
  }
  const group=items=>'<div class="stack">'+items.join('')+'</div>';
  const block=html=>'<div class="section">'+html+'</div>';
  const between=(a,b)=>'<div class="between">'+a+b+'</div>';
  const active=on=>window.ArcadeSolo?.active(on);
  function close(){
    if(overlay.open)overlay.close();
    modal='';
  }
  function pop(name,eyebrow,title,html){
    modal=name;
    overlay.innerHTML=group(['<div class="kicker">'+eyebrow+'</div>','<h2 id="caption">'+title+'</h2>',html]);
    if(!overlay.open)overlay.showModal();
    overlay.scrollTop=0;
    const focus=overlay.querySelector('button:enabled');
    focus?.focus({preventScroll:true});
    document.body.classList.toggle('paused',name!=='event');
    active(name==='event');
  }
  function home(){
    close();current=null;active(false);document.body.className='menu';
    $('#pause').hidden=true;app.insertBefore(sky,main);
    const descriptions=['短局 · 扛过暴雪，等候破冰船','长线 · 接应四支车队，点亮新城','挑战 · 缺电中修复三级信标'];
    const items=Object.entries(E.modes).map(([m,[title,n]],i)=>{
      const g=saved(m),score=best(m);
      const resume=g?((m==='long'&&!g.state.convoy?'经典续玩':'续玩')+' · 第 '+g.state.night+' 夜'):'';
      return btn((g?'resume ':'start ')+m,icon(i+5)+'<span><b>'+title+' · '+n+' 夜</b><small>'+(resume||descriptions[i])+(score?'　最佳 '+score:'')+'</small></span><i>›</i>');
    });
    main.innerHTML=`<section class="hero"><div class="kicker">北冕星　/　07 号科考站</div><h1>极夜基地</h1>
    <p>五名队员，一盏长明灯。让基地撑到天亮。</p>${group(items)}
    <footer><span>${failed?'临时存档':'本机自动存档'} · 各任务独立</span>${btn('archive','接应档案 '+records().ends.length+'/7')}${btn('rules','首次值守指南 ↗')}</footer></section>`;
    draw();window.scrollTo(0,0);
  }
  function archive(){
    const a=records();
    pop('archive','北冕星　/　长线本机记录','接应档案',group([
      block('<strong>通关时最多接回 '+a.people+' / 36 人</strong><p>队员手记 '+a.journal.length+' / 5　·　解锁结局 '+a.ends.length+' / 7</p>'),
      '<h3>雪橇上的手记</h3>',
      '<div class="collection">'+E.journals.map(([title,text],i)=>a.journal.includes(i)?
        '<details><summary>'+E.people[i][0]+' · '+title+'</summary><p>'+text+'</p></details>':
        '<p>'+E.people[i][0]+'　派往「'+E.terrain[i]+'」开路</p>').join('')+'</div>',
      '<h3>极夜的七个结局</h3><small>通关时若同时满足多项，获得下方最靠后的结局。</small>',
      '<div class="collection">'+endings.map(([name,hint],i)=>between(a.ends.includes(i)?'<strong>✓ '+name+'</strong>':'<b>'+name+'</b>','<small>'+hint+'</small>')).join('')+'</div>',
      btn('home','返回主菜单','primary')
    ]));
  }
  function launch(m,resume,seed){
    current=resume?saved(m):null;
    if(!current)current=E.game(m,seed??Math.floor(Math.random()*4294967296));
    who=0;tab=0;wave=0;path=0;
    const s=state();
    if(E.sector(s)>=0){
      inspectWave(s,E.sector(s));
      if(E.planned(s)?.method===0)who=E.planned(s).who;
    }
    store();render();window.scrollTo(0,0);
  }
  const objective=s=>s.mode==='long'&&!s.convoy?'经典存档 · 守过 24 夜，完成新城工程可解锁极地新城。':E.modes[s.mode][2];
  function inspectWave(s,n){
    tab=4;wave=n;
    const leg=s.convoy.legs[n];
    path=leg.path>=0?leg.path:n===E.sector(s)?E.planned(s)?.path??0:0;
  }
  function vitals(s,x){
    const [title,n]=E.modes[s.mode];
    const values=E.keys.map((k,i)=>{
      const d=x.delta[k],low=(i===0&&s[k]<20)||(i===1&&s[k]<6)||(i===2&&s[k]<25);
      return `<div class="stat ${low?'warn':''}">${icon(i)}<span>${E.labels[i]}</span><b>${s[k]}</b><small>上限 ${E.caps[i]}</small><em class="${d<0?'danger':''}">${d>0?'<strong>+'+d+'</strong>':d||'±0'}</em></div>`;
    });
    return '<div class="vitals"><div class="stat day"><b>第 '+s.night+' / '+n+' 夜</b><small>'+title+'</small></div>'+values.join('')+'</div>';
  }
  function station(s,w){
    let forecast='';
    for(let d=0;d<3&&s.night+d<=E.modes[s.mode][1];d++){
      const f=E.forecast(s,s.night+d);
      forecast+='<span>'+['今夜','明夜','后夜'][d]+' <b>'+f.name+'</b><br>耗热 '+f.loss+' · 电 '+f.grid+'</span>';
    }
    const text=s.report.length?'上夜　'+s.report.join('，'):'值守指令　'+objective(s);
    const chart=tab===4&&s.convoy;
    return `<section class="card world"><div class="land${chart?' mapping':''}">${chart?convoyChart(s,wave,path):''}<div class="forecast">${forecast}<span>室外　${w.temp} °C</span></div></div><div class="between news"><span>${text}</span>${btn('log','战报 ›')}</div></section>`;
  }
  function roster(s){
    const crew=E.people.map(([name,role],i)=>{
      const job=s.crew[i],fat=s.fat[i];
      const bars=[1,2,3,4].map(n=>'<i class="'+(n<=fat?'on':'')+'"></i>').join('');
      const outside=E.outside(s,i);
      const roleText=outside?'外勤开路':E.offline(s,job)?(job===2&&s.power[2]?'让出塔台':'断电休整'):E.jobs[job];
      return btn('person '+i,portrait(i)+name+'<small>'+role+'</small><span class="job '+(outside||fat>=3||E.offline(s,job)?'warn':'')+'">'+
        roleText+'</span><span class="meter">'+bars+'</span>',i===who?'selected':'');
    }).join('');
    const selected=s.crew[who];
    const jobs=E.jobs.slice(0,5).map((v,i)=>{
      const gain=E.yieldOf(s,who,i);
      const desc=E.offline(s,i)?(i===2&&s.power[2]?'引航中':'已断电'):['热','粮','研','材','士气'][i]+' +'+gain;
      return btn('job '+i,v+'<small>'+desc+'</small>',selected===i&&!E.outside(s,who)?'selected':'',selected===5||s.fat[who]===4||E.outside(s,who));
    }).join('');
    const p=E.people[who];
    return `<section class="card stack work">${between('<b>小队排班</b>','<small>先选队员，再选岗位 · 疲劳 3 格减产，4 格强休</small>')}
      <div class="crew">${crew}</div><div class="jobs">${jobs}</div>
      <small><strong>${p[0]}</strong>　${p[2]}　·　疲劳 ${s.fat[who]}/4　${E.outside(s,who)?'今夜外勤，取消接应可恢复原岗位':selected===5?'远征途中':s.fat[who]===4?'必须休整':s.fat[who]===3?'工作产出减半':'排班自动沿用'}</small></section>`;
  }
  function grid(s,w){
    const free=w.grid-s.power.reduce((a,b)=>a+b,0);
    const power=s.power.map((v,i)=>{
      const cells=[1,2,3].map(n=>'<i class="'+(n<=v?'on':'')+'"></i>').join('');
      return '<div class="between power"><span>'+E.jobs[i]+' <small>'+['每格热 +'+(s.tech.includes(0)?8:6),'每格粮 +1','每格研 +1'][i]+'</small></span><div class="flex">'+
        btn('power '+i+' -1','−','',!v,'减少'+E.jobs[i]+'电力')+'<div class="cells" role="img" aria-label="'+E.jobs[i]+'电力 '+v+' 格">'+cells+'</div>'+btn('power '+i+' 1','+','',!free||v===3,'增加'+E.jobs[i]+'电力')+'</div></div>';
    }).join('');
    const supply=E.supplies.map(([name,delta],i)=>btn('supply '+i,name+'<small>'+E.summary(delta)+'</small>','',s.used||!E.allowed(s,{delta}))).join('');
    const relay=E.planned(s)?.method===1;
    return group([between('<b>电力分配</b>','<strong>空闲 '+free+' / '+w.grid+' 格</strong>'),
      '<div>'+power+'</div>',relay?'<small class="warn">塔台正在引航，今夜实验室停产、研究员休整。</small>':'<small>先减后加。零电舱室停产，队员改为休整。'+(w.code===2?'极光使通电研究额外 +2。':'')+'</small>',
      block('<div class="stack supply">'+between('<b>紧急调度</b>','<small>'+(s.used?'本夜已用':'每夜限一次 · 即时消耗')+'</small>')+supply+'</div>')]);
  }
  function workshop(s){
    let rows=E.builds.map(([name,cost,desc],i)=>{
      const has=s.built.includes(i);
      return block(between('<div><b>'+name+'</b><small>'+desc+'</small></div>',btn('build '+i,has?'已建成':cost+' 材料','',has||s.mat<cost)));
    });
    if(s.mode==='hard'){
      const delta=E.signalCosts[s.signal];
      rows.unshift(block(between('<div><b class="warn">求救信标 '+s.signal+'/3</b><small>'+(delta?E.summary(delta):'已完成，继续生存')+'</small></div>',btn('signal','修复','',!delta||!E.allowed(s,{delta})))));
    }
    if(s.mode==='long'){
      const tasks=E.city.map(([name,delta,perk],i)=>{
        const has=s.city.includes(i),ready=E.missions(s)[i];
        const label=has?'完成':!ready?['需全扩建','需三处远征','需一列科研'][i]:E.summary(delta);
        const effect=s.convoy?'<small>'+perk+'</small>':'';
        return btn('city '+i,'<span>'+name+effect+'</span><small>'+label+'</small>','action',s.night<17||has||!ready||!E.allowed(s,{delta}));
      });
      rows.push(block(group(['<b>新城工程 · 第 17 夜起可建</b>',...tasks])));
    }
    return group(['<b>基地扩建</b>',...rows,'<small>建设立即生效，回收岗位可持续取得材料。</small>']);
  }
  function lab(s){
    const tree=[0,3,6,1,4,7,2,5,8].map(i=>{
      const [name,cost,desc]=E.tech[i],has=s.tech.includes(i),locked=i%3&&!s.tech.includes(i-1);
      return btn('tech '+i,name+'<small>'+desc+'</small>'+(has?'已完成':(locked?'↓ ':'')+cost+' 研'),has?'owned':'',has||locked||s.rp<cost);
    }).join('');
    return group([between('<b>研究树</b>','<small>每列由上而下解锁</small>'),'<div class="tech">'+tree+'</div>',
      '<small>首层科技也可开启特殊事件选项。极光夜实验室通电时科研额外 +2。</small>']);
  }
  function routes(s){
    const out=['<b>雪橇远征　·　'+E.people[who][0]+'</b>'];
    if(s.trip)out.push(block(E.people[s.trip.who][0]+' 正在前往 '+E.roads[s.trip.id][0]+'，还有 '+s.trip.left+' 夜返航。'));
    out.push('<small>从排班中选疲劳低于 3 的队员。立即扣除补给，途中每遇一夜暴雪或白蚀多耗 5 热。归队后强休一夜。</small>');
    E.roads.forEach(([name],id)=>{
      const {food,heat,nights}=E.routeCost(s,id,who),done=s.found.includes(id),lock=id===3&&s.found.length<2;
      const late=s.night+nights-1>E.modes[s.mode][1];
      const desc=done?'已探索':lock?'先完成两处远征':late?'无法及时返回':nights+' 夜 · 粮 −'+food+(heat?' 热 −'+heat:'');
      const disable=done||lock||late||!!s.trip||s.fat[who]>=3||food>s.food||heat>=s.heat||E.outside(s,who);
      const scout=s.convoy?'<small class="intel">'+(done?'已侦察':'可侦察')+' · '+E.waves[id].name+'</small>':'';
      out.push(btn('trip '+id,'<span>'+name+'<small>　'+['材料或食物','热量或科研','士气或图纸','稀有藏品'][id]+'</small>'+scout+'</span><small>'+desc+'</small>','action',disable));
    });
    if(s.convoy)out.push('<small>侦察可节省对应车队的材料与科研，并降低磁雾引航用电。</small>');
    return group(out);
  }

  function escortStatus(s){
    if(!s.convoy)return '';
    const v=E.legView(s),order=E.planned(s),stats=E.rescueStats(s);
    if(!v)return tab===4?'':btn('wave 0','<b>第 9 夜接应首队</b><span>提前看路线　›</span>','routebar');
    const {leg,wave:team,left,n}=v;
    const target=leg.arrived?team.name+'已进站':team.name+' · 余 '+left+' 夜';
    const action=leg.arrived?stats.teams+' 队 / '+stats.people+' 人':order?order.name+' +'+order.steps:E.closingRisk(s)?'窗口将关闭':'今夜停留';
    if(tab===4&&wave===n){
      if(leg.arrived)return '';
      if(order)return between('<strong>已排 '+action+'</strong>',btn('hold','撤销安排','undo'));
      return '<small class="notice '+(E.closingRisk(s)?'danger':'')+'">'+(E.closingRisk(s)||'未排接应时车队停留。交班前可改派，不扣费。')+'</small>';
    }
    return btn('wave '+n,'<b>'+target+'</b><span>'+action+'　›</span>','routebar'+(E.closingRisk(s)?' alert':''));
  }
  function escortPanel(s){
    const v=E.legView(s,wave,path),{leg,wave:team,n,left,tiles,scouted,tile}=v;
    const current=E.sector(s);
    const order=E.planned(s);
    const ready=n===current&&!leg.arrived&&!s.result;
    const timing=leg.arrived?'第 '+leg.arrived+' 夜抵达':n<current?'错过窗口':n===current?'余 '+left+' 夜':'第 '+team.start+'–'+v.end+' 夜';
    const stats=E.rescueStats(s);
    const line=E.waves.map((w,i)=>{
      const leg=s.convoy.legs[i];
      return btn('wave '+i,w.name+'<small>'+(leg.arrived?'已接回':i<current?'失联':i===current?'进行中':w.start+'–'+(w.start+3)+' 夜')+'</small>',i===wave?'selected':'');
    }).join('');
    const paths=team.paths.map(([label,count,bonus],i)=>{
      const locked=leg.path>=0&&leg.path!==i;
      const future=n===3||i===0?'':' · 每夜多耗 1 粮';
      return btn('path '+i,'<b>'+label+'</b><span>'+count+' 人 · '+E.track(s,n,i).length+' 关</span><small>'+bonus+future+'</small>',i===v.way?'selected':'',locked);
    }).join('');
    const head=between('<b>'+team.name+'　<span class="warn">'+timing+'</span></b>',btn('brief','接应指南','mini'));
    const body=[head,'<div class="waves">'+line+'</div>','<div class="fork">'+paths+'</div>'];
    if(!ready){
      body.push(block(leg.arrived?'<strong>已接回 '+team.paths[leg.path][1]+' 人</strong><p>'+team.paths[leg.path][2]+'</p>':
        n<current?'<p>冰面已经封闭，车队退回了避难所。</p>':'<p>「'+team.radio+'」</p>'));
      body.push('<small>每四夜接应一队，至少接回三队，必须包括曙光号。远征「'+E.roads[n][0]+'」可为本队提前探路。</small>');
      if(leg.arrived&&n<3)body.push(btn('wave '+(n+1),'查看下一队 · '+E.waves[n+1].name));
      if(current<0)body.push(btn('tab 3','前往远征'));
    }else{
      const next=E.terrain[tile]+' · '+leg.step+'/'+tiles.length+' 关';
      const leaders=[tile,E.partners[tile]].map((id,i)=>{
        const option=E.orderInfo(s,path*3,id);
        const label=(i?'替补 ':'主力 ')+E.people[id][0];
        const tip=option?.reason||(!i&&!s.convoy.journal.includes(id)?'有手记':'');
        return btn('person '+id,label+(tip?'<small>'+tip+'</small>':''),'mini'+(who===id?' selected':''),!!option?.reason);
      }).join('');
      body.push(between('<span>前方 <b>'+next+'</b></span>','<div class="flex leaders">'+leaders+'</div>'));
      const options=[0,1,2].map(m=>{
        const o=E.orderInfo(s,v.way*3+m,who);
        if(!o)return '';
        const yes=order?.code===o.code&&(m!==0||order.who===who);
        const loot=o.find&&!o.reason?'<small class="intel">手记《'+o.find[0]+'》 '+E.summary(o.find[2])+'</small>':'';
        const cost=Object.values(o.delta).some(Boolean)?E.summary(o.delta):'无消耗';
        const status=yes?'已安排':o.reason;
        return btn('escort '+o.code,'<span><b>'+o.name+'　+'+o.steps+' 关</b><small>'+o.detail+'</small>'+loot+'</span><span class="fare">'+(status?status+'<small>'+cost+'</small>':cost)+'</span>', 'action tactic'+(yes?' selected':''),!!o.reason||yes);
      });
      body.push('<div class="tactics">'+options.join('')+'</div>');
      const warning=!v.reachable?'此线路已赶不上。'+(leg.path===-1?'可检查另一条路。':''):
        v.remaining>left?'本队需用破冰车才能赶上。':v.remaining===left?'每夜需前进一关，或启用破冰车。':'可等候天气转好再出发。';
      body.push('<small class="'+(v.remaining>left?'warn':'')+'">'+warning+(scouted?' 已侦察，可派其他队员。':' 外勤限主力或替补。')+'</small>');
    }
    body.push('<small>已接回 '+stats.teams+'/4 队 · '+stats.people+'/36 人　额外消耗 '+stats.mouths+' 粮/夜</small>');
    return '<div class="stack escort">'+body.join('')+'</div>';
  }
  function brief(s){
    const v=E.legView(s,wave,path);
    pop('brief','接应指南　/　'+v.wave.name,'让车队赶在封冻前抵达',group([
      block('<p>「'+v.wave.radio+'」</p>'),
      '<p>第 9、13、17、21 夜各来一队，每队有四夜。至少接回三队，最后的曙光号必须进站。错过两队会提前失利。</p>',
      '<p>先选路线，再点一种行动。首次前进后锁定路线，每夜最多安排一次。交班前可替换或撤销；若调电或花费使安排失效，系统会撤销。未排则原地等候。</p>',
      '<p><strong>外勤</strong>　主力或替补离岗一夜，侦察后也可派其他队员。主力只消耗 1 粮，首次带回手记和物资。其他人需 2 粮与器材，风雪再耗 6 热。每少一份粮改扣 5 士气。疲劳不能超过 4 格。</p>',
      '<p><strong>塔台</strong>　借用实验室，研究员休整。极光时耗研低，风雪中耗研高。磁雾需要 2 格科研电，提前远征侦察可降到 1 格。</p>',
      '<p><strong>破冰车</strong>　每队限一次，连过两关。暴雪或白蚀多耗 6 热。物资要在交班前备齐。</p>',
      '<p>直达与绕行带来不同能力，前三队绕行每队每夜多耗 1 粮。每接回一人加 25 分，全部 36 人再奖 200 分，每本手记加 40 分。全员归港并完成新城可解锁「万家灯火」。</p>',
      btn('continue','回到路线图','primary')
    ]));
  }


  function hint(s,x){
    if(x.lethal)return '危险 · 交班将导致'+(s.heat+x.net.heat<=0?'冻结':'士气崩溃');
    if(x.hunger||x.cold)return (x.hunger?'缺粮 −12 ':'')+(x.cold?'低温 −'+x.cold:'')+' 士气';
    if(s.mode==='hard')return '扩建 › 信标 '+s.signal+'/3　守满 14 夜';
    if(s.night===1)return '初始排班已就绪，可直接交班';
    if(s.convoy){
      if(E.closingRisk(s))return '警报 · 车队会错过接应';
      return '已接 '+E.rescueStats(s).teams+' 队 · 至少三队含末队';
    }
    if(s.mode==='long')return '经典模式　使命 '+E.missions(s).filter(Boolean).length+'/3';
    return '守满 7 夜 · 热量、士气须高于零';
  }
  function render(){
    const s=state(),w=E.forecast(s),x=E.estimate(s);
    const focus=document.activeElement?.dataset?.do;
    close();document.body.className='play';$('#pause').hidden=false;
    const labels=['电网','扩建','科研','远征'];
    if(s.convoy)labels.push('接应');
    const tabs=labels.map((v,i)=>btn('tab '+i,v,i===tab?'selected':'')).join('');
    const danger=x.lethal||!!E.closingRisk(s);
    const end=between('<span class="'+(danger?'danger':x.hunger||x.cold?'warn':'small')+'">'+hint(s,x)+'</span>',btn('log','目标'));
    main.innerHTML=vitals(s,x)+'<div class="twocol"><div class="left">'+station(s,w)+roster(s)+'</div>'+
      '<section class="card console stack"><div class="tabs">'+tabs+'</div>'+[grid,workshop,lab,routes,escortPanel][tab](s,w)+
      escortStatus(s)+'<div class="end">'+end+btn('next','交班 · 度过第 '+s.night+' 夜　›',danger?'hot':'primary')+'</div></section></div>';
    $('.land').prepend(sky);draw();
    if(focus)Array.from(main.querySelectorAll('button')).find(b=>b.dataset.do===focus)?.focus({preventScroll:true});
    if(s.result)result();
    else if(s.queue.length)eventWindow();
    else active(true);
  }
  function recap(s){
    return '<div class="history">'+(s.history.map(line=>'<p>'+line+'</p>').join('')||'<p>还未交班。</p>')+'</div>';
  }
  function details(s){
    const stats=['扩建 '+s.built.length+'/3','远征 '+s.found.length+'/3','完成一列研究 '+(E.missions(s)[2]?'✓':'…')];
    const saved=E.rescueStats(s);
    const rescue=s.convoy?block('<strong>接回 '+saved.teams+' 队 · '+saved.people+' / 36 人'+(s.result?'　+'+s.result.rescueScore+' 分':'')+'</strong>'+
      s.convoy.legs.map((leg,n)=>{
        const item=E.waves[n];
        const name=leg.arrived?item.paths[leg.path][0]+' · '+item.paths[leg.path][1]+' 人，'+item.paths[leg.path][2]:
          n<E.sector(s)||s.result?'未能接回':'第 '+item.start+'–'+(item.start+3)+' 夜';
        return '<small>'+item.name+'　'+name+'</small>';
      }).join('')+'<small>额外消耗 '+saved.mouths+' 粮/夜。全员归港并完成新城可解锁万家灯火。</small>'+
      '<details><summary>队员手记　'+s.convoy.journal.length+' / 5</summary>'+E.journals.map(([title,text],i)=>
        '<p>'+(s.convoy.journal.includes(i)?'<b>《'+title+'》</b> '+text:E.people[i][0]+'　派往'+E.terrain[i]+'开路可解锁')+'</p>').join('')+'</details>'):'';
    return group(['<p>'+objective(s)+'</p>',block('热量 '+s.heat+' · 口粮 '+s.food+' · 士气 '+s.hope+'<br>材料 '+s.mat+' · 科研 '+s.rp),rescue,
      s.mode==='long'?'<small>可选使命　'+stats.join('　')+'。第 17 夜起在扩建页完成三项新城工程，解锁极地新城。已建 '+s.city.length+'/3。<br>'+s.charter.map((v,i)=>E.charters[i][v]).join('<br>')+'</small>':
      s.mode==='hard'?'<small>信标 '+s.signal+'/3　共需 35 材料与 25 科研，在扩建页修复。</small>':'<small>第 5 夜起寒潮加深，提前为白蚀储热。</small>']);
  }
  function result(){
    const s=state(),r=s.result;
    const actions='<div class="row">'+btn('home','主菜单')+(s.convoy?btn('retry','同图再战'):'')+btn('start '+s.mode,'再来一局','primary')+'</div>';
    pop('result',r.won?'任务完成　/　'+r.score+' 分':'守住 '+r.survived+' 夜　/　'+r.score+' 分',r.title,
      group(['<p>'+r.reason+'</p>',actions,details(s),recap(s)]));
  }
  function eventWindow(){
    const s=state(),e=E.dilemma(s);
    const options=e.choices.map((o,i)=>{
      const need=o.need!=null&&!s.tech.includes(o.need);
      const text=(need?'需'+E.tech[o.need][0]+'　':'')+(Object.keys(o.delta).length?E.summary(o.delta):'执行');
      return btn('choose '+i,'<span>'+o.name+'</span><small>'+text+'</small>','action',!E.allowed(s,o));
    });
    pop('event','值班电讯　/　待处理 '+s.queue.length+' 项',e.name,group(['<p>'+e.text+'</p>',block(E.keys.map((k,i)=>E.labels[i]+' '+s[k]).join('　')),...options,btn('pause','暂停')]));
  }
  function pause(){
    if(!current||state().result||!['','event','risk'].includes(modal))return;
    // solo.js opens its notes dialog before it dispatches arcade-pause.
    // Never put a second modal above the user's editor.
    const notes=document.querySelector('dialog[open]:not(#overlay)');
    if(notes?.open){
      active(false);
      document.body.classList.toggle('paused',true);
      notes.addEventListener('close',pause,{once:true});
      return;
    }
    const s=state();
    pop('paused','第 '+s.night+' 夜　/　'+(failed?'仅本页保留进度':'进度已保存'),'值守暂停',
      group([btn('continue','继续值守','primary'),btn('rules','值守指南'),btn('restart','重新开始'),btn('home','保存并回主菜单')]));
  }
  function rules(){
    const back=modal==='paused'?'paused':current?'continue':'home';
    pop('rules','07 号科考站　/　值守指南','让炉火撑到天亮',group([
      block('<b>第一次交班</b><p>建议从「暴雪守夜」开始。初始岗位能正常运转。试着选唐野，再选供热，观察顶部热量变化。也可让他回收，攒 12 材料建隔热舱。</p>'),
      '<p>每次交班过一夜。顶部彩色数字预演本夜净变化，已计入上限。热量或士气归零即失败。起初每夜消耗 6 粮，长线中后期增至 7、8 粮。供应不足扣 12 士气，热量低于 20 再扣 8。基础士气每夜 −3，第 9、17 夜起压力加重。</p>',
      '<p>电网每夜刷新。先减再加，断电时该岗位自动休整。降载优先切断科研，其次培育。每位工作者累积 1 格疲劳，3 格时个人产出减半向上取整，4 格强制转休整。休整消除 2 格疲劳。</p>',
      '<p>扩建、科研和紧急调度即时生效。远征会带走选中的队员，回来后触发抉择。长线第 9、17 夜进入新阶段。挑战要在末夜交班前修好信标。</p>',
      '<p>新长线第 9 夜起，在「接应」中选路线，安排外勤、塔台或破冰车。每四夜接应一队，至少接回三队，末队必接。出发前可随时打开路线图预览。</p>',
      '<small>选人 1–5　切换面板 Q W E R　接应 T　交班 Enter　暂停 Esc　随手记 B。按钮获得焦点时 Enter 操作按钮。每个模式自动保留最近一局。</small>',
      btn(back,'知道了','primary')]));
    window.ArcadeSolo?.guide?.('#caption');
  }
  function command(cmd,i,j){
    if(cmd==='sound'){
      sound=!sound;write('sound',sound?'on':'off');$('#audio').textContent='音效 · '+(sound?'开':'关');ring();return;
    }
    ring();
    if(cmd==='rules')return rules();
    if(cmd==='archive')return archive();
    if(cmd==='home')return home();
    if(cmd==='start'||cmd==='resume')return launch(i,cmd==='resume');
    if(!current)return;
    const s=state();
    if(cmd==='retry'&&s.result&&s.convoy)return launch('long',false,s.seed);
    if(cmd==='pause'||cmd==='paused'){if(cmd==='paused')modal='';return pause()}
    if(cmd==='continue')return render();
    if(cmd==='restart')return pop('restart','放弃当前进度','重新开始本任务？',group(['<p>此任务的现有存档将被覆盖，最佳纪录保留。</p>','<div class="row">'+btn('paused','取消')+btn('start '+s.mode,'重新开始','hot')+'</div>']));
    if(cmd==='log')return pop('log',E.modes[s.mode][0],'任务与战报',group([details(s),recap(s),btn('continue','回到基地','primary')]));
    if(cmd==='person'){who=i;return render()}
    if(cmd==='tab'){
      if(i===4&&s.convoy)inspectWave(s,Math.max(0,E.sector(s)));
      else tab=i;
      return render();
    }
    if(cmd==='wave'){inspectWave(s,i);return render()}
    if(cmd==='path'){
      path=i;
      if(wave===E.sector(s)&&E.planned(s)&&E.planned(s).path!==path){
        current.run('hold');store();msg('路线已切换，请重新安排接应');
      }
      return render();
    }
    if(cmd==='brief')return brief(s);
    if(cmd==='next'){
      const x=E.estimate(s),warning=E.closingRisk(s);
      if(x.lethal)return pop('risk','不可逆操作','本夜将失守',group(['<p>'+hint(s,x)+'。可调整供电、排班或使用紧急调度。</p>',btn('continue','返回调整','primary'),btn('confirm','仍然交班')]));
      if(warning)return pop('risk','接应预警','车队还在等候',group(['<p>'+warning+'</p>',btn('wave '+E.sector(s),'返回安排接应','primary'),btn('confirm','仍然交班')]));
    }
    if(cmd==='confirm')cmd='next';
    if(cmd==='job'){j=i;i=who}
    if(cmd==='trip')j=who;
    if(cmd==='escort')j=who;
    const order=E.planned(s),before=E.sector(s);
    if(current.run(cmd,i,j)){
      if(E.sector(s)!==before)inspectWave(s,E.sector(s));
      store();render();
      if(s.result)ring(s.result.won?'win':'loss');
      else if(s.queue.length)ring('event');
      else if(cmd==='next')ring('next');
      else if(order&&!E.planned(s)&&cmd!=='hold')msg('资源或电力不足，今夜的接应安排已撤销');
      else if(['build','tech','trip','supply','signal','city'].includes(cmd))msg(s.history[0]);
      if(cmd==='next'&&matchMedia('(max-width:1050px), (max-aspect-ratio:6/5)').matches)window.scrollTo(0,0);
    }else msg('当前条件不足');
  }
  app.addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(!b){
      const hit=e.target.closest('g.trackpick');
      if(hit&&tab===4&&!overlay.open)command('path',Number(hit.dataset.route));
      return;
    }
    if(b.disabled)return;
    const [cmd,i,j]=b.dataset.do.split(' ');
    command(cmd,['resume','start'].includes(cmd)?i:Number(i),Number(j));
  });
  overlay.addEventListener('cancel',e=>{
    e.preventDefault();
    if(modal==='event')pause();
    else if(modal==='result'||modal==='archive')home();
    else if(modal==='rules')overlay.querySelector('button').click();
    else if(modal==='restart')command('paused');
    else render();
  });
  window.addEventListener('keydown',e=>{
    if(!current||e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
      document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true]'))return;
    const index=['KeyQ','KeyW','KeyE','KeyR',...(state().convoy?['KeyT']:[])].indexOf(e.code);
    if(index!==-1)command('tab',index);
    else if(/^[1-5]$/.test(e.key))command('person',Number(e.key)-1);
    else if(e.key==='Escape'){e.preventDefault();pause()}
    else if(e.key==='Enter'&&!e.target.closest?.('button,a')){e.preventDefault();command('next')}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('#audio').textContent='音效 · '+(sound?'开':'关');
  home();
})();
