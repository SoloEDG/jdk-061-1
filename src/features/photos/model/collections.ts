import type { Capture, CaptureSet, GroundTruth, LabState, PixelBox, StudyKind } from '../../../shared/lab'
import { hashString } from '../../../shared/math'
import { canvas2d } from '../../../shared/canvas'
import { cameraId, cameraSlots, type SceneSpec } from '../../scene/model/scene'
import { scenes } from '../../scene/model/sceneSpecs'
import { groundFor, renderView } from '../../scene/lib/renderScene'

function thumbnail(pixels: Uint8ClampedArray<ArrayBuffer>, width: number, height: number) {
  const tw = 96
  const th = Math.max(20, Math.round(tw * height / width))
  const { canvas, context } = canvas2d(tw, th)
  context.putImageData(new ImageData(pixels, width, height), 0, 0)
  const tiny = canvas2d(tw, th)
  tiny.context.drawImage(canvas, 0, 0, tw, th)
  return tiny.canvas.toDataURL('image/jpeg', 0.8)
}

function specById(kind: StudyKind): SceneSpec {
  const spec = scenes.find(item => item.kind === kind)
  if (!spec) throw new Error('未知研究场景。')
  return spec
}

/** 依据场景提示生成初始圈注（用户仍可增删改）。 */
export function hintAnnotations(spec: SceneSpec, ground: GroundTruth) {
  const center = cameraSlots[4]
  const marks = []
  for (const bar of ground.bars) {
    const box: PixelBox = bar.boxes[cameraId(center)]
    marks.push({
      id: `hint-${bar.id}`, kind: 'bar' as const, label: `栏杆 ${bar.id}`,
      depth: bar.parallax, origin: center, box,
    })
  }
  for (const motifId of spec.hint.motifIds) {
    const motif = spec.motifs.find(m => m.id === motifId)
    const groove = spec.bars.flatMap(b => b.grooves).find(g => g.id === motifId)
    if (motif) {
      marks.push({
        id: `hint-${motif.id}`, kind: 'mural' as const, label: `壁画纹样 ${motif.id}`,
        depth: spec.muralParallax, origin: center,
        box: { x: motif.cx - motif.radius - 3, y: motif.cy - motif.radius - 3, w: motif.radius * 2 + 6, h: motif.radius * 2 + 6 },
      })
    } else if (groove) {
      const bar = ground.bars.find(b => b.id === groove.barId)!
      const bb = bar.boxes[cameraId(center)]
      marks.push({
        id: `hint-${groove.id}`, kind: 'groove' as const, label: `凹槽纹样 ${groove.id}`,
        depth: spec.barParallax, origin: center,
        box: { x: bb.x + groove.ox - groove.radius - 3, y: bb.y + groove.oy - groove.radius - 3, w: groove.radius * 2 + 6, h: groove.radius * 2 + 6 },
      })
    }
  }
  if (spec.hint.unknownMotifId) {
    const groove = spec.bars.flatMap(b => b.grooves).find(g => g.id === spec.hint.unknownMotifId)!
    const bar = ground.bars.find(b => b.id === groove.barId)!
    const bb = bar.boxes[cameraId(center)]
    marks.push({
      id: 'hint-unknown', kind: 'unknown' as const, label: '待判纹样（侧拍露出）',
      depth: spec.muralParallax, origin: center, verdict: null,
      box: { x: bb.x + groove.ox - groove.radius - 4, y: bb.y + groove.oy - groove.radius - 4, w: groove.radius * 2 + 8, h: groove.radius * 2 + 8 },
    })
  }
  return marks
}

export function loadStudy(kind: StudyKind): LabState {
  const spec = specById(kind)
  const ground = groundFor(spec, cameraSlots)
  const views: Capture[] = cameraSlots.map((camera, index) => {
    const rendered = renderView(spec, camera)
    return {
      id: cameraId(camera),
      title: `机位 ${camera.x},${camera.y}`,
      camera,
      pixels: rendered.pixels,
      width: spec.width,
      height: spec.height,
      thumbnail: thumbnail(rendered.pixels, spec.width, spec.height),
    }
  })
  const set: CaptureSet = { id: `study-${kind}`, name: spec.name, views, width: spec.width, height: spec.height }
  return { set, ground, annotations: hintAnnotations(spec, ground) }
}

export async function loadFiles(files: readonly File[]): Promise<LabState> {
  if (files.length !== 9) throw new Error('请选择 9 张同尺寸照片，文件名按机位左上至右下排列。')
  const sorted = [...files].sort((a: File, b: File) => (a.name as string).localeCompare(b.name, 'en', { numeric: true }))
  const views: Capture[] = []
  for (const [index, file] of sorted.entries()) {
    const camera = cameraSlots[index]
    const bitmap = await createImageBitmap(file)
    try {
      if (Math.min(bitmap.width, bitmap.height) < 24) throw new Error(`${file.name}：图像短边至少为 24 px。`)
      const scale = Math.min(1, 900 / bitmap.width, 650 / bitmap.height)
      const width = Math.round(bitmap.width * scale)
      const height = Math.round(bitmap.height * scale)
      const { canvas, context } = canvas2d(width, height)
      context.drawImage(bitmap, 0, 0, width, height)
      const pixels = context.getImageData(0, 0, width, height).data
      views.push({
        id: cameraId(camera), title: file.name, camera,
        pixels, width, height, thumbnail: thumbnail(pixels, width, height),
      })
    } finally {
      bitmap.close()
    }
  }
  const [first] = views
  if (views.some(view => view.width !== first.width || view.height !== first.height)) {
    throw new Error('九张照片需要具有相同尺寸。')
  }
  const set: CaptureSet = {
    id: `import-${hashString(sorted.map(f => f.name).join('|'))}`,
    name: '自定义 3 × 3 阵列（无内置真值）',
    views, width: first.width, height: first.height,
  }
  return { set, ground: null, annotations: [] }
}
