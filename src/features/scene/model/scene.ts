import type { Point, StudyKind } from '../../../shared/lab'

export type RGB = readonly [number, number, number]

/** 壁画层上的一块纹样。 */
export type MuralMotif = Readonly<{
  id: string
  /** 壁画层坐标（视差为 0 的规范画面坐标）。 */
  cx: number
  cy: number
  radius: number
  color: RGB
  ring?: boolean
}>

/** 栏杆柱面凹槽里的纹样：随柱体视差移动。 */
export type GrooveMotif = Readonly<{
  id: string
  barId: string
  /** 相对柱体左上的偏移。 */
  ox: number
  oy: number
  radius: number
  color: RGB
}>

export type BarSpec = Readonly<{
  id: string
  /** 规范画面（中央机位）柱体左上角 x；y 固定为全高。 */
  centerX: number
  width: number
  color: RGB
  grooveColor: RGB
  grooves: readonly GrooveMotif[]
}>

export type SceneSpec = Readonly<{
  kind: StudyKind
  name: string
  width: number
  height: number
  wall: RGB
  panel: Readonly<{ x: number; y: number; w: number; h: number; color: RGB }>
  muralParallax: number
  barParallax: number
  motifs: readonly MuralMotif[]
  bars: readonly BarSpec[]
  /** seam 场景的两条同色线。 */
  seam?: Readonly<{
    color: RGB
    muralY: number
    muralX0: number
    muralX1: number
    grooveY: number
    grooveX0: number
    grooveX1: number
    grooveBarId: string
  }>
  /** 场景自带的初始标注建议（规范画面坐标）。 */
  hint: Readonly<{ barIds: readonly string[]; motifIds: readonly string[]; unknownMotifId: string | null }>
}>

export const cameraSlots: readonly Point[] =
  Array.from({ length: 9 }, (_, i) => ({ x: i % 3 - 1, y: Math.floor(i / 3) - 1 }))

export function cameraId(camera: Point) {
  return `cam-${camera.x + 1}-${camera.y + 1}`
}
