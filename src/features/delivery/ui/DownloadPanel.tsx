import { useRef, useState } from 'react'
import type { Annotation, CaptureSet, Reconstruction } from '../../../shared/lab'
import { buildBundle, bundleName } from '../lib/bundle'
import { encodePng, saveBlob } from '../lib/encode'

export function DownloadPanel({ set, reconstruction, annotations, muralDepth }: {
  set: CaptureSet
  reconstruction: Reconstruction | null
  annotations: readonly Annotation[]
  muralDepth: number
}) {
  const [busy, setBusy] = useState<'png' | 'tar' | null>(null)
  const [error, setError] = useState(false)
  const latest = useRef<string | undefined>(undefined)
  latest.current = reconstruction?.key

  async function downloadPng() {
    if (!reconstruction) return
    setBusy('png'); setError(false)
    try {
      const blob = await encodePng(reconstruction.pixels, reconstruction.width, reconstruction.height)
      if (reconstruction.key === latest.current) {
        saveBlob(blob, `壁画成片-光圈${reconstruction.aperture}.png`)
      }
    } catch {
      setError(true)
    } finally {
      setBusy(null)
    }
  }

  async function downloadTar() {
    if (!reconstruction) return
    setBusy('tar'); setError(false)
    try {
      const blob = await buildBundle(set, reconstruction, annotations, muralDepth)
      if (reconstruction.key === latest.current) saveBlob(blob, bundleName(reconstruction))
    } catch (error) {
      console.error(error)
      setError(true)
    } finally {
      setBusy(null)
    }
  }

  return <section className="panel control output-panel">
    <div className="panel-heading"><h2>证据交付</h2><span className="format">PNG / TAR</span></div>
    <div className="download-row">
      <button type="button" className="download" disabled={!reconstruction || busy !== null} onClick={() => void downloadPng()}>
        {busy === 'png' ? '编码中…' : '下载壁画 PNG'}
      </button>
      <button type="button" className="download secondary" disabled={!reconstruction || busy !== null} onClick={() => void downloadTar()}>
        {busy === 'tar' ? '打包中…' : '下载证据包 TAR'}
      </button>
    </div>
    <p className="download-note" aria-live="polite">
      {error ? '导出失败，请重试。' : reconstruction
        ? `证据块含透明留空；证据包附 gaps/disputes 清单与机位溯源图`
        : '等待重建完成'}
    </p>
  </section>
}
