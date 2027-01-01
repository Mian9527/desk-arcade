'use strict';
// The server, verification scripts and these static links use the same allowlist.
const fs=require('node:fs'),path=require('node:path');
const entries=require('../release/cabinets.cjs');
const online=require('../release/online-games.cjs');
const file=path.join(__dirname,'../release/public/index.html');
const groups=['table','action','sport','sim','strategy','puzzle'];
const marker=/<!-- cabinets:start -->[\s\S]*?<!-- cabinets:end -->/;
function render(html,rows=entries){
  if(!marker.test(html)||html.split('<!-- cabinets:start -->').length!==2||
     html.split('<!-- cabinets:end -->').length!==2)throw Error('新游戏列表起止标记必须各有一个');
  const ids=new Set(),titles=new Set();
  const fixed=html.replace(marker,'');
  for(const m of fixed.matchAll(/<a class="game ([a-z]+)" href="[a-z]+\/" aria-label="([^"]+)"/g)){
    ids.add(m[1]);titles.add(m[2]);
  }
  const cards=rows.map(({id,title,genre,summary,category,series,family,keywords})=>{
    if(!/^[a-z]+$/.test(id)||ids.has(id)||titles.has(title)||!groups.includes(category)||
       !['original','classic','regional'].includes(series)||[title,genre,summary].some(s=>typeof s!=='string'||!s.trim()||/[<>&"']/.test(s)))throw Error('检查条目 '+id);
    const local=series==='regional';
    if(local&&(category!=='table'||!['cards','tiles','tokens','boards'].includes(family)||
      typeof keywords!=='string'||!keywords.trim()||/[<>&"']/.test(keywords)))throw Error('检查地方棋牌分类与检索词 '+id);
    const attrs=local?' data-family="'+family+'" data-keywords="'+keywords+'"':'';
    ids.add(id);titles.add(title);
    const players=id==='rail'?'2–4 人联机':id==='bigtwo'?'1–4 人':online[id]?`${online[id].min?`1 / ${online[id].min}`:1}–${online[id].max} 人`:id==='twins'?'1–2 人':'单机';
    const hasArt=fs.existsSync(path.join(__dirname,'../release/public',id,'cover.webp'));
    const poker=family==='cards'&&hasArt;
    const illustrated=fs.existsSync(path.join(__dirname,'../release/public/art',id+'-thumb.webp'));
    const cover=illustrated?'art/'+id+'-thumb.webp':id+'/'+(poker?'thumb.webp':family==='tiles'&&hasArt?'cover.webp':'cover.svg');
    const heading=poker?`<img src="${id}/logo.svg" alt="${title}" loading="lazy">`:title;
    return `<article class="slot" data-category="${category}" data-series="${series}"${attrs}${online[id]||id==='bigtwo'?' data-online':''}>
<a class="game ${id}" href="${id}/" aria-label="${title}" data-new${illustrated?' data-illustrated':''}${poker?' data-poker-art':''}><img class="picture" alt="" loading="lazy" decoding="async" width="${poker||illustrated?640:480}" height="360" src="${cover}">
<div class="tag">${genre}</div><div class="foot"><div><h2>${heading}</h2>
<span><svg><use href="#team"/></svg>${players}<i></i><b id="${id}">${summary}</b></span></div><strong><svg><use href="#go"/></svg></strong></div></a>
</article>`;
  });
  return html.replace(marker,()=>['<!-- cabinets:start -->',...cards,'<!-- cabinets:end -->'].join('\n'))
    .replace(/(<small data-total>)\d+/,(_,open)=>open+ids.size);
}
if(require.main===module){
  const html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
  const updated=render(html);
  if(html!==updated)fs.writeFileSync(file,updated,'utf8');
  console.log('已核对 '+entries.length+' 款新游戏');
}
module.exports={render};
