import {buildMatch} from '../match.mjs'
import {readTape,saveTape} from '../tape.mjs'

// 观战始终重看同一场比赛。保存每拍的决策、结果和完整局面，播放操作只移动时间轴。
const game='practice',mode='mirror-8v8',rules=2,seed=23
const id=game+'-'+mode+'-v'+rules+'-'+seed
const metadata={id,game,mode,rules,controllers:['cpu','cpu']}

function read(raw){
  try{
    const {id,game,mode,rules,controllers,...tape}=JSON.parse(raw)
    if(JSON.stringify({id,game,mode,rules,controllers})!==JSON.stringify(metadata)||tape.seed!==seed)
      throw Error('这场录像不属于当前赛程')
    return readTape(JSON.stringify(tape))
  }catch(cause){
    throw Error('录像缺拍、损坏或版本不匹配，原记录已保留。',{cause})
  }
}

export function openRecording(store,sandbox=''){
  const key=id+(sandbox?'/'+sandbox:'')
  let raw
  try{raw=store?.getItem(key)}catch{store=null}
  if(raw!=null)return {key,match:read(raw),saved:true,replayed:true}
  const match=buildMatch(seed)
  const encoded=JSON.stringify({...metadata,...JSON.parse(saveTape(match))})
  try{store?.setItem(key,encoded)}catch{store=null}
  return {key,match,saved:!!store,replayed:false}
}
