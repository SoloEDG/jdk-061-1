import type { Aperture, Reconstruction } from '../../../shared/lab'
import { apertureChoices } from '../../../shared/lab'

export function OpticsPanel({ aperture, setAperture, muralDepth, setMuralDepth, reconstruction }: {
  aperture: Aperture
  setAperture: (value: Aperture) => void
  muralDepth: number
  setMuralDepth: (value: number) => void
  reconstruction: Reconstruction | null
}) {
  const percent = (ratio: number) => `${(ratio * 100).toFixed(1)}%`
  return <section className="panel optics-panel">
    <div className="panel-heading"><h2>光圈与壁画深度</h2></div>
    <div className="aperture-row" role="group" aria-label="光圈档位">
      {apertureChoices.map(value => (
        <button
          type="button"
          key={value}
          className={aperture === value ? 'chip active' : 'chip'}
          onClick={() => setAperture(value)}
        >{value === 1 ? '最小（1 机位）' : `${value} 机位`}</button>
      ))}
    </div>
    <label className="depth-control">
      壁画层视差系数
      <input
        type="range" min={2} max={12} step={1}
        value={muralDepth}
        onChange={event => setMuralDepth(Number(event.target.value))}
      />
      <span className="depth-value">{muralDepth}</span>
    </label>
    {reconstruction && <dl className="stats">
      <div><dt>有证据像素</dt><dd>{percent(reconstruction.evidenceRatio)}</dd></div>
      <div><dt>争议像素</dt><dd className={reconstruction.disputeRatio > 0 ? 'warn' : ''}>{percent(reconstruction.disputeRatio)}</dd></div>
      <div><dt>缺证区域</dt><dd className="muted">{reconstruction.gaps.length} 块</dd></div>
      <div><dt>争议区域</dt><dd className={reconstruction.disputes.length ? 'warn' : ''}>{reconstruction.disputes.length} 块</dd></div>
    </dl>}
  </section>
}
