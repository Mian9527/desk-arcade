// 同一时刻按模型、特效、镜头、计分层的顺序提交，不依赖上一帧。
export function renderReplay(ctx,arena,motion,effects,hud){
  motion.update(ctx)
  arena.scene.updateMatrixWorld()
  effects.update(ctx)
  arena.render(ctx)
  hud.update(ctx)
  const {time,beat,phase,alive,ended}=ctx
  return {time,beat,phase,alive:[...alive],ended}
}
