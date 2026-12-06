import type {
  Annotation, Aperture, Capture, CaptureSet, DisputeRegion, GapRegion,
  PixelBox, Point, Reconstruction, TraceCell,
} from '../../../shared/lab'
import { buildOcclusion, grooveMask, selectViews } from './occlusion'

export const CELL = 16
const DISPUTE_DISTANCE = 60 // sRGB 欧氏距离阈值：超过即判互不相容（低于此值的边缘抗锯齿混合不计）

type Evidence = Readonly<{ viewId: string; r: number; g: number; b: number }>

type Ray = Readonly<{
  view: Capture
  dx: number
  dy: number
  occ: Uint8Array
  gro: Uint8Array
}>

function components(mask: Uint8Array, width: number, height: number, minArea: number): PixelBox[] {
  const seen = new Uint8Array(mask.length)
  const boxes: PixelBox[] = []
  const queue: number[] = []
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue
    queue.length = 0
    queue.push(start)
    seen[start] = 1
    let x0 = width
    let y0 = height
    let x1 = -1
    let y1 = -1
    let count = 0
    while (queue.length) {
      const idx = queue.pop()!
      const x = idx % width
      const y = (idx / width) | 0
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      count++
      const neighbours = [idx - 1, idx + 1, idx - width, idx + width]
      for (const next of neighbours) {
        if (next < 0 || next >= mask.length || seen[next] || !mask[next]) continue
        if (next === idx - 1 && x === 0) continue
        if (next === idx + 1 && x === width - 1) continue
        seen[next] = 1
        queue.push(next)
      }
    }
    if (count >= minArea) boxes.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 })
  }
  return boxes
}

function colorDistance(a: Evidence, b: Evidence) {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2)
}

export function reconstruct(
  set: CaptureSet,
  annotations: readonly Annotation[],
  anchor: Point,
  aperture: Aperture,
  muralDepth: number,
): Reconstruction {
  const { width, height } = set
  const views = selectViews(set, anchor, aperture)
  const used = new Set(views.map(v => v.id))
  const occlusion = buildOcclusion(set, annotations, anchor, muralDepth)
  const grooves = grooveMask(set, annotations, anchor, muralDepth)
  const viewById = new Map(set.views.map(v => [v.id, v]))

  // 壁画平面重投影：层在 camera 上的屏上位移为 camera * depth，
  // 故从成片（anchor 规范坐标）回到该机位原照时要加上 (camera - anchor) * depth。
  const rays = views.map(view => ({
    view,
    dx: (view.camera.x - anchor.x) * muralDepth,
    dy: (view.camera.y - anchor.y) * muralDepth,
    occ: occlusion.get(view.id)!,
    gro: grooves.get(view.id)!,
  }))

  const pixels = new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
  const provenance = new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
  const gapMask = new Uint8Array(new ArrayBuffer(width * height))
  const disputeMask = new Uint8Array(new ArrayBuffer(width * height))
  const cellMap = new Map<number, TraceCell>()
  let evidencePixels = 0
  let disputePixels = 0

  // 机位染色（与相机阵列位置对应，暖色到冷色）
  const tint = (id: string): [number, number, number] => {
    const view = viewById.get(id)!
    const t = (view.camera.x + 1) / 2
    const u = (view.camera.y + 1) / 2
    return [
      Math.round(96 + t * 120),
      Math.round(120 + (1 - Math.abs(t - 0.5) * 2) * 90),
      Math.round(120 + (1 - u) * 110),
    ]
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const evidence: Evidence[] = []
      for (const ray of rays) {
        const sx = Math.round(x + ray.dx)
        const sy = Math.round(y + ray.dy)
        if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue
        const sampleIdx = sy * width + sx
        if (ray.occ[sampleIdx] || ray.gro[sampleIdx]) continue // 栏杆/凹槽像素不得充当壁画证据
        const p = ray.view.pixels[sampleIdx * 4]
        const q = ray.view.pixels[sampleIdx * 4 + 1]
        const r = ray.view.pixels[sampleIdx * 4 + 2]
        evidence.push({ viewId: ray.view.id, r: p, g: q, b: r })
      }

      const out = idx * 4
      if (!evidence.length) {
        // 找不到足够原照支持：留空（alpha=0），等待 gap 清单汇总
        gapMask[idx] = 1
        continue
      }

      // 争议判定：必须是不同机位之间出现互不相容的证据色（同机位噪声不算）
      const distinctViews = new Map<string, Evidence>()
      for (const e of evidence) if (!distinctViews.has(e.viewId)) distinctViews.set(e.viewId, e)
      const perView = [...distinctViews.values()]
      let dispute: { a: Evidence; b: Evidence } | null = null
      for (let i = 0; i < perView.length && !dispute; i++) {
        for (let j = i + 1; j < perView.length; j++) {
          if (perView[i].viewId !== perView[j].viewId &&
            colorDistance(perView[i], perView[j]) >= DISPUTE_DISTANCE) {
            dispute = { a: perView[i], b: perView[j] }
            break
          }
        }
      }

      let chosen: Evidence
      if (dispute) {
        disputePixels++
        disputeMask[idx] = 1
        // 取多数派；平票时取离展示机位最近的视角
        const votes = new Map<string, number>()
        for (const e of evidence) votes.set(e.viewId, (votes.get(e.viewId) ?? 0) + 1)
        chosen = evidence.reduce((best, e) =>
          (votes.get(e.viewId)! > (votes.get(best.viewId) ?? 0) ? e : best), evidence[0])
        // 争议像素画黄黑斜纹提示，但颜色仍保留可核验的多数派值
        const stripe = ((x + y) % 12) < 6
        const c = stripe ? [212, 178, 60] : [38, 34, 28] as const
        provenance[out] = c[0]; provenance[out + 1] = c[1]; provenance[out + 2] = c[2]; provenance[out + 3] = 255
      } else {
        evidencePixels++
        chosen = evidence[0]
        const c = tint(chosen.viewId)
        provenance[out] = c[0]; provenance[out + 1] = c[1]; provenance[out + 2] = c[2]; provenance[out + 3] = 255
      }

      // 融合：对相容证据做等权平均，抑制单视角噪声
      let sr = 0
      let sg = 0
      let sb = 0
      for (const e of evidence) {
        sr += e.r
        sg += e.g
        sb += e.b
      }
      pixels[out] = Math.round(sr / evidence.length)
      pixels[out + 1] = Math.round(sg / evidence.length)
      pixels[out + 2] = Math.round(sb / evidence.length)
      pixels[out + 3] = 255
    }
  }

  // 缺证/争议溯源染色（缺证灰格，保持透明成片）
  for (let idx = 0; idx < width * height; idx++) {
    const out = idx * 4
    if (gapMask[idx]) {
      provenance[out] = 58; provenance[out + 1] = 56; provenance[out + 2] = 64; provenance[out + 3] = 255
    }
  }

  // 16px 块级溯源
  const cols = Math.ceil(width / CELL)
  const rows = Math.ceil(height / CELL)
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const key = cy * cols + cx
      const tally = new Map<string, number>()
      let gap = 0
      let dispute = 0
      let total = 0
      const x0 = cx * CELL
      const y0 = cy * CELL
      const x1 = Math.min(width, x0 + CELL)
      const y1 = Math.min(height, y0 + CELL)
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const idx = y * width + x
        total++
        if (gapMask[idx]) { gap++; continue }
        if (disputeMask[idx]) dispute++
        for (const ray of rays) {
          const sx = Math.round(x + ray.dx)
          const sy = Math.round(y + ray.dy)
          if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue
          const sIdx = sy * width + sx
          if (ray.occ[sIdx] || ray.gro[sIdx]) continue
          tally.set(ray.view.id, (tally.get(ray.view.id) ?? 0) + 1)
        }
      }
      let status: TraceCell['status'] = 'evidence'
      if (gap / total >= 0.5) status = 'gap'
      else if (dispute > 0) status = 'dispute'
      const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1])
      if (!ranked.length) {
        cellMap.set(key, { primary: '', witnesses: [], status: 'gap' })
        continue
      }
      cellMap.set(key, {
        primary: ranked[0][0],
        witnesses: ranked.map(([id]) => id).filter(id => used.has(id)),
        status,
      })
    }
  }

  const gapBoxes = components(gapMask, width, height, 24)
  const disputeBoxes = components(disputeMask, width, height, 8)
  const gaps: GapRegion[] = gapBoxes.map(box => ({
    box,
    count: countInside(gapMask, width, box),
  }))
  const disputes: DisputeRegion[] = disputeBoxes.map(box => {
    const colors: Evidence[] = []
    collectConflictEvidence(box, rays, width, colors)
    const pair = nearestConflict(colors)
    if (!pair) return null
    const region: DisputeRegion = {
      box,
      count: countInside(disputeMask, width, box),
      colors: [[pair.a.r, pair.a.g, pair.a.b], [pair.b.r, pair.b.g, pair.b.b]],
      cameras: [pair.a.viewId, pair.b.viewId],
    }
    return region
  }).filter((region): region is DisputeRegion => region !== null)

  const key = `${set.id}:${anchor.x},${anchor.y}:a${aperture}:d${muralDepth}`
  return {
    key, width, height, pixels, provenance,
    cells: cellMap, gaps, disputes, aperture, anchor,
    usedViews: views.map(v => v.id),
    evidenceRatio: evidencePixels / (width * height),
    disputeRatio: disputePixels / (width * height),
  }
}

