import { useCallback, useMemo, useState } from 'react'
import type { Annotation, Aperture, LabState, MarkKind, Point, StudyKind } from '../shared/lab'
import { loadFiles, loadStudy } from '../features/photos/model/collections'
import { classifyUnknown } from '../features/annotate/model/marks'
import { useReconstruction } from '../features/reconstruct/model/useReconstruction'
import { tracePoint, type TraceHit } from '../features/trace/lib/trace'
import { cameraId, cameraSlots } from '../features/scene/model/scene'
import type { DraftRequest } from '../features/annotate/ui/AnnotationCanvas'

const home: Point = { x: 0, y: 0 }

function defaultDepth(kind: MarkKind, ground: LabState['ground']): number {
  if (kind === 'bar' || kind === 'groove') return ground?.bars[0]?.parallax ?? 48
  return ground?.mural.parallax ?? 6
}

export function useLab() {
  const [lab, setLab] = useState<LabState | null>(() => loadStudy('mural'))
  const [anchor, setAnchor] = useState<Point>(home)
  const [aperture, setAperture] = useState<Aperture>(9)
  const [muralDepth, setMuralDepth] = useState(6)
  const [tool, setTool] = useState<MarkKind | 'inspect'>('inspect')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tracePointXY, setTracePointXY] = useState<Point | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const set = lab?.set ?? null
  const currentView = useMemo(() => {
    if (!set) return null
    return set.views.find(v => v.camera.x === anchor.x && v.camera.y === anchor.y) ?? set.views[4]
  }, [set, anchor])

  const reconstruction = useReconstruction(set, lab?.annotations ?? [], anchor, aperture, muralDepth)

  const annotations = lab?.annotations ?? []

  const addAnnotation = useCallback((request: DraftRequest) => {
    if (!lab || !currentView) return
    const mark: Annotation = {
      id: `mark-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
      kind: request.kind,
      label: `${request.kind}-${lab.annotations.length + 1}`,
      depth: defaultDepth(request.kind, lab.ground),
      origin: currentView.camera,
      box: request.box,
      verdict: request.kind === 'unknown' ? null : undefined,
    }
    setLab({ ...lab, annotations: [...lab.annotations, mark] })
    setSelectedId(mark.id)
  }, [lab, currentView])

  const removeAnnotation = useCallback((id: string) => {
    if (!lab) return
    setLab({ ...lab, annotations: lab.annotations.filter(mark => mark.id !== id) })
    setSelectedId(current => current === id ? null : current)
  }, [lab])

  const runClassification = useCallback((id: string) => {
    if (!lab) return
    const target = lab.annotations.find(mark => mark.id === id)
    if (!target || target.kind !== 'unknown') return
    const barDepth = lab.ground?.bars[0]?.parallax ?? 48
    const verdict = classifyUnknown(target, lab.set, barDepth, muralDepth)
    // 判别后同步到判定层深度，框才能按正确视差传播（凹槽=栏杆深度，壁画=壁画深度）
    const resolvedDepth = verdict.kind === 'groove' ? barDepth : muralDepth
    setLab({
      ...lab,
      annotations: lab.annotations.map(mark => mark.id === id
        ? { ...mark, verdict, depth: resolvedDepth }
        : mark),
    })
  }, [lab, muralDepth])

  const traceHit: TraceHit | null = useMemo(() => {
    if (!lab || !reconstruction.fresh || !tracePointXY) return null
    return tracePoint(reconstruction.fresh, lab.set.views, muralDepth, tracePointXY.x, tracePointXY.y)
  }, [lab, reconstruction.fresh, tracePointXY, muralDepth])

  const traceSampleBoxes = useMemo(() => {
    if (!traceHit || !currentView) return []
    const sample = traceHit.samples.find(s => s.view.id === currentView.id)
    return sample ? [sample.box] : []
  }, [traceHit, currentView])

  function openStudy(kind: StudyKind) {
    setBusy(true)
    setProblem('')
    try {
      const next = loadStudy(kind)
      setLab(next)
      setAnchor(home)
      setMuralDepth(next.ground?.mural.parallax ?? 6)
      setTracePointXY(null)
      setSelectedId(null)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : '场景加载失败')
    } finally {
      setBusy(false)
    }
  }

  async function importPhotos(files: File[]) {
    setBusy(true)
    setProblem('')
    try {
      const next = await loadFiles(files)
      setLab(next)
      setAnchor(home)
      setMuralDepth(6)
      setTracePointXY(null)
      setSelectedId(null)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : '导入失败')
    } finally {
      setBusy(false)
    }
  }

  function jumpToCamera(id: string) {
    const view = set?.views.find(v => v.id === id)
    if (view) setAnchor({ ...view.camera })
  }

  function locateFromRegion(x: number, y: number) {
    setTracePointXY({ x: Math.round(x), y: Math.round(y) })
  }

  const witnessIds = traceHit?.samples.map(sample => sample.view.id) ?? []
  const selectedCamera = anchor

  return {
    lab, set, currentView, annotations, anchor, setAnchor, aperture, setAperture,
    muralDepth, setMuralDepth, tool, setTool, selectedId, setSelectedId,
    addAnnotation, removeAnnotation, runClassification,
    reconstruction, traceHit, traceSampleBoxes, witnessIds,
    traceAt: (x: number, y: number) => setTracePointXY({ x, y }),
    openStudy, importPhotos, jumpToCamera, locateFromRegion,
    problem, busy, cameraSlots, cameraId, selectedCamera,
  }
}
