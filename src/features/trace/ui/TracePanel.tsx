import type { CaptureSet } from '../../../shared/lab'
import { statusText, type TraceHit } from '../lib/trace'

export function TracePanel({ hit, set, onJump }: {
  hit: TraceHit | null
  set: CaptureSet
  onJump: (cameraId: string) => void
}) {
  return <section className="panel trace-panel">
    <div className="panel-heading"><h2>证据溯源</h2></div>
    {!hit ? <p className="panel-hint">在右侧成片或原照上点击，查看该位置由哪些机位真正看见。</p> : <div>
      <p className="trace-status">
        状态：<strong>{statusText(hit.cell.status)}</strong>
        {hit.cell.primary && <> · 主证据机位 <code>{hit.cell.primary}</code></>}
      </p>
      {hit.cell.status === 'gap' && <p className="panel-hint warn">该块没有任何未被栏杆遮挡的原照证据，成片中保持透明并计入 gaps.json。</p>}
      <ul className="witness-list">
        {hit.samples.map(sample => (
          <li key={sample.view.id}>
            <button type="button" className="witness" onClick={() => onJump(sample.view.id)}>
              <img src={sample.view.thumbnail} alt={sample.view.title} width={72} />
              <span className="witness-meta">
                <code>{sample.view.id}</code>
                <small>采样框 ({sample.box.x}, {sample.box.y})</small>
              </span>
            </button>
          </li>
        ))}
        {!hit.samples.length && <li className="empty">无见证机位（缺证）。</li>}
      </ul>
    </div>}
  </section>
}
