'use strict';
(() => {
  const E=Baseball;
  const $=id=>document.getElementById(id);
  const modal=$('modal'),canvas=document.querySelector('canvas'),draw=BaseballField(canvas);
  const title={quick:'满垒逆转',nine:'完整九局',season:'落日湾赛季'};
  const events={called:'未挥棒 · 好球',miss:'挥空',ball:'坏球',foul:'界外球',strikeout:'三振出局',walk:'四坏保送',
    single:'一垒安打',double:'二垒安打',triple:'三垒安打',homer:'全垒打',dp:'双杀出局',ground:'滚地出局',fly:'高飞接杀',sac:'牺牲飞球',
    hold:'守住垒包',tag:'抢垒被触杀',safe:'抢垒成功'};
  const memory=new Map();
  function get(key){
    if(memory.has(key))return memory.get(key);
    try{return localStorage.getItem('baseball.'+key)}
    catch{warning('无法读取本机存档，本页内仍可游玩');return null}
  }
  function set(key,value){
    memory.set(key,value);
    try{
      if(value==null)localStorage.removeItem('baseball.'+key);
      else localStorage.setItem('baseball.'+key,value);
    }catch{warning('本机存储不可写，最新进度仅在本页保留')}
  }
  function warning(t){$('warning').textContent=t}
  function read(mode){
    const raw=get(mode),n=E.load(raw,mode);
    if(raw!=null&&!n)warning('已忽略损坏的'+title[mode]+'存档，可重新开赛');
    return n;
  }
  let sound=get('sound')!=='off',ctx;
  function audio(){
    if(!sound)return;
    try{
      ctx??=new (window.AudioContext||window.webkitAudioContext)();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{sound=false;audioLabel()}
  }
  function chime(notes,d=.085,wave='triangle'){
    if(!ctx||!sound)return;
    notes.forEach((n,i)=>{
      const a=ctx.createOscillator(),g=ctx.createGain(),start=ctx.currentTime+i*d;
      a.type=wave;a.frequency.value=n;a.connect(g);g.connect(ctx.destination);
      g.gain.setValueAtTime(.095,start);g.gain.exponentialRampToValueAtTime(.001,start+d*1.7);
      a.start(start);a.stop(start+d*1.8);
    });
  }
  function audioLabel(){$('sound').textContent='音效 '+(sound?'开':'关')}
  $('sound').onclick=()=>{$('sound').blur();sound=!sound;audio();set('sound',sound?'on':'off');audioLabel();chime([520,780])};
  audioLabel();
  globalThis.window?.ArcadeSolo?.track?.('sport',()=>s);
  let s=null,type=0,loc=0,power=false,flight=null,fx=null,live=false,frame=0,clock=0,last=0;
  const ended=()=>s.stage==='done'||s.stage==='next';
  const inning=n=>n.round+' 局'+(n.side?'下':'上');
  const score=n=>n.score[1]+' 比 '+n.score[0];
  const club=()=>E.clubs[s.club];
  function save(){
    if(s.mode!=='quick')set(s.mode,s.stage==='done'?null:JSON.stringify(s));
  }
  function active(on){
    live=on;
    window.ArcadeSolo?.active(on);
    cancelAnimationFrame(frame);
    if(on){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  function button(name,fn,cls=''){
    const el=document.createElement('button');
    el.textContent=name;el.className=cls;
    el.onclick=()=>{el.blur();fn()};
    return el;
  }
  function popup(caption,body,buttons,back){
    modal.innerHTML='<h2 id="caption">'+caption+'</h2>'+body+'<div class="stack"></div>';
    const list=modal.lastElementChild;
    for(const args of buttons)list.append(button(...args));
    modal.oncancel=e=>{e.preventDefault();back?.()};
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  function home(){
    active(false);s=flight=fx=null;modal.close();
    $('menu').hidden=false;$('play').hidden=$('pause').hidden=true;
    $('saves').replaceChildren();
    for(const m of ['nine','season']){
      const n=read(m);
      if(n)$('saves').append(button('继续'+title[m]+' · '+(n.stage==='next'?'下一场':inning(n)+' '+score(n)),()=>start(n.stage==='next'?E.next(n):n)));
    }
    const stat=k=>Math.max(0,Math.min(999999,Number(get(k))|0));
    $('stats').textContent='逆转 '+stat('quickwins')+' 次　·　九局胜 '+stat('ninewins')+' 场　·　冠军 '+stat('champ')+' 座';
  }
  function start(n){
    audio();chime([330,440,660]);s=n;power=false;type=0;loc=0;flight=fx=null;
    modal.close();$('menu').hidden=true;$('pause').hidden=$('play').hidden=false;
    $('burst').hidden=true;
    save();
    feed(s.stage==='run'?'跑垒抉择':s.side?'准备打击':'轮到你投球',s.mode==='quick'?'追平进延长，领先立刻获胜':club().tip);
    render();active(true);
  }
  function newGame(m,id){
    const go=()=>start(E.fresh(m,Date.now(),id));
    const old=read(m);
    if(!old)return go();
    popup('重新开赛？','<p>'+title[m]+'已有进度。开新比赛会覆盖此模式的存档。</p>',
      [['继续原进度',()=>start(old.stage==='next'?E.next(old):old),'hot'],['覆盖并开赛',go],['取消',home]],home);
  }
  $('quick').onclick=()=>start(E.fresh());
  $('nine').onclick=()=>popup('选择客队','<p>你带领海湾星队坐镇主场，先投后打。</p>',
    [...E.clubs.map((x,i)=>[x.name+' · '+['入门','标准','进阶','强敌'][i],()=>newGame('nine',i)]),['返回',home]],home);
  $('season').onclick=()=>popup('落日湾赛季','<p>三场常规赛拿下两胜即可晋级。决赛一场定冠军。每场完整九局，每球后自动保存。</p>'+
    E.clubs.map((x,i)=>'<h3>'+(i===3?'决赛':('第 '+(i+1)+' 场'))+'　'+x.name+'</h3><p>'+x.tip+'</p>').join(''),
    [['开启赛季',()=>newGame('season'),'hot'],['返回',home]],home);
  function feed(top,sub){
    $('feed').innerHTML='<strong>'+top+'</strong>'+sub;
  }
  function dots(label,value,max){
    let str='<label aria-label="'+label+value+'">'+label;
    for(let i=0;i<max;i++)str+='<i class="'+(value>i?'on':'')+'"></i>';
    return str+'</label>';
  }
  function scoreboard(){
    $('clubs').innerHTML='<div>我方 · 海湾星 <strong>'+s.score[1]+'</strong></div><div>'+club().name+' <strong>'+s.score[0]+'</strong></div>';
    $('inning').textContent=inning(s);
    $('count').innerHTML=dots('坏',s.balls,3)+dots('好',s.strikes,2)+dots('出局',s.outs,3);
    $('bases').innerHTML=[1,2,4].map((b,i)=>'<i title="'+(i+1)+' 垒'+(s.bases&b?'有人':'无人')+'" class="'+(s.bases&b?'on':'')+'"></i>').join('');
    $('mode').textContent=(s.mode==='season'?(s.club===3?'总决赛':'常规赛 '+(s.club+1)+' / 3　'+E.wins(s)+' 胜'):title[s.mode])+(s.round>9?' · 延长赛':'');
  }
  function group(list,index,fn,cls='row',offset=0){
    const el=document.createElement('div');el.className=cls;
    list.forEach((label,i)=>{
      const b=button(label,()=>{if(!flight){fn(i+offset);render()}},index===i+offset?'selected':'');
      b.disabled=!!flight;b.setAttribute('aria-pressed',String(index===i+offset));el.append(b);
    });
    return el;
  }
  function render(){
    scoreboard();
    const choices=$('choices'),a=$('action'),tip=$('tip');
    choices.replaceChildren();a.disabled=false;
    a.classList.toggle('live',!!flight&&!!s.side);
    $('turn').textContent=(s.side?'打击':'投球')+'　·　第 '+(s.order[s.side]+1)+' 棒';
    if(s.stage==='run'){
      const {base,chance}=s.risk;
      $('turn').textContent='跑垒　·　成功率 '+chance+'%';
      const go=button(['','冲二垒','冲三垒','冲本垒'][base]+'　R',()=>take(true));
      go.disabled=!!fx;choices.append(go);
      a.textContent='留垒　空格';
      tip.textContent='只推进最前方跑者。失败增加一出局。';
    }else if(s.side){
      choices.append(group(['稳打 · 易接触','强挥 · 冲长打'],+power,i=>power=!!i));
      a.textContent=!flight?'准备接球　空格':flight.delta==null?'挥棒！　空格':'已挥棒';
      a.disabled=flight?.delta!=null;
      tip.textContent='黄线到青色中心时按空格或点球场。红圈是坏球，放过即可。Q 切换打法。';
    }else{
      const b=E.batter(s);
      const scout=document.createElement('div');scout.className='desc';
      scout.textContent=(b.slug?'强棒':'打者')+'擅长'+['高','中','低'][b.hot]+'位，怕'+E.types[b.weak]+'。'+(E.repetition(s,type,loc)>0?'刚用过，易被猜中！':'');
      const aim=document.createElement('div');aim.className='aim';
      aim.append(group(E.names.slice(0,9),loc,i=>loc=i,'grid'),group(E.names.slice(9),loc,i=>loc=i,'stack',9));
      choices.append(scout,group(E.types.map((v,i)=>(i+1)+' '+v),type,i=>type=i),aim);
      a.textContent=flight?'投球中…':'投球　空格';a.disabled=!!flight;
      tip.textContent='1–3 换球种，方向键瞄准，Q 引诱。避开红色强区和正中，混搭球路。';
    }
    if(fx){a.disabled=true;a.textContent='判定中…'}
  }
  function call(){
    if(!live||fx||ended())return;
    audio();
    if(s.stage==='run')return take(false);
    if(!flight){
      const p=E.pitch(s,type,loc);
      flight={p,side:s.side,age:0,delta:null,swings:false};
      if(!s.side){
        const result=E.resolve(JSON.parse(JSON.stringify(s)),p);
        flight.swings=!['called','ball','walk'].includes(result);
      }
      chime([240,320],.05);render();
    }else if(s.side&&flight.delta==null){
      const f=flight;
      f.delta=f.age+Math.max(0,performance.now()-last)-500-f.p.duration;
      chime([170,90],.055,'sawtooth');
      $('action').disabled=true;$('action').textContent='已挥棒';
    }
  }
  function take(go){
    if(!live||s.stage!=='run'||fx)return;
    const old=s.score[1],side=s.side,base=s.risk.base;
    const result=E.run(s,go);
    after(result,side,s.score[1]-old,'',null,false);
    if(go){fx.runner=base;fx.safe=result==='safe';fx.limit=670}
  }
  function settle(){
    const {p,delta,side,swings}=flight;
    const old=s.score[side];
    const event=E.resolve(s,p,delta,power);
    const info=E.types[p.type]+' · '+E.names[p.loc]+(side&&delta!=null?' · '+(Math.abs(delta)<40?'精准':(delta<0?'早':'晚')+Math.round(Math.abs(delta))+' 毫秒'):'');
    flight=null;
    after(event,side,s.score[side]-old,info,p,swings||delta!=null);
  }

  function after(event,side,runs,info,p,swing){
    const [base,extra]=event.split('+');
    const changed=side!==s.side;
    const contact=['single','double','triple','homer','sac','dp','ground','fly','foul'].includes(base);
    const msg=(base==='homer'&&runs===4?'满贯炮':events[base])+(extra&&extra!=='hold'?' · '+events[extra]:'')+(runs?'　+'+runs+' 分':'');
    feed((side?'我方':'客队')+' '+msg,(changed?'攻守互换'+(s.round>9?' · 二垒起跑':'')+'　':'')+info);
    fx={age:0,side,p,swing,contact,ground:base==='ground'||base==='dp',hr:base==='homer',dir:base==='foul'?-580:200+(s.seed%200),runs,
      limit:contact?850:ended()?710:changed?660:390};
    if(ended()){
      const win=s.score[1]>s.score[0];
      const stat=s.mode==='season'?'champ':s.mode+'wins';
      if(win&&(s.mode!=='season'||s.club===3))set(stat,String(Math.min(999999,Math.max(0,Number(get(stat))|0)+1)));
    }
    save();render();
    $('burst').textContent=msg;$('burst').hidden=false;
    if(contact)chime([135,83],.05,'square');
    if(runs)chime(side?[392,523,659,784,1047]:[392,294,196],.12);
    else if(!contact)chime([side===+(base==='ball')?620:225]);
  }
  function tick(now){
    if(!live)return;
    const dt=Math.max(0,now-last);clock+=dt;last=now;
    if(flight){
      const f=flight;
      f.age+=dt;
      if(f.age>=500+f.p.duration+(s.side?(f.delta==null?205:Math.max(0,f.delta+85)):50))settle();
    }else if(fx){
      fx.age+=dt;
      if(fx.age>=fx.limit){
        fx=null;$('burst').hidden=true;
        if(ended())return result();
        render();
      }
    }
    draw(s,loc,power,flight,fx,clock);
    frame=requestAnimationFrame(tick);
  }
  function linecard(){
    let body='<div class="table"><table><tr><th>局</th>';
    for(let i=1;i<=Math.max(9,s.round);i++)body+='<th>'+i+'</th>';
    body+='<th>分</th></tr>';
    for(const side of [0,1]){
      body+='<tr><th>'+(side?'海湾星':club().name)+'</th>';
      for(let i=0;i<Math.max(9,s.round);i++){
        body+='<td>'+(i===s.round-1&&s.side<side?'–':s.lines[side][i]??'–')+'</td>';
      }
      body+='<td>'+s.score[side]+'</td></tr>';
    }
    body+='</table></div><p>本场操作统计（我方 / 客队）<br>安打　'+s.hits[1]+' / '+s.hits[0]+'　　全垒打　'+s.homers[1]+' / '+s.homers[0]+'<br>投球　'+s.pitches[0]+' / '+s.pitches[1]+'</p>';
    if(s.mode==='season')body+='<h3>赛季战报</h3>'+s.results.map((r,i)=>'<p>'+E.clubs[i].name+'　'+r[1]+' 比 '+r[0]+'　'+(r[1]>r[0]?'胜':'负')+'</p>').join('');
    return body;
  }
  function result(){
    active(false);
    const win=s.score[1]>s.score[0];
    const headline=s.mode==='season'&&s.stage==='done'?(s.club===3?(win?'落日湾冠军':'决赛惜败'):'未晋级决赛'):
      win?(s.side?'再见胜利':'守住胜果'):'客队获胜';
    const again=s.stage==='next'?['下一场 · '+E.clubs[s.club+1].name,()=>start(E.next(s)),'hot']:
      [s.mode==='season'?'新赛季':'再来一场',()=>start(E.fresh(s.mode,Date.now(),s.club)),'hot'];
    chime(win?[440,550,660,880]:[330,292,220],.15);
    popup(headline+'　'+score(s),'<p>'+inning(s)+'　'+$('feed').firstChild.textContent+'</p>'+linecard(),[again,['返回主菜单',home]],home);
  }
  function resume(){
    if(document.hidden||!s)return;
    modal.close();active(true);
  }
  function pause(){
    if(!live)return;
    active(false);
    popup('已暂停','<p>'+title[s.mode]+'　'+inning(s)+'　'+score(s)+'</p><p>'+(s.mode==='quick'?'短局返回菜单后结束。':'已记录到上一球。返回主菜单可续玩。')+'</p>',
      [['继续比赛',resume,'hot'],['玩法说明',()=>help(pausedMenu)],['逐局比分',()=>card(pausedMenu)],
        ...(ended()?[]:[['重开本场',()=>popup('重开本场？','<p>本场进度将清空，已完成的赛季场次保留。</p>',
          [['确认重开',()=>start(E.restart(s))],['取消',pausedMenu]],pausedMenu)]]),['返回主菜单',home]]);
  }
  function pausedMenu(){live=true;pause()}
  function help(back){
    popup('上场指南',
      '<h3>01　读球再挥棒</h3><p>准备接球后再按空格或点球场挥棒。直球快，滑球横移，变速球下坠慢。看白框内的青圈，等底部黄线进入亮青带。红圈在框外，放过算坏球。稳打窗口宽，强挥更容易打出全垒打。</p>'+
      '<h3>02　守住主场</h3><p>上半局投球，选球种和落点再投。红色一行是强区，避开正中。两好时可用坏球引诱。连续同球种或同落点会被看穿。</p>'+
      '<h3>03　送跑者回家</h3><p>三好出局，两好后的界外球不再加好球。四坏保送，挤满时得分。三出局换边。一、二垒安打后可冒险多跑一垒。滚地球可能双杀，高飞接杀时三垒跑者可能得分。</p>'+
      '<h3>04　最后一分</h3><p>九局起主队下半领先即胜。平局延长，每半局二垒先放一名跑者。长局逐球保存。Esc 暂停，B 随手记。</p>',
      [['知道了',back,'hot']],back);
    window.ArcadeSolo?.guide?.('#caption');
  }
  function card(back){popup('逐局比分',linecard(),[['返回',back,'hot']],back)}
  $('how').onclick=()=>{const playing=live;if(playing)active(false);help(playing?pausedMenu:home)};
  $('pause').onclick=pause;
  $('card').onclick=()=>{active(false);card(pausedMenu)};
  // Capture the swing on contact, so a long touch doesn't make a good swing late.
  let downSwing=false;
  $('action').addEventListener('pointerdown',e=>{
    downSwing=e.button===0&&live&&!!flight&&!!s.side&&flight.delta==null;
    if(downSwing)call();
  });
  $('action').onclick=e=>{if(!e?.detail||!downSwing)call()};
  canvas.addEventListener('pointerdown',e=>{
    if(!live||e.button!==0||fx||s.stage!=='ready')return;
    if(s.side){call();return}
    if(flight)return;
    const rect=canvas.getBoundingClientRect();
    const x=(e.clientX-rect.left)*1000/rect.width,y=(e.clientY-rect.top)*660/rect.height;
    if(x>=395&&x<605&&y>=303&&y<523){
      loc=Math.floor((y-303)*3/220)*3+Math.floor((x-395)/70);render();
    }
  });
  window.addEventListener('keydown',e=>{
    if(!live||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.code==='KeyB'||
      e.target.closest?.('#arcade-chat,textarea,input,select,dialog,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
    const code=e.code;
    if(code==='Escape'){e.preventDefault();pause();return}
    if(code==='Space'&&e.target.closest?.('button,a')&&e.target!==$('action'))return;
    if(!['Space','KeyR','KeyQ','Digit1','Digit2','Digit3','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))return;
    e.preventDefault();
    if(e.repeat||fx)return;
    if(code==='Space')return call();
    if(s.stage==='run'){if(code==='KeyR')take(true);return}
    if(flight)return;
    if(s.side){
      if(code==='KeyQ')power=!power;
    }else{
      if(code.startsWith('Digit'))type=Number(code.slice(-1))-1;
      if(code==='KeyQ')loc=loc===9?10:9;
      if(code.startsWith('Arrow')){
        if(loc>8)loc=4;
        else if(code==='ArrowUp')loc=(loc+6)%9;
        else if(code==='ArrowDown')loc=(loc+3)%9;
        else loc=loc-loc%3+(loc%3+(code==='ArrowLeft'?2:1))%3;
      }
    }
    render();
  });
  for(const event of ['blur','arcade-pause','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  home();
})();
