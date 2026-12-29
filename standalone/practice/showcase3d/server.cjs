const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')

// 本机样板入口与正式练习场完全分开。只提供本局用到的本地模块和图片。
function assets(){
  const files=new Map()
  const include=(url,file)=>files.set(url,fs.readFileSync(file))
  const game=path.dirname(__dirname)
  const office=path.resolve(game,'../../release/public/office')
  for(const file of fs.readdirSync(__dirname)){
    if(/^[a-z][\w-]*\.(?:mjs|html|css)$/.test(file))include('/showcase3d/'+file,path.join(__dirname,file))
  }
  const studio=path.join(__dirname,'player')
  for(const dir of ['','standee/']){
    for(const file of fs.readdirSync(path.join(studio,dir))){
      if(/^[a-z][\w-]*\.(?:mjs|html|css)$/.test(file)||(!dir&&file==='standee-print.png')){
        include('/showcase3d/player/'+dir+file,path.join(studio,dir,file))
      }
    }
  }
  for(const file of ['three.js','THREE-LICENSE'])include('/showcase3d/'+file,path.join(office,file))
  for(const name of ['rules','roster','rivals','duets','archive','fight','perks','journey','gear','honors','studio','commentary']){
    include('/'+name+'.mjs',path.join(game,name+'.mjs'))
  }
  for(const name of ['cast','guests','animals'])include('/art/'+name+'.webp',path.join(game,'art',name+'.webp'))
  return files
}

function openArena(){
  const files=assets()
  // 原公仔入口维持先前的圆脸版本。独立立牌只读取自身的透明画稿。
  files.set('/showcase3d/player/head.mjs',files.get('/showcase3d/player/previous-head.mjs'))
  const hash=createHash('sha256')
  for(const [name,bytes] of files)hash.update(name).update(bytes)
  const version=hash.digest('hex').slice(0,12)
  const status=JSON.stringify({ok:true,game:'practice-showcase3d',version})
  const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'}
  return http.createServer((req,res)=>{
    const url=req.url.split('?')[0]
    const key=['/','/showcase3d','/showcase3d/'].includes(url)?'/showcase3d/index.html':
      ['/showcase3d/player/standee','/showcase3d/player/standee/'].includes(url)?'/showcase3d/player/standee/index.html':
      ['/showcase3d/player','/showcase3d/player/'].includes(url)?'/showcase3d/player/index.html':url
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end()
    if(key==='/health')return res.writeHead(200,{'Content-Type':'application/json'}).end(status)
    if(!files.has(key))return res.writeHead(404).end()
    const ext=path.extname(key)
    const type=(mime[ext]||'text/plain')+(mime[ext]?.startsWith('image/')?'':'; charset=utf-8')
    res.setHeader('Content-Type',type)
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; object-src 'none'")
    return res.end(files.get(key))
  })
}

if(require.main===module)openArena().listen(Number(process.argv[3]||18027),process.argv[2]||'127.0.0.1')
module.exports={openArena,assets}
