import assert from 'node:assert/strict'
import {dubbing} from '../live/hud.mjs'

// 独立记录三维场地上方的技能画布，不把血条、标题和扣血浮字误判为特效。
export function overlay(ctx,arena){
  const ops=[]
  const canvas=new Proxy({globalAlpha:1,canvas:{width:1010,height:664}},{
    get(o,k){
      return o[k]??((...args)=>{
        assert.ok(args.every(x=>typeof x!=='number'||Number.isFinite(x)),k+' '+ctx.focus?.fx[0]?.text)
        ops.push([k,...args])
        if(k==='measureText')return {width:45}
        if(k.endsWith('Gradient'))return {addColorStop(...v){ops.push(['stop',...v])}}
      })
    },
    set(o,k,v){
      if(k==='fillStyle'||k==='strokeStyle')ops.push([k,typeof v==='string'?v:'gradient'])
      o[k]=v
      return true
    }
  })
  dubbing(canvas,ctx,arena,1,1010,664)
  return ops
}
