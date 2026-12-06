import type { GroundTruth, PixelBox, Point } from '../../../shared/lab'
import { makeRng } from '../../../shared/math'
import { canvas2d } from '../../../shared/canvas'
import { cameraId, type BarSpec, type RGB, type SceneSpec } from '../model/scene'

function fill(ctx: CanvasRenderingContext2D, color: RGB, alpha = 1) {
  ctx.fillStyle = `rgba(${color[0]},${color[1]},${color[2]},${alpha})`
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: RGB, ring = false) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  if (ring) {
    ctx.lineWidth = Math.max(2, radius * 0.28)
    ctx.strokeStyle = `rgb(${color[0]},${color[1]},${color[2]})`
    ctx.stroke()
  } else {
    fill(ctx, color)
    ctx.fill()
  }
}

/** 某一层在指定机位上的屏幕位移（层视差 × 机位坐标）。 */
function layerShift(spec: SceneSpec, parallax: number, camera: Point) {
  return { dx: parallax * camera.x, dy: parallax * camera.y }
}

function barBox(spec: SceneSpec, bar: BarSpec, camera: Point): PixelBox {
  const { dx, dy } = layerShift(spec, spec.barParallax, camera)
  const x = bar.centerX - bar.width / 2 + dx
  return { x: Math.round(x), y: Math.round(dy - 14), w: bar.width, h: spec.height + 28 }
}

function drawWall(ctx: CanvasRenderingContext2D, spec: SceneSpec) {
  fill(ctx, spec.wall)
  ctx.fillRect(0, 0, spec.width, spec.height)
  const rng = makeRng(spec.kind === 'mural' ? 7127 : 9311)
  // 墙面砖缝与颗粒，全部确定性生成
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'
  ctx.lineWidth = 1
  for (let x = 0; x <= spec.width; x += 80) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, spec.height); ctx.stroke()
  }
  for (let y = 0; y <= spec.height; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(spec.width, y + 0.5); ctx.stroke()
  }
  for (let i = 0; i < 1400; i++) {
    const x = Math.floor(rng() * spec.width)
    const y = Math.floor(rng() * spec.height)
    const v = rng() > 0.5 ? 255 : 0
    ctx.fillStyle = `rgba(${v},${v},${v},0.025)`
    ctx.fillRect(x, y, 1, 1)
  }
}

function drawMural(ctx: CanvasRenderingContext2D, spec: SceneSpec, camera: Point) {
  const { dx, dy } = layerShift(spec, spec.muralParallax, camera)
  ctx.save()
  ctx.translate(dx, dy)
  const p = spec.panel
  fill(ctx, p.color)
  ctx.fillRect(p.x, p.y, p.w, p.h)
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'
  ctx.strokeRect(p.x + 6, p.y + 6, p.w - 12, p.h - 12)
  for (const motif of spec.motifs) {
    circle(ctx, motif.cx, motif.cy, motif.radius, motif.color, motif.ring)
  }
  if (spec.seam) {
    // 壁画真线：远景层，位移小，跨机位保持稳定
    fill(ctx, spec.seam.color)
    ctx.fillRect(spec.seam.muralX0, spec.seam.muralY - 2, spec.seam.muralX1 - spec.seam.muralX0, 4)
  }
  ctx.restore()
}

function drawBar(ctx: CanvasRenderingContext2D, spec: SceneSpec, bar: BarSpec, camera: Point) {
  const box = barBox(spec, bar, camera)
  ctx.save()
  // 柱体投影
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.fillRect(box.x + 4, box.y, box.w, box.h)
  fill(ctx, bar.color)
  ctx.fillRect(box.x, box.y, box.w, box.h)
  // 两侧明暗棱
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fillRect(box.x, box.y, 4, box.h)
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.fillRect(box.x + box.w - 4, box.y, 4, box.h)
  // 竖向凹槽
  fill(ctx, bar.grooveColor)
  const grooveX = box.x + bar.width / 2 - 3
  ctx.fillRect(grooveX, box.y, 6, box.h)
  for (const motif of bar.grooves) {
    circle(ctx, box.x + motif.ox, motif.oy + box.y, motif.radius, motif.color)
  }
  if (spec.seam && spec.seam.grooveBarId === bar.id) {
    // 栏杆凹槽线：近景层，随柱体大幅位移；中央机位与壁画真线同色相接
    fill(ctx, spec.seam.color)
    ctx.fillRect(box.x + bar.width / 2 - 2, spec.seam.grooveY + box.y, 4, 30)
  }
  ctx.restore()
}

type RenderedStudy = Readonly<{
  pixels: Uint8ClampedArray<ArrayBuffer>
  ground: GroundTruth
}>
function renderStudy(spec: SceneSpec, cameras: readonly Point[]): RenderedStudy {
  const { canvas, context } = canvas2d(spec.width, spec.height)
  const barBoxes: GroundTruth['bars'] = spec.bars.map(bar => ({
    id: bar.id,
    depth: spec.barParallax,
    parallax: spec.barParallax,
    color: bar.color,
    boxes: Object.fromEntries(cameras.map(camera => [cameraId(camera), barBox(spec, bar, camera)])),
  }))
  const ground: GroundTruth = {
    bars: barBoxes,
    mural: { depth: spec.muralParallax, parallax: spec.muralParallax },
    ornaments: [
      ...spec.motifs.map(motif => ({ id: motif.id, kind: 'mural' as const, depth: spec.muralParallax })),
      ...spec.bars.flatMap(bar => bar.grooves.map(motif => ({
        id: motif.id, kind: 'groove' as const, depth: spec.barParallax,
      }))),
    ],
  }
  // 仅需要一个机位的像素；逐机位渲染由 collections 循环调用本函数。
  const camera = cameras[0]
  drawWall(context, spec)
  drawMural(context, spec, camera)
  for (const bar of spec.bars) drawBar(context, spec, bar, camera)
  return { pixels: context.getImageData(0, 0, spec.width, spec.height).data, ground }
}

export function renderView(spec: SceneSpec, camera: Point) {
  return renderStudy(spec, [camera])
}

export function groundFor(spec: SceneSpec, cameras: readonly Point[]): GroundTruth {
  return renderStudy(spec, cameras).ground
}
