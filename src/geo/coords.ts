// Local metres: x east, y north, from a pack origin. Good to a few centimetres over the few kilometres of a pack.
export type Vec = [number, number]
export interface Origin { lon: number; lat: number }

export function projection(o: Origin) {
  const φ = (o.lat * Math.PI) / 180
  // Metres per degree on the WGS84 ellipsoid at this latitude.
  const my = 111132.92 - 559.82 * Math.cos(2 * φ) + 1.175 * Math.cos(4 * φ)
  const mx = 111412.84 * Math.cos(φ) - 93.5 * Math.cos(3 * φ)
  return {
    toLocal: (lon: number, lat: number): Vec => [(lon - o.lon) * mx, (lat - o.lat) * my],
    toLonLat: (x: number, y: number): Vec => [o.lon + x / mx, o.lat + y / my],
  }
}
