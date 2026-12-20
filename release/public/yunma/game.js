'use strict';
(()=>{
  const E=window.Yunma,$=id=>document.getElementById(id),app=$('game'),sheet=$('sheet');
  const {names,tables,tile}=E;
  const key='yunma.series.v1',soundKey='yunma.sound';
  let s=null,saved=null,mode='bird',bonus=false,live=false,sound=true,audio=null;
  let timer,fast=false,sort=true,selected=-1,tip='',ordered=[],options=[],previous='',resumeWhenClosed=false;
  const points=n=>n>0?'+'+n:String(n);
  function report(t){$('notice').textContent=t}
  function trouble(){report('本机无法保存，进度仅在此页有效')}
  try{
    sound=localStorage.getItem(soundKey)!=='off';
    const str=localStorage.getItem(key);
    if(str!=null){
      saved=E.load(str);
      if(saved?.limit!==8){saved=null;report('旧存档无法读取，可以重新开桌')}
    }
  }catch{trouble()}
  function persist(){
    if(s.limit!==8)return;
    saved=s;
    try{localStorage.setItem(key,E.save(s))}catch{trouble()}
  }
  function chime(kind){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume();
      const seq=({win:[440,554,659,880],end:[392,330,294],pick:[620,830],tile:[420],drop:[290,195],start:[330,495,660]})[kind]||[570,430];
      seq.forEach((f,i)=>{
        const t=audio.currentTime+i*(kind==='drop'?.026:.085);
        const osc=audio.createOscillator(),gain=audio.createGain();
        osc.type='sine';osc.frequency.setValueAtTime(f,t);
        osc.frequency.exponentialRampToValueAtTime(f*.86,t+.09);
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.085,t+.004);
        gain.gain.exponentialRampToValueAtTime(.0001,t+(kind==='drop'?.072:.23));
        osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.25);
      });
    }catch{sound=false;report('此设备无法播放音效')}
  }
  function button(act,text,css='',disabled=false){
    return '<button data-act="'+act+'" class="'+css+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  }
  function active(on){
    clearTimeout(timer);live=on;window.ArcadeSolo?.active(on);$('pause').hidden=!on;
  }
  function menu(){
    active(false);s=null;sheet.close();
    const info=tables[mode],done=saved?.round===8&&saved?.result;
    const list=['bird','spring','snow','mix'].map(k=>button('mode-'+k,tables[k].name,mode===k?'on':'')).join('');
    app.innerHTML=`<section class="welcome"><div class="poster"></div>
      <div class="intro">
        <div class="kicker">滇 池 茶 社　 ✦　 四 人 桌</div>
        <h1>云南麻将<small>滇</small></h1>
        <p class="sub">你和三位电脑牌友　·　家庭娱乐积分</p>
        <div class="presets">${list}</div>
        <p class="feature">${info.note}</p>
        <div class="extra">${mode==='bird'?button('bonus',(bonus?'☑':'☐')+' 点鸡　每只向三家各收 1 分','quiet'):'首局你坐庄　·　胡牌者下一局坐庄'}</div>
        <div class="launch">${button('quick','快速开局','gold')}${button('series','八局会')}</div>
        ${saved?button('resume',(done?'查看战绩':'继续八局会')+'　'+tables[saved.mode].name+' · 第 '+saved.round+' 局 ›','continue'):''}
        <footer>八局会自动保存　 ·　 短局独立　 ·　 民间规则选编</footer>
      </div></section>`;
  }
  // Draw the small tile faces locally so they stay crisp on high-density displays.
  const faces=Array.from({length:34},(_,t)=>{
    const n=t%9+1;
    if(t<9)return '<b>'+'一二三四五六七八九'[t]+'</b><em>萬</em>';
    if(t>=27)return '<b class="honor c'+t+'">'+'东南西北中發白'[t-27]+'</b>';
    let svg='';
    if(t===18)svg='<path fill="#cb4026" d="M7 15 3 18 10 18 9 14Q3 7 10 9Q12 1 15 9Q22 7 16 14Z"/><path fill="#006556" d="M10 15Q12 8 18 15L24 22 35 15 29 28Q22 45 9 33Q5 30 10 15"/><path fill="#183b54" d="M12 25Q29 15 35 42Q29 31 19 33Z"/><circle fill="#fff" cx="13" cy="15" r="2"/><path stroke="#b54824" stroke-width="3" d="M14 36V42H9 M22 36V42H17"/>';
    else{
      const layouts=[[],[1],[1,1],[1,1,1],[2,2],[2,1,2],[2,2,2],[1,2,2,2],[2,2,2,2],[3,3,3]];
      const rows=layouts[n];
      rows.forEach((cols,i)=>{
        for(let j=0;j<cols;j++){
          const x=20+(j-(cols-1)/2)*(cols===3?12:17)+(n===3?(i-1)*8:0);
          const y=26+(i-(rows.length-1)/2)*(rows.length===4?12:rows.length===3?16:22);
          const color=cols===1&&n!==2?'#c33825':i%2?'#174569':'#00705b';
          if(t<18){
            const r=n===1?15:cols===3||rows.length===4?5:n<=4?7:6;
            svg+='<g transform="translate('+x+' '+y+')" fill="none" stroke="'+color+'" stroke-width="'+r*.31+'"><circle r="'+r+'"/><circle r="'+r*.46+'"/></g>';
          }else{
            svg+='<path stroke="'+color+'" stroke-width="5" stroke-linecap="round" d="M'+x+' '+(y-4)+'v8"/><path stroke="#fcdf99" stroke-width="1.4" d="M'+(x-3)+' '+y+'h6"/>';
          }
        }
      });
    }
    return '<svg viewBox="0 0 40 52" aria-hidden="true">'+svg+'</svg>';
  });
  function chip(t,css=''){
    if(t===-1)return '<span class="chip back"></span>';
    const wild=t===tables[s?.mode||mode].wild;
    const label=tile(t)+(wild?' · 百搭':'');
    return '<span role="img" aria-label="'+label+'" title="'+label+'" class="chip '+css+(wild?' wild':'')+'">'+faces[t]+'</span>';
  }
  function group(g,p,show=false){
    return '<span class="group" title="'+E.labels[g.kind]+'">'+(g.kind==='dark'&&p&&!show?[-1,-1,-1,-1]:g.tiles).map(t=>chip(t)).join('')+'</span>';
  }
  function seat(p){
    const turn=s.actor===p,river=s.rivers[p],latest=s.last?.from===p&&!s.last.taken&&!s.last.rob;
    return `<section class="seat seat${p} ${turn?'current':''}">
      <div class="person"><i>${['我','竹','云','满'][p]}</i>${names[p]}${s.dealer===p?'<u>庄</u>':''}<strong>${points(s.scores[p])}</strong>
      <small>${p?'暗牌 '+s.hands[p].length:'已打 '+river.length}</small></div>
      <div class="shown">${s.melds[p].map(g=>group(g,p)).join('')}</div>
      <div class="river">${river.map((t,i)=>chip(t,latest&&i===river.length-1?'latest':'')).join('')}</div>
    </section>`;
  }
  function central(){
    const l=s.last;
    return `<div class="center">
      <div class="stock">余 <b>${E.left(s)}</b> 张可摸</div>
      <div class="focus">${l?chip(l.t,l.taken?'taken':''):'<span class="seal">滇</span>'}
       <div>${l?names[l.from]+(l.rob?' 补杠':l.taken?' 已被取':' 打出'):'首巡'}<strong>${l?tile(l.t):'开桌'}</strong></div>
      </div>
      ${s.tail.length?'<div class="tail">杠补 '+s.tail.map(t=>chip(t)).join('')+'</div>':''}
    </div>`;
  }
  function render(){
    const table=tables[s.mode],mine=s.actor===0,playing=mine&&s.phase==='play';
    options=mine?E.choices(s):[];
    ordered=s.hands[0].slice();
    const drawn=s.turn===0&&s.phase==='play'&&s.draw!=null?ordered.pop():null;
    if(sort)ordered.sort((a,b)=>a-b);
    if(drawn!=null)ordered.push(drawn);
    const hand=ordered.map((t,i)=>'<button aria-label="'+tile(t)+(t===table.wild?' 百搭':'')+'" class="piece '+(i===selected?'chosen ':'')+(drawn!=null&&i===ordered.length-1?'drawn':'')+'" data-act="tile-'+i+'" '+(!playing?'disabled':'')+'>'+chip(t)+'</button>').join('');
    let msg=mine?({play:'选一张牌，再点一次打出',claim:'有人出牌，请选择回应',tail:'杠成了，选一张明牌补摸'}[s.phase]):names[s.actor]+' 正在思考…';
    if(mine&&s.phase==='claim'&&s.last.rob)msg='有人补杠，可以抢杠胡';
    if(mine&&options[0]?.win)msg='可以胡！'+options[0].win.parts.join(' · ');
    let detail=s.log[0]||'庄家先出牌';
    if(playing&&selected>=0){
      const t=ordered[selected],list=E.waits(E.view(s,0),t);
      msg='选中 '+tile(t)+(t===table.wild?' · 打出失去百搭':'');
      detail=list.length?'听 '+list.map(r=>tile(r.t)+'×'+r.n+(r.ron?'':'(摸)')).join('　'):'打出后尚未听牌';
    }
    const moves=options.map((a,i)=>a.type==='drop'?'':button('move-'+i,E.describe(a),a.win?'red':a.type==='pass'?'':'gold')).join('');
    app.innerHTML=`<section class="match">
      <div class="bar"><b>${table.name}${s.bonus?' · 点鸡':''}</b><span>${s.limit===1?'单局':'八局会 '+s.round+' / 8'}</span>
      <small>${table.wild<0?'无百搭':tile(table.wild)+'飞'} · ${table.eat?'可吃':'不吃'} · ${table.km?'平胡接炮':'零番自摸'}</small>
      ${button('speed',fast?'快打':'常速','quiet')}${button('history','牌谱','quiet')}</div>
      <div class="felt">${[1,2,3,0].map(seat).join('')}${central()}</div>
      <div class="strip" aria-live="polite"><strong>${tip||msg}</strong><span>${detail}</span></div>
      <div class="rack">${hand}</div>
      <div class="actions">${button('sort',sort?'原序':'理牌')}${button('hint','提示','',!mine)}${moves}
        ${playing?button('discard',selected<0?'打出':'打出'+tile(ordered[selected]),'gold',selected<0):''}
      </div>
    </section>`;
    for(const el of app.querySelectorAll('.river'))el.scrollTop=el.scrollHeight;
  }

  function run(){
    if(s.result){finish();return}
    active(true);render();
    if(s.actor!==0)timer=setTimeout(()=>{
      if(!live)return;
      const v=E.view(s);
      move(v.legal.indexOf(E.recommend(v)));
    },s.phase==='claim'?180:fast?330:830);
  }
  function move(i){
    const a=E.choices(s)[i];
    if(!live||!a)return;
    E.step(s,i);selected=-1;tip='';persist();
    chime(s.result?s.result.wins.some(w=>!w.p)?'win':'end':a.type);
    run();
  }
  function open(title,body,buttons){
    active(false);
    sheet.innerHTML='<h2 id="caption">'+title+'</h2>'+body+'<div class="row">'+buttons+'</div>';
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  function pause(){
    if(!live)return;
    // The shared notepad is already modal when arcade-pause fires.
    // Stop the turn now but wait for it to close before raising our dialog.
    const notes=document.querySelector('dialog[aria-label="随手记"][open]');
    if(notes){
      active(false);
      notes.addEventListener('close',showPause,{once:true});
      return;
    }
    showPause();
  }
  function showPause(){
    previous='pause';
    open('茶歇一下','<p>'+tables[s.mode].name+'　·　第 '+s.round+' 局</p><p>牌局已暂停，手动继续后才会出牌。</p>',
      button('continue','继续对局','gold')+button('restart','重新开局')+button('help','玩法')+button('home','回菜单'));
  }
  function help(){
    if(live){previous='play';resumeWhenClosed=true}
    else resumeWhenClosed=false;
    open('茶社牌谱',$('guide').innerHTML,button('back',resumeWhenClosed?'继续对局':'返回','gold'));
    window.ArcadeSolo?.guide?.('#caption');
    $('example').innerHTML=[[0,1,2],[12,13,14],[22,22,22],[27,27,27],[31,31]].map(a=>'<span class="group">'+a.map(t=>chip(t)).join('')+'</span>').join('');
  }
  function scores(){
    return '<table><thead><tr><th>局</th>'+names.map(n=>'<th>'+n+'</th>').join('')+'</tr></thead><tbody>'+
      s.books.map((a,i)=>'<tr><td>'+(i+1)+'</td>'+a.map(n=>'<td>'+points(n)+'</td>').join('')+'</tr>').join('')+
      '<tr><th>总计</th>'+s.scores.map(n=>'<th>'+points(n)+'</th>').join('')+'</tr></tbody></table>';
  }
  function finish(){
    previous='done';
    const r=s.result,end=s.limit===s.round;
    const winners=r.wins.map(x=>names[x.p]).join('、');
    const top=Math.max(...s.scores),leaders=names.filter((_,i)=>s.scores[i]===top);
    const title=winners?winners+(r.from==null?' 自摸':r.rob?' 抢杠胡':r.wins.length>1?' 一炮多响':' 胡牌'):'流局';
    const hands=r.wins.map(({p,win})=>{
      const cards=s.hands[p].slice().sort((a,b)=>a-b);
      if(r.from!=null)cards.push(s.last.t);
      return '<h3>'+names[p]+'　'+win.fan+' 番</h3><p>'+win.parts.join('　')+'</p><div class="reveal">'+s.melds[p].map(g=>group(g,p,true)).join('')+cards.map(t=>chip(t)).join('')+'</div>';
    }).join('');
    const body='<p>'+tables[s.mode].name+' · 第 '+s.round+' 局　你本局 '+points(r.delta[0])+' 分</p>'+hands+
      '<p>'+(r.lines.join('<br>')||'无人胡牌，本局不增减积分')+'</p>'+scores()+
      '<h3>'+(end?(leaders.length===4?'全桌平局':leaders.join('、')+(leaders.length>1?' 并列第一':' 获胜')):'下局 '+names[r.next]+' 坐庄')+'</h3>';
    open(title,body,button(end?'again':'next',end?'再来一场':'下一局','gold')+button('home','回菜单'));
  }
  function start(g){
    sheet.close();previous='';s=g;mode=s.mode;bonus=s.bonus;selected=-1;tip='';
    persist();chime('start');run();
  }
  function back(){
    sheet.close();
    if(previous==='done')finish();
    else if(previous==='pause'){live=true;pause()}
    else if(previous==='play'){run()}
    else menu();
  }
  function choose(i){
    if(!live||s.actor!==0||s.phase!=='play')return;
    if(selected===i){move(options.findIndex(a=>a.type==='drop'&&a.t===ordered[i]));return}
    selected=i;tip='';chime('tile');render();
  }
  function act(id){
    if(id==='sound'){
      sound=!sound;chime('tile');
      $('sound').textContent=sound?'音效开':'音效关';
      try{localStorage.setItem(soundKey,sound?'on':'off')}catch{trouble()}
      return;
    }
    if(id==='home'){previous='';menu();return}
    if(id==='help'){help();return}
    if(id==='back'){back();return}
    if(id==='continue'){sheet.close();previous='';run();return}
    if(id==='pause'){pause();return}
    if(id==='series'&&saved&&!(saved.result&&saved.round===8)||id==='restart'){
      previous=id==='restart'?'pause':'';
      open('重新开桌？','<p>'+(id==='series'?'新八局会将替换原存档。':'本场进度和积分将清零。')+'</p>',button('back','取消')+button('replace','确认重开','red'));return;
    }
    if(id==='next'){start(E.next(s));return}
    if(id==='resume'){start(saved);return}
    if(['quick','series','replace','again'].includes(id)){
      start(E.fresh(mode,id==='quick'?1:s?.limit||8,mode==='bird'&&bonus));return;
    }
    if(id.startsWith('mode-')){mode=id.slice(5);chime('tile');menu();return}
    if(id==='bonus'){bonus=!bonus;menu();return}
    if(!live)return;
    if(id==='history'){
      previous='play';
      open('近八步 · 本场积分','<p>'+s.log.join('<br>')+'</p>'+scores(),button('back','继续对局','gold'));return;
    }
    if(id==='speed'){fast=!fast;run();return}
    if(id==='sort'){sort=!sort;selected=-1;tip='';render();return}
    if(s.actor!==0)return;
    if(id.startsWith('tile-'))choose(Number(id.slice(5)));
    if(id.startsWith('move-'))move(Number(id.slice(5)));
    if(id==='discard'&&selected>=0)choose(selected);
    if(id==='hint'){
      const a=E.recommend(E.view(s));
      selected=a.type==='drop'?ordered.indexOf(a.t):-1;
      tip='建议'+E.describe(a)+(a.type==='drop'?' · 保留成组机会':'');
      chime('pick');render();
    }
  }
  for(const panel of [app,sheet,document.querySelector('body > header')]){
    panel.addEventListener('click',e=>{
      const b=e.target.closest('button[data-act]');
      if(b&&!b.disabled)act(b.dataset.act);
    });
  }
  sheet.addEventListener('cancel',e=>{e.preventDefault()});
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('keydown',e=>{
    if(!live||sheet.open||e.repeat||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||
      e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true],dialog')||document.querySelector('dialog[open]'))return;
    if(e.code==='KeyP'){pause();return}
    if(s.actor!==0)return;
    if(e.code==='KeyH'){act('hint');return}
    if(s.phase!=='play')return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      choose((selected<0?(e.key==='ArrowRight'?0:ordered.length-1):selected+(e.key==='ArrowRight'?1:-1)+ordered.length)%ordered.length);
    }else if(e.key==='Enter'&&selected>=0&&!e.target.closest('button,a')){
      e.preventDefault();act('discard');
    }
  });
  $('sound').textContent=sound?'音效开':'音效关';
  menu();
})();
