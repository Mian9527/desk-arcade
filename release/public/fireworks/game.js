'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const F=Fireworks, store=ArcadeKit.store('fireworks');
  const palette=['#ffbb50','#54eaff','#ff689e','#b896ff'];
  const paint=makeStage($('stage'),palette);
  const names={x:['左端','左','中','右','右端'],h:['低','中','高'],c:['金','青','粉','紫'],f:['垂柳','光环','花瓣','星芒']};
  const sec=t=>(t/10).toFixed(1);
  const describe=s=>names.x[s.x]+' · '+names.h[s.h]+'层 · '+names.c[s.c]+names.f[s.f];
  let sound=store.get('sound',true),level=0,shots=[],selected=0,time=0,mode='',frame=0,last=0;
  const scores=F.levels.map((_,i)=>{
    const score=store.get('best'+i,0);
    return Number.isInteger(score)&&score>=0&&score<=100?score:0;
  });
  const beep=f=>ArcadeKit.beep(f,.09,'triangle',.04,sound);
  function menu(){
    mode='';stop();ArcadeSolo.active(false);
    $('play').hidden=$('back').hidden=true;
    $('home').hidden=$('hall').hidden=false;
    $('records').textContent='选择委托　·　已完成 '+scores.filter(v=>v===100).length+' / 12';
    $('level').replaceChildren(...F.levels.map(([title],i)=>new Option(
      (i+1)+'　'+title+'　·　'+(scores[i]===100?'已完成':'最佳 '+scores[i]+' 分'),i)));
    $('level').value=Math.max(level,0);
  }
  function start(i,reset=false){
    mode='';stop();level=i;
    shots=i<0&&!reset?F.restore(store.get('draft',null)):F.open(i);
    selected=i===0?1:0;
    time=F.bloom(shots[selected])+5;
    $('home').hidden=$('hall').hidden=true;
    $('play').hidden=$('back').hidden=false;
    $('title').textContent=i<0?'自由创作':'第 '+(i+1)+' 幕 · '+F.levels[i][0];
    $('tools').hidden=i>=0;$('show').hidden=$('brief').hidden=i<0;
    $('hint').textContent=i===0?'两束都要在 2 秒开。选第 2 束，提前 0.5 秒，再点正式演出。':'点委托查看目标时刻。按绽放时间倒推发射，顺序不限。';
    $('goals').replaceChildren(...(i<0?[]:F.targets(i)).map((s,j)=>{
      const el=document.createElement('button');
      el.style.color=palette[s.c];
      el.onclick=()=>{choose(j);time=Math.min(+$('seek').max,s.time+4);draw()};
      return el;
    }));
    tracks();update();ArcadeSolo.active(true);beep(310);
    $('tracks').scrollTop=$('goals').scrollTop=0;
    $('preview').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  function tracks(){
    $('tracks').replaceChildren(...shots.map((s,j)=>{
      const row=document.createElement('div');
      row.innerHTML='<button aria-label="选择第 '+(j+1)+' 束">'+(j+1)+'</button><input type="range" min="0" max="80" aria-label="第 '+(j+1)+' 束发射"><output></output>';
      row.firstChild.onclick=()=>choose(j);
      const range=row.children[1];
      range.oninput=()=>{selected=j;change('at',Number(range.value))};
      return row;
    }));
  }
  for(const [key,label] of Object.entries({x:'方位',h:'高度',c:'颜色',f:'花型'})){
    const group=document.createElement('div');
    group.textContent=label;
    names[key].forEach((name,k)=>{
      const el=document.createElement('button');
      el.textContent=name;el.dataset.key=key;el.dataset.value=k;
      if(key==='c')el.style.setProperty('--inkColor',palette[k]);
      el.onclick=()=>change(key,k);group.append(el);
    });
    $('edit').append(group);
  }
  function choose(j){
    selected=j;edit();
    $('tracks').children[j].scrollIntoView({block:'nearest'});
  }
  function change(key,val){shots[selected][key]=val;edit()}
  function edit(){
    mode='';stop();time=F.bloom(shots[selected])+5;update();
  }
  function update(){
    const s=shots[selected];
    $('selected').textContent='第 '+(selected+1)+' 束　'+describe(s);
    $('selected').style.color=palette[s.c];
    $('early').disabled=s.at<5;$('late').disabled=s.at>75;
    $('add').disabled=shots.length>=12;$('remove').disabled=shots.length<=1;
    $('math').textContent='发射 '+sec(s.at)+' ＋ 飞行 '+sec(F.flight(s.h))+' ＝ '+sec(F.bloom(s))+' 秒开';
    for(const el of $('edit').querySelectorAll('button'))el.setAttribute('aria-pressed',s[el.dataset.key]===Number(el.dataset.value));
    shots.forEach((v,j)=>{
      const row=$('tracks').children[j],range=row.children[1];
      row.style.setProperty('--col',palette[v.c]);
      row.firstChild.setAttribute('aria-pressed',j===selected);
      range.value=v.at;range.setAttribute('aria-valuetext',sec(v.at)+' 秒，'+describe(v));
      row.lastChild.textContent=sec(F.bloom(v));
    });
    if(level>=0){
      const {hits}=F.grade(level,shots);
      $('progress').textContent='符合 '+hits.filter(Boolean).length+' / '+shots.length;
      F.targets(level).forEach((t,j)=>{
        const el=$('goals').children[j];
        el.textContent=(hits[j]?'✓ ':'○ ')+sec(t.time)+' 秒　'+describe(t);
        el.setAttribute('aria-pressed',j===selected);
      });
    }else $('progress').textContent=shots.length+' / 12 束';
    $('seek').max=Math.max(...shots.map(F.bloom))+21;
    draw();
  }
  function draw(){
    $('clock').textContent=sec(time)+' 秒';$('seek').value=time;
    $('seek').setAttribute('aria-valuetext',sec(time)+' 秒');
    paint(shots,time,mode?-1:selected);
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;
    $('preview').textContent=mode&&time<+$('seek').max?'继续':'预演';
    $('show').textContent='正式演出';
  }
  function run(kind,fromStart){
    stop();mode=kind;
    if(fromStart||time>=+$('seek').max)time=0;
    if(fromStart)$('stage').scrollIntoView({block:'nearest'});
    last=performance.now();$('preview').textContent='暂停';
    if(mode==='show')$('show').textContent='重新演出';
    frame=requestAnimationFrame(tick);
  }
  function tick(now){
    const end=+$('seek').max,prev=time;
    time=Math.min(end,time+Math.max(0,now-last)/100);last=now;
    if(shots.some(s=>F.bloom(s)>prev&&F.bloom(s)<=time))beep(125);
    draw();
    if(time<end){frame=requestAnimationFrame(tick);return}
    const formal=mode==='show';mode='';stop();
    if(formal)finish();
  }
  function finish(){
    const {score,win,hits}=F.grade(level,shots);
    scores[level]=Math.max(scores[level],score);store.set('best'+level,scores[level]);
    $('verdict').textContent=(win?'完美谢幕':'尚需排练')+' · '+score+' 分';
    $('report').textContent=win?'全部 '+shots.length+' 束如约绽放。':'未符合的委托：'+hits.flatMap((hit,j)=>hit?[]:[j+1]).join('、')+'。选中空心圆行，再核对高度和时间。';
    $('next').hidden=!win||level===F.levels.length-1;
    $('result').showModal();
    ArcadeSolo.active(false);
  }
  $('result').addEventListener('close',()=>{
    if(!$('play').hidden&&!$('result').open)ArcadeSolo.active(true);
  });
  $('start').onclick=()=>start(+$('level').value);
  $('free').onclick=()=>start(-1);
  $('reset').onclick=()=>start(level,true);
  $('back').onclick=()=>{menu();$('start').focus()};
  $('early').onclick=()=>change('at',shots[selected].at-5);
  $('late').onclick=()=>change('at',shots[selected].at+5);
  $('seek').oninput=()=>{mode='scrub';stop();time=+$('seek').value;draw()};
  $('preview').onclick=()=>frame?stop():run(mode==='show'?'show':'preview',!mode);
  $('show').onclick=()=>run('show',true);
  $('replay').onclick=()=>run('preview',true);
  $('add').onclick=()=>{
    const s=shots[selected];shots.push({...s,at:Math.min(80,s.at+5),x:(s.x+1)%5});
    tracks();choose(shots.length-1);
  };
  $('remove').onclick=()=>{shots.splice(selected,1);tracks();choose(Math.min(selected,shots.length-1))};
  $('save').onclick=()=>{
    store.set('draft',shots);
    ArcadeKit.toast(JSON.stringify(store.get('draft',null))===JSON.stringify(shots)?'作品已存到本机':'保存失败，请检查浏览器存储');
  };
  for(const [id,fn] of Object.entries({again:()=>start(level,true),next:()=>start(level+1),review:()=>run('preview',true),menu:()=>$('back').click(),resume:()=>choose(selected)})){
    $(id).onclick=()=>{$('result').close();fn()};
  }
  $('guideBtn').onclick=()=>{stop();$('guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')};
  $('guideClose').onclick=()=>$('guide').close();
  const soundLabel=()=>$('soundBtn').textContent='音效'+(sound?'开':'关');
  $('soundBtn').onclick=()=>{sound=!sound;store.set('sound',sound);soundLabel();beep(400)};
  window.addEventListener('arcade-pause',stop);
  ArcadeSolo.track('sim',()=>{
    if($('play').hidden)return null;
    const shot=shots[selected],grade=level<0?null:F.grade(level,shots),over=$('result').open;
    return {
      level:level+1,time:time/10,mode:level<0?'free':'order',index:selected,orders:shots.length,
      last:[selected,shot.at,shot.x,shot.h,shot.c,shot.f],score:grade?.score,over,
      status:over?(grade.win?'won':'lost'):mode||'edit'
    };
  });
  soundLabel();menu();
})();
