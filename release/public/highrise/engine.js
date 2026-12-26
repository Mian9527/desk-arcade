'use strict'
const Highrise=(()=>{
 function start(n){
  if(!Number.isInteger(n)||n<1||n>4)throw Error('人数不符')
  const deck=Array.from({length:24},()=>Math.floor(Math.random()*6))
  const wind=deck.map(()=>Math.floor(Math.random()*7)-3)
  return {rules:2,wind,id:crypto.getRandomValues(new Uint32Array(4)).join('-'),deck,scores:Array(n).fill(0),step:0,turn:0,tower:[],finish:'',winner:null}
 }
 // name, width, height, tonnes, eccentricity, facade
 const types=[
  ['公寓',8,3,4,0,'#fa995c'],['泳池',10,3,10,1,'#36caed'],
  ['停车场',9,4,8,-1,'#91a9ca'],['吊车',10,2,5,3,'#ffbc36'],
  ['巨型广告牌',12,3,3,-2,'#ee6189'],['钟楼',4,6,6,0,'#71dfba']]
 const base={x:0,w:10}
 function check(s,{x,r}){
  if(!Number.isInteger(x)||Math.abs(x)>6||!Number.isInteger(r)||r<0||r>3)throw Error('吊臂超出范围')
  const type=s.current??s.deck[s.step], [,w,h,m,b]=types[type]
  const top=s.tower.at(-1)||base
  const block={type,x:top.x+x,r,w:r%2?h:w,h:r%2?w:h,m,b:[b,0,-b,0][r]}
  // Crosswind displaces a suspended load in half-grid increments.
  const wind=s.gust??s.wind?.[s.step]??0
  const drift=Math.sign(wind)*Math.round(Math.abs(wind)*block.h/m)/2
  block.x+=drift
  const floors=[...s.tower,block]
  let mass=0,moment=0,gap=Infinity,weak
  // Every joint carries all the floors above it.
  for(let i=floors.length-1;i>=0;i--){
   const a=floors[i],below=floors[i-1]||base
   mass+=a.m;moment+=a.m*(a.x+a.b)
   const left=Math.max(a.x-a.w/2,below.x-below.w/2)
   const right=Math.min(a.x+a.w/2,below.x+below.w/2)
   const center=moment/mass,d=Math.min(center-left,right-center)
   if(d<gap){gap=d;weak={floor:i+1,left,right,center}}
  }
  const reward=10+Math.abs(x+drift)*2+(r%2?3:0)
  return {block,weak,gap,wind,drift,reward,points:gap<=0?-15:reward}
 }
 function place(s,input){
  if(s.practice||s.finish||!input||Object.keys(input).sort().join()!=='r,x')throw Error('操作无效')
  const result=check(s,input)
  // Only inspect the load already played. Keep the evidence private until scoring.
  if(result.points<0&&s.tower.length&&s.last&&!options(s).length){
   const {seat,input,block}=s.last
   s.locks??=[]
   s.locks.push({step:s.step,seat,type:block.type,...input,next:result.block.type,wind:result.wind})
  }
  s.last={...result,seat:s.turn,input:{...input}}
  s.scores[s.turn]+=result.points
  s.tower.push(result.block)
  if(result.points<0){s.last.fallen=s.tower;s.tower=[]}
  s.turn=++s.step%s.scores.length
  if(s.step===24){
   s.review=s.locks||[]
   delete s.locks
   const high=Math.max(...s.scores)
   if(s.scores.length===1){
    s.winner=high>=320?0:null
    s.finish=s.winner===0?'挑战成功':'未达到 320 分'
   }else{
    const tied=s.scores.filter(v=>v===high).length>1
    s.winner=tied?null:s.scores.indexOf(high)
    s.finish=(tied?'并列第一':(s.winner+1)+' 号获胜')+' · '+high+' 分'
   }
  }
 }
 function bot(s,rand=Math.random){
  let best=-Infinity,move
  // Start with a level lift and sample four alternatives.
  for(let i=0;i<5;i++){
   const r=i?Math.floor(rand()*4):0
   const x=i?Math.floor(rand()*9)-4:0
   const {points,gap}=check(s,{x,r})
   if(i===0&&gap>=1&&rand()<.15)return {x,r}
   const score=points+Math.min(2,gap)*2+rand()*3
   if(score>best){best=score;move={x,r}}
  }
  return move
 }
 function options(s){
  const safe=[]
  for(let r=0;r<4;r++)for(let x=-6;x<=6;x++)
   if(check(s,{x,r}).points>0)safe.push({x,r})
  return safe
 }
 function retry(s,previous=false){
  const floors=s.last?.fallen,count=previous?2:1
  if(s.scores.length!==1||!floors||floors.length<count)throw Error('只能单人倒楼后练习')
  return {practice:true,tower:floors.slice(0,-count),current:floors.at(-count).type,gust:s.wind[s.step-count]}
 }
 // Rotate around the failing edge, then let individual pieces slide and hit the ground.
 function collapse({fallen,weak}){
  const cut=weak.floor-1,dir=weak.center<(weak.left+weak.right)/2?-1:1
  const pivot=dir<0?weak.left:weak.right
  let height=0,mass=0,y=0
  const centers=fallen.map((b,i)=>{
   if(i===cut)y=-height
   if(i>=cut)mass+=b.m
   height+=b.h
   return -height+b.h/2
  })
  const release=.42-.12*Math.min(1,Math.abs(weak.center-pivot)/2)
  function pose(i,time){
   if(i<cut)return [0,0,0]
   const b=fallen[i],dx=b.x-pivot,dy=centers[i]-y
   const angle=dir*.54*Math.min(1,time/release)**2
   const t=Math.max(0,time-release),spin=angle+dir*t*(1.1+4/b.m)
   const x=dx*(Math.cos(angle)-1)-dy*Math.sin(angle)+dir*t*(5+16/b.m)
   const drop=dx*Math.sin(angle)+dy*(Math.cos(angle)-1)+(height+10)*2.8*t*t
   const ground=-centers[i]-(Math.abs(Math.cos(spin))*b.h+Math.abs(Math.sin(spin))*b.w)/2
   const penetration=Math.max(0,drop-ground)
   const bounce=Math.min(1.4,6/b.m)*Math.sin(Math.min(Math.PI,penetration*5/(height+10)))
   return [x,Math.min(ground,drop)-bounce,spin*180/Math.PI]
  }
  return {dir,pivot,y,mass,pose}
 }
 function record(s,save){
  if(s.practice)throw Error('练习不计入记录')
  const seats=s.scores.map((_,i)=>i?'bot':'human')
  const action=s.last?{type:'place',seat:s.last.seat,input:s.last.input}:{type:'start'}
  save(action,{site:s,seats},s.finish||null)
 }
 return {start,types,place,check,bot,record,options,retry,collapse}

})()
if(typeof module!=='undefined')module.exports=Highrise
