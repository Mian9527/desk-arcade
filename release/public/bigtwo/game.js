'use strict';
(()=>{
const E=Chudi,$=s=>document.querySelector(s),app=$('#app'),key='bigtwo-ticket';
const rules=E.rules('hk'),selected=new Set();
let room,ws,retry,away=false,bySuit=false,toast,ctx,source;
const modes={brief:'精简',all:'完整',off:'关闭'};
let mode=['all','off'].includes(localStorage.bigtwoSound)?localStorage.bigtwoSound:'brief';
let face=Number(localStorage.bigtwoFace)||0;
if(!Number.isInteger(face)||face<0||face>8)face=0;
const announce=createAnnouncer();
const sound=$('#sound');
function unlock(){
  if(mode==='off'||!window.AudioContext)return;
  if(!ctx){
    ctx=new AudioContext();
    ctx.output=ctx.createGain();
    ctx.output.gain.value=.45;
    ctx.output.connect(ctx.destination);
    ctx.clip=fetch('calls.wav').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>null);
  }
  ctx.resume();
}
let cue=0;
async function call(n){
  const id=++cue;
  if(mode==='off'||!ctx)return;
  const buffer=await ctx.clip;
  if(!buffer||id!==cue||mode==='off')return;
  source?.stop();
  source=ctx.createBufferSource();
  source.buffer=buffer;source.connect(ctx.output);
  source.start(0,n*1.2,1.2);
}
document.addEventListener('click',unlock,true);
function label(){sound.textContent='粤语 · '+modes[mode]}
label();
sound.onclick=()=>panel(`<h2>粤语配音</h2>
  <div class="options">${Object.entries(modes).map(([id,text])=>`<button data-mode="${id}" aria-pressed="${mode===id}">${text}</button>`).join('')}</div>
  <p>精简模式只报剩一张、铁支或同花顺和胜出。每局最多三句。</p>
  <p>完整模式保留开局、过牌和各类牌型的配音。</p>`);
$('#panel').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.mode){
    mode=localStorage.bigtwoSound=b.dataset.mode;
    cue++;source?.stop();label();unlock();
  }else if(b.dataset.face){
    face=Number(b.dataset.face);
    localStorage.bigtwoFace=face;
    $('#portrait').innerHTML=Cards.avatar(face);
  }else return;
  $('#panel').close();
};
function tip(s){
  if($('#joinBox').open){
    $('#joinError').textContent=s;$('#joinError').hidden=false;
    return;
  }
  clearTimeout(toast);$('#tip').textContent=s;$('#tip').hidden=false;
  toast=setTimeout(()=>$('#tip').hidden=true,2500);
}
function panel(html){
  $('#panel section').innerHTML=html;
  $('#panel form').hidden=html.startsWith('<h2>港式大老二');
  $('#panel').showModal();
  if($('#panel form').hidden)ArcadeSolo.guide('#guide h2',()=>$('#panel').close());
}
$('#rules').onclick=()=>panel(`<h2>港式大老二</h2>
<p>四家各 13 张，首手必须带 ♦3，先出完即胜。起手集齐全部 13 种点数，一条龙直接获胜。</p>
<p>3 最小，A 之后是 2。同点按 ♦ ＜ ♣ ＜ ♥ ＜ ♠ 比大小，最大单张是 ♠2。</p>
<p>可出单张、对子、三条或五张。跟牌张数相同且要更大。连续三家过牌后，最后出牌者重新领出。</p>
<p>五张从小到大为顺子、同花、葫芦、铁支（四带一）、同花顺。顺子 A2345 最大，其次 23456、10JQKA，JQKA2 无效。同花比最大牌。</p>
<p>按剩牌扣分，10 至 12 张双倍，13 张三倍。每局独立结算。</p>`);
function send(op,data={}){
  if(ws?.readyState!==1)return tip('连接恢复后再试');
  if(['play','start','lobby','join','solo','create'].includes(op))busy(true);
  ws.send(JSON.stringify({op,rev:room?.rev,...data}));
}
function busy(value){
  app.inert=value;
  $('#enter button').disabled=value;
}
function reset(){
  busy(false);
  $('#leaveBox').close();
  sessionStorage.removeItem(key);
  room=null;selected.clear();$('#panel').close();$('#joinBox').close();render();
}
function connect(){
  clearTimeout(retry);
  ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/bigtwo/play','arcade.v2');
  window.ArcadeChat?.attach(ws);
  let restoring=false;
  ws.onopen=()=>{
    $('#status').textContent='已连接';
    const ticket=sessionStorage.getItem(key);
    if(ticket){restoring=true;send('resume',{ticket})}
  };
  ws.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.type==='error'){busy(false);return tip(m.message)}
    if(m.type==='gone'){restoring=false;reset();return tip(m.reason)}
    if(m.type!=='room')return;
    busy(false);
    if(m.ticket)sessionStorage.setItem(key,m.ticket);
    if(room?.rev!==m.rev){
      if(!m.game||!room?.game||room.game.winner!==null||m.game.winner!==null||
        m.game.history.length!==room.game.history.length&&room.game.turn===room.me)selected.clear();
      if(m.game&&!restoring){
        const clip=announce(m.game,mode,performance.now());
        if(clip!==undefined)call(clip);
      }
    }
    $('#joinBox').close();
    if(m.game?.winner!=null)$('#tip').hidden=true;
    restoring=false;room=m;render();
  };
  ws.onclose=e=>{
    if(e.target!==ws)return;
    busy(!!room);
    $('#status').textContent='重连中';
    if(!away)retry=setTimeout(connect,1200);
  };
}
window.addEventListener('pagehide',()=>{away=true;clearTimeout(retry);ws.close()});
window.addEventListener('pageshow',e=>{if(e.persisted){away=false;connect()}});
function btn(op,text,cls='',disabled=false){
  return `<button data-op="${op}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`;
}
function menu(){
  app.innerHTML=`<div id="home"><img class="cover" src="/art/bigtwo-cover.webp" alt=""><section class="menu">
  <h1><img src="logo.svg" alt="大老二"></h1>
  <div class="login"><div class="who"><button id="portrait" aria-label="更换头像" data-op="avatar">${Cards.avatar(face)}</button>
  <input id="nick" placeholder="输入昵称" maxlength="10" aria-label="昵称"></div>
  ${btn('solo','单人开局','gold start')}
  <div class="row">${btn('create','＋ 创建房间')}${btn('joinBox','加入房间')}</div>
  <footer>港式四人桌　·　空位由电脑补齐</footer></div></section></div>`;
  $('#nick').value=localStorage.bigtwoNick||'';
  const code=new URLSearchParams(location.search).get('room');
  if(/^\d{4}$/.test(code)&&!sessionStorage.getItem(key)){
    history.replaceState(null,'',location.pathname);
    joinBox(code);
  }
}
function joinBox(code=''){
  $('#joinError').hidden=true;
  $('#joinName').value=$('#nick').value;
  $('#code').value=code;
  $('#joinBox').showModal();
  $(code?'#joinName':'#code').focus();
}
$('#enter').onsubmit=e=>{
  e.preventDefault();
  const name=$('#joinName').value.trim();
  localStorage.bigtwoNick=name;
  send('join',{name,face,code:$('#code').value});
};
function card(c,hand=false){
  const tag=hand?'button':'span';
  const attrs=hand?`data-id="${c}" aria-pressed="${selected.has(c)}"`:'';
  const label=['方块','梅花','红心','黑桃'][c%4]+E.label(c).slice(1);
  return `<${tag} class="card" ${attrs} aria-label="${label}">${Cards.legacy(artId(c))}</${tag}>`;
}
function view(){
  const g=room.game;
  return {...g,r:rules,seat:room.me,done:g.winner!==null};
}
function refresh(){
  const v=view(),mine=v.turn===room.me;
  const error=E.check(v,[...selected]);
  const hand=$('#hand'),order=E.sort(v.hand,rules,bySuit);
  for(const node of [...hand.children])if(!order.includes(+node.dataset.id))node.remove();
  order.forEach((id,i)=>{
    let node=hand.querySelector('[data-id="'+id+'"]');
    if(!node){
      hand.insertAdjacentHTML('beforeend',card(id,true));
      node=hand.lastElementChild;
    }
    if(hand.children[i]!==node)hand.insertBefore(node,hand.children[i]);
    if(node.ariaPressed!==String(selected.has(id)))node.ariaPressed=String(selected.has(id));
  });
  $('[data-op=hint]').disabled=!mine;
  $('[data-op=pass]').disabled=!mine||!v.top;
  $('[data-op=play]').disabled=!mine||!!error||!selected.size;
  $('#turn').textContent=v.top?actorName(v,v.owner,v.history.findLastIndex(a=>a.seat===v.owner))+' · '+v.top.name:v.must===0?'首手带 ♦3':'自由领出';
  $('#prompt').textContent=!mine?'等待 '+actorName(v,v.turn)+' 出牌':selected.size?
    error||E.classify([...selected],rules).name:v.must===0?'轮到你，首手须带 ♦3':v.top?'轮到你跟牌':'由你领出';
}
function render(){
  app.className=room?'table':'home';
  $('.hallReturn').hidden=!!room;
  $('#roomBar').hidden=!room;
  if(!room)return menu();
  const {game:g,users,me,host,code,solo}=room;
  $('#roomBar strong').textContent=solo?'单人练习':'房号 '+code;
  $('[data-op=history]').hidden=!g;
  if(g?.winner!==null)$('#leaveBox').close();
  if(!g){
    app.innerHTML=`<section class="lobby"><small>邀请牌友输入房号</small><h1>${code}</h1>${btn('invite','复制邀请')}
    ${Array.from({length:4},(_,i)=>{const u=users[i];return `<p class="chair">${u?Cards.avatar(u.face):i+1}　${u?u.name+(i===me?'（你）':'')+(u.host?' · 房主':'')+(u.online?' · 就位':' · 重连中'):'空位 · 开局后电脑补齐'}</p>`}).join('')}
    <footer>港式四人桌 · 每人 13 张 · 首手带 ♦3</footer>
    ${host?btn('start',users.some(u=>!u.online)?'等待重连':users.length<2?'等待牌友':'开始对局','gold',users.length<2||users.some(u=>!u.online)):'等待房主开局'}</section>`;
    return;
  }
  if(g.winner!==null){
    const rows=['south','east','north','west'].map((pos,d)=>{
      const i=(me+d)%4,hand=g.reveal[i];
      const caption=i!==g.winner?'余牌 '+hand.length+' 张':g.dragon?'一条龙':'最后一手';
      return `<div class="reveal ${pos}"><strong>${actorName(g,i)} · ${caption}</strong>
        <div class="pile" style="--count:${hand.length}">${hand.map(c=>card(c)).join('')}</div></div>`;
    }).join('');
    app.innerHTML=`<div class="felt"></div><section class="results">${rows}<section class="lobby"><small>本局结算</small><h2>${actorName(g,g.winner)} ${g.dragon?'一条龙':''}胜出</h2>
  ${g.bill.map((b,i)=>`<p>${actorName(g,i)}${i===me?'（你）':''}　${i===g.winner?'赢家':b.n+' 张 × '+b.factor+'　−'+b.points+' 分'}</p>`).join('')}
  ${host?btn('start','再来一局','gold',!solo&&(users.length<2||users.some(u=>!u.online)))+(solo?'':btn('lobby','返回房间')):'等待房主安排下一局'}</section></section>`;
    return;
  }
  function seat(delta){
    const i=(me+delta)%4;
    return `<div class="seat" data-seat="${i}" data-face-id="${g.faces[i]}">${Cards.avatar(g.faces[i])}<div class="name"><span></span><b></b></div></div>`;
  }
  if(!$('#desk')){
    app.innerHTML=`<div class="felt" aria-hidden="true"></div>
    <section id="play"><div id="desk">
      <strong id="turn"></strong><div class="seats">${[3,2,1].map(seat).join('')}</div>
      ${['south','east','north','west'].map((pos,d)=>`<div class="played ${pos}" data-player="${(me+d)%4}"><div class="pile"></div><span></span></div>`).join('')}
    </div></section>
    <strong id="prompt" aria-live="polite"></strong>
    <div class="controls">${btn('pass','过牌')}${btn('hint','提示')}${btn('play','出牌','gold')}</div>
    <div class="rack">${seat(0)}<div id="hand" aria-label="我的手牌"></div>${btn('sort',bySuit?'按点数':'按花色')}</div>`;
  }
  tablePlays(g.history).forEach(({cards,passed,index},i)=>{
    const u=users.find(x=>x.seat===i),player=$('[data-seat="'+i+'"]');
    if(+player.dataset.faceId!==g.faces[i]){
      player.dataset.faceId=g.faces[i];
      player.querySelector('.avatar').outerHTML=Cards.avatar(g.faces[i]);
    }
    player.classList.toggle('active',i===g.turn);
    setText(player.querySelector('span:not(.avatar)'),(i===me?'我':actorName(g,i))+(!u?(g.takeoverAt?.[i]!=null?'':' · 电脑'):!u.online?' · 离线':''));
    setText(player.querySelector('b'),g.counts[i]+' 张');
    const zone=$('[data-player="'+i+'"]'),pile=zone.querySelector('.pile');
    const key=cards.join(',');
    if(pile.dataset.cards!==key){
      pile.dataset.cards=key;
      pile.innerHTML=cards.map(c=>card(c)).join('');
    }
    zone.classList.toggle('leading',g.owner===i);
    zone.classList.toggle('passed',passed);
    const text=passed?'过牌':cards.length?E.classify(cards,rules).name:'';
    setText(zone.lastElementChild,(i===me?'我':actorName(g,i,index))+(text?' · '+text:''));
    zone.hidden=!text;
  });
  refresh();
}
function setText(node,value){
  if(node.textContent!==value)node.textContent=value;
}
function leave(){
  if(ws?.readyState!==1)return tip('正在恢复连接，请稍后离桌');
  send('leave');reset();
}
$('#leaveBox form').onsubmit=e=>{
  if(e.submitter?.value==='leave'){e.preventDefault();$('#leaveBox').close();leave()}
};
$('#roomBar').onclick=app.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.id){
    const c=+b.dataset.id;
    if(selected.has(c))selected.delete(c);else selected.add(c);
    return refresh();
  }
  const op=b.dataset.op;
  if(!room){
    if(op==='avatar')return panel('<h2>选择头像</h2><div class="avatars">'+
      Array.from({length:9},(_,i)=>`<button data-face="${i}" aria-label="头像 ${i+1}" aria-pressed="${i===face}">${Cards.avatar(i)}</button>`).join('')+'</div>');
    if(op==='joinBox')return joinBox();
    const name=$('#nick').value.trim();
    localStorage.bigtwoNick=name;
    return send(op,{name,face});
  }
  const g=room.game;
  if(op==='invite'){
    const link=location.origin+'/bigtwo/?room='+room.code;
    const fallback=()=>panel('<h2>复制邀请</h2><input readonly value="'+link+'" aria-label="邀请链接">');
    if(!navigator.clipboard)return fallback();
    return navigator.clipboard.writeText(link).then(()=>tip('邀请链接已复制'),fallback);
  }
  if(op==='leave'){
    if(g?.winner!==null)return leave();
    $('#leaveBox p').textContent=room.solo?'离桌将结束本局练习，进度不会保留。':'离桌后将释放你的座位，由电脑接替。';
    return $('#leaveBox').showModal();
  }
  if(op==='history')return panel('<h2>本局牌谱</h2>'+(g.history.map((a,i)=>`<p>${i+1}. ${actorName(g,a.seat,i)}　${a.name}　${a.cards.map(E.label).join(' ')}</p>`).reverse().join('')||'尚未出牌'));
  if(op==='sort'){bySuit=!bySuit;b.textContent=bySuit?'按点数':'按花色';return refresh()}
  if(op==='hint'){
    const best=E.advice(view())[0];selected.clear();
    if(best)best.cards.forEach(c=>selected.add(c));else tip('没有更大的牌，请过牌');
    return refresh();
  }
  if(op==='play'||op==='pass')return send('play',{cards:op==='pass'?[]:[...selected]});
  send(op);
};
render();connect();
})();
