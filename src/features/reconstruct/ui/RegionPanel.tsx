import type { Reconstruction } from '../../../shared/lab'

function swatch(color: readonly number[]) {
  return { background: `rgb(${color[0]},${color[1]},${color[2]})` }
}

export function RegionPanel({ reconstruction, onLocate }: {
  reconstruction: Reconstruction | null
  onLocate: (x: number, y: number) => void
}) {
  if (!reconstruction) return null
  return <section className="panel region-panel">
    <div className="panel-heading"><h2>缺证与争议范围</h2></div>
    <div className="region-columns">
      <div>
        <h3>缺证（留空）· {reconstruction.gaps.length}</h3>
        <ul className="region-list">
          {reconstruction.gaps.slice(0, 8).map((region, index) => (
            <li key={`gap-${index}`}>
              <button type="button" onClick={() => onLocate(region.box.x + region.box.w / 2, region.box.y + region.box.h / 2)}>
                {region.box.w}×{region.box.h} @ ({region.box.x},{region.box.y}) · {region.count}px
              </button>
            </li>
          ))}
          {!reconstruction.gaps.length && <li className="empty">无缺证</li>}
        </ul>
      </div>
      <div>
        <h3>争议（互不相容）· {reconstruction.disputes.length}</h3>
        <ul className="region-list">
          {reconstruction.disputes.slice(0, 8).map((region, index) => (
            <li key={`dispute-${index}`}>
              <button type="button" onClick={() => onLocate(region.box.x + region.box.w / 2, region.box.y + region.box.h / 2)}>
                <span className="conflict">
                  <i style={swatch(region.colors[0])} />
                  <i style={swatch(region.colors[1])} />
                </span>
                {region.cameras[0]} ↔ {region.cameras[1]} · {region.count}px
              </button>
            </li>
          ))}
          {!reconstruction.disputes.length && <li className="empty">无争议</li>}
        </ul>
      </div>
    </div>
  </section>
}
