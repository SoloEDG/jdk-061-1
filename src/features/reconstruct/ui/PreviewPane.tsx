import { useEffect, useRef, type PointerEvent } from 'react'
import type { Reconstruction } from '../../../shared/lab'
import { pixelsToCanvas } from '../../../shared/canvas'

export function PreviewPane({ reconstruction, showProvenance, onTrace, pending }: {
  reconstruction: Reconstruction | null
  showProvenance: boolean
  onTrace: (x: number, y: number) => void
  pending: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!ref.current || !reconstruction) return
    const source = showProvenance ? reconstruction.provenance : reconstruction.pixels
    pixelsToCanvas(ref.current, source, reconstruction.width, reconstruction.height)
  }, [reconstruction, showProvenance])

  function pick(event: PointerEvent<HTMLCanvasElement>) {
    if (!reconstruction) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.round((event.clientX - rect.left) / rect.width * reconstruction.width)
    const y = Math.round((event.clientY - rect.top) / rect.height * reconstruction.height)
    onTrace(x, y)
  }

  return <div className="preview-stage">
    <div className="preview-frame">
      {reconstruction ? <canvas
        ref={ref}
        width={reconstruction.width}
        height={reconstruction.height}
        className="preview-canvas"
        onPointerDown={pick}
      /> : <div className="preview-placeholder">等待重建…</div>}
      {pending && <div className="preview-busy">重建中…</div>}
    </div>
    <p className="preview-caption">
      {showProvenance
        ? '溯源染色图：颜色=主证据机位，灰格=缺证留空，黄黑斜纹=争议。点击像素回到原照。'
        : '壁画成片：透明区域没有任何机位提供证据。点击任意位置查看它来自哪张原照。'}
    </p>
  </div>
}
