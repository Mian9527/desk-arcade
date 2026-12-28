'use strict';
(()=>{
  const E=window.MuseumEngine, $=id=>document.getElementById(id);
  const {time,methods}=E;
  // Some browsers share localStorage across file: URLs. Never resume a different copy.
  const copy=location.protocol==='file:'?':'+location.pathname:'';
  const store=ArcadeKit.store('museum'+copy), file='arcade.museum.silver-v1'+copy;
  const labels={A:'影像',B:'记录',C:'物证',D:'询问',E:'追问'};
  const shapes={
    scene:'M3 20V6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
    people:'M12 21H2v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2h-3M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7M17 14q5 1 5 7h-3',
    book:'M4 20V4q0-2 2-2h14v16H6q-2 0-2 2t2 2h14M9 2v16M13 7h4',
    report:'M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19l-5 1M15 5l4 4M13 21h8',
    A:'M2 6h14v12H2zM16 10l6-4v12l-6-4M6 10h2',
    B:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    C:'M20 10A8 8 0 0 0 4 10v3M6 19c3-4-1-13 6-13 9 0 2 10 8 12M9 21c4-7 1-11 3-11s0 6 4 11M20 13l1 1',
    D:'M3 4h18v13h-9l-6 4v-4H3zM7 9h10M7 13h6',
    E:'M3 4h18v13h-9l-6 4v-4H3zM10 9a2 2 0 1 1 3 2l-1 1M12 14h.1',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    check:'M4 12l5 5L20 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'
  };
  const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${shapes[k]}"/></svg>`;
  const photo=i=>`<span aria-hidden="true" class="photo p${i}"></span>`;
  const btn=(action,html,cls='',attrs='')=>`<button type="button" data-action="${action}" class="${cls}" ${attrs}>${html}</button>`;
  const on=b=>`aria-pressed="${b}"`;
  const select=(id,name,pairs,value)=>`<label>${name}<select id="${id}">${pairs.map(([v,l])=>`<option value="${v}" ${v===value?'selected':''}>${l}</option>`).join('')}</select></label>`;
  const shared=location.pathname.endsWith('/shared.html');
  let selected='silver',difficulty='normal',team,me,connected,marks,simulation,toolPerson=0;
  let minutes=[],rooms=[];
  const place=[[50,46],[50,13],[84,46],[16,46],[50,82],[18,14]];
  let state,v,page,filter,subject,draft,notes,delta,pinned,compare,stamp,playing,saved,warning='';
  let sound=store.get('sound',true)===true;
  const beep=(hz=420)=>ArcadeKit.beep(hz,.065,'sine',.035,sound);
  const lookup=id=>v.items.find(i=>i.id===id);
  const found=id=>v.log.find(i=>i.id===id);
  const title=id=>lookup(id).label;
  const slot=()=>selected==='silver'?file:file+'.'+selected;
  const teamSlot='arcade.museum.personal';
  function persist(){
    const local={notes,delta,draft,pinned,compare,marks,simulation};
    if(shared){
      try{sessionStorage.setItem(teamSlot,JSON.stringify({match:team.match,me,...local}))}
      catch{ArcadeKit.toast('本标签页无法保存私人笔记')}
      return;
    }
    saved={game:E.save(state),...local};
    try{localStorage.setItem(slot(),JSON.stringify(saved))}
    catch{warning='此处无法写入存档，离开页面后进度可能丢失';ArcadeKit.toast(warning)}
  }
  function load(record){
    if(!shared){
      const seed=selected==='night'?Math.floor(Math.random()*0xffffffff)+1:1;
      state=record?E.restore(record.game):E.create(selected,seed,difficulty);
      if(state.id!==selected)throw Error('存档与所选案件不符');
      v=E.view(state);
    }
    minutes=Array.from({length:v.span[1]-v.span[0]+1},(_,i)=>[i+v.start,time(i+v.start)]);
    rooms=E.rooms.slice(0,v.travel.length);
    const d=shared&&team.mine?team.mine:record?.draft;
    draft={who:[0,1,2,3].includes(d?.who)?d.who:null,
      how:[0,1,2].includes(d?.how)?d.how:null,when:minutes.some(([m])=>m===d?.when)?d.when:null,
      cite:v.log.filter(x=>Array.isArray(d?.cite)&&d.cite.includes(x.id)).map(x=>x.id)};
    notes=typeof record?.notes==='string'?record.notes.slice(0,2000):'';
    delta=Number.isInteger(record?.delta)&&Math.abs(record.delta)<=15?record.delta:0;
    pinned=found(record?.pinned)?.id||v.log.at(-1)?.id;
    compare=found(record?.compare)?.id;
    marks=v.log.filter(x=>Array.isArray(record?.marks)&&record.marks.includes(x.id)).map(x=>x.id);
    simulation=v.people.map((_,i)=>{
      const r=record?.simulation?.[i],ok=n=>Number.isInteger(n)&&n>=0&&n<rooms.length;
      return {from:ok(r?.from)?r.from:1,to:ok(r?.to)?r.to:0,
        minute:minutes.some(([m])=>m===r?.minute)?r.minute:0};
    });
    filter='A';subject=toolPerson=0;stamp=v.start;
  }
  function choose(id){
    selected=E.files.some(f=>f.id===id)?id:'silver';
    saved=null;warning='';
    try{
      const raw=localStorage.getItem(slot());
      if(raw){
        const record=JSON.parse(raw);load(record);saved=record;
        if(selected==='night')difficulty=state.mode;
      }
    }catch{warning='上次存档无法读取，开始调查将创建新案卷'}
    home();
  }
  function home(){
    stop();$('sheet').close();
    if(shared){parent.document.getElementById('menu').click();return}
    $('home').hidden=$('hall').hidden=false;
    $('menuBtn').hidden=$('play').hidden=true;
    $('desk').replaceChildren();
    const entry=E.files.find(f=>f.id===selected);
    $('casePicker').value=selected;
    $('modeRow').hidden=selected!=='night';
    $('difficulty').value=difficulty;
    $('intro').textContent=entry.intro;
    $('resume').hidden=!saved;
    $('resume').textContent=saved?.game.report?'查看结案回放':'继续调查';
    $('start').textContent=selected==='night'?'抽取新案':saved?'重新调查':'开始调查';
    $('start').classList.toggle('primary',!saved);
    const status=saved?(saved.game.report?'已结案 · 回放已保存':'已归档 '+saved.game.ids.length+' 份证据 · 自动存档'):
      (selected==='silver'?'12 点行动力':entry.theme)+'　·　不限时　·　自动存档';
    const activeMode=saved&&selected==='night'?{relaxed:'宽松',normal:'普通',expert:'严谨'}[state.mode]+'存档 · ':'';
    $('fileStatus').textContent=warning||activeMode+status;
    ArcadeSolo.active(false);
    window.scrollTo(0,0);
  }
  function openCase(record){
    $('sheet').close();load(record);
    $('home').hidden=$('hall').hidden=true;
    $('menuBtn').hidden=$('play').hidden=false;
    persist();nav(v.result?'review':'scene');
    ArcadeSolo.active(!v.result);beep(360);
  }
  function nav(id){
    stop();page=id;render();
    window.scrollTo(0,0);
  }
  function hud(){
    $('number').textContent=v.number;
    $('caseTitle').textContent=v.title;
    $('meter').innerHTML=v.result?`<b>结案 · ${v.result.rank} 级</b>${v.result.score} 分`:
      `<div>行动力 <b>${Math.max(0,v.points)}</b> / ${v.budget} ${v.points<0?`<em>已追加 ${-v.points} 点</em>`:''}</div>
      <div class="ticks">${Array.from({length:v.budget},(_,i)=>`<i class="${i<v.points?'full':''}"></i>`).join('')}</div>`;
    const tabs=v.result?{review:'结案报告',replay:'时间回放',archive:'全部证据'}:{scene:'现场',people:'口供',book:'证据册',report:'指认'};
    $('views').innerHTML=Object.entries(tabs).map(([k,label])=>
      btn('nav:'+k,icon(({review:'report',replay:'clock',archive:'book'})[k]||k)+label+(k==='book'?`<small>${v.log.length}</small>`:''),'tab '+k,on(page===k))).join('');
  }
  function render(){
    const before=document.activeElement?.dataset.action;
    const scrolls=['.checklist','.moments','.leads'].map(sel=>[sel,document.querySelector(sel)?.scrollTop]);
    hud();
    $('desk').innerHTML=({scene,people,book,report,review,replay,archive})[page]();
    if($('notes'))$('notes').value=notes;
    if($('noteCopy'))$('noteCopy').textContent=notes;
    if(page==='replay')seek(stamp);
    for(const [sel,top] of scrolls){
      const list=document.querySelector(sel);
      if(list&&top)list.scrollTop=top;
    }
    if(before)document.querySelector(`#play [data-action="${before}"]`)?.focus({preventScroll:true});
  }
  function plan(replaying=false){
    const cells=rooms.map((label,i)=>{
      const selected=i===filter;
      return replaying?`<span class="location loc${i}">${label}</span>`:
        btn('room:'+i,label,'location loc'+i,on(selected));
    });
    return `<div class="plan${rooms.length===6?' annex':''}" aria-label="博物馆区域与最短通行时间">
      <img src="map.webp" draggable="false" alt="银厅居中，北大厅、东修复室、西摄影棚、地下设备室各有一条通道通往银厅">
      ${rooms.length===6?'<i class="spur" aria-hidden="true"></i>':''}${cells.join('')}
      ${rooms.slice(1).map((r,i)=>`<span class="distance way${i+1}" aria-label="${r}到${i===4?"北大厅":"银厅"} ${i===4?1:v.travel[i+1]} 分钟">${i===4?1:v.travel[i+1]}</span>`).join('')}
      <div class="legend">${rooms.length===6?'通行分钟':'通行时间'}<small>单位 · 分钟</small></div>
      <span class="compass" aria-hidden="true">N<i></i></span>
      ${replaying?v.people.map((p,i)=>`<span class="pin" id="pin${i}">${photo(i)}</span>`).join(''):''}
    </div>`;
  }
  function listItem(i){
    const seen=found(i.id);
    return btn('item:'+i.id,`<small>${i.id}</small><span>${i.label}${i.locked?`<small>需 ${i.needs.join(' 或 ')}</small>`:''}</span>
      <strong>${seen?icon('check')+'回看':i.locked?icon('lock')+'待解锁':i.cost+' 点'}</strong>`,
      'lead'+(seen?' read':'')+(i.locked?' pending':''));
  }
  function scene(){
    const zone=typeof filter==='number';
    const items=v.items.filter(i=>zone?i.room===filter:i.id[0]===filter);
    return `<div class="split">
      <section class="left">
        <div class="blueprint frame">
          <div class="line"><h3>临江艺术博物馆</h3><div>${btn('tools','推演台','plain')}${btn('hints','提示','plain')}${btn('rules','案情与规则','plain')}</div></div>
          ${plan()}
          <p class="mapHelp">${icon('search')}点区域查证 · ${rooms.length===6?'典藏库经北厅到银厅':'外围往来必经银厅'}</p>
        </div>
        <div class="suspects">${v.people.map((p,i)=>btn('person:'+i,photo(i)+`<span>${p.name}<small>${p.job}</small></span>`,'profile')).join('')}</div>
      </section>
      <section class="file frame">
        <div class="brief">
          <div class="line"><b>案情简报</b><small>${v.id==='silver'?'10 月 17 日　20:23':'20:00 — 20:14'}</small></div>
          <p>${v.brief}</p>
        </div>
        <div class="line heading"><h3>${zone?rooms[filter]+' · ':''}调查项目</h3>
          ${zone?btn('filter:A','取消区域筛选','plain'):`<small>确认后扣点，回看免费</small>`}</div>
        <div class="filters">${Object.entries(labels).map(([k,n])=>btn('filter:'+k,icon(k)+n,'',on(k===filter))).join('')}</div>
        <div class="leads">${items.map(listItem).join('')}</div>
        <div class="bottom">${icon('book')} ${v.log.length?btn('seen:'+v.log.at(-1).id,'最近归档　'+title(v.log.at(-1).id)+'　›','plain'):'可先点人物查看免费口供'}</div>
      </section>
    </div>`;
  }
  function people(){
    const p=v.people[subject],d=lookup('D'+(subject+1)),e=lookup('E'+(subject+1));
    return `<div class="split files">
      <div class="portraits">${v.people.map((x,i)=>btn('person:'+i,photo(i)+`<span>${x.name}<small>${x.job}</small></span>`,'portrait',on(i===subject))).join('')}</div>
      <section class="file frame interview">
        <div class="line"><h3>询问笔录</h3><small>人员档案 / 0${subject+1}</small></div>
        <h2>${p.name} <small>${p.job}</small></h2><p>${p.bio}</p>
        <div class="statement"><b>初步口供 · 未核实</b><blockquote>“${p.say}”</blockquote></div>
        ${[d,e].map(x=>listItem(x)+(found(x.id)?`<p class="transcript">${found(x.id).text}</p>`:'')).join('')}
        <p class="tip">说谎可能另有原因。口供中的时间和位置，需要找独立记录核对。</p>
      </section>
    </div>`;
  }

  function exhibit(id){
    if(v.id!=='silver')return '';
    // Reproduce original readings, without filling in any deductions.
    const grid={
      A6:[['信号','标准时间','银厅角标'],['闭馆铃','20:00','19:57'],['报时音','20:15','20:12']],
      B1:[['时间','卡片','读取结果'],['20:06','唐昊','东门失败'],['20:11','顾遥','东门成功'],['20:13','沈宁','地下成功']],
      C1:[['时间','机械计数'],['19:55','381'],['20:18','382']]
    }[id];
    if(!grid)return '';
    return `<table class="reading" aria-label="原始记录">${grid.map((cells,i)=>`<tr>${cells.map(c=>i?`<td>${c}</td>`:`<th>${c}</th>`).join('')}</tr>`).join('')}</table>`;
  }
  function evidence(id){
    const row=found(id);
    return `<article class="original">
      <div class="line"><b>${id}　${title(id)}</b><small>${labels[id[0]]} / 已归档</small></div>
      <p>${row.text}</p>${exhibit(id)}
    </article>`;
  }
  function book(){
    const film=found('A1'),rawMinute=film?Number(film.stamps[0].slice(3,5)):0;
    const entries=v.id!=='silver'?[[0,v.opening],[14,'巡检发现失窃']]:[[-5,'现场封柜'],[0,'博物馆闭馆'],[13,'中央收到警报'],[18,'发现失窃']];
    for(const l of v.log){
      if(!l.stamps.length)entries.push([99,title(l.id),l.id]);
      for(const t of l.stamps)entries.push([typeof t==='number'?t:rawMinute+delta,title(l.id),l.id,typeof t==='string'?t:null]);
    }
    const rows=entries.sort((a,b)=>a[0]-b[0]).map(([n,label,id,raw])=>{
      const html=`<time>${n===99?'无时标':time(n)}</time><span>${id?(marks.includes(id)?'★ ':'')+id+'　':''}${label}${raw?' · 试算':''}</span>`;
      return id?btn('pin:'+id,html,'moment',on(id===pinned)):`<div class="moment">${html}</div>`;
    }).join('');
    const correction=found('A1')?`<div class="clockbox">
      <b>${icon('clock')}银厅监控 · 手动校时</b>
      ${select('delta','原始 '+time(rawMinute)+' 加上',Array.from({length:31},(_,i)=>[i-15,(i>15?'+':'')+(i-15)+' 分钟']),delta)}
      <strong>${time(rawMinute+delta)}</strong>
    </div>`:'';
    return `<div class="split ledger">
      <section class="file frame"><div class="line"><h3>时间索引</h3><small>${v.log.length} 份证据</small>${btn('tools','推演台','plain')}</div>
        <div class="moments">${rows}</div>
      </section>
      <section class="file frame notebook">
        ${compare&&compare!==pinned?`<div class="line"><b>对照材料</b>${btn('compare','取消对照','plain')}</div>`+evidence(compare):''}
        ${pinned?evidence(pinned)+`<div class="line">${btn('cite:'+pinned,draft.cite.includes(pinned)?'✓ 已列入指认 · 点击移除':'列入指认证据','cite',on(draft.cite.includes(pinned)))}
          ${btn('star:'+pinned,marks.includes(pinned)?'★ 已标星':'☆ 标星','plain',on(marks.includes(pinned)))}
          ${shared?postButton(pinned):''}
          ${!compare||compare===pinned?btn('compare',compare?'取消对照':'固定对照','secondary',on(!!compare)):''}</div>`:''}
        ${compare===pinned&&compare?'<p class="tip">已固定本份材料，点选时间索引中的另一条记录来对照。</p>':''}
        ${pinned?'':
          '<h3>还没有调查记录</h3><p>在现场查到的材料会按时间自动排列。没有时间标记的排在末尾。</p>'}
        ${correction}
        <label for="notes">我的笔记 <small>只保存在本机</small></label>
        <textarea id="notes" rows="6" maxlength="2000" placeholder="哪些记录互相印证？哪些只是推测？"></textarea>
        <div class="line">${btn('rules','查看规则','plain')}${btn('nav:scene','返回现场','secondary')}</div>
      </section>
    </div>`;
  }
  function hints(level){
    const text=level?(shared?team.tip.text:E.hint(state,level)):
      '按需要选择提示。先看方向，再缩小范围。不会扣行动力，也不会替你填写答案。';
    dialog('调查提示',`<p id="advice">${text}</p>`,
      ['看方向','看分类','建议下一步'].map((label,i)=>btn('hint:'+(i+1),label,'secondary',on(i+1===level))).join(''));
  }
  function toolsPanel(){
    const r=simulation[toolPerson],options=rooms.map((n,i)=>[i,n]);
    dialog('路线推演台',`<p class="tip">每人一条假设，拖动出发时间试算。这里只做路程计算，不会核对真相。</p>
      <div class="peopleTools">${v.people.map((p,i)=>btn('personTool:'+i,p.name,'',on(i===toolPerson))).join('')}</div>
      <div class="travelTools">${select('fromRoom','出发',options,r.from)}${select('toRoom','前往',options,r.to)}</div>
      <label for="testMinute">出发时间　<b id="depart"></b></label>
      <input type="range" min="${v.start}" max="${v.span[1]}" id="testMinute" value="${r.minute}">
      <p class="original" id="arrival" role="status"></p>
      <small>${rooms.length===6?'典藏库与北大厅相距 1 分钟。':''}外围各厅经银厅相连。刚好走完也算可达。</small>`);
    function change(){
      r.from=Number($('fromRoom').value);r.to=Number($('toRoom').value);r.minute=Number($('testMinute').value);
      const n=E.distance(v.travel,r.from,r.to);
      $('depart').textContent=time(r.minute);
      $('testMinute').setAttribute('aria-valuetext',time(r.minute));
      $('arrival').textContent=`${v.people[toolPerson].name}从${rooms[r.from]}到${rooms[r.to]}至少需要 ${n} 分钟，最早 ${time(r.minute+n)} 到达。${r.minute+n>v.span[1]?'已晚于发现失窃的时间。':''}`;
      persist();
    }
    for(const k of ['fromRoom','toRoom','testMinute'])$(k).oninput=change;
    change();
  }

  // The parent owns the socket. Each frame keeps its own reading position,
  // tentative route and notes. No local engine is created in a shared frame.
  let waitingFor=null;
  function issue(action,data={}){
    if(!connected){ArcadeKit.toast('有队员正在重连，请稍候');return}
    parent.ArcadeRender.investigate({action,...data,version:team.version,round:team.round});
  }
  const postButton=id=>btn('post:'+id,team.pins[me]===id?'取消置顶':'置顶到协作板','plain');
  const seat=i=>(i===me?'我 · ':'')+(i+1)+' 号';
  function board(){
    const role={2:['设备与物证','人物与路线'],3:['设备与校时','物证与路线','口供与追问'],4:['现场物证','设备与校时','口供与追问','时间与路线']};
    const cards=team.voted.map((voted,i)=>{
      const pin=team.pins[i],want=team.suggestions[i];
      return `<article class="original"><div class="line"><b>${seat(i)}　${role[team.voted.length][i]}</b><small>${voted?'已提交':'已查 '+team.authors.filter(x=>x===i).length+' 项'}</small></div>
        ${want?btn('item:'+want,'建议查　'+want+' '+title(want),'plain'):''}
        ${pin?btn('item:'+pin,'已置顶　'+pin+' '+title(pin),'plain'):''}</article>`;
    }).join('');
    dialog('协作板',`<section id="sharedPosts">${cards}</section><p>分工仅供参考。调查前可发建议，查到的原件可置顶。个人笔记与试算不会共享。</p>`);
  }
  function teamBar(){
    const bar=$('teamBar');bar.hidden=!!v.result;
    if(v.result)return;
    const signal=team.suggestions.filter(Boolean).map(id=>'查 '+id).concat(team.pins.filter(Boolean).map(id=>'★ '+id));
    const status=!connected?'等待队员重连':team.reports?'已收齐意见，请核对指认':team.voted.some(Boolean)?
      '已提交 '+team.voted.filter(Boolean).length+' / '+team.voted.length:'全队共享行动力';
    bar.innerHTML=`<b>${seat(me)}</b><span>${status}</span>${btn('board','协作板'+(signal.length?' · '+signal.join(' / '):''),'plain')}`;
  }
  function compareVotes(votes){
    const rows=[
      ['人物',r=>v.people[r.who].name],
      ['时间',r=>time(r.when)],
      ['手法',r=>methods[r.how]],
      ['证据',r=>[...r.cite].sort().join('、')||'未引用']
    ];
    return '<dl class="compareVotes">'+rows.map(([key,read])=>{
      const values=[...new Set(votes.map(read))],same=values.length===1;
      const details=key==='证据'&&!same?
        '共同引用 '+votes[0].cite.filter(id=>votes.every(r=>r.cite.includes(id))).length+' 份':values.join(' / ');
      return `<div><dt>${key}</dt><dd>${details}</dd><dd class="${same?'same':'different'}">${same?'一致':'有分歧'}</dd></div>`;
    }).join('')+'</dl>';
  }
  function consensus(){
    const visible=team.reports;
    const list=(visible||[team.mine]).map((r,i)=>{
      const chosen=team.endorsements[me]===i,agreed=team.endorsements.filter(x=>x===i).length;
      return `<article class="original">
        <div class="line"><b>${visible?seat(i):'我的独立意见'}</b>
        ${visible?btn('endorse:'+i,chosen?'撤销确认':'确认此份 · '+agreed+' / '+team.voted.length,chosen?'secondary':'primary',
          `aria-label="${chosen?'撤销对':'确认 '}${i+1} 号的意见${chosen?'的确认':''}"`):''}</div>
        <p>${summary(r)}</p>
        <div class="voteEvidence"><small>${r.cite.length?'引用':'未引用证据'}</small>${r.cite.map(id=>btn('item:'+id,id,'plain',`title="${title(id)}"`)).join('')}</div>
      </article>`;
    }).join('');
    return `<div class="split agreement"><section class="file frame"><h3>${visible?'对照各人意见':'等待队友独立提交'}</h3>
      <p>${visible?'请全队确认同一份意见，包含所引用的证据。最后一人确认后立即结案。':'所有人交卷后才会公开各自判断。可继续查看材料或撤回自己的意见。'}</p>
      ${visible?compareVotes(visible):''}
      <p class="tip">撤回会取消全队确认。若再调查新材料，所有人都要重新交卷。</p>
      <div class="line">${btn('tools',icon('clock')+' 路线推演台','plain')}${btn('board','查看协作板','plain')}</div>
      <div class="line">${btn('withdraw','撤回并修改','secondary')}${btn('nav:book','查阅证据册','plain')}</div>
      </section><section class="file frame">${list}</section></div>`;
  }
  function sync(next,seatNumber,present){
    const initial=!team||team.match!==next.match,previous=team;
    team=next;v=team.view;me=seatNumber;connected=present;
    if(initial){
      let record;
      try{record=JSON.parse(sessionStorage.getItem(teamSlot))}catch{}
      load(record?.match===next.match&&record.me===me?record:null);
      $('play').hidden=false;waitingFor=null;
      nav(v.result?'review':team.mine?'report':'scene');
    }else if(v.result&&!previous.view.result){
      $('sheet').close();stop();nav('review');
    }else if(!v.result){
      const bought=team.round!==previous.round;
      const submitting=!previous.mine&&team.mine;
      const reading=$('sheet').open;
      const item=waitingFor;if(bought)waitingFor=null;
      const purchase=reading&&$('sheet').querySelector('[data-action^="buy:"]');
      if(purchase&&!bought&&previous.voted.some(Boolean)!==team.voted.some(Boolean))
        openItem(purchase.dataset.action.slice(4));
      if(bought){
        if(reading&&(purchase||$('sheet').querySelector('[data-action="ballot"],#advice')))$('sheet').close();
        if(item&&found(item)&&team.authors.at(-1)===me){pinned=item;openItem(item);beep(680)}
        else ArcadeKit.toast('队友已归档 '+title(v.log.at(-1).id)+(previous.voted.some(Boolean)?'，请重新提交意见':''));
        if(!pinned)pinned=v.log.at(-1).id;
      }
      if(submitting||(!team.reports&&previous.reports&&$('sheet').querySelector('[data-action^="agree:"]')))$('sheet').close();
      if(team.tip&&$('advice')&&JSON.stringify(previous.tip)!==JSON.stringify(team.tip))hints(team.tip.level);
      if($('sharedPosts')&&$('sheet').open)board();
      if(bought&&page==='book'&&document.activeElement===$('notes')){
        const input=$('notes'),range=[input.selectionStart,input.selectionEnd],top=input.scrollTop;
        render();$('notes').focus({preventScroll:true});$('notes').setSelectionRange(...range);$('notes').scrollTop=top;
      }else if(bought||page==='report'&&(team.mine||previous.mine))render();
    }
    teamBar();persist();
  }

  function report(){
    if(shared&&team.mine)return consensus();
    return `<div class="split accusation">
      <section class="file frame">
        <div class="line"><h3>指认报告</h3><small>提交前可随时修改</small></div>
        <h4>谁取走了${v.object}？<small>30 分</small></h4>
        <div class="pickPeople">${v.people.map((p,i)=>btn('who:'+i,photo(i)+p.name,'',on(draft.who===i))).join('')}</div>
        <h4>实际取走时间<small>20 分</small></h4>
        ${select('when','标准时间',[['','选择分钟'],...minutes],draft.when??'')}
        <h4>怎样开启展柜？<small>20 分</small></h4>
        <div class="methods">${methods.map((name,i)=>btn('how:'+i,name,'',on(draft.how===i))).join('')}</div>
        ${notes?'<details><summary>查阅笔记</summary><p id="noteCopy"></p></details>':''}
        <div class="line">${btn('nav:scene','继续调查','plain')}${btn('confirm','核对指认','primary')}</div>
      </section>
      <section class="file frame">
        <div class="line"><h3>证据链 · ${draft.cite.length} 份</h3><small>30 分</small></div>
        <p class="tip">勾选能共同证明三项指认的材料。必须排除所有其他可能，才能获得证据分。</p>
        <div class="checklist">${v.log.map(l=>`<label class="evidenceCheck"><input type="checkbox" value="${l.id}" ${draft.cite.includes(l.id)?'checked':''}><span><b>${l.id}　${title(l.id)}</b>${l.text}</span></label>`).join('')||'<p>还没有证据，可以返回现场调查。</p>'}</div>
      </section>
    </div>`;
  }
  function summary(r){return v.people[r.who].name+'　'+time(r.when)+'　'+methods[r.how]}
  function auditProof(){
    const {audit,report,all}=v.result;
    const ids=audit.count===1?report.cite:audit.example;
    const list=ids.map(id=>{
      const row=all.find(i=>i.id===id);
      const status=report.cite.includes(id)?'已引用':found(id)?'已查未引用':'未查';
      return `<details><summary>${id}　${row.label}<small>${status}</small></summary><p>${row.text}</p></details>`;
    }).join('');
    const extra=audit.extra?'补齐下列材料还需 '+audit.extra+' 点行动力。':'原件已经全部查到，可对照引用项。';
    dialog('证据复核',`<section class="caseAudit">
      <p>只按所引的 ${report.cite.length} 份材料，人物、时间和手法共有 <b>${audit.count}</b> 种可能。</p>
      ${audit.counterexample?`<article class="original">所引材料还无法排除<p>${summary(audit.counterexample)}</p></article>`:''}
      <p>${audit.counterexample?'下面是一套完整的取证方案。'+extra:'所引材料已足以唯一确定真相。'}</p>
      ${list}
    </section>`);
  }
  function review(){
    const r=v.result;
    return `<div class="split review">
      <section class="file frame tally">
        <div class="line"><h3>结案评定</h3><b>${v.number}　/　临江</b></div>
        <div class="score"><span>${r.rank}</span><div><strong>${r.score} 分</strong><p>${r.parts[0]===0?'指认有误':r.parts[3]?'证据确凿':r.parts[1]&&r.parts[2]?'证据不足':'部分还原'}</p></div></div>
        <p>${shared?"共同指认":"你的指认"}　${summary(r.report)}</p>
        <div class="breakdown">${['人物','时间','手法','证据链'].map((name,i)=>`<span>${name}<strong>${r.parts[i]}</strong></span>`).join('')}</div>
        <p class="tip">${r.cost?'追加调查扣 '+r.cost+' 分。':'剩余 '+Math.max(v.points,0)+' 点行动力。'}${r.gaps.length?'已选材料还不能锁定'+r.gaps.join('、')+'。':r.parts[3]?'所引材料只允许一种解释。':'对照证据与指认，三项正确才计证据分。'}</p>
        ${r.score===100&&r.rank==='A'?'<small>满分且至少保留 2 点行动力才能获得 S 级。</small>':''}
        <div class="line finalTools">${btn('audit','证据复核','secondary')}${shared?btn('nav:archive','查看全部证据','plain'):btn('menu','返回菜单','plain')+btn('restart',selected==='night'?'抽取新案':'重新调查','secondary')}</div>
      </section>
      <section class="file frame truth">
        <div class="line"><h3>案件真相</h3><small>已结案</small></div>
        <div class="culprit">${photo(r.truth.who)}<h2>${summary(r.truth)}</h2></div>
        <p>${r.explain}</p><p>${r.after}</p>
        ${btn('nav:replay','回放当晚经过','primary')}
      </section>
    </div>`;
  }
  function replay(){
    return `<div class="split replay">
      <section class="blueprint frame">
        <div class="line"><h3>现场还原</h3><b id="playTime"></b></div>
        ${plan(true)}
        <div class="scrub">${btn('prev','−1 分','plain')}<input type="range" min="${v.start}" max="${v.span[1]}" value="${stamp}" id="scrub" aria-label="回放分钟">${btn('next','+1 分','plain')}</div>
      </section>
      <section class="file frame">
        <div class="line"><h3>当晚经过</h3>${btn('run','自动播放','secondary','id="run"')}</div>
        <div id="locations"></div>
        <div class="events">${v.result.events.map(([m,r,text],i)=>btn('seek:'+m,`<time>${time(m)}</time><span>${text}</span>`,'event',`id="event${i}"`)).join('')}</div>
      </section>
    </div>`;
  }
  function seek(n){
    stamp=Math.max(v.start,Math.min(v.span[1],n));
    $('playTime').textContent=time(stamp);$('scrub').value=stamp;
    $('scrub').setAttribute('aria-valuetext',time(stamp));
    const active=v.result.events.findLastIndex(([m])=>m<=stamp);
    v.result.events.forEach((_,i)=>$('event'+i).setAttribute('aria-pressed',i===active));
    const slots=new Map();
    const moves=v.result.paths.map(path=>E.position(path,stamp));
    const track=m=>m.room===null?'way'+(m.from||m.to):'room'+m.room;
    $('locations').innerHTML=moves.map((m,i)=>{
      const {room,from,to,progress}=m;
      const key=track(m),pin=$('pin'+i),count=slots.get(key)??0;
      slots.set(key,count+1);
      const pos=place[from].map((a,j)=>a+(place[to][j]-a)*progress);
      const spread=moves.filter(other=>track(other)===key).length-1;
      const lane=(count-spread/2)*(matchMedia('(max-width:540px)').matches?8.5:6.5);
      const horizontal=room===null&&[2,3].includes(from||to);
      pin.style.left=pos[0]+(horizontal?0:lane)+'%';
      pin.style.top=pos[1]+(horizontal?lane*4/3:0)+'%';
      const text=room===null?rooms[from]+' → '+rooms[to]:v.id==='silver'&&i===1&&stamp>=6&&stamp<11?'东门外':rooms[room];
      return `<span>${photo(i)}<b>${v.people[i].name}</b>${text}</span>`;
    }).join('');
    const event=$('event'+active);
    if(event){
      const list=event.parentElement;
      const y=event.getBoundingClientRect().top-list.getBoundingClientRect().top;
      if(y<0||y+event.offsetHeight>list.clientHeight)list.scrollTop+=y-list.clientHeight/3;
    }
    if(stamp===v.span[1])stop();
  }
  function stop(){
    clearInterval(playing);playing=null;
    if($('run'))$('run').textContent='自动播放';
  }
  function archive(){
    return `<section class="file frame"><div class="line"><h3>全部证据</h3><small>本次已查 ${v.log.length} / 24</small></div>
      <div class="archive">${v.result.all.map(i=>`<article><div class="line"><b>${i.id}　${i.label}</b><small>${found(i.id)?v.result.report.cite.includes(i.id)?'已引用':'已查阅':'未调查'}</small></div><p>${i.text}</p></article>`).join('')}</div>
    </section>`;
  }

  function dialog(label,html,actions=''){
    const sheet=$('sheet');
    sheet.innerHTML=`<div class="line"><h2 id="sheetTitle">${label}</h2>${btn('close','×','x','aria-label="关闭" autofocus')}</div>${html}
      <div class="dialogActions">${actions||btn('close','返回','secondary')}</div>`;
    if(!sheet.open){
      sheet.dataset.origin=document.activeElement?.dataset.action||'';
      sheet.showModal();
    }
    else sheet.querySelector('.x').focus();
    sheet.scrollTop=0;
  }
  function openItem(id){
    const i=lookup(id),row=found(id);
    if(row){
      const next=v.items.filter(x=>x.needs.includes(id)&&!found(x.id));
      dialog('调查记录',evidence(id)+next.map(x=>btn('item:'+x.id,'可追问　'+x.label+'　›','plain')).join(''),
        (shared?postButton(id):'')+btn('close','继续调查','secondary')+btn('seen:'+id,'在证据册查看','primary'));
    }else if(i.locked){
      dialog(i.label,'<p>先取得以下任一材料，才能针对记录追问。</p>'+i.needs.map(k=>listItem(lookup(k))).join(''));
    }else{
      const extra=Math.max(0,i.cost-Math.max(0,v.points));
      const who=Number(id[1])-1;
      const head=i.room<0?photo(who):icon(id[0]);
      dialog(id+'　'+i.label,`<div class="cost">${head}<div>本次消耗 <b>${i.cost} 点</b><p>${extra?`<em>需追加 ${extra} 点，结算时多扣 ${extra*5} 分。</em>`:`剩余 ${v.points} 点，调查后还剩 ${v.points-i.cost} 点。`}</p></div></div>${shared&&team.voted.some(Boolean)?'<p>调查后全部独立意见与确认都会清空。</p>':''}`,
        (shared?btn('suggest:'+id,team.suggestions[me]===id?'取消建议':'建议队友调查','plain'):'')+
        btn('close','取消','secondary')+btn('buy:'+id,extra?'确认追加并调查':'确认调查','primary'));
    }
  }
  function restart(){
    if(!saved)return openCase(null);
    dialog(selected==='night'?'抽取新案':'重新调查','<p>'+(selected==='night'?'会重新生成一份夜班档案。':'重新开始当前案件。')+'本案的进度与笔记会被替换，其他案卷不受影响。</p>',
      btn('close','取消','secondary')+btn('fresh','确认重开','primary'));
  }
  function toggle(id){
    const i=draft.cite.indexOf(id);
    if(i<0)draft.cite.push(id);else draft.cite.splice(i,1);
    persist();
  }
  function act(type,arg){
    switch(type){
      case 'nav':nav(arg);break;
      case 'close':$('sheet').close();break;
      case 'menu':home();break;
      case 'restart':restart();break;
      case 'fresh':openCase(null);break;
      case 'rules':
        dialog('案情与规则',`<p>${v.brief}</p><p>${time(v.start)} 至 ${time(v.span[1])}，四人中仅一人亲自开柜并取走展品。口供可能失实，按取走展品的标准分钟指认。只开启过一次，方式仅限电子授权、机械钥匙或破坏一次性封条检修开启。</p><p>${v.rule||'工作卡和钥匙可以转交。四条外围走廊只通向银厅。'} 仅银厅录像可能存在固定时差，其他记录采用标准时间。</p><p>通往银厅的最短时间为${rooms.slice(1).map((x,i)=>x+' '+v.travel[i]+' 分').join('、')}。${rooms.length===6?'典藏库只与北大厅相连，走 1 分钟。':''}区域内操作不另计时，恰好走完也算可达。</p>`);
        break;
      case 'board':board();break;
      case 'suggest':case 'post':{
        const list=type==='post'?team.pins:team.suggestions;
        issue(type,{id:list[me]===arg?null:arg});$('sheet').close();break;
      }
      case 'withdraw':issue('withdraw');break;
      case 'endorse':
        if(team.endorsements[me]===+arg)issue('endorse',{index:null});
        else dialog('确认共同指认',`<p>${seat(+arg)}　${summary(team.reports[+arg])}</p><p>证据　${team.reports[+arg].cite.join('、')||'无'}</p><p>全员确认这一份时立即结案。${v.points<0?'追加扣 '+(-5*v.points)+' 分。':''}</p>`,
          btn('close','再看看','secondary')+btn('agree:'+arg,'确认此份','primary'));
        break;
      case 'agree':$('sheet').close();issue('endorse',{index:+arg});break;
      case 'tools':toolsPanel();break;
      case 'personTool':toolPerson=+arg;toolsPanel();break;
      case 'hints':hints(0);break;
      case 'hint':if(shared&&team.tip?.level!==+arg)issue('hint',{level:+arg});else hints(+arg);break;
      case 'star':marks=marks.includes(arg)?marks.filter(k=>k!==arg):[...marks,arg];persist();render();break;
      case 'room':
        filter=filter===+arg?'A':+arg;render();
        if(matchMedia('(max-width: 880px)').matches)document.querySelector('.heading').scrollIntoView({block:'start'});
        break;
      case 'filter':filter=arg;render();break;
      case 'person':subject=+arg;nav('people');break;
      case 'item':openItem(arg);break;
      case 'buy':{
        const extra=Math.max(0,lookup(arg).cost-Math.max(0,v.points));
        if(shared){waitingFor=arg;issue('buy',{id:arg,extra});break}
        E.inspect(state,arg,extra);v=E.view(state);
        pinned=arg;persist();render();openItem(arg);beep(680);
        break;
      }
      case 'seen':$('sheet').close();pinned=arg;persist();nav('book');break;
      case 'pin':
        pinned=arg;persist();render();
        if(matchMedia('(max-width: 880px)').matches)document.querySelector('.notebook').scrollIntoView({block:'start'});
        break;
      case 'compare':compare=compare?null:pinned;persist();render();break;
      case 'cite':toggle(arg);render();break;
      case 'who':case 'how':
        draft[type]=draft[type]===+arg?null:+arg;persist();render();break;
      case 'confirm':
        if([draft.who,draft.when,draft.how].includes(null)){
          ArcadeKit.toast('请选齐人物、时间和手法');break;
        }
        if(shared){
          dialog('核对独立意见',`<p>${summary(draft)}</p><p>引用　${draft.cite.join('、')||'无'}</p><p>收齐后全队对照，全部确认同一份再结案。</p>`,
            btn('close','继续推理','secondary')+btn('ballot','提交独立意见','primary'));
          break;
        }
        dialog('核对最终指认',`<h3>${summary(draft)}</h3><p>引用 ${draft.cite.length} 份证据　${draft.cite.join(' · ')}</p><p>确认后本局锁定并揭晓真相。${v.points<0?'已追加调查，将扣 '+(-5*v.points)+' 分。':''}</p>`,
          btn('close','继续推理','secondary')+btn('finish','确认结案','primary'));
        break;
      case 'ballot':issue('ballot',{report:draft});break;
      case 'finish':
        E.close(state,draft);v=E.view(state);persist();$('sheet').close();
        ArcadeSolo.active(false);beep(550);nav('review');break;
      case 'audit':auditProof();break;
      case 'seek':stop();seek(+arg);break;
      case 'prev':case 'next':stop();seek(stamp+(type==='prev'?-1:1));break;
      case 'run':
        if(playing){stop();break}
        if(stamp===v.span[1])seek(v.start);
        $('run').textContent='暂停回放';playing=setInterval(()=>seek(stamp+1),1100);break;
    }
  }
  function updateSound(){
    $('soundBtn').textContent=sound?'音效开':'音效关';
    $('soundBtn').setAttribute('aria-pressed',sound);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('#play [data-action],#sheet [data-action]');
    if(!b)return;
    const [type,arg]=b.dataset.action.split(':');
    if(!['buy','finish'].includes(type))beep();
    act(type,arg);
  });
  $('desk').addEventListener('input',e=>{
    const el=e.target;
    if(el.id==='scrub'){stop();seek(Number(el.value));return}
    if(el.id==='notes')notes=el.value;
    else if(el.id==='when')draft.when=el.value===''?null:Number(el.value);
    else if(el.id==='delta'){
      delta=Number(el.value);render();$('delta').focus({preventScroll:true});
    }else if(el.type==='checkbox'){
      toggle(el.value);
      document.querySelector('.accusation section:last-child h3').textContent='证据链 · '+draft.cite.length+' 份';
      return;
    }else return;
    persist();
  });
  $('sheet').addEventListener('close',()=>{
    const origin=$('sheet').dataset.origin;
    if(origin&&!$('sheet').open&&document.activeElement===document.body)
      document.querySelector(`#play [data-action="${origin}"]`)?.focus({preventScroll:true});
    if(!$('sheet').open)$('sheet').replaceChildren();
  });
  $('soundBtn').onclick=()=>{sound=!sound;store.set('sound',sound);updateSound();beep()};
  $('guideBtn').onclick=()=>{stop();$('guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')};
  $('guideClose').onclick=()=>$('guide').close();
  $('start').onclick=restart;
  $('resume').onclick=()=>openCase(saved);
  $('menuBtn').onclick=home;
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.repeat&&!$('play').hidden&&!document.querySelector('dialog[open]')&&
       !e.target.closest('textarea,select,#arcade-chat'))home();
  });
  window.addEventListener('arcade-pause',stop);
  ArcadeSolo.track('puzzle',()=>v&&({stage:E.files.findIndex(f=>f.id===v.id)+1,steps:v.log.length,remaining:Math.max(0,v.points),
    moves:v.log.map(l=>l.id.charCodeAt(0)*10+Number(l.id[1])),done:!!v.result,score:v.result?.score}));
  if(shared){
    $('home').hidden=true;
    window.MuseumDesk={sync};
  }else{
    $('casePicker').innerHTML=E.files.map((x,i)=>`<option value="${x.id}">${i<3?'0'+(i+1)+'　':'✧　'}${x.title}</option>`).join('');
    $('casePicker').onchange=e=>{store.set('selected',e.target.value);choose(e.target.value)};
    $('difficulty').onchange=e=>{difficulty=e.target.value};
    choose(store.get('selected','silver'));
  }
  updateSound();
})();
