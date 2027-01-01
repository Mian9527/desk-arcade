const originals=new Set([1,3,10,37,38,39,40,41])

export const sleeves=[
  'M139 205 Q93 194 57 207 Q20 227 14 303 L23 332 Q38 291 86 280 Q123 269 139 205Z',
  'M139 205 Q186 194 222 207 Q259 227 265 303 L256 332 Q241 291 193 280 Q156 269 139 205Z'
]

// 以原画指节为中心，切出拳头和红色腕甲。
export const mechFists=[
  {x:105,y:264,cut:'M80 227 Q96 209 117 225 L125 249 L123 257 L128 265 L120 282 Q104 295 91 281 L86 266 Q71 256 80 227Z'},
  {x:279,y:264,cut:'M304 227 Q288 209 267 225 L259 249 L261 257 L256 265 L264 282 Q280 295 293 281 L298 266 Q313 256 304 227Z'}
]
// 红羽在破壳时展开，普攻收拳时轻震。
export const wingPods=[
  {x:51,y:212,cut:'M37 219 L42 205 Q53 190 62 201 Q70 209 56 218 L53 222 L58 236 L54 253 L52 274 L43 301 L40 320 L16 345 L9 335 L9 242 L28 237 Z'},
  {x:333,y:212,cut:'M347 219 L342 205 Q331 190 322 201 Q314 209 328 218 L331 222 L326 236 L330 253 L332 274 L341 301 L344 320 L368 345 L375 335 L375 242 L356 237 Z'}
]

// 只取中分假发，耳朵和墨镜始终留在柴犬脸上。
export const wigCut='M50 62 L78 53 Q94 58 117 31 L133 16 L155 16 L163 21 L174 15 L200 17 Q218 50 241 54 L265 63 L265 122 L230 121 Q233 95 212 85 Q197 80 190 60 Q164 65 139 60 Q132 82 115 85 Q89 94 87 122 H49Z'
export const shortFur=[
  ['#211326','M82 101 L86 65 L102 35 L125 39 L140 24 L141 33 L160 16 L162 28 L187 20 L183 32 L203 30 L219 45 L236 91 L212 84 L190 57 L136 57 L114 83Z'],
  ['#b35b1b','M86 91 L94 60 L108 41 L126 44 L136 34 L135 42 L157 25 L156 35 L180 26 L174 38 L200 34 L214 49 L231 89 L204 76 L191 56 L137 56 L109 83Z'],
  ['#ffad2d','M89 87 L101 62 L113 49 L119 54 L141 40 L139 50 L162 34 L159 44 L179 37 L175 46 L197 40 L210 58 L225 85 L203 81 L184 61 L140 61 L116 81Z'],
  ['#ffda80','M121 62 L136 52 L134 58 L151 48 L146 57 L165 48 L161 56 L181 49 L176 59 L191 56 L180 67 L139 66Z']
]

// u15 原稿 325 × 420。两片钳瓣共享根部，分别绕各自的钳节转动。
export const pincers=[
  {x:81,y:199,edges:[
    'M12 205 Q38 163 85 175 L103 184 Q80 191 90 213 Q110 225 119 244 L137 258 Q121 282 72 283 L11 264Z',
    'M100 182 Q151 184 143 236 L136 256 Q122 216 87 215 Q81 192 100 182Z']},
  {x:245,y:199,edges:[
    'M312 203 Q294 165 245 173 L222 184 Q249 184 251 215 Q224 231 210 257 Q228 283 266 283 L317 266Z',
    'M226 183 Q195 197 198 238 L207 256 Q225 216 251 215 Q253 184 226 183Z']}
]

// 沿鸽子导演的三根指尖分开信封和手，平面卡与立牌共用同一轮廓。
export const letterCut='M224 102 L306 75 L327 137 L311 145 Q296 118 283 128 Q280 131 282 139 Q263 131 264 151 Q254 151 253 161 L242 162 Z'

// 沿两手指尖补回球衣，街球离手时保留原画的手和外轮廓。
export const jersey='M108 201 Q128 175 162 178 Q196 178 215 201 Q195 191 197 209 L207 217 Q188 212 198 228 L210 236 Q188 230 198 246 L211 253 Q190 252 201 266 L212 267 Q164 321 111 267 L126 266 Q137 252 114 253 L128 247 Q140 230 116 236 L128 228 Q140 212 116 217 L127 209 Q132 191 108 201Z'

export const printTier=u=>(u.id===0||u.id===1||u.id===2||u.id===3||u.id===4||u.id===5||u.id===6||u.id===7||u.id===8||u.id===9||u.id===10&&!u.chick&&!u.summon||u.id===11)&&(u.star===2||u.star===3)?u.star:1
export const printKey=(id,tier)=>tier===1?id:id+':'+tier

export function printPath(id,star=1){
  if(id===11&&(star===2||star===3))return 'art/goose-'+star+'.webp'
  if(id===10&&(star===2||star===3))return 'art/shell-'+star+'.webp'
  if(id===9&&(star===2||star===3))return 'art/referee-'+star+'.webp'
  if(id===8&&(star===2||star===3))return 'art/dragon-'+star+'.webp'
  if(id===7&&(star===2||star===3))return 'art/ram-'+star+'.webp'
  if(id===6&&(star===2||star===3))return 'art/melon-'+star+'.webp'
  if(id===5&&(star===2||star===3))return 'art/bottle-'+star+'.webp'
  if(id===4&&(star===2||star===3))return 'art/lei-'+star+'.webp'
  if(id===3&&(star===2||star===3))return 'art/horse-'+star+'.webp'
  if(id===2&&(star===2||star===3))return 'art/voice-'+star+'.webp'
  if(id===1&&(star===2||star===3))return 'art/emperor-'+star+'.webp'
  if(id===0&&(star===2||star===3))return 'art/rookie-'+star+'.webp'
  if(id===54)return 'art/u54.svg'
  if(!Number.isInteger(id)||id<0||id>53)throw new RangeError('未知立牌编号')
  if(id===0)return 'showcase3d/player/standee-print.png'
  return originals.has(id)?'showcase3d/arena/prints/u'+id+'.png':'art/u'+id+'.webp'
}

// 单文件版用资源表中的 Blob URL。网页版相对模块取图，也可从 /practice/ 子路径进入。
export async function loadPrint(id,urls={},ImageAsset=Image,star=1){
  const path=printPath(id,star)
  const image=new ImageAsset()
  image.decoding='async'
  image.src=urls[path]??new URL('../'+path,import.meta.url).href
  await image.decode()
  return image
}
