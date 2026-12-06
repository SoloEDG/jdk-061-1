import { useEffect, useMemo, useRef, useState } from 'react'
import type { Annotation, Aperture, CaptureSet, Point, Reconstruction } from '../../../shared/lab'
import type { WorkerInput, WorkerOutput } from './messages'

export function useReconstruction(
  set: CaptureSet | null,
  annotations: readonly Annotation[],
  anchor: Point,
  aperture: Aperture,
  muralDepth: number,
) {
  const worker = useRef<Worker | null>(null)
  const lastSet = useRef<CaptureSet | null>(null)
  const [result, setResult] = useState<Reconstruction | null>(null)
  const [failed, setFailed] = useState(false)
  const key = set ? `${set.id}:${anchor.x},${anchor.y}:a${aperture}:d${muralDepth}:n${annotations.length}` : ''
  const request = useMemo<WorkerInput | null>(() => set ? ({
    kind: 'render', setId: set.id, annotations, anchor, aperture, muralDepth, key,
  }) : null, [set, annotations, anchor, aperture, muralDepth, key])

  useEffect(() => {
    const next = new Worker(new URL('./reconstruct.worker.ts', import.meta.url), { type: 'module' })
    worker.current = next
    next.onmessage = (event: MessageEvent<WorkerOutput>) => {
      const message = event.data
      if (message.kind === 'result') setResult(message.image)
      else setFailed(true)
    }
    next.onerror = () => setFailed(true)
    return () => {
      next.terminate()
      worker.current = null
      lastSet.current = null
    }
  }, [])

  useEffect(() => {
    if (!set || !request) return
    const active = worker.current
    if (!active) return
    const timer = window.setTimeout(() => {
      if (lastSet.current !== set) {
        active.postMessage({ kind: 'load', set })
        lastSet.current = set
      }
      active.postMessage(request)
    }, 40)
    return () => clearTimeout(timer)
  }, [set, request])

  return {
    fresh: request?.key && result?.key.startsWith(request.setId) && result.key === request.key ? result : null,
    visible: result,
    error: failed,
  }
}
