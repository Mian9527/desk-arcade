(() => {
  'use strict'
  const E = window.Harvest
  const P = E.port
  const $ = id => document.getElementById(id)
  const app = $('farm'), view = $('view'), dialog = $('overlay')
  const modes = {day:'一日速递', farm:'四季经营'}
  const prefix = 'harvest.'
  const copy = value => JSON.parse(JSON.stringify(value))
  let storage = true
  function read(key) {
    try { return JSON.parse(localStorage.getItem(prefix+key)) }
    catch (err) { if (err.name !== 'SyntaxError') storage=false }
  }
  function write(key,value) {
    try { localStorage.setItem(prefix+key,JSON.stringify(value)) }
    catch { storage=false }
  }
  const saves={}, best={}
  const collection=read('album')
  const album=P.letters.map((_,i)=>[1,2,3].includes(collection?.[i])?collection[i]:0)
  const annual=read('year.best')
  let yearBest=Number.isSafeInteger(annual)&&annual>0?annual:0
  let festival=read('festival')===true
  let checkpoint=E.restore(read('farm.season'),'farm')
  for(const mode of Object.keys(modes)){
    const save=E.restore(read(mode),mode)
    if(save) saves[mode]=save
    const record=read(mode+'.best')
    best[mode]=Number.isSafeInteger(record)&&record>0?record:0
  }
  let audio, sound=read('sound')!==false
  function chime(notes=[523]) {
    if(!sound) return
    try {
      audio ||= new (window.AudioContext||window.webkitAudioContext)()
      if(audio.state==='suspended') audio.resume().catch(()=>{})
      notes.forEach((hz,i)=>{
        const voice=audio.createOscillator(), volume=audio.createGain()
        const t=audio.currentTime+i*.085
        voice.frequency.value=hz
        volume.gain.setValueAtTime(.0001,t)
        volume.gain.exponentialRampToValueAtTime(.075,t+.012)
        volume.gain.exponentialRampToValueAtTime(.0001,t+.31)
        voice.connect(volume).connect(audio.destination)
        voice.start(t)
        voice.stop(t+.32)
      })
    } catch { /* silent devices */ }
  }
  function preferences(){
    $('sound').textContent='音效 '+(sound?'开':'关')
    $('sound').setAttribute('aria-pressed',sound)
    $('save').textContent=storage?'每步自动保存在本机　·　两个模式独立存档':'本机存储不可用，本次进度仅在当前页面保留'
  }
  const art = (id,box='0 0 100 100',cls='') =>
    `<svg class="art ${cls}" viewBox="${box}" aria-hidden="true"><use href="cover.svg#${id}"/></svg>`
  const harborArt=(id,box='0 0 100 100',cls='')=>
    `<svg class="art ${cls}" viewBox="${box}" aria-hidden="true"><use href="harbor.svg#${id}"/></svg>`
  const portrait=id=>harborArt('friend'+id,'0 0 100 100','portrait')
  const stars=n=>`<span class="stars" aria-label="${n} 颗邮星">${'★'.repeat(n)}<span>${'★'.repeat(3-n)}</span></span>`
  const coin = n => `<span class="coin">${art('coin')}${n}</span>`
  const btn=(label,cmd,cls='',extra='')=>`<button class="${cls}" data-do="${cmd}" ${extra}>${label}</button>`
  const disabled=when=>when?'disabled':''
  const active=on=>window.ArcadeSolo?.active(on)
  globalThis.window?.ArcadeSolo?.track?.('sim',()=>s);
  let s=null, tool=0, history=[], message='', popup=''
  let portTab='jobs'
  const finished=g=>g?.phase==='win'||g?.phase==='loss'
  const retryable=g=>g?.mode==='farm'&&g.phase==='loss'&&checkpoint?.phase==='play'&&
    checkpoint.seed===g.seed&&checkpoint.day%3===1&&checkpoint.day+2===g.day&&
    checkpoint.tick===0&&checkpoint.count===0
  const date=g=>`${E.crops[E.season(g)].season} · 第 ${g.day} 天`
  function menu(){
    active(false)
    s=null
    app.className=''
    history=[]
    $('pause').hidden=true
    preferences()
    view.innerHTML=`<section class="home">
      <div class="picture"></div>
      <div class="fireflies" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="welcome">
        <div class="kicker"><i></i> 月 面 温 室　·　７ 号 站</div>
        <h1>月兔<span>农场</span></h1>
        <p>和小满一起，给星星们种一顿晚餐。</p>
        ${Object.keys(modes).map(mode=>{
          const save=saves[mode], retry=retryable(save), resume=save&&(!finished(save)||retry)
          const detail=retry?date(checkpoint)+' · 可重试本季':resume?date(save)+(save.phase==='play'?` · ${save.tick}/6 回合`:' · 日结') :
            mode==='day'?'一天六回合，送齐三单':'建月港，收集星际来信'
          return `<div class="path ${mode}">
            ${btn(art(mode==='day'?'s1':'s3')+`<span><strong>${modes[mode]}</strong><small>${detail}</small></span><b>${resume?'继续':'开局'} ›</b>`,(resume?'load':'new')+mode)}
            <div class="record">最高 ${best[mode]} 分 ${resume?btn('重新开局','reset'+mode):save?`上局${save.phase==='win'?'达成':'未达成'} · ${save.points} 分`:''}</div>
          </div>`
        }).join('')}
        ${btn(harborArt('mail')+' 月港邮册　'+album.reduce((n,v)=>n+v,0)+' / 24 封来信　›','album','album-link')}
      </div>
    </section>`
  }
  function rememberSeason(){
    // Only the dawn after settling the previous season can change this
    // checkpoint. Reloading a partly played day must never move it forward.
    if(s.port&&s.day%3===1&&s.tick===0&&s.phase==='play'&&s.count===0){
      checkpoint=copy(s)
      write('farm.season',checkpoint)
    }
  }
  function enter(g,fresh=false){
    s=copy(g)
    if(fresh) rememberSeason()
    tool=s.orders[0].id
    history=[]
    if(s.port&&s.phase==='play'){
      const before=E.restore(read('farm.shift'),'farm')
      if(before?.seed===s.seed&&before.day===s.day&&JSON.stringify(E.preview(before))===JSON.stringify(s)) history.push(before)
    }
    message=''
    $('pause').hidden=false
    persist()
    paint()
    if(s.phase!=='play') report()
    else active(true)
  }
  function persist(){
    saves[s.mode]=copy(s)
    write(s.mode,s)
    if(s.phase!=='play'&&s.points>best[s.mode]) {
      best[s.mode]=s.points
      write(s.mode+'.best',s.points)
    }
    if(s.port&&s.port.stars.some((n,i)=>n>album[i])){
      s.port.stars.forEach((n,i)=>album[i]=Math.max(n,album[i]))
      write('album',album)
    }
    if(s.port&&s.bill?.yearScore>yearBest){
      yearBest=s.bill.yearScore
      write('year.best',yearBest)
    }
    if(s.port?.festival&&!festival){
      festival=true
      write('festival',true)
    }
    preferences()
  }
  function show(type,title,body,actions,quiet=false) {
    active(false)
    popup=type
    dialog.className=type
    dialog.innerHTML=`<h2 id="heading">${title}</h2>${body}<div class="actions">${actions}</div>`
    if(quiet){
      // Shared notes and chat keep focus when they ask the farm to pause.
      dialog.setAttribute('open','')
      app.classList.add('sleep')
      view.inert=true
      app.querySelector('header').inert=true
      return
    }
    if(app.classList.contains('sleep')) wake()
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    dialog.querySelector('.actions button')?.focus({preventScroll:true})
  }
  function wake(){
    app.classList.remove('sleep')
    view.inert=false
    app.querySelector('header').inert=false
    dialog.removeAttribute('open')
  }
  function close() {
    if(app.classList.contains('sleep')) wake()
    popup=''
    if(dialog.open) dialog.close()
  }
  function resume(){
    close()
    if(s?.phase==='play') active(true)
    else if(s) report()
  }
  function pause(quiet=false){
    if(s?.phase!=='play'||dialog.open) return
    show('pause','温室休息中',`<p>${modes[s.mode]} · ${date(s)} · ${s.tick}/6 回合</p><p>${$('save').textContent}</p>`,
      btn('继续游戏','back','sun')+btn('规则','help')+btn('重新开局','reset'+s.mode)+btn('主菜单','menu'),quiet)
  }
  function rules(fromPause){
    show(fromPause?'help':'rules','小满的种植手册',`
      <h3>① 选种子，点空地</h3>
      <p>先看今日三单。种子免费，袋子上的数字是需要浇水的回合数。每一天有六回合，不操作就不会走时。</p>
      <h3>② 把不同作物种在一起</h3>
      <p>基础收成 1 份。成熟那一刻，上下左右有异种作物 +1，应季 +1，周围八格有蜜蜂屋 +1。长局里，金星标记的星光田再 +1。每项最多一次，同时成熟也能互相增产。地块上 × 数字是预计收成。</p>
      <h3>③ 蓝水滴才会生长</h3>
      <p>月井浇上下左右，喷淋塔浇周围八格。小满另浇两格，优先离成熟最近的，同等时从上到下、从左到右。缺水只会停长。选择设备时可预览范围。</p>
      <h3>④ 收获、交单、再种一轮</h3>
      <p>点成熟作物单收，或一键全收。点「收并补种」会收获全部成熟作物，在原地重种同种作物。交单赚月币，每币计 10 分。点虚线地扩建，铲子可移除作物或半价回收设备。每天最后一轮自动收获，打烊自动交单，余货每份换 1 月币和 3 分。全交可提前打烊，每省一轮加 25 分。</p>
      <h3>两种旅程</h3>
      <p>一日速递要完成三单。四季经营每三天考核一次，首季需累计六单，之后每两季多一单，上限八单。未熟作物、月币、土地与设备跨天保留，订单每天更换。达标可一直经营，未达标可从自动保存的季初重试。</p>
      <p>长局可用月光肥，花 5 月币让一株作物立即生长一回合，每株限一次。点田可单株施肥，点品种则按标价批量施肥。</p>
      <h3>四季经营 · 小满代班</h3>
      <p>第一天自己布置，之后半透明种子会按订单自动换种。点「按图播种」只播种，点「小满代班」可连着生长、收获、补种、交单，打烊前能撤销。点月港查看委托、升级建筑、选代班方式。第一季后，普通日做满六轮可选「打烊到明天」跳过账单。</p>
      <p>键盘用 1–4 选种，方向键在田里移动，回车操作，R 全收，空格生长，P 按图播种，F 代班，Z 撤销，Esc 暂停。打烊后不能撤销。</p>`,btn('知道了','back','sun'))
    window.ArcadeSolo?.guide?.('#heading');
  }
  function confirmNew(mode) {
    show('confirm','重新开局？',`<p>将替换「${modes[mode]}」当前进度，保留邮册、最高分和另一模式的存档。${mode==='farm'?'新温室需重新建设月港。':''}</p>`,btn('取消','back')+btn('重新开局','new'+mode,'sun'))
  }
  function landscape(){
    const buildings=s.port?.levels.map((lv,i)=>lv?
      `<g transform="translate(${[55,357,636,915][i]} ${[53,39,55,50][i]})">
        <use href="harbor.svg#house${i}"/>
        ${lv>=2?'<use href="harbor.svg#lamps"/>':''}
        ${lv===3?'<use href="harbor.svg#sparkles"/>':''}
      </g>`:'').join('')||''
    return `<svg class="panorama" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <use href="harbor.svg#season${E.season(s)}"/>${buildings}<use href="harbor.svg#shore"/>
      ${s.port?.festival?'<use href="harbor.svg#festival"/>':''}
    </svg>`
  }
  function routes(){
    const p=s.port, current=P.routes[p.route-1]
    return `<p>第二年起，每季首日开工前可选一次。出航会增加本季三天的订单量，向上取整。交齐九单才能获得额外分数、解锁下一条航线。</p>
      <div class="sailing"><b>${current?current.name+'航行中 · 已交 '+s.count+'/9 单':E.canExpress(s)?'今天可以出航':'下次出航 · 第 '+Math.max(13,s.day+3-(s.day-1)%3)+' 天'}</b>
        <span>已凯旋 ${p.voyages} 次</span></div>
      ${P.routes.map((r,i)=>{
        const locked=i>p.record
        return `<div class="route">
          <strong>${r.name} ${i<p.record?'✓':''}</strong><span>需求 +${r.extra}%</span><b>+${r.bonus} 分</b>
          ${btn(locked?'未解锁':p.route===i+1?'航行中':'出航 '+coin(r.cost),'voyage'+i,'go',
            disabled(!E.canExpress(s)||locked||s.coins<r.cost))}</div>`
      }).join('')}
      <p>不出航也能正常经营。出航后仍须交够本季 ${E.quota(s)} 单，否则本局结束。在温室点「撤销」可退回刚选的航线。</p>`
  }
  // Show both confirmed progress and the result of finishing with the
  // current plan. Early-close credit is awarded at settlement, not harvest.
  function plannedGoals(future){
    const projected=future||s
    const after=P.goals(projected)
    return P.goals(s).map((g,i)=>{
      const bonus=g.id===4&&projected.phase==='play'&&E.completed(projected)===3?6-projected.tick:0
      return {...g,expected:after[i].have+bonus}
    })
  }
  function jobs(){
    return `<div class="quests">${plannedGoals(E.preview(s)).map(({id,have,need,tier,expected})=>{
      const letter=P.letters[id]
      return `<div class="quest">
        <div class="sender">${portrait(id)}<span><small>${letter.place} · ${letter.name}</small><strong>${letter.title}</strong></span>${stars(tier)}</div>
        <div class="need"><b>${letter.goal}</b><b>${have}/${need} ${letter.unit}</b></div>
        ${meter(need,have,expected)}
        ${expected>have&&have<need?`<small class="forecast">按当前计划打烊可到 ${expected} ${letter.unit}${expected>=need?' · 达标':''}</small>`:''}
        <small>${letter.note}</small>
        ${id===5?`<div class="pantry">${s.port.picked.map((n,j)=>art('s'+j)+n).join(' ')}</div>`:''}
      </div>`
    }).join('')}</div>
      <p>本季交够 ${E.quota(s)} 单后，达成的委托会在季末自动回信。每位朋友有三封信，按星级奖励 100 / 200 / 300 分。三星后仍可赚分。</p>
    ${E.canExpress(s)?btn('季初可选 · 去看远航订单 ›','tabroutes','go'):''}`
  }
  function buildings(){
    const n=P.stars(s.port)
    return `<p>本局邮星只解锁图纸，建设只花月币。升级可用撤销退回。</p>
    <div class="buildings">${P.projects.map(({name,effect},id)=>{
      const lv=s.port.levels[id], cost=P.costs[lv], gate=P.gates[lv]
      const label=lv===3?'已建成':n<gate?'需 '+gate+' ★':(lv?'升级 ':'建造 ')+coin(cost)
      return `<div class="project">
        ${harborArt('house'+id,'0 0 220 200')}
        <div><strong>${name}　${'◆'.repeat(lv)}${'◇'.repeat(3-lv)}</strong>
        <small>${lv===3?'当前':'下一级'} · ${effect(Math.min(3,lv+1))}</small></div>
        ${btn(label,'build'+id,'go',disabled(lv===3||n<gate||s.coins<cost||s.tick===6||s.phase!=='play'))}
      </div>`
    }).join('')}</div>
    <p>${s.tick===6?'今天已收工，明天可继续建设。':'打烊时先交订单，再保鲜，最后用余货做果酱。果酱加分不影响卖价。'}</p>`
  }
  function letterGrid(){
    return `<div class="letter-grid">${P.letters.map((l,id)=>{
      const n=album[id]
      return btn(portrait(id)+`<strong>${l.place}</strong>${stars(n)}<small>${n?'读信 ›':'查看心愿'}</small>`,'letter'+id,'postcard'+(n?'':' locked'))
    }).join('')}</div><p>每位朋友每年来访一次。所有来信跨局保留。单年最高 ${yearBest} 分。</p>
    ${festival?btn('★ 月港灯会 · 读小满的信','festival','go'):
      '<p>一局内集齐 24 颗邮星、建满四座建筑、完成彗星远航，季末即可举办月港灯会。</p>'}`
  }
  function readLetter(id){
    const l=P.letters[id], n=album[id]
    show('letter',l.title,`<div class="letter-sheet">
      <div class="sender">${portrait(id)}<div><b>${l.place} · ${l.name}</b>${stars(n)}</div></div>
      ${n?l.reply.slice(0,n).map((text,i)=>`<p><b>${'★'.repeat(i+1)}</b> ${text}</p>`).join(''):'<p>还没收到回信。等这位朋友来访时，试试完成下面的心愿。</p>'}
      <small>${l.goal} · ${l.targets.join(' / ')} ${l.unit}　${l.note}</small></div>`,
      btn('返回邮册','album','sun')+btn('关闭','back'))
  }
  function readFestival(){
    show('letter','小满的信',`<div class="port-scene celebration">${harborArt('festival','0 0 1200 260')}</div>
      <p>刚来月面的时候，这里只有一口井，和几块还没翻过的地。</p>
      <p>今天我站在水塔上数灯，数到了风车、车站、灯塔，还有八艘回港的小船。大家带着你种过的东西，一起来看你啦。</p>
      <p>明早的田交给我吧。今晚我们去逛灯会。</p>`,
      btn('返回邮册','album','sun')+btn('关闭','back'))
  }
  function staff(){
    const p=s.port
    return `<div class="pace"><div><strong>小满的代班方式</strong>
      <small>${p.early?'齐单就停，给你留出提前打烊的机会。':'做到第六回合，多收余货换月币。'}</small></div>
      ${btn(p.early?'切换到做满六轮':'切换到齐单即停','pace','go',disabled(s.tick===6||s.phase!=='play'))}</div>
      <h3>只需布置一次</h3>
      <p>小满按生长时长记住三种订单作物的位置，明天照着快、中、慢三档换种。同样快的按种子袋顺序排。种下订单外的种子，下次也会换成订单外的品种。</p>
      <p>淡色图案是记下的计划，点「按图播种」铺好空地。想微调，用种子点空地或还没长过的幼苗。铲子可擦掉空地上的计划。</p>
      <h3>交给小满</h3>
      <p>订单下方会预估代班能交多少。小满会先按图播种，能在今天再熟一次就收了补种，否则留着帮邻居增产。她不花钱、不拆设备，最后自动收获交单，等你打烊。</p>
      <p>月井浇四邻，喷淋塔浇八邻，小满另浇 ${2+p.levels[0]} 格。星光田每天移动，站在星光里成熟的作物多收一份。</p>`
  }
  function harbor(tab='jobs'){
    portTab=tab
    const inside=!!s?.port
    const tabs={jobs:'委托',buildings:'建设',album:'邮册',staff:'代班',routes:'远航'}
    const title=inside?`月港 <small>第 ${P.year(s)} 年 · ${E.crops[E.season(s)].season}　★ ${P.stars(s.port)}/24　${coin(s.coins)}</small>`:
      `月港邮册 <small>已收 ${album.reduce((n,v)=>n+v,0)} / 24 封</small>`
    const nav=inside?`<div class="port-scene">${landscape()}</div>
      <div class="tabs">${Object.entries(tabs).map(([id,label])=>btn(label,'tab'+id,'',`aria-pressed="${id===tab}"`)).join('')}</div>`:''
    show('harbor',title,nav+({jobs,buildings,album:letterGrid,staff,routes})[tab](),
      btn(inside?(s.phase==='play'?'返回温室':'返回结算'):'回主菜单','back','sun'))
  }
  function report(){
    const short=s.mode==='day', lost=s.phase==='loss', end=finished(s)
    const retry=retryable(s)
    const mail=s.phase==='season'?(s.bill.mail||[]).filter(m=>m.have>=m.need):[]
    const incoming=mail.map(m=>{
      const l=P.letters[m.id],n=s.port.stars[m.id]
      if(m.tier===3) return `<p>${l.name}的三星委托完成　+300 分</p>`
      return `<div class="received">${portrait(m.id)}<span><b>${l.name}的回信　${stars(n)}　+${n*100} 分</b><small>${l.reply[n-1]}</small></span></div>`
    }).join('')
    const title=lost?(short?'还有订单没送到':'本季未达标'):short?'星际速递完成！':
      s.phase==='night'?'月车已发出':s.day%12===0?'四季大丰收！':'本季达标！'
    show('report',title,`<div class="trophy">${art(lost?'sprout':'s'+E.season(s))}</div>
      <p>${date(s)}　·　今日交单 ${E.completed(s)}/3${short?'':`　·　本季 ${s.count}/${E.quota(s)} 单`}</p>
      <p>余货售出 ${coin(s.bill.sales)}　提前打烊 +${s.bill.bonus} 分</p>
      ${s.port&&(s.bill.jam||s.bill.kept)?`<p>果酱 +${s.bill.jam} 分　保鲜 ${s.bill.kept} 份</p>`:''}
      ${s.port&&s.bill.voyage?`<h3>${P.routes[s.port.route-1].name}远航凯旋！+${s.bill.voyage} 分</h3>`:''}
      ${incoming}
      ${s.port&&s.bill.festival?'<h3>月港灯会开幕了！小满的信已放进邮册。</h3>':''}
      ${s.port&&s.bill.yearScore!==undefined?`<p>第 ${P.year(s)} 年获得 ${s.bill.yearScore} 分　·　单年最佳 ${yearBest} 分</p>`:''}
      <h3>总分 ${s.points}　·　本机最高 ${best[s.mode]}</h3>
      <p>${retry?`可回到第 ${checkpoint.day} 天早晨。保留前几季的温室和月港，本季的收支与进度一起重置。`:lost?'试试让不同作物紧挨着，先种生长最慢的。':short?'今晚，所有星星都能吃饱啦。':
        s.phase==='night'?(s.day===1?'小满记住了布局。明天点「小满代班」，就能按新订单播种、收获、交单。':'未熟作物会留在温室里，明天继续生长。'):
        (s.day===12?'环月远航已开放，明早可到月港接单。':'下一季轮到'+E.crops[(E.season(s)+1)%4].name+'丰收。')}</p>`,
      (retry?btn('重试本季','retry','sun')+btn('从头开局','resetfarm'):
        end?btn('再来一局','new'+s.mode,'sun'):btn(s.phase==='night'?'迎接明天':'进入下一季','next','sun'))+
      (s.port&&s.bill.festival?btn('读小满的信','festival'):'')+btn('主菜单','menu'))
  }
  function toolsPanel(){
    const fav=E.season(s)
    const option=(id,icon,name,detail,price='')=>btn(
      `${art(icon)}<span><strong>${name}</strong><small>${detail}</small></span>${price}`,
      'tool'+id,'option',`aria-pressed="${tool===id}" ${disabled(s.tick===6)}`)
    const feeding=tool==='feed'&&s.tick<6
    return `<aside class="tools paper">
      <h2>${feeding?'批量施肥 <small>每株 5 币</small>':'种子袋 <small>免费</small>'}</h2>
      ${E.crops.map((c,id)=>{
        if(!feeding) return option(id,'s'+id,c.name,c.time+' 回合',id===fav?'<em>应季 +1</em>':'')
        const count=E.feedTargets(s,id).length,cost=count*E.tools.feed.cost
        return btn(art('s'+id)+`<span><strong>${c.name}</strong><small>${count?'施肥 × '+count:'无可施肥'}</small></span>`+
          (count?coin(cost):''),'batch'+id,'option batch',disabled(!count||cost>s.coins))
      }).join('')}
      <h2>工坊 <small>点空地放置</small></h2>
      ${option('pump','pump','喷淋塔','八格浇水',coin(7))}
      ${option('hive','hive','蜜蜂屋','八格产量 +1',coin(9))}
      ${option('clear','clear','小铲子','拆除设备返半价')}
    </aside>`
  }
  function portLink(future){
    const goals=plannedGoals(future)
    const ready=s.tick<6&&s.port.levels.some(lv=>lv<3&&P.stars(s.port)>=P.gates[lv]&&s.coins>=P.costs[lv])
    return btn(`<span class="port-title">${harborArt('mail')}月港 <small>${ready?'可建设':E.canExpress(s)?'可远航':'本季委托'} ›</small></span>
      <span class="goals">${goals.map(({id,have,need,expected})=>
        `<span class="goal ${have>=need?'met':''}">${portrait(id)}<span>${P.letters[id].goal}</span>
        <b>${have>=need?'✓ ':''}${have}${expected>have&&have<need?`<i>→${expected}</i>`:''}/${need}</b></span>`).join('')}</span>`,'tabjobs','port-link')
  }
  function meter(need,have,estimate){
    return `<div class="meter" aria-hidden="true">
      ${estimate>have?`<progress class="estimate" max="${need}" value="${Math.min(estimate,need)}"></progress>`:''}
      <progress max="${need}" value="${Math.min(have,need)}"></progress>
    </div>`
  }
  function ordersPanel(future){
    return `<aside class="orders paper">
      <h2>今日订单 <small>${s.port?.route?'远航 · ':''}${E.completed(s)} / 3</small></h2>
      <div class="tickets">${s.orders.map((o,j)=>{
        const have=s.stock[o.id], enough=have>=o.need
        const total=future?future.stock[o.id]+(future.orders[j].done?o.need:0):0
        const estimate=future&&!o.done&&!enough
        return `<section class="ticket ${o.done?'done':''}">
          <div>${art('s'+o.id)}<strong>${E.crops[o.id].name}</strong>${coin(o.reward)}</div>
          ${meter(o.need,o.done?o.need:have,estimate?total:0)}
          <div><b>${o.done?'已送达':have+' / '+o.need}</b>${btn(o.done?'✓':'交单','give'+o.id,'send',`aria-label="交付${E.crops[o.id].name}" ${disabled(!enough||o.done)}`)}</div>
          ${s.port?`<small class="outlook ${estimate&&total<o.need?'shortfall':''}">${estimate?(total>=o.need?'代班可交 · 余 '+(total-o.need):'代班还差 '+(o.need-total)):(o.done?'已发车':enough?'库存已备齐':s.tick===6?'差 '+(o.need-have)+' 份':'等待播种')}</small>`:''}
        </section>`
      }).join('')}</div>
      ${s.port?'':'<h2>仓库 <small>余货打烊自动卖</small></h2>'}
      <div class="stock">${s.port?'<b>库存</b>':''}${s.stock.map((n,id)=>`<span title="${E.crops[id].name}">${art('s'+id)}${n}</span>`).join('')}</div>
      ${s.port?portLink(future):''}
    </aside>`
  }
  function tile(c,i,f,ghost,light){
    let cls='tile ',inner='', label=''
    if(!c){
      const open=E.near(i).some(j=>s.grid[j])
      cls+='future'
      label=open?'扩建，消耗 4 月币':'需先扩建相邻地块'
      inner=open?'+ '+coin(4):'·'
      if(!open) cls+=' far'
    } else if(c.kind==='bed'){
      cls+='bed'
      label=ghost===null?'空地':'计划种'+E.crops[ghost].name+'，可换种或用铲子擦去计划'
      inner=harborArt('soil','0 0 140 100','soil')+(ghost!==null?art('s'+ghost,'0 0 100 100','ghost'):'')
      const result=E.trySeed(s,i,tool)
      if(result){
        label+=' · 试种'+E.crops[tool].name+'，'+(result.water?'本轮有水':'本轮缺水')+'，预计 '+result.yield+' 份'
        inner+=`<span class="sample" aria-hidden="true">${art('s'+tool)}
          <b class="water">${result.water?art('drop'):'缺水'}</b><b class="yield">×${result.yield}</b></span>`
      }
    } else if(f){
      const crop=E.crops[c.id], fruit=!!c.fruit
      cls+=fruit?'ripe':f.water?'wet':'dry'
      label=crop.name+(fruit?'，成熟，可收获 '+c.fruit+' 份':
        `，${f.water==='pipe'?'自动浇水':f.water?'小满浇水':'缺水'}，还需 ${f.left} 回合，预计 ${f.yield} 份`+
        (f.mix?'，混种 +1':'')+(f.bee?'，蜜蜂 +1':'')+(f.fav?'，应季 +1':'')+(f.light?'，星光 +1':'')+(c.fed?'，已施肥':''))
      inner=harborArt('soil','0 0 140 100','soil')+
        (fruit?harborArt('glow','0 0 100 100','glow'):'')+
        art('s'+c.id,'0 0 100 100','plant age'+(fruit?'full':c.age))+
        `<b class="water">${fruit?'✓':f.water?art('drop'):'缺水'}</b><b class="yield">×${f.yield}</b>
        <span class="time">${fruit?'收获':Array.from({length:crop.time},(_,k)=>`<i class="${k<c.age?'filled':''}"></i>`).join('')}</span>`
    } else {
      cls+=c.kind
      label=c.kind==='well'?'月井 · 浇灌上下左右':c.kind==='pump'?'喷淋塔 · 浇灌周围八格':'蜜蜂屋 · 周围八格增产'
      inner=art(c.kind,'0 0 100 100','device')+`<b class="object">${label.split(' ')[0]}</b>`
    }
    if(light&&(!c||c.kind==='bed'||f)){
      cls+=' starlit'
      inner+=harborArt('star','0 0 100 100','star')
      if(!f) label+=' · 星光田，成熟时多收一份'
    }
    return btn(inner,'cell'+i,cls,`title="${label}" aria-label="第${Math.floor(i/5)+1}行第${i%5+1}列，${label}" ${disabled(s.tick===6)}`)
  }
  function tip(plan,ghosts){
    if(s.tick===6) return '最后一轮已收获。打烊会自动交单和卖出余货。'
    if(tool==='clear') return s.port?'铲除作物、擦掉淡色计划，或半价回收设备。':'点作物铲除，或点设备回收一半费用（向下取整）。'
    if(tool==='feed') return '点田施肥一株，点种子袋批量施肥。再点月光肥退出。'
    if(E.tools[tool]) return '选一块空地放置'+E.tools[tool].name+'。覆盖周围八格，同类不叠加。'
    if(plan.some(f=>f?.left===0)) return '金色地块成熟啦！收获后可以接着播种。'
    if(plan.some(f=>f&&!f.water)) return '缺水会停长。月井浇四邻，小满另浇 '+(2+(s.port?.levels[0]||0))+' 格。'
    if(s.orders.some(o=>!o.done&&s.stock[o.id]>=o.need)) return '订单备齐啦，交单就能收到月币。'
    if(ghosts&&s.tick===0) return s.day===2?'淡色是新计划。可以换种，也可以让我代班！':
      E.canExpress(s)?'想挑战远航？开工前去月港看看。':'已按新订单排好种子。星光田今天换位置了！'
    if(!plan.some(Boolean)) return s.port?'点空地播种，金星田多收一份。记得混种！':'选种子点空地。先种长得慢的，混种能增产！'
    if(!plan.some(f=>f?.mix)) return '把不同作物上下左右挨着种，成熟多收一份。'
    if(E.crops[tool].time>6-s.tick) return s.mode==='day'?'这种作物今天来不及成熟了。':'这种作物要留到明天收获了。'
    return '水滴表示本轮会生长，右上角是预计收成。'
  }
  function animateChange(before,action){
    let oldPlan
    s.grid.forEach((cell,i)=>{
      const old=before.grid[i]
      if(action==='shift'&&old?.kind!=='crop'&&before.plan[i]===null) return
      if(action==='shift'){
        const tile=view.querySelector(`[data-do="cell${i}"]`)
        tile.classList.add('swept')
        return
      }
      if(!cell||JSON.stringify(old)===JSON.stringify(cell)) return
      const tile=view.querySelector(`[data-do="cell${i}"]`)
      tile.classList.add('bounce')
      if(old?.fruit||cell.kind==='bed'&&old?.kind==='crop'&&s.tick===6){
        const amount=old.fruit||(oldPlan??=E.forecast(before))[i].yield
        const sign=document.createElement('span')
        sign.className='float'
        sign.textContent='+'+amount
        tile.appendChild(sign)
      }
    })
    if(action==='shift'){
      const totals=s.stock.map((n,i)=>n-before.stock[i])
      s.orders.forEach((o,j)=>{if(o.done&&!before.orders[j].done) totals[o.id]+=o.need})
      $('hint').innerHTML=`<span class="haul">代班收成 ${totals.map((n,i)=>n>0?art('s'+i)+'+'+n:'').join(' ')||'已交单'}</span>`+
        `已交 ${E.completed(s)}/3 单 · ${s.tick<6?'可提前打烊':'可撤销调整'}`
    }
  }
  function paint(focus){
    const plan=E.forecast(s), ripe=s.grid.filter(c=>c?.fruit).length
    const final=s.tick===6, future=E.preview(s), lights=P.lights(s)
    const ghosts=final?Array(E.N).fill(null):E.blueprint(s)
    const remembered=ghosts.filter(id=>id!==null).length
    const season=E.season(s)
    app.className='season'+season
    view.innerHTML=`<div class="horizon" aria-hidden="true">${harborArt('edge'+season,'0 0 300 720','edge')}${harborArt('edge'+season,'0 0 300 720','edge mirror')}</div>
    <section class="game ${s.port?'campaign':''}">
      <div class="bar">
        <strong>${art('s'+E.season(s))}${date(s)}</strong>
        <span>${s.port?`<i>第 ${P.year(s)} 年 · </i>${s.port.route?'远航':'本季'} ${(s.day-1)%3+1}/3 天　已交 ${s.count}/${E.quota(s)} 单`:'一日速递 · 完成三单'}</span>
        <b>${s.port?btn('★ '+P.stars(s.port),'tabbuildings','score-stars','title="邮星 · 月港建设"'):''}${coin(s.coins)} <span>${s.points} 分</span></b>
      </div>
      ${toolsPanel()}
      <section class="glass">
        <div class="sky">${landscape()}<div class="drift" aria-hidden="true"><i></i><i></i><i></i><i></i></div>${art('bunny','274 0 630 651','rabbit')}
          <div id="hint" role="status">${message||tip(plan,remembered)}</div>
        </div>
        <div class="garden" aria-label="温室地块">${s.grid.map((c,i)=>tile(c,i,plan[i],ghosts[i],lights.has(i))).join('')}</div>
        <div class="controls">
          <div class="line">
            ${btn('↶ 撤销','undo','',disabled(!history.length))}
            ${btn('全收'+(ripe?' ×'+ripe:''),'gather',ripe?'ready':'',disabled(!ripe))}
            ${ripe?btn('收并补种','repeat','again'):s.port&&!final?btn('按图播种','fill','again',disabled(!remembered)):''}
            ${s.mode==='farm'?btn(tool==='feed'&&!final?'退出施肥':'月光肥 '+coin(5),'toolfeed','feed',`aria-pressed="${tool==='feed'&&!final}" ${disabled(final)}`):ripe?'':`<span class="legend">${art('drop')}月井四邻 + 手浇 2</span>`}
          </div>
          <div class="line">
            <div class="clock"><span>${s.port?'今日':'今日进度'}　${s.tick} / 6</span><div>${Array.from({length:6},(_,k)=>`<i class="${k<s.tick?'filled':''}"></i>`).join('')}</div></div>
            ${!final&&E.completed(s)===3?btn('提前打烊','end'):''}
            ${s.port&&!final&&E.completed(s)<3?btn('小满代班'+(future?' · '+E.completed(future)+'单':''),'shift','shift',disabled(!future)):''}
            ${final&&s.port&&s.day>3&&s.day%3!==0?
              btn('看日结','end')+btn('打烊到明天　›','overnight','sun'):
              btn(final?'打烊结算　›':s.port?'生长　›':'生长一回合　›',final?'end':'turn','sun')}
          </div>
        </div>
      </section>
      ${ordersPanel(future)}
    </section>`
    if(focus) view.querySelector(`[data-do="${focus}"]`)?.focus({preventScroll:true})
  }
  function overnight(){
    if(!s.port||s.day<=3||s.tick!==6||s.day%3===0) return
    const balance=s.coins
    if(E.act(s,'end')) return
    active(false)
    const sold=E.completed(s), income=s.coins-balance
    if(E.act(s,'next')){persist();report();return}
    history=[]
    tool=s.orders[0].id
    message=`昨日交 ${sold}/3 单，打烊收入 ${income} 月币。今日计划已排好。`
    persist()
    paint()
    chime([523,659,784])
    active(true)
  }
  function execute(action,index,focus){
    const before=copy(s)
    const error=E.act(s,action,index)
    if(error){
      $('hint').textContent=error
      chime([220])
      return
    }
    if(action==='next'||action==='end') {
      history=[]
      tool=s.orders[0].id
    } else {
      history.push(before)
      if(action==='shift') write('farm.shift',before)
      if(history.length>100) history.shift()
    }
    const gain=s.picked-before.picked
    message=gain?`收获了 ${gain} 份！`+(s.tick===6?'打烊自动交单和卖出余货。':'看看今天还差哪些订单。'):''
    if(action==='repeat') message=`收获了 ${gain} 份，已原地补种。`
    if(action==='shift') message=`小满收获 ${gain} 份，已交 ${E.completed(s)}/3 单。可撤销调整。`
    if(action==='fill') message='按今日订单播种啦！未生长的幼苗可直接换种。'
    if(action==='express') message='远航已启程！本季全交九单有额外奖励。'
    if(action==='upgrade') message=P.projects[index].name+'建好了！'+P.projects[index].effect(s.port.levels[index])+'。'
    if(action==='deliver') message=E.completed(s)===3?'三单齐了，可以提前打烊赚奖励！':`订单已送达，收到 ${s.coins-before.coins} 月币。`
    if(action==='turn'&&!gain&&s.tick!==6&&s.grid.some(c=>c?.fruit)) message='成熟啦！点金色地块收获，或一键全收。'
    if(action==='feed') message=s.grid[index].fruit?'施肥后成熟了，点金色地块收获。':'长大一截！这株已施过肥。'
    if(action==='batch') message=`已给 ${E.feedTargets(before,index).length} 株${E.crops[index].name}施肥。点「退出施肥」返回。`
    if(action==='pump'||action==='hive') tool=s.orders[0].id
    if(action==='next'){rememberSeason();active(true)}
    chime(action==='end'?(s.phase==='loss'?[440,392,330]:[523,659,784,1047]):
      gain||action==='deliver'?[659,784,988]:action==='turn'?[392,523]:[587])
    persist()
    paint(focus)
    if(s.phase==='play'&&action!=='next') animateChange(before,action)
    if(s.phase!=='play') report()
  }
  function run(cmd,keyboard=false){
    const focus=keyboard?cmd:null
    if(cmd==='sound'){
      sound=!sound
      write('sound',sound)
      preferences()
      chime()
    } else if(cmd==='rules'||cmd==='help') rules(cmd==='help')
    else if(cmd==='pause') pause()
    else if(cmd==='album') harbor('album')
    else if(cmd==='festival'&&festival) readFestival()
    else if(cmd.startsWith('letter')) readLetter(+cmd.slice(6))
    else if(cmd.startsWith('tab')&&s?.port) harbor(cmd.slice(3))
    else if(popup==='harbor'&&s?.port&&cmd.startsWith('build')){
      execute('upgrade',+cmd.slice(5))
      harbor(portTab)
    }
    else if(popup==='harbor'&&s?.port&&cmd==='pace'){
      execute('pace')
      harbor(portTab)
    }
    else if(popup==='harbor'&&s?.port&&cmd.startsWith('voyage')){
      resume()
      execute('express',+cmd.slice(6))
    }
    else if(cmd==='back'){
      if(popup==='help') {close();pause()}
      else resume()
    } else if(cmd==='menu'){close();menu()}
    else if(cmd.startsWith('reset')) confirmNew(cmd.slice(5))
    else if(cmd.startsWith('new')){close();enter(E.start(cmd.slice(3)),true);chime([523,784])}
    else if(cmd==='retry'&&retryable(s)){close();enter(checkpoint);chime([392,523,659])}
    else if(cmd.startsWith('load')) enter(saves[cmd.slice(4)])
    else if(cmd==='next'){close();execute('next')}
    else if(cmd==='acceptloss'&&popup==='loss'){close();execute('end')}
    else if(s?.phase==='play'&&!dialog.open){
      message=''
      if(cmd==='undo'){
        if(!history.length) return
        s=history.pop()
        persist()
        paint(focus)
        chime([440,330])
      } else if(cmd==='overnight') overnight()
      else if(cmd.startsWith('batch')){
        execute('batch',+cmd.slice(5),focus)
      } else if(cmd.startsWith('tool')){
        const id=cmd.slice(4)
        tool=id==='feed'&&tool==='feed'?s.orders[0].id:Number.isInteger(+id)?+id:id
        chime([440])
        paint(focus)
      } else if(cmd.startsWith('cell')){
        const i=+cmd.slice(4), c=s.grid[i]
        const replace=s.port&&Number.isInteger(tool)&&c?.kind==='crop'&&c.age===0&&c.id!==tool
        if(c?.kind==='well'||(!replace&&tool!=='clear'&&tool!=='feed'&&c&&c.kind!=='bed'&&!c.fruit)){
          $('hint').textContent=view.querySelector(`[data-do="${cmd}"]`).title
          return
        }
        if(!c&&(tool==='feed'||tool==='clear')){
          $('hint').textContent='切回种子袋，点虚线地块扩建。'
          return
        }
        execute(!c?'open':c.fruit?'pick':tool,i,focus)
      } else if(cmd.startsWith('give')) execute('deliver',+cmd.slice(4),focus)
      else if(cmd==='turn'&&!s.grid.some(c=>c?.kind==='crop'&&!c.fruit)){
        show('skip','空过一回合？','<p>没有正在生长的作物。可以先收获或播种。</p>',btn('回到温室','back')+btn('仍然推进','skip','sun'))
      } else if(cmd==='end'&&s.port&&s.day%3===0&&history.length&&
                s.count+s.orders.filter(o=>!o.done&&s.stock[o.id]>=o.need).length<E.quota(s)){
        show('loss','这季还差几单',`<p>打烊后本局会结束。可以先返回温室，撤销代班或刚才的操作，试试换种或施肥。</p>`,
          btn('回去调整','back','sun')+btn('结束本局','acceptloss'))
      } else execute(cmd,undefined,focus)
    } else if(cmd==='skip'){resume();execute('turn')}
  }
  app.addEventListener('click',event=>{
    const button=event.target.closest('button[data-do]')
    if(button&&!button.disabled) run(button.dataset.do,event.detail===0)
  })
  function range(target){
    if(!s||s.phase!=='play'||s.tick===6) return
    const tile=target?.closest('.tile')
    const cells=view.querySelectorAll('.tile')
    const index=tile?+tile.dataset.do.slice(4):-1
    const kind=s.grid[index]?.kind
    const area=kind==='well'?E.near(index):
      kind==='pump'||kind==='hive'||(kind==='bed'&&(tool==='pump'||tool==='hive'))?E.near(index,true):[]
    const partners=kind==='bed'&&Number.isInteger(tool)?E.near(index).filter(j=>
      s.grid[j]?.kind==='crop'&&s.grid[j].id!==tool):[]
    cells.forEach((cell,i)=>{
      cell.classList.toggle('range',area.includes(i))
      cell.classList.toggle('partner',partners.includes(i))
    })
  }
  view.addEventListener('pointerover',e=>range(e.target))
  view.addEventListener('pointerleave',()=>range())
  view.addEventListener('focusin',e=>range(e.target))
  view.addEventListener('focusout',()=>range())
  dialog.addEventListener('cancel',e=>{
    e.preventDefault()
    if(popup!=='report') run('back')
  })
  window.addEventListener('keydown',e=>{
    if(!s||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||
      (e.target!==document.body&&!app.contains(e.target))||
      e.target.closest('input,textarea,select,[contenteditable]')) return
    if(dialog.open){
      if(e.key==='Escape'&&app.classList.contains('sleep')) resume()
      return
    }
    const cmd=e.target.closest('button')?.dataset.do
    if(cmd?.startsWith('cell')&&e.key.startsWith('Arrow')){
      const i=+cmd.slice(4)
      const j=i+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5}[e.key])
      e.preventDefault()
      if(E.near(i).includes(j)) view.querySelector(`[data-do="cell${j}"]`).focus()
      return
    }
    if(e.key===' '&&e.target.closest('button:not(.tile),a')) return
    const action=({escape:'pause',' ':'turn',r:'gather',z:'undo',p:'fill',f:'shift',1:'tool0',2:'tool1',3:'tool2',4:'tool3'})[e.key.toLowerCase()]
    if(typeof action==='string'&&!e.repeat){
      e.preventDefault()
      if(action==='turn'&&s.tick===6) return
      if(action.startsWith('tool')&&s.tick===6) return
      if((action==='fill'||action==='shift')&&(!s.port||s.tick===6)) return
      run(action)
      if(action.startsWith('tool')) view.querySelector('.tile.bed')?.focus({preventScroll:true})
    }
  })
  window.addEventListener('blur',()=>pause(true))
  window.addEventListener('arcade-pause',()=>pause(true))
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})
  menu()
})()
