'use strict';
(() => {
 const E=HKMah, $=id=>document.getElementById(id), modal=$('modal');
 const key='hkmah.table.v1', all=[0,1,2,3], signed=n=>n>0?'+'+n:String(n);
 const btn=(id,label,cls='')=>'<button data-do="'+id+'" class="'+cls+'">'+label+'</button>';
 const label={win:'胡牌',pass:'过',add:'加杠',hidden:'暗杠',kong:'明杠',pong:'碰',chi:'吃',out:'打出'};
 const baoNames={both:'大三元与十二章包',four:'十二章包',dragon:'大三元包',off:'不包牌'};
 const flowerNames={full:'打花计入起胡',bonus:'花分只加算',off:'不放花牌'};
 let config=E.rules('old'), saved=null, game=null, pane='', timer=0, sound=true, fast=false, audio;
 let player=0, moves={}, focus=-1, sorted=false, tip='', revealed=false, pendingStart=0;
 const name=i=>i<game.humans?(game.humans===1?'你':'玩家'+(i+1)):['','阿棠','小满','荣叔'][i];
 const wind=i=>E.winds[E.seatOf(game,i)];
 const desk=r=>['old','clean'].find(k=>Object.keys(r).every(x=>r[x]===E.presets[k][x]))||'custom';
 const deskName=r=>({old:'旧章花桌',clean:'清章净桌',custom:'自定桌'})[desk(r)];
 const brief=r=>r.min+' 番起胡 · '+r.cap+' 番爆棚 · '+flowerNames[r.flowers]+' · '+(r.closed?'计':'不计')+'门前清 · '+baoNames[r.bao];
 function warn(msg) { $('warning').hidden=false; $('warning').textContent=msg; }
 try {
   const data=localStorage.getItem(key);
   if (data) saved=E.decode(data);
   sound=localStorage.getItem('hkmah.sound')!=='off';
 } catch {warn('存档损坏或无法读取，可重新开局。');}
 function save() {
   saved=game;
   try {localStorage.setItem(key,E.encode(game)); $('warning').hidden=true;}
   catch {warn('无法写入本机，关闭页面后本局进度将丢失。');}
 }
 function unlock() {
   if (!sound) return;
   try {audio??=new AudioContext(); if (audio.state==='suspended') audio.resume().catch(()=>{});} catch {}
 }
 function play(kind='tap') {
   if (!sound || !audio) return;
   const pitches=kind==='win'?[523,659,784,1046]:kind==='meld'?[392,587]:kind==='tile'?[670,390]:[790];
   pitches.forEach((hz,i)=>{
     const o=audio.createOscillator(), g=audio.createGain(), short=kind==='tile'||kind==='tap';
     const t=audio.currentTime+i*(short?.021:.11), len=short?.066:.35;
     o.type=short?'triangle':'sine'; o.frequency.setValueAtTime(hz,t);
     o.frequency.exponentialRampToValueAtTime(hz*(short?.51:1),t+len);
     g.gain.setValueAtTime(.066,t); g.gain.exponentialRampToValueAtTime(.0001,t+len);
     o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t+len);
   });
 }
 function face(t,extra='') {
   if (t==null) return '<span class="tile back"></span>';
   let inner='', c='ink';
   const n=t%9+1;
   if (t<9) inner='<b>'+'一二三四五六七八九'[t]+'</b><em>萬</em>';
   else if (t<27) {
     const bamboo=t>=18;
     const coords=[
       [[25,35]], [[25,18],[25,52]], [[11,14],[25,35],[39,56]],
       [[13,18],[37,18],[13,52],[37,52]], [[11,13],[39,13],[25,35],[11,57],[39,57]],
       [[13,13],[37,13],[13,35],[37,35],[13,57],[37,57]],
       [[10,9],[25,17],[40,25],[14,39],[36,39],[14,58],[36,58]],
       [10,27,44,61].flatMap(y=>[[14,y],[36,y]]),
       [13,35,57].flatMap(y=>[[10,y],[25,y],[40,y]])
     ][n-1];
     const dots=coords.map(([x,y],i)=>{
       const color=(n===5&&i===2 || n===7&&i<3 || n===9&&y===35 || n===1)?'#bf302b':
         bamboo || (n<=4?i%2:y===57)?'#04634b':'#173b64';
       return '<g transform="translate('+x+' '+y+') scale('+(n===1?2.35:n<=4?1.18:n>=7?.82:1)+')" fill="'+color+'">'+
         (bamboo?'<path d="M-4 -9H4L3 -2L5 0L3 2L4 9H-4L-3 2L-5 0L-3 -2Z"/><path d="M-4 -6H4M-4 1H4M-4 7H4" stroke="#fff4cf"/>':
         '<circle r="8"/><circle r="4.7" fill="none" stroke="#fff5d9" stroke-width="1.6"/><circle r="1.6" fill="#fff5d9"/>')+'</g>';
     }).join('');
     inner='<svg viewBox="0 0 50 70" aria-hidden="true">'+(bamboo && n===1?
       '<path fill="#075a46" d="M4 18L18 9Q32 4 30 30Q46 23 46 12Q52 48 30 48L42 64L19 52L11 38L20 18Z"/><path fill="#ce382f" d="M5 17L14 11L11 19M14 10L20 3L27 8M16 34L36 45L21 43Z"/><circle fill="white" cx="21" cy="13" r="2"/>':dots)+'</svg>';
   } else {
     c=t===31?'red':t===32?'green':t===33?'white':t>=34?'flower':'ink';
     inner=t===33?'<i></i>':t>=34?'<b>'+E.names[t]+'</b><em>'+((t-34)%4+1)+'</em>':'東南西北中發'[t-27];
   }
   return '<span role="img" aria-label="'+E.names[t]+'" title="'+E.names[t]+'" class="tile '+c+' '+extra+'">'+inner+'</span>';
 }
 const row=ts=>ts.map(t=>face(t)).join('');
 function melds(p,own) {
   return p.melds.map(m=>'<span class="group">'+row(m.kind==='hidden'&&!own?[null,null,null,null]:E.tiles(m))+'</span>').join('')+row(p.flowers);
 }
 function show(type,title,html,buttons) {
   stop(); pane=type;
   $('mtitle').textContent=title; $('body').innerHTML=html; $('buttons').innerHTML=buttons;
   if (!modal.open) modal.showModal();
   $('body').scrollTop=0; modal.scrollTop=0;
   $('buttons').querySelector('.primary,button')?.focus({preventScroll:true});
 }
 function stop() {clearTimeout(timer); window.ArcadeSolo?.active(false);}
 function close() {pane=''; modal.close();}
 function menu() {
   stop(); close(); game=null;
   $('game').hidden=true; $('home').hidden=false;
   document.querySelector('[data-do=pause]').hidden=true;
   for (const k of ['old','clean']) document.querySelector('[data-do='+k+']').setAttribute('aria-pressed',desk(config)===k);
   $('brief').textContent=deskName(config)+'　'+brief(config);
   $('resume').hidden=!saved;
   if (saved) $('resume').textContent=(saved.phase==='end'?'查看结算':'继续上局')+'　·　'+deskName(saved.rule)+'　'+(saved.index+1)+' / '+saved.length+' 局　›';
   soundText();
 }
 function soundText() {document.querySelector('[data-do=sound]').textContent='音效'+(sound?'开':'关');}
 function settings() {
   const field=(k,title,values)=>'<label>'+title+'<select id="r'+k+'">'+Object.entries(values).map(([v,n])=>
     '<option value="'+v+'" '+(String(config[k])===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
   show('custom','自定桌规','<div class="fields">'+field('min','起胡',{1:'一番 · 练习',3:'三番'})+
     field('cap','爆棚',{8:'八番',10:'十番',13:'十三番'})+field('flowers','花牌',flowerNames)+
     field('closed','门前清',{true:'计一番',false:'不计'})+field('bao','自摸包牌',baoNames)+
     '</div><p>家用组合，可自由搭配。花分只加算时，无花、正花、一台花均不计入起胡门槛。</p>',
     btn('cancel','取消')+btn('apply','使用桌规','primary'));
 }
 function help() {
   const r=game?.rule||config;
   show('help','牌桌手册','<p class="gold">'+deskName(r)+'　'+brief(r)+'</p>'+
    '<h3>先做四组，再留一对</h3><div class="example">'+row([0,1,2,11,12,13,24,24,24,31,31,31,28,28])+'</div>'+
    '<p>四人各 13 张，庄家先摸。轮到你摸一打 一。顺子是同门连续三张，刻子是三张一样，眼是一对。点牌选中，再点一次或按「打出」。← → 选牌，回车打出，空格过，H 提示，P 暂停，B 随手记。</p>'+
    '<p>只能吃上家，碰或明杠可接任一家。胡优先于碰杠，再到吃，同胡按下家起截胡。吃碰后直接打牌。摸牌后可暗杠四张相同牌，或给碰补第四张加杠，其他家可抢加杠胡。杠后或摸花从尾补，牌墙摸空流局，最后一打只可胡。</p>'+
    '<h3>凑够番才可胡</h3><p>入门先留中、发、白和自己的风对。多对子做对对胡；同一门配字牌做混一色。净桌不吃碰杠，平胡＋门前清＋自摸正好三番。</p>'+
    '<p>旧章和清章也常作近义词，这里用桌名区分两套家规。花桌 144 张，计花不计门清，十番封顶，双包。净桌 136 张，无花牌也无花分，计门清，八番封顶，只包十二章。两桌均三番起。</p>'+
    '<h3>本馆番表 · 多解取高</h3>'+
    '<p>1 番　平胡（四顺，眼不限）、门前清（本桌开启且没吃碰杠）、三元刻每组、门风刻、圈风刻、无花、正花每张、自摸、抢杠、杠上开花、海底捞月。风重合计两次，杠等同刻。杠后补花按普通自摸。</p>'+
    '<p>2 番　一台花（梅兰菊竹或春夏秋冬集齐，替代该组正花）。东南西北对应各组第 1 至 4 张。</p>'+
    '<p>3 番　混一色、对对胡、混幺九（幺九与字牌，可加对对胡）、小三元（另加两刻）。七花胡自摸固定三番，可继续等八花。</p>'+
    '<p>7 番　清一色。　8 番　大三元、小四喜（分别替代三元刻或风刻）。</p>'+
    '<p>13 番封顶牌　十三幺、九莲宝灯（门清同门 1112345678999 再加任一同门牌）、大四喜、字一色、清幺九、十八罗汉、四暗刻（点胡须单吊）、八仙过海。单算，仍受本桌爆棚限制。</p>'+
    '<h3>半辣上 · 只计娱乐积分</h3><p>'+E.points.slice(r.min,r.cap+1).map((v,i)=>(i+r.min)+'番 '+v+'分').join('　')+'</p>'+
    '<p>点胡由出牌者付两倍底分，自摸三家各付一份。包牌只代付自摸三份。供出第四组者包十二章（暗杠计组，第四组暗杠无人包），供齐三元第三刻者包大三元，两者重合先算大三元。</p>'+
    '<p>东南八局从东圈起，每局换庄，四局转南圈，不连庄。流局零分，累计最高者胜，可并列。自动存一桌，另开覆盖。提示的余张只扣已知牌，可能在别家手里。电脑不看暗牌或牌墙。</p>',btn('cancel',game?'回到牌桌':'知道了','primary'));
   window.ArcadeSolo?.guide?.('#mtitle');
 }
 function start(s) {
   close(); game=s; moves={}; revealed=false; sorted=false; tip=''; focus=-1; player=0;
   $('home').hidden=true; $('game').hidden=false;
   document.querySelector('[data-do=pause]').hidden=false;
   save(); cycle();
 }
 function fresh(length) {
   start(E.deal({rule:config,length,humans:Number($('humans').value)}));
 }
 function pause() {
   if (!game || game.phase==='end' || pane) return;
   if (game.humans>1) {revealed=false; render();}
   show('pause','已暂停','<p>'+brief(game.rule)+'</p><p>第 '+(game.index+1)+' / '+game.length+' 局 · 余 '+game.wall.length+' 张</p>',
     btn('menu','回主菜单')+btn('restart','重新开桌')+btn('back','继续游戏','primary'));
 }
 function cycle() {
   clearTimeout(timer);
   if (pane || !game) return;
   if (game.phase==='end') {revealed=true; render(); result(); return;}
   window.ArcadeSolo?.active(true);
   const needed=all.find(i=>i<game.humans && moves[i]==null && E.legal(game,i).length);
   if (needed!=null) {
     if (player!==needed) {revealed=false; focus=-1; tip='';}
     player=needed;
     if (game.humans>1 && !revealed) {
       render();
       show('pass','请交给'+name(player),'<p>'+wind(player)+'家 · 接手后仅本人查看暗牌。</p>',btn('menu','回主菜单')+btn('reveal','查看手牌','primary'));
       return;
     }
     revealed=true; render();
     return;
   }
   render();
   const delay=game.phase==='turn'? (fast?145:590) : (fast?75:260);
   timer=setTimeout(()=>{
     if (!game || pane) return;
     E.advance(game,moves);
     moves={}; focus=-1; tip='';
     if (game.humans>1) revealed=false;
     save();
     if (game.phase==='end') play(game.result.value?'win':'meld');
     else if (game.phase!=='turn') play('tile');
     else if (game.tile===null || game.afterKong) play('meld');
     cycle();
   },delay);
 }
 function respond(action) {
   if (!revealed || moves[player]!=null || !E.legal(game,player).includes(action)) return;
   moves[player]=action;
   if (game.humans>1) revealed=false;
   focus=-1; tip=''; sorted=false;
   cycle();
 }
 function playerPanel(i) {
   const p=game.players[i], live=game.actor===i, me=i===player;
   const backs=!me?'<div class="backs">'+p.hand.map(()=>'<i></i>').join('')+'</div>':'';
   const title='<div class="who"><b>'+wind(i)+'</b> '+name(i)+' <small>'+(i===game.dealer?'庄　':'')+(i<game.humans?'':'电脑')+'</small><strong>'+signed(game.scores[i])+'</strong></div>';
   return '<section class="seat '+(live?'live':'')+'">'+title+backs+
    '<div class="shown">'+melds(p,me&&revealed)+'</div><div class="river">'+p.river.map((t,k)=>face(t,live&&game.phase==='claim'&&k===p.river.length-1?'recent':'')).join('')+'</div></section>';
 }
 function handOrder() {
   const hand=game.players[player].hand;
   const list=hand.map((t,j)=>({t,j}));
   if (sorted) list.sort((a,b)=>a.t-b.t);
   return list;
 }
 function actionText(a) {
   const [kind,x]=a.split(':');
   if (kind==='chi') return '吃 '+[0,1,2].map(i=>(Number(x)+i)%9+1).join('');
   return label[kind]+(x!=null?' '+E.names[x]:'');
 }
 function advice(t) {
   const v=E.view(game,player), h=v.hand.slice(); h.splice(h.indexOf(t),1);
   const d=E.distance(h,v.melds.length);
   if (d>0) return '打 '+E.names[t]+'　·　还差 '+d+' 次进张可听牌';
   const w=E.waits(v,t);
   if (!w.length) return '所听牌均已见尽，试试换张。';
   return w.map(x=>E.names[x.t]+'×'+x.left+(x.other?' 可胡'+x.other+'番':x.self?' 仅自摸':' 番不足')).join('　');
 }
 function renderHand() {
   const p=game.players[player], a=moves[player]==null&&revealed?E.legal(game,player):[];
   const turn=game.phase==='turn', allowed=turn&&a.length>0;
   const list=handOrder(), t=list[focus]?.t;
   $('hand').innerHTML=!revealed?p.hand.map(()=>face(null)).join(''):list.map(({t,j},k)=>{
     const fresh=turn&&game.actor===player&&game.tile!=null&&j===list.length-1;
     return '<button data-do="tile:'+k+'" aria-label="'+E.names[t]+(fresh?' 新摸':'')+'" aria-pressed="'+(focus===k)+'" class="'+(fresh?'new ':'')+(focus===k?'selected':'')+'" '+(allowed?'':'disabled')+'>'+face(t)+'</button>';
   }).join('');
   $('tools').hidden=!a.length;
   $('prompt').textContent=game.phase==='end'?'本局结束':!a.length?'等候行牌…':allowed?
     (a.includes('win')?'已够番，可以自摸！':'选牌后再点一次打出'):(game.phase==='rob'?'可抢杠':'是否要这张牌？');
   let info=tip;
   if (!info && allowed && t!=null) info=advice(t);
   if (!info && a.length) {
     const check=E.score(p,E.context(game,player));
     if (check && !check.ok) info='已成牌，起胡只计 '+check.qualify+' 番，还差 '+(game.rule.min-check.qualify)+' 番';
     else if (check) info=check.lines.map(x=>x[0]+' '+x[1]).join(' · ')+'　合计 '+check.fan+' 番';
     else info=allowed?'留对子做眼，吃碰后留意能否够番。':'胡优先，其次碰杠，最后吃。';
   }
   $('insight').textContent=info;
   $('actions').innerHTML=a.filter(x=>!x.startsWith('out:')).map(x=>btn('move:'+x,actionText(x),x==='win'?'hot':x==='pass'?'':'primary')).join('')+
      (allowed&&a.some(x=>x.startsWith('out:'))?'<button class="primary" data-do="discard" '+(t==null?'disabled':'')+'>打出'+(t==null?'':' '+E.names[t])+'</button>':'');
 }
 function render() {
   const g=game;
   $('round').textContent=E.winds[g.round]+'圈 · 第 '+(g.index+1)+' / '+g.length+' 局';
   $('rule').textContent=deskName(g.rule)+'　'+g.rule.min+'番起 · '+g.rule.cap+'番封顶';
   $('opponents').innerHTML=[3,2,1].map(k=>playerPanel((player+k)%4)).join('');
   $('mine').innerHTML=playerPanel(player);
   const open=g.phase==='claim'||g.phase==='rob';
   $('focus').innerHTML='<div class="crest">'+(open?face(g.tile):'<b>'+wind(g.actor)+'</b>')+'</div><strong>'+
    (g.phase==='end'?'终局':name(g.actor)+(open?g.phase==='rob'?' 加杠':' 打出':' 行牌'))+'</strong><small>牌墙余 '+g.wall.length+' 张</small>';
   $('log').innerHTML=g.events.slice(0,5).map(e=>'<div>'+name(e.i)+'　'+e.event+' <b>'+(e.t==null?'':E.names[e.t])+'</b></div>').join('');
   renderHand();
 }

 function result() {
   const g=game, {winner:w,source,value:v,delta,bao,rob,tile}=g.result;
   const last=g.index+1===g.length, draw=w==null, self=w===source;
   const title=draw?'流局 · 牌墙已空':name(w)+(rob?'抢杠胡':self?'自摸':'胡牌')+'　'+v.fan+' 番';
   let html='';
   if (!draw) {
     const p=g.players[w];
     const hand=[...p.hand,...(self?[]:[tile])].sort((a,b)=>a-b);
     html='<div class="example">'+row(hand)+melds(p,true)+'</div><p>'+v.lines.map(([n,k])=>n+' +'+k).join('　')+
       (v.raw>=g.rule.cap?'　爆棚封顶 '+v.fan+' 番':'')+'</p><p class="gold">底分 '+v.base+'　'+
       (bao?bao.why+' · '+name(bao.payer)+' 承担三份':self?'自摸，三家各付一份':name(source)+(rob?' 被抢杠':' 点胡')+'，付两份')+'</p>';
   }
   const order=[...all].sort((a,b)=>g.scores[b]-g.scores[a]);
   html+='<table><thead><tr><th>座位</th><th>本局</th><th>累计</th></tr></thead><tbody>'+order.map(i=>'<tr><td>'+wind(i)+' · '+name(i)+'</td><td>'+signed(delta[i])+'</td><td>'+signed(g.scores[i])+'</td></tr>').join('')+'</tbody></table>';
   const leaders=order.filter(i=>g.scores[i]===g.scores[order[0]]);
   html+='<p>'+(last?(leaders.length===4?'全桌平手':leaders.map(name).join('、')+(leaders.length>1?' 并列第一':' 获胜')):'已完成 '+(g.index+1)+' / '+g.length+' 局，下局 '+name((g.dealer+1)%4)+' 坐庄')+'</p>';
   show('result',title,html,btn('menu','回主菜单')+(last?btn('again','再开一桌','primary'):btn('next','下一局','primary')));
 }
 function hint() {
   const v=E.view(game,player), suggestion=E.choose(v);
   if (!suggestion) return;
   if (suggestion.startsWith('out:')) {
     const t=Number(suggestion.slice(4)), target=E.plan(v);
     focus=handOrder().findIndex(x=>x.t===t);
     tip=(target.pure?'留'+'万筒索'[target.big]+'字做一色':target.trip?'留对做对对胡':'建议')+' · '+advice(t);
   } else tip='建议'+actionText(suggestion)+(suggestion==='pass'?'，保留手牌搭配和起胡空间。':'');
   renderHand();
 }
 function dispatch(id) {
   const [what,x]=id.split(':');
   unlock();
   if (what==='sound') {
     sound=!sound; soundText(); unlock(); play();
     try {localStorage.setItem('hkmah.sound',sound?'on':'off');} catch {}
     return;
   }
   play();
   switch (what) {
     case 'menu': menu(); break;
     case 'cancel': case 'back': close(); game?cycle():menu(); break;
     case 'old': case 'clean': config=E.rules(what); menu(); break;
     case 'custom': settings(); break;
     case 'apply':
       config=E.rules({min:+$('rmin').value,cap:+$('rcap').value,flowers:$('rflowers').value,bao:$('rbao').value,closed:$('rclosed').value==='true'});
       menu(); break;
     case 'short': case 'long':
       pendingStart=what==='short'?1:8;
       if (saved && (saved.phase!=='end'||saved.index+1<saved.length))
         show('confirm','另开一桌？','<p>未完成的牌桌将被覆盖。</p>',btn('cancel','取消')+btn('new','重新开桌','primary'));
       else fresh(pendingStart);
       break;
     case 'new': fresh(pendingStart); break;
     case 'resume': if (saved) start(saved); break;
     case 'next': start(E.next(game)); break;
     case 'restart': show('restart','重新开桌？','<p>这桌的局次和累计积分会重置。</p>',btn('cancel','取消')+btn('again','确定重开','primary')); break;
     case 'again': start(E.deal({rule:game.rule,length:game.length,humans:game.humans})); break;
     case 'help': help(); break;
     case 'pause': pause(); break;
     case 'speed': fast=!fast; document.querySelector('[data-do=speed]').textContent=fast?'快速':'常速'; break;
     case 'reveal': close(); revealed=true; cycle(); break;
     case 'sort': sorted=true; focus=-1; tip='已按万、筒、索、字整理，新摸牌有金色标记。'; renderHand(); break;
     case 'hint': hint(); break;
     case 'tile':
       if (focus===Number(x)) dispatch('discard');
       else {focus=Number(x); tip=''; renderHand();}
       break;
     case 'discard': if (focus>=0) respond('out:'+handOrder()[focus].t); break;
     case 'move': respond(id.slice(5)); break;
   }
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest?.('button[data-do]');
   if (b && !b.disabled && (!pane||modal.contains(b))) dispatch(b.dataset.do);
 });
 modal.addEventListener('cancel',e=>{
   e.preventDefault();
   if (!['pass','result'].includes(pane)) dispatch('cancel');
 });
 window.addEventListener('keydown',e=>{
   if (!game || pane || e.isComposing || e.repeat || e.altKey || e.metaKey || e.ctrlKey ||
       e.target.closest?.('#arcade-chat,input,textarea,select,dialog,[contenteditable=true]') ||
       document.querySelector('dialog[open]')) return;
   if (e.code==='KeyP' || e.key==='Escape') {e.preventDefault(); pause(); return;}
   if (!revealed || moves[player]!=null) return;
   const actions=E.legal(game,player);
   if (!actions.length) return;
   if (e.code==='KeyH') {e.preventDefault(); dispatch('hint');}
   else if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
     if (game.phase!=='turn') return;
     e.preventDefault(); const n=handOrder().length;
     focus=focus<0?(e.key==='ArrowLeft'?n-1:0):(focus+(e.key==='ArrowLeft'?-1:1)+n)%n;
     tip=''; renderHand();
   } else if (e.key==='Enter' && focus>=0 && game.phase==='turn') {e.preventDefault(); dispatch('discard');}
   else if (e.code==='Space' && actions.includes('pass')) {e.preventDefault(); respond('pass');}
 });
 for (const event of ['arcade-pause','blur','pagehide']) window.addEventListener(event,pause);
 document.addEventListener('visibilitychange',()=>{if (document.hidden) pause();});
 menu();
})();
