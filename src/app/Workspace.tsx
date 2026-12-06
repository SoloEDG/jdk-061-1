import { AnnotationCanvas } from '../features/annotate/ui/AnnotationCanvas'
import { AnnotationPanel } from '../features/annotate/ui/AnnotationPanel'
import { ArrayPad } from '../features/annotate/ui/ArrayPad'
import { DownloadPanel } from '../features/delivery/ui/DownloadPanel'
import { SceneControls } from '../features/photos/ui/SceneControls'
import { Filmstrip } from '../features/photos/ui/Filmstrip'
import { OpticsPanel } from '../features/reconstruct/ui/OpticsPanel'
import { PreviewPane } from '../features/reconstruct/ui/PreviewPane'
import { RegionPanel } from '../features/reconstruct/ui/RegionPanel'
import { TracePanel } from '../features/trace/ui/TracePanel'
import { useLab } from './useLab'
import { useState } from 'react'

export function Workspace() {
  const lab = useLab()
  const [showProvenance, setShowProvenance] = useState(false)

  return <div className="workspace">
    <header className="masthead">
      <div className="wordmark">
        <span className="brand-icon" aria-hidden="true"><i /><i /><i /></span>
        <div>
          <h1>栏杆后的壁画 · 光场证据修复台</h1>
          <p>多机位遮挡修复 · 缺证留空 · 逐像素溯源</p>
        </div>
      </div>
      <SceneControls onStudy={lab.openStudy} onImport={files => void lab.importPhotos(files)} busy={lab.busy} />
    </header>
    {lab.problem && <div role="alert" className="problem">{lab.problem}</div>}
    {lab.lab && lab.set && lab.currentView ? <main>
      <div className="study-title">
        <div><span>当前照片组</span><h2>{lab.set.name}</h2></div>
        <p>3 × 3 相机阵列<span> / </span>{lab.set.width} × {lab.set.height} px
          {lab.lab.ground ? <span> / </span> : null}
          {lab.lab.ground ? '含可核验真值' : '用户照片（无真值，需手动圈注）'}</p>
      </div>
      <div className="workspace-grid">
        <div className="canvas-column">
          <section className="panel stage-panel">
            <div className="panel-heading">
              <h2>原照机位 {lab.currentView.id}</h2>
              <div className="mode-toggle">
                <button type="button" className={!showProvenance ? 'chip active' : 'chip'} onClick={() => setShowProvenance(false)}>壁画成片</button>
                <button type="button" className={showProvenance ? 'chip active' : 'chip'} onClick={() => setShowProvenance(true)}>溯源染色</button>
              </div>
            </div>
            <div className="dual-stage">
              <div>
                <AnnotationCanvas
                  set={lab.set}
                  view={lab.currentView}
                  annotations={lab.annotations}
                  traceSampleBoxes={lab.traceSampleBoxes}
                  tool={lab.tool}
                  onDraft={lab.addAnnotation}
                  onSelect={lab.setSelectedId}
                  selectedId={lab.selectedId}
                />
                <small className="stage-label">原照（可圈注；白框=当前溯源采样点）</small>
              </div>
              <div>
                <PreviewPane
                  reconstruction={lab.reconstruction.fresh}
                  showProvenance={showProvenance}
                  onTrace={lab.traceAt}
                  pending={!lab.reconstruction.fresh}
                />
              </div>
            </div>
            <Filmstrip
              set={lab.set}
              current={lab.anchor}
              onChoose={lab.jumpToCamera}
              witnessIds={lab.witnessIds}
            />
          </section>
          <RegionPanel reconstruction={lab.reconstruction.fresh} onLocate={lab.locateFromRegion} />
        </div>

        <aside className="controls" aria-label="修复控制">
          <ArrayPad set={lab.set} anchor={lab.anchor} onMove={lab.setAnchor} />
          <OpticsPanel
            aperture={lab.aperture}
            setAperture={lab.setAperture}
            muralDepth={lab.muralDepth}
            setMuralDepth={lab.setMuralDepth}
            reconstruction={lab.reconstruction.fresh}
          />
          <AnnotationPanel
            annotations={lab.annotations}
            tool={lab.tool}
            setTool={lab.setTool}
            onRemove={lab.removeAnnotation}
            onClassify={lab.runClassification}
            selectedId={lab.selectedId}
            onSelect={lab.setSelectedId}
            canClassify
          />
          <TracePanel hit={lab.traceHit} set={lab.set} onJump={lab.jumpToCamera} />
          <DownloadPanel
            set={lab.set}
            reconstruction={lab.reconstruction.fresh}
            annotations={lab.annotations}
            muralDepth={lab.muralDepth}
          />
        </aside>
      </div>
      <p className="help">
        规则：栏杆/凹槽像素一律不得充当壁画证据；没有任何机位看见的像素保持透明（缺证）；
        跨机位颜色互不相容时标出争议范围。点击成片任意位置可回到真正看见它的原照采样框。
      </p>
    </main> : <main className="opening" role="status">正在载入照片组…</main>}
  </div>
}
