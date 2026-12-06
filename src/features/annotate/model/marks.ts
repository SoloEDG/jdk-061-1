import type { Annotation, CaptureSet, PixelBox, Point } from '../../../shared/lab'
import { clamp } from '../../../shared/math'
import { cameraId } from '../../scene/model/scene'

/**
 * 把 origin 机位上的框按深度视差传播到目标机位。
 * 层在 camera 上的屏上位移为 camera * depth，
 * 因此 target 框位置 = origin 框位置 + (target - origin) * depth。
 */
export function projectBox(box: PixelBox, origin: Point, target: Point, depth: number, width: number, height: number): PixelBox {
  const dx = (target.x - origin.x) * depth
  const dy = (target.y - origin.y) * depth
  const x = Math.round(clamp(box.x + dx, 0, width - 1))
  const y = Math.round(clamp(box.y + dy, 0, height - 1))
  return {
    x, y,
    w: Math.min(box.w, width - x),
    h: Math.min(box.h, height - y),
  }
}

export function boxOn(mark: Annotation, camera: Point, set: CaptureSet): PixelBox {
  return projectBox(mark.box, mark.origin, camera, mark.depth, set.width, set.height)
}

export function annotationColor(kind: Annotation['kind']) {
  switch (kind) {
    case 'bar': return '#ff7a6b'
    case 'mural': return '#63d3ff'
    case 'groove': return '#c9a6ff'
    case 'unknown': return '#ffd35c'
  }
}

export const annotationLabels: Record<Annotation['kind'], string> = {
  bar: '栏杆',
  mural: '壁画纹样',
  groove: '凹槽纹样',
  unknown: '待判纹样',
}

function luma(data: Uint8ClampedArray, width: number, x: number, y: number) {
  const i = (y * width + x) * 4
  return data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722
}

/** 归一化互相关（基于亮度，含均值归一），越接近 1 越匹配。 */
function ncc(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, boxA: PixelBox, boxB: PixelBox) {
  const samples: Array<[number, number]> = []
  for (let yy = 0; yy < boxA.h; yy++) for (let xx = 0; xx < boxA.w; xx++) {
    const ax = boxA.x + xx
    const ay = boxA.y + yy
    const bx = boxB.x + Math.round(xx * boxB.w / boxA.w)
    const by = boxB.y + Math.round(yy * boxB.h / boxA.h)
    if (ax < 0 || ay < 0 || bx < 0 || by < 0) continue
    samples.push([luma(a, width, ax, ay), luma(b, width, bx, by)])
  }
  if (samples.length < 16) return 0
  const meanA = samples.reduce((s, p) => s + p[0], 0) / samples.length
  const meanB = samples.reduce((s, p) => s + p[1], 0) / samples.length
  let num = 0
  let da = 0
  let db = 0
  for (const [x, y] of samples) {
    const u = x - meanA
    const v = y - meanB
    num += u * v
    da += u * u
    db += v * v
  }
  if (da < 1 || db < 1) return 0
  return num / Math.sqrt(da * db)
}

export type Verdict = NonNullable<Annotation['verdict']>

/**
 * 待判纹样归属判别：取侧拍机位，把候选框分别按壁画深度与栏杆深度重投影，
 * 与源机位模板做 NCC。两深度得分接近则存疑（ambiguous），交人工/争议处理。
 */
export function classifyUnknown(mark: Annotation, set: CaptureSet, barDepth: number, muralDepth: number): Verdict {
  const origin = set.views.find(v => v.id === cameraId(mark.origin)) ?? set.views[4]
  const others = set.views.filter(v => v.id !== origin.id)
  let muralScore = 0
  let grooveScore = 0
  let used = 0
  for (const view of others) {
    const muralBox = projectBox(mark.box, mark.origin, view.camera, muralDepth, set.width, set.height)
    const grooveBox = projectBox(mark.box, mark.origin, view.camera, barDepth, set.width, set.height)
    muralScore += ncc(origin.pixels, view.pixels, set.width, mark.box, muralBox)
    grooveScore += ncc(origin.pixels, view.pixels, set.width, mark.box, grooveBox)
    used++
  }
  if (!used) return { kind: 'mural', score: 0, ambiguous: true }
  muralScore /= used
  grooveScore /= used
  const margin = Math.abs(muralScore - grooveScore)
  if (muralScore >= grooveScore) return { kind: 'mural', score: muralScore, ambiguous: margin < 0.08 }
  return { kind: 'groove', score: grooveScore, ambiguous: margin < 0.08 }
}
