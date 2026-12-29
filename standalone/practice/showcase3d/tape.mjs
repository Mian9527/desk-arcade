const version=1
const invalid=()=>{throw Error('这场录像缺拍、损坏或版本不兼容')}

function checksum(tape){
  let n=2166136261
  const raw=JSON.stringify(tape)
  for(let i=0;i<raw.length;i++)n=Math.imul(n^raw.charCodeAt(i),16777619)
  return n>>>0
}

export function saveTape({seed,spots,initial,frames,result}){
  const log={v:version,seed,spots,initial,frames:frames.map(({beat,after,actions})=>({beat,after,actions})),result}
  return JSON.stringify({...log,check:checksum(log)})
}

export function readTape(raw){
  let row
  try{row=JSON.parse(raw)}catch{return invalid()}
  if(row?.v!==version)return invalid()
  const {check,...log}=row
  const {seed,spots,initial,result}=log
  if(!Array.isArray(log.frames)||log.frames.length!==result?.beat||checksum(log)!==check)return invalid()
  const frames=log.frames.map(({beat,after,actions},i)=>{
    if(beat!==i+1||beat!==after.beat)return invalid()
    return {beat,before:i?log.frames[i-1].after:initial,after,fx:after.fx,turns:after.turns,actions}
  })
  return {seed,spots,initial,frames,result}
}
