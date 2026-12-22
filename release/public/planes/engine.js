'use strict'
const Planes=(()=>{
  function plane(head,dir){
    const cells=[]
    for(let [x,y] of [[0,0],[-2,1],[-1,1],[0,1],[1,1],[2,1],[0,2],[-1,3],[0,3],[1,3]]){
      for(let i=0;i<dir;i++) [x,y]=[-y,x]
      x+=head%10
      y+=Math.floor(head/10)
      if(x<0||x>=10||y<0||y>=10)return null
      cells.push(y*10+x)
    }
    return cells
  }
  const valid=f=>f.every(Boolean)&&new Set(f.flat()).size===10*f.length
  const indices=Array.from({length:100},(_,i)=>i)
  const shapes=indices.flatMap(h=>[0,1,2,3].map(d=>plane(h,d))).filter(Boolean)
  const pick=a=>a[Math.floor(Math.random()*a.length)]
  function random(){
    const fleet=[]
    while(fleet.length<3){
      const possible=shapes.filter(p=>valid([...fleet,p]))
      if(possible.length)fleet.push(pick(possible))
      else fleet.length=0
    }
    return fleet
  }
  function choose(shots){
    const open=indices.filter(i=>!shots[i])
    const heads=shapes.filter(([h,...body])=>!shots[h]&&
      body.some(i=>shots[i]==='hit')&&body.every(i=>!shots[i]||shots[i]==='hit')).map(p=>p[0])
    return pick(heads.length&&Math.random()<.45?heads:open)
  }
  function isFleet(f){
    return Array.isArray(f)&&f.length===3&&
      f.every(p=>Array.isArray(p)&&p.length===10&&shapes.some(s=>s.every((v,i)=>v===p[i])))&&valid(f)
  }
  function review(fleet,notes){
    const correct=new Set(),wrong=new Set()
    for(const i of notes){
      const body=fleet.some(p=>p.indexOf(i)>0)
      if(body)correct.add(i)
      else wrong.add(i)
    }
    return {correct,wrong}
  }
  function editMark(notes,i,color){
    if(!indices.includes(i)||![0,1,2].includes(color))return false
    if(notes.get(i)===color)notes.delete(i)
    else notes.set(i,color)
    return true
  }
  const stepMs=60000
  function start(mine,enemy){
    if(!isFleet(mine)||!isFleet(enemy))throw Error('布阵无效')
    return {
      shots:[Array(100).fill(null),Array(100).fill(null)],turn:0,winner:null,
      deadline:Date.now()+stepMs,
      expire(){
        if(this.winner!==null||Date.now()<this.deadline)return false
        const side=this.turn,index=pick(indices.filter(i=>!this.shots[side][i]))
        return {side,index,result:this.resolveShot(side,index)}
      },
      notes:new Map(),
      get markOrder(){return new Set(this.notes.keys())},
      get marks(){return new Set([...this.markOrder].filter(i=>!this.shots[0][i]))},
      get markedShots(){return new Set([...this.markOrder].filter(i=>this.shots[0][i]))},
      toggleMark(i,color=0){
        if(this.winner!==null||this.turn!==0||this.shots[0][i])return false
        return editMark(this.notes,i,color)
      },
      fire(side,i){
        if(this.winner!==null||Date.now()>=this.deadline||side!==this.turn||!indices.includes(i)||this.shots[side][i])return false
        return this.resolveShot(side,i)
      },
      resolveShot(side,i){
        const fleet=side===0?enemy:mine
        const result=fleet.some(p=>p[0]===i)?'head':fleet.some(p=>p.includes(i))?'hit':'miss'
        this.shots[side][i]=result
        if(fleet.every(p=>this.shots[side][p[0]])){
          this.winner=side
          this.deadline=null
        }else{
          this.turn=1-side
          this.deadline=Date.now()+stepMs
        }
        return result
      }
    }
  }
  return {plane,isFleet,valid,random,choose,start,review,editMark}
})()
if(typeof module!=='undefined')module.exports=Planes
