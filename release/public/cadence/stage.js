'use strict';
window.RainStage=class {
  constructor(){
    this.board=document.querySelector('#board');
    this.rain=document.querySelector('#rain');
    this.wet=this.rain.getContext('2d');
    this.g=this.board.getContext('2d');
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.drops=Array.from({length:120},()=>[Math.random(),Math.random(),Math.random()]);
    this.fit();
    new ResizeObserver(()=>this.fit()).observe(this.board);
    window.addEventListener('resize',()=>this.fit());
  }
  fit(){
    for(const canvas of [this.board,this.rain]){
      const ratio=canvas===this.rain?1:Math.min(devicePixelRatio||1,2);
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(canvas===this.rain){this.rainW=w;this.rainH=h;this.lastRain=-Infinity}
      else {this.w=w;this.h=h}
      if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio);
      if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio);
      canvas.getContext('2d').setTransform(ratio,0,0,ratio,0,0);
    }
  }
  weather(ms,pulse=0,color='#75fff1'){
    if(ms-this.lastRain<32||this.reduced)return;
    this.lastRain=ms;
    const g=this.wet,w=this.rainW,h=this.rainH;
    g.clearRect(0,0,w,h);
    if(pulse>0){
      g.globalAlpha=.125*pulse;
      g.fillStyle=color;g.fillRect(0,0,w,h);
      g.globalAlpha=1;
    }
    g.lineWidth=1.4;g.strokeStyle='#c7faff56';g.beginPath();
    for(const [x,y,d] of this.drops){
      const py=(y*h+ms*(.29+d*.54))%h,px=(x*w-py*.22+w)%w;
      const size=5+19*d;
      g.moveTo(px,py);g.lineTo(px-.22*size,py+size);
    }
    g.stroke();
    for(const [x,y,d] of this.drops.slice(0,14)){
      const f=(ms/1460+d)%1;
      g.globalAlpha=1-f;
      g.beginPath();g.ellipse(x*w,h*(.79+y*.2),f*80,f*11,0,0,Math.PI*2);g.stroke();
    }
    g.globalAlpha=1;
  }
  draw(r,t,from,lead,keys,scroll=1){
    const g=this.g,w=this.w,h=this.h;
    if(!w||!h)return;
    const lane=w/4,c=r.chart,colors=Cadence.colors;
    const bottom=Math.min(h*.25,lane*.86,126),line=h-bottom;
    const travel=[1780,1500,1280][c.level]/Math.sqrt(c.speed)/scroll;
    const y=time=>line-(time-t)*line/travel;
    const text=(s,x,py,size,color)=>{
      g.fillStyle=color;g.font='800 '+size+'px "Microsoft YaHei",sans-serif';
      g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,py);
    };
    const box=(x,py,bw,bh,rad,col)=>{
      g.fillStyle=col;g.beginPath();g.roundRect(x,py,bw,bh,rad);g.fill();
    };
    const last=c.beats.findLast(b=>b.time>=from-.001&&b.time<=t);
    const cue=c.countIn.findLast(offset=>offset<=lead+.01&&t>=from-offset);
    const pulse=last?Math.max(0,1-(t-last.time)/250):cue?Math.max(0,1-(t-from+cue)/180):0;
    this.weather(performance.now(),pulse*(last?.heavy?1:.36),colors[(last?.bar||0)%4]);
    g.clearRect(0,0,w,h);
    g.fillStyle='#030b20ec';g.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      const x=i*lane,col=colors[i];
      const grad=g.createLinearGradient(0,0,0,line);
      grad.addColorStop(0,col+'04');grad.addColorStop(1,col+(keys.has(i)?'66':'19'));
      g.fillStyle=grad;g.fillRect(x+1,0,lane-2,line);
      g.fillStyle='#7da1c551';g.fillRect(x,0,1,line);
    }
    for(const b of c.beats){
      if(b.time<from-.001||b.time<t||b.time>t+travel)continue;
      g.fillStyle=b.first?'#ffd79978':b.heavy?'#aff1ff54':'#aff1ff23';
      g.fillRect(0,y(b.time),w,b.first?3:1.5);
    }
    for(const offset of c.countIn){
      const at=from-offset;
      if(offset<=lead+.01&&at>=t&&at<=t+travel){
        g.fillStyle='#bde2f445';g.fillRect(0,y(at),w,2);
      }
    }
    g.fillStyle='#ffedb6';g.shadowColor='#ffb85d';g.shadowBlur=9+15*pulse;
    g.fillRect(0,line-2,w,4);g.shadowBlur=0;
    const bh=Math.min(lane*.245,line*.062*Math.min(1,scroll),32);
    for(let i=r.cursor;i<r.notes.length;i++){
      const n=r.notes[i];
      if(n.time>t+travel+200)break;
      if(!['wait','holding'].includes(n.status))continue;
      if(n.status==='wait'&&n.time+r.range[2]<t)continue;
      const col=colors[n.lane],x=lane*(n.lane+.5),py=n.status==='holding'?line:Math.min(line+bh*.56,y(n.time));
      if(n.chord&&n.status==='wait'&&r.notes[i+1]?.time===n.time&&r.notes[i+1].status==='wait'){
        g.fillStyle='#ffd78a';g.fillRect(x,py-2,(r.notes[i+1].lane-n.lane)*lane,4);
      }
      if(n.length){
        const top=Math.min(py,y(n.time+n.length));
        box(x-lane*.19,top,lane*.38,py-top+2,bh*.4,col+'a8');
        box(x-lane*.19,top,lane*.38,4,2,'#ffffff');
        g.fillStyle=n.status==='holding'?'#fff':col;g.fillRect(x-2,top,4,py-top);
      }
      box(x-lane*.406,py-bh*.5,lane*.812,bh,bh/3,n.heavy?'#ffdf8d':col);
      box(x-lane*.37,py-bh*.38,lane*.74,bh*.76,bh/4,n.heavy?'#492444':'#0a1631');
      box(x-lane*.34,py-bh*.29,lane*.68,bh*.58,bh/5,col);
      if(n.heavy){
        g.save();g.translate(x,py);g.rotate(Math.PI/4);
        box(-bh*.36,-bh*.36,bh*.72,bh*.72,2,'#602344');
        box(-bh*.22,-bh*.22,bh*.44,bh*.44,2,'#ffe079');g.restore();
      }
    }
    // Keep feedback below the target, leaving the next note fully readable.
    const first=t<from?r.notes.filter(n=>Math.abs(n.time-from)<.1):[];
    for(let i=0;i<4;i++){
      const col=colors[i],x=(i+.5)*lane,down=keys.has(i),hold=r.active[i];
      const a=r.log.findLast(v=>v.lane===i)??hold;
      const age=a?Math.max(0,t-a.time):Infinity;
      const bad=age<440&&(a.grade==='miss'||a.grade==='stray'||a.grade==='outside');
      const ink=bad?'#ff957e':col;
      const flash=age<160&&!bad&&!this.reduced;
      box(x-lane*.47,line+6,lane*.94,bottom-10,10,ink+(down||flash?'ce':'25'));
      const fg=down||flash?'#071329':ink;
      if(hold||age<440){
        const label=hold?(t>=hold.releaseAt?'可松开':'按住'):a.cut?'松早了':a.pair?'合奏':
          ({perfect:'正拍',good:'稳拍',near:'擦边',miss:'漏拍',outside:a.err<0?'过早':'过晚',stray:'空击',holding:'按住'})[a.grade];
        const ms=Math.round(a.err||0);
        const detail=a.err===undefined?'':ms===0?'同步':(ms<0?'早 ':'晚 ')+Math.abs(ms)+' ms';
        text('DFJK'[i]+' · '+label,x,line+bottom*(detail?.40:.52),Math.min(lane*.153,bottom*.29),fg);
        if(detail)text(detail,x,line+bottom*.70,Math.min(lane*.138,bottom*.225),fg);
        if(hold){
          const progress=Cadence.clamp((t-hold.time)/hold.length,0,1);
          box(x-lane*.42,line+bottom-10,lane*.84*progress,4,2,'#ffffff');
        }else if(detail&&bottom>=54){
          const left=x-lane*.39,mid=line+bottom-9,range=lane*.39;
          box(left,mid-1,2*range,2,1,fg+'80');
          box(x-1,mid-3,2,6,1,fg);
          const pos=x+range*Cadence.clamp(ms/r.range[2],-1,1);
          box(pos-3,mid-3,6,6,3,'#ffffff');
        }
        if(!bad&&age<310&&!this.reduced){
          const f=age/310;
          g.globalAlpha=1-f;
          g.beginPath();g.strokeStyle=a.heavy?'#ffe799':col;g.lineWidth=a.heavy?4:2;
          g.ellipse(x,line,lane*(.21+.32*f),Math.min(lane*.24,bottom*.55)*f,0,0,Math.PI*2);g.stroke();
          g.globalAlpha=1;
        }
      }else if(first.some(n=>n.lane===i)){
        text('DFJK'[i],x,line+bottom*.40,Math.min(lane*.31,bottom*.4),'#ffedb6');
        text('首拍',x,line+bottom*.74,Math.min(lane*.16,bottom*.22),col);
      }else text('DFJK'[i],x,line+bottom*.52,Math.min(lane*.33,bottom*.49),fg);
    }
    if(t<from){
      const count=c.countIn.filter(offset=>offset<=lead+.01&&t>=from-offset).length;
      const size=Math.min(line*.084,lane*.25);
      const left=c.countIn.filter(offset=>offset<=lead+.01).length-count+1;
      text(!count||left===c.countIn.length?'准备':left,w/2,line*.27,size*1.25,'#ffedc7');
    }else if(r.stats.combo>=8&&!r.breaks.size){
      g.globalAlpha=.42;text(r.stats.combo,w/2,line*.26,Math.min(line*.14,lane*.62),'#e6fcff');g.globalAlpha=1;
    }
  }
};
