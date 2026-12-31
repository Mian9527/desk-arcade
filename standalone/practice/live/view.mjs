import * as T from '../showcase3d/three.js'
import {createLiveHUD} from './hud.mjs'
import {createStage} from './stage.mjs'
import {loadPrint} from './prints.mjs'
import {createPlayer} from './play.mjs'

export function createLiveView(options={}){
  const load=(id,star)=>loadPrint(id,options.urls,Image,star)
  return createPlayer(canvas=>createStage(T,{canvas,load}),createLiveHUD,options)
}
