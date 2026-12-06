import type { Capture, Reconstruction, TraceCell } from '../../../shared/lab'
import { cellAt } from '../../reconstruct/lib/reconstruct'

export type TraceHit = Readonly<{
  cell: TraceCell
  /** 每个见证机位在其原照上的采样框（壁画层重投影后的位置）。 */
  samples: readonly Readonly<{ view: Capture; box: { x: number; y: number; w: number; h: number } }>[]
}>

/**
 * 从成片上的一个点回到真正看见它的原照：
 * 重投影坐标 = 成片坐标 + (anchor - camera) * muralDepth。
 */
export function tracePoint(
  reconstruction: Reconstruction,
  views: readonly Capture[],
  muralDepth: number,
  x: number,
  y: number,
): TraceHit | null {
  const cell = cellAt(reconstruction, x, y)
  if (!cell) return null
  const samples = cell.witnesses.map(id => {
    const view = views.find(v => v.id === id)
    if (!view) return null
    const dx = (view.camera.x - reconstruction.anchor.x) * muralDepth
    const dy = (view.camera.y - reconstruction.anchor.y) * muralDepth
    return {
      view,
      box: { x: Math.round(x + dx) - 8, y: Math.round(y + dy) - 8, w: 16, h: 16 },
    }
  }).filter((item): item is NonNullable<typeof item> => item !== null)
  return { cell, samples }
}

export function statusText(status: TraceCell['status']) {
  switch (status) {
    case 'evidence': return '有原照证据'
    case 'gap': return '缺证留空'
    case 'dispute': return '证据冲突'
  }
}
