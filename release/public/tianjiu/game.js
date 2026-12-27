'use strict';
(()=>{
 const E=window.Tianjiu, $=q=>document.querySelector(q), app=$('#game'), panel=$('#panel');
 const key='tianjiu.session.v1';
 globalThis.window?.ArcadeSolo?.track?.('tokens',()=>game);
 let game, screen='menu', timer, selected=[], paired=false, reviewing=false, sound=true, audio;
 let config={rule:'port',humans:1,limit:1}, hint='', groups=[], rotation=0;
 function warning(msg){$('#storage').textContent=msg;}
 try{
   const saved=localStorage.getItem(key);
   sound=localStorage.getItem('tianjiu.sound')!=='0';
   if(saved){
     try{
       game=E.decode(saved);
       const {rule,limit,humans}=game;
       config={rule,limit,humans};
     }catch{warning('存档损坏，已忽略。新开局会建立新存档。');}
   }
 }catch{warning('无法读取本机存档，可在本页游玩。');}
 function save(){
   try{localStorage.setItem(key,E.encode(game));warning('');}
   catch{warning('本机保存失败，请留在本页继续。');}
 }
 function chime(notes){
   if(!sound)return;
   try{
     if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
     if(audio.state==='suspended')audio.resume().catch(()=>{});
     notes.forEach((hz,i)=>{
       const start=audio.currentTime+.085*i,osc=audio.createOscillator(),gain=audio.createGain();
       osc.type='triangle';osc.frequency.setValueAtTime(hz,start);
       osc.frequency.exponentialRampToValueAtTime(hz*.86,start+.13);
       gain.gain.setValueAtTime(.001,start);
       gain.gain.exponentialRampToValueAtTime(.15,start+.006);
       gain.gain.exponentialRampToValueAtTime(.001,start+.19);
       osc.connect(gain).connect(audio.destination);osc.start(start);osc.stop(start+.21);
     });
   }catch{}
 }
 const signed=n=>n>0?'+'+n:String(n);
 const btn=(action,label,cls='',attrs='')=>'<button data-do="'+action+'" class="'+cls+'" '+attrs+'>'+label+'</button>';
 function mode(next){
   clearTimeout(timer);
   screen=next;
   window.ArcadeSolo?.active(next==='play');
   $('#pause').hidden=next!=='play';
   document.body.dataset.screen=next;
 }
 function soundLabel(){ $('#sound').textContent=sound?'音效开':'音效关'; }
 function name(i){
   return i<game.humans?(game.humans===1?'你':'玩家'+(i+1)):['','阿棠','云姐','伯安'][i];
 }
 function modal(title,body,buttons=btn('close','知道了','gold')){
   panel.innerHTML='<h2 id="heading">'+title+'</h2><div class="scroll">'+body+'</div><footer>'+buttons+'</footer>';
   if(!panel.open)panel.showModal();
   panel.querySelector('.scroll').scrollTop=0;
 }
 function opts(k,entries){
   return '<div class="choices">'+entries.map(([id,label])=>btn(k,label,'','data-value="'+id+'" aria-pressed="'+(config[k]===id)+'"')).join('')+'</div>';
 }
 function menu(){
   mode('menu');
   const resume=game&&(!finished()||game.winner===null);
   app.innerHTML=`<section class="welcome">
     <div class="poster"><div><small>岭 南　·　骨 牌</small><h1>打天九</h1><p>文武分门，末墩定胜。</p></div></div>
     <article class="setup">
     <div class="kicker">四人牌席　/　家庭积分</div>
     <h2>今晚，开哪一桌？</h2>
     ${opts('rule',Object.entries(E.rules).map(([id,r])=>[id,r.name]))}
     <p class="detail">${E.rules[config.rule].detail} <button class="link" data-do="rules">查看牌例 ›</button></p>
     <h3>赛程</h3>${opts('limit',[[1,'一局快打'],[4,'四局小聚'],[12,'十二局长赛']])}
     <h3>本机玩家 <small>余席由电脑补足</small></h3>
     ${opts('humans',[[1,'单人'],[2,'双人同屏'],[3,'三人'],[4,'四人']])}
     <div class="starts">${btn('start','开局发牌','gold')}${resume?btn('resume','继续存档 · '+game.round+'/'+game.limit):''}</div>
     <small>${resume?E.rules[game.rule].name+' · '+game.humans+' 人本机存档':'首局玩家 1 坐庄，之后由收结者坐庄。'}　逐手自动保存</small>
     </article></section>`;
 }
 const pipLayout=['','5','19','159','1379','13579','134679'];
 function bone(id){
   if(id===null)return '<i class="bone back" aria-hidden="true"></i>';
   const t=E.tiles[id];
   return '<i class="bone" aria-hidden="true">'+[...t.dots].map((n,j)=>'<i class="half">'+[...pipLayout[n]].map(p=>
     '<b class="p'+p+('14'.includes(n)||t.dots==='66'&&((Number(p)-1)%3===0)===(j===0)?' red':'')+'"></b>').join('')+'</i>').join('')+'</i>';
 }
 function rules(){
   const id=screen==='menu'?config.rule:game.rule;
   const r=E.rules[id];
   if(screen==='play')pause();
   const strip=ids=>'<div class="strip">'+ids.map(i=>'<span>'+bone(i)+E.tiles[i].name+'</span>').join('')+'</div>';
   modal('牌谱 · '+r.name,`
    <p class="detail">${r.detail} 本作按民间牌例分桌，采用家庭积分。</p>
    <h3>先抢一栋，再留牌收结</h3>
    <p>四人各八张。首局玩家 1 领牌，按座号递增轮流出。每人出一次为一墩，最大明牌拿走这墩并领下一墩。领几张就赢几栋。赢最后一墩叫收结，拿下本局并接庄；赛程结束按累计积分排名。</p>
    <p>若最后各剩一张，前七栋一栋未得的人只能暗垫。最后出多张则人人可争。开局可点「提示」再点「领出」，跟牌看桌心的牌型和张数。</p>
    <h3>文牌 · 从大到小，每种两张</h3>
    ${strip([0,2,4,6,8,10,12,14,16,18,20])}
    <h3>武牌 · 同名同级，每张各一</h3>
    ${strip([22,23,24,25,26,27,28,29,30,31])}
    <p>明压须与当前最大牌同门同型、严格更大。平手先出大。暗垫可任选同样张数扣下，能压也可以垫。比如对方出地，天能压，武九只能垫。</p>
    <h3>配对与多张</h3>
    <p>同名两张成文对或武对。文武搭配只认 天九 ＞ 地八 ＞ 人七 ＞ 和五。一文一武成文武对，两文一武成三文，一文两武成三武，两文两武成四大。三文与三武互不相压。</p>
    <p>大六配小三是武尊，只能领，谁也压不住。${r.double?'双铜锤六作文尊，只能领，仅双高脚七能擒，擒后封墩。':'双铜锤六是最小文对。'}</p>
    <h3>四栋为平</h3>
    <p>其他三家分别和收结者计分。零栋扣 5，1 至 3 栋按差额扣分，4 栋平，5 或 6 栋反得 1 或 2 分。涉及庄家乘 2${r.south?'，每连庄再加 1，失庄却反得分时不乘庄倍':r.streak?'，庄家收结再乘连续胜局数（贺分仍按 2 倍）':''}。贺尊每家 2 分，贺四每家 4 分，计庄倍${r.south?'，末墩不另贺':'，末墩也贺'}。</p>
    <p>${r.south?'小三、铜锤六单结或至尊结 ×2，四大结 ×4。小三被大六、铜锤六被高脚七'+(r.double?'、文尊被双高脚七':'')+'擒结，领者包全桌扣分 ×4。全取八栋时，末张若仍有未明出的更大同门牌算七支 ×2，否则八支 ×4，组合全取也算八支。':'小三单结、武尊结、四大结各 ×2。大六擒小三收结，由领小三者包全桌扣分。全取八栋再 ×2。'} 结算倍数叠乘，不影响贺分。</p>
    <h3>操作</h3><p>点牌可选或取消，点组合直接选牌。数字 1–8 选牌，H 提示，Enter 领出或明压，D 暗垫，R 理牌，Esc 暂停。多人同屏轮流接手，请让其他人移开视线。</p>`);
   window.ArcadeSolo?.guide?.('#heading');
 }
 function finished(){return game.winner!==null&&game.round===game.limit;}
 function enter(){
   selected=[];hint='';reviewing=false;
   if(game.winner!==null){result();return;}
   if(game.humans>1&&game.turn<game.humans){
     mode('pass');
     app.innerHTML=`<section class="card"><div class="kicker">第 ${game.round} 局　·　传递设备</div><h2>请交给${name(game.turn)}</h2><p>其他人请移开视线，手牌已遮挡。</p>${btn('reveal','查看手牌','gold')}${btn('menu','返回菜单')}</section>`;
   }else run();
 }
 function run(){
   mode('play');render();
   if(document.hidden){pause();return;}
   if(reviewing){
     timer=setTimeout(()=>{reviewing=false;enter();},1650);
   }else if(game.turn>=game.humans){
     timer=setTimeout(()=>{
       const m=E.choose(E.view(game));
       act(m.ids,m.down);
     },780);
   }
 }
 function pause(){
   if(screen!=='play')return;
   mode('paused');
   app.innerHTML=`<section class="card"><div class="kicker">${E.rules[game.rule].name}　·　第 ${game.round} 局</div><h2>牌局暂停</h2><p>牌面已遮挡，请原玩家继续。</p>
   <div class="actions">${btn('unpause','继续游戏','gold')}${btn('restart','重新开局')}${btn('menu','返回菜单')}</div></section>`;
 }
 function act(ids,down){
   const t=E.play(game,ids,down);
   selected=[];hint='';save();
   chime(t?(t.winner===0?[523,659,784]:[392,330]):(down?[175]:[277,370]));
   if(t){reviewing=true;run();}
   else enter();
 }
 function myTurn(){return !reviewing&&game.turn<game.humans;}
 function hand(){
   const current=game.hands[rotation].slice();
   if(paired){
     const val=i=>E.tiles[i].link??(i===28||i===31?4:5);
     current.sort((a,b)=>val(a)-val(b)||a-b);
   }else current.sort((a,b)=>a-b);
   return current;
 }
 function seat(i,plays,top){
   const p=plays.find(a=>a.seat===i), active=!reviewing&&game.turn===i;
   return `<div class="seat pos${(i-rotation+4)%4} ${active?'active':''} ${top?.seat===i?'winning':''}">
    <div class="tag"><strong>${i===game.dealer?'<em>庄</em>':''}${name(i)}</strong>
    <span>${game.columns[i]} 栋 · ${signed(game.total[i]+(game.winner===null?game.delta[i]:0))} 分</span></div>
    ${p?`<div class="thrown">${p.down?bone(null).repeat(p.count):p.ids.map(bone).join('')}</div>
     <span class="played">${top===p?'◆ ':''}${p.down?'暗垫 ×'+p.count:p.face.name}</span>`:
     `<small>${active?'出牌中':'余 '+game.hands[i].length+' 张'}</small>`}
   </div>`;
 }
 function render(){
   rotation=game.humans>1?(myTurn()?game.turn:0):0;
   const t=reviewing?game.history.at(-1):null, plays=t?t.plays:game.table;
   const top=E.high(plays), f=top?.face;
   const desk=t?name(t.winner)+' 取 '+t.n+' 栋':myTurn()?(f?'跟 '+f.n+' 张':'请领牌'):name(game.turn)+' 思考中';
   app.innerHTML=`<section class="match">
    <div class="info"><span>${E.rules[game.rule].name}　${game.round} / ${game.limit} 局</span><span>庄 ×${E.factor(game)}${E.rules[game.rule].streak&&game.streak?' · 连胜 '+game.streak:''}</span>${btn('record','牌局记录')}</div>
    <div class="felt"><div class="ring"></div>
      ${E.seats.map(i=>seat(i,plays,top)).join('')}
      <div class="center" aria-live="polite"><small>第 ${game.history.length+(t?0:1)} 墩${t?.extra?' · '+t.extra:''}</small>
      <h2>${desk}</h2><p>${f?f.kind+' · '+f.name:'单张或组合'}</p>
      ${t?btn('skip',game.winner!==null?'看结算':'下一墩','link'):''}</div>
    </div>
    <div id="rack"></div>
   </section>`;
   rack();
 }
 function rack(){
   if(!myTurn()&&game.humans>1){$('#rack').innerHTML='<p>手牌已遮挡</p>';return;}
   const mine=myTurn(), v=mine?E.view(game):null;
   const d=mine?E.describe(v,selected):null,top=E.high(game.table);
   const visible=mine?E.moves(v).filter(m=>!m.down&&(top||m.ids.length>1)):[];
   groups=visible.filter((m,i)=>visible.findIndex(a=>a.face.name===m.face.name&&a.face.kind===m.face.kind)===i);
   const locked=mine&&v.hand.length===1&&!v.columns[v.seat];
   const text=mine?(hint||(selected.length?d.reason:locked?'零栋不能争末单，请暗垫':top?(groups.length?'选较大同型牌明压，或任垫 '+top.count+' 张':'没有能压的牌，请任选 '+top.count+' 张暗垫'):'选一张领牌，或用组合一次取多栋')):(reviewing?'本墩已定':'等候出牌 · 先取一栋才可争末单');
   $('#rack').innerHTML=`
    <div class="shortcuts">${groups.length?'<small>'+(top?'能压':'组合')+'</small>'+groups.map((m,i)=>btn('combo',m.face.name,'chip','data-value="'+i+'"')).join(''):''}</div>
    <div class="hand">${hand().map((i,k)=>{
      const a=E.tiles[i], on=selected.includes(i);
      return btn('tile',bone(i)+'<span>'+a.name+'</span><small>'+(a.civil?'文':'武')+' '+(a.rank+1)+'</small>',(a.civil?'civil':'army')+(on?' up':''),'aria-pressed="'+on+'" aria-label="'+(k+1)+' '+a.name+' '+a.dots+'" data-value="'+i+'" '+(mine?'':'disabled'));
    }).join('')}</div>
    <p class="feedback" role="status">${text}</p>
    <div class="actions">${btn('sort',paired?'按大小':'配组理牌')}${btn('hint','提示','',''+(mine?'':'disabled'))}
    ${btn('clear','重选','',selected.length?'':'disabled')}
    ${top?btn('down','暗垫','shade',d?.down?'':'disabled'):''}
    ${btn('play',top?'明压':'领出','gold',d?.open?'':'disabled')}</div>`;
 }
 function history(){
   return game.history.map((t,i)=>`<p><b>第 ${i+1} 墩 · ${name(t.winner)}取 ${t.n} 栋 ${t.extra}</b><br>${
    t.plays.map(p=>name(p.seat)+' '+(p.down?'暗垫':p.face.name)).join('　')}</p>`).join('')||'<p>第一墩还在进行。</p>';
 }
 function ledger(){
   return '<h3>逐笔积分</h3>'+game.ledger.map(x=>`<p>${x.reason} · ${name(x.from)} → ${name(x.to)} ${x.reason==='收结'&&x.original!==x.from&&x.original!==x.to?'（代'+name(x.original)+'）':''}　${x.base} × 庄${x.dealerMult} × 结${x.mult} = <b>${x.points}</b></p>`).join('');
 }
 function result(){
   mode('result');
   const final=finished(), order=E.seats.slice().sort((a,b)=>game.total[b]-game.total[a]);
   const first=order.filter(i=>game.total[i]===game.total[order[0]]);
   const title=game.humans===1?(game.winner===0?'你赢了':'你未收结'):'本局收结';
   const top=E.high(game.history.at(-1).plays);
   app.innerHTML=`<section class="card finish">
    <div class="kicker">${E.rules[game.rule].name}　/　第 ${game.round} 局 · ${title}</div>
    <h2>${name(game.winner)}以${top.face.name}收结</h2>
    <p>${game.bonus.join('　')||'平结'}　庄家${name(game.dealer)} ×${E.factor(game,true)}</p>
    <table><thead><tr><th>座位</th><th>得栋</th><th>本局</th><th>累计</th></tr></thead>
    <tbody>${order.map(i=>`<tr><td>${name(i)}${game.winner===i?' ◆':''}</td><td>${game.columns[i]}</td><td>${signed(game.delta[i])}</td><td>${signed(game.total[i])}</td></tr>`).join('')}</tbody></table>
    <p>${final?'总分第一 · '+first.map(name).join('、'):'下局由'+name(game.winner)+'坐庄　·　还剩 '+(game.limit-game.round)+' 局'}</p>
    <div class="actions">${btn('menu','返回菜单')}${btn('record','结算明细')}${final?btn('again','再来一场','gold'):btn('next','下一局','gold')}</div>
    </section>`;
   chime(game.winner===0?[392,523,659,784]:[440,392,330]);
 }
 function begin(){
   game=E.start(config);
   paired=false;save();chime([220,330,440]);enter();
 }
 function confirmLeave(toEntry){
   if(screen==='menu'||finished())return false;
   pause();
   const target=toEntry?'返回上一级':'返回菜单';
   const impact=toEntry?'将离开当前牌局，未保存的进度会丢失。':'当前牌局会暂停，可从菜单继续。新开局会覆盖原进度。';
   modal(target+'？','<p>'+impact+'</p>',btn('close','取消')+btn(toEntry?'leaveEntry':'leaveMenu','确认返回','gold'));
   return true;
 }
 function dispatch(action,value){
   if(panel.open){
     if(action==='close')panel.close();
     if(action==='leaveMenu'){panel.close();menu();}
     if(action==='leaveEntry'){panel.close();window.location.assign($('header a').href);}
     if(action==='confirm'){panel.close();begin();}
     return;
   }
   switch(action){
     case 'rule':case 'humans':case 'limit':
       config[action]=action==='rule'?value:Number(value);menu();return;
     case 'sound':
       sound=!sound;soundLabel();chime([523]);
       try{localStorage.setItem('tianjiu.sound',sound?'1':'0');}catch{warning('音效设置仅在本页生效。');}return;
     case 'rules':rules();return;
     case 'record':
       if(screen==='play')pause();
       modal('本局记录',history()+(game.ledger.length?ledger():'')+
         '<p>暗垫只记张数，不展示牌面。庄倍只在涉及庄家时生效。</p>');return;
     case 'start':case 'restart':
       if(game&&!finished())modal('重新开局','<p>新赛程会覆盖正在进行的本机存档。</p>',btn('close','取消')+btn('confirm','确认重开','gold'));
       else begin();
       return;
     case 'again':begin();return;
     case 'next':E.next(game);save();enter();return;
     case 'resume':
       config={rule:game.rule,humans:game.humans,limit:game.limit};enter();return;
     case 'reveal':case 'unpause':run();return;
     case 'menu':if(!confirmLeave(false))menu();return;
     case 'pause':pause();return;
     case 'skip':enter();return;
   }
   if(screen!=='play')return;
   if(action==='sort'){paired=!paired;rack();return;}
   if(!myTurn())return;
   const v=E.view(game), id=Number(value);
   hint='';
   if(action==='tile'){
     const need=E.high(game.table)?.count||4;
     if(!v.hand.includes(id))return;
     if(selected.includes(id))selected=selected.filter(i=>i!==id);
     else if(selected.length===need)selected=[...selected.slice(1),id];
     else selected.push(id);
     chime([selected.includes(id)?470:260]);
   }else if(action==='combo')selected=groups[id].ids;
   else if(action==='hint'){
     const best=E.choose(v,()=>.5);
     selected=best.ids;
     hint=best.down?(v.hand.length===1&&!v.columns[v.seat]?'零栋不能争末单，请暗垫':'建议暗垫，保留后手'):'建议'+(v.table.length?'明压':'领出')+' · '+best.face.name+'，争 '+selected.length+' 栋';
   }else if(action==='clear')selected=[];
   else if(action==='down'||action==='play'){
     const d=E.describe(v,selected),down=action==='down';
     if(down?d.down:d.open){act(selected,down);return;}
     hint=d.reason;
   }
   rack();
 }
 document.addEventListener('click',e=>{
   if(e.target.closest('header a[href]')?.href&&confirmLeave(true)){
     e.preventDefault();
     return;
   }
   const b=e.target.closest('button[data-do]');
   if(b&&!b.disabled)dispatch(b.dataset.do,b.dataset.value);
 });
 window.addEventListener('keydown',e=>{
   if(screen!=='play'||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.isComposing||
     document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],a'))return;
   if(e.key==='Enter'&&e.target.closest?.('button'))return;
   const k=e.key.toLowerCase();
   const action=({escape:'pause',h:'hint',enter:'play',d:'down',r:'sort'})[k];
   if(action){e.preventDefault();dispatch(action);}
   else if(/^[1-8]$/.test(k)&&myTurn()){
     e.preventDefault();dispatch('tile',hand()[Number(k)-1]);
   }
 });
 for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 soundLabel();menu();
})();
