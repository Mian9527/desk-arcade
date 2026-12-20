'use strict';
// Every stop on an animal's route is derived from the same local field seed.
// Seeking to an album frame, reloading a save and ticking at different frame rates agree.
(function(root){
const {sin,cos,PI}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const lerp=(a,b,t)=>a+(b-a)*t
function mix(seed,index){
 let n=(seed+Math.imul(index+1,0x9e3779b9))>>>0
 n=Math.imul(n^(n>>>16),0x21f0aaad)
 n=Math.imul(n^(n>>>15),0x735a2d97)
 return (n^(n>>>15))>>>0
}
const profiles=[
 // Field sign, new behaviour, Field sign, typical pace, gait, ecology note.
 ['挺颈','啃草','嗅草',44,5,'清晨常走到嫩草边。留出鹿角上方的空间，啃草时把画面稍向前移。'],
 ['伏低','嗅迹','缓步',88,10,'黄昏与星夜更活跃。前腿贴地后即将跃扑，低头摆尾是在辨认气味。'],
 ['侧听','洗脸','坐起',78,9,'草尖抖动时会警觉。立起后用前爪擦脸，放大观察眼睛和耳朵。'],
 ['听风','刨地','抬蹄',50,6,'沿金色蹄印进入林间。停步抬蹄时看前脚，等草屑飞起再拍。'],
 ['屈膝','啄鱼','盯水',42,4,'盯住水面后会弯颈啄鱼。鱼鳞闪光时，喙和水花要一起入镜。'],
 ['吐泡','抱贝','翻身',84,7,'水泡消散时会探头，翻身仰泳后露出贝壳。雨天也很活跃。'],
 ['抖羽','倒立觅食','压颈',58,6,'浅滩水草间会倒立觅食。尾羽翘起时别把水线裁掉。'],
 ['蓄势','理羽','回颈',46,4,'金色蹼印通向静水。长颈向后弯曲，喙掠过背羽时最动人。']
]
const stories=[
 {name:'草间追逐',ids:[1,2],sign:'草丛窸窣',action:'赤狐扑向草丛，雪兔腾空躲闪'},
 {name:'同食新芽',ids:[0,2],sign:'嫩叶摇动',action:'梅花鹿低下头，雪兔在旁探听'},
 {name:'鱼群惊起',ids:[4,5],sign:'鱼鳞闪光',action:'水獭把鱼赶出水面，丹顶鹤俯身啄鱼'},
 {name:'破浪而起',ids:[5,6],sign:'水纹聚拢',action:'水獭探出头，绿头鸭沿波纹振翅'}
]
const poses=[[0,0],[1,0],[1,0],[0,0]]
const moving=['缓行','小跑','蹦跳','巡视','涉水','潜游','划水','巡游']
const activeSky=[0,2,3,2,0,1,1,3]
function schedule(l){
 const start=13+mix(l.wild,1)%4
 const duration=4.6+(l.perks&1?2:0)+(l.trust===1?.6:0)
 return Array.from({length:4},(_,j)=>{
  const id=2*l.place+((mix(l.wild,2)+j)%2)
  const seed=mix(l.wild,3+j)
  const x=680+seed%92
  const y=[567,476,513,570][id]+seed%17-8
  const at=start+j*25+((seed>>>9)%3)
  return {...stories[id],id,x,y,dir:seed&128?-1:1,at,end:at+duration}
 })
}
function crossing(e,slot,t){
 const f=clamp((t-e.at)/(e.end-e.at)), chasing=e.id===0||e.id===3
 const run=chasing?(ease((f-.15)/.64)-.5)*58:0
 const x=e.x+e.dir*((slot?1:-1)*(chasing?98:92)+run)
 const y=e.y+(slot?1:-1)*(chasing?-20:36)
 const strength=sin(PI*clamp((f-(slot?.06:.12))/.8))
 return {x,y,dir:chasing||slot===0?e.dir:-e.dir,power:Math.max(.07,strength),moving:chasing&&f>.18&&f<.82}
}
function lane(l,i,x){
 return [417,612,520,546][i]+sin(x/150+i)*13+l.place*22
}
function itinerary(l,i,meetings){
 const id=l.place*4+i, seed=mix(l.wild,20+i)
 const roll=n=>mix(seed,n)/4294967296
 const speed=profiles[id][3]*(activeSky[id]===l.sky?1.27:l.sky===1?.84:1)
 const pauses=[],first=[822,502,1154,249][i]
 pauses.push({at:-1,end:0,x:first,y:lane(l,i,first),type:'entry'})
 let n=0,last=first
 function patrol(until){
  while(true){
   const k=10+n*7,previous=pauses.at(-1)
   const duration=2.3+roll(k+1)*1.05+(l.sky===1&&!l.place?.6:0)
   const travel=(2.8+roll(k)*2.8)*profiles[id][3]/speed
   const at=previous.end+travel,end=at+duration
   if(end>until)return
   // Alternate outer and inner routes. Regular sheltered stops ensure both
   // displays can be observed even on the busiest crossing days.
   const open=n%3!==1
   let x=open?550+roll(k+2)*365:(last>720?221:1112)+roll(k+2)*68
   if(Math.abs(x-last)<90)x=x>727?574:887
   // Long detours shorten the step, not the resting/photography window.
   const maxTravel=travel*Math.min(127,speed*1.6)
   x=last+Math.sign(x-last)*Math.min(maxTravel,Math.abs(x-last))
   if(x>355&&x<505)x=last>480?524:317
   if(x>957&&x<1105)x=last<1000?915:1134
   const y=lane(l,i,x)+(roll(k+3)-.5)*(l.place?46:61)
   const action=(n+(seed&1))%2
   const dir=roll(k+4)<.3?(x>710?-1:1):Math.sign(x-last)||1
   pauses.push({at,end,x,y,dir,action,type:'stop'})
   last=x;n++
  }
 }
 for(const e of meetings){
  patrol(e.at-4)
  const slot=e.ids.indexOf(id)
  if(slot!==-1){
   const a=crossing(e,slot,e.at),b=crossing(e,slot,e.end)
   pauses.push({type:'meeting',e,slot,action:poses[e.id][slot],at:e.at,end:e.end,...a,exit:b})
   last=b.x
  }else{
   // Leave space in the centre of the clearing when another pair gathers.
   const x=last>720?1126+roll(n+55)*54:217+roll(n+55)*70
   pauses.push({at:e.at,end:e.end,x,y:lane(l,i,x),dir:x<720?1:-1,type:'watch'})
   last=x
  }
 }
 patrol(114)
 pauses.push({at:120,end:125,x:725,y:lane(l,i,725),type:'watch',dir:1})
 return pauses
}
const cache=new Map()
function plan(l){
 const key=[l.wild,l.place,l.sky,l.perks&1,l.trust].join('/')
 if(!cache.has(key)){
  const meetings=schedule(l)
  if(cache.size>=24)cache.delete(cache.keys().next().value)
  cache.set(key,{meetings,paths:[0,1,2,3].map(i=>itinerary(l,i,meetings))})
 }
 return cache.get(key)
}
function encounter(l){
 if(l.wild==null)return null
 const e=plan(l).meetings.find(m=>m.end>l.t&&m.at<(l.limit||105))
 if(!e)return null
 const until=e.at-l.t
 return {...e,until,warning:until<=5,active:until<=0,broken:e.ids.some(id=>l.t-l.fear[id%4]<4.5)}
}
function sample(nodes,t,id){
 const k=nodes.findIndex(p=>p.end>t), next=nodes[k]
 const profile=profiles[id],i=id%4
 if(t<next.at){
  const last=nodes[k-1].exit||nodes[k-1]
  const f=(t-nodes[k-1].end)/(next.at-nodes[k-1].end)
  const u=.12*f+.88*ease(f), arc=sin(PI*f)
  const x=lerp(last.x,next.x,u),y=lerp(last.y,next.y,u)+arc*[9,-18,21,-10][i]
  const cue=next.at-t<1.12&&next.action!=null
  const dir=next.x>=last.x?1:-1
  const accel=ease((t-nodes[k-1].end)/.38),brake=ease((next.at-t)/.38)
  const turn=Math.max(last.dir&&dir!==last.dir?1-accel:0,next.dir!==dir?1-brake:0)
  return {x,y,dir,move:true,pose:cue?profile[next.action*2]:moving[id],turn,stride:accel*brake,
   ready:cue?ease(1-(next.at-t)/1.12):0,next:cue?next.action:null}
 }
 const following=nodes[k+1],entry=nodes[k-1].exit||nodes[k-1]
 const arrive=next.dir!==Math.sign(next.x-entry.x)?1-ease((t-next.at)/.38):0
 const leave=following&&next.dir!==Math.sign(following.x-(next.exit||next).x)?1-ease((next.end-t)/.38):0
 const turn=Math.max(arrive,leave)
 if(next.type==='watch')return {x:next.x,y:next.y,dir:next.dir,move:false,turn,pose:id<4?'望风':'随波'}
 const f=clamp((t-next.at)/(next.end-next.at))
 const pos=next.e?crossing(next.e,next.slot,t):next
 return {x:pos.x,y:pos.y,dir:pos.dir,move:!!pos.moving,action:next.action,
  power:pos.power??Math.pow(sin(PI*f),.82),pose:null,meeting:next.e?.id,turn}
}
// A quiet, attentive subject pauses in place, then rejoins its existing route
// before the next encounter. Each animal can respond just once at a station.
function observed(nodes,t,id,at){
 const since=t-at
 if(at==null||at<0||since<0||since>=4.8)return sample(nodes,t,id)
 const adjusted=t-Math.min(2.1,since)*(1-ease((since-2.1)/2.7))
 const pos=sample(nodes,adjusted,id)
 if(since<2.1){
  pos.move=false;pos.turn=Math.min(ease(since/.33),ease((2.1-since)/.33))
  pos.pose='对视';pos.action=null;pos.gazing=true;pos.next=null
 }
 return pos
}
function subjects(l,species){
 const {paths}=plan(l),out=[]
 for(let i=0;i<(l.marks===3?4:3);i++){
  const id=i+4*l.place, a=species[id],nodes=paths[i]
  const s=observed(nodes,l.t,id,l.look?.[i])
  const since=l.t-l.fear[i],scared=since<4.5
  const phase=l.t*(scared?17:profiles[id][4])
  if(scared){
   const origin=observed(nodes,l.fear[i],id,l.look?.[i])
   const retreat=origin.x>700?-1:1
   const distance=[184,244,258,201][i]
   const f=since/4.5
   const hiding=clamp((f-.47)*2)
   const offset=ease(f/.42)*(1-ease((f-.48)/.52))
   s.x=lerp(s.x,origin.x+distance*retreat,offset)
   s.y=lerp(s.y,origin.y+(i%2?-38:42),offset)
   s.dir=hiding?-retreat:retreat
   s.action=null;s.pose=f<.47?'受惊':'试探';s.move=true;s.next=null;s.gazing=false
   s.turn=1-ease(Math.abs(f-.47)/.09);s.stride=1
  }
  const special=s.action!=null||s.gazing===true,pulse=s.action===0?s.power:0,alt=s.action===1?s.power:0
  const ready=scared?0:s.ready||0
  const crouch=ready*(s.next===0?1:0)
  const travel=s.move?(s.stride??1)*Math.max(0,sin(phase)):0
  const leap=id===2?18*travel+(s.meeting===0?23*pulse:0):id===1?pulse*44-crouch*8:id===6&&s.meeting===3?pulse*12:0
  const pose=s.action!=null?(s.action===0?a.pose:profiles[id][1]):s.pose
  out.push({...a,i,x:s.x,y:s.y-leap,ground:s.y+a.h*.47,dir:s.dir,phase,scared,special,pulse,bend:alt,ready,crouch,
   turn:s.turn||0,stride:s.stride??1,gazing:!!s.gazing,
   next:s.next==null?'':s.next===0?a.pose:profiles[id][1],move:s.move,pose,meeting:scared?undefined:s.meeting})
 }
 return out.sort((a,b)=>a.y-b.y)
}
const api={mix,profiles,stories,schedule,encounter,subjects}
if(typeof module==='object')module.exports=api
else root.SafariEcology=api
})(globalThis)
