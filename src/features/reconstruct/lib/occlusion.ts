import type { Annotation, Aperture, Capture, CaptureSet, Point } from '../../../shared/lab'
import { distanceSq } from '../../../shared/math'
import { boxOn, projectBox } from '../../annotate/model/marks'

/** 按光圈档位选取参与融合的机位；最小光圈仅展示机位自身。 */
export function selectViews(set: CaptureSet, anchor: Point, aperture: Aperture): Capture[] {
  const ranked = [...set.views].sort((a, b) => distanceSq(a.camera, anchor) - distanceSq(b.camera, anchor))
  if (aperture === 1) return [ranked[0]]
  if (aperture === 3) {
    const same = set.views.filter(v => v.camera.x === ranked[0].camera.x)
      .sort((a, b) => distanceSq(a.camera, anchor) - distanceSq(b.camera, anchor))
    return same.slice(0, 3)
  }
  return ranked.slice(0, aperture)
}

/**
 * 近景遮挡的几何本质：输出壁画点 X 在 view 视角下的采样位置
 * s = X + (view - anchor) * muralDepth；而栏柱在该视角位于
 * B_view = B_anchor + (view - anchor) * barDepth。
 * 因此对每个视角，把 anchor 机位上的栏柱框按 (barDepth - muralDepth)
 * 的相对视差重投影，得到该视角真正无效的采样区间，逐视角栅格化。
 */
function rasterize(set: CaptureSet, marks: readonly Annotation[], anchor: Point, muralDepth: number, grow = 1) {
  const result = new Map<string, Uint8Array>()
  for (const view of set.views) {
    const mask = new Uint8Array(set.width * set.height)
    for (const mark of marks) {
      const anchorBox = boxOn(mark, anchor, set)
      const relative = mark.depth - muralDepth
      const box = projectBox(anchorBox, anchor, view.camera, relative, set.width, set.height)
      const x0 = Math.max(0, box.x - grow)
      const x1 = Math.min(set.width, box.x + box.w + grow)
      const y0 = Math.max(0, box.y - grow)
      const y1 = Math.min(set.height, box.y + box.h + grow)
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * set.width + x] = 1
    }
    result.set(view.id, mask)
  }
  return result
}

export function buildOcclusion(
  set: CaptureSet,
  annotations: readonly Annotation[],
  anchor: Point,
  muralDepth: number,
): Map<string, Uint8Array> {
  const bars = annotations.filter(mark =>
    mark.kind === 'bar' || (mark.kind === 'unknown' && mark.verdict?.kind === 'groove'))
  return rasterize(set, bars, anchor, muralDepth, 1)
}

export function grooveMask(
  set: CaptureSet,
  annotations: readonly Annotation[],
  anchor: Point,
  muralDepth: number,
): Map<string, Uint8Array> {
  const grooves = annotations.filter(mark =>
    mark.kind === 'groove' || (mark.kind === 'unknown' && mark.verdict?.kind === 'groove'))
  return rasterize(set, grooves, anchor, muralDepth, 1)
}
