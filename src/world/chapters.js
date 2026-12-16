import { career, journey, languages, projects, skills, summary, training } from '../portfolio'

// The home page is one scroll timeline. Step 0 is the hero, where the globe sits in the
// profile card; every later step frames the globe or the sky around it and shows a card.
//
// view: lat/lon the camera looks at, altitude above the surface (globe radius 1), and
// shiftX/shiftY, how far that point sits from the centre of a wide frame (share of the
// frame, right and up). Narrow frames use view.narrow, or NARROW_SHIFT, so the card has room below.

export const NARROW_SHIFT = { shiftX: 0, shiftY: 0.2 }
const SIDE = { shiftX: 0.17, shiftY: 0.04 }

export const chapters = [
  { id: 'summary', label: 'Summary' },
  { id: 'journey', label: 'Journey' },
  { id: 'skills', label: 'Skills' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'projects', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
]

const byId = Object.fromEntries(career.map((entry) => [entry.id, entry]))

export const hero = {
  view: { lat: 30.6, lon: 22.7, altitude: 1.24, shiftX: 0, shiftY: -0.225, fixedShift: true },
  cities: [
    { label: 'Istanbul', lat: 41.01, lon: 28.98 },
    { label: 'Vienna', lat: 48.21, lon: 16.37 },
  ],
}

export const journeyStops = journey.stops.map((stop) => ({
  ...stop,
  entry: byId[stop.id],
  also: (stop.alsoIds ?? []).map((id) => byId[id]),
}))

// Skill groups become constellations; each sits beside the globe as seen from its view.
// Star coordinates are in a local plane (x east, y north), roughly within ±0.5.
const starPatterns = [
  [[-0.45, 0.05], [-0.22, 0.3], [0.02, 0.12], [0.28, 0.34], [0.46, 0.02], [0.08, -0.26]],
  [[-0.42, -0.22], [-0.26, 0.18], [0, 0.4], [0.2, 0.08], [0.46, 0.24], [0.3, -0.28]],
  [[-0.46, 0.3], [-0.14, 0.06], [-0.3, -0.3], [0.14, -0.1], [0.42, 0.2], [0.36, -0.36]],
]
export const starEdges = [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]]

export const constellations = skills.map((group, index) => ({
  ...group,
  view: { lat: 18, lon: -30 - index * 50, altitude: 3.4, shiftX: -0.12, shiftY: 0, narrow: { shiftX: 0, shiftY: -0.12 } },
  stars: group.items.map((name, star) => ({ name, x: starPatterns[index][star][0], y: starPatterns[index][star][1] })),
}))

export const certificates = {
  view: { lat: 26, lon: -180, altitude: 4.6, shiftX: 0.2, shiftY: 0.04 },
  satellites: training.map(({ label }) => label),
}

// Projects play out over Istanbul, zooming in step by step: traffic flowing over the city,
// a traffic sign, a football pitch (on the Marmara campus) and clustering word vectors.
// One cloud of dots changes shape from each to the next. Longitudes are unwrapped past
// -180 so the flight keeps heading west.
const MALTEPE_CAMPUS = { lat: 40.9497, lon: 29.152 - 360 }
const projectByTitle = (start) => projects.find(({ title }) => title.startsWith(start))
export const projectScenes = [
  { kind: 'traffic', project: projectByTitle('Traffic Index'), anchor: { lat: 41.03, lon: 29.05 - 360 }, altitude: 0.03 },
  { kind: 'sign', project: projectByTitle('Traffic Sign'), anchor: { lat: 41.03, lon: 29.02 - 360 }, altitude: 0.02 },
  { kind: 'pitch', project: projectByTitle('Bachelor Thesis'), anchor: MALTEPE_CAMPUS, altitude: 0.012 },
  { kind: 'text', project: projectByTitle('Text Classification'), anchor: MALTEPE_CAMPUS, altitude: 0.016 },
].map((scene) => ({ ...scene, view: { ...scene.anchor, altitude: scene.altitude, ...SIDE } }))

// The story ends where it started: Istanbul and Vienna, with the route travelled both ways.
export const finale = { view: { lat: 42, lon: 23 - 360, altitude: 1.5, ...SIDE } }

export const steps = [
  { chapter: null, view: hero.view, card: null },
  { chapter: 'summary', view: { lat: 34, lon: 22, altitude: 3, ...SIDE }, card: { type: 'summary', summary } },
  ...journeyStops.map((stop) => ({ chapter: 'journey', view: { ...SIDE, ...(stop.view ?? stop) }, card: { type: 'stop', stop } })),
  ...constellations.map((group) => ({ chapter: 'skills', view: group.view, card: { type: 'skills', group } })),
  { chapter: 'certificates', view: certificates.view, card: { type: 'certificates', languages, training } },
  ...projectScenes.map((scene) => ({ chapter: 'projects', view: scene.view, card: { type: 'project', project: scene.project } })),
  { chapter: 'contact', view: finale.view, card: { type: 'contact' } },
]

export const chapterStart = Object.fromEntries(chapters.map(({ id }) => [id, steps.findIndex((step) => step.chapter === id)]))
export const stepOf = (predicate) => steps.findIndex(predicate)
