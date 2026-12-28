import {mkdir, readFile, copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {networkInterfaces} from 'node:os';

// Supply a task-owned ego lite page and an isolated development server.
export async function compare(page, origin, {ids, sizes=[[1920,1080],[2560,1440],[390,844]], capture=false}={}) {
  const url=new URL(origin);
  const local=Object.values(networkInterfaces()).flat().some(n=>!n.internal&&n.address===url.hostname);
  if(!local||url.protocol!=='http:'||Number(url.port)<1024||!url.port||url.port==='8000')
    throw Error('仅限本机局域网隔离测试服务');
  const dir=fileURLToPath(new URL('../.scratch/visual/',import.meta.url));
  const hall=await readFile(new URL('../release/public/index.html',import.meta.url),'utf8');
  const routes=new Map([['hall','/']]);
  for(const [,href] of hall.matchAll(/<a\b[^>]*class="game [^"]+"[^>]*href="([^"]+)"/g)){
    if(!/^(?:[a-z0-9-]+\/|#[a-z0-9/-]+)$/.test(href))throw Error('未知入口 '+href);
    routes.set(href.startsWith('#')?'hall-'+href.slice(1).replaceAll('/','-'):href.slice(0,-1),'/'+href);
  }
  const results=[];
  const {identifier}=await page.cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    let seed=123;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    Date.now=()=>Date.parse('2026-01-01T04:00:00Z');
    addEventListener('DOMContentLoaded',()=>{
      const style=document.createElement('style');
      style.textContent='*,*::before,*::after{animation:none!important;transition:none!important}';
      document.head.append(style);
    });
  `});
  try{
    for(const [width,height] of sizes){
      const size=width+'x'+height;
      await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390});
      const base=join(dir,'baseline',size),out=join(dir,'results',size);
      for(const path of [base,out])await mkdir(path,{recursive:true});
      for(const id of ids??routes.keys()){
        if(!routes.has(id))throw Error('大厅没有入口 '+id);
        await page.goto(new URL(routes.get(id),url).href);
        if(id==='island')await page.waitForFunction(()=>document.querySelector('#loading')?.hidden);
        await page.evaluate(async()=>{
          await document.fonts.ready;
          await Promise.all([...document.images].filter(i=>i.currentSrc&&i.width&&i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()));
        });
        const path=join(out,id+'.png'),ref=join(base,id+'.png');
        await page.screenshot({path});
        if(capture){await copyFile(path,ref);results.push({id,size,captured:true});continue}
        const old=await readFile(ref,'base64').catch(e=>{if(e.code!=='ENOENT')throw e});
        if(!old){results.push({id,size,error:'缺少基准'});continue}
        const ratio=await page.evaluate(async images=>{
          const [a,b]=await Promise.all(images.map(async raw=>{
            const blob=new Blob([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))],{type:'image/png'});
            const img=await createImageBitmap(blob);
            const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d');
            ctx.drawImage(img,0,0);
            return ctx.getImageData(0,0,img.width,img.height);
          }));
          if(a.width!==b.width||a.height!==b.height)return 1;
          let count=0;
          for(let i=0;i<a.data.length;i+=4){
            if(Math.max(...[0,1,2].map(j=>Math.abs(a.data[i+j]-b.data[i+j])))>25)count++;
          }
          return count/(a.width*a.height);
        },[old,await readFile(path,'base64')]);
        results.push({id,size,ratio,pass:ratio<=0.01});
      }
    }
  }finally{
    await page.cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier});
    await page.cdp('Emulation.clearDeviceMetricsOverride');
  }
  return results;
}
