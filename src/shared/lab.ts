export type Point = Readonly<{ x: number; y: number }>

/** 一张原照（某个机位拍到的画面）。 */
export type Capture = Readonly<{
  id: string
  title: string
  camera: Point
  pixels: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
  thumbnail: string
}>

export type CaptureSet = Readonly<{
  id: string
  name: string
  views: readonly Capture[]
  width: number
  height: number
}>

/** 标注框在某一机位画面中的像素坐标。 */
export type PixelBox = Readonly<{ x: number; y: number; w: number; h: number }>

export type MarkKind = 'bar' | 'mural' | 'groove' | 'unknown'

/** 一条用户圈注。origin 是圈注所在机位，框坐标按各机位深度视差传播。 */
export type Annotation = Readonly<{
  id: string
  kind: MarkKind
  label: string
  depth: number
  origin: Point
  box: PixelBox
  /** unknown 标注经判别后的结论；未判别或存疑时为 null。 */
  verdict?: Readonly<{ kind: Exclude<MarkKind, 'unknown'>; score: number; ambiguous: boolean }> | null
}>

/** 场景的可核验真值（仅自带场景具备；用户导入照片时为空）。 */
export type GroundTruth = Readonly<{
  bars: readonly Readonly<{
    id: string
    depth: number
    parallax: number
    color: readonly [number, number, number]
    /** 每个机位上柱体覆盖盒，便于核对标注传播。 */
    boxes: Readonly<Record<string, PixelBox>>
  }>[]
  mural: Readonly<{ depth: number; parallax: number }>
  ornaments: readonly Readonly<{ id: string; kind: 'mural' | 'groove'; depth: number }>[]
}>

export type StudyKind = 'mural' | 'seam'

export type LabState = Readonly<{
  set: CaptureSet
  ground: GroundTruth | null
  annotations: readonly Annotation[]
}>

/** 光圈档位：参与融合的机位数量（最小光圈仅展示机位自身）。 */
export type Aperture = 1 | 3 | 5 | 9

export const apertureChoices: readonly Aperture[] = [1, 3, 5, 9]

/** 成片上一个 16px 证据块的溯源记录。 */
export type TraceCell = Readonly<{
  /** 提供主证据的机位 id。 */
  primary: string
  /** 所有真正看见该块内容的机位 id（已剔除被栏杆遮挡的视角）。 */
  witnesses: readonly string[]
  status: 'evidence' | 'gap' | 'dispute'
}>

export type DisputeRegion = Readonly<{
  box: PixelBox
  count: number
  /** 互相冲突的两类证据色（sRGB 0-255）。 */
  colors: readonly [readonly [number, number, number], readonly [number, number, number]]
  cameras: readonly [string, string]
}>

export type GapRegion = Readonly<{ box: PixelBox; count: number }>

export type Reconstruction = Readonly<{
  key: string
  width: number
  height: number
  /** 壁画成片，缺证像素 alpha=0。 */
  pixels: Uint8ClampedArray<ArrayBuffer>
  /** 机位染色溯源图（不透明；灰=缺证，斜纹黄=争议）。 */
  provenance: Uint8ClampedArray<ArrayBuffer>
  cells: ReadonlyMap<number, TraceCell>
  gaps: readonly GapRegion[]
  disputes: readonly DisputeRegion[]
  aperture: Aperture
  anchor: Point
  usedViews: readonly string[]
  evidenceRatio: number
  disputeRatio: number
}>
