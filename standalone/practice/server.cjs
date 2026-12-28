const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const files=['index.html','game.css','guide.css','rules.mjs','game.mjs','art/home.png','art/river.png','art/draft.png','art/show.png','art/court.png']
const assets=new Map(files.map(file=>['/'+file,fs.readFileSync(path.join(__dirname,file))]))
const hash=require('node:crypto').createHash('sha256')
for(const buf of assets.values())hash.update(buf)
const version=hash.digest('hex').slice(0,12)
const types={html:'text/html',png:'image/png',mjs:'text/javascript',css:'text/css'}
http.createServer((req,res)=>{
 const p=req.url.split('?')[0]
 const key=p==='/'?'/index.html':p
 res.setHeader('Cache-Control','no-store')
 if(p==='/health'){
  res.setHeader('Content-Type','application/json')
  return res.end(JSON.stringify({ok:true,game:'practice',version}))
 }
 if(!assets.has(key))return res.writeHead(404).end()
 res.setHeader('Content-Type',types[key.split('.').pop()])
 res.end(assets.get(key))
}).listen(18025,process.argv[2]||'127.0.0.1')
