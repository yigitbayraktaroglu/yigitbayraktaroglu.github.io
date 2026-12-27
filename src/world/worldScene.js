import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'

import { HERO_SPHERE, JOURNEY_SPHERE, MARMARA_GRID } from '../globe/landMask'
import { arcCurve, clamp01, DEG, dotMaterial, easeInOut, gridPositions, spherePositions, toVector } from '../globe/shared'
import { createProjectCloud } from './projectCloud'
import {
  certificates,
  chapterStart,
  constellations,
  hero,
  journeyStops,
  NARROW_SHIFT,
  finale,
  projectScenes,
  starEdges,
  stepOf,
  steps,
} from './chapters'

const FOV = 35
const ARC_SAMPLES = 48
const FLIGHT_CLIMB = 0.8
const MAX_PITCH = 30 * DEG
const MARMARA_CENTER = { lat: 40.95, lon: 29.4 }
const LABEL_GAP = 90
const RING_RADIUS = 1.45
const WIDE = 640

const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}
const lerp = (a, b, t) => a + (b - a) * t
// A smooth curve through one value per step that never overshoots them (monotone cubic), so
// the camera passes each step without stopping or turning sharply.
function track(values) {
  const deltas = values.slice(1).map((value, i) => value - values[i])
  const slopes = values.map((_, i) => {
    const before = deltas[i - 1] ?? 0
    const after = deltas[i] ?? 0
    return before * after > 0 ? (2 * before * after) / (before + after) : 0
  })
  return (index, t) => {
    const u = 1 - t
    return values[index] * (1 + 2 * t) * u * u + slopes[index] * t * u * u
      + values[index + 1] * t * t * (3 - 2 * t) - slopes[index + 1] * t * t * u
  }
}
// 1 while progress is inside [from, to], easing in and out over `fade` steps.
const window01 = (p, from, to, fade = 0.5) => smoothstep(from - fade, from - 0.1, p) * (1 - smoothstep(to + 0.1, to + fade, p))
const activeAt = (p, step) => 1 - clamp01(Math.abs(p - step) * 1.6)

// East and north unit vectors at a place, for laying things out around it.
function localFrame(lat, lon) {
  const up = toVector({ lat, lon })
  const east = new Vector3(Math.cos(lon * DEG), 0, -Math.sin(lon * DEG))
  const north = new Vector3().crossVectors(up, east)
  return { up, east, north }
}

