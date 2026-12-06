import { useRef, useState } from 'react'
import type { StudyKind } from '../../../shared/lab'

export function SceneControls({ onStudy, onImport, busy }: {
  onStudy: (kind: StudyKind) => void
  onImport: (files: File[]) => void
  busy: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')

  function handleFiles(list: FileList | null) {
    if (!list) return
    if (list.length !== 9) {
      setError('请一次选择恰好 9 张照片。')
      return
    }
    setError('')
    onImport([...list])
  }

  return <div className="scene-controls">
    <button type="button" disabled={busy} onClick={() => onStudy('mural')}>壁画·双近栏样片</button>
    <button type="button" disabled={busy} onClick={() => onStudy('seam')}>同色线验证样片</button>
    <button type="button" className="secondary" disabled={busy} onClick={() => input.current?.click()}>
      导入 9 张原照
    </button>
    <input
      ref={input}
      type="file"
      accept="image/*"
      multiple
      hidden
      onChange={event => handleFiles(event.target.files)}
    />
    {error && <span className="import-error" role="alert">{error}</span>}
  </div>
}
