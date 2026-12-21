'use strict';
(() => {
  const E=window.OrbitEngine;
  const $=id=>document.getElementById(id);
  const canvas=$('sky'), flight=window.OrbitFlight(canvas,E);
  globalThis.window?.ArcadeSolo?.track?.('action',()=>state);
  let state, screen='home', mode='short', portrait=false, previous='', lastSave=0;
  let pointer=null, pendingDash=false, frame=0, lastTime=0, remainder=0, noticeUntil=0;
  const keys=new Set(), memory=new Map(), seen=new Set();
  let starter=load('starter'), mounted='', selected='', priority=0;
  if(!E.bays.includes(starter)) starter=E.bays[0];
  const modeName=()=>mode==='short'?'突围行动':'无尽远征';
  const number=n=>n.toLocaleString('zh-CN');
  const pad=n=>String(n).padStart(2,'0');
  const clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
  function load(k) {
    if (memory.has(k)) return memory.get(k);
    try { return localStorage.getItem('orbit.'+k); }
    catch { $('storage').hidden=false; return null; }
  }
  function store(k,v) {
    memory.set(k,v);
    try {
      if (v===null) localStorage.removeItem('orbit.'+k);
      else localStorage.setItem('orbit.'+k,v);
    } catch { $('storage').hidden=false; }
  }
  function best() {
    return Math.max(0,Number(load(mode+'.best'))||0);
  }
  function save() {
    if(!state) return;
    if(state.score>best()) store(mode+'.best',String(state.score));
    if(mode==='endless' && state.cycle>Number(load(mode+'.record')||0)) store(mode+'.record',String(state.cycle));
    lastSave=state.time;
    const playable=['run','pick'].includes(state.status);
    store(mode+'.save',playable?E.snapshot(state):null);
  }
  let sound=load('sound')!=='off', audio;
  const buttons=document.querySelectorAll('.audio');
  function labels() {
    buttons.forEach(b=>{
      b.textContent=sound?'音效 开':'音效 关';
      b.setAttribute('aria-pressed',String(sound));
    });
  }
  function unlock() {
    if (!sound) return;
    try {
      audio ??= new (window.AudioContext||window.webkitAudioContext)();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
    } catch { sound=false; labels(); }
  }
  const notes={
    shot:[650,130,.06,.023,'triangle'],dash:[150,940,.19,.075,'triangle'],
    gem:[830,1410,.082,.045],explode:[120,34,.19,.055,'triangle'],
    hurt:[180,42,.32,.078,'sawtooth'],boost:[220,1400,.45,.06],
    level:[370,1100,.37,.065],cycle:[480,1690,.62,.075],beam:[265,47,.46,.048,'sawtooth'],
    arc:[1950,220,.11,.03,'triangle'],rail:[235,45,.23,.065,'sawtooth'],
    ice:[1160,760,.17,.04],disarm:[960,1610,.17,.055],plant:[320,490,.14,.043],
    evolve:[330,1980,.72,.083,'triangle'],mark:[1200,530,.32,.032],
    rebound:[840,1160,.08,.012],vortex:[320,74,.55,.035,'triangle'],
    repair:[440,880,.23,.053],detonate:[165,46,.17,.055,'triangle'],
    lock:[390,730,.28,.06],won:[390,1560,.8,.075],lost:[240,33,.86,.08,'triangle']
  };
  function tone(name) {
    if(!sound || !audio || audio.state!=='running' || !notes[name]) return;
    const [start,end,len,vol,type='sine']=notes[name];
    const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime;
    o.type=type; o.frequency.setValueAtTime(start,t);
    o.frequency.exponentialRampToValueAtTime(end,t+len);
    g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+.008);
    g.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+len);
  }
  labels();
  buttons.forEach(b=>b.onclick=()=>{
    sound=!sound; unlock(); tone('gem'); labels();store('sound',sound?'on':'off');
  });
  function clearInput() { keys.clear(); pendingDash=false; pointer=null; }
  function show(name) {
    screen=name;
    clearInput();
    cancelAnimationFrame(frame);
    const panels=['guide','options','confirm','hangar'];
    const panel=panels.includes(name);
    $('overlay').hidden=!panel;
    for(const id of panels) $(id).hidden=id!==name;
    $('home').hidden=!!state;
    $('game').hidden=!state;
    $('game').inert=panel;
    $('home').inert=panel;
    if(panel) $('overlay').scrollTop=0;
    window.ArcadeSolo?.active(name==='play');
  }
  function select(next) {
    mode=next;
    const short=mode==='short';
    $('short').setAttribute('aria-pressed',String(short));
    $('endless').setAttribute('aria-pressed',String(!short));
    $('mission').textContent=short?'约 2 分钟 · 穿越三段星带，击破日蚀核心。':'不限时 · 每环可换装、选航线，挑战新首领。';
    $('emblem').className='weapon '+starter;
    $('loadout').textContent=E.gear[starter][0];
    const saved=E.restore(load(mode+'.save'),mode);
    $('launch').textContent=saved?'继续航行　'+clock(saved.time):'开始行动';
    $('fresh').hidden=!saved;
    $('high').textContent=number(best());
    const record=Number(load(mode+'.record'))||0;
    $('record').textContent=record?(short?'通关 '+record+' 次':'最远第 '+record+' 环'):'';
  }
  function home() {
    save();state=null;
    show('home');select(mode);
  }
  function notice(text,seconds=1.7,rank=1) {
    if(state.time<noticeUntil && rank<priority) return;
    priority=rank;
    $('notice').textContent=text;
    $('notice').hidden=false;
    noticeUntil=state.time+seconds;
  }
  function fit() {
    if(!state) return;
    const {clientWidth:w,clientHeight:h}=$('space');
    if(!w || !h) return;
    portrait=w<h;
    const ratio=Math.min(w/(portrait?E.H:E.W),h/(portrait?E.W:E.H));
    const width=(portrait?E.H:E.W)*ratio,height=(portrait?E.W:E.H)*ratio;
    const scale=Math.min(window.devicePixelRatio||1,2/ratio);
    canvas.style.width=width+'px';canvas.style.height=height+'px';
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    pointer=null;
    flight.draw(state,portrait,0,null);
  }
  function begin(fresh) {
    unlock();
    state=(!fresh && E.restore(load(mode+'.save'),mode)) || E.create(mode,Date.now(),starter);
    store('mode',mode);
    flight.reset();
    priority=0;
    notice(state.time?'航行恢复':'第 1 段　碎冰航道');
    refresh();
    save();
    if(state.status==='pick') options();
    else resume();
    fit();
  }
  function resume() {
    if(document.hidden || state.status!=='run') return;
    unlock();show('play');
    lastTime=performance.now();remainder=0;
    frame=requestAnimationFrame(loop);
  }
  function pause() {
    if(screen!=='play') return;
    save();options();
  }
  function guide() {
    previous=screen;
    show('guide');
    window.ArcadeSolo?.guide?.('#guide>h2','#understood');
  }
  function closePanel() {
    if(previous==='home') show('home');
    else options();
  }
  function confirmReset() {
    previous=screen;
    show('confirm');
  }
  function element(tag,text,cls='') {
    const node=document.createElement(tag);
    node.textContent=text;
    if(cls) node.className=cls;
    return node;
  }
  function weaponTitle(k) { return E.gear[k][0]; }
  const roles={
    rocket:'追踪爆破',drone:'僚机齐射',arc:'连锁闪电',blade:'近战拦截',
    frost:'范围减速',rail:'贯穿狙击',halo:'环形灼烧',bounce:'反弹穿透',
    comet:'定点轰炸',well:'聚怪控场',wake:'航迹布火',prism:'旋转扫射'
  };
  function evolutionRow(k,level=0,paired=false) {
    const [partner,title,desc]=E.evolutions[k];
    const ready=level===4 && paired;
    const row=element('p','',ready?'evolved':'recipe');
    const weapon=weaponTitle(k)+(level?' '+level+'/4':' Lv.4');
    row.append(element('b',ready?'已进化 · '+title:weapon+' + '+weaponTitle(partner)+(paired?' ✓':'')+' → '+title),
      element('span',desc));
    return row;
  }
  function recipes() {
    for(const k of E.bays) $('codex').append(evolutionRow(k));
    for (const [a,b,name,desc] of E.links) {
      const row=element('p','');
      row.append(element('b',name+'　'),element('span',weaponTitle(a)+' + '+weaponTitle(b)+'，'+desc+'。'));
      $('recipes').append(row);
    }
  }
  function openHangar() {
    previous=screen;
    mounted=state?E.arsenal(state)[0]:'';
    selected=state?E.bays.find(k=>!state.build[k]):starter;
    show('hangar');
    $('baytitle').textContent=state?'中途换装':'选择起飞武装';
    $('bayintro').textContent=state?'先选要卸下的武器，再选替代品。保留等级，每次停靠可换一件。下方百分比为上一环伤害占比。':
      '任选一件起飞，途中最多装三种。副武器升到四级并集齐对应组件后自动进化。';
    hangar();
  }
  function hangar(focus) {
    $('mounted').replaceChildren();
    $('mounted').hidden=!state;
    for(const k of state?E.arsenal(state):[]) {
      const b=element('button',weaponTitle(k)+' Lv.'+state.build[k]+' · '+E.impact(state,k)+'%'+
        (k==='blade'?' · 拦截 '+state.report.blocks:''));
      b.setAttribute('aria-pressed',String(mounted===k));
      b.onclick=()=>{mounted=k;hangar(k);};
      $('mounted').append(b);
      if(focus===k) b.focus?.({preventScroll:true});
    }
    $('arsenal').replaceChildren();
    for(const k of E.bays) {
      if(state?.build[k]) continue;
      const b=element('button','');
      b.append(element('i','','weapon '+k),element('strong',weaponTitle(k)),element('small',roles[k]));
      b.setAttribute('aria-pressed',String(selected===k));
      b.onclick=()=>{selected=k;hangar(k);};
      $('arsenal').append(b);
      if(focus===k) b.focus?.({preventScroll:true});
    }
    $('synergies').replaceChildren();
    const desc=element('p','');
    desc.append(element('b',weaponTitle(selected)+'　'),element('span',E.gear[selected][1]));
    const partner=E.evolutions[selected][0];
    $('synergies').append(desc,evolutionRow(selected,state?.build[mounted],!!state?.build[partner]));
    if(state) {
      const lost=E.linked(state).filter(([a,b])=>a===mounted||b===mounted).map(pair=>pair[2]);
      if(E.evolved(state,mounted)) lost.push(E.evolutions[mounted][1]);
      if(lost.length) $('synergies').append(element('p','换下后失去 '+lost.join('、'),'risk'));
    }
    for(const [a,b,name,desc] of E.links) {
      if(a!==selected && b!==selected) continue;
      const other=a===selected?b:a, now=state?.build[other] && other!==mounted;
      const row=element('p','');
      row.append(element('b',(now?'立即激活 · ':'搭配 ')+weaponTitle(other)+'　'),element('span',name+' · '+desc));
      $('synergies').append(row);
    }
    $('fit').textContent=state?'确认换装 · Lv.'+state.build[mounted]:'带上'+weaponTitle(selected);
  }
  function applyHangar() {
    if(state) {
      if(!E.swap(state,mounted,selected)) return;
      save();
    } else {
      starter=selected;
      store('starter',starter);
      select(mode);
    }
    closePanel();
  }
  function routeInfo(s) {
    if(!s.route||E.isRoute(s)) return '';
    const [name,danger,reward]=E.routes[s.route],other=E.echo(s);
    const mod=E.modifiers[s.modifier];
    return name+' · '+danger+'。'+reward+'。'+(other?'本段还会遭遇'+E.routes[other][0]+'。':'')+
      (mod?mod[0]+' · '+mod[1]+'。':'');
  }
  function changeCards() {
    if(!E.reroll(state)) return;
    save();options();tone('gem');
  }
  const lessons={
    mine:'磁雷引爆 · 在红圈蓄满前离开，或冲刺穿过雷心。',
    pulse:'离子轨道 · 朝垂直于预警线的方向移动。',
    tide:'潮汐弹幕 · 对准边缘的绿色缺口，来不及就冲刺消弹。',
    beam:'核心主炮 · 等红线锁定，再从两束激光之间穿过。',
    shield:'盾卫 · 绕过金色护盾，或冲刺穿过舰体。',
    ram:'冲锋舰 · 看见长虚线时，向侧面闪避。',
    mite:'幼机 · 用冲撞击破巢舰，能阻止它分裂。',
    nest:'巢舰 · 冲撞收尾能阻止分裂。',
    rock:'陨石 · 迎面冲刺能安全穿过陨石。',
    wasp:'游隼 · 留意侧面散射，避开扇形预警线。',
    scout:'侦察机 · 别停留在原地，让它们排成一列追击。',
    miner:'布雷艇 · 注意雷心位置，冲刺拆雷也能充能。',
    sniper:'狙击舰 · 等虚线锁定后横移避开弹道。',
    elite:'精英截击舰 · 看准红弹间隙，冲进密集处可消弹充能。',
    boss:'核心拦截 · 拉开距离，让弹环散开后再穿过间隙。'
  };
  function report(s) {
    const {damage,blocks,clears,mines}=s.report;
    const list=Object.keys(damage).filter(k=>damage[k]>0).sort((a,b)=>damage[b]-damage[a]);
    $('report').replaceChildren();
    if (!list.length) return;
    const row=element('div','','damage');
    for(const k of list) {
      const title=k==='gun'?'主炮':k==='dash'?'冲撞':weaponTitle(k);
      row.append(element('span',title+' '+E.impact(s,k)+'%'));
    }
    $('report').append(element('b',E.isRoute(s)?'上一环伤害占比':'本环伤害占比'),row,
      element('small','消弹 '+clears+'　刀刃拦截 '+blocks+'　拆雷 '+mines));
  }
  function options() {
    const s=state, pick=s.status==='pick', paused=s.status==='run', win=s.status==='won';
    const route=E.isRoute(s),installed=E.arsenal(s);
    show('options');
    $('eyebrow').textContent=modeName()+'　/　第 '+s.cycle+' 环　/　'+clock(s.time);
    $('heading').textContent=route?'选择下一条航线':pick?'选择武装　Lv.'+s.level:paused?'航行暂停':win?'突围成功':'机体损毁';
    $('summary').textContent=route?'装甲已修满。'+(!installed.length?'':s.refit?'可先换装一次。':'本次换装已完成。')+
      (s.cycle>=6?'首领战也会遭遇双重威胁。':s.cycle>=4?'各段会穿插第二种危险。':'航线奖励持续一整环。'):
      pick?'装甲 '+s.p.hp+' / '+s.p.max+'　副武器 '+installed.length+' / '+E.BAY_COUNT+'　选一项继续航行':
      number(s.score)+' 分　击破 '+s.kills+'　最高 '+s.peak+' 连击　'+(s.sector===3?E.bossName(s):E.sectors[s.sector]);
    $('routeinfo').hidden=!s.route||pick;
    $('cause').hidden=s.status!=='lost';
    $('cause').textContent=lessons[s.loss]||'红弹命中 · 冲刺能清除周围的弹幕。';
    $('routeinfo').textContent=routeInfo(s);
    $('kit').open=!pick;
    report(s);
    $('kitname').textContent=(installed.map(k=>E.evolved(s,k)?'★'+E.evolutions[k][1]:weaponTitle(k)+' '+s.build[k]+'/4').join(' / ')||'基础主炮')+'　·　联动 '+E.linked(s).length;
    $('progression').replaceChildren();
    for(const k of installed) $('progression').append(evolutionRow(k,s.build[k],!!s.build[E.evolutions[k][0]]));
    $('equipment').replaceChildren();
    for(const [k,n] of Object.entries(s.build)) {
      if(!n) continue;
      const el=document.createElement('span');
      el.textContent=E.gear[k][0]+' ×'+n;
      $('equipment').append(el);
    }
    for(const [,,name,desc] of E.linked(s)) {
      const el=document.createElement('span');
      el.className='link';el.textContent=name+' · '+desc;
      $('equipment').append(el);
    }
    $('choices').replaceChildren();
    s.choices.forEach((k,i)=>{
      const [title,desc,limit]=route?E.routes[k]:E.gear[k];
      const b=document.createElement('button');
      const num=document.createElement('b'),name=document.createElement('strong'),help=document.createElement('small');
      num.textContent=i+1;
      name.textContent=title+(route?'　·　'+E.routes[k][3]:Number.isFinite(limit)?'　Lv.'+(s.build[k]+1):'');
      help.textContent=desc;
      if(route) {
        help.append(element('span',limit,'benefit'));
        const mod=E.modifiers[E.modifierAt(s,i)];
        if(mod) help.append(element('span',mod[0]+' · '+mod[1],'risk'));
      }
      else {
        if(E.bays.includes(k)) {
          b.className='aux';
          b.append(element('i','','weapon '+k));
          if(!s.build[k]) name.textContent+='　占 1 槽';
        }
        for(const [,,label,effect] of E.linked(s,k)) {
          help.append(element('span','解锁'+label+' · '+effect,'benefit'));
        }
        const upgrades=E.advances(s,k);
        if(upgrades.length) {
          b.className+=' ascension';
          for(const w of upgrades) {
            const [,title,effect]=E.evolutions[w];
            help.append(element('span','★ 进化为'+title+' · '+effect,'evolution'));
          }
        } else if(E.bays.includes(k)) {
          const [partner,title]=E.evolutions[k];
          help.append(element('span','Lv.4 + '+weaponTitle(partner)+(s.build[partner]?' ✓':'')+' → '+title,'path'));
        } else {
          const matches=installed.filter(w=>E.evolutions[w][0]===k && !s.build[k]);
          for(const w of matches) help.append(element('span',weaponTitle(w)+'进化所需组件','path'));
        }
      }
      b.append(num,name,help); b.onclick=()=>equip(i);
      $('choices').append(b);
    });
    $('reroll').hidden=!pick||route;
    $('reroll').disabled=!E.canReroll(s);
    $('reroll').textContent=!s.rerolls?'刷新次数已用完':$('reroll').disabled?'暂无其他选项':'换一批　R　·　还剩 '+s.rerolls+' 次';
    $('refit').hidden=!route||!s.refit||!installed.length;
    $('go').hidden=pick;
    $('go').textContent=paused?'继续航行':'再来一局';
    $('retry').hidden=!paused;
    $('back').textContent=paused||pick?'保存并返回':'主菜单';
  }
  function equip(i) {
    const route=E.isRoute(state);
    const upgrades=route?[]:E.advances(state,state.choices[i]);
    const unlocked=route?[]:E.linked(state,state.choices[i]).map(pair=>pair[2]);
    if(!E.choose(state,state.choices[i])) return;
    if(route) notice('第 '+state.cycle+' 环 · '+E.routes[state.route][0],2,3);
    else if(upgrades.length) notice('进化 · '+upgrades.map(k=>E.evolutions[k][1]).join('、'),2,3);
    else if(unlocked.length) notice('联动 · '+unlocked.join('、'),1.4,1);
    save();refresh();resume();tone(upgrades.length?'evolve':'gem');
  }
  function text(id,value) {
    if($(id).textContent!==value) $(id).textContent=value;
  }
  const widths=new Map();
  function bar(id,k) {
    const value=Math.max(0,Math.min(100,k*100)).toFixed(1)+'%';
    if(widths.get(id)!==value) { $(id).style.width=value; widths.set(id,value); }
  }
  function refresh() {
    const s=state,p=s.p;
    const hp='装甲 '+p.hp+'/'+p.max;
    if($('hp').textContent!==hp) {
      text('hp',hp);$('armor').replaceChildren();
      $('armor').classList.toggle('danger',p.hp<=2);
      for(let i=0;i<p.max;i++) {
        const plate=document.createElement('i');
        if(i<p.hp) plate.className='live';
        $('armor').append(plate);
      }
    }
    const boss=s.sector===3&&s.enemies.find(e=>e.kind==='boss');
    if(boss) {
      text('zone',E.bossName(s)+' '+['','Ⅰ','Ⅱ','Ⅲ'][boss.phase]+' · '+(boss.guard>0?'护盾':Math.ceil(Math.max(0,boss.hp/boss.max)*100)+'%'));
      bar('progress',boss.hp/boss.max);
    } else {
      const label=s.route&&!E.isRoute(s)?E.routes[s.route][0]+['Ⅰ','Ⅱ','Ⅲ',''][s.sector]:E.sectors[s.sector];
      text('zone',(mode==='endless'?s.cycle+'环 ':'')+label+' · '+Math.max(0,Math.ceil(E.WAVE-s.clock))+'s');
      bar('progress',s.clock/E.WAVE);
    }
    text('score',String(s.score).padStart(6,'0'));
    text('combo',s.chain>1?s.chain+' 连击 ×'+(1+.1*Math.min(20,s.chain-1)).toFixed(1):clock(s.time));
    text('level','Lv.'+s.level+'　'+s.xp+'/'+s.need);
    text('boost',p.boost?'超载 '+p.boost.toFixed(1)+'s':'充能 '+Math.floor(p.charge)+'%');
    text('dash',p.cd?'冷却 '+p.cd.toFixed(1):'冲刺');
    $('dash').classList.toggle('cooling',p.cd>0);
    bar('energy',s.xp/s.need);bar('charge',p.boost?p.boost/(5+s.build.reserve):p.charge/100);
    const effects=[];
    if(p.focus) effects.push('火控 '+Math.ceil(p.focus)+'s');
    if(p.contract) effects.push('赏金 '+Math.ceil(p.contract)+'s');
    if(p.inv>1.6) effects.push('护盾 '+Math.ceil(p.inv)+'s');
    if(s.route==='hive') effects.push('修复 '+s.bounty+'/35');
    if(s.route==='mine') effects.push('拆雷 '+s.bounty+'/3');
    $('effects').hidden=!effects.length;
    text('effects',effects.join('　'));
    if(s.time>=noticeUntil) $('notice').hidden=true;
    // Keep warning text off the pilot even when the canvas is rotated.
    const height=portrait?p.x/E.W:p.y/E.H;
    if(!$('notice').hidden) $('notice').classList.toggle('lower',height<.27);
    if(effects.length) $('effects').classList.toggle('upper',height>.78);
  }
  const tips={
    nest:'双舱巢舰 · 冲撞击破可阻止分裂',wasp:'黄翼游隼 · 小心侧面散射',
    miner:'布雷艇 · 冲刺穿过雷心可拆雷',shield:'盾卫 · 绕到金色护盾背后'
  };
  const warnings={pulse:'离子轨道 · 避开光带',mine:'连环磁雷 · 冲刺拆雷',hive:'巢舰夹击 · 冲撞阻止分裂',
    meteor:'陨石雨 · 留意虚线',tide:'潮汐弹幕 · 寻找绿色缺口'};
  function feedback() {
    const sounds=new Set();
    for(const e of state.events) {
      sounds.add(e.type);
      switch(e.type) {
        case 'elite': notice('精英截击舰接近',1.6,2); break;
        case 'boost':
          if(!seen.has('boost')) { notice('火力超载 · 全域吸收',1,0);seen.add('boost'); }
          break;
        case 'sector': notice(state.sector===3?'警报 · '+E.bossName(state):'第 '+(state.sector+1)+' 段　'+E.sectors[state.sector],1.65,3); break;
        case 'phase': notice('核心变相 · 护盾开启',1.25,2); break;
        case 'lock': notice('主炮锁定 · 避开红线',1,4); break;
        case 'incident': notice(warnings[e.value],1.25,3); break;
        case 'disarm': notice('拆雷成功',.7,1); break;
        case 'repair': notice('航线补给 · 装甲修复',1); break;
      }
    }
    if(state.cycle===1 && state.time>=noticeUntil) {
      const newcomer=state.enemies.find(e=>e.warn>.4 && tips[e.kind] && !seen.has(e.kind));
      if(newcomer) { notice(tips[newcomer.kind],1.8); seen.add(newcomer.kind); }
    }
    for(const sound of sounds) tone(sound);
    flight.feedback(state.events);
  }
  function controls() {
    const down=(k,alt)=>Number(keys.has(k)||keys.has(alt));
    let x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    let y=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    if(portrait) [x,y]=[y,-x];
    if(pointer) { x=pointer.dx;y=pointer.dy; }
    const dash=pendingDash;
    pendingDash=false;
    return {x,y,dash};
  }
  function loop(now) {
    if(screen!=='play') return;
    const dt=Math.max(0,Math.min(.1,(now-lastTime)/1000));
    lastTime=now;remainder+=dt;
    while(remainder>=E.DT && state.status==='run') {
      E.step(state,controls());
      feedback();
      remainder-=E.DT;
    }
    flight.draw(state,portrait,dt,pointer);
    refresh();
    if(state.status!=='run') {
      if(state.status!=='pick') {
        tone(state.status);
        if(state.status==='won') store(mode+'.record',String(1+Number(load(mode+'.record')||0)));
      }
      save();options();return;
    }
    if(state.time-lastSave>=5) save();
    frame=requestAnimationFrame(loop);
  }
  function point(e) {
    const rect=canvas.getBoundingClientRect();
    const u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height;
    return portrait?{x:v*E.W,y:(1-u)*E.H}:{x:u*E.W,y:v*E.H};
  }
  canvas.addEventListener('pointerdown',e=>{
    if(screen!=='play') return;
    e.preventDefault();
    if(e.button===2 || pointer) { pendingDash=true;return; }
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer={...point(e),id:e.pointerId,dx:0,dy:0};
  });
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointermove=e=>{
    if(pointer?.id!==e.pointerId) return;
    // A second mouse button during a drag is a button change on pointermove.
    if(e.pointerType==='mouse' && e.button===2 && (e.buttons&2)) pendingDash=true;
    const q=point(e),dx=q.x-pointer.x,dy=q.y-pointer.y,len=Math.hypot(dx,dy);
    const span=Math.max(49,len);
    pointer.dx=dx/span;pointer.dy=dy/span;
    if(len>95) {
      pointer.x=q.x-pointer.dx*95;
      pointer.y=q.y-pointer.dy*95;
    }
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
    if(pointer?.id===e.pointerId) pointer=null;
  };
  $('dash').onpointerdown=e=>{e.preventDefault();pendingDash=true;};
  $('dash').onclick=e=>{if(!e.detail) pendingDash=true;};
  $('pause').onclick=pause;
  $('short').onclick=()=>select('short');
  $('endless').onclick=()=>select('endless');
  $('launch').onclick=()=>begin(false);
  $('fresh').onclick=$('retry').onclick=confirmReset;
  $('reset').onclick=()=>begin(true);
  $('rules').onclick=$('help').onclick=guide;
  $('outfit').onclick=$('refit').onclick=openHangar;
  $('fit').onclick=applyHangar;
  $('reroll').onclick=changeCards;
  $('closebay').onclick=$('cancel').onclick=$('understood').onclick=closePanel;
  $('back').onclick=home;
  $('go').onclick=()=>state.status==='run'?resume():begin(true);
  const movement=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')) return;
    const k=e.code;
    if(screen==='play') {
      if(movement.includes(k)) { e.preventDefault();keys.add(k); }
      if(['Space','ShiftLeft','ShiftRight'].includes(k)) {
        e.preventDefault();if(!e.repeat) pendingDash=true;
      }
      if((k==='Escape'||k==='KeyP')&&!e.repeat) { e.preventDefault();pause(); }
    } else if(!e.repeat) {
      if(['guide','confirm','hangar'].includes(screen)&&k==='Escape') closePanel();
      else if(screen==='options') {
        if(state.status==='run'&&(k==='Escape'||k==='KeyP')) resume();
        else if(state.status==='pick'&&/^Digit[123]$/.test(k)) equip(Number(k.at(-1))-1);
        else if(state.status==='pick'&&k==='KeyR') changeCards();
      }
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  for(const event of ['blur','arcade-pause','pagehide']) window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  window.addEventListener('resize',fit);
  if(window.ResizeObserver) new ResizeObserver(fit).observe($('space'));
  recipes();
  select(load('mode')==='endless'?'endless':'short');
  show('home');
})();
