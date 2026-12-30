// 图鉴、穿戴栏与 3D 仪表使用同一套格位。图集固定四行四列。
export function iconFrame(kind,id){
  const path='art/book-'+kind+'-'+Math.floor(id/16)+'.webp'
  return {src:typeof localArt==='undefined'?path:localArt[path],x:id%4,y:Math.floor(id/4)%4}
}
