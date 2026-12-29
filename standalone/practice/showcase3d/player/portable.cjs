// 只导出单角色展示台。使用与网页服务相同的源码，不必先启动服务。
const path=require('node:path').posix
const {createHash}=require('node:crypto')
const {writeFileSync}=require('node:fs')
const {assets}=require('../server.cjs')
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex')

function bundle(root){
  const files=assets()
  const sources=Object.create(null)
  const read=(name,format='utf8')=>{
    const bytes=files.get('/showcase3d/'+name)
    if(!bytes)throw Error('缺少展示台资源 '+name)
    sources[name]=sha256(bytes)
    return bytes.toString(format)
  }

  // 用浏览器原生 import map 解析相对路径，切换新旧模型时仍然按需加载。
  const imports=Object.create(null)
  function include(name){
    if(Object.hasOwn(imports,name))return name
    if(name!=='three.js'&&!/^(?:player\/(?:standee\/)?)?[\w-]+\.mjs$/.test(name))throw Error('不支持的模块 '+name)
    imports[name]=null
    const source=read(name)
    const code=name==='three.js'?source:source.replace(
      /\b(from\s+|import\s*(?:\(\s*)?)(['"])([^'"]+)\2/g,
      (_,prefix,quote,request)=>{
        if(!request.startsWith('./')&&!request.startsWith('../'))throw Error('非本地依赖 '+request)
        return prefix+quote+include(path.join(path.dirname(name),request))+quote
      })
    imports[name]='data:text/javascript;base64,'+Buffer.from(code).toString('base64')
    return name
  }

  const entry=root+'/view.mjs'
  const page=read(root+'/index.html').replace('src="../standee-print.png"',()=>
    'src="data:image/png;base64,'+read('player/standee-print.png','base64')+'"')
  const css=read(root+'/view.css')
  const license=read('THREE-LICENSE')
  include(entry)
  const policy="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'"
  const html=page
    .replace(/<base href="[^"]+">/,'<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    .replace('<link rel="stylesheet" href="view.css">',()=>'<style>\n'+css+'</style>')
    .replace('<script type="module" src="view.mjs"></script>',()=>
      '<!--\n'+license+'\n-->\n  <script id="sources" type="application/json">'+JSON.stringify(sources)+'</script>\n'+
      '  <script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
      '  <script type="module">import "'+entry+'"</script>')
  if(!html.includes('type="importmap"')||!html.includes('<style>')||
     /<base\b|<script[^>]*\bsrc=|<link rel="stylesheet"|@import\b|\burl\(/i.test(html)){
    throw Error('页面仍有独立资源，请检查离线入口')
  }
  return html
}

function build(){return bundle('player')}

if(require.main===module){
  const output=process.argv[2]
  if(!output||!output.toLowerCase().endsWith('.html'))throw Error('请指定新的 HTML 文件，例如 球出道-中分篮球手.html')
  const html=build()
  writeFileSync(output,html,{flag:'wx'})
  console.log(Buffer.byteLength(html)+' bytes, SHA-256 '+sha256(html))
}
module.exports={build,bundle}
