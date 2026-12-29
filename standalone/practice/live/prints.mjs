const originals=new Set([1,3,10,37,38,39,40,41])

export function printPath(id){
  if(id===54)return 'art/u54.svg'
  if(!Number.isInteger(id)||id<0||id>53)throw new RangeError('未知立牌编号')
  if(id===0)return 'showcase3d/player/standee-print.png'
  return originals.has(id)?'showcase3d/arena/prints/u'+id+'.png':'art/u'+id+'.webp'
}

// 单文件版用资源表中的 Blob URL。网页版相对模块取图，也可从 /practice/ 子路径进入。
export async function loadPrint(id,urls={},ImageAsset=Image){
  const path=printPath(id)
  const image=new ImageAsset()
  image.decoding='async'
  image.src=urls[path]??new URL('../'+path,import.meta.url).href
  await image.decode()
  return image
}
