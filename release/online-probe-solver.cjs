// Branch only on cells reached by a ray. Each ray has to end at the observed
// port, and its accumulated colors must stay a subset of the observed mask.
const {trace,port}=require('./public/probe/optics.js')
function countSolutions(stars,budget={remaining:1000000}){
  const hits=Array.from({length:20},(_,i)=>({n:i+1,...trace(i+1,stars)}))
    .filter(h=>h.n<h.exit).sort((a,b)=>a.mask-b.mask)
  const grid=new Int8Array(25).fill(-1),left=[0,0,0]
  stars.forEach((star,i)=>{if(star)left[i%3]++})
  let count=0
  function ray(k,x,y,dx,dy,mask){
    if(count>1)return
    if(--budget.remaining<0)throw Error('这张星图校验过于复杂，请调整镜星')
    x+=dx
    y+=dy
    const h=hits[k]
    if(x<0||x>4||y<0||y>4){
      const [a,b]=port(h.exit)
      if(x!==a||y!==b||mask!==h.mask)return
      if(k+1<hits.length)return ray(k+1,...port(hits[k+1].n),0)
      // Unreachable cells can take either orientation if a mirror remains.
      const unused=left[0]+left[1]+left[2]
      if(!unused)count++
      else if(grid.filter(v=>v===-1).length>=unused)count=2
      return
    }
    const cell=5*y+x,v=grid[cell]
    if(v<=0){
      grid[cell]=0
      ray(k,x,y,dx,dy,mask)
      grid[cell]=v
    }
    if(!v)return
    for(let c=0;c<3;c++){
      if(!(h.mask&(1<<c)))continue
      const next=mask|(1<<c)
      if(v>0){
        if(v===1+2*c)ray(k,x,y,-dy,-dx,next)
        if(v===2+2*c)ray(k,x,y,dy,dx,next)
      }else if(left[c]){
        left[c]--
        grid[cell]=1+2*c
        ray(k,x,y,-dy,-dx,next)
        grid[cell]++
        ray(k,x,y,dy,dx,next)
        grid[cell]=-1
        left[c]++
      }
    }
  }
  ray(0,...port(hits[0].n),0)
  return count
}
module.exports=countSolutions

// Try flips first, then short moves. Share one search budget across candidates.
module.exports.suggest=function suggest(stars){
  const choices=[],budget={remaining:1000000}
  const ids=stars.flatMap((s,i)=>s?[i]:[])
  const occupied=new Set(ids.map(id=>stars[id].cell))
  function check(changes){
    const candidate=stars.slice()
    for(const {id,cell,flip} of changes)candidate[id]={cell,flip}
    try{
      if(countSolutions(candidate,budget)===1)choices.push(changes)
    }catch(error){
      if(budget.remaining>=0)throw error
      return true
    }
    return choices.length===3
  }
  const flips=ids.map(id=>({id,cell:stars[id].cell,flip:1-stars[id].flip}))
  const moves=[]
  ids.forEach(id=>{
    const {cell:from,flip}=stars[id]
    for(let cell=0;cell<25;cell++){
      if(occupied.has(cell))continue
      const distance=Math.abs(from%5-cell%5)+Math.abs(Math.floor(from/5)-Math.floor(cell/5))
      moves.push({change:{id,cell,flip},distance})
    }
  })
  moves.sort((a,b)=>a.distance-b.distance)
  for(const change of [...flips,...moves.map(m=>m.change)]){
    if(check([change]))break
  }
  if(!choices.length&&budget.remaining>0){
    pairs: for(const a of flips)for(const b of flips){
      if(a.id<b.id&&check([a,b]))break pairs
    }
  }
  if(!choices.length){
    // A verified arrangement for every supported inventory, even if local search ran out.
    const fallback=ids.map((id,cell)=>({id,cell,flip:0}))
    budget.remaining=1000000
    check(fallback.filter(s=>stars[s.id].cell!==s.cell||stars[s.id].flip!==s.flip))
  }
  return choices
}
