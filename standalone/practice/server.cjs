const http=require('node:http')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {readOnlineAssets}=require('./assets.cjs')
const {build}=require('./portable.cjs')
const {gzipSync}=require('node:zlib')
const types={'.html':'text/html; charset=utf-8','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.svg':'image/svg+xml',
  '.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'}

function route(){
  const assets=readOnlineAssets()
  const hash=createHash('sha256')
  for(const [name,bytes] of assets)hash.update(name).update(bytes)
  const health=JSON.stringify({ok:true,game:'practice',version:hash.digest('hex').slice(0,12)})
  // 首页一次加载所有资源，避免慢网络下动态导入和贴图请求耗尽 3D 准备时间。
  // /index.html 仍保留原模块入口，两个入口和离线版使用同一份清单。
  const home=Buffer.from(build(assets))
  const zipped=gzipSync(home,{level:1})
  return (method,url,acceptEncoding='')=>{
    if(method!=='GET'&&method!=='HEAD')return {code:405}
    const [pathname]=url.split('?')
    if(pathname==='/'){
      const gzip=acceptEncoding.split(',').some(item=>{
        const [format,quality]=item.trim().split(/\s*;\s*q\s*=\s*/i)
        return format.toLowerCase()==='gzip' && Number(quality??1)>0
      })
      const content=gzip?zipped:home
      return {code:200,type:types['.html'],encoding:gzip?'gzip':undefined,
        length:content.length,body:method==='HEAD'?undefined:content}
    }
    const key=pathname.slice(1)
    const body=key==='health'?health:assets.get(key)
    if(!pathname.startsWith('/')||body==null)return {code:404}
    const type=key==='health'?'application/json':types[path.extname(key)]||'text/plain; charset=utf-8'
    return {code:200,type,body:method==='HEAD'?undefined:body}
  }
}
function canUpgrade({url,headers,socket}){
  const host=socket.localAddress+':'+socket.localPort
  return url==='/practice/play'&&headers.host===host&&headers.origin==='http://'+host&&
    headers['sec-websocket-protocol']==='arcade.v3'
}
function attach(server){
  const {WebSocketServer}=require('../../release/vendor/ws')
  const {createRooms}=require('./room.cjs')
  const {createJournal}=require('./journal.cjs')
  const rooms=createRooms({rules:require('./match.mjs'),journal:createJournal()})
  const sockets=new WebSocketServer({noServer:true,maxPayload:4096})
  server.on('upgrade',(req,socket,head)=>{
    if(!canUpgrade(req))return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    sockets.handleUpgrade(req,socket,head,ws=>{
      ws.on('error',()=>ws.terminate())
      ws.on('pong',()=>{ws.pending=false})
      rooms.connect(ws)
    })
  })
  const pulse=setInterval(rooms.tick,25)
  const heartbeat=setInterval(()=>{
    for(const ws of sockets.clients){
      if(ws.pending)ws.terminate()
      else if(ws.readyState===1){
        ws.pending=true
        ws.ping()
      }
    }
  },5000)
  server.on('close',()=>{
    clearInterval(pulse)
    clearInterval(heartbeat)
    sockets.close()
  })
}
if(require.main===module){
  const get=route()
  const server=http.createServer((req,res)=>{
    const {code,type,body,encoding,length}=get(req.method,req.url,req.headers['accept-encoding'])
    if(length!=null){
      res.setHeader('Vary','Accept-Encoding')
      res.setHeader('Content-Length',length)
    }
    if(encoding)res.setHeader('Content-Encoding',encoding)
    res.setHeader('Cache-Control','no-cache')
    res.setHeader('X-Content-Type-Options','nosniff')
    if(type)res.setHeader('Content-Type',type)
    res.writeHead(code)
    res.end(body)
  })
  attach(server)
  server.listen(Number(process.argv[3]||18039),process.argv[2]||'127.0.0.1')
}
module.exports={route,canUpgrade}
