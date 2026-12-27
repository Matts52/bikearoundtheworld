// The choices behind the picture: how much to draw, and what light to draw it in. Plain numbers, so tests can read them.
export type Quality = 'low' | 'medium' | 'high'
export interface Level { /** Share of the screen's own sharpness. */ sharpness: number; /** Shadow picture size, 0 for none. */ shadow: number; /** Share of the usual distance at which small things are drawn. */ reach: number; /** How far detailed trees and cars go, metres. */ fine: number; sway: boolean }
export const LEVELS: Record<Quality, Level> = {
  low: { sharpness: 0.6, shadow: 0, reach: 0.6, fine: 0, sway: false },
  medium: { sharpness: 0.8, shadow: 1024, reach: 0.85, fine: 75, sway: true },
  high: { sharpness: 1, shadow: 2048, reach: 1, fine: 90, sway: true },
}
export const QUALITIES = Object.keys(LEVELS) as Quality[]

export type Air = 'day' | 'golden' | 'fog' | 'dusk'
export interface Sky {
  name: string
  /** Where the sun stands from the rider: east, up, south. Not worked out from a date: the light is a choice, not a forecast. */
  sun: [number, number, number]; sunColour: string; sunPower: number
  top: string; middle: string; haze: string
  /** Light from the sky and back from the ground. */
  above: string; below: string; ambient: number
  /** Metres at which the air starts to hide things, and at which it hides them. */
  clear: number; hidden: number
  /** Share of the sky under cloud, and the colour of its lit side. */
  cover: number; cloud: string
  /** 0 by day; 1 when lamps and windows are lit. */
  night: number
}
export const SKIES: Record<Air, Sky> = {
  day: { name: 'Clear day', sun: [-105, 150, 105], sunColour: '#ffe6bd', sunPower: 3.1, top: '#3f7fc0', middle: '#8dbde0', haze: '#e4e8e4', above: '#cfe0f2', below: '#c4b698', ambient: 2.05, clear: 260, hidden: 3800, cover: 0.42, cloud: '#ffffff', night: 0 },
  golden: { name: 'Late afternoon', sun: [-165, 82, 70], sunColour: '#ffc47c', sunPower: 3.5, top: '#4d7fb4', middle: '#b9c4cc', haze: '#f3d9b4', above: '#cdd3e6', below: '#cfa77c', ambient: 1.75, clear: 220, hidden: 3200, cover: 0.45, cloud: '#ffe3bd', night: 0.15 },
  fog: { name: 'Fog', sun: [-90, 170, 90], sunColour: '#f3f1ea', sunPower: 0.7, top: '#c3ccd0', middle: '#ced5d7', haze: '#d6dbdb', above: '#e6ecef', below: '#bdb8aa', ambient: 2.9, clear: 90, hidden: 950, cover: 1, cloud: '#dfe4e5', night: 0.35 },
  dusk: { name: 'Dusk', sun: [-170, 70, 40], sunColour: '#ff9f78', sunPower: 1.1, top: '#2c3f6b', middle: '#7d7fa3', haze: '#d99f8a', above: '#9aa6d6', below: '#8a7470', ambient: 2, clear: 200, hidden: 2800, cover: 0.45, cloud: '#e9a49a', night: 1 },
}
export const AIRS = Object.keys(SKIES) as Air[]

/** How much a thing keeps of its own colour through the air at a distance, 0 to 1. */
export const seen = (s: Sky, metres: number) => 1 - Math.min(1, Math.max(0, (metres - s.clear) / (s.hidden - s.clear)))

/** A first pick for a machine nobody has asked about, from the little a browser tells. */
export function firstPick(about: { webgpu: boolean; cores: number; software: boolean }): Quality {
  if (about.software || about.cores <= 2) return 'low'
  return about.webgpu && about.cores >= 8 ? 'high' : 'medium'
}
/** Watches frame times and steps down when a machine cannot keep up. It never steps up, so it cannot swing to and fro. */
export class Tuner {
  level: Quality
  private times: number[] = []
  constructor(level: Quality) { this.level = level }
  /** Takes one frame's time in milliseconds. Returns true when the level has just changed. */
  add(ms: number): boolean {
    if (ms > 250) return false // the tab was hidden, or something was loading
    this.times.push(ms)
    if (this.times.length < 90) return false
    const middle = this.times.slice(20).sort((a, b) => a - b)[35]
    this.times = []
    if (middle <= 21 || this.level === 'low') return false
    this.level = this.level === 'high' ? 'medium' : 'low'
    return true
  }
}
