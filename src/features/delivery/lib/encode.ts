import type { Annotation, CaptureSet, Reconstruction } from '../../../shared/lab'
import { canvas2d } from '../../../shared/canvas'
import { CELL } from '../../reconstruct/lib/reconstruct'

export async function encodePng(pixels: Uint8ClampedArray<ArrayBuffer>, width: number, height: number): Promise<Blob> {
  const { canvas, context } = canvas2d(width, height)
  context.putImageData(new ImageData(pixels, width, height), 0, 0)
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG 编码失败')), 'image/png')
  })
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function gapMaskImage(reconstruction: Reconstruction): Uint8ClampedArray<ArrayBuffer> {
  const { width, height } = reconstruction
  const out = new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
  for (const region of reconstruction.gaps) {
    const x1 = region.box.x + region.box.w
    const y1 = region.box.y + region.box.h
    for (let y = region.box.y; y < y1; y++) for (let x = region.box.x; x < x1; x++) {
      const i = (y * width + x) * 4
      out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; out[i + 3] = 255
    }
  }
  return out
}

export function manifest(
  set: CaptureSet,
  reconstruction: Reconstruction,
  annotations: readonly Annotation[],
  muralDepth: number,
) {
  return {
    set: set.name,
    anchor: reconstruction.anchor,
    apertureViews: reconstruction.aperture,
    usedViews: reconstruction.usedViews,
    muralDepth,
    reconstructionKey: reconstruction.key,
    cellSize: CELL,
    evidenceRatio: Number(reconstruction.evidenceRatio.toFixed(4)),
    disputeRatio: Number(reconstruction.disputeRatio.toFixed(4)),
    gapRegions: reconstruction.gaps,
    disputeRegions: reconstruction.disputes,
    annotations: annotations.map(mark => ({
      id: mark.id, kind: mark.kind, label: mark.label,
      depth: mark.depth, origin: mark.origin, box: mark.box, verdict: mark.verdict ?? null,
    })),
    notice: '透明像素 = 无机位提供壁画证据；黄黑斜纹 = 跨机位互不相容的争议范围。凹槽线不属于壁画，不会写入 mural.png。',
  }
}