// Glowing sprites for places, satellites and stars. aStep is the progress at which one is
// in focus; aReveal the progress from which it shows at all.
function beaconMaterial({ color, muted, glow, pixelRatio, size = 40, star = false }) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uColor: { value: color },
      uMuted: { value: muted },
      uGlow: glow,
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPixelRatio: { value: pixelRatio },
      uSize: { value: size },
    },
    vertexShader: /* glsl */ `
      attribute float aStep;
      attribute float aReveal;
      uniform float uProgress;
      uniform float uPixelRatio;
      uniform float uSize;
      varying float vReveal;
      varying float vActive;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float facing = dot(normalize(normalMatrix * position), normalize(-mv.xyz));
        float front = length(position) > 1.05 ? 1.0 : smoothstep(-0.1, 0.2, facing);
        vReveal = smoothstep(aReveal - 0.45, aReveal - 0.05, uProgress) * front;
        vActive = 1.0 - clamp(abs(uProgress - aStep) * 1.6, 0.0, 1.0);
        gl_PointSize = uSize * uPixelRatio;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: star
      ? /* glsl */ `
        uniform vec3 uColor;
        uniform float uGlow;
        uniform float uOpacity;
        varying float vReveal;
        varying float vActive;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float size = 0.05 + 0.035 * vActive;
          float core = smoothstep(size, size * 0.4, d);
          float glow = smoothstep(0.5, 0.0, d) * (0.12 + 0.35 * vActive) * uGlow;
          float alpha = (core + glow) * vReveal * uOpacity * (0.45 + 0.55 * vActive);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uColor, alpha);
        }`
      : /* glsl */ `
        uniform vec3 uColor;
        uniform vec3 uMuted;
        uniform float uTime;
        uniform float uOpacity;
        varying float vReveal;
        varying float vActive;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float core = smoothstep(0.075 + 0.03 * vActive, 0.055 + 0.03 * vActive, d);
          float ring = fract(uTime * 0.55);
          float pulse = smoothstep(0.022, 0.0, abs(d - (0.1 + ring * 0.36))) * (1.0 - ring) * vActive;
          float halo = smoothstep(0.2, 0.08, d) * 0.22 * vActive;
          float alpha = max(max(core, pulse), halo) * vReveal * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(mix(uMuted, uColor, max(vActive, pulse)), alpha);
        }`,
  })
}

function beacons(positions, stepsAt, revealAt, material) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions.flatMap((v) => [v.x, v.y, v.z]), 3))
  geometry.setAttribute('aStep', new Float32BufferAttribute(stepsAt, 1))
  geometry.setAttribute('aReveal', new Float32BufferAttribute(revealAt, 1))
  const points = new Points(geometry, material)
  points.renderOrder = 3
  return points
}

function line(points, material) {
  const geometry = new LineGeometry()
  geometry.setPositions(points.flatMap((p) => [p.x, p.y, p.z]))
  const mesh = new Line2(geometry, material)
  mesh.renderOrder = 2
  return mesh
}

// Draws the globe and everything around it on one full-viewport canvas. update() takes the
// scroll progress (0 = hero, see chapters.js) and the frame: the viewport rectangle the
// scene fills, which starts as the hero card's globe slot and grows to the whole viewport.
export function createWorldScene(host, labels) {
  let renderer
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }

  // Colours come from palette.css and change with the theme. The shaders here write them out
  // as they are, while three's line materials convert from linear, so lines keep their own.
  const landColor = new Color()
  const accentColor = new Color()
  const glow = { value: 1 }
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const pixelRatio = Math.min(window.devicePixelRatio, 1.5)

  renderer.setPixelRatio(pixelRatio)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.prepend(renderer.domElement)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.01, 40)
  const tilt = new Group()
  const spin = new Group()
  tilt.add(spin)
  scene.add(tilt)

  const lineMaterials = []
  const makeLineMaterial = (options) => {
    const { muted = false, ...rest } = options
    const material = new LineMaterial({ transparent: true, depthTest: false, ...rest })
    material.userData.muted = muted
    lineMaterials.push(material)
    return material
  }

  // Globe ------------------------------------------------------------------------------
  const pointsOf = (positions, material) => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    const points = new Points(geometry, material)
    spin.add(points)
    return points
  }
  const heroDots = pointsOf(spherePositions(HERO_SPHERE), dotMaterial({ color: landColor, size: 4.2, pixelRatio, sizeReference: 2.24 }))
  const worldDots = pointsOf(spherePositions(JOURNEY_SPHERE), dotMaterial({ color: landColor, size: 2.5, pixelRatio, sizeReference: 1.5, sizePower: 0.55 }))
  const regionDots = pointsOf(gridPositions(MARMARA_GRID), dotMaterial({
    color: landColor, size: 2.6, pixelRatio, sizeReference: 0.06, sizePower: 0.7, maxAlpha: 0.75,
    fadeCenter: toVector(MARMARA_CENTER), fadeRadius: 0.024,
  }))

  const rim = new Mesh(
    new SphereGeometry(1, 64, 64),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: landColor }, uGlow: glow },
      vertexShader: /* glsl */ `
        varying float vRim;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vRim = 1.0 - max(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)), 0.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uGlow;
        varying float vRim;
        void main() { gl_FragColor = vec4(uColor, pow(vRim, 3.0) * 0.4 * uGlow); }`,
    }),
  )
  spin.add(rim)

  // Background stars, far enough away to drift slowly as the camera flies.
  const skyPositions = []
  for (let i = 0; i < 1400; i++) {
    const v = new Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
    if (v.lengthSq() > 1 || v.lengthSq() < 0.01) { i--; continue }
    v.normalize().multiplyScalar(18 + Math.random() * 10)
    skyPositions.push(v.x, v.y, v.z)
  }
  const sky = pointsOf(skyPositions, dotMaterial({ color: landColor, size: 1.6, pixelRatio, sizeReference: 22, sizePower: 0, minAlpha: 0.5, maxAlpha: 0.5 }))

  // Hero: Istanbul to Vienna ------------------------------------------------------------
  const heroMaterial = makeLineMaterial({ linewidth: 1.6, opacity: 0.95 })
  const heroArc = line(arcCurve(hero.cities[0], hero.cities[1], 0.32, ARC_SAMPLES).getPoints(ARC_SAMPLES), heroMaterial)
  spin.add(heroArc)
  const heroCityPositions = hero.cities.map((city) => toVector(city))
  const heroBeaconMaterial = beaconMaterial({ color: accentColor, muted: landColor, glow, pixelRatio, size: 30 })
  spin.add(beacons(heroCityPositions, [0, 0], [-1, -1], heroBeaconMaterial))

  // Journey -------------------------------------------------------------------------------
  const stopSteps = journeyStops.map((stop) => stepOf((step) => step.card?.stop === stop))
  const stopPositions = journeyStops.map((stop) => toVector(stop))
  const journeyLine = makeLineMaterial({ linewidth: 1.8, opacity: 0.95 })
  const legs = journeyStops.slice(1).map((stop, index) => {
    const mesh = line(arcCurve(journeyStops[index], stop, 0.35, ARC_SAMPLES).getPoints(ARC_SAMPLES), journeyLine)
    spin.add(mesh)
    return { mesh, from: stopSteps[index] }
  })
  const stopMaterial = beaconMaterial({ color: accentColor, muted: landColor, glow, pixelRatio })
  spin.add(beacons(stopPositions, stopSteps, stopSteps, stopMaterial))

  // Skills as constellations ----------------------------------------------------------
  const skillSteps = constellations.map((group) => stepOf((step) => step.card?.group === group))
  const starCount = constellations.reduce((sum, group) => sum + group.stars.length, 0)
  const starGeometry = new BufferGeometry()
  starGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(starCount * 3), 3))
  starGeometry.setAttribute('aStep', new Float32BufferAttribute(constellations.flatMap((group, g) => group.stars.map(() => skillSteps[g])), 1))
  starGeometry.setAttribute('aReveal', new Float32BufferAttribute(constellations.flatMap((group, g) => group.stars.map(() => skillSteps[g])), 1))
  const starMaterial = beaconMaterial({ color: accentColor, muted: landColor, glow, pixelRatio, size: 34, star: true })
  const stars = new Points(starGeometry, starMaterial)
  stars.renderOrder = 3
  spin.add(stars)
  const starPositions = Array.from({ length: starCount }, () => new Vector3())
  const constellationLines = constellations.map(() => {
    const material = makeLineMaterial({ muted: true, linewidth: 1, opacity: 0 })
    const mesh = new LineSegments2(new LineSegmentsGeometry(), material)
    mesh.renderOrder = 2
    spin.add(mesh)
    return { mesh, material }
  })
  const depthJitter = Array.from({ length: starCount }, () => (Math.random() - 0.5) * 0.4)

  function layoutConstellations(wide) {
    let index = 0
    const attribute = starGeometry.getAttribute('position')
    constellations.forEach((group, g) => {
      const { up, east, north } = localFrame(group.view.lat, group.view.lon)
      const center = up.clone().multiplyScalar(2.25).addScaledVector(wide ? east : north, wide ? 0.78 : 0.95)
      const scale = wide ? 0.62 : 0.7
      const first = index
      group.stars.forEach(({ x, y }) => {
        starPositions[index].copy(center)
          .addScaledVector(east, x * scale)
          .addScaledVector(north, y * scale)
          .addScaledVector(up, depthJitter[index])
        attribute.setXYZ(index, starPositions[index].x, starPositions[index].y, starPositions[index].z)
        index++
      })
      constellationLines[g].mesh.geometry.setPositions(starEdges.flatMap(([a, b]) => [
        starPositions[first + a].x, starPositions[first + a].y, starPositions[first + a].z,
        starPositions[first + b].x, starPositions[first + b].y, starPositions[first + b].z,
      ]))
    })
    attribute.needsUpdate = true
  }

  // Certificates on an orbit ----------------------------------------------------------
  const certificateStep = chapterStart.certificates
  const ringNormal = new Vector3(0, 1, 0).applyAxisAngle(new Vector3(1, 0, 0), 24 * DEG).applyAxisAngle(new Vector3(0, 1, 0), certificates.view.lon * DEG)
  const ringU = new Vector3().crossVectors(ringNormal, new Vector3(0, 0, 1)).normalize()
  const ringV = new Vector3().crossVectors(ringNormal, ringU)
  const ringPoint = (angle, radius = RING_RADIUS) => ringU.clone().multiplyScalar(Math.cos(angle) * radius).addScaledVector(ringV, Math.sin(angle) * radius)
  const ringMaterial = makeLineMaterial({ muted: true, linewidth: 1, opacity: 0 })
  const ring = line(Array.from({ length: 129 }, (_, i) => ringPoint((i / 128) * Math.PI * 2)), ringMaterial)
  spin.add(ring)
  const satelliteCount = certificates.satellites.length
  const satelliteGeometry = new BufferGeometry()
  satelliteGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(satelliteCount * 3), 3))
  satelliteGeometry.setAttribute('aStep', new Float32BufferAttribute(Array(satelliteCount).fill(certificateStep), 1))
  satelliteGeometry.setAttribute('aReveal', new Float32BufferAttribute(Array(satelliteCount).fill(certificateStep), 1))
  const satelliteMaterial = beaconMaterial({ color: accentColor, muted: landColor, glow, pixelRatio, size: 30 })
  const satellites = new Points(satelliteGeometry, satelliteMaterial)
  satellites.renderOrder = 3
  spin.add(satellites)
  const satellitePositions = Array.from({ length: satelliteCount }, () => new Vector3())

  // Projects over Istanbul ------------------------------------------------------------
  const sceneSteps = projectScenes.map((scene) => stepOf((step) => step.card?.project === scene.project))
  const projectCloud = createProjectCloud({ scenes: projectScenes, sceneSteps, muted: landColor, accent: accentColor, pixelRatio })
  spin.add(projectCloud.object)

  // Finale: Istanbul and Vienna, travelled both ways ------------------------------------
  const finaleStep = stepOf((step) => step.view === finale.view)
  const finaleCurve = arcCurve(hero.cities[0], hero.cities[1], 0.32, ARC_SAMPLES)
  const finaleMaterial = makeLineMaterial({ linewidth: 1.6, opacity: 0 })
  const finaleArc = line(finaleCurve.getPoints(ARC_SAMPLES), finaleMaterial)
  spin.add(finaleArc)
  const pulseMaterial = beaconMaterial({ color: accentColor, muted: landColor, glow, pixelRatio, size: 30, star: true })
  const pulses = beacons([new Vector3(), new Vector3()], [finaleStep, finaleStep], [finaleStep, finaleStep], pulseMaterial)
  spin.add(pulses)
  const finaleBeaconMaterial = beaconMaterial({ color: accentColor, muted: landColor, glow, pixelRatio, size: 30 })
  spin.add(beacons(heroCityPositions, [finaleStep, finaleStep], [finaleStep, finaleStep], finaleBeaconMaterial))

  // Labels ------------------------------------------------------------------------------
  const projected = new Vector3()
  const cameraTarget = new Vector3(0, 0, 1)
  const state = { progress: 0, frame: { x: 0, y: 0, width: 1, height: 1 } }
  let width = 0
  let height = 0
  let wide = null
  let frame = 0
  let running = false
  const start = performance.now()

  function project(position) {
    projected.copy(position).applyMatrix4(spin.matrixWorld)
    const behind = projected.clone().sub(camera.position).dot(projected) > 0 && projected.length() < 1.05
    projected.project(camera)
    return { x: ((projected.x + 1) / 2) * width, y: ((1 - projected.y) / 2) * height, behind }
  }

  // Labels are moved every frame: only touch the styles that changed, and leave hidden
  // ones where they are. (Browsers normalise style values, so compare with our own copy.)
  const placed = new WeakMap()
  function place(element, { x, y }, opacity) {
    if (!element) return
    const last = placed.get(element) ?? {}
    const nextOpacity = opacity.toFixed(2)
    if (last.opacity !== nextOpacity) element.style.opacity = last.opacity = nextOpacity
    if (nextOpacity !== '0.00') {
      const transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      if (last.transform !== transform) element.style.transform = last.transform = transform
    }
    placed.set(element, last)
  }

  function placeLabels(p, grow, regionOpacity) {
    const finaleShown = smoothstep(finaleStep - 0.5, finaleStep - 0.1, p)
    hero.cities.forEach((_, index) => {
      const at = project(heroCityPositions[index])
      place(labels.hero[index], at, Math.max(1 - smoothstep(0.05, 0.35, grow), finaleShown) * (at.behind ? 0 : 1))
    })

    const stops = stopPositions.map((position, index) => ({ at: project(position), active: activeAt(p, stopSteps[index]), reveal: smoothstep(stopSteps[index] - 0.45, stopSteps[index] - 0.05, p) }))
    const current = stops.reduce((best, item) => (item.active > best.active ? item : best), stops[0])
    stops.forEach((item, index) => {
      const crowded = item !== current && current.active > 0.3 && Math.hypot(item.at.x - current.at.x, item.at.y - current.at.y) < LABEL_GAP
      const inJourney = window01(p, chapterStart.journey, chapterStart.journey + journeyStops.length - 1, 0.6)
      const opacity = item.reveal * inJourney * Math.max(item.active, crowded ? 0 : regionOpacity * 0.75) * (item.at.behind ? 0 : 1)
      place(labels.stops[index], item.at, opacity)
      labels.stops[index]?.toggleAttribute('data-active', item.active > 0.5)
    })

    let star = 0
    constellations.forEach((group, g) => {
      const opacity = smoothstep(0.35, 0.8, activeAt(p, skillSteps[g]))
      group.stars.forEach(() => {
        place(labels.stars[star], project(starPositions[star]), opacity)
        star++
      })
    })

    const inCertificates = smoothstep(0.35, 0.8, activeAt(p, certificateStep))
    satellitePositions.forEach((position, index) => {
      const at = project(position)
      place(labels.satellites[index], at, inCertificates * (at.behind ? 0.15 : 1))
    })

  }

  // Camera ------------------------------------------------------------------------------
  function shiftOf(view) {
    if (view.fixedShift || wide) return view
    return view.narrow ?? NARROW_SHIFT
  }

  // Narrow frames see less of the sky sideways, so wide views pull further back there.
  function altitudeOf(view) {
    return view.fixedShift || wide ? view.altitude : view.altitude * (1 + 0.6 * smoothstep(0.8, 2.5, view.altitude))
  }

  let path = null
  function layoutPath() {
    const views = steps.map((step) => step.view)
    path = {
      lat: track(views.map((view) => view.lat)),
      lon: track(views.map((view) => view.lon)),
      logAltitude: track(views.map((view) => Math.log(altitudeOf(view)))),
      shiftX: track(views.map((view) => shiftOf(view).shiftX)),
      shiftY: track(views.map((view) => shiftOf(view).shiftY)),
    }
  }

  function frameCamera(p, time) {
    const last = steps.length - 1
    const clamped = Math.min(Math.max(p, 0), last)
    const index = Math.min(Math.floor(clamped), last - 1)
    const t = clamped - index
    const from = steps[index].view
    const to = steps[index + 1].view
    const angle = toVector(from).angleTo(toVector(to))
    const altitude = Math.exp(path.logAltitude(index, t)) + angle * FLIGHT_CLIMB * Math.sin(Math.PI * t) ** 2
    const grow = clamp01(p)
    const sway = reduceMotion.matches ? 0 : Math.sin(time * 0.18) * 0.16 * (1 - grow)

    tilt.rotation.x = path.lat(index, t) * DEG
    spin.rotation.y = -path.lon(index, t) * DEG + sway
    const pitch = MAX_PITCH * smoothstep(0.4, 0.08, altitude)
    camera.position.set(0, -Math.sin(pitch) * altitude, 1 + Math.cos(pitch) * altitude)
    camera.lookAt(cameraTarget)
    camera.near = Math.max(altitude * 0.15, 0.005)
    camera.far = altitude + 32

    // The frame is the part of the viewport the scene is composed for; shift moves the
    // focused place off its centre. The canvas itself always covers the whole viewport.
    const { x, y, width: fw, height: fh } = state.frame
    const shiftX = path.shiftX(index, t)
    const shiftY = path.shiftY(index, t)
    camera.aspect = fw / fh
    camera.setViewOffset(fw, fh, -x - shiftX * fw, -y + shiftY * fh, width, height)
    camera.updateProjectionMatrix()
    return { altitude, grow }
  }

  function render(now) {
    const time = (now - start) / 1000
    const motionTime = reduceMotion.matches ? 0.45 : time
    const p = state.progress
    const { altitude, grow } = frameCamera(p, motionTime)

    const regionOpacity = 1 - smoothstep(0.1, 0.32, altitude)
    // Over Istanbul the projects take the stage: earlier routes and sky lines step back.
    const inProjects = window01(p, sceneSteps[0], sceneSteps.at(-1), 0.6)
    heroDots.material.uniforms.uOpacity.value = 1 - smoothstep(0.15, 0.6, grow)
    worldDots.material.uniforms.uOpacity.value = smoothstep(0.1, 0.34, altitude) * smoothstep(0.25, 0.7, grow)
    regionDots.material.uniforms.uOpacity.value = regionOpacity * (1 - 0.45 * inProjects)
    sky.material.uniforms.uOpacity.value = smoothstep(0.3, 1, grow)
    for (const points of [heroDots, worldDots, regionDots, sky]) points.visible = points.material.uniforms.uOpacity.value > 0.01

    heroMaterial.opacity = 0.95 * (1 - smoothstep(0, 0.45, grow))
    heroArc.visible = heroMaterial.opacity > 0.01
    heroBeaconMaterial.uniforms.uOpacity.value = 1 - smoothstep(0, 0.45, grow)

    journeyLine.opacity = 0.95 * (1 - inProjects)
    stopMaterial.uniforms.uOpacity.value = 1 - inProjects
    legs.forEach(({ mesh, from }) => {
      const drawn = clamp01(p - from) * (journeyLine.opacity > 0.01 ? 1 : 0)
      mesh.visible = drawn > 0
      mesh.geometry.instanceCount = Math.ceil(drawn * ARC_SAMPLES)
    })

    // Constellations stay faintly in the sky once seen.
    constellationLines.forEach(({ mesh, material }, g) => {
      const seen = smoothstep(skillSteps[g] - 0.6, skillSteps[g] - 0.1, p)
      material.opacity = seen * (0.15 + 0.4 * activeAt(p, skillSteps[g])) * (1 - inProjects)
      mesh.visible = material.opacity > 0.01
    })
    starMaterial.uniforms.uOpacity.value = 1 - inProjects

    const orbit = smoothstep(certificateStep - 0.6, certificateStep - 0.1, p)
    ringMaterial.opacity = orbit * 0.5 * activeAt(p, certificateStep)
    ring.visible = ringMaterial.opacity > 0.01
    satellitePositions.forEach((position, index) => {
      position.copy(ringPoint((index / satelliteCount) * Math.PI * 2 + motionTime * 0.05))
      satelliteGeometry.getAttribute('position').setXYZ(index, position.x, position.y, position.z)
    })
    satelliteGeometry.getAttribute('position').needsUpdate = true

    projectCloud.update(p, motionTime)

    finaleMaterial.opacity = 0.95 * smoothstep(finaleStep - 0.5, finaleStep - 0.05, p)
    finaleArc.visible = finaleMaterial.opacity > 0.01
    // Two lights cross the route in opposite directions.
    const pulseAttribute = pulses.geometry.getAttribute('position')
    const there = finaleCurve.getPointAt(easeInOut((motionTime * 0.22) % 1))
    const back = finaleCurve.getPointAt(1 - easeInOut((motionTime * 0.22 + 0.5) % 1))
    pulseAttribute.setXYZ(0, there.x, there.y, there.z)
    pulseAttribute.setXYZ(1, back.x, back.y, back.z)
    pulseAttribute.needsUpdate = true

    for (const material of [heroBeaconMaterial, stopMaterial, starMaterial, satelliteMaterial, pulseMaterial, finaleBeaconMaterial]) {
      material.uniforms.uProgress.value = p
      material.uniforms.uTime.value = motionTime
    }

    renderer.render(scene, camera)
    placeLabels(p, grow, regionOpacity)
  }

  function loop(now) {
    render(now)
    frame = running && !reduceMotion.matches ? requestAnimationFrame(loop) : 0
  }

  function resize() {
    width = window.innerWidth
    height = window.innerHeight
    renderer.setSize(width, height, false)
    lineMaterials.forEach((material) => material.resolution.set(width, height))
    const nextWide = width >= WIDE
    if (nextWide !== wide) {
      wide = nextWide
      layoutConstellations(wide)
      layoutPath()
    }
  }

  function wake() {
    if (reduceMotion.matches) {
      cancelAnimationFrame(frame)
      frame = 0
      render(performance.now())
    } else if (running && !frame) {
      frame = requestAnimationFrame(loop)
    }
  }

  function applyColors() {
    const styles = getComputedStyle(host)
    const dots = styles.getPropertyValue('--globe-dots').trim()
    const accent = styles.getPropertyValue('--globe-accent').trim()
    landColor.setStyle(dots, LinearSRGBColorSpace)
    accentColor.setStyle(accent, LinearSRGBColorSpace)
    glow.value = parseFloat(styles.getPropertyValue('--globe-glow'))
    lineMaterials.forEach((material) => material.color.setStyle(material.userData.muted ? dots : accent))
    wake()
  }
  const themeObserver = new MutationObserver(applyColors)
  themeObserver.observe(document.documentElement, { attributeFilter: ['class'] })

  window.addEventListener('resize', resize)
  reduceMotion.addEventListener('change', wake)
  resize()
  applyColors()

  return {
    update(progress, rect) {
      state.progress = progress
      state.frame = rect
      if (reduceMotion.matches) render(performance.now())
    },
    // Pauses rendering while the scene is scrolled out of view.
    setRunning(value) {
      running = value
      wake()
    },
    dispose() {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      reduceMotion.removeEventListener('change', wake)
      themeObserver.disconnect()
      scene.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose()
      })
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
