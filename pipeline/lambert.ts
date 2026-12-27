// Conic projections with two standard parallels on the GRS80 ellipsoid: Canada Atlas Lambert (EPSG:3979), for Canada's lidar heights, and New York's state plane (EPSG:2263), for its street signs.
const A = 6378137, F = 1 / 298.257222101, E = Math.sqrt(2 * F - F * F), rad = Math.PI / 180
const m = (φ: number) => Math.cos(φ) / Math.sqrt(1 - (E * Math.sin(φ)) ** 2)
const t = (φ: number) => Math.tan(Math.PI / 4 - φ / 2) / ((1 - E * Math.sin(φ)) / (1 + E * Math.sin(φ))) ** (E / 2)
/** Standard parallels, origin and false easting, in degrees and metres. */
function conic(south: number, north: number, lat0: number, lon0: number, x0 = 0) {
  const φ1 = south * rad, φ2 = north * rad, n = (Math.log(m(φ1)) - Math.log(m(φ2))) / (Math.log(t(φ1)) - Math.log(t(φ2))), c = m(φ1) / (n * t(φ1) ** n), ρ0 = A * c * t(lat0 * rad) ** n
  return {
    /** Longitude and latitude in degrees to metres east and north. */
    to: (lon: number, lat: number): [number, number] => {
      const ρ = A * c * t(lat * rad) ** n, θ = n * (lon - lon0) * rad
      return [x0 + ρ * Math.sin(θ), ρ0 - ρ * Math.cos(θ)]
    },
    /** The way back. */
    from: (east: number, y: number): [number, number] => {
      const x = east - x0, ρ = Math.hypot(x, ρ0 - y), θ = Math.atan2(x, ρ0 - y), τ = (ρ / (A * c)) ** (1 / n)
      let φ = Math.PI / 2 - 2 * Math.atan(τ)
      for (let i = 0; i < 6; i++) { const s = E * Math.sin(φ); φ = Math.PI / 2 - 2 * Math.atan(τ * ((1 - s) / (1 + s)) ** (E / 2)) }
      return [θ / n / rad + lon0, φ / rad]
    },
  }
}
export const { to: toLambert, from: fromLambert } = conic(49, 77, 49, -95)
/** US survey feet, as New York City writes its coordinates. */
const FOOT = 1200 / 3937, longIsland = conic(40 + 40 / 60, 41 + 2 / 60, 40 + 10 / 60, -74, 300_000)
export const fromNewYorkFeet = (x: number, y: number) => longIsland.from(x * FOOT, y * FOOT)
export const toNewYorkFeet = (lon: number, lat: number): [number, number] => { const [x, y] = longIsland.to(lon, lat); return [x / FOOT, y / FOOT] }
