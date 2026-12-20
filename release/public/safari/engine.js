'use strict';
(function(root){
const ecology=typeof module==='object'?require('./ecology.js'):root.SafariEcology
const {mix,stories,encounter}=ecology
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const species=[
 ['梅花鹿',196,188,'昂首','林间缓行，停步时留意鹿角的轮廓。'],
 ['赤狐',206,104,'跃扑','低身蓄力后跃起，给狐尾留出空间。'],
 ['雪兔',110,106,'竖耳','贴近草地蹦跳，竖耳时最容易入镜。'],
 ['白鹿',208,200,'昂首','追踪林地金色蹄印，白鹿会穿过空地。'],
 ['丹顶鹤',174,190,'展翅','涉水踱步，展翅时适当缩小倍率。'],
 ['水獭',176,98,'探头','游弋留下涟漪，探头时眼睛最亮。'],
 ['绿头鸭',125,94,'振翅','沿浅水滑行，振翅时注意水花。'],
 ['黑天鹅',197,160,'舒翼','追踪滩涂金色蹼印，等待舒翼。']
].map(([name,w,h,pose,hint],id)=>({id,name,w,h,pose,hint,rare:id%4===3,
 alt:ecology.profiles[id][1],cues:[ecology.profiles[id][0],ecology.profiles[id][2]],note:ecology.profiles[id][5]}))
const gear=[
 ['消音罩','惊扰减至 32%，最高 2.0 倍'],
 ['长焦镜','最高 3.2 倍，惊扰增加 25%'],
 ['夜光镜','逆光、雨夜补光 6 分，最高 2.2 倍'],
 ['追踪靴','只需一处足迹，最高 2.3 倍']
]
const zooms=[2,3.2,2.2,2.3]
const places=['松影谷','苇花湾']
const skies=['晨晴','暮雨','星夜','夕照']
const events=['补给站赠送两张胶卷','向导标出一处足迹','风声掩盖快门，惊扰减半','借到备用镜组，倍率上限增加 0.6']
const upgrades=[
 {name:'观察棚',cost:2,note:'每站预知一处足迹，同框时间延长 2 秒'},
 {name:'静音快门',cost:3,note:'每站前两张完全无声，保护回访机会'},
 {name:'双镜包',cost:3,note:'每站可在拍摄中换一次装备，倍率随之调整'}
]
const projects=[
 {name:'百态谱',need:4,note:'拍到 4 种动物的特殊动作，每种至少 76 分'},
 {name:'不期而遇',need:2,note:'松影谷和苇花湾各拍一张互动同框，每张至少 70 分'},
 {name:'隐秘足迹',need:2,note:'拍到白鹿和黑天鹅，各至少 80 分'},
 {name:'来去无声',need:3,note:'完成 3 站委托，且对应站点全程未惊动动物'},
 {name:'回望镜头',need:3,note:'潜伏跟拍，拍到 3 种动物的对视，各至少 76 分'}
]
function create(long=false,seed=1){
 return {v:2,long,seed:seed>>>0,stage:0,phase:long?'camp':'live',film:10,perks:0,project:0,
  credits:2,contracts:0,found:[],total:0,history:[],leg:long?null:makeLeg(0,0,0,0,-1,false,seed>>>0)}
}
function makeLeg(place,sky,gear,target,event,long,wild,perks=0,trust=0){
 const clues=Number(event===1)+Number(trust===1)+(perks&1)
 return {place,sky,gear,target,event,wild,perks,trust,swapped:false,t:0,limit:long?105:90,x:822,y:419,z:1.2,focus:-1,
  look:[-10,-10,-10,-10],observing:-1,held:0,
  marks:clues>=2||gear===3&&clues?3:clues,startRare:0,noise:0,fear:[-10,-10,-10,-10],blind:false,shots:[],spent:0}
}
// Keep pre-upgrade active trips and their plates reproducible.
function classicRoutes(s){
 return [0,1].map(place=>{
  const i=s.stage, n=s.seed%12
  const sky=(n+i+place*2)%4
  const kind=[['any','any'],['light','pose'],['rare','light'],['pose','rare']][i][(place+n)%2]
  const target=place*4+(kind==='rare'?3:(n+i+place)%3)
  const event=(n+i*3+place)%4
  const need=65+i*4, light=[13,9,7,12][sky]
  const condition={any:'',light:'光线≥'+light,pose:species[target].pose,rare:'追踪'}[kind]
  return {place,sky,target,event,need,kind,light,label:species[target].name+' ≥ '+need+' 分'+(condition?' · '+condition:'')}
 })
}
function routes(s,stage=s.stage){
 if(s.v===1)return classicRoutes(s)
 const last=s.history[stage-1]
 return [0,1].map(place=>{
  const roll=mix(s.seed,stage+18),wild=mix(s.seed,stage*2+place+50)
  const side=(place+(stage===1?s.seed:roll))&1
  const kinds=[['any','any'],['light',s.seed%3?'alt':'pose'],
   ['rare',(roll&8)?'pair':'series'],['pair',(roll&8)?'series':'rare']]
  const sky=((roll>>>5)+place*(1+(roll>>>9)%3))%4
  const event=(1+(roll>>>12)+place*(1+(roll>>>15)%3))%4
  const kind=kinds[stage][side]
  const target=place*4+(kind==='rare'?3:(wild>>>11)%3)
  const a=species[target],light=[13,9,7,12][sky]
  const need=kind==='pair'?70:kind==='series'?72:65+stage*4
  const suffix={any:'',light:'光线≥'+light,pose:a.pose,alt:a.alt,rare:'循迹',series:a.pose+'＋'+a.alt}[kind]
  const label=kind==='pair'?'互动同框 ≥ 70 分':kind==='series'?a.name+' · '+suffix+' 各 72 分':a.name+' ≥ '+need+' 分'+(suffix?' · '+suffix:'')
  const move=!!last&&last.place!==place
  const trust=!last||move?0:last.quiet&&last.ok?1:last.quiet===false?-1:0
  const bonus=(stage?2:0)+Number(move)+(event===0?2:0)
  return {place,sky,target,event,need,kind,light,label,wild,trust,move,bonus}
 })
}
function chooseProject(s,index){
 if(s.v!==2||s.phase!=='camp'||s.stage!==0||!Number.isInteger(index)||!projects[index])return false
 s.project=index;return true
}
function prepare(s,p,g,buy=false,upgrade=-1){
 if(s.phase!=='camp'||![0,1].includes(p)||!Number.isInteger(g)||!gear[g]||typeof buy!=='boolean')return null
 if(!Number.isInteger(upgrade)||upgrade!==-1&&(!upgrades[upgrade]||s.perks&(1<<upgrade)))return null
 const cost=(buy?2:0)+(upgrades[upgrade]?.cost||0)
 if(s.credits<cost)return null
 const r=routes(s)[p]
 const perks=s.perks|(upgrade===-1?0:1<<upgrade)
 const leg=makeLeg(p,r.sky,g,r.target,r.event,true,r.wild,perks,r.trust)
 return {leg,perks,film:s.film+r.bonus+(buy?4:0),credits:s.credits-cost}
}
function depart(s,p,g,buy=false,upgrade=-1){
 const pack=prepare(s,p,g,buy,upgrade)
 if(!pack)return false
 Object.assign(s,pack)
 delete s.plan
 s.phase='live'
 return true
}
function switchGear(s,id){
 const l=s.leg
 if(s.phase!=='live'||!(l.perks&4)||l.swapped||!Number.isInteger(id)||!gear[id]||l.gear===id)return false
 l.gear=id;l.swapped=true
 if(id===3&&l.marks>0&&l.marks!==3){l.marks=3;l.startRare=l.t}
 aim(l,l.x,l.y)
 return true
}
function maxZoom(l){return l.blind?1.6:zooms[l.gear]+(l.event===3?.6:0)}
function frame(l){
 const w=500/l.z,h=w*.625
 return {x:l.x-w/2,y:l.y-h/2,w,h}
}
function aim(l,x,y,z=l.z){
 l.z=clamp(z,1,maxZoom(l))
 const {w,h}=frame(l)
 l.x=clamp(x,w/2,1440-w/2);l.y=clamp(y,h/2,810-h/2)
}
function tracks(l){
 return [0,1].map(i=>{
  const seed=mix(l.wild,90+i)
  const x=l.wild==null?[314,1080][i]+l.place*35:(i?1050:170)+seed%170
  const y=l.wild==null?[490,686][i]-l.place*35:((seed&2048)?638:383)+(seed>>>9)%83
  return {x,y,done:!!(l.marks&(1<<i))}
 })
}
function track(l,x,y){
 if(l.marks===3)return false
 const i=tracks(l).findIndex(m=>!m.done&&Math.hypot(x-m.x,y-m.y)<50)
 if(i<0)return false
 l.marks=l.gear===3?3:l.marks|(1<<i)
 if(l.marks===3)l.startRare=l.t
 return true
}
function subjects(l){
 if(l.wild!=null)return ecology.subjects(l,species)
 return [0,1,2,3].filter(i=>i!==3||l.marks===3).map(i=>{
  const a=species[i+l.place*4], t=l.t-(i===3?l.startRare:0)
  const speed=[34,69,48,45][i]*(l.sky===1?.85:1)
  const cycle=[9,6,5,8][i], q=(t+[1,3,2,0][i])/cycle
  const f=q%1, pause=f>.58, special=f>.66&&f<.96
  const pathAt=phase=>([602,130,1720,265][i]+(Math.floor(phase)+Math.min(1,phase%1/.58))*cycle*.58*speed)%2000
  const u=pathAt(q)
  let dir=u>1000?-1:1,x=186+(dir===1?u:2000-u)
  const since=l.t-l.fear[i],scared=since<4.5
  if(scared){
   const origin=pathAt(q-since/cycle)
   const retreat=186+Math.min(origin,2000-origin)>690?-1:1
   x+=retreat*255*Math.sin(since*Math.PI/4.5)
   dir=since<2.25?retreat:-retreat
  }
  const y=[417,612,520,540][i]+Math.sin(x/151+i)*13+(l.place?22:0)
  const pulse=special?Math.sin((f-.66)/.30*Math.PI):0
  const move=scared||!pause
  const phase=t*(scared?17:[5,10,8,5][i])
  const hop=(i===2&&move&&!l.place?18*Math.max(0,Math.sin(phase)):0)+(a.id===1&&!scared?pulse*42:0)
  const pose=scared?'受惊':special?a.pose:move?(l.place&&i!==0?'游弋':'行进'):'静观'
  return {...a,i,x,y:y-hop,ground:y+a.h*.47,dir,phase,scared,special:special&&!scared,pulse:scared?0:pulse,move,pose}
 }).sort((a,b)=>a.y-b.y)
}
const covers=[{x:386,y:295,w:92,h:466},{x:981,y:484,w:109,h:232},{x:1252,y:310,w:65,h:371}]
function sunlight(l){return 720+500*Math.sin(l.t*.32+.16)}
function evaluate(l,actors=subjects(l)){
 const f=frame(l)
 const dist=a=>Math.hypot((a.x-l.x)/f.w,(a.y-l.y)/f.h)
 const pair=actors.filter(a=>a.meeting!=null)
 const together=pair.length===2&&pair.every(a=>Math.abs(a.x-l.x)+a.w/2<=f.w/2&&Math.abs(a.y-l.y)+a.h/2<=f.h/2)
 const a=together?(pair.find(a=>a.i===l.focus)||pair.sort((a,b)=>dist(a)-dist(b))[0]):
  actors.filter(a=>Math.abs(a.x-l.x)<f.w*.5&&Math.abs(a.y-l.y)<f.h*.5).sort((a,b)=>dist(a)-dist(b))[0]
 if(!a)return null
 let x=a.x,y=a.y,w=a.w,h=a.h
 if(together){
  const left=Math.min(...pair.map(b=>b.x-b.w/2)),top=Math.min(...pair.map(b=>b.y-b.h/2))
  w=Math.max(...pair.map(b=>b.x+b.w/2))-left
  h=Math.max(...pair.map(b=>b.y+b.h/2))-top
  x=left+w/2;y=top+h/2
 }
 const dx=Math.abs(x-l.x)/f.w,dy=Math.abs(y-l.y)/f.h
 const fill=Math.max(w/f.w,h/f.h)
 const clip=Math.max(0,dx+w/f.w/2-.5,dy+h/f.h/2-.5)
 const overlap=b=>Math.max(0,Math.min(a.x+a.w/2,b.x+b.w)-Math.max(a.x-a.w/2,b.x))*Math.max(0,Math.min(a.y+a.h/2,b.y+b.h)-Math.max(a.y-a.h/2,b.y))/(a.w*a.h)
 const block=clamp([...covers,...actors.filter(b=>b.y>a.y).map(b=>({x:b.x-b.w/2,y:b.y-b.h/2,w:b.w,h:b.h}))].reduce((n,b)=>n+overlap(b),0),0,1)
 const focused=l.focus===a.i
 const light=clamp(Math.round([10,6,4,9][l.sky]+6*Math.max(0,1-Math.abs(a.x-sunlight(l))/330)+(l.gear===2?6:0)),0,16)
 const parts=[
  focused?26:0,
  clamp(Math.round(20-30*Math.min(Math.hypot(dx,dy),Math.hypot(dx-1/6,dy-1/6))-85*clip),0,20),
  clamp(Math.round(20-36*Math.abs(.72-fill)),0,20),
  a.scared?0:a.special?18:a.move?8:12,light,-Math.round(55*block)]
 const score=clamp(parts.reduce((n,x)=>n+x,0),0,100)
 return {a,parts,score,focused,block,clip,story:together&&focused?a.meeting:-1,together}
}
function focus(l){const v=evaluate(l);l.focus=v?v.a.i:-1;return !!v}
function watching(l,v=evaluate(l)){
 if(!l.look||!l.blind||!v?.focused||v.a.scared||l.look[v.a.i]>=0||l.noise>12||v.block>.28)return false
 return !encounter(l)?.warning
}
function watchReady(l,v=evaluate(l)){
 return l.held>=2&&l.observing===v?.a.i&&watching(l,v)
}
function portrait(s){
 if(s.phase!=='live'||!watchReady(s.leg))return false
 const l=s.leg
 l.look[l.focus]=l.t
 l.held=0;l.observing=-1
 return true
}
function snap(l){
 const {place,sky,gear,target,event,t,x,y,z,focus,marks,startRare,fear,wild,perks,trust}=l
 return {place,sky,gear,target,event,t,x,y,z,focus,marks,startRare,fear:[...fear],
  ...(wild==null?{}:{wild,perks,trust,look:[...l.look]})}
}
function silent(l){return !!(l.perks&2)&&l.spent<2}
function noiseCost(l){
 const sensitivity=l.trust===1?.7:l.trust===-1?1.3:1
 return silent(l)?0:[.32,1.25,1,1][l.gear]*(l.blind?.4:1)*(l.event===2?.5:1)*sensitivity*54
}
function shoot(s){
 if(s.phase!=='live'||s.film<=0)return null
 const l=s.leg, v=evaluate(l),cost=noiseCost(l)
 s.film--;l.spent++
 let photo=null
 if(v){
  photo={...snap(l),id:v.a.id,score:v.score,pose:v.a.pose,story:v.story,light:v.parts[4]}
  l.shots.push(photo)
 }
 const power=cost/54
 l.noise+=cost
 for(const a of subjects(l)){
  if(cost&&!a.scared&&Math.hypot(a.x-l.x,a.y-l.y)<power*420+l.noise*2&&l.noise>40)l.fear[a.i]=l.t
 }
 l.noise=Math.min(l.noise,100)
 if(l.look){l.held=0;l.observing=-1}
 if(!s.film)finish(s)
 return {photo,v}
}
function tick(s,dt){
 if(s.phase!=='live'||!(dt>0))return
 const l=s.leg
 const observing=l.look&&l.blind&&watching(l)?l.focus:-1
 l.t=Math.min(l.t+dt,l.limit)
 l.noise=Math.max(0,l.noise-dt*(l.blind?20:9))
 if(l.look){
  if(l.observing!==observing)l.held=0
  l.observing=observing
  l.held=observing<0||!watching(l)?0:Math.min(2,l.held+dt)
 }
 if(l.t>=l.limit)finish(s)
}
function action(p){return p.pose==='对视'||p.pose===species[p.id].pose||p.pose===species[p.id].alt}
function progress(s){
 const l=s.leg, route=s.long?routes(s)[l.place]:null, need=route?.need||65
 const ids=[...new Set(l.shots.filter(a=>a.score>=65).map(a=>a.id))]
 const eligible=l.shots.filter(a=>a.id===l.target&&a.score>=need)
 const missing=[species[l.target].pose,species[l.target].alt].filter(what=>!eligible.some(a=>a.pose===what))
 const duo=l.shots.some(a=>a.story>=0&&a.score>=70)
 const good=s.long&&(route.kind==='pair'?duo:route.kind==='series'?!missing.length:eligible.some(a=>
  (route.kind!=='light'||(a.light??evaluate(a).parts[4])>=route.light)
  &&(route.kind!=='pose'||a.pose===species[a.id].pose)
  &&(route.kind!=='alt'||a.pose===species[a.id].alt)))
 const extra=l.shots.some(a=>a.score>=76&&(species[a.id].rare||action(a)))
 const quiet=l.fear.every(n=>n<0)
 const acts=l.shots.reduce((mask,p)=>action(p)&&p.score>=76?mask|1<<p.id:mask,0)
 const faces=l.shots.reduce((mask,p)=>p.pose==='对视'&&p.score>=76?mask|1<<p.id:mask,0)
 const rare=l.shots.some(p=>species[p.id].rare&&p.score>=80)
 const best=Math.max(0,...l.shots.map(a=>a.score))
 const portfolio=ids.reduce((n,id)=>n+Math.max(...l.shots.filter(a=>a.id===id).map(a=>a.score)),0)
 return {need,ids,ok:s.long?good:ids.length>=2,extra,best,portfolio,missing,duo,quiet,acts,rare,faces}
}
function projectProgress(s,now=null){
 const log=now&&s.phase==='live'?[...s.history,{...now,place:s.leg.place}]:s.history
 const goal=projects[s.project]
 if(!goal)return null
 const count=s.project===0||s.project===4?log.reduce((n,x)=>n|(s.project===4?x.faces:x.acts),0).toString(2).replace(/0/g,'').length:
  s.project===3?log.filter(x=>x.ok&&x.quiet).length:
  new Set(log.filter(x=>s.project===1?x.duo:x.rare).map(x=>x.place)).size
 return {...goal,count,done:count>=goal.need}
}
function finish(s){
 if(s.phase!=='live')return
 const p=progress(s)
 s.total+=p.portfolio+(p.ok?100:0)+(p.extra?60:0)+(p.duo?50:0)
 s.contracts+=Number(p.ok)
 s.credits+=Number(p.ok)+Number(p.extra)
 s.found=[...new Set([...s.found,...p.ids])]
 const {ok,best,quiet,duo,acts,rare,faces}=p
 s.history.push({place:s.leg.place,target:s.leg.target,ok,best,quiet,duo,acts,rare,faces})
 s.phase='result'
 if(s.long&&s.stage===3&&won(s)&&projectProgress(s)?.done)s.total+=160
}
function won(s){return s.long?s.contracts>=3&&s.found.length>=4:s.contracts===1}
function advance(s){
 if(s.phase!=='result'||!s.long||s.stage>=3)return false
 s.stage++;s.leg=null;s.phase='camp';upgradeTrip(s);return true
}
function upgradeTrip(s){
 if(s.v!==1||s.phase!=='camp')return
 s.v=2;s.perks=0;s.project=0
 s.history=s.history.map(a=>({...a,acts:0,faces:0,quiet:null,rare:false,duo:false}))
}
const int=(x,n)=>Number.isInteger(x)&&x>=0&&x<=n
const range=(x,n)=>Number.isFinite(x)&&x>=0&&x<=n
function validScene(l){
 return !!l&&(l.wild===undefined||int(l.wild,4294967295)&&int(l.perks,7)&&[-1,0,1].includes(l.trust))
 &&(l.look===undefined||Array.isArray(l.look)&&l.look.length===4&&l.look.every(x=>x===-10||range(x,l.t)))
 &&int(l.place,1)&&int(l.sky,3)&&int(l.gear,3)&&int(l.target,7)&&(l.event===-1||int(l.event,3))
 &&range(l.t,105)&&range(l.x,1440)&&range(l.y,810)&&range(l.z,3.81)&&l.z>=1&&(l.focus===-1||int(l.focus,3))
 &&int(l.marks,3)&&range(l.startRare,l.t)&&Array.isArray(l.fear)&&l.fear.length===4&&l.fear.every(x=>x===-10||range(x,l.t))
}
function validPhoto(p){
 if(!validScene(p)||!int(p.id,7)||!int(p.score,100))return false
 const v=evaluate(p)
 return v?.a.id===p.id&&v.a.pose===p.pose&&v.score===p.score&&
   (p.wild===undefined&&p.story===undefined&&p.light===undefined||v.story===p.story&&v.parts[4]===p.light)
}
function restore(raw){
 try{
  const s=JSON.parse(raw)
  if(![1,2].includes(s.v)||s.long!==true||!int(s.seed,4294967295)||!int(s.stage,3)||!int(s.film,60)||!int(s.total,5000)
    ||!int(s.credits,10)||!int(s.contracts,4)||!Array.isArray(s.found)||s.found.length>8||!s.found.every(x=>int(x,7))
    ||!Array.isArray(s.history)||s.history.length!==s.stage+Number(s.phase==='result')
    ||!s.history.every(a=>int(a.place,1)&&int(a.target,7)&&typeof a.ok==='boolean'&&int(a.best,100)))return null
  if(s.history.filter(a=>a.ok).length!==s.contracts||new Set(s.found).size!==s.found.length)return null
  if(s.v===2&&(!int(s.perks,7)||!int(s.project,projects.length-1)||
   !s.history.every(a=>int(a.acts,255)&&int(a.faces??0,255)&&(a.quiet===null||typeof a.quiet==='boolean')&&typeof a.rare==='boolean'&&typeof a.duo==='boolean')))return null
  const l=s.leg
  upgradeTrip(s)
  if(s.phase==='camp'){
   if(s.plan&&!prepare(s,s.plan.place,s.plan.g,s.plan.buy,s.plan.upgrade))delete s.plan
   return l===null?s:null
  }
  if(!['live','result'].includes(s.phase)||!validScene(l)||l.limit!==105||typeof l.blind!=='boolean'||!range(l.noise,100)
    ||!int(l.spent,60)||!Array.isArray(l.shots)||l.shots.length>l.spent||!l.shots.every(validPhoto)
    ||s.phase==='live'&&(!s.film||l.t>=l.limit))return null
  const r=routes(s)[l.place]
  if(s.v===2){
   if(!l.look){l.look=[-10,-10,-10,-10];l.held=0;l.observing=-1}
   if(!range(l.held,2)||!(l.observing===-1||int(l.observing,3)))return null
  }
  if(l.target!==r.target||l.sky!==r.sky||l.event!==r.event||l.z>maxZoom(l)||l.wild!==r.wild
    ||s.v===2&&(l.perks!==s.perks||l.trust!==r.trust||typeof l.swapped!=='boolean'||l.swapped&&!(s.perks&4))
    ||l.shots.some(p=>p.place!==l.place||p.sky!==l.sky||p.t>l.t||p.wild!==l.wild||
      p.trust!==l.trust||p.perks!==l.perks||!l.swapped&&p.gear!==l.gear))return null
  return s
 }catch{return null}
}
const api={species,gear,places,skies,events,stories,encounter,projects,upgrades,chooseProject,projectProgress,
 prepare,switchGear,noiseCost,watching,watchReady,portrait,action,create,routes,depart,frame,maxZoom,aim,tracks,track,subjects,covers,sunlight,
 evaluate,focus,shoot,tick,progress,finish,advance,won,restore,validPhoto}
if(typeof module==='object')module.exports=api
else root.SafariEngine=api
})(globalThis)
