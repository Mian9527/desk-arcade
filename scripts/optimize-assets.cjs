'use strict';
// Offline only. Read the original artwork from a clean source tree, never re-encode
// the files in the live web root. Clients and the packaged server need no sharp.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const sharp=require('sharp');
const out=path.resolve(__dirname,'../release/public');
const source=fs.realpathSync(process.argv[2]||out);
if(source===fs.realpathSync(out))throw Error('Pass a separate, original release/public directory');
const artwork={
  relay:['relay/cover.webp'],
  fog:['fog/cover.webp','fog/title.webp'],
  mahjong:['mahjong/cover.webp'],gdy:['gdy/cover.webp'],banner:['banner/cover.webp'],puffer:['puffer/cover.webp'],
  echo:['echo/cover.webp','echo/logo.webp'],parcel:['parcel/cover.webp','parcel/logo.webp'],
  cart:['cart/cover.webp','cart/logo.webp'],office:['office/cover.webp','office/logo.webp'],
  dungeon:['dungeon/art/keyart.jpg','dungeon/art/logo.webp'],tanks:['tanks/art/cover.webp','tanks/art/title.webp'],
  arena:['art/launch.jpg','art/logo.webp'],auction:['auction/art/hero.jpg','auction/art/title.webp'],
  island:['island/lantern.jpg','island/title.webp']
};
async function build(){
  fs.mkdirSync(path.join(out,'thumbs'),{recursive:true});
  const read=f=>fs.readFileSync(path.join(out,f),'utf8');
  const write=(f,data)=>fs.writeFileSync(path.join(out,f),data);
  let html=read('index.html'),css=read('hall.css'),thumbs=0,old=0,now=0;
  for(const [key,files] of Object.entries(artwork)){
    for(const [logo,original] of files.entries()){
      const data=await sharp(path.join(source,original)).resize({width:logo?340:512,withoutEnlargement:true})
        .webp({quality:logo?83:71,effort:6,smartSubsample:true}).toBuffer();
      const file='thumbs/'+key+(logo?'-title':'')+'.webp';
      const url=file+'?v='+createHash('sha256').update(data).digest('hex').slice(0,16);
      const previous=new RegExp(file.replace('.webp','\\.webp')+'(?:\\?v=[0-9a-f]+)?','g');
      html=html.replace(previous,url).replaceAll(original,url);
      css=css.replace(previous,url).replaceAll(original,url);
      if(!(logo?html:css).includes(url))throw Error('Missing reference '+original);
      write(file,data);thumbs+=data.length;
    }
  }
  // Preserve atlas cell boundaries, transparent edges, UVs and texture sizes.
  for(const rel of fs.readdirSync(source,{recursive:true}).sort()){
    if(!/\.(webp|jpg)$/.test(rel)||rel.split(path.sep)[0]==='thumbs')continue;
    const original=fs.readFileSync(path.join(source,rel));
    if(original.length<80000)continue;
    const input=sharp(original),normal=rel.endsWith('-normal.jpg');
    const encoded=await (rel.endsWith('.jpg')?
      input.jpeg({mozjpeg:true,quality:normal?88:79,chromaSubsampling:normal?'4:4:4':'4:2:0'}):
      input.webp({quality:/cover\.webp$/.test(rel)?75:83,effort:5,smartSubsample:true})).toBuffer();
    // Skip minor savings that do not justify a lossy conversion.
    const use=encoded.length<original.length*.8?encoded:original;
    old+=original.length;now+=use.length;
    write(rel,use);
  }
  write('index.html',html);write('hall.css',css);
  console.log({thumbs,old,now});
}
build().catch(e=>{console.error(e);process.exitCode=1});
