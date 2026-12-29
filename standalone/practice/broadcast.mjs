import { esc, face } from './ui.mjs'
import { beatReport } from './effects.mjs'

const kind=m=>m.type==='eight'?'八人羁绊':m.type==='twist'?'赛制':m.type==='duet'?'合拍':m.type==='cue'?'救场':m.boss!=null?'首领':m.type==='skill'?'绝招':''
const side=m=>m.type==='twist'?'全场':m.side?'敌方':'我方'
const portraits=(m,cls='')=>m.type==='twist'?'':face(m.face,cls)+(m.mate==null?'':face(m.mate,cls))
const title=m=>side(m)+' '+kind(m)+' '+m.actor+' · '+m.title

export function broadcast(f,roster){
  const report=beatReport(f)
  const m=report[0],special=m&&m.type!=='hit'
  const extra=report.filter(v=>v.type!=='hit').length-1
  const beat='第 '+f.beat+' 拍'
  const name=beat+' · '+(special?title(m)+' · ':'')+'查看本拍战报'
  const bar=special?
    '<em>'+side(m)+kind(m)+'</em>'+portraits(m)+'<strong>'+esc(m.title)+'</strong>'+
      (extra>0?'<i>+'+extra+' 招</i>':''):'<strong>'+esc(roster)+'</strong>'
  return '<button type="button" class="fixture broadcast '+(special?m.side?'danger':'showtime':'')+
    '" data-kind="'+(special?m.type:'standby')+'" data-beat="'+f.beat+'" data-act="readBeat" aria-label="'+esc(name)+'">'+
    '<span>'+beat+(f.beat>22?' · 加时':'')+'</span><b aria-live="polite" aria-atomic="true">'+bar+'</b><small>战报 ›</small></button>'
}

export const nextSpeed=s=>s===4?.5:s*2
export function beatTime(f,speed=1){
  const has=kind=>f?.fx.some(e=>e.type===kind)
  if(has('eight')||has('cue')||has('duet')||has('twist'))return Math.max(640,Math.round(1240/speed))
  if(has('skill'))return Math.max(550,Math.round(1040/speed))
  return Math.round(690/speed)
}

function affected(m,limit=Infinity,cls=''){
  return m.targets.slice(0,limit).map(t=>
    '<div class="impact '+(t.side?'red':'blue')+'">'+face(t.face,cls)+'<b>'+esc(t.name)+'</b><strong>'+esc(t.text)+'</strong></div>'
  ).join('')
}

function actionCard(m){
  return '<article class="moveReport '+(m.side?'red':'blue')+'">'+
    '<h4>'+portraits(m)+'<span><small>'+side(m)+(kind(m)?' · '+kind(m):'')+'　'+esc(m.actor)+'</small>'+
    esc(m.title)+'</span></h4><p>'+esc(m.summary)+'</p>'+affected(m)+'</article>'
}

export function beatDetails(f,history=[]){
  const rows=beatReport(f)
  const older=history.filter(previous=>previous!==f).slice(-5).reverse()
  return '<section class="beatReport">'+
    (rows.length?rows.map(actionCard).join(''):'<p>调位中，尚未出手。</p>')+
    older.map(v=>{
      const moves=beatReport(v)
      if(!moves.length)return ''
      return '<details><summary>第 '+v.beat+' 拍 · '+esc(title(moves[0]))+'</summary>'+
        moves.map(actionCard).join('')+'</details>'
    }).join('')+'</section>'
}

export function spotlight(f){
  const entries=beatReport(f)
  const m=entries[0]
  if(!m)return '<p>双方正在找位置。</p>'
  const move='<h4>'+portraits(m,'panelFace')+'<span><small>'+side(m)+'　'+esc(m.actor)+'</small>'+esc(m.title)+'</span></h4>'
  const note=m.targets.length>3?'<small>另有 '+(m.targets.length-3)+' 人</small>':''
  return '<div class="moveReport '+(m.side?'red':'blue')+'">'+move+
    '<p>'+esc(m.summary)+'</p>'+affected(m,3,'panelFace')+note+'</div>'+
    entries.filter(v=>v.type!=='hit'&&v!==m).slice(0,2).map(v=>
      '<p class="also '+(v.side?'red':'blue')+'">'+side(v)+'　'+esc(v.title)+'</p>').join('')
}
