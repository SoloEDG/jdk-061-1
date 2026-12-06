import type { SceneSpec } from './scene'

/**
 * 两个可核验场景。
 * 视差约定：规范画面 = 中央机位（camera 0,0）。层在机位 (cx,cy) 上的屏幕位移
 * 为 parallax * (cx, cy)。栏杆在近景、视差大；壁画在远景、视差小。
 */
export const muralScene: SceneSpec = {
  kind: 'mural',
  name: '壁画与双近栏（研究样片）',
  width: 640,
  height: 400,
  wall: [74, 62, 98],
  panel: { x: 92, y: 52, w: 456, h: 264, color: [118, 92, 130] },
  muralParallax: 6,
  barParallax: 48,
  motifs: [
    { id: 'mural-ring-blue', cx: 300, cy: 168, radius: 17, color: [86, 140, 216], ring: true },
    { id: 'mural-coral', cx: 176, cy: 118, radius: 19, color: [224, 128, 96] },
    { id: 'mural-mint', cx: 452, cy: 126, radius: 15, color: [150, 202, 162] },
    { id: 'mural-gold-dispute', cx: 300, cy: 252, radius: 13, color: [230, 196, 92] },
    // 位于栏柱扫掠带边缘：左视角被柱体遮住，右视角露出金色，与面板底色互不相容 → 真实争议
    { id: 'mural-gold-side', cx: 350, cy: 300, radius: 12, color: [232, 188, 84] },
    { id: 'mural-violet', cx: 200, cy: 268, radius: 12, color: [178, 128, 208] },
  ],
  bars: [
    {
      id: 'bar-1', centerX: 300, width: 26, color: [152, 142, 170], grooveColor: [104, 94, 124],
      grooves: [
        // 凹槽内的蓝纹：随近景栏柱移动，演示凹槽证据不得写入壁画
        { id: 'groove-blue-dispute', barId: 'bar-1', ox: 13, oy: 252, radius: 12, color: [78, 150, 214] },
      ],
    },
    {
      id: 'bar-2', centerX: 334, width: 26, color: [146, 136, 164], grooveColor: [100, 90, 120],
      grooves: [
        // 颜色与壁画薄荷纹接近 → 待判纹样演示
        { id: 'groove-green-unknown', barId: 'bar-2', ox: 13, oy: 150, radius: 10, color: [112, 188, 128] },
      ],
    },
  ],
  hint: {
    barIds: ['bar-1', 'bar-2'],
    motifIds: ['mural-ring-blue', 'mural-coral', 'mural-mint', 'mural-gold-dispute', 'mural-gold-side', 'mural-violet', 'groove-blue-dispute'],
    unknownMotifId: 'groove-green-unknown',
  },
}

export const seamScene: SceneSpec = {
  kind: 'seam',
  name: '同色线相接（验证样片）',
  width: 640,
  height: 400,
  wall: [70, 66, 92],
  panel: { x: 80, y: 60, w: 480, h: 250, color: [104, 96, 126] },
  muralParallax: 6,
  barParallax: 48,
  motifs: [
    { id: 'seam-mural-dot-a', cx: 170, cy: 130, radius: 12, color: [168, 150, 196] },
    { id: 'seam-mural-dot-b', cx: 470, cy: 280, radius: 10, color: [168, 150, 196] },
  ],
  bars: [
    {
      id: 'bar-near', centerX: 337, width: 34, color: [150, 140, 168], grooveColor: [102, 92, 122],
      grooves: [
        { id: 'seam-groove-line', barId: 'bar-near', ox: 17, oy: 210, radius: 4, color: [214, 202, 118] },
      ],
    },
  ],
  seam: {
    color: [214, 202, 118],
    muralY: 210,
    muralX0: 118,
    muralX1: 320,
    grooveY: 210,
    grooveX0: 321,
    grooveX1: 353,
    grooveBarId: 'bar-near',
  },
  hint: { barIds: ['bar-near'], motifIds: ['seam-groove-line'], unknownMotifId: null },
}

export const scenes: readonly SceneSpec[] = [muralScene, seamScene]
