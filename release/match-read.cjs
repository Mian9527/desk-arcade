'use strict'
// Offline, privileged reader only. The complete track must never reach a seat socket.
const {DatabaseSync}=require('node:sqlite')
const {inflateSync}=require('node:zlib')
const {restore}=require('./public/match-steps.js')
function readMatch(file,id){
  const db=new DatabaseSync(file,{readOnly:true})
  try{
    const film=db.prepare('SELECT game,complete FROM replay_index WHERE session=?').get(id)
    if(!film)throw Error('没有已归档的对局')
    const frames=[]
    for(const {part,data} of db.prepare('SELECT part,data FROM replay_blocks WHERE session=? AND seat=-1 ORDER BY part').iterate(id)){
      if(part!==frames.length)throw Error('缺少步骤 '+frames.length)
      frames.push(JSON.parse(inflateSync(data)))
    }
    const result=restore(frames)
    if(result.id!==id||result.game!==film.game||!!film.complete!==result.complete)throw Error('对局记录不完整')
    return result
  }finally{db.close()}
}
module.exports={readMatch}
if(require.main===module){
  const [file,id]=process.argv.slice(2)
  if(!file||!id)throw Error('用法：node match-read.cjs history.sqlite 对局ID')
  const replay=readMatch(file,id)
  for(const row of replay.frames)console.log(JSON.stringify(row))
  if(!replay.complete)console.error('未完成对局，最后步骤',replay.last.seq)
}
