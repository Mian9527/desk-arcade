// 图鉴、穿戴栏与 3D 仪表使用同一套格位。图集固定四行四列。
export function iconFrame(kind,id){
  const path='art/book-'+kind+'-'+Math.floor(id/16)+'.webp'
  return {src:typeof localArt==='undefined'?path:localArt[path],x:id%4,y:Math.floor(id/4)%4}
}

// 只解析当前在图鉴中可见的素材。锁图和已解锁的异画不共享编号。
export function gallerySource(data,limits){
  if(!limits.hdPerk)return
  let kind,id
  if(data.profile!=null){kind='profile';id=data.profile}
  else if(data.print!=null && Number(data.print)<54){kind='profile';id=data.print}
  else if(data.traitId!=null){kind='trait';id=data.traitId}
  else if(data.traitIcon!=null){kind='trait';id=Number(data.traitIcon)+3}
  else if(data.parallelId!=null){kind='parallel';id=data.parallelId}
  else for(const key of ['perk','gear','duet','weapon']){
    if(data[key+'Icon']!=null){kind=key;id=data[key+'Icon'];break}
  }
  if(!kind||!Number.isInteger(Number(id))||Number(id)<0)return
  const original=kind==='gear'||(kind==='perk'&&Number(id)<Number(limits.hdPerk))
  return 'art/full-'+kind+'-'+id+(original?'.png':'.webp')
}

// 救场图集为三列五行，格位与选人顺序独立。
const cueSlots=[0,1,2,3,4,5,6,7,8,36,37,38,39,40,41]
export const cueSheet='art/cues.png'
export const cueSlot=id=>cueSlots.indexOf(id)
export function cueStyle(slot){
  return 'background-size:305% 508%;background-position:'+slot%3*50+'% '+Math.floor(slot/3)*25+'%'
}
