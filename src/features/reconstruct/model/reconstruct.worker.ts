import type { CaptureSet } from '../../../shared/lab'
import { reconstruct } from '../lib/reconstruct'
import type { WorkerInput, WorkerOutput } from './messages'

let set: CaptureSet | undefined

self.onmessage = (event: MessageEvent<WorkerInput | { kind: 'load'; set: CaptureSet }>) => {
  const task = event.data
  if (task.kind === 'load') {
    set = task.set
    return
  }
  try {
    if (!set) throw Error('Capture set unavailable')
    const image = { ...reconstruct(set, task.annotations, task.anchor, task.aperture, task.muralDepth), key: task.key }
    const message: WorkerOutput = { kind: 'result', image }
    self.postMessage(message, { transfer: [image.pixels.buffer, image.provenance.buffer] })
  } catch (error) {
    console.error(error)
    const message: WorkerOutput = { kind: 'failure', key: task.key }
    self.postMessage(message)
  }
}
