import type { Annotation, Aperture, Point, Reconstruction } from '../../../shared/lab'

export type WorkerInput =
  | Readonly<{ kind: 'render'; setId: string; annotations: readonly Annotation[]; anchor: Point; aperture: Aperture; muralDepth: number; key: string }>

export type WorkerOutput =
  | Readonly<{ kind: 'result'; image: Reconstruction }>
  | Readonly<{ kind: 'failure'; key: string }>
