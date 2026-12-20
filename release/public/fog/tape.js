'use strict';
// Fast cues for joining the tape. Only the boundary sounds are reconstructed,
// never the voices. The visible cues and durations are authoritative.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make();
 else root.HarborTape=make();
})(globalThis,()=>{
 const rate=22050;
 // Material, resonant frequency, number of strokes. Frequencies are in Hz.
 const sounds={
   校铃:['bell',684,2],数拍:['wood',266,4],掌声:['clap',860,6],哨子:['call',1410],汽笛:['horn',192],
   铁皮:['metal',312,2],青瓦:['wood',482,3],布篷:['cloth',152,2],蒲扇:['cloth',332,2],票钳:['snap',470,2],
   帆布:['cloth',206],铜环:['bell',739],竹管:['wood',382,2],浮子:['wood',205,3],铝盆:['metal',205],
   风琴:['reed',294],咳嗽:['cloth',437,2],发条:['snap',805,5],整点:['bell',960],合窗:['wood',125,2],
   拖鞋:['cloth',290,3],玻璃珠:['drop',1120,4],水声:['stream',585,4],开关:['snap',655],床栏:['metal',390,2],
   风声:['cloth',135],小狗:['call',381,2],水壶:['call',1012],听筒:['snap',284,2],车铃:['bell',1075,3],敲窗:['wood',411,3],
   石板:['wood',238,2],水洼:['stream',385,2],鱼筐:['cloth',367,3],木梯:['wood',156,3],铃铛:['bell',834,2],推门:['reed',147],
   鸭叫:['call',508,2],跳板:['wood',144],扶栏:['metal',262,3],梯脚:['wood',182,2],铁门:['metal',138],
   夹子:['snap',740,2],硬币:['bell',1220,3],汽水:['stream',1030,6],车门:['wood',95,2],脚步:['wood',126,3],报站:['chime',554,2],纸响:['cloth',550,3]
 };

 // A clean splice shares one cue. For a jump, play the two mismatched
 // ends separately to identify where it went wrong even in a partial cut.
 function timeline(q,draft){
   const beats=[];
   let time=0,tail=q.start;
   for(const [index,k] of draft.entries()){
     const [from,to,seconds]=q.items[k];
     const broken=tail!==from;
     if(broken){
       beats.push({index,at:time,cue:tail,broken:true,expected:true});
       time+=430;
     }
     beats.push({index,at:time,cue:from,broken});
     time+=seconds*200;
     tail=to;
   }
   if(draft.length)beats.push({index:draft.length-1,at:time,cue:tail,end:true,
     broken:draft.length===q.answer.length&&tail!==q.finish});
   return beats;
 }

 // Short deterministic mono samples. Strikes excite inharmonic partials,
 // fabric and water use filtered noise. Ramps keep both ends click-free.
 function synth(cue){
   const [kind,freq,count=1]=sounds[cue];
   const out=new Float32Array(Math.round(rate*.56));
   const tau=2*Math.PI;
   let seed=freq;
   for(let n=0;n<count;n++){
     const start=Math.round(rate*(count===1?0:.31*n/(count-1)));
     const f=kind==='chime'&&n?freq*.75:freq;
     let low=0,soft=0;
     for(let i=start;i<out.length;i++){
       const t=(i-start)/rate,w=t*tau*f;
       seed=(Math.imul(seed,1664525)+1013904223)>>>0;
       const noise=seed/2147483648-1;
       low+=Math.min(.7,f/2800)*(noise-low);
       soft+=.025*(noise-soft);
       const hiss=(low-soft)*2;
       let value,decay,attack=.002;
       switch(kind){
         case 'bell':case 'metal':case 'chime':
           value=Math.sin(w)+.46*Math.sin(2.72*w)+.19*Math.sin(4.04*w)+.16*hiss;
           decay=kind==='metal'?16:9;break;
         case 'wood':case 'snap':
           value=Math.sin(w*(1+.55*t))+.48*Math.sin(w*1.53)+hiss+(kind==='snap'?noise*.74:0);
           decay=kind==='snap'?94:44;break;
         case 'cloth':case 'clap':
           value=(kind==='clap'?noise*.63:0)+hiss*1.9;
           decay=kind==='clap'?45:11;attack=kind==='clap'?.002:.06;break;
         case 'drop':case 'stream':
           value=(kind==='drop'?1:.45)*Math.sin(w*(1+.081*n+t*3.6))+hiss;
           decay=kind==='drop'?33:21;break;
         case 'reed':case 'horn':
           value=.64*Math.sin(w)+.46*Math.sin(1.5*w)+.29*Math.sin(2.013*w)+.15*hiss;
           decay=4.5;attack=.052;break;
         case 'call':
           value=.6*Math.sin(w*(1-.32*t)+2*Math.sin(44*t))+.1*hiss;
           decay=count>1?15:6;attack=.028;break;
       }
       const envelope=Math.min(1,t/attack,(out.length-i-1)/(rate*.022))*Math.exp(-t*decay);
       out[i]+=value*envelope;
     }
   }
   let peak=.1;
   for(const v of out)peak=Math.max(peak,Math.abs(v));
   for(let i=0;i<out.length;i++)out[i]*=.14/peak;
   return out;
 }
 return {timeline,synth,rate};
});
