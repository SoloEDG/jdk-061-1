import type { CaptureSet, Point } from '../../../shared/lab'
import { cameraSlots } from '../../scene/model/scene'

function axis(value: number) {
  return ((value + 1) / 2) * 100
}

export function ArrayPad({ set, anchor, onMove }: {
  set: CaptureSet
  anchor: Point
  onMove: (point: Point) => void
}) {
  return <div className="array-pad">
    <div className="array-grid" role="grid" aria-label="展示机位">
      {cameraSlots.map(slot => {
        const view = set.views.find(v => v.camera.x === slot.x && v.camera.y === slot.y)
        const active = slot.x === anchor.x && slot.y === anchor.y
        return <button
          type="button"
          key={view?.id ?? `${slot.x}-${slot.y}`}
          className={active ? 'node selected' : 'node'}
          style={{ left: `${axis(slot.x)}%`, top: `${axis(slot.y)}%` }}
          title={`机位 ${slot.x},${slot.y}`}
          onClick={() => onMove(slot)}
        >{view ? '' : '?'}</button>
      })}
    </div>
    <p className="array-caption">九宫格选择展示机位；最小光圈仅使用该机位自身的证据</p>
  </div>
}
