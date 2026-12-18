'use strict';
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make();
 else root.NovelLines=make();
})(globalThis,function(){
 const cache=new Map();
 function split(text){
   if(cache.has(text))return cache.get(text);
   const out=[];
   for(const paragraph of text.split(/\n\n+/)){
     if(!paragraph.trim())continue;
     const match=paragraph.match(/^【([^】\n]{1,16})】([\s\S]+)$/);
     const name=match?.[1]||'';
     let body=(match?.[2]||paragraph).trim();
     if(name&&body.startsWith('“')&&body.endsWith('”'))body=body.slice(1,-1);
     // Keep punctuation attached to its sentence. Dialogue never crosses speakers.
     let first=true;
     while(body.length){
       let stop=body.length;
       if(stop>78){
         const breaks=[...body.slice(0,76).matchAll(/[。？！；…][”’）]?/g)];
         const last=breaks.at(-1);
         stop=last?.index>=22?last.index+last[0].length:Math.max(44,body.slice(0,72).lastIndexOf('，')+1);
         if(/[”’，、。！？]/.test(body[stop]))stop++;
       }
       const chunk=body.slice(0,stop),prev=out.at(-1);
       if(first&&!name&&prev&&!prev.name&&prev.text.length<25&&prev.text.length+chunk.length<=56&&!prev.text.includes('\n')&&!chunk.includes('\n'))prev.text+='\n'+chunk;
       else out.push({name,text:chunk});
       body=body.slice(stop).trimStart();first=false;
     }
   }
   if(cache.size>=500)cache.clear();
   cache.set(text,out);
   return out;
 }
 const transcript=lines=>lines.map(row=>row.name?row.name+'　“'+row.text+'”':row.text).join('\n\n');
 return {split,transcript};
});
