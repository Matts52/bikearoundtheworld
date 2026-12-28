// Stone paving, by name: setts for streets the map says are sett or cobbles, slabs for streets and squares for walking. The photographs are in stock.ts.
// The size of the stones and the way they are laid are INVENTED, after dated photos on Wikimedia Commons: Boyuk Qala Street 2019, Nizami Street, and the Boulevard 2016.
import { SURFACES } from './pen.ts'

/** What to fill with, on the ground's pen. */
export const blocks = (_: CanvasRenderingContext2D, kind: 'setts' | 'slabs'): string => SURFACES[kind].ink
