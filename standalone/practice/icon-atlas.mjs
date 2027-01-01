// 图鉴、穿戴栏与 3D 仪表使用同一套格位。图集固定四行四列。
export function iconFrame(kind,id){
  const path='art/book-'+kind+'-'+Math.floor(id/16)+'.webp'
  return {src:typeof localArt==='undefined'?path:localArt[path],x:id%4,y:Math.floor(id/4)%4}
}

// 救场图集为三列五行，格位与选人顺序独立。
const cueSlots=[0,1,2,3,4,5,6,7,8,36,37,38,39,40,41]
export const cueSheet='art/cues.png'
export const cueSlot=id=>cueSlots.indexOf(id)
export function cueStyle(slot){
  return 'background-size:305% 508%;background-position:'+slot%3*50+'% '+Math.floor(slot/3)*25+'%'
}
