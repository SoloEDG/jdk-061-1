import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Annotation, Capture, CaptureSet, MarkKind, PixelBox } from '../../../shared/lab'
import { pixelsToCanvas } from '../../../shared/canvas'
import { annotationColor, annotationLabels, boxOn } from '../model/marks'

export type DraftRequest = Readonly<{ kind: MarkKind; box: PixelBox }>

export function AnnotationCanvas({ set, view, annotations, traceSampleBoxes, tool, onDraft, onSelect, selectedId }: {
  set: CaptureSet
  view: Capture
  annotations: readonly Annotation[]
  traceSampleBoxes: readonly { x: number; y: number; w: number; h: number }[]
  tool: MarkKind | 'inspect'
  onDraft: (request: DraftRequest) => void
  onSelect: (id: string | null) => void
  selectedId: string | null
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)

  useEffect(() => {
    if (ref.current) pixelsToCanvas(ref.current, view.pixels, set.width, set.height)
  }, [view, set.width, set.height])

  function toImage(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: (event.clientX - rect.left) / rect.width * set.width,
      y: (event.clientY - rect.top) / rect.height * set.height,
    }
  }

  function begin(event: PointerEvent<HTMLCanvasElement>) {
    if (tool === 'inspect') {
      onSelect(null)
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = toImage(event)
    setDrag({ x0: point.x, y0: point.y, x1: point.x, y1: point.y })
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag) return
    const point = toImage(event)
    setDrag(current => current ? { ...current, x1: point.x, y1: point.y } : null)
  }

  function end() {
    if (!drag || tool === 'inspect') return
    const x = Math.max(0, Math.min(drag.x0, drag.x1))
    const y = Math.max(0, Math.min(drag.y0, drag.y1))
    const w = Math.abs(drag.x1 - drag.x0)
    const h = Math.abs(drag.y1 - drag.y0)
    setDrag(null)
    if (w < 6 || h < 6) return
    onDraft({ kind: tool, box: { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) } })
  }

  const dragBox: PixelBox | null = drag ? {
    x: Math.round(Math.min(drag.x0, drag.x1)),
    y: Math.round(Math.min(drag.y0, drag.y1)),
    w: Math.round(Math.abs(drag.x1 - drag.x0)),
    h: Math.round(Math.abs(drag.y1 - drag.y0)),
  } : null

  return <div className="annotation-stage">
    <canvas
      ref={ref}
      className="annotation-canvas"
      width={set.width}
      height={set.height}
      style={{ cursor: tool === 'inspect' ? 'crosshair' : 'copy' }}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
    />
    <Overlay
      view={view}
      set={set}
      annotations={annotations}
      traceSampleBoxes={traceSampleBoxes}
      dragBox={dragBox}
      tool={tool}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  </div>
}

function Overlay({ view, set, annotations, traceSampleBoxes, dragBox, tool, selectedId, onSelect }: {
  view: Capture
  set: CaptureSet
  annotations: readonly Annotation[]
  traceSampleBoxes: readonly PixelBox[]
  dragBox: PixelBox | null
  tool: MarkKind | 'inspect'
  selectedId: string | null
  onSelect: (id: string | null) => void
}) {
  return <svg
    className="annotation-overlay"
    viewBox={`0 0 ${set.width} ${set.height}`}
    preserveAspectRatio="none"
  >
    {annotations.map(mark => {
      const box = boxOn(mark, view.camera, set)
      const color = annotationColor(mark.kind)
      const selected = mark.id === selectedId
      return <g key={mark.id} className="mark" onClick={() => onSelect(mark.id)}>
        <rect
          x={box.x} y={box.y} width={box.w} height={box.h}
          fill={color} fillOpacity={selected ? 0.22 : 0.10}
          stroke={color} strokeWidth={selected ? 2.4 : 1.4}
          strokeDasharray={mark.kind === 'unknown' ? '6 4' : undefined}
        />
        <text x={box.x + 3} y={box.y + 13} fill={color} fontSize="12" className="mark-text">
          {annotationLabels[mark.kind]}
        </text>
      </g>
    })}
    {traceSampleBoxes.map((box, index) => (
      <rect key={`trace-${index}`} x={box.x} y={box.y} width={box.w} height={box.h}
        fill="none" stroke="#ffffff" strokeWidth={1.6} strokeDasharray="4 3" />
    ))}
    {dragBox && tool !== 'inspect' && <rect
      x={dragBox.x} y={dragBox.y} width={dragBox.w} height={dragBox.h}
      fill={annotationColor(tool)} fillOpacity={0.18}
      stroke={annotationColor(tool)} strokeWidth={2}
    />}
  </svg>
}
