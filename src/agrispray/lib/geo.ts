import type { LatLon } from './types'

const R = 6371008.8
const ACRE_M2 = 4046.8564224

/** Area of a lon/lat ring in square metres (local equirectangular projection; fine for farm-sized plots). */
export function ringAreaM2(ring: number[][]): number {
  if (ring.length < 3) return 0
  const lat0 = (ring.reduce((s, p) => s + p[1], 0) / ring.length) * Math.PI / 180
  const xy = ring.map(([lon, lat]) => [R * lon * Math.PI / 180 * Math.cos(lat0), R * lat * Math.PI / 180])
  let a = 0
  for (let i = 0; i < xy.length; i++) {
    const [x1, y1] = xy[i]; const [x2, y2] = xy[(i + 1) % xy.length]
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}
export const m2ToAcres = (m2: number) => m2 / ACRE_M2
/** 1 acre = 40 guntha (used in Maharashtra and Karnataka land records). */
export const acresToGuntha = (ac: number) => ac * 40

export function distanceM(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180
  const la = a.lat * Math.PI / 180, lb = b.lat * Math.PI / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Closed GeoJSON polygon from corner points. */
export function toPolygon(corners: LatLon[]) {
  const ring = corners.map((c) => [c.lon, c.lat])
  if (ring.length) ring.push([...ring[0]])
  return { type: 'Polygon' as const, coordinates: [ring] }
}

/** Project lon/lat points into an SVG box of size w x h with padding. */
export function fitToBox(points: number[][], w: number, h: number, pad = 12) {
  if (!points.length) return { proj: (_: number[]) => [w / 2, h / 2] as [number, number] }
  const lat0 = points.reduce((s, p) => s + p[1], 0) / points.length
  const k = Math.cos(lat0 * Math.PI / 180)
  const xs = points.map((p) => p[0] * k), ys = points.map((p) => p[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const s = Math.min((w - 2 * pad) / Math.max(maxX - minX, 1e-9), (h - 2 * pad) / Math.max(maxY - minY, 1e-9))
  const ox = (w - (maxX - minX) * s) / 2, oy = (h - (maxY - minY) * s) / 2
  return { proj: (p: number[]) => [ox + (p[0] * k - minX) * s, h - (oy + (p[1] - minY) * s)] as [number, number] }
}

export function currentPosition(): Promise<LatLon> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This phone does not share location'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: +p.coords.latitude.toFixed(7), lon: +p.coords.longitude.toFixed(7) }),
      (e) => reject(new Error(e.message || 'Could not get location')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    )
  })
}
