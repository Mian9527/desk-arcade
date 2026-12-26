'use strict';
(()=>{
const E=ZhaoJia, $=id=>document.getElementById(id), app=$('game'),overlay=$('overlay');
const players=['你','阿岚','望舒','石头'], marks={H:'♥',D:'♦',S:'♠',C:'♣',N:'无主',M:'主牌'},
 suits={H:'红桃',D:'方块',S:'黑桃',C:'梅花',N:'无主',M:'主牌'},
 phases={bid:'叫分',trump:'定主',bury:'埋底',play:'出牌',end:'结算'};
const btn=(act,label,cls='',off=false)=>`<button data-act="${act}" class="${cls}" ${off?'disabled':''}>${label}</button>`;
const signed=n=>n>0?'+'+n:n;
const key=n=>'zhaojia.v1.'+n;
globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
globalThis.ArcadeTable?.watch(()=>({state:g,engine:E,names:players}));
let g=null,table='cs',layer='',selected=[],note='',timer,showLast=false,byPair=false,ctx,focusBefore;
let warning='',sound=true,fast=false;
function warn(msg){warning=msg;$('notice').textContent=msg}
function read(n){
  try{return localStorage.getItem(key(n))}catch{warn('本机存档不可用，本页内仍可续玩。');return null}
}
function write(n,s){
  try{localStorage.setItem(key(n),s)}
  catch{warn('写入失败，当前进度只保留在本页。')}
}
function restore(n){
  const raw=read(n),stored=E.load(raw);
  if(raw!==null&&stored?.length!==n){warn('有存档损坏，已忽略，可重新开局。');return null}
  return stored;
}
const slots={1:restore(1),6:restore(6)};
sound=read('sound')!=='0';fast=read('speed')==='1';
function audio(freq=520,win=false){
  if(!sound)return;
  try{
    ctx??=new AudioContext();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    for(const [i,n] of (win?[1,1.25,1.5,2]:[1]).entries()){
      const osc=ctx.createOscillator(),vol=ctx.createGain(),start=ctx.currentTime+i*.1;
      osc.type='sine';osc.frequency.value=freq*n;
      vol.gain.setValueAtTime(.001,start);
      vol.gain.exponentialRampToValueAtTime(.07,start+.012);
      vol.gain.exponentialRampToValueAtTime(.001,start+.19);
      osc.connect(vol).connect(ctx.destination);osc.start(start);osc.stop(start+.22);
    }
  }catch{}
}
const rules=()=>E.tables[g?.key||table];
const live=()=>!!g&&!g.result;
const myTurn=()=>live()&&!g.turn&&!showLast;
const face=c=>c[0]==='J'?(c[1]==='B'?'大王':'小王'):marks[c[0]]+(c[1]==='T'?'10':c[1]);
const red=c=>'HD'.includes(c[0])||c[1]==='B';
const trump=()=>g.t?marks[g.t]+(g.t==='N'?'':' '+suits[g.t]):'待定';
function card(c,mini=false,off=false){
  const main=E.suit(c,g.t)==='M',on=selected.includes(c)&&!mini;
  const cls='card'+(red(c)?' red':'')+(main?' main':'')+(on?' chosen':'')+(mini?' mini':'');

  const fromBottom=!mini&&g.dealer===0&&['trump','bury'].includes(g.phase)&&g.hands[0].slice(-rules().bottom).includes(c);
  const inside=`${window.SeatCard(E,c)}<span class="tags">${main?'<span>主</span>':''}${fromBottom?'<span class="newcard">底</span>':''}${E.points(c)?'<span>'+E.points(c)+'</span>':''}</span>`;
  return mini?`<span class="${cls}">${inside}</span>`:`<button class="${cls}" data-act="pick-${c}" aria-label="${face(c)}${main?'主':''}${fromBottom?'底':''}" aria-pressed="${on}" ${off?'disabled':''}>${inside}</button>`;
}
const spread=cards=>`<div class="spread">${cards.map(c=>card(c,true)).join('')}</div>`;
const list=cards=>cards.map(c=>`<b class="${red(c)?'coral':''}">${face(c)}</b>`).join(' ');
function describe(id){
  const r=E.tables[id],n=(r.ranks.length*8+20-r.bottom)/4;
  return `两副去${id==='xt'?' 3、4、6':' 3、4'} · ${n} 张手牌 · 留 ${r.bottom} 张<br>最高 ${r.max} 分 · ${r.noTrump?'可无主':'必定花色'} · ${id==='xt'?'三档积分':'不进档'}<br>单 / 对 / 拖拉机扣底　×${r.multi.join(' / ×')}`;
}
function tools(){
  $('tools').innerHTML=btn('sound',sound?'音效开':'音效关')+btn('help','玩法')+(g?btn('log','牌谱'):'')+
   (live()?btn('speed',fast?'快速':'常速')+btn('pause','暂停'):'');
}
function home(){
 const saves=[1,6].map(n=>{
   const s=slots[n];
   if(!s||s.result&&s.round===n)return '';
   return btn('resume-'+n,`继续${n===1?'短局':'六局赛'} · ${E.tables[s.key].name} · ${s.round}/${n} ${phases[s.phase]}`,'resume');
 }).join('');
 return `<section class="home">
 <div class="poster"><div><span>湘 江 夜 渡　 /　 四 人 牌 局</span><h1>三打哈</h1>
 <p>一人守庄，三家联手。<br>抢下末墩，翻开江底那一叠分。</p></div></div>
 <aside><div class="eyebrow">选 一 桌　 /　 单人对三位电脑</div>
 <div class="tabs">${Object.entries(E.tables).map(([k,r])=>btn('table-'+k,r.name,k===table?'on':'')).join('')}</div>
 <div class="description">${describe(table)}<p>${table==='cs'?'初学推荐 · 跟着提示打一局，熟悉常主。':table==='xt'?'六张常主有追叫限制，低叫可提高积分。':'家庭挑战 · 底少难守，连对扣底可翻四倍。'}</p></div>
 <div class="start">${btn('new-1','快速开局','gold')}${btn('new-6','六局联赛')}</div>
 <small>短局一局即结算 · 联赛按总积分排名</small>
 <div class="saves">${saves}</div></aside>
 </section>`;
}
function seat(i,trick,winner){
 const play=trick.find(p=>p.seat===i),call=g.calls.filter(a=>a.seat===i).at(-1);
 const turn=!showLast&&g.turn===i;
 const role=g.phase==='bid'?(call?(call.bid?call.bid+' 分':'不叫'):'待叫'):(g.dealer===i?'庄':'闲');
 return `<div class="seat ${turn?'turn':''} ${winner===i?'winner':''}">
 <div class="who"><u>${['南','东','北','西'][i]}</u><strong>${players[i]}</strong>
 <b class="${i===g.dealer?'lord':''}">${role}</b><small>${g.hands[i].length} 张</small></div>
 ${play?spread(play.cards):!showLast&&g.front?.[i]?spread(g.front[i]):`<div class="backs">${turn?phases[g.phase]+'中':i===0?'我的位置':'<i></i><i></i><i></i>'}</div>`}
 </div>`;
}
function scoreboard(){
 const limit=g.bid||rules().max;
 return `<div class="stats"><div><small>${rules().name}　${g.round}/${g.length} 局</small>
 <strong>${g.phase==='play'?'第 '+(g.history.length+(showLast?0:1))+' 墩':phases[g.phase]}</strong></div>
 <div><small>${g.phase==='bid'?'当前最低':'庄家 · '+players[g.dealer]}</small><strong>${g.bid||'—'} 分</strong></div>
 <div><small>本局主牌</small><strong>${trump()}</strong></div>
 <div><small>闲家抓分</small><strong>${g.caught} / ${limit}</strong><meter value="${Math.min(limit,g.caught)}" max="${limit}"></meter></div>
 <div><small>我的积分</small><strong>${signed(g.scores[0])}</strong></div></div>`;
}
function felt(){
 const last=g.history.at(-1),trick=showLast?last.trick:g.trick;
 const winner=trick.length?E.winning(trick,g.t,rules()).seat:null;
 let detail=g.phase==='bid'?`${g.calls.slice(-4).map(x=>players[x.seat]+' '+(x.bid||'不叫')).join('　')||'最低叫分者坐庄'}`:
  g.phase!=='play'?`${players[g.dealer]}拿底 ${rules().bottom} 张`:
  trick.length?`${players[trick[0].seat]}领 · ${E.shape(trick[0].cards,g.t,rules())} · 桌面 ${E.sum(trick.flatMap(p=>p.cards))} 分`:'等待领牌';
 if(showLast)detail=players[last.win]+' 收墩 · '+(last.win===g.dealer?'守住 ':'闲家 +')+last.pts+' 分';
 return `<div class="felt">${[3,2,1].map(i=>seat(i,trick,winner)).join('')}
 <div class="middle">${detail}</div>${seat(0,trick,winner)}</div>`;
}
function hand(){
 const hand=g.hands[0],r=rules(),t=g.t;
 const pair=new Set(E.pairs(hand).flat()),order='DSCHM';
 const weight=c=>(byPair&&pair.has(c)?1000:0)+100*order.indexOf(E.suit(c,t))+E.rank(c,t,r);
 const sorted=hand.slice().sort((a,b)=>weight(b)-weight(a)||a.localeCompare(b));
 const can=myTurn()&&['play','bury'].includes(g.phase);
 const f=can&&g.trick.length?E.follow(hand,g.trick[0].cards,t,r):null;
 const disabled=c=>{
   if(!can)return true;
   if(selected.includes(c))return false;
   if(g.phase==='bury')return selected.length>=r.bottom;
   if(!f)return selected.length>0&&E.suit(c,t)!==E.suit(selected[0],t);
   if(selected.length>=f.n)return true;
   if(!f.pool.includes(c))return selected.filter(x=>!f.pool.includes(x)).length>=f.n-f.need;
   return f.n===2&&f.pair===1&&(!pair.has(c)||selected.length>0&&E.face(selected[0])!==E.face(c));
 };
 return `<div class="handbar"><span>手牌 ${hand.length}　·　主 ${hand.filter(c=>E.suit(c,t)==='M').length}　·　${pair.size/2} 对</span>
 ${btn('sort',byPair?'整理 · 对子优先':'整理 · 主牌优先')}</div>
 <div class="hand">${sorted.map(c=>card(c,false,disabled(c))).join('')}</div>`;
}
function coaching(){
 const v=E.view(g);
 if(showLast)return '本墩结束，金框为赢家';
 if(g.turn)return players[g.turn]+'正在'+phases[g.phase]+'…';
 if(g.phase==='bid')return !g.bid?'首家必叫。叫得越低越容易坐庄，也越难守。':E.bids(v).includes(0)?'继续压低分数，或不叫退出竞庄。':'有六张常主，须应叫到 60 分或更低。';
 if(g.phase==='trump')return '新拿的牌标有「底」。请选择主花色'+(v.r.noTrump?'，也可选无主。':'。');
 if(g.phase==='bury')return '选 '+rules().bottom+' 张埋底 · 已选 '+selected.length+' 张，共 '+E.sum(selected)+' 分';
 if(!g.trick.length)return '你领牌 · 可出单张、对子或拖拉机';
 const f=E.follow(v.hand,v.trick[0].cards,v.t,v.r);
 if(!f.need)return '缺'+suits[f.s]+'，可垫牌'+(f.s==='M'?'':'或用同型主牌毙牌')+' · 已选 '+selected.length+'/'+f.n;
 return `跟 ${suits[f.s]} ${f.need} 张${f.run?'，含 '+f.run/2+' 连对':''}${f.pair?'，共 '+f.pair+' 对':''}${f.n>f.need?'，另补 '+(f.n-f.need)+' 张':''} · 已选 ${selected.length}/${f.n}`;
}
function actions(){
 const v=E.view(g);
 let body='',why='';
 if(showLast)body=btn('skip','下一墩 ›');
 else if(myTurn()){
   if(g.phase==='bid'){
     const options=E.bids(v),lower=options.filter(n=>n&&n<options[0]-10);
     body=options.filter(n=>!lower.includes(n)).map((n,i)=>btn('bid-'+n,n?'叫 '+n:'不叫',i?'':'gold')).join('')+
       (lower.length?btn('lower','跳叫 ▾'):'');
   }else if(g.phase==='trump'){
     body=E.trumpOptions(v.r).map(s=>btn('trump-'+s,s==='N'?'无主':marks[s]+' '+suits[s],s==='H'||s==='D'?'coral':'')).join('');
   }else{
     why=E.error(v,selected);
     body=btn('clear','清空','',!selected.length)+btn('play',g.phase==='bury'?'确认埋底':'出牌','gold',!!why);
   }
   body=btn('hint','提示','hint')+body;
 }
 return `<div class="actions"><div aria-live="polite">${coaching()}<small>${note||(selected.length&&why?why:myTurn()&&g.phase==='play'&&selected.length?'可以出牌':'')}</small></div>
 <div class="buttons">${body}</div></div>`;
}

function standings(){
 return `<table><thead><tr><th>名次</th><th>牌友</th><th>本局</th><th>累计</th></tr></thead><tbody>${[0,1,2,3].sort((a,b)=>g.scores[b]-g.scores[a]).map(i=>`<tr class="${i===0?'mine':''}"><td>${1+g.scores.filter(s=>s>g.scores[i]).length}</td><td>${players[i]} ${g.dealer===i?'· 庄':''}</td><td>${g.result?signed(g.result.delta[i]):'—'}</td><td>${signed(g.scores[i])}</td></tr>`).join('')}</tbody></table>`;
}
function result(){
  globalThis.ArcadeShowdown?.solo(g,E,players);
 const a=g.result,last=g.history.at(-1),done=g.length===g.round;
 return `<section class="result">
 <div class="eyebrow">${rules().name}　 /　 第 ${g.round} 局　 /　 ${players[g.dealer]}坐庄 · ${trump()}</div>
 <h1>${a.delta[0]>0?'本局胜利':'本局落败'} · ${a.title}</h1>
 <div class="summary"><div><strong>闲家 ${a.total} 分　庄分 ${g.bid}</strong>
 <p>末墩由${players[last.win]}拿下，${a.factor?'主牌扣底':'未扣底'}。<br>抓分 ${g.caught} + 底分 ${a.buried} × ${a.factor} = ${a.total}</p>
 ${spread(g.bottom)}
 <p>胜负倍率 ${a.level} × 档位 ${a.tier}，庄家计三份。</p></div>
 <div>${standings()}<p>${done&&g.length===6?'联赛结束 · '+players.filter((_,i)=>g.scores[i]===Math.max(...g.scores)).join('、')+'夺冠':done?'本桌结束':'联赛已完成 '+g.round+' / 6 局'}</p></div></div>
 <div class="buttons">${btn('home','返回选桌')}${btn('log','回看牌谱')}${done?btn('again',g.length===1?'再来一局':'再开联赛','gold'):btn('next','下一局','gold')}</div>
 </section>`;
}
function help(){
 return `<h3>一局怎么赢</h3>
 <p>你坐南，依次到东、北、西。庄家单独守分，其他三人合力抓分。比如叫 70，闲家拿到 70 就赢。每张 5 算 5 分，10 和 K 各 10 分，共 200 分。队友稳大时，给他送分！</p>
 <h3>开局四步</h3>
 <p>① 首家必叫，往后每次至少降 5。可跳叫，最低 5 立即定庄。不叫就退出本轮竞庄。最低者坐庄，保庄下局先叫，失守则下家先叫。</p>
 <p>② 庄家拿底定主，无主只留常主。③ 点牌埋回同样张数，可埋分，留意最后被扣底。④ 庄家首出，之后每墩赢家领牌。点「提示」只给建议，点已选牌可撤回。</p>
 <h3>认牌与跟牌</h3>
 <p>金边角标为主。大王 ＞ 小王 ＞ 正7 ＞ 副7 ＞ 正2 ＞ 副2 ＞ 主花色 A 到 5。正指所定花色，副指其余花色。无主时所有 7 同级、2 同级。副牌每门按 A K Q J 10 9 8 6 5 排，去六桌跳过 6。牌下数字标分值。</p>
 <p>可领单张、同花同点的对子、同门相邻的连对（拖拉机）。例如 ♣66 + ♣88，去六桌可用 ♣55 + ♣88。主牌合为一门，主 A 对可接副 2 对。无主时常主不组连对。</p>
 <p>必须跟相同张数，先跟足首门。跟对有对必出，跟拖拉机先配最长连对，再尽量配足对子。缺张补任意牌。彻底缺门时，可出全主同型毙牌，也可垫牌。主胜副，同型比最大张，同大先出赢。牌桌金框标出当前最大。</p>
 <h3>选桌差异</h3>
 ${Object.entries(E.tables).map(([id,r])=>`<p><b>${r.name}</b><br>${describe(id)}</p>`).join('')}
 <p>湘潭桌持至少六张王、7、2 时，已有叫分高于 60 就必须应到 60 或以下。首叫不受限。70～55、50～35、30～5 分别按 1、2、3 档计。另两桌不强追，均为 1 档。</p>
 <h3>结算与续玩</h3>
 <p>只有闲家以主牌赢末墩才能加底分。先比庄分，闲家达标为垮庄，超出至少 40 为小倒、至少 70 为大倒。未达标为保庄，低于 30 为小光，零分清光。三档胜负分别 ×1、×2、×3，再乘叫分档。庄家独计三份，每位闲家一份，六局总分最高夺冠。</p>
 <p>根据民间玩法整理，四底为自定挑战桌。各桌均不甩牌、不投降，均打满全手。短局与联赛各自自动存一份。可用 Tab 和回车操作，Esc 暂停，B 随手记，恢复需手动点击。</p>`;
}
function book(){
 return `${standings()}<h3>叫分记录</h3><p>${g.calls.map(c=>players[c.seat]+' '+(c.bid||'不叫')).join('　')||'尚未叫分'}</p>
 ${g.bottom.length&&(g.result||g.dealer===0&&g.phase==='play')?'<h3>所埋底牌</h3>'+spread(g.bottom):''}
 <h3>收墩记录 · 近到远</h3>
 ${g.history.slice().reverse().map((x,i)=>`<article>第 ${g.history.length-i} 墩 · ${players[x.win]}收 ${x.pts} 分
 ${x.trick.map(p=>`<div>${players[p.seat]}　${list(p.cards)}</div>`).join('')}</article>`).join('')||'还没有收牌。'}`;
}
function panel(){
 overlay.hidden=!layer;
 app.inert=!!layer;
 $('tools').inert=!!layer;
 if(!layer){overlay.replaceChildren();return}
 let title='',body='',end=btn('close',live()?'继续游戏':'返回','gold');
 if(layer==='pause'){
   title='牌局暂停';
   body=`<p>${rules().name} · 第 ${g.round} 局 · ${phases[g.phase]}<br>进度已保留，恢复后继续当前回合。</p>${standings()}`;
   end=btn('home','返回选桌')+btn('restart','重新开场')+end;
 }else if(layer==='help'){title='三打哈 · 玩法';body=help();end=btn('close','知道了','gold')}
 else if(layer==='log'){title='本局牌谱';body=book()}
 else if(layer==='lower'){
   title='跳叫庄分';const v=E.view(g);
   body=`<p>分数越低，保庄越难。叫 5 分直接坐庄。</p><div class="buttons">${E.bids(v).filter(Boolean).map(n=>btn('bid-'+n,n+' 分')).join('')}</div>`;
   end=btn('close','取消');
 }else{
   title='重新开场？';body='<p>这会替换该模式原来的牌局和累计积分。另一模式的存档会保留。</p>';
   end=btn('cancel','取消')+btn('confirm','确定重开','gold');
 }
 overlay.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-label="${title}"><h2>${title}</h2><div class="scroll">${body}</div><div class="buttons">${end}</div></section>`;
 overlay.querySelector('.modal>.buttons button').focus({preventScroll:true});
 if(layer==='help')window.ArcadeSolo?.guide?.('#overlay .modal>h2');
}
function render(){
 clearTimeout(timer);
 window.ArcadeSolo?.active(live()&&!layer);
 tools();
 app.innerHTML=!g?home():g.result?result():`<section class="match">${scoreboard()}${felt()}${actions()}${hand()}</section>`;
 panel();
 if(!live()||layer)return;
 if(showLast)timer=setTimeout(advance,fast?440:1250);
 else if(g.turn)timer=setTimeout(()=>act(E.recommend(E.view(g))),fast?145:560);
}
function advance(){showLast=false;render()}
function persist(){
 slots[g.length]=g;
 write(g.length,E.save(g));
}
function enter(state){
 g=state;table=g.key;layer='';showLast=false;selected=[];note='';
 persist();render();
}
function act(action){
 const before=g.history.length;
 E.move(g,action);layer='';selected=[];note='';
 showLast=!g.result&&g.history.length>before;
 audio(g.result?(g.result.delta[0]>0?392:164):showLast?620:310,g.result?.delta[0]>0);
 persist();render();
}
function pop(name){
 if(!layer)focusBefore=document.activeElement?.dataset?.act;
 layer=name;
 clearTimeout(timer);window.ArcadeSolo?.active(false);panel();
}
function close(){
 layer='';render();
 if(focusBefore){
   const selector='[data-act="'+focusBefore+'"]';
   ($('tools').querySelector(selector)||app.querySelector(selector))?.focus({preventScroll:true});
 }
}
function pause(){
 if(live()&&(!layer||layer==='lower'))pop('pause');
}
function refresh(){
 const focused=document.activeElement?.dataset?.act;
 const section=app.querySelector('.match');
 section.querySelector('.actions').remove();
 section.querySelector('.handbar').remove();
 section.querySelector('.hand').remove();
 section.insertAdjacentHTML('beforeend',actions()+hand());
 if(focused)section.querySelector('[data-act="'+focused+'"]')?.focus({preventScroll:true});
}
function click(action){
 const [op,arg]=action.split('-');
 if(op==='skip'&&showLast){advance();return}
 if(op==='sound'){sound=!sound;write('sound',sound?'1':'0');tools();audio();return}
 if(op==='speed'){fast=!fast;write('speed',fast?'1':'0');render();return}
 if(op==='help'||op==='log'||op==='pause'||op==='lower'){pop(op);return}
 if(op==='close'){close();return}
 if(op==='home'){layer='';g=null;render();return}
 if(op==='cancel'){if(g)pop('pause');else close();return}
 if(op==='confirm'){enter(E.start(table,Number(layer.slice(-1))));return}
 if(op==='restart'){pop('reset'+g.length);return}
 if(op==='table'){table=arg;render();return}
 if(op==='resume'){enter(slots[arg]);return}
 if(op==='new'){
   const s=slots[arg];
   if(s&&(!s.result||s.round<s.length))pop('reset'+arg);
   else{audio();enter(E.start(table,Number(arg)))}
   return;
 }
 if(op==='again'){enter(E.start(g.key,g.length));return}
 if(op==='next'){E.next(g);enter(g);return}
 if(op==='sort'){byPair=!byPair;refresh();return}
 if(!myTurn())return;
 const v=E.view(g);
 if(op==='bid'){act(Number(arg));return}
 if(op==='trump'){act(arg);return}
 if(op==='play'){if(!E.error(v,selected))act(selected);return}
 note='';
 if(op==='pick'){
   selected=selected.includes(arg)?selected.filter(c=>c!==arg):selected.concat(arg);
   audio(selected.includes(arg)?540:340);
 }else if(op==='clear')selected=[];
 else if(op==='hint'){
   const a=E.recommend(v);
   if(g.phase==='bid')note=a?'建议叫 '+a+' 分，给闲家设一道门槛。':'建议不叫，转为合作抓分。';
   else if(g.phase==='trump')note='建议选'+suits[a]+'，综合主牌长度、对子和大牌。';
   else{selected=a.slice();note=g.phase==='bury'?'已预选，尽量保留主牌和对子。':'已预选合法出牌，确认或点牌调整。'}
 }
 refresh();
}
$('shell').addEventListener('click',ev=>{
 const button=ev.target.closest('button[data-act]');
 if(button&&!button.disabled&&(!layer||overlay.contains(button)))click(button.dataset.act);
});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('keydown',ev=>{
 if(ev.defaultPrevented||ev.isComposing||ev.repeat||ev.key!=='Escape'||document.querySelector('dialog[open]')||
 ev.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
 if(layer==='help'||layer==='log'||layer==='lower'){ev.preventDefault();close();return}
 if(!layer&&live()){ev.preventDefault();pause()}
});
render();
})();