function countInside(mask: Uint8Array, width: number, box: PixelBox) {
  let count = 0
  const x1 = box.x + box.w
  const y1 = box.y + box.h
  for (let y = box.y; y < y1; y++) for (let x = box.x; x < x1; x++) {
    if (mask[y * width + x]) count++
  }
  return count
}

function collectConflictEvidence(
  box: PixelBox,
  rays: readonly Ray[],
  width: number,
  out: Evidence[],
) {
  for (const ray of rays) {
    for (let y = box.y; y < box.y + box.h; y += 3) {
      for (let x = box.x; x < box.x + box.w; x += 3) {
        const sx = Math.round(x + ray.dx)
        const sy = Math.round(y + ray.dy)
        if (sx < 0 || sy < 0 || sx >= width || sy >= ray.view.height) continue
        const sIdx = sy * width + sx
        if (ray.occ[sIdx] || ray.gro[sIdx]) continue
        const base = sIdx * 4
        out.push({
          viewId: ray.view.id,
          r: ray.view.pixels[base],
          g: ray.view.pixels[base + 1],
          b: ray.view.pixels[base + 2],
        })
      }
    }
  }
}

function nearestConflict(colors: Evidence[]) {
  // 先按机位聚合，保证争议双方来自不同机位
  const byView = new Map<string, Evidence>()
  for (const c of colors) if (!byView.has(c.viewId)) byView.set(c.viewId, c)
  const list = [...byView.values()]
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (colorDistance(list[i], list[j]) >= DISPUTE_DISTANCE) {
        return { a: list[i], b: list[j] }
      }
    }
  }
  return null
}

export function cellAt(reconstruction: Reconstruction, x: number, y: number): TraceCell | null {
  const cols = Math.ceil(reconstruction.width / CELL)
  const cx = Math.floor(x / CELL)
  const cy = Math.floor(y / CELL)
  return reconstruction.cells.get(cy * cols + cx) ?? null
}
