import type { Annotation, CaptureSet, Reconstruction } from '../../../shared/lab'
import { encodePng, gapMaskImage, manifest } from './encode'
import { buildTar, jsonFile, type Tar } from './tar'

export async function buildBundle(
  set: CaptureSet,
  reconstruction: Reconstruction,
  annotations: readonly Annotation[],
  muralDepth: number,
): Promise<Blob> {
  const [muralPng, provenancePng, gapPng] = await Promise.all([
    encodePng(reconstruction.pixels, reconstruction.width, reconstruction.height),
    encodePng(reconstruction.provenance, reconstruction.width, reconstruction.height),
    encodePng(gapMaskImage(reconstruction), reconstruction.width, reconstruction.height),
  ])
  const files: Tar[] = [
    { name: 'mural.png（壁画成片，缺证透明）', data: new Uint8Array(await muralPng.arrayBuffer()), type: 'png' },
    { name: 'provenance.png（机位染色溯源图）', data: new Uint8Array(await provenancePng.arrayBuffer()), type: 'png' },
    { name: 'gap-mask.png（缺证范围）', data: new Uint8Array(await gapPng.arrayBuffer()), type: 'png' },
    jsonFile('gaps.json', { gaps: reconstruction.gaps }),
    jsonFile('disputes.json', { disputes: reconstruction.disputes }),
    jsonFile('manifest.json', manifest(set, reconstruction, annotations, muralDepth)),
  ]
  return buildTar(files)
}

export function bundleName(reconstruction: Reconstruction) {
  return `壁画修复-${reconstruction.anchor.x}_${reconstruction.anchor.y}-光圈${reconstruction.aperture}.tar`
}
