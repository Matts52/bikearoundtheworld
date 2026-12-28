// Hills in words: a number where they were surveyed, "about" and "under" where they are estimated, "not known" where nobody can say. docs/design/baku-unknown-and-estimated.md, section 2.
import type { Route } from '../route/router.ts'
import type { City } from '../world/city.ts'
import { type GradeKnown, gradeKnown } from '../world/evidence.ts'
import { metres, rise } from './dom.ts'

/** Are the hills of this city estimates? */
export const estimated = (city: City) => city.settings.facts.ground.kind !== 'survey'

export interface Slope { /** The small word above the number, only where the grade is not measured. */ word: string; text: string; line: 'straight' | 'wavy' | 'dots'; /** How far the line leans, in points: up is above 0. */ lean: number }
/** In points of percent. TO TUNE: beyond WIDE an estimate says nothing; all under FLAT is flat for a rider; and the last number stays until the grade moved MOVED past it, and for STAY seconds. */
const WIDE = 6, FLAT = 3, MOVED = 1.3, STAY = 0.8
const points = (x: number) => Math.round(x * 1e6) / 1e4
/** Up to an even number, and to the nearest one, which is never none: "about 0%" would be a claim. */
const upTo = (x: number) => 2 * Math.ceil(x / 2 - 1e-9), even = (x: number) => Math.max(2, 2 * Math.round(x / 2))
/** The grade under the wheels. The first row of the design's table that fits. */
export function slope(grade: number, known: GradeKnown): Slope {
  const whole = Math.round(grade * 100)
  if (known.how === 'measured') return { word: '', text: whole === 0 ? 'flat' : `${Math.abs(whole)}% ${whole > 0 ? 'up' : 'down'}`, line: 'straight', lean: whole }
  const g = points(Math.abs(grade)), b = known.how === 'estimate' ? points(known.band) : Infinity
  if (b > WIDE) return { word: 'grade', text: 'not known', line: 'dots', lean: 0 }
  if (b >= g) return g + b < FLAT ? { word: 'about', text: 'flat', line: 'wavy', lean: 0 } : { word: 'under', text: `${upTo(g + b)}%`, line: 'wavy', lean: 0 }
  return { word: 'about', text: `${even(g)}% ${grade > 0 ? 'up' : 'down'}`, line: 'wavy', lean: Math.sign(grade) * even(g) }
}
/** Holds an estimate still: a flickering guess looks like a measurement. A measured grade goes straight through. */
export class Steady {
  private held = 0
  private shown: Slope | null = null
  private since = -Infinity
  /** `now` in seconds. */
  read(grade: number, known: GradeKnown, now: number): Slope {
    if (known.how === 'measured') { this.shown = null; return slope(grade, known) }
    const from = this.shown && Math.abs(grade - this.held) * 100 <= MOVED ? this.held : grade, next = slope(from, known)
    if (this.shown && (now - this.since < STAY || (next.text === this.shown.text && next.word === this.shown.word))) return this.shown
    this.held = from; this.since = now
    return (this.shown = next)
  }
}
/** The lines beside it, in a box of 24 by 16. */
export function slopeLine({ line, lean }: Slope): string {
  const r = Math.max(-7, Math.min(7, lean * 0.45))
  if (line === 'straight') return `M2 ${8 + r} 22 ${8 - r}`
  if (line === 'dots') return 'M3 8h.01M9 8h.01M15 8h.01M21 8h.01'
  const y = (x: number) => 8 + r - ((x - 2) / 20) * 2 * r
  return `M2 ${y(2)}Q4.5 ${y(4.5) - 5} 7 ${y(7)}T12 ${y(12)}T17 ${y(17)}T22 ${y(22)}`
}

const percent = (x: number) => `${Math.round(x)}%`
/** The grade of a block, with its band: the one place where the band is written. */
export function blockGrade(grade: number, known: GradeKnown): string {
  const g = points(Math.abs(grade)), over = 'on average over this block'
  if (known.how === 'measured') return Math.round(Math.abs(grade) * 100) < 1 ? 'Flat' : `${percent(Math.abs(grade) * 100)} ${over}`
  const b = known.how === 'estimate' ? points(known.band) : Infinity
  if (b > WIDE) return 'Grade not known'
  if (b >= g) return g + b < FLAT ? `About flat ${over}` : `Under ${upTo(g + b)}% ${over}, up or down not known`
  return `About ${percent(g)} ${over}, probably between ${Math.floor(g - b)} and ${Math.ceil(g + b)}`
}
/** Metres climbed. An estimate goes in steps, of 5 m or 20 ft. */
export function climbed(m: number, units: string, guess: boolean): string {
  if (!guess) return rise(m, units)
  const [size, step, unit] = units === 'mph' ? [m * 3.281, 20, 'ft'] as const : [m, 5, 'm'] as const
  return size < step ? `under ${step} ${unit}` : `about ${Math.round(size / step) * step} ${unit}`
}
/** The steepest part of a way. */
export const steepest = (grade: number, guess: boolean, vague = 0, length = 1) => (guess && vague > length - 1 ? 'not known' : !guess ? percent(grade * 100) : grade < 0.01 ? 'under 2%' : `about ${even(grade * 100)}%`)
/** Metres of a way where the grade is not known, or so roughly that the dials say so too. */
export const vague = (city: City, { runs, length }: Pick<Route, 'runs' | 'length'>) => (!estimated(city) ? 0 : Math.min(length, runs.reduce((m, r) => { const k = gradeKnown(city, r.edge); return m + (k.how === 'unknown' || (k.how === 'estimate' && points(k.band) > WIDE) ? Math.abs(r.s1 - r.s0) : 0) }, 0)))
/** What to say of a way whose hills are partly unknown. */
export const unknownGrade = (m: number, units: string) => (m > 15 ? `For ${metres(m, units)} the grade is not known.` : '')
