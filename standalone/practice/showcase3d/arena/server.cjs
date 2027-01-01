const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {assets}=require('../server.cjs')

const base='/showcase3d/arena/'
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png'}

function assetMap(){
  const files=new Map()
  files.set('/live/prints.mjs',fs.readFileSync(path.join(__dirname,'../../live/prints.mjs')))
  for(const [url,bytes] of assets()){
    if(/^\/[a-z]+\.mjs$/.test(url)||[
      '/showcase3d/three.js','/showcase3d/THREE-LICENSE','/showcase3d/match.mjs',
      '/showcase3d/tape.mjs','/showcase3d/player/standee-print.png'
    ].includes(url))files.set(url,bytes)
  }
  const add=file=>files.set(base+file,fs.readFileSync(path.join(__dirname,file)))
  for(const file of fs.readdirSync(__dirname)){
    if(/^[a-z][\w-]*\.mjs$/.test(file)||file==='index.html'||file==='page.css')add(file)
  }
  for(const id of [1,3,10,37,38,39,40,41])add('prints/u'+id+'.png')
  return files
}

// 启动时一次性读取并锁定版本。请求地址仅用于内存表查询。
function route(files){
  const hash=createHash('sha256')
  for(const [url,bytes] of files)hash.update(url).update(bytes)
  const version=hash.digest('hex').slice(0,12)
  const health=JSON.stringify({ok:true,game:'practice-arena',version})
  return (method,pathOnly)=>{
    if(!['GET','HEAD'].includes(method))return {code:405}
    const url=pathOnly.split('?')[0]
    const key=['/',base.slice(0,-1),base].includes(url)?base+'index.html':url
    const body=key==='/health'?health:files.get(key)
    if(body==null)return {code:404}
    const type=key==='/health'?'application/json':mime[path.extname(key)]||'text/plain'
    return {code:200,type,body:method==='HEAD'?undefined:body}
  }
}

function openBattle(){
  const get=route(assetMap())
  return http.createServer((req,res)=>{
    const {code,type,body}=get(req.method,req.url)
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'")
    if(type)res.setHeader('Content-Type',type+(type==='image/png'?'':'; charset=utf-8'))
    res.writeHead(code)
    res.end(body)
  })
}

if(require.main===module)openBattle().listen(Number(process.argv[3]||18028),process.argv[2]||'127.0.0.1')
module.exports={assetMap,route,openBattle}
