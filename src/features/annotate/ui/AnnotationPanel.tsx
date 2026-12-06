import type { Annotation, MarkKind } from '../../../shared/lab'
import { annotationColor, annotationLabels } from '../model/marks'

const tools: readonly MarkKind[] = ['bar', 'mural', 'groove', 'unknown']

export function AnnotationPanel({ annotations, tool, setTool, onRemove, onClassify, selectedId, onSelect, canClassify }: {
  annotations: readonly Annotation[]
  tool: MarkKind | 'inspect'
  setTool: (tool: MarkKind | 'inspect') => void
  onRemove: (id: string) => void
  onClassify: (id: string) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  canClassify: boolean
}) {
  return <section className="panel annotation-panel">
    <div className="panel-heading"><h2>圈注与判别</h2></div>
    <div className="tool-row" role="group" aria-label="标注工具">
      <button type="button" className={tool === 'inspect' ? 'chip active' : 'chip'} onClick={() => setTool('inspect')}>
        检查 / 溯源
      </button>
      {tools.map(item => (
        <button
          type="button"
          key={item}
          className={tool === item ? 'chip active' : 'chip'}
          style={{ borderColor: annotationColor(item) }}
          onClick={() => setTool(item)}
        >
          {annotationLabels[item]}
        </button>
      ))}
    </div>
    <p className="panel-hint">在左侧原照上拖框；框会按该层深度视差传播到其余机位。待判纹样可按双深度模板自动判别。</p>
    <ul className="mark-list">
      {annotations.map(mark => (
        <li key={mark.id} className={mark.id === selectedId ? 'mark-item selected' : 'mark-item'}>
          <button type="button" className="mark-select" onClick={() => onSelect(mark.id)}>
            <span className="swatch" style={{ background: annotationColor(mark.kind) }} />
            <span className="mark-name">{mark.label}</span>
            {mark.kind === 'unknown' && <span className="verdict">
              {mark.verdict ? `${annotationLabels[mark.verdict.kind]}${mark.verdict.ambiguous ? '（存疑）' : ''}` : '未判别'}
            </span>}
          </button>
          {mark.kind === 'unknown' && <button type="button" className="mini" disabled={!canClassify} onClick={() => onClassify(mark.id)}>
            判别
          </button>}
          <button type="button" className="mini danger" onClick={() => onRemove(mark.id)}>删除</button>
        </li>
      ))}
      {!annotations.length && <li className="empty">尚无标注，先在原照上圈出栏杆或纹样。</li>}
    </ul>
  </section>
}
