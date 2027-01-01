'use strict';
(()=>{
  const E=Tiaoqi, $=id=>document.getElementById(id);
  const names=['朱砂','琥珀','碧玉','天青','紫藤','桃花'];
  const glyph=['◆','▲','✦','●','■','♥'];
  const light=['#ff8470','#ffd365','#67e6b2','#79d4ff','#c6a0ff','#ff9bd6'];
  const deep=['#aa2e26','#bd6013','#047962','#1956aa','#6032a8','#a22a6d'];
  const compass=['下方','左下','左上','上方','右上','右下'];
  const pos=E.holes.map(h=>[h.x*47.8,h.y*47.8]);
  const polar=(i,r)=>[-Math.sin(i*Math.PI/6)*r,Math.cos(i*Math.PI/6)*r];
  const ring=(i,r,stroke,w=2,cl='')=>`<circle class="${cl}" cx="${pos[i][0]}" cy="${pos[i][1]}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}"/>`;
  const pathLine=(p,color,w,cls='')=>`<polyline class="${cls}" points="${p.map(i=>pos[i]).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const translate=i=>'translate('+pos[i].join(' ')+')';
  const stone=(c,i,id='')=>`<use ${id?'id="'+id+'"':''} href="#ball${c}" transform="${translate(i)}"/>`;
  const mapped=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const star=mapped(12,i=>polar(i,i%2?217:376).join(',')+' ');
  const dots=E.holes.map((h,i)=>`<g transform="${translate(i)}"><circle cy="1" r="13" fill="url(#well)" stroke="#92c4be" stroke-opacity=".58" stroke-width="1.6"/><path d="M-9 8 Q0 16 9 8" stroke="#fff8cb" opacity=".3" fill="none"/></g>`).join('');
  const mesh=E.rays.map((r,i)=>r.map(a=>a[0]>i?pathLine([i,a[0]],'#92beaf',1.25):'').join('')).join('');
  $('paint').insertAdjacentHTML('beforeend',mapped(6,c=>`
    <radialGradient id="gem${c}" cx=".32" cy=".22" r=".82">
      <stop stop-color="#fffdeb"/><stop offset=".23" stop-color="${light[c]}"/>
      <stop offset=".88" stop-color="${deep[c]}"/><stop offset="1" stop-color="${light[c]}"/>
    </radialGradient>
    <g id="ball${c}">
      <ellipse cy="4" rx="19" ry="18.5" fill="#061628" opacity=".74"/>
      <circle r="18" fill="url(#gem${c})" stroke="${light[c]}" stroke-width="1.4"/>
      <ellipse cx="-5" cy="-10" rx="7" ry="3.5" transform="rotate(-23)" fill="white" opacity=".53"/>
      <text y="6" text-anchor="middle" font-size="16" fill="#fffce7" stroke="${deep[c]}" stroke-width=".6">${glyph[c]}</text>
    </g>`));
  function backdrop(s){
    const edges=mapped(72,i=>`<path d="M0 342v${i%3?5:12}" transform="rotate(${i*5})" stroke="#f4cf8a" opacity=".44" stroke-width="1.5"/>`);
    const arms=mapped(6,c=>{
      const color=s.seats.includes(c)?light[c]:'#c9dccd';
      return `<path transform="rotate(${60*c})" d="M0 367L-102 191H102Z" fill="${color}" opacity="${s.seats.includes(c)?.24:.07}" stroke="${color}" stroke-width="3"/>`;
    });
    $('base').innerHTML=`
      <g stroke="#ebca8c" stroke-opacity=".3" fill="none"><circle r="344"/><circle r="361" stroke-dasharray="1 10"/></g>${edges}
      <g opacity=".6"><use href="#cloud" x="-356" y="-245"/><use href="#cloud" x="154" y="261"/>
      <use href="#cloud" x="134" y="-283"/><use href="#cloud" x="-286" y="293"/></g>
      <polygon points="${star}" fill="#63432c" stroke="#563520" stroke-width="18" stroke-linejoin="round" transform="translate(0 7)"/>
      <polygon points="${star}" fill="url(#lake)" stroke="url(#rim)" stroke-width="14" stroke-linejoin="round"/>
      <polygon points="${star}" fill="url(#waves)" fill-opacity=".065" stroke="#fff4ce" stroke-width="1.6"/>
      ${arms}<g opacity=".56">${mesh}</g>${dots}`;
  }
  globalThis.window?.ArcadeSolo?.track?.('board',()=>s);
  let games=[],s,view='menu',selected=[],hint=null,manual=false,focus=E.at(-3,6);
  let busy=false,epoch=0,timer,frame,quickSpeed=false,sound=true,ctx,stats={plays:0,wins:0,best:0};
  let settings={count:2,table:'bay',humans:1,level:1};
  const human=c=>s.seats.indexOf(c)<s.config.humans;
  const ready=()=>view==='play'&&!busy&&human(s.turn);
  const current=()=>games.at(-1);
  const label=c=>human(c)?(s.config.humans===1?'你':'玩家'+(s.seats.indexOf(c)+1)):'电脑';
  const modeName=g=>g.config.mode==='quick'?'三子快局':g.config.mode==='cup'?'星杯 '+(g.leg+1)+'/3':'十子局';
  const describe=p=>!E.hops(p)?'平移':E.hops(p)===1?'跳跃':E.hops(p)+' 连跳';
  const routeName=p=>p.map(E.code).join(' → ');
  const store=(key,val)=>{
    try{localStorage.setItem('tiaoqi.'+key,val)}
    catch{$('storage').textContent='本机无法写入，进度仅保留在当前页面。'}
  };
  function load(){
    try{
      sound=localStorage.getItem('tiaoqi.sound')!=='off';
      const record=JSON.parse(localStorage.getItem('tiaoqi.stats'));
      if(record&&['plays','wins','best'].every(k=>Number.isSafeInteger(record[k])&&record[k]>=0))stats=record;
    }catch{$('storage').textContent='本机记录读取失败，可继续游玩。'}
    try{
      const raw=localStorage.getItem('tiaoqi.match');
      if(raw){games=E.restore(raw);settings={...current().config}}
    }catch{$('storage').textContent='存档不可读，已跳过。新开局后重新保存。'}
  }
  function save(){store('match',E.pack(games))}
  function wake(){
    if(!sound)return;
    try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}
  }
  document.addEventListener('pointerdown',wake,{once:true});
  function tone(n=0,d=.18){
    if(!sound||!ctx||ctx.state!=='running')return;
    const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
    osc.type='sine';osc.frequency.value=330*2**(n/12);
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.095,t+.008);
    gain.gain.exponentialRampToValueAtTime(.001,t+d);
    osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+d+.01);
  }
  function stop(){
    epoch++;clearTimeout(timer);cancelAnimationFrame(frame);busy=false;
    window.ArcadeSolo?.active(false);
  }
  function clear(){selected=[];hint=null}
  function paintPieces(board=s.board,skip=-1){
    $('pieces').innerHTML=board.map((c,i)=>c<0||i===skip?'':stone(c,i)).join('');
  }
  function options(){
    if(!selected.length)return [];
    return manual?E.next(s,selected).map(i=>selected.concat(i)):E.routes(s,selected[0]);
  }
  function draw(preview){
    let lines='';
    if(view!=='menu'){
      const g=E.goal(s.turn);
      const tri=[0,6,9,0].map(j=>E.camps[g][j]);
      lines+=`<g class="target">${pathLine(tri,light[s.turn],5)}${E.camps[g].map(i=>ring(i,20,light[s.turn],2)).join('')}</g>`;
      const point=polar(g*2,390);
      lines+=`<path transform="translate(${point}) rotate(${g*60})" d="M0 -11L12 4H-12Z" fill="${light[s.turn]}"/>`;
    }
    const p=preview||hint||(selected.length>1?selected:null);
    if(p){
      lines+=pathLine(p,'#17222e',8)+pathLine(p,'#fff0a5',4,'guide');
      for(const i of p.slice(1))lines+=ring(i,17,'#ffe5a1',3);
    }else if(!selected.length&&s.history.length){
      const last=s.history.findLast(h=>h.path.length)?.path;
      if(last)lines+=`<g opacity=".48">${pathLine(last,'#ffecb1',3)}${ring(last.at(-1),21,'#ffecb1')}</g>`;
    }
    if(selected.length){
      lines+=ring(selected[0],21,'#ffffff',3);
      for(const path of options()){
        const i=path.at(-1),jump=E.hops(path);
        lines+=`<g transform="${translate(i)}"><g class="mark"><circle r="${s.board[i]===-1?14:21}" fill="${s.board[i]===-1?(jump?'#ffe091':'#98f9e9'):'none'}" stroke="#fff4c5" stroke-width="2"/><text text-anchor="middle" y="5" font-size="15" font-weight="bold" fill="#183444">${jump||'·'}</text></g></g>`;
      }
      if(p)lines+=ring(p.at(-1),21,'#fff',3);
    }
    if(document.activeElement===$('board'))lines+=ring(focus,22,'#ffffff',1.8);
    $('trace').innerHTML=lines;
  }
  function renderBoard(){
    backdrop(s);paintPieces();draw();
    $('hits').innerHTML=view==='menu'?'':pos.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="23.8" data-id="${i}"/>`).join('');
    $('board').setAttribute('tabindex',view==='menu'?'-1':'0');
  }

  function choices(id,field,items){
    $(id).replaceChildren();
    for(const [key,text,disabled] of items){
      const b=document.createElement('button');
      b.textContent=text;b.disabled=!!disabled;
      b.setAttribute('aria-pressed',String(settings[field]===key));
      b.onclick=()=>{
        if(field==='count'&&settings.humans>1)settings.humans=key;
        settings[field]=key;menu();
      };
      $(id).append(b);
    }
  }
  function menu(){
    stop();clear();view='menu';document.body.classList.remove('playing');
    $('live').hidden=$('pause').hidden=true;$('menu').hidden=false;
    const t=E.tables[settings.table];
    if(t.duel)settings.count=2;
    settings.humans=Math.min(settings.count,settings.humans);
    s=E.create({...settings,mode:'single'});
    choices('tables','table',Object.entries(E.tables).map(([k,v])=>[k,v.name]));
    choices('counts','count',[2,3,4,6].map(n=>[n,n+'人',n>2&&t.duel]));
    choices('humans','humans',[[1,'单人对电脑'],[settings.count,'全员同屏']]);
    choices('level','level',['轻松','巧手','高手'].map((v,i)=>[i,v,settings.humans>1]));
    $('desc').textContent=t.info+' · '+(t.duel?'限双人十子':'支持三子快局');
    $('quick').disabled=!!t.duel;
    $('record').textContent='单人战绩　'+stats.plays+' 局 · '+stats.wins+' 胜　最长 '+stats.best+' 连跳';
    $('resume').hidden=!current();
    if(current())$('resume').textContent=(current().end?'查看结算':'继续对局')+' · '+modeName(current())+' · '+current().seats.length+'人';
    renderBoard();
  }
  function dialog(title,html,buttons){
    $('title').textContent=title;$('content').innerHTML=html;$('buttons').replaceChildren();
    for(const [i,[text,handler]] of buttons.entries()){
      const b=document.createElement('button');b.textContent=text;if(!i)b.className='primary';
      b.onclick=()=>{$('sheet').close();handler()};$('buttons').append(b);
    }
    $('sheet').showModal();$('sheet').scrollTop=0;
  }
  function confirm(title,text,yes,no){
    dialog(title,'<p>'+text+'</p>',[['取消',no],['确定',yes]]);
  }
  $('sheet').addEventListener('cancel',e=>{
    e.preventDefault();
    if(view==='result')$('buttons').lastElementChild.click();
    else $('buttons').firstElementChild.click();
  });
  function pause(){
    if(view!=='play')return;
    stop();view='pause';paintPieces();draw();
    // Keep the hall's notes dialog on top, even when it triggers the pause.
    if(document.querySelector('dialog[open]')){
      $('rest').hidden=false;
      document.querySelector('main').inert=document.querySelector('header').inert=true;
    }else pausePanel();
  }
  $('continue').onclick=()=>{
    $('rest').hidden=true;
    document.querySelector('main').inert=document.querySelector('header').inert=false;
    enter(true);
  };
  function pausePanel(){
    dialog('棋局暂停','<p>已记下最近一步。返回后手动继续。</p>',[
      ['继续对局',()=>enter(true)],['玩法',()=>rules(()=>{
        pausePanel();$('buttons').children[1].focus();
      })],['回菜单',()=>leave(menu)]]);
  }
  function leave(exit){
    const paused=view==='pause';
    if(!paused){stop();view='pause';paintPieces()}
    confirm('离开棋局','棋局尚未结束。离开会中断对局，未确认的连跳不会保留。',exit,paused?pausePanel:()=>enter(true));
  }
  function rules(back){
    dialog('一子过银河',`
      <p>朱砂 ◆ 在下方，向上方进发。每色的终点是正对面的三角，轮到你时会用本色点亮。顺时针轮流走，先把自己的棋子全送进去就赢。</p>
      <h3>走一步，或跳一串</h3>
      <p>选自己的棋，再点青点平移一格，或点金色数字一次走完对应跳数。六个方向都行，借任何颜色做支点，不吃子。提示会标出推荐路线。</p>
      <p>打开「分段跳」可逐段选落点，能转向，可随时「结束连跳」，也可取消重选。每段不重落本手走过的孔。平移不能接跳。</p>
      <p>相邻跳　● ◆ ○　越过紧邻一子。<br>等距跳　● · ◆ · ○　也能以远子为中点，两侧空孔数相同，不能隔两子。</p>
      <h3>四种棋桌</h3>
      <p><b>香港波子棋</b>　参考香港储蓄互助社赛例，等距跳、先到胜，不计时。<br><b>传统一子跳</b>　只越过邻子。两桌均可停侧营。自定反堵规则为目标十孔全满时，营外子可按正常走或跳直接与落点的异色子换位，换位收手。</p>
      <p><b>仰恩校赛</b>　参考仰恩大学工会棋赛，用等距跳。第 20、25 手结束时须分别出营至少 5、8 子，第 30 手起须全部出营，未达判负。<br><b>双人应手</b>　参考 VOG 经典桌，采用相邻跳，侧营可借道不停留，第 30 手起须清营。先手先到，后手有一次追和机会。两桌只开双人十子，不换位。</p>
      <h3>本桌约定与积分</h3>
      <p>四桌均入目标后不出，营内能挪位。无路跳过且计手，全桌无路或 150 轮未分胜负判和。三子快局从营口起跑，进对营任意三孔。星杯连打三局，每局顺延先手，总分最高夺杯，可并列。</p>
      <p>每入营一子得 1 分，本局最长连跳每段 1 分、最多 3 分。胜方另得 10 分，限出营的双人桌胜方另得 12 分，和棋各加 3 分。仅供家庭娱乐。</p>
      <p>键盘聚焦棋盘后，用 ← → 横移，↑ ↓ 斜移（按住 Shift 换斜向），回车选定，H 提示，Esc 取消或暂停。每步自动存于本机，新局替换原存档。</p>`,[['知道了',back]]);
    window.ArcadeSolo?.guide?.('#title');
  }
  function begin(mode){
    const start=()=>{games=[E.create({...settings,mode})];save();enter()};
    if(current()&&(!current().end||(current().config.mode==='cup'&&games.length<3))){
      confirm('另开新局','新棋局将替换原来的续玩存档和未完星杯。',start,menu);
    }else start();
  }
  function totals(){
    const points=Array(6).fill(0);
    for(const g of games)if(g.end)for(const row of E.score(g))points[row.c]+=row.total;
    return points;
  }

  function panel(message){
    const c=s.turn,cfg=s.config,t=E.tables[cfg.table],cup=cfg.mode==='cup',points=totals();
    $('caption').textContent=t.name+' · '+modeName(s);
    $('turn').textContent=names[c]+' · '+label(c)+(busy?'落子中':human(c)?'执棋':'思考中');
    $('turn').style.color=light[c];
    const n=s.steps[c]+1;
    let need='';
    if(t.duel){
      const due=cfg.table==='school'?(n<=20?20:n<=25?25:30):30;
      need=' · 已出 '+(10-E.inside(s,c,c))+'，第 '+due+' 手须出 '+E.deadline(s,due);
    }
    $('notice').textContent=s.end?s.end.reason:s.waiting!==null?'最后一次应手，全部入营即可追和':'第 '+n+' 手 · '+(t.long?'等距跳':'相邻跳')+need;
    $('scores').innerHTML=s.seats.map(k=>{
      const count=E.inside(s,k);
      return `<div class="score ${k===c?'current':''}" style="--color:${light[k]};--progress:${100*count/s.size}%"><span class="stone">${glyph[k]}</span>${names[k]}<small>${label(k)}</small><b>${count}/${s.size}</b>${cup?' '+points[k]+'分':''}</div>`;
    }).join('');
    $('recent').innerHTML=s.history.slice(-3).reverse().map(h=>'<b>'+names[h.c]+'</b>　'+(h.path.length?describe(h.path)+'　'+routeName(h.path)+(h.swap?' 换位':''):'无路跳过')).join('<br>')||'小窍门　隔一格排成线，给后面的棋搭梯子。';
    const on=ready(),canEnd=selected.length>1&&E.mayStop(s,c,selected.at(-1));
    $('finish').hidden=selected.length<2;$('finish').disabled=!canEnd;
    $('manual').setAttribute('aria-pressed',String(manual));
    $('cancel').disabled=!on||!selected.length;
    $('manual').disabled=$('hint').disabled=!on;
    $('undo').disabled=busy||!s.history.some(h=>human(h.c)&&h.path.length);
    $('guidance').textContent=message||(busy?'沿亮线落子…':!human(c)?'电脑正在寻找跳板…':selected.length>1?
      routeName(selected)+(canEnd?' · 继续跳或收手':' · 侧营不能停，请继续跳'):
      selected.length?(options().length?'点青点走一步，点金色数字跳跃。':'这颗棋无路可走，请换一颗。'):
      '选'+names[c]+glyph[c]+'，到'+compass[E.goal(c)]+'亮起的三角营。'+(manual?'逐段选跳点。':'数字表示跳数。'));
  }
  function advance(){
    if(s.end){result();return}
    panel();draw();
    if(!human(s.turn))timer=setTimeout(()=>commit(E.choose(s)),quickSpeed?120:600);
  }
  function enter(resuming=false){
    stop();s=current();view='play';
    if(!resuming){clear();manual=false}
    document.body.classList.add('playing');
    $('live').hidden=$('pause').hidden=false;$('menu').hidden=true;
    $('live').parentElement.scrollTop=0;
    focus=selected.at(-1)??s.board.indexOf(s.turn);
    renderBoard();window.ArcadeSolo?.active(!s.end);advance();
  }
  function result(){
    stop();view='result';panel();draw();
    const {winner,reason}=s.end,cup=s.config.mode==='cup',more=cup&&s.leg<2;
    $('turn').textContent='本局结束';
    const points=totals(),champ=s.seats.filter(c=>points[c]===Math.max(...points));
    const title=winner===null?'和棋':s.config.humans===1?(winner===0?'你赢了':'电脑获胜'):names[winner]+'获胜';
    const rows=E.score(s).map(r=>`<tr><td>${names[r.c]}</td><td>${r.arrived}</td><td>${r.chain}</td><td>${r.award}</td><td>${r.total}</td>${cup?'<td>'+points[r.c]+'</td>':''}</tr>`).join('');
    const html=`<p>${modeName(s)} · ${reason} · ${winner===null?'各加 3 分':names[winner]+'胜出'} · 共 ${s.history.length} 手</p>
      <table><thead><tr><th>棋色</th><th>入营</th><th>连跳</th><th>胜奖</th><th>得分</th>${cup?'<th>累计</th>':''}</tr></thead><tbody>${rows}</tbody></table>
      <p>入营数 + 最长连跳（上限 3）+ 胜奖</p>${cup&&!more?'<h3>星杯冠军　'+champ.map(k=>names[k]).join('、')+'</h3>':''}`;
    dialog(title,html,[[more?'下一局':cup?'再战星杯':'再来一局',()=>{
      if(more)games.push(E.create(s.config,games.length));else games=[E.create(s.config)];
      save();enter();
    }],['回菜单',menu]]);
  }
  function commit(p){
    if(view!=='play'||busy||!E.legal(s,p))return;
    busy=true;clear();panel();draw(p);
    const id=epoch,c=s.turn,old=s.board.slice();
    E.play(s,p);save();
    if(s.end){
      window.ArcadeSolo?.active(false);
      if(s.config.humans===1){
        stats.plays++;if(s.end.winner===0)stats.wins++;
        stats.best=Math.max(stats.best,s.best[0]);store('stats',JSON.stringify(stats));
      }
    }
    paintPieces(old,p[0]);$('pieces').insertAdjacentHTML('beforeend',stone(c,p[0],'moving'));
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?1:quickSpeed?95:215;
    let start=performance.now(),k=1;
    function animate(now){
      if(id!==epoch)return;
      const frac=Math.min(1,Math.max(0,(now-start)/duration));
      const [x,y]=pos[p[k-1]], [u,v]=pos[p[k]],h=E.hops(p)?Math.sin(Math.PI*frac):0;
      $('moving').setAttribute('transform','translate('+(x+(u-x)*frac)+' '+(y+(v-y)*frac-12*h)+') scale('+(1+.25*h)+')');
      if(frac>=1){
        tone(s.end?12:Math.min(12,2*k),s.end?.55:.15);
        k++;start=now;
        if(k===p.length){
          paintPieces();busy=false;focus=s.board.indexOf(s.turn);advance();return;
        }
      }
      frame=requestAnimationFrame(animate);
    }
    frame=requestAnimationFrame(animate);
  }
  function pick(i){
    if(!ready())return;
    focus=i;hint=null;
    const path=options().find(p=>p.at(-1)===i);
    if(path){
      if(!manual||!E.hops(path)||!E.next(s,path).length){commit(path);return}
      selected=path;tone(4);
    }else if(s.board[i]===s.turn){
      selected=selected[0]===i?[]:[i];tone(-4);
    }else{
      panel(selected.length?'此处不能落子，试试发光的位置。':'先选一颗'+names[s.turn]+'棋。');draw();return;
    }
    panel();draw();
  }
  $('hits').onclick=e=>{if(e.target.dataset.id!==undefined)pick(Number(e.target.dataset.id))};
  $('hits').onpointerover=e=>{
    if(ready()&&selected.length&&e.pointerType==='mouse')draw(options().find(p=>p.at(-1)===Number(e.target.dataset.id)));
  };
  $('hits').onpointerleave=()=>{if(ready())draw()};
  $('hint').onclick=()=>{
    if(!ready())return;
    manual=false;hint=E.choose(s,Math.random,2);selected=[hint[0]];focus=hint.at(-1);
    panel('建议'+describe(hint)+'　'+routeName(hint)+'，点白圈落子。');draw();
  };
  $('manual').onclick=()=>{manual=!manual;clear();panel();draw()};
  $('finish').onclick=()=>commit(selected);
  $('cancel').onclick=()=>{clear();panel();draw()};
  $('speed').onclick=()=>{quickSpeed=!quickSpeed;$('speed').textContent=quickSpeed?'快速':'常速'};
  $('undo').onclick=()=>{
    const i=s.history.findLastIndex(h=>human(h.c)&&h.path.length);
    if(i<0||busy)return;
    const prev=E.create(s.config,s.leg);
    for(const h of s.history.slice(0,i))if(h.path.length)E.play(prev,h.path);
    games[s.leg]=prev;save();enter();
  };
  $('restart').onclick=()=>{
    stop();view='pause';paintPieces();
    confirm('本局重开','将从本局第一手重新开始，已结束的杯赛局不变。',()=>{
      games[s.leg]=E.create(s.config,s.leg);save();enter();
    },pausePanel);
  };
  $('help').onclick=$('details').onclick=()=>{
    if(view==='play'){stop();view='pause';paintPieces();rules(()=>enter(true))}
    else rules(menu);
  };
  $('audio').onclick=()=>{
    sound=!sound;store('sound',sound?'on':'off');wake();tone(7);$('audio').textContent=sound?'音效开':'音效关';
  };
  document.querySelector('header a').onclick=e=>{
    if(view!=='play')return;
    e.preventDefault();
    const href=e.currentTarget.href;
    leave(()=>location.assign(href));
  };
  $('home').onclick=()=>leave(menu);$('pause').onclick=pause;
  $('start').onclick=()=>begin('single');$('quick').onclick=()=>begin('quick');
  $('cup').onclick=()=>begin('cup');$('resume').onclick=()=>enter();
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('board').onfocus=$('board').onblur=()=>{if(ready())draw()};
  document.addEventListener('keydown',e=>{
    if(view!=='play'||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){
      if(selected.length)$('cancel').click();else pause();
    }else if(e.code==='KeyH'&&ready())$('hint').click();
    else if(e.target===$('board')&&ready()){
      const dir={ArrowLeft:3,ArrowRight:0,ArrowUp:e.shiftKey?5:4,ArrowDown:e.shiftKey?2:1}[e.key];
      if(dir!==undefined){
        const ray=E.rays[focus][dir];focus=ray[0]??focus;
        draw(options().find(p=>p.at(-1)===focus));
      }else if(e.key==='Enter'||e.code==='Space')pick(focus);
      else return;
    }else return;
    e.preventDefault();
  });
  load();$('audio').textContent=sound?'音效开':'音效关';menu();
})();
