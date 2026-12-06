import type { Point } from './lab'

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

export const distanceSq = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

/** 可复现的线性同余随机数，保证场景每次渲染像素一致。 */
export function makeRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** 与线性同余配套的稳定字符串哈希。 */
export function hashString(value: string) {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}
