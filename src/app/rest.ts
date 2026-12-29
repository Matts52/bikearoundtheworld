// How often a picture is made at all. While riding, at the rate the player chose; on a screen where nothing changes, almost never. Knows nothing of the page or of three.

/** What the player may choose: every frame the screen can show, sixty a second, or half of what the screen can show. */
export const RATES = ['screen', '60', 'half'] as const
export type RateChoice = (typeof RATES)[number]

/** Says which of the screen's turns are drawn. */
export class Rate {
  /** Milliseconds between two pictures as meant, or 0 when the screen decides. */
  every = 0
  /** Milliseconds between two turns of the screen, as last found. Turns that are not drawn are quick, so a heavy picture does not hide the screen's own rate. */
  private screen = 1000 / 60
  private was = 0
  private next = 0
  private gaps: number[] = []
  due(now: number, choice: RateChoice): boolean {
    const gap = now - this.was; this.was = now
    if (gap > 0 && gap < 250 && this.gaps.push(gap) === 40) { const quick = this.gaps.sort((a, b) => a - b)[10], whole = this.gaps.filter((g) => g < quick * 1.5) /* the others took more than one turn */; this.screen = whole.reduce((a, b) => a + b) / whole.length; this.gaps = [] }
    this.every = choice === 'half' ? this.screen * 2 : choice === '60' ? 1000 / 60 : 0
    // A screen of about this rate or slower: leaving out a turn now and then would only make it stutter.
    if (this.every < this.screen * 1.1) { this.next = now; return true }
    if (now < this.next - this.screen / 2) return false
    this.next = Math.max(this.next + this.every, now + this.every - this.screen)
    return true
  }
}

/** live: it moves, draw it. still: nothing moves. covered: something lies over it. */
export type Scene = 'live' | 'still' | 'covered'
/** Pictures drawn on after a change, for frames are laid over one another (lens.ts) and small things are put up a few at a time; and after a tile, when others are still to come. */
const SETTLE = 60, NEXT = 12

/** Says whether a picture must be drawn now, from what it is made of. A still scene that has settled is not drawn at all: frames differ by a hair at the edges of leaves, and one now and then would be seen as a twitch. */
export class Rest {
  private sign = ''
  private left = 0
  /** `sign`: whatever the picture depends on, as text. `fresh`: there is something it does not show yet. `more`: and more of that is being made. */
  due(scene: Scene, sign: string, fresh: boolean, more = false): boolean {
    const all = `${scene} ${sign}`
    if (all !== this.sign) { this.sign = all; this.left = SETTLE }
    // Under a cover only what is new is drawn, once: it readies the graphics card, so that the ride does not begin with all of it.
    if (scene === 'covered') return fresh
    if (fresh) this.left = Math.max(this.left, more ? NEXT : SETTLE)
    if (scene === 'live') return true
    return this.left > 0 && this.left-- > 0
  }
  /** Draws for a moment, whatever the signs say. */
  wake() { this.sign = '' }
}
