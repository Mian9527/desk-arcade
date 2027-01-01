'use strict';
(()=>{
const $=id=>document.getElementById(id),network=!!$('field'),root=network?document.createElement('div'):$('play'),dlg=$('guide')
const P=[0,1,2,3],C=['朱雀','沧海','青松','紫辰'],col=['#cf4936','#217bb0','#25805d','#8655a8'],N=['石岚','栖霞','松岭','东港','河西','云都','金谷','风车','南湾','陶溪','榆城','白帆'],xy=[[97,95],[344,68],[603,111],[847,74],[141,243],[367,224],[558,274],[801,219],[80,405],[298,370],[595,419],[852,385]],E=Rail.E
let game=null,s,people=1,draft={},company,focusOrder=null,nextOrders=false,notice='',gate=false
const logo='<svg class="seal" viewBox="0 0 64 44"><path d="M2 8h60M6 14h52M11 20h42M14 26h36"/><circle fill="#103039" cx="32" cy="21" r="18"/><path d="M24 24V11h16v13zm0-7h16m-14 8-5 7h22l-5-7m-10-4h2m4 0h2"/></svg>'
const btn=(text,cmd,cls='',more='')=>'<button class="'+cls+'" data-do="'+cmd+'" '+more+'>'+text+'</button>',dot=c=>'<i class="dot" style="--c:'+col[c]+'"></i>'+C[c],fmt=v=>Number(v.toFixed(1)),player=i=>game.people===1&&i===0?'你':i<game.people?'玩家'+(i+1):['','林工','陆总','唐董'][i],route=k=>N[k/12|0]+' → '+N[k%12],line=e=>E[e].map(a=>N[a]).join(' — '),sum=a=>a.reduce((x,y)=>x+y,0)
let audio,sound=true,review=-1,archive=[],db
function tick(){
 if(!sound||!window.AudioContext)return
 audio??=new AudioContext()
 const a=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 a.frequency.value=410;g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.0001,t+.06)
 a.connect(g).connect(audio.destination);a.start();a.stop(t+.07)
}
function popup(title,body){
 if(title==='铁路合伙人 · 玩法'){
  dlg.innerHTML='<h2 id="heading">'+title+'</h2>'+body+'<button class="close" data-do="close">知道了</button>'
  dlg.showModal();dlg.scrollTop=0
 }else{
  const detail=$('detail')
  detail.innerHTML='<h2 id="detail-heading" class="railrow between">'+title+btn('关闭','close','','autofocus')+'</h2>'+body
  detail.showModal();detail.scrollTop=0
 }
}
function unavailable(){
 notice='本机存档不可用，当前进度可能无法保存。'
 if(root.hidden)menu()
 else if(!gate)draw()
}
function save(){
 if(!db){notice="无法存档，请在本页完成本局。";return}
 try{
  const tx=db.transaction('games','readwrite')
  game.updated=Date.now()
  tx.objectStore('games').put(game)
  tx.onabort=unavailable
  archive=[game,...archive.filter(x=>x.id!==game.id)]
 }catch{unavailable()}
}
function init(){
 try{
  const req=indexedDB.open('rail-games',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('games',{keyPath:'id'})
  req.onerror=unavailable
  req.onsuccess=()=>{
   db=req.result
   const all=db.transaction('games').objectStore('games').getAll()
   all.onerror=unavailable
   all.onsuccess=()=>{
    for(const a of all.result)try{const valid=RailLog.migrate(a);archive.push(valid)}catch{notice='部分记录缺失步骤或版本不兼容，无法还原。'}
    archive.sort((a,b)=>b.updated-a.updated)
    game=null
    people=game?.people||1;menu()
   }
  }
 }catch{unavailable()}
}
const course=[
 ['铺设第一段支线','你是朱雀的控制人。点「栖霞 — 云都」，再确认修建。6 元从公司工程款扣，个人现金仍是 57 元。'],
 ['算出你的分红','朱雀运费 36 元，你持有 1 股。每股分得运费的 1/9，这一轮你能拿到多少？'],
 ['买入对手的股份','选「沧海」，把报价调到 15 元后确认封标。这次花的是个人现金。估值供参考，可以自行加减。'],
 ['扩大自己的路网','你已买入 1 股沧海，与林工同股，控制人不变。为朱雀修建「云都 — 金谷」，连接新货源。'],
 ['从两家公司收钱','朱雀和沧海都给你分红。查看股东名册，◆ 表示控制人。下一轮再买 1 股沧海，就有机会接管。'],
 ['竞争第二股','选择「沧海」，报价 23 元并确认。比最高价低不超过 3 元的人都有机会中标。'],
 ['接管沧海铁路','你报 23 元，唐董报 21 元，都入围了。你抽在前面，按 23 元买到第 2 股。为沧海建「风车 — 白帆」。'],
 ['谁有权修路','陆总已买到第 2 股朱雀。看看名册里的 ◆，现在你能决定哪家公司的建设？'],
 ['保留现金','本轮不买新股，直接点「本轮不投」。未发行新股的公司随后可以转卖。'],
 ['卖出一股','在「挂卖一股」中选朱雀，把卖价改成 5 元，求购保持跳过，再提交委托。这是最低接受价。'],
 ['抢回货运订单','林工出 17 元，双方均价为 11 元，已到账。为沧海选「金谷 — 风车」快线，12 元让这段用时从 2 降到 1。'],
 ['核对运输成果','沧海运费从 12 元涨到 48 元。你持有 2 股，分到 48 × 2 ÷ 9 ≈ 10.7 元。正式对局还要比较股票市值。']
]
function coaching(){
 const [title,body]=course[game.last]
 return '<section class="coach" aria-live="polite"><small>教学关　'+(game.last+1)+' / '+course.length+'</small><h3>'+title+'</h3><p>'+body+'</p><progress max="12" value="'+(game.last+1)+'"></progress></section>'
}
function graduate(){
 const z=s.history.at(-1)
 root.innerHTML='<div class="end"><h1 class="gold">教学完成</h1><p>四轮实练结束。正式对局共八轮，按个人资产排名。</p><div class="panel"><h2>你的铁路账单</h2><p>第 1 轮　建成栖霞支线，收到 '+fmt(s.history[0].dividend[0])+' 元分红。</p><p>第 3 轮　接管沧海，失去朱雀控制权。</p><p>第 4 轮　卖股收回 11 元，修快线后分红 '+fmt(z.dividend[0])+' 元。</p><h3>现金 '+fmt(z.cash[0])+' ＋ 持股市值 '+fmt(z.scores[0]-z.cash[0])+' ＝ '+fmt(z.scores[0])+' 元</h3></div><div class="railrow">'+btn('返回菜单','home')+btn('再练一次','lesson')+btn('创建联机房间','solo','primary')+'</div></div>'
}
function menu(){
 review=-1;gate=false;root.hidden=true;root.replaceChildren();$('home').hidden=$('top').hidden=false
 ArcadeSolo.active(false)
 game=null
 $('choices').innerHTML='<div class="stack"><p>2～4 人各用自己的设备，空席由电脑补齐。</p><div class="actions">'+btn('创建房间','room-create','primary')+btn('加入房间','room-join')+btn(archive.some(a=>a.lesson&&!a.result)?'继续教学':'教学关 · 四轮实练','learn')+(archive.length?btn('历史记录','archive'):'')+'</div><small role="status">'+(notice||'四席 · 八轮 · 联机经营')+'</small></div>'

}
function showArchive(){
 popup('对局记录',archive.map((a,i)=>'<p>'+new Date(a.created).toLocaleString()+' · '+a.mode+' · '+a.people+' 人 · '+a.last+' 步</p>'+btn(a.result?'逐步回看':'继续本局','open:'+i,'fill')).join(''))
}
function recordedDetails(z,e){
 let text=''
 if(e){
  const a=e.action
  let input=typeof a==='number'?'回答 '+a:typeof a==='boolean'?'确认结算':e.phase==='bid'?(a.c==null?'不投':C[a.c]+' '+a.p+' 元'):e.phase==='build'?Object.entries(a).map(([c,v])=>C[c]+' '+(v<0?'暂缓':line(v))).join('；'):['sell','buy'].filter(k=>a[k]).map(k=>(k==='sell'?'卖出':'求购')+C[a[k].c]+' '+a[k].p+' 元').join('；')||'跳过转卖'
  text='<p>本步操作　'+input+'</p>'
 }
 if(z.phase==='report'){
  text+='<h3>运输与公司账本</h3>'+P.map(c=>'<p>'+dot(c)+'　'+(z.made[c]<0?'未施工':line(z.made[c])+'　建设 −'+z.newCost[c])+'　运费 +'+fmt(z.last[c])+'　维护 −'+fmt(z.charges[c])+'</p>').join('')
  text+='<p>个人分红　'+P.map(i=>player(i)+' +'+fmt(z.dividend[i])).join('　')+'</p><details><summary>承运明细 · '+z.routes.length+' 单</summary>'+z.routes.map(o=>'<p>'+route(o.k)+'　'+o.car.map(c=>C[c]).join('、')+'　运费 '+o.v+'</p>').join('')+'</details>'
 }
 return text
}
function showFrame(){
 const frames=RailLog.frames(game)
 s=frames[review]
 const e=game.steps[review-1],z=s.phase==='final'?s.history.at(-1):s
 root.innerHTML='<div class="end"><div class="railrow between"><h2>第 '+(z.t+1)+' 轮 · '+(stages[s.phase]||'终局')+'</h2>'+btn('退出回看','home')+'</div><p>步骤 '+review+' / '+game.last+'　'+(e?player(e.actor)+' · '+stages[e.phase]+' 已确认':'初始局面')+'</p><div class="railrow">'+btn('上一步','prev','grow',review?'':'disabled')+btn('下一步','next','grow',review<game.last?'':'disabled')+'</div>'+holdings(z)+'<div class="panel">'+recordedDetails(z,e)+market(z)+(s.phase==='final'?'<strong>'+(game.lesson?'':'获胜　')+(game.lesson?'教学完成':game.result.winners.map(player).join('、'))+'</strong>':'')+'</div></div>'
 const selected=s;s=z;root.querySelector('.end').insertAdjacentHTML('beforeend',map());s=selected
 root.querySelectorAll('.edge').forEach(el=>{el.removeAttribute('data-do');el.removeAttribute('tabindex');el.removeAttribute('role')})
}

function help(){popup('铁路合伙人 · 玩法',`
<h3>教学关</h3><p>在四轮固定局面中按提示操作，答对分红和控制权问题即可结业。教学可从菜单继续，进度独立，不计普通对局排名。</p><h3>怎样获胜</h3><p>2～4 人各自设备联机，空席电脑补齐。八轮结束时，个人资产最高者胜，同分共享胜利。每人有 57 元现金和一家公司的 1 股。公司有独立的 30 元工程款。你可以持有对手的股票，享受他们修路带来的分红。</p>
<h3>① 竞拍一股</h3><p>第 2、3、4、6、7 轮各公司增发额度加一，上限 6 股。未用额度顺延，每家公司每轮至多交易 1 股。可投一家，也可不投。报价取整数，不能低于底价或超过现金。参考估值考虑订单和建设机会，不保证收益。</p><p>同一公司最高报价往下 3 元内均入围，封标后独立抽顺位，排最前者按自己的报价付给市场。例如报 17、15、13 元，只有 17 和 15 入围。持股数严格超过现任才能夺权，平手保留原控制人。</p>
<h3>② 股份转卖</h3><p>第 4 轮起，未发新股的公司可转卖。可挂卖一股，没买到新股还可求购另一家公司一股。买价覆盖卖价才成交，按价差从大到小撮合，成交价为均价向下取整。电脑可为多个标的询价，每人每轮至多各成交一买一卖。平手按公开顺位。</p>
<h3>③ 铺轨</h3><p>每家公司的控制人可用公司资金修一条与本公司相连的线路。点地图价格牌或工程单，确认后统一施工。撞线按公开顺位，若同一人则按公司排列，落选不扣钱。第 5 轮解锁封闭路段。</p><p>第 4 轮起，可在其他公司普线旁建快线，单段用时从 2 降至 1。每段最多一条快线，每家公司最多两条。能缩短对手上轮承运且本轮仍有效订单的用时，造价 12 元，否则 30 元。</p>
<h3>④ 运货与分红</h3><p>订单每轮按列表顺序发运，需同一家公司的线路全程连通。最快者收运费，同速平分。每站 6 份货源，耗尽后第 3 轮补 2 份。第 5 轮起，星标城市到货加 6 元，另有不耗库存的区域单。显示金额已含加价。</p><p>每股分本轮运费的 1/9，其余入公司，每段维护费 2 元，最多扣完公司资金。每股账面价为公司资金 ÷ 6 ＋ 最近两轮运费之和 ÷ 9。个人资产为现金与持股市值之和，显示保留一位小数，按原值结算。</p><p>多人只使用各自设备联机，未公开报价仅本座可见。每次确认后本机自动保存，可从对局记录逐步回看已完成的对局。</p>`)}
function map(){
 let art='',paths='',labels='',tags='',trains='',r=37
 const rnd=n=>((r=Math.imul(r,16807)>>>0)%n)
 const path=(d,color,w,ex='')=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" '+ex+'/>'
 const river='M460 -20 Q420 90 470 120 T470 250 Q465 310 340 310 T180 425 L156 510'
 art+=path(river,'#fbebbb',26)+path(river,'#7eb4b1',19)+path(river,'#acd0c3',10)
 art+='<path fill="#81b6b5" stroke="#fae9b6" stroke-width="6" d="M920 0Q860 85 891 140T864 288Q819 321 885 415L857 490H950V0M0 338Q96 360 46 453L155 490H0Z"/>'
 for(let i=0;i<44;i++){
 let x=rnd(870)+20,y=rnd(445)+14
 if(xy.some(([a,b])=>Math.hypot(a-x,b-y)<62))continue
 for(let j=0;j<6;j++)art+='<use href="#'+(i%6?'pine':'peak')+'" x="'+(x+rnd(60)-30)+'" y="'+(y+rnd(32)-16)+'"/>'
 }
 E.forEach(([a,b],e)=>{
 let [x,y]=xy[a],[u,v]=xy[b],mx=(x+u)/2,my=(y+v)/2,d='M'+x+' '+y+' L'+u+' '+v,owners=P.filter(c=>s.m[c]>>e&1),opt=s.options?.[company]?.find(o=>o.e===e),chosen=draft[company]===e,lock=s.gated.includes(e)&&s.t<4
 if(!owners.length)paths+=path(d,lock?'#ac9675':'#917956',3,'stroke-dasharray="6 7"')
 owners.sort((a,b)=>(s.fast[a]>>e&1)-(s.fast[b]>>e&1)).forEach((c,i)=>{
 let delta=owners.length===2?(i?8:-8):0
 paths+='<g transform="translate('+(Math.abs(x-u)>100?0:delta)+' '+(Math.abs(x-u)>100?delta:0)+')">'+path(d,'#513b2a',15,'stroke-dasharray="4 6"')+path(d,'#4c3727',10)+path(d,col[c],7)+path(d,'#fff3c0',1.6,(s.fast[c]>>e&1)?'stroke-dasharray="8 4"':'')+'</g>'
 })
 if(opt||!owners.length){
 let text=opt?(opt.quick?'⚡':'')+cost(company,opt):lock?'封':s.costs[e]
 tags+='<g transform="translate('+mx+' '+my+')" '+(opt?'class="edge" role="button" tabindex="0" aria-label="修建'+line(e)+'" data-do="edge:'+e+'"':'')+'><rect x="-27" y="-16" width="54" height="32" rx="9" fill="'+(chosen?'#b94124':opt?'#125f58':'#f9edc9')+'" stroke="'+(opt?'#fff2bd':'#ad976c')+'" stroke-width="2"/><text y="7" fill="'+(opt?'white':'#7b6647')+'" font-size="19">'+text+'</text></g>'
 }
 })
 const order=(nextOrders?s.future:s.live).find(o=>o.oid===focusOrder)
 xy.forEach(([x,y],i)=>{
 let city=s.city.includes(i),hl=order&&(i===(order.k/12|0)||i===order.k%12)
 labels+='<g transform="translate('+x+' '+y+')">'+(hl?'<circle r="50" fill="#fbc45266" stroke="#b44327" stroke-width="4"/>':'')+'<ellipse rx="38" ry="13" fill="#62442833"/><use href="#'+(city?'tower':i%3?'mill':'house')+'"/><rect x="-48" y="8" width="96" height="30" rx="6" fill="'+(hl?'#a33f22':'#243d39')+'" stroke="#ffe7a6" stroke-width="2"/><text y="30" font-size="19" fill="#fff4ce">'+(city?'★':'')+N[i]+' <tspan fill="#ffd16f">'+s.stock[i]+'</tspan></text></g>'
 })
 if(s.routes&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const seen=new Set()
 for(let o of s.routes)for(let c of o.car){
 if(seen.has(c))continue;seen.add(c)
 let a=o.k/12|0,b=o.k%12,d=Rail.net(s.m[c],s.fast[c]).d,via=[a]
 while(a!==b){let e=E.findIndex(([u,v],e)=>(s.m[c]>>e&1)&&(u===a||v===a)&&d[(u+v-a)*12+b]+((s.fast[c]>>e&1)?1:2)===d[a*12+b]);if(e<0)break;a=sum(E[e])-a;via.push(a)}
 trains+='<g><rect x="-15" y="-8" width="30" height="16" rx="5" fill="'+col[c]+'" stroke="#fff8dc" stroke-width="3"/><path d="M-9 -5v10M8 -5v10" stroke="#ffe792" stroke-width="4"/><animateMotion dur="4s" repeatCount="indefinite" rotate="auto" path="M'+via.map(k=>xy[k].join(' ')).join('L')+'"/></g>'
 }}
 return `<div class="map"><svg viewBox="0 0 940 480" text-anchor="middle" font-weight="bold" aria-label="河湾铁路线路图"><defs>
 <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M0 32V0H32" stroke="#795e3822" fill="none"/></pattern>
 <g id="pine"><path d="M0 3v-8" stroke="#806746" stroke-width="3"/><path d="M-7 0l7-18 7 18" fill="#759466"/><path d="M0 0v-18l7 18" fill="#4e765b"/></g>
 <g id="peak"><path d="M-21 0L0-28 22 0" fill="#b0956c"/><path d="M0 0V-28L22 0" fill="#91795d"/><path d="M-10-15L0-28 10-15 0-19" fill="#fff5d7"/></g>
 <g id="house" stroke="#663c24" stroke-width="2"><path fill="#fff1be" d="M-23 4v-22h46V4z"/><path fill="#bb5739" d="M-29-17l9-13h40l9 13z"/><path d="M-5 4v-13H5V4M-17-5h6m22 0h6" fill="#694e39" stroke-width="5"/></g>
 <g id="mill"><path d="M-17-16v-23h7v21M-5-16v-19h6v19" stroke="#694b3b" stroke-width="2" fill="#a76143"/><use href="#house"/></g>
 <g id="tower"><use href="#house"/><path d="M-9 4v-37H9V4" fill="#f8d689" stroke="#744b32" stroke-width="2"/><path d="M-13-33L0-49 13-33" fill="#29645e"/><circle cy="-22" r="6" fill="#fff1c0" stroke="#694326"/><path d="M0-26v4l4 1" stroke="#492c23" fill="none" stroke-width="2"/></g>
 </defs><rect width="940" height="480" fill="url(#grid)"/>${art+paths+tags+labels+trains}</svg><div class="legend"><b>河湾铁路图</b><span>站名后为库存</span><span>★ 成长城市</span><span>虚线为待建</span><span>⚡ 快线</span></div></div>`
}
function cost(c,o){return o.quick?s.prices[c][o.e]:s.costs[o.e]}
const stages={bid:'新股竞拍',trade:'股份转卖',build:'线路建设',report:'运输结算'}
function holdings(z){
 return '<table><tr><th>合伙人</th>'+C.map((n,c)=>'<th>'+dot(c)+'</th>').join('')+'<th>现金</th><th>资产</th></tr>'+P.slice().sort((i,j)=>z.scores[j]-z.scores[i]).map(i=>'<tr class="'+(i===s.player?'own':'')+'"><td>'+player(i)+'</td>'+P.map(c=>'<td>'+(z.boss[c]===i?'◆':'')+(z.h[i][c]||'·')+'</td>').join('')+'<td>'+fmt(z.cash[i])+'</td><td><b>'+fmt(z.scores[i])+'</b></td></tr>').join('')+'</table>'
}
function market(z){
 if(!z.bids)return ''
 return P.map(c=>{
 let bids=z.bids[c],d=z.deals.find(d=>d[0]===c)
 if(!d)return ''
 let cutoff=bids.length?Math.max(...bids.map(b=>b.bid))-3:0
 return '<p>'+dot(c)+'　'+(d[1]===-1?'增发':player(d[1])+' 转卖')+' → <strong>'+player(d[2])+' · '+d[3]+' 元</strong>'+(z.boss[c]!==z.old[c]?'　易主':'')+(bids.length?'<br><small>'+bids.map(b=>player(b.i)+' '+b.bid+(b.bid>=cutoff?' ✓':' ×')).join('　')+'<br>入围先后　'+z.tie[c].filter(i=>bids.some(b=>b.i===i&&b.bid>=cutoff)).map(player).join(' › ')+'</small>':'')+'</p>'
 }).join('')||'<p>本轮暂无交易</p>'
}
function records(){
 let parts=s.history.slice().reverse().map(z=>'<h3>第 '+(z.t+1)+' 轮　·　运费 '+sum(z.last)+' 元</h3>'+market(z)+P.map(c=>'<p>'+dot(c)+'　'+(z.made[c]>=0?line(z.made[c])+' −'+z.newCost[c]:z.plans[c]>=0?'撞线未建':'未施工')+'　运费 +'+fmt(z.last[c])+'　维护 −'+fmt(z.charges[c])+'</p>').join('')+'<p>分红　'+P.map(i=>player(i)+' +'+fmt(z.dividend[i])).join('　')+'</p>'+holdings(z)).join('')
 popup('交易与经营记录',((s.bids&&s.phase!=='report')?'<h3>本轮开标</h3>'+market(s):'')+(parts||'<p>首轮结算后可查阅经营账本。</p>'))
}
function orders(){
 let items=s.phase==='report'&&!nextOrders?s.routes:nextOrders?s.future:s.live
 return '<div class="panel orders"><div class="railrow between"><b>'+(nextOrders?'下轮预告':s.phase==='report'?'已承运':'本轮订单')+' · '+items.length+'</b>'+ (s.t<7?btn(nextOrders?'查看本轮':'下轮预告','future','sub'):'')+'</div><div class="scroll" id="list">'+items.map(o=>btn('<span>'+route(o.k)+(o.kind?' · 区域':'')+'</span><span>'+(o.car?o.car.map(dot).join(' '):'剩 '+(Math.min(o.end,8)-s.t-(+nextOrders))+' 轮')+'　<strong>'+o.v+' 元</strong></span>','order:'+o.oid,'opt '+(focusOrder===o.oid?'active':''))).join('')+'</div></div>'
}
function price(a,max,k){
 return '<div class="railrow between"><span>底价 '+s.floor[a.c]+'</span>'+btn('−','less:'+k,'','aria-label="降价"')+'<input type="number" aria-label="报价" class="money" id="'+k+'" value="'+a.p+'" min="'+s.floor[a.c]+'" max="'+max+'" step="1" required>'+btn('＋','more:'+k,'','aria-label="加价"')+'<span>元</span></div>'
}
function panel(){
 const i=s.player,c=company,max=Math.floor(s.cash[i]+1e-7),report=s.phase==='report'
 let content='',submit='',head='<div class="railrow between"><span class="label">'+(report?'河湾铁路局 · 月报':player(i)+'　/　现金 '+fmt(s.cash[i])+' 元')+'</span><b>0'+(s.t+1)+' / 08</b></div><div class="railrow between"><h2>'+stages[s.phase]+'</h2>'+(s.deals.length?btn('交易 '+s.deals.length+' 笔','log','sub'):'')+'</div>'
 if(s.phase==='build'){
 const opt=s.options[c].find(o=>o.e===draft[c])
 const tabs=s.cs.length>1?'<div class="tabs">'+s.cs.map(k=>btn(C[k]+(draft[k]>=0?' ✓':' · 停'),'company:'+k,k===c?'chosen':'')).join('')+'</div>':''
 content=tabs+'<div class="rule row between"><b>'+dot(c)+' 铁路</b><span>工程款 <b>'+fmt(s.bank[c])+'</b> 元</span></div><p class="sub">点地图绿色价格牌或下方线路。每段每轮维护 2 元，撞线按公开顺位。</p><div class="stack">'+s.options[c].map(o=>btn('<span><b>'+line(o.e)+'</b> '+(o.quick?'⚡ 快线':'')+(o.steal?' · 可抢运':'')+'<br><small>预计净增 '+(o.score>0?'+':'')+fmt(o.score)+' 元</small></span><strong>'+cost(c,o)+' 元</strong>','edge:'+o.e,'opt '+(draft[c]===o.e?'chosen':''))).join('')+btn('暂缓施工，保留资金','edge:-1',draft[c]===-1?'chosen':'')+'</div><p class="hint">顾问建议　'+(s.suggest[c]>=0?line(s.suggest[c]):'暂缓施工')+'<br><small>估算含已知订单、建造与维护成本，未计对手本轮施工。</small></p><small>公开顺位　'+s.seating.map(player).join(' › ')+'</small>'
 submit=s.cs.length>1?'确认全部 '+s.cs.length+' 家方案':opt?'确认修建 · '+cost(c,opt)+' 元':'确认暂缓'
 }else if(s.phase==='bid'){
 content='<p class="hint">每人仅投一家公司。最高价往下 3 元内抽签，中标按自己的报价付款。</p><div class="stack">'+s.cs.map(k=>btn('<b>'+dot(k)+'</b><span>估值 '+fmt(s.values[k])+'　底 '+s.floor[k]+'　'+(s.boss[k]===i?'保权':s.h[i][k]===s.h[s.boss[k]][k]?'可夺权':'持 '+s.h[i][k]+' 股')+'</span>','bid:'+k,'opt '+(draft.c===k?'chosen':''))).join('')+'</div>'
 if(draft.c!=null)content+='<b class="rule">'+dot(draft.c)+' · 每股报价</b>'+price(draft,max,'bid')+'<div class="tabs">'+btn('底价','floor')+btn('参考估值','value')+'</div>'
 else content+='<small>选择公司后可设置报价。也可以保留现金。</small>'
 submit=draft.c==null?'本轮不投':'确认封标'
 }else if(s.phase==='trade'){
 content='<p class="hint">本轮未增发的公司可转卖。买卖价重合，按双方均价向下取整成交。每种操作可选一家。</p>'
 for(let k of ['sell','buy']){
 const v=draft[k],cs=s[k]
 content+='<b class="rule">'+(k==='sell'?'挂卖一股':'求购一股')+'</b>'+(cs.length?'<div class="tabs">'+cs.map(a=>btn(C[a],k+':'+a,v?.c===a?'chosen':'')).join('')+btn('跳过',k+':-1',v?'':'chosen')+'</div>'+(v?'<small>参考估值 '+fmt(s.values[v.c])+' 元</small>'+price(v,k==='buy'?max:99999,k):''):'<small>无符合条件的股份</small>')
 }
 submit=draft.buy||draft.sell?'提交委托':'跳过转卖'
 }else{
 content='<div class="hint">承运 <b>'+s.routes.length+' / '+s.live.length+'</b> 单　总运费 <strong>'+sum(s.last)+' 元</strong>　易主 '+P.filter(c=>s.old[c]!==s.boss[c]).length+' 家</div>'+P.map(c=>'<div class="rule"><div class="railrow between"><b>'+dot(c)+'</b><strong>运费 +'+fmt(s.last[c])+'</strong></div><small>'+(s.made[c]>=0?line(s.made[c])+' −'+s.newCost[c]:s.plans[c]>=0?'撞线未建':'暂缓施工')+'　维护 −'+fmt(s.charges[c])+'</small></div>').join('')+'<b class="rule">本轮分红</b><div class="railrow between">'+P.map(j=>'<span>'+player(j)+'<br><strong>+'+fmt(s.dividend[j])+'</strong></span>').join('')+'</div>'
 submit=s.t===7?'查看终局排名':'进入第 '+(s.t+2)+' 轮　→'
 }
 let coach='',controls=btn(submit,'commit','primary')
 if(game.lesson){
  coach=coaching()
  head=head.replace(' / 08',' / 04')
  if(game.last===1||game.last===7){
   const answers=game.last===1?[[4,'4 元'],[12,'12 元'],[36,'36 元']]:[[0,'朱雀'],[1,'沧海'],[2,'青松']]
   if(game.last===1)content=content.split('<b class="rule">本轮分红')[0]
   controls=answers.map(([v,label])=>btn(label,'answer:'+v,'primary')).join('')
  }else if(game.last===11)controls=btn('完成教学','commit','primary')
  if(s.phase==='build')content=content.replace(/<p class="hint">顾问建议.*?<\/p>/,'')
 }
 return '<aside class="paper">'+coach+head+content+(notice?'<strong role="status">'+notice+'</strong>':'')+'<div class="actions">'+(s.phase==='bid'&&draft.c!=null?btn('不投','pass'):s.phase==='build'&&!game.lesson?btn('采纳建议','hint'):'')+controls+'</div></aside>'
}
function finish(){
 const a=s.history.at(-1),best=Math.max(...s.end),w=P.filter(i=>best-s.end[i]<1e-7),mx=Math.max(...s.history.flatMap(z=>z.scores))
 root.innerHTML='<div class="end"><div class="railrow between gold">'+logo+' 河湾铁路局　/　终局结算'+btn('完整账本','log')+'</div><h1 class="center gold">'+w.map(player).join('、')+(w.length>1?' 共同获胜':' 获胜')+'</h1><p class="center">最高资产 '+fmt(best)+' 元　·　现金 + 全部持股市值</p><div class="panel">'+holdings(a)+'</div><div class="panel"><div class="railrow between"><b>八轮资产走势</b>'+P.map(i=>'<span style="--c:'+col[i]+'"><i class="dot"></i>'+player(i)+'</span>').join('')+'</div><svg viewBox="0 0 760 210">'+s.history.map((z,j)=>'<path d="M'+(30+100*j)+' 5v170" stroke="#ffffff22"/><text text-anchor="middle" x="'+(30+100*j)+'" y="202" fill="white">'+(j+1)+'</text>').join('')+P.map(i=>'<polyline stroke="'+col[i]+'" stroke-width="5" fill="none" points="'+s.history.map((z,j)=>(30+j*100)+','+(178-z.scores[i]*165/mx)).join(' ')+'"/>').join('')+'</svg></div><div class="railrow">'+btn('返回菜单','home')+btn('同图重赛','retry','grow')+btn('随机新局','again','primary grow')+'</div></div>'
}
function draw(){
 if(network){root.innerHTML=map()+panel();return}
 if(s.phase==='final')return game.lesson?graduate():finish()
 if(gate){root.innerHTML='<div class="handoff"><b class="label gold">第 '+(s.t+1)+' 轮　·　'+stages[s.phase]+'</b><h1>请交给'+player(s.player)+'</h1><p>其他合伙人请暂时回避</p>'+btn('我是'+player(s.player)+'，开始决策','ready','primary')+'</div>';return}
 let before=$('list')?.scrollTop||0
 root.innerHTML='<div class="board"><header class="hud panel"><div class="brand serif">'+logo+'铁路合伙人</div><b>第 '+(s.t+1)+' / '+(game.lesson?4:8)+' 轮</b><div class="steps">'+Object.keys(stages).map(k=>'<span class="'+(s.phase===k?'on':'')+'">'+stages[k]+'</span>').join(' › ')+'</div><div class="railrow">'+btn('账本','log')+btn('玩法','help')+btn('菜单','home')+'</div></header><div class="left"><div class="companies">'+P.map(c=>btn('<div class="railrow between"><b>'+dot(c)+'</b><small>◆ '+player(s.boss[c])+'</small></div><small>资金 '+fmt(s.bank[c])+'　股价 '+fmt(s.book[c])+'</small>','info:'+c,'company '+(company===c||draft.c===c?'active':''),'style="--c:'+col[c]+'"')).join('')+'</div>'+map()+'<div class="ledger"><div class="panel"><div class="railrow between"><b>股东名册</b><small>◆ 控制人</small></div>'+holdings(s)+'</div>'+orders()+'</div></div>'+panel()+'</div>'
 $('list').scrollTop=before
}
function advance(){
 $('home').hidden=$('top').hidden=true;root.hidden=false
 s=RailLog.read(game).state
 ArcadeSolo.active(!game.result&&review<0)
 if(review>=0)return showFrame()
 company=s.phase==='build'?s.cs[0]:null
 draft=s.phase==='build'?Object.fromEntries(s.cs.map(c=>[c,-1])):{}
 gate=game.people>1&&!['report','final'].includes(s.phase);nextOrders=false;focusOrder=null
 draw();window.scrollTo(0,0);if($('list'))$('list').scrollTop=0
}
function start(seed){game=RailLog.start(seed||1+Math.floor(Math.random()*999999998),people);save();advance()}
function act(command){
 const [cmd,arg]=command.split(':'),k=+arg
 if(cmd==='close')return document.querySelector('dialog[open]')?.close()
 if(cmd==='room-create'){location.href='?online=1';return}
 if(cmd==='room-join'){location.href='?online=1';return}
 if(cmd==='help')return help()
 if(network&&cmd==='commit'){
  for(const el of root.querySelectorAll('input'))if(!el.reportValidity())return
  netSend?.('answer',{data:{key:s.key,action:s.phase==='report'?true:draft}})
  return
 }
 if(network&&['home','new','retry','again','learn','lesson','solo','open','archive','resume'].includes(cmd))return

 if(cmd==='home'){notice='';return menu()}

 if(cmd==='learn'||cmd==='lesson'){
  game=(cmd==='learn'&&archive.find(a=>a.lesson&&!a.result))||RailLog.lesson()
  notice='';save();return advance()
 }
 if(cmd==='solo'){location.href='?online=1';return}
 if(cmd==='archive')return showArchive()
 if(cmd==='open'){$('detail').close();game=archive[k];if(!game.result&&!game.lesson){notice='旧同屏存档仅供历史回看';return menu()}review=game.result?0:-1;draft={};focusOrder=null;nextOrders=false;return advance()}
 if(cmd==='next'||cmd==='prev'){review+=cmd==='next'?1:-1;return showFrame()}
 if(cmd==='sound'){sound=!sound;$('sound').textContent=sound?'音效开':'音效关';return}
 if(cmd==='never'){dlg.close();if(cmd==='retry'||cmd==='again')people=game.people;return start(cmd==='retry'?game.seed:0)}
 if(cmd==='resume')return advance()
 if(cmd==='log')return records()
 if(cmd==='info')return popup(C[k]+' 铁路','<p>控制人　'+player(s.boss[k])+'　·　已发 '+s.sold[k]+' / '+s.cap+' 股</p><p>工程款 '+fmt(s.bank[k])+'　每股账面价 '+fmt(s.book[k])+'　上次运费 '+s.last[k]+'</p><h3>已开通线路</h3>'+E.map((_,e)=>s.m[k]>>e&1?'<p>'+line(e)+(s.fast[k]>>e&1?'　⚡ 快线':'')+'</p>':'').join('')+holdings(s))
 if(cmd==='ready'){gate=false;return draw()}
 if(cmd==='commit'||cmd==='answer'){
 for(const el of root.querySelectorAll('input'))if(!el.reportValidity())return
 const input=cmd==='answer'?k:s.phase==='report'?true:draft
 if(game.lesson&&!RailLog.matches(game.last,input)){
  notice=game.last===1?'再想想，每股分到 36 ÷ 9 元。':game.last===7?'对照股东名册，找你名下的 ◆。':'还差一步，请按教学提示调整后再确认。'
  draw();root.querySelector('[role=status]')?.scrollIntoView({block:'nearest'});return
 }
 notice=''
 try{RailLog.act(game,input)}catch(e){notice=e.message==='记录不完整或版本不兼容，无法还原'?'记录缺失或与当前规则不一致，无法继续本局。可返回菜单查看记录。':'请核对报价与可用资金';return draw()}
 save();return advance()
 }
 if(cmd==='more'||cmd==='less'){let el=$(arg);el[cmd==='more'?'stepUp':'stepDown']();el.dispatchEvent(new Event('input',{bubbles:true}));return}
 if(cmd==='future'){nextOrders=!nextOrders;focusOrder=null;$('list').scrollTop=0}
 if(review>=0)return
 if(cmd==='order')focusOrder=k===focusOrder?null:k
 if(cmd==='company')company=k
 if(cmd==='edge')draft[company]=k
 if(cmd==='hint')draft={...s.suggest}
 const proposed=(c,sell=false)=>({c,p:Math.max(s.floor[c],Math.min(sell?99999:Math.floor(s.cash[s.player]+1e-7),Math.floor(s.values[c])))})
 if(cmd==='bid')draft=proposed(k)
 if(cmd==='pass')draft={}
 if(cmd==='value')draft=proposed(draft.c)
 if(cmd==='floor')draft.p=s.floor[draft.c]
 if(cmd==='buy'||cmd==='sell'){
 const other=cmd==='sell'?'buy':'sell'
 if(draft[other]?.c===k)delete draft[other]
 if(k<0)delete draft[cmd];else draft[cmd]=proposed(k,cmd==='sell')
 }
 draw()
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b){tick();act(b.dataset.do)}})
document.addEventListener('keydown',e=>{if(e.target.matches('g.edge')&&['Enter',' '].includes(e.key)){e.preventDefault();act(e.target.dataset.do)}})
root.addEventListener('input',e=>{const el=e.target;(el.id==='bid'?draft:draft[el.id]).p=el.valueAsNumber})
ArcadeSolo.track?.('strategy',()=>({day:(s?.t??0)+1,money:s?.cash?.[0]??0}))
let netSend
if(network){
 document.body.classList.add('rail')
 root.id='rail-online-play';if(!document.getElementById('detail')){const d=document.createElement('dialog');d.id='detail';d.setAttribute('aria-labelledby','detail-heading');document.body.append(d)}
 $('field').append(root)
 window.ArcadeRender=({g,room,can,submit,name})=>{
  if(!g.rail)return
  netSend=submit;game={people:g.railPeople,lesson:false};s=g.rail
  $('field').hidden=false
  $('rack').hidden=true
  const priorKey=root.dataset.phase
  company=s.cs?.[0]??null
  if(priorKey!==s.key)draft=s.phase==='build'&&s.cs?Object.fromEntries(s.cs.map(c=>[c,-1])):{}
  root.dataset.phase=s.key||'end'
  gate=false
  if(s.phase==='final'){root.innerHTML='<div class="panel"><h2>本局结束</h2><p>'+s.end.map((v,i)=>'座位 '+(i+1)+'　'+fmt(v)+' 元').join('　')+'</p></div>';return}
  if(can){
   root.innerHTML=map()+panel()
  }else{
   root.innerHTML=map()+'<div class="panel"><h3>等待座位 '+(s.player+1)+' 行动</h3>'+holdings(s)+'</div>'
  }
  root.querySelectorAll('[data-do="log"]').forEach(b=>b.hidden=true)
 }
 Object.assign(window.ArcadeRender,{guide:help,stop(){draft={};netSend=null;root.innerHTML='<p role="status">连接中断，等待恢复座位。</p>'}})
}else init()
})()
