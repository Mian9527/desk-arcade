'use strict';
(()=>{
  const E=Guangma,$=id=>document.getElementById(id);
  const {tables,names,face,seats,wind}=E;
  const sign=n=>n>0?'+'+n:String(n);
  const key='guangma.game.v1',audioKey='guangma.audio';
  let g=null,mode=1,playing=false,sound=true,fast=false,sorted=true,selected=-1,timer,context;
  let tip='',rack=[],page='';
  const sheet=$('sheet');
  const report=msg=>$('warning').textContent=msg;
  try{
    sound=localStorage.getItem(audioKey)!=='0';
    const raw=localStorage.getItem(key);
    if(raw!==null){g=E.restore(raw);mode=g.mode}
  }catch{report('存档损坏或不可读，可以重新开局。')}
  function persist(){
    try{localStorage.setItem(key,E.save(g));report('')}
    catch{report('本机无法写入存档，当前进度仅在本页保留。')}
  }
  function tone(hz=480,delay=0,duration=.09){
    if(!sound)return;
    try{
      context??=new AudioContext();
      if(context.state==='suspended')context.resume().catch(()=>{});
      const osc=context.createOscillator(),gain=context.createGain(),t=context.currentTime+delay;
      osc.type='triangle';osc.frequency.setValueAtTime(hz,t);
      osc.frequency.exponentialRampToValueAtTime(hz*.72,t+duration);
      gain.gain.setValueAtTime(.12,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(gain).connect(context.destination);osc.start(t);osc.stop(t+duration);
    }catch{}
  }
  function soundLabel(){$('sound').textContent='音效 '+(sound?'开':'关')}
  $('sound').onclick=()=>{
    sound=!sound;soundLabel();tone();
    try{localStorage.setItem(audioKey,sound?'1':'0')}catch{report('音效偏好仅在本页有效。')}
  };
  function active(value){
    playing=value;clearTimeout(timer);
    window.ArcadeSolo?.active(value);
  }
  function close(){
    if(sheet.open)sheet.close();
    page='';
  }
  function panel(id,title,html,buttons){
    active(false);page=id;
    $('content').innerHTML='<h2 id="sheettitle">'+title+'</h2>'+html+'<footer class="row">'+buttons+'</footer>';
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
    sheet.querySelector('footer button.gold')?.focus({preventScroll:true});
  }
  const btn=(id,text,gold=false)=>'<button data-cmd="'+id+'" class="'+(gold?'gold':'')+'">'+text+'</button>';
  function menu(){
    active(false);close();
    $('menu').hidden=false;
    for(const id of ['game','pause','speed'])$(id).hidden=true;
    $('tables').innerHTML=tables.map((t,i)=>'<button data-table="'+i+'" aria-pressed="'+(mode===i)+'">'+t.name+'<small>'+['两马 · 无鬼','三番爆 · 无马','一番起 · 无马','三番爆 · 自定'][i]+'</small></button>').join('');
    $('intro').innerHTML='<strong>'+tables[mode].detail+'</strong><br>'+tables[mode].tip;
    $('resume').hidden=!g;
    if(g)$('resume').textContent=(g.result?'查看结算':'继续对局')+'　'+tables[g.mode].name+' · '+g.records.length+'/'+g.length;
  }
  $('tables').onclick=e=>{
    const el=e.target.closest('[data-table]');
    if(el){mode=+el.dataset.table;menu();tone(600)}
  };
  function begin(length){
    g=E.start(mode,length);persist();sorted=true;resetSelection();tone(790);tone(990,.1);resume();
  }
  for(const el of document.querySelectorAll('[data-start]'))el.onclick=()=>{
    const n=+el.dataset.start;
    if(g&&(!g.result||g.records.length<g.length)){
      panel('replace','更换牌局','<p>新局会覆盖现有的 '+tables[g.mode].name+' 第 '+g.records.length+' 局进度。</p>',btn('menu','取消')+btn('start'+n,'确认新局',true));
    }else begin(n);
  };
  $('resume').onclick=()=>{mode=g.mode;resume()};
  function resume(){
    close();$('menu').hidden=true;
    for(const id of ['game','pause','speed'])$(id).hidden=false;
    active(!g.result);render();
    if(g.result)result();
  }
  function pause(){
    if(!playing)return;
    panel('pause','小憩片刻','<p>'+tables[g.mode].name+' · 第 '+g.records.length+' 局，当前积分 '+sign(g.scores[0])+'</p>',
      btn('menu','回选桌')+btn('restart','重新开局')+btn('rules','玩法')+btn('resume','继续对局',true));
  }
  $('pause').onclick=pause;
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('speed').onclick=()=>{fast=!fast;$('speed').textContent=fast?'快速':'常速';schedule()};
  function rules(){
    const t=tables[mode],chart=t.cap===5?E.five:E.three;
    const fans=Array.from(new Set(Object.values(chart))).map(n=>'<p><b>'+n+' 番</b>　'+Object.keys(chart).filter(x=>chart[x]===n).join('、')+'</p>').join('');
    const horse=t.horses?'<h3>翻马 · '+t.horses+' 张</h3><p>开局留尾，胡后亮马。'+(t.catch?'从胡家':'从庄家')+'起逆时针数，1、5、9、东、中归起点，2、6、南、发归下家，3、7、西、白归对家，4、8、北归上家。每份胡分乘以 1 加'+(t.catch?'胡家和该付分席合计':'胡家')+'中马数，杠分不乘马。</p>':'';
    panel('rules',t.name+' · 玩法',`
      <p class="lead">${t.detail}　${t.tip}</p>
      <h3>从这里开始</h3>
      <p>四人 136 张，无花无鬼。庄家先打，之后逆时针自动摸牌。点手牌选中，再点同一张或“出牌”。理牌可在按花色排列和摸牌顺序间切换，金线标记新摸牌。</p>
      <div class="example">${[0,1,2,12,13,14,23,23,23,30,30,30,31,31].map(tile=>piece(tile)).join('')}</div>
      <p>四组加一对将即可成形。例子中一二三万是顺子，三个北是刻子，红中作将。字牌不成顺。另可做十三幺，集齐三门一九和七种字，任选一种成对。</p>
      <p>${t.push||t.catch?'不能吃。':'仅能吃上家的牌凑顺子。'}手有一对可碰任一家同牌，吃碰后直接打牌。三张遇同牌可明杠，四张在手可暗杠，碰后摸齐可补杠，杠后补一张。胡优先于碰杠，吃最后。一炮可多响，只能抢补杠。末张打出只许胡。</p>
      <h3>这桌怎么算</h3>
      ${t.push?'<p>仅自摸和抢补杠。普通每家 2 分。碰碰胡、混一色、清一色、七对（四张算两对）、十三幺及更高牌型均为大胡，每家 4 分，不叠加。</p>':
        '<p>每份为 2 的番数次方。取最高基础牌型，普通牌加自摸、门风刻、圈风刻、中发白各刻，每项 1 番，杠同刻。'+t.min+' 番起胡，普通 '+t.cap+' 番爆，超过此档的例牌独算。杠开、海底自摸和一炮三响至少满番。'+(t.catch?'鸡胡和平胡即使有附加番也不能接炮。':'')+'</p>'+fans}
      <p>全顺是平胡，全刻为碰碰胡。只用一门为清，加字为混，再配全刻即清碰或混碰。三元或四风全刻为大，缺一刻改成将为小。九莲需门清同门 1112345678999 再加同门一张。</p>
      ${horse}
      <p>自摸收三份，接炮只收出牌者一份。抢杠按自摸由补杠者全包，明杠后立即杠开由放杠者全包。明杠收放杠者 3 分，暗杠每家 2 分，补杠每家 1 分。流局全免。</p>
      <h3>巡回与操作</h3><p>八局依次轮庄，前四局东圈，后四局南圈，总分最高获胜。短局与巡回共用一份自动存档。方向键选牌，回车出牌，H 提示，空格过，Esc 暂停，B 随手记。</p>
      <p>民间规则有别。本馆按家庭积分约定轮庄、杠分和马数。广州推倒胡为本馆桌名，采用深莞常见的禁吃自摸玩法。五番爆胡为封顶变体，四马为自定混合桌。</p>`,btn($('menu').hidden?'resume':'menu',$('menu').hidden?'继续对局':'回选桌',true));
    window.ArcadeSolo?.guide?.('#sheettitle');
  }
  $('rules').onclick=rules;
  function art(t){
    const n=t%9+1;
    if(t>=27)return '<b class="honor h'+t+'">'+'东南西北中发白'[t-27]+'</b>';
    if(t<9)return '<b class="wan">'+'一二三四五六七八九'[n-1]+'<em>万</em></b>';
    const layouts=[[],[4],[1,7],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8],[0,1,2,3,5,6,8],[0,1,2,3,5,6,7,8],[0,1,2,3,4,5,6,7,8]];
    return '<svg aria-hidden="true" viewBox="0 0 60 78">'+layouts[n].map((p,k)=>{
      const x=12+p%3*18,y=18+Math.floor(p/3)*23;
      const color=(p===4||n===2&&k===0||n===7&&k<3)?'#bc3728':t>=18||p>5?'#097058':'#154574';
      const icon=t<18?'<circle r="7.3" fill="none" stroke="currentColor" stroke-width="3.3"/><circle r="3.2"/>':'<rect x="-4" y="-9" width="8" height="18" rx="3"/><path d="M-6 -3H6M-6 4H6" stroke="currentColor" stroke-width="3"/><path d="M0 -6V6" stroke="#fbd382" stroke-width="1.3"/>';
      return '<g transform="translate('+x+' '+y+') scale('+(n===1?2.45:n===2?1.35:1)+')" fill="currentColor" color="'+color+'">'+icon+'</g>';
    }).join('')+'</svg>';
  }
  const icons=Array.from({length:34},(_,t)=>art(t));
  function piece(t,cl=''){
    return t===null?'<span class="tile back"></span>':'<span class="tile '+cl+'" title="'+face(t)+'">'+icons[t]+'</span>';
  }
  const winds='东南西北';
  function seat(i){
    const p=g.players[i],s=$('seat'+i);
    s.classList.toggle('current',g.actor===i&&!g.result);
    const title='<div class="name"><b>'+winds[wind(i,g.dealer)]+'</b> '+names[i]+(i===g.dealer?' · 庄':'')+' <strong>'+sign(g.scores[i])+'</strong></div>';
    const backs=i?'<div class="backs">'+p.hand.map(()=>piece(null)).join('')+'</div>':'';
    const sets=p.sets.map(b=>'<span class="set" title="'+({c:'吃',p:'碰',a:'暗杠',b:'补杠',k:'明杠'})[b.kind]+'">'+b.tiles.map((t,n)=>piece(b.kind==='a'&&(i||n===0||n===3)?null:t)).join('')+'</span>').join('');
    const river=p.river.map((t,n)=>piece(t,g.phase==='claim'&&g.offer.from===i&&n===p.river.length-1?'lit':'')).join('');
    s.innerHTML='<div class="player">'+title+backs+'<div class="sets">'+sets+'</div></div><div class="river">'+river+'</div>';
  }
  function render(){
    clearTimeout(timer);
    const table=tables[g.mode];
    $('round').innerHTML='<b>'+table.name+'</b><span>'+winds[g.round]+'圈 · 第 '+g.records.length+' / '+g.length+' 局</span><span>余 '+g.wall.length+' 张　'+(table.horses?table.horses+' 马':'无马')+'</span>';
    seats.forEach(seat);
    const event=g.news[0];
    const recent=g.offer?.tile??(event.includes('打出')?g.players.find((p,i)=>event.startsWith(names[i]))?.river.at(-1):undefined);
    $('dial').innerHTML='<div class="gong">'+(recent!=null?piece(recent):'<b>穗</b>')+'</div><strong>'+event+'</strong><small>'+(g.result?'本局结束':g.actor===0?(g.phase==='turn'?'轮到你出牌':'请你应牌'):names[g.actor]+' 思考中')+'</small>';
    drawRack();schedule();
  }
  function resetSelection(){selected=-1;tip=''}
  function label(a){
    const t=+a.slice(1);
    if(a[0]==='c')return '吃 '+[t,t+1,t+2].map(n=>n%9+1).join('')+face(t).at(-1);
    if(a[0]==='a'||a[0]==='b')return (a[0]==='a'?'暗杠 ':'补杠 ')+face(t);
    return {p:'碰',k:'明杠',x:'过',h:g.phase==='turn'?'自摸胡':g.phase==='rob'?'抢杠胡':'胡牌'}[a];
  }
  function drawRack(){
    const mine=g.actor===0&&!g.result,can=mine&&g.phase==='turn';
    const hand=g.players[0].hand;
    rack=sorted?E.sorted(hand):hand.slice();
    const tile=rack[selected],newPos=can?rack.lastIndexOf(g.drawn):-1;
    $('rack').innerHTML=rack.map((t,n)=>'<button aria-label="'+face(t)+(n===newPos?' 新摸':'')+'" aria-pressed="'+(n===selected)+'" data-index="'+n+'" '+(can?'':'disabled')+'>'+piece(t,n===newPos?'fresh':'')+'</button>').join('');
    $('sort').textContent=sorted?'摸牌序':'理牌';
    $('hint').disabled=!mine;
    const a=mine?E.actions(g):[];
    let text=mine?(can?'点牌选中，再点一次打出':'回应 '+names[g.offer.from]+' 的'+face(g.offer.tile)):'等待其他玩家';
    if(can&&tile!=null)text='选中 '+face(tile)+' · 再点打出';
    if(a.includes('h'))text='可胡 · '+E.win(g,0).detail;
    if(tip)text=tip;
    if(mine&&(!can||tile!=null)){
      const waits=E.waits(E.view(g),can?tile:null);
      if(waits.length)text+=(can?'　打后听 ':'　听 ')+waits.map(x=>face(x.t)+'×'+x.left+(!x.shot&&!tables[g.mode].push?'(摸)':'')).join('、')+' · 未见数';
    }
    $('prompt').textContent=text;
    $('actions').innerHTML=a.filter(s=>s[0]!=='d').map(s=>'<button data-act="'+s+'" class="'+(s==='h'?'red':s==='x'?'':'gold')+'">'+label(s)+'</button>').join('')+(can?'<button class="gold" data-act="d'+tile+'" '+(tile==null?'disabled':'')+'>出牌</button>':'');
  }
  function play(a){
    if(!playing||!E.actions(g).includes(a))return;
    E.act(g,a);resetSelection();persist();
    tone(a[0]==='d'?360:a==='x'?255:650);
    if(g.result){active(false);render();result()}
    else render();
  }
  function schedule(){
    clearTimeout(timer);
    if(playing&&g.actor!==0)timer=setTimeout(()=>{
      if(playing&&g.actor!==0)play(E.choose(E.view(g)));
    },fast?135:g.phase==='turn'?625:350);
  }
  function select(n){
    if(!playing||g.actor!==0||g.phase!=='turn')return;
    if(n===selected)play('d'+rack[n]);
    else{selected=n;tip='';tone(760);drawRack()}
  }
  $('rack').onclick=e=>{
    const el=e.target.closest('[data-index]');
    if(el)select(+el.dataset.index);
  };
  $('actions').onclick=e=>{
    const a=e.target.dataset.act;
    if(a&&g.actor===0)play(a);
  };
  $('sort').onclick=()=>{sorted=!sorted;resetSelection();drawRack()};
  $('hint').onclick=()=>{
    if(!playing||g.actor!==0)return;
    const v=E.view(g),a=E.choose(v);
    if(a[0]==='d'){
      const t=+a.slice(1),h=v.hand.slice();
      h.splice(h.indexOf(t),1);selected=rack.indexOf(t);
      const d=E.distance(h,v.sets.length,tables[g.mode].push);
      tip='建议打 '+face(t)+(d?' · 离听牌约 '+d+' 步':' · 已成听牌形');
    }else tip='建议'+label(a)+(a==='x'?'，保留搭子':a==='h'?' · '+E.win(g,0).detail:'，利用现有牌组');
    tone(830);drawRack();
  };
  function result(){
    const {hands,delta,entries}=g.result;
    const over=g.records.length===g.length;
    const rank=seats.slice().sort((a,b)=>g.scores[b]-g.scores[a]);
    const leaders=rank.filter(i=>g.scores[i]===g.scores[rank[0]]);
    const title=hands.length?hands.map(h=>names[h.i]+h.method).join(' · '):'流局';
    let html='<p class="lead">'+tables[g.mode].name+' · 第 '+g.records.length+' 局　你本局 '+sign(delta[0])+' 分</p>';
    if(over&&g.length>1)html+='<h3>巡回结束 · '+(leaders.length===4?'全席平手':leaders.map(i=>names[i]).join('、')+(leaders.length>1?' 并列第一':' 获胜'))+'</h3>';
    for(const h of hands){
      const p=g.players[h.i],tiles=p.hand.slice();
      if(!h.external)tiles.pop();
      html+='<p><b>'+names[h.i]+'</b> '+h.score.detail+'　每份 '+h.score.points+' 分</p><div class="example">'+
        p.sets.map(s=>'<span class="set">'+s.tiles.map(t=>piece(t)).join('')+'</span>').join('')+
        E.sorted(tiles).map(t=>piece(t)).join('')+piece(h.tile,'lit')+'</div>';
      if(h.horses.length)html+='<p>翻马　'+h.horses.map((i,n)=>face(g.horses[n])+' → '+names[i]).join('　')+'</p>';
    }
    html+='<table><thead><tr><th>座次</th><th>本局</th><th>累计</th></tr></thead><tbody>'+rank.map(i=>'<tr><td>'+names[i]+'</td><td>'+sign(delta[i])+'</td><td>'+sign(g.scores[i])+'</td></tr>').join('')+'</tbody></table>';
    html+=entries.length?'<h3>计分流水</h3>'+entries.map(x=>'<div class="entry"><span>'+names[x.payer]+' → '+names[x.to]+'</span><span>'+x.label+'</span><b>'+x.amount+' 分</b></div>').join(''):'<p>无人胡牌，杠分取消。</p>';
    panel('end',title,html,btn('menu','回选桌')+(over?btn('again',g.length===1?'再来一局':'再战八局',true):btn('next','下一局',true)));
    if(hands.some(h=>h.i===0)){tone(660);tone(830,.13);tone(1100,.27,.3)}
    else tone(300,.08,.25);
  }
  $('content').onclick=e=>{
    const cmd=e.target.dataset.cmd;
    if(cmd==='menu')menu();
    if(cmd==='rules')rules();
    if(cmd==='resume')resume();
    if(cmd==='next'){E.next(g);persist();resetSelection();resume()}
    if(cmd==='again')begin(g.length);
    if(cmd==='restart')panel('restart','重新开局','<p>将清空本桌积分和已完成的局数。</p>',btn('resume','取消')+btn('again','确认重开',true));
    if(cmd==='start1'||cmd==='start8')begin(+cmd.at(-1));
  };
  sheet.oncancel=e=>{
    e.preventDefault();
    if(page==='rules'&&!$('menu').hidden||page==='replace')menu();
    else if(page!=='end')resume();
  };
  window.addEventListener('keydown',e=>{
    if(!playing||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.repeat||
      e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){pause();return}
    if(g.actor!==0)return;
    const a=E.actions(g);
    if(e.code==='KeyH')$('hint').click();
    else if(['ArrowLeft','ArrowRight'].includes(e.key)&&g.phase==='turn'){
      e.preventDefault();
      const n=e.key==='ArrowLeft'?-1:1;
      select(selected<0?(n===1?0:rack.length-1):(selected+n+rack.length)%rack.length);
    }else if(!e.target.closest?.('button,a')){
      if(e.code==='Space'&&a.includes('x')){e.preventDefault();play('x')}
      else if(e.key==='Enter'&&selected>=0&&g.phase==='turn'){e.preventDefault();play('d'+rack[selected])}
    }
  });
  soundLabel();menu();
})();
