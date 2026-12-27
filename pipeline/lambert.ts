// Canada Atlas Lambert (EPSG:3979), the projection of Canada's lidar heights: a conic with two standard parallels on the GRS80 ellipsoid.
const A = 6378137, F = 1 / 298.257222101, E = Math.sqrt(2 * F - F * F), rad = Math.PI / 180
const m = (φ: number) => Math.cos(φ) / Math.sqrt(1 - (E * Math.sin(φ)) ** 2)
const t = (φ: number) => Math.tan(Math.PI / 4 - φ / 2) / ((1 - E * Math.sin(φ)) / (1 + E * Math.sin(φ))) ** (E / 2)
const φ1 = 49 * rad, φ2 = 77 * rad, n = (Math.log(m(φ1)) - Math.log(m(φ2))) / (Math.log(t(φ1)) - Math.log(t(φ2))), c = m(φ1) / (n * t(φ1) ** n), ρ0 = A * c * t(49 * rad) ** n

/** Longitude and latitude in degrees to metres east and north. */
export function toLambert(lon: number, lat: number): [number, number] {
  const ρ = A * c * t(lat * rad) ** n, θ = n * (lon + 95) * rad
  return [ρ * Math.sin(θ), ρ0 - ρ * Math.cos(θ)]
}
/** The way back. */
export function fromLambert(x: number, y: number): [number, number] {
  const ρ = Math.hypot(x, ρ0 - y), θ = Math.atan2(x, ρ0 - y), τ = (ρ / (A * c)) ** (1 / n)
  let φ = Math.PI / 2 - 2 * Math.atan(τ)
  for (let i = 0; i < 6; i++) { const s = E * Math.sin(φ); φ = Math.PI / 2 - 2 * Math.atan(τ * ((1 - s) / (1 + s)) ** (E / 2)) }
  return [θ / n / rad - 95, φ / rad]
}
