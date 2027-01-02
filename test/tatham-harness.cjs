'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../release/public/tatham/vendor');
// Exercise the exact shipped JS/WASM rules with drawing replaced by an inert
// canvas. Browser interaction and actual drawing are checked separately in ego.
async function engine(id){
 const noop=()=>{},elements=new Map();
 function el(){
  const element={style:{setProperty:noop},width:300,height:300,clientWidth:600,clientHeight:600,elements:{preset:{value:0}},textContent:'',appendChild:noop,removeChild:noop,querySelectorAll:()=>[],querySelector:()=>null,closest:()=>null,focus:noop,addEventListener:noop};
  const ctx=new Proxy({canvas:element,measureText:()=>({width:100}),getImageData:()=>({data:new Uint8Array(100*200*4)})},{get:(o,k)=>o[k]??noop});
  element.getContext=()=>ctx;element.parentNode=element;return element;
 }
 const document={currentScript:{src:'http://test/'+id+'.js'},getElementById:k=>{if(!elements.has(k))elements.set(k,el());return elements.get(k)},createElement:el,createTextNode:()=>el(),querySelectorAll:()=>[],documentElement:el()};
 let ready,failed;
 const done=new Promise((resolve,reject)=>{ready=resolve;failed=reject});
 const window={devicePixelRatio:1,getComputedStyle:()=>({backgroundColor:'rgb(230, 230, 230)',fontStyle:'normal',fontWeight:'400',fontFamily:'sans-serif'}),addEventListener:noop,requestAnimationFrame:()=>0,cancelAnimationFrame:noop,TathamReady:api=>ready({...api,canvas:document.getElementById('puzzlecanvas')})};
 const context=vm.createContext({window,document,location:{hash:''},console,performance,WebAssembly,URL,TextDecoder,TextEncoder,Uint8Array,Int8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,ArrayBuffer,DataView,setTimeout,clearTimeout,localStorage:{getItem:()=>null},alert:m=>{throw Error(m)},fetch:async url=>new Response(fs.readFileSync(path.join(root,path.basename(String(url)))),{headers:{'Content-Type':'application/wasm'}})});
 try{vm.runInContext(fs.readFileSync(path.join(root,id+'.js'),'utf8'),context,{filename:id+'.js'});}catch(e){failed(e)}
 return Promise.race([done,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('Engine initialization timeout')),10000);t.unref()})]);
}
module.exports={engine};
