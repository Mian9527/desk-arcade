const {bundle}=require('../portable.cjs')
const {writeFileSync}=require('node:fs')
const {createHash}=require('node:crypto')

function build(){return bundle('player/standee')}

if(require.main===module){
  const target=process.argv[2]
  if(!target||!target.toLowerCase().endsWith('.html'))throw Error('请指定一个新文件，如 球出道-中分篮球手立牌.html')
  const html=build()
  writeFileSync(target,html,{flag:'wx'})
  console.log(Buffer.byteLength(html)+' bytes, SHA-256 '+createHash('sha256').update(html).digest('hex'))
}
module.exports={build}
