import { cityOf, type CitySettings, type FactSource } from '../world/cities.ts'
import { h } from './dom.ts'
import type { Desk, Page } from './side.ts'

const by = (f: FactSource) => `${f.name}${f.date ? `, ${f.date}` : ''}`
/** What of a city is taken from records and what is made up, in words that follow from its own list of sources. */
export function told(c: CitySettings): { real: string[]; made: string[] } {
  const { ground, bikeways, signals, buildings, trees } = c.facts
  return {
    real: [
      'Streets, their names and where they meet: OpenStreetMap.', `Bikeways: ${by(bikeways)}.`, ground.kind === 'model' ? `Hills, estimated and not measured: ${by(ground)}.` : `Hills, from a survey: ${by(ground)}.`,
      `Where buildings stand and how high they are: ${by(buildings)}.${buildings.kind === 'map' ? ' Most heights are estimated.' : ''}`, `Where trees stand: ${by(trees)}.${trees.kind === 'city record' ? '' : ' Their kinds are mostly assumed.'}`, `Which junctions have lights: ${by(signals)}.`,
    ],
    made: ['House fronts, doors and windows, unless a record gives their colour or material.', 'Traffic, parked cars and everyone you meet.', 'The timing of the lights.', 'What happens where a bikeway meets a street with lights. Our sources do not say which bikeways have a light for bicycles, so none is shown; real junctions may have one, and it may differ from the light of the street. Cars here stop for you even on their green. Real ones may not.', 'Weather, clouds and the season. The hour is the one you choose.', ...(c.drawn ? [c.drawn] : [])],
  }
}
export function about(d: Desk): Page {
  const c = cityOf(d.city()), { real, made } = told(c), list = (all: string[]) => h('ul', {}, ...all.map((t) => h('li', {}, t)))
  return { el: h('div', {}, h('section.group', {}, h('h2', {}, `What is real in ${c.name}`), list(real)), h('section.group', {}, h('h2', {}, 'What is invented'), list(made)),
    h('section.group', {}, h('h2', {}, 'Before you ride for real'), c.unchecked ? h('p', {}, c.unchecked) : null, h('p', {}, 'Records are sometimes old or wrong, and drivers here are kinder than real ones. This is a game, not advice on where to ride.')),
    h('section.group', {}, h('h2', {}, 'The map you choose from'), h('p', {}, 'Photographs by NASA. We acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS). The clouds are those of 6 October 2024. Day and night fall as they would at the hour you set, in the city you point at.')),
    h('section.group', {}, h('h2', {}, 'Your rides'), h('p', {}, 'Where you ride is kept on this device only.'), h('p', {}, 'Free and open source, under the MIT licence.'))) }
}
