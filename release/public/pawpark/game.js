'use strict';
(()=>{
 const $=id=>document.getElementById(id),P=PawPark;
 const motionKey='pawpark.motion';
 let motion='立体';
 try{motion=localStorage.getItem(motionKey)||motion}catch{}
 function guide(){
   const d=$('guide')||document.body.appendChild(document.createElement('dialog'));
   d.id='guide';d.setAttribute('aria-labelledby','manual');
   d.innerHTML=`<h2 id="manual">汪汪骰乐园 · 玩法</h2>
   <h3>先计分 6 只</h3>
   <p>点顶部玩家的「进度」查看狗卡、缺少点数、后院和零食。每人起手两只狗、一份零食。各掷一枚放进自己的后院，最高者先手，最高同点者重掷决胜。依次轮流，先计分 6 只立即获胜。已计分和未计分合计最多 6 只。</p>
   <h3>轮选行动牌</h3>
   <p>轮到你时，选一张正面公共牌，翻面并依次执行，或直接计分。下回合开始只剩一张正面牌时，给它加一份零食，再翻开全部六张。选中有零食的牌就拿走上面的零食。</p>
   <h3>掷骰与放置</h3>
   <p>点骰子，再点任意同点数的发光斑纹，或送进后院。每批骰子要全部分完才能继续。刚掷完还没分配时，可花一份零食重掷整批，可连续使用。后院跨回合保留，超过 7 点立即爆掉，清空自己的后院和所有未计分狗身上的骰子，回合结束。</p>
   <h3>嚎叫、散步与奔跑</h3>
   <p>嚎叫先抽一只狗，再掷一枚。满六只仍要掷。散步掷两枚，分完可再掷一枚。奔跑掷三枚，之后可逐枚加掷，直到停下或爆掉。</p>
   <h3>打滚、叼回与讨食</h3>
   <p>打滚把后院全部骰子拿起重掷，再选择是否加掷一枚。空后院也能加掷。叼回掷八枚，选一种点数，保留该点数的所有骰子进行分配，其余退回。讨食拿一份零食，每个未计分爪印再多拿一份。</p>
   <h3>两种计分</h3>
   <p>有狗填满时，可用自己的回合一次计分所有填满的狗。行动中若所有狗都满了，必须先分完这批骰子且没爆掉，才能立即自动计分，之后继续未完成的行动。每计分一只补一只，直到总数达六只。计分不清后院。</p>
   <h3>公共库存</h3>
   <p>共 40 枚骰子、20 份零食，不够时只拿剩余数量。回合开始若骰池空了，全员清空后院和狗身上的骰子，再正常行动。</p>
   <h3>单人挑战与对战</h3>
   <p>单人由你先手。d0g 起手一份零食，没有狗和后院。它掷一枚按 1～6 选牌，命中正面翻下并拿奖励，命中背面直接计分一只。每攒两份零食再计分一只。人机对战的电脑遵守玩家规则。好友房支持 2～4 人，断线 30 秒内可在原标签页刷新回座。</p>
   <h3>行动组合</h3>
   <p>默认领养日。随机组合固定嚎叫和打滚，黄、紫、蓝、绿各抽一张。自由跑把同色牌洗好叠放，重置时已用牌移到底部，嚎叫和打滚不换。</p>
   <p>${P.tricks.slice(6).map(([,name,text])=>name+' · '+text).join('<br>')}</p>
   <button id="got">知道了</button>`;
   $('got').onclick=()=>d.close();
   d.showModal();ArcadeSolo.guide('#manual',()=>d.close());d.scrollTop=0;
 }
 // Coordinates on the 225 × 200 illustration cells, in rule order.
 const spots=[
 [[99,133],[140,101],[180,130]],[[82,126],[125,104],[167,94]],
 [[89,142],[129,104],[172,135]],[[73,135],[114,104],[151,145]],
 [[81,143],[126,126],[173,119]],[[106,129],[140,88],[182,117]],
 [[82,141],[126,111],[166,137]],[[84,141],[121,102],[160,141]],
 [[86,131],[123,101],[165,123]],[[83,135],[121,103],[160,111]],
 [[119,137],[146,96],[188,133]],[[87,131],[127,110],[168,128]]
 ];
 let me=0;
 const die=x=>'⚀⚁⚂⚃⚄⚅'[x-1];
 // Six faces follow the same orientation as the yacht table. Only the engine decides the result.
 const pips=['','5','19','159','1379','13579','134679'];
 function yardDie(x){
   return '<span class="yardDie" role="img" aria-label="'+x+' 点">'+[...pips[x]].map(n=>
     '<i style="grid-area:'+Math.ceil(n/3)+'/'+(1+(n-1)%3)+'"></i>').join('')+'</span>';
 }
 function cube(x){
   const [r,t]=[[2,3],[6,3],[2,6],[2,1],[1,3],[5,3]][x-1];
   const turns=['rotateY(0deg)','rotateY(180deg)','rotateY(90deg)','rotateY(-90deg)','rotateX(90deg)','rotateX(-90deg)'];
   return '<span class="solid" aria-hidden="true">'+[x,7-x,r,7-r,t,7-t].map((v,i)=>
     '<span class="side" data-value="'+v+'" style="--turn:'+turns[i]+'">'+
     [...pips[v]].map(n=>'<i style="grid-area:'+Math.ceil(n/3)+'/'+(1+(n-1)%3)+'"></i>').join('')+'</span>').join('')+'</span>';
 }
 // Animate only an accepted step, using the previous board as the starting frame.
 function travel(root,key,complete){
   const [op,j,k,i]=key.split(':');
   if(op!=='place'&&op!=='yard')return false;
   const park=root.querySelector('.park');
   const source=park?.querySelectorAll('.cube')[op==='yard'?j:i];
   const target=op==='yard'?park?.querySelector('.fence'):
     park?.querySelectorAll('article')[j]?.querySelectorAll('.spot')[k];
   if(!source?.animate||!target)return false;
   const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
   if(!a.width||!b.height)return false;
   const dx=b.left+b.width/2-a.left-a.width/2;
   const dy=b.top+b.height/2-a.top-a.height/2;
   const scale=Math.min(1,b.height/a.height);
   const end={translate:dx+'px '+dy+'px',scale:String(scale)};
   park.inert=true;
   source.style.zIndex=5;
   const flight=source.animate([
     {translate:'0px 0px',scale:'1'},
     {translate:dx*.48+'px '+(dy*.48-24)+'px',scale:'1.08',offset:.38},
     {...end,offset:.78},end
   ],{duration:580,easing:'ease-in-out',fill:'forwards',id:'paw-'+op});
   flight.finished.then(complete,complete);
   return true;
 }
 let viewer,seatNames=[];
 function portrait(id,name,slots=''){
   const a=id%12;
   return `<div class="pup" style="background-position:${a%4*100/3}% ${Math.floor(a/4)*50}%" ${slots?'':'role="img" aria-label="'+name+'"'}>${slots}</div>`;
 }
 function album(v){
   // The zero-score mascot is not a draw and must not reveal the top dog.
   if(!v.won.length)return v.robot?`<div class="pair" data-n="1"><article class="mascot"><strong>d0g <em>尚未计分</em></strong>${portrait(0,'d0g')}</article></div>`:'';
   return `<div class="pair album" data-n="${v.won.length}">${v.won.map(id=>{
     const {name}=P.cards[id];
     return `<article class="earned"><strong>${name} <em>✓ 已计分</em></strong>${portrait(id,name)}</article>`;
   }).join('')}</div>`;
 }
 function showProgress(root,s,seat,card){
   if(!viewer){
     viewer=document.body.appendChild(document.createElement('dialog'));
     viewer.id='pawProgress';
     viewer.setAttribute('aria-labelledby','pawTitle');
     viewer.innerHTML=`<div class="progressHead"><h2 id="pawTitle"></h2><button autofocus aria-label="关闭">×</button></div><div class="park"></div>`;
     viewer.querySelector('button').onclick=()=>viewer.close();
     viewer.onclose=()=>root.querySelector('[data-seat="'+viewer.dataset.seat+'"]')?.focus({preventScroll:true});
   }
   const v=P.progress(s,seat),name=seatNames[seat]||P.label(s,seat);
   viewer.dataset.seat=seat;viewer.dataset.match=s.id;
   viewer.querySelector('h2').textContent=name+' · 进度';
   const body=viewer.querySelector('.park');
   body.innerHTML=`<div class="summary" role="status">${v.active?'行动中　':''}已计分 ${v.score}/6　零食 ${v.treats}${v.robot?'':'　爪印 '+P.paws(v)}</div>
    ${v.robot?'':`<p>后院 <b class="yardTotal">${P.total(v)} 点</b>　<span class="fence">${v.yard.map(yardDie).join('')}</span>${v.dice.length?'　手中 <span class="fence">'+v.dice.map(yardDie).join('')+'</span>':''}</p>`}
    ${v.dogs.length?`<div class="pair" data-n="${v.dogs.length}">${v.dogs.map((d,i)=>card(d,i,true)).join('')}</div>`:''}
    ${album(v)}`;
   if(!viewer.open){viewer.showModal();viewer.scrollTop=0}
 }
 function paint(root,s,can,send,again,sel=-1){
   const p=s.players[s.turn],opts=can?P.options(s):[];
   const button=(key,text,cls='',ok=opts.includes(key))=>`<button class="${cls}" data-action="${key}" ${ok?'':'disabled'}>${text}</button>`;
   function card(d,j,inspect=false){
     const c=P.cards[d.id],a=d.id%12;
     const slots=c.rules.map((r,k)=>{
       const [x,y]=c.rules.length===4?[[127,91],[172,91],[128,136],[173,136]][k]:spots[a][c.rules.length===2&&k===1?2:k];
       const key='place:'+j+':'+k+':'+sel;
       return `<button style="left:${x/2.25}%;top:${y/2}%" class="spot ${d.a[k]?'filled':'next'}" data-action="${key}" aria-label="${c.name} 第${k+1}格 ${d.a[k]||r}" ${!inspect&&opts.includes(key)?'':'disabled'}>${d.a[k]?die(d.a[k]):r}</button>`;
     }).join('');
     return `<article><strong>${c.name} <em>${P.full(d)?'已填满':c.paws?'🐾 × '+c.paws:d.a.filter(Boolean).length+'/'+c.rules.length}</em></strong>
     ${portrait(d.id,c.name,slots)}
     ${inspect?`<small>${P.full(d)?"等待计分":"还缺 "+c.rules.filter((r,k)=>!d.a[k]).join("、")+" 点"}</small>`:""}</article>`;
   }
   const hand=s.dice.map((x,i)=>`<button class="cube ${sel===i?'chosen':''}" aria-label="第${i+1}枚，${x}点" aria-pressed="${sel===i}" data-action="${s.phase==='fetch'?'keep:'+x:'pick:'+i}" ${can&&['assign','fetch'].includes(s.phase)?'':'disabled'}>${cube(x)}</button>`).join('');
   const x=s.dice[sel],total=P.total(p),sum=total+(x||0);
   const yard=button('yard:'+sel,`<span>后院 <strong>${total}${x?' → '+sum:''} 点</strong></span><span class="fence">${p.yard.map(yardDie).join('')}</span><span>${sum>7?'将爆掉 · 全部清骰':x?'送入 '+x+' 点':'超过 7 点爆掉'}</span>`,'yard '+(sum>7?'danger':''));
   const score=s.players.map((v,i)=>`<button data-seat="${i}" aria-haspopup="dialog" class="${s.turn===i&&!s.finish?'active':''}">${P.label(s,i)}${i===me&&s.mode==='online'?'·我':''} ${v.score}/6 零食 ${v.treats}${v.robot?'':' 院 '+P.total(v)} <b>进度 ›</b></button>`).join('');
   const canPlace=opts.some(k=>k.startsWith('place:')&&k.endsWith(':'+sel));
   const tip=s.phase==='fetch'?'选一个点数，拿走所有同点骰':!x?'选骰子，放到同点斑纹或后院':canPlace?'点绿色斑纹放入 '+x+' 点':'没有同点空位，可送后院'+(opts.includes('retry')?'或整批重掷':'');
   const tiles=s.tiles.map((t,i)=>{
     const [,name,desc]=P.tricks.find(v=>v[0]===t.key);
     return button(t.key,`<span>${i+1} · ${name}${t.treats?'　+'+t.treats+' 零食':''}</span><small>${t.up?(t.key==='beg'?'拿 '+(1+P.paws(p))+' 份零食':desc):s.trick===t.key?'执行中':'已翻面'}</small>`,'trick '+(t.up?'up':'down')+(s.trick===t.key?' current':''));
   }).join('');
   const done=p.dogs.filter(P.full).length;
   const buttons=opts.includes('score')?button('score','计分 '+done+' 只 · 本回合不选牌','gold'):
     opts.includes('more')?button('more','加掷 1 枚','rush')+button('stop','结束回合','gold'):
     opts.includes('retry')?button('retry','整批重掷 · 1 零食'):'';
   const actions=opts.filter(k=>!['retry','stop','score','more'].includes(k)&&!k.match(/^(place|yard|keep):/)&&!s.tiles.some(t=>t.key===k))
     .map(k=>button(k,P.describe(s,k))).join('');
   const prompt={dig:'还能调整 '+s.adjust+' 次，或跳过',trot:'选要移动的骰子',move:'选目标，点数会随位置改变',
     retrieve:'按牌堆顶的点数取一枚骰子',bolt:'选择预留数量',guard:'先指定最大保留点数',filter:'确定保留范围，或整批重掷',
     search:'保留一组总和为 8 的骰子',dogpile:'选自己的骰子加入这次掷骰'}[s.phase];
   const pack=p.robot?s.players[0]:p;
   const stamp=s.id+':'+s.step;
   const rolling=!s.finish&&hand&&s.event?.rolled?.length&&root.dataset.step!==stamp;
   const consecutive=root.dataset.step===s.id+':'+(s.step-1);
   root.dataset.step=stamp;
   const old=root.firstElementChild;
   if(consecutive&&motion==='立体'&&s.event&&travel(root,s.event.key,()=>{
     if(root.firstElementChild===old)paint(root,s,can,send,again);
   }))return;
   const winner=s.finish&&s.players[s.winner];
   if(winner){
     root.innerHTML=`<div class="park victory">
       <div class="track">${score}</div>
       ${album(winner)}
       ${again?`<div class="tray"><h2 role="status">${s.finish}</h2>${button('again','再来一局','gold',true)}</div>`:''}
     </div>`;
   }else root.innerHTML=`<div class="park">
   <div class="track">${score}</div>
   <div class="pack">
   <div class="owner">${p.robot?'你的狗狗':P.label(s,s.turn)+'的狗狗'} · 爪印 ${P.paws(pack)}　${pack.won.length?'已计分 '+pack.won.map(id=>P.cards[id].name).join('、'):''}</div>
   <div class="pair" data-n="${pack.dogs.length}">${pack.dogs.map((d,i)=>card(d,i)).join('')}</div>
   </div>
   <div class="tray">
   <div class="rollLine"><span role="status">${s.note}</span>${button('motion','掷骰 · '+motion,'motion',true)}</div>
   ${s.finish?'':`
   <b>${!can?P.label(s,s.turn)+'行动中':s.phase==='pick'?'轮到你选行动'+(done?'或计分':''):s.phase==='extra'?'继续加掷吗？':prompt||tip}</b>
   ${hand?`<div class="rackDice">${hand}</div>`:''}
   ${p.robot?'':yard}
   <div class="commands">${buttons}${actions}</div>
   <div class="tricks">${tiles}</div>`}
   </div></div>`;
   if(viewer?.open){
     if(viewer.dataset.match===s.id)showProgress(root,s,+viewer.dataset.seat,card);
     else viewer.close();
   }
   const tray=root.querySelector('.tray');
   if(rolling){
     const status=tray.querySelector('[role=status]');
     status.textContent='掷骰中…';
     const dice=[...tray.querySelectorAll('.solid')];
     tray.inert=true;
     const settle=()=>{status.textContent=s.note;tray.classList.remove('rolling','simple');tray.inert=false};
     if(motion==='立体'&&tray.getAnimations&&CSS.supports('width','1cqw')){
       tray.classList.add('rolling');
       Promise.allSettled(tray.getAnimations({subtree:true}).map(a=>a.finished)).then(settle);
     }else{
       // Keep the dice stationary in reduced motion mode.
       tray.classList.add('simple');
       const faces=dice.map(d=>[...d.children]);
       const frame=i=>dice.forEach((d,j)=>d.replaceChildren(faces[j][i]));
       frame(2);
       setTimeout(()=>frame(4),150);
       setTimeout(()=>{frame(0);settle()},320);
     }
   }
   root.onclick=e=>{
     const seat=e.target.closest('[data-seat]');
     if(seat)return showProgress(root,s,+seat.dataset.seat,card);
     const b=e.target.closest('[data-action]');
     if(!b||b.disabled||tray.inert||b.closest(".park").inert)return;
     const key=b.dataset.action;
     if(key==='motion'){
       motion=motion==='简化'?'立体':'简化';
       try{localStorage.setItem(motionKey,motion)}catch{}
       b.textContent='掷骰 · '+motion;
       return;
     }
     if(key==='again')return again();
     if(key.startsWith('pick:')){
       const i=+key.slice(5);
       paint(root,s,can,send,again,sel===i?-1:i);
       (root.querySelector('.spot:enabled')||root.querySelector('[data-action="'+key+'"]'))?.focus({preventScroll:true});
     }else send(key);
   };
 }
 if(!$('home')){
   for(const id of ['prefs','setup','settingsTitle'])if($(id))$(id).textContent='行动设置';
   window.ArcadeRender=({g,submit,can,room})=>{
     me=room.me;
     seatNames=g.park.finish&&room.finalNames?room.finalNames.map((name,i)=>name&&(i+1)+' 号 · '+name):[];
     for(const u of room.users)seatNames[u.seat]=(u.seat+1)+' 号 · '+u.name;
     $('status').hidden=true;$('field').hidden=false;$('console').hidden=true;
     paint($('field'),{...g.park,finish:g.finish},can,data=>submit('answer',{data}));
   };
   window.ArcadeRender.waitingLabel='等待伙伴加入';
   window.ArcadeRender.stop=()=>viewer?.close();
   window.ArcadeRender.guide=guide;
   return;
 }
  $('rules').onclick=guide;
  let sound=true;
  $('sound').onclick=()=>{
    sound=!sound;$('sound').textContent=sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',sound);
  };

 let timer,current;
 function screen(mode){
   clearTimeout(timer);
   if(current&&!current.s.finish)current.save({type:'leave'},current.s,'主动退出');
   current=null;
   $('home').hidden=mode==='play';$('play').hidden=mode!=='play';
   $('return').textContent=mode==='play'?'‹ 菜单':'‹ 返回上一级';
   $('return').onclick=mode==='play'?e=>{e.preventDefault();screen('modes')}:null;
   ArcadeSolo.active(mode==='play');
 }
 function start(mode){
   screen('play');
   const s=P.start(mode==='solo'?1:2,mode,1,$('set').value),save=MatchSteps.local('pawpark',s.mode);
   window.ArcadeSolo?.track?.('board',()=>({step:s.step,turn:s.turn,scores:s.players.map(p=>p.score),over:!!s.finish,winner:s.winner}));
   current={s,save};save({type:'start'},s);
   function render(){
     const seat=s.turn,bot=s.players[seat].bot;
     function play(input){
       P.move(s,input);
       save({type:bot?'bot':'answer',seat,input},s,s.finish);
       if(sound&&!bot)ArcadeKit.beep();
       render();
     }
     paint($('mission'),s,!bot,play,()=>start(mode));
     if(bot&&!s.finish)timer=setTimeout(()=>play(P.bot(s)),850);
   }
   render();
 }
 for(const [key,name] of P.sets)$('set').add(new Option(name,key));
 document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>start(b.dataset.mode));
})();
