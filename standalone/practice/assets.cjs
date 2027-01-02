// 资源只在启动或导出时读取。网页请求永远只查内存里的清单。
const fs=require('node:fs')
const path=require('node:path')

const page=/^(?:index\.html|[a-z0-9-]+\.(?:mjs|css)|art\/[a-z0-9-]+\.(?:png|webp)|sfx\/[a-z0-9-]+\.wav|live\/[a-z0-9-]+\.mjs)$/
const arena=/^showcase3d\/arena\/(?:pieces|venue|scene|motion|effects|throws|dunk|strokes|score|hud)\.mjs$/
const prints=/^showcase3d\/(?:player\/standee-print|arena\/prints\/u(?:1|3|10|3[7-9]|4[01]))\.png$/

function localFile(root,name){
  const file=fs.realpathSync.native(path.join(root,name))
  if(!file.startsWith(fs.realpathSync.native(root)+path.sep))throw Error('Invalid practice asset')
  return fs.readFileSync(file)
}

function office(name){
  return localFile(path.resolve(__dirname,'../../release/public/office'),name)
}

function readAssets(files=require('./manifest.json'),shared=office){
  const assets=new Map()
  for(const name of files){
    if(typeof name!=='string'||assets.has(name))throw Error('Invalid practice asset')
    if(name==='showcase3d/three.js'||name==='showcase3d/THREE-LICENSE'){
      assets.set(name,shared(path.basename(name)))
    }else{
      if(name!=='art/u54.svg'&&!page.test(name)&&!arena.test(name)&&!prints.test(name))throw Error('Invalid practice asset')
      assets.set(name,localFile(__dirname,name))
    }
  }
  return assets
}
// 联机入口只供独立服务使用。街机服务和离线导出仍按原清单读取单机资源。
function readOnlineAssets(){
  const styles=['online.css','arena.css']
  // 高清原稿计入独立服务的资源版本，浏览器点开大图时才请求。
  const counts={perk:24,gear:65}
  const originals=Object.entries(counts).flatMap(([kind,n])=>
    Array.from({length:n},(_,i)=>'art/full-'+kind+'-'+i+'.png'))
  // 同一编号只登记一份大图。后续强化换成独立原稿时自动跳过对应的增强版。
  const gallery={profile:54,trait:12,duet:38,weapon:58,parallel:16,perk:106}
  const enhanced=Object.entries(gallery).flatMap(([kind,n])=>{
    const start=counts[kind]??0
    return Array.from({length:n-start},(_,i)=>'art/full-'+kind+'-'+(start+i)+'.webp')
  })
  const assets=readAssets([...require('./manifest.json'),'online.mjs','arena.mjs',...styles,...originals,...enhanced])
  const html=assets.get('index.html').toString('utf8')
    .replace('<html ','<html data-online="./online.mjs" data-hd-perk="'+counts.perk+'" data-hd-gear="'+counts.gear+'" ')
    .replace('</head>',styles.map(name=>`  <link rel="stylesheet" href="${name}">\n`).join('')+'</head>')
  assets.set('index.html',Buffer.from(html))
  return assets
}
module.exports={readAssets,readOnlineAssets}
