'use strict';
(()=>{
  const {Run,quick,levels,chapters,open,valid,error}=window.Hanoi;
  const $=id=>document.getElementById(id);
  const pegs=$('board'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const palette=['#ffd46f','#5ed0b3','#f58459','#8dc5f4','#f5af68','#a694db','#84cd91','#e58287','#62cadb','#f1be54'];
  const starText=n=>'★'.repeat(n)+'☆'.repeat(3-n);
  const variant=c=>c.p+' 柱 · '+c.start.length+' 盘 · '+(c.near?'仅邻柱':'任意柱');
  const isSlot=id=>id==='quick'||id==='free'||(Number.isInteger(id)&&id>=0&&id<levels.length);
  const base=id=>id==='quick'?quick:levels[id];
  const title=id=>id==='free'?'自由沙盘':id==='quick'?'七步小局':levels[id].title;
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>run);
  let id,run,selected=-1,tip=null,ghost=null,timer=0,pace=0,modal='',lastFocus=null,chapter=0,drag=null;
  const times=[1000,500,250];
  function storageError(){
    $('storage').hidden=false;
    $('storage').textContent='存储不可用，本次进度仅保留在当前页面';
  }
  const memory=new Map();
  function read(key){
    if(memory.has(key))return memory.get(key);
    let raw;
    try{raw=localStorage.getItem('hanoi.v1.'+key)}catch{storageError()}
    if(!raw || raw.length>260000)return null;
    try{return JSON.parse(raw)}catch{return null}
  }
  function save(key,value){
    memory.set(key,value);
    try{
      if(value===null)localStorage.removeItem('hanoi.v1.'+key);
      else localStorage.setItem('hanoi.v1.'+key,JSON.stringify(value));
    }catch{storageError()}
  }
  const slotKey=k=>'slot.'+k;
  function load(k){
    if(!isSlot(k))return null;
    const restored=Run.restore(read(slotKey(k)),base(k));
    return restored&&!restored.won?restored:null;
  }
  function boardKey(c){
    return [c.p,Number(c.near),c.start.join(''),c.goal.join('')].join(':');
  }
  function sandboxRecords(){
    const items=read('best.free');
    return Array.isArray(items)?items.slice(0,24).filter(x=>typeof x?.board==='string'&&x.board.length<=26):[];
  }
  function record(k){
    const r=k==='free'?sandboxRecords().find(x=>x.board===boardKey(run.config)):read('best.'+k);
    return Number.isSafeInteger(r?.steps)&&r.steps>=1&&[1,2,3].includes(r.stars)?r:null;
  }
  function rememberWin(){
    const old=record(id);
    const best={steps:Math.min(run.cursor,old?.steps??Infinity),stars:Math.max(run.stars,old?.stars||0)};
    if(id==='free'){
      const board=boardKey(run.config);
      save('best.free',[{board,...best},...sandboxRecords().filter(x=>x.board!==board)].slice(0,24));
      save(slotKey(id),new Run(run.config).snapshot());
    }else{
      save('best.'+id,best);
      save(slotKey(id),null);
    }
    return best;
  }
  function stars(){return levels.map((_,i)=>record(i)?.stars||0)}
  function saved(k){return !!read(slotKey(k))?.path}
  function lastGame(){
    const last=read('last');
    return [last,'quick','free',...levels.keys()].find(k=>isSlot(k)&&saved(k)&&load(k));
  }
  function checkpoint(){
    if(ghost||!run||run.won)return;
    // An empty custom board should still be available in the editor.
    save(slotKey(id),run.path||id==='free'?run.snapshot():null);
    save('last',id);
  }

  let sound=read('sound')!==false,audio;
  function soundLabel(){
    $('sound').querySelector('span').textContent=sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',String(sound));
  }
  function chime(note=0,duration=.38,delay=0){
    if(!sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const t=audio.currentTime+delay;
      const f=330*2**(note/12);
      for(const [multiple,vol] of [[1,.089],[2.012,.027],[3.96,.008]]){
        const osc=audio.createOscillator(),gain=audio.createGain();
        osc.frequency.value=f*multiple;
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(vol,t+.009);
        gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
        osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+duration+.02);
      }
    }catch{}
  }
  $('sound').onclick=()=>{sound=!sound;save('sound',sound);soundLabel();chime(7)};
  soundLabel();

  function active(on){window.ArcadeSolo?.active(on)}
  function act(key,label,prime=false){
    return '<button data-act="'+key+'"'+(prime?' class="primary"':'')+'>'+label+'</button>';
  }
  function actions(...buttons){return '<div class="actions">'+buttons.join('')+'</div>'}
  function popup(type,heading,body,handlers,wide=false){
    active(false);
    clearTimeout(timer);timer=0;drag=null;
    if(!modal)lastFocus=document.activeElement;
    modal=type;
    $('shade').hidden=false;
    document.querySelector('main').inert=true;
    document.querySelector('header').inert=true;
    const panel=$('panel');
    panel.className=wide?'wide':'';
    panel.innerHTML='<div class="sheetHeading"><h2 id="heading">'+heading+'</h2>'+
      (handlers.close?'<button id="close" data-act="close" aria-label="关闭">×</button>':'')+'</div>'+body;
    panel.onclick=e=>{
      const btn=e.target.closest('[data-act]');
      if(btn&&panel.contains(btn)&&!btn.disabled)handlers[btn.dataset.act]?.();
    };
    if(!document.querySelector('dialog[open]')&&!document.activeElement?.closest?.('#arcade-chat')){
      panel.focus({preventScroll:true});
    }
    panel.scrollTop=0;
  }
  function dismiss(){
    modal='';
    $('shade').hidden=true;
    $('panel').onclick=null;
    document.querySelector('main').inert=false;
    document.querySelector('header').inert=false;
    if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    lastFocus=null;
  }
  function home(){
    if(run&&!run.won){stopDemo();checkpoint()}
    dismiss();active(false);run=null;ghost=null;
    $('play').hidden=true;$('home').hidden=false;
    document.body.className='';
    const last=lastGame();
    $('resume').hidden=last===undefined;
    if(last!==undefined){
      $('resume').textContent='继续 · '+title(last)+'　已走 '+load(last).cursor+' 步';
      $('resume').onclick=()=>start(last);
    }
    const s=stars().reduce((a,b)=>a+b,0);
    $('campaign').querySelector('small').textContent=s?s+' / 72 星':'六章廿四关';
    $('quick').querySelector('small').textContent=saved('quick')?'继续小局':record('quick')?'最佳 '+record('quick').steps+' 步':'三盘入门';
  }
  function rules(){
    const close=()=>{if(run)pauseMenu();else dismiss()};
    if(run)stopDemo();
    popup('rules','移塔要诀',
      '<div class="copy"><p><strong data-manual>一移</strong>　每步只拿一根柱最上面的一片，放在空柱或更大的盘上。数字越小，盘越小。栈桥关只允许移到相邻柱。</p>'+
      '<p><strong>对照目标</strong>　把每片盘都放到上方小图中对应的柱上。小局先把 1 号盘移到 3 柱，再把 2 号盘移到 2 柱，想办法为最大盘腾路。</p>'+
      '<p><strong>借柱</strong>　三柱搬整塔时，先将上面一叠寄放在空闲柱，再移底盘。四柱可先寄放一小叠，余下三柱另作安排。</p>'+
      '<p><strong>摘星</strong>　完成得一星，步数不超过最少步数的 1.35 倍（向上取整）得两星。独立走出最短解得三星。点提示本局至多两星，撤销不扣星。演示只作预览，结束后回原局。</p>'+
      '<p class="muted">点两柱或拖动移盘，点原柱取消。数字键选柱，Z / Y 撤销或重做，H 提示，Esc 暂停，B 随手记。各关分别自动续存。</p></div>'+
      actions(act('close','明白了',true)),{close},true);
  }
  function campaign(ch){
    const scores=stars(),total=scores.reduce((a,b)=>a+b,0);
    if(ch===undefined){
      const last=read('last');
      ch=Number.isInteger(last)&&isSlot(last)?Math.floor(last/4):chapters.findLastIndex((_,i)=>open(i,scores));
    }
    chapter=ch;
    const handlers={close:dismiss};
    const tabs=chapters.map((name,i)=>{
      handlers['tab'+i]=()=>campaign(i);
      const sum=scores.slice(i*4,i*4+4).reduce((a,b)=>a+b,0);
      return '<button data-act="tab'+i+'" class="'+(ch===i?'chosen':'')+'">'+name+'<span>'+(open(i,scores)?sum+' / 12 星':'未解锁')+'</span></button>';
    }).join('');
    const unlocked=open(ch,scores);
    const cards=levels.slice(ch*4,ch*4+4).map((c,j)=>{
      const k=ch*4+j,rec=record(k);
      handlers['stage'+j]=()=>start(k);
      return '<button class="card" data-act="stage'+j+'" '+(unlocked?'':'disabled')+'><span><b>'+
        String(k+1).padStart(2,'0')+'　'+c.title+'</b><small>'+variant(c)+'</small><small>'+
        (saved(k)?'继续挑战':rec?'最佳 '+rec.steps+' 步':'未完成')+'</small></span><span class="stars">'+starText(scores[k])+'</span></button>';
    }).join('');
    const desc=['腾出一根空柱，再挪动底盘。','多一根柱，可把上层拆成两叠暂放。','栈桥只连邻柱，想想怎样让最大的盘经过中柱。','两座中间塔决定哪一侧能够先行。','看准目标中最大盘的位置，倒推上层的落脚处。','四座绝峰，随时可歇脚续攀。'];
    popup('campaign','云路挑战',
      '<p class="muted">共 '+total+' / 72 星　·　每章完成任两关开启下一章，前五章共得 44 星开启天外天</p>'+
      '<div class="tabs">'+tabs+'</div><p>'+desc[ch]+'</p><div class="cards">'+cards+'</div>'+
      (unlocked?'':'<p class="best">'+(ch===5?'前五章还差 '+(44-scores.slice(0,20).reduce((a,b)=>a+b,0))+' 星':'先完成上一章任意两关')+'</p>')+
      actions(act('close','返回主菜单')),handlers,true);
  }

  function ringStyle(i,n){
    return '--w:'+(31+59*i/(n-1))+'%;--c:'+palette[i];
  }
  function miniature(pos,p){
    let html='<span class="mini" style="--count:'+pos.length+'" role="img" aria-label="从小到大依次位于 '+pos.map(a=>a+1).join('、')+' 柱">';
    for(let a=0;a<p;a++){
      html+='<span data-peg="'+(a+1)+'">';
      pos.forEach((q,i)=>{if(q===a)html+='<i style="'+ringStyle(i,pos.length)+'">'+(i+1)+'</i>'});
      html+='</span>';
    }
    return html+'</span>';
  }
  function inspect(){
    const {goal,p}=run.config,wasPlaying=!!timer;
    const byPeg=Array.from({length:p},(_,i)=>{
      const stack=goal.flatMap((peg,k)=>peg===i?[k+1]:[]).reverse();
      return '<p><strong>'+ (i+1)+' 柱</strong>　'+(stack.length?stack.join('、'):'空柱')+'</p>';
    }).join('');
    popup('inspect','目标摆法','<div class="detail">'+miniature(goal,p)+'</div>'+
      '<p class="muted">各柱盘号，从下到上</p><div class="stacklist">'+byPeg+'</div>'+
      actions(act('close','返回棋盘',true)),{close:()=>{resume();if(wasPlaying)schedule()}});
  }
  function sandbox(){
    const previous=load('free');
    let p=previous?.config.p??4,near=previous?.config.near??false;
    let a=previous?.config.start.slice()??[0,0,0,0,0],b=previous?.config.goal.slice()??[3,3,3,3,3];
    function render(focus){
      const n=a.length,max=p===3?10:8;
      const c={p,near,start:a,goal:b};
      function reset(m){a=Array(m).fill(0);b=Array(m).fill(p-1)}
      function change(count){if(count!==p){p=count;reset(Math.min(n,p===3?10:8))}}
      const handlers={
        close:dismiss,resume:()=>start('free'),three:()=>change(3),four:()=>change(4),
        all:()=>{near=false},line:()=>{near=true},
        less:()=>{if(n>2){a.pop();b.pop()}},more:()=>{if(n<max){a.push(0);b.push(p-1)}},
        swap:()=>{[a,b]=[b,a]},tower:()=>reset(n),
        random:()=>{
          const peg=()=>Math.floor(Math.random()*p);
          a=a.map(peg);b=b.map(peg);
          if(a.join()===b.join())b[0]=(b[0]+1)%p;
        },
        enter:()=>{
          if(!valid(c))return;
          if(previous?.path)popup('replace','另起一局？','<p>新棋局将替换沙盘里尚未完成的进度。</p>'+actions(act('close','再想想'),act('ok','开始新局',true)),{close:()=>render(),ok:()=>start('free',c)});
          else start('free',c);
        }
      };
      function edit(pos,key,label){
        return '<div class="editrow"><span>'+label+'</span>'+pos.map((x,i)=>{
          handlers[key+i]=()=>{pos[i]=(x+1)%p};
          return '<button data-act="'+key+i+'" aria-label="'+label+'第 '+(i+1)+' 盘，当前 '+(x+1)+' 柱">'+(x+1)+'</button>';
        }).join('')+'</div>';
      }
      const html='<div class="switches">'+act('three','三柱',p===3)+act('four','四柱',p===4)+act('all','任意柱',!near)+act('line','仅邻柱',near)+'</div>'+
        '<div class="switches">'+act('less','−')+'<output>'+n+' 盘</output>'+act('more','＋')+act('tower','整塔')+act('swap','互换')+act('random','随机')+'</div>'+
        '<p class="muted">点击下方数字切换柱号，每列代表一个盘。盘号从小到大排列。</p>'+
        '<div style="--n:'+n+'"><div class="editrow"><span>盘号</span>'+a.map((_,i)=>'<span class="num" style="--c:'+palette[i]+'">'+(i+1)+'</span>').join('')+'</div>'+
        edit(a,'a','起点')+edit(b,'b','终点')+'</div>'+
        '<div class="preview"><div>起点'+miniature(a,p)+'</div><div>终点'+miniature(b,p)+'</div></div>'+
        (valid(c)?'':'<p class="best">起点和终点要有区别</p>')+
        actions(...(previous?.path?[act('resume','继续沙盘')]:[]),act('enter','开始沙盘',true));
      for(const [k,fn] of Object.entries(handlers)){
        if(!['close','enter','resume'].includes(k))handlers[k]=()=>{fn();render(k)};
      }
      const scroll=$('panel').scrollTop;
      popup('free','自由沙盘',html,handlers,true);
      const btn=k=>$('panel').querySelector('[data-act="'+k+'"]');
      btn('less').disabled=n<=2;btn('more').disabled=n>=max;btn('enter').disabled=!valid(c);
      if(focus){$('panel').scrollTop=scroll;btn(focus)?.focus({preventScroll:true})}
    }
    render();
  }
  function start(key,config){
    dismiss();
    const restored=config?null:load(key);
    if(key==='free'&&!config&&!restored){sandbox();return}
    id=key;run=restored||new Run(config||base(key));
    if(Number.isInteger(key))chapter=Math.floor(key/4);
    selected=-1;tip=null;ghost=null;drag=null;
    const c=run.config;
    document.body.className='playing'+(c.near?' night':c.p===4?' dusk':'');
    $('home').hidden=true;$('play').hidden=false;
    $('mode').textContent=Number.isInteger(id)?chapters[chapter]+' · 第 '+(id+1)+' 关':id==='quick'?'入门 · 经典':'自定起终局';
    $('level').textContent=title(id);
    $('variant').textContent=variant(c);
    $('par').textContent=run.par;
    $('goal').innerHTML=miniature(c.goal,c.p);
    pegs.innerHTML=Array.from({length:c.p},(_,i)=>'<button class="peg" data-peg="'+i+'"></button>').join('');
    resize();paint();checkpoint();active(true);chime(0);
  }
  function resize(){
    if(!run||!pegs.clientHeight)return;
    const n=run.pos.length,h=pegs.clientHeight;
    const unit=Math.min(h*.107,h*.595/n);
    pegs.style.setProperty('--unit',unit+'px');
    pegs.style.setProperty('--pole',Math.max(.54*h,unit*n+0.054*h)+'px');
  }
  new ResizeObserver(resize).observe(pegs);

  function say(text,warn=false){
    $('message').className=warn?'warn':'';
    $('message').textContent=text;
  }
  function guide(){
    if(ghost)return ghost.won?'演示完成 · 返回原局可从刚才的位置继续':'最短路线演示 · 不计入本局';
    if(tip)return '提示　'+(run.pos.indexOf(tip[0])+1)+' 号盘从 '+(tip[0]+1)+' 柱到 '+(tip[1]+1)+' 柱 · 至多两星';
    if(selected>=0){
      const legal=[...pegs.children].map((_,b)=>!error(run.config,run.pos,selected,b)?b+1:0).filter(Boolean);
      return '拿起 '+(run.pos.indexOf(selected)+1)+' 号盘　·　'+(legal.length?'可放到 '+legal.join(' 或 ')+' 柱':'无处可放，点原柱放回');
    }
    if(id==='quick'){
      if(!run.cursor)return '把整塔移到 3 柱　·　先点 1 柱，再点 3 柱';
      if(run.left+run.cursor===run.par){
        if(run.cursor===1)return '把 2 号盘移到空柱，为最大的盘腾路';
        if(run.cursor===2)return '把最小盘放到 2 号盘上，让 3 柱空出来';
        if(run.cursor===3)return '现在可以移动最大盘了';
        if(run.cursor===4)return '最后把两片小盘叠回去　·　借用空出的 1 柱';
      }
    }
    if(run.won)return '群峰归位';
    const suffix=run.hinted?'本局已用提示':run.left+run.cursor===run.par?'仍在最短路上':'可撤销回最短路';
    return (run.config.near?'只移到相邻柱':'按上方目标摆好所有盘')+'　·　'+suffix;
  }
  function paint(prev){
    const state=ghost||run,{pos,config:c}=state;
    let moved;
    for(const col of pegs.children){
      const q=Number(col.dataset.peg);
      col.className='peg';
      if(!ghost&&q===selected)col.classList.add('selected');
      if(!ghost&&selected>=0&&!error(c,pos,selected,q))col.classList.add('allowed');
      if(!ghost&&tip&&q===tip[1])col.classList.add('tip');
      let html='<span class="cap"></span><span class="foot"></span><b>'+(q+1)+'</b>';
      let count=0,list=[];
      for(let i=pos.length-1;i>=0;i--){
        if(pos[i]!==q)continue;
        html+='<span class="disc" style="'+ringStyle(i,pos.length)+';--i:'+count+'"><em>'+(i+1)+'</em></span>';
        if(prev&&prev[i]!==q)moved={col,i,count};
        count++;list.push(i+1);
      }
      col.innerHTML=html;
      col.setAttribute('aria-label','第 '+(q+1)+' 柱，'+(count?'从下到上 '+list.join('、')+' 号盘':'空柱'));
      col.setAttribute('aria-pressed',String(!ghost&&q===selected));
      col.setAttribute('aria-disabled',String(!!ghost));
    }
    if(moved&&!reduced.matches){
      const {col,i,count}=moved;
      const disc=col.lastElementChild;
      const dx=(prev[i]-pos[i])*col.clientWidth;
      const dy=(count+1-prev.filter(x=>x===prev[i]).length)*disc.offsetHeight;
      const peak=-Math.max(12,pegs.clientHeight*.72-(count+1)*disc.offsetHeight);
      col.style.zIndex='1';
      const animation=disc.animate([
        {transform:'translate('+dx+'px,'+dy+'px)'},
        {transform:'translate('+dx+'px,'+peak+'px)',offset:.32},
        {transform:'translate(0,'+peak+'px)',offset:.68},
        {transform:'translate(0,0)'}
      ],{duration:ghost?Math.min(times[pace]*.8,365):275,easing:'ease-in-out'});
      animation.onfinish=animation.oncancel=()=>{if(disc===col.lastElementChild||!col.contains(disc))col.style.zIndex=''};
    }
    $('steps').textContent=state.cursor;
    $('left').textContent=state.left;
    $('undo').disabled=!run.cursor;
    $('redo').disabled=run.cursor>=run.path.length;
    $('tools').hidden=!!ghost;
    $('demoTools').hidden=!ghost;
    $('legend').textContent=ghost?'Esc 退出演示　·　B 随手记':'数字键选柱　·　Z 撤销　Y 重做　H 提示　Esc 暂停　·　B 随手记';
    $('auto').disabled=$('next').disabled=!!ghost?.won;
    say(guide());
  }
  function finish(){
    active(false);
    const starsNow=run.stars,best=rememberWin();
    const scores=stars();
    const total=scores.reduce((a,b)=>a+b,0);
    const buttons=[act('again','再来一局')],handlers={again:restart,home};
    if(typeof id==='number'){
      const candidates=levels.map((_,i)=>(i+id+1)%levels.length).filter(k=>open(Math.floor(k/4),scores));
      const next=candidates.find(k=>!scores[k])??candidates.find(k=>scores[k]<3&&k!==id);
      if(next!==undefined){
        buttons.unshift(act('next','下一关 · '+title(next),true));
        handlers.next=()=>start(next);
      }
      buttons.push(act('choose','选关'));
      handlers.choose=()=>{home();campaign(chapter)};
    }else if(id==='quick'){
      buttons.unshift(act('road','云路挑战',true));
      handlers.road=()=>{home();campaign()};
    }else{
      buttons.unshift(act('edit','调整沙盘',true));
      handlers.edit=()=>{home();sandbox()};
    }
    buttons.push(act('home','主菜单'));
    popup('win',title(id)+' · 完成',
      '<div class="stars">'+starText(starsNow)+'</div><p>'+run.cursor+' 步归位　·　最少 '+run.par+' 步</p>'+
      '<p class="muted">'+(starsNow===3?'一着不多，恰好登顶。':run.hinted?'使用过提示。重开后独立完成最短解可得三星。':'多走了 '+(run.cursor-run.par)+' 步，再试试最短路。')+'</p>'+
      '<p class="best">此局面最佳 '+best.steps+' 步'+(Number.isInteger(id)?'　·　云路 '+total+' / 72 星':'')+'</p>'+
      (Number.isInteger(id)&&total===72?'<p>二十四峰全部三星，云路登顶！</p>':'')+
      actions(...buttons),handlers);
    [0,4,7,12].forEach((n,i)=>chime(n,.82,i*.115));
  }
  function changed(prev,dragged=false){
    selected=-1;tip=null;paint(dragged?null:prev);
    if(run.won)finish();
    else {checkpoint();chime(7-prev.findIndex((x,i)=>x!==run.pos[i])*2)}
  }
  function choose(q,dragged=false){
    if(!run||ghost||modal||q<0||q>=run.config.p)return;
    if(selected===q){selected=-1;tip=null;paint();return}
    if(selected===-1){
      const disk=run.pos.indexOf(q);
      if(disk<0){say('这里是空柱，请先选有盘的柱',true);return}
      selected=q;tip=null;paint();chime(12-disk,.18);return;
    }
    const reason=error(run.config,run.pos,selected,q);
    if(reason){say(reason+'　·　点原柱取消',true);chime(-14,.16);return}
    const prev=run.pos.slice();
    if(run.move(selected,q))changed(prev,dragged);
  }
  function travel(direction){
    const prev=run.pos.slice();
    if(run[direction]())changed(prev);
  }
  function hint(){
    tip=run.hint();
    if(tip){selected=tip[0];paint();checkpoint();chime(12)}
  }
  function restart(){
    stopDemo();start(id,run.config);
  }
  function askRestart(){
    if(!run.path&&!run.hinted){restart();return}
    popup('restart','从头再来？','<p>将清空本局步数、提示和撤销记录。</p>'+actions(act('close','取消'),act('yes','确认重开',true)),{close:resume,yes:restart});
  }
  function resume(){
    dismiss();paint();active(true);
  }
  function pauseMenu(){
    stopDemo();
    const buttons=[act('close','继续游戏',true),act('replay','重开'),act('rules','玩法')];
    const handlers={close:resume,replay:askRestart,rules,home};
    if(Number.isInteger(id)){
      buttons.push(act('choose','选关'));
      handlers.choose=()=>{home();campaign(chapter)};
    }else if(id==='free'){
      buttons.push(act('edit','调整沙盘'));
      handlers.edit=()=>{home();sandbox()};
    }
    buttons.push(act('home','主菜单'));
    popup('pause','已暂停','<p>'+title(id)+'　·　已走 '+run.cursor+' 步</p><p class="muted">最少 '+run.par+' 步　·　两星不超过 '+Math.ceil(run.par*1.35)+' 步</p>'+
      (run.hinted?'<p class="best">本局已使用提示</p>':'')+actions(...buttons),handlers);
  }
  function pause(){
    if(run&&!modal)pauseMenu();
  }
  function halt(){
    clearTimeout(timer);timer=0;
    $('auto').textContent='自动走';
  }
  function stopDemo(){
    halt();
    if(ghost){ghost=null;paint()}
  }
  function demoStep(){
    if(!ghost||ghost.won||modal)return;
    const prev=ghost.pos.slice();
    ghost.move(...ghost.route.suggest(prev));
    paint(prev);
    if(ghost.won)halt();
    chime(5-prev.findIndex((x,i)=>x!==ghost.pos[i]),.23);
  }
  function schedule(){
    if(!ghost||ghost.won||modal)return;
    $('auto').textContent='停一下';
    timer=setTimeout(()=>{demoStep();schedule()},times[pace]);
  }
  function demo(){
    selected=-1;tip=null;
    // Reuse the cached route without replaying a long move history.
    ghost=new Run(run.config);
    ghost.pos=run.pos.slice();
    ghost.path=run.path.slice(0,run.cursor);
    ghost.cursor=run.cursor;
    paint();schedule();
  }
  $('auto').onclick=()=>timer?halt():schedule();
  $('next').onclick=()=>{halt();demoStep()};
  $('speed').onclick=()=>{
    pace=(pace+1)%times.length;$('speed').textContent='速度 ×'+2**pace;
    if(timer){halt();schedule()}
  };
  $('exit').onclick=stopDemo;
  $('quick').onclick=()=>start('quick');
  $('campaign').onclick=()=>campaign();
  $('free').onclick=sandbox;
  $('help').onclick=rules;
  $('undo').onclick=()=>travel('undo');
  $('redo').onclick=()=>travel('redo');
  $('hint').onclick=hint;
  $('inspect').onclick=inspect;
  $('demo').onclick=demo;
  $('restart').onclick=askRestart;
  $('pause').onclick=pause;
  const pegOf=el=>Number(el?.closest?.('#board .peg')?.dataset.peg??-1);
  pegs.addEventListener('pointerdown',e=>{
    if(modal||ghost||e.button!==0||!e.isPrimary)return;
    const a=pegOf(e.target);
    if(a>=0){
      drag={a,pointer:e.pointerId,x:e.clientX,y:e.clientY};
      pegs.setPointerCapture(e.pointerId);
    }
  });
  pegs.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId||modal||ghost)return;
    const {a,x,y}=drag;
    const source=pegs.children[a];
    if(!drag.moving){
      if(!run.pos.includes(a)||Math.hypot(e.clientX-x,e.clientY-y)<8)return;
      selected=a;tip=null;paint();drag.moving=true;
      source.style.setProperty('--dx','0px');source.style.setProperty('--dy','0px');
      source.classList.add('dragging');
      const r=source.lastElementChild.getBoundingClientRect();
      drag.cx=r.x+r.width/2;drag.cy=r.y+r.height/2;
    }
    const b=pegOf(document.elementFromPoint(e.clientX,e.clientY));
    if(b!==drag.over){
      pegs.children[drag.over]?.classList.remove('blocked','over');
      drag.over=b;
      const reason=b<0||b===a?'':error(run.config,run.pos,a,b);
      if(b>=0&&b!==a)pegs.children[b].classList.add(reason?'blocked':'over');
      say(reason||guide(),!!reason);
    }
    source.style.setProperty('--dx',(e.clientX-drag.cx)+'px');
    source.style.setProperty('--dy',(e.clientY-drag.cy-(e.pointerType==='touch'?30:0))+'px');
  });
  pegs.addEventListener('pointerup',e=>{
    if(!drag||drag.pointer!==e.pointerId||modal||ghost)return;
    const {a,moving}=drag;drag=null;
    const b=pegOf(document.elementFromPoint(e.clientX,e.clientY));
    if(moving){
      if(b<0||a===b){selected=-1;paint();return}
      paint();choose(b,true);return;
    }
    if(b===-1)return;
    if(a===b){choose(a);return}
    selected=-1;tip=null;paint();choose(a);
    if(selected===a)choose(b);
  });
  pegs.addEventListener('lostpointercapture',e=>{
    if(drag?.pointer!==e.pointerId)return;
    if(drag.moving){selected=-1;paint()}
    drag=null;
  });
  pegs.addEventListener('click',e=>{if(e.detail===0)choose(pegOf(e.target))});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
      document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,textarea,input,select,[contenteditable=true]'))return;
    if(modal){
      if(e.key==='Escape'){e.preventDefault();$('close')?.click()}
      return;
    }
    if(!run)return;
    if(e.key==='Escape'){e.preventDefault();if(ghost)stopDemo();else pause();return}
    if(ghost||drag)return;
    if(/^[1-4]$/.test(e.key)){e.preventDefault();choose(Number(e.key)-1);return}
    const command={KeyH:hint,KeyZ:()=>travel('undo'),KeyY:()=>travel('redo')}[e.code];
    if(command){e.preventDefault();command()}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  home();
})();
