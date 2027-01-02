// 将独立游戏导出成一个 HTML。只打包 manifest 中的资源，不依赖本地服务器。
const fs=require('node:fs')
const path=require('node:path')
const {readAssets}=require('./assets.cjs')

async function launch(){
  const bundle=document.getElementById('bundle')
  const {images,sounds,modules,css}=JSON.parse(bundle.textContent)
  bundle.remove()
  const art={}
  let start=performance.now()
  for(const [name,base64] of Object.entries({...images,...sounds})){
    let bytes
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(base64)
    else{
      const raw=atob(base64)
      bytes=new Uint8Array(raw.length)
      for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j)
    }
    const type=name.endsWith('.wav')?'audio/wav':name.endsWith('.svg')?'image/svg+xml':'image/'+name.split('.').at(-1)
    art[name]=URL.createObjectURL(new Blob([bytes],{type}))
    if(performance.now()-start>16){
      if(globalThis.scheduler?.yield)await scheduler.yield()
      else await new Promise(resolve=>setTimeout(resolve,0))
      start=performance.now()
    }
  }
  const style=document.createElement('style')
  style.textContent=css.replace(/url\((art\/[^)]+)\)/g,(_,name)=>'url('+art[name]+')')
  document.head.append(style)
  const built=new Map()
  function url(name){
    if(built.has(name))return built.get(name)
    if(!Object.hasOwn(modules,name))throw Error('缺少离线模块 '+name)
    const header=['icon-atlas.mjs','ui.mjs','game.mjs','preview.mjs','gallery.mjs','arena.mjs','online.mjs','live/sprite-fighter.mjs','live/emperor-sprites.mjs','live/vocal-sprites.mjs','live/horse-sprites.mjs','live/melon-sprites.mjs','live/ram-sprites.mjs','live/dragon-sprites.mjs'].includes(name)?'const localArt='+JSON.stringify(art)+'\n':''
    // 各层模块均按原目录解析依赖。保留动态 import，选择 3D 时才执行渲染代码。
    const source=modules[name]
      .replace(/(\bfrom\s+|\bimport\s*(?:\(\s*)?)['"](\.\.?\/[\w./-]+\.m?js)['"]/g,(_,prefix,dep)=>{
        const key=new URL(dep,'file:///'+name).pathname.slice(1)
        return prefix+JSON.stringify(url(key))
      })
      .replace(/['"](sfx\/[\w-]+\.wav)['"]/g,(_,path)=>JSON.stringify(art[path]))
    const link=URL.createObjectURL(new Blob([header,source],{type:'text/javascript'}))
    built.set(name,link)
    return link
  }
  const entry=document.documentElement?.dataset
  if(entry?.online)entry.online=url(entry.online.replace(/^\.\//,''))
  await import(url('game.mjs'))
}
function build(assets=readAssets()){
  const modules={},images={},sounds={}
  const text=name=>{
    if(!assets.has(name))throw Error('资源未登记 '+name)
    return assets.get(name).toString('utf8')
  }
  for(const [name,bytes] of assets){
    if(name.startsWith('art/full-'))continue
    if(/\.(png|webp|svg)$/.test(name))images[name]=bytes.toString('base64')
    else if(name.endsWith('.wav'))sounds[name]=bytes.toString('base64')
    else if(/\.m?js$/.test(name))modules[name]=bytes.toString('utf8')
  }
  const three='showcase3d/three.js'
  modules[three]='/*\n'+text('showcase3d/THREE-LICENSE')+'\n*/\n'+modules[three]
  const styles=[]
  const html=text('index.html')
    .replace(/ *<link rel="(?:module)?preload".*?>/g,'')
    .replace(/ *<link rel="stylesheet" href="([\w-]+\.css)">/g,(_,name)=>{
      styles.push(text(name))
      return ''
    })
  const data=JSON.stringify({modules,images,sounds,css:styles.join('\n')}).replaceAll('<','\\u003c')
  const block='<script type="application/json" id="bundle">'+data+'</script>\n'+
    '<script>('+launch.toString()+')().catch(()=>document.querySelector("main").textContent="请用支持本地脚本的新版浏览器打开这个文件。")</script>'
  return html.replace('<script type="module" src="game.mjs"></script>',()=>block)
}
module.exports={build}
if(require.main===module){
  if(!/\.html$/i.test(process.argv[2]||''))throw Error('请指定新的 .html 输出路径')
  fs.writeFileSync(path.resolve(process.argv[2]),build(),{flag:'wx'})
}
