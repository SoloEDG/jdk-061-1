import type { CaptureSet, Point } from '../../../shared/lab'

export function Filmstrip({ set, current, onChoose, witnessIds }: {
  set: CaptureSet
  current: Point
  onChoose: (id: string) => void
  witnessIds: readonly string[]
}) {
  return <div className="filmstrip" role="list" aria-label="九张原照">
    {set.views.map(view => {
      const active = view.camera.x === current.x && view.camera.y === current.y
      const witness = witnessIds.includes(view.id)
      return <button
        type="button"
        key={view.id}
        className={active ? 'frame active' : witness ? 'frame witness' : 'frame'}
        onClick={() => onChoose(view.id)}
        title={view.title}
      >
        <img src={view.thumbnail} alt={view.title} />
        <span className="frame-tag">{view.id}</span>
        {witness && <span className="witness-dot" aria-label="见证机位" />}
      </button>
    })}
  </div>
}
